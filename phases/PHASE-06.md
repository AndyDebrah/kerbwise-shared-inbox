# Phase 6 — Setup, verification, and handoff

**Status: Complete for the assessment demo.** Production hardening remains out of scope.

## Setup and verification

- Documented the Node.js, Docker Compose, PostgreSQL, environment, migration, import, provider, API, and frontend setup in [README.md](../README.md).
- Ran PostgreSQL through Docker Compose on host port 5433, then applied the migration and imported the sample fixture (8 source conversations, 23 messages).
- Started the provider, API, and frontend; verified API health and loaded inbox data.
- On a new isolated database, reran migration, sample import, export import, and repeated export. The repeat inserted no messages.
- Ran `npm test` with `REPLY_TEST_DATABASE_URL` configured: 25 tests passed across six suites, including four PostgreSQL-backed route tests. `npm run build` and `npx tsc --noEmit` also passed.
- Exercised selected workflows against the supplied real-mode provider mock, including inbound replay, reply retries, provider rejection, delayed status updates, and resolve/reopen. Detailed results are in [FINAL-AUDIT.md](../FINAL-AUDIT.md).

## Handoff

The project is ready for assessment submission with documented limitations. The PostgreSQL route tests require a database URL and schema create/drop permissions; README.md explains how to run them. Inbound cursor rollback on database failure and sequential replies by separate staff remain open. The app is not ready for live customer data or a production staff shift.
