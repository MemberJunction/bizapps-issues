import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import {
    EntityInfo,
    Metadata,
    RunView,
    UserInfo,
    type IMetadataProvider,
    type RunViewParams,
    type RunViewResult,
} from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import { IssueEngineBase } from '@mj-biz-apps/issues-entities';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    BuildMyAssignedIssuesFilter,
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_MY_ASSIGNED_WIDGET_METADATA,
    IssuesMyAssignedWidgetComponent,
    LoadIssuesMyAssignedWidget,
    ResolveViewerAssigneeRecordIds,
    SummarizeMyAssignedIssues,
} from './issues-my-assigned-widget.component';
import {
    COMMON_PEOPLE_ENTITY_NAME,
    ISSUES_ENTITY_NAME,
    type IssueWidgetRow,
    type IssuesWidgetHostProps,
    type PersonLookupRow,
} from './issues-widget-shared';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));

function ensureTestBedInitialized(): void {
    try {
        TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
        // TestBed environment already initialized in this worker.
    }
}

function createMockProvider(
    options: { canReadIssues?: boolean; canReadPeople?: boolean; withUser?: boolean } = {},
): IMetadataProvider {
    const canReadIssues = options.canReadIssues ?? true;
    const canReadPeople = options.canReadPeople ?? true;
    const withUser = options.withUser ?? true;

    const user = new UserInfo();
    user.ID = '00000000-0000-0000-0000-0000000000b2';
    user.Name = 'Liam Moreau';
    user.Email = 'liam@cheese.org';

    const issuesEntity = new EntityInfo({
        ID: 'E-ISSUES',
        Name: ISSUES_ENTITY_NAME,
        SchemaName: '__mj_BizAppsIssues',
        BaseTable: 'Issue',
        BaseView: 'vwIssues',
    });
    Object.defineProperty(issuesEntity, 'GetUserPermisions', {
        value: () => ({ CanRead: canReadIssues, CanCreate: false, CanUpdate: false, CanDelete: false }),
        configurable: true,
    });

    const peopleEntity = new EntityInfo({
        ID: 'E-PEOPLE',
        Name: COMMON_PEOPLE_ENTITY_NAME,
        SchemaName: '__mj_BizAppsCommon',
        BaseTable: 'Person',
        BaseView: 'vwPeople',
    });
    Object.defineProperty(peopleEntity, 'GetUserPermisions', {
        value: () => ({ CanRead: canReadPeople, CanCreate: false, CanUpdate: false, CanDelete: false }),
        configurable: true,
    });

    const catalog = [issuesEntity, peopleEntity];
    const provider = Object.create(Metadata.Provider ?? Object.prototype) as IMetadataProvider;
    Object.defineProperty(provider, 'CurrentUser', {
        value: withUser ? user : undefined,
        configurable: true,
    });
    Object.defineProperty(provider, 'Entities', {
        value: catalog,
        configurable: true,
    });
    Object.defineProperty(provider, 'EntityByName', {
        value: (name: string) => catalog.find((e) => e.Name === name),
        configurable: true,
    });
    return provider;
}

function makeAssignedIssueRow(overrides: Partial<IssueWidgetRow> & { ID: string }): IssueWidgetRow {
    return {
        ID: overrides.ID,
        IssueNumber: overrides.IssueNumber ?? 'ISS-305',
        Title: overrides.Title ?? 'Verify cold-chain sensor calibration threshold',
        Description: overrides.Description ?? 'Assigned issue description.',
        Severity: overrides.Severity ?? 'High',
        Priority: overrides.Priority ?? 'High',
        StatusID: overrides.StatusID ?? 'status-in-progress',
        Status: overrides.Status ?? 'In Progress',
        IssueTypeID: overrides.IssueTypeID ?? 'type-incident',
        IssueType: overrides.IssueType ?? 'Incident',
        AppScope: overrides.AppScope ?? 'Issues',
        ReporterEmail: overrides.ReporterEmail ?? 'qa@cheese.org',
        AssigneeEntityID: overrides.AssigneeEntityID ?? 'E-PEOPLE',
        AssigneeRecordID: overrides.AssigneeRecordID ?? 'PERSON-LIAM',
        ResolvedAt: overrides.ResolvedAt ?? null,
        ClosedAt: overrides.ClosedAt ?? null,
        __mj_CreatedAt: overrides.__mj_CreatedAt ?? '2026-11-29T08:00:00.000Z',
        __mj_UpdatedAt: overrides.__mj_UpdatedAt ?? '2026-11-29T09:00:00.000Z',
    };
}

function createHostProps(overrides: Partial<IssuesWidgetHostProps> = {}): IssuesWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'dashboard',
        placementId: 'issues-my-assigned-1',
        sizeClass: 'sm',
        hostContext: {
            applicationName: 'Issues',
            isCompact: false,
        },
        userSettings: {},
        onOpenRecord: vi.fn(),
        onInvokeAction: vi.fn().mockResolvedValue({ success: true }),
        onNotify: vi.fn(),
        onSaveUserSettings: vi.fn(),
        ...overrides,
    };
}

