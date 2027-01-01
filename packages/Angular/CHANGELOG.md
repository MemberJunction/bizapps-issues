# @mj-biz-apps/issues-ng

## 7.2.0

### Minor Changes

- d5c4a45: Expose four additional standalone compiled Angular Home/dashboard widgets (`IssuesSlaHealthWidget`, `IssuesStatusBreakdownWidget`, `IssuesRecentActivityWidget`, `IssuesQuickReportWidget`) with matching `MJ: Components` metadata, fail-closed data loaders, pure summary/validation helpers, and unit tests.
- 9225bf8: Add additive `OrganizationID`, `IssueType.ExtensionEntity` (plus `Issue` `SubtypeSelector`), SLA deadline/response timestamps (`FirstResponseDueAt`, `ResolutionDueAt`, `FirstRespondedAt`), optional `ExternalSyncKey`/`ExternalSyncProvider` columns, dual-DB SQL Server + PostgreSQL migrations, and `IssueService` SLA helpers.
- 741a286: Complete PostgreSQL migration parity for `vwIssueComments` (`Issue` projection), `vwIssuesGenerated` / `vwIssues` (`Organization` projection and EntityField), and align the `Issue Comments.Issue` EntityField ID with the SQL Server migration.

### Patch Changes

- ad392cf: Add responsive mobile layouts (<=640px/768px) across BizApps Issues Angular views, panels, tables, and dashboard widgets to prevent horizontal overflow, text crushing, and clipping on narrow viewports while preserving desktop layouts.
- Updated dependencies [0c7bb92]
- Updated dependencies [d5acbde]
- Updated dependencies [9225bf8]
- Updated dependencies [741a286]
  - @mj-biz-apps/issues-entities@7.2.0

## 7.1.0

### Minor Changes

