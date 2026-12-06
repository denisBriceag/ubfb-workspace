import type { MigrationInterface } from 'typeorm';

import { CreateUsersTable1795111202854 } from './1795111202854-CreateUsersTable';
import { AddUserAuditFields1795112634542 } from './1795112634542-AddUserAuditFields';

/**
 * Register every migration here, in chronological order.
 * `migration:generate` / `migration:create` only write the file — add the class to this list.
 */
export const usersMigrations: (new () => MigrationInterface)[] = [
  CreateUsersTable1795111202854,
  AddUserAuditFields1795112634542,
];
