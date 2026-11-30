import { describe, expect, it } from 'vitest';
import {
    BuildHeroStatTiles,
    BuildOverviewCards,
    BuildOverviewSummaryRows,
    ComputeOverviewLifecycleState,
    FormatHeroLifecycleStatus,
    FormatIssueCountMetric,
    FormatIssueShortDate,
    FormatIssueShortId,
    FormatOverviewStatusState,
    HERO_STAT_FIELD_ORDER,
    MapPriorityBadgePresentation,
    MapSeverityBadgePresentation,
    MapStatusBadgePresentation,
    OVERVIEW_CARD_ORDER,
    OVERVIEW_SUMMARY_ROW_ORDER,
    ResolveHeroHeaderMetadata,
    type IssueOverviewRecordInput,
} from './issue-overview-presentation';

describe('issue-overview-presentation helpers', () => {
    describe('badge variant & tone mapping', () => {
        it('maps every known Severity value to its semantic tone and subtle variant', () => {
            expect(MapSeverityBadgePresentation('Critical')).toEqual({ Tone: 'error', Variant: 'subtle' });
            expect(MapSeverityBadgePresentation('High')).toEqual({ Tone: 'warning', Variant: 'subtle' });
            expect(MapSeverityBadgePresentation('Medium')).toEqual({ Tone: 'info', Variant: 'subtle' });
            expect(MapSeverityBadgePresentation('Low')).toEqual({ Tone: 'neutral', Variant: 'subtle' });
            expect(MapSeverityBadgePresentation('  critical  ')).toEqual({ Tone: 'error', Variant: 'subtle' });
        });

        it('maps every known Priority value to its semantic tone and outline variant', () => {
            expect(MapPriorityBadgePresentation('Critical')).toEqual({ Tone: 'error', Variant: 'outline' });
            expect(MapPriorityBadgePresentation('High')).toEqual({ Tone: 'warning', Variant: 'outline' });
            expect(MapPriorityBadgePresentation('Medium')).toEqual({ Tone: 'info', Variant: 'outline' });
            expect(MapPriorityBadgePresentation('Low')).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapPriorityBadgePresentation('  HIGH ')).toEqual({ Tone: 'warning', Variant: 'outline' });
        });

        it('maps every known workflow status and hero lifecycle label to its tone and variant', () => {
            expect(MapStatusBadgePresentation('New')).toEqual({ Tone: 'warning', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Reported')).toEqual({ Tone: 'warning', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Waiting on Reporter')).toEqual({ Tone: 'warning', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Open')).toEqual({ Tone: 'warning', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Triaged')).toEqual({ Tone: 'info', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Active Triage')).toEqual({ Tone: 'info', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Investigating')).toEqual({ Tone: 'info', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Fix Staged')).toEqual({ Tone: 'info', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('In Progress')).toEqual({ Tone: 'info', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('in_progress')).toEqual({ Tone: 'info', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Resolved')).toEqual({ Tone: 'success', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('Closed')).toEqual({ Tone: 'neutral', Variant: 'subtle' });
            expect(MapStatusBadgePresentation("Won't Fix")).toEqual({ Tone: 'neutral', Variant: 'subtle' });
            expect(MapStatusBadgePresentation('wont_fix')).toEqual({ Tone: 'neutral', Variant: 'subtle' });
        });

        it('falls back to neutral outline for null, undefined, blank, and unknown values', () => {
            expect(MapSeverityBadgePresentation(null)).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapSeverityBadgePresentation(undefined)).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapSeverityBadgePresentation('   ')).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapSeverityBadgePresentation('Blocker')).toEqual({ Tone: 'neutral', Variant: 'outline' });

            expect(MapPriorityBadgePresentation(null)).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapPriorityBadgePresentation(undefined)).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapPriorityBadgePresentation('')).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapPriorityBadgePresentation('P0')).toEqual({ Tone: 'neutral', Variant: 'outline' });

            expect(MapStatusBadgePresentation(null)).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapStatusBadgePresentation(undefined)).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapStatusBadgePresentation('   ')).toEqual({ Tone: 'neutral', Variant: 'outline' });
            expect(MapStatusBadgePresentation('CustomStage')).toEqual({ Tone: 'neutral', Variant: 'outline' });
        });
    });

    describe('metric & stat formatting', () => {
        it('formats valid Date instances and ISO timestamps while preserving empty and invalid placeholders', () => {
            const sample = new Date(2026, 10, 14, 12, 0, 0);
            expect(FormatIssueShortDate(sample)).toBe('Nov 14');
            expect(FormatIssueShortDate('2026-11-14T15:30:00Z')).toMatch(/Nov 1[45]/);

            expect(FormatIssueShortDate(null)).toBe('—');
            expect(FormatIssueShortDate(undefined)).toBe('—');
            expect(FormatIssueShortDate('')).toBe('—');
            expect(FormatIssueShortDate('not-a-date')).toBe('—');
            expect(FormatIssueShortDate(null, 'In Progress')).toBe('In Progress');
            expect(FormatIssueShortDate('invalid', 'In Progress')).toBe('In Progress');
        });

        it('formats count metrics and normalizes negative, null, undefined, and NaN counts to 0', () => {
            expect(FormatIssueCountMetric(0, 'Comments')).toBe('0 Comments');
            expect(FormatIssueCountMetric(5, 'Total')).toBe('5 Total');
            expect(FormatIssueCountMetric(3.8, 'Comments')).toBe('3 Comments');
            expect(FormatIssueCountMetric(-4, 'Comments')).toBe('0 Comments');
            expect(FormatIssueCountMetric(Number.NaN, 'Total')).toBe('0 Total');
            expect(FormatIssueCountMetric(null, 'Comments')).toBe('0 Comments');
            expect(FormatIssueCountMetric(undefined, 'Total')).toBe('0 Total');
        });

        it('formats short IDs and preserves hero and overview lifecycle state defaults', () => {
            expect(FormatIssueShortId('12345678-90ab-cdef-1234-567890abcdef')).toBe('12345678');
            expect(FormatIssueShortId('  ')).toBe('');
            expect(FormatIssueShortId(null)).toBe('');

            expect(FormatHeroLifecycleStatus(null)).toBe('Active Triage');
            expect(FormatHeroLifecycleStatus({ ResolvedAt: new Date('2026-11-28T00:00:00Z') })).toBe('Resolved');
            expect(
                FormatHeroLifecycleStatus({
                    ResolvedAt: new Date('2026-11-28T00:00:00Z'),
                    ClosedAt: new Date('2026-11-29T00:00:00Z'),
                }),
            ).toBe('Closed');

            expect(FormatOverviewStatusState(null)).toBe('Open');
            expect(FormatOverviewStatusState({ ResolvedAt: '2026-11-28T00:00:00Z' })).toBe('Resolved');
            expect(FormatOverviewStatusState({ ClosedAt: '2026-11-29T00:00:00Z' })).toBe('Closed');
        });

        it('preserves pre-migration empty placeholders in hero metadata', () => {
            expect(ResolveHeroHeaderMetadata(null)).toEqual({
                IssueNumber: '',
                Title: 'New Issue',
                Severity: 'Medium',
                Priority: 'Medium',
                AppScope: '',
                ReporterInfo: 'Internal Team',
                StatusLabel: 'Active Triage',
            });
        });

        it('computes SLA lifecycle trajectory bars accurately across reported, triaged, investigating, and resolved states', () => {
            const reported = ComputeOverviewLifecycleState({}, 0);
            expect(reported.LifecycleStageLabel).toBe('Reported');
            expect(reported.Bars.map((b) => [b.Label, b.HeightPercent, b.IsPeak])).toEqual([
                ['Reported', 100, false],
                ['Triaged', 20, false],
                ['Investigate', 15, false],
                ['Fix Stage', 10, false],
                ['Resolved', 10, true],
            ]);

            const triaged = ComputeOverviewLifecycleState({ Severity: 'High' }, 0);
            expect(triaged.LifecycleStageLabel).toBe('Triaged');
            expect(triaged.IsTriaged).toBe(true);
            expect(triaged.IsRootCaused).toBe(false);

            const investigating = ComputeOverviewLifecycleState({ Severity: 'High' }, 2);
            expect(investigating.LifecycleStageLabel).toBe('Investigating');
            expect(investigating.IsRootCaused).toBe(true);
            expect(investigating.IsResolved).toBe(false);

            const resolved = ComputeOverviewLifecycleState({ Severity: 'High', ResolvedAt: '2026-11-29T00:00:00Z' }, 0);
            expect(resolved.LifecycleStageLabel).toBe('Resolved');
            expect(resolved.Bars.every((b) => b.HeightPercent === 100)).toBe(true);
        });
    });

    describe('field order and label regression', () => {
        const sampleRecord: IssueOverviewRecordInput = {
            ID: 'abcdef12-3456-7890-abcd-ef1234567890',
            IssueNumber: 'MJC-42',
            Title: 'Checkout tax rounding discrepancy',
            Severity: 'Critical',
            Priority: 'High',
            AppScope: 'MJC',
            ReporterEmail: 'agent@example.com',
            __mj_CreatedAt: new Date(2026, 10, 10, 12, 0, 0),
            ResolvedAt: null,
            ClosedAt: null,
        };

        it('preserves hero KPI stat tile order, labels, values, and tones', () => {
            const tiles = BuildHeroStatTiles(sampleRecord);
            expect(tiles.map((t) => t.Key)).toEqual([...HERO_STAT_FIELD_ORDER]);
            expect(tiles.map((t) => t.Label)).toEqual(['Severity', 'Priority', 'Lifecycle', 'App Scope']);
            expect(tiles.map((t) => t.Value)).toEqual(['Critical', 'High', 'Active Triage', 'MJC']);
            expect(tiles.map((t) => t.Tone)).toEqual(['error', 'warning', 'info', 'success']);

            const emptyTiles = BuildHeroStatTiles(null);
            expect(emptyTiles.map((t) => t.Value)).toEqual(['Medium', 'Medium', 'Active Triage', 'Global']);
        });

        it('preserves overview summary row order, card assignments, labels, and empty placeholders', () => {
            const rows = BuildOverviewSummaryRows(sampleRecord);
            expect(rows.map((r) => r.Key)).toEqual([...OVERVIEW_SUMMARY_ROW_ORDER]);
            expect(rows).toEqual([
                {
                    Key: 'severityPriority',
                    CardKey: 'impact',
                    Title: 'Severity: Critical',
                    Subtitle: 'Priority: High',
                    BadgeText: 'Active',
                    BadgeTone: 'info',
                    IconName: 'alert-triangle',
                    IconTone: 'error',
                },
                {
                    Key: 'appScope',
                    CardKey: 'impact',
                    Title: 'Application Scope',
                    Subtitle: 'MJC',
                    BadgeText: 'Scope',
                    BadgeTone: 'info',
                    IconName: 'info',
                    IconTone: 'info',
                },
                {
                    Key: 'reporter',
                    CardKey: 'context',
                    Title: 'Reporter: agent@example.com',
                    Subtitle: 'Created: Nov 10',
                    BadgeText: 'Reporter',
                    BadgeTone: 'info',
                    IconName: 'user',
                    IconTone: 'info',
                },
                {
                    Key: 'issueNumber',
                    CardKey: 'context',
                    Title: 'Issue Number: MJC-42',
                    Subtitle: 'ID: abcdef12',
                    BadgeText: 'Record',
                    BadgeTone: 'success',
                    IconName: 'check',
                    IconTone: 'success',
                },
            ]);

            const emptyRows = BuildOverviewSummaryRows(null);
            expect(emptyRows.map((r) => [r.Title, r.Subtitle])).toEqual([
                ['Severity: Medium', 'Priority: Medium'],
                ['Application Scope', 'Global Scope'],
                ['Reporter: Internal User', 'Created: —'],
                ['Issue Number: Pending', 'ID: '],
            ]);
        });

        it('preserves the 4 overview cards, titles, subtitles, and footer metric label order', () => {
            const cards = BuildOverviewCards(sampleRecord, 4);
            expect(cards.map((c) => c.Key)).toEqual([...OVERVIEW_CARD_ORDER]);
            expect(cards.map((c) => [c.Title, c.Subtitle, c.BadgeText])).toEqual([
                ['SLA Status & Lifecycle Trajectory', 'Resolution Pace & Milestone Stages', 'Investigating'],
                ['Impact & Environment Snapshot', 'Defect Scope & Configuration', 'MJC'],
                ['Incident Response & Discussion', 'Discussion Timeline & Notes', '4 Comments'],
                ['Linked Context & Reporter', 'Ownership & Origin Details', 'Origin'],
            ]);

            expect(cards.map((c) => c.FooterMetrics.map((m) => [m.Label, m.Value]))).toEqual([
                [
                    ['Severity', 'Critical'],
                    ['Priority', 'High'],
                    ['Lifecycle', 'Investigating'],
                ],
                [
                    ['Created', 'Nov 10'],
                    ['Resolved Date', 'In Progress'],
                    ['Status', 'Open'],
                ],
                [
                    ['Comments', '4 Total'],
                    ['Reporter', 'agent@example.com'],
                    ['Audit', 'Logged'],
                ],
                [
                    ['Issue #', 'MJC-42'],
                    ['Created', 'Nov 10'],
                    ['State', 'Active'],
                ],
            ]);

            const emptyCards = BuildOverviewCards(null, null);
            expect(emptyCards.map((c) => c.FooterMetrics.map((m) => [m.Label, m.Value]))).toEqual([
                [
                    ['Severity', 'Medium'],
                    ['Priority', 'Medium'],
                    ['Lifecycle', 'Reported'],
                ],
                [
                    ['Created', '—'],
                    ['Resolved Date', 'In Progress'],
                    ['Status', 'Open'],
                ],
                [
                    ['Comments', '0 Total'],
                    ['Reporter', 'Team'],
                    ['Audit', 'Logged'],
                ],
                [
                    ['Issue #', '—'],
                    ['Created', '—'],
                    ['State', 'Active'],
                ],
            ]);
        });
    });
});
