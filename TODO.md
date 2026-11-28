# Inbox project work plan

Use this checklist to keep implementation aligned with `inbox-brief.md`, `inbox-api-notes.md`, the export, PR, and log. A phase is complete only when its acceptance checks pass and its report in `phases/` is updated.

## Phase 1 — Data foundation and legacy import

- [x] Add PostgreSQL schema migration for conversations, messages, source IDs, provider state, and delivery state.
- [x] Add timestamp and customer identity normalization for the old export.
- [x] Add import commands for the sample and full export; preserve legacy conversation/message IDs.
- [x] Test real-export record count, message rows, expected identity groups, exact repeated message IDs, and timestamp parsing.
- [x] Make the importer skip exact repeated source messages and fail on a same-ID content conflict.
- [x] Confirm duplicate customer identities merge without losing any messages or resolution state.
- [x] Add identity-normalization and timestamp tests; run them.
- [x] Validate migration and repeat-import against PostgreSQL.

## Phase 2 — Provider integration and reply safety

- [x] Add inbound polling with a persisted cursor and idempotent provider message IDs.
- [x] Add reply and resolve/reopen endpoints using parameterized SQL.
- [x] Add stable provider `clientRef`, visible delivery states, and 24-hour/web-channel guards.
- [x] Add focused unit tests for the send payload/client reference, apostrophes, closed windows, channels, and distinct delivery states.
- [x] Add PostgreSQL-backed reply route tests for provider rejection, idempotent retry after an ambiguous outcome, and concurrent different-key rejection.
- [ ] Add database/provider fault-injection tests for inbound cursor rollback and provider/database failure ordering.
- [x] Verify calm-provider repeated POSTs with the same `clientRef` return the same provider ID.
- [x] Smoke-check `/dev/inbound` and `/v1/inbound` against the busy provider mode.
- [x] Exercise the application poller and status updates end to end against the busy `--real` provider; duplicate inbound replay, a 503 retry, same-key retry, and a slow response were observed in the final audit.
- [ ] Reconcile concurrency/race conditions and error recovery.

## Phase 3 — Shared inbox interface

- [x] Add a React inbox with waiting conversations above other conversations, thread history, reply composer, and resolve/reopen controls.
- [x] Refresh conversation list and active thread while the inbox is open; distinguish legacy staff messages from provider delivery states.
- [x] Check rendering for text, image messages, delivery failures, and reopened customer activity.
- [x] Confirm disabled/blocked reply states explain why the message cannot be sent.
- [x] Connect selection, filters, replies, resolve/reopen, refresh, loading/error states, and independent scrolling; see `phases/PHASE-07.md`.

## Phase 4 — Step 2 real conditions

- [x] Import `conversations-export.json` into Docker PostgreSQL; provider-mode smoke checks are recorded in Phase 2.
- [x] Verify identity merges, message history, and repeat-safe import. Busy inbound polling and reply statuses remain integration-test follow-up.
- [x] Write `DECISIONS.md` with findings, tradeoffs, omissions, and questions for Kerbwise.
- [x] Run the real export through PostgreSQL and verify five identity merges and 168 distinct export messages (one duplicate export row is intentionally skipped).

## Phase 5 — Step 3 review and customer communication

- [x] Write `REVIEW.md` with the five highest-impact PR problems, ranked, with merge-blocking decisions and teaching explanations.
- [x] Write `REPLY.md` to Hannah in 120 words or fewer, answering whether the inbox is safe for the 3pm shift and what “sent” means.
- [x] Record Step 3 completion and evidence in `phases/PHASE-05.md`.

## Phase 6 — Finish and handoff

- [x] Write a quick-start `README.md` and verify its commands against the Docker-backed local setup.
- [x] Start Docker PostgreSQL on host port 5433, apply the migration, import the sample, and start the local provider/API/web app.
- [x] Run test suite and TypeScript check; record results and any environment limitations.
- [x] Get a successful production build in the current environment.
- [x] Write a concise submission note: completed steps, omissions and reasons, and next work.
- [x] Record AI assistance and what was reviewed/changed.
- [x] Add a phase report whenever a phase is completed; keep in-progress reports current.
