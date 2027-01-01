import { describe, it, expect, beforeEach, vi } from 'vitest';

// ---------------------------------------------------------------------------
// IssueEntityServer.Save() owns four lifecycle concerns:
//   1. IssueNumber assignment on insert (via SequenceService) — pre-save.
//   2. ResolvedAt/ClosedAt stamping on StatusID change — pre-save, inline.
//   3. IssueType action-hook firing (OnCreate/OnStatusChange/OnClose/OnAssign)
//      via RegisterEventHandler('save') — post-save reaction.
//   4. Unified Inbox notifications (`Issues: Issue Assigned`, `Issues: Status
//      Changed`) + `ActionCompletedAt` stamping on reassignment & resolution.
// ---------------------------------------------------------------------------

const baseSaveMock = vi.fn(async () => true);

type FieldInfo = { Dirty: boolean; OldValue: string | null };
const fieldInfo: Record<string, FieldInfo> = {};

let savedHandler: ((event: { type: string }) => void) | null = null;

const baseState = {
  IsSaved: false,
  IssueNumber: null as string | null,
  AppScope: null as string | null,
  StatusID: '',
  Status: null as string | null,
  IssueTypeID: 'T-BUG',
  ResolvedAt: null as Date | null,
  ClosedAt: null as Date | null,
  AssigneeEntityID: null as string | null,
  AssigneeRecordID: null as string | null,
  AssigneeEntity: null as string | null,
  ReporterPersonID: null as string | null,
  ReporterEmail: null as string | null,
  Title: 'T',
  Priority: 'Medium',
  Severity: 'Medium',
  ID: 'ISS-X',
  ContextCurrentUser: { ID: 'U-ACTOR', Name: 'Actor User', Email: 'actor@example.com' } as Record<string, string>,
};

vi.mock('@mj-biz-apps/issues-entities', () => {
  class StubIssueEntity {
    get IsSaved() { return baseState.IsSaved; }
    get IssueNumber() { return baseState.IssueNumber; }
    set IssueNumber(v: string | null) { baseState.IssueNumber = v; }
    get AppScope() { return baseState.AppScope; }
    get StatusID() { return baseState.StatusID; }
    get Status() { return baseState.Status; }
    get IssueTypeID() { return baseState.IssueTypeID; }
    get ResolvedAt() { return baseState.ResolvedAt; }
    set ResolvedAt(v: Date | null) { baseState.ResolvedAt = v; }
    get ClosedAt() { return baseState.ClosedAt; }
    set ClosedAt(v: Date | null) { baseState.ClosedAt = v; }
    get AssigneeEntityID() { return baseState.AssigneeEntityID; }
    get AssigneeRecordID() { return baseState.AssigneeRecordID; }
    get AssigneeEntity() { return baseState.AssigneeEntity; }
    get ReporterPersonID() { return baseState.ReporterPersonID; }
    get ReporterEmail() { return baseState.ReporterEmail; }
    get ID() { return baseState.ID; }
    get Title() { return baseState.Title; }
    get Priority() { return baseState.Priority; }
    get Severity() { return baseState.Severity; }
    get ContextCurrentUser() { return baseState.ContextCurrentUser; }
    get RunViewProviderToUse() { return undefined; }
    GetFieldByName(name: string) { return fieldInfo[name] ?? { Dirty: false, OldValue: null }; }
    RegisterEventHandler(h: (event: { type: string }) => void) { savedHandler = h; }
    async Save() { return baseSaveMock(); }
  }
  return { mjBizAppsIssuesIssueEntity: StubIssueEntity };
});

const assignMock = vi.fn(async (_scope: string | null, _entity: object) => 'MJC-1');
vi.mock('../SequenceService.js', () => ({
  SequenceService: { assignNextIssueNumber: (scope: string | null, entity: object) => assignMock(scope, entity) },
  registerIssueNumberingPolicy: vi.fn(),
}));

const engine = {
  resolved: new Set<string>(),
  terminal: new Set<string>(),
  statusNames: new Map<string, string>(),
  type: { ID: 'T-BUG', OnCreateActionID: 'ACT-CREATE', OnStatusChangeActionID: 'ACT-STATUS', OnCloseActionID: 'ACT-CLOSE', OnAssignActionID: 'ACT-ASSIGN' } as Record<string, string | null>,
};
vi.mock('@mj-biz-apps/issues-core', () => ({
  IssueEngine: {
    Instance: {
      Config: vi.fn(async () => undefined),
      IsResolvedStatus: (id: string) => engine.resolved.has(id),
      IsTerminalStatus: (id: string) => engine.terminal.has(id),
      IssueStatusByID: (id: string) =>
        engine.statusNames.has(id) ? { ID: id, Name: engine.statusNames.get(id)! } : undefined,
      IssueTypeByID: (_id: string) => engine.type,
    },
  },
}));

