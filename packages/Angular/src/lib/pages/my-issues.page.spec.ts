import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, reflectComponentType, runInInjectionContext } from '@angular/core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Metadata, RunView, type IMetadataProvider, type UserInfo } from '@memberjunction/core';
import { ComputeRowProps, ComputeSurfaceProps } from '@memberjunction/ui-primitives-core/core';
import { MyIssuesPageComponent } from './my-issues.page.js';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE_PATH = resolve(CURRENT_DIR, 'my-issues.page.ts');

function createMyIssuesInstance(): {
    component: MyIssuesPageComponent;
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
    const component = runInInjectionContext(injector, () => new MyIssuesPageComponent());
    return { component, markForCheck };
}

function extractTemplate(source: string): string {
    const match = source.match(/template:\s*`([\s\S]*?)`,\s*\n\s*styles:/);
    expect(match, 'template literal must exist').not.toBeNull();
    return match?.[1] ?? '';
}

describe('MyIssuesPageComponent — MJ UI Primitives adoption', () => {
    const originalProvider = Metadata.Provider;

    afterEach(() => {
        Metadata.Provider = originalProvider;
        vi.restoreAllMocks();
    });

    it('composes all 6 primitives with bare/frameless/no-padding surfaces and zero outer card wrapper', () => {
        const mirror = reflectComponentType(MyIssuesPageComponent);
        expect(mirror).not.toBeNull();
        expect(mirror?.isStandalone).toBe(true);
        expect(mirror?.selector).toBe('bizapps-my-issues-page');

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

        const interactiveRow = ComputeRowProps({ Density: 'sm', Interactive: true, Tone: 'warning' });
        expect(interactiveRow.AriaRole).toBe('button');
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

    it('fails closed when CurrentUser has no email and scopes RunView strictly when identified', async () => {
        const runViewSpy = vi.spyOn(RunView.prototype, 'RunView');
        Metadata.Provider = {
            CurrentUser: { ID: 'u-anon', Email: '' } as UserInfo,
        } as IMetadataProvider;

        const { component } = createMyIssuesInstance();
        await component.LoadData();
        expect(runViewSpy).not.toHaveBeenCalled();
        expect(component.ReportedIssues).toEqual([]);
        expect(component.OpenIssues).toEqual([]);

        Metadata.Provider = {
            CurrentUser: { ID: 'u-1', Email: 'inspector@cheese.org' } as UserInfo,
        } as IMetadataProvider;

        runViewSpy.mockResolvedValue({
            Success: true,
            Results: [
                {
                    ID: 'my-1',
                    IssueNumber: 'ICF-201',
                    Title: 'Moisture probe calibration',
                    Description: 'Probe drift on line 2',
                    Severity: 'High',
                    Priority: 'High',
                    StatusID: 'st-1',
                    Status: 'In Progress',
                    ReporterEmail: 'inspector@cheese.org',
                    AppScope: 'Quality',
                    __mj_CreatedAt: '2026-11-22T09:00:00Z',
                    ResolvedAt: null,
                },
                {
                    ID: 'my-2',
                    IssueNumber: 'ICF-202',
                    Title: 'Gate badge scan fixed',
                    Description: 'Scanner recalibrated',
                    Severity: 'Low',
                    Priority: 'Low',
                    StatusID: 'st-2',
                    Status: 'Resolved',
                    ReporterEmail: 'inspector@cheese.org',
                    AppScope: 'Security',
                    __mj_CreatedAt: '2026-11-21T09:00:00Z',
                    ResolvedAt: '2026-11-22T08:00:00Z',
                },
            ],
            RowCount: 2,
            TotalRowCount: 2,
            ExecutionTime: 1,
            ErrorMessage: '',
        });

        await component.LoadData();
        expect(runViewSpy).toHaveBeenCalledWith(
            expect.objectContaining({
                EntityName: 'MJ_BizApps_Issues: Issues',
                ExtraFilter: "ReporterEmail='inspector@cheese.org'",
                ResultType: 'simple',
            }),
        );
        expect(component.ReportedIssues).toHaveLength(2);
        expect(component.OpenIssues).toHaveLength(1);
        expect(component.UrgentCount).toBe(1);
        expect(component.ResolvedCount).toBe(1);
        expect(component.DisplayedIssues).toHaveLength(2);

        component.SetTab('open');
        expect(component.DisplayedIssues.map((i) => i.IssueNumber)).toEqual(['ICF-201']);
    });
});
