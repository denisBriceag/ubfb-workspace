import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { SessionStore } from '../store/session.store';



export const requireCustomerSessionGuard: CanActivateFn = (_route, state) => {
  const session = inject(SessionStore);
  const router = inject(Router);

  return session.checkSession().then((status) => {
    if (status === 'authenticated') {
      return true;
    }

    const returnTo = state.url.split(/[?#]/)[0];

    if (status === 'anonymous') {
      return router.createUrlTree(['/login'], {
        queryParams: { returnTo },
      });
    }

    return router.createUrlTree(['/auth-unavailable'], {
      queryParams: { returnTo },
    });
  });
};
