import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component } from '@angular/core';
import { RegisterClass } from '@memberjunction/global';
import type { WidgetSettingsSchema, WidgetSurface } from '@memberjunction/interactive-component-types';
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
    BaseIssuesWidgetComponent,
    BuildIssuesWidgetDiscoveryMetadata,
    CanReadEntityMetadata,
    CreateScopedRunView,
    DEFAULT_WIDGET_MAX_ITEMS,
    ISSUES_ENTITY_NAME,
    ISSUES_WIDGET_CATEGORY,
    IsOpenIssueRow,
    MapWidgetIssueRow,
    SortIssueRowsByUrgency,
    WIDGET_ISSUE_FIELDS,
    type IssuesWidgetDiscoveryMetadata,
    type WidgetIssueDisplayItem,
    type WidgetIssueRow,
} from './issues-widget-shared';

/** Registered `BaseDashboardPart` ClassFactory key for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_CLASS = 'IssuesOpenQueueWidget';

/** Canonical supported host surfaces for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES = [
    'home',
    'dashboard',
    'desktop-widget',
] as const satisfies readonly WidgetSurface[];

/** Discovery metadata descriptor for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_METADATA: IssuesWidgetDiscoveryMetadata =
    BuildIssuesWidgetDiscoveryMetadata({
        classRegistrationKey: ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        title: 'Issues Open Queue',
        description: 'Active open issue queue prioritized by severity and recency.',
        category: ISSUES_WIDGET_CATEGORY,
        icon: 'fa-solid fa-bug',
        supportedSurfaces: ISSUES_OPEN_QUEUE_SUPPORTED_SURFACES,
        defaultSizeClass: 'md',
        defaultColSpan: 6,
        defaultRowSpan: 2,
        properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_WIDGET_MAX_ITEMS,
                description: 'Maximum number of open issues shown in the queue.',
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
            },
            additionalProperties: false,
        },
    });

/**
 * Standalone compiled Angular dashboard widget displaying open Issues prioritized by
 * severity and recency across `home`, `dashboard`, and `desktop-widget` surfaces.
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

    public VisibleIssues: WidgetIssueDisplayItem[] = [];
    public TotalOpenCount = 0;
    public CriticalCount = 0;
    public HighCount = 0;

    constructor(cdr: ChangeDetectorRef) {
        super(cdr);
    }

    protected override defaultPlacementId(): string {
        return ISSUES_OPEN_QUEUE_WIDGET_CLASS;
    }

    protected override defaultSettingsSchema(): WidgetSettingsSchema | undefined {
        return ISSUES_OPEN_QUEUE_WIDGET_METADATA.SettingsSchema;
    }

    public override async loadContent(): Promise<void> {
        const requestId = ++this.activeRequestId;
        this.ErrorMessage = null;

        const provider = this.ProviderToUse;
        if (!CanReadEntityMetadata(provider, ISSUES_ENTITY_NAME)) {
            this.resetCounts();
            this.IsLoading = false;
            this.cdr.markForCheck();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = CreateScopedRunView(provider);
            const maxItems = this.EffectiveMaxItems;
            const result = await rv.RunView<WidgetIssueRow>(
                {
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: 'ClosedAt IS NULL',
                    Fields: [...WIDGET_ISSUE_FIELDS],
                    OrderBy: '__mj_CreatedAt DESC',
                    MaxRows: maxItems * 3,
                    ResultType: 'simple',
                },
                provider?.CurrentUser,
            );

            if (requestId !== this.activeRequestId) {
                return;
            }

            if (!result?.Success) {
                this.ErrorMessage = result?.ErrorMessage || 'Unable to load open issues.';
                this.resetCounts();
                return;
            }

            const rawRows = Array.isArray(result.Results) ? result.Results : [];
            const openRows = SortIssueRowsByUrgency(rawRows.filter((row) => IsOpenIssueRow(row)));
            const mapped = openRows.map(MapWidgetIssueRow);

            this.TotalOpenCount = mapped.length;
            this.CriticalCount = mapped.filter((item) => item.Severity === 'Critical').length;
            this.HighCount = mapped.filter((item) => item.Severity === 'High').length;
            this.VisibleIssues = mapped.slice(0, maxItems);
        } catch (err) {
            if (requestId !== this.activeRequestId) {
                return;
            }
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load open issues.';
            this.resetCounts();
        } finally {
            if (requestId === this.activeRequestId) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    private resetCounts(): void {
        this.VisibleIssues = [];
        this.TotalOpenCount = 0;
        this.CriticalCount = 0;
        this.HighCount = 0;
    }
}
