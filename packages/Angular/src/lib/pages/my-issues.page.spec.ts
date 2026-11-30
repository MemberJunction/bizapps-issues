import '@angular/compiler';
import { provideZonelessChangeDetection } from '@angular/core';
import { ComponentFixture, getTestBed, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    Metadata,
    RegisterLogSink,
    RunView,
    UserInfo,
    type LogEntry,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import { ISSUE_LIST_FIELDS, type IssueSimpleRow } from '../shared/issue-query-types';
import { MyIssuesPageComponent } from './my-issues.page';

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

const MY_SAMPLE_ISSUES: IssueSimpleRow[] = [
    {
        ID: 'ISS-1',
        IssueNumber: 'ICF-301',
        Title: 'Affineur temperature drift',
        Description: 'Drift in room B.',
        Severity: 'Critical',
        Priority: 'Critical',
        StatusID: 'ST-NEW',
        Status: 'New',
        ReporterEmail: 'celine.fromage@cheese.org',
        AppScope: 'Telemetry',
        __mj_CreatedAt: '2026-11-28T08:00:00Z',
        ResolvedAt: null,
    },
    {
        ID: 'ISS-2',
        IssueNumber: 'ICF-302',
        Title: 'Closed signage layout fix',
        Description: 'Already resolved.',
        Severity: 'Low',
        Priority: 'Low',
        StatusID: 'ST-RES',
        Status: 'Resolved',
        ReporterEmail: 'celine.fromage@cheese.org',
        AppScope: 'Explorer',
        __mj_CreatedAt: '2026-11-24T08:00:00Z',
        ResolvedAt: '2026-11-25T10:00:00Z',
    },
];

describe('MyIssuesPageComponent', () => {
    let fixture: ComponentFixture<MyIssuesPageComponent>;
    let unregisterSink: (() => void) | null = null;
    let loggedEntries: LogEntry[] = [];

    beforeEach(() => {
        loggedEntries = [];
        unregisterSink = RegisterLogSink((entry) => {
            loggedEntries.push(entry);
        });

        TestBed.configureTestingModule({
            imports: [MyIssuesPageComponent],
            providers: [provideZonelessChangeDetection()],
        });
    });

    afterEach(() => {
        unregisterSink?.();
        unregisterSink = null;
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('renders empty state and makes zero RunView calls when CurrentUser has no email', async () => {
        const emptyUser = new UserInfo(undefined, { ID: 'U-EMPTY', Name: 'Anonymous', Email: '' });
        vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue(emptyUser);
        const runViewSpy = vi.spyOn(RunView.prototype, 'RunView');

        fixture = TestBed.createComponent(MyIssuesPageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        expect(runViewSpy).not.toHaveBeenCalled();
        expect(fixture.componentInstance.HasCurrentUser).toBe(false);
        expect(fixture.componentInstance.ReportedIssues).toEqual([]);
        expect(fixture.componentInstance.OpenIssues).toEqual([]);

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelectorAll('mj-surface.mji-my-issues')).toHaveLength(1);
        expect(host.querySelector('mj-card.mji-empty-user-state')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-empty-user-state mj-row')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-empty-user-state mj-icon')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-empty-user-state mj-badge')?.textContent?.trim()).toBe('Signed out');
    });

    it('loads user issues via RunView(simple) and renders tab mj-badge counts', async () => {
        const user = new UserInfo(undefined, {
            ID: 'U-CELINE',
            Name: 'Céline Fromage',
            Email: 'celine.fromage@cheese.org',
        });
        vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue(user);
        const runViewSpy = vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            async <T,>(_params: RunViewParams): Promise<RunViewResult<T>> => {
                return createRunViewResult(MY_SAMPLE_ISSUES) as RunViewResult<T>;
            },
        );

        fixture = TestBed.createComponent(MyIssuesPageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasCurrentUser).toBe(true);
        expect(fixture.componentInstance.ReportedIssues).toHaveLength(2);
        expect(fixture.componentInstance.OpenIssues).toHaveLength(1);

        const tabBadges = Array.from(host.querySelectorAll('.mji-tabs mj-badge')).map((b) => b.textContent?.trim());
        expect(tabBadges).toEqual(['2', '1']);

        fixture.componentInstance.SetTab('open');
        fixture.detectChanges();
        expect(fixture.componentInstance.DisplayedIssues).toHaveLength(1);

        const callParams = runViewSpy.mock.calls[0]?.[0];
        expect(callParams?.ExtraFilter).toBe("ReporterEmail='celine.fromage@cheese.org'");
        expect(callParams?.ResultType).toBe('simple');
        expect(callParams?.Fields).toEqual([...ISSUE_LIST_FIELDS]);
    });

    it('logs via LogError and renders error mj-card when RunView rejects', async () => {
        const user = new UserInfo(undefined, {
            ID: 'U-CELINE',
            Name: 'Céline Fromage',
            Email: 'celine.fromage@cheese.org',
        });
        vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue(user);
        vi.spyOn(RunView.prototype, 'RunView').mockRejectedValue(new Error('DB unreachable'));

        fixture = TestBed.createComponent(MyIssuesPageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasError).toBe(true);
        expect(host.querySelector('mj-card.mji-error-card')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-error-card mj-icon')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-error-card mj-badge')?.textContent?.trim()).toBe('Error');
        expect(loggedEntries.some((entry) => entry.severity === 'error' && entry.message.includes('[MyIssues]'))).toBe(true);
    });
});
