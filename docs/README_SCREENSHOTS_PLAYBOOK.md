# README Screenshots Playbook — BizApps Issues (More Cheese Showcase Standard)

This playbook documents the repeatable, public-safe, marketing-grade README screenshot pipeline for **`MemberJunction/bizapps-issues`**, following the shared **International Cheese Federation (ICF) / More Cheese** showcase standard used across the MemberJunction BizApps fleet.

---

## Pipeline Architecture

```mermaid
flowchart LR
    A["1. Isolated DB + Live Stack (MJAPI + MJExplorer)"] --> B["2. Seed More Cheese ICF World (pnpm run seed:showcase)"]
    B --> C["3. Live Integration Suite (pnpm run test:integration:live)"]
    C --> D["4. Playwright HiDPI Capture (pnpm run screenshots:refresh)"]
    D --> E{"5. 7-Point Visual QA (0 errors, <500KB)"}
    E -- "Polish Needed" --> F["Fix Angular / Server / Seed & Rebuild"]
    F --> D
    E -- "All Frames Spotless" --> G["6. Commit docs/images/readme/ + README.md + SHOWCASE_GUIDE.md"]
```

---

## Running the Pipeline

### 1. Boot an Isolated Stack
Configure a dedicated SQL Server or PostgreSQL database with local dev auth (`MJ_DEV_AUTH_ENABLED=true`, `MJ_DEV_AUTH_DEFAULT_EMAIL=claire.dubois@morecheese.org`) so the presenter signs in as **Claire Dubois** (`CD`), Managing Director of the International Cheese Federation.

### 2. Seed the International Cheese Federation (ICF) Issues World

```bash
pnpm run seed:showcase
```

`scripts/seed-more-cheese-issues.mjs` is **100% idempotent** and writes exclusively through live `MJAPI` GraphQL (`ExecuteTransactionGroup` + `RunDynamicView`):
- **7 ICF organizations** and **9 ICF personas** (including multi-persona test accounts `member.icf@morecheese.org` and `outsider.icf@morecheese.org`).
- **12 ICF cases** covering PDO appellation labeling disputes, Pavilion B cold-chain excursions, Sensory Lab barcode calibration, raw-milk certification uploads, and World Cheese Congress exhibition logistics across all 6 workflow statuses and predictive escalation tiers.
- **18 threaded comments** mixing `inbound`, `outbound`, and `internal` visibility tiers.

### 3. Verify End-to-End Live Behavior

```bash
pnpm run test:integration:live
```

Exercises live CRUD (`IssueEntityServer` scoped `IssueNumber` assignment, immutability, `ResolvedAt`/`ClosedAt` stamping, threaded comments), multi-persona GraphQL wire permissions, and live-LLM `Chief of Staff` execution against the seeded ICF dataset.

### 4. Capture & Optimize All 7 HiDPI Screenshots

```bash
pnpm run screenshots:refresh -- \
  --url http://localhost:4209 \
  --out docs/images/readme
```

- **Viewport**: `1440x900` logical pixels (`deviceScaleFactor: 2`), auto-optimized to `< 500 KB`.
- **Zero-Error Gate**: Asserts `0` browser console errors on every single screenshot.

---

## The 7-Point Visual QA Rubric

| # | Gate | Reject Immediately If |
|---|---|---|
| 1 | **Zero Console & Runtime Errors** | Any red toast, GraphQL error banner, or non-zero `console error` count |
| 2 | **Zero Raw UUIDs / Placeholders** | Raw GUIDs, `"undefined"`, `"null"`, `"NaN"`, or toy strings (`Test 123`) |
| 3 | **Zero Clipping or Overflow** | Cropped buttons, broken badge wrapping, or horizontal scroll overflow at `1440px` |
| 4 | **Rich, Public-Safe ICF Density** | Empty Kanban columns, blank tables, or any proprietary/non-ICF email or org name |
| 5 | **Accurate State Semantics** | KPI counters mismatching rows, missing status badges, or broken thread ordering |
| 6 | **Crisp Typography & Spacing** | Overlapping drawers, cramped cards, or unreadable contrast |
| 7 | **Fast GitHub Rendering (`< 500 KB`)** | Multi-megabyte unoptimized PNGs |
