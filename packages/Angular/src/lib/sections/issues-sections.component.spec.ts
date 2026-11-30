// @vitest-environment jsdom
import '@angular/compiler';
import { Component } from '@angular/core';
import { TestBed, getTestBed } from '@angular/core/testing';
import { BrowserTestingModule, platformBrowserTesting } from '@angular/platform-browser/testing';
import type { ResourceData } from '@memberjunction/core-entities';
import { MJGlobal } from '@memberjunction/global';
import { BaseResourceComponent, NavigationService } from '@memberjunction/ng-shared';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { IssueTriagePageComponent } from '../pages/issue-triage.page';
import { IssueTypesPageComponent } from '../pages/issue-types.page';
import { IssuesDashboardPageComponent } from '../pages/issues-dashboard.page';
import { MyIssuesPageComponent } from '../pages/my-issues.page';
import {
    IssueTriageSectionResource,
    IssueTypesSectionResource,
    IssuesSectionResource,
    LoadIssuesSectionResources,
    MyIssuesSectionResource,
} from './issues-sections.component';

@Component({ standalone: true, selector: 'bizapps-issues-dashboard-page', template: '<div class="stub-dashboard-page"></div>' })
class DashboardPageStubComponent {}

@Component({ standalone: true, selector: 'bizapps-my-issues-page', template: '<div class="stub-my-issues-page"></div>' })
class MyIssuesPageStubComponent {}

@Component({ standalone: true, selector: 'bizapps-issue-triage-page', template: '<div class="stub-triage-page"></div>' })
class TriagePageStubComponent {}

@Component({ standalone: true, selector: 'bizapps-issue-types-page', template: '<div class="stub-types-page"></div>' })
class TypesPageStubComponent {}

interface SubscribableStub<T> {
    pipe(): SubscribableStub<T>;
    subscribe(next?: (value: T) => void): { unsubscribe(): void };
}

function createSubscribable<T>(initialValue?: T, emitOnSubscribe = false): SubscribableStub<T> {
    return {
        pipe() {
            return this;
        },
        subscribe(next?: (value: T) => void) {
            if (emitOnSubscribe && next && initialValue !== undefined) {
                next(initialValue);
            }
            return { unsubscribe: () => {} };
        },
    };
}

function createNavStub() {
    return {
        QueryParamChanged$: createSubscribable<Record<string, string>>(),
        ResourceReattached$: createSubscribable<object>(),
        ObserveTabQueryParams: () => createSubscribable<Record<string, string>>({}, true),
        IsTabShowingResource: () => true,
        GetTabQueryParams: () => ({}),
        UpdateTabQueryParams: vi.fn(),
        OpenNavItemByName: vi.fn(),
    };
}

const EMPTY_RESOURCE_DATA = {} as ResourceData;

beforeAll(() => {
    try {
        getTestBed().initTestEnvironment(BrowserTestingModule, platformBrowserTesting());
    } catch {
        // Test environment already initialized in this worker
    }
});

