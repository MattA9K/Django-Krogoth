import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MatOption } from '@angular/material/core';
import { MatFormField, MatHint, MatLabel } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatProgressBar } from '@angular/material/progress-bar';
import { MatSelect } from '@angular/material/select';
import { MatSlideToggle } from '@angular/material/slide-toggle';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatTooltip } from '@angular/material/tooltip';
import { Router, RouterLink } from '@angular/router';
import { describeError, KAppAccess, KAppSource, Krogoth } from '@/app/core/krogoth';
import { Theming } from '@/app/core/theming';
import { KAppHost, KAppProblem } from '@/app/domains/kapps/runtime/kapp-host';
import { CodeEditor, CodeLanguage } from './code-editor';
import {
  StudioApi,
  StudioCategory,
  StudioKApp,
  StudioKAppSummary,
} from './studio-api';

type FileId = 'template' | 'controller' | 'styles' | 'global_styles';

const FILES: { id: FileId; file: string; language: CodeLanguage; hint: string }[] = [
  { id: 'template', file: 'view.html', language: 'html', hint: 'Angular template' },
  { id: 'controller', file: 'controller.js', language: 'javascript', hint: 'export default class' },
  { id: 'styles', file: 'style.css', language: 'css', hint: 'Scoped to this KApp' },
  { id: 'global_styles', file: 'themestyle.css', language: 'css', hint: 'Global, while the KApp is open' },
];

const EDITABLE: (keyof StudioKApp)[] = [
  'title',
  'icon',
  'category',
  'access',
  'weight',
  'is_enabled',
  'show_in_navigation',
  'template',
  'controller',
  'styles',
  'global_styles',
];

