import type { Route } from '@angular/router';
import { authGuard, provideSession } from './domains/auth/session';

export const appRoutes: Route[] = [
  {
    path: '',
    providers: [...provideSession()],
    children: [
      {
        path: 'login',
        loadComponent: () =>
          import('./domains/auth/session/ui/login.page').then(
            (m) => m.LoginPage,
          ),
      },
      {
        path: 'auth-unavailable',
        loadComponent: () =>
          import('./domains/auth/session/ui/auth-unavailable.page').then(
            (m) => m.AuthUnavailablePage,
          ),
      },
      {
        path: '',
        canActivateChild: [authGuard],
        loadChildren: () => import('./domains/dashboard/dashboard.routes').then(m => m.dashboardRoutes)
      },
    ],
  },
];
