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
import { ISSUE_LIST_FIELDS, type IssueSimpleRow } from '../shared/issue-query-types';
import { IssueTriagePageComponent } from './issue-triage.page';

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

const SAMPLE_TRIAGE_ISSUES: IssueSimpleRow[] = [
    {
        ID: 'ISS-1',
        IssueNumber: 'ICF-201',
        Title: 'Critical aging room sensor outage',
        Description: 'Sensor array offline.',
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
        IssueNumber: 'ICF-202',
        Title: 'High priority batch export mismatch',
        Description: 'Checksum mismatch.',
        Severity: 'High',
        Priority: 'High',
        StatusID: 'ST-TRIAGE',
        Status: 'In Triage',
        ReporterEmail: 'marc@cheese.org',
        AppScope: 'Exports',
        __mj_CreatedAt: '2026-11-27T10:00:00Z',
        ResolvedAt: null,
    },
];

describe('IssueTriagePageComponent', () => {
    let fixture: ComponentFixture<IssueTriagePageComponent>;
    let unregisterSink: (() => void) | null = null;
    let loggedEntries: LogEntry[] = [];

    beforeEach(() => {
        loggedEntries = [];
        unregisterSink = RegisterLogSink((entry) => {
            loggedEntries.push(entry);
        });

        TestBed.configureTestingModule({
            imports: [IssueTriagePageComponent],
            providers: [provideZonelessChangeDetection()],
        });
    });

    afterEach(() => {
        unregisterSink?.();
        unregisterSink = null;
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('renders mj-surface, header mj-card/mj-row, 4 SLA mj-stat-tile/mj-metric cards, mj-icon, and mj-badge', async () => {
        const runViewSpy = vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            async <T,>(_params: RunViewParams): Promise<RunViewResult<T>> => {
                return createRunViewResult(SAMPLE_TRIAGE_ISSUES) as RunViewResult<T>;
            },
        );

        fixture = TestBed.createComponent(IssueTriagePageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelectorAll('mj-surface.mji-triage-page')).toHaveLength(1);
        expect(host.querySelectorAll('mj-card.mji-triage-header')).toHaveLength(1);
        expect(host.querySelectorAll('mj-row.mji-triage-header-row')).toHaveLength(1);

        const slaTiles = Array.from(host.querySelectorAll('mj-stat-tile.mji-sla-card'));
        expect(slaTiles).toHaveLength(4);
        expect(host.querySelectorAll('mj-stat-tile.mji-sla-card mj-metric')).toHaveLength(4);
        expect(host.querySelectorAll('mj-stat-tile.mji-sla-card mj-icon')).toHaveLength(4);
        expect(host.querySelectorAll('mj-stat-tile.mji-sla-card mj-badge')).toHaveLength(4);

        const tileTexts = slaTiles.map((t) => (t.textContent ?? '').replace(/\s+/g, ' ').trim());
        expect(tileTexts[0]).toContain('Critical Severity');
        expect(tileTexts[0]).toContain('1');
        expect(tileTexts[1]).toContain('High Priority');
        expect(tileTexts[1]).toContain('1');
        expect(tileTexts[2]).toContain('Untriaged / New');
        expect(tileTexts[2]).toContain('1');
        expect(tileTexts[3]).toContain('SLA Target Met');
        expect(tileTexts[3]).toContain('98.4%');

        const queueBadge = host.querySelector('mj-card.mji-triage-header mj-badge');
        expect(queueBadge?.textContent?.trim()).toBe('2 in queue');
        expect(queueBadge?.classList.contains('mj-badge-subtle')).toBe(true);

        const callParams = runViewSpy.mock.calls[0]?.[0];
        expect(callParams?.ResultType).toBe('simple');
        expect(callParams?.Fields).toEqual([...ISSUE_LIST_FIELDS]);
    });

    it('renders zero queue state cleanly when RunView returns empty results', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            async <T,>(_params: RunViewParams): Promise<RunViewResult<T>> => {
                return createRunViewResult<IssueSimpleRow>([]) as RunViewResult<T>;
            },
        );

        fixture = TestBed.createComponent(IssueTriagePageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.CriticalCount).toBe(0);
        expect(fixture.componentInstance.HighCount).toBe(0);
        expect(fixture.componentInstance.UntriagedCount).toBe(0);
        expect(host.querySelector('mj-card.mji-triage-header mj-badge')?.textContent?.trim()).toBe('0 in queue');
        expect(host.textContent).toContain('No issues match the current filter criteria.');
    });

    it('logs via LogError and renders error mj-card when RunView rejects', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockRejectedValue(new Error('SQL timeout'));

        fixture = TestBed.createComponent(IssueTriagePageComponent);
        fixture.detectChanges();
        await fixture.componentInstance.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(fixture.componentInstance.HasError).toBe(true);
        expect(host.querySelector('mj-card.mji-error-card')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-error-card mj-icon')).not.toBeNull();
        expect(host.querySelector('mj-card.mji-error-card mj-badge')?.textContent?.trim()).toBe('Error');
        expect(loggedEntries.some((entry) => entry.severity === 'error' && entry.message.includes('[IssueTriage]'))).toBe(true);
    });
});
