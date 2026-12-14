import { describe, expect, it, vi, beforeEach } from 'vitest';

vi.mock('@memberjunction/core', () => ({ LogError: vi.fn() }));

import { LogError } from '@memberjunction/core';
import { SaveWithFeedback, type SavableRecord } from './save-feedback';

function record(save: () => Promise<boolean>, completeMessage?: string): SavableRecord {
    return { Save: save, LatestResult: completeMessage === undefined ? null : { CompleteMessage: completeMessage } };
}

describe('SaveWithFeedback', () => {
    beforeEach(() => vi.mocked(LogError).mockClear());

    it('returns success and logs nothing when Save() returns true', async () => {
        const outcome = await SaveWithFeedback(record(async () => true), 'Ctx', 'Fallback');
        expect(outcome).toEqual({ Success: true });
        expect(LogError).not.toHaveBeenCalled();
    });

    it('returns the entity CompleteMessage and logs it when Save() returns false (issue #130: the modal showed nothing)', async () => {
        const outcome = await SaveWithFeedback(
            record(async () => false, 'Column name or number of supplied values does not match table definition.'),
            'IssueEditPanel.SaveIssue',
            'Could not create the issue.'
        );
        expect(outcome).toEqual({
            Success: false,
            ErrorMessage: 'Column name or number of supplied values does not match table definition.',
        });
        expect(LogError).toHaveBeenCalledWith(
            'IssueEditPanel.SaveIssue: Column name or number of supplied values does not match table definition.'
        );
    });

    it('falls back to the given message when Save() returns false without a result message', async () => {
        const outcome = await SaveWithFeedback(record(async () => false), 'Ctx', 'Could not create the issue.');
        expect(outcome).toEqual({ Success: false, ErrorMessage: 'Could not create the issue.' });
        expect(LogError).toHaveBeenCalledWith('Ctx: Could not create the issue.');
    });

    it('turns a thrown error (e.g. a GraphQL validation error) into a failure with its message', async () => {
        const outcome = await SaveWithFeedback(
            record(async () => {
                throw new Error('Cannot query field "AssigneeRecordUUID" on type "mjBizAppsIssuesIssue_".');
            }),
            'Ctx',
            'Fallback'
        );
        expect(outcome).toEqual({
            Success: false,
            ErrorMessage: 'Cannot query field "AssigneeRecordUUID" on type "mjBizAppsIssuesIssue_".',
        });
        expect(LogError).toHaveBeenCalledWith('Ctx: Cannot query field "AssigneeRecordUUID" on type "mjBizAppsIssuesIssue_".');
    });

    it('handles a non-Error throw value', async () => {
        const outcome = await SaveWithFeedback(
            record(async () => {
                throw 'network down';
            }),
            'Ctx',
            'Fallback'
        );
        expect(outcome).toEqual({ Success: false, ErrorMessage: 'network down' });
    });
});
