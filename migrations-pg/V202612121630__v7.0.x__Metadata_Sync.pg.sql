-- @mj-pg-provenance: split-bake v1 source=V202612121630__v7.0.x__Metadata_Sync.sql source-sha256=81fba8ccde79f522c6cdd38aabdea1eed1a37d166b6f907c1b328f575791fc1b mode=baked
-- =============================================================================================
-- BizApps Issues v7.0.x -- Metadata_Sync (MJ 6.3 / v7.0.0 release, PostgreSQL)
-- =============================================================================================
-- Ships all substantive metadata/ changes since v1.5.0 not already written by V202612081500:
--   1. Application 'Issues' (DefaultForNewUser=FALSE, DefaultSequence=420) +
--      Components 'IssuesOpenQueueWidget' and 'IssuesMyAssignedWidget'.
--   2. Disable schema application '__mj_BizAppsIssues' (case-insensitive).
--   3. Chief of Staff AI Skill 'Issues', AIAgentSkill link to Chief of Staff,
--      and AISkillAction links (Get Records, Get Record).
--
-- Note: EntityAccessPolicy, RowLevelSecurityFilter (with PG PlatformVariants), and
-- UI-role EntityPermission RLS bindings are already shipped in
-- V202612081500__v1.5.x__RecordAccess_RLS.pg.sql.
--
-- All statements are idempotent and safe to re-run.
-- =============================================================================================

-- 1. Update Application 'Issues' defaults
UPDATE "${mjSchema}"."Application"
SET "DefaultForNewUser" = FALSE,
    "DefaultSequence" = 420
WHERE "ID" = '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E';

-- Upsert Component 'IssuesOpenQueueWidget'
INSERT INTO "${mjSchema}"."Component" (
    "ID", "ApplicationID", "Name", "Namespace", "Version", "Title", "Description",
    "Type", "Status", "ApprovalStatus", "ExecutionMode", "DriverClass", "Icon",
    "Category", "SupportedSurfaces", "Specification"
) VALUES (
    '151F9ED7-854F-477A-8E0D-535A1A25841D', '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E', 'IssuesOpenQueueWidget', 'Issues/Widgets', '1.0.0', 'Open Issue Queue', 'Live counts by priority and top open issues across the active triage queue.',
    'Widget', 'Published', 'Approved', 'Compiled', 'IssuesOpenQueueWidget', 'fa-solid fa-bug',
    'Issues', 'home,dashboard,desktop-widget', '{"name":"IssuesOpenQueueWidget","namespace":"Issues/Widgets","version":"1.0.0","title":"Open Issue Queue","description":"Live counts by priority and top open issues across the active triage queue.","type":"widget","driverClass":"IssuesOpenQueueWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","desktop-widget"]}'
) ON CONFLICT ("ID") DO UPDATE SET
    "ApplicationID" = EXCLUDED."ApplicationID",
    "Name" = EXCLUDED."Name",
    "Namespace" = EXCLUDED."Namespace",
    "Version" = EXCLUDED."Version",
    "Title" = EXCLUDED."Title",
    "Description" = EXCLUDED."Description",
    "Type" = EXCLUDED."Type",
    "Status" = EXCLUDED."Status",
    "ApprovalStatus" = EXCLUDED."ApprovalStatus",
    "ExecutionMode" = EXCLUDED."ExecutionMode",
    "DriverClass" = EXCLUDED."DriverClass",
    "Icon" = EXCLUDED."Icon",
    "Category" = EXCLUDED."Category",
    "SupportedSurfaces" = EXCLUDED."SupportedSurfaces",
    "Specification" = EXCLUDED."Specification";

