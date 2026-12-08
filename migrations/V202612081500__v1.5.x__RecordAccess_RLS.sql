-- =============================================================================

-- Record Access & Hierarchy RLS Framework — Slice 7B (bizapps-issues)

-- =============================================================================

-- Ships:

--   1. Persisted computed RecordUUID columns + filtered indexes (where polymorphic)

--   2. Declarative __mj.EntityAccessPolicy upserts

--   3. Native/Native __mj.RowLevelSecurityFilter upserts (SQL Server + PostgreSQL)

--   4. S3-compiled Tier-1 projection & hierarchy closure triggers

--   5. Atomic backfill -> EntityPermission RLS binding -> RecordAccessModel = 'RecordGrant'

-- =============================================================================


-- 1. Persisted computed RecordUUID columns & filtered indexes

IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'AssigneeRecordUUID') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue] ADD [AssigneeRecordUUID] AS TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN [AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING([AssigneeRecordID], 4, 36) ELSE [AssigneeRecordID] END) PERSISTED;
END;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID' AND object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'))
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_Issue_AssigneeEntityID_AssigneeRecordUUID]
        ON [${flyway:defaultSchema}].[Issue] ([AssigneeEntityID], [AssigneeRecordUUID])
        WHERE [AssigneeRecordUUID] IS NOT NULL;
END;
GO

IF COL_LENGTH(N'${flyway:defaultSchema}.Issue', N'SourceRecordUUID') IS NULL
BEGIN
    ALTER TABLE [${flyway:defaultSchema}].[Issue] ADD [SourceRecordUUID] AS TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN [SourceRecordID] LIKE N'ID|%' THEN SUBSTRING([SourceRecordID], 4, 36) ELSE [SourceRecordID] END) PERSISTED;
END;
GO
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'IDX_Issue_SourceEntityID_SourceRecordUUID' AND object_id = OBJECT_ID(N'[${flyway:defaultSchema}].[Issue]'))
BEGIN
    CREATE NONCLUSTERED INDEX [IDX_Issue_SourceEntityID_SourceRecordUUID]
        ON [${flyway:defaultSchema}].[Issue] ([SourceEntityID], [SourceRecordUUID])
        WHERE [SourceRecordUUID] IS NOT NULL;
END;
GO


