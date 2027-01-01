import { describe, it, expect, beforeEach, vi } from 'vitest';

// ---------------------------------------------------------------------------
// IssueCommentEntityServer.Save() owns three guarantees:
//   1. INSERT — AuthorPersonID/AuthorEmail are stamped from ContextCurrentUser
//      (Person resolved via People.LinkedUserID with an Email fallback),
//      overriding whatever the client supplied.
//   2. UPDATE — authorship fields are immutable, and content edits (Body/
//      Source/IssueID) are rejected unless the context user IS the author.
//   3. POST-SAVE (INSERT) — emits `Issues: Comment & Mention` via
//      NotificationEngine to Reporter, Assignee(s), and @mentioned MJ users
//      (deduplicated, excluding the comment author).
// ---------------------------------------------------------------------------

const baseSaveMock = vi.fn(async () => true);

interface FieldInfo {
  Dirty: boolean;
  OldValue: string | null;
}
const fieldInfo: Record<string, FieldInfo> = {};

interface StubUser {
  ID: string;
  Name?: string;
  Email?: string;
}

const USER: StubUser = { ID: 'U-1', Name: 'Author One', Email: 'user@example.com' };

let savedHandler: ((event: { type: string }) => void) | null = null;

const baseState = {
  IsSaved: false,
  ID: 'CMT-1',
  IssueID: 'ISS-1',
  Body: 'hello',
  Source: 'internal' as 'inbound' | 'internal' | 'outbound',
  AuthorPersonID: null as string | null,
  AuthorEmail: null as string | null,
  ContextCurrentUser: USER as StubUser | undefined,
};

vi.mock('@mj-biz-apps/issues-entities', () => {
  class StubIssueCommentEntity {
    get IsSaved(): boolean { return baseState.IsSaved; }
    get ID(): string { return baseState.ID; }
    get IssueID(): string { return baseState.IssueID; }
    get Body(): string { return baseState.Body; }
    get Source(): 'inbound' | 'internal' | 'outbound' { return baseState.Source; }
    get AuthorPersonID(): string | null { return baseState.AuthorPersonID; }
    set AuthorPersonID(v: string | null) { baseState.AuthorPersonID = v; }
    get AuthorEmail(): string | null { return baseState.AuthorEmail; }
    set AuthorEmail(v: string | null) { baseState.AuthorEmail = v; }
    get ContextCurrentUser(): StubUser | undefined { return baseState.ContextCurrentUser; }
    get RunViewProviderToUse() { return undefined; }
    GetFieldByName(name: string): FieldInfo { return fieldInfo[name] ?? { Dirty: false, OldValue: null }; }
    RegisterEventHandler(h: (event: { type: string }) => void) { savedHandler = h; }
    async Save(): Promise<boolean> { return baseSaveMock(); }
  }
  return { mjBizAppsIssuesIssueCommentEntity: StubIssueCommentEntity };
});

