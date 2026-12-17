export enum Role {
  SUPER_ADMIN = 'SUPER_ADMIN',
  ADMIN = 'ADMIN',
  CONTENT_MANAGER = 'CONTENT_MANAGER',
  ORDER_MANAGER = 'ORDER_MANAGER',
  CUSTOMER = 'CUSTOMER',
}

/** Roles allowed into the admin application. */
export const STAFF_ROLES: ReadonlySet<Role> = new Set([
  Role.SUPER_ADMIN,
  Role.ADMIN,
  Role.CONTENT_MANAGER,
  Role.ORDER_MANAGER,
]);
