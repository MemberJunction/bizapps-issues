# `@mj-biz-apps/issues-ng`

Angular dashboards, triage workspaces, section resources, generated forms, pluggable compiled-Angular widgets, and reusable issue components for the **BizApps Issues** MemberJunction Open App (`MemberJunction/bizapps-issues`).

## Installation & Bootstrap

Import and invoke `LoadBizAppsIssuesClient()` during application initialization so all entity subclasses, generated/custom forms, `BaseResourceComponent` Explorer sections, and compiled `BaseDashboardPart` widgets remain registered in `MJGlobal.Instance.ClassFactory`:

```typescript
import { LoadBizAppsIssuesClient } from '@mj-biz-apps/issues-ng';

LoadBizAppsIssuesClient();
```

### Peer Dependencies

`@mj-biz-apps/issues-ng` declares MemberJunction runtime and Angular packages (`@angular/animations`, `@angular/common`, `@angular/core`, `@angular/forms`) as caret `peerDependencies` (`^21.1.3`, alongside `@memberjunction/ui-primitives-core: ^6.3.0-edge.1`, `@memberjunction/ng-dashboard-viewer: ^6.3.0-edge.1`, and `@memberjunction/interactive-component-types: ^6.3.0-edge.1`) and aligns its `@angular/*` `devDependencies` on `^21.1.3` so workspace builds resolve a single shared `@angular/core` instance.

## Explorer Section Resources

`LoadIssuesSectionResources()` registers four `BaseResourceComponent` drivers matching `DefaultNavItems` in `metadata/applications/.issues-application.json`:

| Resource Class | Selector | Label | Page Component |
|---|---|---|---|
| `IssuesSectionResource` | `<bizapps-issues-section-resource>` | `Issues` | `<bizapps-issues-dashboard-page>` |
| `MyIssuesSectionResource` | `<bizapps-my-issues-section-resource>` | `My Issues` | `<bizapps-my-issues-page>` |
| `IssueTriageSectionResource` | `<bizapps-issue-triage-section-resource>` | `Triage & SLAs` | `<bizapps-issue-triage-page>` |
| `IssueTypesSectionResource` | `<bizapps-issue-types-section-resource>` | `Types & Workflows` | `<bizapps-issue-types-page>` |

## Pluggable Compiled Angular Widgets

All six widgets are standalone Angular components registered with `@RegisterClass(BaseDashboardPart, ...)` and retained from tree-shaking via `LoadIssuesWidgets()` (called automatically by `LoadBizAppsIssuesClient()`). None of the widgets are declared or exported in `IssuesModule`.

### Widget Catalog

| Registration Key | Component | Title | Icon | Kind | Source App | Supported Surfaces |
| --- | --- | --- | --- | --- | --- | --- |
| `IssuesOpenQueueWidget` | `IssuesOpenQueueWidgetComponent` | Open Issue Queue | `fa-solid fa-bug` | `compiled-angular` | `Issues` | `home`, `dashboard`, `desktop-widget` |
| `IssuesMyAssignedWidget` | `IssuesMyAssignedWidgetComponent` | My Assigned Issues | `fa-solid fa-list-check` | `compiled-angular` | `Issues` | `home`, `dashboard`, `tray`, `companion` |
| `IssuesSlaHealthWidget` | `IssuesSlaHealthWidgetComponent` | SLA & Triage Health | `fa-solid fa-stopwatch-20` | `compiled-angular` | `Issues` | `home`, `dashboard`, `desktop-widget`, `companion` |
| `IssuesStatusBreakdownWidget` | `IssuesStatusBreakdownWidgetComponent` | Issue Status Breakdown | `fa-solid fa-chart-bar` | `compiled-angular` | `Issues` | `home`, `dashboard`, `desktop-widget` |
| `IssuesRecentActivityWidget` | `IssuesRecentActivityWidgetComponent` | Recent Issue Activity | `fa-solid fa-comments` | `compiled-angular` | `Issues` | `home`, `dashboard`, `tray`, `companion` |
| `IssuesQuickReportWidget` | `IssuesQuickReportWidgetComponent` | Quick Report Issue | `fa-solid fa-circle-plus` | `compiled-angular` | `Issues` | `home`, `dashboard`, `tray`, `companion` |

### Widget Architecture & Security Guarantees

- **Canonical Host & Discovery Contract**: All widget components implement `WidgetHostProps` (`@memberjunction/interactive-component-types`) and expose `static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata` (`@memberjunction/ng-dashboard-viewer`) using only canonical `WIDGET_SURFACES` values.
- **Fail-Closed Identity & Scope Resolution**: `ResolveIssuesWidgetScope()` returns `'denied'` when `CurrentUser` is missing, `CurrentUser.ID` is blank or non-UUID, or a supplied/required host `userId` or `organizationId` is blank or non-UUID. Denied scopes short-circuit to an empty state with zero `RunView` queries and zero `IssueEngineBase.Config` calls.
- **Lightweight Batched Data Access**: `LoadOpenQueueWidgetData()`, `LoadMyAssignedWidgetData()`, `LoadSlaHealthWidgetData()`, `LoadStatusBreakdownWidgetData()`, and `LoadRecentActivityWidgetData()` query `MJ_BizApps_Issues: Issues` / `MJ_BizApps_Issues: Issue Comments` with `ResultType: 'simple'`, explicit field projections, and batched `ExtraFilter` predicates. Load and submission failures log via `LogError` with explicit operation names.
- **UI Primitives & Tokens**: Templates compose `@memberjunction/ui-primitives-core/angular` (`mj-surface` with `Level="bare"`, `[Frameless]="true"`, `Padding="none"`, `mj-card`, `mj-metric`, `mj-badge`, `mj-row`, and `mj-icon`) styled exclusively with `--mj-*` CSS custom properties and presentation helpers from `src/lib/pages/issues-presentation.ts`.

### Visual Verification

- **Status**: Pending live MJ Explorer review (verified via `ngc` compilation, strict TypeScript spec type-checking, and Vitest unit tests in this slice).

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
