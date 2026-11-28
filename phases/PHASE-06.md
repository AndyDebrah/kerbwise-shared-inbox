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
- Final audit verification ran `npm test` with `REPLY_TEST_DATABASE_URL` set (25 passing across six suites, including four PostgreSQL-backed reply route tests), `npx tsc --noEmit`, and `npm run build`; all exited 0. Clean-database migration, sample and repeatable legacy import, busy-provider inbound/reply/status checks, and resolve/reopen also passed. Inbound cursor fault injection and sequential cross-staff coordination remain open.

## Requirement alignment

The clean migration/import path and local app startup are verified. The final audit also verified the export repeat and selected busy-provider API workflows.

## Next action

The project is ready for assessment submission with the documented limitations in FINAL-AUDIT.md. It remains a local demo, not production-ready; authentication, sequential staff coordination, durable outbox behavior, and operational controls are needed before live use.
