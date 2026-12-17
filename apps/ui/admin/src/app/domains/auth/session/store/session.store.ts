import { computed, inject } from '@angular/core';

import { HttpErrorResponse } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';
import type { AuthSessionState, AuthStatus } from '../models/auth-session.model';
import { SessionApi } from '../data/session.api';


const initialState: AuthSessionState = {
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
    let inFlight: Promise<AuthStatus> | null = null;

    return {
      startLogin(): void {
        api.redirectToLogin();
      },
      async checkSession(force = false): Promise<AuthStatus> {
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

        const operation = (async (): Promise<AuthStatus> => {
          try {
            const user = await firstValueFrom(api.getCurrentUser());

            patchState(store, {
              user,
              status: 'authenticated',
            });

            return 'authenticated';
          } catch (error: unknown) {
            const httpStatus =
              error instanceof HttpErrorResponse ? error.status : 0;
            const nextStatus: AuthStatus =
              httpStatus === 401
                ? 'anonymous'
                : httpStatus === 403
                  ? 'forbidden'
                  : 'unavailable';

            patchState(store, {
              user: null,
              status: nextStatus,
            });

            return nextStatus;
          }
        })();

        inFlight = operation;

        try {
          return await operation;
        } finally {
          if (inFlight === operation) {
            inFlight = null;
          }
        }
      },
    };
  }),
);
