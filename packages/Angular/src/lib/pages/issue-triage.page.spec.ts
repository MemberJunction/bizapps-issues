// @vitest-environment jsdom
import '@angular/compiler';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { RunView, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import type { IssueSimpleRow } from '../shared/issue-query-types';
import { IssueTriagePageComponent } from './issue-triage.page';

@Component({
    standalone: true,
    selector: 'bizapps-issue-list',
    template: '<div class="stub-triage-list" [attr.data-count]="Issues.length"></div>',
})
class IssueListStubComponent {
    @Input() public Issues: IssueCardItem[] = [];
    @Output() public readonly IssueSelected = new EventEmitter<IssueCardItem>();
}

@Component({
    standalone: true,
    selector: 'bizapps-issue-detail-panel',
    template: '<div class="stub-triage-detail"></div>',
})
class IssueDetailStubComponent {
    @Input() public Issue: IssueCardItem | null = null;
    @Output() public readonly Close = new EventEmitter<void>();
}

const TRIAGE_ROWS: IssueSimpleRow[] = [
    {
        ID: 'iss-1',
        IssueNumber: 'ICF-101',
        Title: 'Fondue temperature probe drops telemetry',
        Description: 'Critical sensor drop.',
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
        Description: 'High priority CSV truncation.',
        Severity: 'High',
        Priority: 'High',
        StatusID: 'st-1',
        Status: 'Reported',
        ReporterEmail: 'cheesemaster@icf.org',
        AppScope: 'Reporting',
        __mj_CreatedAt: '2026-11-28T12:00:00Z',
        ResolvedAt: null,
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

describe('IssueTriagePageComponent', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    function setupTest(runViewHandler: (params: RunViewParams) => Promise<RunViewResult<IssueSimpleRow>>) {
        vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            runViewHandler as <T = IssueSimpleRow>(params: RunViewParams) => Promise<RunViewResult<T>>,
        );

        TestBed.overrideComponent(IssueTriagePageComponent, {
            remove: { imports: [IssueListComponent, IssueDetailPanelComponent] },
            add: { imports: [IssueListStubComponent, IssueDetailStubComponent] },
        });

        const fixture = TestBed.createComponent(IssueTriagePageComponent);
        return { fixture, component: fixture.componentInstance };
    }

    it('renders mj-surface, mj-card, 4 SLA mj-stat-tiles, mj-row backlog heading, mj-badge, and fa-solid icons', async () => {
        const { fixture, component } = setupTest(async () => createRunViewResult(TRIAGE_ROWS));
        fixture.detectChanges();
        await flushAsync();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;

        const rootSurface = host.querySelector('mj-surface.mji-triage-page');
        expect(rootSurface).not.toBeNull();
        expect(rootSurface?.classList.contains('mj-surface-bare')).toBe(true);
        expect(rootSurface?.classList.contains('mj-surface-frameless')).toBe(true);

        const headerCard = host.querySelector('mj-card.mji-triage-header');
        expect(headerCard).not.toBeNull();
        expect(headerCard?.querySelector('mj-badge')?.textContent?.trim()).toBe('2 in queue');

        const slaTiles = Array.from(host.querySelectorAll('.mji-sla-grid mj-stat-tile'));
        expect(slaTiles).toHaveLength(4);
        expect(slaTiles.map((t) => t.querySelector('.mj-metric-label')?.textContent?.trim())).toEqual([
            'Critical Severity',
            'High Priority',
            'Untriaged / New',
            'SLA Target Met',
        ]);
        expect(slaTiles.map((t) => t.querySelector('.mj-metric-value > span')?.textContent?.trim())).toEqual([
            '1',
            '1',
            '1',
            '98.4%',
        ]);
        expect(slaTiles.map((t) => t.querySelector('mj-badge .mj-badge-label')?.textContent?.trim())).toEqual([
            'Critical',
            'High',
            'New',
            'SLA',
        ]);
        expect(slaTiles.map((t) => t.querySelector('mj-icon')?.getAttribute('data-icon-name'))).toEqual([
            'alert-triangle',
            'activity',
            'info',
            'check',
        ]);

        const backlogRow = host.querySelector('mj-row.mji-backlog-header');
        expect(backlogRow).not.toBeNull();
        expect(backlogRow?.querySelector('mj-icon')?.getAttribute('data-icon-name')).toBe('alert-triangle');
        const backlogBadge = backlogRow?.querySelector('mj-badge');
        expect(backlogBadge?.classList.contains('mj-badge-outline')).toBe(true);
        expect(backlogBadge?.classList.contains('mj-badge-pill')).toBe(true);
        expect(backlogBadge?.textContent?.trim()).toBe('2 issues');
        expect(host.querySelector('.stub-triage-list')?.getAttribute('data-count')).toBe('2');

        const headerFaIcon = host.querySelector('.mji-triage-avatar i');
        expect(headerFaIcon?.classList.contains('fa-solid')).toBe(true);
        expect(headerFaIcon?.classList.contains('fa-stopwatch-20')).toBe(true);

        expect(component.CriticalCount).toBe(1);
        expect(component.HighCount).toBe(1);
        expect(component.UntriagedCount).toBe(1);
    });

    it('renders loading indicator while fetching and empty counts when zero triage issues match', async () => {
        let resolveView!: (val: RunViewResult<IssueSimpleRow>) => void;
        const pending = new Promise<RunViewResult<IssueSimpleRow>>((resolve) => {
            resolveView = resolve;
        });

        const { fixture, component } = setupTest(() => pending);
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(component.IsLoading).toBe(true);
        expect(host.querySelector('mj-row.mji-backlog-header')?.textContent).toContain('Loading...');

        resolveView(createRunViewResult([]));
        await flushAsync();
        fixture.detectChanges();

        expect(component.IsLoading).toBe(false);
        expect(host.querySelector('mj-card.mji-triage-header mj-badge')?.textContent?.trim()).toBe('0 in queue');
        expect(host.querySelector('mj-row.mji-backlog-header')?.textContent).toContain('0 issues');
        expect(host.querySelector('.stub-triage-list')?.getAttribute('data-count')).toBe('0');
    });
});
