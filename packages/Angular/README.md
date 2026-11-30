# @mj-biz-apps/issues-ng

Angular Explorer UI package for **BizApps Issues**, providing section resources (`BaseResourceComponent`), dashboard pages, Kanban/list views, detail/edit panels, custom entity form panels, and generated entity forms.

## Exported Resources & Pages

| Driver Class / Component | Purpose |
| --- | --- |
| `IssuesSectionResource` / `IssuesDashboardPageComponent` | Main Issues dashboard with KPI strip, search/severity/scope filters, Kanban board, list view, detail drawer, and Report Issue dialog |
| `MyIssuesSectionResource` / `MyIssuesPageComponent` | Viewer-scoped personal queue (`Reported by Me` / `Active Unresolved`) filtered to the signed-in user's email |
| `IssueTriageSectionResource` / `IssueTriagePageComponent` | Escalation command view tracking `Critical`, `High`, and untriaged issues with SLA metrics |
| `IssueTypesSectionResource` / `IssueTypesPageComponent` | Reference view for configured `Issue Types` and ordered `Lifecycle Statuses` |

## UI Primitives Adoption (`@memberjunction/ui-primitives-core`)

The Issues dashboard pages (`issues-dashboard.page.ts`, `issue-triage.page.ts`, `my-issues.page.ts`) and section resource wrappers (`sections/issues-sections.component.ts`) compose standalone Angular bindings from `@memberjunction/ui-primitives-core/angular`:

- **Layout & Chrome**: Preserves `<mj-page-layout>` outer flex-column geometry with `<mj-surface Level="bare" [Frameless]="true" Padding="none">` containers around KPI strips, filter bars, and section hosts.
- **KPIs & Cards**: Renders header panels, metric strips, and list containers with `<mj-card>` and `<mj-stat-tile>` (which composes `<mj-metric>`, `<mj-badge>`, and `<mj-icon>`).
- **Rows & Semantic Badges**: Renders triage and personal issue queues using interactive `<mj-row>` items (`mjRowLeading`, `mjRowContent`, `mjRowTrailing`), `<mj-icon>` glyphs, and `<mj-badge>` pills for severity, priority, and lifecycle status.
- **Design Tokens**: Styled exclusively with semantic `--mj-*` CSS custom properties (`--mj-bg-surface-sunken`, `--mj-text-primary`, `--mj-brand-primary`, `--mj-status-*`, `--mj-space-*`, `--mj-radius-*`), with zero hardcoded color literals or decorative divider borders.
- **Pure Presentation Helpers**: [`src/lib/pages/issues-presentation.helpers.ts`](src/lib/pages/issues-presentation.helpers.ts) centralizes status/severity/priority-to-tone mapping (falling back to `'neutral'` for blank or unrecognized values), canonical label formatting, and single-pass KPI computation over `RunView` (`ResultType: 'simple'`) rows.
- **Angular Peer Alignment**: Declares `@memberjunction/ui-primitives-core` as a caret peer (`^6.3.0-edge.1`) and uses caret `@angular/*` `devDependencies` (`^21.1.3`) so workspace installs resolve a single `@angular/core` instance during `ngc` template type-checking.

## Build & Test

```bash
# Compile Angular templates and TypeScript declarations via ngc
pnpm --filter @mj-biz-apps/issues-ng run build

# Run Node-environment Vitest unit specs for presentation & KPI helpers
pnpm --filter @mj-biz-apps/issues-ng run test
```

> **Visual Verification**: Live rendering verification inside MJ Explorer is pending human review; no standalone browser harness is bundled in this package.
