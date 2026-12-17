import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SessionStore } from '../store/session.store';

const LOGIN_ERRORS: Record<string, string> = {
  cancelled: 'Sign-in was cancelled.',
  access_denied: "This account doesn't have access.",
  unavailable: 'Sign-in is temporarily unavailable. Please try again later.',
};

@Component({
  selector: 'ubfb-storefront-login',
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,

  template: `
    <section>
      <h1>Sign in to your account</h1>

      <p>Sign in to place orders and view your order history.</p>

      @if (errorMessage) {
        <p role="alert">{{ errorMessage }}</p>
      }

      <button type="button" (click)="login()">Continue to sign in</button>

      <p>You can browse products without an account.</p>

      <a routerLink="/"> Continue shopping </a>
    </section>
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
    const returnTo = this._route.snapshot.queryParamMap.get('returnTo');

    this._session.startLogin(returnTo);
  }
}
