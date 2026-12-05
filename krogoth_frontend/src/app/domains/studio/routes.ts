import { CanDeactivateFn, Routes } from '@angular/router';
import Studio from './studio';

const confirmLeave: CanDeactivateFn<Studio> = (studio) => studio.canLeave();

const routes: Routes = [
  {
    path: '',
    component: Studio,
    canDeactivate: [confirmLeave],
    title: 'KApp Studio',
  },
  {
    path: ':name',
    component: Studio,
    canDeactivate: [confirmLeave],
    title: 'KApp Studio',
  },
];

export default routes;
