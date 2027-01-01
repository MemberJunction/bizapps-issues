# MemberJunction BizApps — Issues

**Association-grade case, ticket, defect triage, and SLA management built natively on MemberJunction.** Track appellation disputes, cold-chain excursions, sensory lab tickets, customer feedback, and engineering defects with atomic per-scope numbering (`APPELLATION-1`, `COLD-CHAIN-1`), server-enforced authorship and lifecycle timestamps, polymorphic assignees and origins, predictive escalation scoring, and a grounded **Chief of Staff AI Triage Copilot**.

> **Explore the complete functional & architectural walkthrough:** **[`docs/SHOWCASE_GUIDE.md`](docs/SHOWCASE_GUIDE.md)**

![Issues Kanban Board — Lifecycle Columns, KPIs & International Cheese Federation Cases](docs/images/readme/01-issues-kanban-board.png)

---

## Why BizApps Issues?

Instead of scattering support cases, bug reports, and operational escalations across ad-hoc tables, **BizApps Issues** provides a single reusable case/ticket foundation on top of **BizApps Common** and **BizApps Tasks**:

| Capability | Powered By | What You Get Out of the Box |
|---|---|---|
| **Visual Kanban & List Operations** | `IssuesSectionResource` (`@mj-biz-apps/issues-ng`) | Drag-free instant switch between 6-stage Kanban boards (`New`, `Triaged`, `In Progress`, `Waiting on Reporter`, `Resolved`, `Closed`) and filterable Severity/Priority/Scope tables with live KPI counters |
| **Atomic Per-Scope Numbering** | `IssueEntityServer` + `spAssignNextIssueNumber` | Server-assigned, immutable human-readable keys scoped by `AppScope` (e.g., `APPELLATION-1`, `COLD-CHAIN-1`, `SENSORY-LAB-1`, `CERTIFICATION-1`) — impossible for clients to forge or collide |
| **Tamper-Proof Authorship & Lifecycle** | `IssueEntityServer` & `IssueCommentEntityServer` | Automatic `ResolvedAt` and `ClosedAt` stamping on status transitions, server-derived `AuthorPersonID`/`AuthorEmail` from `ContextCurrentUser`, author-only comment edits, and channel-agnostic `inbound`/`outbound`/`internal` comment direction |
| **Polymorphic Assignees & Origins** | `EntityField.EntityIDFieldName` | Assign any case to a human (`MJ_BizApps_Common: People`) or an AI Agent (`MJ: AI Agents`), and link `SourceEntityID`/`SourceRecordID` to any MemberJunction entity record |
| **Predictive Escalation Scoring** | `vwIssues` + Predictive Studio columns | Materialized `PredictedCriticalEscalationProbability` (`0.0000`–`1.0000`) and `PredictedEscalationRiskBand` (`Low`, `Medium`, `High`, `Critical`) ready for automated triage prioritization |
| **Chief of Staff AI Triage Copilot** | `Issues` Chief of Staff Skill (`Get Records` / `Get Record`) | Natural-language triage briefings in `/app/chat` that query live entities under the caller's exact permissions and cite clickable issue records with zero unintended mutations |

---

## Visual Tour

> All 7 screenshots below are captured deterministically at `1440x900` HiDPI from the public-safe **International Cheese Federation (More Cheese)** showcase dataset (`pnpm run seed:showcase` + `pnpm run screenshots:refresh`). See **[`docs/SHOWCASE_GUIDE.md`](docs/SHOWCASE_GUIDE.md)** for the full end-to-end walkthrough.

### 1. Issues Kanban Board & Live KPI Strip
Operations directors land on an executive KPI strip (`Active Issues`, `Critical Severity`, `In Triage`, `Resolved`, `Closed`) above live workflow columns spanning `New`, `Triaged`, `In Progress`, `Waiting on Reporter`, `Resolved`, and `Closed`.

![Issues Kanban Board](docs/images/readme/01-issues-kanban-board.png)

### 2. Issues List & Severity / Priority Matrix
Switch to List view for high-density sorting and filtering across severity, priority, lifecycle status, application scope (`Appellation`, `Cold-Chain`, `Sensory-Lab`, `Certification`, `Congress`), and reporter.

![Issues List Matrix](docs/images/readme/02-issues-list-matrix.png)

