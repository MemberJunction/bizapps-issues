import { ComponentFixture, TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    CompositeKey,
    DatasetItemFilterType,
    DatasetResultType,
    DatasetStatusResultType,
    EntityInfo,
    EntityMergeOptions,
    EntityRecordNameInput,
    EntityRecordNameResult,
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
    ScoredCandidate,
    TransactionGroupBase,
    UserInfo,
} from '@memberjunction/core';
import { IssueTriagePageComponent } from './issue-triage.page';
import type { IssueSimpleRow } from '../shared/issue-query-types';

type RunViewHandler = (params: RunViewParams) => Promise<RunViewResult<IssueSimpleRow>>;

class TriageTestProvider extends ProviderBase {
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
            ID: 'user-triage',
            Name: 'Elena Kovacs',
            Email: 'elena.kovacs@morecheese.org',
            FirstName: 'Elena',
            LastName: 'Kovacs',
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
        return 'test://issue-triage';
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

    public async GetRecordDependencies(_entityName: string, _compositeKey: CompositeKey): Promise<RecordDependency[]> {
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

    public async GetDatasetByName(datasetName: string): Promise<DatasetResultType> {
        return { DatasetID: 'ds-1', DatasetName: datasetName, Success: true, Status: 'Success', LatestUpdateDate: new Date(), Results: [] };
    }

    public async GetDatasetStatusByName(datasetName: string): Promise<DatasetStatusResultType> {
        return { DatasetID: 'ds-1', DatasetName: datasetName, Success: true, Status: 'Ready', LatestUpdateDate: new Date(), EntityUpdateDates: [] };
    }

    public async CreateTransactionGroup(): Promise<TransactionGroupBase> {
        throw new Error('Not implemented in test provider');
    }
}

async function flushAsync(): Promise<void> {
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

describe('IssueTriagePageComponent', () => {
    let priorRunView: IRunViewProvider;
    let priorMetadata: IMetadataProvider;
    let provider: TriageTestProvider;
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

        provider = new TriageTestProvider(async () => ({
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
    });

    afterEach(() => {
        unsubscribeLog();
        RunView.Provider = priorRunView;
        Metadata.Provider = priorMetadata;
        vi.restoreAllMocks();
    });

    function mountTriage(): ComponentFixture<IssueTriagePageComponent> {
        const fixture = TestBed.createComponent(IssueTriagePageComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('renders triage rows as mj-row with severity, priority, and status mj-badge elements', async () => {
        const rows: IssueSimpleRow[] = [
            {
                ID: 'tr-1',
                IssueNumber: 'COLD-CHAIN-1',
                Title: 'Pavilion B Excursion',
                Description: 'Excursion above +5C',
                Severity: 'Critical',
                Priority: 'Critical',
                StatusID: 'st-new',
                Status: 'New',
                ReporterEmail: 'elena.kovacs@morecheese.org',
                AppScope: 'Cold-Chain',
                __mj_CreatedAt: '2026-11-29T08:00:00Z',
                ResolvedAt: null,
            },
            {
                ID: 'tr-2',
                IssueNumber: 'LAB-2',
                Title: 'Scanner Lot Drift',
                Description: 'Barcode prefix mismatch',
                Severity: 'High',
                Priority: 'High',
                StatusID: 'st-prog',
                Status: 'In Progress',
                ReporterEmail: 'haruto.yamamoto@morecheese.org',
                AppScope: 'Sensory-Lab',
                __mj_CreatedAt: '2026-11-29T07:00:00Z',
                ResolvedAt: null,
            },
        ];

        provider.SetHandler(async () => ({
            Success: true,
            Results: rows,
            RowCount: rows.length,
            TotalRowCount: rows.length,
            ErrorMessage: '',
            ExecutionTime: 1,
            UserViewRunID: '',
        }));

        const fixture = mountTriage();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelectorAll('mj-stat-tile').length).toBe(4);
        const triageRows = host.querySelectorAll('mj-row.mji-triage-row');
        expect(triageRows.length).toBe(2);

        const firstRowBadges = triageRows[0]?.querySelectorAll('mj-badge') ?? [];
        expect(firstRowBadges.length).toBe(3);
        expect(firstRowBadges[0]?.textContent?.trim()).toBe('Critical');
        expect(firstRowBadges[1]?.textContent?.trim()).toBe('Critical');
        expect(firstRowBadges[2]?.textContent?.trim()).toBe('New');

        expect(fixture.componentInstance.CriticalCount).toBe(1);
        expect(fixture.componentInstance.HighCount).toBe(1);
        expect(fixture.componentInstance.UntriagedCount).toBe(1);
        expect(logErrors.length).toBe(0);
    });

    it('renders empty state when no triage issues exist', async () => {
        const fixture = mountTriage();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelectorAll('mj-row.mji-triage-row').length).toBe(0);
        expect(host.textContent).toContain('No critical or high priority issues in triage backlog.');
        expect(logErrors.length).toBe(0);
    });

    it('renders error row and logs via LogError when RunView throws', async () => {
        provider.SetHandler(async () => {
            throw new Error('Triage query timed out');
        });

        const fixture = mountTriage();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasError).toBe(true);
        expect(host.textContent).toContain('Unable to load triage backlog: Triage query timed out');
        expect(logErrors.some((msg) => msg.includes('IssueTriagePageComponent.LoadData'))).toBe(true);
    });
});
