-- =============================================================================
-- BizAppsIssues: Add OrganizationID, IssueType.ExtensionEntity, SLA Timestamps,
-- and Optional External Sync Hooks
-- =============================================================================
-- Additive, non-breaking schema evolution (v7.1.x):
--   1. IssueType.ExtensionEntity — optional MJ Entity name of the disjoint
--      1-level IS-A subtype of MJ_BizApps_Issues: Issues (mirrors bizapps-tasks
--      TaskType.ExtensionEntity / TK-3).
--   2. Issue.OrganizationID — optional FK to __mj_BizAppsCommon.Organization
--      for multi-client / B2B ticketing ownership.
--   3. Issue SLA tracking — FirstResponseDueAt, ResolutionDueAt, FirstRespondedAt
--      (ResolvedAt already exists on Issue).
--   4. Issue external sync hooks — ExternalSyncKey, ExternalSyncProvider for
--      optional bi-directional mirroring with external ticketing systems.
--   5. Entity.SubtypeSelector on MJ_BizApps_Issues: Issues pointing at
--      IssueTypeID.ExtensionEntity.
-- =============================================================================

SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO

---------------------------------------------------------------------------
-- 1. IssueType: Add ExtensionEntity column
---------------------------------------------------------------------------
IF COL_LENGTH(N'${flyway:defaultSchema}.IssueType', N'ExtensionEntity') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[IssueType]
        ADD [ExtensionEntity] NVARCHAR(255) COLLATE SQL_Latin1_General_CP1_CI_AS NULL;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE major_id = OBJECT_ID(N'[${flyway:defaultSchema}].[IssueType]')
      AND minor_id = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[IssueType]'), N'ExtensionEntity', 'ColumnId')
      AND name = N'MS_Description'
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'Optional MemberJunction Entity name (e.g. MJ_ManagedIT: Managed IT Tickets) of the disjoint 1-level IS-A child of MJ_BizApps_Issues: Issues provisioned for issues of this type. Read declaratively by Issue SubtypeSelector (IssueTypeID.ExtensionEntity).',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE',  @level1name = N'IssueType',
        @level2type = N'COLUMN', @level2name = N'ExtensionEntity';
END;
GO

---------------------------------------------------------------------------
-- 2. Issue: Add OrganizationID, SLA deadline/response timestamps & ExternalSync
---------------------------------------------------------------------------
IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'OrganizationID') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue]
        ADD [OrganizationID] UNIQUEIDENTIFIER NULL;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.foreign_keys
    WHERE name = N'FK_Issue_Organization'
      AND parent_object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
)
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue]
        ADD CONSTRAINT [FK_Issue_Organization]
            FOREIGN KEY ([OrganizationID])
            REFERENCES [${mjSchema}_BizAppsCommon].[Organization]([ID]);
END;
GO

IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'FirstResponseDueAt') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue]
        ADD [FirstResponseDueAt] DATETIMEOFFSET NULL;
END;
GO

IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'ResolutionDueAt') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue]
        ADD [ResolutionDueAt] DATETIMEOFFSET NULL;
END;
GO

IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'FirstRespondedAt') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue]
        ADD [FirstRespondedAt] DATETIMEOFFSET NULL;
END;
GO

IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'ExternalSyncKey') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue]
        ADD [ExternalSyncKey] NVARCHAR(255) COLLATE SQL_Latin1_General_CP1_CI_AS NULL;
END;
GO

IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'ExternalSyncProvider') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue]
        ADD [ExternalSyncProvider] NVARCHAR(100) COLLATE SQL_Latin1_General_CP1_CI_AS NULL;
END;
GO

---------------------------------------------------------------------------
-- 3. Filtered indexes for OrganizationID, ExternalSync, and open SLA deadlines
---------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IDX_Issue_OrganizationID'
      AND object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
)
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_Issue_OrganizationID]
        ON [${flyway:defaultSchema}].[Issue] ([OrganizationID])
        WHERE [OrganizationID] IS NOT NULL;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IDX_Issue_ExternalSync'
      AND object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
)
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_Issue_ExternalSync]
        ON [${flyway:defaultSchema}].[Issue] ([ExternalSyncProvider], [ExternalSyncKey])
        WHERE [ExternalSyncProvider] IS NOT NULL AND [ExternalSyncKey] IS NOT NULL;
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.indexes
    WHERE name = N'IDX_Issue_SLA_Deadlines'
      AND object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
)
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_Issue_SLA_Deadlines]
        ON [${flyway:defaultSchema}].[Issue] ([FirstResponseDueAt], [ResolutionDueAt])
        WHERE [ResolvedAt] IS NULL;
END;
GO

---------------------------------------------------------------------------
-- 4. Extended properties (MS_Description) on new Issue columns
---------------------------------------------------------------------------
IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE major_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND minor_id = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'OrganizationID', 'ColumnId')
      AND name = N'MS_Description'
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'Optional organization (from MJ_BizApps_Common: Organizations) that owns or is the subject of this issue for multi-client service delivery and reporting.',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE',  @level1name = N'Issue',
        @level2type = N'COLUMN', @level2name = N'OrganizationID';
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE major_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND minor_id = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'FirstResponseDueAt', 'ColumnId')
      AND name = N'MS_Description'
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'SLA target timestamp by which an initial human or automated substantive response must be recorded on this issue.',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE',  @level1name = N'Issue',
        @level2type = N'COLUMN', @level2name = N'FirstResponseDueAt';
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE major_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND minor_id = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'ResolutionDueAt', 'ColumnId')
      AND name = N'MS_Description'
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'SLA target timestamp by which this issue must reach a resolved status.',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE',  @level1name = N'Issue',
        @level2type = N'COLUMN', @level2name = N'ResolutionDueAt';
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE major_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND minor_id = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'FirstRespondedAt', 'ColumnId')
      AND name = N'MS_Description'
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'Timestamp when the first substantive response was recorded on this issue, used alongside FirstResponseDueAt to measure SLA attainment.',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE',  @level1name = N'Issue',
        @level2type = N'COLUMN', @level2name = N'FirstRespondedAt';
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE major_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND minor_id = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'ExternalSyncKey', 'ColumnId')
      AND name = N'MS_Description'
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'Optional external ticketing identifier (e.g. ServiceNow sys_id, Jira key, Autotask ticket number) when mirroring this issue with an external system.',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE',  @level1name = N'Issue',
        @level2type = N'COLUMN', @level2name = N'ExternalSyncKey';
END;
GO

IF NOT EXISTS (
    SELECT 1 FROM sys.extended_properties
    WHERE major_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]')
      AND minor_id = COLUMNPROPERTY(OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'), N'ExternalSyncProvider', 'ColumnId')
      AND name = N'MS_Description'
)
BEGIN
    EXEC sp_addextendedproperty
        @name = N'MS_Description',
        @value = N'Optional identifier of the external ticketing provider associated with ExternalSyncKey (e.g. ServiceNow, Jira, Zendesk, Autotask).',
        @level0type = N'SCHEMA', @level0name = N'${flyway:defaultSchema}',
        @level1type = N'TABLE',  @level1name = N'Issue',
        @level2type = N'COLUMN', @level2name = N'ExternalSyncProvider';
END;
GO

---------------------------------------------------------------------------
-- 5. Declarative SubtypeSelector on MJ_BizApps_Issues: Issues
---------------------------------------------------------------------------
UPDATE [${mjSchema}].[Entity]
   SET [SubtypeSelector] = N'{"Path": "IssueTypeID.ExtensionEntity", "AutoEnsureOnSave": true, "OnSubtypeChange": "Replace", "FoldIntoForm": true}'
 WHERE [Name] = N'MJ_BizApps_Issues: Issues'
   AND ([SubtypeSelector] IS NULL OR [SubtypeSelector] <> N'{"Path": "IssueTypeID.ExtensionEntity", "AutoEnsureOnSave": true, "OnSubtypeChange": "Replace", "FoldIntoForm": true}');
GO





















































