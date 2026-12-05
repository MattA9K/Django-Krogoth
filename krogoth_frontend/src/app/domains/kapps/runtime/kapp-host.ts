import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DOCUMENT,
  effect,
  inject,
  input,
  OnDestroy,
  output,
  signal,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { RouterLink } from '@angular/router';
import { KAppErrors, KAppSource, Krogoth } from '@/app/core/krogoth';
import { CompiledKApp, KAppCompileError, KAppCompiler } from './kapp-compiler';

export type KAppProblem = {
  kind: 'compile' | 'runtime';
  part: 'controller' | 'template' | 'runtime';
  message: string;
  line: number | null;
};

type HostState =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'ready' }
  | { status: 'legacy' }
  | { status: 'failed'; problem: KAppProblem };

/** Errors per second after which a KApp that keeps failing is stopped. */
const ERROR_LIMIT = 20;

/**
 * Compiles a KApp and shows it. Used by KApp pages and by the Studio preview.
 */
@Component({
  selector: 'kapp-host',
  imports: [MatButton, MatIcon, MatProgressBar, RouterLink],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: {
    class: 'flex min-w-0 flex-auto flex-col',
  },
  template: `
    @switch (state().status) {
      @case ('loading') {
        <mat-progress-bar
          mode="indeterminate"
          class="absolute! top-0 left-0"
        />
      }
      @case ('legacy') {
        <div class="m-6 max-w-3xl rounded-xl border bg-white p-6 dark:bg-neutral-900">
          <div class="flex items-center gap-x-3 text-xl font-semibold">
            <mat-icon
              class="text-amber-500"
              svgIcon="triangle-alert"
            />
            {{ source()?.title }} needs to be updated
          </div>
          <p class="mt-3 text-md text-neutral-600 dark:text-neutral-300">
            This KApp was written for AngularJS (Krogoth 1.x). Krogoth now runs
            on Angular 22, so its view and controller have to be ported to the
            new KApp format before it can run here.
          </p>
          @if (isStaff()) {
            <a
              matButton="filled"
              class="mt-5"
              [routerLink]="['/studio', source()?.name]"
            >
              <mat-icon svgIcon="code-xml" />
              Port it in the KApp Studio
            </a>
          }
        </div>
      }
      @case ('failed') {
        @if (problem(); as problem) {
          <div
            class="m-6 max-w-3xl rounded-xl border border-error-200 bg-error-50 p-6 text-error-950 dark:border-error-900 dark:bg-error-950 dark:text-error-50"
          >
            <div class="flex items-center gap-x-3 text-xl font-semibold">
              <mat-icon svgIcon="circle-alert" />
              @if (problem.kind === 'compile') {
                {{ source()?.title || 'This KApp' }} could not be compiled
              } @else {
                {{ source()?.title || 'This KApp' }} stopped because of an error
              }
            </div>
            <div class="mt-2 text-sm font-medium uppercase opacity-70">
              {{ problem.part }}@if (problem.line) {, line {{ problem.line }}}
            </div>
            <pre
              class="mt-2 overflow-auto font-mono text-sm whitespace-pre-wrap"
              >{{ problem.message }}</pre
            >
            <div class="mt-5 flex gap-x-2">
              <button
                matButton="outlined"
                (click)="retry()"
              >
                <mat-icon svgIcon="refresh-cw" />
                Try again
              </button>
              @if (isStaff() && !preview()) {
                <a
                  matButton="filled"
                  [routerLink]="['/studio', source()?.name]"
                >
                  <mat-icon svgIcon="code-xml" />
                  Open in the KApp Studio
                </a>
              }
            </div>
          </div>
        }
      }
    }

    <!-- Runtime error banner (the KApp keeps running) -->
    @if (state().status === 'ready' && runtimeError(); as error) {
      <div
        class="flex items-start gap-x-3 border-b border-error-200 bg-error-50 px-6 py-3 text-error-950 dark:border-error-900 dark:bg-error-950 dark:text-error-50"
      >
        <mat-icon
          class="mt-0.5 shrink-0"
          svgIcon="circle-alert"
        />
        <pre class="flex-auto overflow-auto font-mono text-sm whitespace-pre-wrap">{{
          error
        }}</pre>
        <button
          class="shrink-0 cursor-pointer"
          aria-label="Dismiss"
          (click)="runtimeError.set(null)"
        >
          <mat-icon svgIcon="x" />
        </button>
      </div>
    }

    <ng-container #outlet />
  `,
})
export class KAppHost implements OnDestroy {
  /** The KApp to show. */
  source = input<KAppSource | null>(null);
  /** URL segments after the KApp name, given to the KApp as kg.path(). */
  path = input<string[]>([]);
  /** Query parameters, given to the KApp as kg.query(). */
  query = input<Record<string, string>>({});
  /** Studio preview: compile without caching and do not link to the Studio. */
  preview = input(false);

  /** Compile and runtime problems (null once the KApp runs again). */
  problemChange = output<KAppProblem | null>();

  // Dependencies
  private compiler = inject(KAppCompiler);
  private krogoth = inject(Krogoth);
  private kappErrors = inject(KAppErrors);
  private document = inject(DOCUMENT);

