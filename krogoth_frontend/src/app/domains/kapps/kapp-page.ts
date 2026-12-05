import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButton } from '@angular/material/button';
import { MatIcon } from '@angular/material/icon';
import { MatProgressBar } from '@angular/material/progress-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { describeError, KAppSource, Krogoth } from '@/app/core/krogoth';
import Error404 from '@/app/domains/errors/not-found';
import { KAppHost } from './runtime/kapp-host';

type PageState =
  | { status: 'loading' }
  | { status: 'ready'; source: KAppSource }
  | { status: 'no-home' }
  | { status: 'not-found' }
  | { status: 'error'; message: string };

type HostRoute = { path: string[]; query: Record<string, string> };

/** Route component for "/" (the home KApp) and "/<KApp>/...". */
@Component({
  selector: 'kapp-page',
  imports: [KAppHost, MatProgressBar, MatButton, MatIcon, RouterLink, Error404],
  changeDetection: ChangeDetectionStrategy.Eager,
  host: {
    class: 'relative flex min-w-0 flex-auto flex-col',
  },
  template: `
    @switch (state().status) {
      @case ('loading') {
        <mat-progress-bar
          mode="indeterminate"
          class="absolute! top-0 left-0"
        />
      }
      @case ('ready') {
        <kapp-host
          [source]="source()"
          [path]="hostRoute().path"
          [query]="hostRoute().query"
        />
      }
      @case ('not-found') {
        <error-404 />
      }
      @case ('no-home') {
        <div class="m-6 max-w-3xl rounded-xl border bg-white p-6 dark:bg-neutral-900">
          <div class="text-2xl font-semibold">Welcome to {{ site().name }}</div>
          <p class="mt-3 text-md text-neutral-600 dark:text-neutral-300">
            There is no home KApp yet. Load the bundled KApps with
            <code class="font-mono">python manage.py collectdvc</code>, or
            create a KApp named "{{ site().home || 'home' }}" in the KApp Studio.
          </p>
          @if (isStaff()) {
            <a
              matButton="filled"
              class="mt-5"
              routerLink="/studio"
            >
              <mat-icon svgIcon="code-xml" />
              Open the KApp Studio
            </a>
          }
        </div>
      }
      @case ('error') {
        <div
          class="m-6 max-w-3xl rounded-xl border border-error-200 bg-error-50 p-6 text-error-950 dark:border-error-900 dark:bg-error-950 dark:text-error-50"
        >
          <div class="text-xl font-semibold">This page could not be loaded</div>
          <p class="mt-2">{{ errorMessage() }}</p>
          <button
            matButton="outlined"
            class="mt-4"
            (click)="reload()"
          >
            Try again
          </button>
        </div>
      }
    }
  `,
})
export default class KAppPage {
  /** KApp name, from the URL (empty on the home page). */
  kapp = input<string>();
  /** Rest of the URL after the KApp name. */
  path = input<string>('');

  // Dependencies
  private krogoth = inject(Krogoth);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  // State
  protected site = this.krogoth.site;
  protected isStaff = this.krogoth.isStaff;
  protected state = signal<PageState>({ status: 'loading' });
  private reloads = signal(0);
  private name = computed(() => this.kapp() || this.krogoth.site().home || null);
  protected segments = computed(() =>
    (this.path() ?? '')
      .split('/')
      .filter((segment) => segment.length > 0)
      .map((segment) => decodeURIComponent(segment))
  );
  protected queryParams = toSignal(
    this.route.queryParamMap.pipe(
      map((params) =>
        Object.fromEntries(params.keys.map((key) => [key, params.get(key) ?? '']))
      )
    ),
    { initialValue: {} as Record<string, string> }
  );
  protected source = computed(() => {
    const state = this.state();
    return state.status === 'ready' ? state.source : null;
  });
  /**
   * The path and query string given to the KApp on screen. While the next
   * KApp downloads, the current one stays on screen with its own path and
   * query, so it is not restarted with a URL that belongs to the next KApp.
   */
  protected hostRoute = linkedSignal<
    { name: string | null; route: HostRoute; shown: string | null },
    HostRoute
  >({
    source: () => ({
      name: this.name(),
      route: { path: this.segments(), query: this.queryParams() },
      shown: this.source()?.name ?? null,
    }),
    computation: (current, previous) => {
      const loadingAnother =
        current.shown !== null &&
        current.shown.toLowerCase() !== (current.name ?? '').toLowerCase();
      return loadingAnother && previous ? previous.value : current.route;
    },
  });
  protected errorMessage = computed(() => {
    const state = this.state();
    return state.status === 'error' ? state.message : '';
  });

  constructor() {
    effect(() => {
      const name = this.name();
      const home = !this.kapp();
      this.krogoth.user(); // load again after signing in or out
      this.reloads();
      untracked(() => void this.load(name, home));
    });
  }

  reload(): void {
    this.reloads.update((n) => n + 1);
  }

  private request = 0;

  private async load(name: string | null, home: boolean): Promise<void> {
    const request = ++this.request;

    if (!name) {
      this.state.set({ status: 'no-home' });
      this.krogoth.setTitle(null);
      return;
    }

    // Keep showing the current KApp while the next one downloads.
    if (this.state().status !== 'ready') {
      this.state.set({ status: 'loading' });
    }

    try {
      const source = await this.krogoth.source(name);
      if (request !== this.request) {
        return;
      }
      this.state.set({ status: 'ready', source });
      this.krogoth.setTitle(home ? null : source.title);
    } catch (error) {
      if (request !== this.request) {
        return;
      }
      if (error instanceof HttpErrorResponse) {
        if (error.status === 401) {
          await this.router.navigate(['/auth/sign-in'], {
            queryParams: { redirect: this.router.url },
          });
          return;
        }
        if (error.status === 404 || error.status === 403) {
          this.state.set({ status: home ? 'no-home' : 'not-found' });
          return;
        }
      }
      this.state.set({ status: 'error', message: describeError(error) });
    }
  }
}
