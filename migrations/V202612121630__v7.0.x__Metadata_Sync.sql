-- =============================================================================================
-- BizApps Issues v7.0.x -- Metadata_Sync (MJ 6.3 / v7.0.0 release)
-- =============================================================================================
-- Ships all substantive metadata/ changes since v1.5.0 not already written by V202612081500:
--   1. Application 'Issues' (DefaultForNewUser=0, DefaultSequence=420) +
--      Components 'IssuesOpenQueueWidget' and 'IssuesMyAssignedWidget'.
--   2. Disable schema application '__mj_BizAppsIssues'.
--   3. Chief of Staff AI Skill 'Issues', AIAgentSkill link to Chief of Staff,
--      and AISkillAction links (Get Records, Get Record).
--
-- Note: EntityAccessPolicy, RowLevelSecurityFilter (with PG PlatformVariants), and
-- UI-role EntityPermission RLS bindings are already shipped in
-- V202612081500__v1.5.x__RecordAccess_RLS.sql.
--
-- All statements are idempotent and safe to re-run.
-- =============================================================================================

-- 1. Update Application 'Issues' defaults
UPDATE [${mjSchema}].[Application]
SET [DefaultForNewUser] = 0,
    [DefaultSequence] = 420
WHERE [ID] = '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E';
GO

-- Upsert Component 'IssuesOpenQueueWidget'
IF EXISTS (SELECT 1 FROM [${mjSchema}].[Component] WHERE [ID] = '151F9ED7-854F-477A-8E0D-535A1A25841D')
BEGIN
    UPDATE [${mjSchema}].[Component]
    SET [ApplicationID] = '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E',
        [Name] = N'IssuesOpenQueueWidget',
        [Namespace] = N'Issues/Widgets',
        [Version] = N'1.0.0',
        [Title] = N'Open Issue Queue',
        [Description] = N'Live counts by priority and top open issues across the active triage queue.',
        [Type] = N'Widget',
        [Status] = N'Published',
        [ApprovalStatus] = N'Approved',
        [ExecutionMode] = N'Compiled',
        [DriverClass] = N'IssuesOpenQueueWidget',
        [Icon] = N'fa-solid fa-bug',
        [Category] = N'Issues',
        [SupportedSurfaces] = N'home,dashboard,desktop-widget',
        [Specification] = N'{"name":"IssuesOpenQueueWidget","namespace":"Issues/Widgets","version":"1.0.0","title":"Open Issue Queue","description":"Live counts by priority and top open issues across the active triage queue.","type":"widget","driverClass":"IssuesOpenQueueWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","desktop-widget"]}'
    WHERE [ID] = '151F9ED7-854F-477A-8E0D-535A1A25841D';
END
ELSE
BEGIN
    INSERT INTO [${mjSchema}].[Component] (
        [ID], [ApplicationID], [Name], [Namespace], [Version], [Title], [Description],
        [Type], [Status], [ApprovalStatus], [ExecutionMode], [DriverClass], [Icon],
        [Category], [SupportedSurfaces], [Specification]
    ) VALUES (
        '151F9ED7-854F-477A-8E0D-535A1A25841D', '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E', N'IssuesOpenQueueWidget', N'Issues/Widgets', N'1.0.0', N'Open Issue Queue', N'Live counts by priority and top open issues across the active triage queue.',
        N'Widget', N'Published', N'Approved', N'Compiled', N'IssuesOpenQueueWidget', N'fa-solid fa-bug',
        N'Issues', N'home,dashboard,desktop-widget', N'{"name":"IssuesOpenQueueWidget","namespace":"Issues/Widgets","version":"1.0.0","title":"Open Issue Queue","description":"Live counts by priority and top open issues across the active triage queue.","type":"widget","driverClass":"IssuesOpenQueueWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","desktop-widget"]}'
    );
END
GO