-- 2. Declarative EntityAccessPolicy metadata

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: CreatedByPerson Owner')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '67A3A1DE-677C-49FE-9CF1-4EF38B27FD7B', '65E7DAD5-9930-4140-9A38-2184EB0097DA', N'Issues: CreatedByPerson Owner', N'Grants the issue creator (Person) and reporting-chain managers Read/Update access and linked attachment propagation.', N'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        N'ID', N'Person', N'CreatedByPersonID',
        NULL, NULL, 1,
        1, 1, 1, 1, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Grants the issue creator (Person) and reporting-chain managers Read/Update access and linked attachment propagation.',
        [PolicyKind] = N'Owner',
        [SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = N'Person',
        [PrincipalIDField] = N'CreatedByPersonID',
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 1,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 1,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: CreatedByPerson Owner';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: ReporterPerson Owner')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '6BCEFF5D-171A-4A75-8B67-64F15C210416', '65E7DAD5-9930-4140-9A38-2184EB0097DA', N'Issues: ReporterPerson Owner', N'Grants the issue reporter (Person) and reporting-chain managers Read/Update access.', N'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        N'ID', N'Person', N'ReporterPersonID',
        NULL, NULL, 1,
        1, 1, 1, 1, 0, 0,
        NULL, NULL, 1, 20
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Grants the issue reporter (Person) and reporting-chain managers Read/Update access.',
        [PolicyKind] = N'Owner',
        [SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = N'Person',
        [PrincipalIDField] = N'ReporterPersonID',
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 1,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 1,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 20
    WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: ReporterPerson Owner';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: Assignee User')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '7FACAD8F-8385-44F9-B15E-1EF02FE3C909', '65E7DAD5-9930-4140-9A38-2184EB0097DA', N'Issues: Assignee User', N'Grants the polymorphic MJ: Users assignee and reporting-chain managers Read/Update access.', N'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        N'ID', N'User', N'AssigneeRecordID',
        NULL, NULL, 1,
        1, 1, 1, 1, 0, 0,
        NULL, N'[{"Field":"AssigneeEntityID","Op":"=","Values":["E1238F34-2837-EF11-86D4-6045BDEE16E6"]}]', 1, 30
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Grants the polymorphic MJ: Users assignee and reporting-chain managers Read/Update access.',
        [PolicyKind] = N'Owner',
        [SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = N'User',
        [PrincipalIDField] = N'AssigneeRecordID',
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 1,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 1,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = N'[{"Field":"AssigneeEntityID","Op":"=","Values":["E1238F34-2837-EF11-86D4-6045BDEE16E6"]}]',
        [IsActive] = 1,
        [Sequence] = 30
    WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: Assignee User';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: Assignee Employee')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '3C09F964-33A0-4ECC-861C-CD8E3348635C', '65E7DAD5-9930-4140-9A38-2184EB0097DA', N'Issues: Assignee Employee', N'Grants the polymorphic MJ: Employees assignee and reporting-chain managers Read/Update access.', N'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        N'ID', N'Employee', N'AssigneeRecordID',
        NULL, NULL, 1,
        1, 1, 1, 1, 0, 0,
        NULL, N'[{"Field":"AssigneeEntityID","Op":"=","Values":["D5238F34-2837-EF11-86D4-6045BDEE16E6"]}]', 1, 40
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Grants the polymorphic MJ: Employees assignee and reporting-chain managers Read/Update access.',
        [PolicyKind] = N'Owner',
        [SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = N'Employee',
        [PrincipalIDField] = N'AssigneeRecordID',
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 1,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 1,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = N'[{"Field":"AssigneeEntityID","Op":"=","Values":["D5238F34-2837-EF11-86D4-6045BDEE16E6"]}]',
        [IsActive] = 1,
        [Sequence] = 40
    WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: Assignee Employee';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: Assignee Person')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '0ECF9FCE-C3B4-4A11-A4E5-F051EC460650', '65E7DAD5-9930-4140-9A38-2184EB0097DA', N'Issues: Assignee Person', N'Grants the polymorphic MJ_BizApps_Common: People assignee and reporting-chain managers Read/Update access.', N'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        N'ID', N'Person', N'AssigneeRecordID',
        NULL, NULL, 1,
        1, 1, 1, 1, 0, 0,
        NULL, N'[{"Field":"AssigneeEntityID","Op":"=","Values":["7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F"]}]', 1, 50
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Grants the polymorphic MJ_BizApps_Common: People assignee and reporting-chain managers Read/Update access.',
        [PolicyKind] = N'Owner',
        [SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = N'Person',
        [PrincipalIDField] = N'AssigneeRecordID',
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 1,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 1,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = N'[{"Field":"AssigneeEntityID","Op":"=","Values":["7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F"]}]',
        [IsActive] = 1,
        [Sequence] = 50
    WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND [Name] = N'Issues: Assignee Person';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND [Name] = N'IssueComments: Author Person')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        '8F42D10D-8086-441E-8CA3-BFF119F46701', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B', N'IssueComments: Author Person', N'Grants the comment author (Person) Read/Update access with Source-derived visibility tiers.', N'Owner', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B',
        N'ID', N'Person', N'AuthorPersonID',
        N'Source', N'{"email":2,"external":2,"internal":1}', 1,
        1, 1, 1, 1, 0, 0,
        NULL, NULL, 1, 10
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Grants the comment author (Person) Read/Update access with Source-derived visibility tiers.',
        [PolicyKind] = N'Owner',
        [SourceEntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = N'Person',
        [PrincipalIDField] = N'AuthorPersonID',
        [VisibilityField] = N'Source',
        [VisibilityTierMapJSON] = N'{"email":2,"external":2,"internal":1}',
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 1,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 1,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = NULL,
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 10
    WHERE [EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND [Name] = N'IssueComments: Author Person';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[EntityAccessPolicy] WHERE [EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND [Name] = N'IssueComments: Parent Issue Inherit')
BEGIN
    INSERT INTO [${mjSchema}].[EntityAccessPolicy] (
        [ID], [EntityID], [Name], [Description], [PolicyKind], [SourceEntityID],
        [TargetRecordField], [PrincipalSourceType], [PrincipalIDField],
        [VisibilityField], [VisibilityTierMapJSON], [DefaultMaxVisibilityTier],
        [InheritUpHierarchy], [PropagatesToLinked], [CanRead], [CanUpdate], [CanDelete], [CanShare],
        [ParentEntityField], [ConditionRulesJSON], [IsActive], [Sequence]
    ) VALUES (
        'F255CB03-6E27-4D27-AEB7-D7C3FB104182', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B', N'IssueComments: Parent Issue Inherit', N'Inherits Read and Update grants from the parent Issue via IssueID.', N'ParentInherit', '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        N'ID', NULL, NULL,
        NULL, NULL, 1,
        0, 1, 1, 1, 0, 0,
        N'IssueID', NULL, 1, 20
    );
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[EntityAccessPolicy]
    SET [Description] = N'Inherits Read and Update grants from the parent Issue via IssueID.',
        [PolicyKind] = N'ParentInherit',
        [SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA',
        [TargetRecordField] = N'ID',
        [PrincipalSourceType] = NULL,
        [PrincipalIDField] = NULL,
        [VisibilityField] = NULL,
        [VisibilityTierMapJSON] = NULL,
        [DefaultMaxVisibilityTier] = 1,
        [InheritUpHierarchy] = 0,
        [PropagatesToLinked] = 1,
        [CanRead] = 1,
        [CanUpdate] = 1,
        [CanDelete] = 0,
        [CanShare] = 0,
        [ParentEntityField] = N'IssueID',
        [ConditionRulesJSON] = NULL,
        [IsActive] = 1,
        [Sequence] = 20
    WHERE [EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AND [Name] = N'IssueComments: Parent Issue Inherit';
END;
GO


-- 3. Native / Native RowLevelSecurityFilter definitions

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'AE849BDC-C04A-44C7-B75D-8EE16AEA397E' OR [Name] = N'UI: Accessible Issues')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('AE849BDC-C04A-44C7-B75D-8EE16AEA397E', N'UI: Accessible Issues', N'Native RecordAccessGrant + polymorphic SourceEntityID/SourceRecordUUID read access for Issues.', N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [Issue].[SourceEntityID] IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM [__mj].[Entity] AS [te]
            WHERE [te].[ID] = [Issue].[SourceEntityID]
              AND (
                  (
                      [te].[RecordAccessModel] = N''RecordGrant''
                      AND (
                          EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag]
                              INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                  ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                 AND [uep].[PrincipalID] = [rag].[PrincipalID]
                              WHERE [rag].[EntityID] = [te].[ID]
                                AND (
                                    ([Issue].[SourceRecordUUID] IS NOT NULL AND [rag].[RecordUUID] = [Issue].[SourceRecordUUID])
                                    OR ([Issue].[SourceRecordUUID] IS NULL AND [rag].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) END))
                                )
                                AND [rag].[PropagatesToLinked] = 1
                                AND [rag].[CanRead] = 1
                                AND [uep].[UserID] = ''{{UserID}}''
                                AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Issue].[SourceRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                                      ON [rag].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                      ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                     AND [uep].[PrincipalID] = [rag].[PrincipalID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Issue].[SourceRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag].[PropagatesToLinked] = 1
                                    AND [rag].[CanRead] = 1
                                    AND [uep].[UserID] = ''{{UserID}}''
                                    AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                    AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                    AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                              )
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Issue].[SourceRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                                      ON [rag_b].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Issue].[SourceRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag_b].[PropagatesToLinked] = 1
                                    AND [rag_b].[CanRead] = 1
                                    AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                    AND (
                                        [rag_b].[PrincipalType] = N''Public''
                                        OR (
                                            [rag_b].[PrincipalType] = N''Everyone''
                                            AND EXISTS (
                                                SELECT 1
                                                FROM [__mj].[User] AS [eu]
                                                WHERE [eu].[ID] = ''{{UserID}}''
                                                  AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                                  AND ''{{IsAnonymous}}'' <> ''1''
                                            )
                                        )
                                    )
                              )
                          )
                          OR EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag_b]
                              WHERE [rag_b].[EntityID] = [te].[ID]
                                AND (
                                    ([Issue].[SourceRecordUUID] IS NOT NULL AND [rag_b].[RecordUUID] = [Issue].[SourceRecordUUID])
                                    OR ([Issue].[SourceRecordUUID] IS NULL AND [rag_b].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) END))
                                )
                                AND [rag_b].[PropagatesToLinked] = 1
                                AND [rag_b].[CanRead] = 1
                                AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                AND (
                                    [rag_b].[PrincipalType] = N''Public''
                                    OR (
                                        [rag_b].[PrincipalType] = N''Everyone''
                                        AND EXISTS (
                                            SELECT 1
                                            FROM [__mj].[User] AS [eu]
                                            WHERE [eu].[ID] = ''{{UserID}}''
                                              AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                              AND ''{{IsAnonymous}}'' <> ''1''
                                        )
                                    )
                                )
                          )
                      )
                  )
                  OR     (
                      [te].[RecordAccessModel] = N''Catalog''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [ep]
                          INNER JOIN [__mj].[UserRole] AS [ur]
                              ON [ur].[RoleID] = [ep].[RoleID]
                          WHERE [ep].[EntityID] = [te].[ID]
                            AND [ur].[UserID] = ''{{UserID}}''
                            AND [ep].[CanRead] = 1
                            AND ([ep].[Type] IS NULL OR [ep].[Type] <> N''Deny'')
                      )
                      AND NOT EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [epd]
                          INNER JOIN [__mj].[UserRole] AS [urd]
                              ON [urd].[RoleID] = [epd].[RoleID]
                          WHERE [epd].[EntityID] = [te].[ID]
                            AND [urd].[UserID] = ''{{UserID}}''
                            AND [epd].[CanRead] = 1
                            AND [epd].[Type] = N''Deny''
                      )
                  )
              )
        )
    )
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"Issue\".\"SourceEntityID\" IS NOT NULL\n        AND EXISTS (\n            SELECT 1\n            FROM \"__mj\".\"Entity\" AS te\n            WHERE te.\"ID\" = \"Issue\".\"SourceEntityID\"\n              AND (\n                  (\n                      te.\"RecordAccessModel\" = ''RecordGrant''\n                      AND (\n                          EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag\n                              INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                  ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                 AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                              WHERE rag.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag.\"PropagatesToLinked\" = TRUE\n                                AND rag.\"CanRead\" = TRUE\n                                AND uep.\"UserID\" = ''{{UserID}}''\n                                AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                                      ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                      ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                     AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag.\"PropagatesToLinked\" = TRUE\n                                    AND rag.\"CanRead\" = TRUE\n                                    AND uep.\"UserID\" = ''{{UserID}}''\n                                    AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                    AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                    AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                              )\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                                      ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag_b.\"PropagatesToLinked\" = TRUE\n                                    AND rag_b.\"CanRead\" = TRUE\n                                    AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                    AND (\n                                        rag_b.\"PrincipalType\" = ''Public''\n                                        OR (\n                                            rag_b.\"PrincipalType\" = ''Everyone''\n                                            AND EXISTS (\n                                                SELECT 1\n                                                FROM \"__mj\".\"User\" AS eu\n                                                WHERE eu.\"ID\" = ''{{UserID}}''\n                                                  AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                                  AND ''{{IsAnonymous}}'' <> ''1''\n                                            )\n                                        )\n                                    )\n                              )\n                          )\n                          OR EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n                              WHERE rag_b.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag_b.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag_b.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag_b.\"PropagatesToLinked\" = TRUE\n                                AND rag_b.\"CanRead\" = TRUE\n                                AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                AND (\n                                    rag_b.\"PrincipalType\" = ''Public''\n                                    OR (\n                                        rag_b.\"PrincipalType\" = ''Everyone''\n                                        AND EXISTS (\n                                            SELECT 1\n                                            FROM \"__mj\".\"User\" AS eu\n                                            WHERE eu.\"ID\" = ''{{UserID}}''\n                                              AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                              AND ''{{IsAnonymous}}'' <> ''1''\n                                        )\n                                    )\n                                )\n                          )\n                      )\n                  )\n                  OR     (\n                      te.\"RecordAccessModel\" = ''Catalog''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS ep\n                          INNER JOIN \"__mj\".\"UserRole\" AS ur\n                              ON ur.\"RoleID\" = ep.\"RoleID\"\n                          WHERE ep.\"EntityID\" = te.\"ID\"\n                            AND ur.\"UserID\" = ''{{UserID}}''\n                            AND ep.\"CanRead\" = TRUE\n                            AND (ep.\"Type\" IS NULL OR ep.\"Type\" <> ''Deny'')\n                      )\n                      AND NOT EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS epd\n                          INNER JOIN \"__mj\".\"UserRole\" AS urd\n                              ON urd.\"RoleID\" = epd.\"RoleID\"\n                          WHERE epd.\"EntityID\" = te.\"ID\"\n                            AND urd.\"UserID\" = ''{{UserID}}''\n                            AND epd.\"CanRead\" = TRUE\n                            AND epd.\"Type\" = ''Deny''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true,"templateHash":"33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateMarker":"-- @mj-rls-template-hash: 33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateSpec":{"AnchorEntityID":"65E7DAD5-9930-4140-9A38-2184EB0097DA","AnchorPrimaryKeyColumn":"ID","DirectOwnerField":null,"DirectNonAnchoredGuardColumn":null,"VisibilityField":null,"InternalVisibilityValues":[],"LinkTableSchema":"__mj_BizAppsIssues","LinkTableName":"Issue","LinkFKColumn":null,"IsSelfAnchoredLink":true,"SelfAnchorConditionColumn":null,"TargetEntityIDColumn":"SourceEntityID","TargetRecordIDColumn":"SourceRecordID","TargetRecordUUIDColumn":"SourceRecordUUID","UseContainmentOnAnchor":false,"CoreSchema":"__mj","LegacyRowFilterTargets":[]}}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'UI: Accessible Issues',
        [Description] = N'Native RecordAccessGrant + polymorphic SourceEntityID/SourceRecordUUID read access for Issues.',
        [FilterText] = N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [Issue].[SourceEntityID] IS NOT NULL
        AND EXISTS (
            SELECT 1
            FROM [__mj].[Entity] AS [te]
            WHERE [te].[ID] = [Issue].[SourceEntityID]
              AND (
                  (
                      [te].[RecordAccessModel] = N''RecordGrant''
                      AND (
                          EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag]
                              INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                  ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                 AND [uep].[PrincipalID] = [rag].[PrincipalID]
                              WHERE [rag].[EntityID] = [te].[ID]
                                AND (
                                    ([Issue].[SourceRecordUUID] IS NOT NULL AND [rag].[RecordUUID] = [Issue].[SourceRecordUUID])
                                    OR ([Issue].[SourceRecordUUID] IS NULL AND [rag].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) END))
                                )
                                AND [rag].[PropagatesToLinked] = 1
                                AND [rag].[CanRead] = 1
                                AND [uep].[UserID] = ''{{UserID}}''
                                AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Issue].[SourceRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag]
                                      ON [rag].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                                      ON [uep].[PrincipalType] = [rag].[PrincipalType]
                                     AND [uep].[PrincipalID] = [rag].[PrincipalID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Issue].[SourceRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag].[PropagatesToLinked] = 1
                                    AND [rag].[CanRead] = 1
                                    AND [uep].[UserID] = ''{{UserID}}''
                                    AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
                                    AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
                                    AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
                              )
                          )
                          OR (
                              [te].[HasContainmentClosure] = 1
                              AND [Issue].[SourceRecordUUID] IS NOT NULL
                              AND EXISTS (
                                  SELECT 1
                                  FROM [__mj].[RecordHierarchyClosure] AS [rhc_p]
                                  INNER JOIN [__mj].[RecordAccessGrant] AS [rag_b]
                                      ON [rag_b].[EntityID] = [rhc_p].[EntityID]
                                     AND [rag_b].[RecordUUID] = [rhc_p].[AncestorUUID]
                                  WHERE [rhc_p].[EntityID] = [te].[ID]
                                    AND [rhc_p].[InheritanceScope] = N''Containment''
                                    AND [rhc_p].[DescendantUUID] = [Issue].[SourceRecordUUID]
                                    AND [rhc_p].[Depth] > 0
                                    AND [rag_b].[PropagatesToLinked] = 1
                                    AND [rag_b].[CanRead] = 1
                                    AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                    AND (
                                        [rag_b].[PrincipalType] = N''Public''
                                        OR (
                                            [rag_b].[PrincipalType] = N''Everyone''
                                            AND EXISTS (
                                                SELECT 1
                                                FROM [__mj].[User] AS [eu]
                                                WHERE [eu].[ID] = ''{{UserID}}''
                                                  AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                                  AND ''{{IsAnonymous}}'' <> ''1''
                                            )
                                        )
                                    )
                              )
                          )
                          OR EXISTS (
                              SELECT 1
                              FROM [__mj].[RecordAccessGrant] AS [rag_b]
                              WHERE [rag_b].[EntityID] = [te].[ID]
                                AND (
                                    ([Issue].[SourceRecordUUID] IS NOT NULL AND [rag_b].[RecordUUID] = [Issue].[SourceRecordUUID])
                                    OR ([Issue].[SourceRecordUUID] IS NULL AND [rag_b].[RecordKey] = (CASE WHEN LEN(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) = 39 AND UPPER(LEFT(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 3)) = N''ID|'' AND TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)) IS NOT NULL THEN LOWER(CONVERT(NVARCHAR(36), TRY_CONVERT(UNIQUEIDENTIFIER, SUBSTRING(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])), 4, 36)))) WHEN DATALENGTH(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) <= 350 THEN CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) WHEN LEN(LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) > 350 AND PATINDEX(N''%['' + NCHAR(128) + N''-'' + NCHAR(65535) + N'']%'', LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))) COLLATE Latin1_General_100_BIN2) = 0 THEN CONVERT(NVARCHAR(350), N''sha256:'' + LOWER(CONVERT(NVARCHAR(64), HASHBYTES(''SHA2_256'', CONVERT(VARCHAR(MAX), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID]))))), 2))) ELSE CONVERT(NVARCHAR(350), LOWER(TRIM(N'' '' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), [Issue].[SourceRecordID])))) END))
                                )
                                AND [rag_b].[PropagatesToLinked] = 1
                                AND [rag_b].[CanRead] = 1
                                AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
                                AND (
                                    [rag_b].[PrincipalType] = N''Public''
                                    OR (
                                        [rag_b].[PrincipalType] = N''Everyone''
                                        AND EXISTS (
                                            SELECT 1
                                            FROM [__mj].[User] AS [eu]
                                            WHERE [eu].[ID] = ''{{UserID}}''
                                              AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                                              AND ''{{IsAnonymous}}'' <> ''1''
                                        )
                                    )
                                )
                          )
                      )
                  )
                  OR     (
                      [te].[RecordAccessModel] = N''Catalog''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [ep]
                          INNER JOIN [__mj].[UserRole] AS [ur]
                              ON [ur].[RoleID] = [ep].[RoleID]
                          WHERE [ep].[EntityID] = [te].[ID]
                            AND [ur].[UserID] = ''{{UserID}}''
                            AND [ep].[CanRead] = 1
                            AND ([ep].[Type] IS NULL OR [ep].[Type] <> N''Deny'')
                      )
                      AND NOT EXISTS (
                          SELECT 1
                          FROM [__mj].[EntityPermission] AS [epd]
                          INNER JOIN [__mj].[UserRole] AS [urd]
                              ON [urd].[RoleID] = [epd].[RoleID]
                          WHERE [epd].[EntityID] = [te].[ID]
                            AND [urd].[UserID] = ''{{UserID}}''
                            AND [epd].[CanRead] = 1
                            AND [epd].[Type] = N''Deny''
                      )
                  )
              )
        )
    )
)',
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"Issue\".\"SourceEntityID\" IS NOT NULL\n        AND EXISTS (\n            SELECT 1\n            FROM \"__mj\".\"Entity\" AS te\n            WHERE te.\"ID\" = \"Issue\".\"SourceEntityID\"\n              AND (\n                  (\n                      te.\"RecordAccessModel\" = ''RecordGrant''\n                      AND (\n                          EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag\n                              INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                  ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                 AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                              WHERE rag.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag.\"PropagatesToLinked\" = TRUE\n                                AND rag.\"CanRead\" = TRUE\n                                AND uep.\"UserID\" = ''{{UserID}}''\n                                AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                                      ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                      ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                     AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag.\"PropagatesToLinked\" = TRUE\n                                    AND rag.\"CanRead\" = TRUE\n                                    AND uep.\"UserID\" = ''{{UserID}}''\n                                    AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                    AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                    AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                              )\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                                      ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag_b.\"PropagatesToLinked\" = TRUE\n                                    AND rag_b.\"CanRead\" = TRUE\n                                    AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                    AND (\n                                        rag_b.\"PrincipalType\" = ''Public''\n                                        OR (\n                                            rag_b.\"PrincipalType\" = ''Everyone''\n                                            AND EXISTS (\n                                                SELECT 1\n                                                FROM \"__mj\".\"User\" AS eu\n                                                WHERE eu.\"ID\" = ''{{UserID}}''\n                                                  AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                                  AND ''{{IsAnonymous}}'' <> ''1''\n                                            )\n                                        )\n                                    )\n                              )\n                          )\n                          OR EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n                              WHERE rag_b.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag_b.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag_b.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag_b.\"PropagatesToLinked\" = TRUE\n                                AND rag_b.\"CanRead\" = TRUE\n                                AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                AND (\n                                    rag_b.\"PrincipalType\" = ''Public''\n                                    OR (\n                                        rag_b.\"PrincipalType\" = ''Everyone''\n                                        AND EXISTS (\n                                            SELECT 1\n                                            FROM \"__mj\".\"User\" AS eu\n                                            WHERE eu.\"ID\" = ''{{UserID}}''\n                                              AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                              AND ''{{IsAnonymous}}'' <> ''1''\n                                        )\n                                    )\n                                )\n                          )\n                      )\n                  )\n                  OR     (\n                      te.\"RecordAccessModel\" = ''Catalog''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS ep\n                          INNER JOIN \"__mj\".\"UserRole\" AS ur\n                              ON ur.\"RoleID\" = ep.\"RoleID\"\n                          WHERE ep.\"EntityID\" = te.\"ID\"\n                            AND ur.\"UserID\" = ''{{UserID}}''\n                            AND ep.\"CanRead\" = TRUE\n                            AND (ep.\"Type\" IS NULL OR ep.\"Type\" <> ''Deny'')\n                      )\n                      AND NOT EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS epd\n                          INNER JOIN \"__mj\".\"UserRole\" AS urd\n                              ON urd.\"RoleID\" = epd.\"RoleID\"\n                          WHERE epd.\"EntityID\" = te.\"ID\"\n                            AND urd.\"UserID\" = ''{{UserID}}''\n                            AND epd.\"CanRead\" = TRUE\n                            AND epd.\"Type\" = ''Deny''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true,"templateHash":"33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateMarker":"-- @mj-rls-template-hash: 33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateSpec":{"AnchorEntityID":"65E7DAD5-9930-4140-9A38-2184EB0097DA","AnchorPrimaryKeyColumn":"ID","DirectOwnerField":null,"DirectNonAnchoredGuardColumn":null,"VisibilityField":null,"InternalVisibilityValues":[],"LinkTableSchema":"__mj_BizAppsIssues","LinkTableName":"Issue","LinkFKColumn":null,"IsSelfAnchoredLink":true,"SelfAnchorConditionColumn":null,"TargetEntityIDColumn":"SourceEntityID","TargetRecordIDColumn":"SourceRecordID","TargetRecordUUIDColumn":"SourceRecordUUID","UseContainmentOnAnchor":false,"CoreSchema":"__mj","LegacyRowFilterTargets":[]}}}'
    WHERE [ID] = 'AE849BDC-C04A-44C7-B75D-8EE16AEA397E' OR [Name] = N'UI: Accessible Issues';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'A5BA7882-8171-47CE-84C0-D04381669EFE' OR [Name] = N'UI: Writable Issues')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('A5BA7882-8171-47CE-84C0-D04381669EFE', N'UI: Writable Issues', N'Native RecordAccessGrant update access for Issues (creator, reporter, assignee, or shared).', N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanUpdate] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanUpdate] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'UI: Writable Issues',
        [Description] = N'Native RecordAccessGrant update access for Issues (creator, reporter, assignee, or shared).',
        [FilterText] = N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanUpdate] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanUpdate] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
)',
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = 'A5BA7882-8171-47CE-84C0-D04381669EFE' OR [Name] = N'UI: Writable Issues';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = 'AFBDB075-3BD5-4E86-8F55-0D37E522BDAC' OR [Name] = N'UI: Accessible Issue Comments')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('AFBDB075-3BD5-4E86-8F55-0D37E522BDAC', N'UI: Accessible Issue Comments', N'Native RecordAccessGrant read access for Issue Comments (author or parent Issue grant).', N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'UI: Accessible Issue Comments',
        [Description] = N'Native RecordAccessGrant read access for Issue Comments (author or parent Issue grant).',
        [FilterText] = N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanRead] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanRead] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanRead] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanRead] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)',
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = 'AFBDB075-3BD5-4E86-8F55-0D37E522BDAC' OR [Name] = N'UI: Accessible Issue Comments';
END;
GO

