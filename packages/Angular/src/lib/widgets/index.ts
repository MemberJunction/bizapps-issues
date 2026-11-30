import {
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    IssuesMyAssignedWidgetComponent,
} from './issues-my-assigned-widget.component';
import {
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    IssuesOpenQueueWidgetComponent,
} from './issues-open-queue-widget.component';

export {
    AssertRunViewResultSuccess,
    BaseIssuesWidgetComponent,
    BuildIssuesWidgetDiscoveryMetadata,
    BuildOpenQueueExtraFilter,
    BuildSeverityExtraFilter,
    CanReadEntityMetadata,
    CreateScopedRunView,
    DEFAULT_WIDGET_MAX_ITEMS,
    ExtractRunViewCount,
    FormatIssueDateLabel,
    ISSUES_ENTITY_NAME,
    ISSUES_SOURCE_APP,
    ISSUE_WIDGET_FIELDS,
    IsOpenIssueRow,
    MAX_WIDGET_MAX_ITEMS,
    MIN_WIDGET_MAX_ITEMS,
    MapIssueSeverityTone,
    MapIssueStatusTone,
    MapWidgetIssueRow,
    MergeUniqueIssueRows,
    OPEN_ISSUE_SQL_PREDICATE,
    PEOPLE_ENTITY_NAME,
    ReadBooleanSetting,
    ReadBoundedIntegerSetting,
    ReadPanelConfigValue,
    ResolveIssuesWidgetScope,
    SortIssueRowsByUrgency,
    URGENT_SEVERITY_SQL_PREDICATE,
} from './issues-widget-shared';
export type {
    BuildIssuesWidgetMetadataOptions,
    IssueWidgetDisplayItem,
    IssueWidgetEmptyReason,
    IssueWidgetRow,
    IssuesWidgetDefaultSpan,
    IssuesWidgetDiscoveryMetadata,
    IssuesWidgetScope,
    WidgetIconName,
} from './issues-widget-shared';

export {
    ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES,
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_WIDGET_ID,
    ISSUES_OPEN_QUEUE_WIDGET_METADATA,
    IssuesOpenQueueWidgetComponent,
} from './issues-open-queue-widget.component';

export {
    BuildMyAssignedExtraFilter,
    ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES,
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_MY_ASSIGNED_WIDGET_ID,
    ISSUES_MY_ASSIGNED_WIDGET_METADATA,
    IssuesMyAssignedWidgetComponent,
} from './issues-my-assigned-widget.component';

/**
 * Tree-shaking retention hook ensuring compiled Issues dashboard widgets register
 * with `MJGlobal.Instance.ClassFactory` under `BaseDashboardPart`.
 */
export function LoadIssuesWidgets(): void {
    void ISSUES_OPEN_QUEUE_WIDGET_CLASS;
    void IssuesOpenQueueWidgetComponent;
    void ISSUES_MY_ASSIGNED_WIDGET_CLASS;
    void IssuesMyAssignedWidgetComponent;
}
