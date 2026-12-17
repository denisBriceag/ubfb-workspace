# grpc-contracts

Server-only gRPC contracts: `.proto` sources and the ts-proto (NestJS) code generated from them.

- `proto/*.proto` — source of truth. Edit these, then run `pnpm nx run grpc-contracts:generate`.
- `src/generated/` — generated, do not edit.
- `grpcProtoPath(name)` — runtime path to a proto; apps must copy the protos into `<dist>/proto` (see any server app's `webpack.config.mjs`).

Imports: `@ubfb-workspace/grpc-contracts` (helpers), `@ubfb-workspace/grpc-contracts/users`, `@ubfb-workspace/grpc-contracts/auth`.

Tagged `scope:server`: browser apps cannot depend on it.
