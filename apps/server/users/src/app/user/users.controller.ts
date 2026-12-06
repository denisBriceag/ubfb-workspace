import { Controller } from '@nestjs/common';

import {
  type EnsureUserRequest,
  type EnsureUserResponse, GetUserByIdentityRequest, GetUserByIdentityResponse,
  GetUserRequest,
  GetUserResponse,
  type User,
  type UsersServiceController,
  UsersServiceControllerMethods,
} from '@ubfb-workspace/contracts';

import { ensureUserSchema } from './schemas/ensure-user.schema';
import { UsersService } from './users.service';
import { toProtoUser } from './utils/to-proto-user.util';
import { getUserByIdentitySchema, getUserSchema } from './schemas/get-user.schema';
import { rethrowAsGrpc } from './errors/user.grpc-errors';

@Controller()
@UsersServiceControllerMethods()
export class UsersController implements UsersServiceController {
  constructor(private readonly _usersService: UsersService) {}

  async ensureUser(request: EnsureUserRequest): Promise<EnsureUserResponse> {
    const input = ensureUserSchema.parse(request);
    const user = await this._usersService.ensureUser(input);

    return {
      user: toProtoUser(user),
    };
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
      const user = await this._usersService.getUserByIdentity(
        input.identityId,
      );

      return {
        user: toProtoUser(user),
      };
    } catch (error) {
      return rethrowAsGrpc(error);
    }
  }
}