const KAPP_NAME = /^[A-Za-z][A-Za-z0-9_]*$/;
const LEGACY = /angular\s*\.\s*module\s*\(/;

/** KApp Studio: create, edit, preview and delete KApps in the browser. */
@Component({
  selector: 'kapp-studio',
  imports: [
    CodeEditor,
    FormsModule,
    KAppHost,
    MatButton,
    MatFormField,
    MatHint,
    MatIcon,
    MatIconButton,
    MatInput,
    MatLabel,
    MatOption,
    MatProgressBar,
    MatSelect,
    MatSlideToggle,
    MatTooltip,
    RouterLink,
  ],
  // Eager because the preview hosts a KApp (see app.ts).
  changeDetection: ChangeDetectionStrategy.Eager,
  host: {
    class: 'flex min-h-0 flex-auto flex-col lg:flex-row',
    '(window:beforeunload)': 'onBeforeUnload($event)',
  },
  templateUrl: './studio.html',
})
export default class Studio {
  /** KApp being edited, from /studio/<name>. */
  name = input<string>();

  // Dependencies
  private api = inject(StudioApi);
  private router = inject(Router);
  private krogoth = inject(Krogoth);
  private snackBar = inject(MatSnackBar);
  protected isDark = inject(Theming).isDark;

  // Constants
  protected files = FILES;
  protected accessLevels: { value: KAppAccess; label: string }[] = [
    { value: 'public', label: 'Everyone' },
    { value: 'authenticated', label: 'Signed-in users' },
    { value: 'staff', label: 'Staff only' },
  ];

  // KApp list
  protected kapps = signal<StudioKAppSummary[]>([]);
  protected categories = signal<StudioCategory[]>([]);
  protected filter = signal('');
  protected groups = computed(() => {
    const query = this.filter().trim().toLowerCase();
    const groups = new Map<string, StudioKAppSummary[]>();
    for (const kapp of this.kapps()) {
      if (
        query &&
        !kapp.name.toLowerCase().includes(query) &&
        !kapp.title.toLowerCase().includes(query)
      ) {
        continue;
      }
      const group = kapp.category_title || 'Uncategorized';
      groups.set(group, [...(groups.get(group) ?? []), kapp]);
    }
    return [...groups.entries()].map(([title, kapps]) => ({ title, kapps }));
  });
  protected categoryOptions = computed(() => {
    const byName = new Map(this.categories().map((c) => [c.name, c]));
    return this.categories()
      .map((category) => {
        const parent = category.parent ? byName.get(category.parent) : null;
        return {
          name: category.name,
          label: parent ? `${parent.title} › ${category.title}` : category.title,
        };
      })
      .sort((a, b) => a.label.localeCompare(b.label));
  });

  // Editor
  protected loading = signal(false);
  protected saving = signal(false);
  protected error = signal<string | null>(null);
  protected original = signal<StudioKApp | null>(null);
  protected draft = signal<StudioKApp | null>(null);
  protected activeFile = signal<FileId>('template');
  protected dirty = computed(() => {
    const original = this.original();
    const draft = this.draft();
    return (
      !!original &&
      !!draft &&
      EDITABLE.some((key) => original[key] !== draft[key])
    );
  });
  protected draftIsLegacy = computed(() =>
    LEGACY.test(this.draft()?.controller ?? '')
  );

  // Preview
  protected previewOpen = signal(false);
  protected previewSource = signal<KAppSource | null>(null);
  protected problem = signal<KAppProblem | null>(null);

  // New KApp form
  protected creating = signal(false);
  protected newKApp = signal({ name: '', title: '', category: '' });
  protected newKAppError = computed(() => {
    const { name } = this.newKApp();
    if (!name) {
      return null;
    }
    if (!KAPP_NAME.test(name)) {
      return 'Start with a letter; use only letters, digits and _';
    }
    if (this.kapps().some((k) => k.name.toLowerCase() === name.toLowerCase())) {
      return 'A KApp with this name already exists';
    }
    return null;
  });

  private templateEditor = viewChild<CodeEditor>('templateEditor');
  private controllerEditor = viewChild<CodeEditor>('controllerEditor');
  private request = 0;

  constructor() {
    void this.refreshList();

    effect(() => {
      const name = this.name();
      untracked(() => void this.open(name ?? null));
    });
  }

  // ---------------------------------------------------------------- loading

  private async refreshList(): Promise<void> {
    try {
      const [kapps, categories] = await Promise.all([
        this.api.list(),
        this.api.categories(),
      ]);
      this.kapps.set(kapps);
      this.categories.set(categories);
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  private async open(name: string | null): Promise<void> {
    const request = ++this.request;
    this.error.set(null);
    this.problem.set(null);
    this.previewSource.set(null);

    if (!name) {
      this.original.set(null);
      this.draft.set(null);
      return;
    }

    this.loading.set(true);
    try {
      const kapp = await this.api.get(name);
      if (request !== this.request) {
        return;
      }
      this.original.set(kapp);
      this.draft.set({ ...kapp });
      this.activeFile.set('template');
      if (this.previewOpen()) {
        this.runPreview();
      }
    } catch (error) {
      if (request === this.request) {
        this.original.set(null);
        this.draft.set(null);
        this.error.set(describeError(error));
      }
    } finally {
      if (request === this.request) {
        this.loading.set(false);
      }
    }
  }

  // ---------------------------------------------------------------- editing

  protected patch(changes: Partial<StudioKApp>): void {
    this.draft.update((draft) => (draft ? { ...draft, ...changes } : draft));
  }

  protected setCode(file: FileId, value: string): void {
    if (this.draft()?.[file] !== value) {
      this.patch({ [file]: value });
    }
  }

  protected async save(): Promise<void> {
    const original = this.original();
    const draft = this.draft();
    if (!original || !draft || this.saving()) {
      return;
    }

    const changes: Partial<StudioKApp> = {};
    for (const key of EDITABLE) {
      if (original[key] !== draft[key]) {
        (changes as Record<string, unknown>)[key] = draft[key];
      }
    }

    this.saving.set(true);
    this.error.set(null);
    try {
      const saved = await this.api.save(original.name, changes);
      this.original.set(saved);
      // Keep any typing that happened while saving.
      this.draft.update((current) =>
        current ? { ...saved, ...this.unsavedSince(draft, current) } : saved
      );
      this.snackBar.open(`Saved ${saved.title}`, undefined, { duration: 2000 });
      void this.refreshList();
      void this.krogoth.load();
      if (this.previewOpen()) {
        this.runPreview();
      }
    } catch (error) {
      this.error.set(describeError(error));
    } finally {
      this.saving.set(false);
    }
  }

  private unsavedSince(sent: StudioKApp, current: StudioKApp): Partial<StudioKApp> {
    const changes: Partial<StudioKApp> = {};
    for (const key of EDITABLE) {
      if (sent[key] !== current[key]) {
        (changes as Record<string, unknown>)[key] = current[key];
      }
    }
    return changes;
  }

  protected revert(): void {
    const original = this.original();
    if (original && confirm('Discard your unsaved changes?')) {
      this.draft.set({ ...original });
    }
  }

  protected async remove(): Promise<void> {
    const original = this.original();
    if (!original) {
      return;
    }
    const answer = prompt(
      `Delete the KApp "${original.name}"? This cannot be undone.\n\nType its name to confirm:`
    );
    if (answer !== original.name) {
      return;
    }
    try {
      await this.api.delete(original.name);
      this.original.set(null);
      this.draft.set(null);
      await this.refreshList();
      void this.krogoth.load();
      await this.router.navigate(['/studio']);
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  // ---------------------------------------------------------------- creating

  protected startCreating(): void {
    const firstCategory = this.categoryOptions()[0]?.name ?? '';
    this.newKApp.set({ name: '', title: '', category: firstCategory });
    this.creating.set(true);
  }

  protected updateNewKApp(changes: Partial<{ name: string; title: string; category: string }>): void {
    this.newKApp.update((value) => ({ ...value, ...changes }));
  }

  protected async create(): Promise<void> {
    const kapp = this.newKApp();
    if (!kapp.name || this.newKAppError()) {
      return;
    }
    try {
      const created = await this.api.create({
        name: kapp.name,
        title: kapp.title || kapp.name,
        category: kapp.category,
      });
      this.creating.set(false);
      await this.refreshList();
      void this.krogoth.load();
      await this.router.navigate(['/studio', created.name]);
    } catch (error) {
      this.error.set(describeError(error));
    }
  }

  // ---------------------------------------------------------------- preview

  protected togglePreview(): void {
    if (this.previewOpen()) {
      this.previewOpen.set(false);
      this.previewSource.set(null);
    } else {
      this.previewOpen.set(true);
      this.runPreview();
    }
  }

  protected runPreview(): void {
    const draft = this.draft();
    if (!draft) {
      return;
    }
    this.previewOpen.set(true);
    this.problem.set(null);
    this.previewSource.set({
      name: draft.name,
      title: draft.title,
      icon: draft.icon,
      access: draft.access,
      template: draft.template,
      controller: draft.controller,
      styles: draft.styles,
      global_styles: draft.global_styles,
      legacy: LEGACY.test(draft.controller),
      modified: null,
    });
  }

  protected showProblem(problem: KAppProblem): void {
    if (problem.part === 'template' || problem.part === 'controller') {
      this.activeFile.set(problem.part);
      const editor =
        problem.part === 'template' ? this.templateEditor() : this.controllerEditor();
      if (problem.line) {
        setTimeout(() => editor?.goToLine(problem.line!));
      }
    }
  }

  // ---------------------------------------------------------------- leaving

  /** Used by the route's canDeactivate guard. */
  canLeave(): boolean {
    return !this.dirty() || confirm('You have unsaved changes. Leave anyway?');
  }

  protected onBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.dirty()) {
      event.preventDefault();
    }
  }
}
