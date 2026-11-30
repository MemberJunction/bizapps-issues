import { TestBed } from '@angular/core/testing';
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
    RunQueryParams,
    RunQueryResult,
    RunView,
    RunViewParams,
    RunViewResult,
    ScoredCandidate,
    TransactionGroupBase,
    UserInfo,
} from '@memberjunction/core';
import { ResourceData } from '@memberjunction/core-entities';
import { MJGlobal } from '@memberjunction/global';
import { BaseResourceComponent } from '@memberjunction/ng-shared';
import { IssueEngineBase, mjBizAppsIssuesIssueStatusEntity, mjBizAppsIssuesIssueTypeEntity } from '@mj-biz-apps/issues-entities';
import {
    IssuesSectionResource,
    IssueTriageSectionResource,
    IssueTypesSectionResource,
    LoadIssuesSectionResources,
    MyIssuesSectionResource,
} from './issues-sections.component';
import type { IssueSimpleRow } from '../shared/issue-query-types';

class SectionsTestProvider extends ProviderBase {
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
    private readonly rows: IssueSimpleRow[];

    public override get Entities(): EntityInfo[] {
        return this.entities;
    }

    public override EntityByName(entityName: string): EntityInfo | undefined {
        const normalized = entityName.trim().toLowerCase();
        return this.entities.find((e) => e.Name.trim().toLowerCase() === normalized);
    }

    public constructor(rows: IssueSimpleRow[]) {
        super();
        this.rows = rows;
        this.user = new UserInfo(this, {
            ID: 'user-sec',
            Name: 'Claire Dubois',
            Email: 'claire.dubois@morecheese.org',
            FirstName: 'Claire',
            LastName: 'Dubois',
            IsActive: true,
        });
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
        return 'test://issues-sections';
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

    protected async InternalRunView<T>(_params: RunViewParams): Promise<RunViewResult<T>> {
        const typedResults: T[] = [];
        for (const item of this.rows) {
            typedResults.push(item as T);
        }
        return {
            Success: true,
            Results: typedResults,
            RowCount: typedResults.length,
            TotalRowCount: typedResults.length,
            ErrorMessage: '',
            ExecutionTime: 1,
            UserViewRunID: '',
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

describe('Issues Section Resources', () => {
    let priorRunView: IRunViewProvider;
    let priorMetadata: IMetadataProvider;

    beforeEach(() => {
        priorRunView = RunView.Provider;
        priorMetadata = Metadata.Provider;

        const sampleRows: IssueSimpleRow[] = [
            {
                ID: 'sec-1',
                IssueNumber: 'CC-1',
                Title: 'Telemetry Excursion',
                Description: 'Vault temp spike',
                Severity: 'Critical',
                Priority: 'Critical',
                StatusID: 'st-1',
                Status: 'Reported',
                ReporterEmail: 'claire.dubois@morecheese.org',
                AppScope: 'Cold-Chain',
                __mj_CreatedAt: '2026-11-29T10:00:00Z',
                ResolvedAt: null,
            },
        ];

        const provider = new SectionsTestProvider(sampleRows);
        RunView.Provider = provider;
        Metadata.Provider = provider;

        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(undefined);
        vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue([] as mjBizAppsIssuesIssueStatusEntity[]);
        vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue([] as mjBizAppsIssuesIssueTypeEntity[]);
    });

    afterEach(() => {
        RunView.Provider = priorRunView;
        Metadata.Provider = priorMetadata;
        vi.restoreAllMocks();
    });

    it('registers all four BaseResourceComponent driver classes in ClassFactory', () => {
        LoadIssuesSectionResources();
        for (const driverClass of [
            'IssuesSectionResource',
            'MyIssuesSectionResource',
            'IssueTriageSectionResource',
            'IssueTypesSectionResource',
        ]) {
            const registration = MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, driverClass);
            expect(registration).toBeDefined();
        }
    });

    it('composes mj-page-layout, mj-surface, mj-card, and mj-metric with preserved KPI ordering in IssuesSectionResource', async () => {
        const fixture = TestBed.createComponent(IssuesSectionResource);
        fixture.detectChanges();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.LoadComplete).toBe(true);
        expect(host.querySelectorAll('mj-page-layout').length).toBe(1);
        expect(host.querySelectorAll('mj-surface').length).toBeGreaterThanOrEqual(2);
        expect(host.querySelectorAll('mj-card').length).toBeGreaterThanOrEqual(1);

        const metricAriaLabels = Array.from(host.querySelectorAll('mj-metric')).map((el) =>
            el.getAttribute('aria-label') ?? '',
        );
        expect(metricAriaLabels).toEqual([
            'Active Issues: 1',
            'Critical Severity: 1',
            'In Triage: 1',
            'Resolved: 0',
            'Closed: 0',
        ]);

        const resourceData = new ResourceData();
        expect(await fixture.componentInstance.GetResourceDisplayName(resourceData)).toBe('Issues');
        expect(await fixture.componentInstance.GetResourceIconClass(resourceData)).toBe('fa-solid fa-bug');
    });

    it('composes mj-page-layout, mj-card, mj-metric, mj-row, and mj-badge in IssueTriageSectionResource with preserved ordering', async () => {
        const fixture = TestBed.createComponent(IssueTriageSectionResource);
        fixture.detectChanges();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.LoadComplete).toBe(true);
        expect(host.querySelectorAll('mj-page-layout').length).toBe(1);
        expect(host.querySelectorAll('mj-card').length).toBe(2);
        expect(host.querySelectorAll('mj-row.mji-triage-row').length).toBe(1);
        expect(host.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(4);

        const metricAriaLabels = Array.from(host.querySelectorAll('mj-metric')).map((el) =>
            el.getAttribute('aria-label') ?? '',
        );
        expect(metricAriaLabels).toEqual([
            'Critical Severity: 1',
            'High Priority: 0',
            'Untriaged / New: 1',
            'SLA Target Met: 98.4%',
        ]);
    });

    it('wraps MyIssuesSectionResource and IssueTypesSectionResource in mj-page-layout and mj-surface', async () => {
        const myFixture = TestBed.createComponent(MyIssuesSectionResource);
        myFixture.detectChanges();
        await flushAsync();
        myFixture.detectChanges();

        const myHost = myFixture.nativeElement as HTMLElement;
        expect(myFixture.componentInstance.LoadComplete).toBe(true);
        expect(myHost.querySelectorAll('mj-page-layout').length).toBe(1);
        expect(myHost.querySelectorAll('mj-surface').length).toBeGreaterThanOrEqual(1);
        expect(myHost.querySelectorAll('mj-row.mji-issue-row').length).toBe(1);

        const typesFixture = TestBed.createComponent(IssueTypesSectionResource);
        typesFixture.detectChanges();
        await flushAsync();
        typesFixture.detectChanges();

        const typesHost = typesFixture.nativeElement as HTMLElement;
        expect(typesFixture.componentInstance.LoadComplete).toBe(true);
        expect(typesHost.querySelectorAll('mj-page-layout').length).toBe(1);
        expect(typesHost.querySelectorAll('mj-surface').length).toBe(1);
    });
});
