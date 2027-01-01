-- ============================================================================
-- MemberJunction PostgreSQL Migration
-- BizAppsIssues: Add OrganizationID, IssueType.ExtensionEntity, SLA Timestamps,
-- and Optional External Sync Hooks
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS __mj_bizappsissues;
SET search_path TO __mj_bizappsissues, public;
SET standard_conforming_strings = on;

-- ===================== DDL: Columns, Constraints & Indexes =====================

ALTER TABLE __mj_bizappsissues."IssueType"
    ADD COLUMN IF NOT EXISTS "ExtensionEntity" VARCHAR(255) NULL;

COMMENT ON COLUMN __mj_bizappsissues."IssueType"."ExtensionEntity" IS
    'Optional MemberJunction Entity name (e.g. MJ_ManagedIT: Managed IT Tickets) of the disjoint 1-level IS-A child of MJ_BizApps_Issues: Issues provisioned for issues of this type. Read declaratively by Issue SubtypeSelector (IssueTypeID.ExtensionEntity).';

ALTER TABLE __mj_bizappsissues."Issue"
    ADD COLUMN IF NOT EXISTS "OrganizationID" UUID NULL,
    ADD COLUMN IF NOT EXISTS "FirstResponseDueAt" TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS "ResolutionDueAt" TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS "FirstRespondedAt" TIMESTAMPTZ NULL,
    ADD COLUMN IF NOT EXISTS "ExternalSyncKey" VARCHAR(255) NULL,
    ADD COLUMN IF NOT EXISTS "ExternalSyncProvider" VARCHAR(100) NULL;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint c
        JOIN pg_class t ON t.oid = c.conrelid
        JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND c.conname = 'FK_Issue_Organization'
    ) THEN
        ALTER TABLE __mj_bizappsissues."Issue"
            ADD CONSTRAINT "FK_Issue_Organization"
            FOREIGN KEY ("OrganizationID")
            REFERENCES __mj_bizappscommon."Organization"("ID");
    END IF;
END $$;

CREATE INDEX IF NOT EXISTS "IDX_Issue_OrganizationID"
    ON __mj_bizappsissues."Issue" ("OrganizationID")
    WHERE "OrganizationID" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "IDX_Issue_ExternalSync"
    ON __mj_bizappsissues."Issue" ("ExternalSyncProvider", "ExternalSyncKey")
    WHERE "ExternalSyncProvider" IS NOT NULL AND "ExternalSyncKey" IS NOT NULL;

CREATE INDEX IF NOT EXISTS "IDX_Issue_SLA_Deadlines"
    ON __mj_bizappsissues."Issue" ("FirstResponseDueAt", "ResolutionDueAt")
    WHERE "ResolvedAt" IS NULL;

COMMENT ON COLUMN __mj_bizappsissues."Issue"."OrganizationID" IS
    'Optional organization (from MJ_BizApps_Common: Organizations) that owns or is the subject of this issue for multi-client service delivery and reporting.';
COMMENT ON COLUMN __mj_bizappsissues."Issue"."FirstResponseDueAt" IS
    'SLA target timestamp by which an initial human or automated substantive response must be recorded on this issue.';
COMMENT ON COLUMN __mj_bizappsissues."Issue"."ResolutionDueAt" IS
    'SLA target timestamp by which this issue must reach a resolved status.';
COMMENT ON COLUMN __mj_bizappsissues."Issue"."FirstRespondedAt" IS
    'Timestamp when the first substantive response was recorded on this issue, used alongside FirstResponseDueAt to measure SLA attainment.';
COMMENT ON COLUMN __mj_bizappsissues."Issue"."ExternalSyncKey" IS
    'Optional external ticketing identifier (e.g. ServiceNow sys_id, Jira key, Autotask ticket number) when mirroring this issue with an external system.';
COMMENT ON COLUMN __mj_bizappsissues."Issue"."ExternalSyncProvider" IS
    'Optional identifier of the external ticketing provider associated with ExternalSyncKey (e.g. ServiceNow, Jira, Zendesk, Autotask).';

-- ===================== Declarative SubtypeSelector =====================

UPDATE __mj."Entity"
   SET "SubtypeSelector" = '{"Path": "IssueTypeID.ExtensionEntity", "AutoEnsureOnSave": true, "OnSubtypeChange": "Replace", "FoldIntoForm": true}'
 WHERE "Name" = 'MJ_BizApps_Issues: Issues'
   AND ("SubtypeSelector" IS NULL OR "SubtypeSelector" <> '{"Path": "IssueTypeID.ExtensionEntity", "AutoEnsureOnSave": true, "OnSubtypeChange": "Replace", "FoldIntoForm": true}');


-- ===================== CodeGen Generated Objects (PostgreSQL) =====================

/* SQL text to update existing entities from schema */
-- (live CodeGen SP omitted in baked PG migration)
/* SQL to fix virtual field nullability */

UPDATE __mj."EntityField" vf
SET "AllowsNull" = fk."AllowsNull"
FROM __mj."EntityField" fk
WHERE vf."IsVirtual" = true
  AND fk."IsVirtual" = false
  AND vf."EntityID" = fk."EntityID"
  AND fk."RelatedEntityID" IS NOT NULL
  AND (
     (LENGTH(fk."Name") > 2
      AND LOWER(vf."Name") = LOWER(LEFT(fk."Name", LENGTH(fk."Name") - 2)))
     OR
     (LENGTH(fk."Name") > 2
      AND LOWER(vf."Name") = LOWER(LEFT(fk."Name", LENGTH(fk."Name") - 2) || '_Virtual'))
     OR
     (fk."RelatedEntityNameFieldMap" IS NOT NULL
      AND fk."RelatedEntityNameFieldMap" != ''
      AND LOWER(vf."Name") = LOWER(fk."RelatedEntityNameFieldMap"))
  )
  AND vf."AllowsNull" != fk."AllowsNull";

/* SQL text to update existing entity fields from schema */
-- (live CodeGen SP omitted in baked PG migration)
/* SQL text to sync entity unique keys (3 added, 0 updated, 0 removed) */
INSERT INTO __mj."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('27ab727d-6cd8-4aa4-bd17-f4a0803fa125', '07e2bd79-ba8a-4b9c-8d45-4ea3a9922de4', 'uq_issuestatus_name', 'Name', NULL) ON CONFLICT DO NOTHING;
INSERT INTO __mj."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('dd18dc2c-be76-42f8-9ac3-c57186ca7d16', '65e7dad5-9930-4140-9a38-2184eb0097da', 'uq_issue_issuenumber', 'IssueNumber', NULL) ON CONFLICT DO NOTHING;
INSERT INTO __mj."EntityUniqueKey" ("ID", "EntityID", "Name", "FieldNames", "FilterDefinition") VALUES ('2378226d-3816-4312-bc98-30178b54320b', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'uq_issuetype_name', 'Name', NULL) ON CONFLICT DO NOTHING;

