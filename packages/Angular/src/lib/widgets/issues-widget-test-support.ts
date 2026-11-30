import {
    CompositeKey,
    type DatasetItemFilterType,
    type DatasetResultType,
    type DatasetStatusResultType,
    EntityInfo,
    type EntityMergeOptions,
    type EntityRecordNameInput,
    type EntityRecordNameResult,
    type GetRecordDependenciesOptions,
    type ILocalStorageProvider,
    type IMetadataProvider,
    type PotentialDuplicateRequest,
    type PotentialDuplicateResponse,
    ProviderBase,
    type ProviderType,
    type QueryExecutionSpec,
    type RecordDependency,
    type RecordMergeRequest,
    type RecordMergeResult,
    RunQueryResult,
    type RunViewParams,
    type RunViewResult,
    type ScoredCandidate,
    type TransactionGroupBase,
    UserInfo,
} from '@memberjunction/core';
import { UUIDsEqual } from '@memberjunction/global';
import type { JsonObject, WidgetHostProps } from '@memberjunction/interactive-component-types';
import {
    ISSUES_ENTITY_NAME,
    type IssueWidgetRow,
    OPEN_ISSUE_SQL_PREDICATE,
    PEOPLE_ENTITY_NAME,
} from './issues-widget-shared';

export const TEST_ROLE_ID = '90000000-0000-4000-8000-000000000001';
export const TEST_USER_ID = '11111111-1111-4111-8111-111111111111';
export const OTHER_USER_ID = '22222222-2222-4222-8222-222222222222';
export const TEST_PERSON_ID = '33333333-3333-4333-8333-333333333333';
export const TEST_ORG_ID = '44444444-4444-4444-8444-444444444444';

export interface PersonLookupTestRow {
    ID: string;
}

export type WidgetRunViewResponse =
    | RunViewResult<IssueWidgetRow>
    | RunViewResult<PersonLookupTestRow>;

export type WidgetRunViewHandler = (
    params: RunViewParams,
    contextUser?: UserInfo,
) => Promise<WidgetRunViewResponse>;

class MemoryLocalStorageProvider implements ILocalStorageProvider {
    public async GetItem<T = string>(_key: string, _category?: string): Promise<T | null> {
        return null;
    }
    public async GetItems<T = string>(_keys: string[], _category?: string): Promise<Map<string, T | null>> {
        return new Map<string, T | null>();
    }
    public async SetItem<T>(_key: string, _value: T): Promise<void> {
        /* no-op */
    }
    public async Remove(_key: string): Promise<void> {
        /* no-op */
    }
    public async ClearCategory(_category: string): Promise<void> {
        /* no-op */
    }
    public async GetCategoryKeys(_category: string): Promise<string[]> {
        return [];
    }
}

export interface StubProviderOptions {
    readonly includePeopleEntity?: boolean;
    readonly canReadIssues?: boolean;
    readonly emptyEntities?: boolean;
}

/**
 * Strongly-typed `ProviderBase` test stub for Issues widget specs (zero `any`, zero `unknown`).
 */
export class StubIssuesWidgetProvider extends ProviderBase {
    private readonly localStorageStub = new MemoryLocalStorageProvider();
    private currentUserValue: UserInfo | null = null;
    private readonly entitiesList: EntityInfo[];
    public runViewHandler: WidgetRunViewHandler;
    public readonly runViewCalls: RunViewParams[] = [];

    public constructor(runViewHandler: WidgetRunViewHandler, options: StubProviderOptions = {}) {
        super();
        this.runViewHandler = runViewHandler;
        const canReadIssues = options.canReadIssues ?? true;

        if (options.emptyEntities) {
            this.entitiesList = [];
            return;
        }

        const issuesEntityId = '99999999-9999-4999-8999-999999999901';
        this.entitiesList = [
            new EntityInfo(
                {
                    ID: issuesEntityId,
                    Name: ISSUES_ENTITY_NAME,
                    SchemaName: '__mj_BizAppsIssues',
                    BaseTable: 'Issue',
                    BaseView: 'vwIssues',
                    Fields: [
                        { Name: 'ID', Type: 'uniqueidentifier', IsPrimaryKey: true },
                        { Name: 'IssueNumber', Type: 'nvarchar' },
                        { Name: 'Title', Type: 'nvarchar' },
                        { Name: 'Severity', Type: 'nvarchar' },
                        { Name: 'Priority', Type: 'nvarchar' },
                        { Name: 'StatusID', Type: 'uniqueidentifier' },
                        { Name: 'Status', Type: 'nvarchar' },
                        { Name: 'AppScope', Type: 'nvarchar' },
                        { Name: 'AssigneeRecordID', Type: 'uniqueidentifier' },
                        { Name: 'ReporterEmail', Type: 'nvarchar' },
                        { Name: 'ResolvedAt', Type: 'datetimeoffset' },
                        { Name: 'ClosedAt', Type: 'datetimeoffset' },
                        { Name: '__mj_CreatedAt', Type: 'datetimeoffset' },
                    ],
                    Permissions: [
                        {
                            EntityID: issuesEntityId,
                            RoleID: TEST_ROLE_ID,
                            CanRead: canReadIssues,
                        },
                    ],
                },
                this,
            ),
        ];

        if (options.includePeopleEntity) {
            const peopleEntityId = '99999999-9999-4999-8999-999999999902';
            this.entitiesList.push(
                new EntityInfo(
                    {
                        ID: peopleEntityId,
                        Name: PEOPLE_ENTITY_NAME,
                        SchemaName: '__mj_BizAppsCommon',
                        BaseTable: 'Person',
                        BaseView: 'vwPeople',
                        Fields: [
                            { Name: 'ID', Type: 'uniqueidentifier', IsPrimaryKey: true },
                            { Name: 'Email', Type: 'nvarchar' },
                        ],
                        Permissions: [
                            {
                                EntityID: peopleEntityId,
                                RoleID: TEST_ROLE_ID,
                                CanRead: true,
                            },
                        ],
                    },
                    this,
                ),
            );
        }
    }

