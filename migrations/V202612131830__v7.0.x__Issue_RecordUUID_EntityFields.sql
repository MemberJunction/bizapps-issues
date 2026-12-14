-- =============================================================================
-- BizApps Issues v7.0.x -- Register Issue *RecordUUID EntityFields & Refresh Views
-- =============================================================================
-- Fixes #130. V202612081500 added the persisted computed columns
-- Issue.AssigneeRecordUUID and Issue.SourceRecordUUID (indexed RecordAccessGrant
-- lookups for Native RLS) but registered no EntityField rows for them.
--
-- vwIssues returns both columns (`SELECT g.*` over `SELECT i.*`). Without
-- EntityField rows:
--   - SQL Server saves fail: MJ declares @ResultTable from the entity's fields,
--     then `INSERT INTO @ResultTable EXEC spCreateIssue/spUpdateIssue`, whose
--     `SELECT * FROM vwIssues` returns two more columns ("Column name or number
--     of supplied values does not match table definition").
--   - Record loads fail: BaseEntity.SetMany(data, false) throws on an unknown column.
--
-- This migration:
--   1. Refreshes vwIssuesGenerated, then vwIssues. SQL Server binds `*` at view
--      creation, and V202612081500 did not refresh them, so whether a host's views
--      expose the columns depends on its history. After the refresh they always do,
--      matching the EntityField rows below.
--   2. Adds the MS_Description extended property for both columns. CodeGen copies
--      it into EntityField.Description (AutoUpdateDescription = 1); without it the
--      next CodeGen run clears the description.
--   3. Registers both columns as read-only, computed EntityFields on
--      'MJ_BizApps_Issues: Issues' (hidden from views and generated forms).
--
-- Idempotent and safe on fresh installs and every upgrade path.
-- =============================================================================

IF OBJECT_ID(N'[${flyway:defaultSchema}].[vwIssuesGenerated]', N'V') IS NOT NULL
    EXEC sys.sp_refreshview N'[${flyway:defaultSchema}].[vwIssuesGenerated]';
GO

IF OBJECT_ID(N'[${flyway:defaultSchema}].[vwIssues]', N'V') IS NOT NULL
    EXEC sys.sp_refreshview N'[${flyway:defaultSchema}].[vwIssues]';
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE [major_id] = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND [minor_id] = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'AssigneeRecordUUID', 'ColumnId')
      AND [name] = N'MS_Description'
)
EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE',  @level1name = N'Issue',
    @level2type = N'COLUMN', @level2name = N'AssigneeRecordUUID';
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE [major_id] = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND [minor_id] = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'SourceRecordUUID', 'ColumnId')
      AND [name] = N'MS_Description'
)
EXEC sp_addextendedproperty
    @name = N'MS_Description',
    @value = N'Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.',
    @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
    @level1type = N'TABLE',  @level1name = N'Issue',
    @level2type = N'COLUMN', @level2name = N'SourceRecordUUID';
GO

-- CodeGen output (appended)
DECLARE @IssueEntityID UNIQUEIDENTIFIER =
    (SELECT [ID] FROM [${mjSchema}].[Entity] WHERE [Name] = N'MJ_BizApps_Issues: Issues');
IF @IssueEntityID IS NULL RAISERROR('Entity ''MJ_BizApps_Issues: Issues'' is not registered', 16, 1);

IF NOT EXISTS (
    SELECT 1 FROM [${mjSchema}].[EntityField]
    WHERE [ID] = '54BE4B06-EE34-4875-B809-8C4CA1CE7E35'
       OR ([EntityID] = @IssueEntityID AND [Name] = N'AssigneeRecordUUID')
)
BEGIN
    INSERT INTO [${mjSchema}].[EntityField] (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [AllowUpdateAPI], [AllowUpdateInView], [IsVirtual], [IsComputed],
        [IsNameField], [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [IncludeInGeneratedForm], [DefaultInView], [IsPrimaryKey], [IsUnique],
        [RelatedEntityDisplayType], [AutoUpdateDescription], [AutoUpdateDisplayName],
        [AutoUpdateIncludeInUserSearchAPI]
    )
    VALUES (
        '54BE4B06-EE34-4875-B809-8C4CA1CE7E35',
        @IssueEntityID,
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = @IssueEntityID),
        N'AssigneeRecordUUID',
        N'Assignee Record UUID',
        N'Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.',
        N'uniqueidentifier', 16, 0, 0, 1, NULL,
        0, 0, 0, 0, 1,
        0, 0, 0,
        0, 0, 0, 0,
        N'Search', 1, 1,
        1
    );
END;

IF NOT EXISTS (
    SELECT 1 FROM [${mjSchema}].[EntityField]
    WHERE [ID] = '91ED03F0-3168-4314-B83A-E6BFB2C8111D'
       OR ([EntityID] = @IssueEntityID AND [Name] = N'SourceRecordUUID')
)
BEGIN
    INSERT INTO [${mjSchema}].[EntityField] (
        [ID], [EntityID], [Sequence], [Name], [DisplayName], [Description],
        [Type], [Length], [Precision], [Scale], [AllowsNull], [DefaultValue],
        [AutoIncrement], [AllowUpdateAPI], [AllowUpdateInView], [IsVirtual], [IsComputed],
        [IsNameField], [IncludeInUserSearchAPI], [IncludeRelatedEntityNameFieldInBaseView],
        [IncludeInGeneratedForm], [DefaultInView], [IsPrimaryKey], [IsUnique],
        [RelatedEntityDisplayType], [AutoUpdateDescription], [AutoUpdateDisplayName],
        [AutoUpdateIncludeInUserSearchAPI]
    )
    VALUES (
        '91ED03F0-3168-4314-B83A-E6BFB2C8111D',
        @IssueEntityID,
        (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = @IssueEntityID),
        N'SourceRecordUUID',
        N'Source Record UUID',
        N'Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.',
        N'uniqueidentifier', 16, 0, 0, 1, NULL,
        0, 0, 0, 0, 1,
        0, 0, 0,
        0, 0, 0, 0,
        N'Search', 1, 1,
        1
    );
END;
GO
