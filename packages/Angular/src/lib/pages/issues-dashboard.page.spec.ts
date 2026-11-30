import '@angular/compiler';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, getTestBed, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    RegisterLogSink,
    RunView,
    type LogEntry,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    IssueEngineBase,
    type mjBizAppsIssuesIssueStatusEntity,
    type mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import { ISSUE_LIST_FIELDS, type IssueSimpleRow } from '../shared/issue-query-types';
import { IssuesDashboardPageComponent } from './issues-dashboard.page';

if (!getTestBed().platform) {
    getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
        errorOnUnknownElements: true,
        errorOnUnknownProperties: true,
    });
}

function createRunViewResult<T>(results: T[], success = true, errorMessage = ''): RunViewResult<T> {
    return {
        Success: success,
        Results: results,
        RowCount: results.length,
        TotalRowCount: results.length,
        ExecutionTime: 1,
        ErrorMessage: errorMessage,
    };
}

interface StatusStubFields {
    ID: string;
    Name: string;
    Sequence: number;
    IsDefault: boolean;
    IsResolved: boolean;
    IsTerminal: boolean;
}

interface TypeStubFields {
    ID: string;
    Name: string;
    Description: string;
    DefaultPriority: mjBizAppsIssuesIssueTypeEntity['DefaultPriority'];
    IsActive: boolean;
}

function makeStatuses(rows: StatusStubFields[]): mjBizAppsIssuesIssueStatusEntity[] {
    return rows.map((row) => Object.assign(Object.create(null), row));
}

function makeTypes(rows: TypeStubFields[]): mjBizAppsIssuesIssueTypeEntity[] {
    return rows.map((row) => Object.assign(Object.create(null), row));
}

const SAMPLE_STATUSES = makeStatuses([
    { ID: 'ST-NEW', Name: 'New', Sequence: 10, IsDefault: true, IsResolved: false, IsTerminal: false },
    { ID: 'ST-TRIAGE', Name: 'In Triage', Sequence: 20, IsDefault: false, IsResolved: false, IsTerminal: false },
    { ID: 'ST-RES', Name: 'Resolved', Sequence: 40, IsDefault: false, IsResolved: true, IsTerminal: false },
    { ID: 'ST-CLOSED', Name: 'Closed', Sequence: 50, IsDefault: false, IsResolved: true, IsTerminal: true },
]);

const SAMPLE_TYPES = makeTypes([
    { ID: 'TY-BUG', Name: 'Bug', Description: 'Product defect', DefaultPriority: 'High', IsActive: true },
]);

const SAMPLE_ISSUES: IssueSimpleRow[] = [
    {
        ID: 'ISS-1',
        IssueNumber: 'ICF-101',
        Title: 'Cave humidity telemetry drops',
        Description: 'Drops after midnight sync.',
        Severity: 'Critical',
        Priority: 'Critical',
        StatusID: 'ST-NEW',
        Status: 'New',
        ReporterEmail: 'celine@cheese.org',
        AppScope: 'Telemetry',
        __mj_CreatedAt: '2026-11-28T08:00:00Z',
        ResolvedAt: null,
    },
    {
        ID: 'ISS-2',
        IssueNumber: 'ICF-102',
        Title: 'Comte export omits checksum',
        Description: 'Missing hash in PDF footer.',
        Severity: 'High',
        Priority: 'High',
        StatusID: 'ST-TRIAGE',
        Status: 'In Triage',
        ReporterEmail: 'marc@cheese.org',
        AppScope: 'Exports',
        __mj_CreatedAt: '2026-11-27T10:00:00Z',
        ResolvedAt: null,
    },
    {
        ID: 'ISS-3',
        IssueNumber: 'ICF-103',
        Title: 'Calibration alert threshold resolved',
        Description: 'Updated threshold.',
        Severity: 'Low',
        Priority: 'Low',
        StatusID: 'ST-CLOSED',
        Status: 'Closed',
        ReporterEmail: 'celine@cheese.org',
        AppScope: 'Telemetry',
        __mj_CreatedAt: '2026-11-25T10:00:00Z',
        ResolvedAt: '2026-11-26T12:00:00Z',
    },
];

