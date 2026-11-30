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
import { RunView, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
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
    COMMON_PEOPLE_ENTITY_NAME,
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
    ReadBooleanWidgetSetting,
    ReadIntegerWidgetSetting,
    SortIssueQueueRows,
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
    type PersonLookupRow,
} from './issues-widget-shared';

/** Registered `BaseDashboardPart` ClassFactory key for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_CLASS = 'IssuesMyAssignedWidget' as const;

/** Host surfaces supported by {@link IssuesMyAssignedWidgetComponent}. */
export type IssuesMyAssignedWidgetSurface =
    | Extract<IssuesWidgetSurface, 'home' | 'dashboard' | 'tray'>
    | 'mobile';

/** Extended discovery metadata exposing both MJ P13 and catalog fields. */
export interface IssuesMyAssignedWidgetDiscoveryMetadata
    extends Omit<WidgetDiscoveryMetadata, 'SupportedSurfaces'> {
    readonly SupportedSurfaces: readonly IssuesMyAssignedWidgetSurface[];
    readonly id: typeof ISSUES_MY_ASSIGNED_WIDGET_CLASS;
    readonly title: string;
    readonly description: string;
    readonly category: typeof ISSUES_WIDGET_CATEGORY;
    readonly icon: 'fa-solid fa-list-check';
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: typeof ISSUES_MY_ASSIGNED_WIDGET_CLASS;
    readonly supportedSurfaces: readonly IssuesMyAssignedWidgetSurface[];
    readonly defaultSizeClass: 'sm' | 'md' | 'lg' | 'wide' | 'tall';
    readonly defaultSpan: {
        readonly colSpan: number;
        readonly rowSpan: number;
    };
    readonly sourceApp: typeof ISSUES_WIDGET_SOURCE_APP;
}

/** Computed summary for the My Assigned Issues widget. */
export interface MyAssignedIssuesSummary {
    TotalAssignedCount: number;
    UrgentCount: number;
    VisibleItems: readonly IssueWidgetItemViewModel[];
    HasMore: boolean;
    StatusTone: PrimitiveTone;
    StatusLabel: string;
}

const BASE_ASSIGNED_SURFACES: readonly IssuesWidgetSurface[] = ['home', 'dashboard', 'tray'];

const MY_ASSIGNED_SURFACES: readonly IssuesMyAssignedWidgetSurface[] = [
    'home',
    'dashboard',
    'mobile',
    'tray',
];

const MY_ASSIGNED_SETTINGS_SCHEMA: IssuesWidgetSettingsSchema = {
    type: 'object',
    title: 'My Assigned Issues Settings',
    properties: {
        maxItems: {
            type: 'integer',
            title: 'Maximum issues shown',
            description: 'Maximum number of assigned issues rendered in the list.',
            minimum: 1,
            maximum: MAX_WIDGET_ITEMS_CAP,
            default: DEFAULT_WIDGET_MAX_ITEMS,
        },
        includeResolved: {
            type: 'boolean',
            title: 'Include resolved issues',
            description: 'Include issues in resolved-but-unclosed statuses.',
            default: false,
        },
    },
    additionalProperties: false,
};

const BASE_MY_ASSIGNED_DISCOVERY = BuildWidgetDiscoveryFromCompiledClass(
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    {
        Name: ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        Title: 'My Assigned Issues',
        Description: 'Open issues assigned to you across desktop, mobile, and tray surfaces.',
        Icon: 'fa-solid fa-list-check',
        SupportedSurfaces: BASE_ASSIGNED_SURFACES,
        DefaultSizeClass: 'sm',
        DefaultColSpan: 4,
        DefaultRowSpan: 2,
        Properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_WIDGET_MAX_ITEMS,
                description: 'Maximum number of assigned issues displayed.',
            },
            {
                name: 'includeResolved',
                type: 'boolean',
                required: false,
                defaultValue: false,
                description: 'Whether resolved-but-unclosed issues are included.',
            },
        ],
        SettingsSchema: MY_ASSIGNED_SETTINGS_SCHEMA,
    },
);

