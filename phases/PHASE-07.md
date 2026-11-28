# Phase 7 — Functional inbox interactions

**Status:** Complete for the local demo UI and selected provider workflows.

## Accomplished

- Added a typed frontend service layer in `src/api.ts` for conversation lists, thread messages, replies, and resolve/reopen updates.
- Connected conversation selection to the existing `/api/conversations/:id/messages` route and updated the header from the selected record.
- Added real All and Waiting filters using the backend-computed `waiting` state. The list endpoint now returns `waiting` based on the latest customer and staff activity.
- Added loading, empty, error, and refresh states for the list and thread.
- Ambiguous backend send failures now mark the pending message `unknown` with a retry-safe error instead of leaving it indefinitely as `sending`.
- Connected the composer to the reply endpoint, preserving the retry key and draft when the provider result is ambiguous. Successful responses are inserted into the active thread immediately.
- Connected Resolve/Reopen to the backend and update the local list state while refreshing persisted data.
- Preserved selection while polling and guarded thread responses against stale requests when switching customers quickly.
- Explicitly kept the conversation list and thread body independently scrollable with `min-height: 0` on both flex children.

## Verification

- `npx tsc --noEmit`: passed.
- Final audit `npm test` with PostgreSQL enabled: 25 tests passed across six suites.
- Live API returned the imported 31 conversations, including 15 waiting records.
- Live frontend returned HTTP 200.
- Earlier browser smoke checks passed customer selection and resolve; final verification used the imported dataset and refreshed counts below.
- Final browser verification used the real-export dataset: All showed 31 conversations and Waiting showed 15; selection, refresh, independent list/thread layout, reply, delivery state, resolve, reopen, and web-chat blocking all worked.
- Reply success was verified in the browser: the new message appeared immediately, then changed from accepted to provider-confirmed delivery while polling.
- Resolve and Reopen were both exercised in the browser; the conversation status label and list tag changed correctly.
- Final audit automated evidence is 25 passing tests, including Express route and PostgreSQL persistence/concurrency tests; selected API evidence includes provider status transitions, same-key retry, rejection, rollback, and health checks; the production build exited 0.
- The browser outage check stopped the API and showed the `Inbox connection issue` indicator, request error, and empty state; after restart the health check returned `{"ok":true}` and the inbox recovered. Refresh was exercised after recovery.
- Independent scrolling is implemented in the conversation list and thread body with separate overflow containers; this is code-verified, while a pixel-level scroll measurement was not captured.

## Remaining limitation

Selected busy-provider behavior—including inbound replay, provider failure/retry, slow response, and status polling—was exercised in the final audit. Inbound cursor rollback on database failure and separate sequential replies from different staff remain unverified/unsupported. The database uniqueness constraint for provider/source IDs remains active.
