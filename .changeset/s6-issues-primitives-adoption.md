---
"@mj-biz-apps/issues-ng": minor
---

Adopt `@memberjunction/ui-primitives-core/angular` (`<mj-surface>`, `<mj-card>`, `<mj-stat-tile>`, `<mj-badge>`, `<mj-row>`, and `<mj-icon>`) across `IssuesDashboardPageComponent`, `MyIssuesPageComponent`, `IssueTriagePageComponent`, and `issues-sections.component.ts` with bare, frameless, no-padding page/hero/KPI wrappers, extract shared badge/icon/date helpers into `src/lib/shared/issue-badge-helpers.ts`, declare `@memberjunction/ui-primitives-core` at `^6.3.0-edge.1`, and add Vitest coverage and package documentation.
