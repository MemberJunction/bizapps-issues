---
"@mj-biz-apps/issues-entities": minor
---

Add the v1.5.0 Metadata_Sync migration. It ships no rows: the only metadata changes since v1.4.0 drop the ML model's ArtifactFileID and reorder the push directories, and the ML records stay out of migrations as the v1.4.x seed explains.
