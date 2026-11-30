import { describe, expect, it } from 'vitest';
import {
    ComputeIssueKPIs,
    IsIssueRowOpen,
    MapIssuePriorityToTone,
    MapIssueSeverityToTone,
    MapIssueStatusLabel,
    MapIssueStatusToTone,
    type IssuePresentationRow,
} from './issues-presentation';

describe('issues-presentation helpers', () => {
    describe('MapIssueStatusToTone', () => {
        it('maps every known issue status name and code to its semantic tone', () => {
            expect(MapIssueStatusToTone('New')).toBe('warning');
            expect(MapIssueStatusToTone('Reported')).toBe('warning');
            expect(MapIssueStatusToTone('Waiting on Reporter')).toBe('warning');
            expect(MapIssueStatusToTone('waiting_on_reporter')).toBe('warning');
            expect(MapIssueStatusToTone('Triaged')).toBe('info');
            expect(MapIssueStatusToTone('In Progress')).toBe('info');
            expect(MapIssueStatusToTone('in_progress')).toBe('info');
            expect(MapIssueStatusToTone('Resolved')).toBe('success');
            expect(MapIssueStatusToTone('Closed')).toBe('neutral');
            expect(MapIssueStatusToTone("Won't Fix")).toBe('neutral');
            expect(MapIssueStatusToTone('wont_fix')).toBe('neutral');
        });

        it('is case- and whitespace-insensitive and falls back to neutral for unrecognized values', () => {
            expect(MapIssueStatusToTone('  resolved  ')).toBe('success');
            expect(MapIssueStatusToTone('IN_PROGRESS')).toBe('info');
            expect(MapIssueStatusToTone('UnknownStatus')).toBe('neutral');
            expect(MapIssueStatusToTone('')).toBe('neutral');
            expect(MapIssueStatusToTone('   ')).toBe('neutral');
            expect(MapIssueStatusToTone(null)).toBe('neutral');
            expect(MapIssueStatusToTone(undefined)).toBe('neutral');
        });
    });

    describe('MapIssuePriorityToTone and MapIssueSeverityToTone', () => {
        it('maps every known priority level to its semantic tone', () => {
            expect(MapIssuePriorityToTone('Critical')).toBe('error');
            expect(MapIssuePriorityToTone('High')).toBe('warning');
            expect(MapIssuePriorityToTone('Medium')).toBe('info');
            expect(MapIssuePriorityToTone('Low')).toBe('neutral');
        });

        it('maps every known severity level to its semantic tone', () => {
            expect(MapIssueSeverityToTone('Critical')).toBe('error');
            expect(MapIssueSeverityToTone('High')).toBe('warning');
            expect(MapIssueSeverityToTone('Medium')).toBe('info');
            expect(MapIssueSeverityToTone('Low')).toBe('neutral');
        });

        it('falls back to neutral for unrecognized, null, or blank priorities and severities', () => {
            expect(MapIssuePriorityToTone('Urgent')).toBe('neutral');
            expect(MapIssuePriorityToTone('')).toBe('neutral');
            expect(MapIssuePriorityToTone(null)).toBe('neutral');
            expect(MapIssuePriorityToTone(undefined)).toBe('neutral');

            expect(MapIssueSeverityToTone('Blocker')).toBe('neutral');
            expect(MapIssueSeverityToTone('   ')).toBe('neutral');
            expect(MapIssueSeverityToTone(null)).toBe('neutral');
            expect(MapIssueSeverityToTone(undefined)).toBe('neutral');
        });
    });

    describe('MapIssueStatusLabel', () => {
        it('maps known status codes and names to canonical display labels', () => {
            expect(MapIssueStatusLabel('new')).toBe('New');
            expect(MapIssueStatusLabel('reported')).toBe('Reported');
            expect(MapIssueStatusLabel('triaged')).toBe('Triaged');
            expect(MapIssueStatusLabel('in_progress')).toBe('In Progress');
            expect(MapIssueStatusLabel('in-progress')).toBe('In Progress');
            expect(MapIssueStatusLabel('waiting_on_reporter')).toBe('Waiting on Reporter');
            expect(MapIssueStatusLabel('waiting-on-reporter')).toBe('Waiting on Reporter');
            expect(MapIssueStatusLabel('resolved')).toBe('Resolved');
            expect(MapIssueStatusLabel('closed')).toBe('Closed');
            expect(MapIssueStatusLabel('wont_fix')).toBe("Won't Fix");
            expect(MapIssueStatusLabel('wont-fix')).toBe("Won't Fix");
        });

        it('falls back to Reported for null or blank input and preserves custom labels', () => {
            expect(MapIssueStatusLabel(null)).toBe('Reported');
            expect(MapIssueStatusLabel(undefined)).toBe('Reported');
            expect(MapIssueStatusLabel('')).toBe('Reported');
            expect(MapIssueStatusLabel('   ')).toBe('Reported');
            expect(MapIssueStatusLabel('  QA Verification  ')).toBe('QA Verification');
        });
    });

    describe('ComputeIssueKPIs', () => {
        it('returns all zeros for an empty row set', () => {
            expect(ComputeIssueKPIs([])).toEqual({
                Total: 0,
                Open: 0,
                Unassigned: 0,
                AssignedToMe: 0,
                Resolved: 0,
                Closed: 0,
                Critical: 0,
                High: 0,
                InTriage: 0,
                Untriaged: 0,
            });
        });

        it('computes counts accurately for a single open unassigned critical row', () => {
            const rows: IssuePresentationRow[] = [
                {
                    ID: '11111111-1111-1111-1111-111111111111',
                    Status: 'New',
                    Severity: 'Critical',
                    Priority: 'Critical',
                    ResolvedAt: null,
                    AssigneeRecordID: null,
                },
            ];

            expect(
                ComputeIssueKPIs(rows, { PersonID: 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA' }),
            ).toEqual({
                Total: 1,
                Open: 1,
                Unassigned: 1,
                AssignedToMe: 0,
                Resolved: 0,
                Closed: 0,
                Critical: 1,
                High: 0,
                InTriage: 1,
                Untriaged: 1,
            });
        });

        it('computes open, unassigned, assigned-to-me, resolved, closed, and triage counts for mixed rows', () => {
            const viewerPersonId = 'AAAAAAAA-AAAA-AAAA-AAAA-AAAAAAAAAAAA';
            const otherPersonId = 'BBBBBBBB-BBBB-BBBB-BBBB-BBBBBBBBBBBB';

            const rows: IssuePresentationRow[] = [
                // 1. Open, assigned to viewer (case-insensitive UUID match), Critical, Triaged
                {
                    ID: '1',
                    Status: 'Triaged',
                    Severity: 'Critical',
                    Priority: 'High',
                    AssigneeRecordID: viewerPersonId.toLowerCase(),
                },
                // 2. Open, unassigned, High, New
                {
                    ID: '2',
                    Status: 'New',
                    Severity: 'High',
                    Priority: 'High',
                    AssigneeRecordID: null,
                },
                // 3. Open, assigned to someone else, Medium, In Progress
                {
                    ID: '3',
                    StatusName: 'In Progress',
                    Severity: 'Medium',
                    Priority: 'Medium',
                    AssigneeRecordID: otherPersonId,
                    HasAssignee: 1,
                },
                // 4. Open, unassigned (via HasAssignee=0 & no ID), Low, blank status
                {
                    ID: '4',
                    Status: null,
                    Severity: 'Low',
                    Priority: 'Low',
                    HasAssignee: 0,
                },
                // 5. Resolved (timestamp + status), should not count as Open or Unassigned
                {
                    ID: '5',
                    Status: 'Resolved',
                    Severity: 'Critical',
                    ResolvedAt: '2026-11-28T10:00:00Z',
                    AssigneeRecordID: null,
                },
                // 6. Closed (also has ResolvedAt timestamp)
                {
                    ID: '6',
                    Status: 'Closed',
                    Severity: 'High',
                    ResolvedAt: '2026-11-27T10:00:00Z',
                    ClosedAt: '2026-11-29T10:00:00Z',
                    AssigneeRecordID: viewerPersonId,
                },
                // 7. Won't Fix terminal status
                {
                    ID: '7',
                    Status: "Won't Fix",
                    Severity: 'Low',
                },
            ];

            expect(
                ComputeIssueKPIs(rows, { PersonID: viewerPersonId }),
            ).toEqual({
                Total: 7,
                Open: 4,
                Unassigned: 2,
                AssignedToMe: 1,
                Resolved: 2,
                Closed: 2,
                Critical: 1,
                High: 1,
                InTriage: 2,
                Untriaged: 2,
            });
        });

        it('matches AssignedToMe case-insensitively via UUIDsEqual and ignores blank IDs', () => {
            const viewerUserId = 'CCCCCCCC-CCCC-CCCC-CCCC-CCCCCCCCCCCC';
            const rows: IssuePresentationRow[] = [
                {
                    ID: 'u1',
                    Status: 'In Progress',
                    AssigneeRecordID: `  ${viewerUserId.toLowerCase()}  `,
                },
                {
                    ID: 'u2',
                    Status: 'New',
                    AssigneeRecordID: '   ',
                },
            ];

            const counts = ComputeIssueKPIs(rows, { PersonID: '   ', UserID: viewerUserId });
            expect(counts.Open).toBe(2);
            expect(counts.AssignedToMe).toBe(1);
            expect(counts.Unassigned).toBe(1);
        });
    });

    describe('IsIssueRowOpen', () => {
        it('excludes Resolved, Closed, and Won\'t Fix rows even without a ResolvedAt timestamp and matches ComputeIssueKPIs().Open', () => {
            const rows: IssuePresentationRow[] = [
                { ID: 'open-1', StatusName: 'New', ResolvedAt: null },
                { ID: 'open-2', StatusName: 'In Progress', ResolvedAt: null },
                { ID: 'open-3', StatusName: 'Waiting on Reporter', ResolvedAt: null },
                { ID: 'closed-no-ts', StatusName: 'Closed', ResolvedAt: null },
                { ID: 'wont-fix-no-ts', StatusName: "Won't Fix", ResolvedAt: null },
                { ID: 'wont-fix-code', StatusName: 'wont_fix', ResolvedAt: null },
                { ID: 'resolved-no-ts', StatusName: 'Resolved', ResolvedAt: null },
                { ID: 'resolved-with-ts', StatusName: 'Triaged', ResolvedAt: new Date('2026-11-28T10:00:00Z') },
                { ID: 'closed-with-ts', StatusName: 'Triaged', ClosedAt: new Date('2026-11-29T10:00:00Z') },
            ];

            const openRows = rows.filter(IsIssueRowOpen);
            const kpis = ComputeIssueKPIs(rows);

            expect(openRows.map((r) => r.ID)).toEqual(['open-1', 'open-2', 'open-3']);
            expect(openRows.length).toBe(kpis.Open);
        });
    });
});
