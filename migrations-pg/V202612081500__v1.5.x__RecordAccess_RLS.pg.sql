-- =============================================================================

-- Record Access & Hierarchy RLS Framework — Slice 7B (bizapps-issues) [PostgreSQL]

-- =============================================================================

-- Dual-DB PostgreSQL parity migration matching migrations/V202612081500__v1.5.x__RecordAccess_RLS.sql

-- =============================================================================


-- 1. Stored generated RecordUUID columns & partial indexes

DO $mj_col$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = '${flyway:defaultSchema}'
          AND table_name = 'Issue'
          AND column_name = 'AssigneeRecordUUID'
    ) THEN
        ALTER TABLE "${flyway:defaultSchema}"."Issue"
            ADD COLUMN "AssigneeRecordUUID" uuid GENERATED ALWAYS AS (
                CASE
                    WHEN "AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        THEN substring("AssigneeRecordID" FROM 4 FOR 36)::uuid
                    WHEN "AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        THEN "AssigneeRecordID"::uuid
                    ELSE NULL
                END
            ) STORED;
    END IF;
END $mj_col$;

CREATE INDEX IF NOT EXISTS "IDX_Issue_AssigneeEntityID_AssigneeRecordUUID"
    ON "${flyway:defaultSchema}"."Issue" ("AssigneeEntityID", "AssigneeRecordUUID")
    WHERE "AssigneeRecordUUID" IS NOT NULL;

DO $mj_col$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = '${flyway:defaultSchema}'
          AND table_name = 'Issue'
          AND column_name = 'SourceRecordUUID'
    ) THEN
        ALTER TABLE "${flyway:defaultSchema}"."Issue"
            ADD COLUMN "SourceRecordUUID" uuid GENERATED ALWAYS AS (
                CASE
                    WHEN "SourceRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        THEN substring("SourceRecordID" FROM 4 FOR 36)::uuid
                    WHEN "SourceRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
                        THEN "SourceRecordID"::uuid
                    ELSE NULL
                END
            ) STORED;
    END IF;
END $mj_col$;

CREATE INDEX IF NOT EXISTS "IDX_Issue_SourceEntityID_SourceRecordUUID"
    ON "${flyway:defaultSchema}"."Issue" ("SourceEntityID", "SourceRecordUUID")
    WHERE "SourceRecordUUID" IS NOT NULL;


-- 2. Declarative EntityAccessPolicy metadata

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '67A3A1DE-677C-49FE-9CF1-4EF38B27FD7B'::uuid, '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid, 'Issues: CreatedByPerson Owner', 'Grants the issue creator (Person) and reporting-chain managers Read/Update access and linked attachment propagation.', 'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    'ID', 'Person', 'CreatedByPersonID',
    NULL, NULL, 1,
    TRUE, TRUE, TRUE, TRUE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '6BCEFF5D-171A-4A75-8B67-64F15C210416'::uuid, '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid, 'Issues: ReporterPerson Owner', 'Grants the issue reporter (Person) and reporting-chain managers Read/Update access.', 'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    'ID', 'Person', 'ReporterPersonID',
    NULL, NULL, 1,
    TRUE, TRUE, TRUE, TRUE, FALSE, FALSE,
    NULL, NULL, TRUE, 20
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '7FACAD8F-8385-44F9-B15E-1EF02FE3C909'::uuid, '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid, 'Issues: Assignee User', 'Grants the polymorphic MJ: Users assignee and reporting-chain managers Read/Update access.', 'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    'ID', 'User', 'AssigneeRecordID',
    NULL, NULL, 1,
    TRUE, TRUE, TRUE, TRUE, FALSE, FALSE,
    NULL, '[{"Field":"AssigneeEntityID","Op":"=","Values":["E1238F34-2837-EF11-86D4-6045BDEE16E6"]}]', TRUE, 30
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '3C09F964-33A0-4ECC-861C-CD8E3348635C'::uuid, '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid, 'Issues: Assignee Employee', 'Grants the polymorphic MJ: Employees assignee and reporting-chain managers Read/Update access.', 'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    'ID', 'Employee', 'AssigneeRecordID',
    NULL, NULL, 1,
    TRUE, TRUE, TRUE, TRUE, FALSE, FALSE,
    NULL, '[{"Field":"AssigneeEntityID","Op":"=","Values":["D5238F34-2837-EF11-86D4-6045BDEE16E6"]}]', TRUE, 40
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '0ECF9FCE-C3B4-4A11-A4E5-F051EC460650'::uuid, '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid, 'Issues: Assignee Person', 'Grants the polymorphic MJ_BizApps_Common: People assignee and reporting-chain managers Read/Update access.', 'Owner', '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    'ID', 'Person', 'AssigneeRecordID',
    NULL, NULL, 1,
    TRUE, TRUE, TRUE, TRUE, FALSE, FALSE,
    NULL, '[{"Field":"AssigneeEntityID","Op":"=","Values":["7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F"]}]', TRUE, 50
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    '8F42D10D-8086-441E-8CA3-BFF119F46701'::uuid, '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid, 'IssueComments: Author Person', 'Grants the comment author (Person) Read/Update access with Source-derived visibility tiers.', 'Owner', '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid,
    'ID', 'Person', 'AuthorPersonID',
    'Source', '{"email":2,"external":2,"internal":1}', 1,
    TRUE, TRUE, TRUE, TRUE, FALSE, FALSE,
    NULL, NULL, TRUE, 10
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";

