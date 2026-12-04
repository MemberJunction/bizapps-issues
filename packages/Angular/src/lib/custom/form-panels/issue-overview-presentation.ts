import type { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import type { BadgeVariant, PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import {
    MapIssuePriorityToTone,
    MapIssueSeverityToTone,
    MapIssueStatusToTone,
} from '../../pages/issues-presentation';

/**
 * Semantic tone values supported by `@memberjunction/ui-primitives-core/angular`.
 */
export type IssueBadgeTone = Extract<PrimitiveTone, 'neutral' | 'success' | 'warning' | 'error' | 'info'>;

/**
 * Visual badge variants supported by `@memberjunction/ui-primitives-core/angular`.
 */
export type IssueBadgeVariant = Extract<BadgeVariant, 'subtle' | 'solid' | 'outline'>;

/**
 * Computed tone + variant pair for rendering an `<mj-badge>`.
 */
export interface IssueBadgePresentation {
    Tone: IssueBadgeTone;
    Variant: IssueBadgeVariant;
}

/**
 * Strongly typed record input projection accepted by the pure hero-header and overview presentation helpers.
 * Compatible with both `mjBizAppsIssuesIssueEntity` instances and plain test objects.
 */
export interface IssueOverviewRecordInput {
    ID?: string | null;
    IssueNumber?: string | null;
    Title?: string | null;
    Severity?: mjBizAppsIssuesIssueEntity['Severity'] | string | null;
    Priority?: mjBizAppsIssuesIssueEntity['Priority'] | string | null;
    Status?: string | null;
    AppScope?: string | null;
    ReporterEmail?: string | null;
    ResolvedAt?: Date | string | null;
    ClosedAt?: Date | string | null;
    __mj_CreatedAt?: Date | string | null;
}

export type HeroStatKey = 'severity' | 'priority' | 'lifecycle' | 'appScope';

/**
 * Declarative KPI tile descriptor for `IssueHeroHeaderPanel`.
 */
export interface HeroStatTileDefinition {
    Key: HeroStatKey;
    Label: string;
    Value: string;
    Tone: IssueBadgeTone;
    IconName: string;
}

export type OverviewCardKey = 'sla' | 'impact' | 'discussion' | 'context';
export type OverviewSummaryRowKey = 'severityPriority' | 'appScope' | 'reporter' | 'issueNumber';

/**
 * Declarative summary row descriptor for `<mj-row>` items inside `IssueOverviewComponent`.
 */
export interface OverviewSummaryRowDefinition {
    Key: OverviewSummaryRowKey;
    CardKey: 'impact' | 'context';
    Title: string;
    Subtitle: string;
    BadgeText: string;
    BadgeTone: IssueBadgeTone;
    IconName: string;
    IconTone: IssueBadgeTone;
}

/**
 * Declarative footer metric descriptor for `<mj-metric>` items inside `IssueOverviewComponent`.
 */
export interface OverviewFooterMetricDefinition {
    Key: string;
    Label: string;
    Value: string;
    Tone: IssueBadgeTone;
}

/**
 * Declarative card descriptor preserving the 4-card overview order, titles, subtitles, and footer metrics.
 */
export interface OverviewCardDefinition {
    Key: OverviewCardKey;
    Title: string;
    Subtitle: string;
    IconName: string;
    BadgeText: string;
    BadgeTone: IssueBadgeTone;
    FooterMetrics: readonly OverviewFooterMetricDefinition[];
}

export type LifecycleStageKey = 'reported' | 'triaged' | 'investigating' | 'fixStaged' | 'resolved';

/**
 * Single milestone bar descriptor for the SLA trajectory card.
 */
export interface LifecycleTrajectoryBar {
    Key: LifecycleStageKey;
    Label: string;
    HeightPercent: number;
    IsPeak: boolean;
}

/**
 * Computed lifecycle milestone flags and trajectory bars for an Issue overview record.
 */
export interface OverviewLifecycleState {
    IsTriaged: boolean;
    IsRootCaused: boolean;
    IsFixStaged: boolean;
    IsResolved: boolean;
    LifecycleStageLabel: string;
    Bars: readonly LifecycleTrajectoryBar[];
}

/**
 * Pre-migration canonical field order for the expanded hero header KPI strip.
 */
export const HERO_STAT_FIELD_ORDER: readonly HeroStatKey[] = [
    'severity',
    'priority',
    'lifecycle',
    'appScope',
];

/**
 * Pre-migration canonical card order for the Issue Overview grid.
 */
export const OVERVIEW_CARD_ORDER: readonly OverviewCardKey[] = [
    'sla',
    'impact',
    'discussion',
    'context',
];

/**
 * Pre-migration canonical summary row order across Impact and Linked Context cards.
 */
export const OVERVIEW_SUMMARY_ROW_ORDER: readonly OverviewSummaryRowKey[] = [
    'severityPriority',
    'appScope',
    'reporter',
    'issueNumber',
];

const KNOWN_LEVEL_KEYS = new Set(['critical', 'high', 'medium', 'low']);

const OVERVIEW_LIFECYCLE_BADGES: Readonly<Record<string, IssueBadgePresentation>> = {
    'active triage': { Tone: 'info', Variant: 'subtle' },
    open: { Tone: 'warning', Variant: 'subtle' },
    investigating: { Tone: 'info', Variant: 'subtle' },
    'fix staged': { Tone: 'info', Variant: 'subtle' },
};

const KNOWN_STATUS_KEYS = new Set([
    'new',
    'reported',
    'triaged',
    'in progress',
    'in_progress',
    'in-progress',
    'waiting on reporter',
    'waiting_on_reporter',
    'waiting-on-reporter',
    'resolved',
    'closed',
    "won't fix",
    'wont fix',
    'wont_fix',
    'wont-fix',
]);

function normalizeText(value: string | null | undefined): string {
    return typeof value === 'string' ? value.trim() : '';
}

function normalizeCount(count: number | null | undefined): number {
    if (typeof count !== 'number' || !Number.isFinite(count) || count < 0) {
        return 0;
    }
    return Math.floor(count);
}

/**
 * Maps an Issue `Severity` value to its `<mj-badge>` tone and variant.
 * Known severities render with `'subtle'`; null, blank, or unknown values fall back to `neutral` + `outline`.
 */
export function MapSeverityBadgePresentation(
    severity: mjBizAppsIssuesIssueEntity['Severity'] | string | null | undefined,
): IssueBadgePresentation {
    const key = normalizeText(severity).toLowerCase();
    if (!KNOWN_LEVEL_KEYS.has(key)) {
        return { Tone: 'neutral', Variant: 'outline' };
    }
    return { Tone: MapIssueSeverityToTone(key), Variant: 'subtle' };
}

/**
 * Maps an Issue `Priority` value to its `<mj-badge>` tone and variant.
 * Null, blank, or unknown values fall back to `neutral` + `outline`.
 */
export function MapPriorityBadgePresentation(
    priority: mjBizAppsIssuesIssueEntity['Priority'] | string | null | undefined,
): IssueBadgePresentation {
    const key = normalizeText(priority).toLowerCase();
    if (!KNOWN_LEVEL_KEYS.has(key)) {
        return { Tone: 'neutral', Variant: 'outline' };
    }
    return { Tone: MapIssuePriorityToTone(key), Variant: 'outline' };
}

/**
 * Maps an Issue workflow status or lifecycle label to its `<mj-badge>` tone and variant.
 * Null, blank, or unknown values fall back to `neutral` + `outline`.
 */
export function MapStatusBadgePresentation(
    status: string | null | undefined,
): IssueBadgePresentation {
    const key = normalizeText(status).toLowerCase();
    if (!key) {
        return { Tone: 'neutral', Variant: 'outline' };
    }
    const lifecycleMatch = OVERVIEW_LIFECYCLE_BADGES[key];
    if (lifecycleMatch) {
        return lifecycleMatch;
    }
    if (!KNOWN_STATUS_KEYS.has(key)) {
        return { Tone: 'neutral', Variant: 'outline' };
    }
    return { Tone: MapIssueStatusToTone(key), Variant: 'subtle' };
}

/**
 * Formats a date or ISO timestamp using short month + numeric day (`Nov 30`),
 * returning the preserved placeholder (`'—'` by default) when empty or invalid.
 */
export function FormatIssueShortDate(
    value: Date | string | null | undefined,
    emptyPlaceholder = '—',
): string {
    if (value === null || value === undefined || value === '') {
        return emptyPlaceholder;
    }
    const parsed = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return emptyPlaceholder;
    }
    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Formats an integer count with a label suffix, normalizing null/NaN/negative values to `0`.
 */
export function FormatIssueCountMetric(
    count: number | null | undefined,
    suffix: string,
): string {
    return `${normalizeCount(count)} ${suffix}`;
}

/**
 * Formats the leading 8-character identifier preview used in the Linked Context card.
 */
export function FormatIssueShortId(id: string | null | undefined): string {
    const normalized = normalizeText(id);
    return normalized ? normalized.substring(0, 8) : '';
}

/**
 * Resolves the hero header lifecycle label (`'Closed'`, `'Resolved'`, or `'Active Triage'`).
 */
export function FormatHeroLifecycleStatus(record: IssueOverviewRecordInput | null | undefined): string {
    if (record?.ClosedAt) return 'Closed';
    if (record?.ResolvedAt) return 'Resolved';
    return 'Active Triage';
}

/**
 * Resolves the overview card status state label (`'Closed'`, `'Resolved'`, or `'Open'`).
 */
export function FormatOverviewStatusState(record: IssueOverviewRecordInput | null | undefined): string {
    if (record?.ClosedAt) return 'Closed';
    if (record?.ResolvedAt) return 'Resolved';
    return 'Open';
}

/**
 * Resolves the hero header subtitle/title placeholders while preserving pre-migration defaults.
 */
export function ResolveHeroHeaderMetadata(record: IssueOverviewRecordInput | null | undefined): {
    IssueNumber: string;
    Title: string;
    Severity: string;
    Priority: string;
    AppScope: string;
    ReporterInfo: string;
    StatusLabel: string;
} {
    return {
        IssueNumber: normalizeText(record?.IssueNumber),
        Title: normalizeText(record?.Title) || 'New Issue',
        Severity: normalizeText(record?.Severity) || 'Medium',
        Priority: normalizeText(record?.Priority) || 'Medium',
        AppScope: normalizeText(record?.AppScope),
        ReporterInfo: normalizeText(record?.ReporterEmail) || 'Internal Team',
        StatusLabel: FormatHeroLifecycleStatus(record),
    };
}

/**
 * Builds the 4 hero KPI stat-tile definitions in pre-migration field order (`Severity`, `Priority`, `Lifecycle`, `App Scope`).
 */
export function BuildHeroStatTiles(
    record: IssueOverviewRecordInput | null | undefined,
): readonly HeroStatTileDefinition[] {
    const meta = ResolveHeroHeaderMetadata(record);
    const severityTone = MapSeverityBadgePresentation(meta.Severity).Tone;
    const priorityTone = MapPriorityBadgePresentation(meta.Priority).Tone;
    const lifecycleTone = MapStatusBadgePresentation(meta.StatusLabel).Tone;

    return [
        {
            Key: 'severity',
            Label: 'Severity',
            Value: meta.Severity,
            Tone: severityTone,
            IconName: 'alert-triangle',
        },
        {
            Key: 'priority',
            Label: 'Priority',
            Value: meta.Priority,
            Tone: priorityTone,
            IconName: 'arrow-up',
        },
        {
            Key: 'lifecycle',
            Label: 'Lifecycle',
            Value: meta.StatusLabel,
            Tone: lifecycleTone,
            IconName: 'activity',
        },
        {
            Key: 'appScope',
            Label: 'App Scope',
            Value: meta.AppScope || 'Global',
            Tone: 'success',
            IconName: 'check',
        },
    ];
}

/**
 * Computes milestone flags and trajectory bar percentages for the SLA Status card.
 */
export function ComputeOverviewLifecycleState(
    record: IssueOverviewRecordInput | null | undefined,
    commentCount: number | null | undefined,
): OverviewLifecycleState {
    const safeCommentCount = normalizeCount(commentCount);
    const isResolved = Boolean(record?.ResolvedAt);
    const isFixStaged = isResolved;
    const isRootCaused = isFixStaged || safeCommentCount > 0;
    const isTriaged = Boolean(normalizeText(record?.Severity) || normalizeText(record?.Priority));

    let lifecycleStageLabel = 'Reported';
    if (isResolved) {
        lifecycleStageLabel = 'Resolved';
    } else if (isFixStaged) {
        lifecycleStageLabel = 'Fix Staged';
    } else if (isRootCaused) {
        lifecycleStageLabel = 'Investigating';
    } else if (isTriaged) {
        lifecycleStageLabel = 'Triaged';
    }

    return {
        IsTriaged: isTriaged,
        IsRootCaused: isRootCaused,
        IsFixStaged: isFixStaged,
        IsResolved: isResolved,
        LifecycleStageLabel: lifecycleStageLabel,
        Bars: [
            { Key: 'reported', Label: 'Reported', HeightPercent: 100, IsPeak: false },
            { Key: 'triaged', Label: 'Triaged', HeightPercent: isTriaged ? 100 : 20, IsPeak: false },
            { Key: 'investigating', Label: 'Investigate', HeightPercent: isRootCaused ? 100 : 15, IsPeak: false },
            { Key: 'fixStaged', Label: 'Fix Stage', HeightPercent: isFixStaged ? 100 : 10, IsPeak: false },
            { Key: 'resolved', Label: 'Resolved', HeightPercent: isResolved ? 100 : 10, IsPeak: true },
        ],
    };
}

/**
 * Builds the 4 summary `<mj-row>` items across Impact and Linked Context in pre-migration order.
 */
export function BuildOverviewSummaryRows(
    record: IssueOverviewRecordInput | null | undefined,
): readonly OverviewSummaryRowDefinition[] {
    const severity = normalizeText(record?.Severity) || 'Medium';
    const priority = normalizeText(record?.Priority) || 'Medium';
    const appScopeLabel = normalizeText(record?.AppScope) || 'Global Scope';
    const reporterLabel = normalizeText(record?.ReporterEmail) || 'Internal User';
    const issueNumberLabel = normalizeText(record?.IssueNumber) || 'Pending';
    const createdDateLabel = FormatIssueShortDate(record?.__mj_CreatedAt, '—');
    const shortId = FormatIssueShortId(record?.ID);
    const severityTone = MapSeverityBadgePresentation(severity).Tone;

    return [
        {
            Key: 'severityPriority',
            CardKey: 'impact',
            Title: `Severity: ${severity}`,
            Subtitle: `Priority: ${priority}`,
            BadgeText: 'Active',
            BadgeTone: 'info',
            IconName: 'alert-triangle',
            IconTone: severityTone,
        },
        {
            Key: 'appScope',
            CardKey: 'impact',
            Title: 'Application Scope',
            Subtitle: appScopeLabel,
            BadgeText: 'Scope',
            BadgeTone: 'info',
            IconName: 'info',
            IconTone: 'info',
        },
        {
            Key: 'reporter',
            CardKey: 'context',
            Title: `Reporter: ${reporterLabel}`,
            Subtitle: `Created: ${createdDateLabel}`,
            BadgeText: 'Reporter',
            BadgeTone: 'info',
            IconName: 'user',
            IconTone: 'info',
        },
        {
            Key: 'issueNumber',
            CardKey: 'context',
            Title: `Issue Number: ${issueNumberLabel}`,
            Subtitle: `ID: ${shortId}`,
            BadgeText: 'Record',
            BadgeTone: 'success',
            IconName: 'check',
            IconTone: 'success',
        },
    ];
}

/**
 * Builds the 4 overview `<mj-card>` definitions with exact pre-migration titles, subtitles, and footer metrics.
 */
export function BuildOverviewCards(
    record: IssueOverviewRecordInput | null | undefined,
    commentCount: number | null | undefined,
): readonly OverviewCardDefinition[] {
    const severity = normalizeText(record?.Severity) || 'Medium';
    const priority = normalizeText(record?.Priority) || 'Medium';
    const appScopeLabel = normalizeText(record?.AppScope) || 'Global Scope';
    const createdDateLabel = FormatIssueShortDate(record?.__mj_CreatedAt, '—');
    const resolvedDateLabel = FormatIssueShortDate(record?.ResolvedAt, 'In Progress');
    const statusStateLabel = FormatOverviewStatusState(record);
    const reporterFooterLabel = normalizeText(record?.ReporterEmail) || 'Team';
    const issueNumberFooterLabel = normalizeText(record?.IssueNumber) || '—';

    const lifecycle = ComputeOverviewLifecycleState(record, commentCount);
    const severityTone = MapSeverityBadgePresentation(severity).Tone;
    const priorityTone = MapPriorityBadgePresentation(priority).Tone;
    const statusTone = MapStatusBadgePresentation(statusStateLabel).Tone;
    const lifecycleTone = MapStatusBadgePresentation(lifecycle.LifecycleStageLabel).Tone;

    return [
        {
            Key: 'sla',
            Title: 'SLA Status & Lifecycle Trajectory',
            Subtitle: 'Resolution Pace & Milestone Stages',
            IconName: 'chart-line',
            BadgeText: lifecycle.LifecycleStageLabel,
            BadgeTone: lifecycleTone,
            FooterMetrics: [
                { Key: 'severity', Label: 'Severity', Value: severity, Tone: severityTone === 'neutral' ? 'warning' : severityTone },
                { Key: 'priority', Label: 'Priority', Value: priority, Tone: priorityTone },
                { Key: 'lifecycle', Label: 'Lifecycle', Value: lifecycle.LifecycleStageLabel, Tone: 'info' },
            ],
        },
        {
            Key: 'impact',
            Title: 'Impact & Environment Snapshot',
            Subtitle: 'Defect Scope & Configuration',
            IconName: 'info',
            BadgeText: appScopeLabel,
            BadgeTone: 'info',
            FooterMetrics: [
                { Key: 'created', Label: 'Created', Value: createdDateLabel, Tone: 'neutral' },
                { Key: 'resolvedDate', Label: 'Resolved Date', Value: resolvedDateLabel, Tone: 'success' },
                { Key: 'status', Label: 'Status', Value: statusStateLabel, Tone: statusTone },
            ],
        },
        {
            Key: 'discussion',
            Title: 'Incident Response & Discussion',
            Subtitle: 'Discussion Timeline & Notes',
            IconName: 'activity',
            BadgeText: FormatIssueCountMetric(commentCount, 'Comments'),
            BadgeTone: 'info',
            FooterMetrics: [
                { Key: 'comments', Label: 'Comments', Value: FormatIssueCountMetric(commentCount, 'Total'), Tone: 'neutral' },
                { Key: 'reporter', Label: 'Reporter', Value: reporterFooterLabel, Tone: 'neutral' },
                { Key: 'audit', Label: 'Audit', Value: 'Logged', Tone: 'info' },
            ],
        },
        {
            Key: 'context',
            Title: 'Linked Context & Reporter',
            Subtitle: 'Ownership & Origin Details',
            IconName: 'user',
            BadgeText: 'Origin',
            BadgeTone: 'neutral',
            FooterMetrics: [
                { Key: 'issueNumber', Label: 'Issue #', Value: issueNumberFooterLabel, Tone: 'info' },
                { Key: 'created', Label: 'Created', Value: createdDateLabel, Tone: 'neutral' },
                { Key: 'state', Label: 'State', Value: 'Active', Tone: 'success' },
            ],
        },
    ];
}
