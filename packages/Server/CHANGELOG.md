# @mj-biz-apps/issues-server

## 1.5.0

### Minor Changes

- 0220805: Drop the unused `@memberjunction/actions-base` peer from `@mj-biz-apps/issues-ng` and move sibling app packages (`@mj-biz-apps/common-entities`, `@mj-biz-apps/tasks-entities`) to `peerDependencies` with `devDependencies` build anchors in `@mj-biz-apps/issues-core` and `@mj-biz-apps/issues-server` so the family dependency and manifest-tier guard passes cleanly.

### Patch Changes

- Updated dependencies [934cdc5]
- Updated dependencies [0220805]
- Updated dependencies [6090587]
- Updated dependencies [aed3bff]
- Updated dependencies [88e4353]
  - @mj-biz-apps/issues-entities@1.5.0
  - @mj-biz-apps/issues-core@1.5.0
  - @mj-biz-apps/issues-core-entities-server@1.5.0
  - @mj-biz-apps/issues-actions@1.5.0

## 1.4.0

### Patch Changes

- a6e8a16: Dependency ranges are caret: `@mj-biz-apps/common-entities` is `^5.34.0` and `@mj-biz-apps/tasks-entities` is `^1.2.3` instead of exact pins, so a host on a later release keeps one copy.
- Updated dependencies [37605c8]
- Updated dependencies [adb05c5]
- Updated dependencies [6a7b1d7]
- Updated dependencies [3a03cbd]
  - @mj-biz-apps/issues-entities@1.4.0
  - @mj-biz-apps/issues-core@1.4.0
  - @mj-biz-apps/issues-core-entities-server@1.4.0
  - @mj-biz-apps/issues-actions@1.4.0

## 1.3.2

### Patch Changes

- Updated dependencies [8a18b56]
  - @mj-biz-apps/issues-core-entities-server@1.3.2
  - @mj-biz-apps/issues-actions@1.3.2
  - @mj-biz-apps/issues-core@1.3.2
  - @mj-biz-apps/issues-entities@1.3.2

## 1.3.1

### Patch Changes

- Updated dependencies [4594fae]
  - @mj-biz-apps/issues-core@1.3.1
  - @mj-biz-apps/issues-core-entities-server@1.3.1
  - @mj-biz-apps/issues-actions@1.3.1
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
  - @mj-biz-apps/issues-actions@1.3.0
  - @mj-biz-apps/issues-core@1.3.0
  - @mj-biz-apps/issues-core-entities-server@1.3.0
  - @mj-biz-apps/issues-entities@1.3.0

## 1.2.0

### Patch Changes

- Updated dependencies [461220b]
- Updated dependencies [448eed4]
- Updated dependencies [d4afb26]
- Updated dependencies [cbd2206]
  - @mj-biz-apps/issues-entities@1.2.0
  - @mj-biz-apps/issues-core@1.2.0
  - @mj-biz-apps/issues-core-entities-server@1.2.0
  - @mj-biz-apps/issues-actions@1.2.0

## 1.1.1

### Patch Changes

- Updated dependencies [5de28dd]
  - @mj-biz-apps/issues-entities@1.1.1
  - @mj-biz-apps/issues-core@1.1.1
  - @mj-biz-apps/issues-core-entities-server@1.1.1
  - @mj-biz-apps/issues-actions@1.1.1

## 1.1.0

### Minor Changes

- 3980538: PG fix

### Patch Changes

- Updated dependencies [3980538]
  - @mj-biz-apps/issues-core-entities-server@1.1.0
  - @mj-biz-apps/issues-entities@1.1.0
  - @mj-biz-apps/issues-actions@1.1.0
  - @mj-biz-apps/issues-core@1.1.0

## 1.0.1

### Patch Changes

- 56db7f4: Converted mj-app.json deps to object; added publish.yml version-sync steps.
- Updated dependencies [56db7f4]
  - @mj-biz-apps/issues-actions@1.0.1
  - @mj-biz-apps/issues-core@1.0.1
  - @mj-biz-apps/issues-core-entities-server@1.0.1
  - @mj-biz-apps/issues-entities@1.0.1