/* SQL text to sync entity indexes (27 added, 0 updated, 0 removed) */
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b943c955-a6e5-46b2-a380-3777edea24df', '07e2bd79-ba8a-4b9c-8d45-4ea3a9922de4', 'pk_issuestatus', 'BTree', 'btree', true, true, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '07e2bd79-ba8a-4b9c-8d45-4ea3a9922de4' AND existing."Name" = 'pk_issuestatus');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '74be73b7-1dca-465a-8912-702f963e371a', ei."ID", '53331d4b-d295-4df9-a97b-9f63bce62e71', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '07e2bd79-ba8a-4b9c-8d45-4ea3a9922de4' AND ei."Name" = 'pk_issuestatus' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'b8110d56-f2e1-49b8-ac90-32dd2beed32e', '07e2bd79-ba8a-4b9c-8d45-4ea3a9922de4', 'uq_issuestatus_name', 'BTree', 'btree', true, false, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '07e2bd79-ba8a-4b9c-8d45-4ea3a9922de4' AND existing."Name" = 'uq_issuestatus_name');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '81e95c4b-d2fa-4d57-a45b-cd8e3ee1dc64', ei."ID", '71b2f634-7594-490a-9bfd-d130b8193c5e', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '07e2bd79-ba8a-4b9c-8d45-4ea3a9922de4' AND ei."Name" = 'uq_issuestatus_name' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '24ed8ff3-ca89-489b-a675-7e4bbc4f20cd', '595e3981-ee66-4b41-8579-2255a0c7610c', 'pk_issuenumbersequence', 'BTree', 'btree', true, true, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '595e3981-ee66-4b41-8579-2255a0c7610c' AND existing."Name" = 'pk_issuenumbersequence');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'aad9dae1-4feb-479c-806d-de3e0fdc0186', ei."ID", '3737e78f-3cab-49cf-ab9e-635da764e876', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '595e3981-ee66-4b41-8579-2255a0c7610c' AND ei."Name" = 'pk_issuenumbersequence' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'e1ee9561-722f-407f-a901-6d7e76a589ea', '65e7dad5-9930-4140-9a38-2184eb0097da', 'idx_auto_mj_fkey_issue_assignee_entity_id', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'idx_auto_mj_fkey_issue_assignee_entity_id');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c31a8981-72cd-422d-b5bf-acb74255db79', ei."ID", '5d649c62-6589-43f0-affd-e3f9e3268cc8', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'idx_auto_mj_fkey_issue_assignee_entity_id' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a318e42c-6d7a-48ea-b1ac-3969d4734ba4', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '04604a76-7071-4d90-8802-2a99b142ee8b', ei."ID", '5d649c62-6589-43f0-affd-e3f9e3268cc8', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Issue_AssigneeEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '46fd9f3d-973f-4b01-8249-8a305901380a', '65e7dad5-9930-4140-9a38-2184eb0097da', 'idx_auto_mj_fkey_issue_created_by_person_id', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'idx_auto_mj_fkey_issue_created_by_person_id');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'd8e66e79-3e2d-4e71-b769-6057a8e24965', ei."ID", '2bdfb21a-baf7-482d-98c5-4dfd03ff45ee', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'idx_auto_mj_fkey_issue_created_by_person_id' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'a0c44b53-cfb7-4f60-944b-2493243b6a1e', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'eb3f997a-d438-45a8-a5ab-e6d8e6c47e31', ei."ID", '2bdfb21a-baf7-482d-98c5-4dfd03ff45ee', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Issue_CreatedByPersonID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'c84acf81-d886-49cd-9aeb-55cb41908cd9', '65e7dad5-9930-4140-9a38-2184eb0097da', 'idx_auto_mj_fkey_issue_issue_type_id', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'idx_auto_mj_fkey_issue_issue_type_id');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b06ef3aa-d853-41b9-937c-5c820b43eb3d', ei."ID", 'e4408976-8a26-42d6-9b2d-81216476ad9c', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'idx_auto_mj_fkey_issue_issue_type_id' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '762d21ab-7f37-463b-b635-11f968e962e2', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_AUTO_MJ_FKEY_Issue_IssueTypeID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Issue_IssueTypeID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '0c175590-46cc-4e25-b726-b0225c11e93d', ei."ID", 'e4408976-8a26-42d6-9b2d-81216476ad9c', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Issue_IssueTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '96d03ef7-156f-4047-ad6f-9b02bacfbe8d', '65e7dad5-9930-4140-9a38-2184eb0097da', 'idx_auto_mj_fkey_issue_reporter_person_id', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'idx_auto_mj_fkey_issue_reporter_person_id');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '62b4903b-3cb3-447a-9f30-3c43da79bb9d', ei."ID", '06ed94d8-4607-4061-888e-788ffafca023', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'idx_auto_mj_fkey_issue_reporter_person_id' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '612e9cac-0b0c-49c4-9142-c6a3f4b44d13', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '386b6e33-998d-47d6-906c-abdc589a0382', ei."ID", '06ed94d8-4607-4061-888e-788ffafca023', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Issue_ReporterPersonID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '31e2b35b-be86-4574-a5a2-8582e1801c85', '65e7dad5-9930-4140-9a38-2184eb0097da', 'idx_auto_mj_fkey_issue_source_entity_id', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'idx_auto_mj_fkey_issue_source_entity_id');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '3d896b27-ac2a-4429-9c7e-6937aa60c4d9', ei."ID", '9d602c66-9fb5-4514-9ed6-7b530012ae3a', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'idx_auto_mj_fkey_issue_source_entity_id' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '0aa08178-df4f-4768-bcdd-aadf36beddfc', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_AUTO_MJ_FKEY_Issue_SourceEntityID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Issue_SourceEntityID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '602f326c-480c-4be8-b4a2-e8e154c99936', ei."ID", '9d602c66-9fb5-4514-9ed6-7b530012ae3a', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Issue_SourceEntityID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'db6d49db-fb9e-4c88-bfe3-89d0baec5f87', '65e7dad5-9930-4140-9a38-2184eb0097da', 'idx_auto_mj_fkey_issue_status_id', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'idx_auto_mj_fkey_issue_status_id');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '516665ac-d30d-4c1b-a30f-373e4630a791', ei."ID", '2963d2bc-0473-47a0-be0a-0e1bd925928b', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'idx_auto_mj_fkey_issue_status_id' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'cbe49224-e6b7-4619-8f1f-5a009da65f0c', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_AUTO_MJ_FKEY_Issue_StatusID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_Issue_StatusID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'e130b0b3-45d2-4a40-9e58-e75d2f48a6ba', ei."ID", '2963d2bc-0473-47a0-be0a-0e1bd925928b', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_Issue_StatusID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7b5a0d79-3978-4c5c-be37-951c83acc4a4', '65e7dad5-9930-4140-9a38-2184eb0097da', 'pk_issue', 'BTree', 'btree', true, true, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'pk_issue');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '1dea4927-1b2a-4d36-a583-eb42544a57ae', ei."ID", 'd3cf7eac-3527-47dd-87dd-da8744cda808', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'pk_issue' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4d818b26-1ebf-449f-901e-1ac8a83aaaa0', '65e7dad5-9930-4140-9a38-2184eb0097da', 'uq_issue_issuenumber', 'BTree', 'btree', true, false, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'uq_issue_issuenumber');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '40b9522c-d18d-43a2-a012-1e47dddfbe52', ei."ID", 'adddcc67-6c31-4e40-8c22-aaaf2e9eb165', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'uq_issue_issuenumber' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '374f86f9-fc9a-4f43-8975-54e6d54d11a8', '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b', 'IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '23e3435e-bdc2-4f00-818d-96e50ce52df8', ei."ID", '31762b00-ece7-4760-ac10-b11d53793fbc', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_IssueComment_AuthorPersonID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '465b3ccd-83e1-4a61-b658-6b66bf5e2b32', '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b', 'IDX_AUTO_MJ_FKEY_IssueComment_IssueID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_IssueComment_IssueID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c4b3e0b8-2f62-4832-ae03-e0899589b7bd', ei."ID", 'bb65e98f-c7c3-41bc-a268-5added0d5f5f', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_IssueComment_IssueID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '1a045abd-0d47-4bb9-8b92-90b71e24c765', '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b', 'pk_issuecomment', 'BTree', 'btree', true, true, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b' AND existing."Name" = 'pk_issuecomment');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9a2b1018-bed0-4d0d-b3a6-58ee6e6b49df', ei."ID", '56419321-e23c-44ae-92e5-60060382f4fa', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b' AND ei."Name" = 'pk_issuecomment' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '6afb0ded-b786-4af9-a8a4-321c0d2652b8', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '9e0cebd3-ee29-457f-a744-7f84b38e07c6', ei."ID", '6c0b349f-4042-42b6-b8f9-b9d4a681de80', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_DefaultTaskTypeID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '4d0ac503-39e2-4a4f-b508-107b6e2e0535', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c68cc932-a9e1-4f5d-995f-e915ba07463e', ei."ID", 'ae7027e2-994b-45ec-9f35-220a7664ab85', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnAssignActionID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '028d819c-212b-4031-a81a-b80eb450cf5a', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '8a515be7-0d7c-47a2-8b0d-3d47607048cb', ei."ID", '569d75f7-f081-4bc2-8990-321b8b9d92b6', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnCloseActionID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '6873980c-60a0-455f-afc2-d00110a4438a', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'b54995ea-b61e-4ada-8b32-6fb17ccb759f', ei."ID", '86b9ec44-d8da-4540-9638-db50f4d92bc4', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnCreateActionID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '7646268b-92cd-4efc-bf80-380797d34127', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID', 'BTree', 'btree', false, false, false, NULL, false, 'CodeGen', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND existing."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c928e6af-44fd-4b9c-8bec-48edaf966200', ei."ID", '7d858a44-3534-468d-9e48-be4c8dc93052', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND ei."Name" = 'IDX_AUTO_MJ_FKEY_IssueType_OnStatusChangeActionID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'eced9754-9a3a-4430-a1a3-bf7f290172b5', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'pk_issuetype', 'BTree', 'btree', true, true, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND existing."Name" = 'pk_issuetype');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'c1c213e6-9e73-4e47-809a-d84927ae67e6', ei."ID", 'e6f9e9bb-4c8a-45b7-94db-452b255dc1a1', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND ei."Name" = 'pk_issuetype' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'f42c93b6-252a-4a59-8cd8-7fc8f230f0b0', 'b08fb976-cc72-4dac-b950-a5c86dd04267', 'uq_issuetype_name', 'BTree', 'btree', true, false, false, NULL, false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND existing."Name" = 'uq_issuetype_name');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '99b97e0b-28f2-45b0-83b3-363e56fe4fc4', ei."ID", '1b4a00a6-7843-49c4-93f3-d5c13272070b', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267' AND ei."Name" = 'uq_issuetype_name' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