describe('IssuesDashboardPageComponent', () => {
    let fixture: ComponentFixture<IssuesDashboardPageComponent>;
    let unregisterSink: (() => void) | null = null;
    let loggedEntries: LogEntry[] = [];

    beforeEach(() => {
        loggedEntries = [];
        unregisterSink = RegisterLogSink((entry) => {
            loggedEntries.push(entry);
        });

        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue();
        vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue(SAMPLE_STATUSES);
        vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue(SAMPLE_TYPES);

        TestBed.configureTestingModule({
            imports: [IssuesDashboardPageComponent],
            providers: [
                provideZonelessChangeDetection(),
                {
                    provide: NavigationService,
                    useValue: { OpenEntityRecord: vi.fn() },
                },
            ],
        });
    });

    afterEach(() => {
        unregisterSink?.();
        unregisterSink = null;
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('renders outer mj-surface, header mj-card/mj-row, 5 mj-stat-tile/mj-metric KPIs, mj-icon, and mj-badge', async () => {
        const runViewSpy = vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            async <T,>(_params: RunViewParams): Promise<RunViewResult<T>> => {
                return createRunViewResult(SAMPLE_ISSUES) as RunViewResult<T>;
            },
        );

        fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelectorAll('mj-surface.mji-dashboard')).toHaveLength(1);
        expect(host.querySelectorAll('mj-card.mji-header-card')).toHaveLength(1);
        expect(host.querySelectorAll('mj-row.mji-header-top')).toHaveLength(1);

        const tiles = Array.from(host.querySelectorAll('mj-stat-tile.mji-kpi-tile'));
        expect(tiles).toHaveLength(5);
        expect(host.querySelectorAll('mj-stat-tile.mji-kpi-tile mj-metric')).toHaveLength(5);
        expect(host.querySelectorAll('mj-stat-tile.mji-kpi-tile mj-icon').length).toBe(5);

        const tileTexts = tiles.map((t) => (t.textContent ?? '').replace(/\s+/g, ' ').trim());
        expect(tileTexts[0]).toContain('Active Issues');
        expect(tileTexts[0]).toContain('2');
        expect(tileTexts[1]).toContain('Critical Severity');
        expect(tileTexts[1]).toContain('1');
        expect(tileTexts[2]).toContain('In Triage');
        expect(tileTexts[2]).toContain('1');
        expect(tileTexts[3]).toContain('Resolved');
        expect(tileTexts[3]).toContain('1');
        expect(tileTexts[4]).toContain('Closed');
        expect(tileTexts[4]).toContain('1');

        const countBadge = host.querySelector('mj-badge.mji-filter-count');
        expect(countBadge?.textContent?.trim()).toBe('3 shown');

        const callParams = runViewSpy.mock.calls[0]?.[0];
        expect(callParams?.ResultType).toBe('simple');
        expect(callParams?.Fields).toEqual([...ISSUE_LIST_FIELDS]);
    });

    it('updates FilteredIssues and mj-badge count when filters change', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            async <T,>(_params: RunViewParams): Promise<RunViewResult<T>> => {
                return createRunViewResult(SAMPLE_ISSUES) as RunViewResult<T>;
            },
        );

        fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        fixture.componentInstance.SeverityFilter = 'Critical';
        fixture.componentInstance.ApplyFilters();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.FilteredIssues).toHaveLength(1);
        expect(host.querySelector('mj-badge.mji-filter-count')?.textContent?.trim()).toBe('1 shown');
    });

    it('logs via LogError and renders error mj-card when RunView rejects', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockRejectedValue(new Error('Network down'));

        fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasError).toBe(true);
        expect(host.querySelector('mj-card.mji-error-card')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-error-card mj-icon')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-error-card mj-badge')?.textContent?.trim()).toBe('Error');
        expect(loggedEntries.some((entry) => entry.severity === 'error' && entry.message.includes('[IssuesDashboard]'))).toBe(true);
    });
});
