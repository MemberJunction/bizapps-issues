import { ChangeDetectorRef, Directive, EventEmitter, Input, Output, inject } from '@angular/core';
import {
    CompositeKey,
    type IMetadataProvider,
    LogError,
    RunView,
    type RunViewResult,
    type UserInfo,
} from '@memberjunction/core';
import { EscapeSQLString, IsValidUUID, NormalizeUUID, UUIDsEqual } from '@memberjunction/global';
import type {
    JsonObject,
    JsonValue,
    WidgetHostProps,
    WidgetSettingsSchema,
    WidgetSurface,
} from '@memberjunction/interactive-component-types';
import {
    BaseDashboardPart,
    BuildWidgetDiscoveryFromCompiledClass,
    type CompiledWidgetComponentInstance,
    type PanelConfig,
    type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import {
    IssueEngineBase,
    type mjBizAppsIssuesIssueEntity,
} from '@mj-biz-apps/issues-entities';

/** Canonical entity name for BizApps Issues. */
export const ISSUES_ENTITY_NAME = 'MJ_BizApps_Issues: Issues';

/** Canonical entity name for BizApps Common People. */
export const PEOPLE_ENTITY_NAME = 'MJ_BizApps_Common: People';

/** Canonical source application label for Issues widget discovery metadata. */
export const ISSUES_SOURCE_APP = 'Issues' as const;

/** Default maximum rows displayed per widget. */
export const DEFAULT_WIDGET_MAX_ITEMS = 6;

/** Hard clamp bounds for widget `maxItems` setting. */
export const MIN_WIDGET_MAX_ITEMS = 1;
export const MAX_WIDGET_MAX_ITEMS = 25;

/** Allowed pattern for optional `appScope` filter values. */
const APP_SCOPE_PATTERN = /^[A-Za-z0-9 _-]{1,50}$/;

/** Explicit column projection for `ResultType: 'simple'` queries on `MJ_BizApps_Issues: Issues`. */
export const ISSUE_WIDGET_FIELDS = [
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

/** Projected `MJ_BizApps_Issues: Issues` row shape returned by `RunView` (`ResultType: 'simple'`). */
export type IssueWidgetRow = Pick<
    mjBizAppsIssuesIssueEntity,
    | 'ID'
    | 'IssueNumber'
    | 'Title'
    | 'Severity'
    | 'Priority'
    | 'StatusID'
    | 'Status'
    | 'AppScope'
    | 'AssigneeRecordID'
    | 'ReporterEmail'
> & {
    ResolvedAt: mjBizAppsIssuesIssueEntity['ResolvedAt'] | string | null;
    ClosedAt: mjBizAppsIssuesIssueEntity['ClosedAt'] | string | null;
    __mj_CreatedAt: mjBizAppsIssuesIssueEntity['__mj_CreatedAt'] | string | null;
};

/** Built-in `<mj-icon>` name values supported by `@memberjunction/ui-primitives-core`. */
export type WidgetIconName =
    | 'circle'
    | 'check'
    | 'info'
    | 'alert-triangle'
    | 'arrow-up'
    | 'arrow-down'
    | 'minus'
    | 'chart-line'
    | 'activity'
    | 'user';

/** Reason code when a widget renders an empty/guard state instead of issue rows. */
export type IssueWidgetEmptyReason = 'no-scope' | 'error' | 'empty';

/** Normalized issue row view model rendered inside Issues dashboard widgets. */
export interface IssueWidgetDisplayItem {
    readonly ID: string;
    readonly IssueNumber: string;
    readonly Title: string;
    readonly Severity: mjBizAppsIssuesIssueEntity['Severity'];
    readonly Priority: mjBizAppsIssuesIssueEntity['Priority'];
    readonly StatusID: string;
    readonly StatusName: string;
    readonly AppScope: string;
    readonly AssigneeRecordID: string | null;
    readonly IsClosed: boolean;
    readonly SeverityTone: PrimitiveTone;
    readonly StatusTone: PrimitiveTone;
    readonly IconName: WidgetIconName;
    readonly CreatedAtMs: number;
    readonly CreatedAtLabel: string;
}

/** Validated caller scope required before any widget issues a `RunView` query. */
export interface IssuesWidgetScope {
    readonly currentUser: UserInfo;
    readonly userId: string;
    readonly organizationId: string | null;
    readonly appScopeFilter: string | null;
}

/**
 * Grid span recommendation matching the Issues widget catalog contract.
 */
export interface IssuesWidgetDefaultSpan {
    readonly cols: number;
    readonly rows: number;
}

/**
 * Combined discovery metadata satisfying both `@memberjunction/ng-dashboard-viewer`'s
 * `WidgetDiscoveryMetadata` and the S6 camelCase catalog contract.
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
    readonly defaultSpan: IssuesWidgetDefaultSpan;
    readonly sourceApp: typeof ISSUES_SOURCE_APP;
}

/** Input options for constructing {@link IssuesWidgetDiscoveryMetadata}. */
export interface BuildIssuesWidgetMetadataOptions {
    readonly id: string;
    readonly classRegistrationKey: string;
    readonly title: string;
    readonly description: string;
    readonly category: string;
    readonly icon: string;
    readonly supportedSurfaces: readonly WidgetSurface[];
    readonly defaultColSpan: number;
    readonly defaultRowSpan: number;
    readonly settingsSchema?: WidgetSettingsSchema;
    readonly properties?: WidgetDiscoveryMetadata['Properties'];
}

/**
 * Builds an {@link IssuesWidgetDiscoveryMetadata} object exposing both MJ P13
 * `WidgetDiscoveryMetadata` fields and camelCase catalog fields.
 */
export function BuildIssuesWidgetDiscoveryMetadata(
    options: BuildIssuesWidgetMetadataOptions,
): IssuesWidgetDiscoveryMetadata {
    const base = BuildWidgetDiscoveryFromCompiledClass(options.classRegistrationKey, {
        Name: options.classRegistrationKey,
        Title: options.title,
        Description: options.description,
        Icon: options.icon,
        SupportedSurfaces: options.supportedSurfaces,
        DefaultSizeClass: 'md',
        DefaultColSpan: options.defaultColSpan,
        DefaultRowSpan: options.defaultRowSpan,
        Properties: options.properties,
        SettingsSchema: options.settingsSchema,
    });

    return {
        ...base,
        WidgetId: options.id,
        Namespace: ISSUES_SOURCE_APP,
        id: options.id,
        title: options.title,
        description: options.description,
        category: options.category,
        icon: options.icon,
        kind: 'compiled-angular',
        classRegistrationKey: options.classRegistrationKey,
        supportedSurfaces: options.supportedSurfaces,
        defaultSpan: {
            cols: options.defaultColSpan,
            rows: options.defaultRowSpan,
        },
        sourceApp: ISSUES_SOURCE_APP,
    };
}

const TERMINAL_STATUS_NAMES = new Set<string>(['closed', "won't fix", 'wont fix']);

const SEVERITY_RANK: Readonly<Record<mjBizAppsIssuesIssueEntity['Severity'], number>> = {
    Critical: 0,
    High: 1,
    Medium: 2,
    Low: 3,
};

const SEVERITY_TONES: Readonly<Record<mjBizAppsIssuesIssueEntity['Severity'], PrimitiveTone>> = {
    Critical: 'error',
    High: 'warning',
    Medium: 'info',
    Low: 'neutral',
};

/**
 * Validates caller identity and explicit host scope fail-closed.
 * Returns `null` when `provider`, `CurrentUser`, `CurrentUser.ID`, or any explicitly
 * supplied scope field (`hostContext.userId`, `hostContext.organizationId`, or `appScope`)
 * is missing, blank, invalid, or when `hostContext.userId` diverges from `CurrentUser.ID` —
 * preventing any unscoped or mismatched-identity `RunView` call.
 */
export function ResolveIssuesWidgetScope(
    provider: IMetadataProvider | null | undefined,
    hostProps: WidgetHostProps | null | undefined,
    panelConfig?: PanelConfig | null,
): IssuesWidgetScope | null {
    if (!provider) {
        return null;
    }

    const currentUser = provider.CurrentUser;
    if (!currentUser || typeof currentUser.ID !== 'string') {
        return null;
    }

    const rawUserId = currentUser.ID.trim();
    if (!rawUserId || !IsValidUUID(rawUserId)) {
        return null;
    }

    const explicitHostUserId = hostProps?.hostContext?.userId;
    if (explicitHostUserId !== undefined) {
        if (typeof explicitHostUserId !== 'string') {
            return null;
        }
        const trimmedHostUserId = explicitHostUserId.trim();
        if (!trimmedHostUserId || !IsValidUUID(trimmedHostUserId)) {
            return null;
        }
        if (!UUIDsEqual(trimmedHostUserId, rawUserId)) {
            return null;
        }
    }

    let normalizedOrgId: string | null = null;
    const explicitOrgId = hostProps?.hostContext?.organizationId;
    if (explicitOrgId !== undefined) {
        if (typeof explicitOrgId !== 'string') {
            return null;
        }
        const trimmedOrgId = explicitOrgId.trim();
        if (!trimmedOrgId || !IsValidUUID(trimmedOrgId)) {
            return null;
        }
        normalizedOrgId = NormalizeUUID(trimmedOrgId);
    }

    const rawAppScope = ReadAppScopeSetting(hostProps?.userSettings, panelConfig);
    if (rawAppScope === 'INVALID') {
        return null;
    }

    return {
        currentUser,
        userId: NormalizeUUID(rawUserId),
        organizationId: normalizedOrgId,
        appScopeFilter: rawAppScope,
    };
}

function ReadAppScopeSetting(
    userSettings: JsonObject | undefined,
    panelConfig: PanelConfig | null | undefined,
): string | null | 'INVALID' {
    const candidate = userSettings?.['appScope'] ?? ReadPanelConfigValue(panelConfig, 'appScope');
    if (candidate === undefined || candidate === null) {
        return null;
    }
    if (typeof candidate !== 'string') {
        return 'INVALID';
    }
    const trimmed = candidate.trim();
    if (!trimmed) {
        return null;
    }
    if (!APP_SCOPE_PATTERN.test(trimmed)) {
        return 'INVALID';
    }
    return trimmed;
}

/**
 * Checks whether the current user has read metadata permission for `entityName`.
 * Fails closed (`false`) whenever `provider`, `provider.Entities` (empty or unpopulated),
 * `EntityByName(entityName)`, `CurrentUser`, or `GetUserPermisions(currentUser)?.CanRead` is absent or falsy.
 */
export function CanReadEntityMetadata(
    provider: IMetadataProvider | null | undefined,
    entityName: string,
): boolean {
    if (!provider) {
        return false;
    }
    const entities = provider.Entities;
    if (!Array.isArray(entities) || entities.length === 0) {
        return false;
    }
    const entityInfo = provider.EntityByName?.(entityName);
    if (!entityInfo) {
        return false;
    }
    const currentUser = provider.CurrentUser;
    if (!currentUser) {
        return false;
    }
    return entityInfo.GetUserPermisions(currentUser)?.CanRead ?? false;
}

/** Creates a `RunView` bound to `provider`. */
export function CreateScopedRunView(provider: IMetadataProvider): RunView {
    return RunView.FromMetadataProvider(provider);
}

/** Canonical SQL predicate restricting `Issues` to non-terminal open records. */
export const OPEN_ISSUE_SQL_PREDICATE = "ClosedAt IS NULL AND Status NOT IN ('Closed', 'Won''t Fix')" as const;

/** Canonical SQL predicate restricting `Issues` to urgent (`Critical` / `High`) severities. */
export const URGENT_SEVERITY_SQL_PREDICATE = "Severity IN ('Critical', 'High')" as const;

/** Builds a SQL `ExtraFilter` restricting `Issues` to non-terminal open records. */
export function BuildOpenQueueExtraFilter(appScopeFilter: string | null): string {
    const parts: string[] = [OPEN_ISSUE_SQL_PREDICATE];
    if (appScopeFilter) {
        parts.push(`AppScope = '${EscapeSQLString(appScopeFilter)}'`);
    }
    return parts.join(' AND ');
}

/** Combines a base SQL `ExtraFilter` with a severity predicate. */
export function BuildSeverityExtraFilter(baseFilter: string, severityClause: string): string {
    return `${baseFilter} AND ${severityClause}`;
}

/** Validates a `RunViewResult` and throws a descriptive `Error` when `Success !== true`. */
export function AssertRunViewResultSuccess<T>(
    result: RunViewResult<T> | undefined,
    fallbackMessage = 'RunView returned Success=false',
): RunViewResult<T> {
    if (!result?.Success) {
        throw new Error(result?.ErrorMessage || fallbackMessage);
    }
    return result;
}

/** Extracts a non-negative integer count from a `ResultType: 'count_only'` `RunViewResult`. */
export function ExtractRunViewCount(
    result: RunViewResult<IssueWidgetRow> | undefined,
    fallbackLabel = 'Count query returned Success=false',
): number {
    const verified = AssertRunViewResultSuccess(result, fallbackLabel);
    if (typeof verified.TotalRowCount === 'number' && Number.isFinite(verified.TotalRowCount)) {
        return Math.max(0, Math.trunc(verified.TotalRowCount));
    }
    return Array.isArray(verified.Results) ? verified.Results.length : 0;
}

/** Merges multiple `IssueWidgetRow` batches, preserving the first occurrence of each unique `ID`. */
export function MergeUniqueIssueRows(
    ...batches: ReadonlyArray<readonly IssueWidgetRow[] | null | undefined>
): IssueWidgetRow[] {
    const seenIds = new Set<string>();
    const merged: IssueWidgetRow[] = [];
    for (const batch of batches) {
        if (!Array.isArray(batch)) {
            continue;
        }
        for (const row of batch) {
            const rawId = row?.ID?.trim();
            if (!rawId) {
                continue;
            }
            const key = IsValidUUID(rawId) ? NormalizeUUID(rawId) : rawId.toLowerCase();
            if (seenIds.has(key)) {
                continue;
            }
            seenIds.add(key);
            merged.push(row);
        }
    }
    return merged;
}

/** Returns `true` when an issue row represents an active/open (non-terminal) issue. */
export function IsOpenIssueRow(row: IssueWidgetRow): boolean {
    if (row.ClosedAt !== null && row.ClosedAt !== undefined && String(row.ClosedAt).trim() !== '') {
        return false;
    }
    const statusName = row.Status?.trim().toLowerCase() ?? '';
    if (statusName && TERMINAL_STATUS_NAMES.has(statusName)) {
        return false;
    }
    if (row.StatusID && IssueEngineBase.Instance.IsTerminalStatus(row.StatusID)) {
        return false;
    }
    return true;
}

/** Sorts issue rows deterministically by Severity, Priority, creation time descending, and ID. */
export function SortIssueRowsByUrgency(rows: readonly IssueWidgetRow[]): IssueWidgetRow[] {
    return [...rows].sort((a, b) => {
        const sevDiff = (SEVERITY_RANK[a.Severity] ?? 9) - (SEVERITY_RANK[b.Severity] ?? 9);
        if (sevDiff !== 0) {
            return sevDiff;
        }
        const prioDiff = (SEVERITY_RANK[a.Priority] ?? 9) - (SEVERITY_RANK[b.Priority] ?? 9);
        if (prioDiff !== 0) {
            return prioDiff;
        }
        const timeDiff = ParseTimestampMs(b.__mj_CreatedAt) - ParseTimestampMs(a.__mj_CreatedAt);
        if (timeDiff !== 0) {
            return timeDiff;
        }
        return a.ID.localeCompare(b.ID);
    });
}

/** Maps an Issue severity to a canonical UI primitive tone. */
export function MapIssueSeverityTone(severity: mjBizAppsIssuesIssueEntity['Severity']): PrimitiveTone {
    return SEVERITY_TONES[severity] ?? 'neutral';
}

/** Maps an Issue status label to a canonical UI primitive tone. */
export function MapIssueStatusTone(statusName: string, isClosed: boolean): PrimitiveTone {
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

/** Formats an issue timestamp deterministically in UTC (`YYYY-MM-DD`). */
export function FormatIssueDateLabel(value: Date | string | null | undefined): string {
    const ms = ParseTimestampMs(value);
    if (ms <= 0) {
        return 'Recently';
    }
    return new Date(ms).toISOString().slice(0, 10);
}

/** Converts a projected `IssueWidgetRow` into a strongly-typed {@link IssueWidgetDisplayItem}. */
export function MapWidgetIssueRow(row: IssueWidgetRow): IssueWidgetDisplayItem {
    const isClosed = !IsOpenIssueRow(row);
    const statusName = row.Status?.trim() || 'New';
    const severityTone = MapIssueSeverityTone(row.Severity);
    const iconName: WidgetIconName = isClosed
        ? 'check'
        : row.Severity === 'Critical' || row.Severity === 'High'
          ? 'alert-triangle'
          : 'info';

    return {
        ID: row.ID,
        IssueNumber: row.IssueNumber?.trim() || 'ISSUE',
        Title: row.Title?.trim() || 'Untitled Issue',
        Severity: row.Severity,
        Priority: row.Priority,
        StatusID: row.StatusID,
        StatusName: statusName,
        AppScope: row.AppScope?.trim() || 'General',
        AssigneeRecordID: row.AssigneeRecordID ?? null,
        IsClosed: isClosed,
        SeverityTone: severityTone,
        StatusTone: MapIssueStatusTone(statusName, isClosed),
        IconName: iconName,
        CreatedAtMs: ParseTimestampMs(row.__mj_CreatedAt),
        CreatedAtLabel: FormatIssueDateLabel(row.__mj_CreatedAt),
    };
}

function ParseTimestampMs(value: Date | string | null | undefined): number {
    if (value == null) {
        return 0;
    }
    const parsed = value instanceof Date ? value.getTime() : Date.parse(value);
    return Number.isFinite(parsed) ? parsed : 0;
}

/** Reads an integer widget setting clamped to `[min, max]`, returning `fallback` when absent. */
export function ReadBoundedIntegerSetting(
    value: JsonValue | undefined,
    fallback: number,
    min: number,
    max: number,
): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fallback;
    }
    const rounded = Math.trunc(value);
    return Math.min(max, Math.max(min, rounded));
}

/** Reads a boolean value from a JSON setting if present. */
export function ReadBooleanSetting(value: JsonValue | undefined): boolean | null {
    return typeof value === 'boolean' ? value : null;
}

/** Reads a named value from `PanelConfig.customSettings` or `PanelConfig.componentInputs` without `any`. */
export function ReadPanelConfigValue(
    config: PanelConfig | null | undefined,
    key: string,
): JsonValue | undefined {
    if (!config) {
        return undefined;
    }
    const customSettings = config.customSettings as Readonly<Record<string, JsonValue>> | undefined;
    if (customSettings && Object.prototype.hasOwnProperty.call(customSettings, key)) {
        return customSettings[key];
    }
    const componentInputs = config.componentInputs as Readonly<Record<string, JsonValue>> | undefined;
    if (componentInputs && Object.prototype.hasOwnProperty.call(componentInputs, key)) {
        return componentInputs[key];
    }
    return undefined;
}

/**
 * Shared abstract base class for Issues compiled Angular dashboard widgets.
 * Implements `BaseDashboardPart` and `CompiledWidgetComponentInstance`, wiring canonical
 * `WidgetHostProps`, compact-surface adaptation, `queueMicrotask` initialization, and record navigation.
 */
@Directive()
export abstract class BaseIssuesWidgetComponent
    extends BaseDashboardPart
    implements CompiledWidgetComponentInstance
{
    private readonly navService = inject(NavigationService, { optional: true });
    private _widgetHostProps: WidgetHostProps | null = null;
    protected initialized = false;
    protected activeRequestId = 0;

    @Input()
    public set WidgetHostProps(value: WidgetHostProps | null) {
        const previous = this._widgetHostProps;
        this._widgetHostProps = value;
        if (this.initialized && value !== previous) {
            void this.loadContent();
        }
    }
    public get WidgetHostProps(): WidgetHostProps | null {
        return this._widgetHostProps;
    }

    @Input() public UserStateScope: string | null = null;
    @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

    protected constructor(cdr: ChangeDetectorRef) {
        super(cdr);
    }

    /** Active host surface identifier from `WidgetHostProps`, defaulting to `'dashboard'`. */
    public get SurfaceKey(): WidgetSurface {
        return this._widgetHostProps?.surface ?? 'dashboard';
    }

    /** True when mounted in compact host chrome (`tray`, `companion`, `desktop-widget`, or `isCompact`). */
    public get IsCompactSurface(): boolean {
        const surface = this.SurfaceKey;
        return (
            Boolean(this._widgetHostProps?.hostContext?.isCompact) ||
            surface === 'tray' ||
            surface === 'companion' ||
            surface === 'desktop-widget'
        );
    }

    /** Current host-hydrated per-placement settings object. */
    protected get CurrentUserSettings(): JsonObject {
        return this._widgetHostProps?.userSettings ?? {};
    }

    /** Effective bounded max items from `WidgetHostProps.userSettings.maxItems` or `Panel.config`. */
    public get EffectiveMaxItems(): number {
        const fromUserSettings = this.CurrentUserSettings['maxItems'];
        if (typeof fromUserSettings === 'number') {
            return ReadBoundedIntegerSetting(
                fromUserSettings,
                DEFAULT_WIDGET_MAX_ITEMS,
                MIN_WIDGET_MAX_ITEMS,
                MAX_WIDGET_MAX_ITEMS,
            );
        }
        const fromPanel = ReadPanelConfigValue(this.Panel?.config, 'maxItems');
        return ReadBoundedIntegerSetting(
            fromPanel,
            DEFAULT_WIDGET_MAX_ITEMS,
            MIN_WIDGET_MAX_ITEMS,
            MAX_WIDGET_MAX_ITEMS,
        );
    }

    protected override initialize(): void {
        this.initialized = true;
        queueMicrotask(() => {
            void this.loadContent();
        });
    }

    protected override onPanelChanged(newPanel: typeof this.Panel): void {
        if (this.initialized && newPanel) {
            void this.loadContent();
        }
    }

    /** Resolves the active `IMetadataProvider` safely in both runtime and isolated unit tests. */
    protected resolveMetadataProvider(): IMetadataProvider | null {
        try {
            return this.ProviderToUse ?? this.Provider ?? null;
        } catch {
            return this.Provider ?? null;
        }
    }

    /** Reloads widget data on user click. */
    public Refresh(): void {
        void this.loadContent();
    }

    /** Emits an upward host navigation intent to open the selected issue record. */
    public OnOpenIssue(item: IssueWidgetDisplayItem): void {
        const hostOpen = this._widgetHostProps?.onOpenRecord;
        if (hostOpen) {
            void hostOpen({
                entityName: ISSUES_ENTITY_NAME,
                primaryKey: { ID: item.ID },
                openMode: 'drawer',
            });
            return;
        }
        if (this.Panel) {
            this.RequestOpenEntityRecord(ISSUES_ENTITY_NAME, item.ID, 'view');
            return;
        }
        if (this.navService) {
            this.navService.OpenEntityRecord(
                ISSUES_ENTITY_NAME,
                new CompositeKey([{ FieldName: 'ID', Value: item.ID }]),
            );
        }
    }

    /** Emits updated placement settings via host callback and output event (never `localStorage`). */
    protected emitUserSettingsUpdate(nextSettings: JsonObject): void {
        if (this._widgetHostProps) {
            this._widgetHostProps = {
                ...this._widgetHostProps,
                userSettings: nextSettings,
            };
            void this._widgetHostProps.onSaveUserSettings(nextSettings);
        }
        this.UserSettingsChanged.emit(nextSettings);
    }

    /** Logs a load error via MJ `LogError` naming the widget operation. */
    protected logLoadFailure(operationName: string, detail: string, error?: Error): void {
        LogError(`${operationName}: ${detail}`, null, error);
    }
}