/* SQL text to set default column width where needed */
-- (live CodeGen SP omitted in baked PG migration)
/* SQL text to sync schema info from database schemas */
-- (live CodeGen SP omitted in baked PG migration)
/* Index for Foreign Keys for Issue */
-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: Index for Foreign Keys
-- Generated at: 2026-12-14T03:31:49.095Z
-- ============================================================
-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'IssueTypeID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_issue_type_id"
            ON "__mj_bizappsissues"."Issue" ("IssueTypeID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'StatusID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_status_id"
            ON "__mj_bizappsissues"."Issue" ("StatusID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'ReporterPersonID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_reporter_person_id"
            ON "__mj_bizappsissues"."Issue" ("ReporterPersonID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'AssigneeEntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_assignee_entity_id"
            ON "__mj_bizappsissues"."Issue" ("AssigneeEntityID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'AssigneeRecordID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_assignee_record_id"
            ON "__mj_bizappsissues"."Issue" ("AssigneeRecordID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SourceEntityID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_source_entity_id"
            ON "__mj_bizappsissues"."Issue" ("SourceEntityID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'SourceRecordID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_source_record_id"
            ON "__mj_bizappsissues"."Issue" ("SourceRecordID");
    END IF;
END
$$;

-- Skipped when another non-partial index already leads with the column.
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_index ix
        INNER JOIN pg_class t ON t.oid = ix.indrelid
        INNER JOIN pg_namespace n ON n.oid = t.relnamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND t.relname = 'Issue'
          AND ix.indpred IS NULL
          AND ix.indnkeyatts >= 1
              AND ix.indkey[0] = (SELECT a.attnum FROM pg_attribute a WHERE a.attrelid = t.oid AND a.attname = 'CreatedByPersonID')
    ) THEN
        CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_created_by_person_id"
            ON "__mj_bizappsissues"."Issue" ("CreatedByPersonID");
    END IF;
END
$$;

/* Base View SQL for MJ_BizApps_Issues: Issues */
-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: vwIssuesGenerated
-- Generated at: 2026-12-14T03:31:49.096Z
-- ============================================================

------------------------------------------------------------
----- BASE VIEW FOR ENTITY:      MJ_BizApps_Issues: Issues
-----               SCHEMA:      __mj_bizappsissues
-----               BASE TABLE:  Issue
-----               PRIMARY KEY: ID
------------------------------------------------------------
DO $vw_regen$
DECLARE
  vsql CONSTANT TEXT := $vsql$CREATE OR REPLACE VIEW "__mj_bizappsissues"."vwIssuesGenerated"
AS
SELECT
    i.*,
    mjBizAppsIssuesIssueType_IssueTypeID."Name" AS "IssueType",
    mjBizAppsIssuesIssueStatus_StatusID."Name" AS "Status",
    mjBizAppsCommonPerson_ReporterPersonID."DisplayName" AS "ReporterPerson",
    MJEntity_AssigneeEntityID."Name" AS "AssigneeEntity",
    MJEntity_SourceEntityID."Name" AS "SourceEntity",
    mjBizAppsCommonPerson_CreatedByPersonID."DisplayName" AS "CreatedByPerson",
    mjBizAppsCommonOrganization_OrganizationID."Name" AS "Organization"
FROM
    "__mj_bizappsissues"."Issue" AS i
LEFT OUTER JOIN
    "__mj_bizappsissues"."IssueType" AS mjBizAppsIssuesIssueType_IssueTypeID
  ON
    "i"."IssueTypeID" = mjBizAppsIssuesIssueType_IssueTypeID."ID"
LEFT OUTER JOIN
    "__mj_bizappsissues"."IssueStatus" AS mjBizAppsIssuesIssueStatus_StatusID
  ON
    "i"."StatusID" = mjBizAppsIssuesIssueStatus_StatusID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Person" AS mjBizAppsCommonPerson_ReporterPersonID
  ON
    "i"."ReporterPersonID" = mjBizAppsCommonPerson_ReporterPersonID."ID"
LEFT OUTER JOIN
    __mj."Entity" AS MJEntity_AssigneeEntityID
  ON
    "i"."AssigneeEntityID" = MJEntity_AssigneeEntityID."ID"
LEFT OUTER JOIN
    __mj."Entity" AS MJEntity_SourceEntityID
  ON
    "i"."SourceEntityID" = MJEntity_SourceEntityID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Person" AS mjBizAppsCommonPerson_CreatedByPersonID
  ON
    "i"."CreatedByPersonID" = mjBizAppsCommonPerson_CreatedByPersonID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Organization" AS mjBizAppsCommonOrganization_OrganizationID
  ON
    "i"."OrganizationID" = mjBizAppsCommonOrganization_OrganizationID."ID"
$vsql$;
  v_target_reloptions TEXT[];
  v_needs_rls_opts BOOLEAN := FALSE;
  rec RECORD;
BEGIN
  SELECT c.reloptions INTO v_target_reloptions
  FROM pg_catalog.pg_class c
  JOIN pg_catalog.pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = '__mj_bizappsissues'
    AND c.relname = 'vwIssuesGenerated'
    AND c.relkind = 'v';

  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappsissues', 'vwIssuesGenerated', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappsissues'
        AND vc.relname = 'vwIssuesGenerated'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappsissues', 'vwIssuesGenerated');
  END IF;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants + reloptions BEFORE the drop and replay
  -- them afterward (best-effort). Without this, on a fresh-DB replay where
  -- one entity's wrapper triggers (e.g. vwAIModelTypes shape changed since
  -- baseline V202605021056), CASCADE wipes downstream views (vwAIModels)
  -- that the wrapper for this entity doesn't know how to recreate, and
  -- those views stay permanently missing.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_deps (
    schema_name TEXT,
    view_name   TEXT,
    relkind     CHAR(1),
    definition  TEXT,
    grants_sql  TEXT,
    reloptions  TEXT[],
    depth       INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_deps;

  -- Every view that DROP ... CASCADE removes: direct dependents AND theirs, transitively.
  -- Capturing only direct dependents restored vwTestRuns after a vwTestSuiteRuns regen but
  -- not vwConversations / vwConversationDetails, which select from vwTestRuns — they and their
  -- CRUD functions stayed permanently missing. depth is the LONGEST path from the target, so
  -- replaying in depth order always recreates a view after every view it reads.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_dep_oids (
    view_oid OID,
    depth    INT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_dep_oids;
  INSERT INTO _vw_regen_dep_oids (view_oid, depth)
  WITH RECURSIVE deps(view_oid, depth) AS (
      SELECT DISTINCT dc.oid, 1
      FROM pg_depend d
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      JOIN pg_class tc ON tc.oid = d.refobjid
      JOIN pg_namespace tn ON tn.oid = tc.relnamespace
      WHERE tn.nspname = '__mj_bizappsissues'
        AND tc.relname = 'vwIssuesGenerated'
        AND tc.relkind IN ('v', 'm')
        AND dc.oid <> tc.oid
    UNION
      SELECT dc.oid, deps.depth + 1
      FROM deps
      JOIN pg_depend d ON d.refobjid = deps.view_oid
      JOIN pg_rewrite r ON r.oid = d.objid AND d.classid = 'pg_rewrite'::regclass
      JOIN pg_class dc ON dc.oid = r.ev_class AND dc.relkind IN ('v', 'm')
      WHERE dc.oid <> deps.view_oid
        AND deps.depth < 50
  )
  SELECT view_oid, MAX(depth) FROM deps GROUP BY view_oid;

  -- Capture dependent FUNCTIONS too. CASCADE drops every function with
  -- RETURNS SETOF <view> (the codegen-emitted spCreate/spUpdate/spDelete
  -- pattern) when the target view is dropped. Without restoring them,
  -- post-codegen CRUD validation reports those routines as missing —
  -- e.g. "MJ: Recommendation Items → missing create routine
  -- spCreateRecommendationItem" — even though the next codegen pass
  -- emits them. The restored definitions are pg_get_functiondef() output
  -- which is a complete CREATE OR REPLACE FUNCTION statement plus a
  -- trailing semicolon; replaying them verbatim recreates the function
  -- with its original body, parameter list, and return type.
  CREATE TEMP TABLE IF NOT EXISTS _vw_regen_fn_deps (
    schema_name TEXT,
    fn_name     TEXT,
    fn_oid      OID,
    definition  TEXT
  ) ON COMMIT DROP;
  DELETE FROM _vw_regen_fn_deps;

  -- Capture dependents. NOTES on the grants_sql build:
  --   - Resolve role name via pg_get_userbyid(oid) — returns the bare,
  --     unquoted role name (or 'unknown (OID=N)' if the oid no longer
  --     exists). pg_get_userbyid is a public catalog function available to
  --     every database user, including unprivileged accounts on managed
  --     PostgreSQL services (Amazon RDS, Azure Database for PostgreSQL,
  --     Cloud SQL) where pg_authid is restricted to the rds_superuser /
  --     azure_pg_admin / cloudsqlsuperuser group. Earlier revisions joined
  --     to pg_authid which works on self-hosted PG but fails with
  --     "permission denied for table pg_authid" on managed services.
  --   - The earlier (broken) approach cast (aclexplode).grantee::regrole::text
  --     which RETURNS the role name pre-quoted when it contains uppercase
  --     (e.g. cdp_Developer comes back already wrapped); calling quote_ident
  --     on the already-quoted string double-wrapped and the GRANT failed at
  --     replay with "role does not exist". Using
  --     pg_get_userbyid returns a bare name and lets quote_ident wrap it
  --     correctly exactly once.
  --   - PUBLIC is grantee oid 0; pg_get_userbyid(0) returns 'unknown
  --     (OID=0)' so handle the PUBLIC case explicitly and use it as the
  --     literal 'PUBLIC' rather than quote_ident on the synthetic name.
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, reloptions, depth)
  SELECT
      dn.nspname,
      dc.relname,
      dc.relkind,
      pg_get_viewdef(dc.oid),
      (SELECT string_agg(
          'GRANT ' || g.privilege || ' ON ' || quote_ident(dn.nspname) || '.' || quote_ident(dc.relname) ||
          ' TO ' || (CASE WHEN g.grantee_oid = 0 THEN 'PUBLIC' ELSE quote_ident(pg_get_userbyid(g.grantee_oid)) END) || ';',
          E'
')
       FROM (
           SELECT (aclexplode(dc.relacl)).grantee AS grantee_oid,
                  (aclexplode(dc.relacl)).privilege_type AS privilege
       ) g
       WHERE g.privilege IN ('SELECT', 'INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER')),
      dc.reloptions,
      o.depth
  FROM _vw_regen_dep_oids o
  JOIN pg_class dc ON dc.oid = o.view_oid
  JOIN pg_namespace dn ON dn.oid = dc.relnamespace;

  -- Capture dependent functions. Two paths matter on PG:
  --   1. Functions whose RETURN type references the view (RETURNS SETOF
  --      <view>) — pg_depend records this as type=pg_type → pg_class.
  --   2. Functions whose body references the view (used by sql functions
  --      and by some plpgsql edge cases) — pg_depend records this as
  --      pg_proc → pg_class.
  -- pg_get_functiondef returns a complete CREATE OR REPLACE FUNCTION
  -- statement that we replay verbatim. We DO include RETURNS-only
  -- references because that's the dominant codegen pattern (sp* CRUD
  -- functions all RETURNS SETOF the matching vwX).
  -- The set is the target view plus every view captured above, because CASCADE drops the
  -- functions of each of them, not only the target's.
  INSERT INTO _vw_regen_fn_deps (schema_name, fn_name, fn_oid, definition)
  SELECT DISTINCT
      pn.nspname,
      pp.proname,
      pp.oid,
      pg_get_functiondef(pp.oid)
  FROM pg_proc pp
  JOIN pg_namespace pn ON pn.oid = pp.pronamespace
  WHERE pp.prokind IN ('f', 'p')
    AND EXISTS (
      SELECT 1
      FROM pg_class c
      WHERE (c.oid IN (SELECT view_oid FROM _vw_regen_dep_oids)
             OR c.oid = (SELECT tc.oid FROM pg_class tc
                         JOIN pg_namespace tn ON tn.oid = tc.relnamespace
                         WHERE tn.nspname = '__mj_bizappsissues'
                           AND tc.relname = 'vwIssuesGenerated'
                           AND tc.relkind IN ('v', 'm')))
        AND (pp.prorettype = c.reltype
             OR EXISTS (SELECT 1 FROM pg_depend d
                        WHERE d.classid = 'pg_proc'::regclass
                          AND d.objid = pp.oid
                          AND d.refobjid = c.oid))
  );

  DROP VIEW IF EXISTS "__mj_bizappsissues"."vwIssuesGenerated" CASCADE;
  EXECUTE vsql;
  IF v_target_reloptions IS NOT NULL AND array_length(v_target_reloptions, 1) > 0 THEN
    EXECUTE format('ALTER VIEW %I.%I SET (%s)', '__mj_bizappsissues', 'vwIssuesGenerated', array_to_string(v_target_reloptions, ', '));
  END IF;
  SELECT EXISTS (
    WITH RECURSIVE ref_objs(obj_oid) AS (
      SELECT DISTINCT d.refobjid
      FROM pg_catalog.pg_class vc
      JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = vc.oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE vn.nspname = '__mj_bizappsissues'
        AND vc.relname = 'vwIssuesGenerated'
        AND vc.relkind = 'v'
        AND d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> vc.oid
      UNION
      SELECT DISTINCT d.refobjid
      FROM ref_objs ro
      JOIN pg_catalog.pg_rewrite rw ON rw.ev_class = ro.obj_oid
      JOIN pg_catalog.pg_depend d ON d.objid = rw.oid
      WHERE d.classid = 'pg_catalog.pg_rewrite'::regclass
        AND d.refclassid = 'pg_catalog.pg_class'::regclass
        AND d.deptype = 'n'
        AND d.refobjid <> ro.obj_oid
    )
    SELECT 1
    FROM ref_objs ro
    JOIN pg_catalog.pg_class tc ON tc.oid = ro.obj_oid
    WHERE tc.relkind IN ('r', 'p')
      AND tc.relrowsecurity = TRUE
      AND EXISTS (
        SELECT 1 FROM pg_catalog.pg_policy p
        WHERE p.polrelid = tc.oid
          AND p.polname LIKE 'pol_rls_%'
          AND p.polcmd = 'r'
          AND COALESCE(pg_catalog.obj_description(p.oid, 'pg_policy'), '') NOT LIKE '%PassThrough%'
      )
  ) INTO v_needs_rls_opts;
  IF v_needs_rls_opts THEN
    EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', '__mj_bizappsissues', 'vwIssuesGenerated');
  END IF;

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql, reloptions FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
        IF rec.reloptions IS NOT NULL AND array_length(rec.reloptions, 1) > 0 THEN
          EXECUTE format('ALTER VIEW %I.%I SET (%s)', rec.schema_name, rec.view_name, array_to_string(rec.reloptions, ', '));
        END IF;
        IF v_needs_rls_opts AND rec.view_name NOT ILIKE '%_Unfiltered' THEN
          EXECUTE format('ALTER VIEW %I.%I SET (security_invoker = true, security_barrier = true)', rec.schema_name, rec.view_name);
        END IF;
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent %.%: %', rec.schema_name, rec.view_name, SQLERRM;
    END;

    IF rec.grants_sql IS NOT NULL THEN
      BEGIN
        EXECUTE rec.grants_sql;
      EXCEPTION WHEN OTHERS THEN
        RAISE NOTICE 'Best-effort grant restore skipped %.%: %', rec.schema_name, rec.view_name, SQLERRM;
      END;
    END IF;
  END LOOP;

  -- Replay captured dependent functions AFTER all dependent views are
  -- restored — most codegen-emitted sp* functions reference both the
  -- target view AND the dependent views in their bodies/return types.
  -- Wrapped per-function in its own savepoint so a single failure
  -- doesn't poison subsequent restores or the just-recreated target.
  FOR rec IN SELECT schema_name, fn_name, definition FROM _vw_regen_fn_deps LOOP
    BEGIN
      EXECUTE rec.definition;
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'Best-effort restore skipped dependent function %.%: %', rec.schema_name, rec.fn_name, SQLERRM;
    END;
  END LOOP;

  DROP TABLE _vw_regen_deps;
  DROP TABLE _vw_regen_dep_oids;
  DROP TABLE _vw_regen_fn_deps;
END $vw_regen$;

-- Recreate layered custom base view vwIssues over updated vwIssuesGenerated BEFORE spCreateIssue / spUpdateIssue
DROP VIEW IF EXISTS __mj_bizappsissues."vwIssues" CASCADE;
CREATE VIEW __mj_bizappsissues."vwIssues" AS
SELECT
    g.*,
    CASE
        WHEN COALESCE(c."CommentsCount", 0) >= 3 THEN 'Escalated'
        ELSE 'Standard'
    END AS "IsCriticalEscalation",
    COALESCE(c."CommentsCount", 0) AS "CommentsCount",
    CASE WHEN g."AssigneeRecordID" IS NOT NULL THEN 1 ELSE 0 END AS "HasAssignee",
    COALESCE(LENGTH(g."Title"), 0) AS "TitleLength",
    COALESCE(LENGTH(g."Description"), 0) AS "DescriptionLength"
FROM __mj_bizappsissues."vwIssuesGenerated" g
LEFT JOIN (
    SELECT "IssueID", COUNT(*)::INT AS "CommentsCount"
    FROM __mj_bizappsissues."IssueComment"
    GROUP BY "IssueID"
) c ON c."IssueID" = g."ID";


DO $if_view_exists$
BEGIN
  IF to_regclass('"__mj_bizappsissues"."vwIssues"') IS NOT NULL THEN
    EXECUTE 'REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Developer'') THEN
        EXECUTE ''REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM "cdp_Developer"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Integration'') THEN
        EXECUTE ''REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM "cdp_Integration"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_UI'') THEN
        EXECUTE ''REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM "cdp_UI"'';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Developer'') THEN
        EXECUTE ''GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Developer"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Integration'') THEN
        EXECUTE ''GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Integration"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_UI'') THEN
        EXECUTE ''GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_UI"'';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = ''__mj_bizappsissues''
          AND vc.relname = ''vwIssues''
          AND vc.relkind = ''v''
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN (''security_invoker=true'', ''security_invoker=on'', ''security_invoker=1'')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Developer'') THEN
            EXECUTE ''GRANT SELECT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"'';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Integration'') THEN
            EXECUTE ''GRANT SELECT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"'';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_UI'') THEN
            EXECUTE ''GRANT SELECT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"'';
        END IF;
    END IF;
END $$;';
  END IF;
END
$if_view_exists$;

/* Base View Permissions SQL for MJ_BizApps_Issues: Issues */
-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: Permissions for vwIssues
-- Generated at: 2026-12-14T03:31:49.097Z
-- ============================================================

DO $if_view_exists$
BEGIN
  IF to_regclass('"__mj_bizappsissues"."vwIssues"') IS NOT NULL THEN
    EXECUTE 'REVOKE SELECT, INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Developer'') THEN
        EXECUTE ''REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM "cdp_Developer"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Integration'') THEN
        EXECUTE ''REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM "cdp_Integration"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_UI'') THEN
        EXECUTE ''REVOKE INSERT, UPDATE, DELETE ON "__mj_bizappsissues"."vwIssues" FROM "cdp_UI"'';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Developer'') THEN
        EXECUTE ''GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Developer"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Integration'') THEN
        EXECUTE ''GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Integration"'';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_UI'') THEN
        EXECUTE ''GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_UI"'';
    END IF;
