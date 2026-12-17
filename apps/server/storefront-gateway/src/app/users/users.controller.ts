import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  UseGuards,
} from '@nestjs/common';

import {
  AuthenticatedPrincipal,
  CurrentPrincipal,
  SessionAuthGuard,
} from '@ubfb-workspace/session';
import { UsersGrpcClient } from '@ubfb-workspace/users-client';

@Controller('users')
@UseGuards(SessionAuthGuard)
export class UsersController {
  constructor(private readonly _usersGrpcClient: UsersGrpcClient) {}

  @Get(':id')
  async getUser(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentPrincipal() principal: AuthenticatedPrincipal,
  ) {
    if (id !== principal.userId) {
      throw new ForbiddenException();
    }

    const response = await this._usersGrpcClient.getUser(id);

    if (!response.user) {
      throw new NotFoundException();
    }

    return response.user;
  }
}
