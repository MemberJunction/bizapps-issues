import { CommonModule } from '@angular/common';
import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    EventEmitter,
    Input,
    Output,
    inject,
} from '@angular/core';
import { RunView } from '@memberjunction/core';
import { EscapeSQLString, RegisterClass } from '@memberjunction/global';
import {
    BaseDashboardPart,
    BuildWidgetDiscoveryFromCompiledClass,
    type CompiledWidgetComponentInstance,
    type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardFooterDirective,
    MJCardHeaderDirective,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJStatTileComponent,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import {
    BuildNonTerminalStatusFilter,
    CanReadIssuesEntity,
    ClampWidgetMaxItems,
    DEFAULT_WIDGET_MAX_ITEMS,
    DispatchWidgetOpenRecord,
    ISSUES_ENTITY_NAME,
    ISSUES_WIDGET_CATEGORY,
    ISSUES_WIDGET_SOURCE_APP,
    ISSUE_WIDGET_FIELDS,
    LoadIssueStatusSets,
    MAX_WIDGET_ITEMS_CAP,
    MapIssueRowToWidgetItem,
    NormalizeSeverityFilter,
    ReadIntegerWidgetSetting,
    ReadStringWidgetSetting,
    SortIssueQueueRows,
    VALID_SEVERITY_FILTERS,
    WIDGET_QUERY_LIMIT,
    type IssueWidgetItemViewModel,
    type IssueWidgetRow,
    type IssuesWidgetHostContext,
    type IssuesWidgetHostProps,
    type IssuesWidgetInvokeActionRequest,
    type IssuesWidgetInvokeActionResult,
    type IssuesWidgetJsonObject,
    type IssuesWidgetNotifyRequest,
    type IssuesWidgetOpenRecordRequest,
    type IssuesWidgetSettingsSchema,
    type IssuesWidgetSizeClass,
    type IssuesWidgetSurface,
    type OpenQueueSeverityFilter,
} from './issues-widget-shared';

/** Registered `BaseDashboardPart` ClassFactory key for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_CLASS = 'IssuesOpenQueueWidget' as const;

/** Host surfaces supported by {@link IssuesOpenQueueWidgetComponent}. */
export type IssuesOpenQueueWidgetSurface = Extract<
    IssuesWidgetSurface,
    'home' | 'dashboard' | 'desktop-widget'
>;

/** Extended discovery metadata exposing both MJ P13 and catalog fields. */
export interface IssuesOpenQueueWidgetDiscoveryMetadata
    extends Omit<WidgetDiscoveryMetadata, 'SupportedSurfaces'> {
    readonly SupportedSurfaces: readonly IssuesOpenQueueWidgetSurface[];
    readonly id: typeof ISSUES_OPEN_QUEUE_WIDGET_CLASS;
    readonly title: string;
    readonly description: string;
    readonly category: typeof ISSUES_WIDGET_CATEGORY;
    readonly icon: 'fa-solid fa-bug';
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: typeof ISSUES_OPEN_QUEUE_WIDGET_CLASS;
    readonly supportedSurfaces: readonly IssuesOpenQueueWidgetSurface[];
    readonly defaultSizeClass: 'sm' | 'md' | 'lg' | 'wide' | 'tall';
    readonly defaultSpan: {
        readonly colSpan: number;
        readonly rowSpan: number;
    };
    readonly sourceApp: typeof ISSUES_WIDGET_SOURCE_APP;
}

/** Computed summary for the Issues Open Queue widget. */
export interface OpenQueueSummary {
    TotalOpenCount: number;
    CriticalOpenCount: number;
    HighOpenCount: number;
    VisibleItems: readonly IssueWidgetItemViewModel[];
    HasMore: boolean;
    HeaderTone: PrimitiveTone;
    HeaderBadgeLabel: string;
}

const OPEN_QUEUE_SURFACES: readonly IssuesOpenQueueWidgetSurface[] = [
    'home',
    'dashboard',
    'desktop-widget',
];

const OPEN_QUEUE_SETTINGS_SCHEMA: IssuesWidgetSettingsSchema = {
    type: 'object',
    title: 'Issues Open Queue Settings',
    properties: {
        maxItems: {
            type: 'integer',
            title: 'Maximum issues shown',
            description: 'Maximum number of open queue issues rendered in the list.',
            minimum: 1,
            maximum: MAX_WIDGET_ITEMS_CAP,
            default: DEFAULT_WIDGET_MAX_ITEMS,
        },
        severityFilter: {
            type: 'string',
            title: 'Severity filter',
            description: 'Optional severity filter applied to the open queue.',
            enum: ['All', 'Critical', 'High', 'Medium', 'Low'],
            default: 'All',
        },
        appScope: {
            type: 'string',
            title: 'App scope filter',
            description: 'Optional AppScope filter (for example Explorer or Issues).',
        },
    },
    additionalProperties: false,
};

const BASE_OPEN_QUEUE_DISCOVERY = BuildWidgetDiscoveryFromCompiledClass(
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    {
        Name: ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        Title: 'Issues Open Queue',
        Description: 'Live queue of open issues ordered by severity, priority, and age for rapid triage.',
        Icon: 'fa-solid fa-bug',
        SupportedSurfaces: OPEN_QUEUE_SURFACES,
        DefaultSizeClass: 'md',
        DefaultColSpan: 6,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_WIDGET_MAX_ITEMS,
                description: 'Maximum number of open issues displayed.',
            },
            {
                name: 'severityFilter',
                type: 'string',
                required: false,
                defaultValue: 'All',
                description: 'Optional severity filter (All, Critical, High, Medium, Low).',
            },
            {
                name: 'appScope',
                type: 'string',
                required: false,
                description: 'Optional application scope filter.',
            },
        ],
        SettingsSchema: OPEN_QUEUE_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link IssuesOpenQueueWidgetComponent}. */
