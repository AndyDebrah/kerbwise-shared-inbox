# Kerbwise Shared Inbox — final engineering audit

Audit date: 2026-11-27. Repository: `AndyDebrah/kerbwise-shared-inbox`.

## A. Executive verdict

**READY FOR SUBMISSION WITH DOCUMENTED LIMITATIONS.** The earlier submission blocker—missing automated message-send coverage—is addressed. Six Express route tests and four PostgreSQL-backed route tests cover success, provider rejection, same-key retry, concurrent different-key rejection, timeout, and ambiguous provider acceptance. The complete run passed 25 tests with `REPLY_TEST_DATABASE_URL` configured. The app remains an assessment demo and is not safe as a live staff tool. Sequential similar replies from separate staff are not coordinated; same-key idempotency does not prevent two independent staff actions.

The original challenge scoring page was not present in the repository. `inbox-brief.md` provides the product brief, but not the official subcriteria, so the score below is provisional.

## B. Requirements compliance matrix

| Assessment area | Points | Verified status | Evidence | Remaining gaps |
|---|---:|---|---|---|
| Step 1 — schema, migration, constraints, relationships | 40 area total | Verified | Clean isolated PostgreSQL database accepted the migration. Schema contains foreign keys, channel/customer uniqueness, unique source/provider/client references, checks, and indexes. | Inbound cursor rollback under injected DB failure remains untested. |
| Step 1 — sample and legacy import | included above | Verified for fixtures | Clean DB: sample added 8 source conversations/23 messages; export added 168 distinct messages from 36 source records and skipped one exact duplicate. Repeat export added zero. | Conflicting database-import fixture is not integration-tested. |
| Step 1 — inbox UI and interaction states | included above | Partially verified | Previous phase report records browser checks for list, thread, filters, reply, resolve/reopen, refresh, errors, and web-chat block. Source includes loading/error states and stale-response guards. | No fresh browser run or console inspection during this audit. |
| Step 1 — reply, persistence, delivery, resolution | included above | Verified for tested paths | Six Express route tests assert HTTP result and state. Four PostgreSQL tests assert persisted rows for success, rejection, concurrent in-flight rejection, and ambiguous same-key recovery. Real mock reached provider `read`; resolve/reopen passed. | Separate similar replies sent sequentially by different staff are not coordinated. |
| Step 2 — export identity merge and repeat safety | 35 area total | Verified | 36 export conversations, 169 rows, 168 distinct IDs, 31 channel-scoped identity keys; repeat import inserted no messages. | Conflicting import content not induced against PostgreSQL. |
| Step 2 — inbound, cursor, replay | included above | Verified in selected workflow | Real-mode inbound persisted; provider restart replay did not duplicate source IDs. | DB failure/cursor rollback and multi-instance poller races not fault-injected. |
| Step 2 — outbound errors, retry, status | included above | Verified for tested paths | Real mode: same-key retry, configured 503/retry, 15.2-second response, queued-to-read polling. Automated tests cover rejection, timeout and ambiguity. | No durable outbox/webhook; provider status is polled. |
| Step 2 — concurrency | included above | Partially verified | Real PostgreSQL route test leaves first send pending and verifies a different key gets 409 with one `sending` row. | Sequential distinct replies by different people remain possible; multi-instance operation is not guaranteed. |
| Step 2 — WhatsApp restrictions | included above | Verified in code/tests | Backend blocks expired free text and unsupported web replies. | Sandbox has no approved template path or web send API. |
| Step 3 — PR review | 20 area total | Verified against supplied PR/log | `REVIEW.md` ranks five merge blockers and explains risk and corrective action. | Official score subcriteria unavailable. |
| Step 3 — founder reply | included above | Verified against supplied prompt | `REPLY.md` addresses the 3pm go/no-go, distinguishes accepted from delivered, and is within 120 words. | None found against supplied material. |
| README/submission | 5 | Verified with limitation | README covers setup and now documents the PostgreSQL test variable; `.env.example` has demo values; `.env` is ignored/untracked. AI use and limitations are disclosed. | Official scoring page/hand-in requirements absent. |

## C. Test and build results