    public SetTestCurrentUser(user: UserInfo | null): void {
        this.currentUserValue = user;
    }

    public override get CurrentUser(): UserInfo {
        return this.currentUserValue ?? super.CurrentUser;
    }

    public override get Entities(): EntityInfo[] {
        return this.entitiesList;
    }

    public override EntityByName(entityName: string): EntityInfo | undefined {
        const normalized = entityName.trim().toLowerCase();
        return this.entitiesList.find((e) => e.Name.toLowerCase() === normalized);
    }

    protected get AllowRefresh(): boolean {
        return false;
    }
    public get ProviderType(): ProviderType {
        return 'Network';
    }
    public get DatabaseConnection(): object {
        return {};
    }
    public get InstanceConnectionString(): string {
        return 'stub://issues-widget-test';
    }
    public get LocalStorageProvider(): ILocalStorageProvider {
        return this.localStorageStub;
    }
    protected get Metadata(): IMetadataProvider {
        return this;
    }

    protected async InternalGetEntityRecordName(
        _entityName: string,
        _compositeKey: CompositeKey,
    ): Promise<string> {
        return '';
    }
    protected async InternalGetEntityRecordNames(
        _info: EntityRecordNameInput[],
    ): Promise<EntityRecordNameResult[]> {
        return [];
    }
    public async GetRecordFavoriteStatus(
        _userId: string,
        _entityName: string,
        _compositeKey: CompositeKey,
    ): Promise<boolean> {
        return false;
    }
    public async SetRecordFavoriteStatus(
        _userId: string,
        _entityName: string,
        _compositeKey: CompositeKey,
        _isFavorite: boolean,
    ): Promise<void> {
        /* stub */
    }

    public override async RunView<T = IssueWidgetRow>(
        params: RunViewParams,
        contextUser?: UserInfo,
    ): Promise<RunViewResult<T>> {
        return this.InternalRunView<T>(params, contextUser);
    }

    public override async RunViews<T = IssueWidgetRow>(
        params: RunViewParams[],
        contextUser?: UserInfo,
    ): Promise<RunViewResult<T>[]> {
        return this.InternalRunViews<T>(params, contextUser);
    }

    protected async InternalRunView<T>(
        params: RunViewParams,
        contextUser?: UserInfo,
    ): Promise<RunViewResult<T>> {
        this.runViewCalls.push(params);
        const res = await this.runViewHandler(params, contextUser);
        return {
            Success: res.Success,
            Results: res.Results as T[],
            RowCount: res.RowCount,
            TotalRowCount: res.TotalRowCount,
            ExecutionTime: res.ExecutionTime,
            ErrorMessage: res.ErrorMessage,
            UserViewRunID: res.UserViewRunID,
        };
    }

    protected async InternalRunViews<T>(
        params: RunViewParams[],
        contextUser?: UserInfo,
    ): Promise<RunViewResult<T>[]> {
        return Promise.all(params.map((p) => this.InternalRunView<T>(p, contextUser)));
    }

    protected async InternalRunQuery(): Promise<RunQueryResult> {
        return {
            Success: true,
            Results: [],
            RowCount: 0,
            TotalRowCount: 0,
            ExecutionTime: 0,
            ErrorMessage: '',
            QueryID: '',
            QueryName: '',
        };
    }

    protected async InternalRunQueries(): Promise<RunQueryResult[]> {
        return [];
    }

    protected async searchEntitiesSemanticPass(): Promise<ScoredCandidate[]> {
        return [];
    }

