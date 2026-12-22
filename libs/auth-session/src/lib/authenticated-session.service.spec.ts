import 'reflect-metadata';

import { Metadata, status } from '@grpc/grpc-js';

import type { AuthGrpcClient } from '@ubfb-workspace/auth-client';
import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';
import type { SessionStore } from '@ubfb-workspace/session';

import { AuthenticatedSessionService } from './authenticated-session.service';

describe('AuthenticatedSessionService', () => {
  it('gets the service token before taking the refresh lock', async () => {
    const events: string[] = [];
    const metadata = {};
    let session = {
      identityId: 'user-1',
      idToken: 'id',
      refreshToken: 'current',
      accessExpiresAt: 0,
      refreshExpiresAt: Date.now() + 1_800_000,
    };
    const sessions = {
      get: async () => session,
      tryAcquireRefreshLock: async () => {
        events.push('lock');

        return true;
      },
      commitRefresh: async (...args: unknown[]) => {
        session = { ...session, ...(args[4] as Partial<typeof session>) };

        return true;
      },
      releaseRefreshLock: async () => {
        events.push('unlock');
      },
    } as unknown as SessionStore;
    const refreshTokens = vi.fn(async () => {
      events.push('refresh');

      return {
        accessToken: 'access',
        refreshToken: 'rotated',
        accessExpiresIn: 300,
        refreshExpiresIn: 1800,
        roles: ['CUSTOMER'],
      };
    });
    const client = {
      createServiceMetadata: async () => {
        events.push('service-token');

        return metadata;
      },
      refreshTokens,
    } as unknown as AuthGrpcClient;

    const fresh = await new AuthenticatedSessionService(
      sessions,
      client,
      AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
    ).getFreshSession('session-1');

    expect(fresh.refreshToken).toBe('rotated');
    expect(events).toEqual(['service-token', 'lock', 'refresh', 'unlock']);
    expect(refreshTokens).toHaveBeenCalledWith(expect.anything(), metadata);
  });

  it.each([
    ['recovers when the new service token is accepted', 1, 2],
    ['gives up after one retry', 2, 2],
  ])('%s, without revoking', async (_name, rejections, expectedCalls) => {
    const events: string[] = [];
    const trailers = new Metadata();

    trailers.set('x-service-token-rejected', '1');

    let session = {
      refreshToken: 'current',
      accessExpiresAt: 0,
      refreshExpiresAt: Date.now() + 1_800_000,
    };
    const revoke = vi.fn();
    const sessions = {
      get: async () => session,
      tryAcquireRefreshLock: async () => events.push('lock') > 0,
      releaseRefreshLock: async () => events.push('unlock'),
      revokeIfRefreshUnchanged: revoke,
      commitRefresh: async (...args: unknown[]) => {
        session = { ...session, ...(args[4] as Partial<typeof session>) };

        return true;
      },
    } as unknown as SessionStore;
    let calls = 0;
    const client = {
      createServiceMetadata: async () => {
        events.push('service-token');

        return new Metadata();
      },
      refreshTokens: async () => {
        if (++calls <= rejections) {
          throw Object.assign(new Error('rejected'), {
            code: status.INTERNAL,
            metadata: trailers,
          });
        }

        return {
          accessToken: 'access',
          refreshToken: 'rotated',
          accessExpiresIn: 300,
          refreshExpiresIn: 1800,
          roles: ['CUSTOMER'],
        };
      },
    } as unknown as AuthGrpcClient;
    const result = new AuthenticatedSessionService(
      sessions,
      client,
      AuthenticationApplication.AUTHENTICATION_APPLICATION_STOREFRONT,
    ).getFreshSession('session-1');

    if (rejections === 1) {
      await expect(result).resolves.toMatchObject({ refreshToken: 'rotated' });
    } else {
      await expect(result).rejects.toMatchObject({ status: 503 });
    }

    expect(calls).toBe(expectedCalls);
    expect(events).toEqual([
      'service-token',
      'lock',
      'unlock',
      'service-token',
      'lock',
      'unlock',
    ]);
    expect(revoke).not.toHaveBeenCalled();
  });
});