/* SQL text to update existing entities from schema */
EXEC [${mjSchema}].[spUpdateExistingEntitiesFromSchema] @ExcludedSchemaNames='', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to insert 9 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '60e949dd-fd03-4ad7-b9fd-26c960fa749d' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'AssigneeRecordUUID')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '60e949dd-fd03-4ad7-b9fd-26c960fa749d',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'AssigneeRecordUUID',
            'Assignee Record UUID',
            NULL,
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            1,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '6fc65433-f27a-4644-9cd9-f79d574c6357' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'SourceRecordUUID')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '6fc65433-f27a-4644-9cd9-f79d574c6357',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'SourceRecordUUID',
            'Source Record UUID',
            NULL,
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            1,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '77d5249e-376d-4894-97de-17d4ad09dc27' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'OrganizationID')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '77d5249e-376d-4894-97de-17d4ad09dc27',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'OrganizationID',
            'Organization ID',
            'Optional organization (from MJ_BizApps_Common: Organizations) that owns or is the subject of this issue for multi-client service delivery and reporting.',
            'uniqueidentifier',
            16,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            'C70448F9-9792-41D7-A82C-784B66429D54',
            'ID',
            0,
            0,
            1,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '588fccf5-c58a-4c6d-8b2e-228707e91f9d' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'FirstResponseDueAt')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '588fccf5-c58a-4c6d-8b2e-228707e91f9d',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'FirstResponseDueAt',
            'First Response Due At',
            'SLA target timestamp by which an initial human or automated substantive response must be recorded on this issue.',
            'datetimeoffset',
            10,
            34,
            7,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'eb7dda7a-8ea3-4795-a09c-c171c09eeeb3' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'ResolutionDueAt')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'eb7dda7a-8ea3-4795-a09c-c171c09eeeb3',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'ResolutionDueAt',
            'Resolution Due At',
            'SLA target timestamp by which this issue must reach a resolved status.',
            'datetimeoffset',
            10,
            34,
            7,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'c4d74379-7372-4a95-ae92-a38d583e6d35' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'FirstRespondedAt')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'c4d74379-7372-4a95-ae92-a38d583e6d35',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'FirstRespondedAt',
            'First Responded At',
            'Timestamp when the first substantive response was recorded on this issue, used alongside FirstResponseDueAt to measure SLA attainment.',
            'datetimeoffset',
            10,
            34,
            7,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'b4a7cffa-3fd5-4e0e-bb49-d15a6d2d41be' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'ExternalSyncKey')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'b4a7cffa-3fd5-4e0e-bb49-d15a6d2d41be',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'ExternalSyncKey',
            'External Sync Key',
            'Optional external ticketing identifier (e.g. ServiceNow sys_id, Jira key, Autotask ticket number) when mirroring this issue with an external system.',
            'nvarchar',
            510,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = '07a46689-e8a7-4805-9272-19d458826435' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'ExternalSyncProvider')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            '07a46689-e8a7-4805-9272-19d458826435',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'ExternalSyncProvider',
            'External Sync Provider',
            'Optional identifier of the external ticketing provider associated with ExternalSyncKey (e.g. ServiceNow, Jira, Zendesk, Autotask).',
            'nvarchar',
            200,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'eb7f87d2-a232-46a5-9ae8-c76ad3de8efc' OR (EntityID = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND Name = 'ExtensionEntity')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'eb7f87d2-a232-46a5-9ae8-c76ad3de8efc',
            'B08FB976-CC72-4DAC-B950-A5C86DD04267', -- Entity: MJ_BizApps_Issues: Issue Types
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267'),
            'ExtensionEntity',
            'Extension Entity',
            'Optional MemberJunction Entity name (e.g. MJ_ManagedIT: Managed IT Tickets) of the disjoint 1-level IS-A child of MJ_BizApps_Issues: Issues provisioned for issues of this type. Read declaratively by Issue SubtypeSelector (IssueTypeID.ExtensionEntity).',
            'nvarchar',
            510,
            0,
            0,
            1,
            NULL,
            0,
            1,
            0,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

/* SQL text to update existing entity fields from schema */
EXEC [${mjSchema}].[spUpdateExistingEntityFieldsFromSchema] @ExcludedSchemaNames='', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync entity unique keys (3 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('446b449e-f171-42c4-8c98-fd4beb1f14e9', '07E2BD79-BA8A-4B9C-8D45-4EA3A9922DE4', 'UQ_IssueStatus_Name', 'Name', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('da8bf0f4-97de-40f9-8183-d1f30bec56d6', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'UQ_Issue_IssueNumber', 'IssueNumber', NULL);
INSERT INTO [${mjSchema}].[EntityUniqueKey] ([ID], [EntityID], [Name], [FieldNames], [FilterDefinition]) VALUES ('0632d4c2-c982-4602-aaec-2cf5f9d38522', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'UQ_IssueType_Name', 'Name', NULL);

/* SQL text to sync entity indexes (26 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '11231f72-5e31-43ae-82c7-5fc459eccf99', '07E2BD79-BA8A-4B9C-8D45-4EA3A9922DE4', 'PK_IssueStatus', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '07E2BD79-BA8A-4B9C-8D45-4EA3A9922DE4' AND existing.[Name] = 'PK_IssueStatus');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f230eb83-552e-497c-8f10-aa6c75a52ab2', ei.[ID], '53331D4B-D295-4DF9-A97B-9F63BCE62E71', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '07E2BD79-BA8A-4B9C-8D45-4EA3A9922DE4' AND ei.[Name] = 'PK_IssueStatus' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'cfb9dde4-18b9-4f81-8023-4a77f0156311', '07E2BD79-BA8A-4B9C-8D45-4EA3A9922DE4', 'UQ_IssueStatus_Name', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '07E2BD79-BA8A-4B9C-8D45-4EA3A9922DE4' AND existing.[Name] = 'UQ_IssueStatus_Name');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '06bd5311-83a4-400a-a0fd-47cd606652e1', ei.[ID], '71B2F634-7594-490A-9BFD-D130B8193C5E', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '07E2BD79-BA8A-4B9C-8D45-4EA3A9922DE4' AND ei.[Name] = 'UQ_IssueStatus_Name' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1e2e0c32-fabc-4c10-88f7-9287689a121a', '595E3981-EE66-4B41-8579-2255A0C7610C', 'PK_IssueNumberSequence', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '595E3981-EE66-4B41-8579-2255A0C7610C' AND existing.[Name] = 'PK_IssueNumberSequence');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f19f9104-3f24-4559-a3cd-a9abf642b875', ei.[ID], '3737E78F-3CAB-49CF-AB9E-635DA764E876', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '595E3981-EE66-4B41-8579-2255A0C7610C' AND ei.[Name] = 'PK_IssueNumberSequence' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '46e7a170-9f97-4f1e-b987-a4a836ddfd42', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'fbbddfdf-11c8-40bd-b3ea-6cedc1941195', ei.[ID], '5D649C62-6589-43F0-AFFD-E3F9E3268CC8', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '73c7b141-a475-409f-b007-50192a5dc070', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '4dd66547-ba66-4c11-ac3e-6ae1b35cb717', ei.[ID], '2BDFB21A-BAF7-482D-98C5-4DFD03FF45EE', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '7b7605c3-f052-44d2-83f3-730fb664b39a', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_IssueTypeID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_IssueTypeID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'ed4dac93-79ba-412d-b693-35708f08e943', ei.[ID], 'E4408976-8A26-42D6-9B2D-81216476AD9C', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_IssueTypeID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'c448443d-894d-4e88-ae56-422ac3a61626', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '914890a8-dc43-4e64-91f6-92dc61403d50', ei.[ID], '06ED94D8-4607-4061-888E-788FFAFCA023', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'd61a60fa-e591-425b-a691-093f924c221d', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_SourceEntityID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_SourceEntityID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '6ee57667-41a9-4a1e-be8b-911985c3a544', ei.[ID], '9D602C66-9FB5-4514-9ED6-7B530012AE3A', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_SourceEntityID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '09925686-900c-4642-a53e-4cd2a01df197', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_StatusID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_StatusID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '146d24ce-aab0-4f14-a1d1-0161b3622c62', ei.[ID], '2963D2BC-0473-47A0-BE0A-0E1BD925928B', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_StatusID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '5a12c384-4527-4891-97b3-815e2718e474', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID', 'BTree', 'NONCLUSTERED', 0, 0, 0, '([AssigneeEntityID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '976a1af6-daf3-4769-8013-c4464b0106c3', ei.[ID], '5D649C62-6589-43F0-AFFD-E3F9E3268CC8', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '3ab54a05-afe1-4489-9088-beab8385d118', ei.[ID], '60E949DD-FD03-4AD7-B9FD-26C960FA749D', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '9bbd88f3-41d4-4cb0-8be6-9ed61e9df42e', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_Issue_ExternalSync', 'BTree', 'NONCLUSTERED', 0, 0, 0, '([ExternalSyncProvider] IS NOT NULL AND [ExternalSyncKey] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_Issue_ExternalSync');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'ffb14377-49fa-4762-8a58-02ab47db8317', ei.[ID], '07A46689-E8A7-4805-9272-19D458826435', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_ExternalSync' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'a14b56e9-553a-46c9-9373-2f4ec2de16a8', ei.[ID], 'B4A7CFFA-3FD5-4E0E-BB49-D15A6D2D41BE', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_ExternalSync' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6e9d56a4-7361-4d98-94a7-33c59eacc0be', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_Issue_OrganizationID', 'BTree', 'NONCLUSTERED', 0, 0, 0, '([OrganizationID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_Issue_OrganizationID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '1580c5a7-0c5b-4a07-9787-e5d64e1adb76', ei.[ID], '77D5249E-376D-4894-97DE-17D4AD09DC27', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_OrganizationID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '6e4522d5-37d9-4abe-bf23-3436b8a6ca39', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_Issue_SLA_Deadlines', 'BTree', 'NONCLUSTERED', 0, 0, 0, '([ResolvedAt] IS NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_Issue_SLA_Deadlines');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '0d111004-2b59-45cd-b34e-693573f06ecb', ei.[ID], '588FCCF5-C58A-4C6D-8B2E-228707E91F9D', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_SLA_Deadlines' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '50dad1a0-d7a9-4b65-bad0-389bc5f8d902', ei.[ID], 'EB7DDA7A-8EA3-4795-A09C-C171C09EEEB3', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_SLA_Deadlines' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '1e5c0433-cb18-4074-a9be-152e0f292da3', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_Issue_SourceEntityID_SourceRecordUUID', 'BTree', 'NONCLUSTERED', 0, 0, 0, '([SourceEntityID] IS NOT NULL)', 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_Issue_SourceEntityID_SourceRecordUUID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8d914cdc-6519-4a4d-bd25-6c9792d25bf3', ei.[ID], '9D602C66-9FB5-4514-9ED6-7B530012AE3A', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_SourceEntityID_SourceRecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'cdbe580c-e0b5-42e8-a119-0dcc71247817', ei.[ID], '6FC65433-F27A-4644-9CD9-F79D574C6357', NULL, 2, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_Issue_SourceEntityID_SourceRecordUUID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 2);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '02f7f62d-818b-4aab-a2c6-f4b16d5f4d5e', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'PK_Issue', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'PK_Issue');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '87d96d9b-94bb-48d1-82c2-79d363b82cc7', ei.[ID], 'D3CF7EAC-3527-47DD-87DD-DA8744CDA808', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'PK_Issue' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '9ab4cd37-14de-4b8e-849b-bdd4299653d2', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'UQ_Issue_IssueNumber', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'UQ_Issue_IssueNumber');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'f130e78f-e0bd-4434-baca-929cf06ffa5a', ei.[ID], 'ADDDCC67-6C31-4E40-8C22-AAAF2E9EB165', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'UQ_Issue_IssueNumber' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '53d64029-44e0-486b-a655-b32c51fedf87', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B', 'IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'd27dba9f-b8b5-47d2-aaa9-a10c2e06ba96', ei.[ID], '31762B00-ECE7-4760-AC10-B11D53793FBC', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e432cbb2-0f7e-443e-b7d3-249f2c3e2abb', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B', 'IDX_AUTO_MJ_FKEY_IssueComment_IssueID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_IssueComment_IssueID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '16f30fc2-7ec8-4dac-88be-59032865efb3', ei.[ID], 'BB65E98F-C7C3-41BC-A268-5ADDED0D5F5F', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_IssueComment_IssueID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'ed4fb5b7-0517-41b5-b257-bf68d8bf3854', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B', 'PK_IssueComment', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND existing.[Name] = 'PK_IssueComment');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '6db4e8bf-3c15-46ec-a7af-e0556435fafd', ei.[ID], '56419321-E23C-44AE-92E5-60060382F4FA', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND ei.[Name] = 'PK_IssueComment' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '131a7c68-be09-4bde-b244-b40d857addd1', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'd0a4145c-6795-41df-a699-9881b75da0a3', ei.[ID], '6C0B349F-4042-42B6-B8F9-B9D4A681DE80', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'e8685341-1014-4a27-92b0-519a3a7392b5', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '92b921dc-6d51-40fc-bc15-11a272565847', ei.[ID], 'AE7027E2-994B-45EC-9F35-220A7664AB85', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'b2611e51-7347-4229-b398-c056c7058120', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'ef400987-168b-4e79-9f05-7aa6f269040c', ei.[ID], '569D75F7-F081-4BC2-8990-321B8B9D92B6', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '2b27a063-a4ba-44e4-b832-4601a13351d3', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '98756600-dc3c-4997-8b35-ecbeee55b37d', ei.[ID], '86B9EC44-D8DA-4540-9638-DB50F4D92BC4', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '981fa420-6b2b-4c0b-8641-ce166b3a4b36', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '8ce7e57d-f59e-4c0e-92ba-ed18e4e25ffd', ei.[ID], '7D858A44-3534-468D-9E48-BE4C8DC93052', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT '53ab5595-915f-4c9c-9233-a388a11c33eb', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'PK_IssueType', 'BTree', 'CLUSTERED', 1, 1, 1, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND existing.[Name] = 'PK_IssueType');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '2493386e-4856-469e-a1f8-8118df606ccd', ei.[ID], 'E6F9E9BB-4C8A-45B7-94DB-452B255DC1A1', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND ei.[Name] = 'PK_IssueType' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'd56d43f2-c23a-4fad-be9a-c2b0827221d8', 'B08FB976-CC72-4DAC-B950-A5C86DD04267', 'UQ_IssueType_Name', 'BTree', 'NONCLUSTERED', 1, 0, 0, NULL, 0, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND existing.[Name] = 'UQ_IssueType_Name');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'e33114f9-7069-4287-b989-0d8e68fb6ad9', ei.[ID], '1B4A00A6-7843-49C4-93F3-D5C13272070B', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = 'B08FB976-CC72-4DAC-B950-A5C86DD04267' AND ei.[Name] = 'UQ_IssueType_Name' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync 3 entity field value row(s) for entity field ID 89D0ECAE-49F6-4730-B9E4-1F0CFE373571 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='D5E3CBDA-E027-488D-B379-2F56D5968EDD';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='CB674C9D-5DC8-42B4-B37B-59CB1CC1A81C';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='D9D4811D-336E-4361-B8E2-3269C6C95FBE';

/* SQL text to sync 4 entity field value row(s) for entity field ID 5BDFCEFB-787B-49DC-8508-8D3E2CC9ADE3 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='38373E95-CE14-4340-BC34-783D3BE9B920';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='D86AC07E-0FD8-4C0B-A098-121BF3F1FD18';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='C71D53BC-8046-48F8-B022-5FA10B8385FA';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='0B6CD487-910C-4604-A645-7332DF57AE8A';

/* SQL text to sync 4 entity field value row(s) for entity field ID EFB68536-DC99-4F27-A77A-BF23A026EA67 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F4DA53B8-1F68-4B47-9FED-9B1C6B994E2E';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='B270A0E0-C7BE-4501-B286-86CC2E283687';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='813067F5-4B0E-40A6-B520-A2A3AA625A5F';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='65F40FC7-4E6A-47E0-B9B7-FB50AF4BA974';

/* SQL text to sync 4 entity field value row(s) for entity field ID 99C48BC4-C15E-440A-A577-EC5BA8F9E48B */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='CA6FC02C-B8CB-4D23-BEEA-E6723B62819C';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='FAB9481D-7B62-43A9-B877-DE9E64384E9B';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='6DF6D410-EC3B-4BB8-A516-7E1503239C95';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='E2894566-56A3-447A-862D-991EF022C901';

/* SQL text to sync 4 entity field value row(s) for entity field ID 7C48EC27-0691-4CE9-B990-F554CAF50864 */
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='5528E199-3685-4C18-9111-5317317EEF89';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='841E073D-A57C-4955-8564-C0ADA179919B';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='F597C29A-597C-401A-81DD-121B5D78FA3C';
UPDATE [${mjSchema}].[EntityFieldValue] SET [Source]='Check' WHERE ID='736DC174-B083-4377-9095-536851653C53';


/* Create Entity Relationship: MJ_BizApps_Common: Organizations -> MJ_BizApps_Issues: Issues (One To Many via OrganizationID) */
   IF NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[EntityRelationship] WHERE [ID] = 'dafb57e6-0ad4-4f36-8ca0-16c0d3630848' OR ([EntityID] = 'C70448F9-9792-41D7-A82C-784B66429D54' AND [RelatedEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [RelatedEntityJoinField] = 'OrganizationID')
   )
   BEGIN
      INSERT INTO [${mjSchema}].[EntityRelationship] ([ID], [EntityID], [RelatedEntityID], [RelatedEntityJoinField], [Type], [BundleInAPI], [DisplayInForm], [Sequence], [__mj_CreatedAt], [__mj_UpdatedAt])
                    VALUES ('dafb57e6-0ad4-4f36-8ca0-16c0d3630848', 'C70448F9-9792-41D7-A82C-784B66429D54', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'OrganizationID', 'One To Many', 1, 1, 9, GETUTCDATE(), GETUTCDATE())
   END;

/* SQL text to sync schema info from database schemas */
EXEC [${mjSchema}].[spUpdateSchemaInfoFromDatabase] @ExcludedSchemaNames='', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to update entity field related entity name field map for entity field ID BB65E98F-C7C3-41BC-A268-5ADDED0D5F5F */
EXEC [${mjSchema}].[spUpdateEntityFieldRelatedEntityNameFieldMap] @EntityFieldID='BB65E98F-C7C3-41BC-A268-5ADDED0D5F5F', @RelatedEntityNameFieldMap='Issue';

/* SQL text to update entity field related entity name field map for entity field ID 77D5249E-376D-4894-97DE-17D4AD09DC27 */
EXEC [${mjSchema}].[spUpdateEntityFieldRelatedEntityNameFieldMap] @EntityFieldID='77D5249E-376D-4894-97DE-17D4AD09DC27', @RelatedEntityNameFieldMap='Organization';

/* Index for Foreign Keys for IssueComment */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Comments
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key IssueID in table IssueComment
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_IssueComment_IssueID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueComment]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueComment]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'IssueID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_IssueComment_IssueID ON [${flyway:defaultSchema}].[IssueComment] ([IssueID]);

