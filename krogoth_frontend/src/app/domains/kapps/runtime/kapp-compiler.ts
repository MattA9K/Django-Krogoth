import {
  ChangeDetectionStrategy,
  Component,
  EnvironmentInjector,
  inject,
  Injectable,
  NgZone,
  Type,
} from '@angular/core';
import { KAppSource } from '@/app/core/krogoth';
import { kappImports } from './kapp-imports';
import { forgetToolkit, KAppToolkit, registerToolkit } from './kapp-toolkit';

export type CompiledKApp = {
  component: Type<unknown>;
  toolkit: KAppToolkit;
};

export type KAppPart = 'controller' | 'template';

/** A KApp whose controller or template could not be compiled. */
export class KAppCompileError extends Error {
  constructor(
    message: string,
    readonly part: KAppPart,
    readonly line: number | null = null,
    readonly column: number | null = null
  ) {
    super(message);
    this.name = 'KAppCompileError';
  }
}

const messageOf = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** A short, stable hash of a string (FNV-1a), used as a cache key. */
const hash = (text: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
};

const randomToken = (): string =>
  Math.random().toString(36).slice(2) + Date.now().toString(36);

/**
 * Compiles KApps in the browser.
 *
 * The site itself is compiled ahead of time, but KApps live in the database
 * and can be edited at any time, so each KApp is compiled when it is opened:
 *
 * 1. controller.js is loaded as an ES module from a Blob URL. A first line is
 *    added that gives it its toolkit: `const kg = ...;`. Its default export
 *    is the KApp class.
 * 2. Angular's JIT compiler turns the class plus view.html and style.css into
 *    a standalone component.
 *
 * Results are cached until the KApp's code changes.
 */
@Injectable({ providedIn: 'root' })
export class KAppCompiler {
  private injector = inject(EnvironmentInjector);
  private zone = inject(NgZone);
  private jitCompiler: Promise<unknown> | null = null;
  private cache = new Map<string, Promise<CompiledKApp>>();

  constructor() {
    this.renderAfterNativeAwait();
  }

  /**
   * Compiles a KApp. Pass `cache: false` to compile unsaved code (Studio
   * preview); each call then gets a fresh class and toolkit.
   */
  compile(
    source: KAppSource,
    options: { cache?: boolean } = {}
  ): Promise<CompiledKApp> {
    if (options.cache === false) {
      return this.build(source);
    }

    const key = [
      source.name,
      hash(source.template ?? ''),
      hash(source.controller ?? ''),
      hash(source.styles ?? ''),
    ].join(':');
    let compiled = this.cache.get(key);
    if (!compiled) {
      compiled = this.build(source);
      this.cache.set(key, compiled);
      compiled.catch(() => this.cache.delete(key));
    }
    return compiled;
  }

  private async build(source: KAppSource): Promise<CompiledKApp> {
    // The JIT compiler is only downloaded once the first KApp is opened.
    await (this.jitCompiler ??= import('@angular/compiler'));

    const toolkit = new KAppToolkit(source.name, this.injector);
    const kappClass = await this.loadController(source, toolkit);

    try {
      Component({
        selector: `kapp-${source.name.toLowerCase().replace(/[^a-z0-9-]/g, '-')}`,
        template: source.template ?? '',
        styles: source.styles?.trim() ? [source.styles] : [],
        imports: kappImports(),
        // Check the KApp on every change detection run, so templates update
        // when plain class fields change (like AngularJS $scope).
        changeDetection: ChangeDetectionStrategy.Eager,
        host: { class: 'kapp' },
      })(kappClass);

      // Compile now, so template errors are reported here and not while
      // the KApp is being rendered.
      void (kappClass as unknown as { ɵcmp: unknown }).ɵcmp;
    } catch (error) {
      throw new KAppCompileError(messageOf(error), 'template');
    }

    return { component: kappClass, toolkit };
  }

  private async loadController(
    source: KAppSource,
    toolkit: KAppToolkit
  ): Promise<Type<unknown>> {
    const code = source.controller ?? '';
    if (!code.trim()) {
      // A KApp may be just a template.
      return class KApp {};
    }

    const token = randomToken();
    registerToolkit(token, toolkit);

    // Same line as the KApp's first line, so error line numbers match the editor.
    const prelude = `const kg = globalThis.__krogoth__.scope(${JSON.stringify(token)});`;
    const module = prelude + code + `\n//# sourceURL=kapp:///${source.name}/controller.js`;
    const url = URL.createObjectURL(
      new Blob([module], { type: 'text/javascript' })
    );

    let exports: Record<string, unknown>;
    try {
      exports = await import(/* @vite-ignore */ url);
    } catch (error) {
      if (error instanceof SyntaxError) {
        const where = await findSyntaxError(module);
        if (where) {
          const column = where.line === 1 ? where.column - prelude.length : where.column;
          throw new KAppCompileError(
            `${error.message} (line ${where.line}, column ${column})`,
            'controller',
            where.line,
            column
          );
        }
      }
      throw new KAppCompileError(messageOf(error), 'controller');
    } finally {
      URL.revokeObjectURL(url);
      forgetToolkit(token);
    }

    const kappClass = exports['default'];
    if (typeof kappClass !== 'function') {
      throw new KAppCompileError(
        'controller.js must export the KApp class: export default class { ... }',
        'controller'
      );
    }
    return kappClass as Type<unknown>;
  }

  /**
   * zone.js cannot see the continuation of a native `async` function after an
   * `await` (KApp code is not processed by the Angular CLI, which rewrites
   * async/await for zone.js). So when a KApp does
   * `this.posts = await kg.http.get(...)`, Angular's change detection has
   * already run by the time `posts` is set.
   *
   * To cover that, every time the app settles, schedule one more change
   * detection run on the next macrotask, after all pending microtasks
   * (and therefore all `await` continuations) have run.
   */
  private renderAfterNativeAwait(): void {
    let scheduled = false;
    let followingUp = false;

    this.zone.onMicrotaskEmpty.subscribe(() => {
      if (scheduled || followingUp) {
        return;
      }
      scheduled = true;
      this.zone.runOutsideAngular(() =>
        setTimeout(() => {
          scheduled = false;
          followingUp = true;
          try {
            // Entering and leaving the zone makes Angular run change detection.
            this.zone.run(() => undefined);
          } finally {
            followingUp = false;
          }
        })
      );
    });
  }
}

/**
 * Module import errors carry no line number, but the same code run as a
 * <script type="module"> reports one through window.onerror. Only used for
 * syntax errors, which means the code never ran the first time either.
 */
const findSyntaxError = (
  code: string
): Promise<{ line: number; column: number } | null> =>
  new Promise((resolve) => {
    const url = URL.createObjectURL(new Blob([code], { type: 'text/javascript' }));
    const script = document.createElement('script');
    let settled = false;

    const finish = (result: { line: number; column: number } | null) => {
      if (settled) {
        return;
      }
      settled = true;
      window.removeEventListener('error', onError, true);
      script.remove();
      URL.revokeObjectURL(url);
      resolve(result);
    };
    const onError = (event: ErrorEvent) => {
      if (event.filename === url) {
        event.preventDefault();
        event.stopImmediatePropagation();
        finish({ line: event.lineno, column: event.colno });
      }
    };

    window.addEventListener('error', onError, true);
    script.type = 'module';
    script.src = url;
    // window.onerror fires before load/error, but give it a moment anyway.
    script.onload = script.onerror = () => setTimeout(() => finish(null), 50);
    setTimeout(() => finish(null), 3000);
    document.head.appendChild(script);
  });
