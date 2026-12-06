import { Injectable } from '@nestjs/common';

import type { EnsureUserInput } from './schemas/ensure-user.schema';
import { UserDeletedError, UserNotFoundError } from './errors/user.errors';
import { UserEntity } from './user.entity';
import { UserRepository } from './user.repository';

@Injectable()
export class UsersService {
  constructor(private readonly _userRepository: UserRepository) {}

  async ensureUser(input: EnsureUserInput): Promise<UserEntity> {
    await this._userRepository.insertIfAbsent(input.identityId);

    const user = await this._userRepository.findByIdentityIdIncludingDeleted(
      input.identityId,
    );

    if (!user) {
      throw new UserNotFoundError();
    }

    if (user.deletedAt) {
      throw new UserDeletedError(input.identityId);
    }

    return user;
  }

  async getUser(id: string): Promise<UserEntity> {
    const user = await this._userRepository.findById(id);

    if (!user) {
      throw new UserNotFoundError();
    }

    return user;
  }

  async getUserByIdentity(identityId: string): Promise<UserEntity> {
    const user = await this._userRepository.findActiveByIdentityId(identityId);

    if (!user) {
      throw new UserNotFoundError();
    }

    return user;
  }
}