INSERT INTO "${mjSchema}"."EntityAccessPolicy" (
    "ID", "EntityID", "Name", "Description", "PolicyKind", "SourceEntityID",
    "TargetRecordField", "PrincipalSourceType", "PrincipalIDField",
    "VisibilityField", "VisibilityTierMapJSON", "DefaultMaxVisibilityTier",
    "InheritUpHierarchy", "PropagatesToLinked", "CanRead", "CanUpdate", "CanDelete", "CanShare",
    "ParentEntityField", "ConditionRulesJSON", "IsActive", "Sequence"
) VALUES (
    'F255CB03-6E27-4D27-AEB7-D7C3FB104182'::uuid, '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid, 'IssueComments: Parent Issue Inherit', 'Inherits Read and Update grants from the parent Issue via IssueID.', 'ParentInherit', '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    'ID', NULL, NULL,
    NULL, NULL, 1,
    FALSE, TRUE, TRUE, TRUE, FALSE, FALSE,
    'IssueID', NULL, TRUE, 20
)
ON CONFLICT ("EntityID", "Name") DO UPDATE SET
    "Description" = EXCLUDED."Description",
    "PolicyKind" = EXCLUDED."PolicyKind",
    "SourceEntityID" = EXCLUDED."SourceEntityID",
    "TargetRecordField" = EXCLUDED."TargetRecordField",
    "PrincipalSourceType" = EXCLUDED."PrincipalSourceType",
    "PrincipalIDField" = EXCLUDED."PrincipalIDField",
    "VisibilityField" = EXCLUDED."VisibilityField",
    "VisibilityTierMapJSON" = EXCLUDED."VisibilityTierMapJSON",
    "DefaultMaxVisibilityTier" = EXCLUDED."DefaultMaxVisibilityTier",
    "InheritUpHierarchy" = EXCLUDED."InheritUpHierarchy",
    "PropagatesToLinked" = EXCLUDED."PropagatesToLinked",
    "CanRead" = EXCLUDED."CanRead",
    "CanUpdate" = EXCLUDED."CanUpdate",
    "CanDelete" = EXCLUDED."CanDelete",
    "CanShare" = EXCLUDED."CanShare",
    "ParentEntityField" = EXCLUDED."ParentEntityField",
    "ConditionRulesJSON" = EXCLUDED."ConditionRulesJSON",
    "IsActive" = EXCLUDED."IsActive",
    "Sequence" = EXCLUDED."Sequence";


