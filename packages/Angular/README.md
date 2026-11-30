# `@mj-biz-apps/issues-ng`

Angular dashboards, Explorer section resources (`BaseResourceComponent`), generated entity forms, and issue-reporting components for MemberJunction BizApps Issues. `LoadBizAppsIssuesClient()` is the client `startupExport` declared in `mj-app.json` and retains all `@RegisterClass` registrations.

## Section Resources & Dashboards

| Nav Item | `DriverClass` | Page Component | Purpose |
|---|---|---|---|
| Issues | `IssuesSectionResource` | `IssuesDashboardPageComponent` | Kanban board and list matrix with search/severity/scope filters, KPI strip, escalated watchlist, detail drawer, and issue creation |
| My Issues | `MyIssuesSectionResource` | `MyIssuesPageComponent` | Personal queue toggling between **Reported by Me** and **Active Unresolved** cases |
| Triage & SLAs | `IssueTriageSectionResource` | `IssueTriagePageComponent` | Escalation SLA metrics and prioritized Critical/High/untriaged backlog |
| Types & Workflows | `IssueTypesSectionResource` | `IssueTypesPageComponent` | Configured issue types, default priorities, and lifecycle status sequence |

## UI Primitives Adoption (`@memberjunction/ui-primitives-core`)

The section shells (`src/lib/sections/issues-sections.component.ts`) and dashboard pages (`issues-dashboard.page.ts`, `issue-triage.page.ts`, `my-issues.page.ts`) compose `@memberjunction/ui-primitives-core/angular` primitives inside `<mj-page-layout>`, `<mj-page-header>`, and `<mj-page-body>` (`@memberjunction/ng-ui-components`) using semantic `--mj-*` CSS design tokens exclusively:

- **Frameless Page Surfaces**: `<mj-surface Level="bare" [Frameless]="true" Padding="none">` wraps section hosts and page bodies without adding extra outer card borders.
- **KPI Stat Tiles**: `<mj-stat-tile>` renders Live Active, Critical Severity, In Triage, Resolved, Closed, SLA, and personal queue counts bound to pure view models in `src/lib/pages/issues-presentation.ts` (explicitly preserving `0` rather than blank strings).
- **Cards, Rows, Badges & Icons**: `<mj-card>` (`mjCardHeader`, `mjCardBody`), interactive `<mj-row>` (`mjRowLeading`, `mjRowContent`, `mjRowTrailing`), `<mj-badge>` (status, severity, priority, and count pills), and `<mj-icon>` (vector status/severity indicators) replace bespoke tile, badge, and header-card CSS, with zero hardcoded color literals and zero decorative left-borders.
- **Pure Presentation Helpers**: `src/lib/pages/issues-presentation.ts` provides framework-free, node-testable mapping functions (`MapIssueSeverityToTone`, `MapIssuePriorityToTone`, `MapIssueStatusToTone`, `MapIssueSeverityToIcon`, display formatters, zero-safe count normalization, and KPI tile/metric builders) covered by `src/lib/pages/issues-presentation.spec.ts`.
- **Visual Verification**: Pending live MJ Explorer review.

## Dependencies & Standards

- Declares `@memberjunction/ui-primitives-core` at `^6.3.0-edge.1` in `peerDependencies` without introducing `@memberjunction/ng-dashboard-viewer`.
- Semantic `--mj-*` design tokens only (zero raw `#hex`, `rgb()`, `rgba()`, or `hsl()` literals); standard Font Awesome 6 Free Solid (`fa-solid fa-*`) icons alongside `<mj-icon>` SVG primitives.
- Data-loading `catch` blocks log context via `LogError` before resetting to a clean empty/error state.

## Build & Test

```bash
pnpm --filter @mj-biz-apps/issues-ng exec ngc   # Compile Angular library with strictTemplates
pnpm --filter @mj-biz-apps/issues-ng test       # Run pure presentation Vitest suite (node environment)
```