-- Upsert Component 'IssuesMyAssignedWidget'
IF EXISTS (SELECT 1 FROM [${mjSchema}].[Component] WHERE [ID] = 'F49E6CED-4AEB-4676-B53F-72A830C2C756')
BEGIN
    UPDATE [${mjSchema}].[Component]
    SET [ApplicationID] = '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E',
        [Name] = N'IssuesMyAssignedWidget',
        [Namespace] = N'Issues/Widgets',
        [Version] = N'1.0.0',
        [Title] = N'My Assigned Issues',
        [Description] = N'Open issues currently assigned to you across severity and priority tiers.',
        [Type] = N'Widget',
        [Status] = N'Published',
        [ApprovalStatus] = N'Approved',
        [ExecutionMode] = N'Compiled',
        [DriverClass] = N'IssuesMyAssignedWidget',
        [Icon] = N'fa-solid fa-list-check',
        [Category] = N'Issues',
        [SupportedSurfaces] = N'home,dashboard,tray,companion',
        [Specification] = N'{"name":"IssuesMyAssignedWidget","namespace":"Issues/Widgets","version":"1.0.0","title":"My Assigned Issues","description":"Open issues currently assigned to you across severity and priority tiers.","type":"widget","driverClass":"IssuesMyAssignedWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","tray","companion"]}'
    WHERE [ID] = 'F49E6CED-4AEB-4676-B53F-72A830C2C756';
END
ELSE
BEGIN
    INSERT INTO [${mjSchema}].[Component] (
        [ID], [ApplicationID], [Name], [Namespace], [Version], [Title], [Description],
        [Type], [Status], [ApprovalStatus], [ExecutionMode], [DriverClass], [Icon],
        [Category], [SupportedSurfaces], [Specification]
    ) VALUES (
        'F49E6CED-4AEB-4676-B53F-72A830C2C756', '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E', N'IssuesMyAssignedWidget', N'Issues/Widgets', N'1.0.0', N'My Assigned Issues', N'Open issues currently assigned to you across severity and priority tiers.',
        N'Widget', N'Published', N'Approved', N'Compiled', N'IssuesMyAssignedWidget', N'fa-solid fa-list-check',
        N'Issues', N'home,dashboard,tray,companion', N'{"name":"IssuesMyAssignedWidget","namespace":"Issues/Widgets","version":"1.0.0","title":"My Assigned Issues","description":"Open issues currently assigned to you across severity and priority tiers.","type":"widget","driverClass":"IssuesMyAssignedWidget","defaultColSpan":6,"supportedSurfaces":["home","dashboard","tray","companion"]}'
    );
END
GO

-- 2. Disable schema application '__mj_BizAppsIssues'
UPDATE [${mjSchema}].[Application]
SET [Status] = N'Disabled',
    [DefaultForNewUser] = 0
WHERE [Name] = N'__mj_BizAppsIssues';
GO

