import { describe, expect, it } from 'vitest';
import { GetSeverityIcon, GetSeverityTone } from './issue-severity-utils';

describe('issue-severity-utils', () => {
    it('maps every severity level to the expected PrimitiveTone', () => {
        expect(GetSeverityTone('Critical')).toBe('error');
        expect(GetSeverityTone('High')).toBe('warning');
        expect(GetSeverityTone('Medium')).toBe('info');
        expect(GetSeverityTone('Low')).toBe('neutral');
    });

    it('maps every severity level to a built-in Wave-1 mj-icon slug', () => {
        expect(GetSeverityIcon('Critical')).toBe('alert-triangle');
        expect(GetSeverityIcon('High')).toBe('alert-triangle');
        expect(GetSeverityIcon('Medium')).toBe('info');
        expect(GetSeverityIcon('Low')).toBe('circle');
    });
});
