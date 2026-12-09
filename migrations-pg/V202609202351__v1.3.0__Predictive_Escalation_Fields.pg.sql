-- =============================================================================
-- PostgreSQL counterpart of migrations/V202609202351__v1.3.0__Predictive_Escalation_Fields.sql
-- BizAppsIssues: Add Predictive Escalation Outcome Columns & Layered Base Views
-- Materialized columns for Predictive Studio issue escalation classification and
-- engineered relational & temporal training features computed via layered vwIssues.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE SCHEMA IF NOT EXISTS __mj_bizappsissues;
SET search_path TO __mj_bizappsissues, public;
SET standard_conforming_strings = on;

---------------------------------------------------------------------------
-- 1. Issue: Add materialized prediction fields
---------------------------------------------------------------------------
ALTER TABLE __mj_bizappsissues."Issue"
    ADD COLUMN "PredictedCriticalEscalationProbability" DECIMAL(5, 4) NULL,
    ADD COLUMN "PredictedEscalationRiskBand" VARCHAR(20) NULL,
    ADD COLUMN "PredictedEscalationScoredAt" TIMESTAMPTZ NULL;

ALTER TABLE __mj_bizappsissues."Issue"
    ADD CONSTRAINT "CK_Issue_PredictedEscalationRiskBand"
        CHECK ("PredictedEscalationRiskBand" IN ('Low', 'Medium', 'High', 'Critical'));

COMMENT ON COLUMN __mj_bizappsissues."Issue"."PredictedCriticalEscalationProbability"
    IS 'Predicted probability (0.0000 - 1.0000) that this issue escalates to critical or high back-and-forth severity.';
COMMENT ON COLUMN __mj_bizappsissues."Issue"."PredictedEscalationRiskBand"
    IS 'Operational escalation risk tier: Low (<0.30), Medium (0.30-0.70), High (>0.70), or Critical (>=0.90).';
COMMENT ON COLUMN __mj_bizappsissues."Issue"."PredictedEscalationScoredAt"
    IS 'Timestamp when this issue was last scored by the predictive escalation model.';

---------------------------------------------------------------------------
-- 2. Establish Layered Base Views for Issues
---------------------------------------------------------------------------
UPDATE ${mjSchema}."Entity"
   SET "BaseViewGenerated" = FALSE,
       "GeneratedBaseViewName" = 'vwIssuesGenerated'
 WHERE "Name" = 'MJ_BizApps_Issues: Issues'
   AND ("BaseViewGenerated" <> FALSE
        OR "GeneratedBaseViewName" IS NULL
        OR "GeneratedBaseViewName" <> 'vwIssuesGenerated');

-- spCreateIssue and spUpdateIssue return vwIssues rows, so PostgreSQL will not drop the view while
-- they exist. CASCADE drops those two functions; the CodeGen section below recreates them.
DROP VIEW IF EXISTS __mj_bizappsissues."vwIssues" CASCADE;
DROP VIEW IF EXISTS __mj_bizappsissues."vwIssuesGenerated";

CREATE VIEW __mj_bizappsissues."vwIssuesGenerated"
AS
SELECT
    i.*,
    mjBizAppsIssuesIssueType_IssueTypeID."Name" AS "IssueType",
    mjBizAppsIssuesIssueStatus_StatusID."Name" AS "Status",
    mjBizAppsCommonPerson_ReporterPersonID."DisplayName" AS "ReporterPerson",
    MJEntity_AssigneeEntityID."Name" AS "AssigneeEntity",
    MJEntity_SourceEntityID."Name" AS "SourceEntity",
    mjBizAppsCommonPerson_CreatedByPersonID."DisplayName" AS "CreatedByPerson"
FROM
    __mj_bizappsissues."Issue" AS i
INNER JOIN
    __mj_bizappsissues."IssueType" AS mjBizAppsIssuesIssueType_IssueTypeID
  ON
    i."IssueTypeID" = mjBizAppsIssuesIssueType_IssueTypeID."ID"
INNER JOIN
    __mj_bizappsissues."IssueStatus" AS mjBizAppsIssuesIssueStatus_StatusID
  ON
    i."StatusID" = mjBizAppsIssuesIssueStatus_StatusID."ID"
LEFT OUTER JOIN
    __mj_bizappscommon."Person" AS mjBizAppsCommonPerson_ReporterPersonID
  ON
    i."ReporterPersonID" = mjBizAppsCommonPerson_ReporterPersonID."ID"
LEFT OUTER JOIN
    ${mjSchema}."Entity" AS MJEntity_AssigneeEntityID
  ON
    i."AssigneeEntityID" = MJEntity_AssigneeEntityID."ID"
