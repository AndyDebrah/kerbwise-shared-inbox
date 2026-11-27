# Submission note

## Progress

The React/Node/PostgreSQL inbox, schema migration, sample/export import commands, waiting-first list, thread view, reply and resolve/reopen routes, provider polling, and Step 3 writing are in the repository. Thirteen unit tests pass, the TypeScript check passes, and the supplied calm and real-mode provider smoke checks passed.

## Left out / not yet verified

The Docker-backed migration and import now run locally. The real export contains 36 source conversations and 169 message rows with 168 distinct IDs; it consolidates to 31 channel-scoped conversations, and two repeat imports leave the counts unchanged. The mock provider collision was fixed without weakening database uniqueness. Unit, API, database/import, build, and browser checks passed: replies reached provider-confirmed delivery, same-key retries created one row, provider rejection was persisted as failed, and invalid-request rollback left the API healthy. There is no staff authentication, assignment, or coordination between distinct simultaneous staff replies; the app is not ready for a live shop shift and cannot promise zero duplicate messages from separate staff actions.

## Next

Exercise repeated inbound batches and concurrent/retry behavior end to end against the busy `--real` provider. Before live use, add staff identity, access controls, and shared reply coordination.

## AI assistance

AI drafted the implementation, tests, and project documents, including the PR review and founder reply. I checked these against the supplied brief, export, API notes, pull request, server log, and both provider modes; adjusted the behavior and claims to match that evidence; and ran the unit, TypeScript, build, Docker database, import, and browser smoke checks.
