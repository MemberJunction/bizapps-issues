import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as mjCore from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { WIDGET_SURFACES, type JsonObject } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import {
    ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES,
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_MY_ASSIGNED_WIDGET_ID,
    IssuesMyAssignedWidgetComponent,
} from './issues-my-assigned-widget.component';
import {
    CanReadEntityMetadata,
    ISSUES_ENTITY_NAME,
    ISSUE_WIDGET_FIELDS,
    PEOPLE_ENTITY_NAME,
    ResolveIssuesWidgetScope,
    type IssueWidgetRow,
} from './issues-widget-shared';
import {
    OTHER_USER_ID,
    StubIssuesWidgetProvider,
    TEST_PERSON_ID,
    TEST_USER_ID,
    createIssueRowsResult,
    createPersonRowsResult,
    createTestUser,
    createTestWidgetHostProps,
    flushWidgetMicrotasks,
} from './issues-widget-test-support';

const ASSIGNED_FIXTURE_ROWS: IssueWidgetRow[] = [
    {
        ID: 'bbbb0001-0000-4000-8000-000000000001',
        IssueNumber: 'CERTIFICATION-3',
        Title: 'Missing AOP seal audit document for Jura batch',
        Severity: 'High',
        Priority: 'High',
        StatusID: '4a9d16b2-3cfc-4e4a-a94e-b1c0d0cbfa1d',
        Status: 'In Progress',
        AppScope: 'Certification',
        AssigneeRecordID: TEST_PERSON_ID,
        ReporterEmail: 'audit@morecheese.org',
        ResolvedAt: null,
        ClosedAt: null,
        __mj_CreatedAt: '2026-11-29T10:00:00Z',
    },
    {
        ID: 'bbbb0001-0000-4000-8000-000000000002',
        IssueNumber: 'APPELLATION-5',
        Title: 'Archive closed Roquefort label variance',
        Severity: 'Low',
        Priority: 'Low',
        StatusID: 'dc42f011-c589-41bd-8fe0-d96258245e70',
        Status: 'Closed',
        AppScope: 'Appellation',
        AssigneeRecordID: TEST_USER_ID,
        ReporterEmail: 'registrar@morecheese.org',
        ResolvedAt: '2026-11-26T10:00:00Z',
        ClosedAt: '2026-11-26T11:00:00Z',
        __mj_CreatedAt: '2026-11-26T09:00:00Z',
    },
    {
        ID: 'bbbb0001-0000-4000-8000-000000000003',
        IssueNumber: 'COLD-CHAIN-9',
        Title: 'Unrelated engineer issue must be filtered out',
        Severity: 'Critical',
        Priority: 'Critical',
        StatusID: 'e02a9b9e-45a0-4853-a82c-eddc00ba5126',
        Status: 'New',
        AppScope: 'Cold-Chain',
        AssigneeRecordID: OTHER_USER_ID,
        ReporterEmail: 'other@morecheese.org',
        ResolvedAt: null,
        ClosedAt: null,
        __mj_CreatedAt: '2026-11-29T12:00:00Z',
    },
];

