# Docs map

What is in `docs/`. Start with [AGENTS.md](../AGENTS.md) in the repo root for the rules.

| Folder | What it holds |
|---|---|
| [contracts/](contracts/) | [lifecycle.md](contracts/lifecycle.md): the rules, the data model, and the endpoints. [import.md](contracts/import.md): the import file format |
| [guides/](guides/) | [GIT-WORKFLOW.md](guides/GIT-WORKFLOW.md): branches, commits, pull requests. [CODE-COMMENTS.md](guides/CODE-COMMENTS.md): how to comment code. [DATABASE-MIGRATIONS.md](guides/DATABASE-MIGRATIONS.md): migrations and a local demo database |
| [tasks/](tasks/) | One brief per issue or batch: what was asked, the decisions, the hand checks, and the report |
| [phase-1b-deep-map/](phase-1b-deep-map/) | The deep read of the old code: [system trace](phase-1b-deep-map/01A-system-trace.md), [findings register](phase-1b-deep-map/01B-findings-register.md) (the C-, H-, M-, L- IDs), [security map](phase-1b-deep-map/01C-security-map.md), [restructure plan](phase-1b-deep-map/01D-restructure-plan.md), [onboarding roadmap](phase-1b-deep-map/01E-onboarding-roadmap.md) |
| [phase-1c-restructure/](phase-1c-restructure/) | [The restructure decision](phase-1c-restructure/01-restructure-decision.md) and the [restructure log](phase-1c-restructure/02-restructure-log.md) |
| [phase-2-tests/](phase-2-tests/) | [The test plan](phase-2-tests/01-test-plan.md) and the [test log](phase-2-tests/02-test-log.md) |

Old code kept for reference is in `legacy/` at the repo root. It is not built or imported, and it is not edited.

The phase folders are a record of how the system was built. Where they disagree with the code or with `contracts/lifecycle.md`, the code and the contract win.