describe('Issues Section Resources', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('registers all four BaseResourceComponent drivers in MJGlobal ClassFactory', () => {
        LoadIssuesSectionResources();

        const drivers = [
            'IssuesSectionResource',
            'MyIssuesSectionResource',
            'IssueTriageSectionResource',
            'IssueTypesSectionResource',
        ] as const;

        for (const driver of drivers) {
            const registration = MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, driver);
            expect(registration).toBeDefined();
        }
    });

    it('renders mj-surface bare frameless wrapper, fires NotifyLoadComplete, and exposes metadata for IssuesSectionResource', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: NavigationService, useValue: createNavStub() }],
        });
        TestBed.overrideComponent(IssuesSectionResource, {
            remove: { imports: [IssuesDashboardPageComponent] },
            add: { imports: [DashboardPageStubComponent] },
        });

        const fixture = TestBed.createComponent(IssuesSectionResource);
        const component = fixture.componentInstance;
        const loadSpy = vi.fn();
        component.LoadCompleteEvent = loadSpy;

        fixture.detectChanges();

        expect(loadSpy).toHaveBeenCalledTimes(1);
        expect(component.LoadComplete).toBe(true);

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-page-layout')).not.toBeNull();
        const surface = host.querySelector('mj-page-layout > mj-surface.mji-section-surface');
        expect(surface).not.toBeNull();
        expect(surface?.classList.contains('mj-surface-bare')).toBe(true);
        expect(surface?.classList.contains('mj-surface-frameless')).toBe(true);
        expect(host.querySelector('.stub-dashboard-page')).not.toBeNull();

        expect(await component.GetResourceDisplayName(EMPTY_RESOURCE_DATA)).toBe('Issues');
        expect(await component.GetResourceIconClass(EMPTY_RESOURCE_DATA)).toBe('fa-solid fa-bug');
    });

    it('renders mj-page-layout and mj-surface wrapper and fires NotifyLoadComplete for MyIssuesSectionResource', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: NavigationService, useValue: createNavStub() }],
        });
        TestBed.overrideComponent(MyIssuesSectionResource, {
            remove: { imports: [MyIssuesPageComponent] },
            add: { imports: [MyIssuesPageStubComponent] },
        });

        const fixture = TestBed.createComponent(MyIssuesSectionResource);
        const component = fixture.componentInstance;
        const loadSpy = vi.fn();
        component.LoadCompleteEvent = loadSpy;

        fixture.detectChanges();

        expect(loadSpy).toHaveBeenCalledTimes(1);
        expect(component.LoadComplete).toBe(true);

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-page-layout')).not.toBeNull();
        expect(host.querySelector('mj-page-layout > mj-surface.mji-section-surface.mj-surface-bare.mj-surface-frameless')).not.toBeNull();
        expect(host.querySelector('.stub-my-issues-page')).not.toBeNull();

        expect(await component.GetResourceDisplayName(EMPTY_RESOURCE_DATA)).toBe('My Issues');
        expect(await component.GetResourceIconClass(EMPTY_RESOURCE_DATA)).toBe('fa-solid fa-user-shield');
    });

    it('renders mj-page-layout and mj-surface wrapper and fires NotifyLoadComplete for IssueTriageSectionResource', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: NavigationService, useValue: createNavStub() }],
        });
        TestBed.overrideComponent(IssueTriageSectionResource, {
            remove: { imports: [IssueTriagePageComponent] },
            add: { imports: [TriagePageStubComponent] },
        });

        const fixture = TestBed.createComponent(IssueTriageSectionResource);
        const component = fixture.componentInstance;
        const loadSpy = vi.fn();
        component.LoadCompleteEvent = loadSpy;

        fixture.detectChanges();

        expect(loadSpy).toHaveBeenCalledTimes(1);
        expect(component.LoadComplete).toBe(true);

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-page-layout')).not.toBeNull();
        expect(host.querySelector('mj-page-layout > mj-surface.mji-section-surface.mj-surface-bare.mj-surface-frameless')).not.toBeNull();
        expect(host.querySelector('.stub-triage-page')).not.toBeNull();

        expect(await component.GetResourceDisplayName(EMPTY_RESOURCE_DATA)).toBe('Triage & SLAs');
        expect(await component.GetResourceIconClass(EMPTY_RESOURCE_DATA)).toBe('fa-solid fa-stopwatch-20');
    });

    it('renders mj-page-layout and mj-surface wrapper and fires NotifyLoadComplete for IssueTypesSectionResource', async () => {
        TestBed.configureTestingModule({
            providers: [{ provide: NavigationService, useValue: createNavStub() }],
        });
        TestBed.overrideComponent(IssueTypesSectionResource, {
            remove: { imports: [IssueTypesPageComponent] },
            add: { imports: [TypesPageStubComponent] },
        });

        const fixture = TestBed.createComponent(IssueTypesSectionResource);
        const component = fixture.componentInstance;
        const loadSpy = vi.fn();
        component.LoadCompleteEvent = loadSpy;

        fixture.detectChanges();

        expect(loadSpy).toHaveBeenCalledTimes(1);
        expect(component.LoadComplete).toBe(true);

        const host = fixture.nativeElement as HTMLElement;
        expect(host.querySelector('mj-page-layout')).not.toBeNull();
        expect(host.querySelector('mj-page-layout > mj-surface.mji-section-surface.mj-surface-bare.mj-surface-frameless')).not.toBeNull();
        expect(host.querySelector('.stub-types-page')).not.toBeNull();

        expect(await component.GetResourceDisplayName(EMPTY_RESOURCE_DATA)).toBe('Types & Workflows');
        expect(await component.GetResourceIconClass(EMPTY_RESOURCE_DATA)).toBe('fa-solid fa-tags');
    });
});
