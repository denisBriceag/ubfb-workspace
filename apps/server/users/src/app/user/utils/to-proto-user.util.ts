import type { UserEntity } from '../user.entity';
import type { User } from '@ubfb-workspace/grpc-contracts/users';
import { toTimestamp } from './to-timestamp.util';

export function toProtoUser(entity: UserEntity): User {
  return {
    id: entity.id,
    identityId: entity.identityId,
    firstName: entity.firstName ?? undefined,
    lastName: entity.lastName ?? undefined,
    phone: entity.phone ?? undefined,
    createdAt: toTimestamp(entity.createdAt),
    updatedAt: toTimestamp(entity.updatedAt),
    updatedBy: entity.updatedBy ?? undefined,
  };
}
