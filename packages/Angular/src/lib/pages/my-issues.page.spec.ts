import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { Metadata, RunView, type RunViewParams, type RunViewResult, type UserInfo } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { MyIssuesPageComponent } from './my-issues.page';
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
        ID: 'my-1',
        IssueNumber: 'APPELLATION-1',
        Title: 'PDO Labeling Issue',
        Description: 'Label check',
        Severity: 'Critical',
        Priority: 'High',
        StatusID: 'st-1',
        Status: 'In Progress',
        ReporterEmail: 'claire.dubois@morecheese.org',
        AppScope: 'Appellation',
        __mj_CreatedAt: '2026-11-29T10:00:00.000Z',
        ResolvedAt: null,
        ...overrides,
    };
}

describe('MyIssuesPageComponent', () => {
    beforeAll(() => {
        ensureTestEnv();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('scopes RunView to the current user email and renders issues inside mj-card via mj-row and mj-badge', async () => {
        vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue({
            ID: 'user-claire',
            Name: 'Claire Dubois',
            Email: 'claire.dubois@morecheese.org',
        } as UserInfo);

        const capturedParams: RunViewParams[] = [];
        vi.spyOn(RunView.prototype, 'RunView').mockImplementation(async (params: RunViewParams): Promise<RunViewResult<IssueSimpleRow>> => {
            capturedParams.push(params);
            const results: IssueSimpleRow[] = [
                makeIssueRow({ ID: 'my-1', IssueNumber: 'APPELLATION-1', ResolvedAt: null }),
                makeIssueRow({ ID: 'my-2', IssueNumber: 'CERT-2', Status: 'Resolved', ResolvedAt: '2026-11-29T14:00:00.000Z' }),
            ];
            return {
                Success: true,
                Results: results,
                TotalRowCount: results.length,
                RowCount: results.length,
                ExecutionTime: 1,
                ErrorMessage: '',
                UserView: null as never,
            };
        });

        await TestBed.configureTestingModule({
            imports: [MyIssuesPageComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(MyIssuesPageComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();
        await component.LoadData();
        fixture.detectChanges();

        expect(capturedParams[0]?.ExtraFilter).toBe("ReporterEmail='claire.dubois@morecheese.org'");

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-page-layout')).not.toBeNull();
        expect(host.querySelectorAll('mj-card').length).toBe(2);
        expect(host.querySelectorAll('mj-row').length).toBe(2);
        expect(host.querySelectorAll('mj-row mj-badge').length).toBe(6);

        // Switch to 'open' tab -> excludes resolved issue
        component.SetTab('open');
        fixture.detectChanges();
        expect(host.querySelectorAll('mj-row').length).toBe(1);
        expect(host.querySelector('mj-row')?.textContent).toContain('APPELLATION-1');
    });

    it('renders empty state inside mj-card when current user has no email or no issues', async () => {
        vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue(undefined as never);
        const runViewSpy = vi.spyOn(RunView.prototype, 'RunView');

        await TestBed.configureTestingModule({
            imports: [MyIssuesPageComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(MyIssuesPageComponent);
        const component = fixture.componentInstance;
        fixture.detectChanges();
        await component.LoadData();
        fixture.detectChanges();

        expect(runViewSpy).not.toHaveBeenCalled();
        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelectorAll('mj-row').length).toBe(0);
        expect(host.querySelector('mj-card .mji-empty-state')?.textContent).toContain('No issues match the current filter criteria.');
    });
});
