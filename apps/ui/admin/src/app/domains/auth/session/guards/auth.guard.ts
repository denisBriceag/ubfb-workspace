import { inject } from '@angular/core';

import { type CanActivateChildFn, Router, type UrlTree } from '@angular/router';

import { SessionStore } from '../store/session.store';

export const authGuard: CanActivateChildFn = async (): Promise<
  boolean | UrlTree
> => {
  const session = inject(SessionStore);
  const router = inject(Router);

  const status = await session.checkSession();

  switch (status) {
    case 'authenticated':
      return true;
    case 'anonymous':
      return router.createUrlTree(['/login']);
    default:
      return router.createUrlTree(['/auth-unavailable']);
  }
};