### 3. Issue Detail Slideover & Multi-Author Threaded Discussion
Click any case (such as `APPELLATION-1` — *PDO Comté 24-Month Labeling Dispute*) to inspect attributes, transition status, jump to the full MJ left-nav entity form, and collaborate across `inbound`, `internal`, and `outbound` comment threads with server-verified authorship.

![Issue Detail Drawer and Comments](docs/images/readme/03-issue-detail-and-comments.png)

### 4. Personal Queue (`My Issues` Hub)
Every staff member and reporter gets a focused view toggling between **Reported by Me** and **Active Unresolved** cases so follow-ups never slip through the cracks.

![My Issues Hub](docs/images/readme/04-my-issues-hub.png)

### 5. Triage & SLA Command
Escalation leads focus strictly on `Critical Severity`, `High Priority`, and `Untriaged / New` cases with SLA target tracking and instant access to detail drawers.

![Triage and SLA Command](docs/images/readme/05-triage-and-sla-command.png)

### 6. Configurable Issue Types & Lifecycle Workflows
Review configured `Issue Types` (`Bug`, `Feature Request`, `Question`, `Feedback` with default priorities and lifecycle Action hooks) alongside ordered `Lifecycle Statuses` (`New` through `Won't Fix`, flagging `Resolved` and `Terminal` gates).

![Types and Workflows](docs/images/readme/06-types-and-workflows.png)

### 7. Chief of Staff AI Triage Copilot (`/app/chat`)
Ask natural-language triage questions in MemberJunction Chat — the **`Issues`** Chief of Staff skill queries live entities via `Get Records` / `Get Record` under the caller's exact permissions to deliver a grounded escalation briefing with clickable issue record pills.

![Chief of Staff AI Triage Copilot](docs/images/readme/07-chief-of-staff-ai-triage.png)

---

## Architecture

```mermaid
flowchart TB
    subgraph UI["Issues Angular App (@mj-biz-apps/issues-ng)"]
        DASH["Issues Dashboard (Kanban & List + Detail Drawer)"]
        MY["My Issues Hub"]
        TRI["Triage & SLA Command"]
        TYP["Types & Workflows"]
    end

    subgraph Domain["Issues Domain (@mj-biz-apps/issues-core · entities · server · actions)"]
        ENT["IssueEntityServer & IssueCommentEntityServer (Atomic IssueNumber, Timestamps, Author Guard)"]
        ENG["IssueEngine & IssueWorkService (Issue-to-Task Handoff & Lifecycle Hooks)"]
        COS["Chief of Staff Skill: Issues (Get Records & Get Record Tools)"]
    end

    subgraph Upstream["Upstream OpenApps (mj-app.json Dependencies)"]
        COM["BizApps Common (People & Organizations)"]
        TSK["BizApps Tasks (Tasks & Task Types)"]
    end

    subgraph MJ["MemberJunction Core Platform"]
        GQL["GraphQL API, Permissions & Action Engine"]
        AI["AI Framework & Chief of Staff"]
    end

    UI --> Domain
    ENT --> COM
    ENG --> TSK
    COS --> AI
    Domain --> GQL
```

### Package Map

```text
MemberJunction/bizapps-issues (@mj-biz-apps/issues-*)
├── packages/
│   ├── Entities/              → @mj-biz-apps/issues-entities            (CodeGen entities & IssueEngineBase)
│   ├── Core/                  → @mj-biz-apps/issues-core                (IssueEngine, IssueService, IssueWorkService)
│   ├── CoreEntitiesServer/    → @mj-biz-apps/issues-core-entities-server (IssueEntityServer, IssueCommentEntityServer, SequenceService)
│   ├── Actions/               → @mj-biz-apps/issues-actions             (Issue lifecycle actions)
│   ├── Server/                → @mj-biz-apps/issues-server              (OpenApp server bootstrap)
│   ├── Angular/               → @mj-biz-apps/issues-ng                  (Kanban, List, Detail Drawer, My Issues, Triage, Types)
│   └── IntegrationTests/      → @mj-biz-apps/issues-integration-tests   (Dual-DBMS integration check bundles)
├── migrations/                → SQL Server migrations (__mj_BizAppsIssues)
├── migrations-pg/             → PostgreSQL migrations (__mj_BizAppsIssues)
├── metadata/                  → mj-sync metadata (Application, Roles, IssueTypes, IssueStatus, Chief of Staff skill)
├── scripts/                   → More Cheese ICF showcase seeder & Playwright README screenshot capture
└── test-harnesses/            → Integration runner & live full-stack CRUD/Permissions/LLM suite
```

