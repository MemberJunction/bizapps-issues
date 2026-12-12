# BizApps Issues — International Cheese Federation (More Cheese) Showcase Guide

This public walkthrough demonstrates **MemberJunction BizApps Issues** (`mj-bizapps-issues`) end to end using the fictional **International Cheese Federation (ICF)** — a global trade association of artisan cheesemakers, PDO creameries, sensory judging labs, and exhibition organizers.

Every screenshot, persona, and live test below is 100% reproducible against any isolated MemberJunction environment using two commands (`pnpm run seed:showcase` and `pnpm run test:integration:live`).

---

## 1. Cast & Domain Universe (ICF)

| Persona | Email | Role & Perspective |
|---|---|---|
| **Claire Dubois** (`CD`) | `claire.dubois@morecheese.org` | Managing Director, ICF — auto-login presenter (`Owner` / `Developer` + `UI` + `Integration`) |
| **Marco Bellini** | `marco.bellini@morecheese.org` | Chief Food-Safety & Appellation Officer — leads PDO labeling disputes & raw-milk certification cases |
| **Elena Kovacs** | `elena.kovacs@morecheese.org` | Senior Cold-Chain & Exhibition Support Lead — triages refrigerated vault telemetry & freight holds |
| **Haruto Yamamoto** | `haruto.yamamoto@morecheese.org` | Director of Sensory Lab & Judging — oversees blind-tasting scanners & flavor wheel calibration |
| **Astrid Lindqvist** | `astrid.lindqvist@morecheese.org` | VP of Congress Operations — manages World Cheese Congress 2027 exhibitor engineering requests |
| **Bianca Fonseca** | `bianca.fonseca@morecheese.org` | Director of Member Services — coordinates member creamery inquiries & billing feedback |
| **Lucia Rossi** | `member.icf@morecheese.org` | Head Cheesemaker, *Caseificio Valle d'Oro* — external member persona (`UI` role) |
| **Devon Mercer** | `outsider.icf@morecheese.org` | Independent Dairy Trade Observer — zero-role external user used for GraphQL permission boundary tests |

---

## 2. Core User Journeys

### Journey A — Portfolio Kanban & Operational KPIs (`/app/issues`)
Staff leaders open **Issues** to inspect live portfolio health (`Active Issues`, `Critical Severity`, `In Triage`, `Resolved`, `Closed`) and scan cases organized by workflow column (`New`, `Triaged`, `In Progress`, `Waiting on Reporter`, `Resolved`, `Closed`).

Each card carries an immutable, server-assigned `IssueNumber` derived from its `AppScope` (`APPELLATION-1`, `COLD-CHAIN-1`, `SENSORY-LAB-1`, `CERTIFICATION-1`, `CONGRESS-1`), severity badge, and reporter identity.

![Issues Kanban Board](./images/readme/01-issues-kanban-board.png)

### Journey B — High-Density List & Multi-Axis Filtering
Toggling to **List** view surfaces all 12 ICF cases in a compact operational matrix filterable by keyword, `Severity`, and `AppScope`.

![Issues List Matrix](./images/readme/02-issues-list-matrix.png)

### Journey C — Case Detail Slideover & Multi-Author Threaded Discussion
Selecting `APPELLATION-1` (*PDO Comté 24-Month Labeling Dispute — Unauthorized Alpine Seal on Export Lots*) opens the right-hand detail drawer displaying severity, priority, status, scope, reporter, and the chronological discussion thread.

`IssueCommentEntityServer` enforces server-side authorship on every `Save()`: `AuthorPersonID` and `AuthorEmail` are always stamped from `ContextCurrentUser`, preventing clients from spoofing another colleague's comments or editing someone else's note.

![Issue Detail Drawer and Comments](./images/readme/03-issue-detail-and-comments.png)

### Journey D — Personal Queue (`My Issues` Hub)
The **My Issues** view isolates items reported by or assigned to the signed-in user (**Claire Dubois**), with instant tabs for `Reported by Me` and `Active Unresolved`.

![My Issues Hub](./images/readme/04-my-issues-hub.png)

### Journey E — Triage & SLA Command
The **Triage & SLAs** surface concentrates exclusively on `Critical Severity`, `High Priority`, and `Untriaged / New` cases — spotlighting the Pavilion B `+6.8°C` cold-chain excursion (`COLD-CHAIN-1`), PDO Comté export hold (`APPELLATION-1`), Hokkaido perishable freight delay (`COLD-CHAIN-2`), and Sensory Lab barcode mismatch (`SENSORY-LAB-1`).

