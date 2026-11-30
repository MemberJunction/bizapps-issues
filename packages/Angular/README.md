# `@mj-biz-apps/issues-ng`

Angular client package for the **BizApps Issues** Open App (`MemberJunction/bizapps-issues`). Provides entity forms, custom form panels, dashboard pages, section resources, and standalone pluggable dashboard widgets.

## Pluggable Compiled Angular Widgets

Both widgets are standalone Angular components registered with `@RegisterClass(BaseDashboardPart, ...)` and retained from tree-shaking via `LoadIssuesWidgets()` (called automatically by `LoadBizAppsIssuesClient()`). Neither widget is declared or exported in `IssuesModule`.

### Widget Catalog

| Registration Key | Component | Title | Icon | Kind | Source App | Supported Surfaces |
| --- | --- | --- | --- | --- | --- | --- |
| `IssuesOpenQueueWidget` | `IssuesOpenQueueWidgetComponent` | Open Issue Queue | `fa-solid fa-bug` | `compiled-angular` | `Issues` | `home`, `dashboard`, `desktop-widget` |
| `IssuesMyAssignedWidget` | `IssuesMyAssignedWidgetComponent` | My Assigned Issues | `fa-solid fa-list-check` | `compiled-angular` | `Issues` | `home`, `dashboard`, `tray`, `companion` |

### Architecture & Security Guarantees

- **Canonical Host & Discovery Contract**: Both components implement `WidgetHostProps` (`@memberjunction/interactive-component-types`) and expose `static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata` (`@memberjunction/ng-dashboard-viewer`) using only canonical `WIDGET_SURFACES` values.
- **Fail-Closed Identity & Scope Resolution**: `ResolveIssuesWidgetScope()` returns `'denied'` when `CurrentUser` is missing, `CurrentUser.ID` is blank or non-UUID, or a supplied/required host `userId` or `organizationId` is blank or non-UUID. Denied scopes short-circuit to an empty state with zero `RunView` queries.
- **Lightweight Batched Data Access**: `LoadOpenQueueWidgetData()` and `LoadMyAssignedWidgetData()` query `MJ_BizApps_Issues: Issues` with `ResultType: 'simple'`, explicit field projections, and batched `ExtraFilter` predicates (`ClosedAt IS NULL`, `StatusID IN (...)`, `AssigneeRecordID IN (...)`). Load failures log via `LogError` with explicit operation names (`IssuesOpenQueueWidget: load queue` / `IssuesMyAssignedWidget: load assigned issues`).
- **UI Primitives & Tokens**: Templates compose `@memberjunction/ui-primitives-core/angular` (`mj-surface` with `Level="bare"`, `[Frameless]="true"`, `Padding="none"`, `mj-card`, `mj-metric`, `mj-badge`, `mj-row`, and `mj-icon`) styled exclusively with `--mj-*` CSS custom properties.

### Visual Verification

- **Status**: Pending live MJ Explorer review (verified via `ngc` compilation, strict TypeScript spec type-checking, and Vitest unit tests in this slice).

## Verification

```sh
pnpm --filter @mj-biz-apps/issues-ng run build
pnpm --filter @mj-biz-apps/issues-ng run test
```
