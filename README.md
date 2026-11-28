# Kerbwise shared inbox

A challenge demo shared inbox with a React/Vite frontend, Express/Node API, and PostgreSQL database. WhatsApp messaging uses the supplied Sendlark mock. The package is configured as an ES module, so the mock wrapper uses Node’s `createRequire` for its existing compressed payload loader; it still loads only its allowed `http` dependency. This is not a production-ready multi-tenant service.

## Run locally

Requirements: Node.js 18+, Docker Compose, and access to the npm registry.

1. Copy `.env.example` to `.env`.
2. Start PostgreSQL: `docker compose up -d db`. Compose exposes the container on host port `5433` so it can coexist with a locally installed PostgreSQL service on `5432`; `.env.example` is configured for this mapping.
3. Install dependencies: `npm install`.
4. Start the provider in a second terminal: `node sendlark-server.js` (calm mode).
5. Apply the schema and load the Step 1 fixture:

   ```sh
   npm run migrate
   npm run import:sample
   ```

6. Start the API and web app: `npm run dev`.
7. Open <http://localhost:5173>. The API is on port 3001 and Vite proxies `/api` to it.

To use the old inbox export and busy provider for Step 2, stop the calm provider and start `node sendlark-server.js --real`, then run `npm run import:export`. The importer merges repeated customer identity within each channel and skips source message IDs already loaded. You can repeat the import safely. Provider state is in memory and resets when the provider restarts; inbox data and the inbound cursor are in PostgreSQL.

## Commands

- `npm test` — unit, Express route, and import tests; PostgreSQL-backed route tests run when `REPLY_TEST_DATABASE_URL` is set.
- `npm run build` — TypeScript check and production web build.
- `npm run migrate` — apply the schema migration.
- `npm run import:sample` / `npm run import:export` — load the respective fixture.

The PostgreSQL-backed reply route tests run when `REPLY_TEST_DATABASE_URL` points to a PostgreSQL database. They create a uniquely named schema, apply the migration there, verify saved message/conversation state, and drop the schema afterward. Use a test database and a role with permission to create and drop schemas. With Docker Compose running, create the database once if needed, then set the variable and run the suite:

```powershell
docker compose exec -T db psql -U postgres -d postgres -c "CREATE DATABASE kerbwise_test;"
$env:REPLY_TEST_DATABASE_URL = 'postgres://postgres:postgres@localhost:5433/kerbwise_test'
npm test
```

If `kerbwise_test` already exists, skip the `CREATE DATABASE` command. Without `REPLY_TEST_DATABASE_URL`, the four PostgreSQL-specific tests do not run; the six Express route tests with the stateful SQL test database still run.

The API also applies the initial idempotent schema migration on startup. The explicit migration command is useful for setup and review.

## Reply and delivery behavior

Replies are limited to WhatsApp conversations with a customer message in the previous 24 hours. The provided sandbox has no approved templates, so older threads cannot receive free-text replies. Website conversations are readable but are not connected to the WhatsApp send API.

Each send has a stable provider `clientRef`; retrying with the same key is provider-idempotent within Sendlark’s documented 24-hour retention window. After an ambiguous outcome, retry the original request with its original key. A `202 queued` response means Sendlark accepted the request. It does **not** prove delivery. The UI displays queued, sent, delivered, read, failed, and unknown separately, and polls Sendlark for status.

The supplied mock provider generates unique numeric message IDs across restarts, while PostgreSQL still enforces unique `source_id`, `provider_id`, and `client_ref` values.

## Data and security limits

This demo has a fixed “Demo staff” sender and no sign-in, permissions, shop isolation, or staff assignment. A database guard blocks a different reply key while an earlier send is unconfirmed, but it cannot coordinate separate replies sent sequentially by different staff. Do not expose it to real customer data or use it as a live staff tool without authentication, authorization, privacy controls, operational monitoring, and staff coordination. Provider idempotency covers retries carrying the same `clientRef`, not independent staff actions.

See [FINAL-AUDIT.md](./FINAL-AUDIT.md) and [SUBMISSION-NOTE.md](./SUBMISSION-NOTE.md) for verification results and limitations. [TODO.md](./TODO.md) and [PHASE-PLAN.md](./PHASE-PLAN.md) track the work; [DECISIONS.md](./DECISIONS.md) records Step 2 trade-offs; [REVIEW.md](./REVIEW.md) and [REPLY.md](./REPLY.md) contain the Step 3 deliverables.