IF NOT EXISTS (SELECT 1 FROM [${mjSchema}].[RowLevelSecurityFilter] WHERE [ID] = '2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B' OR [Name] = N'UI: Writable Issue Comments')
BEGIN
    INSERT INTO [${mjSchema}].[RowLevelSecurityFilter] ([ID], [Name], [Description], [FilterText], [PlatformVariants])
    VALUES ('2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B', N'UI: Writable Issue Comments', N'Native RecordAccessGrant update access for Issue Comments.', N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanUpdate] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanUpdate] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanUpdate] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanUpdate] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)', N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanUpdate\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanUpdate\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
END
ELSE
BEGIN
    UPDATE [${mjSchema}].[RowLevelSecurityFilter]
    SET [Name] = N'UI: Writable Issue Comments',
        [Description] = N'Native RecordAccessGrant update access for Issue Comments.',
        [FilterText] = N'(
    [ID] IN (
        SELECT [rag].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag]
        INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
            ON [uep].[PrincipalType] = [rag].[PrincipalType]
           AND [uep].[PrincipalID] = [rag].[PrincipalID]
        WHERE [rag].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag].[RecordUUID] IS NOT NULL
          AND [uep].[UserID] = ''{{UserID}}''
          AND [rag].[CanUpdate] = 1
          AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
          AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
          AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
    )
    OR     [ID] IN (
        SELECT [rag_b].[RecordUUID]
        FROM [__mj].[RecordAccessGrant] AS [rag_b]
        WHERE [rag_b].[EntityID] = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''
          AND [rag_b].[RecordUUID] IS NOT NULL
          AND [rag_b].[CanUpdate] = 1
          AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
          AND (
              [rag_b].[PrincipalType] = N''Public''
              OR (
                  [rag_b].[PrincipalType] = N''Everyone''
                  AND EXISTS (
                      SELECT 1
                      FROM [__mj].[User] AS [eu]
                      WHERE [eu].[ID] = ''{{UserID}}''
                        AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                        AND ''{{IsAnonymous}}'' <> ''1''
                  )
              )
          )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag]
            INNER JOIN [__mj].[vwUserEffectivePrincipals] AS [uep]
                ON [uep].[PrincipalType] = [rag].[PrincipalType]
               AND [uep].[PrincipalID] = [rag].[PrincipalID]
            WHERE [rag].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag].[RecordUUID] IS NOT NULL
              AND [uep].[UserID] = ''{{UserID}}''
              AND [rag].[CanUpdate] = 1
              AND [uep].[MaxVisibilityTier] <= [rag].[MaxVisibilityTier]
              AND ([rag].[InheritUpHierarchy] = 1 OR [uep].[ViaHierarchy] = 0)
              AND ([rag].[ExpiresAt] IS NULL OR [rag].[ExpiresAt] > GETUTCDATE())
        )
    )
    OR     (
        [IssueID] IS NOT NULL
        AND     [IssueID] IN (
            SELECT [rag_b].[RecordUUID]
            FROM [__mj].[RecordAccessGrant] AS [rag_b]
            WHERE [rag_b].[EntityID] = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''
              AND [rag_b].[RecordUUID] IS NOT NULL
              AND [rag_b].[CanUpdate] = 1
              AND ([rag_b].[ExpiresAt] IS NULL OR [rag_b].[ExpiresAt] > GETUTCDATE())
              AND (
                  [rag_b].[PrincipalType] = N''Public''
                  OR (
                      [rag_b].[PrincipalType] = N''Everyone''
                      AND EXISTS (
                          SELECT 1
                          FROM [__mj].[User] AS [eu]
                          WHERE [eu].[ID] = ''{{UserID}}''
                            AND [eu].[ID] <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''
                            AND ''{{IsAnonymous}}'' <> ''1''
                      )
                  )
              )
        )
    )
)',
        [PlatformVariants] = N'{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanUpdate\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanUpdate\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
    WHERE [ID] = '2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B' OR [Name] = N'UI: Writable Issue Comments';
