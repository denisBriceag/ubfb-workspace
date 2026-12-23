# Keycloak configuration

Keycloak is configured from the YAML files in `realms/`, applied by
[keycloak-config-cli](https://github.com/adorsys/keycloak-config-cli) through the
Admin API. Change the YAML, not the Admin Console: the next run overwrites manual
edits to anything declared here.

## Realms

| File                          | Realm             | Purpose                                                                                                                                  |
| ----------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `realms/ubfb-services.yaml`   | `UBFB`            | Service-to-service auth: `admin-gateway-s2s`, `storefront-gateway-s2s`, and the `auth.*` permissions on `backend-api`.                   |
| `realms/ubfb-admin.yaml`      | `UBFB-ADMIN`      | Staff. No self-registration. Client `admin-web-gateway`; roles `SUPER_ADMIN`, `ADMIN`, `CONTENT_MANAGER`, `ORDER_MANAGER`.               |
| `realms/ubfb-storefront.yaml` | `UBFB-STOREFRONT` | Customers. Self-registration with email verification. Client `storefront-web-gateway`; every new account gets the only role, `CUSTOMER`. |

Accounts, sessions and signing keys are separate per realm. Each realm has its own
`backend-api` client because the Auth Service requires that audience and reads roles
from `resource_access["backend-api"]`. Anonymous browsing is decided by the
storefront application; nothing in Keycloak restricts it.

**The applications still log users in through `UBFB`.** The two new realms are not
used until the changes under
[Before switching the applications](#before-switching-the-applications) are made.

## Setup

Add these to the root `.env` (see `.env.example`):

| Variable                        | Value                                                          |
| ------------------------------- | -------------------------------------------------------------- |
| `ADMIN_GATEWAY_S2S_SECRET`      | `S2S_CLIENT_SECRET` from `apps/server/admin-gateway/.env`      |
| `STOREFRONT_GATEWAY_S2S_SECRET` | `S2S_CLIENT_SECRET` from `apps/server/storefront-gateway/.env` |
| `ADMIN_WEB_GATEWAY_SECRET`      | New random value, e.g. `openssl rand -hex 32`                  |
| `STOREFRONT_WEB_GATEWAY_SECRET` | New random value                                               |

> The S2S secrets **replace** the ones in Keycloak. If they differ from the gateways'
> `.env` files, the gateways can no longer call the Auth Service.

Optional, with local defaults in the YAML: `OIDC_ADMIN_GATEWAY_REDIRECT_URI`,
`OIDC_STOREFRONT_GATEWAY_REDIRECT_URI`, `FE_ADMIN_URL`, `FE_STOREFRONT_URL`,
`SMTP_HOST`, `SMTP_PORT`, `SMTP_FROM`. Set these for any non-local environment.

Verification and password-reset emails go to port 1025 on the host by default. Any
local [Mailpit](https://mailpit.axllent.org) works. Without a mail server, customers
cannot finish registering.

## Applying changes

```bash
docker compose up -d keycloak
docker compose run --rm keycloak-config
```

The second command waits for Keycloak, applies all files, and exits non-zero on
failure. It is in the `setup` profile, so `docker compose up` never runs it.
Running it repeatedly is safe.

There is **no dry run** in keycloak-config-cli 6.6.0. Review the Git diff, and back
up first when changing `UBFB`:

```bash
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$KEYCLOAK_DB_NAME"' > ../keycloak-backup.sql
```

The backup contains password hashes and client secrets, so it is written outside the
repository.

A missing variable aborts before anything is changed. An error from Keycloak
partway through leaves earlier changes applied: fix the cause and run again.

## Verifying

```bash
# Both new realms answer
curl -s http://localhost:8080/realms/UBFB-ADMIN/.well-known/openid-configuration
curl -s http://localhost:8080/realms/UBFB-STOREFRONT/.well-known/openid-configuration

# S2S still works: expect 200 (repeat with storefront-gateway)
( set -a; . apps/server/admin-gateway/.env
  curl -s -o /dev/null -w '%{http_code}\n' \
    "$KEYCLOAK_BASE_URL/realms/$KEYCLOAK_REALM/protocol/openid-connect/token" \
    -u "$S2S_CLIENT_ID:$S2S_CLIENT_SECRET" -d grant_type=client_credentials )
```

## What a run does to existing resources

| Situation                                               | Result                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------- |
| Client or role exists in Keycloak but not in YAML       | Kept (`IMPORT_MANAGED_*: no-delete` in `compose.yaml`)        |
| Setting of a declared resource was changed by hand      | Reset to the YAML value                                       |
| Setting of a declared resource is not mentioned in YAML | Kept                                                          |
| Role on a **service account** that is not in YAML       | **Revoked**: the list under `users` is exact                  |
| Composite of a **declared realm role** not in YAML      | **Removed**: list Keycloak's defaults too, as storefront does |
| People's accounts and passwords                         | Never touched                                                 |

Deleting something from YAML therefore does not delete it from Keycloak. Remove it
in the Admin Console as well.

config-cli stores its bookkeeping in realm attributes named
`de.adorsys.keycloak.config.*`. Leave them alone.

## Adding things

- **Client:** add an entry under `clients`. For a secret, use `$(env:NAME)`, add
  `NAME:` to `keycloak-config.environment` in `compose.yaml`, and a placeholder to
  `.env.example`.
- **Service permission:** add it to `AuthRpcPermission`, to `roles.client.backend-api`
  in `ubfb-services.yaml`, and to the service accounts that need it.
- **Business role:** add it to `libs/contracts/src/auth/roles.enum.ts` and to
  `roles.client.backend-api` of the matching realm.
- **Client scope:** add it under `clientScopes`, then list it in the client's
  `defaultClientScopes`. Include the built-in scopes the client already has.
- **Realm:** copy `ubfb-admin.yaml`, change `realm`, the client and its variables,
  and pass the variables through in `compose.yaml`. Every file in `realms/` is
  applied automatically.

## Migrating manually created resources

`ubfb-services.yaml` was written from the live `UBFB` realm and declares only the
service-to-service part. These stay unmanaged, because the applications still use
them:

- clients `admin-web-gateway` and `storefront-web-gateway` in `UBFB`
- roles `SUPER_ADMIN`, `ADMIN`, `CONTENT_MANAGER`, `ORDER_MANAGER`, `CUSTOMER` on
  `backend-api` in `UBFB`
- all users

So a brand-new environment gets working S2S auth, but no user login until the
applications use the new realms. After the switch, delete the leftovers by hand.

To bring another manual resource under management, look at it in **Realm settings →
Action → Partial export**, copy only the settings you care about into YAML, and
replace secrets with `$(env:NAME)`. Never commit the raw export.

## Before switching the applications

Each service currently knows one `KEYCLOAK_REALM`. Needed first:

1. **Auth Service, login:** `OAuthService`, `OidcProvider` and `KeycloakJwks` must
   choose the realm (authorization URL, token endpoint, issuer, JWKS) by application.
2. **Auth Service, S2S:** `AuthRpcTokenVerifier` shares `KeycloakJwks` with login and
   must keep accepting only `UBFB`.
3. **Users Service:** `GrpcTokenVerifier` receives user tokens, so it must accept the
   `UBFB-ADMIN` and `UBFB-STOREFRONT` issuers.
4. **User records:** `users.identity_id` holds only the token subject. Decide whether
   to store the issuer with it, and what happens to existing users: they get a new
   subject in the new realms.
5. **Gateways:** `KEYCLOAK_REALM` is used for S2S and stays `UBFB`.
6. **Auth Service `.env`:** set `OIDC_*_GATEWAY_CLIENT_SECRET` to the new web gateway
   secrets.
7. **First staff account:** create it by hand in `UBFB-ADMIN` with the `SUPER_ADMIN`
   role. Accounts are not copied from `UBFB`.

Sessions issued by `UBFB` cannot be refreshed after the switch; users log in again.

## Security notes and limitations

- For production, set HTTPS redirect URIs and frontend URLs. The `smtpServer` block
  has no authentication or TLS; add `auth`, `user`, `password` and `starttls`.
- config-cli signs in with the Keycloak admin account from `.env`.
- Keycloak 26.8 logs that `fullScopeAllowed` is deprecated. The clients still rely on
  it to receive their `backend-api` roles; replace it with explicit scope mappings
  before the Keycloak version that removes it.
- The config-cli tag ends with the Keycloak version it was built for. Use the exact
  match if there is one, otherwise the newest build for the same minor version. The
  26.8.1 build is tested against Keycloak 26.8.4.
- Back up before changing the Keycloak image. The new version migrates the database
  on first start, and going back means restoring the backup.
