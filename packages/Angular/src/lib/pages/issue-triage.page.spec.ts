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

const HERE = dirname(fileURLToPath(import.meta.url));
const PAGE_SOURCE = readFileSync(resolve(HERE, 'issue-triage.page.ts'), 'utf8');

const mockTriageRows = vi.hoisted(() => ({
    rows: [
        {
            ID: 'iss-1',
            IssueNumber: 'COLD-CHAIN-1',
            Title: 'Refrigerated Truck Excursion',
            Description: 'Temperature exceeded 6C.',
            Severity: 'Critical',
            Priority: 'Urgent',
            StatusID: 'st-new',
            Status: 'New',
            ReporterEmail: 'ops@cheese-fed.org',
            AppScope: 'Cold-Chain',
            __mj_CreatedAt: '2026-11-28T10:00:00Z',
            ResolvedAt: null,
        },
        {
            ID: 'iss-2',
            IssueNumber: 'CERTIFICATION-2',
            Title: 'Lab Accreditation Delay',
            Description: 'Pending ISO verification.',
            Severity: 'High',
            Priority: 'High',
            StatusID: 'st-triage',
            Status: 'Triaged',
            ReporterEmail: 'cert@cheese-fed.org',
            AppScope: 'Certification',
            __mj_CreatedAt: '2026-11-27T11:00:00Z',
            ResolvedAt: null,
        },
    ] as Array<Record<string, string | null>>,
}));

vi.mock('@memberjunction/core', async (importOriginal) => {
    const original = await importOriginal<typeof import('@memberjunction/core')>();
    return {
        ...original,
        RunView: class {
            public async RunView(): Promise<{ Success: boolean; Results: typeof mockTriageRows.rows }> {
                return { Success: true, Results: mockTriageRows.rows };
            }
        },
    };
});

import { IssueTriagePageComponent } from './issue-triage.page';

let app: ApplicationRef;
const mountedRefs: Array<ComponentRef<IssueTriagePageComponent>> = [];

async function mountTriage(): Promise<{
    el: HTMLElement;
    instance: IssueTriagePageComponent;
    ref: ComponentRef<IssueTriagePageComponent>;
}> {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const ref = createComponent(IssueTriagePageComponent, {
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
        providers: [provideZonelessChangeDetection()],
    });
});

afterEach(() => {
    mockTriageRows.rows = [
        {
            ID: 'iss-1',
            IssueNumber: 'COLD-CHAIN-1',
            Title: 'Refrigerated Truck Excursion',
            Description: 'Temperature exceeded 6C.',
            Severity: 'Critical',
            Priority: 'Urgent',
            StatusID: 'st-new',
            Status: 'New',
            ReporterEmail: 'ops@cheese-fed.org',
            AppScope: 'Cold-Chain',
            __mj_CreatedAt: '2026-11-28T10:00:00Z',
            ResolvedAt: null,
        },
        {
            ID: 'iss-2',
            IssueNumber: 'CERTIFICATION-2',
            Title: 'Lab Accreditation Delay',
            Description: 'Pending ISO verification.',
            Severity: 'High',
            Priority: 'High',
            StatusID: 'st-triage',
            Status: 'Triaged',
            ReporterEmail: 'cert@cheese-fed.org',
            AppScope: 'Certification',
            __mj_CreatedAt: '2026-11-27T11:00:00Z',
            ResolvedAt: null,
        },
    ];
    while (mountedRefs.length > 0) {
        const ref = mountedRefs.pop();
        if (ref) {
            app.detachView(ref.hostView);
            ref.destroy();
        }
    }
    document.body.innerHTML = '';
});

describe('IssueTriagePageComponent primitives adoption', () => {
    it('renders mj-surface (bare, frameless, padding=none), mj-card, mj-stat-tile, mj-badge, mj-row, and mj-icon', async () => {
        const { el, instance } = await mountTriage();

        const surfaces = Array.from(el.querySelectorAll('mj-surface'));
        expect(surfaces.length).toBeGreaterThanOrEqual(2);
        for (const surface of surfaces) {
            expect(surface.classList.contains('mj-surface-bare')).toBe(true);
            expect(surface.classList.contains('mj-surface-frameless')).toBe(true);
        }
        expect(PAGE_SOURCE).toMatch(/<mj-surface\b[^>]*Level="bare"[^>]*\[Frameless\]="true"[^>]*Padding="none"/);

        expect(el.querySelectorAll('mj-card').length).toBeGreaterThanOrEqual(2);
        expect(el.querySelectorAll('mj-stat-tile')).toHaveLength(4);
        expect(el.querySelectorAll('mj-row')).toHaveLength(2);
        expect(el.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(6);
        expect(el.querySelectorAll('mj-icon').length).toBeGreaterThanOrEqual(3);

        expect(instance.CriticalCount).toBe(1);
        expect(instance.HighCount).toBe(1);
        expect(instance.UntriagedCount).toBe(1);
        expect(el.textContent).toContain('1 Critical Active');
    });

    it('renders empty triage backlog state with mj-row, mj-badge, and mj-icon when no urgent items exist', async () => {
        mockTriageRows.rows = [];
        const { el, instance } = await mountTriage();

        expect(instance.CriticalCount).toBe(0);
        expect(instance.HighCount).toBe(0);
        expect(el.textContent).toContain('SLA Healthy');
        const emptyRow = el.querySelector('mj-row.mji-empty-row');
        expect(emptyRow).not.toBeNull();
        expect(emptyRow?.querySelector('mj-badge')?.textContent?.trim()).toBe('Clear');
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