interface RunActionInput {
  Action: { ID: string };
}

const runActionMock = vi.fn(async (_input: RunActionInput) => undefined);
vi.mock('@memberjunction/actions', () => ({
  ActionEngineServer: {
    Instance: {
      Config: vi.fn(async () => undefined),
      get Actions() {
        return [{ ID: 'ACT-CREATE' }, { ID: 'ACT-STATUS' }, { ID: 'ACT-CLOSE' }, { ID: 'ACT-ASSIGN' }];
      },
      RunAction: (input: RunActionInput) => runActionMock(input),
    },
  },
}));
vi.mock('@memberjunction/actions-base', () => ({ ActionParam: class {} }));

const sendNotificationMock = vi.fn(async (_params: Record<string, unknown>, _user: unknown) => ({
  success: true,
  inAppNotificationId: 'NOTIF-1',
  deliveryChannels: { inApp: true, email: false, sms: false },
}));
const notificationConfigMock = vi.fn(async () => undefined);
vi.mock('@memberjunction/notifications', () => ({
  NotificationEngine: {
    Instance: {
      Config: (...args: unknown[]) => notificationConfigMock(...args),
      SendNotification: (params: Record<string, unknown>, user: unknown) =>
        sendNotificationMock(params, user),
    },
  },
}));

interface StubRunViewParams {
  EntityName: string;
  ExtraFilter?: string;
  Fields?: string[];
  ResultType?: string;
}

const metadataEntities = [
  { ID: 'ENT-PEOPLE', Name: 'MJ_BizApps_Common: People' },
  { ID: 'ENT-USERS', Name: 'MJ: Users' },
  { ID: 'ENT-ROLES', Name: 'MJ: Roles' },
  { ID: 'ENT-AGENTS', Name: 'MJ: AI Agents' },
];

let runViewHandler: (params: StubRunViewParams) => { Success: boolean; Results: unknown[]; ErrorMessage?: string } = () => ({
  Success: true,
  Results: [],
});
const runViewMock = vi.fn(async (params: StubRunViewParams) => runViewHandler(params));

