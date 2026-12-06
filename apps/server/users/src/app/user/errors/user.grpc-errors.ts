import { status } from '@grpc/grpc-js';
import { RpcException } from '@nestjs/microservices';
import { ZodError } from 'zod';

import { UserDeletedError, UserNotFoundError } from './user.errors';

export function rethrowAsGrpc(error: unknown): never {
  if (error instanceof ZodError) {
    throw new RpcException({
      code: status.INVALID_ARGUMENT,
      message: 'Invalid user request',
    });
  }

  if (error instanceof UserNotFoundError) {
    throw new RpcException({
      code: status.NOT_FOUND,
      message: 'User not found',
    });
  }

  if (error instanceof UserDeletedError) {
    throw new RpcException({
      code: status.FAILED_PRECONDITION,
      message: 'User has been deleted',
    });
  }

  throw error;
}
