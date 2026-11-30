// @vitest-environment jsdom
import '@angular/compiler';
import {
    createComponent,
    provideZonelessChangeDetection,
    type ApplicationRef,
    type ComponentRef,
    type Type,
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { Subject } from 'rxjs';
import { MJGlobal } from '@memberjunction/global';
import type { ResourceData } from '@memberjunction/core-entities';
import { BaseResourceComponent, NavigationService } from '@memberjunction/ng-shared';

const HERE = dirname(fileURLToPath(import.meta.url));
const SECTIONS_SOURCE = readFileSync(resolve(HERE, 'issues-sections.component.ts'), 'utf8');
const APP_METADATA_RAW = readFileSync(resolve(HERE, '../../../../../metadata/applications/.issues-application.json'), 'utf8');

const mockSectionRows = vi.hoisted(() => ({
    rows: [
        {
            ID: 'iss-1',
            IssueNumber: 'APPELLATION-1',
            Title: 'PDO Comté Labeling Dispute',
            Description: 'Conflicting origin seal.',
            Severity: 'Critical',
            Priority: 'Urgent',
            StatusID: 'st-new',
            Status: 'Reported',
            ReporterEmail: 'director@cheese-fed.org',
            AppScope: 'Appellation',
            __mj_CreatedAt: '2026-11-28T10:00:00Z',
            ResolvedAt: null,
        },
    ],
}));

vi.mock('@memberjunction/core', async (importOriginal) => {
    const original = await importOriginal<typeof import('@memberjunction/core')>();
    return {
        ...original,
        Metadata: class {
            public get CurrentUser(): { Email?: string } {
                return { Email: 'director@cheese-fed.org' };
            }
        },
        RunView: class {
            public async RunView(): Promise<{ Success: boolean; Results: typeof mockSectionRows.rows }> {
                return { Success: true, Results: mockSectionRows.rows };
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
                ],
                IssueTypes: [
                    { ID: 'tp-bug', Name: 'Bug', DefaultPriority: 'High' },
                ],
            },
        },
    };
});

import {
    IssuesSectionResource,
    MyIssuesSectionResource,
    IssueTriageSectionResource,
    IssueTypesSectionResource,
    LoadIssuesSectionResources,
} from './issues-sections.component';

let app: ApplicationRef;
const mountedRefs: Array<ComponentRef<BaseResourceComponent>> = [];

async function mountSection<T extends BaseResourceComponent>(componentClass: Type<T>): Promise<{
    el: HTMLElement;
    instance: T;
    ref: ComponentRef<T>;
}> {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const ref = createComponent(componentClass, {
        environmentInjector: app.injector,
        hostElement: host,
    });
    mountedRefs.push(ref);
    app.attachView(ref.hostView);
    ref.changeDetectorRef.detectChanges();
    await Promise.resolve();
    ref.changeDetectorRef.detectChanges();
    return { el: host, instance: ref.instance, ref };
}

