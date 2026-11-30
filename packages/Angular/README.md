# `@mj-biz-apps/issues-ng`

Angular 21 client bootstrap, dashboards, triage pages, section resources, and entity form components for the **BizApps Issues** MemberJunction Open App.

## Key Surfaces

- **Section Resources (`src/lib/sections/issues-sections.component.ts`)**: Four `@RegisterClass(BaseResourceComponent, ...)` Explorer views (`IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, `IssueTypesSectionResource`) retained via `LoadIssuesSectionResources()` and `LoadBizAppsIssuesClient()`, each preserving `NotifyLoadComplete()` and wrapping its page in a bare, frameless, no-padding `<mj-surface Level="bare" [Frameless]="true" Padding="none">` with no outer `<mj-card>` wrapper.
- **Issues Dashboard (`src/lib/pages/issues-dashboard.page.ts`)**: Incident & defect triage dashboard with Kanban/list view switcher, search and severity/scope filters, KPI summary strip, priority/status watchlist, detail drawer, and create modal.
- **My Issues Hub (`src/lib/pages/my-issues.page.ts`)**: Viewer-scoped reported/unresolved issue hub (fail-closed when `CurrentUser.Email` is absent) with summary KPIs and interactive issue rows.
- **Triage & SLA Command (`src/lib/pages/issue-triage.page.ts`)**: Critical/high-severity SLA monitoring view with live severity counts and prioritized triage backlog rows.
- **Entity Forms (`src/lib/generated/` & `src/lib/custom/`)**: Generated entity forms and custom form panels (`IssueHeroHeaderPanel`, `IssueOverviewPanel`) left untouched in this slice.

## MJ UI Primitives Adoption (Wave S6)

The three upgraded pages and the section resources compose standalone primitives from `@memberjunction/ui-primitives-core/angular`:

- `<mj-surface Level="bare" [Frameless]="true" Padding="none">` for page-level wrappers, hero headers, and KPI grids (zero extra outer card wrappers).
- `<mj-stat-tile>` for KPI and SLA summary metrics (**Active Issues**, **Critical Severity**, **In Triage**, **Resolved**, **Closed**, **Reported by Me**, **High Priority**, **SLA Target Met**).
- `<mj-card>` (`mjCardHeader`, `mjCardBody`) for header toolbars, filter bars, and watchlist/backlog panels.
- `<mj-row>` (`mjRowLeading`, `mjRowContent`, `mjRowTrailing`) for interactive issue list rows and empty states without nested interactive controls (WCAG 4.1.2 safe).
- `<mj-badge>` and `<mj-icon>` driven by shared pure helpers (`GetSeverityBadgeTone`, `GetStatusBadgeTone`, `GetSeverityIconName`).

All upgraded styles rely exclusively on semantic `--mj-*` CSS design tokens with zero raw `#hex`, `rgb()`, `rgba()`, or `hsl()` literals.

## Dependencies

- `@memberjunction/ui-primitives-core`: `^6.3.0-edge.1` (`peerDependencies` and `devDependencies`, never re-exported from `src/public-api.ts`).
- `@memberjunction/ng-dashboard-viewer`: `^6.3.0-edge.1` (`peerDependencies` and `devDependencies`).
- `@angular/*` `devDependencies` use `^21.1.3` caret ranges to stay compatible with joined MJ workspace resolutions.

## Build & Verification

```bash
# Compile with Angular compiler (ngc, strictTemplates)
pnpm --filter @mj-biz-apps/issues-ng run build

# Run Vitest unit & primitive composition specs
pnpm --filter @mj-biz-apps/issues-ng run test
```
