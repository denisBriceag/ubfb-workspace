import type { Route } from '@angular/router';

export const dashboardRoutes: Route[] = [
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./overview/ui/dashboard.page').then((m) => m.DashboardPage),
  },
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'dashboard',
  },
];
