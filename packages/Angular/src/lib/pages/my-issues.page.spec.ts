// @vitest-environment jsdom
import '@angular/compiler';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { Metadata, RunView, UserInfo, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import type { IssueSimpleRow } from '../shared/issue-query-types';
import { MyIssuesPageComponent } from './my-issues.page';

@Component({
    standalone: true,
    selector: 'bizapps-issue-list',
    template: '<div class="stub-my-list" [attr.data-count]="Issues.length"></div>',
})
class IssueListStubComponent {
    @Input() public Issues: IssueCardItem[] = [];
    @Output() public readonly IssueSelected = new EventEmitter<IssueCardItem>();
}

@Component({
    standalone: true,
    selector: 'bizapps-issue-detail-panel',
    template: '<div class="stub-my-detail"></div>',
})
class IssueDetailStubComponent {
    @Input() public Issue: IssueCardItem | null = null;
    @Output() public readonly Close = new EventEmitter<void>();
}

const MY_ROWS: IssueSimpleRow[] = [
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
    {
        ID: 'iss-4',
        IssueNumber: 'ICF-104',
        Title: 'Calibration PDF footer overlap',
        Description: 'Resolved issue.',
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

describe('MyIssuesPageComponent', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    function setupTest(
        userEmail: string | null,
        runViewHandler: (params: RunViewParams) => Promise<RunViewResult<IssueSimpleRow>>,
    ) {
        const fakeUser = userEmail ? new UserInfo(undefined, { ID: 'usr-1', Email: userEmail, Name: 'ICF User' }) : undefined;
        vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue(fakeUser as UserInfo);
        const runViewSpy = vi
            .spyOn(RunView.prototype, 'RunView')
            .mockImplementation(runViewHandler as <T = IssueSimpleRow>(params: RunViewParams) => Promise<RunViewResult<T>>);

        TestBed.overrideComponent(MyIssuesPageComponent, {
            remove: { imports: [IssueListComponent, IssueDetailPanelComponent] },
            add: { imports: [IssueListStubComponent, IssueDetailStubComponent] },
        });

        const fixture = TestBed.createComponent(MyIssuesPageComponent);
        return { fixture, component: fixture.componentInstance, runViewSpy };
    }

    it('renders mj-surface, mj-card, mj-row, mj-badge tab counts, mj-icon, and fa-solid icon for viewer issues', async () => {
        const { fixture, component, runViewSpy } = setupTest('cheesemaster@icf.org', async () =>
            createRunViewResult(MY_ROWS),
        );
        fixture.detectChanges();
        await flushAsync();
        fixture.detectChanges();

        expect(runViewSpy).toHaveBeenCalledTimes(1);
        expect(runViewSpy.mock.calls[0]?.[0]?.ExtraFilter).toContain("ReporterEmail='cheesemaster@icf.org'");

        const host = fixture.nativeElement as HTMLElement;

        const rootSurface = host.querySelector('mj-surface.mji-my-issues');
        expect(rootSurface).not.toBeNull();
        expect(rootSurface?.classList.contains('mj-surface-bare')).toBe(true);
        expect(rootSurface?.classList.contains('mj-surface-frameless')).toBe(true);

        const headerCard = host.querySelector('mj-card.mji-header');
        expect(headerCard).not.toBeNull();

        const tabBadges = Array.from(host.querySelectorAll('.mji-tabs mj-badge')).map((b) => b.textContent?.trim());
        expect(tabBadges).toEqual(['3', '2']);

        const scopeRow = host.querySelector('mj-row.mji-scope-row');
        expect(scopeRow).not.toBeNull();
        expect(scopeRow?.querySelector('mj-icon')).not.toBeNull();
        expect(scopeRow?.querySelector('mj-badge')?.textContent?.trim()).toBe('3 issues');
        expect(host.querySelector('.stub-my-list')?.getAttribute('data-count')).toBe('3');

        const avatarIcon = host.querySelector('.mji-my-avatar i');
        expect(avatarIcon?.classList.contains('fa-solid')).toBe(true);
        expect(avatarIcon?.classList.contains('fa-user-shield')).toBe(true);

        component.SetTab('open');
        fixture.detectChanges();
        expect(scopeRow?.querySelector('mj-badge')?.textContent?.trim()).toBe('2 issues');
        expect(host.querySelector('.stub-my-list')?.getAttribute('data-count')).toBe('2');
    });

    it('shows empty state without querying RunView when CurrentUser email is missing', async () => {
        const { fixture, component, runViewSpy } = setupTest(null, async () => createRunViewResult(MY_ROWS));
        fixture.detectChanges();
        await flushAsync();
        fixture.detectChanges();

        expect(runViewSpy).not.toHaveBeenCalled();
        expect(component.ReportedIssues).toEqual([]);
        expect(component.OpenIssues).toEqual([]);

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-row.mji-scope-row mj-badge')?.textContent?.trim()).toBe('0 issues');
        expect(host.querySelector('.stub-my-list')?.getAttribute('data-count')).toBe('0');
    });

    it('displays loading badge while RunView request is pending', async () => {
        let resolveView!: (val: RunViewResult<IssueSimpleRow>) => void;
        const pending = new Promise<RunViewResult<IssueSimpleRow>>((resolve) => {
            resolveView = resolve;
        });

        const { fixture, component } = setupTest('cheesemaster@icf.org', () => pending);
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(component.IsLoading).toBe(true);
        expect(host.querySelector('mj-row.mji-scope-row')?.textContent).toContain('Loading...');

        resolveView(createRunViewResult([]));
        await flushAsync();
        fixture.detectChanges();

        expect(component.IsLoading).toBe(false);
        expect(host.querySelector('mj-row.mji-scope-row')?.textContent).not.toContain('Loading...');
        expect(host.querySelector('mj-row.mji-scope-row')?.textContent).toContain('0 issues');
    });
});