LEFT OUTER JOIN
    ${mjSchema}."Entity" AS MJEntity_SourceEntityID
  ON
    i."SourceEntityID" = MJEntity_SourceEntityID."ID"
LEFT OUTER JOIN
    __mj_bizappscommon."Person" AS mjBizAppsCommonPerson_CreatedByPersonID
  ON
    i."CreatedByPersonID" = mjBizAppsCommonPerson_CreatedByPersonID."ID";

CREATE VIEW __mj_bizappsissues."vwIssues"
AS
SELECT
    g.*,
    -- Engineered features for Predictive Studio escalation modeling
    CASE
        WHEN COALESCE(c."CommentsCount", 0) >= 3 THEN 'Escalated'
        ELSE 'Standard'
    END AS "IsCriticalEscalation",
    COALESCE(c."CommentsCount", 0) AS "CommentsCount",
    CASE WHEN g."AssigneeRecordID" IS NOT NULL THEN 1 ELSE 0 END AS "HasAssignee",
    COALESCE(LENGTH(g."Title"), 0)::INTEGER AS "TitleLength",
    COALESCE(LENGTH(g."Description"), 0)::BIGINT AS "DescriptionLength"
FROM
    __mj_bizappsissues."vwIssuesGenerated" AS g
LEFT OUTER JOIN (
    SELECT "IssueID", COUNT(*)::INTEGER AS "CommentsCount"
    FROM __mj_bizappsissues."IssueComment"
    GROUP BY "IssueID"
) AS c ON c."IssueID" = g."ID";

GRANT SELECT ON __mj_bizappsissues."vwIssues" TO "cdp_UI", "cdp_Developer", "cdp_Integration";

---------------------------------------------------------------------------
-- 3. EntityField & EntityFieldValue metadata
---------------------------------------------------------------------------
DO $$
DECLARE
    v_issue_entity_id UUID;
