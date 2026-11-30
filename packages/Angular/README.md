# `@mj-biz-apps/issues-ng`

Angular Explorer dashboards, Kanban/list triage views, detail/edit drawers, Report Issue dialog, and standalone compiled pluggable widgets for the **BizApps Issues** Open App.

## Pluggable Dashboard Widgets (`src/lib/widgets/`)

Standalone `@RegisterClass(BaseDashboardPart, ...)` widgets retained against tree-shaking by `LoadIssuesWidgets()` (invoked during client bootstrap by `LoadBizAppsIssuesClient()`), exported from `src/public-api.ts` (never declared or exported in any `NgModule`), and composed exclusively with `@memberjunction/ui-primitives-core/angular` (`<mj-surface Level="bare" [Frameless]="true" Padding="none">`, `<mj-card>`, `<mj-metric>`, `<mj-badge>`, `<mj-row>`, `<mj-icon>`) and semantic `--mj-*` CSS design tokens:

| Widget ID | Class Key (`BaseDashboardPart`) | Component | Icon | Kind | Source App | Supported Surfaces | Default Span |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `issues-open-queue` | `IssuesOpenQueueWidget` | `IssuesOpenQueueWidgetComponent` | `fa-solid fa-bug` | `compiled-angular` | `Issues` | `['home', 'dashboard', 'desktop-widget']` | `6 cols x 2 rows` (`md`) |
| `issues-my-assigned` | `IssuesMyAssignedWidget` | `IssuesMyAssignedWidgetComponent` | `fa-solid fa-list-check` | `compiled-angular` | `Issues` | `['home', 'dashboard', 'tray', 'companion']` | `6 cols x 2 rows` (`md`) |

### Widget Contracts & Security Guardrails

- **Canonical Surface Contract**: Both widgets implement `WidgetHostProps` and type `SupportedSurfaces` / `supportedSurfaces` against canonical `WIDGET_SURFACES` from `@memberjunction/interactive-component-types` without widening (`'mobile'` is not a supported surface).
- **Fail-Closed Identity & Scope Guard (`ResolveIssuesWidgetScope`)**: Both widgets require a valid `provider.CurrentUser` with a canonical UUID `ID`, verify that any explicit `hostContext.userId` matches `CurrentUser.ID`, and validate `hostContext.organizationId` and `appScope`. Missing `CurrentUser`, divergent `hostContext.userId`, or unresolved scope renders an empty state and issues **zero** `RunView` calls.
- **Open Queue (`IssuesOpenQueueWidgetComponent`)**: Queries `MJ_BizApps_Issues: Issues` in a single `RunViews` batch (`ResultType: 'simple'` with explicit `ISSUE_WIDGET_FIELDS` for urgent `Critical`/`High` and recent fallback open rows, plus unbounded `ResultType: 'count_only'` queries for `TotalOpenCount`, `CriticalCount`, and `HighCount`), filtering out terminal statuses (`ClosedAt IS NULL AND Status NOT IN ('Closed', 'Won''t Fix')`) and sorting by `Severity` (`Critical` > `High` > `Medium` > `Low`), `Priority`, and creation timestamp descending.
- **My Assigned (`IssuesMyAssignedWidgetComponent`)**: Resolves the signed-in user's `User.ID` and matching `MJ_BizApps_Common: People` record (when readable), batches `RunViews` across urgent/recent assignee-scoped rows (`ResultType: 'simple'`) and unbounded `ResultType: 'count_only'` summary counts (`TotalAssignedCount`, `OpenAssignedCount`, `UrgentCount`), enforces defense-in-depth UUID matching, supports `All` / `Open` filtering via `WidgetHostProps.onSaveUserSettings` and `UserSettingsChanged` (never `localStorage`), and adapts layout density on compact `tray` / `companion` surfaces.
- **Observability**: Every `RunView` failure (`Success === false` or thrown error) calls `LogError` naming the widget operation before falling back to the error empty state.

## Commands

```bash
pnpm --filter @mj-biz-apps/issues-ng build
pnpm --filter @mj-biz-apps/issues-ng typecheck
pnpm --filter @mj-biz-apps/issues-ng test
```