vi.mock('@memberjunction/core', () => ({
  BaseEntity: class {},
  LogError: vi.fn(),
  Metadata: class {
    get Entities() {
      return metadataEntities;
    }
  },
  RunView: class {
    async RunView(params: StubRunViewParams) {
      return runViewMock(params);
    }
  },
}));
vi.mock('@memberjunction/global', () => ({
  RegisterClass: () => <T>(t: T): T => t,
  EscapeSQLString: (value: string | null | undefined): string =>
    value == null ? '' : value.replace(/\0/g, '').replace(/'/g, "''"),
  UUIDsEqual: (a: string | null | undefined, b: string | null | undefined): boolean =>
    a != null && b != null && a.toLowerCase() === b.toLowerCase(),
}));

import { IssueEntityServer } from '../IssueEntityServer.js';
import { ISSUE_NOTIFICATION_TYPES, ISSUES_APPLICATION_ID } from '../IssueNotificationHelper.js';

/** Fire the captured post-save 'save' event handler (and let its async work settle). */
async function fireSaveEvent(): Promise<void> {
  savedHandler?.({ type: 'save' });
  await new Promise((r) => setTimeout(r, 20));
}

function createNotificationRowStub(id: string) {
  const fields: Record<string, unknown> = { ID: id, ActionCompletedAt: null };
  return {
    fields,
    Get: (k: string) => fields[k],
    Set: vi.fn((k: string, v: unknown) => {
      fields[k] = v;
    }),
    Save: vi.fn(async () => true),
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  savedHandler = null;
  for (const k of Object.keys(fieldInfo)) delete fieldInfo[k];
  Object.assign(baseState, {
    IsSaved: false,
    IssueNumber: null,
    AppScope: null,
    StatusID: 'S-NEW',
    Status: null,
    IssueTypeID: 'T-BUG',
    ResolvedAt: null,
    ClosedAt: null,
    AssigneeEntityID: null,
    AssigneeRecordID: null,
    AssigneeEntity: null,
    ReporterPersonID: null,
    ReporterEmail: null,
    Title: 'T',
    Priority: 'Medium',
    Severity: 'Medium',
    ID: 'ISS-X',
    ContextCurrentUser: { ID: 'U-ACTOR', Name: 'Actor User', Email: 'actor@example.com' },
  });
  engine.resolved = new Set(['S-RESOLVED']);
  engine.terminal = new Set(['S-CLOSED']);
  engine.statusNames = new Map([
    ['S-NEW', 'New'],
    ['S-PROG', 'In Progress'],
    ['S-RESOLVED', 'Resolved'],
    ['S-CLOSED', 'Closed'],
  ]);
  engine.type = {
    ID: 'T-BUG',
    OnCreateActionID: 'ACT-CREATE',
    OnStatusChangeActionID: 'ACT-STATUS',
    OnCloseActionID: 'ACT-CLOSE',
    OnAssignActionID: 'ACT-ASSIGN',
  };
  assignMock.mockResolvedValue('MJC-1');
  runViewHandler = () => ({ Success: true, Results: [] });
});

// ─── 1. IssueNumber (unchanged behavior) ──────────────────────────────────────
describe('IssueEntityServer — IssueNumber', () => {
  it('assigns on insert when empty, then saves', async () => {
    baseState.AppScope = 'MJC';
    const e = new IssueEntityServer();
    const ok = await e.Save();
    expect(ok).toBe(true);
    expect(assignMock).toHaveBeenCalledWith('MJC', e);
    expect(baseState.IssueNumber).toBe('MJC-1');
    expect(baseSaveMock).toHaveBeenCalledOnce();
  });

  it('does not assign on update (immutable)', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-7';
    await new IssueEntityServer().Save();
    expect(assignMock).not.toHaveBeenCalled();
    expect(baseState.IssueNumber).toBe('MJC-7');
  });

  it('overwrites a client-supplied IssueNumber on insert (server-assigned, no squatting)', async () => {
    baseState.AppScope = 'MJC';
    baseState.IssueNumber = 'MJC-999';
    const ok = await new IssueEntityServer().Save();
    expect(ok).toBe(true);
    expect(assignMock).toHaveBeenCalledOnce();
    expect(baseState.IssueNumber).toBe('MJC-1');
  });

  it('restores the stored IssueNumber when a client dirties it on update', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-9999';
    fieldInfo['IssueNumber'] = { Dirty: true, OldValue: 'MJC-7' };
    const ok = await new IssueEntityServer().Save();
    expect(ok).toBe(true);
    expect(assignMock).not.toHaveBeenCalled();
    expect(baseState.IssueNumber).toBe('MJC-7');
    expect(baseSaveMock).toHaveBeenCalledOnce();
  });
});

// ─── 1b. AppScope validation ──────────────────────────────────────────────────
describe('IssueEntityServer — AppScope validation', () => {
  it('rejects an AppScope with SQL metacharacters on insert', async () => {
    baseState.AppScope = "x'; DROP TABLE Issue;--";
    await expect(new IssueEntityServer().Save()).rejects.toThrow(/invalid AppScope/);
    expect(assignMock).not.toHaveBeenCalled();
    expect(baseSaveMock).not.toHaveBeenCalled();
  });

  it('rejects an AppScope containing NUL bytes on insert', async () => {
    baseState.AppScope = 'MJC\0bad';
    await expect(new IssueEntityServer().Save()).rejects.toThrow(/invalid AppScope/);
    expect(assignMock).not.toHaveBeenCalled();
    expect(baseSaveMock).not.toHaveBeenCalled();
  });

  it('rejects an AppScope longer than 50 characters', async () => {
    baseState.AppScope = 'A'.repeat(51);
    await expect(new IssueEntityServer().Save()).rejects.toThrow(/invalid AppScope/);
    expect(assignMock).not.toHaveBeenCalled();
  });

  it('allows a null AppScope (routine defaults it to ISS)', async () => {
    baseState.AppScope = null;
    await expect(new IssueEntityServer().Save()).resolves.toBe(true);
    expect(assignMock).toHaveBeenCalledOnce();
  });

  it('allows a blank AppScope (routine defaults it to ISS)', async () => {
    baseState.AppScope = '   ';
    await expect(new IssueEntityServer().Save()).resolves.toBe(true);
    expect(assignMock).toHaveBeenCalledOnce();
  });

  it('allows a well-formed AppScope', async () => {
    baseState.AppScope = 'MJ Central_2-X';
    await expect(new IssueEntityServer().Save()).resolves.toBe(true);
    expect(assignMock).toHaveBeenCalledWith('MJ Central_2-X', expect.anything());
  });
});

