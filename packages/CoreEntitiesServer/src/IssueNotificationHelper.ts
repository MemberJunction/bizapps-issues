import {
  BaseEntity,
  IRunViewProvider,
  LogError,
  Metadata,
  RunView,
  UserInfo,
} from '@memberjunction/core';
import { EscapeSQLString, UUIDsEqual } from '@memberjunction/global';
import {
  NotificationEngine,
  type NotificationResult,
  type SendNotificationParams,
} from '@memberjunction/notifications';

/** MemberJunction Application ID for BizApps Issues (`metadata/applications/.issues-application.json`). */
export const ISSUES_APPLICATION_ID = '1D63E8A6-BFFA-4EA7-8231-7565CABBE53E';

/** Core entity name for BizApps Issues records. */
export const ISSUES_NOTIFICATION_ENTITY_NAME = 'MJ_BizApps_Issues: Issues';

/** MemberJunction Unified Inbox notification entity name (read/update via RunView only — never direct inserts). */
export const USER_NOTIFICATIONS_ENTITY_NAME = 'MJ: User Notifications';

const PEOPLE_ENTITY_NAME = 'MJ_BizApps_Common: People';
const USERS_ENTITY_NAME = 'MJ: Users';
const USER_ROLES_ENTITY_NAME = 'MJ: User Roles';
const APPLICATION_ROLES_ENTITY_NAME = 'MJ: Application Roles';
const ENTITIES_ENTITY_NAME = 'MJ: Entities';

/**
 * Canonical `MJ: User Notification Types` metadata catalog shipped by `bizapps-issues`
 * (`metadata/notification-types/.issues-notification-types.json`).
 */
export const ISSUE_NOTIFICATION_TYPES = Object.freeze({
  ISSUE_ASSIGNED: {
    Name: 'Issues: Issue Assigned',
    ID: '4B6E1D90-3A74-4F2C-9E51-82C4A01F6B11',
  },
  SLA_BREACHING_OR_BREACHED: {
    Name: 'Issues: SLA Breaching / Breached',
    ID: '7C92E4A1-6D18-4B3F-A742-95E8D12C7A22',
  },
  COMMENT_AND_MENTION: {
    Name: 'Issues: Comment & Mention',
    ID: '2D4F8B63-9E25-4C1A-8B64-31A7F54E9C33',
  },
  STATUS_CHANGED: {
    Name: 'Issues: Status Changed',
    ID: '9E1A5C74-2B86-4D9E-B375-64F2C83A1D44',
  },
} as const);

/** Edge 10 Unified Inbox priority level. */
export type NotificationPriorityLevel = 'Low' | 'Normal' | 'High';

/**
 * Typed wrapper extending `SendNotificationParams` with Edge 10 Unified Inbox
 * properties so callers compile cleanly on `6.3.0-edge.4`–`edge.8` while
 * forwarding Edge 10 fields natively at runtime.
 */
export interface UnifiedInboxNotificationParams extends SendNotificationParams {
  priority?: NotificationPriorityLevel;
  needsAction?: boolean;
  resourceEntityName?: string;
  sourceApplicationId?: string;
  allowFallbackEmail?: boolean;
}

/** Options for stamping `ActionCompletedAt` on open Unified Inbox notifications. */
export interface StampActionCompletedOptions {
  /** Primary key of the domain record (`ResourceRecordID`). */
  resourceRecordId: string;
  /** Optional `NotificationTypeID` allow-list. */
  notificationTypeIds?: readonly string[];
  /** Optional recipient `UserID` allow-list. */
  userIds?: readonly string[];
  /** Completion timestamp (defaults to `new Date()`). */
  completedAt?: Date;
}

/**
 * Dispatches a single notification through `NotificationEngine.Instance.SendNotification(...)`.
 * Never directly instantiates or writes `MJ: User Notifications` entities.
 * Failures are logged and swallowed so domain saves are never disrupted.
 */
