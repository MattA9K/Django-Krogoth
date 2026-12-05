import { Route } from '@angular/router';
import { kappGuard, kappMatcher, staffGuard } from '@/app/core/krogoth';
import { Layout } from '@/app/domains/layout/layout';

export const routes: Route[] = [
  // Sign in / sign up
  {
    path: 'auth',
    loadChildren: () => import('./domains/auth/routes'),
  },

  // Everything else is shown inside the sidebar layout
  {
    path: '',
    component: Layout,
    children: [
      // Home page: the KApp named in the manifest (site.home)
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () => import('./domains/kapps/kapp-page'),
        data: { home: true },
      },

      // KApp Studio: create and edit KApps in the browser (staff only)
      {
        path: 'studio',
        canMatch: [staffGuard],
        loadChildren: () => import('./domains/studio/routes'),
      },

      // Any KApp: /<KAppName>/<optional/extra/path>
      {
        matcher: kappMatcher,
        canMatch: [kappGuard],
        loadComponent: () => import('./domains/kapps/kapp-page'),
      },

      // Not found
      {
        path: '**',
        loadComponent: () => import('./domains/errors/not-found'),
      },
    ],
  },
];
