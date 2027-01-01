import { describe, it, expect, beforeEach, vi } from 'vitest';
import type { UserInfo } from '@memberjunction/core';

const sendNotificationMock = vi.fn(async (_params: Record<string, unknown>, _user: unknown) => ({
  success: true,
  inAppNotificationId: 'N-SLA-1',
  deliveryChannels: { inApp: true, email: true, sms: false },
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

const metadataEntities = [
  { ID: 'ENT-PEOPLE', Name: 'MJ_BizApps_Common: People' },
  { ID: 'ENT-USERS', Name: 'MJ: Users' },
  { ID: 'ENT-ROLES', Name: 'MJ: Roles' },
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
  DEFAULT_SLA_WARNING_WINDOW_MS,
  IssueSlaNotifier,
  evaluateIssueSlaAlerts,
  type IssueSlaRecord,
} from '../IssueSlaNotifier.js';
import {
  ISSUES_APPLICATION_ID,
  ISSUE_NOTIFICATION_TYPES,
} from '../IssueNotificationHelper.js';

const SYSTEM_USER = { ID: 'U-SYS', Name: 'System', Email: 'sys@example.com' } as UserInfo;

beforeEach(() => {
  vi.clearAllMocks();
  runViewHandler = () => ({ Success: true, Results: [] });
});

describe('evaluateIssueSlaAlerts', () => {
  const now = new Date('2026-12-31T12:00:00.000Z');

  it('returns empty for resolved or closed issues even with past due dates', () => {
    const resolved: IssueSlaRecord = {
      ID: 'ISS-1',
      FirstResponseDueAt: '2026-12-30T12:00:00.000Z',
      ResolutionDueAt: '2026-12-30T12:00:00.000Z',
      ResolvedAt: '2026-12-31T10:00:00.000Z',
    };
    const closed: IssueSlaRecord = {
      ID: 'ISS-2',
      ResolutionDueAt: '2026-12-30T12:00:00.000Z',
      ClosedAt: '2026-12-31T10:00:00.000Z',
    };
    expect(evaluateIssueSlaAlerts(resolved, now)).toEqual([]);
    expect(evaluateIssueSlaAlerts(closed, now)).toEqual([]);
  });

  it('classifies Breached, Breaching (within warning window), and ignores On-Track or completed milestones', () => {
    const issue: IssueSlaRecord = {
      ID: 'ISS-3',
      FirstResponseDueAt: '2026-12-31T10:00:00.000Z', // 2h ago -> Breached
      FirstRespondedAt: null,
      ResolutionDueAt: '2026-12-31T18:00:00.000Z', // 6h ahead (within 24h) -> Breaching
      ResolvedAt: null,
    };
    const findings = evaluateIssueSlaAlerts(issue, now, DEFAULT_SLA_WARNING_WINDOW_MS);
    expect(findings).toHaveLength(2);
    expect(findings[0]).toMatchObject({ Milestone: 'FirstResponse', Stage: 'Breached' });
    expect(findings[1]).toMatchObject({ Milestone: 'Resolution', Stage: 'Breaching' });

    const onTrack: IssueSlaRecord = {
      ID: 'ISS-4',
      FirstResponseDueAt: '2026-12-31T10:00:00.000Z',
      FirstRespondedAt: '2026-12-31T09:00:00.000Z', // already met
      ResolutionDueAt: '2027-01-03T12:00:00.000Z', // 72h ahead -> on track
    };
    expect(evaluateIssueSlaAlerts(onTrack, now, DEFAULT_SLA_WARNING_WINDOW_MS)).toEqual([]);
  });
});

describe('IssueSlaNotifier — alerting & idempotent dedup', () => {
  const now = new Date('2026-12-31T12:00:00.000Z');

  it('emits High priority NeedsAction alerts to Assignee and Queue Leads (deduplicated) and skips repeats on re-sweep', async () => {
    const notifier = new IssueSlaNotifier();
    const issue: IssueSlaRecord = {
      ID: 'ISS-SLA-1',
      IssueNumber: 'COLD-CHAIN-7',
      Title: 'Reefer excursion',
      AssigneeEntityID: 'ENT-USERS',
      AssigneeRecordID: 'U-ASSIGNEE',
      ResolutionDueAt: '2026-12-31T16:00:00.000Z', // Breaching (4h left)
    };

    const firstSweep = await notifier.RunSweep(SYSTEM_USER, {
      Now: now,
      Issues: [issue],
      QueueLeadUserIDs: ['U-LEAD', 'u-assignee'], // overlaps with Assignee -> must dedup
    });

    expect(firstSweep).toEqual({
      IssuesEvaluated: 1,
      AlertsSent: 2,
      AlertsSkippedDuplicate: 0,
      Errors: [],
    });

    expect(sendNotificationMock).toHaveBeenCalledTimes(2);
    const recipients = sendNotificationMock.mock.calls.map((c) => c[0].userId);
    expect(recipients).toEqual(['U-ASSIGNEE', 'U-LEAD']);
    for (const [params] of sendNotificationMock.mock.calls) {
      expect(params).toMatchObject({
        typeNameOrId: ISSUE_NOTIFICATION_TYPES.SLA_BREACHING_OR_BREACHED.Name,
        priority: 'High',
        needsAction: true,
        resourceRecordId: 'ISS-SLA-1',
        resourceEntityName: 'MJ_BizApps_Issues: Issues',
        sourceApplicationId: ISSUES_APPLICATION_ID,
      });
    }

    // Immediate repeated sweep must send ZERO duplicates!
    sendNotificationMock.mockClear();
    const secondSweep = await notifier.RunSweep(SYSTEM_USER, {
      Now: now,
      Issues: [issue],
      QueueLeadUserIDs: ['U-LEAD', 'U-ASSIGNEE'],
    });
    expect(secondSweep).toEqual({
      IssuesEvaluated: 1,
      AlertsSent: 0,
      AlertsSkippedDuplicate: 2,
      Errors: [],
    });
    expect(sendNotificationMock).not.toHaveBeenCalled();

    // Escalation from Breaching -> Breached emits ONCE per recipient, then stops again.
    const afterBreach = new Date('2026-12-31T17:00:00.000Z');
    const escalationSweep = await notifier.RunSweep(SYSTEM_USER, {
      Now: afterBreach,
      Issues: [issue],
      QueueLeadUserIDs: ['U-LEAD'],
    });
    expect(escalationSweep.AlertsSent).toBe(2);
    expect(String(sendNotificationMock.mock.calls[0][0].title)).toContain('SLA Breached');

    sendNotificationMock.mockClear();
    const repeatBreachSweep = await notifier.RunSweep(SYSTEM_USER, {
      Now: new Date('2026-12-31T18:00:00.000Z'),
      Issues: [issue],
      QueueLeadUserIDs: ['U-LEAD'],
    });
    expect(repeatBreachSweep.AlertsSent).toBe(0);
    expect(repeatBreachSweep.AlertsSkippedDuplicate).toBe(2);
  });

  it('deduplicates across fresh notifier instances using persistent open MJ: User Notifications rows', async () => {
    const freshNotifier = new IssueSlaNotifier();
    const issue: IssueSlaRecord = {
      ID: 'ISS-PERSIST-1',
      IssueNumber: 'MJC-88',
      Title: 'Persistent dedup test',
      AssigneeEntityID: 'ENT-USERS',
      AssigneeRecordID: 'U-ENG',
      FirstResponseDueAt: '2026-12-31T10:00:00.000Z', // Breached
    };

    runViewHandler = (params) => {
      if (params.EntityName === 'MJ: User Notifications') {
        return {
          Success: true,
          Results: [
            {
              UserID: 'U-ENG',
              Title: 'SLA Breached: MJC-88: Persistent dedup test (First Response)',
              ResourceConfiguration: JSON.stringify({
                issueId: 'ISS-PERSIST-1',
                milestone: 'FirstResponse',
                slaState: 'Breached',
              }),
            },
          ],
        };
      }
      return { Success: true, Results: [] };
    };

    const result = await freshNotifier.RunSweep(SYSTEM_USER, {
      Now: now,
      Issues: [issue],
      QueueLeadUserIDs: ['U-LEAD'], // U-LEAD has not been notified yet; U-ENG already has
    });

    expect(result.AlertsSent).toBe(1);
    expect(result.AlertsSkippedDuplicate).toBe(1);
    expect(sendNotificationMock).toHaveBeenCalledOnce();
    expect(sendNotificationMock.mock.calls[0][0].userId).toBe('U-LEAD');
  });

  it('loads open SLA issues and resolves Queue Leads from Application Roles when not passed explicitly', async () => {
    const notifier = new IssueSlaNotifier();
    runViewHandler = (params) => {
      if (params.EntityName === 'MJ_BizApps_Issues: Issues') {
        return {
          Success: true,
          Results: [
            {
              ID: 'ISS-DB-1',
              IssueNumber: 'MJC-101',
              Title: 'DB loaded SLA issue',
              ResolutionDueAt: '2026-12-31T11:00:00.000Z',
            },
          ],
        };
      }
      if (params.EntityName === 'MJ: Application Roles') {
        return { Success: true, Results: [{ RoleID: 'ROLE-ADMIN' }] };
      }
      if (params.EntityName === 'MJ: User Roles' && params.ExtraFilter?.includes('ROLE-ADMIN')) {
        return { Success: true, Results: [{ UserID: 'U-QUEUE-LEAD' }] };
      }
      return { Success: true, Results: [] };
    };

    const result = await notifier.RunSweep(SYSTEM_USER, { Now: now });
    expect(result.IssuesEvaluated).toBe(1);
    expect(result.AlertsSent).toBe(1);
    expect(sendNotificationMock.mock.calls[0][0].userId).toBe('U-QUEUE-LEAD');
  });
});
