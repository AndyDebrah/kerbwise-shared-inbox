# Phase 2 — Provider integration and reply safety

**Status: In progress.** Core endpoints and local safety tests exist. Full database/provider tests remain open.

## Accomplished

- Added an inbound poller with a PostgreSQL cursor, transactional inserts/cursor advancement, stable provider message IDs, and an overlap guard.
- Added a reply endpoint using parameterized SQL, a persistent client reference, Sendlark idempotency, and explicit handling for provider rejection and ambiguous network errors.
- Added a separate provider-status poller; the database/UI distinguish queued, sent, delivered, read, failed, and unknown.
- Added checks for the 24-hour WhatsApp window and unsupported web-chat replies.
- Added a PATCH endpoint for resolve/reopen.
- Added focused tests for apostrophes/payload preservation, retry reference construction, channel/window rejection, and delivery-state distinctions.

## Requirement alignment

- **Step 1, must-haves 3–5:** reply route sends through Sendlark, persists staff messages, shows delivery states, and supports resolve/reopen.
- **Step 2, reliability:** inbound message ID uniqueness and a durable cursor address repeat batches; the reply client reference makes same-key retries provider-idempotent.
- **Step 2, judgment:** a 202 is not represented as delivery confirmation; old WhatsApp and web chats are blocked with an explanation.

## Evidence and remaining checks

- `npm run test`: 13 tests passed across three suites.
- `tsc --noEmit`: passed.
- Started the calm mock with `node sendlark-server.js`; two POSTs with the same `clientRef` returned the same provider ID. The mock ID generator now produces unique numeric IDs across provider restarts, so PostgreSQL provider-ID uniqueness remains enforced.
- Verified a reply end to end through the API: Sendlark accepted it as `queued`, the delivery poller observed `sent` and then `delivered`, and the thread displayed the confirmed status.
- API checks also covered apostrophe preservation, same-key retry deduplication, invalid conversation rollback, expired-window rejection, provider `window_closed` rejection in real mode, and resolve/reopen.
- Started `node sendlark-server.js --real`, injected an inbound message through `/dev/inbound`, and confirmed it appeared in `/v1/inbound` with the expected provider ID/cursor shape.
- Busy-provider integration tests for inbound repeats, provider errors, and concurrent retries remain open. Docker-backed migration/import and calm-provider delivery verification are complete.
- The app does not coordinate distinct simultaneous replies from separate staff identities. The fixed demo account and lack of authentication/assignment remain a known live-use limitation.
