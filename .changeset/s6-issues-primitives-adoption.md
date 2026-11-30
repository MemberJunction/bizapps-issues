---
"@mj-biz-apps/issues-ng": patch
---

Adopt `@memberjunction/ui-primitives-core/angular` (`mj-surface`, `mj-card`, `mj-stat-tile`, `mj-badge`, `mj-row`, and `mj-icon`) across `IssuesDashboardPageComponent`, `IssueTriagePageComponent`, `MyIssuesPageComponent`, and `issues-sections.component.ts` using semantic `--mj-*` tokens exclusively, declare `@memberjunction/ui-primitives-core` and `@memberjunction/ng-dashboard-viewer` at `^6.3.0-edge.1` in `peerDependencies`, add Vitest coverage for all four components, and document the UI composition architecture in `packages/Angular/README.md`.
