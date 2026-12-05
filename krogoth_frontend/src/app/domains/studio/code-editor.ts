import {
  Component,
  effect,
  ElementRef,
  inject,
  input,
  OnDestroy,
  output,
  untracked,
} from '@angular/core';
import { indentWithTab } from '@codemirror/commands';
import { css } from '@codemirror/lang-css';
import { html } from '@codemirror/lang-html';
import { javascript } from '@codemirror/lang-javascript';
import { Compartment, EditorState, Extension } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { keymap } from '@codemirror/view';
import { basicSetup, EditorView } from 'codemirror';

export type CodeLanguage = 'html' | 'javascript' | 'css';

const languages: Record<CodeLanguage, () => Extension> = {
  html: () => html({ selfClosingTags: true }),
  javascript: () => javascript(),
  css: () => css(),
};

const lightTheme = EditorView.theme({
  '&': { backgroundColor: 'white' },
  '.cm-gutters': { backgroundColor: '#fafafa', borderRight: '1px solid #e4e4e7' },
});

/** A CodeMirror 6 editor. */
@Component({
  selector: 'code-editor',
  host: {
    class: 'block min-h-0 overflow-hidden',
  },
  styles: `
    :host ::ng-deep .cm-editor {
      height: 100%;
      font-size: 13px;
    }
    :host ::ng-deep .cm-editor.cm-focused {
      outline: none;
    }
    :host ::ng-deep .cm-scroller {
      font-family: 'Geist Mono', ui-monospace, monospace;
      line-height: 1.55;
    }
  `,
  template: ``,
})
export class CodeEditor implements OnDestroy {
  /** The text in the editor. */
  value = input('');
  language = input<CodeLanguage>('javascript');
  dark = input(false);

  valueChange = output<string>();
  /** Ctrl+S / Cmd+S */
  save = output<void>();
  /** Ctrl+Enter / Cmd+Enter */
  run = output<void>();

  private host = inject<ElementRef<HTMLElement>>(ElementRef);
  private languageConf = new Compartment();
  private themeConf = new Compartment();
  private view: EditorView;

  constructor() {
    this.view = new EditorView({
      parent: this.host.nativeElement,
      state: EditorState.create({
        doc: '',
        extensions: [
          basicSetup,
          keymap.of([
            indentWithTab,
            {
              key: 'Mod-s',
              preventDefault: true,
              run: () => {
                this.save.emit();
                return true;
              },
            },
            {
              key: 'Mod-Enter',
              preventDefault: true,
              run: () => {
                this.run.emit();
                return true;
              },
            },
          ]),
          this.languageConf.of(languages.javascript()),
          this.themeConf.of(lightTheme),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) {
              this.valueChange.emit(update.state.doc.toString());
            }
          }),
        ],
      }),
    });

    // Replace the text when a different value comes in (another KApp loaded).
    effect(() => {
      const value = this.value() ?? '';
      untracked(() => {
        if (value !== this.view.state.doc.toString()) {
          this.view.dispatch({
            changes: { from: 0, to: this.view.state.doc.length, insert: value },
          });
        }
      });
    });

    effect(() => {
      const language = this.language();
      untracked(() =>
        this.view.dispatch({
          effects: this.languageConf.reconfigure(languages[language]()),
        })
      );
    });

    effect(() => {
      const dark = this.dark();
      untracked(() =>
        this.view.dispatch({
          effects: this.themeConf.reconfigure(dark ? oneDark : lightTheme),
        })
      );
    });
  }

  /** Moves the cursor to a line and scrolls it into view. */
  goToLine(line: number, column = 1): void {
    const doc = this.view.state.doc;
    const target = doc.line(Math.min(Math.max(line, 1), doc.lines));
    const pos = Math.min(target.from + Math.max(column - 1, 0), target.to);
    this.view.dispatch({
      selection: { anchor: pos },
      effects: EditorView.scrollIntoView(pos, { y: 'center' }),
    });
    this.view.focus();
  }

  focus(): void {
    this.view.focus();
  }

  ngOnDestroy(): void {
    this.view.destroy();
  }
}
