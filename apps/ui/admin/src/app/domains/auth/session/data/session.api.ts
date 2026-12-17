import { DOCUMENT, inject, Service } from '@angular/core';
import { HttpClient } from '@angular/common/http';

import { Observable } from 'rxjs';

import { AuthMeResponse } from '@ubfb-workspace/contracts/admin-api';

@Service({ autoProvided: false })
export class SessionApi {
  private readonly _http = inject(HttpClient);
  private readonly _document = inject(DOCUMENT);

  getCurrentUser(): Observable<AuthMeResponse> {
    return this._http.get<AuthMeResponse>('/api/auth/me');
  }

  redirectToLogin(): void {
    this._document.defaultView?.window.location.assign('/api/auth/login');
  }
}