-- 3. Upsert Chief of Staff AI Skill 'Issues' and links
DECLARE @SystemUserID UNIQUEIDENTIFIER = (SELECT TOP 1 [ID] FROM [${mjSchema}].[User] WHERE [Name] = N'System');
IF @SystemUserID IS NOT NULL
BEGIN
    IF EXISTS (SELECT 1 FROM [${mjSchema}].[AISkill] WHERE [ID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389')
    BEGIN
        UPDATE [${mjSchema}].[AISkill]
        SET [Name] = N'Issues',
            [Description] = N'Triage, track, summarize, and escalate support cases, bug reports, feature requests, and customer feedback in BizApps Issues using RunView with per-user RLS scoping. Installed by the Issues app.',
            [Instructions] = N'# BizApps Issues Skill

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
            [Status] = N'Active',
            [ActivationMode] = N'Auto',
            [Category] = N'Operations',
            [IconClass] = N'fa-solid fa-life-ring',
            [Color] = N'#EAB308'
        WHERE [ID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389';
    END
    ELSE
    BEGIN
        INSERT INTO [${mjSchema}].[AISkill] (
            [ID], [Name], [Description], [Instructions], [Status], [ActivationMode], [Category], [IconClass], [Color], [CreatedByUserID]
        ) VALUES (
            'B3E925DC-0F57-44FA-8389-2B28BE748389', N'Issues', N'Triage, track, summarize, and escalate support cases, bug reports, feature requests, and customer feedback in BizApps Issues using RunView with per-user RLS scoping. Installed by the Issues app.', N'# BizApps Issues Skill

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
            N'Active', N'Auto', N'Operations', N'fa-solid fa-life-ring', N'#EAB308', @SystemUserID
        );
    END

    DECLARE @CosAgentID UNIQUEIDENTIFIER = (SELECT TOP 1 [ID] FROM [${mjSchema}].[AIAgent] WHERE [Name] = N'Chief of Staff');
    IF @CosAgentID IS NOT NULL
    BEGIN
        IF EXISTS (SELECT 1 FROM [${mjSchema}].[AIAgentSkill] WHERE [ID] = '1717DD64-BF0D-4DE8-A25B-B18BB3ADC527' OR ([AgentID] = @CosAgentID AND [SkillID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389'))
            UPDATE [${mjSchema}].[AIAgentSkill]
            SET [Status] = N'Active'
            WHERE [ID] = '1717DD64-BF0D-4DE8-A25B-B18BB3ADC527' OR ([AgentID] = @CosAgentID AND [SkillID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389');
        ELSE
            INSERT INTO [${mjSchema}].[AIAgentSkill] ([ID], [AgentID], [SkillID], [Status])
            VALUES ('1717DD64-BF0D-4DE8-A25B-B18BB3ADC527', @CosAgentID, 'B3E925DC-0F57-44FA-8389-2B28BE748389', N'Active');
    END

    DECLARE @SkillActionID UNIQUEIDENTIFIER;

    SET @SkillActionID = (SELECT TOP 1 [ID] FROM [${mjSchema}].[Action] WHERE [Name] = N'Get Records');
    IF @SkillActionID IS NOT NULL
    BEGIN
        IF EXISTS (SELECT 1 FROM [${mjSchema}].[AISkillAction] WHERE [ID] = 'B3E925DC-0F57-44FA-8389-2B28BE748401' OR ([SkillID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND [ActionID] = @SkillActionID))
            UPDATE [${mjSchema}].[AISkillAction]
            SET [Role] = N'Tool', [ExposeToModel] = 1
            WHERE [ID] = 'B3E925DC-0F57-44FA-8389-2B28BE748401' OR ([SkillID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND [ActionID] = @SkillActionID);
        ELSE
            INSERT INTO [${mjSchema}].[AISkillAction] ([ID], [SkillID], [ActionID], [Role], [ExposeToModel])
            VALUES ('B3E925DC-0F57-44FA-8389-2B28BE748401', 'B3E925DC-0F57-44FA-8389-2B28BE748389', @SkillActionID, N'Tool', 1);
    END

    SET @SkillActionID = (SELECT TOP 1 [ID] FROM [${mjSchema}].[Action] WHERE [Name] = N'Get Record');
    IF @SkillActionID IS NOT NULL
    BEGIN
        IF EXISTS (SELECT 1 FROM [${mjSchema}].[AISkillAction] WHERE [ID] = 'B3E925DC-0F57-44FA-8389-2B28BE748402' OR ([SkillID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND [ActionID] = @SkillActionID))
            UPDATE [${mjSchema}].[AISkillAction]
            SET [Role] = N'Tool', [ExposeToModel] = 1
            WHERE [ID] = 'B3E925DC-0F57-44FA-8389-2B28BE748402' OR ([SkillID] = 'B3E925DC-0F57-44FA-8389-2B28BE748389' AND [ActionID] = @SkillActionID);
        ELSE
            INSERT INTO [${mjSchema}].[AISkillAction] ([ID], [SkillID], [ActionID], [Role], [ExposeToModel])
            VALUES ('B3E925DC-0F57-44FA-8389-2B28BE748402', 'B3E925DC-0F57-44FA-8389-2B28BE748389', @SkillActionID, N'Tool', 1);
    END
END
GO
