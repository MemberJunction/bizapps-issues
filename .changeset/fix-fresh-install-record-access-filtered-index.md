---
"@mj-biz-apps/issues-entities": minor
---

Fix SQL Server `Msg 10609` filtered-index creation failure in `V202612081500__v1.5.x__RecordAccess_RLS` (and its PostgreSQL twin) by filtering on the non-computed `AssigneeEntityID` and `SourceEntityID` columns instead of persisted computed `*RecordUUID` columns.
