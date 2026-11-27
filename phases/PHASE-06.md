# Phase 6 — Local setup and handoff

**Status:** Complete for the local challenge handoff. Production hardening remains intentionally out of scope.

## Accomplished

- Confirmed Docker CLI is installed and the Docker engine responds (`29.9.3`).
- Confirmed PostgreSQL 19 is installed as a running Windows service and accepts connections on `127.0.0.1:5432`.
- Created the project `.env` from `.env.example`.
- Initially used the Windows PostgreSQL service as a fallback, but Docker is the project’s configured database path. To avoid port conflict with that service on `5432`, Compose now maps the container’s port `5432` to host port `5433`.
- After several incomplete image downloads (`unexpected EOF`), `postgres:16-alpine` pulled successfully and the Docker container started.
- Pointed `.env` and `.env.example` to the Compose database on port `5433`.
- Applied the migration successfully and imported the sample fixture: 8 conversations and 23 messages.
- Reinstalled locked Node dependencies after stopping the API process that had a build tool file locked. The normal npm command shims are available again.
- Started the Sendlark calm provider, API, and Vite web app. Verified Vite returned HTTP 200, `/api/health` returned `{ "ok": true }`, and the API returned the imported conversations. Opened the inbox at `http://localhost:5173`.
- Ran `npm run build` successfully after reinstalling the locked dependencies.
- Final verification repeated `npm test` (13 passing), `npx tsc --noEmit`, `npm run build`, Docker health, migration, sample import, real-export import twice, API health, API reply/delivery checks, and browser workflow checks. The remaining open items are the busy-provider integration cases listed in Phase 2.

## Requirement alignment

This completes the local database, migration, sample import, and app startup requirements. The Docker database is available for further Step 2 real-export verification.

## Next action

The local challenge handoff is complete. The app remains a local challenge demo, not production-ready; authentication, staff coordination, durable outbox behavior, and operational controls are still needed before live use.