END $$;
REVOKE SELECT ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM pg_catalog.pg_class vc
        JOIN pg_catalog.pg_namespace vn ON vn.oid = vc.relnamespace
        WHERE vn.nspname = ''__mj_bizappsissues''
          AND vc.relname = ''vwIssues''
          AND vc.relkind = ''v''
          AND EXISTS (
              SELECT 1
              FROM unnest(vc.reloptions) AS opt
              WHERE lower(opt) IN (''security_invoker=true'', ''security_invoker=on'', ''security_invoker=1'')
          )
    ) THEN
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Developer'') THEN
            EXECUTE ''GRANT SELECT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"'';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_Integration'') THEN
            EXECUTE ''GRANT SELECT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"'';
        END IF;
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = ''cdp_UI'') THEN
            EXECUTE ''GRANT SELECT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"'';
        END IF;
    END IF;
END $$;';
  END IF;
END
$if_view_exists$;

/* spCreate SQL for MJ_BizApps_Issues: Issues */
-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: spCreateIssue
-- Generated at: 2026-12-14T03:31:49.097Z
-- ============================================================

------------------------------------------------------------
----- CREATE FUNCTION FOR Issue
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spCreateIssue'
               AND pronamespace = '__mj_bizappsissues'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappsissues"."spCreateIssue"(
    p_id UUID DEFAULT NULL,
    p_issuenumber_clear boolean DEFAULT false,
    p_issuenumber varchar(50) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_issuetypeid UUID DEFAULT NULL,
    p_statusid UUID DEFAULT NULL,
    p_severity varchar(20) DEFAULT NULL,
    p_priority varchar(20) DEFAULT NULL,
    p_reporterpersonid_clear boolean DEFAULT false,
    p_reporterpersonid UUID DEFAULT NULL,
    p_reporteremail_clear boolean DEFAULT false,
    p_reporteremail varchar(320) DEFAULT NULL,
    p_assigneeentityid_clear boolean DEFAULT false,
    p_assigneeentityid UUID DEFAULT NULL,
    p_assigneerecordid_clear boolean DEFAULT false,
    p_assigneerecordid varchar(450) DEFAULT NULL,
    p_sourceentityid_clear boolean DEFAULT false,
    p_sourceentityid UUID DEFAULT NULL,
    p_sourcerecordid_clear boolean DEFAULT false,
    p_sourcerecordid varchar(450) DEFAULT NULL,
    p_appscope_clear boolean DEFAULT false,
    p_appscope varchar(255) DEFAULT NULL,
    p_resolvedat_clear boolean DEFAULT false,
    p_resolvedat TIMESTAMPTZ DEFAULT NULL,
    p_closedat_clear boolean DEFAULT false,
    p_closedat TIMESTAMPTZ DEFAULT NULL,
    p_createdbypersonid_clear boolean DEFAULT false,
    p_createdbypersonid UUID DEFAULT NULL,
    p_predictedcriticalescalationprobability_clear boolean DEFAULT false,
    p_predictedcriticalescalationprobability decimal(5, 4) DEFAULT NULL,
    p_predictedescalationriskband_clear boolean DEFAULT false,
    p_predictedescalationriskband varchar(20) DEFAULT NULL,
    p_predictedescalationscoredat_clear boolean DEFAULT false,
    p_predictedescalationscoredat TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappsissues"."vwIssues" AS $$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO "__mj_bizappsissues"."Issue"
        (
            "ID",
            "IssueNumber",
                "Title",
                "Description",
                "IssueTypeID",
                "StatusID",
                "Severity",
                "Priority",
                "ReporterPersonID",
                "ReporterEmail",
                "AssigneeEntityID",
                "AssigneeRecordID",
                "SourceEntityID",
                "SourceRecordID",
                "AppScope",
                "ResolvedAt",
                "ClosedAt",
                "CreatedByPersonID",
                "PredictedCriticalEscalationProbability",
                "PredictedEscalationRiskBand",
                "PredictedEscalationScoredAt"
        )
    VALUES
        (
            v_new_id,
            CASE WHEN p_issuenumber_clear = true THEN NULL ELSE COALESCE(p_issuenumber, NULL) END,
                p_title,
                CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, NULL) END,
                p_issuetypeid,
                p_statusid,
                COALESCE(p_severity, 'Medium'),
                COALESCE(p_priority, 'Medium'),
                CASE WHEN p_reporterpersonid_clear = true THEN NULL ELSE COALESCE(p_reporterpersonid, NULL) END,
                CASE WHEN p_reporteremail_clear = true THEN NULL ELSE COALESCE(p_reporteremail, NULL) END,
                CASE WHEN p_assigneeentityid_clear = true THEN NULL ELSE COALESCE(p_assigneeentityid, NULL) END,
                CASE WHEN p_assigneerecordid_clear = true THEN NULL ELSE COALESCE(p_assigneerecordid, NULL) END,
                CASE WHEN p_sourceentityid_clear = true THEN NULL ELSE COALESCE(p_sourceentityid, NULL) END,
                CASE WHEN p_sourcerecordid_clear = true THEN NULL ELSE COALESCE(p_sourcerecordid, NULL) END,
                CASE WHEN p_appscope_clear = true THEN NULL ELSE COALESCE(p_appscope, NULL) END,
                CASE WHEN p_resolvedat_clear = true THEN NULL ELSE COALESCE(p_resolvedat, NULL) END,
                CASE WHEN p_closedat_clear = true THEN NULL ELSE COALESCE(p_closedat, NULL) END,
                CASE WHEN p_createdbypersonid_clear = true THEN NULL ELSE COALESCE(p_createdbypersonid, NULL) END,
                CASE WHEN p_predictedcriticalescalationprobability_clear = true THEN NULL ELSE COALESCE(p_predictedcriticalescalationprobability, NULL) END,
                CASE WHEN p_predictedescalationriskband_clear = true THEN NULL ELSE COALESCE(p_predictedescalationriskband, NULL) END,
                CASE WHEN p_predictedescalationscoredat_clear = true THEN NULL ELSE COALESCE(p_predictedescalationscoredat, NULL) END
        )
    ;

    RETURN QUERY
    SELECT * FROM "__mj_bizappsissues"."vwIssues"
    WHERE "ID" = v_new_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND p.proname = 'spCreateIssue'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
    END IF;
