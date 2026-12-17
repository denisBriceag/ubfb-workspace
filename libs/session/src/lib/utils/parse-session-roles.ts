import { Role } from '@ubfb-workspace/contracts/auth';

const knownRoles = new Set<string>(Object.values(Role));

export function parseSessionRoles(values: readonly string[]): Role[] {
  return values.filter((value): value is Role => knownRoles.has(value));
}
