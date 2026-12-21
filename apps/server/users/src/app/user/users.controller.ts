import { Controller, UseGuards } from '@nestjs/common';

import {
  EnsureUserRequest,
  EnsureUserResponse,
  GetUserByIdentityRequest,
  GetUserByIdentityResponse,
  GetUserRequest,
  GetUserResponse,
  UsersServiceController,
  UsersServiceControllerMethods,
} from '@ubfb-workspace/grpc-contracts/users';

import { ensureUserSchema } from './schemas/ensure-user.schema';
import { UsersService } from './users.service';
import { toProtoUser } from './utils/to-proto-user.util';
import {
  getUserByIdentitySchema,
  getUserSchema,
} from './schemas/get-user.schema';
import { rethrowAsGrpc } from './errors/user.grpc-errors';
import { EnsureSelfGuard } from '../auth/guards/ensure-self.guard';

@Controller()
@UsersServiceControllerMethods()
export class UsersController implements UsersServiceController {
  constructor(private readonly _usersService: UsersService) {}

  @UseGuards(EnsureSelfGuard)
  async ensureUser(request: EnsureUserRequest): Promise<EnsureUserResponse> {
    try {
      const input = ensureUserSchema.parse(request);
      const user = await this._usersService.ensureUser(input);

      return {
        user: toProtoUser(user),
      };
    } catch (error) {
      return rethrowAsGrpc(error);
    }
  }

  async getUser(request: GetUserRequest): Promise<GetUserResponse> {
    try {
      const input = getUserSchema.parse(request);
      const user = await this._usersService.getUser(input.id);

      return {
        user: toProtoUser(user),
      };
    } catch (error) {
      return rethrowAsGrpc(error);
    }
  }

  async getUserByIdentity(
    request: GetUserByIdentityRequest,
  ): Promise<GetUserByIdentityResponse> {
    try {
      const input = getUserByIdentitySchema.parse(request);
      const user = await this._usersService.getUserByIdentity(input.identityId);

      return {
        user: toProtoUser(user),
      };
    } catch (error) {
      return rethrowAsGrpc(error);
    }
  }
}
