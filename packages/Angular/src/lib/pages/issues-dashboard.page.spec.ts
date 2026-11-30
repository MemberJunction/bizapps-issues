import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, reflectComponentType, runInInjectionContext } from '@angular/core';
import { EMPTY } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    ComputeBadgeProps,
    ComputeRowProps,
    ComputeStatTileProps,
    ComputeSurfaceProps,
    ResolveIconSvgPaths,
} from '@memberjunction/ui-primitives-core/core';
import { IssueEngineBase } from '@mj-biz-apps/issues-entities';
import {
    FormatIssueDate,
    GetSeverityBadgeTone,
    GetSeverityIconName,
    GetStatusBadgeTone,
} from '../shared/issue-badge-helpers.js';
import { IssuesDashboardPageComponent } from './issues-dashboard.page.js';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE_PATH = resolve(CURRENT_DIR, 'issues-dashboard.page.ts');
const PKG_JSON_PATH = resolve(CURRENT_DIR, '../../../package.json');
const PUBLIC_API_PATH = resolve(CURRENT_DIR, '../../public-api.ts');

function createDashboardInstance(): {
    component: IssuesDashboardPageComponent;
    markForCheck: ReturnType<typeof vi.fn>;
} {
    const markForCheck = vi.fn();
    const injector = Injector.create({
        providers: [
            {
                provide: NavigationService,
                useValue: {
                    QueryParamChanged$: EMPTY,
                    ObserveTabQueryParams: () => EMPTY,
                },
            },
            {
                provide: ChangeDetectorRef,
                useValue: { markForCheck, detectChanges: vi.fn() },
            },
        ],
    });
    const component = runInInjectionContext(injector, () => new IssuesDashboardPageComponent());
    return { component, markForCheck };
}

function extractTemplate(source: string): string {
    const match = source.match(/template:\s*`([\s\S]*?)`,\s*\n\s*styles:/);
    expect(match, 'template literal must exist').not.toBeNull();
    return match?.[1] ?? '';
}

