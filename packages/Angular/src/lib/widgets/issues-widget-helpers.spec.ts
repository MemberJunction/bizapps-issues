import '@angular/compiler';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { EntityInfo, UserInfo, type RunViewParams, type RunViewResult } from '@memberjunction/core';
import { MJGlobal } from '@memberjunction/global';
import { GraphQLDataProvider } from '@memberjunction/graphql-dataprovider';
import { WIDGET_SURFACES, type WidgetHostContext } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import { IssueEngineBase } from '@mj-biz-apps/issues-entities';
import {
  AreSupportedSurfacesCanonical,
  BuildMyAssignedExtraFilter,
  BuildMyAssignedWidgetDiscoveryMetadata,
  BuildOpenQueueExtraFilter,
  BuildOpenQueueWidgetDiscoveryMetadata,
  BuildSqlInList,
  ComputeIssuesWidgetSummary,
  ISSUES_MY_ASSIGNED_WIDGET_CLASS,
  ISSUES_OPEN_QUEUE_WIDGET_CLASS,
  ISSUES_SOURCE_APP,
  IsValidUuid,
  LoadIssuesWidgets,
  LoadMyAssignedWidgetData,
  LoadOpenIssueStatusIds,
  LoadOpenQueueWidgetData,
  LoadScopedIssuesWidgetData,
  MY_ASSIGNED_LOG_OPERATION,
  MY_ASSIGNED_SUPPORTED_SURFACES,
  OPEN_QUEUE_LOG_OPERATION,
  OPEN_QUEUE_SUPPORTED_SURFACES,
  ResolveIssuePriorityTone,
  ResolveIssueStatusTone,
  ResolveIssuesWidgetScope,
  type IssueWidgetRow,
  type IssuesWidgetMetadataContext,
  type IssuesWidgetRunViewRunner,
} from './index';
import { IssuesMyAssignedWidgetComponent } from './issues-my-assigned-widget.component';
import { IssuesOpenQueueWidgetComponent } from './issues-open-queue-widget.component';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ANGULAR_PKG_ROOT = resolve(__dirname, '../../..');
const REPO_ROOT = resolve(ANGULAR_PKG_ROOT, '../..');

const VALID_USER_ID = '11111111-1111-4111-8111-111111111111';
const VALID_PERSON_ID = '22222222-2222-4222-8222-222222222222';
const VALID_ORG_ID = '33333333-3333-4333-8333-333333333333';
const STATUS_OPEN_ID = '44444444-4444-4444-8444-444444444444';
const STATUS_TRIAGED_ID = '55555555-5555-4555-8555-555555555555';

function makeIssueRow(overrides: Partial<IssueWidgetRow> & { ID: string }): IssueWidgetRow {
  return {
    IssueNumber: 'ISS-001',
    Title: 'Sample issue',
    Severity: 'Medium',
    Priority: 'Medium',
    StatusID: STATUS_OPEN_ID,
    Status: 'New',
    ReporterEmail: 'reporter@example.org',
    AssigneeRecordID: VALID_PERSON_ID,
    AppScope: 'Explorer',
    __mj_CreatedAt: '2026-11-30T10:00:00.000Z',
    ResolvedAt: null,
    ClosedAt: null,
    ...overrides,
  };
}