-- Index for foreign key AuthorPersonID in table IssueComment
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueComment]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueComment]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'AuthorPersonID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID ON [${flyway:defaultSchema}].[IssueComment] ([AuthorPersonID]);

/* Base View SQL for MJ_BizApps_Issues: Issue Comments */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Comments
-- Item: vwIssueComments
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Issues: Issue Comments
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  IssueComment
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwIssueComments]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwIssueComments];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwIssueComments]
AS
SELECT
    i.*,
    mjBizAppsIssuesIssue_IssueID.[IssueNumber] AS [Issue],
    mjBizAppsCommonPerson_AuthorPersonID.[DisplayName] AS [AuthorPerson]
FROM
    [${flyway:defaultSchema}].[IssueComment] AS i
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[Issue] AS mjBizAppsIssuesIssue_IssueID
  ON
    [i].[IssueID] = mjBizAppsIssuesIssue_IssueID.[ID]
LEFT OUTER JOIN
    [__mj_BizAppsCommon].[Person] AS mjBizAppsCommonPerson_AuthorPersonID
  ON
    [i].[AuthorPersonID] = mjBizAppsCommonPerson_AuthorPersonID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueComments] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueComments] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueComments] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwIssueComments] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Issues: Issue Comments */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Comments
-- Item: Permissions for vwIssueComments
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueComments] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueComments] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueComments] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwIssueComments] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Issues: Issue Comments */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Comments
-- Item: spCreateIssueComment
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR IssueComment
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateIssueComment]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateIssueComment];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateIssueComment]
    @ID uniqueidentifier = NULL,
    @IssueID uniqueidentifier,
    @Body nvarchar(MAX),
    @AuthorPersonID_Clear bit = 0,
    @AuthorPersonID uniqueidentifier = NULL,
    @AuthorEmail_Clear bit = 0,
    @AuthorEmail nvarchar(320) = NULL,
    @Source nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[IssueComment]
            (
                [ID],
                [IssueID],
                [Body],
                [AuthorPersonID],
                [AuthorEmail],
                [Source]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @IssueID,
                @Body,
                CASE WHEN @AuthorPersonID_Clear = 1 THEN NULL ELSE ISNULL(@AuthorPersonID, NULL) END,
                CASE WHEN @AuthorEmail_Clear = 1 THEN NULL ELSE ISNULL(@AuthorEmail, NULL) END,
                ISNULL(@Source, 'internal')
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[IssueComment]
            (
                [IssueID],
                [Body],
                [AuthorPersonID],
                [AuthorEmail],
                [Source]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @IssueID,
                @Body,
                CASE WHEN @AuthorPersonID_Clear = 1 THEN NULL ELSE ISNULL(@AuthorPersonID, NULL) END,
                CASE WHEN @AuthorEmail_Clear = 1 THEN NULL ELSE ISNULL(@AuthorEmail, NULL) END,
                ISNULL(@Source, 'internal')
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwIssueComments] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueComment] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueComment] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueComment] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Issues: Issue Comments */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueComment] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueComment] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueComment] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Issues: Issue Comments */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Comments
-- Item: spUpdateIssueComment
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR IssueComment
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateIssueComment]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueComment];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueComment]
    @ID uniqueidentifier,
    @IssueID uniqueidentifier = NULL,
    @Body nvarchar(MAX) = NULL,
    @AuthorPersonID_Clear bit = 0,
    @AuthorPersonID uniqueidentifier = NULL,
    @AuthorEmail_Clear bit = 0,
    @AuthorEmail nvarchar(320) = NULL,
    @Source nvarchar(20) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[IssueComment]
    SET
        [IssueID] = ISNULL(@IssueID, [IssueID]),
        [Body] = ISNULL(@Body, [Body]),
        [AuthorPersonID] = CASE WHEN @AuthorPersonID_Clear = 1 THEN NULL ELSE ISNULL(@AuthorPersonID, [AuthorPersonID]) END,
        [AuthorEmail] = CASE WHEN @AuthorEmail_Clear = 1 THEN NULL ELSE ISNULL(@AuthorEmail, [AuthorEmail]) END,
        [Source] = ISNULL(@Source, [Source]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwIssueComments] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwIssueComments]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueComment] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueComment] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueComment] TO [cdp_UI], [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the IssueComment table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateIssueComment]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateIssueComment];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateIssueComment
ON [${flyway:defaultSchema}].[IssueComment]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[IssueComment]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[IssueComment] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Issues: Issue Comments */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueComment] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueComment] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueComment] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Issues: Issue Comments */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Comments
-- Item: spDeleteIssueComment
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR IssueComment
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteIssueComment]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteIssueComment];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteIssueComment]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[IssueComment]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueComment] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueComment] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueComment] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Issues: Issue Comments */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueComment] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueComment] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueComment] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Issues: Issue Number Sequences */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Number Sequences
-- Item: spUpdateIssueNumberSequence
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR IssueNumberSequence
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateIssueNumberSequence]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueNumberSequence];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueNumberSequence]
    @ScopeCode nvarchar(50),
    @NextSequenceNumber int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[IssueNumberSequence]
    SET
        [NextSequenceNumber] = ISNULL(@NextSequenceNumber, [NextSequenceNumber]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ScopeCode] = @ScopeCode

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwIssueNumberSequences] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwIssueNumberSequences]
                                    WHERE
                                        [ScopeCode] = @ScopeCode
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueNumberSequence] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueNumberSequence] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueNumberSequence] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the IssueNumberSequence table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateIssueNumberSequence]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateIssueNumberSequence];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateIssueNumberSequence
ON [${flyway:defaultSchema}].[IssueNumberSequence]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[IssueNumberSequence]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[IssueNumberSequence] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ScopeCode] = I.[ScopeCode];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Issues: Issue Number Sequences */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueNumberSequence] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueNumberSequence] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueNumberSequence] TO [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Issues: Issue Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Status
-- Item: spCreateIssueStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR IssueStatus
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateIssueStatus]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateIssueStatus];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateIssueStatus]
    @ID uniqueidentifier = NULL,
    @Name nvarchar(100),
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Sequence int = NULL,
    @IsDefault bit = NULL,
    @IsTerminal bit = NULL,
    @ColorCode_Clear bit = 0,
    @ColorCode nvarchar(20) = NULL,
    @IsResolved bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[IssueStatus]
            (
                [ID],
                [Name],
                [Description],
                [Sequence],
                [IsDefault],
                [IsTerminal],
                [ColorCode],
                [IsResolved]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                ISNULL(@Sequence, 100),
                ISNULL(@IsDefault, 0),
                ISNULL(@IsTerminal, 0),
                CASE WHEN @ColorCode_Clear = 1 THEN NULL ELSE ISNULL(@ColorCode, NULL) END,
                ISNULL(@IsResolved, 0)
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[IssueStatus]
            (
                [Name],
                [Description],
                [Sequence],
                [IsDefault],
                [IsTerminal],
                [ColorCode],
                [IsResolved]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                ISNULL(@Sequence, 100),
                ISNULL(@IsDefault, 0),
                ISNULL(@IsTerminal, 0),
                CASE WHEN @ColorCode_Clear = 1 THEN NULL ELSE ISNULL(@ColorCode, NULL) END,
                ISNULL(@IsResolved, 0)
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwIssueStatus] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueStatus] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Issues: Issue Status */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueStatus] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Issues: Issue Status */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Status
-- Item: spUpdateIssueStatus
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR IssueStatus
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateIssueStatus]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueStatus];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueStatus]
    @ID uniqueidentifier,
    @Name nvarchar(100) = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @Sequence int = NULL,
    @IsDefault bit = NULL,
    @IsTerminal bit = NULL,
    @ColorCode_Clear bit = 0,
    @ColorCode nvarchar(20) = NULL,
    @IsResolved bit = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[IssueStatus]
    SET
        [Name] = ISNULL(@Name, [Name]),
        [Description] = CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, [Description]) END,
        [Sequence] = ISNULL(@Sequence, [Sequence]),
        [IsDefault] = ISNULL(@IsDefault, [IsDefault]),
        [IsTerminal] = ISNULL(@IsTerminal, [IsTerminal]),
        [ColorCode] = CASE WHEN @ColorCode_Clear = 1 THEN NULL ELSE ISNULL(@ColorCode, [ColorCode]) END,
        [IsResolved] = ISNULL(@IsResolved, [IsResolved]),
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwIssueStatus] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwIssueStatus]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueStatus] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the IssueStatus table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateIssueStatus]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateIssueStatus];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateIssueStatus
ON [${flyway:defaultSchema}].[IssueStatus]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[IssueStatus]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[IssueStatus] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Issues: Issue Status */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueStatus] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueStatus] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueStatus] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for IssueType */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Types
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key DefaultTaskTypeID in table IssueType
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'DefaultTaskTypeID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID ON [${flyway:defaultSchema}].[IssueType] ([DefaultTaskTypeID]);

-- Index for foreign key OnCreateActionID in table IssueType
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'OnCreateActionID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID ON [${flyway:defaultSchema}].[IssueType] ([OnCreateActionID]);

-- Index for foreign key OnStatusChangeActionID in table IssueType
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'OnStatusChangeActionID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID ON [${flyway:defaultSchema}].[IssueType] ([OnStatusChangeActionID]);

-- Index for foreign key OnAssignActionID in table IssueType
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'OnAssignActionID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID ON [${flyway:defaultSchema}].[IssueType] ([OnAssignActionID]);

-- Index for foreign key OnCloseActionID in table IssueType
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[IssueType]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'OnCloseActionID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID ON [${flyway:defaultSchema}].[IssueType] ([OnCloseActionID]);