END $$;

/* spCreate Permissions for MJ_BizApps_Issues: Issues */
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND p.proname = 'spCreateIssue'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE INSERT ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_Developer"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_Integration"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_UI"';
        EXECUTE 'GRANT INSERT ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
    END IF;
END $$;

/* spUpdate SQL for MJ_BizApps_Issues: Issues */
-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: spUpdateIssue
-- Generated at: 2026-12-14T03:31:49.098Z
-- ============================================================

------------------------------------------------------------
----- UPDATE FUNCTION FOR Issue
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spUpdateIssue'
               AND pronamespace = '__mj_bizappsissues'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappsissues"."spUpdateIssue"(
    p_id UUID,
    p_issuenumber_clear boolean DEFAULT false,
    p_issuenumber varchar(50) DEFAULT NULL,
    p_title varchar(500) DEFAULT NULL,
    p_description_clear boolean DEFAULT false,
    p_description TEXT DEFAULT NULL,
    p_issuetypeid UUID DEFAULT NULL,
    p_statusid UUID DEFAULT NULL,
    p_severity varchar(20) DEFAULT NULL,
    p_priority varchar(20) DEFAULT NULL,
    p_reporterpersonid_clear boolean DEFAULT false,
    p_reporterpersonid UUID DEFAULT NULL,
    p_reporteremail_clear boolean DEFAULT false,
    p_reporteremail varchar(320) DEFAULT NULL,
    p_assigneeentityid_clear boolean DEFAULT false,
    p_assigneeentityid UUID DEFAULT NULL,
    p_assigneerecordid_clear boolean DEFAULT false,
    p_assigneerecordid varchar(450) DEFAULT NULL,
    p_sourceentityid_clear boolean DEFAULT false,
    p_sourceentityid UUID DEFAULT NULL,
    p_sourcerecordid_clear boolean DEFAULT false,
    p_sourcerecordid varchar(450) DEFAULT NULL,
    p_appscope_clear boolean DEFAULT false,
    p_appscope varchar(255) DEFAULT NULL,
    p_resolvedat_clear boolean DEFAULT false,
    p_resolvedat TIMESTAMPTZ DEFAULT NULL,
    p_closedat_clear boolean DEFAULT false,
    p_closedat TIMESTAMPTZ DEFAULT NULL,
    p_createdbypersonid_clear boolean DEFAULT false,
    p_createdbypersonid UUID DEFAULT NULL,
    p_predictedcriticalescalationprobability_clear boolean DEFAULT false,
    p_predictedcriticalescalationprobability decimal(5, 4) DEFAULT NULL,
    p_predictedescalationriskband_clear boolean DEFAULT false,
    p_predictedescalationriskband varchar(20) DEFAULT NULL,
    p_predictedescalationscoredat_clear boolean DEFAULT false,
    p_predictedescalationscoredat TIMESTAMPTZ DEFAULT NULL
) RETURNS SETOF "__mj_bizappsissues"."vwIssues" AS $$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE "__mj_bizappsissues"."Issue"
    SET
        "IssueNumber" = CASE WHEN p_issuenumber_clear = true THEN NULL ELSE COALESCE(p_issuenumber, "IssueNumber") END,
        "Title" = COALESCE(p_title, "Title"),
        "Description" = CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, "Description") END,
        "IssueTypeID" = COALESCE(p_issuetypeid, "IssueTypeID"),
        "StatusID" = COALESCE(p_statusid, "StatusID"),
        "Severity" = COALESCE(p_severity, "Severity"),
        "Priority" = COALESCE(p_priority, "Priority"),
        "ReporterPersonID" = CASE WHEN p_reporterpersonid_clear = true THEN NULL ELSE COALESCE(p_reporterpersonid, "ReporterPersonID") END,
        "ReporterEmail" = CASE WHEN p_reporteremail_clear = true THEN NULL ELSE COALESCE(p_reporteremail, "ReporterEmail") END,
        "AssigneeEntityID" = CASE WHEN p_assigneeentityid_clear = true THEN NULL ELSE COALESCE(p_assigneeentityid, "AssigneeEntityID") END,
        "AssigneeRecordID" = CASE WHEN p_assigneerecordid_clear = true THEN NULL ELSE COALESCE(p_assigneerecordid, "AssigneeRecordID") END,
        "SourceEntityID" = CASE WHEN p_sourceentityid_clear = true THEN NULL ELSE COALESCE(p_sourceentityid, "SourceEntityID") END,
        "SourceRecordID" = CASE WHEN p_sourcerecordid_clear = true THEN NULL ELSE COALESCE(p_sourcerecordid, "SourceRecordID") END,
        "AppScope" = CASE WHEN p_appscope_clear = true THEN NULL ELSE COALESCE(p_appscope, "AppScope") END,
        "ResolvedAt" = CASE WHEN p_resolvedat_clear = true THEN NULL ELSE COALESCE(p_resolvedat, "ResolvedAt") END,
        "ClosedAt" = CASE WHEN p_closedat_clear = true THEN NULL ELSE COALESCE(p_closedat, "ClosedAt") END,
        "CreatedByPersonID" = CASE WHEN p_createdbypersonid_clear = true THEN NULL ELSE COALESCE(p_createdbypersonid, "CreatedByPersonID") END,
        "PredictedCriticalEscalationProbability" = CASE WHEN p_predictedcriticalescalationprobability_clear = true THEN NULL ELSE COALESCE(p_predictedcriticalescalationprobability, "PredictedCriticalEscalationProbability") END,
        "PredictedEscalationRiskBand" = CASE WHEN p_predictedescalationriskband_clear = true THEN NULL ELSE COALESCE(p_predictedescalationriskband, "PredictedEscalationRiskBand") END,
        "PredictedEscalationScoredAt" = CASE WHEN p_predictedescalationscoredat_clear = true THEN NULL ELSE COALESCE(p_predictedescalationscoredat, "PredictedEscalationScoredAt") END,
        "__mj_UpdatedAt" = NOW()
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        -- Nothing was updated, return empty result set
        RETURN;
    END IF;

    -- Return the updated record from the base view
    RETURN QUERY
    SELECT * FROM "__mj_bizappsissues"."vwIssues"
    WHERE "ID" = p_id;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND p.proname = 'spUpdateIssue'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "IssueNumber", "Title", "Description", "IssueTypeID", "StatusID", "Severity", "Priority", "ReporterPersonID", "ReporterEmail", "AssigneeEntityID", "AssigneeRecordID", "SourceEntityID", "SourceRecordID", "AppScope", "ResolvedAt", "ClosedAt", "CreatedByPersonID", "PredictedCriticalEscalationProbability", "PredictedEscalationRiskBand", "PredictedEscalationScoredAt") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "IssueNumber", "Title", "Description", "IssueTypeID", "StatusID", "Severity", "Priority", "ReporterPersonID", "ReporterEmail", "AssigneeEntityID", "AssigneeRecordID", "SourceEntityID", "SourceRecordID", "AppScope", "ResolvedAt", "ClosedAt", "CreatedByPersonID", "PredictedCriticalEscalationProbability", "PredictedEscalationRiskBand", "PredictedEscalationScoredAt") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "IssueNumber", "Title", "Description", "IssueTypeID", "StatusID", "Severity", "Priority", "ReporterPersonID", "ReporterEmail", "AssigneeEntityID", "AssigneeRecordID", "SourceEntityID", "SourceRecordID", "AppScope", "ResolvedAt", "ClosedAt", "CreatedByPersonID", "PredictedCriticalEscalationProbability", "PredictedEscalationRiskBand", "PredictedEscalationScoredAt") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
    END IF;
