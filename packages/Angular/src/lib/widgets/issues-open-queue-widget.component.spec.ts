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
    BuildOpenQueueFilter,
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_WIDGET_METADATA,
    IssuesOpenQueueWidgetComponent,
    LoadIssuesOpenQueueWidget,
    SummarizeOpenIssuesQueue,
} from './issues-open-queue-widget.component';
import {
    ISSUES_ENTITY_NAME,
    type IssueWidgetRow,
    type IssuesWidgetHostProps,
} from './issues-widget-shared';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));

function ensureTestBedInitialized(): void {
    try {
        TestBed.initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
        // TestBed environment already initialized in this worker.
    }
}

function createMockProvider(options: { canReadIssues?: boolean; withUser?: boolean } = {}): IMetadataProvider {
    const canRead = options.canReadIssues ?? true;
    const withUser = options.withUser ?? true;
    const user = new UserInfo();
    user.ID = '00000000-0000-0000-0000-0000000000a1';
    user.Name = 'Maya Chen';
    user.Email = 'maya@cheese.org';

    const issuesEntity = new EntityInfo({
        ID: 'E-ISSUES',
        Name: ISSUES_ENTITY_NAME,
        SchemaName: '__mj_BizAppsIssues',
        BaseTable: 'Issue',
        BaseView: 'vwIssues',
    });
    Object.defineProperty(issuesEntity, 'GetUserPermisions', {
        value: () => ({ CanRead: canRead, CanCreate: false, CanUpdate: false, CanDelete: false }),
        configurable: true,
    });

    const provider = Object.create(Metadata.Provider ?? Object.prototype) as IMetadataProvider;
    Object.defineProperty(provider, 'CurrentUser', {
        value: withUser ? user : undefined,
        configurable: true,
    });
    Object.defineProperty(provider, 'Entities', {
        value: [issuesEntity],
        configurable: true,
    });
    Object.defineProperty(provider, 'EntityByName', {
        value: (name: string) => (name === ISSUES_ENTITY_NAME ? issuesEntity : undefined),
        configurable: true,
    });
    return provider;
}

function makeIssueRow(overrides: Partial<IssueWidgetRow> & { ID: string }): IssueWidgetRow {
    return {
        ID: overrides.ID,
        IssueNumber: overrides.IssueNumber ?? 'ISS-1042',
        Title: overrides.Title ?? 'Cheese grading API timeout on batch import',
        Description: overrides.Description ?? '### Details\n**Timeout** after 30s on batch payload.',
        Severity: overrides.Severity ?? 'High',
        Priority: overrides.Priority ?? 'High',
        StatusID: overrides.StatusID ?? 'status-triage',
        Status: overrides.Status ?? 'In Triage',
        IssueTypeID: overrides.IssueTypeID ?? 'type-bug',
        IssueType: overrides.IssueType ?? 'Bug',
        AppScope: overrides.AppScope ?? 'Explorer',
        ReporterEmail: overrides.ReporterEmail ?? 'reporter@cheese.org',
        AssigneeEntityID: overrides.AssigneeEntityID ?? null,
        AssigneeRecordID: overrides.AssigneeRecordID ?? null,
        ResolvedAt: overrides.ResolvedAt ?? null,
        ClosedAt: overrides.ClosedAt ?? null,
        __mj_CreatedAt: overrides.__mj_CreatedAt ?? '2026-11-29T10:00:00.000Z',
        __mj_UpdatedAt: overrides.__mj_UpdatedAt ?? '2026-11-29T10:30:00.000Z',
    };
}

