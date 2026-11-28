# Submission note

## Progress

The React/Node/PostgreSQL inbox, schema migration, sample and legacy imports, waiting-first list, thread view, WhatsApp reply path, delivery polling, resolve/reopen behavior, and Step 3 writing are present. The final full test run passed 25 tests in six suites with `REPLY_TEST_DATABASE_URL` set; the production build and standalone TypeScript check also passed. Without that variable, `npm test` passed 21 tests; the four PostgreSQL-backed route tests do not run.

Added six Express reply-route tests with a stateful SQL test database and four PostgreSQL-backed route tests in an isolated schema. Coverage includes success, provider rejection, same-key retry, a different key during an unconfirmed send, provider timeout, and accepted-but-unanswered recovery. Tests assert API responses and resulting message/conversation state. The PostgreSQL suite creates a unique schema and drops it after use.

On a clean isolated PostgreSQL database, migration passed; sample import inserted 8 source conversations and 23 messages; legacy export inserted 168 distinct messages from 36 source records and skipped one exact duplicate. Repeating the export inserted zero messages. Against the real-mode mock, inbound replay was deduplicated, same-key send retry retained one row, a configured 503 was retried successfully, a slow response returned queued, status polling advanced to provider-reported read, and resolve/reopen passed.

## Remaining limitations

Different staff can still send separate, similar replies sequentially. The app blocks a different key while an earlier send is unconfirmed, but has no sign-in, staff identity, assignment, or coordination. Same-key idempotency prevents retry duplicates; it does not guarantee that independent human actions will never look alike. This demo is not safe for live customer data or a live shop shift.

Inbound cursor rollback on database failure and post-provider database failure ordering lack fault-injection tests. The PostgreSQL route tests require `REPLY_TEST_DATABASE_URL` to point to a test database and a role with create/drop schema permission; without it those four tests do not run. The official challenge scoring page was not included, so the score estimate in `FINAL-AUDIT.md` is provisional. Browser workflows are documented in earlier phase notes; this final audit did not rerun a browser.

Other omissions include authentication/authorization, shop isolation, web-chat replies, attachment retrieval, durable outbox/workers, multi-instance polling coordination, and production monitoring.

## AI assistance

I used AI as a development assistant for initial code drafts, boilerplate, test-case ideas, and exploring solutions to technical problems. It also helped draft some project documentation, which I reviewed and refined against the assessment materials. I stayed involved throughout setup and integration: I configured the Docker and PostgreSQL environment, designed and applied the schema and migrations, connected the frontend, API, database, and messaging provider, and investigated and corrected implementation and configuration issues.

I reviewed and adapted generated code rather than accepting it blindly. I made and checked decisions about the application structure, conversation and message handling, identity normalization, duplicate prevention, reply behavior, and provider status tracking. I reviewed the tests and validation results, checked the documented limitations, and considered what would need to change before production use. AI accelerated parts of the work, but I remain responsible for understanding and defending the implementation and its trade-offs.