END;
GO


-- 4. Dual-DB Projection & Closure Triggers

GRANT SELECT ON [${flyway:defaultSchema}].[Issue] TO [mj_rls_trigger_exec];
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgIssue_ProjectEntityAccessPolicy]
ON [${flyway:defaultSchema}].[Issue]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
-- @mj-rls-policy-hash: 3e9c9fb4f712d373a05fed07d7971a3a3d31fff7e7b74d54d8c081ca148007b9
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        IF NOT (UPDATE([AssigneeEntityID]) OR UPDATE([AssigneeRecordID]) OR UPDATE([CreatedByPersonID]) OR UPDATE([ID]) OR UPDATE([ReporterPersonID]))
            RETURN;
    END;

    DECLARE @AffectedKeys TABLE (SourceKey NVARCHAR(250) NOT NULL PRIMARY KEY);

    INSERT INTO @AffectedKeys (SourceKey)
    SELECT DISTINCT LOWER(CONVERT(NVARCHAR(36), src.[ID]))
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE rag
    FROM [${mjSchema}].[RecordAccessGrant] AS rag
    INNER JOIN @AffectedKeys AS ak
        ON rag.[SourceRecordKey] = ak.SourceKey
    WHERE rag.[SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
      AND rag.[SourceKind] IN (N'Owner');

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            u.[EntityID],
            u.[RecordUUID],
            u.[RecordKey],
            u.[PrincipalType],
            u.[PrincipalID],
            CAST(MAX(CAST(u.[CanRead] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanUpdate] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanDelete] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanShare] AS TINYINT)) AS BIT),
            CAST(MAX(u.[MaxVisibilityTier]) AS TINYINT),
            CAST(MAX(CAST(u.[InheritUpHierarchy] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[PropagatesToLinked] AS TINYINT)) AS BIT),
            u.[SourceKind],
            u.[SourceEntityID],
            u.[SourceRecordKey],
            MAX(u.[ExpiresAt])
        FROM (
            SELECT
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'Person' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, i.[CreatedByPersonID]) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(1 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(1 AS TINYINT) AS [MaxVisibilityTier],
                CAST(1 AS BIT) AS [InheritUpHierarchy],
                CAST(1 AS BIT) AS [PropagatesToLinked],
                CAST(N'Owner' AS NVARCHAR(30)) AS [SourceKind],
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, i.[CreatedByPersonID]) IS NOT NULL
            UNION ALL
            SELECT
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'Person' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, i.[ReporterPersonID]) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(1 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(1 AS TINYINT) AS [MaxVisibilityTier],
                CAST(1 AS BIT) AS [InheritUpHierarchy],
                CAST(1 AS BIT) AS [PropagatesToLinked],
                CAST(N'Owner' AS NVARCHAR(30)) AS [SourceKind],
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, i.[ReporterPersonID]) IS NOT NULL
            UNION ALL
            SELECT
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'User' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[AssigneeRecordID]))) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(1 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(1 AS TINYINT) AS [MaxVisibilityTier],
                CAST(1 AS BIT) AS [InheritUpHierarchy],
                CAST(1 AS BIT) AS [PropagatesToLinked],
                CAST(N'Owner' AS NVARCHAR(30)) AS [SourceKind],
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[AssigneeRecordID]))) IS NOT NULL
  AND (i.[AssigneeEntityID] = N'E1238F34-2837-EF11-86D4-6045BDEE16E6')
            UNION ALL
            SELECT
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'Employee' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[AssigneeRecordID]))) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(1 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(1 AS TINYINT) AS [MaxVisibilityTier],
                CAST(1 AS BIT) AS [InheritUpHierarchy],
                CAST(1 AS BIT) AS [PropagatesToLinked],
                CAST(N'Owner' AS NVARCHAR(30)) AS [SourceKind],
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[AssigneeRecordID]))) IS NOT NULL
  AND (i.[AssigneeEntityID] = N'D5238F34-2837-EF11-86D4-6045BDEE16E6')
            UNION ALL
            SELECT
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'Person' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[AssigneeRecordID]))) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(1 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(1 AS TINYINT) AS [MaxVisibilityTier],
                CAST(1 AS BIT) AS [InheritUpHierarchy],
                CAST(1 AS BIT) AS [PropagatesToLinked],
                CAST(N'Owner' AS NVARCHAR(30)) AS [SourceKind],
                CAST('65E7DAD5-9930-4140-9A38-2184EB0097DA' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, TRIM(N' ' + NCHAR(9) + NCHAR(10) + NCHAR(11) + NCHAR(12) + NCHAR(13) + NCHAR(160) FROM CONVERT(NVARCHAR(MAX), i.[AssigneeRecordID]))) IS NOT NULL
  AND (i.[AssigneeEntityID] = N'7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F')
        ) AS u
        GROUP BY u.[EntityID], u.[RecordUUID], u.[RecordKey], u.[PrincipalType], u.[PrincipalID], u.[SourceKind], u.[SourceEntityID], u.[SourceRecordKey];
    END;
