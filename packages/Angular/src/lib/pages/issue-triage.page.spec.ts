import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { RunView, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IssueTriagePageComponent } from './issue-triage.page';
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

function makeIssueRow(overrides: Partial<IssueSimpleRow>): IssueSimpleRow {
    return {
        ID: 'triage-1',
        IssueNumber: 'COLD-CHAIN-1',
        Title: 'Cold-Chain Telemetry Excursion',
        Description: 'Threshold exceeded',
        Severity: 'Critical',
        Priority: 'Critical',
        StatusID: 'st-1',
        Status: 'New',
        ReporterEmail: 'elena.kovacs@morecheese.org',
        AppScope: 'Cold-Chain',
        __mj_CreatedAt: '2026-11-29T10:00:00.000Z',
        ResolvedAt: null,
        ...overrides,
    };
}

function mockTriageRunView(rows: IssueSimpleRow[]): ReturnType<typeof vi.spyOn> {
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

describe('IssueTriagePageComponent', () => {
    beforeAll(() => {
        ensureTestEnv();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('renders mj-stat-tile SLA cards, mj-row per issue, and mj-badge severity/status tones including unknown-status fallback', async () => {
        const rows: IssueSimpleRow[] = [
            makeIssueRow({ ID: 't-1', IssueNumber: 'COLD-1', Severity: 'Critical', Priority: 'Critical', Status: 'In Progress' }),
            makeIssueRow({ ID: 't-2', IssueNumber: 'SENS-1', Severity: 'High', Priority: 'High', Status: 'Waiting on Reporter' }),
            makeIssueRow({ ID: 't-3', IssueNumber: 'APP-1', Severity: 'High', Priority: 'Medium', Status: 'Resolved', ResolvedAt: '2026-11-29T12:00:00.000Z' }),
            makeIssueRow({ ID: 't-4', IssueNumber: 'UNK-1', Severity: 'Low', Priority: 'Low', Status: 'Unrecognized Custom Stage' }),
        ];
        mockTriageRunView(rows);

        await TestBed.configureTestingModule({
            imports: [IssueTriagePageComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssueTriagePageComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();
        await component.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-page-layout')).not.toBeNull();
        expect(host.querySelectorAll('mj-stat-tile').length).toBe(4);
        expect(host.querySelectorAll('mj-card').length).toBe(2);

        const renderedRows = Array.from(host.querySelectorAll('mj-row'));
        expect(renderedRows.length).toBe(4);

        // Row 1: Critical -> error, Critical -> error, In Progress -> info
        const row1Badges = Array.from(renderedRows[0].querySelectorAll<HTMLElement>('mj-badge'));
        expect(row1Badges.length).toBe(3);
        expect(row1Badges[0].style.getPropertyValue('--_mj-tone-text')).toContain('--mj-tone-error-text');
        expect(row1Badges[1].style.getPropertyValue('--_mj-tone-text')).toContain('--mj-tone-error-text');
        expect(row1Badges[2].style.getPropertyValue('--_mj-tone-text')).toContain('--mj-tone-info-text');

        // Row 2: High -> warning, Waiting on Reporter -> warning
        const row2Badges = Array.from(renderedRows[1].querySelectorAll<HTMLElement>('mj-badge'));
        expect(row2Badges[0].style.getPropertyValue('--_mj-tone-text')).toContain('--mj-tone-warning-text');
        expect(row2Badges[2].style.getPropertyValue('--_mj-tone-text')).toContain('--mj-tone-warning-text');

        // Row 3: Resolved -> success
        const row3Badges = Array.from(renderedRows[2].querySelectorAll<HTMLElement>('mj-badge'));
        expect(row3Badges[2].style.getPropertyValue('--_mj-tone-text')).toContain('--mj-tone-success-text');

        // Row 4: Unknown status fallback -> neutral (default tone leaves --_mj-tone-text unset)
        const row4Badges = Array.from(renderedRows[3].querySelectorAll<HTMLElement>('mj-badge'));
        expect(row4Badges[0].style.getPropertyValue('--_mj-tone-text')).toBe('');
        expect(row4Badges[2].style.getPropertyValue('--_mj-tone-text')).toBe('');
        expect(row4Badges[2].textContent?.trim()).toBe('Unrecognized Custom Stage');

        expect(component.GetStatusTone('Completely Unknown Status')).toBe('neutral');
        expect(component.GetStatusTone('')).toBe('neutral');

        // Interactive row selection
        (renderedRows[0] as HTMLElement).click();
        fixture.detectChanges();
        expect(component.SelectedIssue?.ID).toBe('t-1');
    });

    it('renders empty state inside mj-card when no triage issues match', async () => {
        mockTriageRunView([]);

        await TestBed.configureTestingModule({
            imports: [IssueTriagePageComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssueTriagePageComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();
        await component.LoadData();
        fixture.detectChanges();

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelectorAll('mj-row').length).toBe(0);
        expect(host.querySelector('.mji-empty-state')?.textContent).toContain('No critical or high-priority issues currently in the triage backlog.');
    });
});
