import '@angular/compiler';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { EntityInfo, UserInfo, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { GraphQLDataProvider } from '@memberjunction/graphql-dataprovider';
import { WIDGET_SURFACES, type WidgetHostProps } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import { IssueEngineBase } from '@mj-biz-apps/issues-entities';
import {
  AreSupportedSurfacesCanonical,
  BuildQuickReportWidgetDiscoveryMetadata,
  BuildRecentActivityWidgetDiscoveryMetadata,
  BuildSlaHealthWidgetDiscoveryMetadata,
  BuildStatusBreakdownWidgetDiscoveryMetadata,
  ClassifyIssueSlaState,
  ComputeRecentActivitySummary,
  ComputeSlaHealthSummary,
  ComputeStatusBreakdownSummary,
  FormatActivitySnippet,
  ISSUES_MY_ASSIGNED_WIDGET_CLASS,
  ISSUES_OPEN_QUEUE_WIDGET_CLASS,
  ISSUES_QUICK_REPORT_WIDGET_CLASS,
  ISSUES_RECENT_ACTIVITY_WIDGET_CLASS,
  ISSUES_SLA_HEALTH_WIDGET_CLASS,
  ISSUES_SOURCE_APP,
  ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS,
  IsValidUuid,
  LoadIssuesWidgets,
  LoadQuickReportOptions,
  LoadRecentActivityWidgetData,
  LoadScopedSlaHealthWidgetData,
  LoadScopedStatusBreakdownWidgetData,
  LoadSlaHealthWidgetData,
  LoadStatusBreakdownWidgetData,
  QUICK_REPORT_LOG_OPERATION,
  QUICK_REPORT_SUPPORTED_SURFACES,
  RECENT_ACTIVITY_LOG_OPERATION,
  RECENT_ACTIVITY_SUPPORTED_SURFACES,
  ResolveCommentSourceLabel,
  ResolveCommentSourceTone,
  ResolveQuickReportDefaultPriority,
  ResolveWidgetAppScope,
  SLA_HEALTH_LOG_OPERATION,
  SLA_HEALTH_SUPPORTED_SURFACES,
  STATUS_BREAKDOWN_LOG_OPERATION,
  STATUS_BREAKDOWN_SUPPORTED_SURFACES,
  SubmitQuickReportIssue,
  ValidateQuickReportDraft,
  type IssueActivityWidgetRow,
  type IssueSlaWidgetRow,
  type IssueStatusBreakdownRow,
  type IssuesWidgetMetadataContext,
  type QuickReportIssueRecord,
  type TypedWidgetRunViewRunner,
} from './index';
import { IssuesQuickReportWidgetComponent } from './issues-quick-report-widget.component';
import { IssuesRecentActivityWidgetComponent } from './issues-recent-activity-widget.component';
import { IssuesSlaHealthWidgetComponent } from './issues-sla-health-widget.component';
import { IssuesStatusBreakdownWidgetComponent } from './issues-status-breakdown-widget.component';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ANGULAR_PKG_ROOT = resolve(__dirname, '../../..');
const REPO_ROOT = resolve(ANGULAR_PKG_ROOT, '../..');

const VALID_USER_ID = '11111111-1111-4111-8111-111111111111';
const VALID_ORG_ID = '33333333-3333-4333-8333-333333333333';
const STATUS_NEW_ID = '44444444-4444-4444-8444-444444444444';
const TYPE_BUG_ID = '55555555-5555-4555-8555-555555555555';
const TYPE_FEAT_ID = '66666666-6666-4666-8666-666666666666';
const ISSUE_ID_1 = '77777777-7777-4777-8777-777777777771';
const ISSUE_ID_2 = '77777777-7777-4777-8777-777777777772';
const ISSUE_ID_3 = '77777777-7777-4777-8777-777777777773';
const ISSUE_ID_4 = '77777777-7777-4777-8777-777777777774';

const FIXED_NOW_MS = Date.parse('2026-12-18T12:00:00.000Z');

function makeProvider(
  user: Pick<UserInfo, 'ID' | 'Email'> | null,
  knownEntities: readonly string[] = [
    'MJ_BizApps_Issues: Issues',
    'MJ_BizApps_Issues: Issue Comments',
  ],
): IssuesWidgetMetadataContext {
  const entitySet = new Set(knownEntities);
  return {
    CurrentUser: user,
    EntityByName: (name: string): EntityInfo | undefined =>
      entitySet.has(name) ? new EntityInfo({ Name: name }) : undefined,
  };
}

class TestMetadataProvider extends GraphQLDataProvider {
  private readonly _user: UserInfo | null;
  private readonly _entitySet: Set<string>;

  constructor(
    user: Pick<UserInfo, 'ID' | 'Email'> | null,
    knownEntities: readonly string[] = [
      'MJ_BizApps_Issues: Issues',
      'MJ_BizApps_Issues: Issue Comments',
    ],
  ) {
    super(true);
    this._user = user ? new UserInfo(undefined, { ID: user.ID, Email: user.Email }) : null;
    this._entitySet = new Set(knownEntities);
  }

  public override get CurrentUser(): UserInfo {
    return this._user ?? super.CurrentUser;
  }

  public override EntityByName(entityName: string): EntityInfo | undefined {
    return this._entitySet.has(entityName) ? new EntityInfo({ Name: entityName }) : undefined;
  }
}

function createRunnerStub<TRow>(
  handler: (params: RunViewParams) => Promise<RunViewResult<TRow>>,
): { runner: TypedWidgetRunViewRunner<TRow>; calls: RunViewParams[] } {
  const calls: RunViewParams[] = [];
  return {
    calls,
    runner: {
      RunView: async (params: RunViewParams): Promise<RunViewResult<TRow>> => {
        calls.push(params);
        return handler(params);
      },
    },
  };
}

function makeSlaRow(overrides: Partial<IssueSlaWidgetRow> & { ID: string }): IssueSlaWidgetRow {
  return {
    IssueNumber: 'ISS-100',
    Title: 'Sample SLA issue',
    Severity: 'Medium',
    Priority: 'Medium',
    StatusID: STATUS_NEW_ID,
    Status: 'New',
    AssigneeRecordID: null,
    HasAssignee: 0,
    AppScope: 'Explorer',
    __mj_CreatedAt: '2026-12-18T08:00:00.000Z',
    FirstResponseDueAt: null,
    FirstRespondedAt: null,
    ResolutionDueAt: null,
    ResolvedAt: null,
    ClosedAt: null,
    ...overrides,
  };
}

function makeBreakdownRow(
  overrides: Partial<IssueStatusBreakdownRow> & { ID: string },
): IssueStatusBreakdownRow {
  return {
    Severity: 'Medium',
    Priority: 'Medium',
    StatusID: STATUS_NEW_ID,
    Status: 'New',
    AssigneeRecordID: null,
    HasAssignee: 0,
    ResolvedAt: null,
    ClosedAt: null,
    ...overrides,
  };
}

function makeActivityRow(
  overrides: Partial<IssueActivityWidgetRow> & { ID: string },
): IssueActivityWidgetRow {
  return {
    IssueID: ISSUE_ID_1,
    Issue: 'ISS-100',
    Body: 'Investigating root cause now.',
    AuthorPerson: 'Jordan Lee',
    AuthorEmail: 'jordan@example.org',
    Source: 'internal',
    __mj_CreatedAt: '2026-12-18T11:30:00.000Z',
    ...overrides,
  };
}

interface ApplicationMetadataEntry {
  relatedEntities?: {
    'MJ: Components'?: Array<{
      primaryKey?: { ID?: string };
      fields?: {
        Name?: string;
        DriverClass?: string;
        Type?: string;
        Status?: string;
        ApprovalStatus?: string;
        ExecutionMode?: string;
        Icon?: string;
        SupportedSurfaces?: string;
        Specification?: {
          driverClass?: string;
          type?: string;
          supportedSurfaces?: string[];
        };
      };
    }>;
  };
}

describe('Extended Issues Widgets — Registration, Discovery & Metadata Parity', () => {
  it('registers all six widgets in ClassFactory and discovers them via DiscoverCompiledWidgets', () => {
    LoadIssuesWidgets();

    const expected: Array<{ key: string; cls: object }> = [
      { key: ISSUES_SLA_HEALTH_WIDGET_CLASS, cls: IssuesSlaHealthWidgetComponent },
      { key: ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS, cls: IssuesStatusBreakdownWidgetComponent },
      { key: ISSUES_RECENT_ACTIVITY_WIDGET_CLASS, cls: IssuesRecentActivityWidgetComponent },
      { key: ISSUES_QUICK_REPORT_WIDGET_CLASS, cls: IssuesQuickReportWidgetComponent },
    ];

    const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
    for (const entry of expected) {
      const reg = MJGlobal.Instance.ClassFactory.GetRegistration(BaseDashboardPart, entry.key);
      expect(reg).toBeDefined();
      expect(reg?.SubClass).toBe(entry.cls);
      expect(discovered.some((d) => d.CompiledWidgetClassName === entry.key)).toBe(true);
    }
  });

  it('keeps all new widgets standalone and out of IssuesModule', () => {
    const issuesModule = readFileSync(join(ANGULAR_PKG_ROOT, 'src/lib/issues.module.ts'), 'utf8');
    const widgetFiles = [
      'issues-sla-health-widget.component.ts',
      'issues-status-breakdown-widget.component.ts',
      'issues-recent-activity-widget.component.ts',
      'issues-quick-report-widget.component.ts',
    ];

    for (const file of widgetFiles) {
      const source = readFileSync(join(__dirname, file), 'utf8');
      expect(source).toContain('standalone: true');
      expect(source).not.toContain('@memberjunction/ng-ui-components');
    }

    expect(issuesModule).not.toContain('IssuesSlaHealthWidgetComponent');
    expect(issuesModule).not.toContain('IssuesStatusBreakdownWidgetComponent');
    expect(issuesModule).not.toContain('IssuesRecentActivityWidgetComponent');
    expect(issuesModule).not.toContain('IssuesQuickReportWidgetComponent');
  });

  it('exposes canonical WidgetDiscoveryMetadata matching metadata/applications/.issues-application.json', () => {
    const metas = [
      {
        meta: BuildSlaHealthWidgetDiscoveryMetadata(),
        clsMeta: IssuesSlaHealthWidgetComponent.WidgetDiscoveryMetadata,
        key: ISSUES_SLA_HEALTH_WIDGET_CLASS,
        surfaces: SLA_HEALTH_SUPPORTED_SURFACES,
      },
      {
        meta: BuildStatusBreakdownWidgetDiscoveryMetadata(),
        clsMeta: IssuesStatusBreakdownWidgetComponent.WidgetDiscoveryMetadata,
        key: ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS,
        surfaces: STATUS_BREAKDOWN_SUPPORTED_SURFACES,
      },
      {
        meta: BuildRecentActivityWidgetDiscoveryMetadata(),
        clsMeta: IssuesRecentActivityWidgetComponent.WidgetDiscoveryMetadata,
        key: ISSUES_RECENT_ACTIVITY_WIDGET_CLASS,
        surfaces: RECENT_ACTIVITY_SUPPORTED_SURFACES,
      },
      {
        meta: BuildQuickReportWidgetDiscoveryMetadata(),
        clsMeta: IssuesQuickReportWidgetComponent.WidgetDiscoveryMetadata,
        key: ISSUES_QUICK_REPORT_WIDGET_CLASS,
        surfaces: QUICK_REPORT_SUPPORTED_SURFACES,
      },
    ];

    const appMetadataPath = join(REPO_ROOT, 'metadata/applications/.issues-application.json');
    const parsed = JSON.parse(readFileSync(appMetadataPath, 'utf8')) as ApplicationMetadataEntry[];
    const components = parsed[0]?.relatedEntities?.['MJ: Components'] ?? [];

    expect(components.length).toBe(6);

    const seenIds = new Set<string>();
    for (const comp of components) {
      const id = comp.primaryKey?.ID ?? '';
      expect(IsValidUuid(id)).toBe(true);
      expect(seenIds.has(id.toUpperCase())).toBe(false);
      seenIds.add(id.toUpperCase());
      expect(comp.fields?.Type).toBe('Widget');
      expect(comp.fields?.Status).toBe('Published');
      expect(comp.fields?.ApprovalStatus).toBe('Approved');
      expect(comp.fields?.ExecutionMode).toBe('Compiled');
      expect(comp.fields?.DriverClass).toBe(comp.fields?.Name);
      expect(comp.fields?.Specification?.driverClass).toBe(comp.fields?.DriverClass);
      expect(comp.fields?.Specification?.type).toBe('widget');
      expect(comp.fields?.SupportedSurfaces).toBe(
        (comp.fields?.Specification?.supportedSurfaces ?? []).join(','),
      );
    }

    const expectedKeys = [
      ISSUES_OPEN_QUEUE_WIDGET_CLASS,
      ISSUES_MY_ASSIGNED_WIDGET_CLASS,
      ISSUES_SLA_HEALTH_WIDGET_CLASS,
      ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS,
      ISSUES_RECENT_ACTIVITY_WIDGET_CLASS,
      ISSUES_QUICK_REPORT_WIDGET_CLASS,
    ];
    expect(components.map((c) => c.fields?.Name)).toEqual(expectedKeys);

    for (const entry of metas) {
      expect(entry.clsMeta).toEqual(entry.meta);
      expect(entry.meta.WidgetId).toBe(entry.key);
      expect(entry.meta.Namespace).toBe(ISSUES_SOURCE_APP);
      expect(entry.meta.Kind).toBe('compiled-angular');
      expect(AreSupportedSurfacesCanonical(entry.meta.SupportedSurfaces)).toBe(true);
      expect(entry.meta.SupportedSurfaces).toEqual(entry.surfaces);
      for (const surface of entry.meta.SupportedSurfaces) {
        expect(WIDGET_SURFACES).toContain(surface);
      }

      const comp = components.find((c) => c.fields?.Name === entry.key);
      expect(comp).toBeDefined();
      expect(comp?.fields?.Icon).toBe(entry.meta.Icon);
      expect(comp?.fields?.SupportedSurfaces).toBe(entry.surfaces.join(','));
    }
  });
});

describe('Extended Issues Widgets — SLA, Status Breakdown, Activity & Quick Report Helpers', () => {
  it('classifies SLA states and ranks breached/due-soon open issues accurately', () => {
    const breachedRow = makeSlaRow({
      ID: ISSUE_ID_1,
      IssueNumber: 'ISS-1',
      Title: 'Past first response SLA',
      Priority: 'High',
      FirstResponseDueAt: '2026-12-18T11:00:00.000Z',
    });
    const dueSoonRow = makeSlaRow({
      ID: ISSUE_ID_2,
      IssueNumber: 'ISS-2',
      Title: 'Resolution due soon',
      Priority: 'Critical',
      FirstRespondedAt: '2026-12-18T09:00:00.000Z',
      ResolutionDueAt: '2026-12-18T14:00:00.000Z',
      Status: 'In Progress',
      AssigneeRecordID: VALID_USER_ID,
      HasAssignee: 1,
    });
    const onTrackRow = makeSlaRow({
      ID: ISSUE_ID_3,
      IssueNumber: 'ISS-3',
      Title: 'Comfortable SLA window',
      ResolutionDueAt: '2026-12-20T12:00:00.000Z',
      Status: 'Triaged',
      AssigneeRecordID: VALID_USER_ID,
      HasAssignee: 1,
    });
    const completedRow = makeSlaRow({
      ID: ISSUE_ID_4,
      IssueNumber: 'ISS-4',
      Title: 'Already resolved',
      ResolutionDueAt: '2026-12-17T12:00:00.000Z',
      ResolvedAt: '2026-12-18T09:00:00.000Z',
      Status: 'Resolved',
    });

    expect(ClassifyIssueSlaState(breachedRow, FIXED_NOW_MS)).toBe('breached');
    expect(ClassifyIssueSlaState(dueSoonRow, FIXED_NOW_MS)).toBe('due-soon');
    expect(ClassifyIssueSlaState(onTrackRow, FIXED_NOW_MS)).toBe('on-track');
    expect(ClassifyIssueSlaState(completedRow, FIXED_NOW_MS)).toBe('completed');
    expect(ClassifyIssueSlaState(makeSlaRow({ ID: ISSUE_ID_1 }), FIXED_NOW_MS)).toBe('no-sla');

    const summary = ComputeSlaHealthSummary(
      [onTrackRow, completedRow, dueSoonRow, breachedRow],
      3,
      FIXED_NOW_MS,
    );
    expect(summary.Counts).toEqual({
      AtRisk: 2,
      Breached: 1,
      DueSoon: 1,
      OnTrack: 1,
      TrackedOpen: 3,
      Untriaged: 1,
      Unassigned: 1,
      OnTrackPercent: 67,
    });
    expect(summary.TopRows.map((r) => r.IssueNumber)).toEqual(['ISS-1', 'ISS-2', 'ISS-3']);
    expect(summary.TopRows[0]?.SlaTone).toBe('error');
    expect(summary.TopRows[1]?.SlaTone).toBe('warning');
    expect(summary.TopRows[2]?.SlaTone).toBe('success');

    const noSlaSummary = ComputeSlaHealthSummary([makeSlaRow({ ID: ISSUE_ID_1 })], 5, FIXED_NOW_MS);
    expect(noSlaSummary.Counts.OnTrackPercent).toBeNull();
  });

  it('computes status breakdown segments respecting OrderedStatuses and extra statuses', () => {
    const rows: IssueStatusBreakdownRow[] = [
      makeBreakdownRow({ ID: ISSUE_ID_1, Status: 'New', Severity: 'Critical' }),
      makeBreakdownRow({ ID: ISSUE_ID_2, Status: 'New', Severity: 'High' }),
      makeBreakdownRow({ ID: ISSUE_ID_3, Status: 'In Progress' }),
      makeBreakdownRow({ ID: ISSUE_ID_4, Status: 'Resolved', ResolvedAt: '2026-12-18T10:00:00.000Z' }),
      makeBreakdownRow({ ID: '88888888-8888-4888-8888-888888888888', Status: 'Escalated' }),
    ];

    const summary = ComputeStatusBreakdownSummary(rows, [
      { Name: 'New', Sequence: 10, IsResolved: false, IsTerminal: false },
      { Name: 'In Progress', Sequence: 20, IsResolved: false, IsTerminal: false },
      { Name: 'Resolved', Sequence: 30, IsResolved: true, IsTerminal: false },
      { Name: 'Closed', Sequence: 40, IsResolved: false, IsTerminal: true },
    ]);

    expect(summary.Counts).toEqual({
      Total: 5,
      Active: 4,
      Resolved: 1,
      Closed: 0,
      Critical: 1,
      High: 1,
    });
    expect(summary.Segments.map((s) => ({ label: s.Label, count: s.Count, percent: s.Percent }))).toEqual([
      { label: 'New', count: 2, percent: 40 },
      { label: 'In Progress', count: 1, percent: 20 },
      { label: 'Resolved', count: 1, percent: 20 },
      { label: 'Escalated', count: 1, percent: 20 },
    ]);
  });

  it('computes recent activity summary, source labels/tones, and snippet truncation', () => {
    expect(ResolveCommentSourceTone('inbound')).toBe('warning');
    expect(ResolveCommentSourceTone('outbound')).toBe('info');
    expect(ResolveCommentSourceTone('internal')).toBe('neutral');
    expect(ResolveCommentSourceLabel('inbound')).toBe('Inbound');
    expect(ResolveCommentSourceLabel('outbound')).toBe('Outbound');
    expect(ResolveCommentSourceLabel('internal')).toBe('Internal');
    expect(FormatActivitySnippet('   ')).toBe('Comment posted');
    expect(FormatActivitySnippet('Hello   world\nfrom   support')).toBe('Hello world from support');
    expect(FormatActivitySnippet('A'.repeat(25), 10).endsWith('…')).toBe(true);

    const summary = ComputeRecentActivitySummary(
      [
        makeActivityRow({ ID: ISSUE_ID_1, Source: 'internal', __mj_CreatedAt: '2026-12-18T10:00:00.000Z' }),
        makeActivityRow({
          ID: ISSUE_ID_2,
          Source: 'inbound',
          AuthorPerson: null,
          AuthorEmail: 'customer@example.org',
          __mj_CreatedAt: '2026-12-18T12:00:00.000Z',
        }),
        makeActivityRow({ ID: ISSUE_ID_3, Source: 'outbound', __mj_CreatedAt: '2026-12-18T11:00:00.000Z' }),
      ],
      2,
    );

    expect(summary.Counts).toEqual({ Total: 3, Inbound: 1, Outbound: 1, Internal: 1 });
    expect(summary.TopRows.map((r) => r.Source)).toEqual(['inbound', 'outbound']);
    expect(summary.TopRows[0]?.AuthorLabel).toBe('customer@example.org');
  });

  it('validates Quick Report drafts, resolves appScope, and defaults priority from IssueType', () => {
    const hostProps: WidgetHostProps = {
      componentRole: 'widget',
      surface: 'home',
      placementId: 'placement-1',
      sizeClass: 'sm',
      hostContext: { userId: VALID_USER_ID, organizationId: VALID_ORG_ID },
      userSettings: { appScope: ' Support ' },
      onOpenRecord: () => undefined,
      onInvokeAction: async () => ({ success: true }),
      onNotify: () => undefined,
      onSaveUserSettings: () => undefined,
    };
    expect(
      ResolveWidgetAppScope(
        hostProps,
        { type: 'widget', props: { appScope: 'Explorer' } },
        'Global',
      ),
    ).toBe('Support');
    expect(
      ResolveWidgetAppScope(null, { type: 'widget', props: { appScope: 'Explorer' } }, 'Global'),
    ).toBe('Explorer');
    expect(ResolveWidgetAppScope(null, null, 'Global')).toBe('Global');
    expect(ResolveWidgetAppScope(null, null, '   ')).toBeNull();

    expect(
      ValidateQuickReportDraft({
        Title: '  ',
        Description: '',
        IssueTypeID: TYPE_BUG_ID,
        DefaultStatusID: STATUS_NEW_ID,
        Severity: 'Medium',
        AppScope: null,
      }).Valid,
    ).toBe(false);
    expect(
      ValidateQuickReportDraft({
        Title: 'Broken button',
        Description: '',
        IssueTypeID: null,
        DefaultStatusID: STATUS_NEW_ID,
        Severity: 'Medium',
        AppScope: null,
      }).Valid,
    ).toBe(false);
    expect(
      ValidateQuickReportDraft({
        Title: 'Broken button',
        Description: '',
        IssueTypeID: TYPE_BUG_ID,
        DefaultStatusID: null,
        Severity: 'Medium',
        AppScope: null,
      }).Valid,
    ).toBe(false);
    expect(
      ValidateQuickReportDraft({
        Title: 'Broken button',
        Description: 'Details',
        IssueTypeID: TYPE_BUG_ID,
        DefaultStatusID: STATUS_NEW_ID,
        Severity: 'High',
        AppScope: 'Explorer',
      }),
    ).toEqual({ Valid: true, Reason: null });

    expect(
      ResolveQuickReportDefaultPriority(
        [
          { ID: TYPE_BUG_ID, DefaultPriority: 'High' },
          { ID: TYPE_FEAT_ID, DefaultPriority: 'Low' },
        ],
        TYPE_BUG_ID,
      ),
    ).toBe('High');
    expect(ResolveQuickReportDefaultPriority([], TYPE_BUG_ID)).toBe('Medium');
  });
});

describe('Extended Issues Widgets — Fail-Closed Loaders & Error Logging', () => {
  it('short-circuits all extended loaders and IssueEngineBase.Config when scope is denied', async () => {
    const configSpy = vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(undefined);
    const slaStub = createRunnerStub<IssueSlaWidgetRow>(async () => ({
      Success: true,
      Results: [],
      RowCount: 0,
      ExecutionTime: 1,
      ErrorMessage: '',
    }));
    const breakdownStub = createRunnerStub<IssueStatusBreakdownRow>(async () => ({
      Success: true,
      Results: [],
      RowCount: 0,
      ExecutionTime: 1,
      ErrorMessage: '',
    }));
    const activityStub = createRunnerStub<IssueActivityWidgetRow>(async () => ({
      Success: true,
      Results: [],
      RowCount: 0,
      ExecutionTime: 1,
      ErrorMessage: '',
    }));
    const createEntitySpy = vi.fn<() => Promise<QuickReportIssueRecord>>();

    try {
      const deniedProvider = new TestMetadataProvider(null);
      expect(
        (await LoadSlaHealthWidgetData({ Provider: deniedProvider, RunViewRunner: slaStub.runner })).Denied,
      ).toBe(true);
      expect(
        (await LoadScopedSlaHealthWidgetData({ Provider: deniedProvider, RunViewRunner: slaStub.runner }))
          .Denied,
      ).toBe(true);
      expect(
        (
          await LoadStatusBreakdownWidgetData({
            Provider: deniedProvider,
            RunViewRunner: breakdownStub.runner,
          })
        ).Denied,
      ).toBe(true);
      expect(
        (
          await LoadScopedStatusBreakdownWidgetData({
            Provider: deniedProvider,
            RunViewRunner: breakdownStub.runner,
          })
        ).Denied,
      ).toBe(true);
      expect(
        (
          await LoadRecentActivityWidgetData({
            Provider: deniedProvider,
            RunViewRunner: activityStub.runner,
          })
        ).Denied,
      ).toBe(true);
      expect((await LoadQuickReportOptions(deniedProvider)).Denied).toBe(true);
      expect(
        (
          await SubmitQuickReportIssue({
            Provider: deniedProvider,
            Draft: {
              Title: 'Test',
              Description: '',
              IssueTypeID: TYPE_BUG_ID,
              DefaultStatusID: STATUS_NEW_ID,
              Severity: 'Medium',
              AppScope: null,
            },
            IssueTypes: [],
            CreateIssueEntity: createEntitySpy,
          })
        ).Denied,
      ).toBe(true);

      expect(configSpy).not.toHaveBeenCalled();
      expect(slaStub.calls.length).toBe(0);
      expect(breakdownStub.calls.length).toBe(0);
      expect(activityStub.calls.length).toBe(0);
      expect(createEntitySpy).not.toHaveBeenCalled();
    } finally {
      configSpy.mockRestore();
    }
  });

  it('logs explicit operation names via LogError on failed queries and failed Quick Report saves', async () => {
    const provider = makeProvider({ ID: VALID_USER_ID, Email: 'tester@example.org' });
    const logSpy = vi.fn<(msg: string) => void>();

    const failSla = await LoadSlaHealthWidgetData({
      Provider: provider,
      LogError: logSpy,
      RunViewRunner: createRunnerStub<IssueSlaWidgetRow>(async () => ({
        Success: false,
        Results: [],
        RowCount: 0,
        ExecutionTime: 1,
        ErrorMessage: 'SLA query failed',
      })).runner,
    });
    expect(failSla.ErrorMessage).toBe('SLA query failed');
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(SLA_HEALTH_LOG_OPERATION));

    logSpy.mockClear();
    const failBreakdown = await LoadStatusBreakdownWidgetData({
      Provider: provider,
      LogError: logSpy,
      RunViewRunner: createRunnerStub<IssueStatusBreakdownRow>(async () => ({
        Success: false,
        Results: [],
        RowCount: 0,
        ExecutionTime: 1,
        ErrorMessage: 'Breakdown failed',
      })).runner,
    });
    expect(failBreakdown.ErrorMessage).toBe('Breakdown failed');
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(STATUS_BREAKDOWN_LOG_OPERATION));

    logSpy.mockClear();
    const failActivity = await LoadRecentActivityWidgetData({
      Provider: provider,
      LogError: logSpy,
      RunViewRunner: createRunnerStub<IssueActivityWidgetRow>(async () => ({
        Success: false,
        Results: [],
        RowCount: 0,
        ExecutionTime: 1,
        ErrorMessage: 'Activity failed',
      })).runner,
    });
    expect(failActivity.ErrorMessage).toBe('Activity failed');
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(RECENT_ACTIVITY_LOG_OPERATION));

    logSpy.mockClear();
    const fakeFailedIssue: QuickReportIssueRecord = {
      ID: '',
      IssueNumber: null,
      Title: '',
      Description: null,
      IssueTypeID: '',
      StatusID: '',
      Severity: 'Medium',
      Priority: 'Medium',
      ReporterEmail: null,
      AppScope: null,
      LatestResult: { CompleteMessage: 'Permission denied' },
      NewRecord: vi.fn(),
      Save: vi.fn().mockResolvedValue(false),
    };
    const submitRes = await SubmitQuickReportIssue({
      Provider: provider,
      HostContext: { userId: VALID_USER_ID, organizationId: VALID_ORG_ID },
      Draft: {
        Title: 'New bug',
        Description: 'Steps',
        IssueTypeID: TYPE_BUG_ID,
        DefaultStatusID: STATUS_NEW_ID,
        Severity: 'High',
        AppScope: 'Explorer',
      },
      IssueTypes: [{ ID: TYPE_BUG_ID, DefaultPriority: 'High' }],
      CreateIssueEntity: async () => fakeFailedIssue,
      LogError: logSpy,
    });
    expect(submitRes.Success).toBe(false);
    expect(submitRes.ErrorMessage).toBe('Permission denied');
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining(QUICK_REPORT_LOG_OPERATION));
  });

  it('submits a valid Quick Report issue and returns created metadata', async () => {
    const provider = makeProvider({ ID: VALID_USER_ID, Email: 'reporter@example.org' });
    const savedEntity: QuickReportIssueRecord = {
      ID: ISSUE_ID_1,
      IssueNumber: 'EXP-42',
      Title: '',
      Description: null,
      IssueTypeID: '',
      StatusID: '',
      Severity: 'Medium',
      Priority: 'Medium',
      ReporterEmail: null,
      AppScope: null,
      LatestResult: { CompleteMessage: '' },
      NewRecord: vi.fn(),
      Save: vi.fn().mockResolvedValue(true),
    };

    const result = await SubmitQuickReportIssue({
      Provider: provider,
      Draft: {
        Title: '  Export button unresponsive  ',
        Description: '  Happens on CSV export.  ',
        IssueTypeID: TYPE_BUG_ID,
        DefaultStatusID: STATUS_NEW_ID,
        Severity: 'High',
        AppScope: 'Explorer',
      },
      IssueTypes: [{ ID: TYPE_BUG_ID, DefaultPriority: 'Critical' }],
      CreateIssueEntity: async () => savedEntity,
    });

    expect(savedEntity.NewRecord).toHaveBeenCalledTimes(1);
    expect(savedEntity.Save).toHaveBeenCalledTimes(1);
    expect(savedEntity.Title).toBe('Export button unresponsive');
    expect(savedEntity.Description).toBe('Happens on CSV export.');
    expect(savedEntity.Priority).toBe('Critical');
    expect(savedEntity.Severity).toBe('High');
    expect(savedEntity.ReporterEmail).toBe('reporter@example.org');
    expect(savedEntity.AppScope).toBe('Explorer');
    expect(result).toEqual({
      Denied: false,
      DeniedReason: null,
      Success: true,
      ErrorMessage: null,
      CreatedIssueID: ISSUE_ID_1,
      CreatedIssueNumber: 'EXP-42',
      CreatedIssueTitle: 'Export button unresponsive',
    });
  });
});