function createHostProps(overrides: Partial<IssuesWidgetHostProps> = {}): IssuesWidgetHostProps {
    return {
        componentRole: 'widget',
        surface: 'dashboard',
        placementId: 'issues-open-queue-1',
        sizeClass: 'md',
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

describe('IssuesOpenQueueWidgetComponent', () => {
    const originalProvider = Metadata.Provider;

    beforeAll(() => {
        ensureTestBedInitialized();
    });

    beforeEach(() => {
        LoadIssuesOpenQueueWidget();
        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue();
    });

    afterEach(() => {
        Metadata.Provider = originalProvider;
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('AC-1: registers under BaseDashboardPart with required surfaces and fa-bug icon', () => {
        const reg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        );
        expect(reg).toBeDefined();
        expect(reg?.SubClass).toBe(IssuesOpenQueueWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const found = discovered.find(
            (w) => w.CompiledWidgetClassName === ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        );
        expect(found).toBeDefined();
        expect(found?.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(found?.Icon).toBe('fa-solid fa-bug');

        const meta = IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata;
        expect(meta).toBe(ISSUES_OPEN_QUEUE_WIDGET_METADATA);
        expect(meta.id).toBe('IssuesOpenQueueWidget');
        expect(meta.WidgetId).toBe('IssuesOpenQueueWidget');
        expect(meta.title).toBe('Issues Open Queue');
        expect(meta.Title).toBe('Issues Open Queue');
        expect(meta.description.length).toBeGreaterThan(10);
        expect(meta.category).toBe('Issues');
        expect(meta.icon).toBe('fa-solid fa-bug');
        expect(meta.Icon).toBe('fa-solid fa-bug');
        expect(meta.kind).toBe('compiled-angular');
        expect(meta.Kind).toBe('compiled-angular');
        expect(meta.classRegistrationKey).toBe('IssuesOpenQueueWidget');
        expect(meta.CompiledWidgetClassName).toBe('IssuesOpenQueueWidget');
        expect(meta.supportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
        expect(meta.defaultSpan).toEqual({ colSpan: 6, rowSpan: 2 });
        expect(meta.sourceApp).toBe('Issues');
        expect(meta.SettingsSchema?.properties?.['maxItems']).toBeDefined();
        expect(meta.SettingsSchema?.properties?.['severityFilter']).toBeDefined();
    });

    it('summarizes open queue ordered by severity and priority and excludes closed/terminal issues', () => {
        const terminalIds = new Set(['status-closed']);
        const rows: IssueWidgetRow[] = [
            makeIssueRow({ ID: 'low-1', IssueNumber: 'ISS-1', Severity: 'Low', Priority: 'Low' }),
            makeIssueRow({
                ID: 'closed-1',
                IssueNumber: 'ISS-2',
                Severity: 'Critical',
                ClosedAt: '2026-11-28T00:00:00.000Z',
            }),
            makeIssueRow({
                ID: 'terminal-1',
                IssueNumber: 'ISS-3',
                Severity: 'Critical',
                StatusID: 'status-closed',
            }),
            makeIssueRow({
                ID: 'crit-1',
                IssueNumber: 'ISS-4',
                Severity: 'Critical',
                Priority: 'Critical',
                Title: 'Production webhook outage',
            }),
            makeIssueRow({
                ID: 'high-1',
                IssueNumber: 'ISS-5',
                Severity: 'High',
                Priority: 'High',
            }),
        ];

        const summary = SummarizeOpenIssuesQueue(rows, {
            totalOpenCount: 12,
            criticalOpenCount: 1,
            maxItems: 2,
            terminalStatusIds: terminalIds,
        });

        expect(summary.TotalOpenCount).toBe(12);
        expect(summary.CriticalOpenCount).toBe(1);
        expect(summary.HighOpenCount).toBe(1);
        expect(summary.HasMore).toBe(true);
        expect(summary.HeaderTone).toBe('error');
        expect(summary.HeaderBadgeLabel).toBe('1 critical');
        expect(summary.VisibleItems.map((i) => i.ID)).toEqual(['crit-1', 'high-1']);
        expect(summary.VisibleItems[0].DescriptionExcerpt).not.toContain('###');
        expect(summary.VisibleItems[0].DescriptionExcerpt).not.toContain('**');
    });

    it('builds SQL-safe open queue ExtraFilter predicates', () => {
        const filter = BuildOpenQueueFilter({
            severityFilter: 'Critical',
            appScope: "Cheese'App",
        });
        expect(filter).toContain('ClosedAt IS NULL');
        expect(filter).toContain("Severity = 'Critical'");
        expect(filter).toContain("AppScope = 'Cheese''App'");
    });

    it('AC-3: renders MJ UI primitives (<mj-surface>, <mj-card>, <mj-row>, <mj-badge>, <mj-icon>) with queued issues', async () => {
        const provider = createMockProvider();
        Metadata.Provider = provider;

        const rows: IssueWidgetRow[] = [
            makeIssueRow({
                ID: 'issue-1',
                IssueNumber: 'ISS-201',
                Title: 'Vault sync latency spike',
                Severity: 'Critical',
                Priority: 'Critical',
                Status: 'Escalated',
            }),
            makeIssueRow({
                ID: 'issue-2',
                IssueNumber: 'ISS-202',
                Title: 'Export CSV escapes commas incorrectly',
                Severity: 'Medium',
                Priority: 'Medium',
                Status: 'New',
            }),
        ];

        const runViewsSpy = vi
            .spyOn(RunView.prototype, 'RunViews')
            .mockImplementation(async (params: RunViewParams[]) => {
                expect(params.length).toBe(3);
                expect(params[0]?.ResultType).toBe('simple');
                expect(Array.isArray(params[0]?.Fields)).toBe(true);
                expect(params[1]?.ResultType).toBe('count_only');
                expect(params[2]?.ResultType).toBe('count_only');
                return [simpleResult(rows, 2), simpleResult([], 2), simpleResult([], 1)];
            });

        const hostProps = createHostProps();
        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = provider;
        component.WidgetHostProps = hostProps;

        fixture.detectChanges();
        await component.loadContent();
        fixture.detectChanges();

        expect(runViewsSpy).toHaveBeenCalled();
        const root = fixture.nativeElement as HTMLElement;
        expect(root.querySelector('mj-card')).not.toBeNull();
        expect(root.querySelector('mj-surface')).not.toBeNull();
        expect(root.querySelectorAll('mj-row').length).toBe(2);
        expect(root.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(2);
        expect(root.querySelectorAll('mj-icon').length).toBeGreaterThanOrEqual(2);
        expect(root.textContent).toContain('Vault sync latency spike');
        expect(root.textContent).toContain('Critical');

        const firstRow = root.querySelector('mj-row.ioqw-issue-row') as HTMLElement | null;
        expect(firstRow).not.toBeNull();
        firstRow?.click();
        expect(hostProps.onOpenRecord).toHaveBeenCalledWith({
            entityName: ISSUES_ENTITY_NAME,
            primaryKey: [{ fieldName: 'ID', value: 'issue-1' }],
            openMode: 'default',
        });
    });

    it('handles the empty-queue edge case cleanly and renders empty-state primitives', async () => {
        const provider = createMockProvider();
        Metadata.Provider = provider;

        vi.spyOn(RunView.prototype, 'RunViews').mockResolvedValue([
            simpleResult([], 0),
            simpleResult([], 0),
            simpleResult([], 0),
        ]);

        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
            providers: [{ provide: NavigationService, useValue: { OpenEntityRecord: vi.fn() } }],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = provider;
        component.WidgetHostProps = createHostProps({ surface: 'desktop-widget' });

        fixture.detectChanges();
        await component.loadContent();
        fixture.detectChanges();

        expect(component.IsCompactSurface).toBe(true);
        expect(component.Summary.TotalOpenCount).toBe(0);
        expect(component.Summary.VisibleItems).toEqual([]);
        expect(component.Summary.HeaderTone).toBe('success');
        expect(component.Summary.HeaderBadgeLabel).toBe('Clear');

        const root = fixture.nativeElement as HTMLElement;
        expect(root.querySelector('mj-surface')).not.toBeNull();
        expect(root.querySelector('mj-card')).not.toBeNull();
        expect(root.querySelector('mj-row')).not.toBeNull();
        expect(root.querySelector('mj-icon')).not.toBeNull();
        expect(root.querySelector('mj-badge')).not.toBeNull();
        expect(root.textContent).toContain('No open issues match the current queue filter.');
    });

    it('fails closed when CanRead is false and avoids RunViews calls', async () => {
        const provider = createMockProvider({ canReadIssues: false });
        Metadata.Provider = provider;
        const runViewsSpy = vi.spyOn(RunView.prototype, 'RunViews');

        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = provider;
        await component.loadContent();

        expect(runViewsSpy).not.toHaveBeenCalled();
        expect(component.Summary.VisibleItems).toEqual([]);
    });

    it('persists severity filter changes via WidgetHostProps.onSaveUserSettings', async () => {
        const provider = createMockProvider();
        Metadata.Provider = provider;
        vi.spyOn(RunView.prototype, 'RunViews').mockResolvedValue([
            simpleResult([], 0),
            simpleResult([], 0),
            simpleResult([], 0),
        ]);

        const hostProps = createHostProps();
        await TestBed.configureTestingModule({
            imports: [IssuesOpenQueueWidgetComponent],
        }).compileComponents();

        const fixture = TestBed.createComponent(IssuesOpenQueueWidgetComponent);
        const component = fixture.componentInstance;
        component.Provider = provider;
        component.WidgetHostProps = hostProps;

        component.OnSelectSeverityFilter('High');
        expect(component.EffectiveSeverityFilter).toBe('High');
        expect(hostProps.onSaveUserSettings).toHaveBeenCalledWith({ severityFilter: 'High' });
    });

    it('enforces zero any/unknown, no .Get()/.Set(), no localStorage, and semantic --mj-* tokens', () => {
        const ts = readFileSync(resolve(CURRENT_DIR, 'issues-open-queue-widget.component.ts'), 'utf8');
        const html = readFileSync(
            resolve(CURRENT_DIR, 'issues-open-queue-widget.component.html'),
            'utf8',
        );
        const css = readFileSync(
            resolve(CURRENT_DIR, 'issues-open-queue-widget.component.css'),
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