/* Base View SQL for MJ_BizApps_Issues: Issue Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Types
-- Item: vwIssueTypes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Issues: Issue Types
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  IssueType
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwIssueTypes]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwIssueTypes];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwIssueTypes]
AS
SELECT
    i.*,
    mjBizAppsTasksTaskType_DefaultTaskTypeID.[Name] AS [DefaultTaskType],
    MJAction_OnCreateActionID.[Name] AS [OnCreateAction],
    MJAction_OnStatusChangeActionID.[Name] AS [OnStatusChangeAction],
    MJAction_OnAssignActionID.[Name] AS [OnAssignAction],
    MJAction_OnCloseActionID.[Name] AS [OnCloseAction]
FROM
    [${flyway:defaultSchema}].[IssueType] AS i
LEFT OUTER JOIN
    [__mj_BizAppsTasks].[TaskType] AS mjBizAppsTasksTaskType_DefaultTaskTypeID
  ON
    [i].[DefaultTaskTypeID] = mjBizAppsTasksTaskType_DefaultTaskTypeID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Action] AS MJAction_OnCreateActionID
  ON
    [i].[OnCreateActionID] = MJAction_OnCreateActionID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Action] AS MJAction_OnStatusChangeActionID
  ON
    [i].[OnStatusChangeActionID] = MJAction_OnStatusChangeActionID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Action] AS MJAction_OnAssignActionID
  ON
    [i].[OnAssignActionID] = MJAction_OnAssignActionID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Action] AS MJAction_OnCloseActionID
  ON
    [i].[OnCloseActionID] = MJAction_OnCloseActionID.[ID]
GO
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* Base View Permissions SQL for MJ_BizApps_Issues: Issue Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Types
-- Item: Permissions for vwIssueTypes
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwIssueTypes] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate SQL for MJ_BizApps_Issues: Issue Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Types
-- Item: spCreateIssueType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR IssueType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateIssueType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateIssueType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateIssueType]
    @ID uniqueidentifier = NULL,
    @Name nvarchar(100),
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @IconClass_Clear bit = 0,
    @IconClass nvarchar(100) = NULL,
    @DefaultPriority nvarchar(20) = NULL,
    @DefaultTaskTypeID_Clear bit = 0,
    @DefaultTaskTypeID uniqueidentifier = NULL,
    @OnCreateActionID_Clear bit = 0,
    @OnCreateActionID uniqueidentifier = NULL,
    @OnStatusChangeActionID_Clear bit = 0,
    @OnStatusChangeActionID uniqueidentifier = NULL,
    @OnAssignActionID_Clear bit = 0,
    @OnAssignActionID uniqueidentifier = NULL,
    @OnCloseActionID_Clear bit = 0,
    @OnCloseActionID uniqueidentifier = NULL,
    @IsActive bit = NULL,
    @ExtensionEntity_Clear bit = 0,
    @ExtensionEntity nvarchar(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[IssueType]
            (
                [ID],
                [Name],
                [Description],
                [IconClass],
                [DefaultPriority],
                [DefaultTaskTypeID],
                [OnCreateActionID],
                [OnStatusChangeActionID],
                [OnAssignActionID],
                [OnCloseActionID],
                [IsActive],
                [ExtensionEntity]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, NULL) END,
                ISNULL(@DefaultPriority, 'Medium'),
                CASE WHEN @DefaultTaskTypeID_Clear = 1 THEN NULL ELSE ISNULL(@DefaultTaskTypeID, NULL) END,
                CASE WHEN @OnCreateActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnCreateActionID, NULL) END,
                CASE WHEN @OnStatusChangeActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnStatusChangeActionID, NULL) END,
                CASE WHEN @OnAssignActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnAssignActionID, NULL) END,
                CASE WHEN @OnCloseActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnCloseActionID, NULL) END,
                ISNULL(@IsActive, 1),
                CASE WHEN @ExtensionEntity_Clear = 1 THEN NULL ELSE ISNULL(@ExtensionEntity, NULL) END
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[IssueType]
            (
                [Name],
                [Description],
                [IconClass],
                [DefaultPriority],
                [DefaultTaskTypeID],
                [OnCreateActionID],
                [OnStatusChangeActionID],
                [OnAssignActionID],
                [OnCloseActionID],
                [IsActive],
                [ExtensionEntity]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @Name,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, NULL) END,
                ISNULL(@DefaultPriority, 'Medium'),
                CASE WHEN @DefaultTaskTypeID_Clear = 1 THEN NULL ELSE ISNULL(@DefaultTaskTypeID, NULL) END,
                CASE WHEN @OnCreateActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnCreateActionID, NULL) END,
                CASE WHEN @OnStatusChangeActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnStatusChangeActionID, NULL) END,
                CASE WHEN @OnAssignActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnAssignActionID, NULL) END,
                CASE WHEN @OnCloseActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnCloseActionID, NULL) END,
                ISNULL(@IsActive, 1),
                CASE WHEN @ExtensionEntity_Clear = 1 THEN NULL ELSE ISNULL(@ExtensionEntity, NULL) END
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwIssueTypes] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueType] TO [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Issues: Issue Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssueType] TO [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Issues: Issue Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Types
-- Item: spUpdateIssueType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR IssueType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateIssueType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateIssueType]
    @ID uniqueidentifier,
    @Name nvarchar(100) = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @IconClass_Clear bit = 0,
    @IconClass nvarchar(100) = NULL,
    @DefaultPriority nvarchar(20) = NULL,
    @DefaultTaskTypeID_Clear bit = 0,
    @DefaultTaskTypeID uniqueidentifier = NULL,
    @OnCreateActionID_Clear bit = 0,
    @OnCreateActionID uniqueidentifier = NULL,
    @OnStatusChangeActionID_Clear bit = 0,
    @OnStatusChangeActionID uniqueidentifier = NULL,
    @OnAssignActionID_Clear bit = 0,
    @OnAssignActionID uniqueidentifier = NULL,
    @OnCloseActionID_Clear bit = 0,
    @OnCloseActionID uniqueidentifier = NULL,
    @IsActive bit = NULL,
    @ExtensionEntity_Clear bit = 0,
    @ExtensionEntity nvarchar(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[IssueType]
    SET
        [Name] = ISNULL(@Name, [Name]),
        [Description] = CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, [Description]) END,
        [IconClass] = CASE WHEN @IconClass_Clear = 1 THEN NULL ELSE ISNULL(@IconClass, [IconClass]) END,
        [DefaultPriority] = ISNULL(@DefaultPriority, [DefaultPriority]),
        [DefaultTaskTypeID] = CASE WHEN @DefaultTaskTypeID_Clear = 1 THEN NULL ELSE ISNULL(@DefaultTaskTypeID, [DefaultTaskTypeID]) END,
        [OnCreateActionID] = CASE WHEN @OnCreateActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnCreateActionID, [OnCreateActionID]) END,
        [OnStatusChangeActionID] = CASE WHEN @OnStatusChangeActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnStatusChangeActionID, [OnStatusChangeActionID]) END,
        [OnAssignActionID] = CASE WHEN @OnAssignActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnAssignActionID, [OnAssignActionID]) END,
        [OnCloseActionID] = CASE WHEN @OnCloseActionID_Clear = 1 THEN NULL ELSE ISNULL(@OnCloseActionID, [OnCloseActionID]) END,
        [IsActive] = ISNULL(@IsActive, [IsActive]),
        [ExtensionEntity] = CASE WHEN @ExtensionEntity_Clear = 1 THEN NULL ELSE ISNULL(@ExtensionEntity, [ExtensionEntity]) END,
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwIssueTypes] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwIssueTypes]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueType] TO [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the IssueType table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateIssueType]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateIssueType];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateIssueType
ON [${flyway:defaultSchema}].[IssueType]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[IssueType]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[IssueType] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Issues: Issue Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssueType] TO [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Issues: Issue Types */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issue Types
-- Item: spDeleteIssueType
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR IssueType
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteIssueType]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteIssueType];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteIssueType]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[IssueType]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueType] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Issues: Issue Types */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueType] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueType] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssueType] TO [cdp_Developer], [cdp_Integration];

/* Index for Foreign Keys for Issue */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issues
-- Item: Index for Foreign Keys
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------
-- Index for foreign key IssueTypeID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_IssueTypeID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'IssueTypeID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_IssueTypeID ON [${flyway:defaultSchema}].[Issue] ([IssueTypeID]);

-- Index for foreign key StatusID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_StatusID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'StatusID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_StatusID ON [${flyway:defaultSchema}].[Issue] ([StatusID]);

-- Index for foreign key ReporterPersonID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'ReporterPersonID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID ON [${flyway:defaultSchema}].[Issue] ([ReporterPersonID]);

-- Index for foreign key AssigneeEntityID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'AssigneeEntityID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID ON [${flyway:defaultSchema}].[Issue] ([AssigneeEntityID]);

-- Index for foreign key AssigneeRecordID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeRecordID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'AssigneeRecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_AssigneeRecordID ON [${flyway:defaultSchema}].[Issue] ([AssigneeRecordID]);

-- Index for foreign key SourceEntityID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_SourceEntityID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SourceEntityID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_SourceEntityID ON [${flyway:defaultSchema}].[Issue] ([SourceEntityID]);

-- Index for foreign key SourceRecordID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_SourceRecordID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'SourceRecordID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_SourceRecordID ON [${flyway:defaultSchema}].[Issue] ([SourceRecordID]);

-- Index for foreign key CreatedByPersonID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'CreatedByPersonID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID ON [${flyway:defaultSchema}].[Issue] ([CreatedByPersonID]);

-- Index for foreign key OrganizationID in table Issue
-- Skipped when the index exists or another unfiltered index already leads with the column.
IF NOT EXISTS (
    SELECT 1
    FROM sys.indexes
    WHERE name = 'IDX_AUTO_MJ_FKEY_Issue_OrganizationID'
    AND object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    UNION ALL
    SELECT 1
    FROM sys.indexes i
    WHERE i.object_id = OBJECT_ID('[${flyway:defaultSchema}].[Issue]')
    AND i.has_filter = 0
    AND i.is_disabled = 0
    AND i.is_hypothetical = 0
    AND (
        SELECT COUNT(*)
        FROM sys.index_columns ic
        WHERE ic.object_id = i.object_id
        AND ic.index_id = i.index_id
        AND ic.is_included_column = 0
        AND ((ic.key_ordinal = 1 AND COL_NAME(ic.object_id, ic.column_id) = 'OrganizationID'))
    ) = 1
)
CREATE INDEX IDX_AUTO_MJ_FKEY_Issue_OrganizationID ON [${flyway:defaultSchema}].[Issue] ([OrganizationID]);

/* Base View SQL for MJ_BizApps_Issues: Issues */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issues
-- Item: vwIssuesGenerated
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Issues: Issues
-----               SCHEMA:      ${flyway:defaultSchema}
-----               BASE TABLE:  Issue
-----               PRIMARY KEY: ID
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[vwIssuesGenerated]', 'V') IS NOT NULL
    DROP VIEW [${flyway:defaultSchema}].[vwIssuesGenerated];
GO

CREATE VIEW [${flyway:defaultSchema}].[vwIssuesGenerated]
AS
SELECT
    i.*,
    mjBizAppsIssuesIssueType_IssueTypeID.[Name] AS [IssueType],
    mjBizAppsIssuesIssueStatus_StatusID.[Name] AS [Status],
    mjBizAppsCommonPerson_ReporterPersonID.[DisplayName] AS [ReporterPerson],
    MJEntity_AssigneeEntityID.[Name] AS [AssigneeEntity],
    MJEntity_SourceEntityID.[Name] AS [SourceEntity],
    mjBizAppsCommonPerson_CreatedByPersonID.[DisplayName] AS [CreatedByPerson],
    mjBizAppsCommonOrganization_OrganizationID.[Name] AS [Organization]
FROM
    [${flyway:defaultSchema}].[Issue] AS i
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[IssueType] AS mjBizAppsIssuesIssueType_IssueTypeID
  ON
    [i].[IssueTypeID] = mjBizAppsIssuesIssueType_IssueTypeID.[ID]