describe('IssuesMyAssignedWidgetComponent', () => {
    const fixtures: Array<ComponentFixture<IssuesMyAssignedWidgetComponent>> = [];

    afterEach(() => {
        while (fixtures.length > 0) {
            fixtures.pop()?.destroy();
        }
        vi.restoreAllMocks();
    });

    function mountWidget(
        provider: StubIssuesWidgetProvider,
        hostProps = createTestWidgetHostProps({ surface: 'tray' }),
    ): ComponentFixture<IssuesMyAssignedWidgetComponent> {
        const fixture = TestBed.createComponent(IssuesMyAssignedWidgetComponent);
        fixtures.push(fixture);
        fixture.componentInstance.Provider = provider;
        fixture.componentInstance.WidgetHostProps = hostProps;
        fixture.detectChanges();
        return fixture;
    }

    it('registers under BaseDashboardPart in MJGlobal.Instance.ClassFactory and exposes exact WidgetDiscoveryMetadata', () => {
        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(IssuesMyAssignedWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        expect(discovered.some((entry) => entry.CompiledWidgetClassName === 'IssuesMyAssignedWidget')).toBe(
            true,
        );

        const meta = IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta.id).toBe(ISSUES_MY_ASSIGNED_WIDGET_ID);
        expect(meta.WidgetId).toBe(ISSUES_MY_ASSIGNED_WIDGET_ID);
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.icon).toBe('fa-solid fa-list-check');
        expect(meta.Icon).toBe('fa-solid fa-list-check');
        expect(meta.classRegistrationKey).toBe('IssuesMyAssignedWidget');
        expect(meta.CompiledWidgetClassName).toBe('IssuesMyAssignedWidget');
        expect(meta.sourceApp).toBe('Issues');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'tray', 'companion']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'tray', 'companion']);
        expect(meta.supportedSurfaces).not.toContain('mobile');
        for (const surface of ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES) {
            expect(WIDGET_SURFACES).toContain(surface);
        }
    });

    it('fails closed with zero RunView calls and renders empty state when CurrentUser is missing or non-UUID', async () => {
        const provider = new StubIssuesWidgetProvider(async () => createIssueRowsResult(ASSIGNED_FIXTURE_ROWS));
        provider.SetTestCurrentUser(null);

        const missingUserFixture = mountWidget(provider);
        await flushWidgetMicrotasks();
        missingUserFixture.detectChanges();

        expect(provider.runViewCalls).toHaveLength(0);
        expect(missingUserFixture.componentInstance.VisibleIssues).toHaveLength(0);
        expect(missingUserFixture.componentInstance.EmptyReason).toBe('no-scope');
        expect(
            missingUserFixture.nativeElement.querySelector('[data-testid="my-assigned-empty"]'),
        ).not.toBeNull();

        provider.SetTestCurrentUser(createTestUser(provider, { id: 'invalid-uuid' }));
        const invalidUuidFixture = mountWidget(provider);
        await flushWidgetMicrotasks();
        invalidUuidFixture.detectChanges();
        expect(provider.runViewCalls).toHaveLength(0);
        expect(invalidUuidFixture.componentInstance.EmptyReason).toBe('no-scope');
    });

    it('queries assignee-scoped issues via ResultType simple, excludes other users, and supports openOnly toggle', async () => {
        const savedSettings: JsonObject[] = [];
        const provider = new StubIssuesWidgetProvider(
            async (params) => {
                if (params.EntityName === PEOPLE_ENTITY_NAME) {
                    return createPersonRowsResult([{ ID: TEST_PERSON_ID }]);
                }
                return createIssueRowsResult(ASSIGNED_FIXTURE_ROWS);
            },
            { includePeopleEntity: true },
        );
        provider.SetTestCurrentUser(createTestUser(provider));

        const fixture = mountWidget(
            provider,
            createTestWidgetHostProps({
                surface: 'dashboard',
                onSaveUserSettings: (settings) => {
                    savedSettings.push(settings);
                },
            }),
        );
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        const issueCall = provider.runViewCalls.find((c) => c.EntityName === ISSUES_ENTITY_NAME);
        expect(issueCall).toBeDefined();
        expect(issueCall?.ResultType).toBe('simple');
        expect(issueCall?.Fields).toEqual([...ISSUE_WIDGET_FIELDS]);
        expect(issueCall?.ExtraFilter).toContain(TEST_USER_ID);
        expect(issueCall?.ExtraFilter).toContain(TEST_PERSON_ID);

        const comp = fixture.componentInstance;
        expect(comp.VisibleIssues.map((i) => i.IssueNumber)).toEqual([
            'CERTIFICATION-3',
            'APPELLATION-5',
        ]);
        expect(comp.TotalAssignedCount).toBe(2);
        expect(comp.OpenAssignedCount).toBe(1);
        expect(comp.UrgentCount).toBe(1);

        comp.SetOpenOnly(true);
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        expect(savedSettings).toEqual([{ openOnly: true }]);
        expect(comp.VisibleIssues.map((i) => i.IssueNumber)).toEqual(['CERTIFICATION-3']);
    });

    it('logs failures with LogError naming the operation and shows error empty state', async () => {
        const logErrorSpy = vi.spyOn(mjCore, 'LogError').mockImplementation(() => undefined);
        const provider = new StubIssuesWidgetProvider(async () => {
            throw new Error('GraphQL transport offline');
        });
        provider.SetTestCurrentUser(createTestUser(provider));

        const fixture = mountWidget(provider, createTestWidgetHostProps({ surface: 'companion' }));
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        expect(logErrorSpy).toHaveBeenCalledTimes(1);
        expect(String(logErrorSpy.mock.calls[0]?.[0])).toContain(
            'IssuesMyAssignedWidget: load assigned issues failed',
        );
        expect(fixture.componentInstance.EmptyReason).toBe('error');
        expect(fixture.componentInstance.VisibleIssues).toHaveLength(0);
    });

    it('fails closed with zero RunView calls when hostContext.userId diverges from CurrentUser.ID', async () => {
        const provider = new StubIssuesWidgetProvider(async () => createIssueRowsResult(ASSIGNED_FIXTURE_ROWS));
        provider.SetTestCurrentUser(createTestUser(provider, { id: TEST_USER_ID }));

        const divergentHostProps = createTestWidgetHostProps({
            surface: 'dashboard',
            userId: OTHER_USER_ID,
        });
        expect(ResolveIssuesWidgetScope(provider, divergentHostProps)).toBeNull();

        const fixture = mountWidget(provider, divergentHostProps);
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        expect(provider.runViewCalls).toHaveLength(0);
        expect(fixture.componentInstance.VisibleIssues).toHaveLength(0);
        expect(fixture.componentInstance.EmptyReason).toBe('no-scope');
        expect(fixture.nativeElement.querySelector('[data-testid="my-assigned-empty"]')).not.toBeNull();
    });

    it('resolves scope to CurrentUser.ID when hostContext.userId is omitted or matches case-insensitively', async () => {
        const provider = new StubIssuesWidgetProvider(async () => createIssueRowsResult(ASSIGNED_FIXTURE_ROWS));
        provider.SetTestCurrentUser(createTestUser(provider, { id: TEST_USER_ID }));

        const omittedScope = ResolveIssuesWidgetScope(
            provider,
            createTestWidgetHostProps({ surface: 'dashboard', omitUserId: true }),
        );
        expect(omittedScope?.userId).toBe(TEST_USER_ID);

        const upperMatchProps = createTestWidgetHostProps({
            surface: 'dashboard',
            userId: TEST_USER_ID.toUpperCase(),
        });
        const upperScope = ResolveIssuesWidgetScope(provider, upperMatchProps);
        expect(upperScope?.userId).toBe(TEST_USER_ID);

        const fixture = mountWidget(provider, upperMatchProps);
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        expect(provider.runViewCalls).toHaveLength(1);
        expect(fixture.componentInstance.VisibleIssues.map((i) => i.IssueNumber)).toEqual(['APPELLATION-5']);
    });

    it('fails closed with zero RunView calls when provider.Entities is empty or CanRead is false', async () => {
        const emptyEntitiesProvider = new StubIssuesWidgetProvider(
            async () => createIssueRowsResult(ASSIGNED_FIXTURE_ROWS),
            { emptyEntities: true },
        );
        emptyEntitiesProvider.SetTestCurrentUser(createTestUser(emptyEntitiesProvider));
        expect(CanReadEntityMetadata(emptyEntitiesProvider, ISSUES_ENTITY_NAME)).toBe(false);

        const emptyFixture = mountWidget(emptyEntitiesProvider);
        await flushWidgetMicrotasks();
        emptyFixture.detectChanges();
        expect(emptyEntitiesProvider.runViewCalls).toHaveLength(0);
        expect(emptyFixture.componentInstance.EmptyReason).toBe('no-scope');

        const deniedProvider = new StubIssuesWidgetProvider(
            async () => createIssueRowsResult(ASSIGNED_FIXTURE_ROWS),
            { canReadIssues: false },
        );
        deniedProvider.SetTestCurrentUser(createTestUser(deniedProvider));
        expect(CanReadEntityMetadata(deniedProvider, ISSUES_ENTITY_NAME)).toBe(false);

        const deniedFixture = mountWidget(deniedProvider);
        await flushWidgetMicrotasks();
        deniedFixture.detectChanges();
        expect(deniedProvider.runViewCalls).toHaveLength(0);
        expect(deniedFixture.componentInstance.EmptyReason).toBe('no-scope');
    });
});
