import { describe, expect, it } from 'vitest';
import { ResolveIssueTypeID } from './issue-type-default';

const QUESTION = { ID: 'AAAAAAAA-0000-0000-0000-000000000001' };
const BUG = { ID: 'AAAAAAAA-0000-0000-0000-000000000002' };

describe('ResolveIssueTypeID', () => {
    it('picks the first type when nothing is chosen yet', () => {
        expect(ResolveIssueTypeID('', [QUESTION, BUG])).toBe(QUESTION.ID);
    });

    it('picks the first type when the types arrive after the modal opened with an empty list (smoke-test race)', () => {
        const atOpen = ResolveIssueTypeID('', []);
        expect(atOpen).toBe('');
        expect(ResolveIssueTypeID(atOpen, [QUESTION, BUG])).toBe(QUESTION.ID);
    });

    it('keeps the user choice when it is still in the list, matching UUIDs case-insensitively', () => {
        expect(ResolveIssueTypeID(BUG.ID.toLowerCase(), [QUESTION, BUG])).toBe(BUG.ID.toLowerCase());
    });

    it('replaces a choice that is no longer in the list', () => {
        expect(ResolveIssueTypeID('AAAAAAAA-0000-0000-0000-00000000DEAD', [QUESTION, BUG])).toBe(QUESTION.ID);
    });

    it('returns empty when there are no types', () => {
        expect(ResolveIssueTypeID('', [])).toBe('');
    });
});