/** Canonical discovery metadata for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_METADATA: IssuesMyAssignedWidgetDiscoveryMetadata = {
    ...BASE_MY_ASSIGNED_DISCOVERY,
    SupportedSurfaces: MY_ASSIGNED_SURFACES,
    id: ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    title: 'My Assigned Issues',
    description: 'Open issues assigned to you across desktop, mobile, and tray surfaces.',
    category: ISSUES_WIDGET_CATEGORY,
    icon: 'fa-solid fa-list-check',
    kind: 'compiled-angular',
    classRegistrationKey: ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    supportedSurfaces: MY_ASSIGNED_SURFACES,
    defaultSizeClass: 'sm',
    defaultSpan: {
        colSpan: 4,
        rowSpan: 2,
    },
    sourceApp: ISSUES_WIDGET_SOURCE_APP,
};

/**
 * Resolves the candidate `AssigneeRecordID` values (MJ User ID + linked `MJ_BizApps_Common: People`
 * IDs) for the current viewer. Fails closed to an empty array when no user identity is available.
 */
export async function ResolveViewerAssigneeRecordIds(
    provider: IMetadataProvider | null | undefined,
    contextUser: UserInfo | undefined,
    fallbackUserId?: string | null,
): Promise<string[]> {
    const userId = contextUser?.ID?.trim() || fallbackUserId?.trim() || '';
    const userEmail = contextUser?.Email?.trim() || '';
    if (!userId && !userEmail) {
        return [];
    }

    const candidates: string[] = [];
    const seenLower = new Set<string>();
    const addCandidate = (id: string | null | undefined): void => {
        const clean = id?.trim();
        if (!clean) return;
        const lower = clean.toLowerCase();
        if (seenLower.has(lower)) return;
        seenLower.add(lower);
        candidates.push(clean);
    };

    addCandidate(userId);

    if (provider && CanReadIssuesEntity(provider, COMMON_PEOPLE_ENTITY_NAME)) {
        const filterParts: string[] = [];
        if (userId) {
            filterParts.push(`LinkedUserID = '${EscapeSQLString(userId)}'`);
        }
        if (userEmail) {
            filterParts.push(`Email = '${EscapeSQLString(userEmail)}'`);
        }
        if (filterParts.length > 0) {
            try {
                const rv = RunView.FromMetadataProvider(provider);
                const personRes = await rv.RunView<PersonLookupRow>(
                    {
                        EntityName: COMMON_PEOPLE_ENTITY_NAME,
                        ExtraFilter: filterParts.join(' OR '),
                        Fields: ['ID', 'LinkedUserID', 'Email'],
                        ResultType: 'simple',
                    },
                    contextUser,
                );
                if (personRes.Success && Array.isArray(personRes.Results)) {
                    for (const row of personRes.Results) {
                        addCandidate(row.ID);
                    }
                }
            } catch {
                // Keep direct User ID candidate when Common People lookup is unavailable.
            }
        }
    }

    return candidates;
}

/** Builds a safe `ExtraFilter` predicate scoping `MJ_BizApps_Issues: Issues` to `assigneeRecordIds`. */
export function BuildMyAssignedIssuesFilter(options: {
    assigneeRecordIds: readonly string[];
    terminalStatusIds?: ReadonlySet<string>;
    resolvedStatusIds?: ReadonlySet<string>;
    includeResolved?: boolean;
}): string | null {
    if (options.assigneeRecordIds.length === 0) {
        return null;
    }
    const idList = options.assigneeRecordIds
        .map((id) => `'${EscapeSQLString(id)}'`)
        .join(', ');
    const clauses: string[] = [
        `AssigneeRecordID IN (${idList})`,
        BuildNonTerminalStatusFilter(options.terminalStatusIds ?? new Set<string>()),
    ];
    if (!options.includeResolved) {
        clauses.push('ResolvedAt IS NULL');
        if (options.resolvedStatusIds && options.resolvedStatusIds.size > 0) {
            const resolvedList = [...options.resolvedStatusIds]
                .map((id) => `'${EscapeSQLString(id)}'`)
                .join(', ');
            clauses.push(`StatusID NOT IN (${resolvedList})`);
        }
    }
    return clauses.join(' AND ');
}

/**
 * Pure domain rollup summarizing issues assigned to the current viewer.
 */
