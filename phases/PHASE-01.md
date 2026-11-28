# Phase 1 — Data foundation and legacy import

**Status: Complete.** Migration and Docker-backed import checks now pass locally.

## Accomplished

- Added the initial PostgreSQL migration for conversations, messages, legacy source mappings, provider/client references, delivery states, and durable poller state.
- Added timestamp conversion for ISO strings, Unix seconds, and Unix milliseconds found in the export.
- Added UK phone normalization so formatted variants of a WhatsApp number can share a customer key; web customers use normalized email keys.
- Added import scripts for the tidy sample and real export. They preserve source IDs and use uniqueness constraints to make message imports repeatable.
- Added Docker Compose configuration for local PostgreSQL.

## Requirement alignment

- **Step 1, must-have 1:** PostgreSQL schema, migration, and both sample/export import paths are implemented.
- **Step 2, must-have 1:** identity-based conversation merge and unique source message IDs are intended to retain history without duplicate customer threads.
- **README score:** Docker Compose support is present; a quick-start guide remains for the final phase.

## Evidence and remaining checks

- Inspected the export: it contains 36 source conversations and 169 message rows. There are 168 distinct message IDs because `m_6_1` is repeated verbatim inside one conversation. The normalization helper finds 31 channel-scoped customer keys, including five duplicate identity pairs; the export mixes timestamp representations and inconsistent UK phone formats.
- Added fixture tests confirming the 36/169 row counts, 31 keys/five duplicate pairs, the one exact duplicate message record, and valid mixed-format timestamps.
- The importer now skips the identical repeat by source ID and aborts on a repeated ID with conflicting customer, sender, body, type, or timestamp.
- PostgreSQL migration execution and Docker-backed sample setup passed. The real export later consolidated 36 source conversations into 31 channel-scoped conversations and preserved 168 distinct export message IDs. Repeat-import behavior is protected by source-ID uniqueness. Selected PostgreSQL-backed reply route tests are now complete; inbound cursor rollback fault injection remains tracked in Phase 2.
