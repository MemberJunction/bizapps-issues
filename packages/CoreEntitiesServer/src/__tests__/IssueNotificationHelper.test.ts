import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { UserInfo } from '@memberjunction/core';

vi.mock('@memberjunction/notifications', () => ({
  NotificationEngine: {
    Instance: {
      Config: vi.fn(async () => undefined),
      SendNotification: vi.fn(async () => ({
        success: true,
        deliveryChannels: { inApp: true, email: false, sms: false },
      })),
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
  EscapeSQLString: (value: string | null | undefined): string =>
    value == null ? '' : value.replace(/\0/g, '').replace(/'/g, "''"),
  UUIDsEqual: (a: string | null | undefined, b: string | null | undefined): boolean =>
    a != null && b != null && a.toLowerCase() === b.toLowerCase(),
}));

import {
  ISSUE_NOTIFICATION_TYPES,
  dedupeUserIds,
  extractMentionTokens,
  formatIssueLabel,
  isHighOrCriticalIssue,
  resolveAssigneeUserIDs,
  stampNotificationsActionCompleted,
} from '../IssueNotificationHelper.js';

const USER = { ID: 'U-SYS', Name: 'System', Email: 'sys@example.com' } as UserInfo;

beforeEach(() => {
  vi.clearAllMocks();
  runViewHandler = () => ({ Success: true, Results: [] });
});

describe('IssueNotificationHelper — pure utilities', () => {
  it('extracts structured UUID, email, and handle mentions without false-matching plain emails', () => {
    const body =
      'Contact support@cheese.org or ping @alice.smith, @bob@cheese.org, and @[Claire](12345678-1234-4123-8123-123456789abc).';
    const parsed = extractMentionTokens(body);
    expect(parsed.userIds).toEqual(['12345678-1234-4123-8123-123456789abc']);
    expect(parsed.emails).toEqual(['bob@cheese.org']);
    expect(parsed.handles).toEqual(['alice.smith']);
  });

  it('deduplicates user IDs case-insensitively and excludes actor', () => {
    expect(dedupeUserIds(['U-1', 'u-1', 'U-2', null, '  ', 'U-ACTOR'], 'u-actor')).toEqual(['U-1', 'U-2']);
  });

  it('detects High/Critical priority or severity and formats issue labels', () => {
    expect(isHighOrCriticalIssue('Critical', 'Low')).toBe(true);
    expect(isHighOrCriticalIssue('Low', 'High')).toBe(true);
    expect(isHighOrCriticalIssue('Medium', 'Low')).toBe(false);
    expect(formatIssueLabel('MJC-42', 'Crash on save')).toBe('MJC-42: Crash on save');
    expect(formatIssueLabel(null, 'Untracked')).toBe('Untracked');
  });
});

describe('IssueNotificationHelper — assignee resolution & ActionCompletedAt', () => {
  it('resolves People (Email fallback), Users, Roles, and skips AI Agents', async () => {
    runViewHandler = (params) => {
      if (params.EntityName === 'MJ_BizApps_Common: People') {
        return { Success: true, Results: [{ ID: 'P-1', LinkedUserID: null, Email: 'jane@example.com' }] };
      }
      if (params.EntityName === 'MJ: Users') {
        return { Success: true, Results: [{ ID: 'U-JANE', Email: 'jane@example.com', IsActive: true }] };
      }
      if (params.EntityName === 'MJ: User Roles') {
        return { Success: true, Results: [{ UserID: 'U-R1' }, { UserID: 'U-R2' }] };
      }
      return { Success: true, Results: [] };
    };

    expect(await resolveAssigneeUserIDs('ENT-PEOPLE', 'P-1', USER)).toEqual(['U-JANE']);
    expect(await resolveAssigneeUserIDs('ENT-USERS', 'U-DIRECT', USER)).toEqual(['U-DIRECT']);
    expect(await resolveAssigneeUserIDs('ENT-ROLES', 'ROLE-1', USER)).toEqual(['U-R1', 'U-R2']);
    expect(await resolveAssigneeUserIDs('ENT-AGENTS', 'AGENT-1', USER)).toEqual([]);
  });

  it('escapes SQL filters and fails gracefully on pre-Edge-10 schemas in stampNotificationsActionCompleted', async () => {
    let capturedFilter = '';
    runViewHandler = (params) => {
      capturedFilter = params.ExtraFilter ?? '';
      return { Success: false, Results: [], ErrorMessage: "Invalid column name 'ActionCompletedAt'" };
    };

    const count = await stampNotificationsActionCompleted(
      {
        resourceRecordId: "ISS-'1'",
        notificationTypeIds: [ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.ID],
        userIds: ["U-'2'"],
      },
      USER,
    );

    expect(count).toBe(0);
    expect(capturedFilter).toContain("ResourceRecordID='ISS-''1'''");
    expect(capturedFilter).toContain("UserID IN ('U-''2''')");
  });
});

describe('metadata/notification-types integrity', () => {
  const repoRoot = resolve(process.cwd(), '../..');

  it('defines all 4 required MJ: User Notification Types records and registers notification-types in directoryOrder', () => {
    const syncConfig = JSON.parse(readFileSync(resolve(repoRoot, 'metadata/.mj-sync.json'), 'utf8')) as {
      directoryOrder: string[];
    };
    expect(syncConfig.directoryOrder).toContain('notification-types');

    const records = JSON.parse(
      readFileSync(resolve(repoRoot, 'metadata/notification-types/.issues-notification-types.json'), 'utf8'),
    ) as Array<{ fields: Record<string, unknown>; primaryKey: { ID: string } }>;

    expect(records).toHaveLength(4);
    const byName = new Map(records.map((r) => [String(r.fields.Name), r]));

    expect(byName.get('Issues: Issue Assigned')?.fields).toMatchObject({
      DefaultPriority: 'Normal',
      Priority: 10,
      DefaultNeedsAction: true,
      DefaultInApp: true,
      DefaultEmail: true,
      DefaultSMS: false,
      Icon: 'fa-circle-exclamation',
      Color: '#7B1FA2',
      WrapInBrandKit: true,
    });
    expect(byName.get('Issues: Issue Assigned')?.primaryKey.ID).toBe(
      ISSUE_NOTIFICATION_TYPES.ISSUE_ASSIGNED.ID,
    );

    expect(byName.get('Issues: SLA Breaching / Breached')?.fields).toMatchObject({
      DefaultPriority: 'High',
      Priority: 5,
      DefaultNeedsAction: true,
      DefaultInApp: true,
      DefaultEmail: true,
      DefaultSMS: false,
      Icon: 'fa-stopwatch',
      Color: '#C62828',
      WrapInBrandKit: true,
    });
    expect(byName.get('Issues: SLA Breaching / Breached')?.primaryKey.ID).toBe(
      ISSUE_NOTIFICATION_TYPES.SLA_BREACHING_OR_BREACHED.ID,
    );

    expect(byName.get('Issues: Comment & Mention')?.fields).toMatchObject({
      DefaultPriority: 'Normal',
      Priority: 10,
      DefaultNeedsAction: false,
      DefaultInApp: true,
      DefaultEmail: false,
      DefaultSMS: false,
      Icon: 'fa-comment',
      Color: '#264FAF',
      WrapInBrandKit: true,
    });
    expect(byName.get('Issues: Comment & Mention')?.primaryKey.ID).toBe(
      ISSUE_NOTIFICATION_TYPES.COMMENT_AND_MENTION.ID,
    );

    expect(byName.get('Issues: Status Changed')?.fields).toMatchObject({
      DefaultPriority: 'Low',
      Priority: 20,
      DefaultNeedsAction: false,
      DefaultInApp: true,
      DefaultEmail: false,
      DefaultSMS: false,
      Icon: 'fa-circle-check',
      Color: '#2E7D32',
      WrapInBrandKit: true,
    });
    expect(byName.get('Issues: Status Changed')?.primaryKey.ID).toBe(
      ISSUE_NOTIFICATION_TYPES.STATUS_CHANGED.ID,
    );
  });
});