LEFT OUTER JOIN
    [${flyway:defaultSchema}].[IssueStatus] AS mjBizAppsIssuesIssueStatus_StatusID
  ON
    [i].[StatusID] = mjBizAppsIssuesIssueStatus_StatusID.[ID]
LEFT OUTER JOIN
    [__mj_BizAppsCommon].[Person] AS mjBizAppsCommonPerson_ReporterPersonID
  ON
    [i].[ReporterPersonID] = mjBizAppsCommonPerson_ReporterPersonID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_AssigneeEntityID
  ON
    [i].[AssigneeEntityID] = MJEntity_AssigneeEntityID.[ID]
LEFT OUTER JOIN
    [${mjSchema}].[Entity] AS MJEntity_SourceEntityID
  ON
    [i].[SourceEntityID] = MJEntity_SourceEntityID.[ID]
LEFT OUTER JOIN
    [__mj_BizAppsCommon].[Person] AS mjBizAppsCommonPerson_CreatedByPersonID
  ON
    [i].[CreatedByPersonID] = mjBizAppsCommonPerson_CreatedByPersonID.[ID]
LEFT OUTER JOIN
    [__mj_BizAppsCommon].[Organization] AS mjBizAppsCommonOrganization_OrganizationID
  ON
    [i].[OrganizationID] = mjBizAppsCommonOrganization_OrganizationID.[ID]