---

## Schema Overview (`__mj_BizAppsIssues`)

All 5 tables live in `__mj_BizAppsIssues` (SQL Server and PostgreSQL):

- **`Issue`** — Core case/ticket record (`IssueNumber`, `Title`, `Description`, `IssueTypeID`, `StatusID`, `Severity`, `Priority`, `ReporterPersonID`, `ReporterEmail`, polymorphic `AssigneeEntityID`/`AssigneeRecordID`, polymorphic `SourceEntityID`/`SourceRecordID`, `AppScope`, `ResolvedAt`, `ClosedAt`, `PredictedCriticalEscalationProbability`, `PredictedEscalationRiskBand`, `PredictedEscalationScoredAt`).
- **`IssueComment`** — Threaded conversation (`IssueID`, `Body`, server-stamped `AuthorPersonID`/`AuthorEmail`, channel-agnostic `Source` in `inbound | internal | outbound`).
- **`IssueType`** — Classification catalog (`Bug`, `Feature Request`, `Question`, `Feedback`) with `DefaultPriority`, `DefaultTaskTypeID`, and lifecycle action hooks (`OnCreate`, `OnStatusChange`, `OnAssign`, `OnClose`).
- **`IssueStatus`** — Ordered workflow stages (`New`, `Triaged`, `In Progress`, `Waiting on Reporter`, `Resolved`, `Closed`, `Won't Fix`) with `IsDefault`, `IsResolved`, and `IsTerminal`.
- **`IssueNumberSequence`** — Atomic per-scope sequence counters managed exclusively by `spAssignNextIssueNumber`.

---

## Quick Start & Testing

```bash
# 1. Build all packages
pnpm run build:packages

# 2. Run unit tests across all packages
pnpm run test

# 3. Apply migrations & push metadata (from a staging copy)
pnpm run mj:migrate

# 4. Seed the More Cheese (International Cheese Federation) showcase dataset
pnpm run seed:showcase

# 5. Run live full-stack CRUD + multi-persona GraphQL + Chief of Staff LLM tests
pnpm run test:integration:live

# 6. Refresh all 7 HiDPI README screenshots (1440x900 @2x, < 500 KB, 0 console errors)
pnpm run screenshots:refresh -- --url http://localhost:4209 --out docs/images/readme
```

### Documentation & Reusable Skills

- **[`docs/NOTIFICATIONS.md`](docs/NOTIFICATIONS.md)** — Unified Inbox notification types (`Issue Assigned`, `SLA Breaching / Breached`, `Comment & Mention`, `Status Changed`), `ActionCompletedAt` hooks, SLA sweep deduplication, and `bizapps-tasks` boundaries.
- **[`docs/BUILT_IN_VIEWS.md`](docs/BUILT_IN_VIEWS.md)** — Catalog of 4 out-of-the-box Kanban, SLA Master-Detail Console, Backlog Pivot, and Intake Trend views with stable deep links & admin governance.
- **[`docs/SHOWCASE_GUIDE.md`](docs/SHOWCASE_GUIDE.md)** — Complete International Cheese Federation (More Cheese) functional & architectural walkthrough, AI prompts, permission matrix, and test coverage.
- **[`.claude/skills/refresh-readme-screenshots/SKILL.md`](.claude/skills/refresh-readme-screenshots/SKILL.md)** (mirrored in [`.agents/skills/refresh-readme-screenshots/SKILL.md`](.agents/skills/refresh-readme-screenshots/SKILL.md)) — Reusable coding-agent skill to re-seed, capture, and visually QA README screenshots.
- **[`docs/README_SCREENSHOTS_PLAYBOOK.md`](docs/README_SCREENSHOTS_PLAYBOOK.md)** — End-to-end screenshot pipeline and 7-point visual QA rubric.

---

## License

Business Source License 1.1 — see [LICENSE](./LICENSE) for details.