// ─── 2. Lifecycle timestamp stamping ──────────────────────────────────────────
describe('IssueEntityServer — timestamp stamping', () => {
  it('stamps ResolvedAt + ClosedAt when transitioning into a terminal status', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-CLOSED';
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-PROG' };
    await new IssueEntityServer().Save();
    expect(baseState.ResolvedAt).toBeInstanceOf(Date);
    expect(baseState.ClosedAt).toBeInstanceOf(Date);
  });

  it('stamps ResolvedAt but NOT ClosedAt when entering a resolved (non-terminal) status', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-RESOLVED';
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-PROG' };
    await new IssueEntityServer().Save();
    expect(baseState.ResolvedAt).toBeInstanceOf(Date);
    expect(baseState.ClosedAt).toBeNull();
  });

  it('clears ResolvedAt + ClosedAt on reopen to an active status', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-PROG';
    baseState.ResolvedAt = new Date();
    baseState.ClosedAt = new Date();
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-CLOSED' };
    await new IssueEntityServer().Save();
    expect(baseState.ResolvedAt).toBeNull();
    expect(baseState.ClosedAt).toBeNull();
  });

  it('does not stamp when StatusID is unchanged on update', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-CLOSED';
    fieldInfo['StatusID'] = { Dirty: false, OldValue: 'S-CLOSED' };
    await new IssueEntityServer().Save();
    expect(baseState.ResolvedAt).toBeNull();
    expect(baseState.ClosedAt).toBeNull();
  });
});

// ─── 3. Action-hook firing (post-save event) ──────────────────────────────────
describe('IssueEntityServer — action hooks (post-save event)', () => {
  it('fires OnCreate on insert', async () => {
    baseState.StatusID = 'S-NEW';
    await new IssueEntityServer().Save();
    await fireSaveEvent();
    const actions = runActionMock.mock.calls.map((c) => c[0].Action.ID);
    expect(actions).toEqual(['ACT-CREATE']);
  });

  it('fires OnStatusChange + OnClose on a terminal status change (update)', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-CLOSED';
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-PROG' };
    await new IssueEntityServer().Save();
    await fireSaveEvent();
    const actions = runActionMock.mock.calls.map((c) => c[0].Action.ID);
    expect(actions).toEqual(['ACT-STATUS', 'ACT-CLOSE']);
  });

  it('fires OnStatusChange only (no OnClose) on a non-terminal status change', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-RESOLVED';
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-PROG' };
    await new IssueEntityServer().Save();
    await fireSaveEvent();
    const actions = runActionMock.mock.calls.map((c) => c[0].Action.ID);
    expect(actions).toEqual(['ACT-STATUS']);
  });

  it('fires OnAssign when the assignee changes on update', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-PROG';
    fieldInfo['AssigneeRecordID'] = { Dirty: true, OldValue: null };
    await new IssueEntityServer().Save();
    await fireSaveEvent();
    const actions = runActionMock.mock.calls.map((c) => c[0].Action.ID);
    expect(actions).toEqual(['ACT-ASSIGN']);
  });

  it('does not throw if a hook Action is missing / RunAction fails', async () => {
    baseState.StatusID = 'S-NEW';
    runActionMock.mockRejectedValueOnce(new Error('action boom'));
    await new IssueEntityServer().Save();
    await expect(fireSaveEvent()).resolves.toBeUndefined();
  });
});