    protected async InternalExecuteQueryFromSpec(_spec: QueryExecutionSpec): Promise<RunQueryResult> {
        return this.InternalRunQuery();
    }

    protected async GetCurrentUser(): Promise<UserInfo> {
        return this.CurrentUser;
    }

    public async GetRecordDependencies(
        _entityName: string,
        _compositeKey: CompositeKey,
        _contextUser?: UserInfo | GetRecordDependenciesOptions,
    ): Promise<RecordDependency[]> {
        return [];
    }

    public async GetRecordDuplicates(
        _params: PotentialDuplicateRequest,
    ): Promise<PotentialDuplicateResponse> {
        return { Status: 'Success', PotentialDuplicateResult: [] };
    }

    public async MergeRecords(
        request: RecordMergeRequest,
        _contextUser?: UserInfo,
        _options?: EntityMergeOptions,
    ): Promise<RecordMergeResult> {
        return {
            Success: false,
            OverallStatus: 'Skipped',
            RecordMergeLogID: null,
            RecordStatus: [],
            Request: request,
        };
    }

    public async GetDatasetByName(
        datasetName: string,
        _itemFilters?: DatasetItemFilterType[],
    ): Promise<DatasetResultType> {
        return {
            Success: true,
            Status: 'Success',
            DatasetID: '',
            DatasetName: datasetName,
            Results: [],
            LatestUpdateDate: new Date(),
        };
    }

    public async GetDatasetStatusByName(
        _datasetName: string,
        _itemFilters?: DatasetItemFilterType[],
    ): Promise<DatasetStatusResultType> {
        return {
            Success: true,
            Status: 'Success',
            DatasetID: '',
            DatasetName: '',
            LatestUpdateDate: new Date(),
            EntityUpdateDates: [],
        };
    }

    public async CreateTransactionGroup(): Promise<TransactionGroupBase> {
        throw new Error('Transactions not supported in widget test stub');
    }
}

export function createTestUser(
    provider: IMetadataProvider,
    overrides: { id?: string; email?: string; name?: string } = {},
): UserInfo {
    return new UserInfo(provider, {
        ID: overrides.id ?? TEST_USER_ID,
        Name: overrides.name ?? 'Camille Laurent',
        Email: overrides.email ?? 'camille@morecheese.org',
        IsActive: true,
        UserRoles: [{ UserID: overrides.id ?? TEST_USER_ID, RoleID: TEST_ROLE_ID }],
    });
}

export function createTestWidgetHostProps(options: {
    surface?: WidgetHostProps['surface'];
    userId?: string;
    omitUserId?: boolean;
    organizationId?: string;
    userSettings?: JsonObject;
    isCompact?: boolean;
    onOpenRecord?: WidgetHostProps['onOpenRecord'];
    onSaveUserSettings?: WidgetHostProps['onSaveUserSettings'];
} = {}): WidgetHostProps {
    return {
        componentRole: 'widget',
        surface: options.surface ?? 'dashboard',
        placementId: 'issues-widget-placement-1',
        sizeClass: 'md',
        hostContext: {
            applicationName: 'MJExplorer',
            dashboardId: 'dash-issues-1',
            ...(!options.omitUserId
                ? options.userId !== undefined
                    ? { userId: options.userId }
                    : { userId: TEST_USER_ID }
                : {}),
            ...(options.organizationId !== undefined ? { organizationId: options.organizationId } : {}),
            ...(options.isCompact !== undefined ? { isCompact: options.isCompact } : {}),
        },
        userSettings: options.userSettings ?? {},
        onOpenRecord: options.onOpenRecord ?? (() => undefined),
        onInvokeAction: async () => ({ success: true }),
        onNotify: () => undefined,
        onSaveUserSettings: options.onSaveUserSettings ?? (() => undefined),
    };
}

export function createIssueRowsResult(rows: IssueWidgetRow[]): RunViewResult<IssueWidgetRow> {
    return {
        Success: true,
        Results: rows,
        RowCount: rows.length,
        TotalRowCount: rows.length,
        ExecutionTime: 1,
        ErrorMessage: '',
        UserViewRunID: '',
    };
}

export function createPersonRowsResult(rows: PersonLookupTestRow[]): RunViewResult<PersonLookupTestRow> {
    return {
        Success: true,
        Results: rows,
        RowCount: rows.length,
        TotalRowCount: rows.length,
        ExecutionTime: 1,
        ErrorMessage: '',
        UserViewRunID: '',
    };
}

export function createFailedRunViewResult(errorMessage: string): RunViewResult<IssueWidgetRow> {
    return {
        Success: false,
        Results: [],
        RowCount: 0,
        TotalRowCount: 0,
        ExecutionTime: 1,
        ErrorMessage: errorMessage,
        UserViewRunID: '',
    };
}

