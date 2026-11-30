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
const PAGE_SOURCE = readFileSync(resolve(HERE, 'my-issues.page.ts'), 'utf8');

const mockState = vi.hoisted(() => ({
    email: 'reporter@cheese-fed.org' as string | undefined,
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
            ReporterEmail: 'reporter@cheese-fed.org',
            AppScope: 'Appellation',
            __mj_CreatedAt: '2026-11-28T10:00:00Z',
            ResolvedAt: null,
        },
        {
            ID: 'iss-2',
            IssueNumber: 'SENSORY-2',
            Title: 'Completed Sensory Audit',
            Description: 'Archived audit log.',
            Severity: 'Low',
            Priority: 'Low',
            StatusID: 'st-resolved',
            Status: 'Resolved',
            ReporterEmail: 'reporter@cheese-fed.org',
            AppScope: 'Sensory-Lab',
            __mj_CreatedAt: '2026-11-26T09:00:00Z',
            ResolvedAt: '2026-11-27T11:00:00Z',
        },
    ] as Array<Record<string, string | null>>,
}));

vi.mock('@memberjunction/core', async (importOriginal) => {
    const original = await importOriginal<typeof import('@memberjunction/core')>();
    return {
        ...original,
        Metadata: class {
            public get CurrentUser(): { Email?: string } | undefined {
                return mockState.email ? { Email: mockState.email } : undefined;
            }
        },
        RunView: class {
            public async RunView(): Promise<{ Success: boolean; Results: typeof mockState.rows }> {
                return { Success: true, Results: mockState.rows };
            }
        },
    };
});

import { MyIssuesPageComponent } from './my-issues.page';

let app: ApplicationRef;
const mountedRefs: Array<ComponentRef<MyIssuesPageComponent>> = [];

async function mountMyIssues(): Promise<{
    el: HTMLElement;
    instance: MyIssuesPageComponent;
    ref: ComponentRef<MyIssuesPageComponent>;
}> {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const ref = createComponent(MyIssuesPageComponent, {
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
    mockState.email = 'reporter@cheese-fed.org';
    mockState.rows = [
        {
            ID: 'iss-1',
            IssueNumber: 'APPELLATION-1',
            Title: 'PDO Comté 24-Month Labeling Dispute',
            Description: 'Conflicting origin seal on Lot 44.',
            Severity: 'Critical',
            Priority: 'Urgent',
            StatusID: 'st-new',
            Status: 'Reported',
            ReporterEmail: 'reporter@cheese-fed.org',
            AppScope: 'Appellation',
            __mj_CreatedAt: '2026-11-28T10:00:00Z',
            ResolvedAt: null,
        },
        {
            ID: 'iss-2',
            IssueNumber: 'SENSORY-2',
            Title: 'Completed Sensory Audit',
            Description: 'Archived audit log.',
            Severity: 'Low',
            Priority: 'Low',
            StatusID: 'st-resolved',
            Status: 'Resolved',
            ReporterEmail: 'reporter@cheese-fed.org',
            AppScope: 'Sensory-Lab',
            __mj_CreatedAt: '2026-11-26T09:00:00Z',
            ResolvedAt: '2026-11-27T11:00:00Z',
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

describe('MyIssuesPageComponent primitives adoption', () => {
    it('renders mj-surface (bare, frameless, padding=none), mj-card, mj-stat-tile, mj-row, mj-badge, and mj-icon with populated data', async () => {
        const { el, instance, ref } = await mountMyIssues();

        const surfaces = Array.from(el.querySelectorAll('mj-surface'));
        expect(surfaces.length).toBeGreaterThanOrEqual(2);
        for (const surface of surfaces) {
            expect(surface.classList.contains('mj-surface-bare')).toBe(true);
            expect(surface.classList.contains('mj-surface-frameless')).toBe(true);
        }
        expect(PAGE_SOURCE).toMatch(/<mj-surface\b[^>]*Level="bare"[^>]*\[Frameless\]="true"[^>]*Padding="none"/);

        expect(el.querySelectorAll('mj-card').length).toBeGreaterThanOrEqual(2);
        expect(el.querySelectorAll('mj-stat-tile')).toHaveLength(2);
        expect(el.querySelectorAll('mj-row')).toHaveLength(2);
        expect(el.querySelectorAll('mj-badge').length).toBeGreaterThanOrEqual(6);
        expect(el.querySelectorAll('mj-icon').length).toBeGreaterThanOrEqual(4);

        instance.SetTab('open');
        ref.changeDetectorRef.detectChanges();
        expect(instance.DisplayedIssues).toHaveLength(1);
        expect(el.querySelectorAll('mj-row')).toHaveLength(1);
    });

    it('renders mj-row, mj-badge, and mj-icon cleanly in the empty-list edge case', async () => {
        mockState.rows = [];
        const { el, instance } = await mountMyIssues();

        expect(instance.ReportedIssues).toHaveLength(0);
        expect(instance.OpenIssues).toHaveLength(0);
        expect(instance.DisplayedIssues).toHaveLength(0);

        const emptyRow = el.querySelector('mj-row.mji-empty-row');
        expect(emptyRow).not.toBeNull();
        expect(emptyRow?.querySelector('mj-icon')).not.toBeNull();
        expect(emptyRow?.querySelector('mj-badge')?.textContent?.trim()).toBe('0 items');
    });

    it('shows nothing when no current user email is identified', async () => {
        mockState.email = undefined;
        const { el, instance } = await mountMyIssues();

        expect(instance.ReportedIssues).toHaveLength(0);
        expect(el.querySelector('mj-row.mji-empty-row')).not.toBeNull();
    });

    it('mounts mj-report-issue and toggles report dialog cleanly', async () => {
        const { el, instance } = await mountMyIssues();
        const loadSpy = vi.spyOn(instance, 'LoadData');
        expect(el.querySelector('mj-report-issue')).not.toBeNull();
        expect(instance.ShowReportDialog).toBe(false);
        expect(instance.CurrentUserEmail).toBe('reporter@cheese-fed.org');

        instance.OpenReportDialog();
        expect(instance.ShowReportDialog).toBe(true);

        await instance.OnIssueReported();
        expect(instance.ShowReportDialog).toBe(false);
        expect(loadSpy).toHaveBeenCalledTimes(1);
        loadSpy.mockRestore();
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
