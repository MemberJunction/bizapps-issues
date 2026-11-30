import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { RunView, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    IssueEngineBase,
    type mjBizAppsIssuesIssueStatusEntity,
    type mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IssuesDashboardPageComponent } from './issues-dashboard.page';
import type { IssueSimpleRow } from '../shared/issue-query-types';

let testEnvInitialized = false;

function ensureTestEnv(): void {
    if (!testEnvInitialized) {
        try {
            TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
        } catch {
            // TestBed environment already initialized in this process
        }
        testEnvInitialized = true;
    }
}

function makeStatus(id: string, name: string, sequence: number): mjBizAppsIssuesIssueStatusEntity {
    return { ID: id, Name: name, Sequence: sequence } as mjBizAppsIssuesIssueStatusEntity;
}

function makeIssueRow(overrides: Partial<IssueSimpleRow>): IssueSimpleRow {
    return {
        ID: 'issue-1',
        IssueNumber: 'APPELLATION-1',
        Title: 'PDO Comté labeling mismatch',
        Description: 'Export pallet label discrepancy',
        Severity: 'Critical',
        Priority: 'Critical',
        StatusID: 'st-triage',
        Status: 'Triaged',
        ReporterEmail: 'claire.dubois@morecheese.org',
        AppScope: 'Appellation',
        __mj_CreatedAt: '2026-11-29T10:00:00.000Z',
        ResolvedAt: null,
        ...overrides,
    };
}

function mockEngineAndRunView(rows: IssueSimpleRow[]): ReturnType<typeof vi.spyOn> {
    vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(undefined);
    vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue([
        makeStatus('st-new', 'New', 1),
        makeStatus('st-triage', 'Triaged', 2),
        makeStatus('st-progress', 'In Progress', 3),
        makeStatus('st-resolved', 'Resolved', 4),
        makeStatus('st-closed', 'Closed', 5),
    ]);
    vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue([] as mjBizAppsIssuesIssueTypeEntity[]);

    return vi.spyOn(RunView.prototype, 'RunView').mockImplementation(async (_params: RunViewParams): Promise<RunViewResult<IssueSimpleRow>> => ({
        Success: true,
        Results: rows,
        TotalRowCount: rows.length,
        RowCount: rows.length,
        ExecutionTime: 1,
        ErrorMessage: '',
        UserView: null as never,
    }));
}

describe('IssuesDashboardPageComponent', () => {
    beforeAll(() => {
        ensureTestEnv();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('renders mj-page-layout, bare/frameless/no-padding mj-surface regions, and 5 mj-stat-tile KPIs with accurate counts', async () => {
        const sampleRows: IssueSimpleRow[] = [
            makeIssueRow({ ID: 'i-1', Severity: 'Critical', Status: 'Triaged', ResolvedAt: null }),
            makeIssueRow({ ID: 'i-2', IssueNumber: 'COLD-1', Severity: 'High', Status: 'Reported', AppScope: 'Cold-Chain', ResolvedAt: null }),
            makeIssueRow({ ID: 'i-3', IssueNumber: 'SENSORY-1', Severity: 'Medium', Status: 'Resolved', ResolvedAt: '2026-11-29T12:00:00.000Z' }),
            makeIssueRow({ ID: 'i-4', IssueNumber: 'CONGRESS-1', Severity: 'Low', Status: 'Closed', ResolvedAt: '2026-11-28T12:00:00.000Z' }),
        ];
        mockEngineAndRunView(sampleRows);

        await TestBed.configureTestingModule({
            imports: [IssuesDashboardPageComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();
        await component.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-page-layout')).not.toBeNull();

        const surfaces = Array.from(host.querySelectorAll('mj-surface'));
        expect(surfaces.length).toBeGreaterThanOrEqual(3);
        for (const surface of surfaces) {
            expect(surface.classList.contains('mj-surface-bare')).toBe(true);
            expect(surface.classList.contains('mj-surface-frameless')).toBe(true);
            expect(surface.getAttribute('Padding')).toBe('none');
        }

        const tiles = Array.from(host.querySelectorAll('mj-stat-tile'));
        expect(tiles.length).toBe(5);

        const metricPairs = tiles.map((tile) => ({
            label: tile.querySelector('.mj-metric-label')?.textContent?.trim(),
            value: tile.querySelector('.mj-metric-value > span')?.textContent?.trim(),
        }));
        expect(metricPairs).toEqual([
            { label: 'Active Issues', value: '2' },
            { label: 'Critical Severity', value: '1' },
            { label: 'In Triage', value: '2' },
            { label: 'Resolved', value: '2' },
            { label: 'Closed', value: '1' },
        ]);
    });

    it('renders zero KPI values and empty list state via mj-card when no issues exist', async () => {
        mockEngineAndRunView([]);

        await TestBed.configureTestingModule({
            imports: [IssuesDashboardPageComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();
        await component.LoadData();
        component.SetView('list');
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        const tiles = Array.from(host.querySelectorAll('mj-stat-tile'));
        expect(tiles.length).toBe(5);
        for (const tile of tiles) {
            expect(tile.querySelector('.mj-metric-value > span')?.textContent?.trim()).toBe('0');
        }

        expect(host.querySelectorAll('mj-row').length).toBe(0);
        expect(host.querySelector('.mji-empty-state')?.textContent).toContain('No issues match the current filter criteria.');
    });

    it('renders list view exclusively using mj-card, mj-row, mj-badge, and mj-icon and updates on filter and selection', async () => {
        const sampleRows: IssueSimpleRow[] = [
            makeIssueRow({ ID: 'i-1', IssueNumber: 'APPELLATION-1', Severity: 'Critical', Status: 'In Progress', AppScope: 'Appellation' }),
            makeIssueRow({ ID: 'i-2', IssueNumber: 'COLD-CHAIN-1', Severity: 'Low', Priority: 'Low', Status: 'Closed', AppScope: 'Cold-Chain', ResolvedAt: '2026-11-29T12:00:00.000Z' }),
        ];
        mockEngineAndRunView(sampleRows);

        await TestBed.configureTestingModule({
            imports: [IssuesDashboardPageComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesDashboardPageComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();
        await component.LoadData();
        component.SetView('list');
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        const rows = Array.from(host.querySelectorAll('mj-row'));
        expect(rows.length).toBe(2);
        expect(rows[0].querySelectorAll('mj-badge').length).toBe(3);
        expect(rows[0].querySelector('mj-icon')).not.toBeNull();

        component.SeverityFilter = 'Critical';
        component.ApplyFilters();
        fixture.detectChanges();
        expect(host.querySelectorAll('mj-row').length).toBe(1);

        (host.querySelector('mj-row') as HTMLElement).click();
        fixture.detectChanges();
        expect(component.SelectedIssue?.ID).toBe('i-1');
    });
});
