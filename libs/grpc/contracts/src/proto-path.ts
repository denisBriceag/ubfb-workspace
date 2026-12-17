import { join } from 'node:path';

export type GrpcProto = 'users' | 'auth';

export function grpcProtoPath(name: GrpcProto): string {
  return join(__dirname, 'proto', `${name}.proto`);
}