END;
GO

GRANT SELECT ON [${flyway:defaultSchema}].[IssueComment] TO [mj_rls_trigger_exec];
GO
SET ANSI_NULLS ON;
GO
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER TRIGGER [${flyway:defaultSchema}].[trgIssueComment_ProjectEntityAccessPolicy]
ON [${flyway:defaultSchema}].[IssueComment]
WITH EXECUTE AS N'mj_rls_trigger_exec'
AFTER INSERT, UPDATE, DELETE
AS
-- @mj-rls-policy-hash: 4451c54d253b0a4452a17cb7ae829ae3fb50e48c8a54bca6dfc95968fa5008e4
BEGIN
    SET NOCOUNT ON;

    IF NOT EXISTS (SELECT 1 FROM inserted) AND NOT EXISTS (SELECT 1 FROM deleted)
        RETURN;

    IF EXISTS (SELECT 1 FROM inserted) AND EXISTS (SELECT 1 FROM deleted)
    BEGIN
        IF NOT (UPDATE([AuthorPersonID]) OR UPDATE([ID]) OR UPDATE([Source]))
            RETURN;
    END;

    DECLARE @AffectedKeys TABLE (SourceKey NVARCHAR(250) NOT NULL PRIMARY KEY);

    INSERT INTO @AffectedKeys (SourceKey)
    SELECT DISTINCT LOWER(CONVERT(NVARCHAR(36), src.[ID]))
    FROM (
        SELECT [ID] FROM deleted
        UNION ALL
        SELECT [ID] FROM inserted
    ) AS src;

    DELETE rag
    FROM [${mjSchema}].[RecordAccessGrant] AS rag
    INNER JOIN @AffectedKeys AS ak
        ON rag.[SourceRecordKey] = ak.SourceKey
    WHERE rag.[SourceEntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'
      AND rag.[SourceKind] IN (N'Owner');

    IF EXISTS (SELECT 1 FROM inserted)
    BEGIN
        INSERT INTO [${mjSchema}].[RecordAccessGrant]
            ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
             [CanRead], [CanUpdate], [CanDelete], [CanShare],
             [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
             [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
        SELECT
            u.[EntityID],
            u.[RecordUUID],
            u.[RecordKey],
            u.[PrincipalType],
            u.[PrincipalID],
            CAST(MAX(CAST(u.[CanRead] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanUpdate] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanDelete] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[CanShare] AS TINYINT)) AS BIT),
            CAST(MAX(u.[MaxVisibilityTier]) AS TINYINT),
            CAST(MAX(CAST(u.[InheritUpHierarchy] AS TINYINT)) AS BIT),
            CAST(MAX(CAST(u.[PropagatesToLinked] AS TINYINT)) AS BIT),
            u.[SourceKind],
            u.[SourceEntityID],
            u.[SourceRecordKey],
            MAX(u.[ExpiresAt])
        FROM (
            SELECT
                CAST('7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AS UNIQUEIDENTIFIER) AS [EntityID],
                i.[ID] AS [RecordUUID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [RecordKey],
                CAST(N'Person' AS NVARCHAR(50)) AS [PrincipalType],
                TRY_CONVERT(UNIQUEIDENTIFIER, i.[AuthorPersonID]) AS [PrincipalID],
                CAST(1 AS BIT) AS [CanRead],
                CAST(1 AS BIT) AS [CanUpdate],
                CAST(0 AS BIT) AS [CanDelete],
                CAST(0 AS BIT) AS [CanShare],
                CAST(CASE i.[Source] WHEN N'email' THEN 2 WHEN N'external' THEN 2 WHEN N'internal' THEN 1 ELSE 1 END AS TINYINT) AS [MaxVisibilityTier],
                CAST(1 AS BIT) AS [InheritUpHierarchy],
                CAST(1 AS BIT) AS [PropagatesToLinked],
                CAST(N'Owner' AS NVARCHAR(30)) AS [SourceKind],
                CAST('7124A46D-EA35-4C8B-BBBB-F19287ED0F9B' AS UNIQUEIDENTIFIER) AS [SourceEntityID],
                LOWER(CONVERT(NVARCHAR(36), i.[ID])) AS [SourceRecordKey],
                CAST(NULL AS DATETIMEOFFSET(7)) AS [ExpiresAt]
            FROM inserted AS i
            WHERE i.[ID] IS NOT NULL
  AND DATALENGTH(LOWER(CONVERT(NVARCHAR(36), i.[ID]))) > 0
  AND TRY_CONVERT(UNIQUEIDENTIFIER, i.[AuthorPersonID]) IS NOT NULL
        ) AS u
        GROUP BY u.[EntityID], u.[RecordUUID], u.[RecordKey], u.[PrincipalType], u.[PrincipalID], u.[SourceKind], u.[SourceEntityID], u.[SourceRecordKey];
    END;
END;
GO


-- 5. Atomic Backfill, Permission Binding & Fail-Closed RecordAccessModel Flip

BEGIN TRANSACTION;

-- Backfill policy: Issues: CreatedByPerson Owner
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'Person',
    s.[CreatedByPersonID],
    1, 1, 0, 0,
    CAST(1 AS TINYINT),
    1, 1,
    N'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    LOWER(CONVERT(NVARCHAR(250), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Issue] AS s
WHERE s.[ID] IS NOT NULL
  AND s.[CreatedByPersonID] IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
      WHERE ex.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[RecordKey] = LOWER(CONVERT(NVARCHAR(36), s.[ID]))
        AND ex.[PrincipalType] = N'Person'
        AND ex.[PrincipalID] = s.[CreatedByPersonID]
        AND ex.[SourceKind] = N'Owner'
        AND ex.[SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), s.[ID]))
  );

