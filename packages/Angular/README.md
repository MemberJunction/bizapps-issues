# `@mj-biz-apps/issues-ng`

Angular 21 client components, Explorer dashboard pages, form panels, and section resources for the **BizApps Issues** Open App.

## Architecture & Page Chrome

The four Explorer section resources (`IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, `IssueTypesSectionResource` in `src/lib/sections/issues-sections.component.ts`) register via `@RegisterClass(BaseResourceComponent, ...)` and call `NotifyLoadComplete()` on initialization. Each section wraps its page inside `<mj-page-layout>` (`@memberjunction/ng-ui-components`) and a bare, frameless `<mj-surface Level="bare" [Frameless]="true" Padding="none">` (`@memberjunction/ui-primitives-core/angular`).

### UI Primitives Adoption (`@memberjunction/ui-primitives-core/angular`)

The Issues dashboard pages recompose their cards, KPI tiles, status badges, rows, and icons using `@memberjunction/ui-primitives-core/angular` and semantic `--mj-*` CSS design tokens:

| Component | Primitives Used | Key Behavior |
|---|---|---|
| `IssuesDashboardPageComponent` (`src/lib/pages/issues-dashboard.page.ts`) | `<mj-surface>`, `<mj-card>`, `<mj-row>`, 5× `<mj-stat-tile>` (rendering `<mj-metric>` & `<mj-icon>`), `<mj-badge>` | Displays live `Active Issues`, `Critical Severity`, `In Triage`, `Resolved`, and `Closed` KPIs with Kanban/List toggle, filters, `RunView(ResultType: 'simple')`, and `LogError` error state |
| `IssueTriagePageComponent` (`src/lib/pages/issue-triage.page.ts`) | `<mj-surface>`, `<mj-card>`, `<mj-row>`, 4× `<mj-stat-tile>` (`<mj-metric>`, `<mj-icon>`, `<mj-badge>`) | Displays `Critical Severity`, `High Priority`, `Untriaged / New`, and `SLA Target Met` metrics above the critical/high backlog with `LogError` error state |
| `MyIssuesPageComponent` (`src/lib/pages/my-issues.page.ts`) | `<mj-surface>`, `<mj-card>`, `<mj-row>`, `<mj-badge>`, `<mj-icon>` | Scopes `RunView` to `CurrentUser.Email`; renders a signed-out empty state with **zero `RunView` calls** when `CurrentUser` is absent, plus `LogError` error state |
| `IssuesSectionResource` & siblings (`src/lib/sections/issues-sections.component.ts`) | `<mj-page-layout>`, `<mj-surface Level="bare" [Frameless]="true" Padding="none">` | Retains all `@RegisterClass(BaseResourceComponent, ...)` DriverClasses, `LoadIssuesSectionResources()`, and `NotifyLoadComplete()` |

## Build & Testing

```sh
# Build Angular library with ngc
pnpm --filter "@mj-biz-apps/issues-ng" run build

# Typecheck specs and run Vitest DOM unit suite
pnpm --filter "@mj-biz-apps/issues-ng" run test
```
