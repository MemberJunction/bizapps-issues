# `@mj-biz-apps/issues-ng`

Angular 21 client components, dashboards, form panels, and pluggable widgets for the BizApps Issues Open App (`MJ_BizApps_Issues`).

## Installation & Bootstrap

`LoadBizAppsIssuesClient()` in `src/public-api.ts` activates all `@RegisterClass` registrations across entity classes, generated/custom forms, section resources, and compiled dashboard widgets (`LoadIssuesWidgets()`).

```ts
import { LoadBizAppsIssuesClient } from '@mj-biz-apps/issues-ng';

LoadBizAppsIssuesClient();
```

## Pluggable Dashboard Widget Catalog

Both compiled widgets extend `BaseDashboardPart` (`@memberjunction/ng-dashboard-viewer`), implement `WidgetHostProps` (`@memberjunction/interactive-component-types`) without widening host contracts, compose `@memberjunction/ui-primitives-core/angular` primitives (`mj-surface`, `mj-card`, `mj-metric`, `mj-row`, `mj-badge`, `mj-icon`) with semantic `--mj-*` design tokens, and load read-only data via `RunView` (`ResultType: 'simple'`).

Both widgets are standalone Angular components, intentionally omitted from all `NgModule` declarations/exports, and retained against tree-shaking via `LoadIssuesWidgets()`.

| Widget Component | ClassFactory Key (`BaseDashboardPart`) | Icon | Kind | Source App | Supported Surfaces |
| --- | --- | --- | --- | --- | --- |
| `IssuesOpenQueueWidgetComponent` | `IssuesOpenQueueWidget` | `fa-solid fa-bug` | `compiled-angular` | `Issues` | `['home', 'dashboard', 'desktop-widget']` |
| `IssuesMyAssignedWidgetComponent` | `IssuesMyAssignedWidget` | `fa-solid fa-list-check` | `compiled-angular` | `Issues` | `['home', 'dashboard', 'tray', 'companion']` |

### `IssuesOpenQueueWidgetComponent`

- **ClassFactory Key**: `IssuesOpenQueueWidget`
- **Supported Surfaces**: `home`, `dashboard`, `desktop-widget`
- **Behavior**: Queries open issues (`ClosedAt IS NULL`), excludes terminal statuses, sorts by severity (`Critical` -> `High` -> `Medium` -> `Low`) and creation timestamp, displays KPI metrics (`Open`, `Critical`, `High`), renders empty and error states, and opens selected issues via `NavigationService` or `WidgetHostProps.onOpenRecord`.

### `IssuesMyAssignedWidgetComponent`

- **ClassFactory Key**: `IssuesMyAssignedWidget`
- **Supported Surfaces**: `home`, `dashboard`, `tray`, `companion`
- **Behavior**: Scopes queries strictly to the active user (`CurrentUser.ID` and matched `MJ_BizApps_Common: People` record via email when available), supports compact `tray` / `companion` surface density and host-persisted `openOnly` filtering (never touching `localStorage`), renders empty and error states, and navigates on row click.

## Verification

```sh
pnpm --filter @mj-biz-apps/issues-ng run build
pnpm --filter @mj-biz-apps/issues-ng run test:types
pnpm --filter @mj-biz-apps/issues-ng run test
```