export async function sendIssueNotification(
  params: UnifiedInboxNotificationParams,
  contextUser: UserInfo,
): Promise<NotificationResult | null> {
  try {
    await NotificationEngine.Instance.Config(false, contextUser);
    return await NotificationEngine.Instance.SendNotification(
      params as SendNotificationParams,
      contextUser,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    LogError(
      `IssueNotificationHelper.sendIssueNotification: failed to send '${params.typeNameOrId}' to user ${params.userId}: ${msg}`,
    );
    return null;
  }
}

/**
 * Stamps `ActionCompletedAt` on matching open (`ActionCompletedAt IS NULL`) Unified Inbox
 * notifications for the given `ResourceRecordID`.
 *
 * Uses `RunView` (`ResultType: 'entity_object'`) and `row.Set('ActionCompletedAt', now)` so
 * it works cleanly both before and after Edge 10 codegen, and fails gracefully (logging
 * errors without throwing) on pre-Edge-10 schemas where `ActionCompletedAt` may not yet exist.
 */
export async function stampNotificationsActionCompleted(
  options: StampActionCompletedOptions,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<number> {
  const { resourceRecordId, notificationTypeIds, userIds } = options;
  if (!resourceRecordId) {
    return 0;
  }

  const now = options.completedAt ?? new Date();
  const clauses: string[] = [
    `ResourceRecordID='${EscapeSQLString(resourceRecordId)}'`,
    'ActionCompletedAt IS NULL',
  ];

  if (notificationTypeIds && notificationTypeIds.length > 0) {
    const escapedTypes = notificationTypeIds.map((id) => `'${EscapeSQLString(id)}'`).join(', ');
    clauses.push(`NotificationTypeID IN (${escapedTypes})`);
  }

  if (userIds && userIds.length > 0) {
    const escapedUsers = userIds.map((id) => `'${EscapeSQLString(id)}'`).join(', ');
    clauses.push(`UserID IN (${escapedUsers})`);
  }

  try {
    const rv = new RunView(provider);
    const result = await rv.RunView<BaseEntity>(
      {
        EntityName: USER_NOTIFICATIONS_ENTITY_NAME,
        ExtraFilter: clauses.join(' AND '),
        ResultType: 'entity_object',
      },
      contextUser,
    );

    if (!result.Success) {
      LogError(
        `IssueNotificationHelper.stampNotificationsActionCompleted: RunView failed for record ${resourceRecordId}: ${result.ErrorMessage ?? 'unknown error'}`,
      );
      return 0;
    }

    const rows = result.Results ?? [];
    let stampedCount = 0;
    for (const row of rows) {
      try {
        row.Set('ActionCompletedAt', now);
        const saved = await row.Save();
        if (saved) {
          stampedCount++;
        } else {
          LogError(
            `IssueNotificationHelper.stampNotificationsActionCompleted: Save failed for notification ${String(row.Get('ID') ?? '')}`,
          );
        }
      } catch (rowErr) {
        const msg = rowErr instanceof Error ? rowErr.message : String(rowErr);
        LogError(
          `IssueNotificationHelper.stampNotificationsActionCompleted: error stamping notification on record ${resourceRecordId}: ${msg}`,
        );
      }
    }
    return stampedCount;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    LogError(
      `IssueNotificationHelper.stampNotificationsActionCompleted: failed for record ${resourceRecordId}: ${msg}`,
    );
    return 0;
  }
}

/**
 * Deduplicates an iterable of user IDs case-insensitively and optionally excludes an actor user ID.
 */
export function dedupeUserIds(
  ids: Iterable<string | null | undefined>,
  excludeUserId?: string | null,
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of ids) {
    const id = raw?.trim();
    if (!id) {
      continue;
    }
    if (excludeUserId && UUIDsEqual(id, excludeUserId)) {
      continue;
    }
    const key = id.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      out.push(id);
    }
  }
  return out;
}

/**
 * Returns true when an issue's Priority or Severity warrants High runtime notification priority.
 */
export function isHighOrCriticalIssue(
  priority: string | null | undefined,
  severity: string | null | undefined,
): boolean {
  const highValues = new Set(['critical', 'high']);
  const p = priority?.trim().toLowerCase() ?? '';
  const s = severity?.trim().toLowerCase() ?? '';
  return highValues.has(p) || highValues.has(s);
}

/**
 * Formats a concise human-readable issue label (e.g., `MJC-42: Checkout timeout`).
 */
