import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { CompositeKey, RunView, type RunViewParams } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { WIDGET_SURFACES } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import { LoadBizAppsIssuesClient } from '../../public-api';
import { LoadIssuesWidgets } from './index';
import {
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_MY_ASSIGNED_WIDGET_METADATA,
    IssuesMyAssignedWidgetComponent,
} from './issues-my-assigned-widget.component';
import { ISSUES_ENTITY_NAME, PEOPLE_ENTITY_NAME, type WidgetIssueRow } from './issues-widget-shared';
import {
    CreateErrorRunViewResult,
    CreateNavigationServiceSpy,
    CreateSimpleRunViewResult,
    CreateTestWidgetHostProps,
    CreateWidgetTestProvider,
} from './issues-widget-test-support';

describe('IssuesMyAssignedWidgetComponent', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('registers under BaseDashboardPart in ClassFactory and matches exact WidgetDiscoveryMetadata contract', () => {
        LoadBizAppsIssuesClient();
        LoadIssuesWidgets();

        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(IssuesMyAssignedWidgetComponent);

        const meta = IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toEqual(ISSUES_MY_ASSIGNED_WIDGET_METADATA);
        expect(meta.id).toBe('IssuesMyAssignedWidget');
        expect(meta.classRegistrationKey).toBe('IssuesMyAssignedWidget');
        expect(meta.CompiledWidgetClassName).toBe('IssuesMyAssignedWidget');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.icon).toBe('fa-solid fa-list-check');
        expect(meta.Icon).toBe('fa-solid fa-list-check');
        expect(meta.sourceApp).toBe('Issues');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'tray', 'companion']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'tray', 'companion']);
        for (const surface of meta.supportedSurfaces) {
            expect((WIDGET_SURFACES as readonly string[]).includes(surface)).toBe(true);
        }

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const found = discovered.find((d) => d.CompiledWidgetClassName === 'IssuesMyAssignedWidget');
        expect(found).toBeDefined();
        expect(found?.SupportedSurfaces).toEqual(['home', 'dashboard', 'tray', 'companion']);
    });

    it('filters strictly to the current user issues (including Person link) and never touches localStorage', async () => {
        const getItemSpy = vi.spyOn(Storage.prototype, 'getItem');
        const setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
        const removeItemSpy = vi.spyOn(Storage.prototype, 'removeItem');

        const currentUserId = '11111111-1111-4111-8111-111111111111';
        const linkedPersonId = '99999999-9999-4999-8999-999999999999';
        const otherPersonId = '88888888-8888-4888-8888-888888888888';

        const issueRows: WidgetIssueRow[] = [
            {
                ID: 'ISS-MINE-PERSON',
                IssueNumber: 'CHZ-101',
                Title: 'Review pasteurization audit log',
                Severity: 'High',
                Priority: 'High',
                StatusID: '4A9D16B2-3CFC-4E4A-A94E-B1C0D0CBFA1D',
                Status: 'In Progress',
                AppScope: 'Compliance',
                AssigneeRecordID: linkedPersonId,
                ReporterEmail: 'marco@morecheese.org',
                ResolvedAt: null,
                ClosedAt: null,
                __mj_CreatedAt: '2026-11-29T10:00:00Z',
            },
            {
                ID: 'ISS-MINE-USER',
                IssueNumber: 'CHZ-102',
                Title: 'Confirm cellar humidity threshold',
                Severity: 'Medium',
                Priority: 'Medium',
                StatusID: '6C38314F-970D-4965-9D9E-48D6BBF690A0',
                Status: 'Triaged',
                AppScope: 'Operations',
                AssigneeRecordID: currentUserId,
                ReporterEmail: 'elena@morecheese.org',
                ResolvedAt: null,
                ClosedAt: null,
                __mj_CreatedAt: '2026-11-29T09:00:00Z',
            },
            {
                ID: 'ISS-OTHER-USER',
                IssueNumber: 'CHZ-999',
                Title: 'Someone else issue should never render',
                Severity: 'Critical',
                Priority: 'Critical',
                StatusID: 'E02A9B9E-45A0-4853-A82C-EDDC00BA5126',
                Status: 'New',
                AppScope: 'Security',
                AssigneeRecordID: otherPersonId,
                ReporterEmail: 'other@morecheese.org',
                ResolvedAt: null,
                ClosedAt: null,
                __mj_CreatedAt: '2026-11-29T11:00:00Z',
            },
        ];

        const runViewSpy = vi
            .spyOn(RunView.prototype, 'RunView')
            .mockImplementation(async (params: RunViewParams) => {
                if (params.EntityName === PEOPLE_ENTITY_NAME) {
                    return CreateSimpleRunViewResult([{ ID: linkedPersonId }]);
                }
                expect(params.EntityName).toBe(ISSUES_ENTITY_NAME);
                expect(params.ResultType).toBe('simple');
                expect(params.ExtraFilter).toContain(currentUserId);
                expect(params.ExtraFilter).toContain(linkedPersonId);
                return CreateSimpleRunViewResult(issueRows);
            });

        const navSpy = CreateNavigationServiceSpy();
        const saveSettingsSpy = vi.fn(async () => undefined);

        await TestBed.configureTestingModule({
            imports: [IssuesMyAssignedWidgetComponent],
            providers: [{ provide: NavigationService, useValue: navSpy }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesMyAssignedWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = CreateWidgetTestProvider({
            userId: currentUserId,
            userEmail: 'bianca.fonseca@morecheese.org',
            includePeopleEntity: true,
        });
        component.WidgetHostProps = CreateTestWidgetHostProps({
            surface: 'tray',
            sizeClass: 'sm',
            isCompact: true,
            onSaveUserSettings: saveSettingsSpy,
        });

        fixture.detectChanges();
        await vi.waitFor(() => expect(component.IsLoading).toBe(false));
        fixture.detectChanges();

        expect(runViewSpy).toHaveBeenCalledTimes(2);
        expect(component.IsCompactSurface).toBe(true);
        expect(component.TotalAssignedCount).toBe(2);
        expect(component.VisibleIssues.map((i) => i.IssueNumber)).toEqual(['CHZ-101', 'CHZ-102']);

        const el = fixture.nativeElement as HTMLElement;
        expect(el.textContent).toContain('Review pasteurization audit log');
        expect(el.textContent).toContain('Confirm cellar humidity threshold');
        expect(el.textContent).not.toContain('Someone else issue should never render');

        component.SetOpenOnly(true);
        expect(saveSettingsSpy).toHaveBeenCalledWith({ openOnly: true });

        expect(getItemSpy).not.toHaveBeenCalled();
        expect(setItemSpy).not.toHaveBeenCalled();
        expect(removeItemSpy).not.toHaveBeenCalled();

        component.WidgetHostProps = null;
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.IsLoading).toBe(false));
        fixture.detectChanges();

        const rowEl = el.querySelector('mj-row') as HTMLElement;
        rowEl.click();
        expect(navSpy.OpenEntityRecord).toHaveBeenCalledWith(
            ISSUES_ENTITY_NAME,
            CompositeKey.FromID('ISS-MINE-PERSON'),
        );
    });

    it('renders empty state when current user has no assigned issues or user identity is absent', async () => {
        const runViewSpy = vi
            .spyOn(RunView.prototype, 'RunView')
            .mockResolvedValue(CreateSimpleRunViewResult([]));

        await TestBed.configureTestingModule({
            imports: [IssuesMyAssignedWidgetComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesMyAssignedWidgetComponent);
        fixture.componentInstance.Provider = CreateWidgetTestProvider({
            userId: '11111111-1111-4111-8111-111111111111',
        });
        fixture.detectChanges();
        await vi.waitFor(() => expect(fixture.componentInstance.IsLoading).toBe(false));
        fixture.detectChanges();

        expect((fixture.nativeElement as HTMLElement).textContent).toContain(
            'No issues assigned to you.',
        );

        runViewSpy.mockClear();
        const anonFixture = TestBed.createComponent(IssuesMyAssignedWidgetComponent);
        anonFixture.componentInstance.Provider = CreateWidgetTestProvider({
            userId: '',
            userEmail: '',
        });
        anonFixture.detectChanges();
        await vi.waitFor(() => expect(anonFixture.componentInstance.IsLoading).toBe(false));
        anonFixture.detectChanges();

        expect(runViewSpy).not.toHaveBeenCalled();
        expect((anonFixture.nativeElement as HTMLElement).textContent).toContain(
            'No issues assigned to you.',
        );
    });

    it('renders error alert when RunView fails', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(
            CreateErrorRunViewResult('Assigned queue query timed out'),
        );

        await TestBed.configureTestingModule({
            imports: [IssuesMyAssignedWidgetComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesMyAssignedWidgetComponent);
        fixture.componentInstance.Provider = CreateWidgetTestProvider();
        fixture.detectChanges();
        await vi.waitFor(() => expect(fixture.componentInstance.IsLoading).toBe(false));
        fixture.detectChanges();

        const el = fixture.nativeElement as HTMLElement;
        expect(el.querySelector('[role="alert"]')).not.toBeNull();
        expect(el.textContent).toContain('Assigned queue query timed out');
    });
});
