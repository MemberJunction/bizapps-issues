-- =============================================================================
-- BizApps Issues v7.0.x -- Register Issue *RecordUUID EntityFields [PostgreSQL]
-- =============================================================================
-- Fixes #130. V202612081500 added the stored generated columns
-- Issue."AssigneeRecordUUID" and Issue."SourceRecordUUID" and recreated
-- vwIssuesGenerated / vwIssues so they expose them, but registered no
-- EntityField rows. BaseEntity.SetMany(data, false) throws on the unknown
-- columns that vwIssues returns, and the GraphQL layer cannot carry them.
--
-- The views need no refresh here: V202612081500 section 1b already recreates
-- them after adding the columns.
--
-- The column comments below are what CodeGen copies into EntityField.Description
-- (AutoUpdateDescription = 1); without them the next CodeGen run clears it.
--
-- Idempotent and safe on fresh installs and every upgrade path.
-- =============================================================================

COMMENT ON COLUMN "${flyway:defaultSchema}"."Issue"."AssigneeRecordUUID" IS
    'Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.';
COMMENT ON COLUMN "${flyway:defaultSchema}"."Issue"."SourceRecordUUID" IS
    'Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.';

INSERT INTO "${mjSchema}"."EntityField" (
    "ID", "EntityID", "Sequence", "Name", "DisplayName", "Description",
    "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue",
    "AutoIncrement", "AllowUpdateAPI", "AllowUpdateInView", "IsVirtual", "IsComputed",
    "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView",
    "IncludeInGeneratedForm", "DefaultInView", "IsPrimaryKey", "IsUnique",
    "RelatedEntityDisplayType", "AutoUpdateDescription", "AutoUpdateDisplayName",
    "AutoUpdateIncludeInUserSearchAPI"
)
SELECT
    v."ID",
    e."ID",
    COALESCE((SELECT MAX(ef."Sequence") FROM "${mjSchema}"."EntityField" ef WHERE ef."EntityID" = e."ID"), 0) + v."Offset",
    v."Name",
    v."DisplayName",
    v."Description",
    'uniqueidentifier', 16, 0, 0, TRUE, NULL,
    FALSE, FALSE, FALSE, FALSE, TRUE,
    FALSE, FALSE, FALSE,
    FALSE, FALSE, FALSE, FALSE,
    'Search', TRUE, TRUE,
    TRUE
FROM (
    VALUES
        ('54BE4B06-EE34-4875-B809-8C4CA1CE7E35'::uuid, 1, 'AssigneeRecordUUID', 'Assignee Record UUID',
         'Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.'),
        ('91ED03F0-3168-4314-B83A-E6BFB2C8111D'::uuid, 2, 'SourceRecordUUID', 'Source Record UUID',
         'Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.')
) AS v("ID", "Offset", "Name", "DisplayName", "Description")
CROSS JOIN "${mjSchema}"."Entity" e
WHERE e."Name" = 'MJ_BizApps_Issues: Issues'
  AND NOT EXISTS (
      SELECT 1
      FROM "${mjSchema}"."EntityField" ef
      WHERE ef."ID" = v."ID"
         OR (ef."EntityID" = e."ID" AND ef."Name" = v."Name")
  )
ON CONFLICT DO NOTHING;
