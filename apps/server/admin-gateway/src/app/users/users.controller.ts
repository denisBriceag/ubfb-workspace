import {
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
} from '@nestjs/common';
import { UsersGrpcClient } from '@ubfb-workspace/users-client';

@Controller('users')
export class UsersController {
  constructor(private readonly _usersGrpcClient: UsersGrpcClient) {}

  @Get(':id')
  async getUser(@Param('id', ParseUUIDPipe) id: string) {
    const response = await this._usersGrpcClient.getUser(id);

    if (!response.user) {
      throw new NotFoundException();
    }

    return response.user;
  }
}
