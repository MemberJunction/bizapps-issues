import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { RegisterClass } from '@memberjunction/global';
import type { WidgetSurface } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart } from '@memberjunction/ng-dashboard-viewer';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJIconComponent,
    MJMetricComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import {
    AssertRunViewResultSuccess,
    BaseIssuesWidgetComponent,
    BuildIssuesWidgetDiscoveryMetadata,
    BuildOpenQueueExtraFilter,
    BuildSeverityExtraFilter,
    CanReadEntityMetadata,
    CreateScopedRunView,
    DEFAULT_WIDGET_MAX_ITEMS,
    ExtractRunViewCount,
    ISSUES_ENTITY_NAME,
    ISSUE_WIDGET_FIELDS,
    IsOpenIssueRow,
    MapWidgetIssueRow,
    MergeUniqueIssueRows,
    ResolveIssuesWidgetScope,
    SortIssueRowsByUrgency,
    URGENT_SEVERITY_SQL_PREDICATE,
    type IssueWidgetDisplayItem,
    type IssueWidgetEmptyReason,
    type IssueWidgetRow,
    type IssuesWidgetDiscoveryMetadata,
} from './issues-widget-shared';

/** Registered `BaseDashboardPart` ClassFactory key for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_CLASS = 'IssuesOpenQueueWidget' as const;

/** Stable widget catalog identifier for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_ID = 'issues-open-queue' as const;

/** Canonical host surfaces supported by {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES = [
    'home',
    'dashboard',
    'desktop-widget',
] as const satisfies readonly WidgetSurface[];

/** Discovery metadata descriptor for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_METADATA: IssuesWidgetDiscoveryMetadata =
    BuildIssuesWidgetDiscoveryMetadata({
        id: ISSUES_OPEN_QUEUE_WIDGET_ID,
        classRegistrationKey: ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        title: 'Issues: Open Queue',
        description: 'Active open issues prioritized by severity, priority, and recency.',
        category: 'Triage',
        icon: 'fa-solid fa-bug',
        supportedSurfaces: ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES,
        defaultColSpan: 6,
        defaultRowSpan: 2,
        properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_WIDGET_MAX_ITEMS,
                description: 'Maximum number of open issues rendered in the queue.',
            },
            {
                name: 'appScope',
                type: 'string',
                required: false,
                description: 'Optional AppScope filter narrowing the open queue.',
            },
        ],
        settingsSchema: {
            type: 'object',
            title: 'Issues Open Queue Settings',
            properties: {
                maxItems: {
                    type: 'integer',
                    title: 'Maximum issues displayed',
                    minimum: 1,
                    maximum: 25,
                    default: DEFAULT_WIDGET_MAX_ITEMS,
                },
                appScope: {
                    type: 'string',
                    title: 'Application scope filter',
                    maxLength: 50,
                },
            },
            additionalProperties: false,
        },
    });

/**
 * Standalone compiled Angular dashboard widget presenting the active open issue queue
 * across `home`, `dashboard`, and `desktop-widget` surfaces using `@memberjunction/ui-primitives-core`.
 */
