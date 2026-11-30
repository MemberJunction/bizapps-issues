import { IssuesOpenQueueWidgetComponent } from './issues-open-queue-widget.component';
import { IssuesMyAssignedWidgetComponent } from './issues-my-assigned-widget.component';

export {
    ISSUES_ENTITY_NAME,
    PEOPLE_ENTITY_NAME,
    ISSUES_WIDGET_SOURCE_APP,
    ISSUES_WIDGET_CATEGORY,
    DEFAULT_WIDGET_MAX_ITEMS,
    WIDGET_ISSUE_FIELDS,
    BaseIssuesWidgetComponent,
    BuildIssuesWidgetDiscoveryMetadata,
    CanReadEntityMetadata,
    IsCanonicalWidgetSurface,
    IsOpenIssueRow,
    SortIssueRowsByUrgency,
    StripMarkdownText,
    FormatIssueRelativeTime,
    SeverityToPrimitiveTone,
    StatusToPrimitiveTone,
    MapWidgetIssueRow,
    type IssuesWidgetDiscoveryMetadata,
    type IssuesWidgetMetadataOptions,
    type WidgetIssueRow,
    type WidgetIssueDisplayItem,
} from './issues-widget-shared';

export {
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES,
    ISSUES_OPEN_QUEUE_WIDGET_METADATA,
    IssuesOpenQueueWidgetComponent,
} from './issues-open-queue-widget.component';

export {
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES,
    ISSUES_MY_ASSIGNED_WIDGET_METADATA,
    IssuesMyAssignedWidgetComponent,
} from './issues-my-assigned-widget.component';

/**
 * Tree-shaking retention helper ensuring `@RegisterClass(BaseDashboardPart, ...)` decorators
 * for all compiled Issues dashboard widgets stay active in production bundles.
 */
export function LoadIssuesWidgets(): void {
    void IssuesOpenQueueWidgetComponent;
    void IssuesMyAssignedWidgetComponent;
}
