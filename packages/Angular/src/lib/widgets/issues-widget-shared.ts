import { ChangeDetectorRef, Directive, EventEmitter, Input, Output, inject } from '@angular/core';
import { CompositeKey, Metadata, RunView, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import {
    WIDGET_SURFACES,
    type JsonObject,
    type JsonValue,
    type WidgetHostContext,
    type WidgetHostProps,
    type WidgetInvokeActionRequest,
    type WidgetInvokeActionResult,
    type WidgetNotifyRequest,
    type WidgetOpenRecordRequest,
    type WidgetSettingsSchema,
    type WidgetSizeClass,
    type WidgetStandardSizeClass,
    type WidgetSurface,
} from '@memberjunction/interactive-component-types';
import {
    BaseDashboardPart,
    BuildWidgetDiscoveryFromCompiledClass,
    type CompiledWidgetComponentInstance,
    type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import { IssueEngineBase, type mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';

/** Canonical MJ entity name for Issues. */
export const ISSUES_ENTITY_NAME = 'MJ_BizApps_Issues: Issues' as const;

/** Canonical MJ entity name for BizApps Common People (used to map user email to Person assignee ID). */
export const PEOPLE_ENTITY_NAME = 'MJ_BizApps_Common: People' as const;

/** Source application name for Issues widget catalog metadata. */
export const ISSUES_WIDGET_SOURCE_APP = 'Issues' as const;

/** Catalog category label for Issues widgets. */
export const ISSUES_WIDGET_CATEGORY = 'Issues' as const;

/** Default maximum number of rows rendered in Issues widgets. */
export const DEFAULT_WIDGET_MAX_ITEMS = 6;

/** Explicit field projection for `ResultType: 'simple'` widget queries on `MJ_BizApps_Issues: Issues`. */
export const WIDGET_ISSUE_FIELDS = [
    'ID',
    'IssueNumber',
    'Title',
    'Severity',
    'Priority',
    'StatusID',
    'Status',
    'AppScope',
    'AssigneeRecordID',
    'ReporterEmail',
    'ResolvedAt',
    'ClosedAt',
    '__mj_CreatedAt',
] as const;

/** Projected row shape returned by `RunView` (`ResultType: 'simple'`) for Issues widgets. */
export interface WidgetIssueRow {
    ID: string;
    IssueNumber: mjBizAppsIssuesIssueEntity['IssueNumber'] | null;
    Title: mjBizAppsIssuesIssueEntity['Title'] | null;
    Severity: mjBizAppsIssuesIssueEntity['Severity'] | null;
    Priority: mjBizAppsIssuesIssueEntity['Priority'] | null;
    StatusID: mjBizAppsIssuesIssueEntity['StatusID'] | null;
    Status: string | null;
    AppScope: mjBizAppsIssuesIssueEntity['AppScope'] | null;
    AssigneeRecordID: mjBizAppsIssuesIssueEntity['AssigneeRecordID'] | null;
    ReporterEmail: mjBizAppsIssuesIssueEntity['ReporterEmail'] | null;
    ResolvedAt: Date | string | null;
    ClosedAt: Date | string | null;
    __mj_CreatedAt: Date | string | null;
}

/** Display model for an issue row inside pluggable Issues widgets. */
export interface WidgetIssueDisplayItem {
    ID: string;
    IssueNumber: string;
    Title: string;
    Severity: mjBizAppsIssuesIssueEntity['Severity'];
    Priority: mjBizAppsIssuesIssueEntity['Priority'];
    StatusID: string;
    StatusName: string;
    AppScope: string;
    AssigneeRecordID: string | null;
    CreatedAtLabel: string;
    SeverityTone: PrimitiveTone;
    StatusTone: PrimitiveTone;
    IsClosed: boolean;
}

/**
 * Discovery metadata contract for compiled BizApps Issues dashboard widgets.
 * Satisfies MJ's canonical {@link WidgetDiscoveryMetadata} while carrying explicit
 * catalog properties typed strictly against {@link WIDGET_SURFACES}.
 */
export interface IssuesWidgetDiscoveryMetadata extends WidgetDiscoveryMetadata {
    readonly id: string;
    readonly title: string;
    readonly description: string;
    readonly category: string;
    readonly icon: string;
    readonly kind: 'compiled-angular';
    readonly classRegistrationKey: string;
    readonly supportedSurfaces: readonly WidgetSurface[];
    readonly defaultSpan: {
        readonly colSpan: number;
        readonly rowSpan: number;
    };
    readonly sourceApp: typeof ISSUES_WIDGET_SOURCE_APP;
}

/** Options accepted by {@link BuildIssuesWidgetDiscoveryMetadata}. */
export interface IssuesWidgetMetadataOptions {
    classRegistrationKey: string;
    title: string;
    description: string;
    category: string;
    icon: string;
    supportedSurfaces: readonly WidgetSurface[];
    defaultSizeClass: WidgetStandardSizeClass;
    defaultColSpan: number;
    defaultRowSpan: number;
    properties?: WidgetDiscoveryMetadata['Properties'];
    settingsSchema?: WidgetDiscoveryMetadata['SettingsSchema'];
}

/**
 * Builds an {@link IssuesWidgetDiscoveryMetadata} descriptor backed by MJ's canonical
 * `BuildWidgetDiscoveryFromCompiledClass` helper.
 */
export function BuildIssuesWidgetDiscoveryMetadata(
    options: IssuesWidgetMetadataOptions,
): IssuesWidgetDiscoveryMetadata {
    const base = BuildWidgetDiscoveryFromCompiledClass(options.classRegistrationKey, {
        Name: options.classRegistrationKey,
        Title: options.title,
        Description: options.description,
        Icon: options.icon,
        SupportedSurfaces: options.supportedSurfaces,
        DefaultSizeClass: options.defaultSizeClass,
        DefaultColSpan: options.defaultColSpan,
        DefaultRowSpan: options.defaultRowSpan,
        Properties: options.properties,
        SettingsSchema: options.settingsSchema,
    });

    return {
        ...base,
        id: options.classRegistrationKey,
        title: options.title,
        description: options.description,
        category: options.category,
        icon: options.icon,
        kind: 'compiled-angular',
        classRegistrationKey: options.classRegistrationKey,
        supportedSurfaces: options.supportedSurfaces,
        defaultSpan: {
            colSpan: options.defaultColSpan,
            rowSpan: options.defaultRowSpan,
        },
        sourceApp: ISSUES_WIDGET_SOURCE_APP,
    };
}

/** Verifies whether `surface` is a member of canonical {@link WIDGET_SURFACES}. */
export function IsCanonicalWidgetSurface(surface: string): surface is WidgetSurface {
    return (WIDGET_SURFACES as readonly string[]).includes(surface);
}

/** Checks entity read permission when metadata is populated, falling back safely in stripped tests. */
export function CanReadEntityMetadata(
    provider: IMetadataProvider | null | undefined,
    entityName: string,
): boolean {
    if (!provider || !Array.isArray(provider.Entities) || provider.Entities.length === 0) {
        return true;
    }
    const entityInfo = provider.EntityByName(entityName);
    if (!entityInfo) {
        return false;
    }
    const currentUser = provider.CurrentUser;
    if (!currentUser) {
        return true;
    }
    return entityInfo.GetUserPermisions(currentUser)?.CanRead ?? false;
}

const TERMINAL_STATUS_NAMES: ReadonlySet<string> = new Set([
    'closed',
    "won't fix",
    'wont fix',
]);

/** Returns true iff an issue row represents an open (non-terminal, non-closed) issue. */
export function IsOpenIssueRow(row: Pick<WidgetIssueRow, 'ClosedAt' | 'StatusID' | 'Status'>): boolean {
    if (row.ClosedAt != null && String(row.ClosedAt).trim().length > 0) {
        return false;
    }
    const statusName = (row.Status ?? '').trim().toLowerCase();
    if (statusName.length > 0 && TERMINAL_STATUS_NAMES.has(statusName)) {
        return false;
    }
    if (
        row.StatusID &&
        IssueEngineBase.Instance.IssueStatuses.length > 0 &&
        IssueEngineBase.Instance.IsTerminalStatus(row.StatusID)
    ) {
        return false;
    }
    return true;
}

const SEVERITY_RANK: Readonly<Record<mjBizAppsIssuesIssueEntity['Severity'], number>> = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Low: 3,
};

/** Sorts issue rows by severity (`Critical` first) then creation timestamp descending. */
export function SortIssueRowsByUrgency<T extends Pick<WidgetIssueRow, 'Severity' | '__mj_CreatedAt'>>(
    rows: readonly T[],
): T[] {
    return [...rows].sort((a, b) => {
        const rankA = a.Severity ? SEVERITY_RANK[a.Severity] : SEVERITY_RANK.Medium;
        const rankB = b.Severity ? SEVERITY_RANK[b.Severity] : SEVERITY_RANK.Medium;
        if (rankA !== rankB) {
            return rankA - rankB;
        }
        return parseTimestampMs(b.__mj_CreatedAt) - parseTimestampMs(a.__mj_CreatedAt);
    });
}

/** Strips Markdown syntax so widget rows never leak raw headings, links, or emphasis markers. */
export function StripMarkdownText(raw: string | null | undefined): string {
    if (!raw) return '';
    return raw
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/^\s*>\s?/gm, '')
        .replace(/[*_~]{1,3}/g, '')
        .replace(/\s+/g, ' ')
        .trim();
}

export function ParseIssueTimestampMs(raw: Date | string | null | undefined): number {
    return parseTimestampMs(raw);
}

function parseTimestampMs(raw: Date | string | null | undefined): number {
    if (raw instanceof Date) {
        const ms = raw.getTime();
        return Number.isFinite(ms) ? ms : 0;
    }
    if (typeof raw === 'string' && raw.trim().length > 0) {
        const ms = new Date(raw).getTime();
        return Number.isFinite(ms) ? ms : 0;
    }
    return 0;
}

/** Formats an epoch timestamp into a concise label (`Just now`, `5m ago`, `2h ago`, `3d ago`, `Nov 29`). */
export function FormatIssueRelativeTime(raw: Date | string | null | undefined, nowMs: number = Date.now()): string {
    const timestampMs = parseTimestampMs(raw);
    if (timestampMs <= 0) {
        return 'Recently';
    }
    const diffMs = Math.max(0, nowMs - timestampMs);
    const diffMinutes = Math.floor(diffMs / 60_000);
    if (diffMinutes < 1) {
        return 'Just now';
    }
    if (diffMinutes < 60) {
        return `${diffMinutes}m ago`;
    }
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) {
        return `${diffHours}h ago`;
    }
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) {
        return `${diffDays}d ago`;
    }
    return new Date(timestampMs).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        timeZone: 'UTC',
    });
}

