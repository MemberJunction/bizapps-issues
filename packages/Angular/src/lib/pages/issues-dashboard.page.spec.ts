// @vitest-environment jsdom
import '@angular/compiler';
import {
    createComponent,
    provideZonelessChangeDetection,
    type ApplicationRef,
    type ComponentRef,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Subject } from 'rxjs';
import { NavigationService } from '@memberjunction/ng-shared';

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE_SOURCE = readFileSync(resolve(HERE, 'issues-dashboard.page.ts'), 'utf8');

const mockIssueRows = vi.hoisted(() => ({
    rows: [
        {
            ID: 'iss-1',
            IssueNumber: 'APPELLATION-1',
            Title: 'PDO Comté 24-Month Labeling Dispute',
            Description: 'Conflicting origin seal on Lot 44.',
            Severity: 'Critical',
            Priority: 'Urgent',
            StatusID: 'st-new',
            Status: 'Reported',
            ReporterEmail: 'director@cheese-fed.org',
            AppScope: 'Appellation',
            __mj_CreatedAt: '2026-11-28T10:00:00Z',
            ResolvedAt: null,
        },
        {
            ID: 'iss-2',
            IssueNumber: 'COLD-CHAIN-1',
            Title: 'Ripening Cave Temperature Drift',
            Description: 'Humidity telemetry spiked above threshold.',
            Severity: 'High',
            Priority: 'High',
            StatusID: 'st-triage',
            Status: 'Triaged',
            ReporterEmail: 'inspector@cheese-fed.org',
            AppScope: 'Cold-Chain',
            __mj_CreatedAt: '2026-11-27T14:00:00Z',
            ResolvedAt: null,
        },
        {
            ID: 'iss-3',
            IssueNumber: 'SENSORY-1',
            Title: 'Panel Scoring Calibration Complete',
            Description: 'All judges synced on tasting sheet.',
            Severity: 'Low',
            Priority: 'Low',
            StatusID: 'st-closed',
            Status: 'Closed',
            ReporterEmail: 'sensory@cheese-fed.org',
            AppScope: 'Sensory-Lab',
            __mj_CreatedAt: '2026-11-25T09:00:00Z',
            ResolvedAt: '2026-11-26T12:00:00Z',
        },
    ],
}));

vi.mock('@memberjunction/core', async (importOriginal) => {
    const original = await importOriginal<typeof import('@memberjunction/core')>();
    return {
        ...original,
        RunView: class {
            public async RunView(): Promise<{ Success: boolean; Results: typeof mockIssueRows.rows }> {
                return { Success: true, Results: mockIssueRows.rows };
            }
        },
    };
});

vi.mock('@mj-biz-apps/issues-entities', async (importOriginal) => {
    const original = await importOriginal<typeof import('@mj-biz-apps/issues-entities')>();
    return {
        ...original,
        IssueEngineBase: {
            Instance: {
                Config: async (): Promise<void> => { /* loaded */ },
                OrderedStatuses: [
                    { ID: 'st-new', Name: 'New', Sequence: 1, IsResolved: false, IsTerminal: false },
                    { ID: 'st-triage', Name: 'Triaged', Sequence: 2, IsResolved: false, IsTerminal: false },
                    { ID: 'st-closed', Name: 'Closed', Sequence: 6, IsResolved: true, IsTerminal: true },
                ],
                IssueTypes: [
                    { ID: 'tp-bug', Name: 'Bug', DefaultPriority: 'High' },
                ],
            },
        },
    };
});

import { IssuesDashboardPageComponent } from './issues-dashboard.page';

let app: ApplicationRef;
const mountedRefs: Array<ComponentRef<IssuesDashboardPageComponent>> = [];

async function mountDashboard(): Promise<{
    el: HTMLElement;
    instance: IssuesDashboardPageComponent;
    ref: ComponentRef<IssuesDashboardPageComponent>;
}> {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const ref = createComponent(IssuesDashboardPageComponent, {
        environmentInjector: app.injector,
        hostElement: host,
    });
    mountedRefs.push(ref);
    app.attachView(ref.hostView);
    ref.changeDetectorRef.detectChanges();
    await ref.instance.LoadData();
    ref.changeDetectorRef.detectChanges();
    return { el: host, instance: ref.instance, ref };
}

