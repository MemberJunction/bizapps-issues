import { CompositeKey, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import type {
    BaseDashboardPart,
    CompiledWidgetComponentInstance,
    WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import type { NavigationService } from '@memberjunction/ng-shared';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import { IssueEngineBase, type mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';

/** Canonical MJ application display name / sourceApp for Issues pluggable widgets. */
export const ISSUES_WIDGET_SOURCE_APP = 'Issues' as const;

/** Canonical widget discovery category for Issues widgets. */
export const ISSUES_WIDGET_CATEGORY = 'Issues' as const;

/** Canonical entity name for Issues records. */
export const ISSUES_ENTITY_NAME = 'MJ_BizApps_Issues: Issues' as const;

/** Canonical entity name for Common People records used to resolve Person assignees. */
export const COMMON_PEOPLE_ENTITY_NAME = 'MJ_BizApps_Common: People' as const;

/** Default number of issue rows displayed in widget lists. */
export const DEFAULT_WIDGET_MAX_ITEMS = 6;

/** Upper bound on configurable `maxItems` per-placement setting. */
export const MAX_WIDGET_ITEMS_CAP = 20;

/** Maximum rows fetched per widget query before client-side severity/priority ranking. */
export const WIDGET_QUERY_LIMIT = 100;

/** Strongly typed WidgetHostProps derived from `CompiledWidgetComponentInstance` (zero cross-package re-exports). */
export type IssuesWidgetHostProps = NonNullable<CompiledWidgetComponentInstance['WidgetHostProps']>;
export type IssuesWidgetSurface = IssuesWidgetHostProps['surface'];
export type IssuesWidgetSizeClass = IssuesWidgetHostProps['sizeClass'];
export type IssuesWidgetHostContext = IssuesWidgetHostProps['hostContext'];
export type IssuesWidgetJsonObject = IssuesWidgetHostProps['userSettings'];
export type IssuesWidgetJsonValue = IssuesWidgetJsonObject[string];
export type IssuesWidgetOpenRecordRequest = Parameters<IssuesWidgetHostProps['onOpenRecord']>[0];
export type IssuesWidgetInvokeActionRequest = Parameters<IssuesWidgetHostProps['onInvokeAction']>[0];
export type IssuesWidgetInvokeActionResult = Awaited<ReturnType<IssuesWidgetHostProps['onInvokeAction']>>;
export type IssuesWidgetNotifyRequest = Parameters<IssuesWidgetHostProps['onNotify']>[0];
export type IssuesWidgetSettingsSchema = NonNullable<WidgetDiscoveryMetadata['SettingsSchema']>;

/** Entity-derived Severity and Priority union types. */
export type IssueSeverity = mjBizAppsIssuesIssueEntity['Severity'];
export type IssuePriority = mjBizAppsIssuesIssueEntity['Priority'];

/** Severity filter options supported by the Open Queue widget. */
export type OpenQueueSeverityFilter = 'All' | IssueSeverity;

/** Built-in SVG icon slugs supported by `@memberjunction/ui-primitives-core` `<mj-icon>`. */
export type IssuePrimitiveIcon =
    | 'alert-triangle'
    | 'arrow-up'
    | 'minus'
    | 'arrow-down'
    | 'info'
    | 'check'
    | 'activity'
    | 'user';

/** Explicit column projection for `ResultType: 'simple'` queries on `MJ_BizApps_Issues: Issues`. */
export const ISSUE_WIDGET_FIELDS: readonly string[] = [
    'ID',
    'IssueNumber',
    'Title',
    'Description',
    'Severity',
    'Priority',
    'StatusID',
    'Status',
    'IssueTypeID',
    'IssueType',
    'AppScope',
    'ReporterEmail',
    'AssigneeEntityID',
    'AssigneeRecordID',
    'ResolvedAt',
    'ClosedAt',
    '__mj_CreatedAt',
    '__mj_UpdatedAt',
];

/** Narrow strongly typed projection of `MJ_BizApps_Issues: Issues` for `ResultType: 'simple'`. */
export interface IssueWidgetRow {
    ID: mjBizAppsIssuesIssueEntity['ID'];
    IssueNumber: mjBizAppsIssuesIssueEntity['IssueNumber'];
    Title: mjBizAppsIssuesIssueEntity['Title'];
    Description: mjBizAppsIssuesIssueEntity['Description'];
    Severity: IssueSeverity;
    Priority: IssuePriority;
    StatusID: mjBizAppsIssuesIssueEntity['StatusID'];
    Status: mjBizAppsIssuesIssueEntity['Status'];
    IssueTypeID: mjBizAppsIssuesIssueEntity['IssueTypeID'];
    IssueType: mjBizAppsIssuesIssueEntity['IssueType'];
    AppScope: mjBizAppsIssuesIssueEntity['AppScope'];
    ReporterEmail: mjBizAppsIssuesIssueEntity['ReporterEmail'];
    AssigneeEntityID: mjBizAppsIssuesIssueEntity['AssigneeEntityID'];
    AssigneeRecordID: mjBizAppsIssuesIssueEntity['AssigneeRecordID'];
    ResolvedAt: mjBizAppsIssuesIssueEntity['ResolvedAt'] | string;
    ClosedAt: mjBizAppsIssuesIssueEntity['ClosedAt'] | string;
    __mj_CreatedAt: mjBizAppsIssuesIssueEntity['__mj_CreatedAt'] | string;
    __mj_UpdatedAt: mjBizAppsIssuesIssueEntity['__mj_UpdatedAt'] | string;
}

/** Narrow projection for `MJ_BizApps_Common: People` user-to-person lookup (`ResultType: 'simple'`). */
export interface PersonLookupRow {
    ID: string;
    LinkedUserID: string | null;
    Email: string | null;
}

/** View model rendered for each issue `<mj-row>` inside Issues pluggable widgets. */
export interface IssueWidgetItemViewModel {
    ID: string;
    IssueNumber: string;
    Title: string;
    DescriptionExcerpt: string;
    Severity: IssueSeverity;
    Priority: IssuePriority;
    StatusID: string;
    StatusName: string;
    IssueTypeName: string;
    AppScope: string;
    SeverityTone: PrimitiveTone;
    PriorityTone: PrimitiveTone;
    StatusTone: PrimitiveTone;
    IconName: IssuePrimitiveIcon;
    AgeLabel: string;
    MetaLine: string;
    CompactMetaLine: string;
    IsResolved: boolean;
    IsCritical: boolean;
    IsHigh: boolean;
}

/** Allowed values for `OpenQueueSeverityFilter`. */
export const VALID_SEVERITY_FILTERS: readonly OpenQueueSeverityFilter[] = [
    'All',
    'Critical',
    'High',
    'Medium',
    'Low',
];

/** Clamps a user/config `maxItems` setting into `[1..MAX_WIDGET_ITEMS_CAP]`. */
export function ClampWidgetMaxItems(
    value: number | null | undefined,
    fallback: number = DEFAULT_WIDGET_MAX_ITEMS,
): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
        return fallback;
    }
    const rounded = Math.floor(value);
    if (rounded < 1) return 1;
    if (rounded > MAX_WIDGET_ITEMS_CAP) return MAX_WIDGET_ITEMS_CAP;
    return rounded;
}

/** Reads an integer setting from a JSON widget setting value. */
export function ReadIntegerWidgetSetting(value: IssuesWidgetJsonValue | undefined): number | null {
    if (typeof value === 'number' && Number.isInteger(value)) {
        return value;
    }
    if (typeof value === 'string' && /^-?\d+$/.test(value.trim())) {
        return Number.parseInt(value.trim(), 10);
    }
    return null;
}

/** Reads a trimmed non-empty string setting from a JSON widget setting value. */
export function ReadStringWidgetSetting(value: IssuesWidgetJsonValue | undefined): string | null {
    if (typeof value !== 'string') return null;
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : null;
}

/** Reads a boolean setting from a JSON widget setting value. */
export function ReadBooleanWidgetSetting(value: IssuesWidgetJsonValue | undefined): boolean | null {
    if (typeof value === 'boolean') return value;
    return null;
}

/** Normalizes a severity filter setting against the closed `OpenQueueSeverityFilter` allowlist. */
export function NormalizeSeverityFilter(value: string | null | undefined): OpenQueueSeverityFilter {
    if (!value) return 'All';
    const normalized = value.trim();
    const match = VALID_SEVERITY_FILTERS.find((item) => item === normalized);
    return match ?? 'All';
}

/**
 * Checks whether the current user has `CanRead` permission for `entityName` when provider metadata
 * is populated. Returns `false` when `provider` is unavailable or permission is explicitly denied.
 */
export function CanReadIssuesEntity(
    provider: IMetadataProvider | null | undefined,
    entityName: string,
): boolean {
    if (!provider) return false;
    const entities = provider.Entities;
    if (!Array.isArray(entities) || entities.length === 0) {
        return true;
    }
    const entityInfo = provider.EntityByName(entityName);
    if (!entityInfo) {
        return false;
    }
    if (!provider.CurrentUser || typeof entityInfo.GetUserPermisions !== 'function') {
        return true;
    }
    return entityInfo.GetUserPermisions(provider.CurrentUser).CanRead;
}

/** Maps issue severity/priority to a semantic MJ UI Primitives `PrimitiveTone`. */
export function ResolveSeverityTone(severity: IssueSeverity | string | null | undefined): PrimitiveTone {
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

/** Maps issue severity to a built-in Wave-1 `<mj-icon>` SVG slug. */
export function ResolveSeverityIcon(severity: IssueSeverity | string | null | undefined): IssuePrimitiveIcon {
    switch (severity) {
        case 'Critical':
            return 'alert-triangle';
        case 'High':
            return 'arrow-up';
        case 'Low':
            return 'arrow-down';
        case 'Medium':
        default:
            return 'minus';
    }
}

/** Maps issue status semantics to a semantic `PrimitiveTone`. */
export function ResolveStatusTone(
    statusName: string | null | undefined,
    isResolved: boolean,
): PrimitiveTone {
    if (isResolved) return 'success';
    const lower = (statusName ?? '').trim().toLowerCase();
    if (lower.includes('triage') || lower.includes('blocked') || lower.includes('escalat')) {
        return 'warning';
    }
    if (lower.includes('progress') || lower.includes('review') || lower.includes('assigned')) {
        return 'info';
    }
    return 'neutral';
}

/** Deterministic sort rank for severity/priority ordering (`Critical` first, `Low` last). */
export function ResolvePriorityRank(level: IssueSeverity | IssuePriority | string | null | undefined): number {
    switch (level) {
        case 'Critical':
            return 0;
        case 'High':
            return 1;
        case 'Medium':
            return 2;
        case 'Low':
        default:
            return 3;
    }
}

/** Strips basic Markdown tokens so raw syntax never leaks into widget row excerpts. */
export function StripMarkdownExcerpt(text: string | null | undefined, maxLen: number = 120): string {
    if (!text) return '';
    const cleaned = text
        .replace(/```[\s\S]*?```/g, ' ')
        .replace(/`([^`]*)`/g, '$1')
        .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
        .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/[*_~>-]{1,3}/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    if (cleaned.length <= maxLen) return cleaned;
    return `${cleaned.slice(0, Math.max(0, maxLen - 1)).trimEnd()}…`;
}

/** Formats a relative age label (`<1h`, `4h`, `3d`, `2mo`) from a timestamp. */
export function FormatRelativeAge(
    value: Date | string | null | undefined,
    now: Date = new Date(),
): string {
    if (!value) return 'now';
    const parsed = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(parsed.getTime())) return 'now';
    const diffMs = Math.max(0, now.getTime() - parsed.getTime());
    const diffHours = Math.floor(diffMs / 3_600_000);
    if (diffHours < 1) return '<1h';
    if (diffHours < 24) return `${diffHours}h`;
    const diffDays = Math.floor(diffHours / 24);
    if (diffDays < 30) return `${diffDays}d`;
    const diffMonths = Math.floor(diffDays / 30);
    return `${diffMonths}mo`;
}

/** Sorts issue rows deterministically by Severity, then Priority, then newest creation timestamp. */
export function SortIssueQueueRows(rows: readonly IssueWidgetRow[]): IssueWidgetRow[] {
    return [...rows].sort((a, b) => {
        const sevDelta = ResolvePriorityRank(a.Severity) - ResolvePriorityRank(b.Severity);
        if (sevDelta !== 0) return sevDelta;

        const priDelta = ResolvePriorityRank(a.Priority) - ResolvePriorityRank(b.Priority);
        if (priDelta !== 0) return priDelta;

        const aTime = a.__mj_CreatedAt ? new Date(a.__mj_CreatedAt).getTime() : 0;
        const bTime = b.__mj_CreatedAt ? new Date(b.__mj_CreatedAt).getTime() : 0;
        const safeA = Number.isNaN(aTime) ? 0 : aTime;
        const safeB = Number.isNaN(bTime) ? 0 : bTime;
        if (safeB !== safeA) return safeB - safeA;

        return (a.IssueNumber ?? '').localeCompare(b.IssueNumber ?? '');
    });
}

/** Maps a typed simple `IssueWidgetRow` into a display-ready `IssueWidgetItemViewModel`. */
export function MapIssueRowToWidgetItem(
    row: IssueWidgetRow,
    isResolvedStatus: boolean,
    now: Date = new Date(),
): IssueWidgetItemViewModel {
    const issueNumber = row.IssueNumber?.trim() || 'ISSUE';
    const title = row.Title?.trim() || 'Untitled Issue';
    const statusName = row.Status?.trim() || 'Reported';
    const issueTypeName = row.IssueType?.trim() || 'Issue';
    const appScope = row.AppScope?.trim() || 'Global';
    const severity: IssueSeverity = row.Severity || 'Medium';
    const priority: IssuePriority = row.Priority || 'Medium';
    const isResolved = Boolean(isResolvedStatus || row.ResolvedAt);
    const ageLabel = FormatRelativeAge(row.__mj_CreatedAt, now);

    return {
        ID: row.ID,
        IssueNumber: issueNumber,
        Title: title,
        DescriptionExcerpt: StripMarkdownExcerpt(row.Description),
        Severity: severity,
        Priority: priority,
        StatusID: row.StatusID,
        StatusName: statusName,
        IssueTypeName: issueTypeName,
        AppScope: appScope,
        SeverityTone: ResolveSeverityTone(severity),
        PriorityTone: ResolveSeverityTone(priority),
        StatusTone: ResolveStatusTone(statusName, isResolved),
        IconName: ResolveSeverityIcon(severity),
        AgeLabel: ageLabel,
        MetaLine: `${issueNumber} · ${issueTypeName} · ${appScope} · ${ageLabel}`,
        CompactMetaLine: `${issueNumber} · ${statusName} · ${ageLabel}`,
        IsResolved: isResolved,
        IsCritical: severity === 'Critical',
        IsHigh: severity === 'High',
    };
}

/**
 * Loads `IsTerminal` and `IsResolved` status ID sets via `IssueEngineBase.Instance.Config(...)`
 * using the supplied provider and user without bulk-caching unbounded transactional entities.
 */
export async function LoadIssueStatusSets(
    provider: IMetadataProvider | undefined,
    contextUser: UserInfo | undefined,
): Promise<{ terminalIds: Set<string>; resolvedIds: Set<string> }> {
    const terminalIds = new Set<string>();
    const resolvedIds = new Set<string>();
    try {
        await IssueEngineBase.Instance.Config(false, contextUser, provider);
        for (const status of IssueEngineBase.Instance.IssueStatuses) {
            if (status.IsTerminal) {
                terminalIds.add(status.ID.trim().toLowerCase());
            }
            if (status.IsResolved) {
                resolvedIds.add(status.ID.trim().toLowerCase());
            }
        }
    } catch {
        // Fallback to ClosedAt / ResolvedAt column checks when status metadata is unavailable in stripped tests.
    }
    return { terminalIds, resolvedIds };
}

/** Builds a safe SQL predicate excluding terminal status IDs when loaded from `IssueEngineBase`. */
export function BuildNonTerminalStatusFilter(terminalIds: ReadonlySet<string>): string {
    const rawIds: string[] = [];
    for (const status of IssueEngineBase.Instance.IssueStatuses) {
        if (status.IsTerminal || terminalIds.has(status.ID.trim().toLowerCase())) {
            rawIds.push(`'${EscapeSQLString(status.ID)}'`);
        }
    }
    if (rawIds.length === 0) {
        return 'ClosedAt IS NULL';
    }
    return `ClosedAt IS NULL AND StatusID NOT IN (${rawIds.join(', ')})`;
}

/**
 * Resolves upward `onOpenRecord` navigation through `WidgetHostProps` first, falling back to
 * `DashboardViewer` `RequestOpenEntityRecord` or `NavigationService.OpenEntityRecord`.
 */
export function DispatchWidgetOpenRecord(
    hostProps: IssuesWidgetHostProps | null,
    part: Pick<BaseDashboardPart, 'Panel' | 'NavigationRequested' | 'RequestOpenEntityRecord'>,
    navigationService: NavigationService | null,
    request: IssuesWidgetOpenRecordRequest,
): void | Promise<void> {
    if (hostProps?.onOpenRecord) {
        return hostProps.onOpenRecord(request);
    }
    const rawPk = Array.isArray(request.primaryKey)
        ? request.primaryKey[0]?.value
        : (request.primaryKey as Readonly<Record<string, string | number>>)['ID'];
    if (rawPk == null) {
        return;
    }
    const recordId = String(rawPk);
    if (part.Panel && part.NavigationRequested.observers.length > 0) {
        part.RequestOpenEntityRecord(request.entityName, recordId, 'view');
        return;
    }
    if (navigationService) {
        navigationService.OpenEntityRecord(request.entityName, CompositeKey.FromID(recordId));
    }
}