- d57c9f2: New Issues can be saved again on v7 (#130). A new migration registers `Issue.AssigneeRecordUUID` and `Issue.SourceRecordUUID` as read-only EntityFields and, on SQL Server, refreshes `vwIssuesGenerated` and `vwIssues`, so the save no longer fails with "Column name or number of supplied values does not match table definition". The entity class and GraphQL type now carry both fields. The Report Issue modal and the comment box now show why a save failed instead of failing silently, and the modal picks a default Issue Type even when the types load after it opens.

### Patch Changes

- Updated dependencies [d57c9f2]
  - @mj-biz-apps/issues-entities@7.1.0

## 7.0.0

### Major Changes

- 98039ee: Release `v7.0.0` for the MemberJunction `6.3` release line (`>=6.3.0-edge.4 <6.4.0`) and BizApps `7.0.0` (`common`, `tasks`), including MJ 6.3 Record Access RLS migrations and metadata sync.

### Minor Changes

- 3e7ab83: Set `Issues` application to `DefaultForNewUser: false` and `DefaultSequence: 420`, and add declarative metadata disablement for the generated `__mj_BizAppsIssues` schema application.
- 93b8f37: Bind `Get Records` / `Get Record` actions on the Issues Chief of Staff skill and fix Untriaged / New issue counter on Triage & SLA Command to recognize the default `New` lifecycle status alongside `Reported`.
- 8dcbd2e: Adopt MJ Core Record Access & Hierarchy RLS framework (Slice 7B): declarative EntityAccessPolicy metadata, persisted AssigneeRecordUUID/SourceRecordUUID columns, dual-DB projection triggers, atomic backfill, and Native/Native RLS filters for Issues and Issue Comments.
- b58be05: Register compiled Issues dashboard part widgets (`IssuesOpenQueueWidget`, `IssuesMyAssignedWidget`) as `MJ: Components` child records in `metadata/applications/.issues-application.json` for central Part Gallery discovery.
- 78553a9: Add two standalone pluggable compiled-Angular Issues widgets (`IssuesOpenQueueWidget` and `IssuesMyAssignedWidget`) registered under `BaseDashboardPart` with canonical `WidgetDiscoveryMetadata`, fail-closed scoped `RunView` queries, `LoadIssuesWidgets()` retention, and pure helper Vitest specs.
- 7c6d1d9: Adopt `@memberjunction/ui-primitives-core/angular` across Issues dashboard pages and section wrappers (`IssuesDashboardPageComponent`, `IssueTriagePageComponent`, `MyIssuesPageComponent`, `issues-sections.component.ts`), add `@memberjunction/ui-primitives-core` peer dependency and align `@angular/*` `devDependencies` on `^21.1.3`, and extract pure typed tone/label/KPI helpers with Vitest unit tests.

### Patch Changes

- 2dc67e5: Consolidate remaining security hardening fixes from #37, #48, and #87 on top of #90:
  
  - **Server-stamped comment authorship (`IssueCommentEntityServer`)**: Register priority-2 server subclass for `MJ_BizApps_Issues: Issue Comments` that stamps `AuthorPersonID`/`AuthorEmail` from `ContextCurrentUser` on insert (overriding client values), freezes authorship fields on update, and restricts content edits (`Body`, `Source`, `IssueID`) to the original author.
  - **Parameterized & bounded sequence allocation (`SequenceService` + `IssueEntityServer`)**: Bind `AppScope` as a positional parameter (`?` on SQL Server, `$1` on PostgreSQL) instead of inlining a SQL literal, strip NUL bytes and bound scope length to 50 characters, validate `AppScope` against `^[A-Za-z0-9 _-]{1,50}$` on issue insert, and log `IssueNumber` update-tampering attempts while restoring the stored value.
  - **Viewer-scoped "My Issues" page (`MyIssuesPageComponent`)**: Filter `LoadData()` to the signed-in user's `ReporterEmail` via `EscapeSQLString` (returning empty lists when no user is identified) instead of returning the 50 newest issues org-wide.
  - **Script credential hygiene (`scripts/pg-objectmodel-test.mjs`)**: Remove committed password fallback and fail fast when `PGPASSWORD` is unset.
- 4de1f6a: Add shared `IssueEngineBase` (`BaseEngine` with active `ProviderToUse` override and `CanRead` gating), harden `IssueEngine`, replace repeated Issue Types/Statuses `RunView` waterfalls in Angular views with cached engine lookups, tighten typed `simple` projections with explicit `Fields`, and document the 5-Rule BizApps Performance & Caching Standard in `CLAUDE.md` and `AGENTS.md`.
- 6a96f45: Migrate the read-only Issue hero header (`IssueHeroHeaderPanel`) and overview (`IssueOverviewPanel` / `IssueOverviewComponent`) form panels to `@memberjunction/ui-primitives-core/angular` (`mj-surface`, `mj-card`, `mj-stat-tile`, `mj-metric`, `mj-badge`, `mj-row`, `mj-icon`) with semantic `--mj-*` design tokens, extract pure presentation helpers (`issue-overview-presentation.ts`) with Vitest unit tests, and sync `packages/Angular/README.md`.
- Updated dependencies [4de1f6a]
- Updated dependencies [21b9792]
- Updated dependencies [98039ee]
- Updated dependencies [8dcbd2e]
  - @mj-biz-apps/issues-entities@7.0.0

## 1.5.0

### Minor Changes

- 0220805: Drop the unused `@memberjunction/actions-base` peer from `@mj-biz-apps/issues-ng` and move sibling app packages (`@mj-biz-apps/common-entities`, `@mj-biz-apps/tasks-entities`) to `peerDependencies` with `devDependencies` build anchors in `@mj-biz-apps/issues-core` and `@mj-biz-apps/issues-server` so the family dependency and manifest-tier guard passes cleanly.

### Patch Changes

- Updated dependencies [934cdc5]
- Updated dependencies [6090587]
- Updated dependencies [aed3bff]
- Updated dependencies [88e4353]
  - @mj-biz-apps/issues-entities@1.5.0

## 1.4.0

### Patch Changes

- Updated dependencies [37605c8]
- Updated dependencies [adb05c5]
- Updated dependencies [6a7b1d7]
- Updated dependencies [3a03cbd]
  - @mj-biz-apps/issues-entities@1.4.0

## 1.3.2

### Patch Changes

- @mj-biz-apps/issues-entities@1.3.2

## 1.3.1

### Patch Changes

- @mj-biz-apps/issues-entities@1.3.1

## 1.3.0

### Minor Changes

- 00f352b: Add predictive critical escalation outcome columns, layered base views (vwIssuesGenerated and vwIssues), and scoring binding write-back.

### Patch Changes

- 96ecc04: License declarations now agree on BUSL-1.1 everywhere.

  The Open App manifest (`mj-app.json`) declared `"license": "ISC"` and the README badge
  advertised ISC, while `LICENSE` and every `package.json` declared BUSL-1.1. The manifest is
  what an MJ deployment reads on install and the badge is the first thing a reader sees, so
  between them they were the repo's loudest license statement — and the wrong one. The badge
  now links to `LICENSE`.

- Updated dependencies [96ecc04]
- Updated dependencies [00f352b]
  - @mj-biz-apps/issues-entities@1.3.0

## 1.2.0

### Patch Changes

- 925c48e: Add Application Roles metadata granting access for UI and Developer roles to the Issues application.
- cbd2206: Declare `@memberjunction/ng-shared` as a peer of issues-ng — the section resources import `BaseResourceComponent` from it, and under a strict pnpm layout the undeclared module doesn't resolve and `ngc` fails. Ship the v1.2.x metadata sync migration so a migrations-only install carries the Issues application record, its application roles, and the form-chrome placements with no `mj sync push` required.
- Updated dependencies [461220b]
- Updated dependencies [448eed4]
- Updated dependencies [d4afb26]
- Updated dependencies [cbd2206]
  - @mj-biz-apps/issues-entities@1.2.0

## 1.1.1

### Patch Changes

- Updated dependencies [5de28dd]
  - @mj-biz-apps/issues-entities@1.1.1

## 1.1.0

### Minor Changes

- 3980538: PG fix

### Patch Changes

- Updated dependencies [3980538]
  - @mj-biz-apps/issues-entities@1.1.0

## 1.0.1

### Patch Changes

- 56db7f4: Converted mj-app.json deps to object; added publish.yml version-sync steps.
- Updated dependencies [56db7f4]
  - @mj-biz-apps/issues-entities@1.0.1
