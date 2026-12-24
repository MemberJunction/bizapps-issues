import {
  EntityInfo,
  IMetadataProvider,
  LogError,
  RunView,
  RunViewParams,
  RunViewResult,
  UserInfo,
} from '@memberjunction/core';
import {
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
import {
  IssueEngineBase,
  type mjBizAppsIssuesIssueCommentEntity,
  type mjBizAppsIssuesIssueEntity,
  type mjBizAppsIssuesIssueStatusEntity,
  type mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import {
  ComputeIssueKPIs,
  IsIssueRowOpen,
  MapIssueStatusLabel,
} from '../pages/issues-presentation';
import {
  BuildOpenQueueExtraFilter,
  DEFAULT_ISSUES_WIDGET_FETCH_LIMIT,
  DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
  ISSUES_SOURCE_APP,
  LoadOpenIssueStatusIds,
  ResolveIssuePriorityTone,
  ResolveIssueStatusTone,
  ResolveIssuesWidgetScope,
  type IssuePrimitiveTone,
  type IssuePriority,
  type IssueSeverity,
  type IssuesWidgetDeniedReason,
  type IssuesWidgetLogErrorFn,
  type IssuesWidgetMetadataContext,
  type IssuesWidgetRunViewRunner,
} from './issues-widget-helpers';

/** Shared `--mj-*` CSS extensions for SLA bars, status breakdown bars, activity timestamps, and quick-report form controls. */
export const ISSUES_EXTENDED_WIDGET_CSS = `
.mji-widget-header-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-2);
  flex-wrap: wrap;
}

.mji-widget-header-label {
  font-size: var(--mj-text-xs);
  font-weight: var(--mj-font-semibold);
  color: var(--mj-text-secondary);
}

.mji-breakdown-list {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-2);
}

.mji-breakdown-row {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-1);
  width: 100%;
  min-width: 0;
}

.mji-breakdown-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--mj-space-2);
}

.mji-breakdown-stats {
  font-size: var(--mj-text-xs);
  color: var(--mj-text-secondary);
  white-space: nowrap;
}

.mji-breakdown-track {
  width: 100%;
  height: 6px;
  border-radius: var(--mj-radius-full);
  background: var(--mj-bg-surface-sunken);
  overflow: hidden;
}

.mji-breakdown-fill {
  height: 100%;
  border-radius: var(--mj-radius-full);
  background: var(--mj-brand-primary);
  transition: width var(--mj-transition-fast);
}

.mji-breakdown-fill--error {
  background: var(--mj-status-error);
}

.mji-breakdown-fill--warning {
  background: var(--mj-status-warning);
}

.mji-breakdown-fill--success {
  background: var(--mj-status-success);
}

.mji-breakdown-fill--info {
  background: var(--mj-status-info);
}

.mji-breakdown-fill--neutral {
  background: var(--mj-text-muted);
}

.mji-widget-form {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-2-5);
}

.mji-widget-field {
  display: flex;
  flex-direction: column;
  gap: var(--mj-space-1);
}

.mji-widget-field-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: var(--mj-space-2);
}

.mji-widget-label {
  font-size: var(--mj-text-xs);
  font-weight: var(--mj-font-semibold);
  color: var(--mj-text-secondary);
}

.mji-widget-input,
.mji-widget-select,
.mji-widget-textarea {
  width: 100%;
  box-sizing: border-box;
  border: 1px solid var(--mj-border-default);
  border-radius: var(--mj-radius-md);
  background: var(--mj-bg-surface);
  color: var(--mj-text-primary);
  font-family: inherit;
  font-size: var(--mj-text-sm);
  padding: var(--mj-space-1-5) var(--mj-space-2-5);
}

.mji-widget-textarea {
  resize: vertical;
  min-height: 68px;
}

.mji-widget-input:focus,
.mji-widget-select:focus,
.mji-widget-textarea:focus {
  outline: 2px solid var(--mj-border-focus);
  outline-offset: 1px;
}

.mji-widget-actions {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: var(--mj-space-2);
}

.mji-widget-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--mj-space-1-5);
  border-radius: var(--mj-radius-md);
  font-size: var(--mj-text-xs);
  font-weight: var(--mj-font-semibold);
  padding: var(--mj-space-1-5) var(--mj-space-3);
  border: 1px solid var(--mj-border-default);
  background: var(--mj-bg-surface);
  color: var(--mj-text-primary);
  cursor: pointer;
  transition: background var(--mj-transition-fast);
}

.mji-widget-btn--primary {
  background: var(--mj-brand-primary);
  border-color: var(--mj-brand-primary);
  color: var(--mj-brand-on-primary);
}

.mji-widget-btn--primary:hover:not(:disabled) {
  background: var(--mj-brand-primary-hover);
}

.mji-widget-btn:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

@media (max-width: 480px) {
  .mji-widget-field-row {
    grid-template-columns: 1fr;
  }
}
`;

/** ClassFactory key for {@link IssuesSlaHealthWidgetComponent}. */
export const ISSUES_SLA_HEALTH_WIDGET_CLASS = 'IssuesSlaHealthWidget';

/** ClassFactory key for {@link IssuesStatusBreakdownWidgetComponent}. */
export const ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS = 'IssuesStatusBreakdownWidget';

/** ClassFactory key for {@link IssuesRecentActivityWidgetComponent}. */
export const ISSUES_RECENT_ACTIVITY_WIDGET_CLASS = 'IssuesRecentActivityWidget';

/** ClassFactory key for {@link IssuesQuickReportWidgetComponent}. */
export const ISSUES_QUICK_REPORT_WIDGET_CLASS = 'IssuesQuickReportWidget';

/** Operation name logged on SLA Health widget load failures. */
export const SLA_HEALTH_LOG_OPERATION = 'IssuesSlaHealthWidget: load SLA health';

/** Operation name logged on Status Breakdown widget load failures. */
export const STATUS_BREAKDOWN_LOG_OPERATION = 'IssuesStatusBreakdownWidget: load status breakdown';

/** Operation name logged on Recent Activity widget load failures. */
export const RECENT_ACTIVITY_LOG_OPERATION = 'IssuesRecentActivityWidget: load recent activity';

/** Operation name logged on Quick Report widget submission failures. */
export const QUICK_REPORT_LOG_OPERATION = 'IssuesQuickReportWidget: submit issue';

/** Default fetch limit for status breakdown aggregation. */
export const DEFAULT_STATUS_BREAKDOWN_FETCH_LIMIT = 200;

/** Default fetch limit for recent issue comment activity. */
export const DEFAULT_ACTIVITY_WIDGET_FETCH_LIMIT = 50;

/** Window (ms) in which an upcoming SLA target is flagged as due soon (4 hours). */
export const SLA_DUE_SOON_WINDOW_MS = 4 * 60 * 60 * 1000;

/** Canonical supported surfaces for the SLA & Triage Health widget. */
export const SLA_HEALTH_SUPPORTED_SURFACES: readonly WidgetSurface[] = [
  'home',
  'dashboard',
  'desktop-widget',
  'companion',
];

/** Canonical supported surfaces for the Issue Status Breakdown widget. */
export const STATUS_BREAKDOWN_SUPPORTED_SURFACES: readonly WidgetSurface[] = [
  'home',
  'dashboard',
  'desktop-widget',
];

/** Canonical supported surfaces for the Recent Issue Activity widget. */
export const RECENT_ACTIVITY_SUPPORTED_SURFACES: readonly WidgetSurface[] = [
  'home',
  'dashboard',
  'tray',
  'companion',
];

/** Canonical supported surfaces for the Quick Report Issue widget. */
export const QUICK_REPORT_SUPPORTED_SURFACES: readonly WidgetSurface[] = [
  'home',
  'dashboard',
  'tray',
  'companion',
];

/** Comment source union derived directly from the generated Issue Comments entity. */
export type IssueCommentSource = mjBizAppsIssuesIssueCommentEntity['Source'];

/** Explicit field list for `ResultType: 'simple'` SLA Health widget queries on `MJ_BizApps_Issues: Issues`. */
export const ISSUE_SLA_WIDGET_FIELDS = [
  'ID',
  'IssueNumber',
  'Title',
  'Severity',
  'Priority',
  'StatusID',
  'Status',
  'AssigneeRecordID',
  'HasAssignee',
  'AppScope',
  '__mj_CreatedAt',
  'FirstResponseDueAt',
  'FirstRespondedAt',
  'ResolutionDueAt',
  'ResolvedAt',
  'ClosedAt',
] as const;

/** Explicit field list for `ResultType: 'simple'` Status Breakdown widget queries on `MJ_BizApps_Issues: Issues`. */
export const ISSUE_STATUS_BREAKDOWN_FIELDS = [
  'ID',
  'Severity',
  'Priority',
  'StatusID',
  'Status',
  'AssigneeRecordID',
  'HasAssignee',
  'ResolvedAt',
  'ClosedAt',
] as const;

/** Explicit field list for `ResultType: 'simple'` Recent Activity widget queries on `MJ_BizApps_Issues: Issue Comments`. */
export const ISSUE_ACTIVITY_WIDGET_FIELDS = [
  'ID',
  'IssueID',
  'Issue',
  'Body',
  'AuthorPerson',
  'AuthorEmail',
  'Source',
  '__mj_CreatedAt',
] as const;

/** Projected row returned by `RunView` (`ResultType: 'simple'`) for SLA Health widget. */
export interface IssueSlaWidgetRow {
  ID: string;
  IssueNumber: string | null;
  Title: string | null;
  Severity: IssueSeverity | null;
  Priority: IssuePriority | null;
  StatusID: string | null;
  Status: string | null;
  AssigneeRecordID: string | null;
  HasAssignee: number | boolean | null;
  AppScope: string | null;
  __mj_CreatedAt: Date | string | null;
  FirstResponseDueAt: Date | string | null;
  FirstRespondedAt: Date | string | null;
  ResolutionDueAt: Date | string | null;
  ResolvedAt: Date | string | null;
  ClosedAt: Date | string | null;
}

/** Projected row returned by `RunView` (`ResultType: 'simple'`) for Status Breakdown widget. */
export interface IssueStatusBreakdownRow {
  ID: string;
  Severity: IssueSeverity | null;
  Priority: IssuePriority | null;
  StatusID: string | null;
  Status: string | null;
  AssigneeRecordID: string | null;
  HasAssignee: number | boolean | null;
  ResolvedAt: Date | string | null;
  ClosedAt: Date | string | null;
}

/** Projected row returned by `RunView` (`ResultType: 'simple'`) for Recent Activity widget. */
export interface IssueActivityWidgetRow {
  ID: string;
  IssueID: string | null;
  Issue: string | null;
  Body: string | null;
  AuthorPerson: string | null;
  AuthorEmail: string | null;
  Source: IssueCommentSource | null;
  __mj_CreatedAt: Date | string | null;
}

/** Strongly-typed RunView runner interface parameterized by row projection. */
export interface TypedWidgetRunViewRunner<TRow> {
  RunView(params: RunViewParams, contextUser?: UserInfo): Promise<RunViewResult<TRow>>;
}

/** SLA classification for a single issue row relative to `nowMs`. */
export type IssueSlaState = 'breached' | 'due-soon' | 'on-track' | 'no-sla' | 'completed';

/** Counts displayed in the SLA & Triage Health widget header tiles. */
export interface IssueSlaHealthCounts {
  AtRisk: number;
  Breached: number;
  DueSoon: number;
  OnTrack: number;
  TrackedOpen: number;
  Untriaged: number;
  Unassigned: number;
  OnTrackPercent: number | null;
}

/** Display model for one urgent row inside the SLA & Triage Health widget. */
export interface IssueSlaHealthItem {
  ID: string;
  IssueNumber: string;
  Title: string;
  AppScope: string;
  Priority: IssuePriority;
  PriorityTone: IssuePrimitiveTone;
  SlaState: IssueSlaState;
  SlaLabel: string;
  SlaTone: IssuePrimitiveTone;
  TargetDueIso: string;
}

/** Aggregated SLA & Triage Health widget summary. */
export interface IssueSlaHealthSummary {
  Counts: IssueSlaHealthCounts;
  TopRows: IssueSlaHealthItem[];
}

/** Empty summary returned when the SLA Health widget has no data or fails closed. */
export const EMPTY_SLA_HEALTH_SUMMARY: IssueSlaHealthSummary = {
  Counts: {
    AtRisk: 0,
    Breached: 0,
    DueSoon: 0,
    OnTrack: 0,
    TrackedOpen: 0,
    Untriaged: 0,
    Unassigned: 0,
    OnTrackPercent: null,
  },
  TopRows: [],
};

/** One status bar row in the Issue Status Breakdown widget. */
export interface IssueStatusBreakdownSegment {
  Key: string;
  Label: string;
  Count: number;
  Percent: number;
  Tone: IssuePrimitiveTone;
}

/** Header counts for the Issue Status Breakdown widget. */
export interface IssueStatusBreakdownCounts {
  Total: number;
  Active: number;
  Resolved: number;
  Closed: number;
  Critical: number;
  High: number;
}

/** Aggregated summary for the Issue Status Breakdown widget. */
export interface IssueStatusBreakdownSummary {
  Counts: IssueStatusBreakdownCounts;
  Segments: IssueStatusBreakdownSegment[];
}

/** Empty summary returned when the Status Breakdown widget has no data or fails closed. */
export const EMPTY_STATUS_BREAKDOWN_SUMMARY: IssueStatusBreakdownSummary = {
  Counts: {
    Total: 0,
    Active: 0,
    Resolved: 0,
    Closed: 0,
    Critical: 0,
    High: 0,
  },
  Segments: [],
};

/** Header counts for the Recent Issue Activity widget. */
export interface IssueRecentActivityCounts {
  Total: number;
  Inbound: number;
  Outbound: number;
  Internal: number;
}

/** Display model for one comment row in the Recent Issue Activity widget. */
export interface IssueRecentActivityItem {
  ID: string;
  IssueID: string;
  IssueNumber: string;
  AuthorLabel: string;
  Snippet: string;
  Source: IssueCommentSource;
  SourceLabel: string;
  SourceTone: IssuePrimitiveTone;
  CreatedAtLabel: string;
}

/** Aggregated summary for the Recent Issue Activity widget. */
export interface IssueRecentActivitySummary {
  Counts: IssueRecentActivityCounts;
  TopRows: IssueRecentActivityItem[];
}

/** Empty summary returned when the Recent Activity widget has no data or fails closed. */
export const EMPTY_RECENT_ACTIVITY_SUMMARY: IssueRecentActivitySummary = {
  Counts: {
    Total: 0,
    Inbound: 0,
    Outbound: 0,
    Internal: 0,
  },
  TopRows: [],
};

/** Shared result wrapper for extended widget loaders. */
export interface ExtendedWidgetLoadResult<TSummary> {
  Denied: boolean;
  DeniedReason: IssuesWidgetDeniedReason | null;
  ErrorMessage: string | null;
  Summary: TSummary;
}

/** Draft form values submitted from the Quick Report Issue widget. */
export interface QuickReportIssueDraft {
  Title: string;
  Description: string;
  IssueTypeID: string | null;
  DefaultStatusID: string | null;
  Severity: IssueSeverity;
  AppScope: string | null;
}

/** Validation outcome for a Quick Report Issue draft. */
export interface QuickReportValidationResult {
  Valid: boolean;
  Reason: string | null;
}

/** Options returned when loading reference data for the Quick Report Issue widget. */
export interface QuickReportOptionsResult {
  Denied: boolean;
  DeniedReason: IssuesWidgetDeniedReason | null;
  ErrorMessage: string | null;
  IssueTypes: mjBizAppsIssuesIssueTypeEntity[];
  DefaultStatusID: string | null;
}

/** Result returned when submitting a new issue from the Quick Report Issue widget. */
export interface QuickReportSubmitResult {
  Denied: boolean;
  DeniedReason: IssuesWidgetDeniedReason | null;
  Success: boolean;
  ErrorMessage: string | null;
  CreatedIssueID: string | null;
  CreatedIssueNumber: string | null;
  CreatedIssueTitle: string | null;
}

/**
 * Builds canonical {@link WidgetDiscoveryMetadata} for {@link IssuesSlaHealthWidgetComponent}.
 */
export function BuildSlaHealthWidgetDiscoveryMetadata(): WidgetDiscoveryMetadata {
  const base = BuildWidgetDiscoveryFromCompiledClass(ISSUES_SLA_HEALTH_WIDGET_CLASS, {
    Name: ISSUES_SLA_HEALTH_WIDGET_CLASS,
    Title: 'SLA & Triage Health',
    Description: 'Live SLA attainment, overdue response and resolution targets, and untriaged issue backlog.',
    Icon: 'fa-solid fa-stopwatch-20',
    SupportedSurfaces: SLA_HEALTH_SUPPORTED_SURFACES,
    DefaultSizeClass: 'md',
    DefaultColSpan: 6,
    DefaultRowSpan: 2,
    Properties: [
      {
        name: 'maxItems',
        type: 'number',
        required: false,
        defaultValue: DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
        description: 'Maximum number of urgent SLA issues displayed.',
      },
    ],
    SettingsSchema: {
      type: 'object',
      title: 'SLA & Triage Health Settings',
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
 * Builds canonical {@link WidgetDiscoveryMetadata} for {@link IssuesStatusBreakdownWidgetComponent}.
 */
export function BuildStatusBreakdownWidgetDiscoveryMetadata(): WidgetDiscoveryMetadata {
  const base = BuildWidgetDiscoveryFromCompiledClass(ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS, {
    Name: ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS,
    Title: 'Issue Status Breakdown',
    Description: 'Distribution of active, resolved, and closed issues across workflow statuses and severity tiers.',
    Icon: 'fa-solid fa-chart-bar',
    SupportedSurfaces: STATUS_BREAKDOWN_SUPPORTED_SURFACES,
    DefaultSizeClass: 'md',
    DefaultColSpan: 6,
    DefaultRowSpan: 2,
    Properties: [],
    SettingsSchema: {
      type: 'object',
      title: 'Issue Status Breakdown Settings',
      properties: {},
      additionalProperties: false,
    },
  });

  return {
    ...base,
    Namespace: ISSUES_SOURCE_APP,
  };
}

/**
 * Builds canonical {@link WidgetDiscoveryMetadata} for {@link IssuesRecentActivityWidgetComponent}.
 */
export function BuildRecentActivityWidgetDiscoveryMetadata(): WidgetDiscoveryMetadata {
  const base = BuildWidgetDiscoveryFromCompiledClass(ISSUES_RECENT_ACTIVITY_WIDGET_CLASS, {
    Name: ISSUES_RECENT_ACTIVITY_WIDGET_CLASS,
    Title: 'Recent Issue Activity',
    Description: 'Latest comments and updates across tracked issues with direct links to each thread.',
    Icon: 'fa-solid fa-comments',
    SupportedSurfaces: RECENT_ACTIVITY_SUPPORTED_SURFACES,
    DefaultSizeClass: 'md',
    DefaultColSpan: 6,
    DefaultRowSpan: 2,
    Properties: [
      {
        name: 'maxItems',
        type: 'number',
        required: false,
        defaultValue: DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
        description: 'Maximum number of recent comments displayed.',
      },
    ],
    SettingsSchema: {
      type: 'object',
      title: 'Recent Issue Activity Settings',
      properties: {
        maxItems: {
          type: 'integer',
          title: 'Maximum comments shown',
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
 * Builds canonical {@link WidgetDiscoveryMetadata} for {@link IssuesQuickReportWidgetComponent}.
 */
export function BuildQuickReportWidgetDiscoveryMetadata(): WidgetDiscoveryMetadata {
  const base = BuildWidgetDiscoveryFromCompiledClass(ISSUES_QUICK_REPORT_WIDGET_CLASS, {
    Name: ISSUES_QUICK_REPORT_WIDGET_CLASS,
    Title: 'Quick Report Issue',
    Description: 'Submit a new bug, feedback item, or support request directly from Home or any dashboard.',
    Icon: 'fa-solid fa-circle-plus',
    SupportedSurfaces: QUICK_REPORT_SUPPORTED_SURFACES,
    DefaultSizeClass: 'sm',
    DefaultColSpan: 4,
    DefaultRowSpan: 2,
    Properties: [
      {
        name: 'appScope',
        type: 'string',
        required: false,
        description: 'Optional default AppScope stamped on submitted issues.',
      },
    ],
    SettingsSchema: {
      type: 'object',
      title: 'Quick Report Issue Settings',
      properties: {
        appScope: {
          type: 'string',
          title: 'Default app scope',
          maxLength: 255,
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

/** Static discovery metadata constant for {@link IssuesSlaHealthWidgetComponent}. */
export const ISSUES_SLA_HEALTH_DISCOVERY_METADATA: WidgetDiscoveryMetadata =
  BuildSlaHealthWidgetDiscoveryMetadata();

/** Static discovery metadata constant for {@link IssuesStatusBreakdownWidgetComponent}. */
export const ISSUES_STATUS_BREAKDOWN_DISCOVERY_METADATA: WidgetDiscoveryMetadata =
  BuildStatusBreakdownWidgetDiscoveryMetadata();

/** Static discovery metadata constant for {@link IssuesRecentActivityWidgetComponent}. */
export const ISSUES_RECENT_ACTIVITY_DISCOVERY_METADATA: WidgetDiscoveryMetadata =
  BuildRecentActivityWidgetDiscoveryMetadata();

/** Static discovery metadata constant for {@link IssuesQuickReportWidgetComponent}. */
export const ISSUES_QUICK_REPORT_DISCOVERY_METADATA: WidgetDiscoveryMetadata =
  BuildQuickReportWidgetDiscoveryMetadata();

const PRIORITY_RANK: Readonly<Record<IssuePriority, number>> = {
  Critical: 0,
  High: 1,
  Medium: 2,
  Low: 3,
};

const SLA_STATE_RANK: Readonly<Record<IssueSlaState, number>> = {
  breached: 0,
  'due-soon': 1,
  'on-track': 2,
  'no-sla': 3,
  completed: 4,
};

function toMs(value: Date | string | null | undefined): number | null {
  if (!value) {
    return null;
  }
  const ms = value instanceof Date ? value.getTime() : Date.parse(value);
  return Number.isFinite(ms) ? ms : null;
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

function normalizeLimit(maxItems: number): number {
  return Number.isFinite(maxItems)
    ? Math.max(0, Math.floor(maxItems))
    : DEFAULT_ISSUES_WIDGET_MAX_ITEMS;
}

function resolveEarliestActiveDueMs(row: IssueSlaWidgetRow): number | null {
  const candidates: number[] = [];
  if (!row.FirstRespondedAt) {
    const firstRespMs = toMs(row.FirstResponseDueAt);
    if (firstRespMs !== null) {
      candidates.push(firstRespMs);
    }
  }
  if (!row.ResolvedAt) {
    const resolutionMs = toMs(row.ResolutionDueAt);
    if (resolutionMs !== null) {
      candidates.push(resolutionMs);
    }
  }
  if (candidates.length === 0) {
    return null;
  }
  return Math.min(...candidates);
}

/**
 * Classifies an issue row's SLA state relative to `nowMs`.
 * Evaluates active `FirstResponseDueAt` (when not yet responded) and `ResolutionDueAt` (when not yet resolved).
 */
export function ClassifyIssueSlaState(
  row: IssueSlaWidgetRow,
  nowMs: number = Date.now(),
  dueSoonWindowMs: number = SLA_DUE_SOON_WINDOW_MS,
): IssueSlaState {
  if (!IsIssueRowOpen(row)) {
    return 'completed';
  }
  const targetMs = resolveEarliestActiveDueMs(row);
  if (targetMs === null) {
    return 'no-sla';
  }
  if (targetMs < nowMs) {
    return 'breached';
  }
  if (targetMs <= nowMs + dueSoonWindowMs) {
    return 'due-soon';
  }
  return 'on-track';
}

/** Maps an {@link IssueSlaState} to its UI label and semantic tone. */
export function ResolveSlaStatePresentation(
  state: IssueSlaState,
): { Label: string; Tone: IssuePrimitiveTone } {
  switch (state) {
    case 'breached':
      return { Label: 'Breached', Tone: 'error' };
    case 'due-soon':
      return { Label: 'Due Soon', Tone: 'warning' };
    case 'on-track':
      return { Label: 'On Track', Tone: 'success' };
    case 'completed':
      return { Label: 'Met', Tone: 'neutral' };
    default:
      return { Label: 'No SLA', Tone: 'neutral' };
  }
}

/**
 * Computes SLA attainment metrics and top-N urgent open rows for {@link IssuesSlaHealthWidgetComponent}.
 */
export function ComputeSlaHealthSummary(
  rows: readonly IssueSlaWidgetRow[],
  maxItems: number = DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
  nowMs: number = Date.now(),
  dueSoonWindowMs: number = SLA_DUE_SOON_WINDOW_MS,
): IssueSlaHealthSummary {
  const limit = normalizeLimit(maxItems);
  const kpis = ComputeIssueKPIs(rows);

  let breached = 0;
  let dueSoon = 0;
  let onTrack = 0;

  const openClassified: Array<{
    row: IssueSlaWidgetRow;
    state: IssueSlaState;
    targetDueMs: number | null;
  }> = [];

  for (const row of rows) {
    const state = ClassifyIssueSlaState(row, nowMs, dueSoonWindowMs);
    if (state === 'completed') {
      continue;
    }
    if (state === 'breached') {
      breached++;
    } else if (state === 'due-soon') {
      dueSoon++;
    } else if (state === 'on-track') {
      onTrack++;
    }
    openClassified.push({
      row,
      state,
      targetDueMs: resolveEarliestActiveDueMs(row),
    });
  }

  openClassified.sort((a, b) => {
    const stateDiff = SLA_STATE_RANK[a.state] - SLA_STATE_RANK[b.state];
    if (stateDiff !== 0) {
      return stateDiff;
    }
    if (a.targetDueMs !== null && b.targetDueMs !== null && a.targetDueMs !== b.targetDueMs) {
      return a.targetDueMs - b.targetDueMs;
    }
    const prioDiff =
      PRIORITY_RANK[normalizePriority(a.row.Priority)] -
      PRIORITY_RANK[normalizePriority(b.row.Priority)];
    if (prioDiff !== 0) {
      return prioDiff;
    }
    const timeDiff = (toMs(b.row.__mj_CreatedAt) ?? 0) - (toMs(a.row.__mj_CreatedAt) ?? 0);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return a.row.ID.localeCompare(b.row.ID);
  });

  const trackedOpen = breached + dueSoon + onTrack;
  const onTrackPercent =
    trackedOpen > 0 ? Math.round(((dueSoon + onTrack) / trackedOpen) * 100) : null;

  const topRows: IssueSlaHealthItem[] = openClassified.slice(0, limit).map((entry) => {
    const priority = normalizePriority(entry.row.Priority);
    const presentation = ResolveSlaStatePresentation(entry.state);
    return {
      ID: entry.row.ID,
      IssueNumber: entry.row.IssueNumber?.trim() || 'ISSUE',
      Title: entry.row.Title?.trim() || 'Untitled Issue',
      AppScope: entry.row.AppScope?.trim() || 'Global',
      Priority: priority,
      PriorityTone: ResolveIssuePriorityTone(priority),
      SlaState: entry.state,
      SlaLabel: presentation.Label,
      SlaTone: presentation.Tone,
      TargetDueIso: entry.targetDueMs !== null ? new Date(entry.targetDueMs).toISOString() : '',
    };
  });

  return {
    Counts: {
      AtRisk: breached + dueSoon,
      Breached: breached,
      DueSoon: dueSoon,
      OnTrack: onTrack,
      TrackedOpen: trackedOpen,
      Untriaged: kpis.Untriaged,
      Unassigned: kpis.Unassigned,
      OnTrackPercent: onTrackPercent,
    },
    TopRows: topRows,
  };
}

/**
 * Computes workflow status distribution bars and lifecycle counts for {@link IssuesStatusBreakdownWidgetComponent}.
 */
export function ComputeStatusBreakdownSummary(
  rows: readonly IssueStatusBreakdownRow[],
  orderedStatuses: readonly Pick<mjBizAppsIssuesIssueStatusEntity, 'Name' | 'Sequence' | 'IsResolved' | 'IsTerminal'>[] = [],
): IssueStatusBreakdownSummary {
  const kpis = ComputeIssueKPIs(rows);
  const buckets = new Map<string, { label: string; count: number; isResolved: boolean; isClosed: boolean }>();

  for (const row of rows) {
    const label = MapIssueStatusLabel(row.Status);
    const key = label.trim().toLowerCase();
    const existing = buckets.get(key);
    if (existing) {
      existing.count++;
    } else {
      buckets.set(key, {
        label,
        count: 1,
        isResolved: Boolean(row.ResolvedAt) || key === 'resolved',
        isClosed: Boolean(row.ClosedAt) || key === 'closed' || key === "won't fix",
      });
    }
  }

  const orderedKeys = new Set<string>();
  const segments: IssueStatusBreakdownSegment[] = [];
  const total = rows.length;

  for (const status of orderedStatuses) {
    const label = MapIssueStatusLabel(status.Name);
    const key = label.trim().toLowerCase();
    orderedKeys.add(key);
    const bucket = buckets.get(key);
    if (!bucket || bucket.count === 0) {
      continue;
    }
    segments.push({
      Key: key,
      Label: bucket.label,
      Count: bucket.count,
      Percent: total > 0 ? Math.round((bucket.count / total) * 100) : 0,
      Tone: ResolveIssueStatusTone(bucket.label, status.IsResolved, status.IsTerminal),
    });
  }

  const remaining = Array.from(buckets.entries())
    .filter(([key]) => !orderedKeys.has(key))
    .sort(([, a], [, b]) => {
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      return a.label.localeCompare(b.label);
    });

  for (const [key, bucket] of remaining) {
    segments.push({
      Key: key,
      Label: bucket.label,
      Count: bucket.count,
      Percent: total > 0 ? Math.round((bucket.count / total) * 100) : 0,
      Tone: ResolveIssueStatusTone(bucket.label, bucket.isResolved, bucket.isClosed),
    });
  }

  return {
    Counts: {
      Total: kpis.Total,
      Active: kpis.Open,
      Resolved: kpis.Resolved,
      Closed: kpis.Closed,
      Critical: kpis.Critical,
      High: kpis.High,
    },
    Segments: segments,
  };
}

/** Maps a comment `Source` value to a canonical UI Primitives tone. */
export function ResolveCommentSourceTone(
  source: IssueCommentSource | null | undefined,
): IssuePrimitiveTone {
  switch (source) {
    case 'inbound':
      return 'warning';
    case 'outbound':
      return 'info';
    default:
      return 'neutral';
  }
}

/** Maps a comment `Source` value to a short human-readable badge label. */
export function ResolveCommentSourceLabel(
  source: IssueCommentSource | null | undefined,
): string {
  switch (source) {
    case 'inbound':
      return 'Inbound';
    case 'outbound':
      return 'Outbound';
    default:
      return 'Internal';
  }
}

/** Collapses whitespace and truncates a comment body for compact widget rows. */
export function FormatActivitySnippet(body: string | null | undefined, maxLength: number = 120): string {
  const collapsed = typeof body === 'string' ? body.replace(/\s+/g, ' ').trim() : '';
  if (!collapsed) {
    return 'Comment posted';
  }
  const safeMax = Number.isFinite(maxLength) && maxLength > 3 ? Math.floor(maxLength) : 120;
  if (collapsed.length <= safeMax) {
    return collapsed;
  }
  return `${collapsed.slice(0, safeMax - 1).trimEnd()}…`;
}

function formatShortActivityDate(value: Date | string | null | undefined): string {
  const ms = toMs(value);
  if (ms === null) {
    return '';
  }
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Computes source counts and latest comment rows for {@link IssuesRecentActivityWidgetComponent}.
 */
export function ComputeRecentActivitySummary(
  rows: readonly IssueActivityWidgetRow[],
  maxItems: number = DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
): IssueRecentActivitySummary {
  const limit = normalizeLimit(maxItems);
  let inbound = 0;
  let outbound = 0;
  let internal = 0;

  for (const row of rows) {
    if (row.Source === 'inbound') {
      inbound++;
    } else if (row.Source === 'outbound') {
      outbound++;
    } else {
      internal++;
    }
  }

  const sorted = [...rows].sort((a, b) => {
    const timeDiff = (toMs(b.__mj_CreatedAt) ?? 0) - (toMs(a.__mj_CreatedAt) ?? 0);
    if (timeDiff !== 0) {
      return timeDiff;
    }
    return a.ID.localeCompare(b.ID);
  });

  const topRows: IssueRecentActivityItem[] = sorted.slice(0, limit).map((row) => {
    const source: IssueCommentSource =
      row.Source === 'inbound' || row.Source === 'outbound' ? row.Source : 'internal';
    return {
      ID: row.ID,
      IssueID: row.IssueID?.trim() || '',
      IssueNumber: row.Issue?.trim() || 'ISSUE',
      AuthorLabel: row.AuthorPerson?.trim() || row.AuthorEmail?.trim() || 'Team Member',
      Snippet: FormatActivitySnippet(row.Body),
      Source: source,
      SourceLabel: ResolveCommentSourceLabel(source),
      SourceTone: ResolveCommentSourceTone(source),
      CreatedAtLabel: formatShortActivityDate(row.__mj_CreatedAt),
    };
  });

  return {
    Counts: {
      Total: rows.length,
      Inbound: inbound,
      Outbound: outbound,
      Internal: internal,
    },
    TopRows: topRows,
  };
}

/**
 * Resolves the optional default `appScope` from `WidgetHostProps.userSettings`,
 * `Panel.config.props`, or the component fallback `@Input()`.
 */
export function ResolveWidgetAppScope(
  widgetHostProps: WidgetHostProps | null | undefined,
  panelConfig: PanelConfig | null | undefined,
  fallback: string | null = null,
): string | null {
  const userSetting = widgetHostProps?.userSettings?.['appScope'];
  if (typeof userSetting === 'string' && userSetting.trim().length > 0) {
    return userSetting.trim();
  }

  const panelProps = panelConfig?.['props'];
  if (panelProps && typeof panelProps === 'object' && !Array.isArray(panelProps)) {
    const configured = (panelProps as JsonObject)['appScope'];
    if (typeof configured === 'string' && configured.trim().length > 0) {
      return configured.trim();
    }
  }

  return typeof fallback === 'string' && fallback.trim().length > 0 ? fallback.trim() : null;
}

/** Validates a Quick Report Issue draft before attempting to save. */
export function ValidateQuickReportDraft(draft: QuickReportIssueDraft): QuickReportValidationResult {
  if (draft.Title.trim().length === 0) {
    return { Valid: false, Reason: 'Title is required.' };
  }
  if (!draft.IssueTypeID || draft.IssueTypeID.trim().length === 0) {
    return { Valid: false, Reason: 'Select an issue type.' };
  }
  if (!draft.DefaultStatusID || draft.DefaultStatusID.trim().length === 0) {
    return { Valid: false, Reason: 'Default issue status is unavailable.' };
  }
  if (
    draft.Severity !== 'Low' &&
    draft.Severity !== 'Medium' &&
    draft.Severity !== 'High' &&
    draft.Severity !== 'Critical'
  ) {
    return { Valid: false, Reason: 'Select a valid severity level.' };
  }
  return { Valid: true, Reason: null };
}

/** Derives the default `Priority` from the selected issue type, falling back to `'Medium'`. */
export function ResolveQuickReportDefaultPriority(
  issueTypes: readonly Pick<mjBizAppsIssuesIssueTypeEntity, 'ID' | 'DefaultPriority'>[],
  selectedTypeId: string | null,
): IssuePriority {
  if (!selectedTypeId) {
    return 'Medium';
  }
  const match = issueTypes.find((t) => t.ID === selectedTypeId);
  return normalizePriority(match?.DefaultPriority);
}

function hasEntity(provider: IssuesWidgetMetadataContext | null | undefined, entityName: string): boolean {
  if (!provider) {
    return false;
  }
  if (typeof provider.EntityByName !== 'function') {
    return true;
  }
  return Boolean(provider.EntityByName(entityName));
}

function formatError(operationName: string, err: Error | string): string {
  const detail = err instanceof Error ? err.message : err;
  return detail ? `${operationName}: ${detail}` : operationName;
}

/** Options for loading SLA Health widget data. */
export interface LoadSlaHealthWidgetDataOptions {
  Provider: IssuesWidgetMetadataContext | null | undefined;
  RunViewRunner?: TypedWidgetRunViewRunner<IssueSlaWidgetRow> | null;
  HostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
  RequiredOrganizationId?: string | null;
  RequireOrganizationScope?: boolean;
  OpenStatusIds?: readonly string[];
  MaxItems?: number;
  NowMs?: number;
  LogError?: IssuesWidgetLogErrorFn;
}

/**
 * Loads SLA & Triage Health data using fail-closed scope resolution and explicit simple-row projections.
 */
export async function LoadSlaHealthWidgetData(
  options: LoadSlaHealthWidgetDataOptions,
): Promise<ExtendedWidgetLoadResult<IssueSlaHealthSummary>> {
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
      Summary: EMPTY_SLA_HEALTH_SUMMARY,
    };
  }
  if (!hasEntity(options.Provider, 'MJ_BizApps_Issues: Issues')) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_SLA_HEALTH_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));
  try {
    const runner: TypedWidgetRunViewRunner<IssueSlaWidgetRow> = options.RunViewRunner ?? new RunView();
    const result = await runner.RunView({
      EntityName: 'MJ_BizApps_Issues: Issues',
      ExtraFilter: BuildOpenQueueExtraFilter({ OpenStatusIds: options.OpenStatusIds }),
      OrderBy: '__mj_CreatedAt DESC',
      MaxRows: DEFAULT_ISSUES_WIDGET_FETCH_LIMIT,
      Fields: [...ISSUE_SLA_WIDGET_FIELDS],
      ResultType: 'simple',
    });

    if (!result.Success) {
      const msg = result.ErrorMessage?.trim() || 'Unable to load SLA health.';
      logError(formatError(SLA_HEALTH_LOG_OPERATION, msg));
      return { Denied: false, DeniedReason: null, ErrorMessage: msg, Summary: EMPTY_SLA_HEALTH_SUMMARY };
    }

    const rows = Array.isArray(result.Results) ? result.Results : [];
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: ComputeSlaHealthSummary(
        rows,
        options.MaxItems ?? DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
        options.NowMs ?? Date.now(),
      ),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load SLA health.';
    logError(formatError(SLA_HEALTH_LOG_OPERATION, msg));
    return { Denied: false, DeniedReason: null, ErrorMessage: msg, Summary: EMPTY_SLA_HEALTH_SUMMARY };
  }
}

/**
 * Enforces fail-closed scope resolution before invoking `IssueEngineBase.Config` and loading SLA health.
 */
export async function LoadScopedSlaHealthWidgetData(
  options: Omit<LoadSlaHealthWidgetDataOptions, 'Provider' | 'OpenStatusIds'> & {
    Provider: IMetadataProvider | null | undefined;
  },
): Promise<ExtendedWidgetLoadResult<IssueSlaHealthSummary>> {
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
      Summary: EMPTY_SLA_HEALTH_SUMMARY,
    };
  }
  if (!hasEntity(options.Provider, 'MJ_BizApps_Issues: Issues')) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_SLA_HEALTH_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));
  const openStatusIds = await LoadOpenIssueStatusIds(options.Provider, SLA_HEALTH_LOG_OPERATION, logError, {
    HostContext: options.HostContext,
    RequiredOrganizationId: options.RequiredOrganizationId,
    RequireOrganizationScope: options.RequireOrganizationScope,
  });

  return LoadSlaHealthWidgetData({
    ...options,
    RunViewRunner:
      options.RunViewRunner ??
      (options.Provider ? RunView.FromMetadataProvider(options.Provider) : undefined),
    OpenStatusIds: openStatusIds,
    LogError: logError,
  });
}

/** Options for loading Status Breakdown widget data. */
export interface LoadStatusBreakdownWidgetDataOptions {
  Provider: IssuesWidgetMetadataContext | null | undefined;
  RunViewRunner?: TypedWidgetRunViewRunner<IssueStatusBreakdownRow> | null;
  HostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
  RequiredOrganizationId?: string | null;
  RequireOrganizationScope?: boolean;
  OrderedStatuses?: readonly Pick<mjBizAppsIssuesIssueStatusEntity, 'Name' | 'Sequence' | 'IsResolved' | 'IsTerminal'>[];
  LogError?: IssuesWidgetLogErrorFn;
}

/**
 * Loads Issue Status Breakdown data using fail-closed scope resolution and `ResultType: 'simple'`.
 */
export async function LoadStatusBreakdownWidgetData(
  options: LoadStatusBreakdownWidgetDataOptions,
): Promise<ExtendedWidgetLoadResult<IssueStatusBreakdownSummary>> {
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
      Summary: EMPTY_STATUS_BREAKDOWN_SUMMARY,
    };
  }
  if (!hasEntity(options.Provider, 'MJ_BizApps_Issues: Issues')) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_STATUS_BREAKDOWN_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));
  try {
    const runner: TypedWidgetRunViewRunner<IssueStatusBreakdownRow> = options.RunViewRunner ?? new RunView();
    const result = await runner.RunView({
      EntityName: 'MJ_BizApps_Issues: Issues',
      OrderBy: '__mj_CreatedAt DESC',
      MaxRows: DEFAULT_STATUS_BREAKDOWN_FETCH_LIMIT,
      Fields: [...ISSUE_STATUS_BREAKDOWN_FIELDS],
      ResultType: 'simple',
    });

    if (!result.Success) {
      const msg = result.ErrorMessage?.trim() || 'Unable to load issue status breakdown.';
      logError(formatError(STATUS_BREAKDOWN_LOG_OPERATION, msg));
      return {
        Denied: false,
        DeniedReason: null,
        ErrorMessage: msg,
        Summary: EMPTY_STATUS_BREAKDOWN_SUMMARY,
      };
    }

    const rows = Array.isArray(result.Results) ? result.Results : [];
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: ComputeStatusBreakdownSummary(rows, options.OrderedStatuses ?? []),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load issue status breakdown.';
    logError(formatError(STATUS_BREAKDOWN_LOG_OPERATION, msg));
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: msg,
      Summary: EMPTY_STATUS_BREAKDOWN_SUMMARY,
    };
  }
}

/**
 * Enforces fail-closed scope resolution before invoking `IssueEngineBase.Config` and loading status breakdown.
 */
export async function LoadScopedStatusBreakdownWidgetData(
  options: Omit<LoadStatusBreakdownWidgetDataOptions, 'Provider' | 'OrderedStatuses'> & {
    Provider: IMetadataProvider | null | undefined;
  },
): Promise<ExtendedWidgetLoadResult<IssueStatusBreakdownSummary>> {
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
      Summary: EMPTY_STATUS_BREAKDOWN_SUMMARY,
    };
  }
  if (!hasEntity(options.Provider, 'MJ_BizApps_Issues: Issues')) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_STATUS_BREAKDOWN_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));
  let orderedStatuses: mjBizAppsIssuesIssueStatusEntity[] = [];
  try {
    await IssueEngineBase.Instance.Config(false, options.Provider?.CurrentUser, options.Provider ?? undefined);
    orderedStatuses = IssueEngineBase.Instance.OrderedStatuses;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load issue statuses.';
    logError(formatError(STATUS_BREAKDOWN_LOG_OPERATION, msg));
  }

  return LoadStatusBreakdownWidgetData({
    ...options,
    RunViewRunner:
      options.RunViewRunner ??
      (options.Provider ? RunView.FromMetadataProvider(options.Provider) : undefined),
    OrderedStatuses: orderedStatuses,
    LogError: logError,
  });
}

/** Options for loading Recent Issue Activity widget data. */
export interface LoadRecentActivityWidgetDataOptions {
  Provider: IssuesWidgetMetadataContext | null | undefined;
  RunViewRunner?: TypedWidgetRunViewRunner<IssueActivityWidgetRow> | null;
  HostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
  RequiredOrganizationId?: string | null;
  RequireOrganizationScope?: boolean;
  MaxItems?: number;
  LogError?: IssuesWidgetLogErrorFn;
}

/**
 * Loads recent comment activity on `MJ_BizApps_Issues: Issue Comments` using fail-closed scope resolution.
 */
export async function LoadRecentActivityWidgetData(
  options: LoadRecentActivityWidgetDataOptions,
): Promise<ExtendedWidgetLoadResult<IssueRecentActivitySummary>> {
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
      Summary: EMPTY_RECENT_ACTIVITY_SUMMARY,
    };
  }
  if (!hasEntity(options.Provider, 'MJ_BizApps_Issues: Issue Comments')) {
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: EMPTY_RECENT_ACTIVITY_SUMMARY,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));
  try {
    const runner: TypedWidgetRunViewRunner<IssueActivityWidgetRow> = options.RunViewRunner ?? new RunView();
    const result = await runner.RunView({
      EntityName: 'MJ_BizApps_Issues: Issue Comments',
      OrderBy: '__mj_CreatedAt DESC',
      MaxRows: DEFAULT_ACTIVITY_WIDGET_FETCH_LIMIT,
      Fields: [...ISSUE_ACTIVITY_WIDGET_FIELDS],
      ResultType: 'simple',
    });

    if (!result.Success) {
      const msg = result.ErrorMessage?.trim() || 'Unable to load recent issue activity.';
      logError(formatError(RECENT_ACTIVITY_LOG_OPERATION, msg));
      return {
        Denied: false,
        DeniedReason: null,
        ErrorMessage: msg,
        Summary: EMPTY_RECENT_ACTIVITY_SUMMARY,
      };
    }

    const rows = Array.isArray(result.Results) ? result.Results : [];
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      Summary: ComputeRecentActivitySummary(rows, options.MaxItems ?? DEFAULT_ISSUES_WIDGET_MAX_ITEMS),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load recent issue activity.';
    logError(formatError(RECENT_ACTIVITY_LOG_OPERATION, msg));
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: msg,
      Summary: EMPTY_RECENT_ACTIVITY_SUMMARY,
    };
  }
}