// ─── 4. Unified Inbox notifications & ActionCompletedAt hooks ─────────────────
describe('IssueEntityServer — Unified Inbox notifications & ActionCompletedAt', () => {
  it('emits Issues: Issue Assigned (Normal priority) on Person assignment and excludes actor', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-42';
    baseState.Title = 'Login button misaligned';
    baseState.Priority = 'Medium';
    baseState.Severity = 'Low';
    baseState.StatusID = 'S-PROG';
    baseState.AssigneeEntityID = 'ENT-PEOPLE';
    baseState.AssigneeRecordID = 'P-NEW';
    fieldInfo['AssigneeRecordID'] = { Dirty: true, OldValue: null };

    runViewHandler = (params) => {
      if (params.EntityName === 'MJ_BizApps_Common: People' && params.ExtraFilter?.includes('P-NEW')) {
        return { Success: true, Results: [{ ID: 'P-NEW', LinkedUserID: 'U-BOB', Email: 'bob@example.com' }] };
      }
      return { Success: true, Results: [] };
    };

    await new IssueEntityServer().Save();
    await fireSaveEvent();

    expect(sendNotificationMock).toHaveBeenCalledOnce();
    const [params] = sendNotificationMock.mock.calls[0];
    expect(params).toMatchObject({
      userId: 'U-BOB',
      typeNameOrId: ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.Name,
      priority: 'Normal',
      needsAction: true,
      resourceRecordId: 'ISS-X',
      resourceEntityName: 'MJ_BizApps_Issues: Issues',
      sourceApplicationId: ISSUES_APPLICATION_ID,
    });
  });

  it('elevates Issues: Issue Assigned to High runtime priority for Critical/High issues', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-99';
    baseState.Title = 'Production outage';
    baseState.Priority = 'Critical';
    baseState.Severity = 'High';
    baseState.StatusID = 'S-PROG';
    baseState.AssigneeEntityID = 'ENT-USERS';
    baseState.AssigneeRecordID = 'U-ONCALL';
    fieldInfo['AssigneeRecordID'] = { Dirty: true, OldValue: null };

    await new IssueEntityServer().Save();
    await fireSaveEvent();

    expect(sendNotificationMock).toHaveBeenCalledOnce();
    const [params] = sendNotificationMock.mock.calls[0];
    expect(params).toMatchObject({
      userId: 'U-ONCALL',
      typeNameOrId: ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.Name,
      priority: 'High',
      needsAction: true,
    });
  });

  it('notifies all role holders on Role assignment while excluding the actor', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-10';
    baseState.Title = 'Triage queue item';
    baseState.Priority = 'High';
    baseState.StatusID = 'S-NEW';
    baseState.AssigneeEntityID = 'ENT-ROLES';
    baseState.AssigneeRecordID = 'ROLE-TRIAGE';
    fieldInfo['AssigneeRecordID'] = { Dirty: true, OldValue: null };

    runViewHandler = (params) => {
      if (params.EntityName === 'MJ: User Roles' && params.ExtraFilter?.includes('ROLE-TRIAGE')) {
        return {
          Success: true,
          Results: [{ UserID: 'U-ACTOR' }, { UserID: 'U-LEAD-1' }, { UserID: 'U-LEAD-2' }],
        };
      }
      return { Success: true, Results: [] };
    };

    await new IssueEntityServer().Save();
    await fireSaveEvent();

    const notifiedUsers = sendNotificationMock.mock.calls.map((c) => c[0].userId);
    expect(notifiedUsers).toEqual(['U-LEAD-1', 'U-LEAD-2']);
    expect(sendNotificationMock.mock.calls[0][0].priority).toBe('High');
  });

  it('stamps ActionCompletedAt on previous assignee open notifications upon reassignment', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-77';
    baseState.Title = 'Reassigned issue';
    baseState.StatusID = 'S-PROG';
    baseState.AssigneeEntityID = 'ENT-PEOPLE';
    baseState.AssigneeRecordID = 'P-NEW';
    fieldInfo['AssigneeRecordID'] = { Dirty: true, OldValue: 'P-OLD' };

    const openPrevNotif = createNotificationRowStub('N-OLD-ASSIGN');
    let notifFilter = '';

    runViewHandler = (params) => {
      if (params.EntityName === 'MJ_BizApps_Common: People') {
        if (params.ExtraFilter?.includes('P-NEW')) {
          return { Success: true, Results: [{ ID: 'P-NEW', LinkedUserID: 'U-NEW', Email: 'new@example.com' }] };
        }
        if (params.ExtraFilter?.includes('P-OLD')) {
          return { Success: true, Results: [{ ID: 'P-OLD', LinkedUserID: 'U-OLD', Email: 'old@example.com' }] };
        }
      }
      if (params.EntityName === 'MJ: User Notifications') {
        notifFilter = params.ExtraFilter ?? '';
        return { Success: true, Results: [openPrevNotif] };
      }
      return { Success: true, Results: [] };
    };

    await new IssueEntityServer().Save();
    await fireSaveEvent();

    expect(notifFilter).toContain("ResourceRecordID='ISS-X'");
    expect(notifFilter).toContain('ActionCompletedAt IS NULL');
    expect(notifFilter).toContain(ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.ID);
    expect(notifFilter).toContain("UserID IN ('U-OLD')");
    expect(openPrevNotif.Set).toHaveBeenCalledWith('ActionCompletedAt', expect.any(Date));
    expect(openPrevNotif.Save).toHaveBeenCalledOnce();

    // And the new assignee is notified.
    expect(sendNotificationMock).toHaveBeenCalledOnce();
    expect(sendNotificationMock.mock.calls[0][0].userId).toBe('U-NEW');
  });

  it('stamps ActionCompletedAt on ALL open assignment & SLA notifications and notifies Reporter (Low) on Resolved', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-55';
    baseState.Title = 'Fixed bug';
    baseState.StatusID = 'S-RESOLVED';
    baseState.ReporterPersonID = 'P-REP';
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-PROG' };

    const assignNotif = createNotificationRowStub('N-ASSIGN');
    const slaNotif = createNotificationRowStub('N-SLA');
    let stampedFilter = '';

    runViewHandler = (params) => {
      if (params.EntityName === 'MJ: User Notifications') {
        stampedFilter = params.ExtraFilter ?? '';
        return { Success: true, Results: [assignNotif, slaNotif] };
      }
      if (params.EntityName === 'MJ_BizApps_Common: People' && params.ExtraFilter?.includes('P-REP')) {
        return { Success: true, Results: [{ ID: 'P-REP', LinkedUserID: 'U-REPORTER', Email: 'rep@example.com' }] };
      }
      return { Success: true, Results: [] };
    };

    await new IssueEntityServer().Save();
    await fireSaveEvent();

    expect(stampedFilter).toContain("ResourceRecordID='ISS-X'");
    expect(stampedFilter).toContain('ActionCompletedAt IS NULL');
    expect(stampedFilter).toContain(ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.ID);
    expect(stampedFilter).toContain(ISSUE_NOTIFICATION_TYPES.SLA_BREACHING_OR_BREACHED.ID);
    expect(stampedFilter).not.toContain('UserID IN');
    expect(assignNotif.Save).toHaveBeenCalledOnce();
    expect(slaNotif.Save).toHaveBeenCalledOnce();

    expect(sendNotificationMock).toHaveBeenCalledOnce();
    expect(sendNotificationMock.mock.calls[0][0]).toMatchObject({
      userId: 'U-REPORTER',
      typeNameOrId: ISSUE_NOTIFICATION_TYPES.STATUS_CHANGED.Name,
      priority: 'Low',
      needsAction: false,
      resourceRecordId: 'ISS-X',
    });
  });

  it('notifies Reporter AND Assignee (deduped, excluding actor) with Normal priority on reopen from Closed', async () => {
    baseState.IsSaved = true;
    baseState.IssueNumber = 'MJC-55';
    baseState.Title = 'Regression found';
    baseState.StatusID = 'S-PROG';
    baseState.ReporterPersonID = 'P-REP';
    baseState.AssigneeEntityID = 'ENT-PEOPLE';
    baseState.AssigneeRecordID = 'P-ENG';
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-CLOSED' };

    runViewHandler = (params) => {
      if (params.EntityName === 'MJ_BizApps_Common: People') {
        if (params.ExtraFilter?.includes('P-REP')) {
          return { Success: true, Results: [{ ID: 'P-REP', LinkedUserID: 'U-REPORTER', Email: 'rep@example.com' }] };
        }
        if (params.ExtraFilter?.includes('P-ENG')) {
          return { Success: true, Results: [{ ID: 'P-ENG', LinkedUserID: 'U-ENGINEER', Email: 'eng@example.com' }] };
        }
      }
      return { Success: true, Results: [] };
    };

    await new IssueEntityServer().Save();
    await fireSaveEvent();

    expect(sendNotificationMock).toHaveBeenCalledTimes(2);
    const calls = sendNotificationMock.mock.calls.map((c) => c[0]);
    expect(calls.map((c) => c.userId)).toEqual(['U-REPORTER', 'U-ENGINEER']);
    for (const c of calls) {
      expect(c.typeNameOrId).toBe(ISSUE_NOTIFICATION_TYPES.STATUS_CHANGED.Name);
      expect(c.priority).toBe('Normal');
      expect(c.needsAction).toBe(false);
    }
  });

  it('does not send Status Changed on intermediate active-to-active transitions', async () => {
    baseState.IsSaved = true;
    baseState.StatusID = 'S-PROG';
    baseState.ReporterPersonID = 'P-REP';
    fieldInfo['StatusID'] = { Dirty: true, OldValue: 'S-NEW' };

    await new IssueEntityServer().Save();
    await fireSaveEvent();

    expect(sendNotificationMock).not.toHaveBeenCalled();
  });
});
