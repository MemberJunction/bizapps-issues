# `@mj-biz-apps/issues-ng`

Angular 21 client components, Explorer section resources, form panels, and compiled pluggable dashboard widgets for the **MemberJunction BizApps Issues** Open App (`mj-bizapps-issues`).

## Package Exports

Call `LoadBizAppsIssuesClient()` during application startup (configured in `mj-app.json` under `packages.client`) to retain all entity registrations, generated/custom forms, section resources, and pluggable dashboard widgets against tree-shaking.

- **Section Resources (`src/lib/sections/issues-sections.component.ts`):** `IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, `IssueTypesSectionResource` (`LoadIssuesSectionResources()`)
- **Dashboard Pages (`src/lib/pages/`):** `IssuesDashboardPageComponent`, `MyIssuesPageComponent`, `IssueTriagePageComponent`, `IssueTypesPageComponent`
- **Reusable Components (`src/lib/components/`):** `ReportIssueComponent`, `IssueOverviewComponent`, `IssueKanbanComponent`, `IssueListComponent`, `IssueDetailPanelComponent`, `IssueEditPanelComponent`
- **Form Panels (`src/lib/custom/form-panels/`):** `IssueHeroHeaderPanel`, `IssueOverviewPanel`
- **Pluggable Dashboard Widgets (`src/lib/widgets/`):** `IssuesOpenQueueWidgetComponent`, `IssuesMyAssignedWidgetComponent` (`LoadIssuesWidgets()`)

---

## Pluggable Dashboard Widgets

Both Issues widgets are compiled Angular (`kind: 'compiled-angular'`) components extending `BaseDashboardPart`, registered with `@RegisterClass(BaseDashboardPart, '<ClassName>')`, implementing `WidgetHostProps` and `CompiledWidgetComponentInstance`, and composed from `@memberjunction/ui-primitives-core/angular` primitives (`<mj-surface>`, `<mj-card>`, `<mj-stat-tile>`, `<mj-row>`, `<mj-badge>`, `<mj-icon>`) with semantic `--mj-*` CSS design tokens.

| Widget Class | ClassFactory Key | Supported Surfaces | Icon | Default Span | Settings Schema |
| --- | --- | --- | --- | --- | --- |
| `IssuesOpenQueueWidgetComponent` | `IssuesOpenQueueWidget` | `['home', 'dashboard', 'desktop-widget']` | `fa-solid fa-bug` | `6 x 2` (`md`) | `maxItems`, `severityFilter`, `appScope` |
| `IssuesMyAssignedWidgetComponent` | `IssuesMyAssignedWidget` | `['home', 'dashboard', 'mobile', 'tray']` | `fa-solid fa-list-check` | `4 x 2` (`sm`) | `maxItems`, `includeResolved` |

### `IssuesOpenQueueWidgetComponent`

- **Discovery (`WidgetDiscoveryMetadata`):** Exposed via `IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata` (`ISSUES_OPEN_QUEUE_WIDGET_METADATA`) with `id: 'IssuesOpenQueueWidget'`, `category: 'Issues'`, `sourceApp: 'Issues'`, `kind: 'compiled-angular'`, `classRegistrationKey: 'IssuesOpenQueueWidget'`, `supportedSurfaces: ['home', 'dashboard', 'desktop-widget']`, and `icon: 'fa-solid fa-bug'`.
- **Query & Caching Pattern:** Lazily initializes `IssueEngineBase.Instance.Config(...)` for bounded `Issue Status` terminal/resolved lookup, then batches open issue rows (`ResultType: 'simple'`, explicit `ISSUE_WIDGET_FIELDS` projection) and open/critical counts (`ResultType: 'count_only'`) in a single `RunView.FromMetadataProvider(provider).RunViews([...])` call.
- **Host Integration:** Honors `WidgetHostProps.userSettings` (`maxItems`, `severityFilter`, `appScope`), persists interactive severity filter changes via `onSaveUserSettings` (never `localStorage`), opens selected issues via `onOpenRecord`, and adapts compactly for `desktop-widget` / `sm` surfaces.

### `IssuesMyAssignedWidgetComponent`

- **Discovery (`WidgetDiscoveryMetadata`):** Exposed via `IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata` (`ISSUES_MY_ASSIGNED_WIDGET_METADATA`) with `id: 'IssuesMyAssignedWidget'`, `category: 'Issues'`, `sourceApp: 'Issues'`, `kind: 'compiled-angular'`, `classRegistrationKey: 'IssuesMyAssignedWidget'`, `supportedSurfaces: ['home', 'dashboard', 'mobile', 'tray']`, and `icon: 'fa-solid fa-list-check'`.
- **User & Assignee Resolution:** Resolves the signed-in viewer's MJ User ID and any linked `MJ_BizApps_Common: People` record (`LinkedUserID` or `Email` match when readable) via `ResolveViewerAssigneeRecordIds(...)`, failing closed with an empty list when unauthenticated.
- **Query & Host Integration:** Batches scoped `AssigneeRecordID IN (...)` rows (`ResultType: 'simple'`) and count totals (`ResultType: 'count_only'`) via `RunViews`, excludes closed/terminal and resolved issues unless `includeResolved` is enabled, persists toggle changes via `onSaveUserSettings`, and adapts compactly for `mobile` and `tray` surfaces.

---

## Build & Verification

```sh
pnpm --filter @mj-biz-apps/issues-ng build   # runs mj codegen manifest + ngc
pnpm --filter @mj-biz-apps/issues-ng test    # runs Vitest unit + DOM primitive specs
```