| Command/workflow | Result | Evidence | Notes |
|---|---|---|---|
| `REPLY_TEST_DATABASE_URL=... npm test` | PASS, exit 0 | 25 tests, 6 suites, 0 failures, 0 skipped | Four tests create and drop a uniquely named schema in the configured PostgreSQL test database. Six Express route tests use a stateful SQL test database. |
| `npm test` without `REPLY_TEST_DATABASE_URL` | PASS, exit 0 | 21 tests, 6 suites, 0 failures | PostgreSQL route tests do not run; the command does not report them as skipped. |
| `npm run build` | PASS, exit 0 | TypeScript project build and Vite production bundle completed. | — |
| `npx tsc --noEmit` | PASS, exit 0 | Standalone TypeScript check completed. | — |
| Clean migration | PASS, exit 0 | Migration applied to new isolated audit DB. | Existing user database was not cleared. |
| Sample import | PASS, exit 0 | 8 source conversations, 23 new messages. | — |
| Export and repeated export | PASS, exit 0 | First: 168 inserted, one exact duplicate skipped. Second: zero inserted, 169 existing rows skipped. | 36 source conversation records. |
| Busy-mode inbound/replay | PASS | Synthetic event appeared once; provider restart replay did not add duplicate source IDs. | DB failure rollback not injected. |
| Busy-mode reply/retry/error/status | PASS | Same key retained one row; 503 persisted failed then same-key retry succeeded; provider status advanced; a 202 stayed queued until status polling. | Synthetic mock recipients. |
| Busy-mode slow response | PASS | API returned queued after 15.2 seconds. | A 20-second request deadline is covered by the abort test; full API timeout outcome is covered by route tests. |
| Resolve/reopen | PASS | PATCH true and false returned expected state. | API workflow. |
| Browser workflow | Not rerun | Earlier phase notes record successful checks. | Browser tooling was not available during this audit. |

Node’s test runner initially failed inside the sandbox at `uv_os_get_passwd` with `ENOMEM`; rerunning outside the sandbox succeeded. The final 25-test command included `REPLY_TEST_DATABASE_URL` so all PostgreSQL route tests ran. Without that variable, the four PostgreSQL tests do not run while the stateful Express route tests still run.

### Route test names

The six always-on route tests in `tests/reply-route.test.ts` are:

- `submits a successful reply and persists the provider ID and queued state`
- `returns a provider failure and persists failed status without claiming delivery`
- `returns the existing record for a successful same-clientRef retry`
- `rejects a different key while the previous provider request is unconfirmed`
- `marks a provider timeout as unknown and blocks a new key until reconciled`
- `recovers an accepted-but-unanswered send by retrying the same key`

The four PostgreSQL tests in `tests/reply-route-postgres.test.ts` are:

- `persists a successful provider acceptance and reopens the real conversation row`
- `persists a provider rejection as failed with no provider message ID`
- `rejects a different key during a real PostgreSQL in-flight send`
- `persists unknown after a timeout, then safely resolves the same row on same-key retry`

## D. Defects and fixes

1. **Provider requests could hang.** `server/provider.ts` now aborts after 20 seconds. The reply route records an ambiguous result as `unknown`, and an original-key retry can reconcile it. `tests/provider.test.ts` verifies abort behavior; route tests verify the resulting API and database state.

2. **Different reply keys could overlap while a send was unconfirmed.** The route was extracted into `server/reply-route.ts` with injected pool/provider dependencies. Within the conversation row-lock transaction, it rejects a different key while a prior message is `sending`/`unknown`. Both stateful route tests and a real PostgreSQL concurrency test verify this guard. This does not coordinate later, separate staff replies after the first send is accepted.

3. **Automated send coverage was missing.** Added six Express route tests and four PostgreSQL-backed route tests. They assert HTTP responses and corresponding persisted message/conversation state. The full suite passes.

4. **Remaining failure-path coverage.** Inbound cursor rollback after a DB error and database failure after provider acceptance are still not fault-injected. No regression was observed in those cases; they remain explicit verification work.

## E. Limitations and acceptance questions

