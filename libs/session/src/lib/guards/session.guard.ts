import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { Response } from 'express';

import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import { CurrentSessionService } from '../services/current-session.service';
import { AuthenticatedRequest } from '../models/session.models';

@Injectable()
export class SessionAuthGuard implements CanActivate {
  constructor(
    private readonly _reflector: Reflector,
    private readonly _currentSession: CurrentSessionService,
  ) {}

  /**
   * @description
   * 1. Check whether this endpoint is public.
   * 2. We use this guard only for HTTP.
   * 3. Validate session via CurrentSessionService and attach authenticated identity to request.
   * */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this._reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const response = context.switchToHttp().getResponse<Response>();

    request.auth = await this._currentSession.requirePrincipal(
      request,
      response,
    );

    return true;
  }
}
