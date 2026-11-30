import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    CompositeKey,
    DatasetItemFilterType,
    DatasetResultType,
    DatasetStatusResultType,
    EntityInfo,
    EntityMergeOptions,
    GetRecordDependenciesOptions,
    ILocalStorageProvider,
    IMetadataProvider,
    IRunViewProvider,
    Metadata,
    PotentialDuplicateRequest,
    PotentialDuplicateResponse,
    PotentialDuplicateResult,
    ProviderBase,
    ProviderType,
    QueryExecutionSpec,
    RecordDependency,
    RecordMergeRequest,
    RecordMergeResult,
    RegisterLogSink,
    RunQueryParams,
    RunQueryResult,
    RunView,
    RunViewParams,
    RunViewResult,
    TransactionGroupBase,
    UserInfo,
    EntityRecordNameInput,
    EntityRecordNameResult,
    ScoredCandidate,
} from '@memberjunction/core';
import { IssueEngineBase, mjBizAppsIssuesIssueStatusEntity, mjBizAppsIssuesIssueTypeEntity } from '@mj-biz-apps/issues-entities';
import { IssuesDashboardPageComponent } from './issues-dashboard.page';
import type { IssueSimpleRow } from '../shared/issue-query-types';

type RunViewHandler = (params: RunViewParams) => Promise<RunViewResult<IssueSimpleRow>>;

class DashboardTestProvider extends ProviderBase {
    private readonly user: UserInfo;
    private readonly entities: EntityInfo[] = [
        new EntityInfo({
            ID: 'ent-issues',
            Name: 'MJ_BizApps_Issues: Issues',
            Status: 'Active',
            SchemaName: '__mj_BizAppsIssues',
            BaseView: 'vwIssues',
            BaseTable: 'Issue',
        }),
    ];
    private handler: RunViewHandler;
    public RunViewCalls: RunViewParams[] = [];

    public override get Entities(): EntityInfo[] {
        return this.entities;
    }

    public override EntityByName(entityName: string): EntityInfo | undefined {
        const normalized = entityName.trim().toLowerCase();
        return this.entities.find((e) => e.Name.trim().toLowerCase() === normalized);
    }

    public constructor(handler: RunViewHandler) {
        super();
        this.handler = handler;
        this.user = new UserInfo(this, {
            ID: 'user-1',
            Name: 'Claire Dubois',
            Email: 'claire.dubois@morecheese.org',
            FirstName: 'Claire',
            LastName: 'Dubois',
            IsActive: true,
        });
    }

    public SetHandler(handler: RunViewHandler): void {
        this.handler = handler;
    }

    protected get AllowRefresh(): boolean {
        return false;
    }

    public get ProviderType(): ProviderType {
        return 'Database';
    }

    public get DatabaseConnection(): object {
        return {};
    }

    public get InstanceConnectionString(): string {
        return 'test://issues-dashboard';
    }

    protected get Metadata(): IMetadataProvider {
        return this;
    }

    public override get CurrentUser(): UserInfo {
        return this.user;
    }

    public get LocalStorageProvider(): ILocalStorageProvider {
        return {
            GetItem: async () => null,
            GetItems: async <T>(_keys: string[]): Promise<Map<string, T | null>> => new Map<string, T | null>(),
            SetItem: async () => {},
            Remove: async () => {},
        };
    }

    protected async GetCurrentUser(): Promise<UserInfo> {
        return this.user;
    }

    protected async InternalGetEntityRecordName(): Promise<string> {
        return 'Issue';
    }

    protected async InternalGetEntityRecordNames(_info: EntityRecordNameInput[]): Promise<EntityRecordNameResult[]> {
        return [];
    }

    public async GetRecordFavoriteStatus(): Promise<boolean> {
        return false;
    }

    public async SetRecordFavoriteStatus(): Promise<void> {}

    protected async InternalRunView<T>(params: RunViewParams): Promise<RunViewResult<T>> {
        this.RunViewCalls.push(params);
        const result = await this.handler(params);
        const typedResults: T[] = [];
        for (const item of result.Results) {
            typedResults.push(item as T);
        }
        return {
            Success: result.Success,
            Results: typedResults,
            RowCount: result.RowCount,
            TotalRowCount: result.TotalRowCount,
            ErrorMessage: result.ErrorMessage,
            ExecutionTime: result.ExecutionTime,
            UserViewRunID: result.UserViewRunID,
        };
    }

