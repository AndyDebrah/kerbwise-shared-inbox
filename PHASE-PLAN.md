# Phase plan

This project follows the challenge’s three scored steps in order, with implementation work split into smaller phases so progress and checks stay visible. The working checklist is in [TODO.md](./TODO.md).

| Phase | Focus | Challenge alignment | Report |
|---|---|---|---|
| 1 | Schema, migration, identity normalization, sample/export import | Step 1: PostgreSQL schema and imported conversations; Step 2: retain history and avoid duplicate customers | [PHASE-01.md](./phases/PHASE-01.md) |
| 2 | Provider API, inbound sync, reply/resolution and safety tests | Step 1: replies and resolve/reopen; Step 2: busy provider and duplicate-send safeguards | [PHASE-02.md](./phases/PHASE-02.md) |
| 3 | React shared inbox | Step 1: waiting-first list and readable thread; Step 2: usable reply and new-message behavior | [PHASE-03.md](./phases/PHASE-03.md), [PHASE-07.md](./phases/PHASE-07.md) |
| 4 | Real-condition exercise and decisions | Step 2: real export, live provider behavior, choices and omissions | [PHASE-04.md](./phases/PHASE-04.md) |
| 5 | PR review and founder reply | Step 3: ranked review and plain-language response | [PHASE-05.md](./phases/PHASE-05.md) |
| 6 | README, full validation, submission note | README and note scoring; run/test handoff | [PHASE-06.md](./phases/PHASE-06.md) |
| 7 | Functional inbox verification and final evidence | Browser workflow, provider collision fix, API delivery checks, and evidence reconciliation | [PHASE-07.md](./phases/PHASE-07.md) |

Each phase report records what was done, the relevant brief requirements, tests/evidence, and anything carried forward. The report does not mark a phase complete while acceptance checks remain open.