GO
IF OBJECT_ID('[${flyway:defaultSchema}].[vwIssues]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssues] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssues] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssues] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwIssues] TO [cdp_UI], [cdp_Developer], [cdp_Integration]';
END;

/* Refresh layered base view for MJ_BizApps_Issues: Issues after its inner view changed */
EXEC sp_refreshview '${flyway:defaultSchema}.vwIssuesGenerated';
IF OBJECT_ID('[${flyway:defaultSchema}].[vwIssues]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'EXEC sp_refreshview ''${flyway:defaultSchema}.vwIssues'';';
END

GO

/* Base View Permissions SQL for MJ_BizApps_Issues: Issues */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issues
-- Item: Permissions for vwIssues
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

IF OBJECT_ID('[${flyway:defaultSchema}].[vwIssues]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssues] FROM [cdp_Developer]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssues] FROM [cdp_Integration]
REVOKE SELECT ON [${flyway:defaultSchema}].[vwIssues] FROM [cdp_UI]
GRANT SELECT ON [${flyway:defaultSchema}].[vwIssues] TO [cdp_UI], [cdp_Developer], [cdp_Integration]';
END;

/* spCreate SQL for MJ_BizApps_Issues: Issues */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issues
-- Item: spCreateIssue
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- CREATE PROCEDURE FOR Issue
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spCreateIssue]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spCreateIssue];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spCreateIssue]
    @ID uniqueidentifier = NULL,
    @IssueNumber_Clear bit = 0,
    @IssueNumber nvarchar(50) = NULL,
    @Title nvarchar(500),
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @IssueTypeID uniqueidentifier,
    @StatusID uniqueidentifier,
    @Severity nvarchar(20) = NULL,
    @Priority nvarchar(20) = NULL,
    @ReporterPersonID_Clear bit = 0,
    @ReporterPersonID uniqueidentifier = NULL,
    @ReporterEmail_Clear bit = 0,
    @ReporterEmail nvarchar(320) = NULL,
    @AssigneeEntityID_Clear bit = 0,
    @AssigneeEntityID uniqueidentifier = NULL,
    @AssigneeRecordID_Clear bit = 0,
    @AssigneeRecordID nvarchar(450) = NULL,
    @SourceEntityID_Clear bit = 0,
    @SourceEntityID uniqueidentifier = NULL,
    @SourceRecordID_Clear bit = 0,
    @SourceRecordID nvarchar(450) = NULL,
    @AppScope_Clear bit = 0,
    @AppScope nvarchar(255) = NULL,
    @ResolvedAt_Clear bit = 0,
    @ResolvedAt datetimeoffset = NULL,
    @ClosedAt_Clear bit = 0,
    @ClosedAt datetimeoffset = NULL,
    @CreatedByPersonID_Clear bit = 0,
    @CreatedByPersonID uniqueidentifier = NULL,
    @PredictedCriticalEscalationProbability_Clear bit = 0,
    @PredictedCriticalEscalationProbability decimal(5, 4) = NULL,
    @PredictedEscalationRiskBand_Clear bit = 0,
    @PredictedEscalationRiskBand nvarchar(20) = NULL,
    @PredictedEscalationScoredAt_Clear bit = 0,
    @PredictedEscalationScoredAt datetimeoffset = NULL,
    @OrganizationID_Clear bit = 0,
    @OrganizationID uniqueidentifier = NULL,
    @FirstResponseDueAt_Clear bit = 0,
    @FirstResponseDueAt datetimeoffset = NULL,
    @ResolutionDueAt_Clear bit = 0,
    @ResolutionDueAt datetimeoffset = NULL,
    @FirstRespondedAt_Clear bit = 0,
    @FirstRespondedAt datetimeoffset = NULL,
    @ExternalSyncKey_Clear bit = 0,
    @ExternalSyncKey nvarchar(255) = NULL,
    @ExternalSyncProvider_Clear bit = 0,
    @ExternalSyncProvider nvarchar(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @InsertedRow TABLE ([ID] UNIQUEIDENTIFIER)

    IF @ID IS NOT NULL
    BEGIN
        -- User provided a value, use it
        INSERT INTO [${flyway:defaultSchema}].[Issue]
            (
                [ID],
                [IssueNumber],
                [Title],
                [Description],
                [IssueTypeID],
                [StatusID],
                [Severity],
                [Priority],
                [ReporterPersonID],
                [ReporterEmail],
                [AssigneeEntityID],
                [AssigneeRecordID],
                [SourceEntityID],
                [SourceRecordID],
                [AppScope],
                [ResolvedAt],
                [ClosedAt],
                [CreatedByPersonID],
                [PredictedCriticalEscalationProbability],
                [PredictedEscalationRiskBand],
                [PredictedEscalationScoredAt],
                [OrganizationID],
                [FirstResponseDueAt],
                [ResolutionDueAt],
                [FirstRespondedAt],
                [ExternalSyncKey],
                [ExternalSyncProvider]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                @ID,
                CASE WHEN @IssueNumber_Clear = 1 THEN NULL ELSE ISNULL(@IssueNumber, NULL) END,
                @Title,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @IssueTypeID,
                @StatusID,
                ISNULL(@Severity, 'Medium'),
                ISNULL(@Priority, 'Medium'),
                CASE WHEN @ReporterPersonID_Clear = 1 THEN NULL ELSE ISNULL(@ReporterPersonID, NULL) END,
                CASE WHEN @ReporterEmail_Clear = 1 THEN NULL ELSE ISNULL(@ReporterEmail, NULL) END,
                CASE WHEN @AssigneeEntityID_Clear = 1 THEN NULL ELSE ISNULL(@AssigneeEntityID, NULL) END,
                CASE WHEN @AssigneeRecordID_Clear = 1 THEN NULL ELSE ISNULL(@AssigneeRecordID, NULL) END,
                CASE WHEN @SourceEntityID_Clear = 1 THEN NULL ELSE ISNULL(@SourceEntityID, NULL) END,
                CASE WHEN @SourceRecordID_Clear = 1 THEN NULL ELSE ISNULL(@SourceRecordID, NULL) END,
                CASE WHEN @AppScope_Clear = 1 THEN NULL ELSE ISNULL(@AppScope, NULL) END,
                CASE WHEN @ResolvedAt_Clear = 1 THEN NULL ELSE ISNULL(@ResolvedAt, NULL) END,
                CASE WHEN @ClosedAt_Clear = 1 THEN NULL ELSE ISNULL(@ClosedAt, NULL) END,
                CASE WHEN @CreatedByPersonID_Clear = 1 THEN NULL ELSE ISNULL(@CreatedByPersonID, NULL) END,
                CASE WHEN @PredictedCriticalEscalationProbability_Clear = 1 THEN NULL ELSE ISNULL(@PredictedCriticalEscalationProbability, NULL) END,
                CASE WHEN @PredictedEscalationRiskBand_Clear = 1 THEN NULL ELSE ISNULL(@PredictedEscalationRiskBand, NULL) END,
                CASE WHEN @PredictedEscalationScoredAt_Clear = 1 THEN NULL ELSE ISNULL(@PredictedEscalationScoredAt, NULL) END,
                CASE WHEN @OrganizationID_Clear = 1 THEN NULL ELSE ISNULL(@OrganizationID, NULL) END,
                CASE WHEN @FirstResponseDueAt_Clear = 1 THEN NULL ELSE ISNULL(@FirstResponseDueAt, NULL) END,
                CASE WHEN @ResolutionDueAt_Clear = 1 THEN NULL ELSE ISNULL(@ResolutionDueAt, NULL) END,
                CASE WHEN @FirstRespondedAt_Clear = 1 THEN NULL ELSE ISNULL(@FirstRespondedAt, NULL) END,
                CASE WHEN @ExternalSyncKey_Clear = 1 THEN NULL ELSE ISNULL(@ExternalSyncKey, NULL) END,
                CASE WHEN @ExternalSyncProvider_Clear = 1 THEN NULL ELSE ISNULL(@ExternalSyncProvider, NULL) END
            )
    END
    ELSE
    BEGIN
        -- No value provided, let database use its default (e.g., NEWSEQUENTIALID())
        INSERT INTO [${flyway:defaultSchema}].[Issue]
            (
                [IssueNumber],
                [Title],
                [Description],
                [IssueTypeID],
                [StatusID],
                [Severity],
                [Priority],
                [ReporterPersonID],
                [ReporterEmail],
                [AssigneeEntityID],
                [AssigneeRecordID],
                [SourceEntityID],
                [SourceRecordID],
                [AppScope],
                [ResolvedAt],
                [ClosedAt],
                [CreatedByPersonID],
                [PredictedCriticalEscalationProbability],
                [PredictedEscalationRiskBand],
                [PredictedEscalationScoredAt],
                [OrganizationID],
                [FirstResponseDueAt],
                [ResolutionDueAt],
                [FirstRespondedAt],
                [ExternalSyncKey],
                [ExternalSyncProvider]
            )
        OUTPUT INSERTED.[ID] INTO @InsertedRow
        VALUES
            (
                CASE WHEN @IssueNumber_Clear = 1 THEN NULL ELSE ISNULL(@IssueNumber, NULL) END,
                @Title,
                CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, NULL) END,
                @IssueTypeID,
                @StatusID,
                ISNULL(@Severity, 'Medium'),
                ISNULL(@Priority, 'Medium'),
                CASE WHEN @ReporterPersonID_Clear = 1 THEN NULL ELSE ISNULL(@ReporterPersonID, NULL) END,
                CASE WHEN @ReporterEmail_Clear = 1 THEN NULL ELSE ISNULL(@ReporterEmail, NULL) END,
                CASE WHEN @AssigneeEntityID_Clear = 1 THEN NULL ELSE ISNULL(@AssigneeEntityID, NULL) END,
                CASE WHEN @AssigneeRecordID_Clear = 1 THEN NULL ELSE ISNULL(@AssigneeRecordID, NULL) END,
                CASE WHEN @SourceEntityID_Clear = 1 THEN NULL ELSE ISNULL(@SourceEntityID, NULL) END,
                CASE WHEN @SourceRecordID_Clear = 1 THEN NULL ELSE ISNULL(@SourceRecordID, NULL) END,
                CASE WHEN @AppScope_Clear = 1 THEN NULL ELSE ISNULL(@AppScope, NULL) END,
                CASE WHEN @ResolvedAt_Clear = 1 THEN NULL ELSE ISNULL(@ResolvedAt, NULL) END,
                CASE WHEN @ClosedAt_Clear = 1 THEN NULL ELSE ISNULL(@ClosedAt, NULL) END,
                CASE WHEN @CreatedByPersonID_Clear = 1 THEN NULL ELSE ISNULL(@CreatedByPersonID, NULL) END,
                CASE WHEN @PredictedCriticalEscalationProbability_Clear = 1 THEN NULL ELSE ISNULL(@PredictedCriticalEscalationProbability, NULL) END,
                CASE WHEN @PredictedEscalationRiskBand_Clear = 1 THEN NULL ELSE ISNULL(@PredictedEscalationRiskBand, NULL) END,
                CASE WHEN @PredictedEscalationScoredAt_Clear = 1 THEN NULL ELSE ISNULL(@PredictedEscalationScoredAt, NULL) END,
                CASE WHEN @OrganizationID_Clear = 1 THEN NULL ELSE ISNULL(@OrganizationID, NULL) END,
                CASE WHEN @FirstResponseDueAt_Clear = 1 THEN NULL ELSE ISNULL(@FirstResponseDueAt, NULL) END,
                CASE WHEN @ResolutionDueAt_Clear = 1 THEN NULL ELSE ISNULL(@ResolutionDueAt, NULL) END,
                CASE WHEN @FirstRespondedAt_Clear = 1 THEN NULL ELSE ISNULL(@FirstRespondedAt, NULL) END,
                CASE WHEN @ExternalSyncKey_Clear = 1 THEN NULL ELSE ISNULL(@ExternalSyncKey, NULL) END,
                CASE WHEN @ExternalSyncProvider_Clear = 1 THEN NULL ELSE ISNULL(@ExternalSyncProvider, NULL) END
            )
    END
    -- return the new record from the base view, which might have some calculated fields
    DECLARE @__mj_InsertedID UNIQUEIDENTIFIER = (SELECT TOP (1) [ID] FROM @InsertedRow);
    SELECT * FROM [${flyway:defaultSchema}].[vwIssues] WHERE [ID] = @__mj_InsertedID
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spCreate Permissions for MJ_BizApps_Issues: Issues */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spCreateIssue] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spUpdate SQL for MJ_BizApps_Issues: Issues */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issues
-- Item: spUpdateIssue
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- UPDATE PROCEDURE FOR Issue
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spUpdateIssue]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spUpdateIssue];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spUpdateIssue]
    @ID uniqueidentifier,
    @IssueNumber_Clear bit = 0,
    @IssueNumber nvarchar(50) = NULL,
    @Title nvarchar(500) = NULL,
    @Description_Clear bit = 0,
    @Description nvarchar(MAX) = NULL,
    @IssueTypeID uniqueidentifier = NULL,
    @StatusID uniqueidentifier = NULL,
    @Severity nvarchar(20) = NULL,
    @Priority nvarchar(20) = NULL,
    @ReporterPersonID_Clear bit = 0,
    @ReporterPersonID uniqueidentifier = NULL,
    @ReporterEmail_Clear bit = 0,
    @ReporterEmail nvarchar(320) = NULL,
    @AssigneeEntityID_Clear bit = 0,
    @AssigneeEntityID uniqueidentifier = NULL,
    @AssigneeRecordID_Clear bit = 0,
    @AssigneeRecordID nvarchar(450) = NULL,
    @SourceEntityID_Clear bit = 0,
    @SourceEntityID uniqueidentifier = NULL,
    @SourceRecordID_Clear bit = 0,
    @SourceRecordID nvarchar(450) = NULL,
    @AppScope_Clear bit = 0,
    @AppScope nvarchar(255) = NULL,
    @ResolvedAt_Clear bit = 0,
    @ResolvedAt datetimeoffset = NULL,
    @ClosedAt_Clear bit = 0,
    @ClosedAt datetimeoffset = NULL,
    @CreatedByPersonID_Clear bit = 0,
    @CreatedByPersonID uniqueidentifier = NULL,
    @PredictedCriticalEscalationProbability_Clear bit = 0,
    @PredictedCriticalEscalationProbability decimal(5, 4) = NULL,
    @PredictedEscalationRiskBand_Clear bit = 0,
    @PredictedEscalationRiskBand nvarchar(20) = NULL,
    @PredictedEscalationScoredAt_Clear bit = 0,
    @PredictedEscalationScoredAt datetimeoffset = NULL,
    @OrganizationID_Clear bit = 0,
    @OrganizationID uniqueidentifier = NULL,
    @FirstResponseDueAt_Clear bit = 0,
    @FirstResponseDueAt datetimeoffset = NULL,
    @ResolutionDueAt_Clear bit = 0,
    @ResolutionDueAt datetimeoffset = NULL,
    @FirstRespondedAt_Clear bit = 0,
    @FirstRespondedAt datetimeoffset = NULL,
    @ExternalSyncKey_Clear bit = 0,
    @ExternalSyncKey nvarchar(255) = NULL,
    @ExternalSyncProvider_Clear bit = 0,
    @ExternalSyncProvider nvarchar(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    UPDATE
        [${flyway:defaultSchema}].[Issue]
    SET
        [IssueNumber] = CASE WHEN @IssueNumber_Clear = 1 THEN NULL ELSE ISNULL(@IssueNumber, [IssueNumber]) END,
        [Title] = ISNULL(@Title, [Title]),
        [Description] = CASE WHEN @Description_Clear = 1 THEN NULL ELSE ISNULL(@Description, [Description]) END,
        [IssueTypeID] = ISNULL(@IssueTypeID, [IssueTypeID]),
        [StatusID] = ISNULL(@StatusID, [StatusID]),
        [Severity] = ISNULL(@Severity, [Severity]),
        [Priority] = ISNULL(@Priority, [Priority]),
        [ReporterPersonID] = CASE WHEN @ReporterPersonID_Clear = 1 THEN NULL ELSE ISNULL(@ReporterPersonID, [ReporterPersonID]) END,
        [ReporterEmail] = CASE WHEN @ReporterEmail_Clear = 1 THEN NULL ELSE ISNULL(@ReporterEmail, [ReporterEmail]) END,
        [AssigneeEntityID] = CASE WHEN @AssigneeEntityID_Clear = 1 THEN NULL ELSE ISNULL(@AssigneeEntityID, [AssigneeEntityID]) END,
        [AssigneeRecordID] = CASE WHEN @AssigneeRecordID_Clear = 1 THEN NULL ELSE ISNULL(@AssigneeRecordID, [AssigneeRecordID]) END,
        [SourceEntityID] = CASE WHEN @SourceEntityID_Clear = 1 THEN NULL ELSE ISNULL(@SourceEntityID, [SourceEntityID]) END,
        [SourceRecordID] = CASE WHEN @SourceRecordID_Clear = 1 THEN NULL ELSE ISNULL(@SourceRecordID, [SourceRecordID]) END,
        [AppScope] = CASE WHEN @AppScope_Clear = 1 THEN NULL ELSE ISNULL(@AppScope, [AppScope]) END,
        [ResolvedAt] = CASE WHEN @ResolvedAt_Clear = 1 THEN NULL ELSE ISNULL(@ResolvedAt, [ResolvedAt]) END,
        [ClosedAt] = CASE WHEN @ClosedAt_Clear = 1 THEN NULL ELSE ISNULL(@ClosedAt, [ClosedAt]) END,
        [CreatedByPersonID] = CASE WHEN @CreatedByPersonID_Clear = 1 THEN NULL ELSE ISNULL(@CreatedByPersonID, [CreatedByPersonID]) END,
        [PredictedCriticalEscalationProbability] = CASE WHEN @PredictedCriticalEscalationProbability_Clear = 1 THEN NULL ELSE ISNULL(@PredictedCriticalEscalationProbability, [PredictedCriticalEscalationProbability]) END,
        [PredictedEscalationRiskBand] = CASE WHEN @PredictedEscalationRiskBand_Clear = 1 THEN NULL ELSE ISNULL(@PredictedEscalationRiskBand, [PredictedEscalationRiskBand]) END,
        [PredictedEscalationScoredAt] = CASE WHEN @PredictedEscalationScoredAt_Clear = 1 THEN NULL ELSE ISNULL(@PredictedEscalationScoredAt, [PredictedEscalationScoredAt]) END,
        [OrganizationID] = CASE WHEN @OrganizationID_Clear = 1 THEN NULL ELSE ISNULL(@OrganizationID, [OrganizationID]) END,
        [FirstResponseDueAt] = CASE WHEN @FirstResponseDueAt_Clear = 1 THEN NULL ELSE ISNULL(@FirstResponseDueAt, [FirstResponseDueAt]) END,
        [ResolutionDueAt] = CASE WHEN @ResolutionDueAt_Clear = 1 THEN NULL ELSE ISNULL(@ResolutionDueAt, [ResolutionDueAt]) END,
        [FirstRespondedAt] = CASE WHEN @FirstRespondedAt_Clear = 1 THEN NULL ELSE ISNULL(@FirstRespondedAt, [FirstRespondedAt]) END,
        [ExternalSyncKey] = CASE WHEN @ExternalSyncKey_Clear = 1 THEN NULL ELSE ISNULL(@ExternalSyncKey, [ExternalSyncKey]) END,
        [ExternalSyncProvider] = CASE WHEN @ExternalSyncProvider_Clear = 1 THEN NULL ELSE ISNULL(@ExternalSyncProvider, [ExternalSyncProvider]) END,
        [__mj_UpdatedAt] = GETUTCDATE()
    WHERE
        [ID] = @ID

    -- Check if the update was successful
    IF @@ROWCOUNT = 0
        -- Nothing was updated, return no rows, but column structure from base view intact, semantically correct this way.
        SELECT TOP 0 * FROM [${flyway:defaultSchema}].[vwIssues] WHERE 1=0
    ELSE
        -- Return the updated record so the caller can see the updated values and any calculated fields
        SELECT
                                        *
                                    FROM
                                        [${flyway:defaultSchema}].[vwIssues]
                                    WHERE
                                        [ID] = @ID
                                    
END
GO

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] TO [cdp_UI], [cdp_Developer], [cdp_Integration]
GO

