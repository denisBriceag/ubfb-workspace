import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { ActivatedRoute } from '@angular/router';

import { SessionStore } from '../store/session.store';

const LOGIN_ERRORS: Record<string, string> = {
  cancelled: 'Sign-in was cancelled.',
  access_denied: "This account doesn't have access.",
  unavailable: 'Sign-in is temporarily unavailable. Please try again later.',
};

@Component({
  selector: 'ubfb-admin-login',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      <h1>UBFB Administration</h1>

      <p>Sign in to access the administration panel.</p>

      @if (errorMessage) {
        <p role="alert">{{ errorMessage }}</p>
      }

      <button type="button" (click)="login()">Sign in</button>
    </main>
  `,
})
export class LoginPage {
  private readonly _session = inject(SessionStore);
  private readonly _route = inject(ActivatedRoute);
  private readonly _error = this._route.snapshot.queryParamMap.get('error');
  readonly errorMessage =
    this._error &&
    (LOGIN_ERRORS[this._error] ?? 'Sign-in failed. Please try again.');

  login(): void {
    this._session.startLogin();
  }
}
