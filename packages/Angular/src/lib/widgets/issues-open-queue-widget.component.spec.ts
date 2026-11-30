import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as mjCore from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { WIDGET_SURFACES, type WidgetOpenRecordRequest } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import {
    ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES,
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_WIDGET_ID,
    IssuesOpenQueueWidgetComponent,
} from './issues-open-queue-widget.component';
import {
    CanReadEntityMetadata,
    ISSUES_ENTITY_NAME,
    ISSUE_WIDGET_FIELDS,
    type IssueWidgetRow,
} from './issues-widget-shared';
import {
    OTHER_USER_ID,
    StubIssuesWidgetProvider,
    TEST_USER_ID,
    createFailedRunViewResult,
    createIssueRowsResult,
    createTestUser,
    createTestWidgetHostProps,
    flushWidgetMicrotasks,
} from './issues-widget-test-support';

const OPEN_QUEUE_ROWS: IssueWidgetRow[] = [
    {
        ID: 'aaaa0001-0000-4000-8000-000000000001',
        IssueNumber: 'COLD-CHAIN-1',
        Title: 'Refrigerated truck sensor drift on Gruyère route',
        Severity: 'Critical',
        Priority: 'Critical',
        StatusID: 'e02a9b9e-45a0-4853-a82c-eddc00ba5126',
        Status: 'New',
        AppScope: 'Cold-Chain',
        AssigneeRecordID: TEST_USER_ID,
        ReporterEmail: 'inspector@morecheese.org',
        ResolvedAt: null,
        ClosedAt: null,
        __mj_CreatedAt: '2026-11-28T10:00:00Z',
    },
    {
        ID: 'aaaa0001-0000-4000-8000-000000000002',
        IssueNumber: 'APPELLATION-2',
        Title: 'Comté cave batch stamp mismatch',
        Severity: 'High',
        Priority: 'High',
        StatusID: '4a9d16b2-3cfc-4e4a-a94e-b1c0d0cbfa1d',
        Status: 'In Progress',
        AppScope: 'Appellation',
        AssigneeRecordID: OTHER_USER_ID,
        ReporterEmail: 'producer@morecheese.org',
        ResolvedAt: null,
        ClosedAt: null,
        __mj_CreatedAt: '2026-11-29T09:00:00Z',
    },
    {
        ID: 'aaaa0001-0000-4000-8000-000000000003',
        IssueNumber: 'SENSORY-LAB-4',
        Title: 'Resolved and closed legacy sensory report',
        Severity: 'Critical',
        Priority: 'Low',
        StatusID: 'dc42f011-c589-41bd-8fe0-d96258245e70',
        Status: 'Closed',
        AppScope: 'Sensory-Lab',
        AssigneeRecordID: TEST_USER_ID,
        ReporterEmail: 'lab@morecheese.org',
        ResolvedAt: '2026-11-27T11:00:00Z',
        ClosedAt: '2026-11-27T12:00:00Z',
        __mj_CreatedAt: '2026-11-27T08:00:00Z',
    },
];