1. Does every Step 1 requirement work? **Yes for the supplied demo flows, with earlier phase browser evidence and new route coverage.** No browser rerun in this audit.
2. Does every Step 2 requirement work? **Selected import, inbound replay, send retry/error/slow/status workflows pass.** Cursor rollback and multi-instance behavior remain unverified.
3. Is the PR review accurate and complete? **Yes against supplied PR and log.**
4. Does the founder response meet the word limit and address concerns? **Yes against supplied prompt and 120-word limit.**
5. Are migrations reproducible? **Yes; clean isolated migration passed.**
6. Are both imports correct and repeatable? **Yes for supplied fixtures; repeat export inserted zero.**
7. Are inbound messages protected against duplication? **Yes by unique provider/source ID and transaction; replay was observed.** DB rollback failure was not injected.
8. Are outbound replies idempotent? **Yes for same-key retry; tests cover completed and ambiguous retry.** The in-flight guard rejects a different concurrent key.
9. Are delivery statuses truthful? **Yes in tested paths; queued/accepted is distinct from provider-confirmed status.**
10. Are WhatsApp restrictions enforced? **Yes for 24-hour free text and non-WhatsApp channel.**
11. Are required tests present and passing? **Yes; 25 tests passed with PostgreSQL enabled, including ten route tests.**
12. Does the app build? **Yes; build and standalone TypeScript check exit 0.**
13. Can another developer reproduce setup using README? **Yes, with Docker/PostgreSQL and the documented test DB variable for full route integration coverage.**
14. Are limitations documented accurately? **Yes based on inspected implementation and observed runs.**
15. Is the submission note complete and honest? **Yes; it identifies AI assistance and remaining omissions.**

### Remaining omissions and why they are documented

- Different staff can still send separate, similar replies sequentially. The exercise provides no sign-in or staff identity system; the demo uses a fixed sender. The code prevents overlapping unconfirmed sends, while full staff assignment/coordination is a production concern and is explicitly disclosed. This is not a guarantee against all duplicate-looking human replies.
- No authentication, authorization, shop isolation, assignment, durable outbox, webhook delivery events, multi-instance poller coordination, retention policy, or operational monitoring. The brief notes missing sign-in and asks for engineering judgment; these controls are required before real customer use.
- Website threads are readable but cannot be replied to by the WhatsApp-only provider. Images show a placeholder, not the attachment itself.
- The official rubric page was not included. The point estimate is provisional.

## F. Assessment score estimate

**Provisional estimate: 88/100.** The detailed official scoring rubric was absent; this estimate uses the supplied 40/35/20/5 category weighting and evidence above.

- Step 1: **35/40** — core inbox/import and route/database send paths are tested; fresh browser review and sequential staff coordination are limitations.
- Step 2: **30/35** — export, replay, retries, rejection, timeout, slow response, and delivery polling are covered; cursor failure injection and multi-instance behavior remain open.
- Step 3: **19/20** — review and founder response meet the supplied content.
- Documentation/submission: **4/5** — setup, tests, limitations, and AI disclosure are present; official rubric unavailable.

## G. Submission checklist

- Repository structure and remote configuration preserved.
- README, `.env.example`, phase docs, and submission note updated.
- `.env` is ignored and untracked; no secrets committed.
- 25 tests, production build, and standalone type check pass.
- Clean migration and repeated imports pass.
- Changes are uncommitted and unpushed for final review.

## H. Interview defence

1. **Architecture:** React/Vite, Express/Node, PostgreSQL, and a Sendlark-compatible provider; API owns persistence while pollers sync inbound and delivery state.
2. **Data model:** conversations use channel-scoped normalized customer keys; source mappings preserve old IDs; messages have unique source/provider/client references and foreign keys.
3. **Identity:** UK phone normalization for WhatsApp, lowercase email for web; channel boundaries prevent cross-channel merges.
4. **Inbound:** poll from durable cursor; insert and advance in one transaction; unique IDs suppress repeated events; new customer activity reopens a resolved conversation.
5. **Outbound:** save `sending` with stable `clientRef`, call provider, record queued/failed/unknown, retry uncertain outcomes with the same key.
6. **Idempotency:** database uniqueness and provider `clientRef` protect retries; a PostgreSQL row lock and in-flight check reject another concurrent key.
7. **Delivery:** 202 means accepted, not delivered; provider polling supplies sent/delivered/read/failed states.
8. **WhatsApp window:** backend blocks free text more than 24 hours after the last customer message; templates are unavailable in the sandbox.
9. **Import:** normalize IDs/timestamps, merge channel-scoped identities, preserve history, skip exact duplicate IDs, and abort on conflicting content.
10. **Trade-offs:** this stays small and ORM-free, but lacks staff identity/coordination, durable workers, and production operations. It is suitable for assessment, not live customer use.