@RegisterClass(BaseDashboardPart, ISSUES_OPEN_QUEUE_WIDGET_CLASS)
@Component({
    standalone: true,
    selector: 'mj-issues-open-queue-widget',
    imports: [
        CommonModule,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJMetricComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJBadgeComponent,
        MJIconComponent,
    ],
    templateUrl: './issues-open-queue-widget.component.html',
    styleUrls: ['./issues-open-queue-widget.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssuesOpenQueueWidgetComponent extends BaseIssuesWidgetComponent {
    public static readonly WidgetDiscoveryMetadata: IssuesWidgetDiscoveryMetadata =
        ISSUES_OPEN_QUEUE_WIDGET_METADATA;

    public VisibleIssues: IssueWidgetDisplayItem[] = [];
    public TotalOpenCount = 0;
    public CriticalCount = 0;
    public HighCount = 0;
    public EmptyReason: IssueWidgetEmptyReason | null = 'no-scope';

    constructor() {
        super(inject(ChangeDetectorRef));
    }

    public get EmptyTitle(): string {
        switch (this.EmptyReason) {
            case 'error':
                return 'Unable to load open queue';
            case 'no-scope':
                return 'Sign in to view open issues';
            default:
                return 'No open issues in queue';
        }
    }

    public get EmptyMessage(): string {
        switch (this.EmptyReason) {
            case 'error':
                return 'Open issues could not be loaded right now.';
            case 'no-scope':
                return 'A valid user session and scope are required to query issues.';
            default:
                return 'All open issues have been resolved or closed.';
        }
    }

    public override async loadContent(): Promise<void> {
        const requestId = ++this.activeRequestId;
        this.ErrorMessage = null;

        const provider = this.resolveMetadataProvider();
        const scope = ResolveIssuesWidgetScope(provider, this.WidgetHostProps, this.Panel?.config);
        if (!provider || !scope) {
            this.applyEmptyState('no-scope');
            return;
        }

        if (!CanReadEntityMetadata(provider, ISSUES_ENTITY_NAME)) {
            this.applyEmptyState('no-scope');
            return;
        }

        this.IsLoading = true;
        this.EmptyReason = null;
        this.cdr.markForCheck();

        try {
            const rv = CreateScopedRunView(provider);
            const maxItems = this.EffectiveMaxItems;
            const openFilter = BuildOpenQueueExtraFilter(scope.appScopeFilter);
            const urgentFilter = BuildSeverityExtraFilter(openFilter, URGENT_SEVERITY_SQL_PREDICATE);
            const criticalFilter = BuildSeverityExtraFilter(openFilter, "Severity = 'Critical'");
            const highFilter = BuildSeverityExtraFilter(openFilter, "Severity = 'High'");

            const [urgentResult, recentResult, totalResult, criticalResult, highResult] =
                await rv.RunViews<IssueWidgetRow>(
                    [
                        {
                            EntityName: ISSUES_ENTITY_NAME,
                            ExtraFilter: urgentFilter,
                            Fields: [...ISSUE_WIDGET_FIELDS],
                            OrderBy: 'Severity ASC, __mj_CreatedAt DESC',
                            MaxRows: maxItems * 3,
                            ResultType: 'simple',
                        },
                        {
                            EntityName: ISSUES_ENTITY_NAME,
                            ExtraFilter: openFilter,
                            Fields: [...ISSUE_WIDGET_FIELDS],
                            OrderBy: '__mj_CreatedAt DESC',
                            MaxRows: maxItems * 3,
                            ResultType: 'simple',
                        },
                        {
                            EntityName: ISSUES_ENTITY_NAME,
                            ExtraFilter: openFilter,
                            ResultType: 'count_only',
                        },
                        {
                            EntityName: ISSUES_ENTITY_NAME,
                            ExtraFilter: criticalFilter,
                            ResultType: 'count_only',
                        },
                        {
                            EntityName: ISSUES_ENTITY_NAME,
                            ExtraFilter: highFilter,
                            ResultType: 'count_only',
                        },
                    ],
                    scope.currentUser,
                );

            if (requestId !== this.activeRequestId) {
                return;
            }

            const verifiedUrgent = AssertRunViewResultSuccess(urgentResult, 'Urgent open queue RunView failed');
            const verifiedRecent = AssertRunViewResultSuccess(recentResult, 'Recent open queue RunView failed');
            const mergedRows = MergeUniqueIssueRows(verifiedUrgent.Results, verifiedRecent.Results);
            const openRows = SortIssueRowsByUrgency(mergedRows.filter((row) => IsOpenIssueRow(row)));
            const mapped = openRows.map(MapWidgetIssueRow);

            this.TotalOpenCount = ExtractRunViewCount(totalResult, 'Total open count query failed');
            this.CriticalCount = ExtractRunViewCount(criticalResult, 'Critical open count query failed');
            this.HighCount = ExtractRunViewCount(highResult, 'High open count query failed');
            this.VisibleIssues = mapped.slice(0, maxItems);
            this.EmptyReason = this.VisibleIssues.length === 0 ? 'empty' : null;
        } catch (error) {
            if (requestId !== this.activeRequestId) {
                return;
            }
            const detail = error instanceof Error ? error.message : String(error);
            this.logLoadFailure(
                'IssuesOpenQueueWidget: load open queue failed',
                detail,
                error instanceof Error ? error : undefined,
            );
            this.ErrorMessage = detail || 'Unable to load open issues.';
            this.applyEmptyState('error');
        } finally {
            if (requestId === this.activeRequestId) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    private applyEmptyState(reason: IssueWidgetEmptyReason): void {
        this.VisibleIssues = [];
        this.TotalOpenCount = 0;
        this.CriticalCount = 0;
        this.HighCount = 0;
        this.EmptyReason = reason;
        this.IsLoading = false;
        this.cdr.markForCheck();
    }
}
