import { HttpClient } from '@angular/common/http';
import { computed, inject, Injectable, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { firstValueFrom } from 'rxjs';
import { describeError } from './errors';
import { KAppSource, KAppSummary, Manifest, SiteInfo } from './models';

/** Django endpoints used by the frontend. */
export const KROGOTH_API = {
  manifest: '/krogoth_gantry/api/manifest/',
  kapp: (name: string) =>
    `/krogoth_gantry/api/kapps/${encodeURIComponent(name)}/`,
  studioKApps: '/krogoth_gantry/api/studio/kapps/',
  studioKApp: (name: string) =>
    `/krogoth_gantry/api/studio/kapps/${encodeURIComponent(name)}/`,
  studioCategories: '/krogoth_gantry/api/studio/categories/',
  login: '/rest-auth/login/',
  logout: '/rest-auth/logout/',
  register: '/rest-auth/register-basic/',
} as const;

const DEFAULT_SITE: SiteInfo = {
  name: 'Krogoth',
  tagline: 'Django + Angular',
  version: '',
  home: null,
  admin_url: '/admin_a9k/',
  allow_registration: true,
};

/**
 * The site manifest: site settings, the signed-in user, the sidebar navigation
 * and the list of KApps the user may open. Loaded once at startup and again
 * after signing in or out.
 */
@Injectable({ providedIn: 'root' })
export class Krogoth {
  private http = inject(HttpClient);
  private titleService = inject(Title);
  private initialTitle = this.titleService.getTitle();

  readonly manifest = signal<Manifest | null>(null);
  readonly loadError = signal<string | null>(null);

  readonly site = computed(() => this.manifest()?.site ?? DEFAULT_SITE);
  readonly user = computed(() => this.manifest()?.user ?? null);
  readonly signedIn = computed(() => this.user() !== null);
  readonly isStaff = computed(() => this.user()?.is_staff === true);
  readonly navigation = computed(() => this.manifest()?.navigation ?? []);
  private kappsByName = computed(
    () => new Map((this.manifest()?.kapps ?? []).map((k) => [k.name, k]))
  );

  /** Fetches the manifest. Never throws, so a server error cannot stop the app from starting. */
  async load(): Promise<void> {
    try {
      const manifest = await firstValueFrom(
        this.http.get<Manifest>(KROGOTH_API.manifest)
      );
      this.manifest.set(manifest);
      this.loadError.set(null);
    } catch (error) {
      console.error('Krogoth: could not load the site manifest', error);
      this.loadError.set(describeError(error));
      if (!this.manifest()) {
        this.manifest.set({
          site: DEFAULT_SITE,
          user: null,
          navigation: [],
          kapps: [],
        });
      }
    }
  }

  /** Looks a KApp up by name (exact match first, then case-insensitive). */
  findKApp(name: string | null | undefined): KAppSummary | undefined {
    if (!name) {
      return undefined;
    }
    const kapps = this.kappsByName();
    const exact = kapps.get(name);
    if (exact) {
      return exact;
    }
    const lower = name.toLowerCase();
    for (const kapp of kapps.values()) {
      if (kapp.name.toLowerCase() === lower) {
        return kapp;
      }
    }
    return undefined;
  }

  /** Downloads a KApp's code. */
  source(name: string): Promise<KAppSource> {
    return firstValueFrom(this.http.get<KAppSource>(KROGOTH_API.kapp(name)));
  }

  /** Sets the browser tab title. Without a title, restores the one from krogoth_head.html. */
  setTitle(title?: string | null): void {
    this.titleService.setTitle(
      title ? `${title} | ${this.site().name}` : this.initialTitle
    );
  }
}
