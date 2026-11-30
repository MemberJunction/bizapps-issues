import type { PrimitiveTone } from '@memberjunction/ui-primitives-core';

/** Maps an issue severity or priority label onto a semantic MJ UI Primitives tone. */
export function MapSeverityToPrimitiveTone(severity: string | null | undefined): PrimitiveTone {
    switch ((severity ?? '').trim().toLowerCase()) {
        case 'critical':
            return 'error';
        case 'high':
            return 'warning';
        case 'medium':
            return 'info';
        case 'low':
        default:
            return 'neutral';
    }
}

/** Maps an issue status name onto a semantic MJ UI Primitives tone, falling back to `neutral` for unknown statuses. */
export function MapStatusToPrimitiveTone(statusName: string | null | undefined): PrimitiveTone {
    switch ((statusName ?? '').trim().toLowerCase()) {
        case 'resolved':
        case 'closed':
            return 'success';
        case 'in progress':
        case 'fix staged':
        case 'triaged':
            return 'info';
        case 'waiting on reporter':
        case 'blocked':
            return 'warning';
        case 'new':
        case 'reported':
        case "won't fix":
        case 'cancelled':
        default:
            return 'neutral';
    }
}

/** Maps an issue severity label onto a built-in `@memberjunction/ui-primitives-core` SVG icon slug. */
export function MapSeverityToPrimitiveIcon(severity: string | null | undefined): string {
    switch ((severity ?? '').trim().toLowerCase()) {
        case 'critical':
        case 'high':
            return 'alert-triangle';
        case 'low':
            return 'circle';
        case 'medium':
        default:
            return 'info';
    }
}

/** Formats an issue date into a concise localized month/day string. */
export function FormatIssueShortDate(date: Date | string | null | undefined): string {
    if (!date) {
        return '—';
    }
    const parsed = new Date(date);
    if (Number.isNaN(parsed.getTime())) {
        return '—';
    }
    return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