    protected async InternalRunViews<T>(paramsList: RunViewParams[]): Promise<RunViewResult<T>[]> {
        const results: RunViewResult<T>[] = [];
        for (const p of paramsList) {
            results.push(await this.InternalRunView<T>(p));
        }
        return results;
    }

    protected async InternalRunQuery(_params: RunQueryParams): Promise<RunQueryResult> {
        return { Success: true, Results: [], RowCount: 0, TotalRowCount: 0, ExecutionTime: 0, ErrorMessage: '', QueryID: '', QueryName: '' };
    }

    protected async InternalRunQueries(paramsList: RunQueryParams[]): Promise<RunQueryResult[]> {
        return paramsList.map(() => ({ Success: true, Results: [], RowCount: 0, TotalRowCount: 0, ExecutionTime: 0, ErrorMessage: '', QueryID: '', QueryName: '' }));
    }

    protected async searchEntitiesSemanticPass(): Promise<ScoredCandidate[]> {
        return [];
    }

    protected async InternalExecuteQueryFromSpec(_spec: QueryExecutionSpec): Promise<RunQueryResult> {
        return { Success: true, Results: [], RowCount: 0, TotalRowCount: 0, ExecutionTime: 0, ErrorMessage: '', QueryID: '', QueryName: '' };
    }

    public async GetRecordDependencies(_entityName: string, _compositeKey: CompositeKey, _contextUser?: UserInfo | GetRecordDependenciesOptions): Promise<RecordDependency[]> {
        return [];
    }

    public async GetRecordDuplicates(_params: PotentialDuplicateRequest): Promise<PotentialDuplicateResponse> {
        const response = new PotentialDuplicateResponse();
        response.Status = 'Success';
        response.PotentialDuplicateResult = [] as PotentialDuplicateResult[];
        return response;
    }

    public async MergeRecords(request: RecordMergeRequest, _contextUser?: UserInfo, _options?: EntityMergeOptions): Promise<RecordMergeResult> {
        const result = new RecordMergeResult();
        result.Success = true;
        result.OverallStatus = 'Success';
        result.RecordStatus = [];
        result.RecordMergeLogID = null;
        result.Request = request;
        return result;
    }

    public async GetDatasetByName(datasetName: string, _itemFilters?: DatasetItemFilterType[]): Promise<DatasetResultType> {
        return { DatasetID: 'ds-1', DatasetName: datasetName, Success: true, Status: 'Success', LatestUpdateDate: new Date(), Results: [] };
    }

    public async GetDatasetStatusByName(datasetName: string): Promise<DatasetStatusResultType> {
        return { DatasetID: 'ds-1', DatasetName: datasetName, Success: true, Status: 'Ready', LatestUpdateDate: new Date(), EntityUpdateDates: [] };
    }

    public async CreateTransactionGroup(): Promise<TransactionGroupBase> {
        throw new Error('Not implemented in test provider');
    }
}

function makeIssueRow(overrides: Partial<IssueSimpleRow>): IssueSimpleRow {
    return {
        ID: 'iss-default',
        IssueNumber: 'APP-1',
        Title: 'Sample Issue',
        Description: 'Sample description',
        Severity: 'Medium',
        Priority: 'Medium',
        StatusID: 'st-new',
        Status: 'New',
        ReporterEmail: 'claire.dubois@morecheese.org',
        AppScope: 'Appellation',
        __mj_CreatedAt: '2026-11-29T10:00:00Z',
        ResolvedAt: null,
        ...overrides,
    };
}

