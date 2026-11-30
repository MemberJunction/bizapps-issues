# Specification: S6 Pluggable Issues Dashboard Widgets

- **Task / LeafSlice**: `DA51B040-E296-48C7-A8CF-C7AD0939658C` (`Slice 2: S6-Issues-Pluggable-Widgets`)
- **Package**: `@mj-biz-apps/issues-ng` (`packages/Angular`)
- **FactoryPlan**: `B7094F30-9C50-4C68-B029-9896A8E5E4D2`

## 1. Architecture & Discovery Contract

Two standalone Angular 21 `OnPush` widgets are registered under `BaseDashboardPart` (`@memberjunction/ng-dashboard-viewer`), absent from all `NgModule` declarations and exports, exported from `packages/Angular/src/public-api.ts`, and retained against tree-shaking via `LoadIssuesWidgets()` (invoked by `LoadBizAppsIssuesClient()`):

1. **`IssuesOpenQueueWidgetComponent`** (`packages/Angular/src/lib/widgets/issues-open-queue-widget.component.ts`):
   - **ClassFactory Key**: `@RegisterClass(BaseDashboardPart, 'IssuesOpenQueueWidget')`
   - **Icon**: `fa-solid fa-bug`
   - **Kind**: `compiled-angular`
   - **Source App**: `Issues`
   - **Supported Surfaces**: `['home', 'dashboard', 'desktop-widget']` (typed against canonical `WIDGET_SURFACES` from `@memberjunction/interactive-component-types`)
2. **`IssuesMyAssignedWidgetComponent`** (`packages/Angular/src/lib/widgets/issues-my-assigned-widget.component.ts`):
   - **ClassFactory Key**: `@RegisterClass(BaseDashboardPart, 'IssuesMyAssignedWidget')`
   - **Icon**: `fa-solid fa-list-check`
   - **Kind**: `compiled-angular`
   - **Source App**: `Issues`
   - **Supported Surfaces**: `['home', 'dashboard', 'tray', 'companion']` (typed against canonical `WIDGET_SURFACES`)

Both widgets implement `WidgetHostProps` and `CompiledWidgetComponentInstance` without widening host contracts.

## 2. Data Loading, Filtering & Navigation

- Read-only `RunView` queries use `ResultType: 'simple'` and explicit `WIDGET_ISSUE_FIELDS`, gated by `CanReadEntityMetadata`.
- `IssuesOpenQueueWidgetComponent` queries `ClosedAt IS NULL`, defensively excludes terminal status rows, and sorts by severity (`Critical` -> `High` -> `Medium` -> `Low`) and creation timestamp descending.
- `IssuesMyAssignedWidgetComponent` resolves the current user (`CurrentUser.ID` plus matching `MJ_BizApps_Common: People` record via email when readable), filters strictly to that user's assigned issues, persists `openOnly` via `WidgetHostProps.onSaveUserSettings` / `UserSettingsChanged` (zero `localStorage`), and adapts layout density on compact `tray` and `companion` surfaces.
- Row selection navigates via upward host intent (`RequestOpenEntityRecord` / `WidgetHostProps.onOpenRecord`) or `NavigationService.OpenEntityRecord`.

## 3. UI Primitives & Standards Compliance

- Composes `<mj-surface Level="bare" [Frameless]="true" Padding="none">`, `<mj-card>`, `<mj-metric>`, `<mj-row>`, `<mj-badge>`, and `<mj-icon>` from `@memberjunction/ui-primitives-core/angular`.
- Styles use semantic `--mj-*` CSS custom properties exclusively with zero raw hex/rgb/hsl color literals, zero `any`, zero lazy `unknown` casts, zero `.Get()`/`.Set()`, and zero `localStorage`.

## 4. Verification

- **Build**: `pnpm --filter @mj-biz-apps/issues-ng run build` (`ngc`)
- **Typecheck**: `pnpm --filter @mj-biz-apps/issues-ng run test:types` (`tsc --noEmit -p tsconfig.spec.json`)
- **Unit & DOM Specs**: `pnpm --filter @mj-biz-apps/issues-ng run test` (`vitest run`)
