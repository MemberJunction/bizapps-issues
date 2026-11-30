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
import { MyIssuesPageComponent } from './my-issues.page';
import type { IssueSimpleRow } from '../shared/issue-query-types';

type RunViewHandler = (params: RunViewParams) => Promise<RunViewResult<IssueSimpleRow>>;

class MyIssuesTestProvider extends ProviderBase {
    private user: UserInfo;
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

    public constructor(email: string, handler: RunViewHandler) {
        super();
        this.handler = handler;
        this.user = new UserInfo(this, {
            ID: email ? 'user-claire' : '',
            Name: email ? 'Claire Dubois' : '',
            Email: email,
            FirstName: 'Claire',
            LastName: 'Dubois',
            IsActive: Boolean(email),
        });
    }

    public SetUserEmail(email: string): void {
        this.user = new UserInfo(this, {
            ID: email ? 'user-claire' : '',
            Name: email ? 'Claire Dubois' : '',
            Email: email,
            FirstName: 'Claire',
            LastName: 'Dubois',
            IsActive: Boolean(email),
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
        return 'test://my-issues';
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

describe('MyIssuesPageComponent', () => {
    let priorRunView: IRunViewProvider;
    let priorMetadata: IMetadataProvider;
    let provider: MyIssuesTestProvider;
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

        provider = new MyIssuesTestProvider('', async () => ({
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

    function mountMyIssues(): ComponentFixture<MyIssuesPageComponent> {
        const fixture = TestBed.createComponent(MyIssuesPageComponent);
        fixture.detectChanges();
        return fixture;
    }

    it('missing CurrentUser email yields empty state with zero RunView calls', async () => {
        const fixture = mountMyIssues();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(provider.RunViewCalls.length).toBe(0);
        expect(fixture.componentInstance.HasSessionUser).toBe(false);
        expect(fixture.componentInstance.ReportedIssues).toEqual([]);
        expect(fixture.componentInstance.OpenIssues).toEqual([]);
        expect(host.querySelector('[data-testid="my-issues-empty-user"]')).not.toBeNull();
        expect(host.querySelectorAll('mj-row.mji-issue-row').length).toBe(0);
        expect(logErrors.length).toBe(0);
    });

    it('renders user issues as mj-row with mj-badge pills and filters unresolved tab', async () => {
        const rows: IssueSimpleRow[] = [
            {
                ID: 'my-1',
                IssueNumber: 'APP-3',
                Title: 'Allergen Export Missing Italian',
                Description: 'PDF label check',
                Severity: 'Medium',
                Priority: 'Medium',
                StatusID: 'st-new',
                Status: 'New',
                ReporterEmail: 'claire.dubois@morecheese.org',
                AppScope: 'Appellation',
                __mj_CreatedAt: '2026-11-29T10:00:00Z',
                ResolvedAt: null,
            },
            {
                ID: 'my-2',
                IssueNumber: 'CERT-1',
                Title: 'UTF-8 Upload Issue',
                Description: 'Certificate filename normalization',
                Severity: 'High',
                Priority: 'High',
                StatusID: 'st-closed',
                Status: 'Closed',
                ReporterEmail: 'claire.dubois@morecheese.org',
                AppScope: 'Certification',
                __mj_CreatedAt: '2026-11-28T10:00:00Z',
                ResolvedAt: '2026-11-29T01:00:00Z',
            },
        ];

        provider.SetUserEmail('claire.dubois@morecheese.org');
        provider.SetHandler(async () => ({
            Success: true,
            Results: rows,
            RowCount: rows.length,
            TotalRowCount: rows.length,
            ErrorMessage: '',
            ExecutionTime: 1,
            UserViewRunID: '',
        }));

        const fixture = mountMyIssues();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(provider.RunViewCalls.length).toBe(1);
        expect(provider.RunViewCalls[0]?.ExtraFilter).toContain("ReporterEmail='claire.dubois@morecheese.org'");
        expect(host.querySelectorAll('mj-row.mji-issue-row').length).toBe(2);
        expect(host.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(8);

        fixture.componentInstance.SetTab('open');
        fixture.detectChanges();
        expect(host.querySelectorAll('mj-row.mji-issue-row').length).toBe(1);
        expect(host.querySelector('mj-row.mji-issue-row')?.textContent).toContain('APP-3');
    });

    it('renders error row and logs via LogError when RunView fails', async () => {
        provider.SetUserEmail('claire.dubois@morecheese.org');
        provider.SetHandler(async () => {
            throw new Error('Profile lookup error');
        });

        const fixture = mountMyIssues();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasError).toBe(true);
        expect(host.textContent).toContain('Unable to load your issues: Profile lookup error');
        expect(logErrors.some((msg) => msg.includes('MyIssuesPageComponent.LoadData'))).toBe(true);
    });
});
