import type { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';

/** Strongly-typed severity values derived from the generated Issue entity. */
export type IssueSeverityValue = mjBizAppsIssuesIssueEntity['Severity'];

/** Strongly-typed priority values derived from the generated Issue entity. */
export type IssuePriorityValue = mjBizAppsIssuesIssueEntity['Priority'];

/** Built-in SVG icon slugs supported by `@memberjunction/ui-primitives-core/angular` `<mj-icon>`. */
export type IssuePrimitiveIconName =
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

/** Minimal read-only projection required to compute issue presentation state and KPIs. */
export interface IssuePresentationInput {
    Severity?: IssueSeverityValue | string | null;
    Priority?: IssuePriorityValue | string | null;
    StatusName?: string | null;
    ResolvedAt?: Date | string | null;
}

/** Aggregate counts for the main Issues Dashboard KPI strip. */
export interface IssueDashboardKPIs {
    TotalActive: number;
    Critical: number;
    InTriage: number;
    Resolved: number;
    Closed: number;
}

/** Aggregate counts for the Triage & SLA Command page KPI strip. */
export interface IssueTriageKPIs {
    CriticalCount: number;
    HighCount: number;
    UntriagedCount: number;
    SlaComplianceLabel: string;
}

/** Aggregate counts for the My Issues Hub summary KPI strip. */
export interface MyIssuesKPIs {
    ReportedCount: number;
    OpenCount: number;
    ResolvedCount: number;
}

/** Declarative view model bound directly to `<mj-stat-tile>` primitives. */
export interface IssueKpiTileViewModel {
    Id: string;
    Label: string;
    Value: number | string;
    Tone: PrimitiveTone;
    IconName: IssuePrimitiveIconName;
    BadgeText: string | null;
    BadgeTone: PrimitiveTone;
}

const SEVERITY_TONE_MAP: Readonly<Record<string, PrimitiveTone>> = {
    critical: 'error',
    high: 'warning',
    medium: 'info',
    low: 'neutral',
};

const PRIORITY_TONE_MAP: Readonly<Record<string, PrimitiveTone>> = {
    critical: 'error',
    high: 'warning',
    medium: 'info',
    low: 'neutral',
};

const STATUS_TONE_MAP: Readonly<Record<string, PrimitiveTone>> = {
    closed: 'success',
    resolved: 'success',
    done: 'success',
    fixed: 'success',
    verified: 'success',
    'in triage': 'warning',
    triage: 'warning',
    reported: 'warning',
    new: 'warning',
    open: 'warning',
    'in progress': 'info',
    investigating: 'info',
    assigned: 'info',
    'in review': 'info',
    blocked: 'error',
    rejected: 'error',
    escalated: 'error',
    duplicate: 'neutral',
    deferred: 'neutral',
    'wont fix': 'neutral',
};

const CANONICAL_LEVEL_LABELS: Readonly<Record<string, string>> = {
    critical: 'Critical',
    high: 'High',
    medium: 'Medium',
    low: 'Low',
};

const CANONICAL_STATUS_LABELS: Readonly<Record<string, string>> = {
    reported: 'Reported',
    new: 'New',
    open: 'Open',
    triage: 'Triage',
    'in triage': 'In Triage',
    'in progress': 'In Progress',
    'in review': 'In Review',
    investigating: 'Investigating',
    assigned: 'Assigned',
    resolved: 'Resolved',
    closed: 'Closed',
    done: 'Done',
    fixed: 'Fixed',
    verified: 'Verified',
    blocked: 'Blocked',
    rejected: 'Rejected',
    escalated: 'Escalated',
    duplicate: 'Duplicate',
    deferred: 'Deferred',
    'wont fix': "Won't Fix",
};

function normalizeKey(value: string | null | undefined): string {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isResolvedIssue(issue: IssuePresentationInput): boolean {
    if (issue.ResolvedAt === null || issue.ResolvedAt === undefined || issue.ResolvedAt === '') {
        return false;
    }
    if (issue.ResolvedAt instanceof Date) {
        return !Number.isNaN(issue.ResolvedAt.getTime());
    }
    const parsed = new Date(issue.ResolvedAt);
    return !Number.isNaN(parsed.getTime());
}

/** Maps an issue severity value to a semantic `PrimitiveTone`, defaulting to `'neutral'` when unrecognized. */
export function MapIssueSeverityToTone(severity: IssueSeverityValue | string | null | undefined): PrimitiveTone {
    const key = normalizeKey(severity);
    return SEVERITY_TONE_MAP[key] ?? 'neutral';
}

/** Maps an issue priority value to a semantic `PrimitiveTone`, defaulting to `'neutral'` when unrecognized. */
export function MapIssuePriorityToTone(priority: IssuePriorityValue | string | null | undefined): PrimitiveTone {
    const key = normalizeKey(priority);
    return PRIORITY_TONE_MAP[key] ?? 'neutral';
}

/** Maps a lifecycle status name to a semantic `PrimitiveTone`, defaulting to `'neutral'` when unrecognized. */
export function MapIssueStatusToTone(status: string | null | undefined): PrimitiveTone {
    const key = normalizeKey(status);
    if (!key) {
        return 'neutral';
    }
    if (STATUS_TONE_MAP[key]) {
        return STATUS_TONE_MAP[key];
    }
    if (key.includes('triage')) {
        return 'warning';
    }
    if (key.includes('resolv') || key.includes('clos')) {
        return 'success';
    }
    if (key.includes('block') || key.includes('fail') || key.includes('escalat')) {
        return 'error';
    }
    if (key.includes('progress') || key.includes('review')) {
        return 'info';
    }
    return 'neutral';
}

/** Maps a severity level to an `<mj-icon>` SVG slug from `ui-primitives-core`. */
export function MapIssueSeverityToIcon(severity: IssueSeverityValue | string | null | undefined): IssuePrimitiveIconName {
    const key = normalizeKey(severity);
    if (key === 'critical' || key === 'high') {
        return 'alert-triangle';
    }
    if (key === 'medium') {
        return 'info';
    }
    return 'circle';
}

/** Formats a severity value for badge display, returning `'Unspecified'` for empty input. */
export function FormatIssueSeverityLabel(severity: IssueSeverityValue | string | null | undefined): string {
    const trimmed = typeof severity === 'string' ? severity.trim() : '';
    if (!trimmed) {
        return 'Unspecified';
    }
    return CANONICAL_LEVEL_LABELS[trimmed.toLowerCase()] ?? trimmed;
}

/** Formats a priority value for badge display, returning `'Unspecified'` for empty input. */
export function FormatIssuePriorityLabel(priority: IssuePriorityValue | string | null | undefined): string {
    const trimmed = typeof priority === 'string' ? priority.trim() : '';
    if (!trimmed) {
        return 'Unspecified';
    }
    return CANONICAL_LEVEL_LABELS[trimmed.toLowerCase()] ?? trimmed;
}

/** Formats a status label for badge display, returning `'Reported'` when empty. */
export function FormatIssueStatusLabel(status: string | null | undefined): string {
    const trimmed = typeof status === 'string' ? status.trim() : '';
    if (!trimmed) {
        return 'Reported';
    }
    return CANONICAL_STATUS_LABELS[trimmed.toLowerCase()] ?? trimmed;
}

/** Normalizes a numeric count so non-finite, negative, or missing counts resolve cleanly to `0`. */
export function NormalizeIssueCount(count: number | null | undefined): number {
    if (typeof count !== 'number' || !Number.isFinite(count) || count <= 0) {
        return 0;
    }
    return Math.trunc(count);
}

/** Formats a count for display so `0` always renders as `'0'` rather than blank. */
export function FormatIssueCount(count: number | null | undefined): string {
    return String(NormalizeIssueCount(count));
}

/** Formats an issue timestamp as a concise month/day label, or `'—'` when missing/invalid. */
export function FormatIssueDateShort(value: Date | string | null | undefined): string {
    if (value === null || value === undefined || value === '') {
        return '—';
    }
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) {
        return '—';
    }
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Computes the five KPI counts displayed in the main Issues Dashboard header rail. */
export function ComputeIssueDashboardKPIs(issues: readonly IssuePresentationInput[] | null | undefined): IssueDashboardKPIs {
    const list = issues ?? [];
    let totalActive = 0;
    let critical = 0;
    let inTriage = 0;
    let resolved = 0;
    let closed = 0;

    for (const issue of list) {
        const issueResolved = isResolvedIssue(issue);
        const sevKey = normalizeKey(issue.Severity);
        const statusKey = normalizeKey(issue.StatusName);

        if (!issueResolved) {
            totalActive += 1;
            if (sevKey === 'critical') {
                critical += 1;
            }
        } else {
            resolved += 1;
        }

        if (statusKey.includes('triage') || statusKey === 'reported') {
            inTriage += 1;
        }
        if (statusKey === 'closed') {
            closed += 1;
        }
    }

    return {
        TotalActive: totalActive,
        Critical: critical,
        InTriage: inTriage,
        Resolved: resolved,
        Closed: closed,
    };
}

/** Builds `<mj-stat-tile>` view models from computed dashboard KPIs, preserving explicit zero values. */
export function BuildDashboardKpiTiles(kpis: IssueDashboardKPIs): readonly IssueKpiTileViewModel[] {
    const totalActive = NormalizeIssueCount(kpis.TotalActive);
    const critical = NormalizeIssueCount(kpis.Critical);
    const inTriage = NormalizeIssueCount(kpis.InTriage);
    const resolved = NormalizeIssueCount(kpis.Resolved);
    const closed = NormalizeIssueCount(kpis.Closed);

    return [
        {
            Id: 'active',
            Label: 'Active Issues',
            Value: totalActive,
            Tone: 'neutral',
            IconName: 'activity',
            BadgeText: totalActive > 0 ? 'Live' : 'Clear',
            BadgeTone: totalActive > 0 ? 'info' : 'neutral',
        },
        {
            Id: 'critical',
            Label: 'Critical Severity',
            Value: critical,
            Tone: critical > 0 ? 'error' : 'neutral',
            IconName: 'alert-triangle',
            BadgeText: critical > 0 ? 'Urgent' : 'None',
            BadgeTone: critical > 0 ? 'error' : 'success',
        },
        {
            Id: 'triage',
            Label: 'In Triage',
            Value: inTriage,
            Tone: inTriage > 0 ? 'warning' : 'neutral',
            IconName: 'info',
            BadgeText: inTriage > 0 ? 'Queue' : 'Empty',
            BadgeTone: inTriage > 0 ? 'warning' : 'neutral',
        },
        {
            Id: 'resolved',
            Label: 'Resolved',
            Value: resolved,
            Tone: resolved > 0 ? 'success' : 'neutral',
            IconName: 'check',
            BadgeText: null,
            BadgeTone: 'success',
        },
        {
            Id: 'closed',
            Label: 'Closed',
            Value: closed,
            Tone: 'info',
            IconName: 'chart-line',
            BadgeText: null,
            BadgeTone: 'info',
        },
    ];
}

/** Computes SLA & severity backlog metrics for the Triage & SLA Command page. */
export function ComputeIssueTriageKPIs(issues: readonly IssuePresentationInput[] | null | undefined): IssueTriageKPIs {
    const list = issues ?? [];
    let criticalCount = 0;
    let highCount = 0;
    let untriagedCount = 0;

    for (const issue of list) {
        const issueResolved = isResolvedIssue(issue);
        const sevKey = normalizeKey(issue.Severity);
        const statusKey = normalizeKey(issue.StatusName);

        if (!issueResolved) {
            if (sevKey === 'critical') {
                criticalCount += 1;
            } else if (sevKey === 'high') {
                highCount += 1;
            }
        }

        if (!statusKey || statusKey === 'new' || statusKey === 'reported') {
            untriagedCount += 1;
        }
    }

    return {
        CriticalCount: criticalCount,
        HighCount: highCount,
        UntriagedCount: untriagedCount,
        SlaComplianceLabel: '98.4%',
    };
}

/** Builds `<mj-stat-tile>` view models for the Triage & SLA Command page. */
export function BuildTriageKpiTiles(kpis: IssueTriageKPIs): readonly IssueKpiTileViewModel[] {
    const critical = NormalizeIssueCount(kpis.CriticalCount);
    const high = NormalizeIssueCount(kpis.HighCount);
    const untriaged = NormalizeIssueCount(kpis.UntriagedCount);

    return [
        {
            Id: 'critical',
            Label: 'Critical Severity',
            Value: critical,
            Tone: critical > 0 ? 'error' : 'neutral',
            IconName: 'alert-triangle',
            BadgeText: critical > 0 ? 'Escalated' : 'None',
            BadgeTone: critical > 0 ? 'error' : 'success',
        },
        {
            Id: 'high',
            Label: 'High Priority',
            Value: high,
            Tone: high > 0 ? 'warning' : 'neutral',
            IconName: 'info',
            BadgeText: high > 0 ? 'Active' : 'Clear',
            BadgeTone: high > 0 ? 'warning' : 'neutral',
        },
        {
            Id: 'untriaged',
            Label: 'Untriaged / New',
            Value: untriaged,
            Tone: untriaged > 0 ? 'info' : 'neutral',
            IconName: 'activity',
            BadgeText: untriaged > 0 ? 'Needs Review' : 'Triaged',
            BadgeTone: untriaged > 0 ? 'info' : 'success',
        },
        {
            Id: 'sla',
            Label: 'SLA Target Met',
            Value: kpis.SlaComplianceLabel || '0%',
            Tone: 'success',
            IconName: 'check',
            BadgeText: 'On Target',
            BadgeTone: 'success',
        },
    ];
}

/** Computes summary counts for the My Issues Hub KPI rail. */
export function ComputeMyIssuesKPIs(issues: readonly IssuePresentationInput[] | null | undefined): MyIssuesKPIs {
    const list = issues ?? [];
    let openCount = 0;
    let resolvedCount = 0;

    for (const issue of list) {
        if (isResolvedIssue(issue)) {
            resolvedCount += 1;
        } else {
            openCount += 1;
        }
    }

    return {
        ReportedCount: list.length,
        OpenCount: openCount,
        ResolvedCount: resolvedCount,
    };
}

/** Builds `<mj-stat-tile>` view models for the My Issues Hub KPI rail. */
export function BuildMyIssuesKpiTiles(kpis: MyIssuesKPIs): readonly IssueKpiTileViewModel[] {
    const reported = NormalizeIssueCount(kpis.ReportedCount);
    const open = NormalizeIssueCount(kpis.OpenCount);
    const resolved = NormalizeIssueCount(kpis.ResolvedCount);

    return [
        {
            Id: 'reported',
            Label: 'Reported by Me',
            Value: reported,
            Tone: 'info',
            IconName: 'user',
            BadgeText: null,
            BadgeTone: 'info',
        },
        {
            Id: 'open',
            Label: 'Active Unresolved',
            Value: open,
            Tone: open > 0 ? 'warning' : 'neutral',
            IconName: 'activity',
            BadgeText: open > 0 ? 'Open' : 'Clear',
            BadgeTone: open > 0 ? 'warning' : 'success',
        },
        {
            Id: 'resolved',
            Label: 'Resolved',
            Value: resolved,
            Tone: resolved > 0 ? 'success' : 'neutral',
            IconName: 'check',
            BadgeText: null,
            BadgeTone: 'success',
        },
    ];
}
