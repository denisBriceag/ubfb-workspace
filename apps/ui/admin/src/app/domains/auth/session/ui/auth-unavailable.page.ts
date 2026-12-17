import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { Router } from '@angular/router';

import { SessionStore } from '../store/session.store';

@Component({
  selector: 'ubfb-admin-auth-unavailable',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main>
      @if (session.status() === 'forbidden') {
        <h1>Access denied</h1>

        <p>Your account doesn't have access to the administration panel.</p>
      } @else {
        <h1>Authentication unavailable</h1>

        <p>We couldn't verify your session. Please try again.</p>

        <button
          type="button"
          [disabled]="session.isLoading()"
          (click)="retry()"
        >
          {{ session.isLoading() ? 'Checking...' : 'Retry' }}
        </button>
      }
    </main>
  `,
})
export class AuthUnavailablePage {
  readonly session = inject(SessionStore);
  private readonly _router = inject(Router);

  async retry(): Promise<void> {
    const status = await this.session.checkSession(true);

    if (status === 'authenticated') {
      await this._router.navigateByUrl('/dashboard');
    }

    if (status === 'anonymous') {
      await this._router.navigateByUrl('/login');
    }
  }
}
