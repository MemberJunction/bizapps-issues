import { z } from "zod";


/**
 * zod schema definition for the entity MJ_BizApps_Issues: Issue Comments
 */
export const mjBizAppsIssuesIssueCommentSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()
        * * Description: Unique identifier (UUID).`),
    IssueID: z.string().describe(`
        * * Field Name: IssueID
        * * Display Name: Issue ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Issues: Issues (vwIssues.ID)
        * * Description: The Issue this comment belongs to.`),
    Body: z.string().describe(`
        * * Field Name: Body
        * * Display Name: Body
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Comment body (Markdown or plain text).`),
    AuthorPersonID: z.string().nullable().describe(`
        * * Field Name: AuthorPersonID
        * * Display Name: Author Person ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The Person who authored the comment, when internal. NULL for email/external authors (use AuthorEmail).`),
    AuthorEmail: z.string().nullable().describe(`
        * * Field Name: AuthorEmail
        * * Display Name: Author Email
        * * SQL Data Type: nvarchar(320)
        * * Description: Email of the comment author, used when there is no linked Person.`),
    Source: z.union([z.literal('inbound'), z.literal('internal'), z.literal('outbound')]).describe(`
        * * Field Name: Source
        * * Display Name: Source
        * * SQL Data Type: nvarchar(20)
        * * Default Value: internal
    * * Value List Type: List
    * * Possible Values 
    *   * inbound
    *   * internal
    *   * outbound
        * * Description: Direction/visibility of the comment (channel-agnostic): 'internal' (staff-only note, never sent), 'outbound' (customer-facing message we sent, on any channel), or 'inbound' (a message from the customer/external side captured into the thread). The delivery channel is knowable from the ticket's linked message, not here.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    Issue: z.string().nullable().describe(`
        * * Field Name: Issue
        * * Display Name: Issue
        * * SQL Data Type: nvarchar(50)`),
    AuthorPerson: z.string().nullable().describe(`
        * * Field Name: AuthorPerson
        * * Display Name: Author Person
        * * SQL Data Type: nvarchar(250)`),
});

export type mjBizAppsIssuesIssueCommentEntityType = z.infer<typeof mjBizAppsIssuesIssueCommentSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Issues: Issue Number Sequences
 */
export const mjBizAppsIssuesIssueNumberSequenceSchema = z.object({
    ScopeCode: z.string().describe(`
        * * Field Name: ScopeCode
        * * Display Name: Scope Code
        * * SQL Data Type: nvarchar(50)
        * * Description: The normalized (trim/UPPER) AppScope this counter is for, or 'ISS' when an issue has no AppScope. Primary key.`),
    NextSequenceNumber: z.number().describe(`
        * * Field Name: NextSequenceNumber
        * * Display Name: Next Sequence Number
        * * SQL Data Type: int
        * * Default Value: 1
        * * Description: The next sequence value to assign for this scope. Incremented atomically (UPDLOCK/HOLDLOCK) by spAssignNextIssueNumber.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
});

export type mjBizAppsIssuesIssueNumberSequenceEntityType = z.infer<typeof mjBizAppsIssuesIssueNumberSequenceSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Issues: Issue Status
 */
export const mjBizAppsIssuesIssueStatusSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()
        * * Description: Unique identifier (UUID).`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(100)
        * * Description: Display name of the status (unique). E.g. 'In Progress', 'Resolved'.`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Detailed description of what this status means in the workflow.`),
    Sequence: z.number().describe(`
        * * Field Name: Sequence
        * * Display Name: Sequence
        * * SQL Data Type: int
        * * Default Value: 100
        * * Description: Sort order of the status on boards and in dropdowns. Lower values appear first.`),
    IsDefault: z.boolean().describe(`
        * * Field Name: IsDefault
        * * Display Name: Is Default
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Whether new issues default to this status. Exactly one status should have this set.`),
    IsTerminal: z.boolean().describe(`
        * * Field Name: IsTerminal
        * * Display Name: Is Terminal
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Whether this is a terminal (end) state such as Closed or Won't Fix. Terminal statuses stop SLA timers and remove the issue from active queues.`),
    ColorCode: z.string().nullable().describe(`
        * * Field Name: ColorCode
        * * Display Name: Color Code
        * * SQL Data Type: nvarchar(20)
        * * Description: Hex (or token) color used to render this status as a chip / board column header.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    IsResolved: z.boolean().describe(`
        * * Field Name: IsResolved
        * * Display Name: Is Resolved
        * * SQL Data Type: bit
        * * Default Value: 0
        * * Description: Whether this is the resolved-but-not-closed state (e.g. Resolved). Entering an IsResolved status stamps Issue.ResolvedAt. Distinct from IsTerminal: an issue can be resolved while still open for confirmation before it is closed.`),
});

export type mjBizAppsIssuesIssueStatusEntityType = z.infer<typeof mjBizAppsIssuesIssueStatusSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Issues: Issue Types
 */
export const mjBizAppsIssuesIssueTypeSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()
        * * Description: Unique identifier (UUID).`),
    Name: z.string().describe(`
        * * Field Name: Name
        * * Display Name: Name
        * * SQL Data Type: nvarchar(100)
        * * Description: Display name of the issue type (unique). E.g. 'Bug', 'Feature Request'.`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Detailed description of what this issue type represents and when to use it.`),
    IconClass: z.string().nullable().describe(`
        * * Field Name: IconClass
        * * Display Name: Icon Class
        * * SQL Data Type: nvarchar(100)
        * * Description: Font Awesome (or similar) icon class shown next to issues of this type in the UI.`),
    DefaultPriority: z.union([z.literal('Critical'), z.literal('High'), z.literal('Low'), z.literal('Medium')]).describe(`
        * * Field Name: DefaultPriority
        * * Display Name: Default Priority
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Medium
    * * Value List Type: List
    * * Possible Values 
    *   * Critical
    *   * High
    *   * Low
    *   * Medium
        * * Description: Priority assigned to new issues of this type when none is specified. One of Low, Medium, High, Critical.`),
    DefaultTaskTypeID: z.string().nullable().describe(`
        * * Field Name: DefaultTaskTypeID
        * * Display Name: Default Task Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Tasks: Task Types (vwTaskTypes.ID)
        * * Description: bizapps-tasks TaskType used when an Issue of this type spawns work via IssueWorkService. NULL = let the caller choose.`),
    OnCreateActionID: z.string().nullable().describe(`
        * * Field Name: OnCreateActionID
        * * Display Name: On Create Action ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
        * * Description: Action fired by IssueService when an Issue of this type is created.`),
    OnStatusChangeActionID: z.string().nullable().describe(`
        * * Field Name: OnStatusChangeActionID
        * * Display Name: On Status Change Action ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
        * * Description: Action fired by IssueService when an Issue of this type changes status.`),
    OnAssignActionID: z.string().nullable().describe(`
        * * Field Name: OnAssignActionID
        * * Display Name: On Assign Action ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
        * * Description: Action fired by IssueService when an Issue of this type is assigned.`),
    OnCloseActionID: z.string().nullable().describe(`
        * * Field Name: OnCloseActionID
        * * Display Name: On Close Action ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
        * * Description: Action fired by IssueService when an Issue of this type is closed.`),
    IsActive: z.boolean().describe(`
        * * Field Name: IsActive
        * * Display Name: Is Active
        * * SQL Data Type: bit
        * * Default Value: 1
        * * Description: Whether this issue type is available for new issues. Inactive types stay on historical issues but are hidden from selection.`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    ExtensionEntity: z.string().nullable().describe(`
        * * Field Name: ExtensionEntity
        * * Display Name: Extension Entity
        * * SQL Data Type: nvarchar(255)
        * * Description: Optional MemberJunction Entity name (e.g. MJ_ManagedIT: Managed IT Tickets) of the disjoint 1-level IS-A child of MJ_BizApps_Issues: Issues provisioned for issues of this type. Read declaratively by Issue SubtypeSelector (IssueTypeID.ExtensionEntity).`),
    DefaultTaskType: z.string().nullable().describe(`
        * * Field Name: DefaultTaskType
        * * Display Name: Default Task Type
        * * SQL Data Type: nvarchar(100)`),
    OnCreateAction: z.string().nullable().describe(`
        * * Field Name: OnCreateAction
        * * Display Name: On Create Action
        * * SQL Data Type: nvarchar(425)`),
    OnStatusChangeAction: z.string().nullable().describe(`
        * * Field Name: OnStatusChangeAction
        * * Display Name: On Status Change Action
        * * SQL Data Type: nvarchar(425)`),
    OnAssignAction: z.string().nullable().describe(`
        * * Field Name: OnAssignAction
        * * Display Name: On Assign Action
        * * SQL Data Type: nvarchar(425)`),
    OnCloseAction: z.string().nullable().describe(`
        * * Field Name: OnCloseAction
        * * Display Name: On Close Action
        * * SQL Data Type: nvarchar(425)`),
});

export type mjBizAppsIssuesIssueTypeEntityType = z.infer<typeof mjBizAppsIssuesIssueTypeSchema>;

/**
 * zod schema definition for the entity MJ_BizApps_Issues: Issues
 */
export const mjBizAppsIssuesIssueSchema = z.object({
    ID: z.string().describe(`
        * * Field Name: ID
        * * Display Name: ID
        * * SQL Data Type: uniqueidentifier
        * * Default Value: newsequentialid()
        * * Description: Unique identifier (UUID).`),
    IssueNumber: z.string().nullable().describe(`
        * * Field Name: IssueNumber
        * * Display Name: Issue Number
        * * SQL Data Type: nvarchar(50)
        * * Description: Human-readable case identifier, format {SCOPE}-{seq} (e.g. 'MJC-42'), where SCOPE is the normalized (trim/UPPER) AppScope or 'ISS' when none. Assigned once on insert by spAssignNextIssueNumber via IssueEntityServer; immutable thereafter. UNIQUE. Per-AppScope (globally sequential across orgs sharing a scope) — Izzy layers a separate per-org TKT-#### on top.`),
    Title: z.string().describe(`
        * * Field Name: Title
        * * Display Name: Title
        * * SQL Data Type: nvarchar(500)
        * * Description: Short, one-line summary of the issue.`),
    Description: z.string().nullable().describe(`
        * * Field Name: Description
        * * Display Name: Description
        * * SQL Data Type: nvarchar(MAX)
        * * Description: Full description / body of the issue (Markdown or plain text).`),
    IssueTypeID: z.string().describe(`
        * * Field Name: IssueTypeID
        * * Display Name: Issue Type ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Issues: Issue Types (vwIssueTypes.ID)
        * * Description: The IssueType classifying this issue. Drives lifecycle action hooks and the default spawned task type.`),
    StatusID: z.string().describe(`
        * * Field Name: StatusID
        * * Display Name: Status ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Issues: Issue Status (vwIssueStatus.ID)
        * * Description: Current workflow status of the issue.`),
    Severity: z.union([z.literal('Critical'), z.literal('High'), z.literal('Low'), z.literal('Medium')]).describe(`
        * * Field Name: Severity
        * * Display Name: Severity
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Medium
    * * Value List Type: List
    * * Possible Values 
    *   * Critical
    *   * High
    *   * Low
    *   * Medium
        * * Description: Impact of the issue (how bad it is): Low, Medium, High, Critical. Distinct from Priority.`),
    Priority: z.union([z.literal('Critical'), z.literal('High'), z.literal('Low'), z.literal('Medium')]).describe(`
        * * Field Name: Priority
        * * Display Name: Priority
        * * SQL Data Type: nvarchar(20)
        * * Default Value: Medium
    * * Value List Type: List
    * * Possible Values 
    *   * Critical
    *   * High
    *   * Low
    *   * Medium
        * * Description: Scheduling priority (how soon to address it): Low, Medium, High, Critical. Distinct from Severity.`),
    ReporterPersonID: z.string().nullable().describe(`
        * * Field Name: ReporterPersonID
        * * Display Name: Reporter Person ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The Person who raised the issue, when known internally. NULL for external/anonymous reporters (use ReporterEmail).`),
    ReporterEmail: z.string().nullable().describe(`
        * * Field Name: ReporterEmail
        * * Display Name: Reporter Email
        * * SQL Data Type: nvarchar(320)
        * * Description: Email of the reporter, used when there is no linked Person (external feedback, email-in).`),
    AssigneeEntityID: z.string().nullable().describe(`
        * * Field Name: AssigneeEntityID
        * * Display Name: Assignee Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: Polymorphic assignee: the core Entity of the assignee (e.g. a Person entity or an AI Agent entity). Paired with AssigneeRecordID.`),
    AssigneeRecordID: z.string().nullable().describe(`
        * * Field Name: AssigneeRecordID
        * * Display Name: Assignee Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: Polymorphic assignee: the primary key (as string) of the assignee record within AssigneeEntityID.`),
    SourceEntityID: z.string().nullable().describe(`
        * * Field Name: SourceEntityID
        * * Display Name: Source Entity ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
        * * Description: Polymorphic source: the core Entity of the record this issue is about (what the feedback concerns). Paired with SourceRecordID.`),
    SourceRecordID: z.string().nullable().describe(`
        * * Field Name: SourceRecordID
        * * Display Name: Source Record ID
        * * SQL Data Type: nvarchar(450)
        * * Description: Polymorphic source: the primary key (as string) of the source record within SourceEntityID.`),
    AppScope: z.string().nullable().describe(`
        * * Field Name: AppScope
        * * Display Name: App Scope
        * * SQL Data Type: nvarchar(255)
        * * Description: Which app / product this issue belongs to (free-text scope tag, e.g. 'MJC', 'Explorer').`),
    ResolvedAt: z.date().nullable().describe(`
        * * Field Name: ResolvedAt
        * * Display Name: Resolved At
        * * SQL Data Type: datetimeoffset
        * * Description: Timestamp the issue was resolved (entered a resolved state). NULL while unresolved.`),
    ClosedAt: z.date().nullable().describe(`
        * * Field Name: ClosedAt
        * * Display Name: Closed At
        * * SQL Data Type: datetimeoffset
        * * Description: Timestamp the issue was closed (entered a terminal state). NULL while open.`),
    CreatedByPersonID: z.string().nullable().describe(`
        * * Field Name: CreatedByPersonID
        * * Display Name: Created By Person ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
        * * Description: The Person who created the issue record in the system (may differ from the reporter).`),
    __mj_CreatedAt: z.date().describe(`
        * * Field Name: __mj_CreatedAt
        * * Display Name: Created At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    __mj_UpdatedAt: z.date().describe(`
        * * Field Name: __mj_UpdatedAt
        * * Display Name: Updated At
        * * SQL Data Type: datetimeoffset
        * * Default Value: getutcdate()`),
    PredictedCriticalEscalationProbability: z.number().nullable().describe(`
        * * Field Name: PredictedCriticalEscalationProbability
        * * Display Name: Escalation Probability
        * * SQL Data Type: decimal(5, 4)
        * * Description: Predicted probability (0.0000 - 1.0000) that this issue escalates to critical or high back-and-forth severity.`),
    PredictedEscalationRiskBand: z.union([z.literal('Critical'), z.literal('High'), z.literal('Low'), z.literal('Medium')]).nullable().describe(`
        * * Field Name: PredictedEscalationRiskBand
        * * Display Name: Escalation Risk Band
        * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Critical
    *   * High
    *   * Low
    *   * Medium
        * * Description: Operational escalation risk tier: Low (<0.30), Medium (0.30-0.70), High (>0.70), or Critical (>=0.90).`),
    PredictedEscalationScoredAt: z.date().nullable().describe(`
        * * Field Name: PredictedEscalationScoredAt
        * * Display Name: Escalation Scored At
        * * SQL Data Type: datetimeoffset
        * * Description: Timestamp when this issue was last scored by the predictive escalation model.`),
    AssigneeRecordUUID: z.string().nullable().describe(`
        * * Field Name: AssigneeRecordUUID
        * * Display Name: Assignee Record UUID
        * * SQL Data Type: uniqueidentifier
        * * Description: Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.`),
    SourceRecordUUID: z.string().nullable().describe(`
        * * Field Name: SourceRecordUUID
        * * Display Name: Source Record UUID
        * * SQL Data Type: uniqueidentifier
        * * Description: Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.`),
    OrganizationID: z.string().nullable().describe(`
        * * Field Name: OrganizationID
        * * Display Name: Organization ID
        * * SQL Data Type: uniqueidentifier
        * * Related Entity/Foreign Key: MJ_BizApps_Common: Organizations (vwOrganizations.ID)
        * * Description: Optional organization (from MJ_BizApps_Common: Organizations) that owns or is the subject of this issue for multi-client service delivery and reporting.`),
    FirstResponseDueAt: z.date().nullable().describe(`
        * * Field Name: FirstResponseDueAt
        * * Display Name: First Response Due At
        * * SQL Data Type: datetimeoffset
        * * Description: SLA target timestamp by which an initial human or automated substantive response must be recorded on this issue.`),
    ResolutionDueAt: z.date().nullable().describe(`
        * * Field Name: ResolutionDueAt
        * * Display Name: Resolution Due At
        * * SQL Data Type: datetimeoffset
        * * Description: SLA target timestamp by which this issue must reach a resolved status.`),
    FirstRespondedAt: z.date().nullable().describe(`
        * * Field Name: FirstRespondedAt
        * * Display Name: First Responded At
        * * SQL Data Type: datetimeoffset
        * * Description: Timestamp when the first substantive response was recorded on this issue, used alongside FirstResponseDueAt to measure SLA attainment.`),
    ExternalSyncKey: z.string().nullable().describe(`
        * * Field Name: ExternalSyncKey
        * * Display Name: External Sync Key
        * * SQL Data Type: nvarchar(255)
        * * Description: Optional external ticketing identifier (e.g. ServiceNow sys_id, Jira key, Autotask ticket number) when mirroring this issue with an external system.`),
    ExternalSyncProvider: z.string().nullable().describe(`
        * * Field Name: ExternalSyncProvider
        * * Display Name: External Sync Provider
        * * SQL Data Type: nvarchar(100)
        * * Description: Optional identifier of the external ticketing provider associated with ExternalSyncKey (e.g. ServiceNow, Jira, Zendesk, Autotask).`),
    IssueType: z.string().nullable().describe(`
        * * Field Name: IssueType
        * * Display Name: Issue Type
        * * SQL Data Type: nvarchar(100)`),
    Status: z.string().nullable().describe(`
        * * Field Name: Status
        * * Display Name: Status
        * * SQL Data Type: nvarchar(100)`),
    ReporterPerson: z.string().nullable().describe(`
        * * Field Name: ReporterPerson
        * * Display Name: Reporter Person
        * * SQL Data Type: nvarchar(250)`),
    AssigneeEntity: z.string().nullable().describe(`
        * * Field Name: AssigneeEntity
        * * Display Name: Assignee Entity
        * * SQL Data Type: nvarchar(255)`),
    SourceEntity: z.string().nullable().describe(`
        * * Field Name: SourceEntity
        * * Display Name: Source Entity
        * * SQL Data Type: nvarchar(255)`),
    CreatedByPerson: z.string().nullable().describe(`
        * * Field Name: CreatedByPerson
        * * Display Name: Created By Person
        * * SQL Data Type: nvarchar(250)`),
    Organization: z.string().nullable().describe(`
        * * Field Name: Organization
        * * Display Name: Organization
        * * SQL Data Type: nvarchar(255)`),
    IsCriticalEscalation: z.string().describe(`
        * * Field Name: IsCriticalEscalation
        * * Display Name: Is Critical Escalation
        * * SQL Data Type: varchar(9)`),
    CommentsCount: z.number().describe(`
        * * Field Name: CommentsCount
        * * Display Name: Comments Count
        * * SQL Data Type: int`),
    HasAssignee: z.number().describe(`
        * * Field Name: HasAssignee
        * * Display Name: Has Assignee
        * * SQL Data Type: int`),
    TitleLength: z.number().describe(`
        * * Field Name: TitleLength
        * * Display Name: Title Length
        * * SQL Data Type: int`),
    DescriptionLength: z.number().describe(`
        * * Field Name: DescriptionLength
        * * Display Name: Description Length
        * * SQL Data Type: bigint`),
});

export type mjBizAppsIssuesIssueEntityType = z.infer<typeof mjBizAppsIssuesIssueSchema>;