async function flushAsync(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

describe('IssuesDashboardPageComponent', () => {
    let priorRunView: IRunViewProvider;
    let priorMetadata: IMetadataProvider;
    let provider: DashboardTestProvider;
    let logErrors: string[];
    let unsubscribeLog: () => void;

    beforeEach(() => {
        priorRunView = RunView.Provider;
        priorMetadata = Metadata.Provider;
        logErrors = [];
        unsubscribeLog = RegisterLogSink((entry) => {
            if (entry.severity === 'error') {
                logErrors.push(entry.message);
            }
        });

        provider = new DashboardTestProvider(async () => ({
            Success: true,
            Results: [],
            RowCount: 0,
            TotalRowCount: 0,
            ErrorMessage: '',
            ExecutionTime: 1,
            UserViewRunID: '',
        }));
        RunView.Provider = provider;
        Metadata.Provider = provider;

        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(undefined);
        vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue([] as mjBizAppsIssuesIssueStatusEntity[]);
        vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue([] as mjBizAppsIssuesIssueTypeEntity[]);
    });

    afterEach(() => {
        unsubscribeLog();
        RunView.Provider = priorRunView;
        Metadata.Provider = priorMetadata;
        vi.restoreAllMocks();
    });

    function mountDashboard(): ComponentFixture<IssuesDashboardPageComponent> {
        const fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('renders 5 KPI mj-stat-tile elements with accurate counts from RunView results', async () => {
        const rows: IssueSimpleRow[] = [
            makeIssueRow({ ID: '1', IssueNumber: 'CC-1', Severity: 'Critical', Status: 'Reported', ResolvedAt: null }),
            makeIssueRow({ ID: '2', IssueNumber: 'CC-2', Severity: 'High', Status: 'In Progress', ResolvedAt: null }),
            makeIssueRow({ ID: '3', IssueNumber: 'CC-3', Severity: 'Medium', Status: 'Resolved', ResolvedAt: '2026-11-28T12:00:00Z' }),
            makeIssueRow({ ID: '4', IssueNumber: 'CC-4', Severity: 'Low', Status: 'Closed', ResolvedAt: '2026-11-27T12:00:00Z' }),
        ];

        provider.SetHandler(async () => ({
            Success: true,
            Results: rows,
            RowCount: rows.length,
            TotalRowCount: rows.length,
            ErrorMessage: '',
            ExecutionTime: 2,
            UserViewRunID: '',
        }));

        const fixture = mountDashboard();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        const statTiles = host.querySelectorAll('mj-stat-tile');
        expect(statTiles.length).toBe(5);
        expect(host.querySelectorAll('mj-surface').length).toBeGreaterThanOrEqual(2);
        expect(host.querySelectorAll('mj-card').length).toBeGreaterThanOrEqual(1);
        expect(host.querySelectorAll('mj-metric').length).toBe(5);
        expect(host.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(1);

        expect(fixture.componentInstance.KPIs).toEqual({
            TotalActive: 2,
            Critical: 1,
            InTriage: 1,
            Resolved: 2,
            Closed: 1,
        });

        const tileTexts = Array.from(statTiles).map((tile) => tile.textContent?.trim() ?? '');
        expect(tileTexts[0]).toContain('Active Issues');
        expect(tileTexts[0]).toContain('2');
        expect(tileTexts[1]).toContain('Critical Severity');
        expect(tileTexts[1]).toContain('1');
        expect(tileTexts[2]).toContain('In Triage');
        expect(tileTexts[2]).toContain('1');
        expect(tileTexts[3]).toContain('Resolved');
        expect(tileTexts[3]).toContain('2');
        expect(tileTexts[4]).toContain('Closed');
        expect(tileTexts[4]).toContain('1');
        expect(logErrors.length).toBe(0);
    });

    it('renders empty state card when RunView returns zero issues without logging errors', async () => {
        const fixture = mountDashboard();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasLoaded).toBe(true);
        expect(fixture.componentInstance.HasError).toBe(false);
        expect(host.textContent).toContain('No issues reported yet');
        expect(host.querySelectorAll('mj-stat-tile').length).toBe(5);
        expect(logErrors.length).toBe(0);
    });

    it('renders error state and logs via LogError when RunView returns Success=false', async () => {
        provider.SetHandler(async () => ({
            Success: false,
            Results: [],
            RowCount: 0,
            TotalRowCount: 0,
            ErrorMessage: 'Query permission denied',
            ExecutionTime: 1,
            UserViewRunID: '',
        }));

        const fixture = mountDashboard();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasError).toBe(true);
        expect(host.textContent).toContain('Unable to load issues');
        expect(host.textContent).toContain('Query permission denied');
        expect(logErrors.some((msg) => msg.includes('IssuesDashboardPageComponent.LoadData'))).toBe(true);
    });

    it('renders error state and logs via LogError when RunView throws', async () => {
        provider.SetHandler(async () => {
            throw new Error('Network failure');
        });

        const fixture = mountDashboard();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasError).toBe(true);
        expect(host.textContent).toContain('Unable to load issues');
        expect(host.textContent).toContain('Network failure');
        expect(logErrors.some((msg) => msg.includes('IssuesDashboardPageComponent.LoadData'))).toBe(true);
    });
});
