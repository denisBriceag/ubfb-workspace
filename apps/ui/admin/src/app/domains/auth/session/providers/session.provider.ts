import type { Provider } from '@angular/core';
import { SessionStore } from '../store/session.store';
import { SessionApi } from '../data/session.api';

export function provideSession(): Provider[] {
  return [SessionApi, SessionStore];
}
