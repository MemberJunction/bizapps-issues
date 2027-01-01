# @mj-biz-apps/issues-actions

## 7.2.0

### Minor Changes

- afbb410: Add V202612292326__v7.2.x__Metadata_Sync metadata sync migration for next.

## 7.1.0

No changes in this release.

## 7.0.0

### Major Changes

- 98039ee: Release `v7.0.0` for the MemberJunction `6.3` release line (`>=6.3.0-edge.4 <6.4.0`) and BizApps `7.0.0` (`common`, `tasks`), including MJ 6.3 Record Access RLS migrations and metadata sync.

### Minor Changes

- 8dcbd2e: Adopt MJ Core Record Access & Hierarchy RLS framework (Slice 7B): declarative EntityAccessPolicy metadata, persisted AssigneeRecordUUID/SourceRecordUUID columns, dual-DB projection triggers, atomic backfill, and Native/Native RLS filters for Issues and Issue Comments.

## 1.5.0

No changes in this release.

## 1.4.0

## 1.3.2

## 1.3.1

## 1.3.0

### Patch Changes

- 96ecc04: License declarations now agree on BUSL-1.1 everywhere.

  The Open App manifest (`mj-app.json`) declared `"license": "ISC"` and the README badge
  advertised ISC, while `LICENSE` and every `package.json` declared BUSL-1.1. The manifest is
  what an MJ deployment reads on install and the badge is the first thing a reader sees, so
  between them they were the repo's loudest license statement — and the wrong one. The badge
  now links to `LICENSE`.

## 1.2.0

## 1.1.1

## 1.1.0

### Minor Changes

- 3980538: PG fix

## 1.0.1

### Patch Changes

- 56db7f4: Converted mj-app.json deps to object; added publish.yml version-sync steps.
