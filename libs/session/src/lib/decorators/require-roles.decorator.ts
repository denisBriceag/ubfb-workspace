import { SetMetadata } from '@nestjs/common';

import type { Role } from '@ubfb-workspace/contracts/auth';

export const REQUIRED_ROLES_KEY = 'ubfb:auth:required-roles';

/**
 * At least one role must match.
 */
export const RequireRoles = (
  ...roles: Role[]
): MethodDecorator & ClassDecorator => SetMetadata(REQUIRED_ROLES_KEY, roles);
