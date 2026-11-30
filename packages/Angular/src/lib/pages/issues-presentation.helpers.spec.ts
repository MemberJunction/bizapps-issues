import { describe, expect, it } from 'vitest';
import {
  ComputeIssueDashboardKPIs,
  ComputeIssueTriageKPIs,
  ComputeMyIssuesCounts,
  FormatIssueCountLabel,
  FormatIssueRowMeta,
  FormatPriorityLabel,
  FormatSeverityLabel,
  FormatShortDateLabel,
  FormatStatusLabel,
  MapPriorityToTone,
  MapSeverityToIcon,
  MapSeverityToTone,
  MapStatusToTone,
  type IssueMetricRow,
} from './issues-presentation.helpers';

describe('issues-presentation.helpers', () => {
  describe('MapStatusToTone', () => {
    it('maps standard lifecycle statuses to semantic tones', () => {
      expect(MapStatusToTone('New')).toBe('warning');
      expect(MapStatusToTone('Reported')).toBe('warning');
      expect(MapStatusToTone('Triaged')).toBe('info');
      expect(MapStatusToTone('In Progress')).toBe('info');
      expect(MapStatusToTone('Waiting on Reporter')).toBe('warning');
      expect(MapStatusToTone('Fix Staged')).toBe('info');
      expect(MapStatusToTone('Resolved')).toBe('success');
      expect(MapStatusToTone('Closed')).toBe('neutral');
      expect(MapStatusToTone("Won't Fix")).toBe('neutral');
    });

    it('normalizes whitespace and casing', () => {
      expect(MapStatusToTone('  in   progress  ')).toBe('info');
      expect(MapStatusToTone('RESOLVED')).toBe('success');
      expect(MapStatusToTone('  new ')).toBe('warning');
    });

    it('falls back to neutral for blank, nullish, and unrecognized statuses', () => {
      expect(MapStatusToTone('')).toBe('neutral');
      expect(MapStatusToTone('   ')).toBe('neutral');
      expect(MapStatusToTone(null)).toBe('neutral');
      expect(MapStatusToTone(undefined)).toBe('neutral');
      expect(MapStatusToTone('Deferred to Next Quarter')).toBe('neutral');
    });
  });

  describe('MapSeverityToTone & MapPriorityToTone', () => {
    it('maps severity levels to semantic tones', () => {
      expect(MapSeverityToTone('Critical')).toBe('error');
      expect(MapSeverityToTone('High')).toBe('warning');
      expect(MapSeverityToTone('Medium')).toBe('info');
      expect(MapSeverityToTone('Low')).toBe('neutral');
    });

    it('maps priority levels to semantic tones with case normalization', () => {
      expect(MapPriorityToTone('critical')).toBe('error');
      expect(MapPriorityToTone('  HIGH ')).toBe('warning');
      expect(MapPriorityToTone('Medium')).toBe('info');
      expect(MapPriorityToTone('low')).toBe('neutral');
    });

    it('falls back to neutral for blank, nullish, and unrecognized values', () => {
      expect(MapSeverityToTone('')).toBe('neutral');
      expect(MapSeverityToTone('   ')).toBe('neutral');
      expect(MapSeverityToTone(null)).toBe('neutral');
      expect(MapSeverityToTone(undefined)).toBe('neutral');
      expect(MapSeverityToTone('Blocker')).toBe('neutral');

      expect(MapPriorityToTone('')).toBe('neutral');
      expect(MapPriorityToTone(null)).toBe('neutral');
      expect(MapPriorityToTone(undefined)).toBe('neutral');
      expect(MapPriorityToTone('P0')).toBe('neutral');
    });
  });

  describe('MapSeverityToIcon', () => {
    it('maps severities to built-in mj-icon glyphs', () => {
      expect(MapSeverityToIcon('Critical')).toBe('alert-triangle');
      expect(MapSeverityToIcon('High')).toBe('alert-triangle');
      expect(MapSeverityToIcon('Medium')).toBe('info');
      expect(MapSeverityToIcon('Low')).toBe('circle');
      expect(MapSeverityToIcon('')).toBe('circle');
      expect(MapSeverityToIcon(null)).toBe('circle');
    });
  });

  describe('label formatting helpers', () => {
    it('formats status, severity, and priority labels canonically and handles fallbacks', () => {
      expect(FormatStatusLabel('  in   progress ')).toBe('In Progress');
      expect(FormatStatusLabel("won't fix")).toBe("Won't Fix");
      expect(FormatStatusLabel('Custom Queue')).toBe('Custom Queue');
      expect(FormatStatusLabel('')).toBe('Reported');
      expect(FormatStatusLabel(null, 'Unassigned')).toBe('Unassigned');

      expect(FormatSeverityLabel('critical')).toBe('Critical');
      expect(FormatSeverityLabel('  ')).toBe('Medium');
      expect(FormatSeverityLabel(undefined, 'Unknown')).toBe('Unknown');

      expect(FormatPriorityLabel('  high ')).toBe('High');
      expect(FormatPriorityLabel('')).toBe('Medium');
    });

    it('formats pluralized counts, UTC short dates, and row metadata lines', () => {
      expect(FormatIssueCountLabel(0, 'issue')).toBe('0 issues');
      expect(FormatIssueCountLabel(1, 'issue')).toBe('1 issue');
      expect(FormatIssueCountLabel(12, 'issue')).toBe('12 issues');
      expect(FormatIssueCountLabel(-3, 'match', 'matches')).toBe('0 matches');
      expect(FormatIssueCountLabel(Number.NaN, 'item')).toBe('0 items');

      expect(FormatShortDateLabel('2026-06-15T00:00:00.000Z')).toBe('Jun 15');
      expect(FormatShortDateLabel(new Date('2026-11-02T12:00:00.000Z'))).toBe('Nov 2');
      expect(FormatShortDateLabel(null)).toBe('—');
      expect(FormatShortDateLabel('')).toBe('—');
      expect(FormatShortDateLabel('not-a-date')).toBe('—');

      expect(FormatIssueRowMeta('  Cold-Chain ', 'qa@icf.org', '2026-06-15T00:00:00.000Z')).toBe(
        'Cold-Chain · qa@icf.org · Jun 15',
      );
      expect(FormatIssueRowMeta('', null, null)).toBe('Global · Internal · —');
    });
  });

  describe('KPI computation helpers', () => {
    it('returns zeroed KPIs for empty row sets', () => {
      expect(ComputeIssueDashboardKPIs([])).toEqual({
        TotalActive: 0,
        Critical: 0,
        InTriage: 0,
        Resolved: 0,
        Closed: 0,
      });
      expect(ComputeIssueTriageKPIs([])).toEqual({
        Critical: 0,
        High: 0,
        Untriaged: 0,
      });
      expect(ComputeMyIssuesCounts([])).toEqual({
        Reported: 0,
        Open: 0,
      });
    });

    it('handles single-row active critical untriaged input', () => {
      const single: IssueMetricRow[] = [
        { Severity: 'Critical', Status: 'New', ResolvedAt: null },
      ];
      expect(ComputeIssueDashboardKPIs(single)).toEqual({
        TotalActive: 1,
        Critical: 1,
        InTriage: 1,
        Resolved: 0,
        Closed: 0,
      });
      expect(ComputeIssueTriageKPIs(single)).toEqual({
        Critical: 1,
        High: 0,
        Untriaged: 1,
      });
      expect(ComputeMyIssuesCounts(single)).toEqual({
        Reported: 1,
        Open: 1,
      });
    });

    it('computes accurate counts across mixed-status, resolved, closed, and boundary rows', () => {
      const rows: IssueMetricRow[] = [
        { Severity: 'Critical', Status: 'New', ResolvedAt: null },
        { Severity: 'Critical', Status: 'Triaged', ResolvedAt: null },
        { Severity: 'High', Status: 'Reported', ResolvedAt: null },
        { Severity: 'High', Status: null, StatusName: '', ResolvedAt: null },
        { Severity: 'Medium', Status: 'In Progress', ResolvedAt: null },
        { Severity: 'Critical', Status: 'Resolved', ResolvedAt: '2026-06-10T10:00:00.000Z' },
        { Severity: 'Low', Status: 'Closed', ResolvedAt: '2026-06-11T10:00:00.000Z' },
        { Severity: 'Low', Status: 'Closed', ResolvedAt: null },
      ];

      expect(ComputeIssueDashboardKPIs(rows)).toEqual({
        TotalActive: 6,
        Critical: 2,
        InTriage: 3,
        Resolved: 2,
        Closed: 2,
      });

      expect(ComputeIssueTriageKPIs(rows)).toEqual({
        Critical: 2,
        High: 2,
        Untriaged: 3,
      });

      expect(ComputeMyIssuesCounts(rows)).toEqual({
        Reported: 8,
        Open: 6,
      });
    });
  });
});