function makeProvider(
  user: Pick<UserInfo, 'ID' | 'Email'> | null,
  knownEntities: readonly string[] = ['MJ_BizApps_Issues: Issues'],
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
    knownEntities: readonly string[] = ['MJ_BizApps_Issues: Issues'],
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

interface TypedRunViewStubHandle {
  runner: IssuesWidgetRunViewRunner;
  calls: RunViewParams[];
}

function createTypedRunViewStub(
  handler: (params: RunViewParams) => Promise<RunViewResult<IssueWidgetRow>>,
): TypedRunViewStubHandle {
  const calls: RunViewParams[] = [];
  const runner: IssuesWidgetRunViewRunner = {
    RunView: async (params: RunViewParams): Promise<RunViewResult<IssueWidgetRow>> => {
      calls.push(params);
      return handler(params);
    },
  };
  return { runner, calls };
}

describe('Issues Pluggable Widgets — Registration & Discovery Metadata', () => {
  it('registers both widgets in ClassFactory under BaseDashboardPart and retains them via LoadIssuesWidgets()', () => {
    LoadIssuesWidgets();

    const openQueueReg = MJGlobal.Instance.ClassFactory.GetRegistration(
      BaseDashboardPart,
      ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    );
    const myAssignedReg = MJGlobal.Instance.ClassFactory.GetRegistration(
      BaseDashboardPart,
      ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    );

    expect(openQueueReg).toBeDefined();
    expect(openQueueReg?.SubClass).toBe(IssuesOpenQueueWidgetComponent);
    expect(myAssignedReg).toBeDefined();
    expect(myAssignedReg?.SubClass).toBe(IssuesMyAssignedWidgetComponent);

    const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
    const openQueueMeta = discovered.find(
      (d) => d.CompiledWidgetClassName === ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    );
    const myAssignedMeta = discovered.find(
      (d) => d.CompiledWidgetClassName === ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    );

    expect(openQueueMeta).toBeDefined();
    expect(myAssignedMeta).toBeDefined();
  });

  it('keeps both widgets standalone and absent from IssuesModule declarations and exports', () => {
    const issuesModuleSource = readFileSync(
      join(ANGULAR_PKG_ROOT, 'src/lib/issues.module.ts'),
      'utf8',
    );
    const openQueueSource = readFileSync(
      join(__dirname, 'issues-open-queue-widget.component.ts'),
      'utf8',
    );
    const myAssignedSource = readFileSync(
      join(__dirname, 'issues-my-assigned-widget.component.ts'),
      'utf8',
    );

    expect(openQueueSource).toContain('standalone: true');
    expect(myAssignedSource).toContain('standalone: true');
    expect(issuesModuleSource).not.toContain('IssuesOpenQueueWidgetComponent');
    expect(issuesModuleSource).not.toContain('IssuesMyAssignedWidgetComponent');
    expect(issuesModuleSource).not.toContain('declarations:');
  });

  it('exposes complete WidgetDiscoveryMetadata with canonical WIDGET_SURFACES and icons', () => {
    const openQueue = BuildOpenQueueWidgetDiscoveryMetadata();
    const myAssigned = BuildMyAssignedWidgetDiscoveryMetadata();

    expect(IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata).toEqual(openQueue);
    expect(IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata).toEqual(myAssigned);

    expect(openQueue.WidgetId).toBe(ISSUES_OPEN_QUEUE_WIDGET_CLASS);
    expect(openQueue.Name).toBe(ISSUES_OPEN_QUEUE_WIDGET_CLASS);
    expect(openQueue.Namespace).toBe(ISSUES_SOURCE_APP);
    expect(openQueue.Kind).toBe('compiled-angular');
    expect(openQueue.Icon).toBe('fa-solid fa-bug');
    expect(openQueue.CompiledWidgetClassName).toBe(ISSUES_OPEN_QUEUE_WIDGET_CLASS);
    expect(openQueue.Title.length).toBeGreaterThan(0);
    expect((openQueue.Description ?? '').length).toBeGreaterThan(0);
    expect(openQueue.DefaultColSpan).toBeGreaterThan(0);
    expect(openQueue.DefaultRowSpan).toBeGreaterThan(0);
    expect(AreSupportedSurfacesCanonical(openQueue.SupportedSurfaces)).toBe(true);
    expect(openQueue.SupportedSurfaces).toEqual(['home', 'dashboard', 'desktop-widget']);
    for (const surface of openQueue.SupportedSurfaces) {
      expect(WIDGET_SURFACES).toContain(surface);
    }

    expect(myAssigned.WidgetId).toBe(ISSUES_MY_ASSIGNED_WIDGET_CLASS);
    expect(myAssigned.Name).toBe(ISSUES_MY_ASSIGNED_WIDGET_CLASS);
    expect(myAssigned.Namespace).toBe(ISSUES_SOURCE_APP);
    expect(myAssigned.Kind).toBe('compiled-angular');
    expect(myAssigned.Icon).toBe('fa-solid fa-list-check');
    expect(myAssigned.CompiledWidgetClassName).toBe(ISSUES_MY_ASSIGNED_WIDGET_CLASS);
    expect(myAssigned.Title.length).toBeGreaterThan(0);
    expect((myAssigned.Description ?? '').length).toBeGreaterThan(0);
    expect(myAssigned.DefaultColSpan).toBeGreaterThan(0);
    expect(myAssigned.DefaultRowSpan).toBeGreaterThan(0);
    expect(AreSupportedSurfacesCanonical(myAssigned.SupportedSurfaces)).toBe(true);
    expect(myAssigned.SupportedSurfaces).toEqual(['home', 'dashboard', 'tray', 'companion']);
    for (const surface of myAssigned.SupportedSurfaces) {
      expect(WIDGET_SURFACES).toContain(surface);
    }
  });
});

describe('Issues Pluggable Widgets — Fail-Closed Scope & Zero RunView Calls', () => {
  it('resolves scope to denied on missing user, blank ID, or non-UUID scope', () => {
    expect(ResolveIssuesWidgetScope({ CurrentUser: null })).toEqual({
      Status: 'denied',
      Reason: 'missing-user',
    });
    expect(ResolveIssuesWidgetScope({ CurrentUser: undefined })).toEqual({
      Status: 'denied',
      Reason: 'missing-user',
    });
    expect(
      ResolveIssuesWidgetScope({ CurrentUser: { ID: '', Email: 'a@b.org' } }),
    ).toEqual({
      Status: 'denied',
      Reason: 'invalid-user-id',
    });
    expect(
      ResolveIssuesWidgetScope({ CurrentUser: { ID: '   ', Email: 'a@b.org' } }),
    ).toEqual({
      Status: 'denied',
      Reason: 'invalid-user-id',
    });
    expect(
      ResolveIssuesWidgetScope({ CurrentUser: { ID: 'not-a-uuid', Email: 'a@b.org' } }),
    ).toEqual({
      Status: 'denied',
      Reason: 'invalid-user-id',
    });
    expect(
      ResolveIssuesWidgetScope({
        CurrentUser: { ID: VALID_USER_ID, Email: 'a@b.org' },
        HostContext: { userId: 'bad-host-user' },
      }),
    ).toEqual({
      Status: 'denied',
      Reason: 'invalid-host-user-id',
    });
    expect(
      ResolveIssuesWidgetScope({
        CurrentUser: { ID: VALID_USER_ID, Email: 'a@b.org' },
        RequireOrganizationScope: true,
      }),
    ).toEqual({
      Status: 'denied',
      Reason: 'missing-or-invalid-organization-scope',
    });
    expect(
      ResolveIssuesWidgetScope({
        CurrentUser: { ID: VALID_USER_ID, Email: 'a@b.org' },
        HostContext: { organizationId: '   ' },
      }),
    ).toEqual({
      Status: 'denied',
      Reason: 'missing-or-invalid-organization-scope',
    });
    expect(
      ResolveIssuesWidgetScope({
        CurrentUser: { ID: VALID_USER_ID, Email: 'a@b.org' },
        RequiredOrganizationId: 'org-invalid',
      }),
    ).toEqual({
      Status: 'denied',
      Reason: 'missing-or-invalid-organization-scope',
    });

    expect(
      ResolveIssuesWidgetScope({
        CurrentUser: { ID: VALID_USER_ID, Email: 'claire@morecheese.org' },
        HostContext: { userId: VALID_USER_ID, organizationId: VALID_ORG_ID },
      }),
    ).toEqual({
      Status: 'allowed',
      UserId: VALID_USER_ID,
      UserEmail: 'claire@morecheese.org',
      OrganizationId: VALID_ORG_ID,
    });
    expect(IsValidUuid(VALID_USER_ID)).toBe(true);
    expect(IsValidUuid('not-uuid')).toBe(false);
  });

  it('short-circuits to empty state with zero RunView calls when scope is denied', async () => {
    const stub = createTypedRunViewStub(async () => ({
      Success: true,
      Results: [makeIssueRow({ ID: '99999999-9999-4999-8999-999999999999' })],
      RowCount: 1,
      ExecutionTime: 1,
      ErrorMessage: '',
    }));

    const deniedCases: Array<{
      provider: IssuesWidgetMetadataContext | null;
      hostOrg?: string;
      requireOrg?: boolean;
    }> = [
      { provider: null },
      { provider: makeProvider(null) },
      { provider: makeProvider({ ID: '', Email: 'a@b.org' }) },
      { provider: makeProvider({ ID: 'not-a-uuid', Email: 'a@b.org' }) },
      {
        provider: makeProvider({ ID: VALID_USER_ID, Email: 'a@b.org' }),
        hostOrg: 'not-a-uuid',
      },
      {
        provider: makeProvider({ ID: VALID_USER_ID, Email: 'a@b.org' }),
        requireOrg: true,
      },
    ];

    for (const c of deniedCases) {
      const openRes = await LoadOpenQueueWidgetData({
        Provider: c.provider,
        RunViewRunner: stub.runner,
        HostContext: c.hostOrg !== undefined ? { organizationId: c.hostOrg } : null,
        RequireOrganizationScope: c.requireOrg,
      });
      expect(openRes.Denied).toBe(true);
      expect(openRes.Summary.Counts.Total).toBe(0);
      expect(openRes.Summary.TopRows).toEqual([]);

      const assignedRes = await LoadMyAssignedWidgetData({
        Provider: c.provider,
        RunViewRunner: stub.runner,
        HostContext: c.hostOrg !== undefined ? { organizationId: c.hostOrg } : null,
        RequireOrganizationScope: c.requireOrg,
      });
      expect(assignedRes.Denied).toBe(true);
      expect(assignedRes.Summary.Counts.Total).toBe(0);
      expect(assignedRes.Summary.TopRows).toEqual([]);
    }

    expect(stub.calls.length).toBe(0);
  });

  it('skips IssueEngineBase.Config and RunView on denied or non-UUID user/host scopes in LoadOpenIssueStatusIds and LoadScopedIssuesWidgetData', async () => {
    const configSpy = vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(undefined);
    const stub = createTypedRunViewStub(async () => ({
      Success: true,
      Results: [makeIssueRow({ ID: '99999999-9999-4999-8999-999999999999' })],
      RowCount: 1,
      ExecutionTime: 1,
      ErrorMessage: '',
    }));

    try {
      const deniedStatusInputs: Array<{
        provider: TestMetadataProvider | null;
        hostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
      }> = [
        { provider: null },
        { provider: new TestMetadataProvider(null) },
        { provider: new TestMetadataProvider({ ID: '', Email: 'a@b.org' }) },
        { provider: new TestMetadataProvider({ ID: '   ', Email: 'a@b.org' }) },
        { provider: new TestMetadataProvider({ ID: 'not-a-uuid', Email: 'a@b.org' }) },
        {
          provider: new TestMetadataProvider({ ID: VALID_USER_ID, Email: 'a@b.org' }),
          hostContext: { userId: 'not-a-uuid' },
        },
        {
          provider: new TestMetadataProvider({ ID: VALID_USER_ID, Email: 'a@b.org' }),
          hostContext: { organizationId: '   ' },
        },
      ];

      for (const testCase of deniedStatusInputs) {
        const statusIds = await LoadOpenIssueStatusIds(
          testCase.provider,
          OPEN_QUEUE_LOG_OPERATION,
          undefined,
          { HostContext: testCase.hostContext },
        );
        expect(statusIds).toEqual([]);

        const scopedOpen = await LoadScopedIssuesWidgetData(
          {
            Provider: testCase.provider,
            RunViewRunner: stub.runner,
            HostContext: testCase.hostContext,
          },
          OPEN_QUEUE_LOG_OPERATION,
          LoadOpenQueueWidgetData,
        );
        expect(scopedOpen.Denied).toBe(true);
        expect(scopedOpen.Summary.Counts.Total).toBe(0);
        expect(scopedOpen.Summary.TopRows).toEqual([]);

        const scopedAssigned = await LoadScopedIssuesWidgetData(
          {
            Provider: testCase.provider,
            RunViewRunner: stub.runner,
            HostContext: testCase.hostContext,
          },
          MY_ASSIGNED_LOG_OPERATION,
          LoadMyAssignedWidgetData,
        );
        expect(scopedAssigned.Denied).toBe(true);
        expect(scopedAssigned.Summary.Counts.Total).toBe(0);
        expect(scopedAssigned.Summary.TopRows).toEqual([]);
      }

      expect(configSpy).not.toHaveBeenCalled();
      expect(stub.calls.length).toBe(0);

      const validProvider = new TestMetadataProvider({ ID: VALID_USER_ID, Email: 'claire@morecheese.org' });
      const allowedOpen = await LoadScopedIssuesWidgetData(
        {
          Provider: validProvider,
          RunViewRunner: stub.runner,
          HostContext: { userId: VALID_USER_ID, organizationId: VALID_ORG_ID },
        },
        OPEN_QUEUE_LOG_OPERATION,
        LoadOpenQueueWidgetData,
      );
      expect(allowedOpen.Denied).toBe(false);
      expect(configSpy).toHaveBeenCalledTimes(1);
      expect(configSpy).toHaveBeenCalledWith(false, validProvider.CurrentUser, validProvider);
      expect(stub.calls.length).toBe(1);
    } finally {
      configSpy.mockRestore();
    }
  });
});

describe('Issues Pluggable Widgets — Batched ExtraFilter, Summaries & Error Logging', () => {
  it('constructs batched ExtraFilter predicates safely and fails closed on empty assignee lists', () => {
    expect(
      BuildSqlInList([
        ` ${STATUS_OPEN_ID.toUpperCase()} `,
        STATUS_OPEN_ID.toLowerCase(),
        STATUS_TRIAGED_ID,
        'invalid-id',
      ]),
    ).toBe(`'${STATUS_OPEN_ID.toUpperCase()}', '${STATUS_TRIAGED_ID}'`);

    expect(BuildOpenQueueExtraFilter()).toBe('ClosedAt IS NULL');
    expect(
      BuildOpenQueueExtraFilter({
        OpenStatusIds: [STATUS_OPEN_ID, STATUS_TRIAGED_ID, STATUS_OPEN_ID, 'invalid-id'],
      }),
    ).toBe(`ClosedAt IS NULL AND StatusID IN ('${STATUS_OPEN_ID}', '${STATUS_TRIAGED_ID}')`);

    expect(BuildMyAssignedExtraFilter([])).toBe('1 = 0');
    expect(BuildMyAssignedExtraFilter(['bad-uuid'])).toBe('1 = 0');
    expect(
      BuildMyAssignedExtraFilter([VALID_USER_ID, VALID_PERSON_ID, VALID_USER_ID], {
        OpenStatusIds: [STATUS_OPEN_ID],
      }),
    ).toBe(
      `ClosedAt IS NULL AND AssigneeRecordID IN ('${VALID_USER_ID}', '${VALID_PERSON_ID}') AND StatusID IN ('${STATUS_OPEN_ID}')`,
    );
  });

  it('computes priority counts and top-N rows across empty, single, and mixed datasets', () => {
    const empty = ComputeIssuesWidgetSummary([], 5);
    expect(empty.Counts).toEqual({ Total: 0, Critical: 0, High: 0, Medium: 0, Low: 0 });
    expect(empty.TopRows).toEqual([]);

    const single = ComputeIssuesWidgetSummary(
      [
        makeIssueRow({
          ID: 'aaaa1111-1111-4111-8111-111111111111',
          Priority: 'High',
          Severity: 'High',
          Status: 'Triaged',
        }),
      ],
      5,
    );
    expect(single.Counts).toEqual({ Total: 1, Critical: 0, High: 1, Medium: 0, Low: 0 });
    expect(single.TopRows.length).toBe(1);
    expect(single.TopRows[0]?.PriorityTone).toBe('warning');
    expect(single.TopRows[0]?.StatusTone).toBe('info');

    const mixedRows: IssueWidgetRow[] = [
      makeIssueRow({
        ID: '00000001-0000-4000-8000-000000000001',
        IssueNumber: 'ISS-101',
        Title: 'Low backlog item',
        Priority: 'Low',
        __mj_CreatedAt: '2026-11-30T11:00:00.000Z',
      }),
      makeIssueRow({
        ID: '00000002-0000-4000-8000-000000000002',
        IssueNumber: 'ISS-102',
        Title: 'Older critical alert',
        Priority: 'Critical',
        Severity: 'Critical',
        Status: 'Escalated',
        __mj_CreatedAt: '2026-11-30T08:00:00.000Z',
      }),
      makeIssueRow({
        ID: '00000003-0000-4000-8000-000000000003',
        IssueNumber: 'ISS-103',
        Title: 'Newest critical outage',
        Priority: 'Critical',
        Severity: 'Critical',
        Status: 'In Progress',
        __mj_CreatedAt: '2026-11-30T12:00:00.000Z',
      }),
      makeIssueRow({
        ID: '00000004-0000-4000-8000-000000000004',
        IssueNumber: 'ISS-104',
        Title: 'High priority regression',
        Priority: 'High',
        Severity: 'High',
        __mj_CreatedAt: '2026-11-30T10:30:00.000Z',
      }),
      makeIssueRow({
        ID: '00000005-0000-4000-8000-000000000005',
        IssueNumber: 'ISS-105',
        Title: 'Medium polish task',
        Priority: 'Medium',
        __mj_CreatedAt: '2026-11-30T09:00:00.000Z',
      }),
    ];

    const mixedTop3 = ComputeIssuesWidgetSummary(mixedRows, 3);
    expect(mixedTop3.Counts).toEqual({ Total: 5, Critical: 2, High: 1, Medium: 1, Low: 1 });
    expect(mixedTop3.TopRows.map((r) => r.IssueNumber)).toEqual(['ISS-103', 'ISS-102', 'ISS-104']);
    expect(ResolveIssuePriorityTone('Critical')).toBe('error');
    expect(ResolveIssueStatusTone('Resolved', true, false)).toBe('success');
  });

  it('queries ResultType simple with batched ExtraFilter and logs operation name via LogError on failure', async () => {
    const successStub = createTypedRunViewStub(async (params: RunViewParams) => {
      if (params.EntityName === 'MJ_BizApps_Common: People') {
        return {
          Success: true,
          Results: [makeIssueRow({ ID: VALID_PERSON_ID })],
          RowCount: 1,
          ExecutionTime: 1,
          ErrorMessage: '',
        };
      }
      return {
        Success: true,
        Results: [
          makeIssueRow({
            ID: '66666666-6666-4666-8666-666666666666',
            IssueNumber: 'ISS-201',
            Priority: 'Critical',
          }),
        ],
        RowCount: 1,
        ExecutionTime: 1,
        ErrorMessage: '',
      };
    });

    const provider = makeProvider(
      { ID: VALID_USER_ID, Email: 'claire.dubois@morecheese.org' },
      ['MJ_BizApps_Issues: Issues', 'MJ_BizApps_Common: People'],
    );

    const assignedSuccess = await LoadMyAssignedWidgetData({
      Provider: provider,
      RunViewRunner: successStub.runner,
      OpenStatusIds: [STATUS_OPEN_ID],
      MaxItems: 5,
    });

    expect(assignedSuccess.Denied).toBe(false);
    expect(assignedSuccess.ErrorMessage).toBeNull();
    expect(assignedSuccess.Summary.Counts.Total).toBe(1);
    expect(successStub.calls.length).toBe(2);
    expect(successStub.calls[1]?.ResultType).toBe('simple');
    expect(successStub.calls[1]?.ExtraFilter).toContain(
      `AssigneeRecordID IN ('${VALID_USER_ID}', '${VALID_PERSON_ID}')`,
    );

    const logErrorSpy = vi.fn<(message: string) => void>();

    const failedResultStub = createTypedRunViewStub(async () => ({
      Success: false,
      Results: [],
      RowCount: 0,
      ExecutionTime: 1,
      ErrorMessage: 'Query timeout',
    }));

    const openFailure = await LoadOpenQueueWidgetData({
      Provider: provider,
      RunViewRunner: failedResultStub.runner,
      LogError: logErrorSpy,
    });

    expect(openFailure.ErrorMessage).toBe('Query timeout');
    expect(openFailure.Summary.Counts.Total).toBe(0);
    expect(logErrorSpy).toHaveBeenCalledWith(expect.stringContaining(OPEN_QUEUE_LOG_OPERATION));

    logErrorSpy.mockClear();

    const throwingStub = createTypedRunViewStub(async () => {
      throw new Error('Network unavailable');
    });

    const assignedFailure = await LoadMyAssignedWidgetData({
      Provider: makeProvider({ ID: VALID_USER_ID, Email: 'claire@morecheese.org' }),
      RunViewRunner: throwingStub.runner,
      LogError: logErrorSpy,
    });

    expect(assignedFailure.ErrorMessage).toBe('Network unavailable');
    expect(assignedFailure.Summary.Counts.Total).toBe(0);
    expect(logErrorSpy).toHaveBeenCalledWith(expect.stringContaining(MY_ASSIGNED_LOG_OPERATION));
  });
});

describe('Issues Pluggable Widgets — README Catalog, Changeset & Hygiene Parity', () => {
  it('lists exact registered widget surfaces in packages/Angular/README.md and includes the changeset', () => {
    const readmePath = join(ANGULAR_PKG_ROOT, 'README.md');
    const changesetPath = join(REPO_ROOT, '.changeset/s6-issues-pluggable-widgets.md');

    expect(existsSync(readmePath)).toBe(true);
    expect(existsSync(changesetPath)).toBe(true);

    const readme = readFileSync(readmePath, 'utf8');
    expect(readme).toContain(ISSUES_OPEN_QUEUE_WIDGET_CLASS);
    for (const surface of OPEN_QUEUE_SUPPORTED_SURFACES) {
      expect(readme).toContain(surface);
    }
    expect(readme).toContain(ISSUES_MY_ASSIGNED_WIDGET_CLASS);
    for (const surface of MY_ASSIGNED_SUPPORTED_SURFACES) {
      expect(readme).toContain(surface);
    }
  });

  it('enforces --mj-* tokens and zero forbidden type casts across widget and spec files', () => {
    const files = [
      join(__dirname, 'issues-widget-helpers.ts'),
      join(__dirname, 'issues-open-queue-widget.component.ts'),
      join(__dirname, 'issues-my-assigned-widget.component.ts'),
      join(__dirname, 'issues-widget-helpers.spec.ts'),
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
    }

    const helpersCss = readFileSync(join(__dirname, 'issues-widget-helpers.ts'), 'utf8');
    expect(helpersCss).toContain('var(--mj-');
    expect(helpersCss).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(helpersCss).not.toMatch(/\brgba?\s*\(/i);
    expect(helpersCss).not.toMatch(/\bhsla?\s*\(/i);
  });

  it('declares @types/node and vitest in packages/Angular/package.json devDependencies for strict CI tsc', () => {
    interface AngularManifestShape {
      devDependencies?: Record<string, string>;
    }
    interface SpecTsconfigShape {
      compilerOptions?: { types?: string[] };
    }
    const pkg = JSON.parse(readFileSync(join(ANGULAR_PKG_ROOT, 'package.json'), 'utf8')) as AngularManifestShape;
    const specTsconfig = JSON.parse(
      readFileSync(join(ANGULAR_PKG_ROOT, 'tsconfig.spec.json'), 'utf8'),
    ) as SpecTsconfigShape;

    expect(specTsconfig.compilerOptions?.types).toContain('node');
    expect(pkg.devDependencies?.['@types/node']).toBeTruthy();
    expect(pkg.devDependencies?.['vitest']).toBeTruthy();
  });
});