/** Maps an issue severity literal to a canonical MJ UI Primitives tone. */
export function SeverityToPrimitiveTone(severity: mjBizAppsIssuesIssueEntity['Severity']): PrimitiveTone {
    switch (severity) {
        case 'Critical':
            return 'error';
        case 'High':
            return 'warning';
        case 'Medium':
            return 'info';
        case 'Low':
        default:
            return 'neutral';
    }
}

/** Maps an issue status string / closed state to a canonical MJ UI Primitives tone. */
export function StatusToPrimitiveTone(statusName: string, isClosed: boolean): PrimitiveTone {
    if (isClosed) {
        return 'neutral';
    }
    const normalized = statusName.trim().toLowerCase();
    if (normalized === 'resolved') {
        return 'success';
    }
    if (normalized === 'waiting on reporter') {
        return 'warning';
    }
    if (normalized === 'in progress' || normalized === 'triaged') {
        return 'info';
    }
    return 'neutral';
}

/** Maps a `RunView` simple issue row to a display item for widget templates. */
export function MapWidgetIssueRow(row: WidgetIssueRow): WidgetIssueDisplayItem {
    const severity: mjBizAppsIssuesIssueEntity['Severity'] = row.Severity ?? 'Medium';
    const priority: mjBizAppsIssuesIssueEntity['Priority'] = row.Priority ?? 'Medium';
    const statusName = row.Status?.trim() || 'New';
    const isClosed = !IsOpenIssueRow(row);
    const cleanTitle = StripMarkdownText(row.Title) || 'Untitled Issue';

    return {
        ID: row.ID,
        IssueNumber: row.IssueNumber?.trim() || 'ISS',
        Title: cleanTitle,
        Severity: severity,
        Priority: priority,
        StatusID: row.StatusID ?? '',
        StatusName: statusName,
        AppScope: row.AppScope?.trim() || 'Issues',
        AssigneeRecordID: row.AssigneeRecordID ?? null,
        CreatedAtLabel: FormatIssueRelativeTime(row.__mj_CreatedAt),
        SeverityTone: SeverityToPrimitiveTone(severity),
        StatusTone: StatusToPrimitiveTone(statusName, isClosed),
        IsClosed: isClosed,
    };
}

