import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import type { Role } from '@ubfb-workspace/contracts/auth';

import { REQUIRED_ROLES_KEY } from '../decorators/require-roles.decorator';
import { AuthenticatedRequest } from '../models/session.models';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly _reflector: Reflector) {}

  /**
   * @description
   * 1. Get required roles from the endpoint. If no roles were mentioned we pass through.
   * 2. Get authenticated request.
   * 3. ANY of the declared roles is enough.
   * */
  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this._reflector.getAllAndOverride<Role[]>(
      REQUIRED_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = request.auth;

    if (!principal) {
      throw new UnauthorizedException('Authentication required');
    }

    const hasRequiredRole = requiredRoles.some((role) =>
      principal.roles.includes(role),
    );

    if (!hasRequiredRole) {
      throw new ForbiddenException('Insufficient permissions');
    }

    return true;
  }
}
