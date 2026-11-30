# `@mj-biz-apps/issues-ng`

Angular 21 bootstrap, Explorer section resources, triage pages, and entity form components for the **BizApps Issues** MemberJunction Open App.

## Package Responsibilities

- **Explorer Section Resources (`src/lib/sections/issues-sections.component.ts`)**:
  - `IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, and `IssueTypesSectionResource` extend `BaseResourceComponent`, register via `@RegisterClass(BaseResourceComponent, ...)`, retain tree-shaking safety through `LoadIssuesSectionResources()` / `LoadBizAppsIssuesClient()`, invoke `this.NotifyLoadComplete()`, and wrap each hosted page inside `<mj-page-layout>` and `<mj-surface Level="bare" [Frameless]="true" Padding="none">`.
- **MJ UI Primitives Adoption (`@memberjunction/ui-primitives-core/angular`)**:
  - **`IssuesDashboardPageComponent` (`src/lib/pages/issues-dashboard.page.ts`)**: Renders the Issues & Defect Triage workspace using `<mj-surface Level="bare" [Frameless]="true" Padding="none">` regions (hosted inside the parent section resource's `<mj-page-layout>`), composing `<mj-card>`, `<mj-stat-tile>` (with embedded `<mj-metric>`) for the 5 live KPIs (`Active Issues`, `Critical Severity`, `In Triage`, `Resolved`, `Closed`), `<mj-icon>`, `<mj-row>`, and `<mj-badge>` in list view while preserving `<bizapps-issue-kanban>` board view, detail drawer, and create dialog.
  - **`IssueTriagePageComponent` (`src/lib/pages/issue-triage.page.ts`)**: Renders Triage & SLA Command using `<mj-surface Level="bare" [Frameless]="true" Padding="none">` regions (hosted inside the parent section resource's `<mj-page-layout>`), composing `<mj-card>`, 4 `<mj-stat-tile>` SLA cards (`Critical Severity`, `High Priority`, `Untriaged / New`, `SLA Target Met`), interactive `<mj-row>` backlog entries, `<mj-icon>`, and `<mj-badge>` severity/priority/status indicators with `neutral` fallback for unknown statuses.
  - **`MyIssuesPageComponent` (`src/lib/pages/my-issues.page.ts`)**: Renders the current viewer's reported and unresolved issues (strictly scoped to `Metadata.CurrentUser?.Email`) using `<mj-surface Level="bare" [Frameless]="true" Padding="none">` regions (hosted inside the parent section resource's `<mj-page-layout>`), `<mj-card>`, interactive `<mj-row>`, `<mj-icon>`, and `<mj-badge>`, including empty states when no issues match or no user email is identified, and mounts `<mj-report-issue>` via the header `Report Issue` action.
  - **Shared Tone/Icon Mapping (`src/lib/shared/issue-primitive-helpers.ts`)**: Provides strongly-typed `MapSeverityToPrimitiveTone`, `MapStatusToPrimitiveTone`, `MapSeverityToPrimitiveIcon`, and `FormatIssueShortDate` helpers shared across the three pages.
- **Preserved Components & Entity Forms**:
  - `ReportIssueComponent`, `IssueOverviewComponent`, `IssueKanbanComponent`, `IssueListComponent`, `IssueDetailPanelComponent`, `IssueEditPanelComponent`, `IssueTypesPageComponent`, `IssueHeroHeaderPanel`, `IssueOverviewPanel`, and generated entity forms (`src/lib/generated/`) remain intact.
  - `@memberjunction/ui-primitives-core` (`^6.3.0-edge.1`) is declared solely in `peerDependencies` (per the BizApps single-copy peer dependency model) and is never re-exported from `src/public-api.ts`.

## Design & Coding Invariants

- **Semantic Design Tokens Only**: Upgraded pages and section containers exclusively reference `--mj-*` CSS custom properties (`@memberjunction/ui-primitives-core/tokens.css` and `@memberjunction/ng-shared-generic`) with zero raw `#hex`, `rgb()`, `rgba()`, or `hsl()` literals and no decorative borders.
- **Strict Type Safety**: Zero `any`, zero lazy `unknown` casts, zero `BaseEntity.Get()` / `.Set()` calls, and zero `localStorage` usage.
- **Batched & Projected Queries**: Data loading uses `RunView` with `ResultType: 'simple'` and explicit `ISSUE_LIST_FIELDS` projections alongside `IssueEngineBase.Instance.Config(false)`.

## Build & Verification

```bash
# Compile with Angular compiler (ngc)
pnpm run build

# Type-check Vitest DOM specs
pnpm run test:types

# Run Vitest TestBed DOM unit tests
pnpm run test
```
