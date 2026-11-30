import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, reflectComponentType, runInInjectionContext } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RunView } from '@memberjunction/core';
import { ComputeStatTileProps, ComputeSurfaceProps } from '@memberjunction/ui-primitives-core/core';
import { IssueTriagePageComponent } from './issue-triage.page.js';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE_PATH = resolve(CURRENT_DIR, 'issue-triage.page.ts');

function createTriageInstance(): {
    component: IssueTriagePageComponent;
    markForCheck: ReturnType<typeof vi.fn>;
} {
    const markForCheck = vi.fn();
    const injector = Injector.create({
        providers: [
            {
                provide: ChangeDetectorRef,
                useValue: { markForCheck, detectChanges: vi.fn() },
            },
        ],
    });
    const component = runInInjectionContext(injector, () => new IssueTriagePageComponent());
    return { component, markForCheck };
}

function extractTemplate(source: string): string {
    const match = source.match(/template:\s*`([\s\S]*?)`,\s*\n\s*styles:/);
    expect(match, 'template literal must exist').not.toBeNull();
    return match?.[1] ?? '';
}

describe('IssueTriagePageComponent — MJ UI Primitives adoption', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('composes all 6 primitives with bare/frameless/no-padding wrappers and zero outer card wrapper', () => {
        const mirror = reflectComponentType(IssueTriagePageComponent);
        expect(mirror).not.toBeNull();
        expect(mirror?.isStandalone).toBe(true);
        expect(mirror?.selector).toBe('bizapps-issue-triage-page');

        const source = readFileSync(SOURCE_PATH, 'utf8');
        const template = extractTemplate(source).trim();

        expect(source).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(source).toContain('ChangeDetectionStrategy.OnPush');

        for (const tag of ['<mj-surface', '<mj-card', '<mj-stat-tile', '<mj-badge', '<mj-row', '<mj-icon']) {
            expect(template, `must render ${tag}`).toContain(tag);
        }

        for (const slot of ['mjCardHeader', 'mjCardBody', 'mjRowLeading', 'mjRowContent', 'mjRowTrailing']) {
            expect(template, `must use ${slot} slot`).toContain(slot);
        }

        expect(template.startsWith('<mj-surface Level="bare" [Frameless]="true" Padding="none"')).toBe(true);
        expect(template.endsWith('</mj-surface>')).toBe(true);
        expect(template).not.toMatch(/^<mj-card\b/);

        const bareSurfaces = template.match(/<mj-surface\b[^>]*>/g) ?? [];
        expect(bareSurfaces.length).toBeGreaterThanOrEqual(3);
        for (const tag of bareSurfaces) {
            expect(tag).toContain('Level="bare"');
            expect(tag).toContain('[Frameless]="true"');
            expect(tag).toContain('Padding="none"');
        }

        const bareProps = ComputeSurfaceProps({ Level: 'bare', Frameless: true, Padding: 'none' });
        expect(bareProps.IsFrameless).toBe(true);
        expect(bareProps.SafePadding).toBe('none');
    });

    it('enforces pure --mj-* CSS tokens, shared helper imports, and strict TypeScript hygiene', () => {
        const source = readFileSync(SOURCE_PATH, 'utf8');
        expect(source).toContain("from '../shared/issue-badge-helpers'");
        expect(source).not.toContain("from './issues-dashboard.page'");
        expect(source).toContain('var(--mj-');
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
        expect(source).not.toMatch(/\brgba?\s*\(/i);
        expect(source).not.toMatch(/\bhsla?\s*\(/i);
        expect(source).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>|as\s+unknown\s+as/);
        expect(source).not.toMatch(/\.\s*(Get|Set)\s*\(/);
        expect(source).not.toMatch(/localStorage|sessionStorage|window\.print\s*\(/);
    });

    it('computes critical, high, and untriaged SLA counts accurately', async () => {
        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue({
            Success: true,
            Results: [
                {
                    ID: 'tr-1',
                    IssueNumber: 'ICF-301',
                    Title: 'Brine tank chiller offline',
                    Description: 'Immediate escalation',
                    Severity: 'Critical',
                    Priority: 'Critical',
                    StatusID: 'st-1',
                    Status: 'Reported',
                    ReporterEmail: 'alerts@cheese.org',
                    AppScope: 'Plant',
                    __mj_CreatedAt: '2026-11-25T10:00:00Z',
                    ResolvedAt: null,
                },
                {
                    ID: 'tr-2',
                    IssueNumber: 'ICF-302',
                    Title: 'Conveyor scale timeout',
                    Description: 'Needs triage',
                    Severity: 'High',
                    Priority: 'High',
                    StatusID: 'st-2',
                    Status: 'New',
                    ReporterEmail: 'ops@cheese.org',
                    AppScope: 'Plant',
                    __mj_CreatedAt: '2026-11-24T10:00:00Z',
                    ResolvedAt: null,
                },
                {
                    ID: 'tr-3',
                    IssueNumber: 'ICF-303',
                    Title: 'Past critical already resolved',
                    Description: 'Verified fixed',
                    Severity: 'Critical',
                    Priority: 'Critical',
                    StatusID: 'st-3',
                    Status: 'Resolved',
                    ReporterEmail: 'ops@cheese.org',
                    AppScope: 'Plant',
                    __mj_CreatedAt: '2026-11-20T10:00:00Z',
                    ResolvedAt: '2026-11-21T10:00:00Z',
                },
            ],
            RowCount: 3,
            TotalRowCount: 3,
            ExecutionTime: 1,
            ErrorMessage: '',
        });

        const { component, markForCheck } = createTriageInstance();
        await component.LoadData();

        expect(component.TriageIssues).toHaveLength(3);
        expect(component.CriticalCount).toBe(1);
        expect(component.HighCount).toBe(1);
        expect(component.UntriagedCount).toBe(2);
        expect(markForCheck).toHaveBeenCalled();

        const tile = ComputeStatTileProps({
            Label: 'SLA Target Met',
            Value: '98.4%',
            Tone: 'success',
            BadgeText: 'On Target',
            BadgeTone: 'success',
            IconName: 'check',
        });
        expect(tile.Metric.FormattedValue).toBe('98.4%');
        expect(tile.Badge?.SafeTone).toBe('success');
    });
});