![Triage and SLA Command](./images/readme/05-triage-and-sla-command.png)

### Journey F — Issue Types & Lifecycle Workflows
The **Types & Workflows** view documents the metadata-driven classification taxonomy (`Bug`, `Feature Request`, `Question`, `Feedback`) and ordered `Lifecycle Statuses` (`New` -> `Triaged` -> `In Progress` -> `Waiting on Reporter` -> `Resolved` -> `Closed` / `Won't Fix`).

![Types and Workflows](./images/readme/06-types-and-workflows.png)

---

## 3. Chief of Staff AI Copilot & Prompts

BizApps Issues ships the **`Issues`** Chief of Staff skill (`metadata/chief-of-staff-skills/`), automatically active in `/app/chat` with RLS-safe **`Get Records`** and **`Get Record`** tool bindings.

### Sample Executive Prompts
1. **Morning Triage Briefing:**
   > *"Using the Issues skill, summarize the Critical and High severity ICF issues right now (appellation labeling disputes, cold-chain excursions, and sensory lab tickets) with their escalation risks and next actions."*
2. **Thread & Root-Cause Summary:**
   > *"Load the comments on APPELLATION-1 and COLD-CHAIN-1 and summarize the latest inbound creamery report versus our internal engineering root-cause notes."*
3. **Personal Action Queue:**
   > *"Which open ICF issues did Claire Dubois report that are still unresolved?"*

![Chief of Staff AI Triage Copilot](./images/readme/07-chief-of-staff-ai-triage.png)

---

## 4. Architecture & Data Integrity Invariants

```mermaid
sequenceDiagram
    participant U as Explorer UI / GraphQL Client
    participant S as IssueEntityServer / IssueCommentEntityServer
    participant DB as __mj_BizAppsIssues
    U->>S: Save new Issue (AppScope = "Cold-Chain")
    S->>DB: EXEC spAssignNextIssueNumber('COLD-CHAIN')
    DB-->>S: COLD-CHAIN-1
    S->>S: Stamp lifecycle timestamps (ResolvedAt / ClosedAt)
    S->>DB: Persist Issue row
    S-->>U: Saved Issue (immutable IssueNumber)
```

### Security & Permission Model
- **Owner / Developer (`claire.dubois@morecheese.org`)**: Full CRUD across issues, comments, types, and statuses; full `CanAdmin` access to the `Issues` application.
- **UI-Role Member (`member.icf@morecheese.org`)**: Standard `CanRead` / `CanCreate` / `CanUpdate` access on issues and comments, with `IssueCommentEntityServer` guaranteeing they can only author/edit their own comments.
- **Unaffiliated External User (`outsider.icf@morecheese.org`, zero roles)**: Denied read/write access on the live GraphQL wire (`RunDynamicView` refused / 0 rows).

---

## 5. Live Integration Test Matrix (`pnpm run test:integration:live`)

| Check | Pillar | Verified Behavior |
|---|---|---|
| `L1` | CRUD & Server Lifecycle | Creating an issue with `AppScope = 'Cold-Chain'` atomically assigns `COLD-CHAIN-*` via `spAssignNextIssueNumber` |
| `L2` | Immutability Guard | Attempting to overwrite `IssueNumber` on update is rejected and original value is preserved |
| `L3` | Comment Directionality | Threaded `inbound`, `internal`, and `outbound` comments persist and reload cleanly |
| `L4` | Lifecycle Timestamps | Transitioning to `Resolved` stamps `ResolvedAt`; transitioning to `Closed` stamps `ClosedAt` |
| `P1` | Wire Permissions (Owner) | Claire Dubois reads the complete 12-issue ICF portfolio over HTTP GraphQL |
| `P2` | Wire Permissions (UI Role) | Lucia Rossi (`member.icf@morecheese.org`) reads ICF issues with signed UI JWT |
| `P3` | Wire Permissions (Outsider) | Zero-role outsider (`outsider.icf@morecheese.org`) is blocked from reading ICF issues |
| `A1` | Live-LLM Chief of Staff | `RunAIAgent` activates the `Issues` skill, cites real seeded ICF cases (`APPELLATION-1`, `COLD-CHAIN-1`, `SENSORY-LAB-1`), and executes with 0 mutations |
