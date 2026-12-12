---
name: refresh-readme-screenshots
description: Deterministically re-seed the International Cheese Federation (More Cheese) case & issue-tracking world, capture 7 HiDPI marketing screenshots for README.md and docs/SHOWCASE_GUIDE.md, optimize them under 500 KB, and run the 7-point visual QA checklist.
---

# Refresh README Screenshots (`bizapps-issues`)

Use this skill whenever UI views, Kanban/List layout, Issue Detail drawers, Triage & SLA Command, Types & Workflows, or Chief of Staff issue briefings change in `MemberJunction/bizapps-issues` and the flagship screenshots in `docs/images/readme/` need a fresh, marketing-grade capture.

This skill implements the reusable **BizApps More Cheese README Showcase** pattern documented in [`docs/README_SCREENSHOTS_PLAYBOOK.md`](../../../docs/README_SCREENSHOTS_PLAYBOOK.md).

---

## Prerequisites

1. **Isolated workspace & database** (never reuse a developer's active DB or live ports):
   - Dedicated SQL Server or PostgreSQL database with MJ core, `bizapps-common`, `bizapps-tasks`, and `bizapps-issues` migrations applied + `metadata/` pushed via `mj sync push` from a staging copy (so git working trees never gain `"sync"` diffs).
2. **Live servers running** against the isolated database:
   - `MJAPI` running with local dev auth (`MJ_DEV_AUTH_ENABLED=true`, `MJ_DEV_AUTH_DEFAULT_EMAIL=claire.dubois@morecheese.org`) and active LLM vendor key(s) for Shot 07.
   - `MJExplorer` serving with `AUTH_TYPE: 'local'` pointed at that `MJAPI` port (default example: `http://localhost:4209`).
3. **Playwright CLI** (`playwright-cli`) installed on PATH or in `~/.nvm/versions/node/*/bin/playwright-cli`.

---

## Step-by-Step Procedure

### Step 1 — Seed (or Re-Seed) the More Cheese (ICF) Issues World

```bash
pnpm run seed:showcase
```

This idempotently seeds the International Cheese Federation (ICF) showcase dataset over live `MJAPI` GraphQL:
- **7 ICF organizations** (ICF Secretariat plus PDO/artisan member creameries).
- **9 ICF personas** including auto-login presenter `claire.dubois@morecheese.org` (*Claire Dubois*, `CD`) plus multi-persona permission accounts (`member.icf@morecheese.org` and `outsider.icf@morecheese.org`).
- **12 ICF cases** spanning Appellation labeling disputes, Cold-Chain excursions, Sensory Lab calibration tickets, Certification uploads, and World Cheese Congress exhibition logistics across all 6 workflow statuses (`New`, `Triaged`, `In Progress`, `Waiting on Reporter`, `Resolved`, `Closed`) and predictive escalation bands (`Critical`, `High`, `Medium`, `Low`).
- **18 threaded comments** across `inbound`, `outbound`, and `internal` visibility tiers.

### Step 2 — Run Live Integration Verification

```bash
pnpm run test:integration:live
```

Verifies live CRUD (`IssueEntityServer` scoped `IssueNumber` assignment, immutability, `ResolvedAt`/`ClosedAt` stamping, threaded comments), multi-persona GraphQL wire permissions, and live-LLM Chief of Staff execution.

### Step 3 — Run the Automated HiDPI Capture Script

```bash
pnpm run screenshots:refresh -- \
  --url http://localhost:4209 \
  --out docs/images/readme
```

The script drives Chromium via `playwright-cli` at **`1440x900` (`deviceScaleFactor: 2`)**, asserts **`0` console errors** on every frame, optimizes PNGs under `490 KB`, and writes the canonical 7-shot manifest:

| File | Surface |
|---|---|
| `01-issues-kanban-board.png` | Issues Kanban Board (lifecycle columns, KPI strip, ICF cases) |
| `02-issues-list-matrix.png` | Issues List View (severity, priority, status & scope matrix) |
| `03-issue-detail-and-comments.png` | Issue Detail Drawer (metadata, status transitions & threaded discussion) |
| `04-my-issues-hub.png` | My Issues Hub (`Reported by Me` & `Active Unresolved` for Claire Dubois) |
| `05-triage-and-sla-command.png` | Triage & SLA Command (critical escalations & SLA compliance) |
| `06-types-and-workflows.png` | Issue Types & Lifecycle Workflows matrix |
| `07-chief-of-staff-ai-triage.png` | Chief of Staff AI Triage Copilot (`/app/chat` grounded ICF briefing) |

### Step 4 — Mandatory Visual QA Inspection (NEVER Skip!)

Inspect **every single PNG** (`docs/images/readme/01..07.png`) visually and verify all 7 quality gates:
1. **Zero errors or broken states**: No console errors, toast errors, red banners, empty states, or loading spinners.
2. **Zero raw UUIDs or placeholder strings**: Human-readable titles, issue numbers, statuses, and reporter names everywhere — never `"undefined"`, `"null"`, or raw GUIDs.
3. **Zero text clipping or overflow**: Header bars, Kanban columns, badges, and drawers fit cleanly inside `1440x900`.
4. **Authentic public-safe ICF data density**: Every column, table, and thread reflects realistic International Cheese Federation scenarios with zero proprietary or personal data.
5. **Accurate state semantics**: KPI counts match visible statuses; detail drawers show threaded comments and lifecycle fields accurately.
6. **Grounded live AI briefing (Shot 07)**: Chief of Staff cites real seeded ICF cases (Comté labeling dispute, Pavilion B cold-chain excursion, Sensory Lab barcode mismatch) with crisp formatting.
7. **File size & HiDPI sharpness**: Every PNG is sharp and `< 500 KB` for instantaneous GitHub rendering.

### Step 5 — Verify Links & Commit Explicitly

1. Confirm every `docs/images/readme/*.png` image is embedded in `README.md` and `docs/SHOWCASE_GUIDE.md`.
2. Stage explicitly (`git add docs/images/readme/*.png README.md docs/SHOWCASE_GUIDE.md`) — never commit `.env`, `mj.config.cjs`, or `metadata/` `"sync"` diffs.
