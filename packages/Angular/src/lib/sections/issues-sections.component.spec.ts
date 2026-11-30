import '@angular/compiler';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ChangeDetectorRef, Injector, reflectComponentType, runInInjectionContext, ɵresolveComponentResources } from '@angular/core';
import { EMPTY } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';
import { ResourceData } from '@memberjunction/core-entities';
import { MJGlobal } from '@memberjunction/global';
import { BaseFormComponent } from '@memberjunction/ng-base-forms';
import { BaseResourceComponent, NavigationService } from '@memberjunction/ng-shared';
import { ComputeSurfaceProps } from '@memberjunction/ui-primitives-core/core';
import { LoadBizAppsIssuesClient } from '../../public-api.js';
import {
    IssuesSectionResource,
    IssueTriageSectionResource,
    IssueTypesSectionResource,
    LoadIssuesSectionResources,
    MyIssuesSectionResource,
} from './issues-sections.component.js';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const SOURCE_PATH = resolve(CURRENT_DIR, 'issues-sections.component.ts');

function instantiateResource<T extends BaseResourceComponent>(Ctor: new () => T): {
    instance: T;
    notifyLoadComplete: ReturnType<typeof vi.fn>;
} {
    const notifyLoadComplete = vi.fn();
    const injector = Injector.create({
        providers: [
            {
                provide: NavigationService,
                useValue: {
                    QueryParamChanged$: EMPTY,
                    ObserveTabQueryParams: () => EMPTY,
                    IsTabShowingResource: () => false,
                    UpdateTabQueryParams: () => false,
                },
            },
            {
                provide: ChangeDetectorRef,
                useValue: { markForCheck: vi.fn(), detectChanges: vi.fn() },
            },
        ],
    });
    const instance = runInInjectionContext(injector, () => new Ctor());
    Object.defineProperty(instance, 'NotifyLoadComplete', {
        value: notifyLoadComplete,
        configurable: true,
    });
    return { instance, notifyLoadComplete };
}

describe('issues-sections.component.ts — Section Resources & Primitives Wrappers', () => {
    it('wraps every section resource in a bare, frameless, no-padding mj-surface with no extra outer mj-card wrapper', async () => {
        await ɵresolveComponentResources((url) => {
            const rel = url.replace(/^\.\//, '');
            const candidate = resolve(CURRENT_DIR, '../components/report-issue', rel);
            const fallback = url.endsWith('.css') ? '' : '<div></div>';
            return Promise.resolve({
                text: async () => (existsSync(candidate) ? readFileSync(candidate, 'utf8') : fallback),
            });
        });
        const source = readFileSync(SOURCE_PATH, 'utf8');
        expect(source).toContain("from '@memberjunction/ui-primitives-core/angular'");
        expect(source).toContain('MJSurfaceComponent');
        expect(source).not.toContain('<mj-card');
        expect(source).not.toContain('MJCardComponent');
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\brgba?\s*\(|\bhsla?\s*\(/i);

        const bareSurfaces = source.match(/<mj-surface\b[^>]*>/g) ?? [];
        expect(bareSurfaces).toHaveLength(4);
        for (const tag of bareSurfaces) {
            expect(tag).toContain('Level="bare"');
            expect(tag).toContain('[Frameless]="true"');
            expect(tag).toContain('Padding="none"');
        }

        const bareProps = ComputeSurfaceProps({ Level: 'bare', Frameless: true, Padding: 'none' });
        expect(bareProps.IsFrameless).toBe(true);
        expect(bareProps.SafeLevel).toBe('bare');
        expect(bareProps.SafePadding).toBe('none');
        expect(bareProps.ClassName).toBe('mj-surface mj-surface-bare mj-surface-frameless');

        for (const [ResourceClass, expectedSelector] of [
            [IssuesSectionResource, 'bizapps-issues-section-resource'],
            [MyIssuesSectionResource, 'bizapps-my-issues-section-resource'],
            [IssueTriageSectionResource, 'bizapps-issue-triage-section-resource'],
            [IssueTypesSectionResource, 'bizapps-issue-types-section-resource'],
        ] as const) {
            const mirror = reflectComponentType(ResourceClass);
            expect(mirror).not.toBeNull();
            expect(mirror?.isStandalone).toBe(true);
            expect(mirror?.selector).toBe(expectedSelector);
        }
    });

    it('retains ClassFactory BaseResourceComponent and BaseFormComponent registrations', () => {
        LoadBizAppsIssuesClient();
        LoadIssuesSectionResources();

        for (const driverClass of [
            'IssuesSectionResource',
            'MyIssuesSectionResource',
            'IssueTriageSectionResource',
            'IssueTypesSectionResource',
        ]) {
            expect(
                MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, driverClass),
                `Missing BaseResourceComponent registration for ${driverClass}`,
            ).toBeDefined();
        }

        for (const entityName of [
            'MJ_BizApps_Issues: Issues',
            'MJ_BizApps_Issues: Issue Comments',
            'MJ_BizApps_Issues: Issue Number Sequences',
            'MJ_BizApps_Issues: Issue Status',
            'MJ_BizApps_Issues: Issue Types',
        ]) {
            expect(
                MJGlobal.Instance.ClassFactory.GetRegistration(BaseFormComponent, entityName),
                `Missing BaseFormComponent registration for ${entityName}`,
            ).toBeDefined();
        }
    });

    it('preserves NotifyLoadComplete() and resource metadata on all 4 section resources', async () => {
        const dummyData = new ResourceData();
        const cases = [
            { Ctor: IssuesSectionResource, name: 'Issues', icon: 'fa-solid fa-bug' },
            { Ctor: MyIssuesSectionResource, name: 'My Issues', icon: 'fa-solid fa-user-shield' },
            { Ctor: IssueTriageSectionResource, name: 'Triage & SLAs', icon: 'fa-solid fa-stopwatch-20' },
            { Ctor: IssueTypesSectionResource, name: 'Types & Workflows', icon: 'fa-solid fa-tags' },
        ];

        for (const { Ctor, name, icon } of cases) {
            const { instance, notifyLoadComplete } = instantiateResource(Ctor);
            instance.ngOnInit();
            expect(notifyLoadComplete).toHaveBeenCalledTimes(1);
            expect(await instance.GetResourceDisplayName(dummyData)).toBe(name);
            expect(await instance.GetResourceIconClass(dummyData)).toBe(icon);
            instance.ngOnDestroy();
        }
    });
});
