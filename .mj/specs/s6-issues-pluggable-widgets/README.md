# Specification: S6 Pluggable Issues Dashboard Widgets

- **Task / LeafSlice**: `B3302189-8356-4318-A51B-C1CC5DFFEB9A` (`Slice 2: S6-Issues-Pluggable-Widgets`)
- **Package**: `@mj-biz-apps/issues-ng` (`packages/Angular`)
- **FactoryPlan**: `B8A33B4B-5826-4C65-98F9-0125BFCA16B1`

## 1. Architecture & Discovery Contract

Two standalone Angular 21 `OnPush` widgets are registered with `@RegisterClass(BaseDashboardPart, ...)` (`@memberjunction/ng-dashboard-viewer`), omitted from all `NgModule` declarations and exports, exported from `packages/Angular/src/public-api.ts`, and retained from tree-shaking via `LoadIssuesWidgets()` (called by `LoadBizAppsIssuesClient()`):

1. **`IssuesOpenQueueWidgetComponent`** (`packages/Angular/src/lib/widgets/issues-open-queue-widget.component.ts`):
   - **ClassFactory Key**: `IssuesOpenQueueWidget`
   - **Icon**: `fa-solid fa-bug`
   - **Kind**: `compiled-angular`
   - **Source App**: `Issues`
   - **Supported Surfaces**: `['home', 'dashboard', 'desktop-widget']`
2. **`IssuesMyAssignedWidgetComponent`** (`packages/Angular/src/lib/widgets/issues-my-assigned-widget.component.ts`):
   - **ClassFactory Key**: `IssuesMyAssignedWidget`
   - **Icon**: `fa-solid fa-list-check`
   - **Kind**: `compiled-angular`
   - **Source App**: `Issues`
   - **Supported Surfaces**: `['home', 'dashboard', 'tray', 'companion']`

Both widgets implement canonical `WidgetHostProps` and type surfaces against `WIDGET_SURFACES` from `@memberjunction/interactive-component-types` without widening.

## 2. Fail-Closed Identity & Data Loading

- `ResolveIssuesWidgetScope()` requires `provider.CurrentUser` with a valid UUID `ID`, enforces equality when `hostContext.userId` is provided, and validates `hostContext.organizationId` and `appScope`. Unresolved scope renders an empty state with zero `RunView` calls.
- `CanReadEntityMetadata()` fails closed (`false`) whenever `provider.Entities` is unpopulated or lacks `CanRead` permission for the current user.
- Queries use batched `RunViews` with `ResultType: 'simple'` and explicit `Fields` (`ISSUE_WIDGET_FIELDS`) prioritizing urgent (`Critical` / `High`) rows alongside recent fallback rows, plus unbounded `ResultType: 'count_only'` queries for exact badge totals (`TotalOpenCount`/`CriticalCount`/`HighCount` and `TotalAssignedCount`/`OpenAssignedCount`/`UrgentCount`).
- Every failure calls `LogError` naming the operation (`IssuesOpenQueueWidget: load open queue failed` / `IssuesMyAssignedWidget: load assigned issues failed`).

## 3. UI Primitives & Tokens

- Templates compose `<mj-surface Level="bare" [Frameless]="true" Padding="none">`, `<mj-card>`, `<mj-metric>`, `<mj-badge>`, `<mj-row>`, and `<mj-icon>` exclusively, styled with `--mj-*` CSS tokens.
