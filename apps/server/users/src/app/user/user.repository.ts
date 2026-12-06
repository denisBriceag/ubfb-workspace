import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';

import { UserEntity } from './user.entity';

@Injectable()
export class UserRepository {
  constructor(
    @InjectRepository(UserEntity)
    private readonly _repository: Repository<UserEntity>,
  ) {}

  async insertIfAbsent(identityId: string): Promise<void> {
    await this._repository
      .createQueryBuilder()
      .insert()
      .into(UserEntity)
      .values({
        identityId,
      })
      .orIgnore()
      .execute();
  }

  findByIdentityIdIncludingDeleted(
    identityId: string,
  ): Promise<UserEntity | null> {
    return this._repository.findOne({
      where: {
        identityId,
      },
      withDeleted: true,
    });
  }

  findById(id: string): Promise<UserEntity | null> {
    return this._repository.findOne({
      where: { id },
    });
  }

  findActiveByIdentityId(identityId: string): Promise<UserEntity | null> {
    return this._repository.findOne({
      where: { identityId },
    });
  }
}
