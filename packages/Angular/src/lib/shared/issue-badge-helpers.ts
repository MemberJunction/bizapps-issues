import type { PrimitiveTone } from '@memberjunction/ui-primitives-core';

/** Maps an issue severity or priority label onto a semantic MJ UI Primitive tone. */
export function GetSeverityBadgeTone(level: string | null | undefined): PrimitiveTone {
    switch ((level ?? '').trim().toLowerCase()) {
        case 'critical':
            return 'error';
        case 'high':
            return 'warning';
        case 'medium':
            return 'info';
        default:
            return 'neutral';
    }
}

/** Maps an issue workflow status and resolved state onto a semantic MJ UI Primitive tone. */
export function GetStatusBadgeTone(
    statusName: string | null | undefined,
    resolvedAt?: Date | null,
): PrimitiveTone {
    if (resolvedAt) {
        return 'success';
    }
    const normalized = (statusName ?? '').trim().toLowerCase();
    if (normalized === 'resolved' || normalized === 'closed' || normalized === 'done') {
        return 'success';
    }
    if (normalized.includes('triage') || normalized.includes('block') || normalized.includes('escalat')) {
        return 'warning';
    }
    if (normalized) {
        return 'info';
    }
    return 'neutral';
}

/** Maps an issue severity level onto a built-in MJ UI Primitive icon slug. */
export function GetSeverityIconName(severity: string | null | undefined): string {
    switch ((severity ?? '').trim().toLowerCase()) {
        case 'critical':
        case 'high':
            return 'alert-triangle';
        case 'medium':
            return 'activity';
        default:
            return 'info';
    }
}

/** Formats an issue timestamp for compact row metadata display. */
export function FormatIssueDate(dateValue: Date | string | null | undefined): string {
    if (!dateValue) {
        return '—';
    }
    const parsed = new Date(dateValue);
    if (Number.isNaN(parsed.getTime())) {
        return '—';
    }
    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
