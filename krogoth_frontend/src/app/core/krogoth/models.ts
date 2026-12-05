import { IsActiveMatchOptions } from '@angular/router';

/** Who may open a KApp. Enforced by Django; the frontend uses it for routing. */
export type KAppAccess = 'public' | 'authenticated' | 'staff';

/** The signed-in Django user, as returned by the manifest and /rest-auth/user/. */
export type KrogothUser = {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  is_staff: boolean;
  is_superuser: boolean;
};

/** Sidebar navigation entry (the same shape the Fuse navigation component uses). */
export type NavigationItem = {
  id: string;
  label: string;
  description?: string;
  route?: string;
  icon?: string;
  badge?: string;
  children?: NavigationItem[];
  disabled?: boolean;
  expanded?: boolean;
  activeOptions?: { exact: boolean } | IsActiveMatchOptions;
};

/** A KApp as listed in the manifest (no code). */
export type KAppSummary = {
  name: string;
  title: string;
  icon: string;
  access: KAppAccess;
  category: string | null;
  show_in_navigation: boolean;
};

export type SiteInfo = {
  name: string;
  tagline: string;
  version: string;
  /** Name of the KApp shown at "/". */
  home: string | null;
  /** URL of the Django admin, shown to staff users. */
  admin_url: string;
  allow_registration: boolean;
};

/** GET /krogoth_gantry/api/manifest/ */
export type Manifest = {
  site: SiteInfo;
  user: KrogothUser | null;
  navigation: NavigationItem[];
  kapps: KAppSummary[];
};

/** GET /krogoth_gantry/api/kapps/<name>/: everything needed to run a KApp. */
export type KAppSource = {
  name: string;
  title: string;
  icon: string;
  access: KAppAccess;
  /** Angular template (view.html). */
  template: string;
  /** ES module whose default export is the KApp class (controller.js). */
  controller: string;
  /** CSS scoped to the KApp (style.css). */
  styles: string;
  /** Unscoped CSS added to the page while the KApp is open (themestyle.css). */
  global_styles: string;
  /** True when the code is still AngularJS (Krogoth 1.x) and must be ported. */
  legacy: boolean;
  /** ISO timestamp of the last change, used to cache compiled KApps. */
  modified: string | null;
};