-- Upsert Component 'IssuesMyAssignedWidget'
INSERT INTO "${mjSchema}"."Component" (
    "ID", "ApplicationID", "Name", "Namespace", "Version", "Title", "Description",
    "Type", "Status", "ApprovalStatus", "ExecutionMode", "DriverClass", "Icon",
    "Category", "SupportedSurfaces", "Specification"
) VALUES (
    'F49E6CED-4AEB-4676-B53F-72A830C2C756', '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E', 'IssuesMyAssignedWidget', 'Issues/Widgets', '1.0.0', 'My Assigned Issues', 'Open issues currently assigned to you across severity and priority tiers.',
    'Widget', 'Published', 'Approved', 'Compiled', 'IssuesMyAssignedWidget', 'fa-solid fa-list-check',
    'Issues', 'home,dashboard,tray,companion', '{"name":"IssuesMyAssignedWidget","namespace":"Issues/Widgets","version":"1.0.0","title":"My Assigned Issues","description":"Open issues currently assigned to you across severity and priority tiers.","type":"widget","driverClass":"IssuesMyAssignedWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","tray","companion"]}'
) ON CONFLICT ("ID") DO UPDATE SET
    "ApplicationID" = EXCLUDED."ApplicationID",
    "Name" = EXCLUDED."Name",
    "Namespace" = EXCLUDED."Namespace",
    "Version" = EXCLUDED."Version",
    "Title" = EXCLUDED."Title",
    "Description" = EXCLUDED."Description",
    "Type" = EXCLUDED."Type",
    "Status" = EXCLUDED."Status",
    "ApprovalStatus" = EXCLUDED."ApprovalStatus",
    "ExecutionMode" = EXCLUDED."ExecutionMode",
    "DriverClass" = EXCLUDED."DriverClass",
    "Icon" = EXCLUDED."Icon",
    "Category" = EXCLUDED."Category",
    "SupportedSurfaces" = EXCLUDED."SupportedSurfaces",
    "Specification" = EXCLUDED."Specification";

-- 2. Disable schema application '__mj_BizAppsIssues' (case-insensitive)
UPDATE "${mjSchema}"."Application"
SET "Status" = 'Disabled',
    "DefaultForNewUser" = FALSE
WHERE lower("Name") = '__mj_bizappsissues';

-- 3. Upsert Chief of Staff AI Skill 'Issues' and links
DO $mj$
DECLARE
    v_system_user_id UUID;
    v_cos_agent_id UUID;
    v_action_id UUID;