export function formatIssueLabel(
  issueNumber: string | null | undefined,
  title: string | null | undefined,
): string {
  const num = issueNumber?.trim() ?? '';
  const text = title?.trim() ?? '';
  if (num && text) {
    return `${num}: ${text}`;
  }
  return num || text || 'Issue';
}

/**
 * Resolves an MJ User ID from an email address via `MJ: Users`.
 */
export async function resolveUserIDFromEmail(
  email: string | null | undefined,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<string | null> {
  const trimmed = email?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const rv = new RunView(provider);
    const result = await rv.RunView<{ ID: string; Email: string | null; IsActive?: boolean | null }>(
      {
        EntityName: USERS_ENTITY_NAME,
        ExtraFilter: `Email='${EscapeSQLString(trimmed)}'`,
        Fields: ['ID', 'Email', 'IsActive'],
        ResultType: 'simple',
      },
      contextUser,
    );
    if (!result.Success) {
      LogError(`IssueNotificationHelper.resolveUserIDFromEmail: lookup failed: ${result.ErrorMessage ?? 'unknown error'}`);
      return null;
    }
    const rows = result.Results ?? [];
    const active = rows.find((r) => r.IsActive !== false);
    return (active ?? rows[0])?.ID ?? null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    LogError(`IssueNotificationHelper.resolveUserIDFromEmail: error: ${msg}`);
    return null;
  }
}

/**
 * Resolves an MJ User ID from a `MJ_BizApps_Common: People` record ID (prefers `LinkedUserID`,
 * falls back to matching `People.Email` in `MJ: Users`).
 */
export async function resolveUserIDFromPersonID(
  personId: string | null | undefined,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<string | null> {
  const trimmed = personId?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const rv = new RunView(provider);
    const result = await rv.RunView<{ ID: string; LinkedUserID: string | null; Email: string | null }>(
      {
        EntityName: PEOPLE_ENTITY_NAME,
        ExtraFilter: `ID='${EscapeSQLString(trimmed)}'`,
        Fields: ['ID', 'LinkedUserID', 'Email'],
        ResultType: 'simple',
      },
      contextUser,
    );
    if (!result.Success) {
      LogError(`IssueNotificationHelper.resolveUserIDFromPersonID: lookup failed for person ${trimmed}: ${result.ErrorMessage ?? 'unknown error'}`);
      return null;
    }
    const row = result.Results?.[0];
    if (!row) {
      return null;
    }
    if (row.LinkedUserID?.trim()) {
      return row.LinkedUserID.trim();
    }
    if (row.Email?.trim()) {
      return resolveUserIDFromEmail(row.Email, contextUser, provider);
    }
    return null;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    LogError(`IssueNotificationHelper.resolveUserIDFromPersonID: error for person ${trimmed}: ${msg}`);
    return null;
  }
}

/**
 * Resolves all MJ User IDs holding a given `MJ: Roles` ID via `MJ: User Roles`.
 */
