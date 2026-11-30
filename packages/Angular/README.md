# `@mj-biz-apps/issues-ng`

Angular 21 UI components, section resources, and forms for the MemberJunction BizApps Issues Open App.

## Primitives Adoption (`@memberjunction/ui-primitives-core/angular`)

The Issues dashboard, triage command, personal hub, and Explorer section wrappers compose the shared MemberJunction UI primitives from `@memberjunction/ui-primitives-core/angular` alongside `<mj-page-layout>` from `@memberjunction/ng-ui-components`:

- **`IssuesDashboardPageComponent`** (`src/lib/pages/issues-dashboard.page.ts`): Renders its layout surface via `<mj-surface Level="bare" [Frameless]="true" Padding="none">`, header card via `<mj-card>`, the 5-tile KPI strip (`Active Issues`, `Critical Severity`, `In Triage`, `Resolved`, `Closed`) via `<mj-stat-tile>` (internally rendering `<mj-metric>` and `<mj-icon>`), filter count via `<mj-badge>`, and empty/error states via `<mj-card>` + `<mj-row>`.
- **`IssueTriagePageComponent`** (`src/lib/pages/issue-triage.page.ts`): Renders SLA metrics via `<mj-stat-tile>` / `<mj-metric>` inside `<mj-surface Level="bare" [Frameless]="true" Padding="none">`, and renders the critical/high backlog as interactive `<mj-row>` items with semantic `<mj-badge>` pills for Severity, Priority, and Status inside `<mj-card>`.
- **`MyIssuesPageComponent`** (`src/lib/pages/my-issues.page.ts`): Renders user-scoped issues inside `<mj-card>` as `<mj-row>` items with `<mj-badge>` status/severity/priority pills, and enforces fail-closed session identity (`Metadata().CurrentUser?.Email`) with an explicit empty state and zero `RunView` calls when no user email is available.
- **`IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, `IssueTypesSectionResource`** (`src/lib/sections/issues-sections.component.ts`): Each `BaseResourceComponent` keeps `@RegisterClass(BaseResourceComponent, ...)` and `NotifyLoadComplete()`, wrapping its page inside `<mj-page-layout>` and `<mj-surface Level="bare" [Frameless]="true" Padding="none">`.

All styling in these components uses semantic `--mj-*` CSS design tokens and `fa-solid` FontAwesome icons exclusively (zero hardcoded hex/RGB/HSL literals), and load errors are logged through `LogError` naming the failing operation.

## Build & Test

```bash
# Compile Angular library with ngc
pnpm --filter @mj-biz-apps/issues-ng run build

# Type-check Vitest DOM specs
pnpm --filter @mj-biz-apps/issues-ng run test:types

# Run Vitest DOM test suite
pnpm --filter @mj-biz-apps/issues-ng run test
```