export const ISSUES_OPEN_QUEUE_WIDGET_METADATA: IssuesOpenQueueWidgetDiscoveryMetadata = {
    ...BASE_OPEN_QUEUE_DISCOVERY,
    SupportedSurfaces: OPEN_QUEUE_SURFACES,
    id: ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    title: 'Issues Open Queue',
    description: 'Live queue of open issues ordered by severity, priority, and age for rapid triage.',
    category: ISSUES_WIDGET_CATEGORY,
    icon: 'fa-solid fa-bug',
    kind: 'compiled-angular',
    classRegistrationKey: ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    supportedSurfaces: OPEN_QUEUE_SURFACES,
    defaultSizeClass: 'md',
    defaultSpan: {
        colSpan: 6,
        rowSpan: 2,
    },
    sourceApp: ISSUES_WIDGET_SOURCE_APP,
};

/**
 * Pure domain rollup computing the open issues queue summary and visible items from projected
 * `ResultType: 'simple'` rows and `ResultType: 'count_only'` totals.
 */
export function SummarizeOpenIssuesQueue(
    rows: readonly IssueWidgetRow[],
    options: {
        totalOpenCount?: number;
        criticalOpenCount?: number;
        maxItems?: number;
        terminalStatusIds?: ReadonlySet<string>;
        resolvedStatusIds?: ReadonlySet<string>;
        now?: Date;
    } = {},
): OpenQueueSummary {
    const maxItems = ClampWidgetMaxItems(options.maxItems, DEFAULT_WIDGET_MAX_ITEMS);
    const terminalIds = options.terminalStatusIds ?? new Set<string>();
    const resolvedIds = options.resolvedStatusIds ?? new Set<string>();

    const openRows = rows.filter((row) => {
        if (row.ClosedAt != null) return false;
        const statusKey = (row.StatusID ?? '').trim().toLowerCase();
        return !terminalIds.has(statusKey);
    });

    const sorted = SortIssueQueueRows(openRows);
    const items = sorted.map((row) => {
        const statusKey = (row.StatusID ?? '').trim().toLowerCase();
        return MapIssueRowToWidgetItem(row, resolvedIds.has(statusKey), options.now);
    });

    const totalOpenCount =
        typeof options.totalOpenCount === 'number' && options.totalOpenCount >= 0
            ? Math.max(options.totalOpenCount, items.length)
            : items.length;
    const computedCritical = items.filter((item) => item.IsCritical).length;
    const criticalOpenCount =
        typeof options.criticalOpenCount === 'number' && options.criticalOpenCount >= 0
            ? Math.max(options.criticalOpenCount, computedCritical)
            : computedCritical;
    const highOpenCount = items.filter((item) => item.IsHigh).length;
    const visibleItems = items.slice(0, maxItems);

    let headerTone: PrimitiveTone = 'success';
    let headerBadgeLabel = 'Clear';
    if (criticalOpenCount > 0) {
        headerTone = 'error';
        headerBadgeLabel = `${criticalOpenCount} critical`;
    } else if (highOpenCount > 0) {
        headerTone = 'warning';
        headerBadgeLabel = `${highOpenCount} high`;
    } else if (totalOpenCount > 0) {
        headerTone = 'info';
        headerBadgeLabel = `${totalOpenCount} open`;
    }

    return {
        TotalOpenCount: totalOpenCount,
        CriticalOpenCount: criticalOpenCount,
        HighOpenCount: highOpenCount,
        VisibleItems: visibleItems,
        HasMore: totalOpenCount > visibleItems.length,
        HeaderTone: headerTone,
        HeaderBadgeLabel: headerBadgeLabel,
    };
}