describe('IssuesDashboardPageComponent — MJ UI Primitives adoption', () => {
    afterEach(() => {
        vi.restoreAllMocks();
    });

    it('declares @memberjunction/ui-primitives-core at ^6.3.0-edge.1, omits unused @memberjunction/ng-dashboard-viewer, and pins @angular/* devDependencies to 21.1.3', () => {
        const pkg = JSON.parse(readFileSync(PKG_JSON_PATH, 'utf8')) as {
            peerDependencies?: Record<string, string>;
            devDependencies?: Record<string, string>;
        };
        expect(pkg.peerDependencies?.['@memberjunction/ui-primitives-core']).toBe('^6.3.0-edge.1');
        expect(pkg.devDependencies?.['@memberjunction/ui-primitives-core']).toBe('^6.3.0-edge.1');
        expect(pkg.peerDependencies?.['@memberjunction/ng-dashboard-viewer']).toBeUndefined();
        expect(pkg.devDependencies?.['@memberjunction/ng-dashboard-viewer']).toBeUndefined();

        for (const [name, version] of Object.entries(pkg.devDependencies ?? {})) {
            if (name.startsWith('@angular/')) {
                expect(version, `${name} devDependency must be pinned to 21.1.3`).toBe('21.1.3');
            }
        }
        for (const [name, version] of Object.entries(pkg.peerDependencies ?? {})) {
            if (name.startsWith('@angular/')) {
                expect(version, `${name} peerDependency must remain caret ^21.1.3`).toBe('^21.1.3');
            }
        }

        const publicApi = readFileSync(PUBLIC_API_PATH, 'utf8');
        expect(publicApi).not.toContain('@memberjunction/ui-primitives-core');
        expect(publicApi).not.toContain('@memberjunction/ng-dashboard-viewer');

        const source = readFileSync(SOURCE_PATH, 'utf8');
        expect(source).toContain("from '../shared/issue-badge-helpers'");
        expect(source).not.toMatch(/export\s+function\s+(GetSeverityBadgeTone|GetStatusBadgeTone|GetSeverityIconName|FormatIssueDate)\b/);
    });

    it('composes all 6 MJ UI Primitives with bare/frameless/no-padding wrappers and zero outer card wrapper', () => {
        const mirror = reflectComponentType(IssuesDashboardPageComponent);
        expect(mirror).not.toBeNull();
        expect(mirror?.isStandalone).toBe(true);
        expect(mirror?.selector).toBe('bizapps-issues-dashboard-page');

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

        // Page-level wrapper must be bare, frameless, no-padding surface — never an outer mj-card
        expect(template.startsWith('<mj-surface Level="bare" [Frameless]="true" Padding="none"')).toBe(true);
        expect(template.endsWith('</mj-surface>')).toBe(true);
        expect(template).not.toMatch(/^<mj-card\b/);

        // Hero & KPI wrappers use bare, frameless, no-padding surfaces
        const bareSurfaces = template.match(/<mj-surface\b[^>]*>/g) ?? [];
        expect(bareSurfaces.length).toBeGreaterThanOrEqual(3);
        for (const tag of bareSurfaces) {
            expect(tag).toContain('Level="bare"');
            expect(tag).toContain('[Frameless]="true"');
            expect(tag).toContain('Padding="none"');
        }

        const bareProps = ComputeSurfaceProps({ Level: 'bare', Frameless: true, Padding: 'none' });
        expect(bareProps.IsFrameless).toBe(true);
        expect(bareProps.SafeLevel).toBe('bare');
        expect(bareProps.SafePadding).toBe('none');
        expect(bareProps.CssVars['--_mj-surface-explicit-padding']).toBe('var(--mj-space-0)');
    });

    it('enforces pure --mj-* CSS tokens and strict TypeScript hygiene', () => {
        const source = readFileSync(SOURCE_PATH, 'utf8');
        expect(source).toContain('var(--mj-');
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
        expect(source).not.toMatch(/\brgba?\s*\(/i);
        expect(source).not.toMatch(/\bhsla?\s*\(/i);
        expect(source).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>|as\s+unknown\s+as/);
        expect(source).not.toMatch(/\.\s*(Get|Set)\s*\(/);
        expect(source).not.toMatch(/localStorage|sessionStorage|window\.print\s*\(/);
        expect(source).not.toMatch(/\*ng(?:If|For|Switch)/);
    });

    it('loads issues, computes KPIs, filters by search/severity/scope, and maps primitive props cleanly', async () => {
        vi.spyOn(IssueEngineBase.Instance, 'Config').mockResolvedValue(true);
        vi.spyOn(IssueEngineBase.Instance, 'OrderedStatuses', 'get').mockReturnValue([]);
        vi.spyOn(IssueEngineBase.Instance, 'IssueTypes', 'get').mockReturnValue([]);
        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue({
            Success: true,
            Results: [
                {
                    ID: 'iss-1',
                    IssueNumber: 'ICF-101',
                    Title: 'Cold chain sensor alert',
                    Description: 'Warehouse B temperature excursion',
                    Severity: 'Critical',
                    Priority: 'Critical',
                    StatusID: 'st-1',
                    Status: 'In Triage',
                    ReporterEmail: 'qa@cheese.org',
                    AppScope: 'Operations',
                    __mj_CreatedAt: '2026-11-20T10:00:00Z',
                    ResolvedAt: null,
                },
                {
                    ID: 'iss-2',
                    IssueNumber: 'ICF-102',
                    Title: 'Label alignment typo',
                    Description: 'Minor label formatting',
                    Severity: 'Low',
                    Priority: 'Low',
                    StatusID: 'st-2',
                    Status: 'Closed',
                    ReporterEmail: 'ops@cheese.org',
                    AppScope: 'Packaging',
                    __mj_CreatedAt: '2026-11-18T10:00:00Z',
                    ResolvedAt: '2026-11-19T12:00:00Z',
                },
            ],
            RowCount: 2,
            TotalRowCount: 2,
            ExecutionTime: 1,
            ErrorMessage: '',
        });

        const { component, markForCheck } = createDashboardInstance();
        await component.LoadData();

        expect(component.AllIssues).toHaveLength(2);
        expect(component.AppScopes).toEqual(['Operations', 'Packaging']);
        expect(component.KPIs).toEqual({
            TotalActive: 1,
            Critical: 1,
            InTriage: 1,
            Resolved: 1,
            Closed: 1,
        });
        expect(component.HighlightIssues).toHaveLength(2);

        component.SeverityFilter = 'Critical';
        component.ApplyFilters();
        expect(component.FilteredIssues.map((i) => i.IssueNumber)).toEqual(['ICF-101']);

        component.SeverityFilter = 'all';
        component.SearchTerm = 'typo';
        component.ApplyFilters();
        expect(component.FilteredIssues.map((i) => i.IssueNumber)).toEqual(['ICF-102']);

        component.SetView('list');
        expect(component.ViewMode).toBe('list');
        component.OnIssueSelect(component.AllIssues[0]);
        expect(component.SelectedIssue?.ID).toBe('iss-1');
        expect(markForCheck).toHaveBeenCalled();

        // Verify pure primitive mappings align with @memberjunction/ui-primitives-core/core
        expect(GetSeverityBadgeTone('Critical')).toBe('error');
        expect(GetSeverityBadgeTone('High')).toBe('warning');
        expect(GetSeverityBadgeTone('Medium')).toBe('info');
        expect(GetSeverityBadgeTone('Low')).toBe('neutral');
        expect(GetStatusBadgeTone('In Triage', null)).toBe('warning');
        expect(GetStatusBadgeTone('Closed', new Date())).toBe('success');
        expect(GetSeverityIconName('Critical')).toBe('alert-triangle');
        expect(ResolveIconSvgPaths(GetSeverityIconName('Critical')).length).toBeGreaterThan(0);
        expect(FormatIssueDate(null)).toBe('—');

        const stat = ComputeStatTileProps({
            Label: 'Critical Severity',
            Value: component.KPIs.Critical,
            Tone: 'error',
            BadgeText: 'Escalate',
            BadgeTone: 'error',
            IconName: 'alert-triangle',
        });
        expect(stat.Metric.FormattedValue).toBe('1');
        expect(stat.Badge?.SafeTone).toBe('error');

        const badge = ComputeBadgeProps({ Tone: GetSeverityBadgeTone('High'), Variant: 'subtle', Size: 'xs', Pill: true });
        expect(badge.SafeTone).toBe('warning');

        const row = ComputeRowProps({ Density: 'sm', Interactive: true, Tone: 'error' });
        expect(row.IsInteractive).toBe(true);
        expect(row.AriaRole).toBe('button');
    });
});