/** Reads an integer setting value clamped within `[min, max]`. */
export function ClampWidgetMaxItems(
    value: JsonValue | number | null | undefined,
    fallback: number = DEFAULT_WIDGET_MAX_ITEMS,
    min: number = 1,
    max: number = 25,
): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fallback;
    }
    return Math.max(min, Math.min(Math.floor(value), max));
}

/** Reads a boolean setting value when explicitly defined. */
export function ReadBooleanSetting(value: JsonValue | boolean | null | undefined): boolean | null {
    return typeof value === 'boolean' ? value : null;
}

/** Reads a typed primitive setting property from `Panel.config['props']` if present. */
export function ReadPanelConfigProp(
    panelConfig: object | null | undefined,
    key: string,
): JsonValue | undefined {
    if (!panelConfig) {
        return undefined;
    }
    const panelProps = Reflect.get(panelConfig, 'props');
    if (!panelProps || typeof panelProps !== 'object' || Array.isArray(panelProps)) {
        return undefined;
    }
    const raw = Reflect.get(panelProps, key);
    if (
        typeof raw === 'string' ||
        typeof raw === 'number' ||
        typeof raw === 'boolean' ||
        raw === null
    ) {
        return raw;
    }
    return undefined;
}

function extractRecordIdFromPrimaryKey(
    primaryKey: WidgetOpenRecordRequest['primaryKey'],
): string | null {
    if (Array.isArray(primaryKey)) {
        const first = primaryKey[0];
        return first != null ? String(first.value) : null;
    }
    const idVal = Reflect.get(primaryKey, 'ID');
    return typeof idVal === 'string' || typeof idVal === 'number' ? String(idVal) : null;
}