-- 3. Native / Native RowLevelSecurityFilter definitions

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'AE849BDC-C04A-44C7-B75D-8EE16AEA397E'::uuid OR "Name" = 'UI: Accessible Issues') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'UI: Accessible Issues',
            "Description" = 'Native RecordAccessGrant + polymorphic SourceEntityID/SourceRecordUUID read access for Issues.',
            "FilterText" = '(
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
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"Issue\".\"SourceEntityID\" IS NOT NULL\n        AND EXISTS (\n            SELECT 1\n            FROM \"__mj\".\"Entity\" AS te\n            WHERE te.\"ID\" = \"Issue\".\"SourceEntityID\"\n              AND (\n                  (\n                      te.\"RecordAccessModel\" = ''RecordGrant''\n                      AND (\n                          EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag\n                              INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                  ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                 AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                              WHERE rag.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag.\"PropagatesToLinked\" = TRUE\n                                AND rag.\"CanRead\" = TRUE\n                                AND uep.\"UserID\" = ''{{UserID}}''\n                                AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                                      ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                      ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                     AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag.\"PropagatesToLinked\" = TRUE\n                                    AND rag.\"CanRead\" = TRUE\n                                    AND uep.\"UserID\" = ''{{UserID}}''\n                                    AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                    AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                    AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                              )\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                                      ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag_b.\"PropagatesToLinked\" = TRUE\n                                    AND rag_b.\"CanRead\" = TRUE\n                                    AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                    AND (\n                                        rag_b.\"PrincipalType\" = ''Public''\n                                        OR (\n                                            rag_b.\"PrincipalType\" = ''Everyone''\n                                            AND EXISTS (\n                                                SELECT 1\n                                                FROM \"__mj\".\"User\" AS eu\n                                                WHERE eu.\"ID\" = ''{{UserID}}''\n                                                  AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                                  AND ''{{IsAnonymous}}'' <> ''1''\n                                            )\n                                        )\n                                    )\n                              )\n                          )\n                          OR EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n                              WHERE rag_b.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag_b.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag_b.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag_b.\"PropagatesToLinked\" = TRUE\n                                AND rag_b.\"CanRead\" = TRUE\n                                AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                AND (\n                                    rag_b.\"PrincipalType\" = ''Public''\n                                    OR (\n                                        rag_b.\"PrincipalType\" = ''Everyone''\n                                        AND EXISTS (\n                                            SELECT 1\n                                            FROM \"__mj\".\"User\" AS eu\n                                            WHERE eu.\"ID\" = ''{{UserID}}''\n                                              AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                              AND ''{{IsAnonymous}}'' <> ''1''\n                                        )\n                                    )\n                                )\n                          )\n                      )\n                  )\n                  OR     (\n                      te.\"RecordAccessModel\" = ''Catalog''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS ep\n                          INNER JOIN \"__mj\".\"UserRole\" AS ur\n                              ON ur.\"RoleID\" = ep.\"RoleID\"\n                          WHERE ep.\"EntityID\" = te.\"ID\"\n                            AND ur.\"UserID\" = ''{{UserID}}''\n                            AND ep.\"CanRead\" = TRUE\n                            AND (ep.\"Type\" IS NULL OR ep.\"Type\" <> ''Deny'')\n                      )\n                      AND NOT EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS epd\n                          INNER JOIN \"__mj\".\"UserRole\" AS urd\n                              ON urd.\"RoleID\" = epd.\"RoleID\"\n                          WHERE epd.\"EntityID\" = te.\"ID\"\n                            AND urd.\"UserID\" = ''{{UserID}}''\n                            AND epd.\"CanRead\" = TRUE\n                            AND epd.\"Type\" = ''Deny''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true,"templateHash":"33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateMarker":"-- @mj-rls-template-hash: 33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateSpec":{"AnchorEntityID":"65E7DAD5-9930-4140-9A38-2184EB0097DA","AnchorPrimaryKeyColumn":"ID","DirectOwnerField":null,"DirectNonAnchoredGuardColumn":null,"VisibilityField":null,"InternalVisibilityValues":[],"LinkTableSchema":"__mj_BizAppsIssues","LinkTableName":"Issue","LinkFKColumn":null,"IsSelfAnchoredLink":true,"SelfAnchorConditionColumn":null,"TargetEntityIDColumn":"SourceEntityID","TargetRecordIDColumn":"SourceRecordID","TargetRecordUUIDColumn":"SourceRecordUUID","UseContainmentOnAnchor":false,"CoreSchema":"__mj","LegacyRowFilterTargets":[]}}}'
        WHERE "ID" = 'AE849BDC-C04A-44C7-B75D-8EE16AEA397E'::uuid OR "Name" = 'UI: Accessible Issues';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('AE849BDC-C04A-44C7-B75D-8EE16AEA397E'::uuid, 'UI: Accessible Issues', 'Native RecordAccessGrant + polymorphic SourceEntityID/SourceRecordUUID read access for Issues.', '(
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
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"Issue\".\"SourceEntityID\" IS NOT NULL\n        AND EXISTS (\n            SELECT 1\n            FROM \"__mj\".\"Entity\" AS te\n            WHERE te.\"ID\" = \"Issue\".\"SourceEntityID\"\n              AND (\n                  (\n                      te.\"RecordAccessModel\" = ''RecordGrant''\n                      AND (\n                          EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag\n                              INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                  ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                 AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                              WHERE rag.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag.\"PropagatesToLinked\" = TRUE\n                                AND rag.\"CanRead\" = TRUE\n                                AND uep.\"UserID\" = ''{{UserID}}''\n                                AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag\n                                      ON rag.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                                      ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n                                     AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag.\"PropagatesToLinked\" = TRUE\n                                    AND rag.\"CanRead\" = TRUE\n                                    AND uep.\"UserID\" = ''{{UserID}}''\n                                    AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n                                    AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n                                    AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n                              )\n                          )\n                          OR (\n                              te.\"HasContainmentClosure\" = TRUE\n                              AND \"Issue\".\"SourceRecordUUID\" IS NOT NULL\n                              AND EXISTS (\n                                  SELECT 1\n                                  FROM \"__mj\".\"RecordHierarchyClosure\" AS rhc_p\n                                  INNER JOIN \"__mj\".\"RecordAccessGrant\" AS rag_b\n                                      ON rag_b.\"EntityID\" = rhc_p.\"EntityID\"\n                                     AND rag_b.\"RecordUUID\" = rhc_p.\"AncestorUUID\"\n                                  WHERE rhc_p.\"EntityID\" = te.\"ID\"\n                                    AND rhc_p.\"InheritanceScope\" = ''Containment''\n                                    AND rhc_p.\"DescendantUUID\" = \"Issue\".\"SourceRecordUUID\"\n                                    AND rhc_p.\"Depth\" > 0\n                                    AND rag_b.\"PropagatesToLinked\" = TRUE\n                                    AND rag_b.\"CanRead\" = TRUE\n                                    AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                    AND (\n                                        rag_b.\"PrincipalType\" = ''Public''\n                                        OR (\n                                            rag_b.\"PrincipalType\" = ''Everyone''\n                                            AND EXISTS (\n                                                SELECT 1\n                                                FROM \"__mj\".\"User\" AS eu\n                                                WHERE eu.\"ID\" = ''{{UserID}}''\n                                                  AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                                  AND ''{{IsAnonymous}}'' <> ''1''\n                                            )\n                                        )\n                                    )\n                              )\n                          )\n                          OR EXISTS (\n                              SELECT 1\n                              FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n                              WHERE rag_b.\"EntityID\" = te.\"ID\"\n                                AND (\n                                    (\"Issue\".\"SourceRecordUUID\" IS NOT NULL AND rag_b.\"RecordUUID\" = \"Issue\".\"SourceRecordUUID\")\n                                    OR (\"Issue\".\"SourceRecordUUID\" IS NULL AND rag_b.\"RecordKey\" = (CASE WHEN btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') ~* ''^ID\\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'' THEN lower(substring(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'') FROM 4 FOR 36)) WHEN octet_length(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')) <= 350 THEN lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')) ELSE ''sha256:'' || encode(sha256(convert_to(lower(btrim((\"Issue\".\"SourceRecordID\")::text, E'' \\t\\r\\n\\f\\v\\u00a0'')), ''UTF8'')), ''hex'') END))\n                                )\n                                AND rag_b.\"PropagatesToLinked\" = TRUE\n                                AND rag_b.\"CanRead\" = TRUE\n                                AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n                                AND (\n                                    rag_b.\"PrincipalType\" = ''Public''\n                                    OR (\n                                        rag_b.\"PrincipalType\" = ''Everyone''\n                                        AND EXISTS (\n                                            SELECT 1\n                                            FROM \"__mj\".\"User\" AS eu\n                                            WHERE eu.\"ID\" = ''{{UserID}}''\n                                              AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                                              AND ''{{IsAnonymous}}'' <> ''1''\n                                        )\n                                    )\n                                )\n                          )\n                      )\n                  )\n                  OR     (\n                      te.\"RecordAccessModel\" = ''Catalog''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS ep\n                          INNER JOIN \"__mj\".\"UserRole\" AS ur\n                              ON ur.\"RoleID\" = ep.\"RoleID\"\n                          WHERE ep.\"EntityID\" = te.\"ID\"\n                            AND ur.\"UserID\" = ''{{UserID}}''\n                            AND ep.\"CanRead\" = TRUE\n                            AND (ep.\"Type\" IS NULL OR ep.\"Type\" <> ''Deny'')\n                      )\n                      AND NOT EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"EntityPermission\" AS epd\n                          INNER JOIN \"__mj\".\"UserRole\" AS urd\n                              ON urd.\"RoleID\" = epd.\"RoleID\"\n                          WHERE epd.\"EntityID\" = te.\"ID\"\n                            AND urd.\"UserID\" = ''{{UserID}}''\n                            AND epd.\"CanRead\" = TRUE\n                            AND epd.\"Type\" = ''Deny''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true,"templateHash":"33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateMarker":"-- @mj-rls-template-hash: 33d383050f57e0d1ae1d19dab16614d2a0863b55738adaf22794b55bcd938561","templateSpec":{"AnchorEntityID":"65E7DAD5-9930-4140-9A38-2184EB0097DA","AnchorPrimaryKeyColumn":"ID","DirectOwnerField":null,"DirectNonAnchoredGuardColumn":null,"VisibilityField":null,"InternalVisibilityValues":[],"LinkTableSchema":"__mj_BizAppsIssues","LinkTableName":"Issue","LinkFKColumn":null,"IsSelfAnchoredLink":true,"SelfAnchorConditionColumn":null,"TargetEntityIDColumn":"SourceEntityID","TargetRecordIDColumn":"SourceRecordID","TargetRecordUUIDColumn":"SourceRecordUUID","UseContainmentOnAnchor":false,"CoreSchema":"__mj","LegacyRowFilterTargets":[]}}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'A5BA7882-8171-47CE-84C0-D04381669EFE'::uuid OR "Name" = 'UI: Writable Issues') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'UI: Writable Issues',
            "Description" = 'Native RecordAccessGrant update access for Issues (creator, reporter, assignee, or shared).',
            "FilterText" = '(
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
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = 'A5BA7882-8171-47CE-84C0-D04381669EFE'::uuid OR "Name" = 'UI: Writable Issues';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('A5BA7882-8171-47CE-84C0-D04381669EFE'::uuid, 'UI: Writable Issues', 'Native RecordAccessGrant update access for Issues (creator, reporter, assignee, or shared).', '(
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
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = 'AFBDB075-3BD5-4E86-8F55-0D37E522BDAC'::uuid OR "Name" = 'UI: Accessible Issue Comments') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'UI: Accessible Issue Comments',
            "Description" = 'Native RecordAccessGrant read access for Issue Comments (author or parent Issue grant).',
            "FilterText" = '(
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
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = 'AFBDB075-3BD5-4E86-8F55-0D37E522BDAC'::uuid OR "Name" = 'UI: Accessible Issue Comments';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('AFBDB075-3BD5-4E86-8F55-0D37E522BDAC'::uuid, 'UI: Accessible Issue Comments', 'Native RecordAccessGrant read access for Issue Comments (author or parent Issue grant).', '(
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
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanRead\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanRead\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanRead\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanRead\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;

DO $mj_flt$
BEGIN
    IF EXISTS (SELECT 1 FROM "${mjSchema}"."RowLevelSecurityFilter" WHERE "ID" = '2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B'::uuid OR "Name" = 'UI: Writable Issue Comments') THEN
        UPDATE "${mjSchema}"."RowLevelSecurityFilter"
        SET "Name" = 'UI: Writable Issue Comments',
            "Description" = 'Native RecordAccessGrant update access for Issue Comments.',
            "FilterText" = '(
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
            "PlatformVariants" = '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanUpdate\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanUpdate\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}'
        WHERE "ID" = '2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B'::uuid OR "Name" = 'UI: Writable Issue Comments';
    ELSE
        INSERT INTO "${mjSchema}"."RowLevelSecurityFilter" ("ID", "Name", "Description", "FilterText", "PlatformVariants")
        VALUES ('2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B'::uuid, 'UI: Writable Issue Comments', 'Native RecordAccessGrant update access for Issue Comments.', '(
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
)', '{"FilterText":{"postgresql":"(\n    \"ID\" IN (\n        SELECT rag.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag\n        INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n            ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n           AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n        WHERE rag.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag.\"RecordUUID\" IS NOT NULL\n          AND uep.\"UserID\" = ''{{UserID}}''\n          AND rag.\"CanUpdate\" = TRUE\n          AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n          AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n          AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n    )\n    OR     \"ID\" IN (\n        SELECT rag_b.\"RecordUUID\"\n        FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n        WHERE rag_b.\"EntityID\" = ''7124A46D-EA35-4C8B-BBBB-F19287ED0F9B''\n          AND rag_b.\"RecordUUID\" IS NOT NULL\n          AND rag_b.\"CanUpdate\" = TRUE\n          AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n          AND (\n              rag_b.\"PrincipalType\" = ''Public''\n              OR (\n                  rag_b.\"PrincipalType\" = ''Everyone''\n                  AND EXISTS (\n                      SELECT 1\n                      FROM \"__mj\".\"User\" AS eu\n                      WHERE eu.\"ID\" = ''{{UserID}}''\n                        AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                        AND ''{{IsAnonymous}}'' <> ''1''\n                  )\n              )\n          )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag\n            INNER JOIN \"__mj\".\"vwUserEffectivePrincipals\" AS uep\n                ON uep.\"PrincipalType\" = rag.\"PrincipalType\"\n               AND uep.\"PrincipalID\" = rag.\"PrincipalID\"\n            WHERE rag.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag.\"RecordUUID\" IS NOT NULL\n              AND uep.\"UserID\" = ''{{UserID}}''\n              AND rag.\"CanUpdate\" = TRUE\n              AND uep.\"MaxVisibilityTier\" <= rag.\"MaxVisibilityTier\"\n              AND (rag.\"InheritUpHierarchy\" = TRUE OR uep.\"ViaHierarchy\" = FALSE)\n              AND (rag.\"ExpiresAt\" IS NULL OR rag.\"ExpiresAt\" > NOW())\n        )\n    )\n    OR     (\n        \"IssueID\" IS NOT NULL\n        AND     \"IssueID\" IN (\n            SELECT rag_b.\"RecordUUID\"\n            FROM \"__mj\".\"RecordAccessGrant\" AS rag_b\n            WHERE rag_b.\"EntityID\" = ''65E7DAD5-9930-4140-9A38-2184EB0097DA''\n              AND rag_b.\"RecordUUID\" IS NOT NULL\n              AND rag_b.\"CanUpdate\" = TRUE\n              AND (rag_b.\"ExpiresAt\" IS NULL OR rag_b.\"ExpiresAt\" > NOW())\n              AND (\n                  rag_b.\"PrincipalType\" = ''Public''\n                  OR (\n                      rag_b.\"PrincipalType\" = ''Everyone''\n                      AND EXISTS (\n                          SELECT 1\n                          FROM \"__mj\".\"User\" AS eu\n                          WHERE eu.\"ID\" = ''{{UserID}}''\n                            AND eu.\"ID\" <> ''273910DF-28F1-45C1-A8F8-6E9AD8E5F008''\n                            AND ''{{IsAnonymous}}'' <> ''1''\n                      )\n                  )\n              )\n        )\n    )\n)"},"_meta":{"translatedBy":"generator","sourceDialect":"sqlserver","verified":true}}');
    END IF;
END $mj_flt$;


-- 4. Dual-DB Projection & Closure Triggers

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgIssue_ProjectEntityAccessPolicy_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
-- @mj-rls-policy-hash: d74e173ed14f0c09ecd8228f8fedadbb873697f46658a1c0c7c8eca1542f5c0d
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (SELECT DISTINCT (o."ID")::text FROM old_tbl AS o);
        RETURN NULL;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1 FROM new_tbl AS n INNER JOIN old_tbl AS o ON n."ID" = o."ID" WHERE n."AssigneeEntityID" IS DISTINCT FROM o."AssigneeEntityID" OR n."AssigneeRecordID" IS DISTINCT FROM o."AssigneeRecordID" OR n."CreatedByPersonID" IS DISTINCT FROM o."CreatedByPersonID" OR n."ID" IS DISTINCT FROM o."ID" OR n."ReporterPersonID" IS DISTINCT FROM o."ReporterPersonID"
        ) THEN
            RETURN NULL;
        END IF;
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (
              SELECT (o."ID")::text FROM old_tbl AS o
              UNION
              SELECT (n."ID")::text FROM new_tbl AS n
          );
    ELSE
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (SELECT DISTINCT (n."ID")::text FROM new_tbl AS n);
    END IF;

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        u."EntityID",
        u."RecordUUID",
        u."RecordKey",
        u."PrincipalType",
        u."PrincipalID",
        BOOL_OR(u."CanRead"),
        BOOL_OR(u."CanUpdate"),
        BOOL_OR(u."CanDelete"),
        BOOL_OR(u."CanShare"),
        CAST(MAX(u."MaxVisibilityTier") AS SMALLINT),
        BOOL_OR(u."InheritUpHierarchy"),
        BOOL_OR(u."PropagatesToLinked"),
        u."SourceKind",
        u."SourceEntityID",
        u."SourceRecordKey",
        MAX(u."ExpiresAt")
    FROM (
        SELECT
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "EntityID",
            i."ID" AS "RecordUUID",
            (i."ID")::text::varchar(350) AS "RecordKey",
            'Person'::varchar(50) AS "PrincipalType",
            (i."CreatedByPersonID")::uuid AS "PrincipalID",
            TRUE AS "CanRead",
            TRUE AS "CanUpdate",
            FALSE AS "CanDelete",
            FALSE AS "CanShare",
            CAST(1 AS SMALLINT) AS "MaxVisibilityTier",
            TRUE AS "InheritUpHierarchy",
            TRUE AS "PropagatesToLinked",
            'Owner'::varchar(30) AS "SourceKind",
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "SourceEntityID",
            (i."ID")::text::varchar(250) AS "SourceRecordKey",
            NULL::timestamptz AS "ExpiresAt"
        FROM new_tbl AS i
        WHERE i."ID" IS NOT NULL
  AND char_length((i."ID")::text) > 0
  AND (i."CreatedByPersonID")::uuid IS NOT NULL
        UNION ALL
        SELECT
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "EntityID",
            i."ID" AS "RecordUUID",
            (i."ID")::text::varchar(350) AS "RecordKey",
            'Person'::varchar(50) AS "PrincipalType",
            (i."ReporterPersonID")::uuid AS "PrincipalID",
            TRUE AS "CanRead",
            TRUE AS "CanUpdate",
            FALSE AS "CanDelete",
            FALSE AS "CanShare",
            CAST(1 AS SMALLINT) AS "MaxVisibilityTier",
            TRUE AS "InheritUpHierarchy",
            TRUE AS "PropagatesToLinked",
            'Owner'::varchar(30) AS "SourceKind",
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "SourceEntityID",
            (i."ID")::text::varchar(250) AS "SourceRecordKey",
            NULL::timestamptz AS "ExpiresAt"
        FROM new_tbl AS i
        WHERE i."ID" IS NOT NULL
  AND char_length((i."ID")::text) > 0
  AND (i."ReporterPersonID")::uuid IS NOT NULL
        UNION ALL
        SELECT
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "EntityID",
            i."ID" AS "RecordUUID",
            (i."ID")::text::varchar(350) AS "RecordKey",
            'User'::varchar(50) AS "PrincipalType",
            (CASE WHEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0')::uuid ELSE NULL::uuid END) AS "PrincipalID",
            TRUE AS "CanRead",
            TRUE AS "CanUpdate",
            FALSE AS "CanDelete",
            FALSE AS "CanShare",
            CAST(1 AS SMALLINT) AS "MaxVisibilityTier",
            TRUE AS "InheritUpHierarchy",
            TRUE AS "PropagatesToLinked",
            'Owner'::varchar(30) AS "SourceKind",
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "SourceEntityID",
            (i."ID")::text::varchar(250) AS "SourceRecordKey",
            NULL::timestamptz AS "ExpiresAt"
        FROM new_tbl AS i
        WHERE i."ID" IS NOT NULL
  AND char_length((i."ID")::text) > 0
  AND (CASE WHEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0')::uuid ELSE NULL::uuid END) IS NOT NULL
  AND (i."AssigneeEntityID" = 'E1238F34-2837-EF11-86D4-6045BDEE16E6')
        UNION ALL
        SELECT
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "EntityID",
            i."ID" AS "RecordUUID",
            (i."ID")::text::varchar(350) AS "RecordKey",
            'Employee'::varchar(50) AS "PrincipalType",
            (CASE WHEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0')::uuid ELSE NULL::uuid END) AS "PrincipalID",
            TRUE AS "CanRead",
            TRUE AS "CanUpdate",
            FALSE AS "CanDelete",
            FALSE AS "CanShare",
            CAST(1 AS SMALLINT) AS "MaxVisibilityTier",
            TRUE AS "InheritUpHierarchy",
            TRUE AS "PropagatesToLinked",
            'Owner'::varchar(30) AS "SourceKind",
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "SourceEntityID",
            (i."ID")::text::varchar(250) AS "SourceRecordKey",
            NULL::timestamptz AS "ExpiresAt"
        FROM new_tbl AS i
        WHERE i."ID" IS NOT NULL
  AND char_length((i."ID")::text) > 0
  AND (CASE WHEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0')::uuid ELSE NULL::uuid END) IS NOT NULL
  AND (i."AssigneeEntityID" = 'D5238F34-2837-EF11-86D4-6045BDEE16E6')
        UNION ALL
        SELECT
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "EntityID",
            i."ID" AS "RecordUUID",
            (i."ID")::text::varchar(350) AS "RecordKey",
            'Person'::varchar(50) AS "PrincipalType",
            (CASE WHEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0')::uuid ELSE NULL::uuid END) AS "PrincipalID",
            TRUE AS "CanRead",
            TRUE AS "CanUpdate",
            FALSE AS "CanDelete",
            FALSE AS "CanShare",
            CAST(1 AS SMALLINT) AS "MaxVisibilityTier",
            TRUE AS "InheritUpHierarchy",
            TRUE AS "PropagatesToLinked",
            'Owner'::varchar(30) AS "SourceKind",
            '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid AS "SourceEntityID",
            (i."ID")::text::varchar(250) AS "SourceRecordKey",
            NULL::timestamptz AS "ExpiresAt"
        FROM new_tbl AS i
        WHERE i."ID" IS NOT NULL
  AND char_length((i."ID")::text) > 0
  AND (CASE WHEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0') ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN btrim((i."AssigneeRecordID")::text, E' \t\r\n\f\v\u00a0')::uuid ELSE NULL::uuid END) IS NOT NULL
  AND (i."AssigneeEntityID" = '7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F')
    ) AS u
    GROUP BY u."EntityID", u."RecordUUID", u."RecordKey", u."PrincipalType", u."PrincipalID", u."SourceKind", u."SourceEntityID", u."SourceRecordKey";

    RETURN NULL;
END;
$fn$;

COMMENT ON FUNCTION "${flyway:defaultSchema}"."trgIssue_ProjectEntityAccessPolicy_func"() IS '@mj-rls-policy-hash: d74e173ed14f0c09ecd8228f8fedadbb873697f46658a1c0c7c8eca1542f5c0d';

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgIssue_ProjectEntityAccessPolicy_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgIssue_ProjectEntityAccessPolicy_ins" ON "${flyway:defaultSchema}"."Issue";

DROP TRIGGER IF EXISTS "trgIssue_ProjectEntityAccessPolicy_upd" ON "${flyway:defaultSchema}"."Issue";

DROP TRIGGER IF EXISTS "trgIssue_ProjectEntityAccessPolicy_del" ON "${flyway:defaultSchema}"."Issue";

CREATE TRIGGER "trgIssue_ProjectEntityAccessPolicy_ins"
AFTER INSERT ON "${flyway:defaultSchema}"."Issue"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgIssue_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgIssue_ProjectEntityAccessPolicy_upd"
AFTER UPDATE ON "${flyway:defaultSchema}"."Issue"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgIssue_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgIssue_ProjectEntityAccessPolicy_del"
AFTER DELETE ON "${flyway:defaultSchema}"."Issue"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgIssue_ProjectEntityAccessPolicy_func"();

DO $mj_rls_priv$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass') THEN
        GRANT USAGE ON SCHEMA "${flyway:defaultSchema}" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."Issue" TO "mj_rls_bypass";
        IF pg_has_role(current_user, 'mj_rls_bypass', 'MEMBER') THEN
            ALTER FUNCTION "${flyway:defaultSchema}"."trgIssue_ProjectEntityAccessPolicy_func"() OWNER TO "mj_rls_bypass";
        END IF;
    END IF;
END $mj_rls_priv$;

CREATE OR REPLACE FUNCTION "${flyway:defaultSchema}"."trgIssueComment_ProjectEntityAccessPolicy_func"()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, "${mjSchema}", "${flyway:defaultSchema}", pg_temp
AS $fn$
-- @mj-rls-policy-hash: 001fa6acdf848e46f4a5b8121c70ec3c2366571c38499326ea3a2e3206ce1421
BEGIN
    IF TG_OP = 'DELETE' THEN
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (SELECT DISTINCT (o."ID")::text FROM old_tbl AS o);
        RETURN NULL;
    END IF;

    IF TG_OP = 'UPDATE' THEN
        IF NOT EXISTS (
            SELECT 1 FROM new_tbl AS n INNER JOIN old_tbl AS o ON n."ID" = o."ID" WHERE n."AuthorPersonID" IS DISTINCT FROM o."AuthorPersonID" OR n."ID" IS DISTINCT FROM o."ID" OR n."Source" IS DISTINCT FROM o."Source"
        ) THEN
            RETURN NULL;
        END IF;
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (
              SELECT (o."ID")::text FROM old_tbl AS o
              UNION
              SELECT (n."ID")::text FROM new_tbl AS n
          );
    ELSE
        DELETE FROM "${mjSchema}"."RecordAccessGrant" AS rag
        WHERE rag."SourceEntityID" = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid
          AND rag."SourceKind" IN ('Owner')
          AND rag."SourceRecordKey" IN (SELECT DISTINCT (n."ID")::text FROM new_tbl AS n);
    END IF;

    INSERT INTO "${mjSchema}"."RecordAccessGrant"
        ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
         "CanRead", "CanUpdate", "CanDelete", "CanShare",
         "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
         "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
    SELECT
        u."EntityID",
        u."RecordUUID",
        u."RecordKey",
        u."PrincipalType",
        u."PrincipalID",
        BOOL_OR(u."CanRead"),
        BOOL_OR(u."CanUpdate"),
        BOOL_OR(u."CanDelete"),
        BOOL_OR(u."CanShare"),
        CAST(MAX(u."MaxVisibilityTier") AS SMALLINT),
        BOOL_OR(u."InheritUpHierarchy"),
        BOOL_OR(u."PropagatesToLinked"),
        u."SourceKind",
        u."SourceEntityID",
        u."SourceRecordKey",
        MAX(u."ExpiresAt")
    FROM (
        SELECT
            '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid AS "EntityID",
            i."ID" AS "RecordUUID",
            (i."ID")::text::varchar(350) AS "RecordKey",
            'Person'::varchar(50) AS "PrincipalType",
            (i."AuthorPersonID")::uuid AS "PrincipalID",
            TRUE AS "CanRead",
            TRUE AS "CanUpdate",
            FALSE AS "CanDelete",
            FALSE AS "CanShare",
            CAST(CASE i."Source" WHEN 'email' THEN 2 WHEN 'external' THEN 2 WHEN 'internal' THEN 1 ELSE 1 END AS SMALLINT) AS "MaxVisibilityTier",
            TRUE AS "InheritUpHierarchy",
            TRUE AS "PropagatesToLinked",
            'Owner'::varchar(30) AS "SourceKind",
            '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid AS "SourceEntityID",
            (i."ID")::text::varchar(250) AS "SourceRecordKey",
            NULL::timestamptz AS "ExpiresAt"
        FROM new_tbl AS i
        WHERE i."ID" IS NOT NULL
  AND char_length((i."ID")::text) > 0
  AND (i."AuthorPersonID")::uuid IS NOT NULL
    ) AS u
    GROUP BY u."EntityID", u."RecordUUID", u."RecordKey", u."PrincipalType", u."PrincipalID", u."SourceKind", u."SourceEntityID", u."SourceRecordKey";

    RETURN NULL;
END;
$fn$;

COMMENT ON FUNCTION "${flyway:defaultSchema}"."trgIssueComment_ProjectEntityAccessPolicy_func"() IS '@mj-rls-policy-hash: 001fa6acdf848e46f4a5b8121c70ec3c2366571c38499326ea3a2e3206ce1421';

REVOKE ALL ON FUNCTION "${flyway:defaultSchema}"."trgIssueComment_ProjectEntityAccessPolicy_func"() FROM PUBLIC;

DROP TRIGGER IF EXISTS "trgIssueComment_ProjectEntityAccessPolicy_ins" ON "${flyway:defaultSchema}"."IssueComment";

DROP TRIGGER IF EXISTS "trgIssueComment_ProjectEntityAccessPolicy_upd" ON "${flyway:defaultSchema}"."IssueComment";

DROP TRIGGER IF EXISTS "trgIssueComment_ProjectEntityAccessPolicy_del" ON "${flyway:defaultSchema}"."IssueComment";

CREATE TRIGGER "trgIssueComment_ProjectEntityAccessPolicy_ins"
AFTER INSERT ON "${flyway:defaultSchema}"."IssueComment"
REFERENCING NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgIssueComment_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgIssueComment_ProjectEntityAccessPolicy_upd"
AFTER UPDATE ON "${flyway:defaultSchema}"."IssueComment"
REFERENCING OLD TABLE AS old_tbl NEW TABLE AS new_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgIssueComment_ProjectEntityAccessPolicy_func"();

CREATE TRIGGER "trgIssueComment_ProjectEntityAccessPolicy_del"
AFTER DELETE ON "${flyway:defaultSchema}"."IssueComment"
REFERENCING OLD TABLE AS old_tbl
FOR EACH STATEMENT
EXECUTE FUNCTION "${flyway:defaultSchema}"."trgIssueComment_ProjectEntityAccessPolicy_func"();

DO $mj_rls_priv$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'mj_rls_bypass') THEN
        GRANT USAGE ON SCHEMA "${flyway:defaultSchema}" TO "mj_rls_bypass";
        GRANT SELECT ON "${flyway:defaultSchema}"."IssueComment" TO "mj_rls_bypass";
        IF pg_has_role(current_user, 'mj_rls_bypass', 'MEMBER') THEN
            ALTER FUNCTION "${flyway:defaultSchema}"."trgIssueComment_ProjectEntityAccessPolicy_func"() OWNER TO "mj_rls_bypass";
        END IF;
    END IF;
END $mj_rls_priv$;


-- 5. Atomic Backfill, Permission Binding & Fail-Closed RecordAccessModel Flip

DO $mj_backfill$
BEGIN

-- Backfill policy: Issues: CreatedByPerson Owner
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    s."ID",
    LOWER(s."ID"::text),
    'Person',
    s."CreatedByPersonID",
    TRUE, TRUE, FALSE, FALSE,
    CAST(1 AS SMALLINT),
    TRUE, TRUE,
    'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    LOWER(s."ID"::text),
    NULL::timestamptz
FROM "${flyway:defaultSchema}"."Issue" AS s
WHERE s."ID" IS NOT NULL
  AND s."CreatedByPersonID" IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
      WHERE ex."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."RecordKey" = LOWER(s."ID"::text)
        AND ex."PrincipalType" = 'Person'
        AND ex."PrincipalID" = s."CreatedByPersonID"
        AND ex."SourceKind" = 'Owner'
        AND ex."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."SourceRecordKey" = LOWER(s."ID"::text)
  );

-- Backfill policy: Issues: ReporterPerson Owner
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    s."ID",
    LOWER(s."ID"::text),
    'Person',
    s."ReporterPersonID",
    TRUE, TRUE, FALSE, FALSE,
    CAST(1 AS SMALLINT),
    TRUE, TRUE,
    'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    LOWER(s."ID"::text),
    NULL::timestamptz
FROM "${flyway:defaultSchema}"."Issue" AS s
WHERE s."ID" IS NOT NULL
  AND s."ReporterPersonID" IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
      WHERE ex."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."RecordKey" = LOWER(s."ID"::text)
        AND ex."PrincipalType" = 'Person'
        AND ex."PrincipalID" = s."ReporterPersonID"
        AND ex."SourceKind" = 'Owner'
        AND ex."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."SourceRecordKey" = LOWER(s."ID"::text)
  );

-- Backfill policy: Issues: Assignee User
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    s."ID",
    LOWER(s."ID"::text),
    'User',
    (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END),
    TRUE, TRUE, FALSE, FALSE,
    CAST(1 AS SMALLINT),
    TRUE, TRUE,
    'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    LOWER(s."ID"::text),
    NULL::timestamptz
FROM "${flyway:defaultSchema}"."Issue" AS s
WHERE s."ID" IS NOT NULL
  AND (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END) IS NOT NULL
  AND s."AssigneeEntityID" = 'E1238F34-2837-EF11-86D4-6045BDEE16E6'
  AND NOT EXISTS (
      SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
      WHERE ex."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."RecordKey" = LOWER(s."ID"::text)
        AND ex."PrincipalType" = 'User'
        AND ex."PrincipalID" = (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END)
        AND ex."SourceKind" = 'Owner'
        AND ex."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."SourceRecordKey" = LOWER(s."ID"::text)
  );

-- Backfill policy: Issues: Assignee Employee
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    s."ID",
    LOWER(s."ID"::text),
    'Employee',
    (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END),
    TRUE, TRUE, FALSE, FALSE,
    CAST(1 AS SMALLINT),
    TRUE, TRUE,
    'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    LOWER(s."ID"::text),
    NULL::timestamptz
FROM "${flyway:defaultSchema}"."Issue" AS s
WHERE s."ID" IS NOT NULL
  AND (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END) IS NOT NULL
  AND s."AssigneeEntityID" = 'D5238F34-2837-EF11-86D4-6045BDEE16E6'
  AND NOT EXISTS (
      SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
      WHERE ex."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."RecordKey" = LOWER(s."ID"::text)
        AND ex."PrincipalType" = 'Employee'
        AND ex."PrincipalID" = (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END)
        AND ex."SourceKind" = 'Owner'
        AND ex."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."SourceRecordKey" = LOWER(s."ID"::text)
  );

-- Backfill policy: Issues: Assignee Person
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    s."ID",
    LOWER(s."ID"::text),
    'Person',
    (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END),
    TRUE, TRUE, FALSE, FALSE,
    CAST(1 AS SMALLINT),
    TRUE, TRUE,
    'Owner',
    '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid,
    LOWER(s."ID"::text),
    NULL::timestamptz
FROM "${flyway:defaultSchema}"."Issue" AS s
WHERE s."ID" IS NOT NULL
  AND (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END) IS NOT NULL
  AND s."AssigneeEntityID" = '7A94ADA9-7880-4FAE-97D8-DB0E934C3F5F'
  AND NOT EXISTS (
      SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
      WHERE ex."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."RecordKey" = LOWER(s."ID"::text)
        AND ex."PrincipalType" = 'Person'
        AND ex."PrincipalID" = (CASE WHEN s."AssigneeRecordID" ~* '^id\|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN substring(s."AssigneeRecordID" FROM 4 FOR 36)::uuid WHEN s."AssigneeRecordID" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN s."AssigneeRecordID"::uuid ELSE NULL END)
        AND ex."SourceKind" = 'Owner'
        AND ex."SourceEntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
        AND ex."SourceRecordKey" = LOWER(s."ID"::text)
  );

-- Backfill policy: IssueComments: Author Person
INSERT INTO "${mjSchema}"."RecordAccessGrant"
    ("EntityID", "RecordUUID", "RecordKey", "PrincipalType", "PrincipalID",
     "CanRead", "CanUpdate", "CanDelete", "CanShare",
     "MaxVisibilityTier", "InheritUpHierarchy", "PropagatesToLinked",
     "SourceKind", "SourceEntityID", "SourceRecordKey", "ExpiresAt")
SELECT
    '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid,
    s."ID",
    LOWER(s."ID"::text),
    'Person',
    s."AuthorPersonID",
    TRUE, TRUE, FALSE, FALSE,
    CAST(CASE s."Source" WHEN 'email' THEN 2 WHEN 'external' THEN 2 WHEN 'internal' THEN 1 ELSE 1 END AS SMALLINT),
    TRUE, TRUE,
    'Owner',
    '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid,
    LOWER(s."ID"::text),
    NULL::timestamptz
FROM "${flyway:defaultSchema}"."IssueComment" AS s
WHERE s."ID" IS NOT NULL
  AND s."AuthorPersonID" IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM "${mjSchema}"."RecordAccessGrant" AS ex
      WHERE ex."EntityID" = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid
        AND ex."RecordKey" = LOWER(s."ID"::text)
        AND ex."PrincipalType" = 'Person'
        AND ex."PrincipalID" = s."AuthorPersonID"
        AND ex."SourceKind" = 'Owner'
        AND ex."SourceEntityID" = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid
        AND ex."SourceRecordKey" = LOWER(s."ID"::text)
  );

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = 'AE849BDC-C04A-44C7-B75D-8EE16AEA397E'::uuid, "UpdateRLSFilterID" = 'A5BA7882-8171-47CE-84C0-D04381669EFE'::uuid
WHERE "EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."EntityPermission"
SET "ReadRLSFilterID" = 'AFBDB075-3BD5-4E86-8F55-0D37E522BDAC'::uuid, "UpdateRLSFilterID" = '2E061EB5-C5E8-4EC4-BAC2-19912CCDF94B'::uuid
WHERE "EntityID" = '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid
  AND "RoleID" = 'E0AFCCEC-6A37-EF11-86D4-000D3A4E707E'::uuid
  AND ("Type" IS NULL OR "Type" = 'Allow');

UPDATE "${mjSchema}"."Entity"
SET "RecordAccessModel" = 'RecordGrant'
WHERE "ID" IN ('65E7DAD5-9930-4140-9A38-2184EB0097DA'::uuid, '7124A46D-EA35-4C8B-BBBB-F19287ED0F9B'::uuid);

END $mj_backfill$;