/**
 * Loads active issue types and default status ID for {@link IssuesQuickReportWidgetComponent},
 * failing closed whenever scope resolution denies access.
 */
export async function LoadQuickReportOptions(
  provider: IMetadataProvider | null | undefined,
  hostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null,
  logError: IssuesWidgetLogErrorFn = (msg: string) => LogError(msg),
): Promise<QuickReportOptionsResult> {
  const scope = ResolveIssuesWidgetScope({
    CurrentUser: provider?.CurrentUser,
    HostContext: hostContext,
  });
  if (scope.Status === 'denied') {
    return {
      Denied: true,
      DeniedReason: scope.Reason,
      ErrorMessage: null,
      IssueTypes: [],
      DefaultStatusID: null,
    };
  }

  try {
    await IssueEngineBase.Instance.Config(false, provider?.CurrentUser, provider ?? undefined);
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: null,
      IssueTypes: IssueEngineBase.Instance.ActiveIssueTypes,
      DefaultStatusID: IssueEngineBase.Instance.DefaultStatus?.ID ?? null,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to load issue options.';
    logError(formatError(QUICK_REPORT_LOG_OPERATION, msg));
    return {
      Denied: false,
      DeniedReason: null,
      ErrorMessage: msg,
      IssueTypes: [],
      DefaultStatusID: null,
    };
  }
}

