import type { Route } from '@angular/router';
import { ShellComponent } from './shell/shell.component';
import { provideSession } from './domains/auth/session';
import { HomeComponent } from './domains/home/ui/home.component';

export const appRoutes: Route[] = [
  {
    path: '',
    component: ShellComponent,
    providers: [...provideSession()],
    children: [
      { path: '', pathMatch: 'full', component: HomeComponent },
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
    ],
  },
];
