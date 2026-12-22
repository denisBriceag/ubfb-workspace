import type { Metadata } from '@grpc/grpc-js';

export const SERVICE_TOKEN_REJECTED_KEY = 'x-service-token-rejected';

export function isServiceTokenRejected(error: unknown): boolean {
  const metadata = (error as { metadata?: Metadata } | null)?.metadata;

  return (metadata?.get(SERVICE_TOKEN_REJECTED_KEY).length ?? 0) > 0;
}
