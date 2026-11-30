# @mj-biz-apps/issues-ng

Angular dashboards, triage workspaces, section resources, generated forms, and reusable issue components for the **BizApps Issues** MemberJunction Open App.

## Installation & Bootstrap

Import and invoke `LoadBizAppsIssuesClient()` during application initialization so all entity subclasses, generated/custom forms, and `BaseResourceComponent` Explorer sections remain registered in `MJGlobal.Instance.ClassFactory`:

```typescript
import { LoadBizAppsIssuesClient } from '@mj-biz-apps/issues-ng';

LoadBizAppsIssuesClient();
```

### Peer Dependencies

`@mj-biz-apps/issues-ng` declares MemberJunction runtime and Angular packages (`@angular/animations`, `@angular/common`, `@angular/core`, `@angular/forms`) as caret `peerDependencies` (`^21.1.3`, alongside `@memberjunction/ui-primitives-core: ^6.3.0-edge.1`) and aligns its `@angular/*` `devDependencies` on `^21.1.3` so workspace builds resolve a single shared `@angular/core` instance.

## Explorer Section Resources

`LoadIssuesSectionResources()` registers four `BaseResourceComponent` drivers matching `DefaultNavItems` in `metadata/applications/.issues-application.json`:

| Resource Class | Selector | Label | Page Component |
|---|---|---|---|
| `IssuesSectionResource` | `<bizapps-issues-section-resource>` | `Issues` | `<bizapps-issues-dashboard-page>` |
| `MyIssuesSectionResource` | `<bizapps-my-issues-section-resource>` | `My Issues` | `<bizapps-my-issues-page>` |
| `IssueTriageSectionResource` | `<bizapps-issue-triage-section-resource>` | `Triage & SLAs` | `<bizapps-issue-triage-page>` |
| `IssueTypesSectionResource` | `<bizapps-issue-types-section-resource>` | `Types & Workflows` | `<bizapps-issue-types-page>` |

## UI Primitives Adoption (`@memberjunction/ui-primitives-core/angular`)

The core Issues dashboard pages and Explorer section wrappers compose `@memberjunction/ui-primitives-core/angular` primitives exclusively with semantic `--mj-*` design tokens and `ChangeDetectionStrategy.OnPush`:

- **`IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, `IssueTypesSectionResource`** (`src/lib/sections/issues-sections.component.ts`): Wrap each section inside `<mj-page-layout>` and `<mj-surface Level="bare" [Frameless]="true" Padding="none">` while keeping `@RegisterClass(BaseResourceComponent, ...)` and `NotifyLoadComplete()` intact.
- **`IssuesDashboardPageComponent`** (`src/lib/pages/issues-dashboard.page.ts`): Wraps the dashboard in `<mj-surface Level="bare" [Frameless]="true" Padding="none">`, renders the header/KPI card via `<mj-card>`, renders all five live KPI tiles (`Active Issues`, `Critical Severity`, `In Triage`, `Resolved`, `Closed`) via `<mj-stat-tile>`, and summarizes filtered counts using `<mj-row>`, `<mj-metric>`, `<mj-badge>`, and `<mj-icon>`.
- **`IssueTriagePageComponent`** (`src/lib/pages/issue-triage.page.ts`): Renders the triage command header (`<mj-card>`, `<mj-icon>`, `<mj-badge>`), the four SLA metric tiles via `<mj-stat-tile>`, and the Critical & High priority backlog via interactive `<mj-row>` items with severity, priority, and status `<mj-badge>` pills opening `<bizapps-issue-detail-panel>`.
- **`MyIssuesPageComponent`** (`src/lib/pages/my-issues.page.ts`): Renders the personal hub header (`<mj-card>`, `<mj-icon>`, tab count `<mj-badge>`s), inline `<mj-metric>` summary counts (`Reported`, `Open`, `Resolved`), and interactive `<mj-row>` items with severity/priority/status `<mj-badge>` pills scoped to `Metadata.CurrentUser.Email`.
- **Pure Presentation Helpers** (`src/lib/pages/issues-presentation.ts`): Framework-free, strongly typed functions (`MapIssueStatusToTone`, `MapIssueStatusLabel`, `MapIssueSeverityToTone`, `MapIssuePriorityToTone`, `IsIssueRowOpen`, `ComputeIssueKPIs`) backed by node Vitest unit tests (`src/lib/pages/issues-presentation.spec.ts`).
- **`IssueHeroHeaderPanel` & `IssueOverviewPanel` / `IssueOverviewComponent`** (`src/lib/custom/form-panels/issue-hero-header.panel.ts`, `src/lib/custom/form-panels/issue-overview.panel.ts`, `src/lib/components/issue-overview/issue-overview.component.ts`): Both read-only Issue form panels wrap their content in `<mj-surface Level="bare" [Frameless]="true" Padding="none">` and compose `<mj-card>`, `<mj-stat-tile>`, `<mj-metric>`, `<mj-badge>`, `<mj-row>`, and `<mj-icon>` using semantic `--mj-*` tokens while preserving all `BaseFormPanel` `@RegisterClassEx` slot/`sortKey` metadata, field order, labels, placeholders, and `LoadComments()` behavior.
- **Form Panel Presentation Helpers** (`src/lib/custom/form-panels/issue-overview-presentation.ts`): Pure, strongly typed helpers (`MapSeverityBadgePresentation`, `MapPriorityBadgePresentation`, `MapStatusBadgePresentation`, `FormatIssueShortDate`, `FormatIssueCountMetric`, `BuildHeroStatTiles`, `BuildOverviewSummaryRows`, `BuildOverviewCards`, `ComputeOverviewLifecycleState`) covered by node Vitest tests (`src/lib/custom/form-panels/issue-overview-presentation.spec.ts`).

> Interactive panels/components (`components/report-issue`, `issue-detail-panel`, `issue-edit-panel`, `issue-kanban`, `issue-list`) and generated entity forms remain unchanged in this slice. No `docs/ux/*.html` mockups exist in the repository; live visual review of the Issue hero header and overview panels in MJ Explorer is recorded as pending.

## Build & Test

```bash
pnpm --filter @mj-biz-apps/issues-ng run build
pnpm --filter @mj-biz-apps/issues-ng run test
```