function simpleResult<T>(results: T[], totalRowCount?: number): RunViewResult<T> {
    return {
        Success: true,
        Results: results,
        RowCount: results.length,
        TotalRowCount: totalRowCount ?? results.length,
        ExecutionTime: 1,
        ErrorMessage: '',
        UserViewRunID: '',
    };
}

describe('IssuesMyAssignedWidgetComponent', () => {
    const originalProvider = Metadata.Provider;

    beforeAll(() => {
        ensureTestBedInitialized();
    });

    beforeEach(() => {
        LoadIssuesMyAssignedWidget();
        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue();
    });

    afterEach(() => {
        Metadata.Provider = originalProvider;
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('AC-2: registers under BaseDashboardPart with mobile/tray surfaces and fa-list-check icon', () => {
        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(IssuesMyAssignedWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const found = discovered.find(
            (w) => w.CompiledWidgetClassName === ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        );
        expect(found).toBeDefined();
        expect(found?.SupportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);
        expect(found?.Icon).toBe('fa-solid fa-list-check');

        const meta = IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toBe(ISSUES_MY_ASSIGNED_WIDGET_METADATA);
        expect(meta.id).toBe('IssuesMyAssignedWidget');
        expect(meta.WidgetId).toBe('IssuesMyAssignedWidget');
        expect(meta.title).toBe('My Assigned Issues');
        expect(meta.Title).toBe('My Assigned Issues');
        expect(meta.description.length).toBeGreaterThan(10);
        expect(meta.category).toBe('Issues');
        expect(meta.icon).toBe('fa-solid fa-list-check');
        expect(meta.Icon).toBe('fa-solid fa-list-check');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.classRegistrationKey).toBe('IssuesMyAssignedWidget');
        expect(meta.CompiledWidgetClassName).toBe('IssuesMyAssignedWidget');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'mobile', 'tray']);
        expect(meta.defaultSpan).toEqual({ colSpan: 4, rowSpan: 2 });
        expect(meta.sourceApp).toBe('Issues');
        expect(meta.SettingsSchema?.properties?.['maxItems']).toBeDefined();
        expect(meta.SettingsSchema?.properties?.['includeResolved']).toBeDefined();
    });

    it('resolves both MJ User ID and linked Common People IDs and fails closed with no user', async () => {
        const noUserProvider = createMockProvider({ withUser: false });
        expect(await ResolveViewerAssigneeRecordIds(noUserProvider, undefined)).toEqual([]);

        const provider = createMockProvider();
        const peopleRows: PersonLookupRow[] = [
            {
                ID: 'PERSON-LIAM-1',
                LinkedUserID: provider.CurrentUser?.ID ?? null,
                Email: 'liam@cheese.org',
            },
        ];
        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(simpleResult(peopleRows));

        const ids = await ResolveViewerAssigneeRecordIds(provider, provider.CurrentUser);
        expect(ids).toEqual(['00000000-0000-0000-0000-0000000000b2', 'PERSON-LIAM-1']);
    });

    it('builds scoped filter predicates and excludes resolved issues unless includeResolved is enabled', () => {
        expect(BuildMyAssignedIssuesFilter({ assigneeRecordIds: [] })).toBeNull();

        const resolvedIds = new Set(['status-resolved']);
        const filterDefault = BuildMyAssignedIssuesFilter({
            assigneeRecordIds: ['PERSON-1'],
            resolvedStatusIds: resolvedIds,
            includeResolved: false,
        });
        expect(filterDefault).toContain("AssigneeRecordID IN ('PERSON-1')");
        expect(filterDefault).toContain('ResolvedAt IS NULL');
        expect(filterDefault).toContain("StatusID NOT IN ('status-resolved')");

        const rows: IssueWidgetRow[] = [
            makeAssignedIssueRow({ ID: 'open-high', Severity: 'High' }),
            makeAssignedIssueRow({
                ID: 'resolved-1',
                StatusID: 'status-resolved',
                ResolvedAt: '2026-11-29T09:00:00.000Z',
            }),
        ];

        const defaultSummary = SummarizeMyAssignedIssues(rows, {
            resolvedStatusIds: resolvedIds,
            includeResolved: false,
        });
        expect(defaultSummary.VisibleItems.map((i) => i.ID)).toEqual(['open-high']);
        expect(defaultSummary.StatusTone).toBe('warning');
        expect(defaultSummary.StatusLabel).toBe('1 urgent');

        const withResolvedSummary = SummarizeMyAssignedIssues(rows, {
            resolvedStatusIds: resolvedIds,
            includeResolved: true,
        });
        expect(withResolvedSummary.VisibleItems.map((i) => i.ID)).toEqual([
            'open-high',
            'resolved-1',
        ]);
    });

    it('AC-3: renders MJ UI primitives (<mj-surface>, <mj-card>, <mj-row>, <mj-badge>, <mj-icon>) on tray/mobile surfaces', async () => {
        const provider = createMockProvider();
        Metadata.Provider = provider;

        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(
            simpleResult<PersonLookupRow>([
                {
                    ID: 'PERSON-LIAM',
                    LinkedUserID: provider.CurrentUser?.ID ?? null,
                    Email: 'liam@cheese.org',
                },
            ]),
        );

        const assignedRows: IssueWidgetRow[] = [
            makeAssignedIssueRow({
                ID: 'assigned-1',
                IssueNumber: 'ISS-410',
                Title: 'Audit dairy pasteurization log timestamps',
                Severity: 'Critical',
                Priority: 'Critical',
            }),
        ];

        const runViewsSpy = vi
            .spyOn(RunView.prototype, 'RunViews')
            .mockImplementation(async (params: RunViewParams[]) => {
                expect(params.length).toBe(2);
                expect(params[0]?.ResultType).toBe('simple');
                expect(params[0]?.ExtraFilter).toContain('PERSON-LIAM');
                expect(params[1]?.ResultType).toBe('count_only');
                return [simpleResult(assignedRows, 1), simpleResult([], 1)];
            });

        const hostProps = createHostProps({ surface: 'tray' });
        await TestBed.configureTestingModule({
            imports: [IssuesMyAssignedWidgetComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesMyAssignedWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = provider;
        component.WidgetHostProps = hostProps;

        fixture.detectChanges();
        await component.loadContent();
        fixture.detectChanges();

        expect(runViewsSpy).toHaveBeenCalled();
        expect(component.IsCompactSurface).toBe(true);
        const root = fixture.nativeElement as HTMLElement;
        expect(root.querySelector('mj-card')).not.toBeNull();
        expect(root.querySelector('mj-surface')).not.toBeNull();
        expect(root.querySelectorAll('mj-row').length).toBe(1);
        expect(root.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(2);
        expect(root.querySelectorAll('mj-icon').length).toBeGreaterThanOrEqual(1);
        expect(root.textContent).toContain('Audit dairy pasteurization log timestamps');

        const rowEl = root.querySelector('mj-row.imaw-issue-row') as HTMLElement | null;
        rowEl?.click();
        expect(hostProps.onOpenRecord).toHaveBeenCalledWith({
            entityName: ISSUES_ENTITY_NAME,
            primaryKey: [{ fieldName: 'ID', value: 'assigned-1' }],
            openMode: 'default',
        });

        component.OnToggleIncludeResolved();
        expect(component.EffectiveIncludeResolved).toBe(true);
        expect(hostProps.onSaveUserSettings).toHaveBeenCalledWith({ includeResolved: true });
    });

    it('handles the empty-list edge case cleanly including mobile surface and unauthenticated fallback', async () => {
        const provider = createMockProvider();
        Metadata.Provider = provider;

        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(simpleResult<PersonLookupRow>([]));
        vi.spyOn(RunView.prototype, 'RunViews').mockResolvedValue([
            simpleResult([], 0),
            simpleResult([], 0),
        ]);

        await TestBed.configureTestingModule({
            imports: [IssuesMyAssignedWidgetComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesMyAssignedWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = provider;
        component.WidgetHostProps = {
            ...createHostProps(),
            surface: 'mobile' as IssuesWidgetHostProps['surface'],
        };

        fixture.detectChanges();
        await component.loadContent();
        fixture.detectChanges();

        expect(component.IsCompactSurface).toBe(true);
        expect(component.Summary.TotalAssignedCount).toBe(0);
        expect(component.Summary.VisibleItems).toEqual([]);
        expect(component.Summary.StatusTone).toBe('success');
        expect(component.Summary.StatusLabel).toBe('Clear');

        const root = fixture.nativeElement as HTMLElement;
        expect(root.querySelector('mj-surface')).not.toBeNull();
        expect(root.querySelector('mj-card')).not.toBeNull();
        expect(root.querySelector('mj-row')).not.toBeNull();
        expect(root.querySelector('mj-icon')).not.toBeNull();
        expect(root.querySelector('mj-badge')).not.toBeNull();
        expect(root.textContent).toContain('No open issues are currently assigned to you.');
    });

    it('enforces zero any/unknown, no .Get()/.Set(), no localStorage, and semantic --mj-* tokens', () => {
        const ts = readFileSync(resolve(CURRENT_DIR, 'issues-my-assigned-widget.component.ts'), 'utf8');
        const html = readFileSync(
            resolve(CURRENT_DIR, 'issues-my-assigned-widget.component.html'),
            'utf8',
        );
        const css = readFileSync(
            resolve(CURRENT_DIR, 'issues-my-assigned-widget.component.css'),
            'utf8',
        );

        expect(ts).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(ts).not.toMatch(/\bunknown\b/);
        expect(ts).not.toMatch(/\.\s*(Get|Set)\s*\(/);
        expect(ts).not.toMatch(/\blocalStorage\b|\bsessionStorage\b|\bwindow\.print\b/);
        expect(html).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/);
        expect(css).toContain('var(--mj-');
        expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/);
    });
});