-- Backfill policy: Issues: ReporterPerson Owner
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'Person',
    s.[ReporterPersonID],
    1, 1, 0, 0,
    CAST(1 AS TINYINT),
    1, 1,
    N'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    LOWER(CONVERT(NVARCHAR(250), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Issue] AS s
WHERE s.[ID] IS NOT NULL
  AND s.[ReporterPersonID] IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
      WHERE ex.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[RecordKey] = LOWER(CONVERT(NVARCHAR(36), s.[ID]))
        AND ex.[PrincipalType] = N'Person'
        AND ex.[PrincipalID] = s.[ReporterPersonID]
        AND ex.[SourceKind] = N'Owner'
        AND ex.[SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), s.[ID]))
  );

-- Backfill policy: Issues: Assignee User
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'User',
    TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END),
    1, 1, 0, 0,
    CAST(1 AS TINYINT),
    1, 1,
    N'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    LOWER(CONVERT(NVARCHAR(250), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Issue] AS s
WHERE s.[ID] IS NOT NULL
  AND TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END) IS NOT NULL
  AND s.[AssigneeEntityID] = N'E1238F34-2837-EF11-86D4-6045BDEE16E6'
  AND NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
      WHERE ex.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[RecordKey] = LOWER(CONVERT(NVARCHAR(36), s.[ID]))
        AND ex.[PrincipalType] = N'User'
        AND ex.[PrincipalID] = TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END)
        AND ex.[SourceKind] = N'Owner'
        AND ex.[SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), s.[ID]))
  );