END $$;


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the Issue table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappsissues"."fn_trg_update_issue"()
RETURNS TRIGGER AS $$
BEGIN
    IF NEW."__mj_UpdatedAt" IS NOT DISTINCT FROM OLD."__mj_UpdatedAt" THEN
        NEW."__mj_UpdatedAt" := NOW();
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_issue" ON "__mj_bizappsissues"."Issue";

CREATE TRIGGER "trg_update_issue"
BEFORE UPDATE ON "__mj_bizappsissues"."Issue"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappsissues"."fn_trg_update_issue"();

/* spUpdate Permissions for MJ_BizApps_Issues: Issues */
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND p.proname = 'spUpdateIssue'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
    END LOOP;
END $$;
REVOKE UPDATE ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_Developer"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID", "IssueNumber", "Title", "Description", "IssueTypeID", "StatusID", "Severity", "Priority", "ReporterPersonID", "ReporterEmail", "AssigneeEntityID", "AssigneeRecordID", "SourceEntityID", "SourceRecordID", "AppScope", "ResolvedAt", "ClosedAt", "CreatedByPersonID", "PredictedCriticalEscalationProbability", "PredictedEscalationRiskBand", "PredictedEscalationScoredAt") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_Integration"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID", "IssueNumber", "Title", "Description", "IssueTypeID", "StatusID", "Severity", "Priority", "ReporterPersonID", "ReporterEmail", "AssigneeEntityID", "AssigneeRecordID", "SourceEntityID", "SourceRecordID", "AppScope", "ResolvedAt", "ClosedAt", "CreatedByPersonID", "PredictedCriticalEscalationProbability", "PredictedEscalationRiskBand", "PredictedEscalationScoredAt") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_UI"';
        EXECUTE 'GRANT UPDATE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
        EXECUTE 'GRANT SELECT ("ID", "IssueNumber", "Title", "Description", "IssueTypeID", "StatusID", "Severity", "Priority", "ReporterPersonID", "ReporterEmail", "AssigneeEntityID", "AssigneeRecordID", "SourceEntityID", "SourceRecordID", "AppScope", "ResolvedAt", "ClosedAt", "CreatedByPersonID", "PredictedCriticalEscalationProbability", "PredictedEscalationRiskBand", "PredictedEscalationScoredAt") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_UI"';
    END IF;
END $$;

/* spDelete SQL for MJ_BizApps_Issues: Issues */
-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: spDeleteIssue
-- Generated at: 2026-12-14T03:31:49.099Z
-- ============================================================

------------------------------------------------------------
----- DELETE FUNCTION FOR Issue
------------------------------------------------------------
DO $do$
DECLARE r RECORD;
BEGIN
    FOR r IN SELECT oid::regprocedure AS sig
             FROM pg_proc
             WHERE proname = 'spDeleteIssue'
               AND pronamespace = '__mj_bizappsissues'::regnamespace
    LOOP
        EXECUTE 'DROP FUNCTION ' || r.sig::text;
    END LOOP;
END
$do$;

CREATE OR REPLACE FUNCTION "__mj_bizappsissues"."spDeleteIssue"(
    p_id UUID
) RETURNS TABLE("ID" UUID) AS $$
#variable_conflict use_column
DECLARE
    v_affected_count INTEGER;
BEGIN

    DELETE FROM "__mj_bizappsissues"."Issue"
    WHERE "ID" = p_id;

    GET DIAGNOSTICS v_affected_count = ROW_COUNT;

    IF v_affected_count = 0 THEN
        RETURN QUERY SELECT NULL::UUID AS "ID";
    ELSE
        RETURN QUERY SELECT p_id AS "ID";
    END IF;
END;
$$ LANGUAGE plpgsql;
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND p.proname = 'spDeleteIssue'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappsissues"."Issue" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spDeleteIssue" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spDeleteIssue" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
    END IF;
END $$;

/* spDelete Permissions for MJ_BizApps_Issues: Issues */
DO $$
DECLARE
    r RECORD;
BEGIN
    FOR r IN
        SELECT p.oid::regprocedure AS sig
        FROM pg_catalog.pg_proc p
        JOIN pg_catalog.pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = '__mj_bizappsissues'
          AND p.proname = 'spDeleteIssue'
          AND p.prokind IN ('f', 'p')
    LOOP
        EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM PUBLIC', r.sig);
        IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
            EXECUTE format('REVOKE EXECUTE ON ROUTINE %s FROM %I', r.sig, 'cdp_UI');
        END IF;
    END LOOP;
END $$;
REVOKE DELETE ON TABLE "__mj_bizappsissues"."Issue" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_UI') THEN
        EXECUTE 'REVOKE DELETE ON TABLE "__mj_bizappsissues"."Issue" FROM "cdp_UI"';
    END IF;
END $$;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Developer') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spDeleteIssue" TO "cdp_Developer"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Developer"';
    END IF;
    IF EXISTS (SELECT 1 FROM pg_catalog.pg_roles WHERE rolname = 'cdp_Integration') THEN
        EXECUTE 'GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spDeleteIssue" TO "cdp_Integration"';
        EXECUTE 'GRANT DELETE ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
        EXECUTE 'GRANT SELECT ("ID") ON TABLE "__mj_bizappsissues"."Issue" TO "cdp_Integration"';
    END IF;
END $$;

