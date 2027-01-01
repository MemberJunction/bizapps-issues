import { IssuesMyAssignedWidgetComponent } from './issues-my-assigned-widget.component';
import { IssuesOpenQueueWidgetComponent } from './issues-open-queue-widget.component';
import { IssuesQuickReportWidgetComponent } from './issues-quick-report-widget.component';
import { IssuesRecentActivityWidgetComponent } from './issues-recent-activity-widget.component';
import { IssuesSlaHealthWidgetComponent } from './issues-sla-health-widget.component';
import { IssuesStatusBreakdownWidgetComponent } from './issues-status-breakdown-widget.component';

export { IssuesOpenQueueWidgetComponent } from './issues-open-queue-widget.component';
export { IssuesMyAssignedWidgetComponent } from './issues-my-assigned-widget.component';
export { IssuesSlaHealthWidgetComponent } from './issues-sla-health-widget.component';
export { IssuesStatusBreakdownWidgetComponent } from './issues-status-breakdown-widget.component';
export { IssuesRecentActivityWidgetComponent } from './issues-recent-activity-widget.component';
export { IssuesQuickReportWidgetComponent } from './issues-quick-report-widget.component';
export {
  AreSupportedSurfacesCanonical,
  BuildMyAssignedExtraFilter,
  BuildMyAssignedWidgetDiscoveryMetadata,
  BuildOpenQueueExtraFilter,
  BuildOpenQueueWidgetDiscoveryMetadata,
  BuildSqlInList,
  ComputeIssuesWidgetSummary,
  DEFAULT_ISSUES_WIDGET_FETCH_LIMIT,
  DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
  DispatchWidgetOpenIssue,
  EMPTY_ISSUES_WIDGET_SUMMARY,
  FormatIssuePriorityLabel,
  ISSUE_WIDGET_FIELDS,
  ISSUES_MY_ASSIGNED_DISCOVERY_METADATA,
  ISSUES_MY_ASSIGNED_WIDGET_CLASS,
  ISSUES_OPEN_QUEUE_DISCOVERY_METADATA,
  ISSUES_OPEN_QUEUE_WIDGET_CLASS,
  ISSUES_SOURCE_APP,
  ISSUES_WIDGET_SHARED_CSS,
  IsValidUuid,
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
  ResolveWidgetMaxItems,
  type BuildIssuesExtraFilterOptions,
  type IssuePrimitiveTone,
  type IssuePriority,
  type IssuePriorityCounts,
  type IssueSeverity,
  type IssuesWidgetDeniedReason,
  type IssuesWidgetLogErrorFn,
  type IssuesWidgetMetadataContext,
  type IssuesWidgetOpenRecordTarget,
  type IssuesWidgetRunViewRunner,
  type IssuesWidgetScopeInput,
  type IssuesWidgetScopeResult,
  type IssuesWidgetSummary,
  type IssueWidgetRow,
  type IssueWidgetSummaryItem,
  type LoadIssuesWidgetDataOptions,
  type LoadIssuesWidgetDataResult,
  type LoadScopedIssuesWidgetDataOptions,
  type PersonIdRow,
} from './issues-widget-helpers';
export {
  BuildQuickReportWidgetDiscoveryMetadata,
  BuildRecentActivityWidgetDiscoveryMetadata,
  BuildSlaHealthWidgetDiscoveryMetadata,
  BuildStatusBreakdownWidgetDiscoveryMetadata,
  ClassifyIssueSlaState,
  ComputeRecentActivitySummary,
  ComputeSlaHealthSummary,
  ComputeStatusBreakdownSummary,
  DEFAULT_ACTIVITY_WIDGET_FETCH_LIMIT,
  DEFAULT_STATUS_BREAKDOWN_FETCH_LIMIT,
  EMPTY_RECENT_ACTIVITY_SUMMARY,
  EMPTY_SLA_HEALTH_SUMMARY,
  EMPTY_STATUS_BREAKDOWN_SUMMARY,
  FormatActivitySnippet,
  ISSUE_ACTIVITY_WIDGET_FIELDS,
  ISSUE_SLA_WIDGET_FIELDS,
  ISSUE_STATUS_BREAKDOWN_FIELDS,
  ISSUES_EXTENDED_WIDGET_CSS,
  ISSUES_QUICK_REPORT_DISCOVERY_METADATA,
  ISSUES_QUICK_REPORT_WIDGET_CLASS,
  ISSUES_RECENT_ACTIVITY_DISCOVERY_METADATA,
  ISSUES_RECENT_ACTIVITY_WIDGET_CLASS,
  ISSUES_SLA_HEALTH_DISCOVERY_METADATA,
  ISSUES_SLA_HEALTH_WIDGET_CLASS,
  ISSUES_STATUS_BREAKDOWN_DISCOVERY_METADATA,
  ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS,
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
  ResolveSlaStatePresentation,
  ResolveWidgetAppScope,
  SLA_DUE_SOON_WINDOW_MS,
  SLA_HEALTH_LOG_OPERATION,
  SLA_HEALTH_SUPPORTED_SURFACES,
  STATUS_BREAKDOWN_LOG_OPERATION,
  STATUS_BREAKDOWN_SUPPORTED_SURFACES,
  SubmitQuickReportIssue,
  ValidateQuickReportDraft,
  type ExtendedWidgetLoadResult,
  type IssueActivityWidgetRow,
  type IssueCommentSource,
  type IssueRecentActivityCounts,
  type IssueRecentActivityItem,
  type IssueRecentActivitySummary,
  type IssueSlaHealthCounts,
  type IssueSlaHealthItem,
  type IssueSlaHealthSummary,
  type IssueSlaState,
  type IssueSlaWidgetRow,
  type IssueStatusBreakdownCounts,
  type IssueStatusBreakdownRow,
  type IssueStatusBreakdownSegment,
  type IssueStatusBreakdownSummary,
  type LoadRecentActivityWidgetDataOptions,
  type LoadSlaHealthWidgetDataOptions,
  type LoadStatusBreakdownWidgetDataOptions,
  type QuickReportIssueDraft,
  type QuickReportIssueRecord,
  type QuickReportOptionsResult,
  type QuickReportSubmitResult,
  type QuickReportValidationResult,
  type SubmitQuickReportIssueOptions,
  type TypedWidgetRunViewRunner,
} from './issues-extended-widget-helpers';

/**
 * Tree-shaking retention helper ensuring all standalone compiled Issues widgets
 * retain their `@RegisterClass(BaseDashboardPart, ...)` decorators in ESBuild bundles.
 */
export function LoadIssuesWidgets(): void {
  void IssuesOpenQueueWidgetComponent;
  void IssuesMyAssignedWidgetComponent;
  void IssuesSlaHealthWidgetComponent;
  void IssuesStatusBreakdownWidgetComponent;
  void IssuesRecentActivityWidgetComponent;
  void IssuesQuickReportWidgetComponent;
}
