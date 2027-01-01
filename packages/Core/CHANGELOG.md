# @mj-biz-apps/issues-core

## 7.2.0

### Minor Changes

- 9225bf8: Add additive `OrganizationID`, `IssueType.ExtensionEntity` (plus `Issue` `SubtypeSelector`), SLA deadline/response timestamps (`FirstResponseDueAt`, `ResolutionDueAt`, `FirstRespondedAt`), optional `ExternalSyncKey`/`ExternalSyncProvider` columns, dual-DB SQL Server + PostgreSQL migrations, and `IssueService` SLA helpers.
- 741a286: Complete PostgreSQL migration parity for `vwIssueComments` (`Issue` projection), `vwIssuesGenerated` / `vwIssues` (`Organization` projection and EntityField), and align the `Issue Comments.Issue` EntityField ID with the SQL Server migration.

### Patch Changes

- Updated dependencies [0c7bb92]
- Updated dependencies [d5acbde]
- Updated dependencies [9225bf8]
- Updated dependencies [741a286]
  - @mj-biz-apps/issues-entities@7.2.0

## 7.1.0

### Patch Changes

- Updated dependencies [d57c9f2]
  - @mj-biz-apps/issues-entities@7.1.0

## 7.0.0

### Major Changes

- 98039ee: Release `v7.0.0` for the MemberJunction `6.3` release line (`>=6.3.0-edge.4 <6.4.0`) and BizApps `7.0.0` (`common`, `tasks`), including MJ 6.3 Record Access RLS migrations and metadata sync.

### Minor Changes

- 9d1ddb4: Add the Issues Chief of Staff skill under `metadata/chief-of-staff-skills/` granted to the `Chief of Staff` agent template, with metadata integrity and two-user RLS isolation tests.
- 8dcbd2e: Adopt MJ Core Record Access & Hierarchy RLS framework (Slice 7B): declarative EntityAccessPolicy metadata, persisted AssigneeRecordUUID/SourceRecordUUID columns, dual-DB projection triggers, atomic backfill, and Native/Native RLS filters for Issues and Issue Comments.

### Patch Changes

- 4de1f6a: Add shared `IssueEngineBase` (`BaseEngine` with active `ProviderToUse` override and `CanRead` gating), harden `IssueEngine`, replace repeated Issue Types/Statuses `RunView` waterfalls in Angular views with cached engine lookups, tighten typed `simple` projections with explicit `Fields`, and document the 5-Rule BizApps Performance & Caching Standard in `CLAUDE.md` and `AGENTS.md`.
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

- 4594fae: fix ci
  - @mj-biz-apps/issues-entities@1.3.1

## 1.3.0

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