/** Builds the `ExtraFilter` predicate for querying open queue issues safely. */
export function BuildOpenQueueFilter(options: {
    terminalStatusIds?: ReadonlySet<string>;
    severityFilter?: OpenQueueSeverityFilter;
    appScope?: string | null;
} = {}): string {
    const clauses: string[] = [
        BuildNonTerminalStatusFilter(options.terminalStatusIds ?? new Set<string>()),
    ];
    const severity = NormalizeSeverityFilter(options.severityFilter);
    if (severity !== 'All') {
        clauses.push(`Severity = '${severity}'`);
    }
    const cleanScope = options.appScope?.trim();
    if (cleanScope) {
        clauses.push(`AppScope = '${EscapeSQLString(cleanScope)}'`);
    }
    return clauses.join(' AND ');
}

/**
 * Compiled Angular pluggable dashboard widget displaying the open Issues triage queue.
 * Registered under `BaseDashboardPart` as `IssuesOpenQueueWidget` for `home`, `dashboard`,
 * and `desktop-widget` surfaces.
 */
@RegisterClass(BaseDashboardPart, ISSUES_OPEN_QUEUE_WIDGET_CLASS)
@Component({
    standalone: true,
    selector: 'bizapps-issues-open-queue-widget',
    imports: [
        CommonModule,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJCardFooterDirective,
        MJStatTileComponent,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
    ],
    templateUrl: './issues-open-queue-widget.component.html',
    styleUrls: ['./issues-open-queue-widget.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssuesOpenQueueWidgetComponent
    extends BaseDashboardPart
    implements CompiledWidgetComponentInstance, IssuesWidgetHostProps
{
    public static readonly WidgetDiscoveryMetadata: IssuesOpenQueueWidgetDiscoveryMetadata =
        ISSUES_OPEN_QUEUE_WIDGET_METADATA;

    @Input()
    public set WidgetHostProps(value: IssuesWidgetHostProps | null) {
        this._widgetHostProps = value;
        if (this.initialized) {
            void this.loadContent();
        }
    }
    public get WidgetHostProps(): IssuesWidgetHostProps | null {
        return this._widgetHostProps;
    }
    private _widgetHostProps: IssuesWidgetHostProps | null = null;

    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_WIDGET_MAX_ITEMS;
    @Input() public SeverityFilter: OpenQueueSeverityFilter = 'All';
    @Input() public AppScope: string | null = null;
    @Output() public UserSettingsChanged = new EventEmitter<IssuesWidgetJsonObject>();

    // ── WidgetHostProps contract implementation ──
    public readonly componentRole = 'widget' as const;

    public get surface(): IssuesWidgetSurface {
        return this._widgetHostProps?.surface ?? 'dashboard';
    }

    public get placementId(): string {
        return this._widgetHostProps?.placementId ?? this.Panel?.id ?? ISSUES_OPEN_QUEUE_WIDGET_CLASS;
    }

    public get sizeClass(): IssuesWidgetSizeClass {
        return this._widgetHostProps?.sizeClass ?? 'md';
    }

    public get hostContext(): IssuesWidgetHostContext {
        return this._widgetHostProps?.hostContext ?? {};
    }

    public get userSettings(): Readonly<IssuesWidgetJsonObject> {
        return this._widgetHostProps?.userSettings ?? {};
    }

    public get settingsSchema(): IssuesWidgetSettingsSchema | undefined {
        return (
            this._widgetHostProps?.settingsSchema ??
            IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata.SettingsSchema
        );
    }

    public readonly onOpenRecord: IssuesWidgetHostProps['onOpenRecord'] = (
        request: IssuesWidgetOpenRecordRequest,
    ) => {
        return DispatchWidgetOpenRecord(this._widgetHostProps, this, this.navigationService, request);
    };

    public readonly onInvokeAction: IssuesWidgetHostProps['onInvokeAction'] = async (
        request: IssuesWidgetInvokeActionRequest,
    ): Promise<IssuesWidgetInvokeActionResult> => {
        if (this._widgetHostProps?.onInvokeAction) {
            return this._widgetHostProps.onInvokeAction(request);
        }
        return {
            success: false,
            resultCode: 'NO_HOST',
            message: 'No widget host action handler available.',
        };
    };

    public readonly onNotify: IssuesWidgetHostProps['onNotify'] = (
        request: IssuesWidgetNotifyRequest,
    ) => {
        this._widgetHostProps?.onNotify?.(request);
    };

    public readonly onSaveUserSettings: IssuesWidgetHostProps['onSaveUserSettings'] = async (
        settings: IssuesWidgetJsonObject,
    ) => {
        this.UserSettingsChanged.emit(settings);
        if (this._widgetHostProps?.onSaveUserSettings) {
            await this._widgetHostProps.onSaveUserSettings(settings);
        }
    };

    // ── Widget view state ──
    public readonly SeverityOptions: readonly OpenQueueSeverityFilter[] = VALID_SEVERITY_FILTERS;
    public Summary: OpenQueueSummary = SummarizeOpenIssuesQueue([]);

    private initialized = false;
    private loadStarted = false;
    private activeRequestId = 0;
    private selectedSeverityOverride: OpenQueueSeverityFilter | null = null;
    private readonly navigationService = inject(NavigationService, { optional: true });

    constructor() {
        super(inject(ChangeDetectorRef));
    }

    public get IsCompactSurface(): boolean {
        return (
            this.surface === 'desktop-widget' ||
            this.sizeClass === 'sm' ||
            this.hostContext.isCompact === true
        );
    }

    public get EffectiveMaxItems(): number {
        const settingVal = ReadIntegerWidgetSetting(this.userSettings['maxItems']);
        if (settingVal !== null) {
            return ClampWidgetMaxItems(settingVal, DEFAULT_WIDGET_MAX_ITEMS);
        }
        const panelProps = this.Panel?.config?.['props'];
        if (panelProps && typeof panelProps === 'object' && !Array.isArray(panelProps)) {
            const propVal = ReadIntegerWidgetSetting(
                (panelProps as IssuesWidgetJsonObject)['maxItems'],
            );
            if (propVal !== null) {
                return ClampWidgetMaxItems(propVal, DEFAULT_WIDGET_MAX_ITEMS);
            }
        }
        return ClampWidgetMaxItems(this.MaxItems, DEFAULT_WIDGET_MAX_ITEMS);
    }

    public get EffectiveSeverityFilter(): OpenQueueSeverityFilter {
        if (this.selectedSeverityOverride !== null) {
            return this.selectedSeverityOverride;
        }
        const settingVal = ReadStringWidgetSetting(this.userSettings['severityFilter']);
        if (settingVal) {
            return NormalizeSeverityFilter(settingVal);
        }
        const panelProps = this.Panel?.config?.['props'];
        if (panelProps && typeof panelProps === 'object' && !Array.isArray(panelProps)) {
            const propVal = ReadStringWidgetSetting(
                (panelProps as IssuesWidgetJsonObject)['severityFilter'],
            );
            if (propVal) {
                return NormalizeSeverityFilter(propVal);
            }
        }
        return NormalizeSeverityFilter(this.SeverityFilter);
    }

    public get EffectiveAppScope(): string | null {
        const settingVal = ReadStringWidgetSetting(this.userSettings['appScope']);
        if (settingVal) return settingVal;
        const panelProps = this.Panel?.config?.['props'];
        if (panelProps && typeof panelProps === 'object' && !Array.isArray(panelProps)) {
            const propVal = ReadStringWidgetSetting(
                (panelProps as IssuesWidgetJsonObject)['appScope'],
            );
            if (propVal) return propVal;
        }
        return this.AppScope?.trim() || null;
    }

    protected override initialize(): void {
        this.initialized = true;
        this.IsLoading = true;
        queueMicrotask(() => {
            if (!this.loadStarted) {
                void this.loadContent();
            }
        });
    }

    public async loadContent(): Promise<void> {
        this.loadStarted = true;
        const requestId = ++this.activeRequestId;
        this.ErrorMessage = null;

        const provider = this.ProviderToUse;
        if (!CanReadIssuesEntity(provider, ISSUES_ENTITY_NAME)) {
            this.Summary = SummarizeOpenIssuesQueue([], { maxItems: this.EffectiveMaxItems });
            this.IsLoading = false;
            this.cdr.markForCheck();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const { terminalIds, resolvedIds } = await LoadIssueStatusSets(
                provider,
                provider.CurrentUser,
            );
            if (requestId !== this.activeRequestId) return;

            const severityFilter = this.EffectiveSeverityFilter;
            const appScope = this.EffectiveAppScope;
            const openFilter = BuildOpenQueueFilter({
                terminalStatusIds: terminalIds,
                severityFilter,
                appScope,
            });
            const criticalFilter = BuildOpenQueueFilter({
                terminalStatusIds: terminalIds,
                severityFilter: 'Critical',
                appScope,
            });

            const rv = RunView.FromMetadataProvider(provider);
            const results = await rv.RunViews(
                [
                    {
                        EntityName: ISSUES_ENTITY_NAME,
                        ExtraFilter: openFilter,
                        Fields: [...ISSUE_WIDGET_FIELDS],
                        OrderBy: '__mj_CreatedAt DESC',
                        MaxRows: WIDGET_QUERY_LIMIT,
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
                ],
                provider.CurrentUser,
            );
            if (requestId !== this.activeRequestId) return;

            const listResult = results[0];
            if (!listResult?.Success) {
                this.ErrorMessage = listResult?.ErrorMessage || 'Unable to load open issues queue.';
                this.Summary = SummarizeOpenIssuesQueue([], { maxItems: this.EffectiveMaxItems });
                return;
            }

            const rows = (listResult.Results ?? []) as IssueWidgetRow[];
            const totalCountResult = results[1];
            const criticalCountResult = results[2];

            this.Summary = SummarizeOpenIssuesQueue(rows, {
                totalOpenCount: totalCountResult?.Success ? totalCountResult.TotalRowCount : undefined,
                criticalOpenCount: criticalCountResult?.Success
                    ? criticalCountResult.TotalRowCount
                    : undefined,
                maxItems: this.EffectiveMaxItems,
                terminalStatusIds: terminalIds,
                resolvedStatusIds: resolvedIds,
            });
        } catch (err) {
            if (requestId !== this.activeRequestId) return;
            this.ErrorMessage =
                err instanceof Error ? err.message : 'Unable to load open issues queue.';
            this.Summary = SummarizeOpenIssuesQueue([], { maxItems: this.EffectiveMaxItems });
        } finally {
            if (requestId === this.activeRequestId) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    public OnSelectSeverityFilter(severity: OpenQueueSeverityFilter): void {
        if (this.EffectiveSeverityFilter === severity) return;
        this.selectedSeverityOverride = severity;
        void this.onSaveUserSettings({
            ...this.userSettings,
            severityFilter: severity,
        });
        void this.loadContent();
    }

    public OnOpenIssue(item: IssueWidgetItemViewModel): void {
        void this.onOpenRecord({
            entityName: ISSUES_ENTITY_NAME,
            primaryKey: [{ fieldName: 'ID', value: item.ID }],
            openMode: 'default',
        });
    }

    public OnOpenIssuesWorkspace(): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenNavItem('Issues');
            return;
        }
        if (this.navigationService) {
            void this.navigationService.OpenNavItemByName('Issues');
        }
    }
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'IssuesOpenQueueWidget')`
 * remains active in production bundles.
 */
export function LoadIssuesOpenQueueWidget(): void {
    void IssuesOpenQueueWidgetComponent;
}