export async function resolveRoleHolderUserIDs(
  roleId: string | null | undefined,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<string[]> {
  const trimmed = roleId?.trim();
  if (!trimmed) {
    return [];
  }
  try {
    const rv = new RunView(provider);
    const result = await rv.RunView<{ UserID: string | null }>(
      {
        EntityName: USER_ROLES_ENTITY_NAME,
        ExtraFilter: `RoleID='${EscapeSQLString(trimmed)}'`,
        Fields: ['UserID'],
        ResultType: 'simple',
      },
      contextUser,
    );
    if (!result.Success) {
      LogError(`IssueNotificationHelper.resolveRoleHolderUserIDs: lookup failed for role ${trimmed}: ${result.ErrorMessage ?? 'unknown error'}`);
      return [];
    }
    return dedupeUserIds((result.Results ?? []).map((r) => r.UserID));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    LogError(`IssueNotificationHelper.resolveRoleHolderUserIDs: error for role ${trimmed}: ${msg}`);
    return [];
  }
}

/**
 * Resolves an MJ Entity's canonical name from its ID using the Metadata cache first,
 * falling back to `RunView` on `MJ: Entities`.
 */
export async function resolveEntityNameByID(
  entityId: string | null | undefined,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<string | null> {
  const trimmed = entityId?.trim();
  if (!trimmed) {
    return null;
  }
  try {
    const md = new Metadata();
    const cached = md.Entities?.find((e) => UUIDsEqual(e.ID, trimmed));
    if (cached?.Name) {
      return cached.Name;
    }
  } catch {
    // Metadata provider may be uninitialized in isolated test contexts; fall through to RunView.
  }

  try {
    const rv = new RunView(provider);
    const result = await rv.RunView<{ ID: string; Name: string | null }>(
      {
        EntityName: ENTITIES_ENTITY_NAME,
        ExtraFilter: `ID='${EscapeSQLString(trimmed)}'`,
        Fields: ['ID', 'Name'],
        ResultType: 'simple',
      },
      contextUser,
    );
    if (!result.Success) {
      return null;
    }
    return result.Results?.[0]?.Name ?? null;
  } catch {
    return null;
  }
}

/**
 * Resolves the human MJ User ID(s) corresponding to an issue's polymorphic assignee:
 * - `MJ_BizApps_Common: People` → Person's LinkedUserID (or Email match in `MJ: Users`)
 * - `MJ: Users` → direct `AssigneeRecordID`
 * - `MJ: Roles` → all role holders from `MJ: User Roles`
 * - `MJ: AI Agents` / other entities → `[]` (no human inbox notification)
 */
export async function resolveAssigneeUserIDs(
  assigneeEntityID: string | null | undefined,
  assigneeRecordID: string | null | undefined,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
  knownEntityName?: string | null,
): Promise<string[]> {
  const entityId = assigneeEntityID?.trim();
  const recordId = assigneeRecordID?.trim();
  if (!entityId || !recordId) {
    return [];
  }

  const entityName =
    knownEntityName?.trim() || (await resolveEntityNameByID(entityId, contextUser, provider));
  if (!entityName) {
    return [];
  }

  const normalized = entityName.trim().toLowerCase();
  if (normalized === 'mj: users' || normalized === 'users') {
    return [recordId];
  }
  if (normalized === 'mj_bizapps_common: people' || normalized === 'people') {
    const userId = await resolveUserIDFromPersonID(recordId, contextUser, provider);
    return userId ? [userId] : [];
  }
  if (normalized === 'mj: roles' || normalized === 'roles') {
    return resolveRoleHolderUserIDs(recordId, contextUser, provider);
  }
  return [];
}

/**
 * Resolves the MJ User ID for an issue's reporter (prefers `ReporterPersonID`, falls back to `ReporterEmail`).
 */
export async function resolveReporterUserID(
  reporterPersonID: string | null | undefined,
  reporterEmail: string | null | undefined,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<string | null> {
  if (reporterPersonID?.trim()) {
    const fromPerson = await resolveUserIDFromPersonID(reporterPersonID, contextUser, provider);
    if (fromPerson) {
      return fromPerson;
    }
  }
  if (reporterEmail?.trim()) {
    return resolveUserIDFromEmail(reporterEmail, contextUser, provider);
  }
  return null;
}

/** Parsed `@mention` tokens extracted from a comment body. */
export interface ParsedMentionTokens {
  /** Direct UUID mentions from structured syntax `@[Name](uuid)`. */
  userIds: string[];
  /** Explicit email mentions such as `@alice@example.com`. */
  emails: string[];
  /** Handle mentions such as `@alice` or `@alice.smith`. */
  handles: string[];
}

const STRUCTURED_MENTION_PATTERN = /@\[[^\]]+\]\(([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})\)/g;
const EMAIL_MENTION_PATTERN = /(^|[^\w@])@([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g;
const HANDLE_MENTION_PATTERN = /(^|[^\w@])@([A-Za-z0-9][A-Za-z0-9._-]{1,63})(?![\w@.-])/g;

/**
 * Pure parser that extracts `@mention` references from a comment body without matching plain email addresses.
 */
export function extractMentionTokens(body: string | null | undefined): ParsedMentionTokens {
  const userIds: string[] = [];
  const emails: string[] = [];
  const handles: string[] = [];

  if (!body || !body.includes('@')) {
    return { userIds, emails, handles };
  }

  let stripped = body;
  for (const match of body.matchAll(STRUCTURED_MENTION_PATTERN)) {
    if (match[1]) {
      userIds.push(match[1]);
    }
  }
  stripped = stripped.replace(STRUCTURED_MENTION_PATTERN, ' ');

  for (const match of stripped.matchAll(EMAIL_MENTION_PATTERN)) {
    if (match[2]) {
      emails.push(match[2].toLowerCase());
    }
  }
  stripped = stripped.replace(EMAIL_MENTION_PATTERN, '$1 ');

  for (const match of stripped.matchAll(HANDLE_MENTION_PATTERN)) {
    if (match[2]) {
      handles.push(match[2].toLowerCase());
    }
  }

  return {
    userIds: dedupeUserIds(userIds),
    emails: Array.from(new Set(emails)),
    handles: Array.from(new Set(handles)),
  };
}

/**
 * Resolves all `@mentioned` MJ User IDs from a comment body.
 */
export async function resolveMentionedUserIDs(
  body: string | null | undefined,
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<string[]> {
  const tokens = extractMentionTokens(body);
  const resolved: string[] = [...tokens.userIds];

  if (tokens.emails.length === 0 && tokens.handles.length === 0) {
    return dedupeUserIds(resolved);
  }

  const filterClauses: string[] = [];
  for (const email of tokens.emails) {
    filterClauses.push(`Email='${EscapeSQLString(email)}'`);
  }
  for (const handle of tokens.handles) {
    const escaped = EscapeSQLString(handle);
    filterClauses.push(`Name='${escaped}'`);
    filterClauses.push(`Email LIKE '${escaped}@%'`);
    if (handle.includes('.')) {
      const spaced = EscapeSQLString(handle.replace(/\./g, ' '));
      filterClauses.push(`Name='${spaced}'`);
    }
  }

  try {
    const rv = new RunView(provider);
    const result = await rv.RunView<{ ID: string; IsActive?: boolean | null }>(
      {
        EntityName: USERS_ENTITY_NAME,
        ExtraFilter: filterClauses.join(' OR '),
        Fields: ['ID', 'Name', 'Email', 'IsActive'],
        ResultType: 'simple',
      },
      contextUser,
    );
    if (!result.Success) {
      LogError(`IssueNotificationHelper.resolveMentionedUserIDs: lookup failed: ${result.ErrorMessage ?? 'unknown error'}`);
      return dedupeUserIds(resolved);
    }
    for (const row of result.Results ?? []) {
      if (row.IsActive !== false && row.ID) {
        resolved.push(row.ID);
      }
    }
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    LogError(`IssueNotificationHelper.resolveMentionedUserIDs: error: ${msg}`);
  }

  return dedupeUserIds(resolved);
}

/**
 * Resolves Queue Lead MJ User IDs from admin application roles (`CanAdmin = 1`)
 * configured for the BizApps Issues application (`ISSUES_APPLICATION_ID`).
 */
export async function resolveQueueLeadUserIDs(
  contextUser: UserInfo,
  provider?: IRunViewProvider,
): Promise<string[]> {
  try {
    const rv = new RunView(provider);
    const appRolesResult = await rv.RunView<{ RoleID: string | null }>(
      {
        EntityName: APPLICATION_ROLES_ENTITY_NAME,
        ExtraFilter: `ApplicationID='${EscapeSQLString(ISSUES_APPLICATION_ID)}' AND CanAdmin=1`,
        Fields: ['RoleID'],
        ResultType: 'simple',
      },
      contextUser,
    );
    if (!appRolesResult.Success) {
      LogError(
        `IssueNotificationHelper.resolveQueueLeadUserIDs: Application Roles lookup failed: ${appRolesResult.ErrorMessage ?? 'unknown error'}`,
      );
      return [];
    }

    const roleIds = dedupeUserIds((appRolesResult.Results ?? []).map((r) => r.RoleID));
    const userIds: string[] = [];
    for (const roleId of roleIds) {
      const holders = await resolveRoleHolderUserIDs(roleId, contextUser, provider);
      userIds.push(...holders);
    }
    return dedupeUserIds(userIds);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    LogError(`IssueNotificationHelper.resolveQueueLeadUserIDs: error: ${msg}`);
    return [];
  }
}
