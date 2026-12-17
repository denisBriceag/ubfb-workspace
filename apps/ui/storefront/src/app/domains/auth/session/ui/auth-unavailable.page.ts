import { Component, inject } from '@angular/core';

import { ActivatedRoute, Router } from '@angular/router';

import { SessionStore } from '../store/session.store';
import { asReturnDestination } from '../models/auth-session.model';

@Component({
  selector: 'ubfb-auth-unavailable',
  template: `
    <h1>Unable to verify your session</h1>

    <p>You can continue browsing the store.</p>

    <button type="button" [disabled]="session.isLoading()" (click)="retry()">
      Retry
    </button>

    <a href="/">Continue shopping</a>
  `,
})
export class AuthUnavailablePage {
  readonly session = inject(SessionStore);

  private readonly _router = inject(Router);
  private readonly _route = inject(ActivatedRoute);

  async retry(): Promise<void> {
    const status = await this.session.checkSession(true);

    const returnTo = asReturnDestination(
      this._route.snapshot.queryParamMap.get('returnTo'),
    );

    if (status === 'authenticated') {
      await this._router.navigateByUrl(returnTo ?? '/');
    } else if (status === 'anonymous') {
      await this._router.navigate(['/login'], {
        queryParams: returnTo ? { returnTo } : {},
      });
    }
  }
}