describe('IssuesOpenQueueWidgetComponent', () => {
    const fixtures: Array<ComponentFixture<IssuesOpenQueueWidgetComponent>> = [];

    afterEach(() => {
        while (fixtures.length > 0) {
            fixtures.pop()?.destroy();
        }
        vi.restoreAllMocks();
    });

    function mountWidget(
        provider: StubIssuesWidgetProvider,
        hostProps = createTestWidgetHostProps({ surface: 'dashboard' }),
    ): ComponentFixture<IssuesOpenQueueWidgetComponent> {
        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        fixtures.push(fixture);
        fixture.componentInstance.Provider = provider;
        fixture.componentInstance.WidgetHostProps = hostProps;
        fixture.detectChanges();
        return fixture;
    }

    it('registers under BaseDashboardPart in MJGlobal.Instance.ClassFactory and exposes exact WidgetDiscoveryMetadata', () => {
        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(IssuesOpenQueueWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        expect(discovered.some((entry) => entry.CompiledWidgetClassName === 'IssuesOpenQueueWidget')).toBe(
            true,
        );

        const meta = IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta.id).toBe(ISSUES_OPEN_QUEUE_WIDGET_ID);
        expect(meta.WidgetId).toBe(ISSUES_OPEN_QUEUE_WIDGET_ID);
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.icon).toBe('fa-solid fa-bug');
        expect(meta.Icon).toBe('fa-solid fa-bug');
        expect(meta.classRegistrationKey).toBe('IssuesOpenQueueWidget');
        expect(meta.CompiledWidgetClassName).toBe('IssuesOpenQueueWidget');
        expect(meta.sourceApp).toBe('Issues');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.supportedSurfaces).not.toContain('mobile');
        for (const surface of ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES) {
            expect(WIDGET_SURFACES).toContain(surface);
        }
    });

    it('queries open issues with ResultType simple and renders UI primitives on home & dashboard surfaces', async () => {
        const provider = new StubIssuesWidgetProvider(async () => createIssueRowsResult(OPEN_QUEUE_ROWS));
        provider.SetTestCurrentUser(createTestUser(provider));

        const openRequests: WidgetOpenRecordRequest[] = [];
        const fixture = mountWidget(
            provider,
            createTestWidgetHostProps({
                surface: 'home',
                onOpenRecord: (req) => {
                    openRequests.push(req);
                },
            }),
        );
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        expect(provider.runViewCalls).toHaveLength(1);
        const call = provider.runViewCalls[0];
        expect(call.EntityName).toBe(ISSUES_ENTITY_NAME);
        expect(call.ResultType).toBe('simple');
        expect(call.Fields).toEqual([...ISSUE_WIDGET_FIELDS]);
        expect(call.ExtraFilter).toContain('ClosedAt IS NULL');
        expect(call.ExtraFilter).toContain('Closed');

        const comp = fixture.componentInstance;
        expect(comp.TotalOpenCount).toBe(2);
        expect(comp.CriticalCount).toBe(1);
        expect(comp.HighCount).toBe(1);
        expect(comp.VisibleIssues.map((i) => i.IssueNumber)).toEqual(['COLD-CHAIN-1', 'APPELLATION-2']);

        const hostEl: HTMLElement = fixture.nativeElement;
        const surfaceEl = hostEl.querySelector('mj-surface');
        expect(surfaceEl).not.toBeNull();
        expect(surfaceEl?.getAttribute('data-surface')).toBe('home');
        expect(hostEl.querySelector('mj-card')).not.toBeNull();
        expect(hostEl.querySelectorAll('mj-metric').length).toBe(3);
        expect(hostEl.querySelectorAll('mj-row').length).toBe(2);
        expect(hostEl.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(4);
        expect(hostEl.querySelectorAll('mj-icon').length).toBeGreaterThanOrEqual(3);

        comp.OnOpenIssue(comp.VisibleIssues[0]);
        expect(openRequests).toHaveLength(1);
        expect(openRequests[0]).toEqual({
            entityName: ISSUES_ENTITY_NAME,
            primaryKey: { ID: 'aaaa0001-0000-4000-8000-000000000001' },
            openMode: 'drawer',
        });
    });

    it('fails closed with zero RunView calls and renders empty state when CurrentUser is missing', async () => {
        const provider = new StubIssuesWidgetProvider(async () => createIssueRowsResult(OPEN_QUEUE_ROWS));
        provider.SetTestCurrentUser(null);

        const fixture = mountWidget(provider);
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        expect(provider.runViewCalls).toHaveLength(0);
        expect(fixture.componentInstance.VisibleIssues).toHaveLength(0);
        expect(fixture.componentInstance.EmptyReason).toBe('no-scope');
        const emptyEl: HTMLElement | null = fixture.nativeElement.querySelector('[data-testid="open-queue-empty"]');
        expect(emptyEl).not.toBeNull();
    });

    it('fails closed with zero RunView calls when CurrentUser.ID or hostContext scope is blank or not a UUID', async () => {
        const provider = new StubIssuesWidgetProvider(async () => createIssueRowsResult(OPEN_QUEUE_ROWS));
        provider.SetTestCurrentUser(createTestUser(provider, { id: 'not-a-valid-uuid' }));

        const fixtureBadUser = mountWidget(provider);
        await flushWidgetMicrotasks();
        fixtureBadUser.detectChanges();
        expect(provider.runViewCalls).toHaveLength(0);
        expect(fixtureBadUser.componentInstance.EmptyReason).toBe('no-scope');

        provider.SetTestCurrentUser(createTestUser(provider, { id: TEST_USER_ID }));
        const fixtureBadHostScope = mountWidget(
            provider,
            createTestWidgetHostProps({ userId: '   ', organizationId: 'bad-org-id' }),
        );
        await flushWidgetMicrotasks();
        fixtureBadHostScope.detectChanges();
        expect(provider.runViewCalls).toHaveLength(0);
        expect(fixtureBadHostScope.componentInstance.EmptyReason).toBe('no-scope');

        const fixtureDivergentUser = mountWidget(
            provider,
            createTestWidgetHostProps({ userId: OTHER_USER_ID }),
        );
        await flushWidgetMicrotasks();
        fixtureDivergentUser.detectChanges();
        expect(provider.runViewCalls).toHaveLength(0);
        expect(fixtureDivergentUser.componentInstance.EmptyReason).toBe('no-scope');
    });

    it('calls LogError naming the operation and renders error empty state when RunView fails', async () => {
        const logErrorSpy = vi.spyOn(mjCore, 'LogError').mockImplementation(() => undefined);
        const provider = new StubIssuesWidgetProvider(async () =>
            createFailedRunViewResult('Database connection timeout'),
        );
        provider.SetTestCurrentUser(createTestUser(provider));

        const fixture = mountWidget(provider);
        await flushWidgetMicrotasks();
        fixture.detectChanges();

        expect(logErrorSpy).toHaveBeenCalledTimes(1);
        expect(String(logErrorSpy.mock.calls[0]?.[0])).toContain('IssuesOpenQueueWidget: load open queue failed');
        expect(fixture.componentInstance.EmptyReason).toBe('error');
        expect(fixture.componentInstance.VisibleIssues).toHaveLength(0);

        const emptyEl: HTMLElement | null = fixture.nativeElement.querySelector('[data-testid="open-queue-empty"]');
        expect(emptyEl).not.toBeNull();
        expect(emptyEl?.textContent).toContain('Unable to load open queue');
    });

    it('fails closed in CanReadEntityMetadata when provider.Entities is empty or CanRead is false', async () => {
        const emptyEntitiesProvider = new StubIssuesWidgetProvider(
            async () => createIssueRowsResult(OPEN_QUEUE_ROWS),
            { emptyEntities: true },
        );
        emptyEntitiesProvider.SetTestCurrentUser(createTestUser(emptyEntitiesProvider));

        expect(CanReadEntityMetadata(null, ISSUES_ENTITY_NAME)).toBe(false);
        expect(CanReadEntityMetadata(emptyEntitiesProvider, ISSUES_ENTITY_NAME)).toBe(false);

        const emptyFixture = mountWidget(emptyEntitiesProvider);
        await flushWidgetMicrotasks();
        emptyFixture.detectChanges();
        expect(emptyEntitiesProvider.runViewCalls).toHaveLength(0);
        expect(emptyFixture.componentInstance.EmptyReason).toBe('no-scope');

        const deniedProvider = new StubIssuesWidgetProvider(
            async () => createIssueRowsResult(OPEN_QUEUE_ROWS),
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