/* SQL text to update entity field related entity name field map for entity field ID bb65e98f-c7c3-41bc-a268-5added0d5f5f */
-- (live CodeGen SP omitted in baked PG migration)
/* SQL text to delete unneeded entity fields */
-- (live CodeGen SP omitted in baked PG migration)
/* SQL text to insert 7 new entity field(s) */

      
         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            '2201f43c-d54e-45a8-8100-ba7aae3c8b7f',
            '65e7dad5-9930-4140-9a38-2184eb0097da', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da'),
            'OrganizationID',
            'Organization ID',
            'Optional organization (from MJ_BizApps_Common: Organizations) that owns or is the subject of this issue for multi-client service delivery and reporting.',
            'uniqueidentifier',
            16,
            0,
            0,
            true,
            NULL,
            false,
            true,
            false,
            false,
            'c70448f9-9792-41d7-a82c-784b66429d54',
            'ID',
            false,
            false,
            true,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

      
         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            '588c0502-7d69-4b08-bd36-e505246d6354',
            '65e7dad5-9930-4140-9a38-2184eb0097da', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da'),
            'FirstResponseDueAt',
            'First Response Due At',
            'SLA target timestamp by which an initial human or automated substantive response must be recorded on this issue.',
            'datetimeoffset',
            10,
            34,
            7,
            true,
            NULL,
            false,
            true,
            false,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

      
         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            'e465855e-ea7c-4c9f-acd7-8ed3a2d2134e',
            '65e7dad5-9930-4140-9a38-2184eb0097da', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da'),
            'ResolutionDueAt',
            'Resolution Due At',
            'SLA target timestamp by which this issue must reach a resolved status.',
            'datetimeoffset',
            10,
            34,
            7,
            true,
            NULL,
            false,
            true,
            false,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

      
         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            '2efa7859-2778-42e5-923c-e96a88e91592',
            '65e7dad5-9930-4140-9a38-2184eb0097da', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da'),
            'FirstRespondedAt',
            'First Responded At',
            'Timestamp when the first substantive response was recorded on this issue, used alongside FirstResponseDueAt to measure SLA attainment.',
            'datetimeoffset',
            10,
            34,
            7,
            true,
            NULL,
            false,
            true,
            false,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

      
         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            '09e878b0-eb00-4ad8-a30a-e0a9df29200e',
            '65e7dad5-9930-4140-9a38-2184eb0097da', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da'),
            'ExternalSyncKey',
            'External Sync Key',
            'Optional external ticketing identifier (e.g. ServiceNow sys_id, Jira key, Autotask ticket number) when mirroring this issue with an external system.',
            'nvarchar',
            510,
            0,
            0,
            true,
            NULL,
            false,
            true,
            false,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

      
         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            '747c5826-9c93-40c0-a555-4596dba71994',
            '65e7dad5-9930-4140-9a38-2184eb0097da', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da'),
            'ExternalSyncProvider',
            'External Sync Provider',
            'Optional identifier of the external ticketing provider associated with ExternalSyncKey (e.g. ServiceNow, Jira, Zendesk, Autotask).',
            'nvarchar',
            200,
            0,
            0,
            true,
            NULL,
            false,
            true,
            false,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

      
         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            'a89e02fb-5705-415d-ae77-4dc8fae35494',
            '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b', -- Entity: MJ_BizApps_Issues: Issue Comments
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '7124a46d-ea35-4c8b-bbbb-f19287ed0f9b'),
            'Issue',
            'Issue',
            NULL,
            'nvarchar',
            100,
            0,
            0,
            true,
            NULL,
            false,
            false,
            true,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;


         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            'eb7f87d2-a232-46a5-9ae8-c76ad3de8efc',
            'b08fb976-cc72-4dac-b950-a5c86dd04267', -- Entity: MJ_BizApps_Issues: Issue Types
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = 'b08fb976-cc72-4dac-b950-a5c86dd04267'),
            'ExtensionEntity',
            'Extension Entity',
            'Optional MemberJunction Entity name (e.g. MJ_ManagedIT: Managed IT Tickets) of the disjoint 1-level IS-A child of MJ_BizApps_Issues: Issues provisioned for issues of this type. Read declaratively by Issue SubtypeSelector (IssueTypeID.ExtensionEntity).',
            'nvarchar',
            510,
            0,
            0,
            true,
            NULL,
            false,
            true,
            false,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

         INSERT INTO __mj."EntityField"
         (
            "ID",
            "EntityID",
            "Sequence",
            "Name",
            "DisplayName",
            "Description",
            "Type",
            "Length",
            "Precision",
            "Scale",
            "AllowsNull",
            "DefaultValue",
            "AutoIncrement",
            "AllowUpdateAPI",
            "IsVirtual",
            "IsComputed",
            "RelatedEntityID",
            "RelatedEntityFieldName",
            "IsNameField",
            "IncludeInUserSearchAPI",
            "IncludeRelatedEntityNameFieldInBaseView",
            "DefaultInView",
            "IsPrimaryKey",
            "IsUnique",
            "RelatedEntityDisplayType",
            "__mj_CreatedAt",
            "__mj_UpdatedAt"
         )
         VALUES
         (
            'f82e6560-5072-4976-a3ff-6751eaa97587',
            '65e7dad5-9930-4140-9a38-2184eb0097da', -- Entity: MJ_BizApps_Issues: Issues
            (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM __mj."EntityField" WHERE "EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da'),
            'Organization',
            'Organization',
            NULL,
            'nvarchar',
            510,
            0,
            0,
            true,
            NULL,
            false,
            false,
            true,
            false,
            NULL,
            NULL,
            false,
            false,
            false,
            false,
            false,
            false,
            'Search',
            NOW(),
            NOW()
         )
      ON CONFLICT DO NOTHING;

/* SQL to fix virtual field nullability */

UPDATE __mj."EntityField" vf
SET "AllowsNull" = fk."AllowsNull"
FROM __mj."EntityField" fk
WHERE vf."IsVirtual" = true
  AND fk."IsVirtual" = false
  AND vf."EntityID" = fk."EntityID"
  AND fk."RelatedEntityID" IS NOT NULL
  AND (
     (LENGTH(fk."Name") > 2
      AND LOWER(vf."Name") = LOWER(LEFT(fk."Name", LENGTH(fk."Name") - 2)))
     OR
     (LENGTH(fk."Name") > 2
      AND LOWER(vf."Name") = LOWER(LEFT(fk."Name", LENGTH(fk."Name") - 2) || '_Virtual'))
     OR
     (fk."RelatedEntityNameFieldMap" IS NOT NULL
      AND fk."RelatedEntityNameFieldMap" != ''
      AND LOWER(vf."Name") = LOWER(fk."RelatedEntityNameFieldMap"))
  )
  AND vf."AllowsNull" != fk."AllowsNull";

/* SQL text to update existing entity fields from schema (2 scoped entities) */
-- (live CodeGen SP omitted in baked PG migration)
/* SQL text to sync entity indexes (3 added, 0 updated, 0 removed) */
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '9c58af8c-d67e-4a14-bcbf-e284872bf00f', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_Issue_ExternalSync', 'BTree', 'btree', false, false, false, '(("ExternalSyncProvider" IS NOT NULL) AND ("ExternalSyncKey" IS NOT NULL))', false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_Issue_ExternalSync');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f728cb8e-6c49-41ab-a056-90b3db989697', ei."ID", '747c5826-9c93-40c0-a555-4596dba71994', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_Issue_ExternalSync' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '81c67bd3-8eb3-421e-af6e-89146d1a3fb9', ei."ID", '09e878b0-eb00-4ad8-a30a-e0a9df29200e', NULL, 2, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_Issue_ExternalSync' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ea131725-e5d3-417c-ac0b-ebed77ed41be', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_Issue_OrganizationID', 'BTree', 'btree', false, false, false, '("OrganizationID" IS NOT NULL)', false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_Issue_OrganizationID');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '87b46955-3861-4939-99f7-3afdb1ab8713', ei."ID", '2201f43c-d54e-45a8-8100-ba7aae3c8b7f', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_Issue_OrganizationID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '83cada48-a8f5-4986-bbbb-d8c4b4e11021', '65e7dad5-9930-4140-9a38-2184eb0097da', 'IDX_Issue_SLA_Deadlines', 'BTree', 'btree', false, false, false, '("ResolvedAt" IS NULL)', false, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM __mj."EntityIndex" existing WHERE existing."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND existing."Name" = 'IDX_Issue_SLA_Deadlines');
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '066f9f4f-c9e7-4723-855d-393decc713b3', ei."ID", '588c0502-7d69-4b08-bd36-e505246d6354', NULL, 1, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_Issue_SLA_Deadlines' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);
INSERT INTO __mj."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT 'f025d044-e4b9-446d-8470-52ea51961e31', ei."ID", 'e465855e-ea7c-4c9f-acd7-8ed3a2d2134e', NULL, 2, 'Key', 'ASC' FROM __mj."EntityIndex" ei WHERE ei."EntityID" = '65e7dad5-9930-4140-9a38-2184eb0097da' AND ei."Name" = 'IDX_Issue_SLA_Deadlines' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM __mj."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

/* SQL text to set default column width where needed */
-- (live CodeGen SP omitted in baked PG migration)



-- ===================== IssueType View & CRUD (ExtensionEntity) =====================

DROP VIEW IF EXISTS __mj_bizappsissues."vwIssueTypes" CASCADE;
CREATE VIEW __mj_bizappsissues."vwIssueTypes" AS
SELECT
    i."ID",
    i."Name",
    i."Description",
    i."IconClass",
    i."DefaultPriority",
    i."DefaultTaskTypeID",
    i."OnCreateActionID",
    i."OnStatusChangeActionID",
    i."OnAssignActionID",
    i."OnCloseActionID",
    i."IsActive",
    i."__mj_CreatedAt",
    i."__mj_UpdatedAt",
    i."ExtensionEntity",
    mjbizappstaskstasktype_defaulttasktypeid."Name" AS "DefaultTaskType",
    mjaction_oncreateactionid."Name" AS "OnCreateAction",
    mjaction_onstatuschangeactionid."Name" AS "OnStatusChangeAction",
    mjaction_onassignactionid."Name" AS "OnAssignAction",
    mjaction_oncloseactionid."Name" AS "OnCloseAction"
FROM __mj_bizappsissues."IssueType" i
LEFT JOIN __mj_bizappstasks."TaskType" mjbizappstaskstasktype_defaulttasktypeid
    ON i."DefaultTaskTypeID" = mjbizappstaskstasktype_defaulttasktypeid."ID"
LEFT JOIN __mj."Action" mjaction_oncreateactionid
    ON i."OnCreateActionID" = mjaction_oncreateactionid."ID"
LEFT JOIN __mj."Action" mjaction_onstatuschangeactionid
    ON i."OnStatusChangeActionID" = mjaction_onstatuschangeactionid."ID"
LEFT JOIN __mj."Action" mjaction_onassignactionid
    ON i."OnAssignActionID" = mjaction_onassignactionid."ID"
LEFT JOIN __mj."Action" mjaction_oncloseactionid
    ON i."OnCloseActionID" = mjaction_oncloseactionid."ID";

