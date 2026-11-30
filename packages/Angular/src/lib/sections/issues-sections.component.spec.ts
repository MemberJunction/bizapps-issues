import '@angular/compiler';
import { provideZonelessChangeDetection } from '@angular/core';
import { getTestBed, TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EMPTY } from 'rxjs';
import {
    Metadata,
    RunView,
    UserInfo,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import { ResourceData } from '@memberjunction/core-entities';
import { MJGlobal } from '@memberjunction/global';
import { BaseResourceComponent, NavigationService } from '@memberjunction/ng-shared';
import { IssueEngineBase } from '@mj-biz-apps/issues-entities';
import {
    IssuesSectionResource,
    IssueTriageSectionResource,
    IssueTypesSectionResource,
    LoadIssuesSectionResources,
    MyIssuesSectionResource,
} from './issues-sections.component';

if (!getTestBed().platform) {
    getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting(), {
        errorOnUnknownElements: true,
        errorOnUnknownProperties: true,
    });
}

function createEmptyRunViewResult<T>(): RunViewResult<T> {
    return {
        Success: true,
        Results: [],
        RowCount: 0,
        TotalRowCount: 0,
        ExecutionTime: 1,
        ErrorMessage: '',
    };
}

describe('Issues Section Resources', () => {
    beforeEach(() => {
        LoadIssuesSectionResources();
        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue();
        vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue([]);
        vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue([]);
        vi.spyOn(Metadata.prototype, 'CurrentUser', 'get').mockReturnValue(
            new UserInfo(undefined, { ID: 'U-1', Name: 'Tester', Email: '' }),
        );
        vi.spyOn(RunView.prototype, 'RunView').mockImplementation(
            async <T,>(_params: RunViewParams): Promise<RunViewResult<T>> => createEmptyRunViewResult<T>(),
        );

        TestBed.configureTestingModule({
            imports: [
                IssuesSectionResource,
                MyIssuesSectionResource,
                IssueTriageSectionResource,
                IssueTypesSectionResource,
            ],
            providers: [
                provideZonelessChangeDetection(),
                {
                    provide: NavigationService,
                    useValue: {
                        OpenEntityRecord: vi.fn(),
                        QueryParamChanged$: EMPTY,
                        ObserveTabQueryParams: () => EMPTY,
                        IsTabShowingResource: () => false,
                    },
                },
            ],
        });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('registers all four section DriverClasses with MJGlobal ClassFactory', () => {
        expect(MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, 'IssuesSectionResource')).toBeDefined();
        expect(MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, 'MyIssuesSectionResource')).toBeDefined();
        expect(MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, 'IssueTriageSectionResource')).toBeDefined();
        expect(MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, 'IssueTypesSectionResource')).toBeDefined();
    });

    it('wraps each section resource in mj-page-layout and bare mj-surface and calls NotifyLoadComplete()', async () => {
        const dummyResource = new ResourceData();
        const cases = [
            { component: IssuesSectionResource, title: 'Issues', icon: 'fa-solid fa-bug', innerTag: 'bizapps-issues-dashboard-page' },
            { component: MyIssuesSectionResource, title: 'My Issues', icon: 'fa-solid fa-user-shield', innerTag: 'bizapps-my-issues-page' },
            { component: IssueTriageSectionResource, title: 'Triage & SLAs', icon: 'fa-solid fa-stopwatch-20', innerTag: 'bizapps-issue-triage-page' },
            { component: IssueTypesSectionResource, title: 'Types & Workflows', icon: 'fa-solid fa-tags', innerTag: 'bizapps-issue-types-page' },
        ];

        for (const item of cases) {
            const fixture = TestBed.createComponent(item.component);
            let loadCompleted = false;
            fixture.componentInstance.LoadCompleteEvent = () => {
                loadCompleted = true;
            };
            fixture.detectChanges();

            expect(loadCompleted).toBe(true);
            expect(fixture.componentInstance.LoadComplete).toBe(true);
            expect(await fixture.componentInstance.GetResourceDisplayName(dummyResource)).toBe(item.title);
            expect(await fixture.componentInstance.GetResourceIconClass(dummyResource)).toBe(item.icon);

            const host = fixture.nativeElement as HTMLElement;
            const pageLayout = host.querySelector('mj-page-layout');
            expect(pageLayout).not.toBeNull();
            const sectionSurface = pageLayout?.querySelector(':scope > mj-surface.mji-section-surface');
            expect(sectionSurface).not.toBeNull();
            expect(sectionSurface?.classList.contains('mj-surface-bare')).toBe(true);
            expect(sectionSurface?.classList.contains('mj-surface-frameless')).toBe(true);
            expect(sectionSurface?.querySelector(item.innerTag)).not.toBeNull();
        }
    });
});
