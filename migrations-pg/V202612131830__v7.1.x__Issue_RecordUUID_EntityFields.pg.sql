-- ============================================================================
-- MemberJunction PostgreSQL Migration
-- Converted from SQL Server using TypeScript conversion pipeline
-- ============================================================================

-- Extensions
-- None required: UUID defaults use the built-in gen_random_uuid() (PostgreSQL 13+).

-- Schema
--
-- The schema name is emitted UNQUOTED, so PostgreSQL folds it to lowercase. That is deliberate and
-- self-consistent: everything downstream in a converted migration refers to it unquoted too, so
-- both definition and lookup land on the same folded name.
--
-- DOWNSTREAM NOTE for the build engineer: a PostgreSQL database that was populated by an EARLIER
-- converter — one that emitted a quoted, case-preserved name — already holds that mixed-case
-- schema: for a target named MySchema_Name, the quoted "MySchema_Name". Re-converting against
-- that database creates a SECOND, empty schema myschema_name rather than reusing the existing
-- one, because IF NOT EXISTS compares the folded name and finds no match. The repo's own committed
-- migrations-pg files are unaffected (the only quoted CREATE SCHEMAs there are the four pg_dump
-- baselines, which this path does not produce), so this is an open-app / downstream concern, not
-- one for this repo's Flyway history.
CREATE SCHEMA IF NOT EXISTS __mj_BizAppsIssues;
SET search_path TO __mj_BizAppsIssues, public;

-- Ensure backslashes in string literals are treated literally (not as escape sequences)
SET standard_conforming_strings = on;

-- NOTE: Earlier converter versions made INTEGER to BOOLEAN cast implicit by
-- modifying the system catalog so SS-style INSERT INTO bool_col VALUES (1)
-- would work. That modification required pg_catalog write privileges, which
-- managed PG (RDS, Aurora, Cloud SQL, Azure) does not grant. As of v5.30 all
-- bulk INSERTs are emitted with native TRUE/FALSE values directly, so the
-- cast modification is no longer needed. Removed to support managed-PG
-- installs out of the box.


