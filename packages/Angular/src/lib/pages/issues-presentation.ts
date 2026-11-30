import { UUIDsEqual } from '@memberjunction/global';
import type { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';

/**
 * Semantic badge/tile tone values supported by `@memberjunction/ui-primitives-core/angular`.
 */
export type IssueBadgeTone = Extract<PrimitiveTone, 'neutral' | 'success' | 'warning' | 'error' | 'info'>;

/**
 * Strongly typed severity union derived from the generated Issue entity.
 */
export type IssueSeverityValue = NonNullable<mjBizAppsIssuesIssueEntity['Severity']>;

/**
 * Strongly typed priority union derived from the generated Issue entity.
 */
export type IssuePriorityValue = NonNullable<mjBizAppsIssuesIssueEntity['Priority']>;

/**
 * Minimal row shape accepted by pure presentation and KPI helpers.
 * Compatible with both `IssueSimpleRow` (`ResultType: 'simple'` RunView rows) and `IssueCardItem`.
 */
export interface IssuePresentationRow {
    ID?: string | null;
    Severity?: IssueSeverityValue | string | null;
    Priority?: IssuePriorityValue | string | null;
    Status?: string | null;
    StatusName?: string | null;
    ResolvedAt?: Date | string | null;
    ClosedAt?: Date | string | null;
    AssigneeRecordID?: string | null;
    HasAssignee?: number | boolean | null;
    ReporterEmail?: string | null;
}

/**
 * Current viewer identity identifiers used to compute `AssignedToMe` KPI counts.
 */
export interface IssueViewerIdentity {
    PersonID?: string | null;
    UserID?: string | null;
}

/**
 * Aggregated issue KPI metrics computed deterministically from `RunView` rows.
 */
export interface IssueKPICounts {
    Total: number;
    Open: number;
    Unassigned: number;
    AssignedToMe: number;
    Resolved: number;
    Closed: number;
    Critical: number;
    High: number;
    InTriage: number;
    Untriaged: number;
}

const STATUS_KEY_ALIASES: Readonly<Record<string, { Label: string; Tone: IssueBadgeTone }>> = {
    new: { Label: 'New', Tone: 'warning' },
    reported: { Label: 'Reported', Tone: 'warning' },
    triaged: { Label: 'Triaged', Tone: 'info' },
    'in progress': { Label: 'In Progress', Tone: 'info' },
    in_progress: { Label: 'In Progress', Tone: 'info' },
    'in-progress': { Label: 'In Progress', Tone: 'info' },
    'waiting on reporter': { Label: 'Waiting on Reporter', Tone: 'warning' },
    waiting_on_reporter: { Label: 'Waiting on Reporter', Tone: 'warning' },
    'waiting-on-reporter': { Label: 'Waiting on Reporter', Tone: 'warning' },
    resolved: { Label: 'Resolved', Tone: 'success' },
    closed: { Label: 'Closed', Tone: 'neutral' },
    "won't fix": { Label: "Won't Fix", Tone: 'neutral' },
    'wont fix': { Label: "Won't Fix", Tone: 'neutral' },
    wont_fix: { Label: "Won't Fix", Tone: 'neutral' },
    'wont-fix': { Label: "Won't Fix", Tone: 'neutral' },
};

const LEVEL_TO_TONE: Readonly<Record<string, IssueBadgeTone>> = {
    critical: 'error',
    high: 'warning',
    medium: 'info',
    low: 'neutral',
};

function normalizeKey(value: string | null | undefined): string {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function isClosedStatusKey(key: string): boolean {
    return key === 'closed' || key === "won't fix" || key === 'wont fix' || key === 'wont_fix' || key === 'wont-fix';
}

function hasRowAssignee(row: IssuePresentationRow): boolean {
    if (typeof row.AssigneeRecordID === 'string' && row.AssigneeRecordID.trim().length > 0) {
        return true;
    }
    return row.HasAssignee === 1 || row.HasAssignee === true;
}

function isNonEmptyId(value: string | null | undefined): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}

function isRowAssignedToViewer(
    row: IssuePresentationRow,
    viewer: IssueViewerIdentity | null | undefined,
): boolean {
    if (!viewer || !isNonEmptyId(row.AssigneeRecordID)) {
        return false;
    }
    return (
        (isNonEmptyId(viewer.PersonID) && UUIDsEqual(row.AssigneeRecordID, viewer.PersonID)) ||
        (isNonEmptyId(viewer.UserID) && UUIDsEqual(row.AssigneeRecordID, viewer.UserID))
    );
}

/**
 * Maps an issue lifecycle status name or code to a semantic `@memberjunction/ui-primitives-core` badge tone.
 * Unrecognized, null, or blank statuses fall back to `'neutral'`.
 */
export function MapIssueStatusToTone(status: string | null | undefined): IssueBadgeTone {
    const key = normalizeKey(status);
    if (!key) {
        return 'neutral';
    }
    return STATUS_KEY_ALIASES[key]?.Tone ?? 'neutral';
}

/**
 * Maps an issue lifecycle status code or name to its human-readable display label.
 * Null or blank inputs fall back to `'Reported'`.
 */
export function MapIssueStatusLabel(status: string | null | undefined): string {
    const trimmed = typeof status === 'string' ? status.trim() : '';
    if (!trimmed) {
        return 'Reported';
    }
    const key = trimmed.toLowerCase();
    return STATUS_KEY_ALIASES[key]?.Label ?? trimmed;
}

/**
 * Maps an issue `Severity` value to a semantic `@memberjunction/ui-primitives-core` badge tone.
 * Unrecognized, null, or blank severities fall back to `'neutral'`.
 */
export function MapIssueSeverityToTone(
    severity: IssueSeverityValue | string | null | undefined,
): IssueBadgeTone {
    const key = normalizeKey(severity);
    return LEVEL_TO_TONE[key] ?? 'neutral';
}

/**
 * Maps an issue `Priority` value to a semantic `@memberjunction/ui-primitives-core` badge tone.
 * Unrecognized, null, or blank priorities fall back to `'neutral'`.
 */
export function MapIssuePriorityToTone(
    priority: IssuePriorityValue | string | null | undefined,
): IssueBadgeTone {
    const key = normalizeKey(priority);
    return LEVEL_TO_TONE[key] ?? 'neutral';
}

interface IssueRowLifecycle {
    StatusKey: string;
    IsClosed: boolean;
    IsResolved: boolean;
    IsOpen: boolean;
}

function classifyIssueRow(row: IssuePresentationRow): IssueRowLifecycle {
    const statusKey = normalizeKey(row.Status ?? row.StatusName);
    const isClosed = Boolean(row.ClosedAt) || isClosedStatusKey(statusKey);
    const isResolved = Boolean(row.ResolvedAt) || statusKey === 'resolved';
    return {
        StatusKey: statusKey,
        IsClosed: isClosed,
        IsResolved: isResolved,
        IsOpen: !isResolved && !isClosed,
    };
}

/**
 * Returns `true` when an issue row is neither resolved nor in a terminal closed status
 * (`Resolved`, `Closed`, `Won't Fix`), matching `ComputeIssueKPIs().Open` semantics.
 */
export function IsIssueRowOpen(row: IssuePresentationRow): boolean {
    return classifyIssueRow(row).IsOpen;
}

/**
 * Computes deterministic issue KPI counts (`Open`, `Unassigned`, `AssignedToMe`, `Resolved`, etc.)
 * from `RunView` simple rows or card items.
 */
export function ComputeIssueKPIs(
    rows: readonly IssuePresentationRow[],
    viewer?: IssueViewerIdentity | null,
): IssueKPICounts {
    const counts: IssueKPICounts = {
        Total: rows.length,
        Open: 0,
        Unassigned: 0,
        AssignedToMe: 0,
        Resolved: 0,
        Closed: 0,
        Critical: 0,
        High: 0,
        InTriage: 0,
        Untriaged: 0,
    };

    for (const row of rows) {
        const { StatusKey: statusKey, IsClosed: isClosed, IsResolved: isResolved, IsOpen: isOpen } =
            classifyIssueRow(row);

        if (isResolved) {
            counts.Resolved++;
        }
        if (isClosed) {
            counts.Closed++;
        }
        if (isOpen) {
            counts.Open++;

            if (!hasRowAssignee(row)) {
                counts.Unassigned++;
            }
            if (isRowAssignedToViewer(row, viewer)) {
                counts.AssignedToMe++;
            }

            const severityKey = normalizeKey(row.Severity);
            if (severityKey === 'critical') {
                counts.Critical++;
            } else if (severityKey === 'high') {
                counts.High++;
            }

            if (statusKey === 'new' || statusKey === 'reported' || statusKey.includes('triage')) {
                counts.InTriage++;
            }
            if (!statusKey || statusKey === 'new' || statusKey === 'reported') {
                counts.Untriaged++;
            }
        }
    }

    return counts;
}
