# Review: Kwesi’s reply and resolve PR

## 1. A retry or second press sends another customer message — blocks merge

The route calls Sendlark before persisting a durable send intent and does not send a `clientRef`. The log shows two presses creating `msg_5004` and `msg_5005`. A timeout or double-click can therefore send twice. Use a client-generated idempotency key, persist the intent, reuse the same key on retries, prevent duplicate in-flight sends in the UI, and test ambiguous timeouts and concurrent requests. This matters most because Hannah’s top requirement is that a customer not receive a duplicate.

## 2. “Delivered” is written without evidence — blocks merge

Any JSON response is treated as success, even a 422, and the inserted row sets `delivered=true`. A 202 means queued, while later provider lookup can say failed; the log includes both the closed-window 422 and `not_on_whatsapp`. Persist distinct queued/sent/delivered/read/failed/unknown states and update them from provider status. Show staff exactly what is known. Do not say the customer received it until Sendlark reports delivery.

## 3. Inbound polling duplicates messages and can mis-handle the cursor — blocks merge

The poller inserts every returned item and advances a process-local cursor after writes. It has no unique provider message ID, durable cursor, transaction, or overlap guard. The log shows the same `next` cursor and messages repeatedly; restart also resets `after`. Add a unique inbound provider ID, persist cursor and inserts atomically, retry a cursor on failure, and test repeated/overlapping batches. A repeat must not create another visible customer message.

## 4. SQL injection and apostrophes break message persistence — blocks merge

Conversation IDs, user IDs, and message text are interpolated into SQL. A normal apostrophe in a reply causes the database error shown in the log after the provider has already accepted the message. Use parameterized queries everywhere. Make persistence and provider dispatch recoverable with an idempotent send record, and test punctuation and SQL-looking text. Never interpolate untrusted IDs or body text.

## 5. Resolve is an anonymous state-changing GET, and the thread renders untrusted HTML — blocks merge

Link prefetch triggered a GET and resolved a conversation without an intentional staff action. Use an authenticated state-changing `PATCH` or `POST`, validate the conversation, and include authorization/CSRF protections when sign-in exists. Render message bodies as text with React escaping; `dangerouslySetInnerHTML` turns customer messages into stored XSS. Add tests for method/state behavior and script-like content. This also needs a clear reopen path when a new customer message arrives.

## Also needed before merge

The polling interval in `Thread` has no cleanup and adds another timer when the selected ID changes. Add cleanup and loading/error states. The route tests only assert HTTP 200 against a mock that always returns a message ID; they miss provider errors, idempotency, delivery status, inbound duplication, and resolution behavior. Expand tests before relying on this feature in a shop shift.