CREATE OR REPLACE FUNCTION __mj_bizappsissues."spCreateIssueType"(
    p_id uuid DEFAULT NULL::uuid,
    p_name character varying DEFAULT NULL::character varying,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL::text,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass character varying DEFAULT NULL::character varying,
    p_defaultpriority character varying DEFAULT NULL::character varying,
    p_defaulttasktypeid_clear boolean DEFAULT false,
    p_defaulttasktypeid uuid DEFAULT NULL::uuid,
    p_oncreateactionid_clear boolean DEFAULT false,
    p_oncreateactionid uuid DEFAULT NULL::uuid,
    p_onstatuschangeactionid_clear boolean DEFAULT false,
    p_onstatuschangeactionid uuid DEFAULT NULL::uuid,
    p_onassignactionid_clear boolean DEFAULT false,
    p_onassignactionid uuid DEFAULT NULL::uuid,
    p_oncloseactionid_clear boolean DEFAULT false,
    p_oncloseactionid uuid DEFAULT NULL::uuid,
    p_isactive boolean DEFAULT NULL::boolean,
    p_extensionentity_clear boolean DEFAULT false,
    p_extensionentity character varying DEFAULT NULL::character varying
)
RETURNS SETOF __mj_bizappsissues."vwIssueTypes"
LANGUAGE plpgsql
AS $function$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappsissues."IssueType" (
        "ID", "Name", "Description", "IconClass", "DefaultPriority",
        "DefaultTaskTypeID", "OnCreateActionID", "OnStatusChangeActionID",
        "OnAssignActionID", "OnCloseActionID", "IsActive", "ExtensionEntity"
    ) VALUES (
        v_new_id,
        p_name,
        CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, NULL) END,
        CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, NULL) END,
        COALESCE(p_defaultpriority, 'Medium'),
        CASE WHEN p_defaulttasktypeid_clear = true THEN NULL ELSE COALESCE(p_defaulttasktypeid, NULL) END,
        CASE WHEN p_oncreateactionid_clear = true THEN NULL ELSE COALESCE(p_oncreateactionid, NULL) END,
        CASE WHEN p_onstatuschangeactionid_clear = true THEN NULL ELSE COALESCE(p_onstatuschangeactionid, NULL) END,
        CASE WHEN p_onassignactionid_clear = true THEN NULL ELSE COALESCE(p_onassignactionid, NULL) END,
        CASE WHEN p_oncloseactionid_clear = true THEN NULL ELSE COALESCE(p_oncloseactionid, NULL) END,
        COALESCE(p_isactive, true),
        CASE WHEN p_extensionentity_clear = true THEN NULL ELSE COALESCE(p_extensionentity, NULL) END
    );
    RETURN QUERY SELECT * FROM __mj_bizappsissues."vwIssueTypes" WHERE "ID" = v_new_id;
END;
$function$;

CREATE OR REPLACE FUNCTION __mj_bizappsissues."spUpdateIssueType"(
    p_id uuid,
    p_name character varying DEFAULT NULL::character varying,
    p_description_clear boolean DEFAULT false,
    p_description text DEFAULT NULL::text,
    p_iconclass_clear boolean DEFAULT false,
    p_iconclass character varying DEFAULT NULL::character varying,
    p_defaultpriority character varying DEFAULT NULL::character varying,
    p_defaulttasktypeid_clear boolean DEFAULT false,
    p_defaulttasktypeid uuid DEFAULT NULL::uuid,
    p_oncreateactionid_clear boolean DEFAULT false,
    p_oncreateactionid uuid DEFAULT NULL::uuid,
    p_onstatuschangeactionid_clear boolean DEFAULT false,
    p_onstatuschangeactionid uuid DEFAULT NULL::uuid,
    p_onassignactionid_clear boolean DEFAULT false,
    p_onassignactionid uuid DEFAULT NULL::uuid,
    p_oncloseactionid_clear boolean DEFAULT false,
    p_oncloseactionid uuid DEFAULT NULL::uuid,
    p_isactive boolean DEFAULT NULL::boolean,
    p_extensionentity_clear boolean DEFAULT false,
    p_extensionentity character varying DEFAULT NULL::character varying
)
RETURNS SETOF __mj_bizappsissues."vwIssueTypes"
LANGUAGE plpgsql
AS $function$
BEGIN
    UPDATE __mj_bizappsissues."IssueType"
    SET
        "Name" = COALESCE(p_name, "Name"),
        "Description" = CASE WHEN p_description_clear = true THEN NULL ELSE COALESCE(p_description, "Description") END,
        "IconClass" = CASE WHEN p_iconclass_clear = true THEN NULL ELSE COALESCE(p_iconclass, "IconClass") END,
        "DefaultPriority" = COALESCE(p_defaultpriority, "DefaultPriority"),
        "DefaultTaskTypeID" = CASE WHEN p_defaulttasktypeid_clear = true THEN NULL ELSE COALESCE(p_defaulttasktypeid, "DefaultTaskTypeID") END,
        "OnCreateActionID" = CASE WHEN p_oncreateactionid_clear = true THEN NULL ELSE COALESCE(p_oncreateactionid, "OnCreateActionID") END,
        "OnStatusChangeActionID" = CASE WHEN p_onstatuschangeactionid_clear = true THEN NULL ELSE COALESCE(p_onstatuschangeactionid, "OnStatusChangeActionID") END,
        "OnAssignActionID" = CASE WHEN p_onassignactionid_clear = true THEN NULL ELSE COALESCE(p_onassignactionid, "OnAssignActionID") END,
        "OnCloseActionID" = CASE WHEN p_oncloseactionid_clear = true THEN NULL ELSE COALESCE(p_oncloseactionid, "OnCloseActionID") END,
        "IsActive" = COALESCE(p_isactive, "IsActive"),
        "ExtensionEntity" = CASE WHEN p_extensionentity_clear = true THEN NULL ELSE COALESCE(p_extensionentity, "ExtensionEntity") END
    WHERE "ID" = p_id;
    RETURN QUERY SELECT * FROM __mj_bizappsissues."vwIssueTypes" WHERE "ID" = p_id;
END;
$function$;

-- ===================== vwIssueComments & IssueComment CRUD (Issue virtual field parity) =====================

DROP VIEW IF EXISTS __mj_bizappsissues."vwIssueComments" CASCADE;
CREATE VIEW __mj_bizappsissues."vwIssueComments" AS
SELECT
    i."ID",
    i."IssueID",
    i."Body",
    i."AuthorPersonID",
    i."AuthorEmail",
    i."Source",
    i."__mj_CreatedAt",
    i."__mj_UpdatedAt",
    mjbizappsissuesissue_issueid."IssueNumber" AS "Issue",
    mjbizappscommonperson_authorpersonid."DisplayName" AS "AuthorPerson"
FROM __mj_bizappsissues."IssueComment" i
LEFT JOIN __mj_bizappsissues."Issue" mjbizappsissuesissue_issueid
    ON i."IssueID" = mjbizappsissuesissue_issueid."ID"
LEFT JOIN __mj_bizappscommon."Person" mjbizappscommonperson_authorpersonid
    ON i."AuthorPersonID" = mjbizappscommonperson_authorpersonid."ID";

DO $$ BEGIN GRANT SELECT ON __mj_bizappsissues."vwIssueComments" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;

CREATE OR REPLACE FUNCTION __mj_bizappsissues."spCreateIssueComment"(
    p_id uuid DEFAULT NULL::uuid,
    p_issueid uuid DEFAULT NULL::uuid,
    p_body text DEFAULT NULL::text,
    p_authorpersonid_clear boolean DEFAULT false,
    p_authorpersonid uuid DEFAULT NULL::uuid,
    p_authoremail_clear boolean DEFAULT false,
    p_authoremail character varying DEFAULT NULL::character varying,
    p_source character varying DEFAULT NULL::character varying
)
RETURNS SETOF __mj_bizappsissues."vwIssueComments"
LANGUAGE plpgsql
AS $function$
DECLARE
    v_new_id UUID;
BEGIN
    v_new_id := COALESCE(p_id, gen_random_uuid());
    INSERT INTO __mj_bizappsissues."IssueComment"
        (
            "ID",
            "IssueID",
            "Body",
            "AuthorPersonID",
            "AuthorEmail",
            "Source"
        )
    VALUES
        (
            v_new_id,
            p_issueid,
            p_body,
            CASE WHEN p_authorpersonid_clear = true THEN NULL ELSE COALESCE(p_authorpersonid, NULL) END,
            CASE WHEN p_authoremail_clear = true THEN NULL ELSE COALESCE(p_authoremail, NULL) END,
            COALESCE(p_source, 'internal')
        );

    RETURN QUERY
    SELECT * FROM __mj_bizappsissues."vwIssueComments"
    WHERE "ID" = v_new_id;
END;
$function$;

CREATE OR REPLACE FUNCTION __mj_bizappsissues."spUpdateIssueComment"(
    p_id uuid,
    p_issueid uuid DEFAULT NULL::uuid,
    p_body text DEFAULT NULL::text,
    p_authorpersonid_clear boolean DEFAULT false,
    p_authorpersonid uuid DEFAULT NULL::uuid,
    p_authoremail_clear boolean DEFAULT false,
    p_authoremail character varying DEFAULT NULL::character varying,
    p_source character varying DEFAULT NULL::character varying
)
RETURNS SETOF __mj_bizappsissues."vwIssueComments"
LANGUAGE plpgsql
AS $function$
DECLARE
    v_updated_count INTEGER;
BEGIN
    UPDATE __mj_bizappsissues."IssueComment"
    SET
        "IssueID" = COALESCE(p_issueid, "IssueID"),
        "Body" = COALESCE(p_body, "Body"),
        "AuthorPersonID" = CASE WHEN p_authorpersonid_clear = true THEN NULL ELSE COALESCE(p_authorpersonid, "AuthorPersonID") END,
        "AuthorEmail" = CASE WHEN p_authoremail_clear = true THEN NULL ELSE COALESCE(p_authoremail, "AuthorEmail") END,
        "Source" = COALESCE(p_source, "Source")
    WHERE
        "ID" = p_id;

    GET DIAGNOSTICS v_updated_count = ROW_COUNT;

    IF v_updated_count = 0 THEN
        RETURN;
    END IF;

    RETURN QUERY
    SELECT * FROM __mj_bizappsissues."vwIssueComments"
    WHERE "ID" = p_id;
END;
$function$;

DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappsissues."spCreateIssueComment" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
DO $$ BEGIN GRANT EXECUTE ON FUNCTION __mj_bizappsissues."spUpdateIssueComment" TO "cdp_UI", "cdp_Developer", "cdp_Integration"; EXCEPTION WHEN others THEN NULL; END $$;
