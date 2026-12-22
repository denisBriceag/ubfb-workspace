import { RpcException } from '@nestjs/microservices';

import { Metadata, status } from '@grpc/grpc-js';

import { SERVICE_TOKEN_REJECTED_KEY } from '@ubfb-workspace/service-identity';

export class ServiceTokenRejectedException extends RpcException {
  constructor(message: string) {
    const metadata = new Metadata();

    metadata.set(SERVICE_TOKEN_REJECTED_KEY, '1');

    super({ code: status.INTERNAL, message, metadata });
  }
}
