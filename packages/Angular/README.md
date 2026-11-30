# `@mj-biz-apps/issues-ng`

Angular client package for the **BizApps Issues** Open App (`MemberJunction/bizapps-issues`), providing MemberJunction Explorer dashboard pages, section resources, reusable issue workflow components, and generated/custom entity forms.

## UI Primitives Adoption (`@memberjunction/ui-primitives-core`)

The Issues dashboard pages and section resources adopt the shared standalone primitives from `@memberjunction/ui-primitives-core/angular` alongside `<mj-page-layout>` from `@memberjunction/ng-ui-components` and semantic `--mj-*` CSS design tokens.

### Dependency Alignment

`package.json` declares `@memberjunction/ui-primitives-core` and `@memberjunction/ng-dashboard-viewer` in `peerDependencies` at `^6.3.0-edge.1` (matching the MemberJunction single-copy peer model), keeps `@angular/*` `peerDependencies` at `^21.1.3`, and anchors `@angular/*` `devDependencies` at exact `21.1.3` alongside the Vitest test dependencies (`jsdom`, `rxjs`, `vitest`).

### Page & Section Architecture

| Component / Resource | File | Primitives & Chrome Used |
| --- | --- | --- |
| `IssuesDashboardPageComponent` | `src/lib/pages/issues-dashboard.page.ts` | `<mj-surface Level="bare" [Frameless]="true" Padding="none">` hero/KPI wrappers, `<mj-card>`, 5 KPI `<mj-stat-tile>`s, `<mj-badge>`, `<mj-row>` status strip, `<mj-icon>` |
| `MyIssuesPageComponent` | `src/lib/pages/my-issues.page.ts` | `<mj-surface Level="bare" [Frameless]="true" Padding="none">` hero/KPI wrappers, `<mj-card>`, `<mj-stat-tile>`, interactive `<mj-row>` queue & empty-state row, `<mj-badge>`, `<mj-icon>` |
| `IssueTriagePageComponent` | `src/lib/pages/issue-triage.page.ts` | `<mj-surface Level="bare" [Frameless]="true" Padding="none">` hero/SLA wrappers, `<mj-card>`, 4 SLA `<mj-stat-tile>`s, `<mj-row>` backlog/clear rows, `<mj-badge>`, `<mj-icon>` |
| `IssuesSectionResource`, `MyIssuesSectionResource`, `IssueTriageSectionResource`, `IssueTypesSectionResource` | `src/lib/sections/issues-sections.component.ts` | Preserves `@RegisterClass(BaseResourceComponent, ...)` and `NotifyLoadComplete()`, wrapping each page in `<mj-page-layout>` and `<mj-surface Level="bare" [Frameless]="true" Padding="none">` |

### Styling & Registration Conventions

- **Frameless Page Wrappers**: Hero and KPI regions use `<mj-surface Level="bare" [Frameless]="true" Padding="none">` to avoid redundant outer card chrome and layout drift.
- **Semantic `--mj-*` Design Tokens**: Component stylesheets rely exclusively on `--mj-*` CSS custom properties (`--mj-bg-surface-*`, `--mj-text-*`, `--mj-border-*`, `--mj-status-*`, `--mj-brand-*`, `--mj-space-*`, `--mj-radius-*`) with zero raw hex/rgb/hsl color literals.
- **Icons & Change Detection**: Vector icons use `<mj-icon>` for built-in Wave-1 slugs (`activity`, `alert-triangle`, `arrow-up`, `check`, `circle`, `info`, `user`) and `fa-solid fa-*` FontAwesome classes where a glyph is not yet in Wave-1 `@memberjunction/ui-primitives-core` (e.g., `fa-magnifying-glass`, `fa-columns`, `fa-list`, `fa-plus`); all components use `ChangeDetectionStrategy.OnPush` and Angular `@if` / `@for` control flow.

## Build & Test

```bash
# Compile Angular package (prebuild manifest + ngc)
pnpm --filter @mj-biz-apps/issues-ng run build

# Run Vitest jsdom component & primitives adoption specs
pnpm --filter @mj-biz-apps/issues-ng run test
```
