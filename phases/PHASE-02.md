# Phase 2 — Provider integration and reply safety

**Status: In progress.** Core endpoints, route tests, and PostgreSQL-backed reply tests are present. Inbound fault injection and sequential cross-staff coordination remain open.

## Accomplished

- Added an inbound poller with a PostgreSQL cursor, transactional inserts/cursor advancement, stable provider message IDs, and an overlap guard.
- Added a reply endpoint using parameterized SQL, a persistent client reference, Sendlark idempotency, and explicit handling for provider rejection and ambiguous network errors.
- Added a separate provider-status poller; the database/UI distinguish queued, sent, delivered, read, failed, and unknown.
- Added checks for the 24-hour WhatsApp window and unsupported web-chat replies.
- Added a PATCH endpoint for resolve/reopen.
- Final audit added a 20-second deadline to provider requests and rejects a different client reference while a conversation has an unconfirmed `sending`/`unknown` reply; retrying the original reference remains allowed.
- Added focused tests for apostrophes/payload preservation, retry reference construction, channel/window rejection, and delivery-state distinctions.

## Requirement alignment

- **Step 1, must-haves 3–5:** reply route sends through Sendlark, persists staff messages, shows delivery states, and supports resolve/reopen.
- **Step 2, reliability:** inbound message ID uniqueness and a durable cursor address repeat batches; the reply client reference makes same-key retries provider-idempotent within the provider’s 24-hour retention window.
- **Step 2, judgment:** a 202 is not represented as delivery confirmation; old WhatsApp and web chats are blocked with an explanation.

## Evidence and remaining checks

- `npm test` with `REPLY_TEST_DATABASE_URL` pointed at a PostgreSQL test database: 25 tests passed across six suites. Four route integration tests created and dropped a unique schema; six Express route tests used a stateful SQL test database.
- `tsc --noEmit`: passed.
- Started the calm mock with `node sendlark-server.js`; two POSTs with the same `clientRef` returned the same provider ID. The mock ID generator now produces unique numeric IDs across provider restarts, so PostgreSQL provider-ID uniqueness remains enforced.
- Verified a reply end to end through the API: Sendlark accepted it as `queued`, the delivery poller observed `sent` and then `delivered`, and the thread displayed the confirmed status.
- API checks also covered apostrophe preservation, same-key retry deduplication, invalid conversation rollback, expired-window rejection, provider `window_closed` rejection in real mode, and resolve/reopen.
- Started `node sendlark-server.js --real`, injected an inbound message through `/dev/inbound`, and confirmed it appeared in `/v1/inbound` with the expected provider ID/cursor shape.
- Final audit exercised the application against the busy provider: a repeated inbound batch after provider restart produced no duplicate source IDs; a configured 503 was persisted as failed and a same-key retry succeeded with one stored row; a slow recipient took 15.2 seconds and was accepted as queued; status polling advanced a reply to `read`. This was a manual integration run, not an automated regression test.
- The timeout abort behavior and in-flight key policy have regression tests. A request that exceeds 20 seconds is aborted and marked unknown; retrying the same key is the recovery path. Route tests cover success, provider rejection, completed same-key retry, a different key during an active send, timeout state, and ambiguous acceptance recovery. PostgreSQL assertions cover persisted success/reopen, provider failure, concurrent key rejection, and ambiguous same-key retry.
- The PostgreSQL tests require `REPLY_TEST_DATABASE_URL`; without it, those four tests do not run, while all in-memory route tests still run. Inbound cursor fault injection, post-provider database failure ordering, and separate sequential replies by different staff remain open.
- The in-flight guard rejects a different key while a reply is still `sending` or `unknown`. Without staff identities or assignment, separate replies can still be sent sequentially after the earlier send is accepted; this remains a live-use limitation.