-- Backfill policy: Issues: Assignee Employee
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'Employee',
    TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END),
    1, 1, 0, 0,
    CAST(1 AS TINYINT),
    1, 1,
    N'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    LOWER(CONVERT(NVARCHAR(250), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Issue] AS s
WHERE s.[ID] IS NOT NULL
  AND TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END) IS NOT NULL
  AND s.[AssigneeEntityID] = N'D5238F34-2837-EF11-86D4-6045BDEE16E6'
  AND NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
      WHERE ex.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[RecordKey] = LOWER(CONVERT(NVARCHAR(36), s.[ID]))
        AND ex.[PrincipalType] = N'Employee'
        AND ex.[PrincipalID] = TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END)
        AND ex.[SourceKind] = N'Owner'
        AND ex.[SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), s.[ID]))
  );

-- Backfill policy: Issues: Assignee Person
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'Person',
    TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END),
    1, 1, 0, 0,
    CAST(1 AS TINYINT),
    1, 1,
    N'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA',
    LOWER(CONVERT(NVARCHAR(250), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[Issue] AS s
WHERE s.[ID] IS NOT NULL
  AND TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END) IS NOT NULL
  AND s.[AssigneeEntityID] = N'7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F'
  AND NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
      WHERE ex.[EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[RecordKey] = LOWER(CONVERT(NVARCHAR(36), s.[ID]))
        AND ex.[PrincipalType] = N'Person'
        AND ex.[PrincipalID] = TRY_CONVERT(UNIQUEIDENTIFIER, CASE WHEN s.[AssigneeRecordID] LIKE N'ID|%' THEN SUBSTRING(s.[AssigneeRecordID], 4, 36) ELSE s.[AssigneeRecordID] END)
        AND ex.[SourceKind] = N'Owner'
        AND ex.[SourceEntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
        AND ex.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), s.[ID]))
  );

