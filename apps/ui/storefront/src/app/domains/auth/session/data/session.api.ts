import { inject, DOCUMENT, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

import { AuthMeResponse } from '@ubfb-workspace/contracts/storefront-api';
import {
  asReturnDestination,
  ReturnDestination,
} from '../models/auth-session.model';

const RETURN_TO_KEY = 'ubfb:storefront:post-login-return';

@Service({ autoProvided: false })
export class SessionApi {
  private readonly _http = inject(HttpClient);
  private readonly _document = inject(DOCUMENT);

  getCurrentUser(): Observable<AuthMeResponse> {
    return this._http.get<AuthMeResponse>('/api/auth/me', {
      transferCache: false,
    });
  }

  redirectToLogin(returnTo: unknown): void {
    const destination = asReturnDestination(returnTo);
    const sessionStorage = this._document.defaultView?.window.sessionStorage;
    const window = this._document.defaultView?.window

    if (!sessionStorage || !window) {
      return;
    }

    if (destination) {
      sessionStorage.setItem(RETURN_TO_KEY, destination);
    } else {
      sessionStorage.removeItem(RETURN_TO_KEY);
    }

    window.location.assign('/api/auth/login');
  }

  takeReturnDestination(): ReturnDestination | null {
    const sessionStorage = this._document.defaultView?.window.sessionStorage;

    if (sessionStorage) {
      const saved = sessionStorage.getItem(RETURN_TO_KEY);

      sessionStorage.removeItem(RETURN_TO_KEY);

      return asReturnDestination(saved);
    }

    return null;
  }
}