/** Minimal writable Issue entity surface required by {@link SubmitQuickReportIssue}. */
export interface QuickReportIssueRecord {
  ID: mjBizAppsIssuesIssueEntity['ID'];
  IssueNumber: mjBizAppsIssuesIssueEntity['IssueNumber'];
  Title: mjBizAppsIssuesIssueEntity['Title'];
  Description: mjBizAppsIssuesIssueEntity['Description'];
  IssueTypeID: mjBizAppsIssuesIssueEntity['IssueTypeID'];
  StatusID: mjBizAppsIssuesIssueEntity['StatusID'];
  Severity: mjBizAppsIssuesIssueEntity['Severity'];
  Priority: mjBizAppsIssuesIssueEntity['Priority'];
  ReporterEmail: mjBizAppsIssuesIssueEntity['ReporterEmail'];
  AppScope: mjBizAppsIssuesIssueEntity['AppScope'];
  LatestResult?: { CompleteMessage?: string | null } | null;
  NewRecord(): void;
  Save(): Promise<boolean>;
}

/** Options for submitting a Quick Report issue record. */
export interface SubmitQuickReportIssueOptions {
  Provider: IssuesWidgetMetadataContext | null | undefined;
  HostContext?: Pick<WidgetHostContext, 'userId' | 'organizationId'> | null;
  Draft: QuickReportIssueDraft;
  IssueTypes: readonly Pick<mjBizAppsIssuesIssueTypeEntity, 'ID' | 'DefaultPriority'>[];
  CreateIssueEntity: () => Promise<QuickReportIssueRecord>;
  LogError?: IssuesWidgetLogErrorFn;
}

