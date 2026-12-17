import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { STAFF_ROLES } from '@ubfb-workspace/contracts/auth';
import { IS_PUBLIC_KEY, type AuthenticatedRequest } from '@ubfb-workspace/session';

@Injectable()
export class AdminStaffGuard implements CanActivate {
  constructor(private readonly _reflector: Reflector) {}

  /**
   * @description
   * 1. Login. If api is public, then return true
   * 2. First run SessionAuthGuard
   * 3. Proceed only if the user has at least one staff role.
   * */
  canActivate(context: ExecutionContext): boolean {
    const isPublic = this._reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const principal = request.auth;

    if (!principal) {
      throw new UnauthorizedException();
    }

    const isStaff = principal.roles.some((role) => STAFF_ROLES.has(role));

    if (!isStaff) {
      throw new ForbiddenException('Admin access is forbidden');
    }

    return true;
  }
}