const sendNotificationMock = vi.fn(async (_params: Record<string, unknown>, _user: unknown) => ({
  success: true,
  inAppNotificationId: 'NOTIF-CMT',
  deliveryChannels: { inApp: true, email: false, sms: false },
}));
vi.mock('@memberjunction/notifications', () => ({
  NotificationEngine: {
    Instance: {
      Config: vi.fn(async () => undefined),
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

let peopleRows: Array<{ ID: string; LinkedUserID: string | null; Email: string | null }> = [];
let runViewSuccess = true;
let lastRunViewParams: StubRunViewParams | null = null;
let customRunViewHandler: ((params: StubRunViewParams) => { Success: boolean; Results: unknown[]; ErrorMessage?: string } | null) | null = null;

const runViewMock = vi.fn(async (params: StubRunViewParams, _contextUser?: StubUser) => {
  lastRunViewParams = params;
  if (customRunViewHandler) {
    const custom = customRunViewHandler(params);
    if (custom !== null) {
      return custom;
    }
  }
  return {
    Success: runViewSuccess,
    Results: peopleRows,
    ErrorMessage: runViewSuccess ? undefined : 'boom',
  };
});

const metadataEntities = [
  { ID: 'ENT-PEOPLE', Name: 'MJ_BizApps_Common: People' },
  { ID: 'ENT-USERS', Name: 'MJ: Users' },
  { ID: 'ENT-ROLES', Name: 'MJ: Roles' },
];

vi.mock('@memberjunction/core', () => ({
  BaseEntity: class {},
  LogError: vi.fn(),
  Metadata: class {
    get Entities() {
      return metadataEntities;
    }
  },
  RunView: class {
    async RunView(params: StubRunViewParams, contextUser?: StubUser) {
      return runViewMock(params, contextUser);
    }
  },
}));
vi.mock('@memberjunction/global', () => ({
  RegisterClass: () => <T>(target: T): T => target,
  EscapeSQLString: (value: string | null | undefined): string =>
    value == null ? '' : value.replace(/\0/g, '').replace(/'/g, "''"),
  UUIDsEqual: (a: string | null | undefined, b: string | null | undefined): boolean =>
    a != null && b != null && a.toLowerCase() === b.toLowerCase(),
}));

import { IssueCommentEntityServer } from '../IssueCommentEntityServer.js';
import { ISSUE_NOTIFICATION_TYPES, ISSUES_APPLICATION_ID } from '../IssueNotificationHelper.js';

async function fireSaveEvent(): Promise<void> {
  savedHandler?.({ type: 'save' });
  await new Promise((r) => setTimeout(r, 20));
}

beforeEach(() => {
  vi.clearAllMocks();
  savedHandler = null;
  customRunViewHandler = null;
  for (const k of Object.keys(fieldInfo)) delete fieldInfo[k];
  Object.assign(baseState, {
    IsSaved: false,
    ID: 'CMT-1',
    IssueID: 'ISS-1',
    Body: 'hello',
    Source: 'internal' as const,
    AuthorPersonID: null,
    AuthorEmail: null,
    ContextCurrentUser: USER,
  });
  peopleRows = [];
  runViewSuccess = true;
  lastRunViewParams = null;
});

// ─── 1. Insert: server-stamped authorship ─────────────────────────────────────
describe('IssueCommentEntityServer — author stamping on insert', () => {
  it('stamps AuthorPersonID from the LinkedUserID-matched Person, overriding client values', async () => {
    baseState.AuthorPersonID = 'P-SPOOFED';
    baseState.AuthorEmail = 'spoof@example.com';
    peopleRows = [{ ID: 'P-REAL', LinkedUserID: 'U-1', Email: 'other@example.com' }];
    const ok = await new IssueCommentEntityServer().Save();
    expect(ok).toBe(true);
    expect(baseState.AuthorPersonID).toBe('P-REAL');
    expect(baseState.AuthorEmail).toBe('user@example.com');
    expect(baseSaveMock).toHaveBeenCalledOnce();
  });

  it('falls back to an Email-matched Person when no LinkedUserID matches', async () => {
    peopleRows = [{ ID: 'P-EMAIL', LinkedUserID: null, Email: 'USER@example.com' }];
    await new IssueCommentEntityServer().Save();
    expect(baseState.AuthorPersonID).toBe('P-EMAIL');
  });

  it('stamps AuthorPersonID null + AuthorEmail from the user when no Person exists', async () => {
    baseState.AuthorPersonID = 'P-SPOOFED';
    peopleRows = [];
    await new IssueCommentEntityServer().Save();
    expect(baseState.AuthorPersonID).toBeNull();
    expect(baseState.AuthorEmail).toBe('user@example.com');
  });

  it('treats a failed Person lookup as "no Person" (email still stamped)', async () => {
    runViewSuccess = false;
    await new IssueCommentEntityServer().Save();
    expect(baseState.AuthorPersonID).toBeNull();
    expect(baseState.AuthorEmail).toBe('user@example.com');
  });

  it('escapes NUL bytes and single quotes in the Person lookup filter', async () => {
    baseState.ContextCurrentUser = { ID: "U-1'bad\0", Email: "o'brien\0@example.com" };
    await new IssueCommentEntityServer().Save();
    expect(lastRunViewParams?.ExtraFilter).toBe(
      "LinkedUserID='U-1''bad' OR Email='o''brien@example.com'",
    );
  });

  it('rejects an insert with no context user', async () => {
    baseState.ContextCurrentUser = undefined;
    await expect(new IssueCommentEntityServer().Save()).rejects.toThrow(/context user/);
    expect(baseSaveMock).not.toHaveBeenCalled();
  });
});

// ─── 2. Update: immutable authorship + author-only content edits ─────────────
describe('IssueCommentEntityServer — update guards', () => {
  beforeEach(() => {
    baseState.IsSaved = true;
    baseState.AuthorPersonID = 'P-AUTHOR';
    baseState.AuthorEmail = 'author@example.com';
  });

  it('rejects any change to AuthorPersonID', async () => {
    fieldInfo['AuthorPersonID'] = { Dirty: true, OldValue: 'P-AUTHOR' };
    await expect(new IssueCommentEntityServer().Save()).rejects.toThrow(/immutable/);
    expect(baseSaveMock).not.toHaveBeenCalled();
  });

  it('rejects any change to AuthorEmail', async () => {
    fieldInfo['AuthorEmail'] = { Dirty: true, OldValue: 'author@example.com' };
    await expect(new IssueCommentEntityServer().Save()).rejects.toThrow(/immutable/);
    expect(baseSaveMock).not.toHaveBeenCalled();
  });

  it('rejects a Body edit when the context user is not the author', async () => {
    fieldInfo['Body'] = { Dirty: true, OldValue: 'hello' };
    peopleRows = [{ ID: 'P-SOMEONE-ELSE', LinkedUserID: 'U-1', Email: 'user@example.com' }];
    await expect(new IssueCommentEntityServer().Save()).rejects.toThrow(/only the comment's author/);
    expect(baseSaveMock).not.toHaveBeenCalled();
  });

  it('rejects a Source or IssueID edit when the context user is not the author', async () => {
    fieldInfo['Source'] = { Dirty: true, OldValue: 'internal' };
    peopleRows = [{ ID: 'P-SOMEONE-ELSE', LinkedUserID: 'U-1', Email: 'user@example.com' }];
    await expect(new IssueCommentEntityServer().Save()).rejects.toThrow(/only the comment's author/);
    expect(baseSaveMock).not.toHaveBeenCalled();
  });

  it('allows a Body edit when the context user maps to the author Person', async () => {
    fieldInfo['Body'] = { Dirty: true, OldValue: 'hello' };
    peopleRows = [{ ID: 'p-author', LinkedUserID: 'U-1', Email: 'user@example.com' }];
    const ok = await new IssueCommentEntityServer().Save();
    expect(ok).toBe(true);
    expect(baseSaveMock).toHaveBeenCalledOnce();
  });

  it('matches personless (email-only) authors on the authenticated email', async () => {
    baseState.AuthorPersonID = null;
    baseState.AuthorEmail = 'User@Example.com';
    fieldInfo['Body'] = { Dirty: true, OldValue: 'hello' };
    const ok = await new IssueCommentEntityServer().Save();
    expect(ok).toBe(true);
  });

  it('rejects edits to a personless comment when both emails are empty/whitespace', async () => {
    baseState.AuthorPersonID = null;
    baseState.AuthorEmail = '   ';
    baseState.ContextCurrentUser = { ID: 'U-2', Email: '   ' };
    fieldInfo['Body'] = { Dirty: true, OldValue: 'hello' };
    await expect(new IssueCommentEntityServer().Save()).rejects.toThrow(/only the comment's author/);
    expect(baseSaveMock).not.toHaveBeenCalled();
  });

  it('lets non-content updates through without an author check', async () => {
    const ok = await new IssueCommentEntityServer().Save();
    expect(ok).toBe(true);
    expect(runViewMock).not.toHaveBeenCalled();
  });

  it('rejects a content edit when there is no context user', async () => {
    baseState.ContextCurrentUser = undefined;
    fieldInfo['Body'] = { Dirty: true, OldValue: 'hello' };
    await expect(new IssueCommentEntityServer().Save()).rejects.toThrow(/only the comment's author/);
  });
});

// ─── 3. Post-save Comment & Mention notifications + dedup ─────────────────────
describe('IssueCommentEntityServer — Comment & Mention notifications', () => {
  it('notifies Reporter, Assignee, and @mentioned users (deduped, excluding author)', async () => {
    baseState.Body = 'Looping in @alice and @[Charlie](33333333-3333-4333-8333-333333333333) — please check.';
    baseState.ContextCurrentUser = { ID: 'U-AUTHOR', Name: 'Dana Author', Email: 'dana@example.com' };

    customRunViewHandler = (params) => {
      if (params.EntityName === 'MJ_BizApps_Issues: Issues') {
        return {
          Success: true,
          Results: [
            {
              ID: 'ISS-1',
              IssueNumber: 'MJC-12',
              Title: 'Export crash',
              ReporterPersonID: 'P-REP',
              ReporterEmail: null,
              AssigneeEntityID: 'ENT-PEOPLE',
              AssigneeRecordID: 'P-ALICE',
              AssigneeEntity: 'MJ_BizApps_Common: People',
            },
          ],
        };
      }
      if (params.EntityName === 'MJ_BizApps_Common: People') {
        if (params.ExtraFilter?.includes('P-REP')) {
          return { Success: true, Results: [{ ID: 'P-REP', LinkedUserID: 'U-REPORTER', Email: 'rep@example.com' }] };
        }
        if (params.ExtraFilter?.includes('P-ALICE')) {
          return { Success: true, Results: [{ ID: 'P-ALICE', LinkedUserID: 'U-ALICE', Email: 'alice@example.com' }] };
        }
        return { Success: true, Results: [{ ID: 'P-DANA', LinkedUserID: 'U-AUTHOR', Email: 'dana@example.com' }] };
      }
      if (params.EntityName === 'MJ: Users') {
        // @alice resolves to U-ALICE (who is ALSO the Assignee — must be deduplicated!)
        return {
          Success: true,
          Results: [{ ID: 'u-alice', Name: 'alice', Email: 'alice@example.com', IsActive: true }],
        };
      }
      return null;
    };

    await new IssueCommentEntityServer().Save();
    await fireSaveEvent();

    expect(sendNotificationMock).toHaveBeenCalledTimes(3);
    const byUser = new Map(sendNotificationMock.mock.calls.map((c) => [String(c[0].userId).toLowerCase(), c[0]]));
    expect([...byUser.keys()].sort()).toEqual([
      '33333333-3333-4333-8333-333333333333',
      'u-alice',
      'u-reporter',
    ]);

    // U-ALICE was both Assignee AND @mentioned -> single notification marked as mention
    expect(byUser.get('u-alice')).toMatchObject({
      typeNameOrId: ISSUE_NOTIFICATION_TYPES.COMMENT_AND_MENTION.Name,
      priority: 'Normal',
      needsAction: false,
      resourceRecordId: 'ISS-1',
      sourceApplicationId: ISSUES_APPLICATION_ID,
    });
    expect(String(byUser.get('u-alice')?.title)).toContain('Mentioned on MJC-12');
    expect(String(byUser.get('u-reporter')?.title)).toContain('New Comment on MJC-12');
  });

  it('excludes the comment author even when author is Reporter, Assignee, and self-mentioned', async () => {
    baseState.Body = 'Note to self @[Author](11111111-1111-4111-8111-111111111111)';
    baseState.ContextCurrentUser = {
      ID: '11111111-1111-4111-8111-111111111111',
      Name: 'Self Author',
      Email: 'self@example.com',
    };

    customRunViewHandler = (params) => {
      if (params.EntityName === 'MJ_BizApps_Issues: Issues') {
        return {
          Success: true,
          Results: [
            {
              ID: 'ISS-1',
              IssueNumber: 'MJC-12',
              Title: 'Self issue',
              ReporterPersonID: null,
              ReporterEmail: 'self@example.com',
              AssigneeEntityID: 'ENT-USERS',
              AssigneeRecordID: '11111111-1111-4111-8111-111111111111',
              AssigneeEntity: 'MJ: Users',
            },
          ],
        };
      }
      if (params.EntityName === 'MJ: Users') {
        return {
          Success: true,
          Results: [{ ID: '11111111-1111-4111-8111-111111111111', Email: 'self@example.com', IsActive: true }],
        };
      }
      return { Success: true, Results: [] };
    };

    await new IssueCommentEntityServer().Save();
    await fireSaveEvent();

    expect(sendNotificationMock).not.toHaveBeenCalled();
  });

  it('does not send notifications on comment update (edit)', async () => {
    baseState.IsSaved = true;
    baseState.AuthorPersonID = 'P-AUTHOR';
    baseState.AuthorEmail = 'user@example.com';
    fieldInfo['Body'] = { Dirty: true, OldValue: 'old' };
    peopleRows = [{ ID: 'P-AUTHOR', LinkedUserID: 'U-1', Email: 'user@example.com' }];

    await new IssueCommentEntityServer().Save();
    await fireSaveEvent();

    expect(sendNotificationMock).not.toHaveBeenCalled();
  });
});