BEGIN
    SELECT "ID" INTO v_issue_entity_id
      FROM ${mjSchema}."Entity"
     WHERE "Name" = 'MJ_BizApps_Issues: Issues';

    IF v_issue_entity_id IS NULL THEN
        RAISE EXCEPTION 'Issues entity not registered';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'e3da291a-9919-4fbd-b2ac-453baebfb788' OR ("EntityID" = v_issue_entity_id AND "Name" = 'PredictedCriticalEscalationProbability')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('e3da291a-9919-4fbd-b2ac-453baebfb788', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'PredictedCriticalEscalationProbability', 'Predicted Critical Escalation Probability', 'Predicted probability (0.0000 - 1.0000) that this issue escalates to critical or high back-and-forth severity.', 'decimal', 5, 5, 4, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '5bdfcefb-787b-49dc-8508-8d3e2cc9ade3' OR ("EntityID" = v_issue_entity_id AND "Name" = 'PredictedEscalationRiskBand')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('5bdfcefb-787b-49dc-8508-8d3e2cc9ade3', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'PredictedEscalationRiskBand', 'Predicted Escalation Risk Band', 'Operational escalation risk tier: Low (<0.30), Medium (0.30-0.70), High (>0.70), or Critical (>=0.90).', 'nvarchar', 40, 0, 0, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'f1263060-2773-46bb-b829-460e777e4d3a' OR ("EntityID" = v_issue_entity_id AND "Name" = 'PredictedEscalationScoredAt')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('f1263060-2773-46bb-b829-460e777e4d3a', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'PredictedEscalationScoredAt', 'Predicted Escalation Scored At', 'Timestamp when this issue was last scored by the predictive escalation model.', 'datetimeoffset', 10, 34, 7, TRUE, NULL, FALSE, TRUE, FALSE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '228da02b-55f1-4de0-824f-dc74320e737b' OR ("EntityID" = v_issue_entity_id AND "Name" = 'IsCriticalEscalation')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('228da02b-55f1-4de0-824f-dc74320e737b', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'IsCriticalEscalation', 'Is Critical Escalation', NULL, 'varchar', 9, 0, 0, FALSE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '6361dba4-094e-4055-94a4-bd74cdbe4487' OR ("EntityID" = v_issue_entity_id AND "Name" = 'CommentsCount')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('6361dba4-094e-4055-94a4-bd74cdbe4487', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'CommentsCount', 'Comments Count', NULL, 'int', 4, 10, 0, FALSE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'b64ccbdf-1742-4c34-a63d-07da4ef151b5' OR ("EntityID" = v_issue_entity_id AND "Name" = 'HasAssignee')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('b64ccbdf-1742-4c34-a63d-07da4ef151b5', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'HasAssignee', 'Has Assignee', NULL, 'int', 4, 10, 0, FALSE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = '153fbaf4-8251-4f52-bf87-f6e1aedf98df' OR ("EntityID" = v_issue_entity_id AND "Name" = 'TitleLength')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('153fbaf4-8251-4f52-bf87-f6e1aedf98df', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'TitleLength', 'Title Length', NULL, 'int', 4, 10, 0, FALSE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;

    IF NOT EXISTS (SELECT 1 FROM ${mjSchema}."EntityField" WHERE "ID" = 'a0aace31-0601-457a-b4d1-d87a27c6f47d' OR ("EntityID" = v_issue_entity_id AND "Name" = 'DescriptionLength')) THEN
        INSERT INTO ${mjSchema}."EntityField" ("ID", "EntityID", "Sequence", "Name", "DisplayName", "Description", "Type", "Length", "Precision", "Scale", "AllowsNull", "DefaultValue", "AutoIncrement", "AllowUpdateAPI", "IsVirtual", "IsComputed", "RelatedEntityID", "RelatedEntityFieldName", "IsNameField", "IncludeInUserSearchAPI", "IncludeRelatedEntityNameFieldInBaseView", "DefaultInView", "IsPrimaryKey", "IsUnique", "RelatedEntityDisplayType", "__mj_CreatedAt", "__mj_UpdatedAt")
        VALUES ('a0aace31-0601-457a-b4d1-d87a27c6f47d', v_issue_entity_id, (SELECT COALESCE(MAX("Sequence"), 0) + 1 FROM ${mjSchema}."EntityField" WHERE "EntityID" = v_issue_entity_id), 'DescriptionLength', 'Description Length', NULL, 'bigint', 8, 19, 0, FALSE, NULL, FALSE, FALSE, TRUE, FALSE, NULL, NULL, FALSE, FALSE, FALSE, FALSE, FALSE, FALSE, 'Search', NOW(), NOW());
    END IF;
END $$;

INSERT INTO ${mjSchema}."EntityFieldValue" ("ID", "EntityFieldID", "Sequence", "Value", "Code", "__mj_CreatedAt", "__mj_UpdatedAt")
VALUES
    ('38373e95-ce14-4340-bc34-783d3be9b920', '5bdfcefb-787b-49dc-8508-8d3e2cc9ade3', 1, 'Critical', 'Critical', NOW(), NOW()),
    ('d86ac07e-0fd8-4c0b-a098-121bf3f1fd18', '5bdfcefb-787b-49dc-8508-8d3e2cc9ade3', 2, 'High', 'High', NOW(), NOW()),
    ('c71d53bc-8046-48f8-b022-5fa10b8385fa', '5bdfcefb-787b-49dc-8508-8d3e2cc9ade3', 3, 'Low', 'Low', NOW(), NOW()),
    ('0b6cd487-910c-4604-a645-7332df57ae8a', '5bdfcefb-787b-49dc-8508-8d3e2cc9ade3', 4, 'Medium', 'Medium', NOW(), NOW())
ON CONFLICT ("ID") DO NOTHING;

UPDATE ${mjSchema}."EntityField"
   SET "ValueListType" = 'List'
 WHERE "ID" = '5bdfcefb-787b-49dc-8508-8d3e2cc9ade3';

-- ===================== CodeGen (native PG, baked) =====================

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: Index for Foreign Keys
-- ============================================================
CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_issue_type_id"
    ON "__mj_bizappsissues"."Issue" ("IssueTypeID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_status_id"
    ON "__mj_bizappsissues"."Issue" ("StatusID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_reporter_person_id"
    ON "__mj_bizappsissues"."Issue" ("ReporterPersonID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_assignee_entity_id"
    ON "__mj_bizappsissues"."Issue" ("AssigneeEntityID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_source_entity_id"
    ON "__mj_bizappsissues"."Issue" ("SourceEntityID");

CREATE INDEX IF NOT EXISTS "idx_auto_mj_fkey_issue_created_by_person_id"
    ON "__mj_bizappsissues"."Issue" ("CreatedByPersonID");

-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: vwIssuesGenerated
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
    mjBizAppsCommonPerson_CreatedByPersonID."DisplayName" AS "CreatedByPerson"
FROM
    "__mj_bizappsissues"."Issue" AS i
INNER JOIN
    "__mj_bizappsissues"."IssueType" AS mjBizAppsIssuesIssueType_IssueTypeID
  ON
    "i"."IssueTypeID" = mjBizAppsIssuesIssueType_IssueTypeID."ID"
INNER JOIN
    "__mj_bizappsissues"."IssueStatus" AS mjBizAppsIssuesIssueStatus_StatusID
  ON
    "i"."StatusID" = mjBizAppsIssuesIssueStatus_StatusID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Person" AS mjBizAppsCommonPerson_ReporterPersonID
  ON
    "i"."ReporterPersonID" = mjBizAppsCommonPerson_ReporterPersonID."ID"
LEFT OUTER JOIN
    ${mjSchema}."Entity" AS MJEntity_AssigneeEntityID
  ON
    "i"."AssigneeEntityID" = MJEntity_AssigneeEntityID."ID"
LEFT OUTER JOIN
    ${mjSchema}."Entity" AS MJEntity_SourceEntityID
  ON
    "i"."SourceEntityID" = MJEntity_SourceEntityID."ID"
LEFT OUTER JOIN
    "__mj_bizappscommon"."Person" AS mjBizAppsCommonPerson_CreatedByPersonID
  ON
    "i"."CreatedByPersonID" = mjBizAppsCommonPerson_CreatedByPersonID."ID"
$vsql$;
  rec RECORD;
BEGIN
  EXECUTE vsql;
EXCEPTION WHEN invalid_table_definition THEN
  -- 42P16: column rename/reorder/type change. CREATE OR REPLACE can't handle
  -- non-additive shape changes — must DROP CASCADE + recreate. CASCADE drops
  -- every dependent view (anything that JOINs this view in its body), so we
  -- capture each dependent's definition + grants BEFORE the drop and replay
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
  INSERT INTO _vw_regen_deps (schema_name, view_name, relkind, definition, grants_sql, depth)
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

  -- Replay captured dependents. Best-effort: log + continue on failure.
  -- IMPORTANT: the CREATE VIEW and the GRANTs run in SEPARATE inner BEGIN
  -- blocks. PL/pgSQL's BEGIN ... EXCEPTION creates an implicit savepoint
  -- and rolls back EVERY statement in the block on any exception. If we
  -- combined CREATE+GRANT in one block and a GRANT failed (e.g. role not
  -- present in target environment), the just-recreated VIEW would also
  -- get rolled back and stay missing — the exact failure mode this
  -- wrapper exists to prevent.
  FOR rec IN SELECT schema_name, view_name, relkind, definition, grants_sql FROM _vw_regen_deps ORDER BY depth, view_name LOOP
    BEGIN
      IF rec.relkind = 'm' THEN
        EXECUTE 'CREATE MATERIALIZED VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
      ELSE
        EXECUTE 'CREATE VIEW ' || quote_ident(rec.schema_name) || '.' || quote_ident(rec.view_name) || ' AS ' || rec.definition;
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

DO $if_view_exists$
BEGIN
  IF to_regclass('"__mj_bizappsissues"."vwIssues"') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Developer";
GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Integration";
GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_UI";';
  END IF;
END
$if_view_exists$;


DO $if_view_exists$
BEGIN
  IF to_regclass('"__mj_bizappsissues"."vwIssues"') IS NOT NULL THEN
    EXECUTE 'SELECT ${mjSchema}."spRebindLayeredOuterView"(''__mj_bizappsissues'', ''vwIssues'', ''vwIssuesGenerated'');';
  END IF;
END
$if_view_exists$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: Permissions for vwIssues
-- ============================================================
DO $if_view_exists$
BEGIN
  IF to_regclass('"__mj_bizappsissues"."vwIssues"') IS NOT NULL THEN
    EXECUTE 'GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Developer";
GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_Integration";
GRANT SELECT ON "__mj_bizappsissues"."vwIssues" TO "cdp_UI";';
  END IF;
END
$if_view_exists$;


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: spCreateIssue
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
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_Integration";
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spCreateIssue" TO "cdp_UI";


-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: spUpdateIssue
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
        "PredictedEscalationScoredAt" = CASE WHEN p_predictedescalationscoredat_clear = true THEN NULL ELSE COALESCE(p_predictedescalationscoredat, "PredictedEscalationScoredAt") END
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
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_Integration";
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spUpdateIssue" TO "cdp_UI";


------------------------------------------------------------
----- TRIGGER FOR __mj_UpdatedAt field for the Issue table
------------------------------------------------------------
CREATE OR REPLACE FUNCTION "__mj_bizappsissues"."fn_trg_update_issue"()
RETURNS TRIGGER AS $$
BEGIN
    NEW."__mj_UpdatedAt" := NOW() AT TIME ZONE 'UTC';
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS "trg_update_issue" ON "__mj_bizappsissues"."Issue";

CREATE TRIGGER "trg_update_issue"
BEFORE UPDATE ON "__mj_bizappsissues"."Issue"
FOR EACH ROW
EXECUTE FUNCTION "__mj_bizappsissues"."fn_trg_update_issue"();



-- ============================================================
-- PostgreSQL Generated SQL for Entity: MJ_BizApps_Issues: Issues
-- Item: spDeleteIssue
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
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spDeleteIssue" TO "cdp_Developer";
GRANT EXECUTE ON FUNCTION "__mj_bizappsissues"."spDeleteIssue" TO "cdp_Integration";
