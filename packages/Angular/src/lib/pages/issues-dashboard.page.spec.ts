// @vitest-environment jsdom
import '@angular/compiler';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { RunView, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    IssueEngineBase,
    type mjBizAppsIssuesIssueStatusEntity,
    type mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import { IssueEditPanelComponent } from '../components/issue-edit-panel/issue-edit-panel.component';
import { IssueKanbanComponent, type IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import type { IssueSimpleRow } from '../shared/issue-query-types';
import { IssuesDashboardPageComponent } from './issues-dashboard.page';

@Component({
    standalone: true,
    selector: 'bizapps-issue-kanban',
    template: '<div class="stub-kanban" [attr.data-count]="Issues.length"></div>',
})
class IssueKanbanStubComponent {
    @Input() public Issues: IssueCardItem[] = [];
    @Input() public Statuses: mjBizAppsIssuesIssueStatusEntity[] = [];
    @Output() public readonly IssueSelected = new EventEmitter<IssueCardItem>();
}

@Component({
    standalone: true,
    selector: 'bizapps-issue-list',
    template: '<div class="stub-list" [attr.data-count]="Issues.length"></div>',
})
class IssueListStubComponent {
    @Input() public Issues: IssueCardItem[] = [];
    @Output() public readonly IssueSelected = new EventEmitter<IssueCardItem>();
}

@Component({
    standalone: true,
    selector: 'bizapps-issue-detail-panel',
    template: '<div class="stub-detail"></div>',
})
class IssueDetailStubComponent {
    @Input() public Issue: IssueCardItem | null = null;
    @Output() public readonly Close = new EventEmitter<void>();
}

@Component({
    standalone: true,
    selector: 'bizapps-issue-edit-panel',
    template: '<div class="stub-edit"></div>',
})
class IssueEditStubComponent {
    @Input() public IssueTypes: mjBizAppsIssuesIssueTypeEntity[] = [];
    @Input() public Statuses: mjBizAppsIssuesIssueStatusEntity[] = [];
    @Output() public readonly Saved = new EventEmitter<void>();
    @Output() public readonly Cancel = new EventEmitter<void>();
}

const SAMPLE_ROWS: IssueSimpleRow[] = [
    {
        ID: 'iss-1',
        IssueNumber: 'ICF-101',
        Title: 'Fondue temperature probe drops telemetry',
        Description: 'Drops packets on cold boot.',
        Severity: 'Critical',
        Priority: 'Critical',
        StatusID: 'st-2',
        Status: 'In Triage',
        ReporterEmail: 'cheesemaster@icf.org',
        AppScope: 'Telemetry',
        __mj_CreatedAt: '2026-11-28T10:00:00Z',
        ResolvedAt: null,
    },
    {
        ID: 'iss-2',
        IssueNumber: 'ICF-102',
        Title: 'Cellar aging export truncates batch codes',
        Description: 'CSV cuts off long IDs.',
        Severity: 'High',
        Priority: 'High',
        StatusID: 'st-1',
        Status: 'Reported',
        ReporterEmail: 'cheesemaster@icf.org',
        AppScope: 'Reporting',
        __mj_CreatedAt: '2026-11-28T12:00:00Z',
        ResolvedAt: null,
    },
    {
        ID: 'iss-3',
        IssueNumber: 'ICF-103',
        Title: 'Brine tank salinity rounding mismatch',
        Description: 'Rounds 3.45% to 3.4%.',
        Severity: 'Medium',
        Priority: 'Medium',
        StatusID: 'st-3',
        Status: 'In Progress',
        ReporterEmail: 'inspector@icf.org',
        AppScope: 'Explorer',
        __mj_CreatedAt: '2026-11-27T09:00:00Z',
        ResolvedAt: null,
    },
    {
        ID: 'iss-4',
        IssueNumber: 'ICF-104',
        Title: 'Calibration PDF footer overlap',
        Description: 'Fixed in v2.1.',
        Severity: 'Low',
        Priority: 'Low',
        StatusID: 'st-4',
        Status: 'Resolved',
        ReporterEmail: 'cheesemaster@icf.org',
        AppScope: 'Reporting',
        __mj_CreatedAt: '2026-11-25T15:00:00Z',
        ResolvedAt: '2026-11-26T16:00:00Z',
    },
];

function createRunViewResult<T>(results: T[]): RunViewResult<T> {
    return {
        Success: true,
        Results: results,
        RowCount: results.length,
        TotalRowCount: results.length,
        ExecutionTime: 1,
        ErrorMessage: '',
    };
}

function createFakeStatuses(): mjBizAppsIssuesIssueStatusEntity[] {
    const rows: Array<Pick<mjBizAppsIssuesIssueStatusEntity, 'ID' | 'Name' | 'Sequence' | 'IsDefault' | 'IsTerminal' | 'IsResolved'>> = [
        { ID: 'st-1', Name: 'Reported', Sequence: 1, IsDefault: true, IsTerminal: false, IsResolved: false },
        { ID: 'st-2', Name: 'In Triage', Sequence: 2, IsDefault: false, IsTerminal: false, IsResolved: false },
        { ID: 'st-3', Name: 'In Progress', Sequence: 3, IsDefault: false, IsTerminal: false, IsResolved: false },
        { ID: 'st-4', Name: 'Resolved', Sequence: 4, IsDefault: false, IsTerminal: true, IsResolved: true },
    ];
    return rows.map((row) => Object.assign(Object.create(null), row));
}

function createFakeTypes(): mjBizAppsIssuesIssueTypeEntity[] {
    const rows: Array<Pick<mjBizAppsIssuesIssueTypeEntity, 'ID' | 'Name' | 'DefaultPriority' | 'IsActive'>> = [
        { ID: 'ty-1', Name: 'Bug', DefaultPriority: 'High', IsActive: true },
    ];
    return rows.map((row) => Object.assign(Object.create(null), row));
}

async function flushAsync(): Promise<void> {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
}

beforeAll(() => {
    try {
        getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
        // Test environment already initialized in this worker
    }
});

describe('IssuesDashboardPageComponent', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    function setupTest(runViewHandler: (params: RunViewParams) => Promise<RunViewResult<IssueSimpleRow>>) {
        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(undefined);
        vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue(createFakeStatuses());
        vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue(createFakeTypes());
        vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            runViewHandler as <T = IssueSimpleRow>(params: RunViewParams) => Promise<RunViewResult<T>>,
        );

        TestBed.configureTestingModule({
            providers: [{ provide: NavigationService, useValue: {} }],
        });

        TestBed.overrideComponent(IssuesDashboardPageComponent, {
            remove: {
                imports: [IssueKanbanComponent, IssueListComponent, IssueDetailPanelComponent, IssueEditPanelComponent],
            },
            add: {
                imports: [IssueKanbanStubComponent, IssueListStubComponent, IssueDetailStubComponent, IssueEditStubComponent],
            },
        });

        const fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        return { fixture, component: fixture.componentInstance };
    }

    it('renders mj-surface, mj-card, 5 mj-stat-tile KPIs, mj-row, mj-badge, and fa-solid icons with computed KPI values', async () => {
        const { fixture, component } = setupTest(async () => createRunViewResult(SAMPLE_ROWS));

        fixture.detectChanges();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;

        const rootSurface = host.querySelector('mj-surface.mji-dashboard');
        expect(rootSurface).not.toBeNull();
        expect(rootSurface?.classList.contains('mj-surface-bare')).toBe(true);
        expect(rootSurface?.classList.contains('mj-surface-frameless')).toBe(true);

        const headerCard = host.querySelector('mj-card.mji-header-card');
        expect(headerCard).not.toBeNull();
        expect(headerCard?.classList.contains('mj-card-base')).toBe(true);

        const statTiles = Array.from(host.querySelectorAll('mj-stat-tile'));
        expect(statTiles).toHaveLength(5);

        const metricLabels = statTiles.map((tile) => tile.querySelector('.mj-metric-label')?.textContent?.trim());
        const metricValues = statTiles.map((tile) => tile.querySelector('.mj-metric-value > span')?.textContent?.trim());
        const badgeTexts = statTiles.map((tile) => tile.querySelector('mj-badge .mj-badge-label')?.textContent?.trim());

        expect(metricLabels).toEqual(['Active Issues', 'Critical Severity', 'In Triage', 'Resolved', 'Closed']);
        expect(metricValues).toEqual(['3', '1', '2', '1', '0']);
        expect(badgeTexts).toEqual(['Active', 'Alert', 'Triage', 'Done', 'Closed']);

        const tileIcons = statTiles.map((tile) => tile.querySelector('mj-icon')?.getAttribute('data-icon-name'));
        expect(tileIcons).toEqual(['activity', 'alert-triangle', 'info', 'check', 'circle']);

        const criticalBadgeEl = statTiles[1]?.querySelector('mj-badge') as HTMLElement | null;
        expect(criticalBadgeEl?.classList.contains('mj-badge-subtle')).toBe(true);
        expect(criticalBadgeEl?.style.getPropertyValue('--_mj-tone-text')).toContain('--mj-tone-error-text');

        const filterRow = host.querySelector('mj-row.mji-filters-row');
        expect(filterRow).not.toBeNull();
        expect(filterRow?.querySelector('mj-icon')).not.toBeNull();
        expect(filterRow?.querySelector('mj-badge')?.textContent?.trim()).toBe('4 shown');

        const faIcons = Array.from(host.querySelectorAll('i'));
        expect(faIcons.length).toBeGreaterThanOrEqual(5);
        for (const icon of faIcons) {
            expect(icon.classList.contains('fa-solid')).toBe(true);
        }

        expect(component.KPIs).toEqual({
            TotalActive: 3,
            Critical: 1,
            InTriage: 2,
            Resolved: 1,
            Closed: 0,
        });
    });

    it('shows loading badge while pending and handles empty result set cleanly', async () => {
        let resolveView!: (val: RunViewResult<IssueSimpleRow>) => void;
        const pending = new Promise<RunViewResult<IssueSimpleRow>>((resolve) => {
            resolveView = resolve;
        });

        const { fixture, component } = setupTest(() => pending);
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(component.IsLoading).toBe(true);
        expect(host.querySelector('.mji-filter-summary')?.textContent).toContain('Loading...');

        resolveView(createRunViewResult([]));
        await flushAsync();
        fixture.detectChanges();

        expect(component.IsLoading).toBe(false);
        expect(host.querySelector('.mji-filter-summary')?.textContent).not.toContain('Loading...');
        expect(host.querySelector('.mji-filter-summary')?.textContent).toContain('0 shown');

        const criticalBadge = host.querySelectorAll('mj-stat-tile')[1]?.querySelector('mj-badge');
        expect(criticalBadge?.textContent?.trim()).toBe('Clear');
    });

    it('updates filter badges and toggles between kanban and list views', async () => {
        const { fixture, component } = setupTest(async () => createRunViewResult(SAMPLE_ROWS));
        fixture.detectChanges();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('.stub-kanban')?.getAttribute('data-count')).toBe('4');

        component.SeverityFilter = 'Critical';
        component.ScopeFilter = 'Telemetry';
        component.ApplyFilters();
        fixture.detectChanges();

        const summaryBadges = Array.from(host.querySelectorAll('.mji-filter-summary mj-badge')).map((b) =>
            b.textContent?.trim(),
        );
        expect(summaryBadges).toEqual(['1 shown', 'Critical', 'Telemetry']);
        expect(host.querySelector('.stub-kanban')?.getAttribute('data-count')).toBe('1');

        component.SetView('list');
        fixture.detectChanges();
        expect(host.querySelector('.stub-kanban')).toBeNull();
        expect(host.querySelector('.stub-list')?.getAttribute('data-count')).toBe('1');
    });
});
