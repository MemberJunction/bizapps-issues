---
"@mj-biz-apps/issues-entities": minor
"@mj-biz-apps/issues-server": minor
"@mj-biz-apps/issues-ng": minor
---

New Issues can be saved again on v7 (#130). A new migration registers `Issue.AssigneeRecordUUID` and `Issue.SourceRecordUUID` as read-only EntityFields and, on SQL Server, refreshes `vwIssuesGenerated` and `vwIssues`, so the save no longer fails with "Column name or number of supplied values does not match table definition". The entity class and GraphQL type now carry both fields. The Report Issue modal and the comment box now show why a save failed instead of failing silently, and the modal picks a default Issue Type even when the types load after it opens.