describe('Extended Issues Widgets — README Catalog & Hygiene Parity', () => {
  it('lists all four new widgets and exact supported surfaces in packages/Angular/README.md', () => {
    const readmePath = join(ANGULAR_PKG_ROOT, 'README.md');
    expect(existsSync(readmePath)).toBe(true);
    const readme = readFileSync(readmePath, 'utf8');

    const catalog = [
      { key: ISSUES_SLA_HEALTH_WIDGET_CLASS, surfaces: SLA_HEALTH_SUPPORTED_SURFACES },
      { key: ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS, surfaces: STATUS_BREAKDOWN_SUPPORTED_SURFACES },
      { key: ISSUES_RECENT_ACTIVITY_WIDGET_CLASS, surfaces: RECENT_ACTIVITY_SUPPORTED_SURFACES },
      { key: ISSUES_QUICK_REPORT_WIDGET_CLASS, surfaces: QUICK_REPORT_SUPPORTED_SURFACES },
    ];
    for (const entry of catalog) {
      expect(readme).toContain(entry.key);
      for (const surface of entry.surfaces) {
        expect(readme).toContain(surface);
      }
    }
  });

  it('enforces --mj-* tokens and zero forbidden type casts across new widget files', () => {
    const files = [
      join(__dirname, 'issues-extended-widget-helpers.ts'),
      join(__dirname, 'issues-sla-health-widget.component.ts'),
      join(__dirname, 'issues-status-breakdown-widget.component.ts'),
      join(__dirname, 'issues-recent-activity-widget.component.ts'),
      join(__dirname, 'issues-quick-report-widget.component.ts'),
      join(__dirname, 'issues-extended-widgets.spec.ts'),
    ];

    for (const file of files) {
      const content = readFileSync(file, 'utf8');
      expect(content).not.toMatch(/:\s*any\b/);
      expect(content).not.toMatch(/\bas\s+any\b/);
      expect(content).not.toMatch(/\bas\s+unknown\b/);
      expect(content).not.toMatch(/\bas\s+never\b/);
      expect(content).not.toMatch(/\.\s*(Get|Set)\s*\(/);
      expect(content).not.toMatch(/\bwindow\.print\s*\(/);
      expect(content).not.toMatch(/\blocalStorage\b/);
      expect(content).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(content).not.toMatch(/\brgba?\s*\(/i);
      expect(content).not.toMatch(/\bhsla?\s*\(/i);
    }
  });
});
