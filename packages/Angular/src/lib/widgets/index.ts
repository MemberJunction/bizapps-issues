import { LoadIssuesMyAssignedWidget } from './issues-my-assigned-widget.component';
import { LoadIssuesOpenQueueWidget } from './issues-open-queue-widget.component';

export * from './issues-widget-shared';
export {
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_WIDGET_METADATA,
    IssuesOpenQueueWidgetComponent,
    LoadIssuesOpenQueueWidget,
    SummarizeOpenIssuesQueue,
    BuildOpenQueueFilter,
    type IssuesOpenQueueWidgetDiscoveryMetadata,
    type IssuesOpenQueueWidgetSurface,
    type OpenQueueSummary,
} from './issues-open-queue-widget.component';
export {
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_MY_ASSIGNED_WIDGET_METADATA,
    IssuesMyAssignedWidgetComponent,
    LoadIssuesMyAssignedWidget,
    ResolveViewerAssigneeRecordIds,
    BuildMyAssignedIssuesFilter,
    SummarizeMyAssignedIssues,
    type IssuesMyAssignedWidgetDiscoveryMetadata,
    type IssuesMyAssignedWidgetSurface,
    type MyAssignedIssuesSummary,
} from './issues-my-assigned-widget.component';

/**
 * Tree-shaking retention anchor invoking loader helpers for all Issues pluggable widgets.
 */
export function LoadIssuesWidgets(): void {
    LoadIssuesOpenQueueWidget();
    LoadIssuesMyAssignedWidget();
}
