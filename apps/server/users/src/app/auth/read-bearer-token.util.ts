import { RpcException } from '@nestjs/microservices';
import { type Metadata, status } from '@grpc/grpc-js';

export function readBearerToken(metadata: Metadata, key: string): string {
  const values = metadata.get(key);

  if (values.length !== 1 || typeof values[0] !== 'string') {
    throw new RpcException({
      code: status.UNAUTHENTICATED,
      message: 'Authentication credentials missing',
    });
  }

  const match = /^Bearer ([^\s]+)$/.exec(values[0]);

  if (!match) {
    throw new RpcException({
      code: status.UNAUTHENTICATED,
      message: 'Invalid authentication credentials',
    });
  }

  return match[1];
}
