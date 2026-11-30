import type { PrimitiveTone } from '@memberjunction/ui-primitives-core';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';

/**
 * Maps an issue severity level to a semantic UI primitive tone.
 */
export function GetSeverityTone(severity: IssueCardItem['Severity']): PrimitiveTone {
    switch (severity) {
        case 'Critical':
            return 'error';
        case 'High':
            return 'warning';
        case 'Medium':
            return 'info';
        default:
            return 'neutral';
    }
}

/**
 * Maps an issue severity level to a built-in `mj-icon` slug.
 */
export function GetSeverityIcon(severity: IssueCardItem['Severity']): string {
    switch (severity) {
        case 'Critical':
        case 'High':
            return 'alert-triangle';
        case 'Medium':
            return 'info';
        default:
            return 'circle';
    }
}