export function SummarizeMyAssignedIssues(
    rows: readonly IssueWidgetRow[],
    options: {
        totalAssignedCount?: number;
        maxItems?: number;
        includeResolved?: boolean;
        terminalStatusIds?: ReadonlySet<string>;
        resolvedStatusIds?: ReadonlySet<string>;
        now?: Date;
    } = {},
): MyAssignedIssuesSummary {
    const maxItems = ClampWidgetMaxItems(options.maxItems, DEFAULT_WIDGET_MAX_ITEMS);
    const terminalIds = options.terminalStatusIds ?? new Set<string>();
    const resolvedIds = options.resolvedStatusIds ?? new Set<string>();
    const includeResolved = options.includeResolved === true;

    const filteredRows = rows.filter((row) => {
        if (row.ClosedAt != null) return false;
        const statusKey = (row.StatusID ?? '').trim().toLowerCase();
        if (terminalIds.has(statusKey)) return false;
        if (!includeResolved && (row.ResolvedAt != null || resolvedIds.has(statusKey))) {
            return false;
        }
        return true;
    });

    const sorted = SortIssueQueueRows(filteredRows);
    const items = sorted.map((row) => {
        const statusKey = (row.StatusID ?? '').trim().toLowerCase();
        return MapIssueRowToWidgetItem(row, resolvedIds.has(statusKey), options.now);
    });

    const totalAssignedCount =
        typeof options.totalAssignedCount === 'number' && options.totalAssignedCount >= 0
            ? Math.max(options.totalAssignedCount, items.length)
            : items.length;
    const urgentCount = items.filter((item) => item.IsCritical || item.IsHigh).length;
    const criticalCount = items.filter((item) => item.IsCritical).length;
    const visibleItems = items.slice(0, maxItems);

    let statusTone: PrimitiveTone = 'success';
    let statusLabel = 'Clear';
    if (criticalCount > 0) {
        statusTone = 'error';
        statusLabel = `${criticalCount} critical`;
    } else if (urgentCount > 0) {
        statusTone = 'warning';
        statusLabel = `${urgentCount} urgent`;
    } else if (totalAssignedCount > 0) {
        statusTone = 'info';
        statusLabel = `${totalAssignedCount} active`;
    }

    return {
        TotalAssignedCount: totalAssignedCount,
        UrgentCount: urgentCount,
        VisibleItems: visibleItems,
        HasMore: totalAssignedCount > visibleItems.length,
        StatusTone: statusTone,
        StatusLabel: statusLabel,
    };
}

/**
 * Compiled Angular pluggable dashboard widget showing open issues assigned to the current user.
 * Registered under `BaseDashboardPart` as `IssuesMyAssignedWidget` for `home`, `dashboard`,
 * `mobile`, and `tray` surfaces.
 */
