---
"@mj-biz-apps/issues-entities": minor
"@mj-biz-apps/issues-core": minor
"@mj-biz-apps/issues-server": minor
"@mj-biz-apps/issues-ng": minor
---

Add additive `OrganizationID`, `IssueType.ExtensionEntity` (plus `Issue` `SubtypeSelector`), SLA deadline/response timestamps (`FirstResponseDueAt`, `ResolutionDueAt`, `FirstRespondedAt`), optional `ExternalSyncKey`/`ExternalSyncProvider` columns, dual-DB SQL Server + PostgreSQL migrations, and `IssueService` SLA helpers.