BEGIN
    SELECT "ID" INTO v_system_user_id FROM "${mjSchema}"."User" WHERE "Name" = 'System' LIMIT 1;
    IF v_system_user_id IS NOT NULL THEN
        INSERT INTO "${mjSchema}"."AISkill" (
            "ID", "Name", "Description", "Instructions", "Status", "ActivationMode", "Category", "IconClass", "Color", "CreatedByUserID"
        ) VALUES (
            'B3E925DC-0F57-44FA-8389-2B28BE748389', 'Issues', 'Triage, track, summarize, and escalate support cases, bug reports, feature requests, and customer feedback in BizApps Issues using RunView with per-user RLS scoping. Installed by the Issues app.', '# BizApps Issues Skill

**BizApps Issues** (`mj-bizapps-issues`) is installed in this MemberJunction workspace. Use this skill whenever the user asks about open support tickets, bug reports, feature requests, customer feedback, issue triage queues, escalation risks, or issue comment threads.

## 1. Core Data Access & RLS Rules

- **Always query and mutate through `RunView` and `BaseEntity` under the caller''s `ContextUser` — NEVER execute raw SQL.**
- Row-Level Security and entity permissions govern which issues and comments the caller can see:
  - Different users may have access restricted by `AppScope`, `ReporterPersonID`, `AssigneeRecordID`, or role permissions (for example, external/portal users seeing only their own reported issues and non-internal comments vs. internal support leads seeing triage queues and `Source = ''internal''` notes).
  - Never expose `MJ_BizApps_Issues: Issue Comments` where `Source = ''internal''` to external reporters or audiences who cannot see internal comments via RLS.
  - Never infer or summarize issues outside what `RunView` returns for the caller.
- When updating an issue (`StatusID`, `AssigneeEntityID`/`AssigneeRecordID`, `Priority`, `Severity`), always save via the `MJ_BizApps_Issues: Issues` entity (never direct SQL) so `IssueEntityServer.Save()` automatically assigns `IssueNumber`, stamps `ResolvedAt`/`ClosedAt`, and fires configured `IssueType` lifecycle hooks (`OnCreate`, `OnStatusChange`, `OnAssign`, `OnClose`).

## 2. Core Entities & Key Fields

| Entity Name | Purpose & Key Fields |
| --- | --- |
| `MJ_BizApps_Issues: Issues` | Core issue/case/ticket records: `IssueNumber`, `Title`, `Description`, `IssueTypeID` / `IssueType`, `StatusID` / `Status`, `Severity` (`Critical`, `High`, `Medium`, `Low`), `Priority` (`Critical`, `High`, `Medium`, `Low`), `ReporterPersonID`, `ReporterEmail`, `AssigneeEntityID` + `AssigneeRecordID` (polymorphic FK to e.g. `MJ_BizApps_Common: People` or `MJ: AI Agents`), `SourceEntityID` + `SourceRecordID` (polymorphic origin link), `AppScope`, `ResolvedAt`, `ClosedAt`, `CreatedByPersonID`, `PredictedCriticalEscalationProbability`, `PredictedEscalationRiskBand` (`Critical`, `High`, `Medium`, `Low`), `PredictedEscalationScoredAt`. |
| `MJ_BizApps_Issues: Issue Comments` | Threaded discussion on an issue: `IssueID`, `Body`, `AuthorPersonID`, `AuthorEmail`, `Source` (`inbound`, `internal`, `outbound`). |
| `MJ_BizApps_Issues: Issue Status` | Configurable lifecycle statuses ordered by `Sequence`: `New` (`IsDefault = 1`), `Triaged`, `In Progress`, `Waiting on Reporter`, `Resolved` (`IsResolved = 1`), `Closed` (`IsTerminal = 1`), `Won''t Fix` (`IsTerminal = 1`). |
| `MJ_BizApps_Issues: Issue Types` | Issue categories with default routing/hooks: `Bug` (High), `Feature Request` (Medium), `Question` (Low), `Feedback` (Medium); `DefaultPriority`, `DefaultTaskTypeID`, `OnCreateActionID`, `OnStatusChangeActionID`, `OnAssignActionID`, `OnCloseActionID`, `IsActive`. |
| `MJ_BizApps_Issues: Issue Number Sequences` | Internal per-scope sequence counters (`ScopeCode`, `NextSequenceNumber`); read-only reference, never mutate directly. |

## 3. Common Chief of Staff Workflows

- **Triage & escalation briefing:** Query `MJ_BizApps_Issues: Issues` via `RunView` filtering out terminal statuses (`ClosedAt IS NULL`) and ordering by `Severity` / `Priority` / `PredictedCriticalEscalationProbability DESC`. Lead with `Critical` / `High` severity items, issues flagged `PredictedEscalationRiskBand IN (''Critical'', ''High'')`, and untriaged `New` issues.
- **Personal action queue:** Resolve the caller''s `PersonID` (`MJ_BizApps_Common: People`) and filter `MJ_BizApps_Issues: Issues` by `AssigneeRecordID = ''<PersonID>''` (for issues assigned to them) or `ReporterPersonID = ''<PersonID>''` (for issues they reported), highlighting items in `Waiting on Reporter`.
- **Thread review & follow-up:** Load `MJ_BizApps_Issues: Issue Comments` by `IssueID` ordered by `__mj_CreatedAt ASC` to summarize the latest `inbound` customer ask, `outbound` responses, and (when visible to the caller) `internal` engineering/support notes.
- **Creating or transitioning issues:** Confirm with the user before creating, reassigning, or closing an issue; resolve `IssueTypeID` from `MJ_BizApps_Issues: Issue Types` and `StatusID` from `MJ_BizApps_Issues: Issue Status` rather than hardcoding IDs.',
            'Active', 'Auto', 'Operations', 'fa-solid fa-life-ring', '#EAB308', v_system_user_id
        ) ON CONFLICT ("ID") DO UPDATE SET
            "Name" = EXCLUDED."Name",
            "Description" = EXCLUDED."Description",
            "Instructions" = EXCLUDED."Instructions",
            "Status" = EXCLUDED."Status",
            "ActivationMode" = EXCLUDED."ActivationMode",
            "Category" = EXCLUDED."Category",
            "IconClass" = EXCLUDED."IconClass",
            "Color" = EXCLUDED."Color";

        SELECT "ID" INTO v_cos_agent_id FROM "${mjSchema}"."AIAgent" WHERE "Name" = 'Chief of Staff' LIMIT 1;
        IF v_cos_agent_id IS NOT NULL THEN
            IF EXISTS (SELECT 1 FROM "${mjSchema}"."AIAgentSkill" WHERE "ID" = '1717DD64-BF0D-4DE8-A25B-B18BB3ADC527' OR ("AgentID" = v_cos_agent_id AND "SkillID" = 'B3E925DC-0F57-44FA-8389-2B28BE748389')) THEN
                UPDATE "${mjSchema}"."AIAgentSkill"
                SET "Status" = 'Active'
                WHERE "ID" = '1717DD64-BF0D-4DE8-A25B-B18BB3ADC527' OR ("AgentID" = v_cos_agent_id AND "SkillID" = 'B3E925DC-0F57-44FA-8389-2B28BE748389');
            ELSE
                INSERT INTO "${mjSchema}"."AIAgentSkill" ("ID", "AgentID", "SkillID", "Status")
                VALUES ('1717DD64-BF0D-4DE8-A25B-B18BB3ADC527', v_cos_agent_id, 'B3E925DC-0F57-44FA-8389-2B28BE748389', 'Active');
            END IF;
        END IF;

        SELECT "ID" INTO v_action_id FROM "${mjSchema}"."Action" WHERE "Name" = 'Get Records' LIMIT 1;
        IF v_action_id IS NOT NULL THEN
            IF EXISTS (SELECT 1 FROM "${mjSchema}"."AISkillAction" WHERE "ID" = 'B3E925DC-0F57-44FA-8389-2B28BE748401' OR ("SkillID" = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND "ActionID" = v_action_id)) THEN
                UPDATE "${mjSchema}"."AISkillAction"
                SET "Role" = 'Tool', "ExposeToModel" = TRUE
                WHERE "ID" = 'B3E925DC-0F57-44FA-8389-2B28BE748401' OR ("SkillID" = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND "ActionID" = v_action_id);
            ELSE
                INSERT INTO "${mjSchema}"."AISkillAction" ("ID", "SkillID", "ActionID", "Role", "ExposeToModel")
                VALUES ('B3E925DC-0F57-44FA-8389-2B28BE748401', 'B3E925DC-0F57-44FA-8389-2B28BE748389', v_action_id, 'Tool', TRUE);
            END IF;
        END IF;

        SELECT "ID" INTO v_action_id FROM "${mjSchema}"."Action" WHERE "Name" = 'Get Record' LIMIT 1;
        IF v_action_id IS NOT NULL THEN
            IF EXISTS (SELECT 1 FROM "${mjSchema}"."AISkillAction" WHERE "ID" = 'B3E925DC-0F57-44FA-8389-2B28BE748402' OR ("SkillID" = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND "ActionID" = v_action_id)) THEN
                UPDATE "${mjSchema}"."AISkillAction"
                SET "Role" = 'Tool', "ExposeToModel" = TRUE
                WHERE "ID" = 'B3E925DC-0F57-44FA-8389-2B28BE748402' OR ("SkillID" = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND "ActionID" = v_action_id);
            ELSE
                INSERT INTO "${mjSchema}"."AISkillAction" ("ID", "SkillID", "ActionID", "Role", "ExposeToModel")
                VALUES ('B3E925DC-0F57-44FA-8389-2B28BE748402', 'B3E925DC-0F57-44FA-8389-2B28BE748389', v_action_id, 'Tool', TRUE);
            END IF;
        END IF;
    END IF;
END $mj$;