/** Resolves the current user from the active provider or global Metadata fallback. */
export function ResolveCurrentUser(provider: IMetadataProvider | null | undefined): UserInfo | null {
    return provider?.CurrentUser ?? Metadata.Provider?.CurrentUser ?? null;
}

/** Creates a `RunView` scoped to `provider` when available. */
export function CreateScopedRunView(provider: IMetadataProvider | null | undefined): RunView {
    return provider ? RunView.FromMetadataProvider(provider) : new RunView();
}

/**
 * Shared base class for compiled BizApps Issues widgets.
 * Implements `BaseDashboardPart`, `CompiledWidgetComponentInstance`, and canonical
 * `WidgetHostProps` without widening host contracts or touching `localStorage`.
 */
@Directive()
export abstract class BaseIssuesWidgetComponent
    extends BaseDashboardPart
    implements CompiledWidgetComponentInstance, WidgetHostProps
{
    private _widgetHostProps: WidgetHostProps | null = null;
    protected isComponentInitialized = false;
    protected activeRequestId = 0;

    protected readonly navigationService = inject(NavigationService, { optional: true });

    @Input()
    public set WidgetHostProps(value: WidgetHostProps | null) {
        this._widgetHostProps = value;
        if (this.isComponentInitialized) {
            void this.loadContent();
        }
    }
    public get WidgetHostProps(): WidgetHostProps | null {
        return this._widgetHostProps;
    }

    @Input() public UserStateScope: string | null = null;
    @Input() public MaxItems: number = DEFAULT_WIDGET_MAX_ITEMS;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    // Canonical WidgetHostProps contract (never widened)
    public readonly componentRole = 'widget' as const;

    public get surface(): WidgetSurface {
        return this._widgetHostProps?.surface ?? 'dashboard';
    }

    public get placementId(): string {
        return this._widgetHostProps?.placementId ?? this.Panel?.id ?? this.defaultPlacementId();
    }

    public get sizeClass(): WidgetSizeClass {
        return this._widgetHostProps?.sizeClass ?? 'md';
    }

    public get hostContext(): WidgetHostContext {
        return this._widgetHostProps?.hostContext ?? {};
    }

    public get userSettings(): Readonly<JsonObject> {
        return this._widgetHostProps?.userSettings ?? {};
    }

    public get settingsSchema(): WidgetSettingsSchema | undefined {
        return this._widgetHostProps?.settingsSchema ?? this.defaultSettingsSchema();
    }

    public readonly onOpenRecord: WidgetHostProps['onOpenRecord'] = (request: WidgetOpenRecordRequest) => {
        if (this._widgetHostProps?.onOpenRecord) {
            return this._widgetHostProps.onOpenRecord(request);
        }
        const recordId = extractRecordIdFromPrimaryKey(request.primaryKey);
        if (recordId !== null) {
            if (this.Panel && this.NavigationRequested.observers.length > 0) {
                this.RequestOpenEntityRecord(request.entityName, recordId, 'view');
                return;
            }
            if (this.navigationService) {
                this.navigationService.OpenEntityRecord(request.entityName, CompositeKey.FromID(recordId));
            }
        }
    };

    public readonly onInvokeAction: WidgetHostProps['onInvokeAction'] = async (
        request: WidgetInvokeActionRequest,
    ): Promise<WidgetInvokeActionResult> => {
        if (this._widgetHostProps?.onInvokeAction) {
            return this._widgetHostProps.onInvokeAction(request);
        }
        return {
            success: false,
            resultCode: 'NO_HOST',
            message: 'No widget host action handler available.',
        };
    };

    public readonly onNotify: WidgetHostProps['onNotify'] = (request: WidgetNotifyRequest) => {
        this._widgetHostProps?.onNotify?.(request);
    };

    public readonly onSaveUserSettings: WidgetHostProps['onSaveUserSettings'] = async (
        settings: JsonObject,
    ) => {
        this.UserSettingsChanged.emit(settings);
        if (this._widgetHostProps?.onSaveUserSettings) {
            await this._widgetHostProps.onSaveUserSettings(settings);
        }
    };

    constructor(cdr: ChangeDetectorRef) {
        super(cdr);
    }

    public get IsCompactSurface(): boolean {
        return (
            this.surface === 'tray' ||
            this.surface === 'companion' ||
            this.surface === 'desktop-widget' ||
            this.sizeClass === 'sm' ||
            this.hostContext.isCompact === true
        );
    }

    public get EffectiveMaxItems(): number {
        const fromUserSettings = this.userSettings['maxItems'];
        if (typeof fromUserSettings === 'number') {
            return ClampWidgetMaxItems(fromUserSettings, DEFAULT_WIDGET_MAX_ITEMS);
        }
        const fromPanelProps = ReadPanelConfigProp(this.Panel?.config, 'maxItems');
        if (typeof fromPanelProps === 'number') {
            return ClampWidgetMaxItems(fromPanelProps, DEFAULT_WIDGET_MAX_ITEMS);
        }
        return ClampWidgetMaxItems(this.MaxItems, DEFAULT_WIDGET_MAX_ITEMS);
    }

    protected override initialize(): void {
        this.isComponentInitialized = true;
        this.IsLoading = true;
        queueMicrotask(() => {
            void this.loadContent();
        });
    }

    /** Opens an Issue record via upward dashboard/host intent or NavigationService. */
    public OnOpenIssue(item: WidgetIssueDisplayItem): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenEntityRecord(ISSUES_ENTITY_NAME, item.ID, 'view');
            return;
        }
        if (this._widgetHostProps?.onOpenRecord) {
            void this._widgetHostProps.onOpenRecord({
                entityName: ISSUES_ENTITY_NAME,
                primaryKey: [{ fieldName: 'ID', value: item.ID }],
                openMode: 'default',
            });
            return;
        }
        if (this.navigationService) {
            this.navigationService.OpenEntityRecord(ISSUES_ENTITY_NAME, CompositeKey.FromID(item.ID));
        }
    }

    /** Opens the Issues workspace nav item when available. */
    public OnOpenIssuesWorkspace(): void {
        if (this.Panel && this.NavigationRequested.observers.length > 0) {
            this.RequestOpenNavItem('Issues');
            return;
        }
        if (this.navigationService) {
            void this.navigationService.OpenNavItemByName('Issues');
        }
    }

    /** Triggers a manual refresh of the widget data. */
    public Refresh(): void {
        void this.loadContent();
    }

    protected abstract defaultPlacementId(): string;
    protected abstract defaultSettingsSchema(): WidgetSettingsSchema | undefined;
}
