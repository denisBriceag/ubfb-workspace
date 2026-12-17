import { computed, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
  signalStore,
  withState,
  withComputed,
  withMethods,
  patchState,
} from '@ngrx/signals';
import type { SessionStatus, SessionState } from '../models/auth-session.model';
import { SessionApi } from '../data/session.api';

const initialState: SessionState = {
  user: null,
  status: 'unknown',
};

export const SessionStore = signalStore(
  withState(initialState),
  withComputed(({ status }) => ({
    isAuthenticated: computed(() => status() === 'authenticated'),
    isLoading: computed(() => status() === 'loading'),
  })),
  withMethods((store, api = inject(SessionApi)) => {
    let inFlight: Promise<SessionStatus> | null = null;

    return {
      startLogin(returnTo?: string | null): void {
        api.redirectToLogin(returnTo);
      },
      takeReturnDestination() {
        return api.takeReturnDestination();
      },
      async checkSession(force = false): Promise<SessionStatus> {
        if (inFlight) {
          return inFlight;
        }

        const current = store.status();

        if (
          !force &&
          (current === 'authenticated' || current === 'anonymous')
        ) {
          return current;
        }

        patchState(store, {
          status: 'loading',
        });

        const request = (async (): Promise<SessionStatus> => {
          try {
            const user = await firstValueFrom(api.getCurrentUser());

            patchState(store, {
              user,
              status: 'authenticated',
            });

            return 'authenticated';
          } catch (error: unknown) {
            const status: SessionStatus =
              error instanceof HttpErrorResponse && error.status === 401
                ? 'anonymous'
                : 'unavailable';

            patchState(store, {
              user: null,
              status,
            });

            return status;
          }
        })();

        inFlight = request;

        try {
          return await request;
        } finally {
          if (inFlight === request) {
            inFlight = null;
          }
        }
      },
    };
  }),
);
