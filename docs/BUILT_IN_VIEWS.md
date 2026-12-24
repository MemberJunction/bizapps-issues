# Built-In Views — BizApps Issues

**BizApps Issues** ships four curated, tenant-agnostic Layer 2 built-in `MJ: User Views` supporting case triage, SLA command operations, multi-dimensional backlog analysis, and monthly intake trends across `MJ_BizApps_Issues: Issues` and `MJ_BizApps_Issues: Issue Comments`.

> For platform-wide architecture, ownership rules, three-layer security enforcement, and authoring standards, see the MemberJunction Core guide: **[`guides/BUILT_IN_VIEWS_GUIDE.md`](https://github.com/MemberJunction/MJ/blob/next/guides/BUILT_IN_VIEWS_GUIDE.md)**.

---

## Built-In Views Catalog

Declared in [`metadata/user-views/.builtin-views.json`](../metadata/user-views/.builtin-views.json) with paired `UI`-role read-only grants in [`metadata/resource-permissions/.builtin-views-permissions.json`](../metadata/resource-permissions/.builtin-views-permissions.json):

| # | Entity | View Name | Modality | Key Interactive Features | Business Workflow & Purpose | Stable View ID |
|---|---|---|---|---|---|---|
| 1 | `MJ_BizApps_Issues: Issues` | **Issues — Triage & Lifecycle Kanban Board** | `Kanban` | Ordered workflow columns (`New → Triaged → In Progress → Waiting on Reporter → Resolved → Closed`), `Priority` swimlanes, `Severity` badges, `ResolutionDueAt` SLA dates, drag-and-drop | Triage incoming cases visually, prioritize escalations across swimlanes, and advance tickets cleanly through every stage | `96E49B27-95C1-45F9-8741-0682C58F0ADE` |
| 2 | `MJ_BizApps_Issues: Issues` | **Issues — Triage & SLA Command Console** | `Grid` | Severity, Status, and predictive escalation risk badges, sticky comment totals, Tabbed Master-Detail (`Issue Overview` form panel, `SLA & Escalation` summary, `Discussion Thread` Grid, and `Comment Timeline` feed colored by `Source`) | Operate high-volume support and defect queues with immediate access to SLA targets, predictive risk bands, and multi-channel comment history | `B17B49DB-62C3-4838-8950-920E3291F11E` |
| 3 | `MJ_BizApps_Issues: Issues` | **Issues — Backlog Matrix by Type & Status** | `Pivot` | `IssueType → Severity × Status` Pivot with `databars`, `distinct-columns` coloring, row outcome share %, average comments, subtotals, grand totals, and drill-down `GridState` | Diagnose backlog concentration across issue types and severities and click any cell to drill directly into the matching cases | `2BF19791-4F3B-4CBE-AD55-B67FC37FD9DD` |
| 4 | `MJ_BizApps_Issues: Issues` | **Issues — Intake & Severity Trend** | `Chart` | Monthly stacked vertical bar chart (`__mj_CreatedAt` bucketed by month, stacked by `Severity`) with click-to-drill-down `GridState` | Monitor monthly ticket intake volume and severity mix over time to spot regressions or seasonal spikes | `D8221F3B-6A29-4095-ADA8-D24E5C37D31E` |

---

## Stable Deep Links

Because every built-in view uses a deterministic UUID, you can bookmark or embed direct links in support playbooks, dashboards, and escalation alerts:

- **Issues — Triage & Lifecycle Kanban Board:**
  `/app/data-explorer/Data?entity=MJ_BizApps_Issues%3A%20Issues&viewId=96E49B27-95C1-45F9-8741-0682C58F0ADE`
- **Issues — Triage & SLA Command Console:**
  `/app/data-explorer/Data?entity=MJ_BizApps_Issues%3A%20Issues&viewId=B17B49DB-62C3-4838-8950-920E3291F11E`
- **Issues — Backlog Matrix by Type & Status:**
  `/app/data-explorer/Data?entity=MJ_BizApps_Issues%3A%20Issues&viewId=2BF19791-4F3B-4CBE-AD55-B67FC37FD9DD`
- **Issues — Intake & Severity Trend:**
  `/app/data-explorer/Data?entity=MJ_BizApps_Issues%3A%20Issues&viewId=D8221F3B-6A29-4095-ADA8-D24E5C37D31E`

---

## Administration, Customization & Security

All built-in views are owned by the platform `System` user (`not.set@nowhere.com`), ship with `IsDefault = false` (preserving the default entity grid), and grant read-only `View` permission to the `UI` role. Entity-level permissions, Row-Level Security (RLS), and Field-Level Security (FLS) are always enforced for the active viewer.

- **Turn Off Globally:** Administrators (`User.Type = 'Owner'`) can open **Data Explorer → Configure View → Properties** and set **`IsShared = false`** to hide a built-in view from non-owner users without deleting its record.
- **Restrict by Role:** Open **Configure View → Sharing** (`MJ: Resource Permissions`), remove the `UI` role grant, and assign `View` access only to specific triage or support roles.
- **Customize Safely (`Save As`):** Open any built-in view and click **Save As** to create a team-owned copy with custom filters, columns, or Master-Detail tabs so future Open App metadata upgrades never overwrite your customizations.
