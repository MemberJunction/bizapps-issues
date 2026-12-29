import { BaseEntity, EntitySaveOptions, EntityDeleteOptions, CompositeKey, ValidationResult, ValidationErrorInfo, ValidationErrorType, Metadata, ProviderType, DatabaseProviderBase, RunView } from "@memberjunction/core";
import { RegisterClass } from "@memberjunction/global";
export * from '../schemas/__mj_BizAppsIssues.js';
import type {
  mjBizAppsIssuesIssueCommentEntityType,
  mjBizAppsIssuesIssueNumberSequenceEntityType,
  mjBizAppsIssuesIssueStatusEntityType,
  mjBizAppsIssuesIssueTypeEntityType,
  mjBizAppsIssuesIssueEntityType
} from '../schemas/__mj_BizAppsIssues.js';

/**
 * MJ_BizApps_Issues: Issue Comments - strongly typed entity sub-class
 * * Schema: __mj_BizAppsIssues
 * * Base Table: IssueComment
 * * Base View: vwIssueComments
 * * @description Threaded discussion entry on an Issue. Author is a Person when internal; AuthorEmail carries the address for email / external sources.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Issues: Issue Comments')
export class mjBizAppsIssuesIssueCommentEntity extends BaseEntity<mjBizAppsIssuesIssueCommentEntityType> {
    /**
    * Loads the MJ_BizApps_Issues: Issue Comments record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Issues: Issue Comments record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsIssuesIssueCommentEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    * * Description: Unique identifier (UUID).
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: IssueID
    * * Display Name: Issue ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Issues: Issues (vwIssues.ID)
    * * Description: The Issue this comment belongs to.
    */
    get IssueID(): string {
        return this.Get('IssueID');
    }
    set IssueID(value: string) {
        this.Set('IssueID', value);
    }

    /**
    * * Field Name: Body
    * * Display Name: Body
    * * SQL Data Type: nvarchar(MAX)
    * * Description: Comment body (Markdown or plain text).
    */
    get Body(): string {
        return this.Get('Body');
    }
    set Body(value: string) {
        this.Set('Body', value);
    }

    /**
    * * Field Name: AuthorPersonID
    * * Display Name: Author Person ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
    * * Description: The Person who authored the comment, when internal. NULL for email/external authors (use AuthorEmail).
    */
    get AuthorPersonID(): string | null {
        return this.Get('AuthorPersonID');
    }
    set AuthorPersonID(value: string | null) {
        this.Set('AuthorPersonID', value);
    }

    /**
    * * Field Name: AuthorEmail
    * * Display Name: Author Email
    * * SQL Data Type: nvarchar(320)
    * * Description: Email of the comment author, used when there is no linked Person.
    */
    get AuthorEmail(): string | null {
        return this.Get('AuthorEmail');
    }
    set AuthorEmail(value: string | null) {
        this.Set('AuthorEmail', value);
    }

    /**
    * * Field Name: Source
    * * Display Name: Source
    * * SQL Data Type: nvarchar(20)
    * * Default Value: internal
    * * Value List Type: List
    * * Possible Values 
    *   * inbound
    *   * internal
    *   * outbound
    * * Description: Direction/visibility of the comment (channel-agnostic): 'internal' (staff-only note, never sent), 'outbound' (customer-facing message we sent, on any channel), or 'inbound' (a message from the customer/external side captured into the thread). The delivery channel is knowable from the ticket's linked message, not here.
    */
    get Source(): 'inbound' | 'internal' | 'outbound' {
        return this.Get('Source');
    }
    set Source(value: 'inbound' | 'internal' | 'outbound') {
        this.Set('Source', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: Issue
    * * Display Name: Issue
    * * SQL Data Type: nvarchar(50)
    */
    get Issue(): string | null {
        return this.Get('Issue');
    }

    /**
    * * Field Name: AuthorPerson
    * * Display Name: Author Person
    * * SQL Data Type: nvarchar(250)
    */
    get AuthorPerson(): string | null {
        return this.Get('AuthorPerson');
    }
}


/**
 * MJ_BizApps_Issues: Issue Number Sequences - strongly typed entity sub-class
 * * Schema: __mj_BizAppsIssues
 * * Base Table: IssueNumberSequence
 * * Base View: vwIssueNumberSequences
 * * @description Per-scope gap-free counter backing the human-readable Issue.IssueNumber. One row per normalized ScopeCode. Maintained ONLY by spAssignNextIssueNumber — never write directly.
 * * Primary Key: ScopeCode
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Issues: Issue Number Sequences')
export class mjBizAppsIssuesIssueNumberSequenceEntity extends BaseEntity<mjBizAppsIssuesIssueNumberSequenceEntityType> {
    /**
    * Loads the MJ_BizApps_Issues: Issue Number Sequences record from the database
    * @param ScopeCode: string - primary key value to load the MJ_BizApps_Issues: Issue Number Sequences record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsIssuesIssueNumberSequenceEntity
    * @method
    * @override
    */
    public async Load(ScopeCode: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ScopeCode', Value: ScopeCode });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Issues: Issue Number Sequences entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * NextSequenceNumber: The next sequence number must be a positive integer greater than zero to ensure sequence generation starts correctly.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateNextSequenceNumberGreaterThanZero(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * The next sequence number must be a positive integer greater than zero to ensure sequence generation starts correctly.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateNextSequenceNumberGreaterThanZero(result: ValidationResult) {
    	if (this.NextSequenceNumber != null && this.NextSequenceNumber <= 0) {
    		result.Errors.push(new ValidationErrorInfo(
    			"NextSequenceNumber",
    			"The next sequence number must be greater than 0.",
    			this.NextSequenceNumber,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ScopeCode
    * * Display Name: Scope Code
    * * SQL Data Type: nvarchar(50)
    * * Description: The normalized (trim/UPPER) AppScope this counter is for, or 'ISS' when an issue has no AppScope. Primary key.
    */
    get ScopeCode(): string {
        return this.Get('ScopeCode');
    }
    set ScopeCode(value: string) {
        this.Set('ScopeCode', value);
    }

    /**
    * * Field Name: NextSequenceNumber
    * * Display Name: Next Sequence Number
    * * SQL Data Type: int
    * * Default Value: 1
    * * Description: The next sequence value to assign for this scope. Incremented atomically (UPDLOCK/HOLDLOCK) by spAssignNextIssueNumber.
    */
    get NextSequenceNumber(): number {
        return this.Get('NextSequenceNumber');
    }
    set NextSequenceNumber(value: number) {
        this.Set('NextSequenceNumber', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }
}


/**
 * MJ_BizApps_Issues: Issue Status - strongly typed entity sub-class
 * * Schema: __mj_BizAppsIssues
 * * Base Table: IssueStatus
 * * Base View: vwIssueStatus
 * * @description Workflow state an Issue can be in (New, Triaged, In Progress, Resolved, Closed, ...). Seeded via metadata sync, not in this migration. Drives board columns.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Issues: Issue Status')
export class mjBizAppsIssuesIssueStatusEntity extends BaseEntity<mjBizAppsIssuesIssueStatusEntityType> {
    /**
    * Loads the MJ_BizApps_Issues: Issue Status record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Issues: Issue Status record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsIssuesIssueStatusEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    * * Description: Unique identifier (UUID).
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: Name
    * * Display Name: Name
    * * SQL Data Type: nvarchar(100)
    * * Description: Display name of the status (unique). E.g. 'In Progress', 'Resolved'.
    */
    get Name(): string {
        return this.Get('Name');
    }
    set Name(value: string) {
        this.Set('Name', value);
    }

    /**
    * * Field Name: Description
    * * Display Name: Description
    * * SQL Data Type: nvarchar(MAX)
    * * Description: Detailed description of what this status means in the workflow.
    */
    get Description(): string | null {
        return this.Get('Description');
    }
    set Description(value: string | null) {
        this.Set('Description', value);
    }

    /**
    * * Field Name: Sequence
    * * Display Name: Sequence
    * * SQL Data Type: int
    * * Default Value: 100
    * * Description: Sort order of the status on boards and in dropdowns. Lower values appear first.
    */
    get Sequence(): number {
        return this.Get('Sequence');
    }
    set Sequence(value: number) {
        this.Set('Sequence', value);
    }

    /**
    * * Field Name: IsDefault
    * * Display Name: Is Default
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Whether new issues default to this status. Exactly one status should have this set.
    */
    get IsDefault(): boolean {
        return this.Get('IsDefault');
    }
    set IsDefault(value: boolean) {
        this.Set('IsDefault', value);
    }

    /**
    * * Field Name: IsTerminal
    * * Display Name: Is Terminal
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Whether this is a terminal (end) state such as Closed or Won't Fix. Terminal statuses stop SLA timers and remove the issue from active queues.
    */
    get IsTerminal(): boolean {
        return this.Get('IsTerminal');
    }
    set IsTerminal(value: boolean) {
        this.Set('IsTerminal', value);
    }

    /**
    * * Field Name: ColorCode
    * * Display Name: Color Code
    * * SQL Data Type: nvarchar(20)
    * * Description: Hex (or token) color used to render this status as a chip / board column header.
    */
    get ColorCode(): string | null {
        return this.Get('ColorCode');
    }
    set ColorCode(value: string | null) {
        this.Set('ColorCode', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: IsResolved
    * * Display Name: Is Resolved
    * * SQL Data Type: bit
    * * Default Value: 0
    * * Description: Whether this is the resolved-but-not-closed state (e.g. Resolved). Entering an IsResolved status stamps Issue.ResolvedAt. Distinct from IsTerminal: an issue can be resolved while still open for confirmation before it is closed.
    */
    get IsResolved(): boolean {
        return this.Get('IsResolved');
    }
    set IsResolved(value: boolean) {
        this.Set('IsResolved', value);
    }
}


/**
 * MJ_BizApps_Issues: Issue Types - strongly typed entity sub-class
 * * Schema: __mj_BizAppsIssues
 * * Base Table: IssueType
 * * Base View: vwIssueTypes
 * * @description Lifecycle automation for a class of issue (Bug, Feature Request, Question, Feedback). Mirrors the bizapps-tasks TaskType action-hook pattern: On*ActionID columns point at core [Action] records fired at the matching lifecycle event.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Issues: Issue Types')
export class mjBizAppsIssuesIssueTypeEntity extends BaseEntity<mjBizAppsIssuesIssueTypeEntityType> {
    /**
    * Loads the MJ_BizApps_Issues: Issue Types record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Issues: Issue Types record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsIssuesIssueTypeEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    * * Description: Unique identifier (UUID).
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: Name
    * * Display Name: Name
    * * SQL Data Type: nvarchar(100)
    * * Description: Display name of the issue type (unique). E.g. 'Bug', 'Feature Request'.
    */
    get Name(): string {
        return this.Get('Name');
    }
    set Name(value: string) {
        this.Set('Name', value);
    }

    /**
    * * Field Name: Description
    * * Display Name: Description
    * * SQL Data Type: nvarchar(MAX)
    * * Description: Detailed description of what this issue type represents and when to use it.
    */
    get Description(): string | null {
        return this.Get('Description');
    }
    set Description(value: string | null) {
        this.Set('Description', value);
    }

    /**
    * * Field Name: IconClass
    * * Display Name: Icon Class
    * * SQL Data Type: nvarchar(100)
    * * Description: Font Awesome (or similar) icon class shown next to issues of this type in the UI.
    */
    get IconClass(): string | null {
        return this.Get('IconClass');
    }
    set IconClass(value: string | null) {
        this.Set('IconClass', value);
    }

    /**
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
    * * Description: Priority assigned to new issues of this type when none is specified. One of Low, Medium, High, Critical.
    */
    get DefaultPriority(): 'Critical' | 'High' | 'Low' | 'Medium' {
        return this.Get('DefaultPriority');
    }
    set DefaultPriority(value: 'Critical' | 'High' | 'Low' | 'Medium') {
        this.Set('DefaultPriority', value);
    }

    /**
    * * Field Name: DefaultTaskTypeID
    * * Display Name: Default Task Type ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Tasks: Task Types (vwTaskTypes.ID)
    * * Description: bizapps-tasks TaskType used when an Issue of this type spawns work via IssueWorkService. NULL = let the caller choose.
    */
    get DefaultTaskTypeID(): string | null {
        return this.Get('DefaultTaskTypeID');
    }
    set DefaultTaskTypeID(value: string | null) {
        this.Set('DefaultTaskTypeID', value);
    }

    /**
    * * Field Name: OnCreateActionID
    * * Display Name: On Create Action ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
    * * Description: Action fired by IssueService when an Issue of this type is created.
    */
    get OnCreateActionID(): string | null {
        return this.Get('OnCreateActionID');
    }
    set OnCreateActionID(value: string | null) {
        this.Set('OnCreateActionID', value);
    }

    /**
    * * Field Name: OnStatusChangeActionID
    * * Display Name: On Status Change Action ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
    * * Description: Action fired by IssueService when an Issue of this type changes status.
    */
    get OnStatusChangeActionID(): string | null {
        return this.Get('OnStatusChangeActionID');
    }
    set OnStatusChangeActionID(value: string | null) {
        this.Set('OnStatusChangeActionID', value);
    }

    /**
    * * Field Name: OnAssignActionID
    * * Display Name: On Assign Action ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
    * * Description: Action fired by IssueService when an Issue of this type is assigned.
    */
    get OnAssignActionID(): string | null {
        return this.Get('OnAssignActionID');
    }
    set OnAssignActionID(value: string | null) {
        this.Set('OnAssignActionID', value);
    }

    /**
    * * Field Name: OnCloseActionID
    * * Display Name: On Close Action ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Actions (vwActions.ID)
    * * Description: Action fired by IssueService when an Issue of this type is closed.
    */
    get OnCloseActionID(): string | null {
        return this.Get('OnCloseActionID');
    }
    set OnCloseActionID(value: string | null) {
        this.Set('OnCloseActionID', value);
    }

    /**
    * * Field Name: IsActive
    * * Display Name: Is Active
    * * SQL Data Type: bit
    * * Default Value: 1
    * * Description: Whether this issue type is available for new issues. Inactive types stay on historical issues but are hidden from selection.
    */
    get IsActive(): boolean {
        return this.Get('IsActive');
    }
    set IsActive(value: boolean) {
        this.Set('IsActive', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: ExtensionEntity
    * * Display Name: Extension Entity
    * * SQL Data Type: nvarchar(255)
    * * Description: Optional MemberJunction Entity name (e.g. MJ_ManagedIT: Managed IT Tickets) of the disjoint 1-level IS-A child of MJ_BizApps_Issues: Issues provisioned for issues of this type. Read declaratively by Issue SubtypeSelector (IssueTypeID.ExtensionEntity).
    */
    get ExtensionEntity(): string | null {
        return this.Get('ExtensionEntity');
    }
    set ExtensionEntity(value: string | null) {
        this.Set('ExtensionEntity', value);
    }

    /**
    * * Field Name: DefaultTaskType
    * * Display Name: Default Task Type
    * * SQL Data Type: nvarchar(100)
    */
    get DefaultTaskType(): string | null {
        return this.Get('DefaultTaskType');
    }

    /**
    * * Field Name: OnCreateAction
    * * Display Name: On Create Action
    * * SQL Data Type: nvarchar(425)
    */
    get OnCreateAction(): string | null {
        return this.Get('OnCreateAction');
    }

    /**
    * * Field Name: OnStatusChangeAction
    * * Display Name: On Status Change Action
    * * SQL Data Type: nvarchar(425)
    */
    get OnStatusChangeAction(): string | null {
        return this.Get('OnStatusChangeAction');
    }

    /**
    * * Field Name: OnAssignAction
    * * Display Name: On Assign Action
    * * SQL Data Type: nvarchar(425)
    */
    get OnAssignAction(): string | null {
        return this.Get('OnAssignAction');
    }

    /**
    * * Field Name: OnCloseAction
    * * Display Name: On Close Action
    * * SQL Data Type: nvarchar(425)
    */
    get OnCloseAction(): string | null {
        return this.Get('OnCloseAction');
    }
}


/**
 * MJ_BizApps_Issues: Issues - strongly typed entity sub-class
 * * Schema: __mj_BizAppsIssues
 * * Base Table: Issue
 * * Base View: vwIssues
 * * @description The core case / ticket / feedback record. Carries reporter, polymorphic assignee (Person or AI Agent), and a polymorphic source (any record the issue is about). Spawns bizapps-tasks Tasks for the actual work via TaskLink.
 * * Primary Key: ID
 * @extends {BaseEntity}
 * @class
 * @public
 */
@RegisterClass(BaseEntity, 'MJ_BizApps_Issues: Issues')
export class mjBizAppsIssuesIssueEntity extends BaseEntity<mjBizAppsIssuesIssueEntityType> {
    /**
    * Loads the MJ_BizApps_Issues: Issues record from the database
    * @param ID: string - primary key value to load the MJ_BizApps_Issues: Issues record.
    * @param EntityRelationshipsToLoad - (optional) the relationships to load
    * @returns {Promise<boolean>} - true if successful, false otherwise
    * @public
    * @async
    * @memberof mjBizAppsIssuesIssueEntity
    * @method
    * @override
    */
    public async Load(ID: string, EntityRelationshipsToLoad?: string[]) : Promise<boolean> {
        const compositeKey: CompositeKey = new CompositeKey();
        compositeKey.KeyValuePairs.push({ FieldName: 'ID', Value: ID });
        return await super.InnerLoad(compositeKey, EntityRelationshipsToLoad);
    }

    /**
    * Validate() method override for MJ_BizApps_Issues: Issues entity. This is an auto-generated method that invokes the generated validators for this entity for the following fields:
    * * Table-Level: Both Assignee Entity and Assignee Record must either be provided together or both left blank to ensure the assignee reference is complete.
    * @public
    * @method
    * @override
    */
    public override Validate(): ValidationResult {
        const result = super.Validate();
        this.ValidateAssigneeFieldsCoexistence(result);
        result.Success = result.Success && (result.Errors.length === 0);

        return result;
    }

    /**
    * Both Assignee Entity and Assignee Record must either be provided together or both left blank to ensure the assignee reference is complete.
    * @param result - the ValidationResult object to add any errors or warnings to
    * @public
    * @method
    */
    public ValidateAssigneeFieldsCoexistence(result: ValidationResult) {
    	const hasEntity = this.AssigneeEntityID != null;
    	const hasRecord = this.AssigneeRecordID != null;
    
    	if (hasEntity !== hasRecord) {
    		result.Errors.push(new ValidationErrorInfo(
    			"AssigneeEntityID",
    			"Both Assignee Entity and Assignee Record must be specified together, or both must be left empty.",
    			this.AssigneeEntityID,
    			ValidationErrorType.Failure
    		));
    	}
    }

    /**
    * * Field Name: ID
    * * Display Name: ID
    * * SQL Data Type: uniqueidentifier
    * * Default Value: newsequentialid()
    * * Description: Unique identifier (UUID).
    */
    get ID(): string {
        return this.Get('ID');
    }
    set ID(value: string) {
        this.Set('ID', value);
    }

    /**
    * * Field Name: IssueNumber
    * * Display Name: Issue Number
    * * SQL Data Type: nvarchar(50)
    * * Description: Human-readable case identifier, format {SCOPE}-{seq} (e.g. 'MJC-42'), where SCOPE is the normalized (trim/UPPER) AppScope or 'ISS' when none. Assigned once on insert by spAssignNextIssueNumber via IssueEntityServer; immutable thereafter. UNIQUE. Per-AppScope (globally sequential across orgs sharing a scope) — Izzy layers a separate per-org TKT-#### on top.
    */
    get IssueNumber(): string | null {
        return this.Get('IssueNumber');
    }
    set IssueNumber(value: string | null) {
        this.Set('IssueNumber', value);
    }

    /**
    * * Field Name: Title
    * * Display Name: Title
    * * SQL Data Type: nvarchar(500)
    * * Description: Short, one-line summary of the issue.
    */
    get Title(): string {
        return this.Get('Title');
    }
    set Title(value: string) {
        this.Set('Title', value);
    }

    /**
    * * Field Name: Description
    * * Display Name: Description
    * * SQL Data Type: nvarchar(MAX)
    * * Description: Full description / body of the issue (Markdown or plain text).
    */
    get Description(): string | null {
        return this.Get('Description');
    }
    set Description(value: string | null) {
        this.Set('Description', value);
    }

    /**
    * * Field Name: IssueTypeID
    * * Display Name: Issue Type ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Issues: Issue Types (vwIssueTypes.ID)
    * * Description: The IssueType classifying this issue. Drives lifecycle action hooks and the default spawned task type.
    */
    get IssueTypeID(): string {
        return this.Get('IssueTypeID');
    }
    set IssueTypeID(value: string) {
        this.Set('IssueTypeID', value);
    }

    /**
    * * Field Name: StatusID
    * * Display Name: Status ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Issues: Issue Status (vwIssueStatus.ID)
    * * Description: Current workflow status of the issue.
    */
    get StatusID(): string {
        return this.Get('StatusID');
    }
    set StatusID(value: string) {
        this.Set('StatusID', value);
    }

    /**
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
    * * Description: Impact of the issue (how bad it is): Low, Medium, High, Critical. Distinct from Priority.
    */
    get Severity(): 'Critical' | 'High' | 'Low' | 'Medium' {
        return this.Get('Severity');
    }
    set Severity(value: 'Critical' | 'High' | 'Low' | 'Medium') {
        this.Set('Severity', value);
    }

    /**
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
    * * Description: Scheduling priority (how soon to address it): Low, Medium, High, Critical. Distinct from Severity.
    */
    get Priority(): 'Critical' | 'High' | 'Low' | 'Medium' {
        return this.Get('Priority');
    }
    set Priority(value: 'Critical' | 'High' | 'Low' | 'Medium') {
        this.Set('Priority', value);
    }

    /**
    * * Field Name: ReporterPersonID
    * * Display Name: Reporter Person ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
    * * Description: The Person who raised the issue, when known internally. NULL for external/anonymous reporters (use ReporterEmail).
    */
    get ReporterPersonID(): string | null {
        return this.Get('ReporterPersonID');
    }
    set ReporterPersonID(value: string | null) {
        this.Set('ReporterPersonID', value);
    }

    /**
    * * Field Name: ReporterEmail
    * * Display Name: Reporter Email
    * * SQL Data Type: nvarchar(320)
    * * Description: Email of the reporter, used when there is no linked Person (external feedback, email-in).
    */
    get ReporterEmail(): string | null {
        return this.Get('ReporterEmail');
    }
    set ReporterEmail(value: string | null) {
        this.Set('ReporterEmail', value);
    }

    /**
    * * Field Name: AssigneeEntityID
    * * Display Name: Assignee Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: Polymorphic assignee: the core Entity of the assignee (e.g. a Person entity or an AI Agent entity). Paired with AssigneeRecordID.
    */
    get AssigneeEntityID(): string | null {
        return this.Get('AssigneeEntityID');
    }
    set AssigneeEntityID(value: string | null) {
        this.Set('AssigneeEntityID', value);
    }

    /**
    * * Field Name: AssigneeRecordID
    * * Display Name: Assignee Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: Polymorphic assignee: the primary key (as string) of the assignee record within AssigneeEntityID.
    */
    get AssigneeRecordID(): string | null {
        return this.Get('AssigneeRecordID');
    }
    set AssigneeRecordID(value: string | null) {
        this.Set('AssigneeRecordID', value);
    }

    /**
    * * Field Name: SourceEntityID
    * * Display Name: Source Entity ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ: Entities (vwEntities.ID)
    * * Description: Polymorphic source: the core Entity of the record this issue is about (what the feedback concerns). Paired with SourceRecordID.
    */
    get SourceEntityID(): string | null {
        return this.Get('SourceEntityID');
    }
    set SourceEntityID(value: string | null) {
        this.Set('SourceEntityID', value);
    }

    /**
    * * Field Name: SourceRecordID
    * * Display Name: Source Record ID
    * * SQL Data Type: nvarchar(450)
    * * Description: Polymorphic source: the primary key (as string) of the source record within SourceEntityID.
    */
    get SourceRecordID(): string | null {
        return this.Get('SourceRecordID');
    }
    set SourceRecordID(value: string | null) {
        this.Set('SourceRecordID', value);
    }

    /**
    * * Field Name: AppScope
    * * Display Name: App Scope
    * * SQL Data Type: nvarchar(255)
    * * Description: Which app / product this issue belongs to (free-text scope tag, e.g. 'MJC', 'Explorer').
    */
    get AppScope(): string | null {
        return this.Get('AppScope');
    }
    set AppScope(value: string | null) {
        this.Set('AppScope', value);
    }

    /**
    * * Field Name: ResolvedAt
    * * Display Name: Resolved At
    * * SQL Data Type: datetimeoffset
    * * Description: Timestamp the issue was resolved (entered a resolved state). NULL while unresolved.
    */
    get ResolvedAt(): Date | null {
        return this.Get('ResolvedAt');
    }
    set ResolvedAt(value: Date | null) {
        this.Set('ResolvedAt', value);
    }

    /**
    * * Field Name: ClosedAt
    * * Display Name: Closed At
    * * SQL Data Type: datetimeoffset
    * * Description: Timestamp the issue was closed (entered a terminal state). NULL while open.
    */
    get ClosedAt(): Date | null {
        return this.Get('ClosedAt');
    }
    set ClosedAt(value: Date | null) {
        this.Set('ClosedAt', value);
    }

    /**
    * * Field Name: CreatedByPersonID
    * * Display Name: Created By Person ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Common: People (vwPeople.ID)
    * * Description: The Person who created the issue record in the system (may differ from the reporter).
    */
    get CreatedByPersonID(): string | null {
        return this.Get('CreatedByPersonID');
    }
    set CreatedByPersonID(value: string | null) {
        this.Set('CreatedByPersonID', value);
    }

    /**
    * * Field Name: __mj_CreatedAt
    * * Display Name: Created At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_CreatedAt(): Date {
        return this.Get('__mj_CreatedAt');
    }

    /**
    * * Field Name: __mj_UpdatedAt
    * * Display Name: Updated At
    * * SQL Data Type: datetimeoffset
    * * Default Value: getutcdate()
    */
    get __mj_UpdatedAt(): Date {
        return this.Get('__mj_UpdatedAt');
    }

    /**
    * * Field Name: PredictedCriticalEscalationProbability
    * * Display Name: Escalation Probability
    * * SQL Data Type: decimal(5, 4)
    * * Description: Predicted probability (0.0000 - 1.0000) that this issue escalates to critical or high back-and-forth severity.
    */
    get PredictedCriticalEscalationProbability(): number | null {
        return this.Get('PredictedCriticalEscalationProbability');
    }
    set PredictedCriticalEscalationProbability(value: number | null) {
        this.Set('PredictedCriticalEscalationProbability', value);
    }

    /**
    * * Field Name: PredictedEscalationRiskBand
    * * Display Name: Escalation Risk Band
    * * SQL Data Type: nvarchar(20)
    * * Value List Type: List
    * * Possible Values 
    *   * Critical
    *   * High
    *   * Low
    *   * Medium
    * * Description: Operational escalation risk tier: Low (<0.30), Medium (0.30-0.70), High (>0.70), or Critical (>=0.90).
    */
    get PredictedEscalationRiskBand(): 'Critical' | 'High' | 'Low' | 'Medium' | null {
        return this.Get('PredictedEscalationRiskBand');
    }
    set PredictedEscalationRiskBand(value: 'Critical' | 'High' | 'Low' | 'Medium' | null) {
        this.Set('PredictedEscalationRiskBand', value);
    }

    /**
    * * Field Name: PredictedEscalationScoredAt
    * * Display Name: Escalation Scored At
    * * SQL Data Type: datetimeoffset
    * * Description: Timestamp when this issue was last scored by the predictive escalation model.
    */
    get PredictedEscalationScoredAt(): Date | null {
        return this.Get('PredictedEscalationScoredAt');
    }
    set PredictedEscalationScoredAt(value: Date | null) {
        this.Set('PredictedEscalationScoredAt', value);
    }

    /**
    * * Field Name: AssigneeRecordUUID
    * * Display Name: Assignee Record UUID
    * * SQL Data Type: uniqueidentifier
    * * Description: Persisted computed UUID extracted from AssigneeRecordID for indexed RecordAccessGrant RLS lookups. Read-only.
    */
    get AssigneeRecordUUID(): string | null {
        return this.Get('AssigneeRecordUUID');
    }

    /**
    * * Field Name: SourceRecordUUID
    * * Display Name: Source Record UUID
    * * SQL Data Type: uniqueidentifier
    * * Description: Persisted computed UUID extracted from SourceRecordID for indexed RecordAccessGrant RLS lookups. Read-only.
    */
    get SourceRecordUUID(): string | null {
        return this.Get('SourceRecordUUID');
    }

    /**
    * * Field Name: OrganizationID
    * * Display Name: Organization ID
    * * SQL Data Type: uniqueidentifier
    * * Related Entity/Foreign Key: MJ_BizApps_Common: Organizations (vwOrganizations.ID)
    * * Description: Optional organization (from MJ_BizApps_Common: Organizations) that owns or is the subject of this issue for multi-client service delivery and reporting.
    */
    get OrganizationID(): string | null {
        return this.Get('OrganizationID');
    }
    set OrganizationID(value: string | null) {
        this.Set('OrganizationID', value);
    }

    /**
    * * Field Name: FirstResponseDueAt
    * * Display Name: First Response Due At
    * * SQL Data Type: datetimeoffset
    * * Description: SLA target timestamp by which an initial human or automated substantive response must be recorded on this issue.
    */
    get FirstResponseDueAt(): Date | null {
        return this.Get('FirstResponseDueAt');
    }
    set FirstResponseDueAt(value: Date | null) {
        this.Set('FirstResponseDueAt', value);
    }

    /**
    * * Field Name: ResolutionDueAt
    * * Display Name: Resolution Due At
    * * SQL Data Type: datetimeoffset
    * * Description: SLA target timestamp by which this issue must reach a resolved status.
    */
    get ResolutionDueAt(): Date | null {
        return this.Get('ResolutionDueAt');
    }
    set ResolutionDueAt(value: Date | null) {
        this.Set('ResolutionDueAt', value);
    }

    /**
    * * Field Name: FirstRespondedAt
    * * Display Name: First Responded At
    * * SQL Data Type: datetimeoffset
    * * Description: Timestamp when the first substantive response was recorded on this issue, used alongside FirstResponseDueAt to measure SLA attainment.
    */
    get FirstRespondedAt(): Date | null {
        return this.Get('FirstRespondedAt');
    }
    set FirstRespondedAt(value: Date | null) {
        this.Set('FirstRespondedAt', value);
    }

    /**
    * * Field Name: ExternalSyncKey
    * * Display Name: External Sync Key
    * * SQL Data Type: nvarchar(255)
    * * Description: Optional external ticketing identifier (e.g. ServiceNow sys_id, Jira key, Autotask ticket number) when mirroring this issue with an external system.
    */
    get ExternalSyncKey(): string | null {
        return this.Get('ExternalSyncKey');
    }
    set ExternalSyncKey(value: string | null) {
        this.Set('ExternalSyncKey', value);
    }

    /**
    * * Field Name: ExternalSyncProvider
    * * Display Name: External Sync Provider
    * * SQL Data Type: nvarchar(100)
    * * Description: Optional identifier of the external ticketing provider associated with ExternalSyncKey (e.g. ServiceNow, Jira, Zendesk, Autotask).
    */
    get ExternalSyncProvider(): string | null {
        return this.Get('ExternalSyncProvider');
    }
    set ExternalSyncProvider(value: string | null) {
        this.Set('ExternalSyncProvider', value);
    }

    /**
    * * Field Name: IssueType
    * * Display Name: Issue Type
    * * SQL Data Type: nvarchar(100)
    */
    get IssueType(): string | null {
        return this.Get('IssueType');
    }

    /**
    * * Field Name: Status
    * * Display Name: Status
    * * SQL Data Type: nvarchar(100)
    */
    get Status(): string | null {
        return this.Get('Status');
    }

    /**
    * * Field Name: ReporterPerson
    * * Display Name: Reporter Person
    * * SQL Data Type: nvarchar(250)
    */
    get ReporterPerson(): string | null {
        return this.Get('ReporterPerson');
    }

    /**
    * * Field Name: AssigneeEntity
    * * Display Name: Assignee Entity
    * * SQL Data Type: nvarchar(255)
    */
    get AssigneeEntity(): string | null {
        return this.Get('AssigneeEntity');
    }

    /**
    * * Field Name: SourceEntity
    * * Display Name: Source Entity
    * * SQL Data Type: nvarchar(255)
    */
    get SourceEntity(): string | null {
        return this.Get('SourceEntity');
    }

    /**
    * * Field Name: CreatedByPerson
    * * Display Name: Created By Person
    * * SQL Data Type: nvarchar(250)
    */
    get CreatedByPerson(): string | null {
        return this.Get('CreatedByPerson');
    }

    /**
    * * Field Name: Organization
    * * Display Name: Organization
    * * SQL Data Type: nvarchar(255)
    */
    get Organization(): string | null {
        return this.Get('Organization');
    }

    /**
    * * Field Name: IsCriticalEscalation
    * * Display Name: Is Critical Escalation
    * * SQL Data Type: varchar(9)
    */
    get IsCriticalEscalation(): string {
        return this.Get('IsCriticalEscalation');
    }

    /**
    * * Field Name: CommentsCount
    * * Display Name: Comments Count
    * * SQL Data Type: int
    */
    get CommentsCount(): number {
        return this.Get('CommentsCount');
    }

    /**
    * * Field Name: HasAssignee
    * * Display Name: Has Assignee
    * * SQL Data Type: int
    */
    get HasAssignee(): number {
        return this.Get('HasAssignee');
    }

    /**
    * * Field Name: TitleLength
    * * Display Name: Title Length
    * * SQL Data Type: int
    */
    get TitleLength(): number {
        return this.Get('TitleLength');
    }

    /**
    * * Field Name: DescriptionLength
    * * Display Name: Description Length
    * * SQL Data Type: bigint
    */
    get DescriptionLength(): number {
        return this.Get('DescriptionLength');
    }
}
