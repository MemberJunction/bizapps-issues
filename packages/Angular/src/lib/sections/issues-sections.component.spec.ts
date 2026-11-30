import '@angular/compiler';
import { Component, EventEmitter, Input, Output, ɵresolveComponentResources } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { Metadata, RunView, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { BaseResourceComponent, NavigationService } from '@memberjunction/ng-shared';
import {
    IssueEngineBase,
    type mjBizAppsIssuesIssueEntity,
    type mjBizAppsIssuesIssueStatusEntity,
    type mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import {
    IssuesSectionResource,
    IssueTriageSectionResource,
    IssueTypesSectionResource,
    LoadIssuesSectionResources,
    MyIssuesSectionResource,
} from './issues-sections.component';
import { MyIssuesPageComponent } from '../pages/my-issues.page';
import { ReportIssueComponent } from '../components/report-issue/report-issue.component';

@Component({
    selector: 'mj-report-issue',
    standalone: true,
    template: '',
})
class StubReportIssueComponent {
    @Input() Visible = false;
    @Output() VisibleChange = new EventEmitter<boolean>();
    @Input() ReporterEmail: string | null = null;
    @Output() Submitted = new EventEmitter<mjBizAppsIssuesIssueEntity>();
}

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

function stubBackendCalls(): void {
    vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue(undefined as never);
    vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(undefined);
    vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue([] as mjBizAppsIssuesIssueStatusEntity[]);
    vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue([] as mjBizAppsIssuesIssueTypeEntity[]);
    vi.spyOn(RunView.prototype, 'RunView').mockImplementation(async (_params: RunViewParams): Promise<RunViewResult<Record<string, never>>> => ({
        Success: true,
        Results: [],
        TotalRowCount: 0,
        RowCount: 0,
        ExecutionTime: 1,
        ErrorMessage: '',
    }));
}

describe('IssuesSectionResources', () => {
    beforeAll(async () => {
        ensureTestEnv();
        await ɵresolveComponentResources(() => Promise.resolve(''));
        LoadIssuesSectionResources();
    });

    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('registers all four section resources with MJGlobal ClassFactory under BaseResourceComponent', () => {
        const expectedKeys = [
            { key: 'IssuesSectionResource', ctor: IssuesSectionResource },
            { key: 'MyIssuesSectionResource', ctor: MyIssuesSectionResource },
            { key: 'IssueTriageSectionResource', ctor: IssueTriageSectionResource },
            { key: 'IssueTypesSectionResource', ctor: IssueTypesSectionResource },
        ] as const;

        for (const entry of expectedKeys) {
            const reg = MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, entry.key);
            expect(reg).toBeDefined();
            expect(reg?.SubClass).toBe(entry.ctor);
        }
    });

    it('composes each section inside <mj-page-layout> and bare/frameless/no-padding <mj-surface> and calls NotifyLoadComplete()', async () => {
        stubBackendCalls();

        const cases = [
            { component: IssuesSectionResource, childSelector: 'bizapps-issues-dashboard-page' },
            { component: MyIssuesSectionResource, childSelector: 'bizapps-my-issues-page' },
            { component: IssueTriageSectionResource, childSelector: 'bizapps-issue-triage-page' },
            { component: IssueTypesSectionResource, childSelector: 'bizapps-issue-types-page' },
        ] as const;

        for (const item of cases) {
            TestBed.overrideComponent(MyIssuesPageComponent, {
                remove: { imports: [ReportIssueComponent] },
                add: { imports: [StubReportIssueComponent] },
            });
            await TestBed.configureTestingModule({
                imports: [item.component],
                providers: [
                    {
                        provide: NavigationService,
                        useValue: {
                            OpenEntityRecord: vi.fn(),
                            QueryParamChanged$: {
                                pipe: () => ({ subscribe: () => ({ unsubscribe: () => undefined }) }),
                            },
                            IsTabShowingResource: vi.fn().mockReturnValue(true),
                        },
                    },
                ],
            }).compileComponents();

            const loadCompleteSpy = vi.fn();
            const fixture = TestBed.createComponent(item.component);
            expect(fixture.componentInstance.LoadComplete).toBe(false);
            fixture.componentInstance.LoadCompleteEvent = loadCompleteSpy;
            fixture.detectChanges();

            expect(fixture.componentInstance.LoadComplete).toBe(true);
            expect(loadCompleteSpy).toHaveBeenCalledTimes(1);

            const host = fixture.nativeElement as HTMLElement;
            const layouts = host.querySelectorAll('mj-page-layout');
            expect(layouts.length).toBe(1);
            const layout = layouts[0];

            const surface = layout?.querySelector(':scope > mj-surface');
            expect(surface).not.toBeNull();
            expect(surface?.classList.contains('mj-surface-bare')).toBe(true);
            expect(surface?.classList.contains('mj-surface-frameless')).toBe(true);
            expect(surface?.getAttribute('Padding')).toBe('none');
            expect(surface?.querySelector(item.childSelector)).not.toBeNull();

            TestBed.resetTestingModule();
        }
    });
});