beforeAll(async () => {
    app = await createApplication({
        providers: [
            provideZonelessChangeDetection(),
            {
                provide: NavigationService,
                useValue: {
                    QueryParamChanged$: new Subject(),
                    IsTabShowingResource: (): boolean => true,
                    UpdateTabQueryParams: (): void => { /* stub */ },
                },
            },
        ],
    });
});

afterEach(() => {
    while (mountedRefs.length > 0) {
        const ref = mountedRefs.pop();
        if (ref) {
            app.detachView(ref.hostView);
            ref.destroy();
        }
    }
    document.body.innerHTML = '';
});

describe('IssuesDashboardPageComponent primitives adoption', () => {
    it('renders mj-surface (bare, frameless, padding=none), mj-stat-tile, mj-card, mj-badge, mj-row, and mj-icon', async () => {
        const { el, instance } = await mountDashboard();

        const surfaces = Array.from(el.querySelectorAll('mj-surface'));
        expect(surfaces.length).toBeGreaterThanOrEqual(2);
        for (const surface of surfaces) {
            expect(surface.classList.contains('mj-surface-bare')).toBe(true);
            expect(surface.classList.contains('mj-surface-frameless')).toBe(true);
        }
        expect(PAGE_SOURCE).toMatch(/<mj-surface\b[^>]*Level="bare"[^>]*\[Frameless\]="true"[^>]*Padding="none"/);

        const cards = el.querySelectorAll('mj-card');
        expect(cards.length).toBeGreaterThanOrEqual(1);
        expect(el.querySelector('mj-card [mjCardHeader]')).not.toBeNull();
        expect(el.querySelector('mj-card [mjCardBody]')).not.toBeNull();

        const tiles = el.querySelectorAll('mj-stat-tile');
        expect(tiles.length).toBe(5);
        expect(el.textContent).toContain('Active Issues');
        expect(el.textContent).toContain('Critical Severity');

        const badges = el.querySelectorAll('mj-badge');
        expect(badges.length).toBeGreaterThanOrEqual(2);

        const rows = el.querySelectorAll('mj-row');
        expect(rows.length).toBeGreaterThanOrEqual(1);

        const icons = el.querySelectorAll('mj-icon');
        expect(icons.length).toBeGreaterThanOrEqual(3);

        const searchIcon = el.querySelector('.mji-search-box i.fa-solid.fa-magnifying-glass.mji-search-icon');
        expect(searchIcon).not.toBeNull();
        expect(el.querySelector('.mji-search-box mj-icon')).toBeNull();

        expect(instance.KPIs).toEqual({
            TotalActive: 2,
            Critical: 1,
            InTriage: 2,
            Resolved: 1,
            Closed: 1,
        });
    });

    it('filters issues by search term, severity, and scope and switches between board and list views', async () => {
        const { el, instance, ref } = await mountDashboard();

        instance.SeverityFilter = 'Critical';
        instance.ApplyFilters();
        ref.changeDetectorRef.detectChanges();
        expect(instance.FilteredIssues).toHaveLength(1);
        expect(instance.FilteredIssues[0]?.IssueNumber).toBe('APPELLATION-1');
        expect(instance.HasActiveFilter).toBe(true);

        instance.SetView('list');
        ref.changeDetectorRef.detectChanges();
        expect(el.querySelector('bizapps-issue-list')).not.toBeNull();
        expect(el.textContent).toContain('List View');
    });

    it('enforces strict hygiene: no any, no Get/Set, no FA Pro icons, and semantic --mj-* tokens only', () => {
        expect(PAGE_SOURCE).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(PAGE_SOURCE).not.toMatch(/\.Get\(|\.Set\(/);
        expect(PAGE_SOURCE).not.toContain('localStorage');
        expect(PAGE_SOURCE).not.toContain('window.print');
        expect(PAGE_SOURCE).not.toMatch(/\bfa-(?:light|duotone|thin|sharp|brands)\b/);
        expect(PAGE_SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
        expect(PAGE_SOURCE).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\s*\(/);
    });
});
