import { describe, expect, it } from 'vitest';
import {
    FormatIssueDate,
    GetSeverityBadgeTone,
    GetSeverityIconName,
    GetStatusBadgeTone,
} from './issue-badge-helpers.js';

describe('issue-badge-helpers', () => {
    it('maps severity and priority labels to semantic PrimitiveTone values', () => {
        expect(GetSeverityBadgeTone('Critical')).toBe('error');
        expect(GetSeverityBadgeTone('  high  ')).toBe('warning');
        expect(GetSeverityBadgeTone('MEDIUM')).toBe('info');
        expect(GetSeverityBadgeTone('Low')).toBe('neutral');
        expect(GetSeverityBadgeTone(null)).toBe('neutral');
        expect(GetSeverityBadgeTone(undefined)).toBe('neutral');
    });

    it('maps workflow status and resolved state to semantic PrimitiveTone values', () => {
        expect(GetStatusBadgeTone('In Progress', new Date('2026-11-20T00:00:00Z'))).toBe('success');
        expect(GetStatusBadgeTone('Resolved', null)).toBe('success');
        expect(GetStatusBadgeTone('Closed', null)).toBe('success');
        expect(GetStatusBadgeTone('Done', null)).toBe('success');
        expect(GetStatusBadgeTone('In Triage', null)).toBe('warning');
        expect(GetStatusBadgeTone('Blocked', null)).toBe('warning');
        expect(GetStatusBadgeTone('Escalated', null)).toBe('warning');
        expect(GetStatusBadgeTone('Open', null)).toBe('info');
        expect(GetStatusBadgeTone('', null)).toBe('neutral');
        expect(GetStatusBadgeTone(undefined, undefined)).toBe('neutral');
    });

    it('maps severity labels to built-in MJ UI Primitive icon slugs', () => {
        expect(GetSeverityIconName('Critical')).toBe('alert-triangle');
        expect(GetSeverityIconName('High')).toBe('alert-triangle');
        expect(GetSeverityIconName('Medium')).toBe('activity');
        expect(GetSeverityIconName('Low')).toBe('info');
        expect(GetSeverityIconName(null)).toBe('info');
    });

    it('formats valid dates and returns an em dash for missing or invalid dates', () => {
        expect(FormatIssueDate(null)).toBe('—');
        expect(FormatIssueDate(undefined)).toBe('—');
        expect(FormatIssueDate('')).toBe('—');
        expect(FormatIssueDate('not-a-date')).toBe('—');
        expect(FormatIssueDate(new Date('2026-11-20T12:00:00Z'))).toBe('Nov 20');
    });
});
