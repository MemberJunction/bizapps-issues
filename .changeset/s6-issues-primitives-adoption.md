---
"@mj-biz-apps/issues-ng": minor
---

Adopt `@memberjunction/ui-primitives-core/angular` (`<mj-surface>`, `<mj-stat-tile>`, `<mj-card>`, `<mj-badge>`, `<mj-row>`, `<mj-icon>`) with semantic `--mj-*` tokens across `IssuesDashboardPageComponent`, `IssueTriagePageComponent`, `MyIssuesPageComponent`, and `sections/issues-sections.component.ts`, extract pure Node-tested presentation/KPI helpers, and relax `@angular/*` `devDependencies` to `^21.1.3` to avoid dual `@angular/core` resolution.
