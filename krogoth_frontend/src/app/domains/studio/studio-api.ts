import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { KAppAccess, KROGOTH_API } from '@/app/core/krogoth';

/** A KApp as listed in the Studio. */
export type StudioKAppSummary = {
  name: string;
  title: string;
  icon: string;
  category: string | null;
  category_title: string;
  access: KAppAccess;
  weight: number;
  is_enabled: boolean;
  show_in_navigation: boolean;
  legacy: boolean;
  from_filesystem: boolean;
  modified: string | null;
};

/** A KApp with its code, as edited in the Studio. */
export type StudioKApp = StudioKAppSummary & {
  template: string;
  controller: string;
  styles: string;
  global_styles: string;
};

export type StudioCategory = {
  name: string;
  title: string;
  parent: string | null;
  icon: string;
  weight: number;
};

export type NewKApp = {
  name: string;
  title: string;
  category: string;
};

/** Staff-only KApp editing endpoints (krogoth_gantry/views/kapp_api.py). */
@Injectable({ providedIn: 'root' })
export class StudioApi {
  private http = inject(HttpClient);

  list(): Promise<StudioKAppSummary[]> {
    return firstValueFrom(
      this.http.get<StudioKAppSummary[]>(KROGOTH_API.studioKApps)
    );
  }

  get(name: string): Promise<StudioKApp> {
    return firstValueFrom(
      this.http.get<StudioKApp>(KROGOTH_API.studioKApp(name))
    );
  }

  create(kapp: NewKApp): Promise<StudioKApp> {
    return firstValueFrom(
      this.http.post<StudioKApp>(KROGOTH_API.studioKApps, kapp)
    );
  }

  save(name: string, changes: Partial<StudioKApp>): Promise<StudioKApp> {
    return firstValueFrom(
      this.http.patch<StudioKApp>(KROGOTH_API.studioKApp(name), changes)
    );
  }

  delete(name: string): Promise<void> {
    return firstValueFrom(
      this.http.delete<void>(KROGOTH_API.studioKApp(name))
    );
  }

  categories(): Promise<StudioCategory[]> {
    return firstValueFrom(
      this.http.get<StudioCategory[]>(KROGOTH_API.studioCategories)
    );
  }

  createCategory(category: {
    name: string;
    title: string;
    parent: string | null;
  }): Promise<StudioCategory> {
    return firstValueFrom(
      this.http.post<StudioCategory>(KROGOTH_API.studioCategories, category)
    );
  }
}
