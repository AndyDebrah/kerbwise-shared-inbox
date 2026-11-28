# Phase 4 — Real-condition exercise and decisions

**Status:** Complete for the supplied export, local Docker database, and the final audit's selected busy-provider API workflows; timeout and concurrent-staff behavior remain limitations.

## Accomplished

- Imported `conversations-export.json` into PostgreSQL after the sample data.
- Verified 36 source conversations consolidate into 31 channel-scoped conversations (23 WhatsApp and 8 web).
- Verified the export contains 169 rows but 168 distinct source message IDs; the exact repeated source row is protected by the unique `source_id` constraint.
- Kept imported customer history and channel-specific identity boundaries. The importer is repeat-safe for existing source IDs.
- Repeated the real-export import twice: counts stayed at 31 conversations, 44 source conversation mappings, and 193 imported source messages; each repeat reported 169 existing source rows skipped.
- Documented reliability decisions, omissions, and questions for Kerbwise in `DECISIONS.md`.

## Requirement alignment

- **Step 2:** history is retained, duplicate customer threads are merged by normalized channel identity, and repeated provider/import message IDs do not create duplicate visible messages.
- **Judgment:** queued/accepted is kept distinct from delivered, old WhatsApp windows and unsupported web replies are blocked, and live-use limitations are stated plainly.

## Evidence and remaining work

- Docker PostgreSQL was running on host port 5433 during the import and verification.
- The final audit ran the database-backed poller and reply API against a separate instance of `node sendlark-server.js --real` on an alternate port. Replayed inbound IDs were not duplicated; same-key resend after a provider 503 created one message; a slow response returned queued after 15.2 seconds, then status polling advanced the reply to `read`.
- The follow-up automated suite now has six Express route tests and four PostgreSQL-backed reply tests. PostgreSQL tests cover provider rejection, concurrent in-flight key rejection, and ambiguous same-key retry. Sequential separate staff replies remain uncoordinated; inbound cursor fault injection remains open. The audit tests used an isolated schema/database.
