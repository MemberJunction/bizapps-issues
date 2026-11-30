# `@mj-biz-apps/issues-ng`

Client bootstrap and Angular UI package for **BizApps Issues**, loaded by MJ Explorer via the `LoadBizAppsIssuesClient` startup export declared in [`mj-app.json`](../../mj-app.json).

## Architecture

- **`src/public-api.ts`** — Client bootstrap and tree-shaking anchors (`LoadBizAppsIssuesClient`) registering generated entity forms (`GeneratedFormsModule`), custom form panels (`CustomFormsModule`), `IssuesModule`, and all Explorer resource drivers (`LoadIssuesSectionResources()`).
- **`src/lib/sections/issues-sections.component.ts`** — Explorer `BaseResourceComponent` resource drivers (`IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, `IssueTypesSectionResource`), each registered with `@RegisterClass(BaseResourceComponent, ...)` and invoking `this.NotifyLoadComplete()`.
- **`src/lib/pages/`** — Feature views for `IssuesDashboardPageComponent` (`issues-dashboard.page.ts`), `IssueTriagePageComponent` (`issue-triage.page.ts`), `MyIssuesPageComponent` (`my-issues.page.ts`), and `IssueTypesPageComponent` (`issue-types.page.ts`).
- **`src/lib/components/`** — Reusable Kanban board (`IssueKanbanComponent`), tabular list (`IssueListComponent`), slide-in detail drawer (`IssueDetailPanelComponent`), edit modal (`IssueEditPanelComponent`), overview widget (`IssueOverviewComponent`), and Report Issue dialog (`ReportIssueComponent`).
- **`src/lib/shared/`** — Strongly-typed `ResultType: 'simple'` query projections (`ISSUE_LIST_FIELDS`, `IssueSimpleRow`, `MapIssueSimpleRowToCardItem`).
- **`src/lib/generated/`** — CodeGen-generated entity form components and registration manifest (never hand-edited).

## UI Composition & MJ UI Primitives Adoption

The Issues dashboard, triage command, my-issues hub, and section resource wrappers compose standalone primitives from `@memberjunction/ui-primitives-core/angular` while preserving MJ Explorer resource registration, `NotifyLoadComplete()`, and `RunView` `ResultType: 'simple'` data access:

- **Primitives rendered**: `<mj-surface>`, `<mj-card>`, `<mj-stat-tile>` (rendering `<mj-metric>`, `<mj-badge>`, and `<mj-icon>`), `<mj-badge>`, `<mj-row>`, and `<mj-icon>`, with structural directives `[mjSurfaceBody]`, `[mjCardHeader]`, `[mjCardBody]`, `[mjRowLeading]`, `[mjRowContent]`, and `[mjRowTrailing]`.
- **Frameless layout wrappers**: Section resources wrap their outer Explorer chrome in `<mj-page-layout>` with an inner `<mj-surface Level="bare" [Frameless]="true" Padding="none">`, and adopted page containers use `<mj-surface Level="bare" [Frameless]="true" Padding="none">` so primitives compose seamlessly without duplicate outer borders or layout drift across the 5-column dashboard KPI grid, 4-column triage SLA grid, and section flow.
- **Design tokens & icons**: Styles in the adopted pages and section wrappers use semantic `--mj-*` CSS custom properties exclusively (zero raw `#hex`, `rgb()`, `rgba()`, or `hsl()` color literals), `ChangeDetectionStrategy.OnPush`, and Font Awesome 6 Free Solid (`fa-solid fa-*`) icons alongside built-in primitive vector icons.
- **No decorative left-borders**: Status and severity emphasis on stat tiles and cards relies on semantic `Tone` tokens and `<mj-badge>` chips rather than decorative colored left borders.

## Dependencies & Pinning

`packages/Angular/package.json` declares `@memberjunction/ui-primitives-core` and `@memberjunction/ng-dashboard-viewer` in `peerDependencies` at `^6.3.0-edge.1` and pins `@angular/*` `devDependencies` to the `21.2.22` era platform anchor while keeping `pnpm-lock.yaml` untouched.

## Build & Test

```sh
pnpm --filter @mj-biz-apps/issues-ng run build
pnpm --filter @mj-biz-apps/issues-ng run test
```
