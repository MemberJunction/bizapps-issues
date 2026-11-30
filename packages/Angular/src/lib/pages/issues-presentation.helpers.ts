import type { BUILTIN_TONES } from '@memberjunction/ui-primitives-core';
import type { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import type { IssueSimpleRow } from '../shared/issue-query-types';

/** Built-in semantic tone union from `@memberjunction/ui-primitives-core`. */
export type IssueBadgeTone = (typeof BUILTIN_TONES)[number];

/** Built-in SVG icon names supported by `@memberjunction/ui-primitives-core` `<mj-icon>`. */
export type IssuePrimitiveIconName = 'alert-triangle' | 'info' | 'check' | 'activity' | 'circle';

/** Open axis input preserving autocomplete for generated entity literals while accepting arbitrary raw strings. */
export type IssueAxisInput<T extends string> = T | (string & Record<never, never>) | null | undefined;

export type IssueSeverityValue = mjBizAppsIssuesIssueEntity['Severity'];
export type IssuePriorityValue = mjBizAppsIssuesIssueEntity['Priority'];

/** Minimal row shape accepted by KPI calculation helpers (compatible with `IssueSimpleRow` and `IssueCardItem`). */
export type IssueMetricRow = Pick<IssueSimpleRow, 'Severity' | 'ResolvedAt'> & {
  Status?: string | null;
  StatusName?: string | null;
};

export interface IssueDashboardKPIs {
  TotalActive: number;
  Critical: number;
  InTriage: number;
  Resolved: number;
  Closed: number;
}

export interface IssueTriageKPIs {
  Critical: number;
  High: number;
  Untriaged: number;
}

export interface MyIssuesCounts {
  Reported: number;
  Open: number;
}

const STATUS_TONE_MAP: Readonly<Record<string, IssueBadgeTone>> = {
  new: 'warning',
  reported: 'warning',
  triaged: 'info',
  'in progress': 'info',
  'waiting on reporter': 'warning',
  'fix staged': 'info',
  resolved: 'success',
  closed: 'neutral',
  "won't fix": 'neutral',
};

const LEVEL_TONE_MAP: Readonly<Record<string, IssueBadgeTone>> = {
  critical: 'error',
  high: 'warning',
  medium: 'info',
  low: 'neutral',
};

const CANONICAL_STATUS_LABELS: Readonly<Record<string, string>> = {
  new: 'New',
  reported: 'Reported',
  triaged: 'Triaged',
  'in progress': 'In Progress',
  'waiting on reporter': 'Waiting on Reporter',
  'fix staged': 'Fix Staged',
  resolved: 'Resolved',
  closed: 'Closed',
  "won't fix": "Won't Fix",
};

const CANONICAL_LEVEL_LABELS: Readonly<Record<string, string>> = {
  critical: 'Critical',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
};

function normalizeKey(raw: string | null | undefined): string {
  return (raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function collapseWhitespace(raw: string | null | undefined): string {
  return (raw ?? '').trim().replace(/\s+/g, ' ');
}

function resolveRowStatus(row: IssueMetricRow): string {
  return normalizeKey(row.Status ?? row.StatusName);
}

/**
 * Maps an issue lifecycle status name to a semantic `@memberjunction/ui-primitives-core` badge tone.
 * Blank or unrecognized values fall back to `'neutral'`.
 */
export function MapStatusToTone(status: string | null | undefined): IssueBadgeTone {
  const key = normalizeKey(status);
  if (!key) {
    return 'neutral';
  }
  return Object.prototype.hasOwnProperty.call(STATUS_TONE_MAP, key) ? STATUS_TONE_MAP[key] : 'neutral';
}

/**
 * Maps an issue severity value to a semantic `@memberjunction/ui-primitives-core` badge tone.
 * Blank or unrecognized values fall back to `'neutral'`.
 */
export function MapSeverityToTone(severity: IssueAxisInput<IssueSeverityValue>): IssueBadgeTone {
  const key = normalizeKey(severity);
  if (!key) {
    return 'neutral';
  }
  return Object.prototype.hasOwnProperty.call(LEVEL_TONE_MAP, key) ? LEVEL_TONE_MAP[key] : 'neutral';
}

/**
 * Maps an issue priority value to a semantic `@memberjunction/ui-primitives-core` badge tone.
 * Blank or unrecognized values fall back to `'neutral'`.
 */
export function MapPriorityToTone(priority: IssueAxisInput<IssuePriorityValue>): IssueBadgeTone {
  const key = normalizeKey(priority);
  if (!key) {
    return 'neutral';
  }
  return Object.prototype.hasOwnProperty.call(LEVEL_TONE_MAP, key) ? LEVEL_TONE_MAP[key] : 'neutral';
}

/**
 * Maps an issue severity value to a built-in `<mj-icon>` SVG glyph name.
 */
export function MapSeverityToIcon(severity: IssueAxisInput<IssueSeverityValue>): IssuePrimitiveIconName {
  const key = normalizeKey(severity);
  if (key === 'critical' || key === 'high') {
    return 'alert-triangle';
  }
  if (key === 'medium') {
    return 'info';
  }
  return 'circle';
}

/**
 * Formats an issue status label with canonical casing and trimmed whitespace, falling back when blank.
 */
export function FormatStatusLabel(status: string | null | undefined, fallback = 'Reported'): string {
  const collapsed = collapseWhitespace(status);
  if (!collapsed) {
    return fallback;
  }
  const key = collapsed.toLowerCase();
  return Object.prototype.hasOwnProperty.call(CANONICAL_STATUS_LABELS, key)
    ? CANONICAL_STATUS_LABELS[key]
    : collapsed;
}

/**
 * Formats an issue severity label with canonical casing and trimmed whitespace, falling back when blank.
 */
export function FormatSeverityLabel(
  severity: IssueAxisInput<IssueSeverityValue>,
  fallback = 'Medium',
): string {
  const collapsed = collapseWhitespace(severity);
  if (!collapsed) {
    return fallback;
  }
  const key = collapsed.toLowerCase();
  return Object.prototype.hasOwnProperty.call(CANONICAL_LEVEL_LABELS, key)
    ? CANONICAL_LEVEL_LABELS[key]
    : collapsed;
}

/**
 * Formats an issue priority label with canonical casing and trimmed whitespace, falling back when blank.
 */
export function FormatPriorityLabel(
  priority: IssueAxisInput<IssuePriorityValue>,
  fallback = 'Medium',
): string {
  const collapsed = collapseWhitespace(priority);
  if (!collapsed) {
    return fallback;
  }
  const key = collapsed.toLowerCase();
  return Object.prototype.hasOwnProperty.call(CANONICAL_LEVEL_LABELS, key)
    ? CANONICAL_LEVEL_LABELS[key]
    : collapsed;
}

/**
 * Formats a human-readable count label with singular/plural inflection.
 */
export function FormatIssueCountLabel(count: number, singular: string, plural = `${singular}s`): string {
  const safeCount = Number.isFinite(count) && count >= 0 ? Math.trunc(count) : 0;
  return `${safeCount} ${safeCount === 1 ? singular : plural}`;
}

/**
 * Formats a short UTC month/day label (e.g. `Jun 15`) or `'—'` when missing or invalid.
 */
export function FormatShortDateLabel(value: Date | string | null | undefined): string {
  if (value === null || value === undefined || value === '') {
    return '—';
  }
  const parsed = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return '—';
  }
  return parsed.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
}

/**
 * Formats secondary metadata for compact issue list rows (`Scope · Reporter · Date`).
 */
export function FormatIssueRowMeta(
  scope: string | null | undefined,
  reporterEmail: string | null | undefined,
  createdAt: Date | string | null | undefined,
): string {
  const safeScope = collapseWhitespace(scope) || 'Global';
  const safeReporter = collapseWhitespace(reporterEmail) || 'Internal';
  const dateLabel = FormatShortDateLabel(createdAt);
  return `${safeScope} · ${safeReporter} · ${dateLabel}`;
}

/**
 * Computes executive KPI counts across simple `RunView` or mapped issue rows for `IssuesDashboardPageComponent`.
 */
export function ComputeIssueDashboardKPIs(rows: readonly IssueMetricRow[]): IssueDashboardKPIs {
  const kpis: IssueDashboardKPIs = {
    TotalActive: 0,
    Critical: 0,
    InTriage: 0,
    Resolved: 0,
    Closed: 0,
  };

  for (const row of rows) {
    const isResolved = Boolean(row.ResolvedAt);
    const severityKey = normalizeKey(row.Severity);
    const statusKey = resolveRowStatus(row);

    if (isResolved) {
      kpis.Resolved += 1;
    } else {
      kpis.TotalActive += 1;
      if (severityKey === 'critical') {
        kpis.Critical += 1;
      }
      if (statusKey.includes('triage') || statusKey === 'reported' || statusKey === 'new') {
        kpis.InTriage += 1;
      }
    }

    if (statusKey === 'closed') {
      kpis.Closed += 1;
    }
  }

  return kpis;
}

/**
 * Computes triage queue KPI counts across simple `RunView` or mapped issue rows for `IssueTriagePageComponent`.
 */
export function ComputeIssueTriageKPIs(rows: readonly IssueMetricRow[]): IssueTriageKPIs {
  const kpis: IssueTriageKPIs = {
    Critical: 0,
    High: 0,
    Untriaged: 0,
  };

  for (const row of rows) {
    const isResolved = Boolean(row.ResolvedAt);
    if (isResolved) {
      continue;
    }
    const severityKey = normalizeKey(row.Severity);
    const statusKey = resolveRowStatus(row);

    if (severityKey === 'critical') {
      kpis.Critical += 1;
    } else if (severityKey === 'high') {
      kpis.High += 1;
    }

    if (!statusKey || statusKey === 'new' || statusKey === 'reported') {
      kpis.Untriaged += 1;
    }
  }

  return kpis;
}

/**
 * Computes reported and unresolved counts for `MyIssuesPageComponent`.
 */
export function ComputeMyIssuesCounts(rows: readonly Pick<IssueMetricRow, 'ResolvedAt'>[]): MyIssuesCounts {
  let open = 0;
  for (const row of rows) {
    if (!row.ResolvedAt) {
      open += 1;
    }
  }
  return {
    Reported: rows.length,
    Open: open,
  };
}
