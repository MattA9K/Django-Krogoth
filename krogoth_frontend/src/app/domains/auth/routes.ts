import { Routes } from '@angular/router';
import { guestGuard } from '@/app/core/krogoth';

const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layout'),
    children: [
      {
        path: '',
        pathMatch: 'full',
        redirectTo: 'sign-in',
      },
      {
        path: 'sign-in',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/sign-in/sign-in'),
      },
      {
        path: 'sign-up',
        canActivate: [guestGuard],
        loadComponent: () => import('./features/sign-up/sign-up'),
      },
    ],
  },
];

export default routes;