------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the Issue table
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[trgUpdateIssue]', 'TR') IS NOT NULL
    DROP TRIGGER [${flyway:defaultSchema}].[trgUpdateIssue];
GO
CREATE TRIGGER [${flyway:defaultSchema}].trgUpdateIssue
ON [${flyway:defaultSchema}].[Issue]
AFTER UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT UPDATE([__mj_UpdatedAt])
    BEGIN
        UPDATE
            [${flyway:defaultSchema}].[Issue]
        SET
            __mj_UpdatedAt = GETUTCDATE()
        FROM
            [${flyway:defaultSchema}].[Issue] AS _organicTable
        INNER JOIN
            INSERTED AS I ON
            _organicTable.[ID] = I.[ID];
    END
END;
GO

/* spUpdate Permissions for MJ_BizApps_Issues: Issues */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] FROM [cdp_Integration]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] FROM [cdp_UI]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spUpdateIssue] TO [cdp_UI], [cdp_Developer], [cdp_Integration];

/* spDelete SQL for MJ_BizApps_Issues: Issues */
-----------------------------------------------------------------
-- SQL Code Generation
-- Entity: MJ_BizApps_Issues: Issues
-- Item: spDeleteIssue
--
-- This was generated by the MemberJunction CodeGen tool.
-- This file should NOT be edited by hand.
-----------------------------------------------------------------

------------------------------------------------------------
----- DELETE PROCEDURE FOR Issue
------------------------------------------------------------
IF OBJECT_ID('[${flyway:defaultSchema}].[spDeleteIssue]', 'P') IS NOT NULL
    DROP PROCEDURE [${flyway:defaultSchema}].[spDeleteIssue];
GO

CREATE PROCEDURE [${flyway:defaultSchema}].[spDeleteIssue]
    @ID uniqueidentifier
AS
BEGIN
    SET NOCOUNT ON;

    DELETE FROM
        [${flyway:defaultSchema}].[Issue]
    WHERE
        [ID] = @ID


    -- Check if the delete was successful
    IF @@ROWCOUNT = 0
        SELECT NULL AS [ID] -- Return NULL for all primary key fields to indicate no record was deleted
    ELSE
        SELECT @ID AS [ID] -- Return the primary key values to indicate we successfully deleted the record
END
GO
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssue] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssue] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssue] TO [cdp_Developer], [cdp_Integration];

/* spDelete Permissions for MJ_BizApps_Issues: Issues */

REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssue] FROM [cdp_Developer]
REVOKE EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssue] FROM [cdp_Integration]
GRANT EXECUTE ON [${flyway:defaultSchema}].[spDeleteIssue] TO [cdp_Developer], [cdp_Integration];

/* SQL text to delete unneeded entity fields */
EXEC [${mjSchema}].[spDeleteUnneededEntityFields] @ExcludedSchemaNames='', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to insert 2 new entity field(s) */

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'f82e6560-5072-4976-a3ff-6751eaa97587' OR (EntityID = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND Name = 'Organization')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'f82e6560-5072-4976-a3ff-6751eaa97587',
            '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
            'Organization',
            'Organization',
            NULL,
            'nvarchar',
            510,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

      IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityField] WHERE ID = 'a89e02fb-5705-415d-ae77-4dc8fae35494' OR (EntityID = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND Name = 'Issue')) BEGIN
         INSERT INTO [${mjSchema}].[EntityField]
         (
            [ID],
            [EntityID],
            [Sequence],
            [Name],
            [DisplayName],
            [Description],
            [Type],
            [Length],
            [Precision],
            [Scale],
            [AllowsNull],
            [DefaultValue],
            [AutoIncrement],
            [AllowUpdateAPI],
            [IsVirtual],
            [IsComputed],
            [RelatedEntityID],
            [RelatedEntityFieldName],
            [IsNameField],
            [IncludeInUserSearchAPI],
            [IncludeRelatedEntityNameFieldInBaseView],
            [DefaultInView],
            [IsPrimaryKey],
            [IsUnique],
            [RelatedEntityDisplayType],
            [__mj_CreatedAt],
            [__mj_UpdatedAt]
         )
         VALUES
         (
            'a89e02fb-5705-415d-ae77-4dc8fae35494',
            '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B', -- Entity: MJ_BizApps_Issues: Issue Comments
            (SELECT COALESCE(MAX([Sequence]), 0) + 1 FROM [${mjSchema}].[EntityField] WHERE [EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'),
            'Issue',
            'Issue',
            NULL,
            'nvarchar',
            100,
            0,
            0,
            1,
            NULL,
            0,
            0,
            1,
            0,
            NULL,
            NULL,
            0,
            0,
            0,
            0,
            0,
            0,
            'Search',
            GETUTCDATE(),
            GETUTCDATE()
         )
      END;

/* SQL text to update existing entity fields from schema (3 scoped entities) */
EXEC [${mjSchema}].[spUpdateExistingEntityFieldsFromSchema] @ExcludedSchemaNames='', @EntityIDs='65E7DAD5-9930-4140-9A38-2184EB0097DA,B08FB976-CC72-4DAC-B950-A5C86DD04267,7124A46D-EA35-4C8B-BBBB-F19287ED0F9B', @IncludedSchemaNames='${flyway:defaultSchema}';

/* SQL text to sync entity indexes (3 added, 0 updated, 0 removed) */
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'da2aa484-65eb-45a6-969e-bf791fc8be9e', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_AssigneeRecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeRecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '060f4754-3e06-4772-9530-c157186746d7', ei.[ID], '24653D3B-FAED-4A91-BD7F-8C903B8AD018', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeRecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'cd679a0e-1bc5-474f-bbac-f47a2066804a', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_OrganizationID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_OrganizationID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT 'fc4b440b-6387-44fc-8029-6c09807cc47c', ei.[ID], '77D5249E-376D-4894-97DE-17D4AD09DC27', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_OrganizationID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);
INSERT INTO [${mjSchema}].[EntityIndex] ([ID], [EntityID], [Name], [IndexType], [NativeType], [IsUnique], [IsPrimaryKey], [IsClustered], [FilterDefinition], [HasExpressions], [Source], [Status], [Description]) SELECT 'a86bc5ec-a9d2-4a34-a8d2-eb40b3b8698d', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_AUTO_MJ_FKEY_Issue_SourceRecordID', 'BTree', 'NONCLUSTERED', 0, 0, 0, NULL, 0, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndex] existing WHERE existing.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_SourceRecordID');
INSERT INTO [${mjSchema}].[EntityIndexField] ([ID], [EntityIndexID], [EntityFieldID], [Expression], [Sequence], [Role], [SortDirection]) SELECT '5b017114-c2ef-4bb9-a196-bb36851222c4', ei.[ID], '5E4D5272-5F71-4E7F-99B0-F0D9DE5C3641', NULL, 1, 'Key', 'ASC' FROM [${mjSchema}].[EntityIndex] ei WHERE ei.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei.[Name] = 'IDX_AUTO_MJ_FKEY_Issue_SourceRecordID' AND ei.[Status] = 'Active' AND NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityIndexField] existingField WHERE existingField.[EntityIndexID] = ei.[ID] AND existingField.[Sequence] = 1);

/* SQL text to set default column width where needed */
EXEC [${mjSchema}].[spSetDefaultColumnWidthWhereNeeded] @ExcludedSchemaNames='', @IncludedSchemaNames='${flyway:defaultSchema}';

/* Refresh custom base views for modified entities so schema changes are picked up */
EXEC sp_refreshview '${flyway:defaultSchema}.vwIssuesGenerated';
IF OBJECT_ID('[${flyway:defaultSchema}].[vwIssues]', 'V') IS NOT NULL
BEGIN
    EXEC sp_executesql N'EXEC sp_refreshview ''${flyway:defaultSchema}.vwIssues'';';
END;

