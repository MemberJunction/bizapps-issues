---
"@mj-biz-apps/issues-ng": patch
---

Adopt `@memberjunction/ui-primitives-core/angular` primitives (`mj-surface`, `mj-stat-tile`, `mj-card`, `mj-badge`, `mj-row`, `mj-icon`) and `<mj-page-layout>` chrome across the Issues section resources and dashboard pages (`issues-dashboard.page.ts`, `issue-triage.page.ts`, `my-issues.page.ts`), extract pure node-testable tone/label/KPI presentation helpers with Vitest unit tests, enforce semantic `--mj-*` tokens and `LogError` error handling, and declare `@memberjunction/ui-primitives-core` (`^6.3.0-edge.1`) in `packages/Angular/package.json`.
