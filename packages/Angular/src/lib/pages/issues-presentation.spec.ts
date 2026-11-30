import { describe, expect, it } from 'vitest';
import {
    BuildDashboardKpiTiles,
    BuildMyIssuesKpiTiles,
    BuildTriageKpiTiles,
    ComputeIssueDashboardKPIs,
    ComputeIssueTriageKPIs,
    ComputeMyIssuesKPIs,
    FormatIssueCount,
    FormatIssueDateShort,
    FormatIssuePriorityLabel,
    FormatIssueSeverityLabel,
    FormatIssueStatusLabel,
    MapIssuePriorityToTone,
    MapIssueSeverityToIcon,
    MapIssueSeverityToTone,
    MapIssueStatusToTone,
    NormalizeIssueCount,
    type IssuePresentationInput,
} from './issues-presentation';

describe('issues-presentation helpers', () => {
    describe('MapIssueSeverityToTone', () => {
        it('maps canonical severity levels to semantic primitive tones', () => {
            expect(MapIssueSeverityToTone('Critical')).toBe('error');
            expect(MapIssueSeverityToTone('High')).toBe('warning');
            expect(MapIssueSeverityToTone('Medium')).toBe('info');
            expect(MapIssueSeverityToTone('Low')).toBe('neutral');
        });

        it('normalizes casing and surrounding whitespace', () => {
            expect(MapIssueSeverityToTone('  critical ')).toBe('error');
            expect(MapIssueSeverityToTone('HIGH')).toBe('warning');
            expect(MapIssueSeverityToTone(' medium')).toBe('info');
            expect(MapIssueSeverityToTone('LOW  ')).toBe('neutral');
        });

        it('falls back to neutral for unrecognized or empty severities', () => {
            expect(MapIssueSeverityToTone('Urgent')).toBe('neutral');
            expect(MapIssueSeverityToTone('')).toBe('neutral');
            expect(MapIssueSeverityToTone('   ')).toBe('neutral');
            expect(MapIssueSeverityToTone(null)).toBe('neutral');
            expect(MapIssueSeverityToTone(undefined)).toBe('neutral');
        });
    });

    describe('MapIssuePriorityToTone', () => {
        it('maps priority levels to semantic tones with neutral fallback', () => {
            expect(MapIssuePriorityToTone('Critical')).toBe('error');
            expect(MapIssuePriorityToTone('High')).toBe('warning');
            expect(MapIssuePriorityToTone('Medium')).toBe('info');
            expect(MapIssuePriorityToTone('Low')).toBe('neutral');
            expect(MapIssuePriorityToTone('Unknown')).toBe('neutral');
            expect(MapIssuePriorityToTone('')).toBe('neutral');
            expect(MapIssuePriorityToTone(null)).toBe('neutral');
            expect(MapIssuePriorityToTone(undefined)).toBe('neutral');
        });
    });

    describe('MapIssueStatusToTone', () => {
        it('maps known lifecycle statuses to semantic tones', () => {
            expect(MapIssueStatusToTone('Reported')).toBe('warning');
            expect(MapIssueStatusToTone('In Triage')).toBe('warning');
            expect(MapIssueStatusToTone('Triage')).toBe('warning');
            expect(MapIssueStatusToTone('New')).toBe('warning');
            expect(MapIssueStatusToTone('Open')).toBe('warning');
            expect(MapIssueStatusToTone('In Progress')).toBe('info');
            expect(MapIssueStatusToTone('Investigating')).toBe('info');
            expect(MapIssueStatusToTone('Assigned')).toBe('info');
            expect(MapIssueStatusToTone('In Review')).toBe('info');
            expect(MapIssueStatusToTone('Resolved')).toBe('success');
            expect(MapIssueStatusToTone('Closed')).toBe('success');
            expect(MapIssueStatusToTone('Done')).toBe('success');
            expect(MapIssueStatusToTone('Fixed')).toBe('success');
            expect(MapIssueStatusToTone('Verified')).toBe('success');
            expect(MapIssueStatusToTone('Blocked')).toBe('error');
            expect(MapIssueStatusToTone('Rejected')).toBe('error');
            expect(MapIssueStatusToTone('Escalated')).toBe('error');
            expect(MapIssueStatusToTone('Duplicate')).toBe('neutral');
            expect(MapIssueStatusToTone('Deferred')).toBe('neutral');
            expect(MapIssueStatusToTone('Wont Fix')).toBe('neutral');
        });

        it('matches substring patterns and falls back to neutral for unrecognized statuses', () => {
            expect(MapIssueStatusToTone('Needs Triage Review')).toBe('warning');
            expect(MapIssueStatusToTone('Auto-Resolved')).toBe('success');
            expect(MapIssueStatusToTone('Closed Duplicate')).toBe('success');
            expect(MapIssueStatusToTone('Escalated to Eng')).toBe('error');
            expect(MapIssueStatusToTone('Peer Review')).toBe('info');
            expect(MapIssueStatusToTone('Awaiting Vendor')).toBe('neutral');
            expect(MapIssueStatusToTone('')).toBe('neutral');
            expect(MapIssueStatusToTone(null)).toBe('neutral');
            expect(MapIssueStatusToTone(undefined)).toBe('neutral');
        });
    });

    describe('MapIssueSeverityToIcon', () => {
        it('maps severity levels to built-in ui-primitives-core SVG icon names', () => {
            expect(MapIssueSeverityToIcon('Critical')).toBe('alert-triangle');
            expect(MapIssueSeverityToIcon('High')).toBe('alert-triangle');
            expect(MapIssueSeverityToIcon('Medium')).toBe('info');
            expect(MapIssueSeverityToIcon('Low')).toBe('circle');
            expect(MapIssueSeverityToIcon('Other')).toBe('circle');
            expect(MapIssueSeverityToIcon(null)).toBe('circle');
        });
    });

    describe('Display label formatting', () => {
        it('formats severity, priority, and status labels cleanly', () => {
            expect(FormatIssueSeverityLabel('critical')).toBe('Critical');
            expect(FormatIssueSeverityLabel('  CustomSev  ')).toBe('CustomSev');
            expect(FormatIssueSeverityLabel('')).toBe('Unspecified');
            expect(FormatIssueSeverityLabel('   ')).toBe('Unspecified');
            expect(FormatIssueSeverityLabel(null)).toBe('Unspecified');
            expect(FormatIssueSeverityLabel(undefined)).toBe('Unspecified');

            expect(FormatIssuePriorityLabel('high')).toBe('High');
            expect(FormatIssuePriorityLabel('P0')).toBe('P0');
            expect(FormatIssuePriorityLabel('')).toBe('Unspecified');
            expect(FormatIssuePriorityLabel(undefined)).toBe('Unspecified');

            expect(FormatIssueStatusLabel('in triage')).toBe('In Triage');
            expect(FormatIssueStatusLabel('wont fix')).toBe("Won't Fix");
            expect(FormatIssueStatusLabel('Vendor Hold')).toBe('Vendor Hold');
            expect(FormatIssueStatusLabel('  ')).toBe('Reported');
            expect(FormatIssueStatusLabel(null)).toBe('Reported');
        });

        it('formats dates and returns em-dash for missing or invalid dates', () => {
            expect(FormatIssueDateShort(null)).toBe('—');
            expect(FormatIssueDateShort(undefined)).toBe('—');
            expect(FormatIssueDateShort('')).toBe('—');
            expect(FormatIssueDateShort('not-a-date')).toBe('—');
            expect(FormatIssueDateShort(new Date(Number.NaN))).toBe('—');
            const formatted = FormatIssueDateShort(new Date('2026-11-15T12:00:00Z'));
            expect(formatted).toContain('Nov');
        });
    });

    describe('Zero-count rendering regression & count normalization', () => {
        it('renders zero counts as "0" rather than blank or undefined', () => {
            expect(NormalizeIssueCount(0)).toBe(0);
            expect(NormalizeIssueCount(-3)).toBe(0);
            expect(NormalizeIssueCount(Number.NaN)).toBe(0);
            expect(NormalizeIssueCount(Number.POSITIVE_INFINITY)).toBe(0);
            expect(NormalizeIssueCount(null)).toBe(0);
            expect(NormalizeIssueCount(undefined)).toBe(0);
            expect(NormalizeIssueCount(4.9)).toBe(4);

            expect(FormatIssueCount(0)).toBe('0');
            expect(FormatIssueCount(-1)).toBe('0');
            expect(FormatIssueCount(null)).toBe('0');
            expect(FormatIssueCount(undefined)).toBe('0');
            expect(FormatIssueCount(12)).toBe('12');
        });

        it('keeps numeric 0 in all tile view models when KPIs are zero', () => {
            const emptyDashboard = ComputeIssueDashboardKPIs([]);
            const dashboardTiles = BuildDashboardKpiTiles(emptyDashboard);
            expect(dashboardTiles).toHaveLength(5);
            for (const tile of dashboardTiles) {
                expect(tile.Value).toBe(0);
            }
            expect(dashboardTiles[0].BadgeText).toBe('Clear');
            expect(dashboardTiles[1].BadgeText).toBe('None');
            expect(dashboardTiles[2].BadgeText).toBe('Empty');

            const emptyTriage = ComputeIssueTriageKPIs([]);
            const triageTiles = BuildTriageKpiTiles(emptyTriage);
            expect(triageTiles).toHaveLength(4);
            expect(triageTiles[0].Value).toBe(0);
            expect(triageTiles[1].Value).toBe(0);
            expect(triageTiles[2].Value).toBe(0);
            expect(triageTiles[3].Value).toBe('98.4%');

            const emptyMy = ComputeMyIssuesKPIs([]);
            const myTiles = BuildMyIssuesKpiTiles(emptyMy);
            expect(myTiles).toHaveLength(3);
            for (const tile of myTiles) {
                expect(tile.Value).toBe(0);
            }
        });
    });

    describe('KPI aggregation across empty, single, and mixed-status sets', () => {
        it('returns zeros for empty or nullish issue collections', () => {
            expect(ComputeIssueDashboardKPIs([])).toEqual({
                TotalActive: 0,
                Critical: 0,
                InTriage: 0,
                Resolved: 0,
                Closed: 0,
            });
            expect(ComputeIssueDashboardKPIs(null)).toEqual({
                TotalActive: 0,
                Critical: 0,
                InTriage: 0,
                Resolved: 0,
                Closed: 0,
            });
            expect(ComputeIssueTriageKPIs(undefined)).toEqual({
                CriticalCount: 0,
                HighCount: 0,
                UntriagedCount: 0,
                SlaComplianceLabel: '98.4%',
            });
            expect(ComputeMyIssuesKPIs(null)).toEqual({
                ReportedCount: 0,
                OpenCount: 0,
                ResolvedCount: 0,
            });
        });

        it('computes single-issue dashboard and triage KPIs accurately', () => {
            const single: IssuePresentationInput[] = [
                { Severity: 'Critical', Priority: 'Critical', StatusName: 'Reported', ResolvedAt: null },
            ];

            const dashKpis = ComputeIssueDashboardKPIs(single);
            expect(dashKpis).toEqual({
                TotalActive: 1,
                Critical: 1,
                InTriage: 1,
                Resolved: 0,
                Closed: 0,
            });
            const dashTiles = BuildDashboardKpiTiles(dashKpis);
            expect(dashTiles[0].Value).toBe(1);
            expect(dashTiles[1].Tone).toBe('error');
            expect(dashTiles[1].BadgeText).toBe('Urgent');
            expect(dashTiles[2].Tone).toBe('warning');

            const triageKpis = ComputeIssueTriageKPIs(single);
            expect(triageKpis).toEqual({
                CriticalCount: 1,
                HighCount: 0,
                UntriagedCount: 1,
                SlaComplianceLabel: '98.4%',
            });
            const triageTiles = BuildTriageKpiTiles(triageKpis);
            expect(triageTiles[0].Tone).toBe('error');
            expect(triageTiles[2].Tone).toBe('info');
        });

        it('computes mixed-status counts and excludes resolved issues from active/critical/high counters', () => {
            const resolvedAt = new Date('2026-11-20T10:00:00Z');
            const mixed: IssuePresentationInput[] = [
                { Severity: 'Critical', Priority: 'Critical', StatusName: 'In Triage', ResolvedAt: null },
                { Severity: 'Critical', Priority: 'High', StatusName: 'Closed', ResolvedAt: resolvedAt },
                { Severity: 'High', Priority: 'High', StatusName: 'New', ResolvedAt: null },
                { Severity: 'Medium', Priority: 'Medium', StatusName: 'Reported', ResolvedAt: '' },
                { Severity: 'Low', Priority: 'Low', StatusName: 'Resolved', ResolvedAt: '2026-11-21T08:00:00Z' },
                { Severity: 'Unknown', Priority: 'Low', StatusName: 'UnrecognizedStatus', ResolvedAt: 'invalid-date' },
            ];

            expect(ComputeIssueDashboardKPIs(mixed)).toEqual({
                TotalActive: 4,
                Critical: 1,
                InTriage: 2,
                Resolved: 2,
                Closed: 1,
            });

            expect(ComputeIssueTriageKPIs(mixed)).toEqual({
                CriticalCount: 1,
                HighCount: 1,
                UntriagedCount: 2,
                SlaComplianceLabel: '98.4%',
            });

            const myKpis = ComputeMyIssuesKPIs(mixed);
            expect(myKpis).toEqual({
                ReportedCount: 6,
                OpenCount: 4,
                ResolvedCount: 2,
            });
            const myTiles = BuildMyIssuesKpiTiles(myKpis);
            expect(myTiles[0].Value).toBe(6);
            expect(myTiles[1].Value).toBe(4);
            expect(myTiles[1].Tone).toBe('warning');
            expect(myTiles[2].Value).toBe(2);
            expect(myTiles[2].Tone).toBe('success');
        });
    });
});
