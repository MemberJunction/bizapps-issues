---
"@mj-biz-apps/issues-ng": patch
---

Migrate the read-only Issue hero header (`IssueHeroHeaderPanel`) and overview (`IssueOverviewPanel` / `IssueOverviewComponent`) form panels to `@memberjunction/ui-primitives-core/angular` (`mj-surface`, `mj-card`, `mj-stat-tile`, `mj-metric`, `mj-badge`, `mj-row`, `mj-icon`) with semantic `--mj-*` design tokens, extract pure presentation helpers (`issue-overview-presentation.ts`) with Vitest unit tests, and sync `packages/Angular/README.md`.