/**
 * Validates scope and draft values, creates and saves a new `MJ_BizApps_Issues: Issues` record,
 * and returns a strongly typed result with error logging on failure.
 */
export async function SubmitQuickReportIssue(
  options: SubmitQuickReportIssueOptions,
): Promise<QuickReportSubmitResult> {
  const scope = ResolveIssuesWidgetScope({
    CurrentUser: options.Provider?.CurrentUser,
    HostContext: options.HostContext,
  });
  if (scope.Status === 'denied') {
    return {
      Denied: true,
      DeniedReason: scope.Reason,
      Success: false,
      ErrorMessage: null,
      CreatedIssueID: null,
      CreatedIssueNumber: null,
      CreatedIssueTitle: null,
    };
  }

  const validation = ValidateQuickReportDraft(options.Draft);
  if (!validation.Valid) {
    return {
      Denied: false,
      DeniedReason: null,
      Success: false,
      ErrorMessage: validation.Reason,
      CreatedIssueID: null,
      CreatedIssueNumber: null,
      CreatedIssueTitle: null,
    };
  }

  const logError = options.LogError ?? ((msg: string) => LogError(msg));
  try {
    const issue = await options.CreateIssueEntity();
    issue.NewRecord();
    issue.Title = options.Draft.Title.trim();
    issue.Description = options.Draft.Description.trim() || null;
    issue.IssueTypeID = options.Draft.IssueTypeID!.trim();
    issue.StatusID = options.Draft.DefaultStatusID!.trim();
    issue.Severity = options.Draft.Severity;
    issue.Priority = ResolveQuickReportDefaultPriority(options.IssueTypes, options.Draft.IssueTypeID);
    issue.ReporterEmail = scope.UserEmail;
    issue.AppScope = options.Draft.AppScope?.trim() || null;

    const saved = await issue.Save();
    if (!saved) {
      const msg = issue.LatestResult?.CompleteMessage?.trim() || 'Failed to submit the issue.';
      logError(formatError(QUICK_REPORT_LOG_OPERATION, msg));
      return {
        Denied: false,
        DeniedReason: null,
        Success: false,
        ErrorMessage: msg,
        CreatedIssueID: null,
        CreatedIssueNumber: null,
        CreatedIssueTitle: null,
      };
    }

    return {
      Denied: false,
      DeniedReason: null,
      Success: true,
      ErrorMessage: null,
      CreatedIssueID: issue.ID || null,
      CreatedIssueNumber: issue.IssueNumber || null,
      CreatedIssueTitle: issue.Title || null,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to submit issue.';
    logError(formatError(QUICK_REPORT_LOG_OPERATION, msg));
    return {
      Denied: false,
      DeniedReason: null,
      Success: false,
      ErrorMessage: msg,
      CreatedIssueID: null,
      CreatedIssueNumber: null,
      CreatedIssueTitle: null,
    };
  }
}

export type { EntityInfo };
