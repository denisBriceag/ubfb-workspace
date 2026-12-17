import type { Provider } from '@angular/core';
import { SessionApi } from '../data/session.api';
import { SessionStore } from '../store/session.store';

export function provideSession(): Provider[] {
  return [
    SessionApi,
    SessionStore
  ]
}
