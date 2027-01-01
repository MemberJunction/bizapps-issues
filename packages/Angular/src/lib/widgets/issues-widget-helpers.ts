import {
  CompositeKey,
  EntityInfo,
  IMetadataProvider,
  LogError,
  RunView,
  RunViewParams,
  RunViewResult,
  UserInfo,
} from '@memberjunction/core';
import { EscapeSQLString, NormalizeUUID, UUIDsEqual } from '@memberjunction/global';
import {
  WIDGET_SURFACES,
  type JsonObject,
  type WidgetHostContext,
  type WidgetHostProps,
  type WidgetSurface,
} from '@memberjunction/interactive-component-types';
import {
  BuildWidgetDiscoveryFromCompiledClass,
  type PanelConfig,
  type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { IssueEngineBase, type mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import {
  MapIssuePriorityToTone,
  MapIssueStatusLabel,
  MapIssueStatusToTone,
  type IssueBadgeTone,
} from '../pages/issues-presentation';

/** Shared `--mj-*` CSS layout tokens for Issues compiled Angular widgets. */
export const ISSUES_WIDGET_SHARED_CSS = `
:host {
  display: block;
  height: 100%;
}

.mji-widget-shell {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-3);
  height: 100%;
  overflow-y: auto;
  color: var(--mj-text-primary);
}

.mji-widget-metrics {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: var(--mj-space-2);
}

.mji-widget-metric-card {
  display: block;
}

.mji-widget-rows {
  min-height: 0;
  flex: 0 0 auto;
}

.mji-widget-row-body {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: var(--mj-space-1);
}

.mji-widget-row-title {
  font-size: var(--mj-text-sm);
  font-weight: var(--mj-font-medium);
  color: var(--mj-text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mji-widget-row-meta {
  font-size: var(--mj-text-xs);
  color: var(--mj-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mji-widget-row-trailing {
  display: inline-flex;
  align-items: center;
  gap: var(--mj-space-2);
  flex-shrink: 0;
  flex-wrap: wrap;
}

.mji-widget-state-text {
  font-size: var(--mj-text-sm);
  color: var(--mj-text-secondary);
}

@media (max-width: 480px) {
  .mji-widget-metrics {
    grid-template-columns: 1fr;
  }

  .mji-widget-rows mj-row,
  .mji-widget-rows .mj-row {
    flex-wrap: wrap;
    align-items: flex-start;
    gap: var(--mj-space-2);
  }

  .mji-widget-row-trailing {
    flex-basis: 100%;
    justify-content: flex-start;
  }
}
`;

/** Canonical source app / namespace identifier for BizApps Issues widgets. */
export const ISSUES_SOURCE_APP = 'Issues';

/** ClassFactory key for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_CLASS = 'IssuesOpenQueueWidget';

/** ClassFactory key for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_CLASS = 'IssuesMyAssignedWidget';

/** Operation name logged on Open Queue widget load failures. */
export const OPEN_QUEUE_LOG_OPERATION = 'IssuesOpenQueueWidget: load queue';

/** Operation name logged on My Assigned widget load failures. */
export const MY_ASSIGNED_LOG_OPERATION = 'IssuesMyAssignedWidget: load assigned issues';

/** Default top-N issue rows shown in Issues widgets. */
export const DEFAULT_ISSUES_WIDGET_MAX_ITEMS = 5;

/** Maximum rows fetched for summary aggregation in a single lightweight widget query. */
export const DEFAULT_ISSUES_WIDGET_FETCH_LIMIT = 100;

/** Canonical supported surfaces for the Open Issue Queue widget. */
export const OPEN_QUEUE_SUPPORTED_SURFACES: readonly WidgetSurface[] = [
  'home',
  'dashboard',
  'desktop-widget',
];

/** Canonical supported surfaces for the My Assigned Issues widget. */
export const MY_ASSIGNED_SUPPORTED_SURFACES: readonly WidgetSurface[] = [
  'home',
  'dashboard',
  'tray',
  'companion',
];

/** Priority union derived directly from the generated Issues entity. */
export type IssuePriority = mjBizAppsIssuesIssueEntity['Priority'];

/** Severity union derived directly from the generated Issues entity. */
export type IssueSeverity = mjBizAppsIssuesIssueEntity['Severity'];

/** Semantic tone values accepted by MJ UI Primitives badges, metrics, and icons. */
export type IssuePrimitiveTone = IssueBadgeTone;

/** Explicit field list for `ResultType: 'simple'` widget queries on `MJ_BizApps_Issues: Issues`. */
export const ISSUE_WIDGET_FIELDS = [
  'ID',
  'IssueNumber',
  'Title',
  'Severity',
  'Priority',
  'StatusID',
  'Status',
  'ReporterEmail',
  'AssigneeRecordID',
  'AppScope',
  '__mj_CreatedAt',
  'ResolvedAt',
  'ClosedAt',
] as const;

/** Projected row returned by `RunView` (`ResultType: 'simple'`) for Issues widgets. */
export interface IssueWidgetRow {
  ID: string;
  IssueNumber: string | null;
  Title: string | null;
  Severity: IssueSeverity | null;
  Priority: IssuePriority | null;
  StatusID: string | null;
  Status: string | null;
  ReporterEmail: string | null;
  AssigneeRecordID: string | null;
  AppScope: string | null;
  __mj_CreatedAt: Date | string | null;
  ResolvedAt: Date | string | null;
  ClosedAt: Date | string | null;
}

/** Projected row returned when resolving `MJ_BizApps_Common: People` IDs for a user email. */
export interface PersonIdRow {
  ID: string;
}

/** Counts grouped by issue priority for widget metric tiles. */
export interface IssuePriorityCounts {
  Total: number;
  Critical: number;
  High: number;
  Medium: number;
  Low: number;
}

/** Display model for one top-N row inside an Issues widget. */
export interface IssueWidgetSummaryItem {
  ID: string;
  IssueNumber: string;
  Title: string;
  Priority: IssuePriority;
  Severity: IssueSeverity;
  StatusName: string;
  AppScope: string;
  PriorityTone: IssuePrimitiveTone;
  StatusTone: IssuePrimitiveTone;
  CreatedAtIso: string;
}

/** Aggregated summary computed for an Issues widget. */
export interface IssuesWidgetSummary {
  Counts: IssuePriorityCounts;
  TopRows: IssueWidgetSummaryItem[];
}

/** Empty summary returned when a widget has no matching rows or fails closed. */
export const EMPTY_ISSUES_WIDGET_SUMMARY: IssuesWidgetSummary = {
  Counts: {
    Total: 0,
    Critical: 0,
    High: 0,
    Medium: 0,
    Low: 0,
  },
  TopRows: [],
};

/** Discriminated scope resolution input for fail-closed widget data access. */
export interface IssuesWidgetScopeInput {
  CurrentUser?: Pick<UserInfo, 'ID' | 'Email'> | null;
  HostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
  RequiredOrganizationId?: string | null;
  RequireOrganizationScope?: boolean;
}

/** Reason code when widget scope resolution fails closed. */
export type IssuesWidgetDeniedReason =
  | 'missing-user'
  | 'invalid-user-id'
  | 'invalid-host-user-id'
  | 'missing-or-invalid-organization-scope';

/** Discriminated scope resolution output (`'allowed'` or `'denied'`). */
export type IssuesWidgetScopeResult =
  | {
      Status: 'allowed';
      UserId: string;
      UserEmail: string | null;
      OrganizationId: string | null;
    }
  | {
      Status: 'denied';
      Reason: IssuesWidgetDeniedReason;
    };

/** Strongly-typed RunView runner interface matching `@memberjunction/core` `RunView`. */
export interface IssuesWidgetRunViewRunner {
  RunView(params: RunViewParams, contextUser?: UserInfo): Promise<RunViewResult<IssueWidgetRow>>;
}

/** Minimal metadata provider context required by widget data loaders. */
export interface IssuesWidgetMetadataContext {
  CurrentUser?: Pick<UserInfo, 'ID' | 'Email'> | null;
  EntityByName?: (name: string) => EntityInfo | undefined;
}

/** Strongly-typed error logger signature compatible with `@memberjunction/core` `LogError`. */
export type IssuesWidgetLogErrorFn = (message: string) => void;

/** Options for loading widget data through {@link LoadOpenQueueWidgetData} or {@link LoadMyAssignedWidgetData}. */
export interface LoadIssuesWidgetDataOptions {
  Provider: IssuesWidgetMetadataContext | null | undefined;
  RunViewRunner?: IssuesWidgetRunViewRunner | null;
  HostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
  RequiredOrganizationId?: string | null;
  RequireOrganizationScope?: boolean;
  OpenStatusIds?: readonly string[];
  AssigneeRecordIds?: readonly string[];
  MaxItems?: number;
  LogError?: IssuesWidgetLogErrorFn;
}

/** Result returned by widget data loaders. */
export interface LoadIssuesWidgetDataResult {
  Denied: boolean;
  DeniedReason: IssuesWidgetDeniedReason | null;
  ErrorMessage: string | null;
  Summary: IssuesWidgetSummary;
}

/** Options for constructing batched `ExtraFilter` predicates. */
export interface BuildIssuesExtraFilterOptions {
  OpenStatusIds?: readonly string[];
}

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PRIORITY_SORT_RANK: Readonly<Record<IssuePriority, number>> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

/**
 * Validates that every surface in `surfaces` is a canonical {@link WIDGET_SURFACES} member.
 */
export function AreSupportedSurfacesCanonical(surfaces: readonly WidgetSurface[]): boolean {
  if (surfaces.length === 0) {
    return false;
  }
  return surfaces.every((surface) => WIDGET_SURFACES.includes(surface));
}

/**
 * Builds canonical {@link WidgetDiscoveryMetadata} for {@link IssuesOpenQueueWidgetComponent}.
 */
export function BuildOpenQueueWidgetDiscoveryMetadata(): WidgetDiscoveryMetadata {
  const base = BuildWidgetDiscoveryFromCompiledClass(ISSUES_OPEN_QUEUE_WIDGET_CLASS, {
    Name: ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    Title: 'Open Issue Queue',
    Description: 'Live counts by priority and top open issues across the active triage queue.',
    Icon: 'fa-solid fa-bug',
    SupportedSurfaces: OPEN_QUEUE_SUPPORTED_SURFACES,
    DefaultSizeClass: 'md',
    DefaultColSpan: 6,
    DefaultRowSpan: 2,
    Properties: [
      {
        name: 'maxItems',
        type: 'number',
        required: false,
        defaultValue: DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
        description: 'Maximum number of open queue issues displayed.',
      },
    ],
    SettingsSchema: {
      type: 'object',
      title: 'Open Issue Queue Settings',
      properties: {
        maxItems: {
          type: 'integer',
          title: 'Maximum issues shown',
          default: DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
          minimum: 1,
          maximum: 25,
        },
      },
      additionalProperties: false,
    },
  });

  return {
    ...base,
    Namespace: ISSUES_SOURCE_APP,
  };
}

/**
 * Builds canonical {@link WidgetDiscoveryMetadata} for {@link IssuesMyAssignedWidgetComponent}.
 */
export function BuildMyAssignedWidgetDiscoveryMetadata(): WidgetDiscoveryMetadata {
  const base = BuildWidgetDiscoveryFromCompiledClass(ISSUES_MY_ASSIGNED_WIDGET_CLASS, {
    Name: ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    Title: 'My Assigned Issues',
    Description: 'Open issues currently assigned to you across severity and priority tiers.',
    Icon: 'fa-solid fa-list-check',
    SupportedSurfaces: MY_ASSIGNED_SUPPORTED_SURFACES,
    DefaultSizeClass: 'md',
    DefaultColSpan: 6,
    DefaultRowSpan: 2,
    Properties: [
      {
        name: 'maxItems',
        type: 'number',
        required: false,
        defaultValue: DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
        description: 'Maximum number of assigned issues displayed.',
      },
    ],
    SettingsSchema: {
      type: 'object',
      title: 'My Assigned Issues Settings',
      properties: {
        maxItems: {
          type: 'integer',
          title: 'Maximum issues shown',
          default: DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
          minimum: 1,
          maximum: 25,
        },
      },
      additionalProperties: false,
    },
  });

  return {
    ...base,
    Namespace: ISSUES_SOURCE_APP,
  };
}

/** Static discovery metadata constant for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_DISCOVERY_METADATA: WidgetDiscoveryMetadata =
  BuildOpenQueueWidgetDiscoveryMetadata();

/** Static discovery metadata constant for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_DISCOVERY_METADATA: WidgetDiscoveryMetadata =
  BuildMyAssignedWidgetDiscoveryMetadata();

/**
 * Type guard verifying that `value` is a non-empty UUID string.
 */
export function IsValidUuid(value: string | null | undefined): value is string {
  if (typeof value !== 'string') {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 && UUID_PATTERN.test(trimmed);
}

/**
 * Resolves widget query scope fail-closed.
 * Returns `'denied'` whenever `CurrentUser` is missing, user ID is blank/non-UUID,
 * host `userId` is blank/non-UUID/mismatched, or any required/supplied org/company scope
 * is blank or not a UUID.
 */
export function ResolveIssuesWidgetScope(
  input: IssuesWidgetScopeInput,
): IssuesWidgetScopeResult {
  if (!input.CurrentUser) {
    return { Status: 'denied', Reason: 'missing-user' };
  }

  const rawUserId = input.CurrentUser.ID;
  if (!IsValidUuid(rawUserId)) {
    return { Status: 'denied', Reason: 'invalid-user-id' };
  }
  const userId = rawUserId.trim();

  if (input.HostContext && 'userId' in input.HostContext && input.HostContext.userId !== undefined) {
    const hostUserId = input.HostContext.userId;
    if (!IsValidUuid(hostUserId) || !UUIDsEqual(hostUserId.trim(), userId)) {
      return { Status: 'denied', Reason: 'invalid-host-user-id' };
    }
  }

  const hasRequiredOrgProp = input.RequiredOrganizationId !== undefined;
  const hasHostOrgProp =
    input.HostContext !== undefined &&
    input.HostContext !== null &&
    'organizationId' in input.HostContext &&
    input.HostContext.organizationId !== undefined;

  const candidateOrgId = hasRequiredOrgProp
    ? input.RequiredOrganizationId
    : input.HostContext?.organizationId;

  if (input.RequireOrganizationScope === true || hasRequiredOrgProp || hasHostOrgProp) {
    if (!IsValidUuid(candidateOrgId)) {
      return { Status: 'denied', Reason: 'missing-or-invalid-organization-scope' };
    }
  }

  const email = typeof input.CurrentUser.Email === 'string' && input.CurrentUser.Email.trim().length > 0
    ? input.CurrentUser.Email.trim()
    : null;

  return {
    Status: 'allowed',
    UserId: userId,
    UserEmail: email,
    OrganizationId: IsValidUuid(candidateOrgId) ? candidateOrgId.trim() : null,
  };
}

/**
 * Formats a deduplicated, SQL-escaped `IN (...)` literal list from validated UUIDs.
 */
export function BuildSqlInList(ids: readonly string[]): string {
  const seen = new Set<string>();
  const escaped: string[] = [];

  for (const rawId of ids) {
    if (!IsValidUuid(rawId)) {
      continue;
    }
    const trimmed = rawId.trim();
    const dedupeKey = NormalizeUUID(trimmed);
    if (seen.has(dedupeKey)) {
      continue;
    }
    seen.add(dedupeKey);
    escaped.push(`'${EscapeSQLString(trimmed)}'`);
  }

  return escaped.join(', ');
}

/**
 * Builds a batched `RunView` `ExtraFilter` for open queue issues (`ClosedAt IS NULL`,
 * optionally narrowed to a batched `StatusID IN (...)` set of non-terminal status IDs).
 */
export function BuildOpenQueueExtraFilter(
  options: BuildIssuesExtraFilterOptions = {},
): string {
  const statusList = options.OpenStatusIds ? BuildSqlInList(options.OpenStatusIds) : '';
  if (statusList.length > 0) {
    return `ClosedAt IS NULL AND StatusID IN (${statusList})`;
  }
  return 'ClosedAt IS NULL';
}

/**
 * Builds a batched `RunView` `ExtraFilter` for issues assigned to one or more validated
 * assignee UUIDs. Fails closed with `'1 = 0'` if no valid UUIDs are provided.
 */
export function BuildMyAssignedExtraFilter(
  assigneeIds: readonly string[],
  options: BuildIssuesExtraFilterOptions = {},
): string {
  const assigneeList = BuildSqlInList(assigneeIds);
  if (assigneeList.length === 0) {
    return '1 = 0';
  }

  const parts = [`ClosedAt IS NULL`, `AssigneeRecordID IN (${assigneeList})`];
  const statusList = options.OpenStatusIds ? BuildSqlInList(options.OpenStatusIds) : '';
  if (statusList.length > 0) {
    parts.push(`StatusID IN (${statusList})`);
  }
  return parts.join(' AND ');
}

/**
 * Maps issue priority/severity to a canonical MJ UI Primitives tone using Slice 1 helpers.
 */
export function ResolveIssuePriorityTone(
  priority: IssuePriority | null | undefined,
): IssuePrimitiveTone {
  return MapIssuePriorityToTone(priority);
}

/**
 * Maps an issue status label and lifecycle timestamps to a canonical MJ UI Primitives tone
 * using Slice 1 helpers.
 */
export function ResolveIssueStatusTone(
  statusName: string | null | undefined,
  isResolved: boolean = false,
  isClosed: boolean = false,
): IssuePrimitiveTone {
  if (isResolved) {
    return 'success';
  }
  if (isClosed) {
    return MapIssueStatusToTone('Closed');
  }
  return MapIssueStatusToTone(statusName);
}

/**
 * Formats a display label for an issue priority value.
 */
export function FormatIssuePriorityLabel(
  priority: IssuePriority | null | undefined,
): string {
  return priority ?? 'Medium';
}

function normalizePriority(value: IssuePriority | null | undefined): IssuePriority {
  switch (value) {
    case 'Critical':
    case 'High':
    case 'Medium':
    case 'Low':
      return value;
    default:
      return 'Medium';
  }
}

function normalizeSeverity(value: IssueSeverity | null | undefined): IssueSeverity {
  switch (value) {
    case 'Critical':
    case 'High':
    case 'Medium':
    case 'Low':
      return value;
    default:
      return 'Medium';
  }
}

function toTimestampMs(value: Date | string | null | undefined): number {
  if (!value) {
    return 0;
  }
  const parsed = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function toIsoString(value: Date | string | null | undefined): string {
  const ms = toTimestampMs(value);
  return ms > 0 ? new Date(ms).toISOString() : '';
}

/**
 * Computes priority counts and deterministic top-N sorted rows for an Issues widget.
 */
export function ComputeIssuesWidgetSummary(
  rows: readonly IssueWidgetRow[],
  maxItems: number = DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
): IssuesWidgetSummary {
  const limit = Number.isFinite(maxItems)
    ? Math.max(0, Math.floor(maxItems))
    : DEFAULT_ISSUES_WIDGET_MAX_ITEMS;

  let critical = 0;
  let high = 0;
  let medium = 0;
  let low = 0;

  for (const row of rows) {
    const priority = normalizePriority(row.Priority);
    if (priority === 'Critical') {
      critical++;
    } else if (priority === 'High') {
      high++;
    } else if (priority === 'Low') {
      low++;
    } else {
      medium++;
    }
  }

  const sorted = [...rows].sort((a, b) => {
    const rankDiff =
      PRIORITY_SORT_RANK[normalizePriority(a.Priority)] -
      PRIORITY_SORT_RANK[normalizePriority(b.Priority)];
    if (rankDiff !== 0) {
      return rankDiff;
    }
    const timeDiff = toTimestampMs(b.__mj_CreatedAt) - toTimestampMs(a.__mj_CreatedAt);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return a.ID.localeCompare(b.ID);
  });

  const topRows: IssueWidgetSummaryItem[] = sorted.slice(0, limit).map((row) => {
    const priority = normalizePriority(row.Priority);
    const severity = normalizeSeverity(row.Severity);
    const statusName = MapIssueStatusLabel(row.Status);
    const isResolved = Boolean(row.ResolvedAt);
    const isClosed = Boolean(row.ClosedAt);

    return {
      ID: row.ID,
      IssueNumber: row.IssueNumber?.trim() || 'ISSUE',
      Title: row.Title?.trim() || 'Untitled Issue',
      Priority: priority,
      Severity: severity,
      StatusName: statusName,
      AppScope: row.AppScope?.trim() || 'Global',
      PriorityTone: ResolveIssuePriorityTone(priority),
      StatusTone: ResolveIssueStatusTone(statusName, isResolved, isClosed),
      CreatedAtIso: toIsoString(row.__mj_CreatedAt),
    };
  });

  return {
    Counts: {
      Total: rows.length,
      Critical: critical,
      High: high,
      Medium: medium,
      Low: low,
    },
    TopRows: topRows,
  };
}

/**
 * Resolves the effective `maxItems` limit from `WidgetHostProps.userSettings`,
 * `Panel.config.props`, or the component's fallback `@Input()`.
 */
export function ResolveWidgetMaxItems(
  widgetHostProps: WidgetHostProps | null | undefined,
  panelConfig: PanelConfig | null | undefined,
  fallback: number = DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
): number {
  const userSetting = widgetHostProps?.userSettings?.['maxItems'];
  if (typeof userSetting === 'number' && Number.isInteger(userSetting) && userSetting >= 1) {
    return userSetting;
  }

  const panelProps = panelConfig?.['props'];
  if (panelProps && typeof panelProps === 'object' && !Array.isArray(panelProps)) {
    const configured = (panelProps as JsonObject)['maxItems'];
    if (typeof configured === 'number' && Number.isInteger(configured) && configured >= 1) {
      return configured;
    }
  }

  return Number.isInteger(fallback) && fallback >= 1 ? fallback : DEFAULT_ISSUES_WIDGET_MAX_ITEMS;
}

function hasIssuesEntityMetadata(provider: IssuesWidgetMetadataContext | null | undefined): boolean {
  if (!provider) {
    return false;
  }
  if (typeof provider.EntityByName !== 'function') {
    return true;
  }
  return Boolean(provider.EntityByName('MJ_BizApps_Issues: Issues'));
}

function hasPeopleEntityMetadata(provider: IssuesWidgetMetadataContext | null | undefined): boolean {
  if (!provider || typeof provider.EntityByName !== 'function') {
    return false;
  }
  return Boolean(provider.EntityByName('MJ_BizApps_Common: People'));
}

function resolveRunner(options: LoadIssuesWidgetDataOptions): IssuesWidgetRunViewRunner {
  return options.RunViewRunner ?? new RunView();
}

function formatOperationError(operationName: string, err: Error | string): string {
  const detail = err instanceof Error ? err.message : err;
  return detail ? `${operationName}: ${detail}` : operationName;
}

/**
 * Loads open queue issues using fail-closed scope resolution and a single lightweight
 * `ResultType: 'simple'` `RunView` query. Never invokes `RunView` when scope is denied.
 */
export async function LoadOpenQueueWidgetData(
  options: LoadIssuesWidgetDataOptions,
): Promise<LoadIssuesWidgetDataResult> {
  const scope = ResolveIssuesWidgetScope({
    CurrentUser: options.Provider?.CurrentUser,
    HostContext: options.HostContext,
    RequiredOrganizationId: options.RequiredOrganizationId,
    RequireOrganizationScope: options.RequireOrganizationScope,
  });

  if (scope.Status === 'denied') {
    return {
      Denied: true,
      DeniedReason: scope.Reason,
      ErrorMessage: null,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }

  if (!hasIssuesEntityMetadata(options.Provider)) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));

  try {
    const runner = resolveRunner(options);
    const result = await runner.RunView({
      EntityName: 'MJ_BizApps_Issues: Issues',
      ExtraFilter: BuildOpenQueueExtraFilter({ OpenStatusIds: options.OpenStatusIds }),
      OrderBy: '__mj_CreatedAt DESC',
      MaxRows: DEFAULT_ISSUES_WIDGET_FETCH_LIMIT,
      Fields: [...ISSUE_WIDGET_FIELDS],
      ResultType: 'simple',
    });

    if (!result.Success) {
      const msg = result.ErrorMessage?.trim() || 'Unable to load open issue queue.';
      logError(formatOperationError(OPEN_QUEUE_LOG_OPERATION, msg));
      return {
        Denied: false,
        DeniedReason: null,
        ErrorMessage: msg,
        Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
      };
    }

    const rows = Array.isArray(result.Results) ? result.Results : [];
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: ComputeIssuesWidgetSummary(rows, options.MaxItems ?? DEFAULT_ISSUES_WIDGET_MAX_ITEMS),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load open issue queue.';
    logError(formatOperationError(OPEN_QUEUE_LOG_OPERATION, msg));
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: msg,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }
}

/**
 * Loads open issues assigned to the current user using fail-closed scope resolution and
 * a batched `AssigneeRecordID IN (...)` `RunView` filter (`ResultType: 'simple'`).
 * Never invokes `RunView` when scope is denied.
 */
export async function LoadMyAssignedWidgetData(
  options: LoadIssuesWidgetDataOptions,
): Promise<LoadIssuesWidgetDataResult> {
  const scope = ResolveIssuesWidgetScope({
    CurrentUser: options.Provider?.CurrentUser,
    HostContext: options.HostContext,
    RequiredOrganizationId: options.RequiredOrganizationId,
    RequireOrganizationScope: options.RequireOrganizationScope,
  });

  if (scope.Status === 'denied') {
    return {
      Denied: true,
      DeniedReason: scope.Reason,
      ErrorMessage: null,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }

  if (!hasIssuesEntityMetadata(options.Provider)) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));

  try {
    const runner = resolveRunner(options);
    const candidateAssigneeIds: string[] = [
      scope.UserId,
      ...(options.AssigneeRecordIds ?? []),
    ];

    if (
      scope.UserEmail &&
      (!options.AssigneeRecordIds || options.AssigneeRecordIds.length === 0) &&
      hasPeopleEntityMetadata(options.Provider)
    ) {
      const peopleRes = await runner.RunView({
        EntityName: 'MJ_BizApps_Common: People',
        ExtraFilter: `Email = '${EscapeSQLString(scope.UserEmail)}'`,
        Fields: ['ID'],
        MaxRows: 10,
        ResultType: 'simple',
      });
      if (peopleRes.Success && Array.isArray(peopleRes.Results)) {
        for (const person of peopleRes.Results) {
          if (IsValidUuid(person.ID)) {
            candidateAssigneeIds.push(person.ID.trim());
          }
        }
      }
    }

    const result = await runner.RunView({
      EntityName: 'MJ_BizApps_Issues: Issues',
      ExtraFilter: BuildMyAssignedExtraFilter(candidateAssigneeIds, {
        OpenStatusIds: options.OpenStatusIds,
      }),
      OrderBy: '__mj_CreatedAt DESC',
      MaxRows: DEFAULT_ISSUES_WIDGET_FETCH_LIMIT,
      Fields: [...ISSUE_WIDGET_FIELDS],
      ResultType: 'simple',
    });

    if (!result.Success) {
      const msg = result.ErrorMessage?.trim() || 'Unable to load assigned issues.';
      logError(formatOperationError(MY_ASSIGNED_LOG_OPERATION, msg));
      return {
        Denied: false,
        DeniedReason: null,
        ErrorMessage: msg,
        Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
      };
    }

    const rows = Array.isArray(result.Results) ? result.Results : [];
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: ComputeIssuesWidgetSummary(rows, options.MaxItems ?? DEFAULT_ISSUES_WIDGET_MAX_ITEMS),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load assigned issues.';
    logError(formatOperationError(MY_ASSIGNED_LOG_OPERATION, msg));
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: msg,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }
}

/**
 * Loads non-terminal Issue Status IDs from {@link IssueEngineBase} only after
 * {@link ResolveIssuesWidgetScope} confirms an allowed, valid-UUID user and host scope.
 */
export async function LoadOpenIssueStatusIds(
  provider: IMetadataProvider | null | undefined,
  operationName: string,
  logError: IssuesWidgetLogErrorFn = (msg: string) => LogError(msg),
  scopeOptions?: Omit<IssuesWidgetScopeInput, 'CurrentUser'>,
): Promise<string[]> {
  if (!provider?.CurrentUser) {
    return [];
  }
  const scope = ResolveIssuesWidgetScope({
    CurrentUser: provider.CurrentUser,
    HostContext: scopeOptions?.HostContext,
    RequiredOrganizationId: scopeOptions?.RequiredOrganizationId,
    RequireOrganizationScope: scopeOptions?.RequireOrganizationScope,
  });
  if (scope.Status === 'denied') {
    return [];
  }

  try {
    await IssueEngineBase.Instance.Config(false, provider.CurrentUser, provider);
    return IssueEngineBase.Instance.IssueStatuses
      .filter((status) => !status.IsTerminal)
      .map((status) => status.ID);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load issue statuses.';
    logError(formatOperationError(operationName, msg));
    return [];
  }
}

/**
 * Options for executing a fail-closed, status-aware widget load via
 * {@link LoadScopedIssuesWidgetData}.
 */
export interface LoadScopedIssuesWidgetDataOptions {
  Provider: IMetadataProvider | null | undefined;
  RunViewRunner?: IssuesWidgetRunViewRunner | null;
  HostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
  RequiredOrganizationId?: string | null;
  RequireOrganizationScope?: boolean;
  MaxItems?: number;
  LogError?: IssuesWidgetLogErrorFn;
}

/**
 * Enforces {@link ResolveIssuesWidgetScope} fail-closed before resolving non-terminal
 * issue status IDs via {@link LoadOpenIssueStatusIds} or querying issue rows, ensuring
 * denied scopes never invoke `IssueEngineBase.Config` or `RunView`.
 */
export async function LoadScopedIssuesWidgetData(
  options: LoadScopedIssuesWidgetDataOptions,
  operationName: string,
  loader: (loaderOptions: LoadIssuesWidgetDataOptions) => Promise<LoadIssuesWidgetDataResult>,
): Promise<LoadIssuesWidgetDataResult> {
  const scope = ResolveIssuesWidgetScope({
    CurrentUser: options.Provider?.CurrentUser,
    HostContext: options.HostContext,
    RequiredOrganizationId: options.RequiredOrganizationId,
    RequireOrganizationScope: options.RequireOrganizationScope,
  });

  if (scope.Status === 'denied') {
    return {
      Denied: true,
      DeniedReason: scope.Reason,
      ErrorMessage: null,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }

  if (!hasIssuesEntityMetadata(options.Provider)) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_ISSUES_WIDGET_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));
  const openStatusIds = await LoadOpenIssueStatusIds(
    options.Provider,
    operationName,
    logError,
    {
      HostContext: options.HostContext,
      RequiredOrganizationId: options.RequiredOrganizationId,
      RequireOrganizationScope: options.RequireOrganizationScope,
    },
  );

  return loader({
    Provider: options.Provider,
    RunViewRunner: options.RunViewRunner ?? (options.Provider ? RunView.FromMetadataProvider(options.Provider) : undefined),
    HostContext: options.HostContext,
    RequiredOrganizationId: options.RequiredOrganizationId,
    RequireOrganizationScope: options.RequireOrganizationScope,
    OpenStatusIds: openStatusIds,
    MaxItems: options.MaxItems,
    LogError: logError,
  });
}

/** Target interface for dispatching an open-record request from a widget row click. */
export interface IssuesWidgetOpenRecordTarget {
  HasPanelNavigationListener: boolean;
  RequestPanelOpenEntityRecord: (entityName: string, recordId: string) => void;
  WidgetHostProps: WidgetHostProps | null;
  OpenViaNavigationService?: (entityName: string, key: CompositeKey) => void;
}

/**
 * Dispatches row selection through the host dashboard wire, `WidgetHostProps.onOpenRecord`,
 * or fallback `NavigationService`.
 */
export function DispatchWidgetOpenIssue(
  issueId: string,
  target: IssuesWidgetOpenRecordTarget,
): void {
  const entityName = 'MJ_BizApps_Issues: Issues';
  if (target.HasPanelNavigationListener) {
    target.RequestPanelOpenEntityRecord(entityName, issueId);
    return;
  }
  if (target.WidgetHostProps?.onOpenRecord) {
    void target.WidgetHostProps.onOpenRecord({
      entityName,
      primaryKey: [{ fieldName: 'ID', value: issueId }],
      openMode: 'default',
    });
    return;
  }
  if (target.OpenViaNavigationService) {
    target.OpenViaNavigationService(entityName, CompositeKey.FromID(issueId));
  }
}

