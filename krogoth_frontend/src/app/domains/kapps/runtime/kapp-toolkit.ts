import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import {
  afterNextRender,
  ApplicationRef,
  ChangeDetectorRef,
  computed,
  DestroyRef,
  effect,
  ElementRef,
  EnvironmentInjector,
  inject,
  Injector,
  linkedSignal,
  NgZone,
  Signal,
  signal,
  untracked,
} from '@angular/core';
import {
  FormArray,
  FormBuilder,
  FormControl,
  FormGroup,
  Validators,
} from '@angular/forms';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ActivatedRoute, NavigationExtras, Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { describeError, Krogoth, KrogothUser, SiteInfo } from '@/app/core/krogoth';
import { LocalStorage } from '@/app/core/local-storage/local-storage';
import { Media } from '@/app/core/media';
import { Theming } from '@/app/core/theming';

type QueryValue = string | number | boolean;

export type KAppRequestOptions = {
  /** Query string parameters, e.g. { page: 2 }. */
  params?: Record<string, QueryValue | QueryValue[]>;
  headers?: Record<string, string>;
};

/**
 * Promise-based HTTP helpers. Requests to this site automatically carry the
 * signed-in user's token, so Django REST Framework views see request.user.
 */
export class KAppHttp {
  constructor(
    /** Angular's HttpClient, for code that prefers Observables. */
    readonly client: HttpClient
  ) {}

  get<T = any>(url: string, options?: KAppRequestOptions): Promise<T> {
    return firstValueFrom(this.client.get<T>(url, convert(options)));
  }

  post<T = any>(
    url: string,
    body: unknown = {},
    options?: KAppRequestOptions
  ): Promise<T> {
    return firstValueFrom(this.client.post<T>(url, body, convert(options)));
  }

  put<T = any>(
    url: string,
    body: unknown = {},
    options?: KAppRequestOptions
  ): Promise<T> {
    return firstValueFrom(this.client.put<T>(url, body, convert(options)));
  }

  patch<T = any>(
    url: string,
    body: unknown = {},
    options?: KAppRequestOptions
  ): Promise<T> {
    return firstValueFrom(this.client.patch<T>(url, body, convert(options)));
  }

  delete<T = any>(url: string, options?: KAppRequestOptions): Promise<T> {
    return firstValueFrom(this.client.delete<T>(url, convert(options)));
  }
}

const convert = (options?: KAppRequestOptions) => ({
  params: options?.params ? new HttpParams({ fromObject: options.params }) : undefined,
  headers: options?.headers ? new HttpHeaders(options.headers) : undefined,
});

/** localStorage helpers whose keys are private to one KApp. Values are stored as JSON. */
export class KAppStorage {
  constructor(
    private storage: LocalStorage,
    private prefix: string
  ) {}

  get<T = any>(key: string, fallback: T | null = null): T | null {
    const raw = this.storage.getItem(this.prefix + key);
    if (raw === null) {
      return fallback;
    }
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  set(key: string, value: unknown): void {
    this.storage.setItem(this.prefix + key, JSON.stringify(value));
  }

  remove(key: string): void {
    this.storage.removeItem(this.prefix + key);
  }
}

/**
 * `kg`: the toolkit every KApp controller receives as a module-level constant.
 * KApp code cannot `import` packages (it is not bundled), so everything a KApp
 * needs from Angular and Krogoth is reachable from here.
 */
export class KAppToolkit {
  /** URL segments after the KApp name: /ThreadDetail/42 gives ['42']. */
  readonly path = signal<string[]>([]);
  /** Query string parameters: ?page=2 gives { page: '2' }. */
  readonly query = signal<Record<string, string>>({});

  // Angular signal primitives and dependency injection
  readonly signal = signal;
  readonly computed = computed;
  readonly effect = effect;
  readonly linkedSignal = linkedSignal;
  readonly untracked = untracked;
  readonly afterNextRender = afterNextRender;
  /** Angular's inject(). Only works while the KApp is being constructed (in field initializers). */
  readonly inject = inject;
  /** Angular classes and tokens to use with kg.inject(), and form building blocks. */
  readonly ng = {
    ActivatedRoute,
    ApplicationRef,
    ChangeDetectorRef,
    DestroyRef,
    ElementRef,
    FormArray,
    FormBuilder,
    FormControl,
    FormGroup,
    HttpClient,
    Injector,
    NgZone,
    Router,
    Validators,
  };

  /** HTTP helpers that return Promises: `const posts = await kg.http.get('/api/...')`. */
  readonly http: KAppHttp;
  /** The Angular router. */
  readonly router: Router;
  /** Per-KApp localStorage. */
  readonly storage: KAppStorage;
  /** The signed-in user (null when signed out), and shortcuts for common checks. */
  readonly auth: {
    user: Signal<KrogothUser | null>;
    signedIn: Signal<boolean>;
    isStaff: Signal<boolean>;
  };
  /** Light/dark scheme of the site. */
  readonly theme: {
    isDark: Signal<boolean>;
  };
  /** The site's name, tagline and version (KROGOTH_* settings in jawn/settings.py). */
  readonly site: Signal<SiteInfo>;

  private krogoth: Krogoth;
  private snackBar: MatSnackBar;
  private mediaService: Media;

  constructor(
    /** The KApp's name, e.g. "Forums". */
    readonly name: string,
    injector: EnvironmentInjector
  ) {
    this.krogoth = injector.get(Krogoth);
    this.snackBar = injector.get(MatSnackBar);
    this.mediaService = injector.get(Media);
    this.router = injector.get(Router);
    this.http = new KAppHttp(injector.get(HttpClient));
    this.storage = new KAppStorage(injector.get(LocalStorage), `kapp:${name}:`);
    this.auth = {
      user: this.krogoth.user,
      signedIn: this.krogoth.signedIn,
      isStaff: this.krogoth.isStaff,
    };
    this.theme = { isDark: injector.get(Theming).isDark };
    this.site = this.krogoth.site;
  }

  /** Navigates to a URL ('/Forums') or route commands (['/ThreadDetail', 42]). */
  navigate(target: string | unknown[], extras?: NavigationExtras): Promise<boolean> {
    return typeof target === 'string'
      ? this.router.navigateByUrl(target, extras)
      : this.router.navigate(target, extras);
  }

  /** Sets the browser tab title ("<text> | <site name>"). */
  title(text?: string): void {
    this.krogoth.setTitle(text);
  }

  /** Shows a short message at the bottom of the screen. */
  snack(message: string, action = 'OK', duration = 4000): void {
    this.snackBar.open(message, action, { duration });
  }

  /** A signal that is true while the CSS media query matches, e.g. '(max-width: 600px)'. */
  media(query: string): Signal<boolean> {
    return this.mediaService.match(query);
  }

  /** Turns an error (for example a failed kg.http request) into a readable message. */
  describeError(error: unknown): string {
    return describeError(error);
  }
}

/**
 * KApp controllers are ES modules created from a Blob, so they cannot import
 * anything. Their first line reads their toolkit from this registry:
 * `const kg = globalThis.__krogoth__.scope("<token>");`
 */
type KrogothGlobal = { scope: (token: string) => KAppToolkit | undefined };

const pending = new Map<string, KAppToolkit>();

export const registerToolkit = (token: string, toolkit: KAppToolkit): void => {
  const global = globalThis as unknown as { __krogoth__?: KrogothGlobal };
  global.__krogoth__ ??= {
    scope: (key: string) => {
      const found = pending.get(key);
      pending.delete(key);
      return found;
    },
  };
  pending.set(token, toolkit);
};

export const forgetToolkit = (token: string): void => {
  pending.delete(token);
};
