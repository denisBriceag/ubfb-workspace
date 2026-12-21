import type { Metadata } from '@grpc/grpc-js';

export interface GrpcServiceCaller {
  clientId: string;
  subject: string;
}

export const GRPC_CALLER = Symbol('grpc-caller');

export type AuthenticatedGrpcMetadata = Metadata & {
  [GRPC_CALLER]?: GrpcServiceCaller;
};
