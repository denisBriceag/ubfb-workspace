import { randomUUID } from 'node:crypto';

import {
  HttpException,
  Inject,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';

import { status } from '@grpc/grpc-js';

import {
  AUTH_REFRESH_APPLICATION,
  REFRESH_BEFORE_MS,
} from './auth-session.constants';
import { AuthenticationApplication } from '@ubfb-workspace/grpc-contracts/auth';
import {
  parseSessionRoles,
  SessionRecord,
  SessionStore,
} from '@ubfb-workspace/session';
import { AuthGrpcClient } from '@ubfb-workspace/auth-client';
import { isServiceTokenRejected } from '@ubfb-workspace/service-identity';

const WAIT_INTERVAL_MS = 250;
const MAX_WAIT_MS = 18_000;

const sleep = (milliseconds: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });

@Injectable()
export class AuthenticatedSessionService {
  constructor(
    private readonly _sessions: SessionStore,
    private readonly _authGrpcClient: AuthGrpcClient,
    @Inject(AUTH_REFRESH_APPLICATION)
    private readonly _application: AuthenticationApplication,
  ) {}

  async getFreshSession(sessionId: string): Promise<SessionRecord> {
    try {
      return await this._refreshInternal(sessionId);
    } catch (error) {
      if (error instanceof HttpException) {
        throw error;
      }

      throw new ServiceUnavailableException(
        'Session refresh infrastructure unavailable',
      );
    }
  }

  /**
   * @description Returns a session with an access token that
   * remains valid beyond the refresh safety window.
   */
  private async _refreshInternal(sessionId: string): Promise<SessionRecord> {
    const deadline = Date.now() + MAX_WAIT_MS;
    let retriedServiceToken = false;

    while (Date.now() < deadline) {
      const current = await this._readSession(sessionId);

      if (current.accessExpiresAt > Date.now() + REFRESH_BEFORE_MS) {
        return current;
      }

      const metadata = await this._authGrpcClient.createServiceMetadata();
      const owner = randomUUID();
      const acquired = await this._sessions.tryAcquireRefreshLock(
        sessionId,
        owner,
      );

      if (!acquired) {
        await sleep(WAIT_INTERVAL_MS);

        continue;
      }

      try {
        const locked = await this._readSession(sessionId);

        if (locked.accessExpiresAt > Date.now() + REFRESH_BEFORE_MS) {
          return locked;
        }

        let refreshed: Awaited<ReturnType<AuthGrpcClient['refreshTokens']>>;

        try {
          refreshed = await this._authGrpcClient.refreshTokens(
            {
              application: this._application,
              refreshToken: locked.refreshToken,
              expectedIdentityId: locked.identityId,
              originalIdToken: locked.idToken,
            },
            metadata,
          );
        } catch (error) {
          if (!retriedServiceToken && isServiceTokenRejected(error)) {
            retriedServiceToken = true;

            continue;
          }

          const grpcCode = (error as { code?: unknown } | null)?.code;

          if (
            grpcCode === status.UNAUTHENTICATED ||
            grpcCode === status.PERMISSION_DENIED
          ) {
            const revoked = await this._sessions.revokeIfRefreshUnchanged(
              sessionId,
              owner,
              locked.refreshToken,
            );

            if (revoked) {
              throw new UnauthorizedException(
                'Authentication expired or revoked',
              );
            }

            continue;
          }

          throw new ServiceUnavailableException(
            'Unable to refresh authentication',
          );
        }

        const roles = parseSessionRoles(refreshed.roles);
        const now = Date.now();
        const refreshExpiresAt = now + refreshed.refreshExpiresIn * 1000;

        if (refreshed.refreshExpiresIn <= 0) {
          const revoked = await this._sessions.revokeIfRefreshUnchanged(
            sessionId,
            owner,
            locked.refreshToken,
          );

          if (revoked) {
            throw new UnauthorizedException('Refresh token lifetime exhausted');
          }

          continue;
        }

        const committed = await this._sessions.commitRefresh(
          sessionId,
          owner,
          locked.refreshToken,
          locked.createdAt,
          {
            accessToken: refreshed.accessToken,
            refreshToken: refreshed.refreshToken,
            accessExpiresAt: now + refreshed.accessExpiresIn * 1000,
            refreshExpiresAt,
            roles,
          },
        );

        if (!committed) {
          continue;
        }

        return this._readSession(sessionId);
      } finally {
        try {
          await this._sessions.releaseRefreshLock(sessionId, owner);
        } catch {
          // Record a sanitized operational metric
          // here in production, without credentials.
        }
      }
    }

    throw new ServiceUnavailableException(
      'Session refresh did not complete in time',
    );
  }

  private async _readSession(sessionId: string): Promise<SessionRecord> {
    let session: SessionRecord | null;

    try {
      session = await this._sessions.get(sessionId);
    } catch {
      throw new ServiceUnavailableException('Session storage unavailable');
    }

    if (!session || session.refreshExpiresAt <= Date.now()) {
      throw new UnauthorizedException('Session expired or revoked');
    }

    return session;
  }
}
