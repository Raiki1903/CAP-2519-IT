# legacy/

Old code kept for reference. It is not built, not imported, and excluded from the typecheck (`tsconfig.json`). Do not edit it, and do not use it as an example of how the project works.

| Folder | What it holds |
|---|---|
| `analytics-endpoints/` | Handler code of 22 old analytics endpoints. None is registered, so each answers 404. |
| `analytics-v1/` | An earlier analytics and reporting layer (7 files) that was never wired in. |
| `analytics-widgets/` | 7 analytics widgets cut from the live views. No page rendered them. |
| `inspection-scheduling/` | Scheduling controls from the old Staff Inspections tab. None of them saved anything. |
| `repair-alert-card/` | One repair widget that no page rendered. |

## Why it is kept

The team asked to read the old code without digging through git history. Each folder has its own README with the details.

## What still touches it

Three analytics endpoints were called only by the old Lab Head widgets in `analytics-widgets/`: `idle-time`, `idle-frequency` and `loan-recommender`. They stay registered in `server/features/analytics/analytics.routes.ts`, and no live screen calls them. The 22 endpoints in `analytics-endpoints/` are not registered.

## Reusing something

Copy it into `web/` or `server/` in a pull request, then fix its imports, add the checks and tests, and comment it as the guides ask. Never import from `legacy/`.