function parseSqlQuotedValues(segment: string): string[] {
    const values: string[] = [];
    const pattern = /'((?:[^']|'')*)'/g;
    let match = pattern.exec(segment);
    while (match !== null) {
        values.push(match[1].replace(/''/g, "'"));
        match = pattern.exec(segment);
    }
    return values;
}

function parseIssueCreatedAtMs(row: IssueWidgetRow): number {
    if (row.__mj_CreatedAt == null) {
        return 0;
    }
    const ms =
        row.__mj_CreatedAt instanceof Date
            ? row.__mj_CreatedAt.getTime()
            : Date.parse(row.__mj_CreatedAt);
    return Number.isFinite(ms) ? ms : 0;
}

/**
 * Simulates SQL Server / PostgreSQL `RunView` execution for `IssueWidgetRow` fixtures,
 * honoring `ExtraFilter`, `OrderBy`, `MaxRows`, and `ResultType: 'count_only'`.
 */
export function createFilterAwareIssueRunViewHandler(
    issueRows: readonly IssueWidgetRow[],
    peopleRows: readonly PersonLookupTestRow[] = [],
): WidgetRunViewHandler {
    return async (params: RunViewParams): Promise<WidgetRunViewResponse> => {
        if (params.EntityName === PEOPLE_ENTITY_NAME) {
            return createPersonRowsResult([...peopleRows]);
        }

        const filter = typeof params.ExtraFilter === 'string' ? params.ExtraFilter : '';
        let filtered = [...issueRows];

        if (filter.includes(OPEN_ISSUE_SQL_PREDICATE)) {
            filtered = filtered.filter(
                (row) =>
                    (row.ClosedAt == null || String(row.ClosedAt).trim() === '') &&
                    row.Status !== 'Closed' &&
                    row.Status !== "Won't Fix",
            );
        }

        const appScopeMatch = /AppScope\s*=\s*'((?:[^']|'')*)'/.exec(filter);
        if (appScopeMatch) {
            const targetScope = appScopeMatch[1].replace(/''/g, "'");
            filtered = filtered.filter((row) => row.AppScope === targetScope);
        }

        const severityEqMatch = /Severity\s*=\s*'([^']+)'/.exec(filter);
        if (severityEqMatch) {
            const targetSeverity = severityEqMatch[1];
            filtered = filtered.filter((row) => row.Severity === targetSeverity);
        } else {
            const severityInMatch = /Severity\s+IN\s*\(([^)]+)\)/.exec(filter);
            if (severityInMatch) {
                const severities = new Set(parseSqlQuotedValues(severityInMatch[1]));
                filtered = filtered.filter((row) => severities.has(row.Severity));
            }
        }

        const assigneeEqMatch = /AssigneeRecordID\s*=\s*'([^']+)'/.exec(filter);
        if (assigneeEqMatch) {
            const targetAssignee = assigneeEqMatch[1];
            filtered = filtered.filter(
                (row) => row.AssigneeRecordID != null && UUIDsEqual(row.AssigneeRecordID, targetAssignee),
            );
        } else {
            const assigneeInMatch = /AssigneeRecordID\s+IN\s*\(([^)]+)\)/.exec(filter);
            if (assigneeInMatch) {
                const candidateIds = parseSqlQuotedValues(assigneeInMatch[1]);
                filtered = filtered.filter(
                    (row) =>
                        row.AssigneeRecordID != null &&
                        candidateIds.some((id) => UUIDsEqual(row.AssigneeRecordID!, id)),
                );
            }
        }

        const orderBy = typeof params.OrderBy === 'string' ? params.OrderBy : '';
        if (orderBy.includes('Severity ASC')) {
            filtered.sort((a, b) => {
                const sevCmp = a.Severity.localeCompare(b.Severity);
                if (sevCmp !== 0) {
                    return sevCmp;
                }
                return parseIssueCreatedAtMs(b) - parseIssueCreatedAtMs(a);
            });
        } else if (orderBy.includes('__mj_CreatedAt DESC')) {
            filtered.sort((a, b) => parseIssueCreatedAtMs(b) - parseIssueCreatedAtMs(a));
        }

        if (params.ResultType === 'count_only') {
            return {
                Success: true,
                Results: [],
                RowCount: 0,
                TotalRowCount: filtered.length,
                ExecutionTime: 1,
                ErrorMessage: '',
                UserViewRunID: '',
            };
        }

        const paged =
            typeof params.MaxRows === 'number' && params.MaxRows > 0
                ? filtered.slice(0, params.MaxRows)
                : filtered;

        return {
            Success: true,
            Results: paged,
            RowCount: paged.length,
            TotalRowCount: filtered.length,
            ExecutionTime: 1,
            ErrorMessage: '',
            UserViewRunID: '',
        };
    };
}

export async function flushWidgetMicrotasks(): Promise<void> {
    for (let i = 0; i < 12; i++) {
        await Promise.resolve();
    }
}