-- ===================== Data (INSERT/UPDATE/DELETE) =====================

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'edf5d68e-701b-4023-9ad4-236c5287d0e8' OR ("EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND "Name" = 'AssigneeRecordUUID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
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
        'edf5d68e-701b-4023-9ad4-236c5287d0e8',
        '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- "Entity": "MJ_BizApps_Issues": "Issues"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
        'AssigneeRecordUUID',
        'Assignee Record UUID',
        'Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.',
        'UUID',
        16,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        TRUE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'ea485dbf-e3af-4397-be6f-193f4c499dcb' OR ("EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND "Name" = 'SourceRecordUUID')
    ) THEN
        INSERT INTO ${mjSchema}."EntityField"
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
        'ea485dbf-e3af-4397-be6f-193f4c499dcb',
        '65E7DAD5-9930-4140-9A38-2184EB0097DA', -- "Entity": "MJ_BizApps_Issues": "Issues"
        (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA'),
        'SourceRecordUUID',
        'Source Record UUID',
        'Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.',
        'UUID',
        16,
        0,
        0,
        TRUE,
        NULL,
        FALSE,
        FALSE,
        TRUE,
        TRUE,
        NULL,
        NULL,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        FALSE,
        'Search',
        NOW(),
        NOW()
        );
    END IF;
END $$;

DELETE FROM ${mjSchema}."EntityIndexField" WHERE "EntityIndexID" IN (SELECT ei."ID" FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei."Name" = 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID' AND ei."Status" = 'Active');

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT '471255ea-4b99-46b3-92a3-c10a470ce28f', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, '([AssigneeEntityID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing."Name" = 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '5fe658f3-f350-40c8-b09e-d0d1d979a104', ei."ID", '5D649C62-6589-43F0-AFFD-E3F9E3268CC8', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei."Name" = 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '11ab3a0f-c932-44b0-b133-f6501d59c76c', ei."ID", 'EDF5D68E-701B-4023-9AD4-236C5287D0E8', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei."Name" = 'IDX_Issue_AssigneeEntityID_AssigneeRecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

DELETE FROM ${mjSchema}."EntityIndexField" WHERE "EntityIndexID" IN (SELECT ei."ID" FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei."Name" = 'IDX_Issue_SourceEntityID_SourceRecordUUID' AND ei."Status" = 'Active');

INSERT INTO ${mjSchema}."EntityIndex" ("ID", "EntityID", "Name", "IndexType", "NativeType", "IsUnique", "IsPrimaryKey", "IsClustered", "FilterDefinition", "HasExpressions", "Source", "Status", "Description") SELECT 'ded3a9ef-8d04-4dba-b65f-f01d29aead52', '65E7DAD5-9930-4140-9A38-2184EB0097DA', 'IDX_Issue_SourceEntityID_SourceRecordUUID', 'BTree', 'NONCLUSTERED', FALSE, FALSE, FALSE, '([SourceEntityID] IS NOT NULL)', FALSE, 'Database', 'Active', NULL WHERE NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndex" existing WHERE existing."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND existing."Name" = 'IDX_Issue_SourceEntityID_SourceRecordUUID');

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '2b435e62-7609-4bf9-895b-2e1cfc80e968', ei."ID", '9D602C66-9FB5-4514-9ED6-7B530012AE3A', NULL, 1, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei."Name" = 'IDX_Issue_SourceEntityID_SourceRecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 1);

INSERT INTO ${mjSchema}."EntityIndexField" ("ID", "EntityIndexID", "EntityFieldID", "Expression", "Sequence", "Role", "SortDirection") SELECT '732e32ec-a079-473d-8a6e-ed3492a9ee1d', ei."ID", 'EA485DBF-E3AF-4397-BE6F-193F4C499DCB', NULL, 2, 'Key', 'ASC' FROM ${mjSchema}."EntityIndex" ei WHERE ei."EntityID" = '65E7DAD5-9930-4140-9A38-2184EB0097DA' AND ei."Name" = 'IDX_Issue_SourceEntityID_SourceRecordUUID' AND ei."Status" = 'Active' AND NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityIndexField" existingField WHERE existingField."EntityIndexID" = ei."ID" AND existingField."Sequence" = 2);

/* SQL text to set default column width where needed */

UPDATE ${mjSchema}."EntityField"
SET 
   "Category" = 'Stakeholders',
   "GeneratedFormSection" = 'Category'
WHERE 
   "ID" = 'EDF5D68E-701B-4023-9AD4-236C5287D0E8';

-- UPDATE Entity Field Category Info MJ_BizApps_Issues: Issues.SourceRecordUUID

UPDATE ${mjSchema}."EntityField"
SET 
   "Category" = 'Context',
   "GeneratedFormSection" = 'Category'
WHERE 
   "ID" = 'EA485DBF-E3AF-4397-BE6F-193F4C499DCB';

/* Refresh custom base views for modified entities so schema changes are picked up */


-- ===================== Comments =====================

COMMENT ON COLUMN __mj_BizAppsIssues."Issue"."AssigneeRecordUUID" IS 'Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.';

COMMENT ON COLUMN __mj_BizAppsIssues."Issue"."SourceRecordUUID" IS 'Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.';


-- ===================== Other =====================

/*************************************************************************************
 * CODEGEN OUTPUT
 *
 * Everything below this banner was generated by the MemberJunction CodeGen tool
 * (`mj codegen`, MJ 6.3.0-edge.4) after the descriptions above were applied. It holds:
 * the EntityField inserts for Issue.AssigneeRecordUUID and Issue.SourceRecordUUID,
 * the EntityField/EntityIndex metadata sync, their field categories, and the refresh
 * of vwIssuesGenerated and vwIssues.
 *
 * Only the sections for these two fields are kept, verbatim. The rest of the run is
 * left out because it goes beyond #130 and cannot ship as is (see docs/migrations.md):
 *   - vwIssueComments gains an `Issue` column and an Issue Comments.Issue EntityField.
 *     This release's generated entity and GraphQL code lack that field, so comment
 *     saves would fail ("Cannot query field Issue") until that code is regenerated.
 *   - vwIssuesGenerated's IssueType and IssueStatus joins become LEFT OUTER JOIN, and
 *     spCreateIssue, spUpdateIssue and spCreateIssueComment get a new result lookup.
 *   - The common schema is written as a literal name where released migrations use
 *     the mjSchema placeholder, which would need a hand edit.
 * The full regeneration is tracked in MemberJunction/bizapps-issues#133.
 *
 * Do NOT edit this section by hand. If the hand-written part above changes, re-run
 * CodeGen and replace this whole section.
 *************************************************************************************/

/* SQL text to update existing entities from schema */

-- WARNING: sp_refreshview '__mj_BizAppsIssues.vwIssuesGenerated' has no PostgreSQL equivalent; rebuild the view with CREATE OR REPLACE VIEW so it carries the new columns
