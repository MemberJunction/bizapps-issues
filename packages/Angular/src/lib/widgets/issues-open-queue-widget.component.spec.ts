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
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_WIDGET_METADATA,
    IssuesOpenQueueWidgetComponent,
} from './issues-open-queue-widget.component';
import { ISSUES_ENTITY_NAME, type WidgetIssueRow } from './issues-widget-shared';
import {
    CreateErrorRunViewResult,
    CreateNavigationServiceSpy,
    CreateSimpleRunViewResult,
    CreateTestWidgetHostProps,
    CreateWidgetTestProvider,
} from './issues-widget-test-support';

describe('IssuesOpenQueueWidgetComponent', () => {
    beforeEach(() => {
        vi.restoreAllMocks();
    });

    it('registers under BaseDashboardPart in ClassFactory and matches exact WidgetDiscoveryMetadata contract', () => {
        LoadBizAppsIssuesClient();
        LoadIssuesWidgets();

        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(IssuesOpenQueueWidgetComponent);

        const meta = IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toEqual(ISSUES_OPEN_QUEUE_WIDGET_METADATA);
        expect(meta.id).toBe('IssuesOpenQueueWidget');
        expect(meta.classRegistrationKey).toBe('IssuesOpenQueueWidget');
        expect(meta.CompiledWidgetClassName).toBe('IssuesOpenQueueWidget');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.icon).toBe('fa-solid fa-bug');
        expect(meta.Icon).toBe('fa-solid fa-bug');
        expect(meta.sourceApp).toBe('Issues');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        for (const surface of meta.supportedSurfaces) {
            expect((WIDGET_SURFACES as readonly string[]).includes(surface)).toBe(true);
        }

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const found = discovered.find((d) => d.CompiledWidgetClassName === 'IssuesOpenQueueWidget');
        expect(found).toBeDefined();
        expect(found?.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
    });

    it('queries open issues via RunView ResultType simple, excludes closed/terminal rows, and sorts by urgency', async () => {
        const rows: WidgetIssueRow[] = [
            {
                ID: 'ISS-CLOSED-1',
                IssueNumber: 'CHZ-009',
                Title: 'Already closed thermal alarm',
                Severity: 'Critical',
                Priority: 'Critical',
                StatusID: 'DC42F011-C589-41BD-8FE0-D96258245E70',
                Status: 'Closed',
                AppScope: 'ColdChain',
                AssigneeRecordID: null,
                ReporterEmail: 'elena@morecheese.org',
                ResolvedAt: '2026-11-28T10:00:00Z',
                ClosedAt: '2026-11-29T10:00:00Z',
                __mj_CreatedAt: '2026-11-28T08:00:00Z',
            },
            {
                ID: 'ISS-TERMINAL-NAME',
                IssueNumber: 'CHZ-010',
                Title: 'Duplicate intake rejected',
                Severity: 'Low',
                Priority: 'Low',
                StatusID: '7B4A372A-E9F9-4685-A093-9D69C3D892C2',
                Status: "Won't Fix",
                AppScope: 'Explorer',
                AssigneeRecordID: null,
                ReporterEmail: 'member@morecheese.org',
                ResolvedAt: null,
                ClosedAt: null,
                __mj_CreatedAt: '2026-11-29T09:00:00Z',
            },
            {
                ID: 'ISS-OPEN-LOW',
                IssueNumber: 'CHZ-011',
                Title: '**Minor** label typo on tasting card',
                Severity: 'Low',
                Priority: 'Low',
                StatusID: 'E02A9B9E-45A0-4853-A82C-EDDC00BA5126',
                Status: 'New',
                AppScope: 'Portal',
                AssigneeRecordID: null,
                ReporterEmail: 'member@morecheese.org',
                ResolvedAt: null,
                ClosedAt: null,
                __mj_CreatedAt: '2026-11-29T11:00:00Z',
            },
            {
                ID: 'ISS-OPEN-CRIT',
                IssueNumber: 'CHZ-012',
                Title: '### Cold-room sensor blackout in Bay 4',
                Severity: 'Critical',
                Priority: 'Critical',
                StatusID: '4A9D16B2-3CFC-4E4A-A94E-B1C0D0CBFA1D',
                Status: 'In Progress',
                AppScope: 'ColdChain',
                AssigneeRecordID: 'P-1',
                ReporterEmail: 'elena@morecheese.org',
                ResolvedAt: null,
                ClosedAt: null,
                __mj_CreatedAt: '2026-11-29T12:00:00Z',
            },
        ];

        const runViewSpy = vi
            .spyOn(RunView.prototype, 'RunView')
            .mockImplementation(async (params: RunViewParams) => {
                expect(params.EntityName).toBe(ISSUES_ENTITY_NAME);
                expect(params.ResultType).toBe('simple');
                expect(params.ExtraFilter).toBe('ClosedAt IS NULL');
                expect(params.Fields).toBeDefined();
                return CreateSimpleRunViewResult(rows);
            });

        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = CreateWidgetTestProvider();
        fixture.detectChanges();
        await vi.waitFor(() => expect(component.IsLoading).toBe(false));
        fixture.detectChanges();

        expect(runViewSpy).toHaveBeenCalledTimes(1);
        expect(component.TotalOpenCount).toBe(2);
        expect(component.CriticalCount).toBe(1);
        expect(component.VisibleIssues.map((i) => i.IssueNumber)).toEqual(['CHZ-012', 'CHZ-011']);

        const el = fixture.nativeElement as HTMLElement;
        expect(el.querySelector('mj-surface')).not.toBeNull();
        expect(el.querySelectorAll('mj-metric')).toHaveLength(3);
        expect(el.querySelectorAll('mj-row')).toHaveLength(2);
        expect(el.textContent).toContain('Cold-room sensor blackout in Bay 4');
        expect(el.textContent).not.toContain('Already closed thermal alarm');
        expect(el.textContent).not.toContain('Duplicate intake rejected');
        expect(el.textContent).not.toContain('###');
        expect(el.textContent).not.toContain('**');
    });

    it('renders empty state when no open issues exist or user lacks CanRead', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(CreateSimpleRunViewResult([]));

        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        fixture.componentInstance.Provider = CreateWidgetTestProvider({ canReadIssues: true });
        fixture.detectChanges();
        await vi.waitFor(() => expect(fixture.componentInstance.IsLoading).toBe(false));
        fixture.detectChanges();

        expect((fixture.nativeElement as HTMLElement).textContent).toContain(
            'No open issues in the queue.',
        );

        const deniedFixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        deniedFixture.componentInstance.Provider = CreateWidgetTestProvider({ canReadIssues: false });
        deniedFixture.detectChanges();
        await vi.waitFor(() => expect(deniedFixture.componentInstance.IsLoading).toBe(false));
        deniedFixture.detectChanges();

        expect((deniedFixture.nativeElement as HTMLElement).textContent).toContain(
            'No open issues in the queue.',
        );
    });

    it('renders accessible error state when RunView fails', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(
            CreateErrorRunViewResult('Issues repository unavailable'),
        );

        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        fixture.componentInstance.Provider = CreateWidgetTestProvider();
        fixture.detectChanges();
        await vi.waitFor(() => expect(fixture.componentInstance.IsLoading).toBe(false));
        fixture.detectChanges();

        const el = fixture.nativeElement as HTMLElement;
        expect(el.querySelector('[role="alert"]')).not.toBeNull();
        expect(el.textContent).toContain('Issues repository unavailable');
    });

    it('opens selected issue via NavigationService when hosted standalone and via onOpenRecord when WidgetHostProps provided', async () => {
        const issueRow: WidgetIssueRow = {
            ID: '22222222-2222-4222-8222-222222222222',
            IssueNumber: 'CHZ-042',
            Title: 'Milk tanker telemetry delay',
            Severity: 'High',
            Priority: 'High',
            StatusID: '6C38314F-970D-4965-9D9E-48D6BBF690A0',
            Status: 'Triaged',
            AppScope: 'Logistics',
            AssigneeRecordID: null,
            ReporterEmail: 'bianca@morecheese.org',
            ResolvedAt: null,
            ClosedAt: null,
            __mj_CreatedAt: '2026-11-29T10:00:00Z',
        };
        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(CreateSimpleRunViewResult([issueRow]));

        const navSpy = CreateNavigationServiceSpy();

        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
            providers: [{ provide: NavigationService, useValue: navSpy }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        fixture.componentInstance.Provider = CreateWidgetTestProvider();
        fixture.detectChanges();
        await vi.waitFor(() => expect(fixture.componentInstance.IsLoading).toBe(false));
        fixture.detectChanges();

        const rowEl = (fixture.nativeElement as HTMLElement).querySelector('mj-row') as HTMLElement;
        expect(rowEl).not.toBeNull();
        rowEl.click();

        expect(navSpy.OpenEntityRecord).toHaveBeenCalledTimes(1);
        expect(navSpy.OpenEntityRecord).toHaveBeenCalledWith(
            ISSUES_ENTITY_NAME,
            CompositeKey.FromID('22222222-2222-4222-8222-222222222222'),
        );

        const onOpenRecordSpy = vi.fn(async () => undefined);
        fixture.componentInstance.WidgetHostProps = CreateTestWidgetHostProps({
            surface: 'home',
            onOpenRecord: onOpenRecordSpy,
        });
        await vi.waitFor(() => expect(fixture.componentInstance.IsLoading).toBe(false));
        fixture.detectChanges();

        const homeRowEl = (fixture.nativeElement as HTMLElement).querySelector('mj-row') as HTMLElement;
        homeRowEl.click();
        expect(onOpenRecordSpy).toHaveBeenCalledWith({
            entityName: ISSUES_ENTITY_NAME,
            primaryKey: [{ fieldName: 'ID', value: '22222222-2222-4222-8222-222222222222' }],
            openMode: 'default',
        });
    });
});