  // State
  protected state = signal<HostState>({ status: 'idle' });
  protected runtimeError = signal<string | null>(null);
  protected isStaff = this.krogoth.isStaff;
  private outlet = viewChild.required('outlet', { read: ViewContainerRef });

  private compiled: CompiledKApp | null = null;
  private componentRef: ComponentRef<unknown> | null = null;
  private globalStyle: HTMLStyleElement | null = null;
  private loaded: { source: KAppSource | null; preview: boolean; path: string } | null = null;
  private run = 0;
  private recentErrors: number[] = [];

  constructor() {
    effect(() => {
      const source = this.source();
      const preview = this.preview();
      const path = this.path();
      const query = this.query();
      untracked(() => this.update(source, preview, path, query));
    });

    // Uncaught errors from KApp code (event handlers, promises, templates)
    effect(() => {
      const report = this.kappErrors.last();
      if (!report || !untracked(() => this.componentRef)) {
        return;
      }
      untracked(() => this.onRuntimeError(report.message));
    });
  }

  ngOnDestroy(): void {
    this.run++;
    this.unmount();
  }

  /** Compiles and mounts the KApp again (after an error). */
  retry(): void {
    this.loaded = null;
    this.update(this.source(), this.preview(), this.path(), this.query());
  }

  private update(
    source: KAppSource | null,
    preview: boolean,
    path: string[],
    query: Record<string, string>
  ): void {
    const pathKey = path.join('/');
    const previous = this.loaded;
    this.loaded = { source, preview, path: pathKey };

    // Only the query string changed: tell the running KApp.
    if (
      previous &&
      previous.source === source &&
      previous.preview === preview &&
      previous.path === pathKey
    ) {
      this.compiled?.toolkit.query.set(query);
      return;
    }

    // Only the path changed: start a new instance of the same compiled KApp,
    // the way AngularJS re-created a controller when its URL changed.
    if (
      previous &&
      previous.source === source &&
      previous.preview === preview &&
      this.compiled &&
      this.state().status === 'ready'
    ) {
      this.mount(this.compiled, source!, path, query);
      return;
    }

    void this.load(source, preview, path, query);
  }

  private async load(
    source: KAppSource | null,
    preview: boolean,
    path: string[],
    query: Record<string, string>
  ): Promise<void> {
    const run = ++this.run;
    this.unmount();
    this.compiled = null;

    if (!source) {
      this.state.set({ status: 'idle' });
      return;
    }
    if (source.legacy) {
      this.state.set({ status: 'legacy' });
      this.problemChange.emit(null);
      return;
    }

    this.state.set({ status: 'loading' });
    let compiled: CompiledKApp;
    try {
      compiled = await this.compiler.compile(source, { cache: !preview });
    } catch (error) {
      if (run === this.run) {
        this.fail(error);
      }
      return;
    }
    if (run !== this.run) {
      return; // another KApp was requested meanwhile
    }

    this.compiled = compiled;
    this.mount(compiled, source, path, query);
  }

  private mount(
    compiled: CompiledKApp,
    source: KAppSource,
    path: string[],
    query: Record<string, string>
  ): void {
    this.unmount();
    this.recentErrors = [];
    this.runtimeError.set(null);
    compiled.toolkit.path.set(path);
    compiled.toolkit.query.set(query);

    try {
      this.componentRef = this.outlet().createComponent(compiled.component);
      this.componentRef.changeDetectorRef.detectChanges();
    } catch (error) {
      this.unmount();
      this.fail(error);
      return;
    }

    if (source.global_styles?.trim()) {
      this.globalStyle = this.document.createElement('style');
      this.globalStyle.dataset['kapp'] = source.name;
      this.globalStyle.textContent = source.global_styles;
      this.document.head.appendChild(this.globalStyle);
    }

    this.state.set({ status: 'ready' });
    this.problemChange.emit(null);
  }

  private unmount(): void {
    if (this.componentRef) {
      try {
        this.componentRef.destroy();
      } catch (error) {
        console.error('Krogoth: error while destroying a KApp', error);
      }
      this.componentRef = null;
    }
    this.outlet().clear();
    this.globalStyle?.remove();
    this.globalStyle = null;
  }

  private onRuntimeError(message: string): void {
    this.runtimeError.set(message);
    this.problemChange.emit({
      kind: 'runtime',
      part: 'runtime',
      message,
      line: null,
    });

    // A template error repeats on every change detection run; stop the KApp
    // instead of flooding the console.
    const now = Date.now();
    this.recentErrors = [...this.recentErrors.filter((t) => now - t < 1000), now];
    if (this.recentErrors.length >= ERROR_LIMIT) {
      this.unmount();
      this.fail(new Error(message));
    }
  }

  private fail(error: unknown): void {
    const problem: KAppProblem =
      error instanceof KAppCompileError
        ? {
            kind: 'compile',
            part: error.part,
            message: error.message,
            line: error.line,
          }
        : {
            kind: 'runtime',
            part: 'runtime',
            message: error instanceof Error ? `${error.name}: ${error.message}` : String(error),
            line: null,
          };
    console.error(`Krogoth: KApp "${this.source()?.name}" failed`, error);
    this.state.set({ status: 'failed', problem });
    this.problemChange.emit(problem);
  }

  protected problem(): KAppProblem | null {
    const state = this.state();
    return state.status === 'failed' ? state.problem : null;
  }
}