@RegisterClass(BaseDashboardPart, ISSUES_MY_ASSIGNED_WIDGET_CLASS)
@Component({
    standalone: true,
    selector: 'bizapps-issues-my-assigned-widget',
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
    templateUrl: './issues-my-assigned-widget.component.html',
    styleUrls: ['./issues-my-assigned-widget.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssuesMyAssignedWidgetComponent
    extends BaseDashboardPart
    implements CompiledWidgetComponentInstance, IssuesWidgetHostProps
{
    public static readonly WidgetDiscoveryMetadata: IssuesMyAssignedWidgetDiscoveryMetadata =
        ISSUES_MY_ASSIGNED_WIDGET_METADATA;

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
    @Input() public IncludeResolved: boolean = false;
    @Output() public UserSettingsChanged = new EventEmitter<IssuesWidgetJsonObject>();

    // ── WidgetHostProps contract implementation ──
    public readonly componentRole = 'widget' as const;

    public get surface(): IssuesWidgetSurface {
        return this._widgetHostProps?.surface ?? 'dashboard';
    }

    public get placementId(): string {
        return (
            this._widgetHostProps?.placementId ?? this.Panel?.id ?? ISSUES_MY_ASSIGNED_WIDGET_CLASS
        );
    }

    public get sizeClass(): IssuesWidgetSizeClass {
        return this._widgetHostProps?.sizeClass ?? 'sm';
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
            IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata.SettingsSchema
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
    public Summary: MyAssignedIssuesSummary = SummarizeMyAssignedIssues([]);

    private initialized = false;
    private loadStarted = false;
    private activeRequestId = 0;
    private includeResolvedOverride: boolean | null = null;
    private readonly navigationService = inject(NavigationService, { optional: true });

    constructor() {
        super(inject(ChangeDetectorRef));
    }

    public get IsCompactSurface(): boolean {
        const activeSurface: string = this.surface;
        return (
            activeSurface === 'mobile' ||
            activeSurface === 'tray' ||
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

    public get EffectiveIncludeResolved(): boolean {
        if (this.includeResolvedOverride !== null) {
            return this.includeResolvedOverride;
        }
        const settingVal = ReadBooleanWidgetSetting(this.userSettings['includeResolved']);
        if (settingVal !== null) return settingVal;
        const panelProps = this.Panel?.config?.['props'];
        if (panelProps && typeof panelProps === 'object' && !Array.isArray(panelProps)) {
            const propVal = ReadBooleanWidgetSetting(
                (panelProps as IssuesWidgetJsonObject)['includeResolved'],
            );
            if (propVal !== null) return propVal;
        }
        return this.IncludeResolved;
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
            this.Summary = SummarizeMyAssignedIssues([], {
                maxItems: this.EffectiveMaxItems,
                includeResolved: this.EffectiveIncludeResolved,
            });
            this.IsLoading = false;
            this.cdr.markForCheck();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const assigneeIds = await ResolveViewerAssigneeRecordIds(
                provider,
                provider.CurrentUser,
                this.hostContext.userId,
            );
            if (requestId !== this.activeRequestId) return;

            if (assigneeIds.length === 0) {
                this.Summary = SummarizeMyAssignedIssues([], {
                    maxItems: this.EffectiveMaxItems,
                    includeResolved: this.EffectiveIncludeResolved,
                });
                return;
            }

            const { terminalIds, resolvedIds } = await LoadIssueStatusSets(
                provider,
                provider.CurrentUser,
            );
            if (requestId !== this.activeRequestId) return;

            const includeResolved = this.EffectiveIncludeResolved;
            const filter = BuildMyAssignedIssuesFilter({
                assigneeRecordIds: assigneeIds,
                terminalStatusIds: terminalIds,
                resolvedStatusIds: resolvedIds,
                includeResolved,
            });
            if (!filter) {
                this.Summary = SummarizeMyAssignedIssues([], {
                    maxItems: this.EffectiveMaxItems,
                    includeResolved,
                });
                return;
            }

            const rv = RunView.FromMetadataProvider(provider);
            const results = await rv.RunViews(
                [
                    {
                        EntityName: ISSUES_ENTITY_NAME,
                        ExtraFilter: filter,
                        Fields: [...ISSUE_WIDGET_FIELDS],
                        OrderBy: '__mj_CreatedAt DESC',
                        MaxRows: WIDGET_QUERY_LIMIT,
                        ResultType: 'simple',
                    },
                    {
                        EntityName: ISSUES_ENTITY_NAME,
                        ExtraFilter: filter,
                        ResultType: 'count_only',
                    },
                ],
                provider.CurrentUser,
            );
            if (requestId !== this.activeRequestId) return;

            const listResult = results[0];
            if (!listResult?.Success) {
                this.ErrorMessage = listResult?.ErrorMessage || 'Unable to load assigned issues.';
                this.Summary = SummarizeMyAssignedIssues([], {
                    maxItems: this.EffectiveMaxItems,
                    includeResolved,
                });
                return;
            }

            const rows = (listResult.Results ?? []) as IssueWidgetRow[];
            const countResult = results[1];

            this.Summary = SummarizeMyAssignedIssues(rows, {
                totalAssignedCount: countResult?.Success ? countResult.TotalRowCount : undefined,
                maxItems: this.EffectiveMaxItems,
                includeResolved,
                terminalStatusIds: terminalIds,
                resolvedStatusIds: resolvedIds,
            });
        } catch (err) {
            if (requestId !== this.activeRequestId) return;
            this.ErrorMessage =
                err instanceof Error ? err.message : 'Unable to load assigned issues.';
            this.Summary = SummarizeMyAssignedIssues([], {
                maxItems: this.EffectiveMaxItems,
                includeResolved: this.EffectiveIncludeResolved,
            });
        } finally {
            if (requestId === this.activeRequestId) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    public OnToggleIncludeResolved(): void {
        const nextValue = !this.EffectiveIncludeResolved;
        this.includeResolvedOverride = nextValue;
        void this.onSaveUserSettings({
            ...this.userSettings,
            includeResolved: nextValue,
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

    public OnOpenMyIssuesWorkspace(): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenNavItem('My Issues');
            return;
        }
        if (this.navigationService) {
            void this.navigationService.OpenNavItemByName('My Issues');
        }
    }
}

/**
 * Tree-shaking retention helper so `@RegisterClass(BaseDashboardPart, 'IssuesMyAssignedWidget')`
 * remains active in production bundles.
 */
export function LoadIssuesMyAssignedWidget(): void {
    void IssuesMyAssignedWidgetComponent;
}