-- Backfill policy: IssueComments: Author Person
INSERT INTO [${mjSchema}].[RecordAccessGrant]
    ([EntityID], [RecordUUID], [RecordKey], [PrincipalType], [PrincipalID],
     [CanRead], [CanUpdate], [CanDelete], [CanShare],
     [MaxVisibilityTier], [InheritUpHierarchy], [PropagatesToLinked],
     [SourceKind], [SourceEntityID], [SourceRecordKey], [ExpiresAt])
SELECT
    '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B',
    s.[ID],
    LOWER(CONVERT(NVARCHAR(36), s.[ID])),
    N'Person',
    s.[AuthorPersonID],
    1, 1, 0, 0,
    CAST(CASE s.[Source] WHEN N'email' THEN 2 WHEN N'external' THEN 2 WHEN N'internal' THEN 1 ELSE 1 END AS TINYINT),
    1, 1,
    N'Owner',
    '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B',
    LOWER(CONVERT(NVARCHAR(250), s.[ID])),
    NULL
FROM [${flyway:defaultSchema}].[IssueComment] AS s
WHERE s.[ID] IS NOT NULL
  AND s.[AuthorPersonID] IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM [${mjSchema}].[RecordAccessGrant] AS ex
      WHERE ex.[EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'
        AND ex.[RecordKey] = LOWER(CONVERT(NVARCHAR(36), s.[ID]))
        AND ex.[PrincipalType] = N'Person'
        AND ex.[PrincipalID] = s.[AuthorPersonID]
        AND ex.[SourceKind] = N'Owner'
        AND ex.[SourceEntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'
        AND ex.[SourceRecordKey] = LOWER(CONVERT(NVARCHAR(250), s.[ID]))
  );

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = 'AE849BDC-C04A-44C7-B75D-8EE16AEA397E', [UpdateRLSFilterID] = 'A5BA7882-8171-47CE-84C0-D04381669EFE'
WHERE [EntityID] = '65E7DAD5-9930-4140-9A38-2184EB0097DA'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[EntityPermission]
SET [ReadRLSFilterID] = 'AFBDB075-3BD5-4E86-8F55-0D37E522BDAC', [UpdateRLSFilterID] = '2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B'
WHERE [EntityID] = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'
  AND [RoleID] = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'
  AND ([Type] IS NULL OR [Type] = N'Allow');

UPDATE [${mjSchema}].[Entity]
SET [RecordAccessModel] = N'RecordGrant'
WHERE [ID] IN ('65E7DAD5-9930-4140-9A38-2184EB0097DA', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B');

COMMIT TRANSACTION;
GO