beforeAll(async () => {
    LoadIssuesSectionResources();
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

describe('issues-sections.component.ts BaseResourceComponent & primitives adoption', () => {
    it('preserves @RegisterClass registrations and matches DefaultNavItems DriverClass parity', () => {
        const expectedDrivers = [
            'IssuesSectionResource',
            'MyIssuesSectionResource',
            'IssueTriageSectionResource',
            'IssueTypesSectionResource',
        ];

        for (const driverClass of expectedDrivers) {
            const reg = MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, driverClass);
            expect(reg).toBeDefined();
        }

        const appMeta = JSON.parse(APP_METADATA_RAW) as Array<{
            fields?: { DefaultNavItems?: Array<{ DriverClass?: string }> };
        }>;
        const navDrivers = (appMeta[0]?.fields?.DefaultNavItems ?? []).map(item => item.DriverClass);
        expect(navDrivers).toEqual(expectedDrivers);
    });

    it('renders mj-page-layout, bare frameless mj-surface, and all 6 primitives in IssuesSectionResource', async () => {
        const { el, instance } = await mountSection(IssuesSectionResource);

        expect(el.querySelector('mj-page-layout')).not.toBeNull();
        const surfaces = Array.from(el.querySelectorAll('mj-surface'));
        expect(surfaces.length).toBeGreaterThanOrEqual(3);
        for (const surface of surfaces) {
            expect(surface.classList.contains('mj-surface-bare')).toBe(true);
            expect(surface.classList.contains('mj-surface-frameless')).toBe(true);
        }
        expect(el.querySelector('mj-card')).not.toBeNull();
        expect(el.querySelectorAll('mj-stat-tile').length).toBe(5);
        expect(el.querySelector('mj-badge')).not.toBeNull();
        expect(el.querySelector('mj-row')).not.toBeNull();
        expect(el.querySelector('mj-icon')).not.toBeNull();

        const dummyData = {} as ResourceData;
        expect(await instance.GetResourceDisplayName(dummyData)).toBe('Issues');
        expect(await instance.GetResourceIconClass(dummyData)).toMatch(/^fa-solid fa-/);
    });

    it('renders mj-page-layout, mj-surface, and primitives in MyIssuesSectionResource and IssueTriageSectionResource', async () => {
        const myMounted = await mountSection(MyIssuesSectionResource);
        expect(myMounted.el.querySelector('mj-page-layout')).not.toBeNull();
        expect(myMounted.el.querySelector('mj-surface.mj-surface-bare.mj-surface-frameless')).not.toBeNull();
        expect(myMounted.el.querySelector('mj-card')).not.toBeNull();
        expect(myMounted.el.querySelector('mj-stat-tile')).not.toBeNull();
        expect(myMounted.el.querySelector('mj-badge')).not.toBeNull();
        expect(myMounted.el.querySelector('mj-row')).not.toBeNull();
        expect(myMounted.el.querySelector('mj-icon')).not.toBeNull();

        const triageMounted = await mountSection(IssueTriageSectionResource);
        expect(triageMounted.el.querySelector('mj-page-layout')).not.toBeNull();
        expect(triageMounted.el.querySelector('mj-surface.mj-surface-bare.mj-surface-frameless')).not.toBeNull();
        expect(triageMounted.el.querySelector('mj-card')).not.toBeNull();
        expect(triageMounted.el.querySelector('mj-stat-tile')).not.toBeNull();
        expect(triageMounted.el.querySelector('mj-badge')).not.toBeNull();
        expect(triageMounted.el.querySelector('mj-row')).not.toBeNull();
        expect(triageMounted.el.querySelector('mj-icon')).not.toBeNull();

        const typesMounted = await mountSection(IssueTypesSectionResource);
        expect(typesMounted.el.querySelector('mj-page-layout')).not.toBeNull();
        expect(typesMounted.el.querySelector('mj-surface.mj-surface-bare.mj-surface-frameless')).not.toBeNull();
    });

    it('preserves NotifyLoadComplete calls, fa-solid icons only, and semantic --mj-* styling', async () => {
        const notifySpy = vi.spyOn(IssuesSectionResource.prototype, 'NotifyLoadComplete');
        await mountSection(IssuesSectionResource);
        expect(notifySpy).toHaveBeenCalledTimes(1);
        notifySpy.mockRestore();

        expect(SECTIONS_SOURCE).toContain('<mj-page-layout>');
        expect(SECTIONS_SOURCE).toMatch(/<mj-surface\b[^>]*Level="bare"[^>]*\[Frameless\]="true"[^>]*Padding="none"/);
        expect(SECTIONS_SOURCE).not.toMatch(/:\s*any\b|\bas\s+any\b|<any>/);
        expect(SECTIONS_SOURCE).not.toMatch(/\.Get\(|\.Set\(/);
        expect(SECTIONS_SOURCE).not.toContain('localStorage');
        expect(SECTIONS_SOURCE).not.toMatch(/\bfa-(?:light|duotone|thin|sharp|brands)\b/);
        expect(SECTIONS_SOURCE).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    });
});
