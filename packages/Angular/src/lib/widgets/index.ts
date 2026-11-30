import { IssuesMyAssignedWidgetComponent } from './issues-my-assigned-widget.component';
import { IssuesOpenQueueWidgetComponent } from './issues-open-queue-widget.component';

export { IssuesOpenQueueWidgetComponent } from './issues-open-queue-widget.component';
export { IssuesMyAssignedWidgetComponent } from './issues-my-assigned-widget.component';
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

/**
 * Tree-shaking retention helper ensuring both standalone compiled Issues widgets
 * retain their `@RegisterClass(BaseDashboardPart, ...)` decorators in ESBuild bundles.
 */
export function LoadIssuesWidgets(): void {
  void IssuesOpenQueueWidgetComponent;
  void IssuesMyAssignedWidgetComponent;
}
