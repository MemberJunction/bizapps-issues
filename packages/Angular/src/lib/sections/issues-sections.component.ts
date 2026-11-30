import { Component, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RegisterClass } from '@memberjunction/global';
import { BaseResourceComponent } from '@memberjunction/ng-shared';
import { MJPageLayoutComponent } from '@memberjunction/ng-ui-components';
import type { ResourceData } from '@memberjunction/core-entities';
import {
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { IssuesDashboardPageComponent } from '../pages/issues-dashboard.page';
import { MyIssuesPageComponent } from '../pages/my-issues.page';
import { IssueTriagePageComponent } from '../pages/issue-triage.page';
import { IssueTypesPageComponent } from '../pages/issue-types.page';

const SECTION_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

mj-page-layout > * {
    flex: 1 1 auto;
    min-height: 0;
    display: block;
    height: 100%;
}

.mji-section-surface {
    width: 100%;
    height: 100%;
    min-height: 0;
    gap: var(--mj-space-0);
}

.mji-section-body {
    width: 100%;
    height: 100%;
    min-height: 0;
    gap: var(--mj-space-0);
}
`;

/**
 * 1. Issues Section Resource — Main Issues Dashboard Tab
 */
@Component({
    selector: 'bizapps-issues-section-resource',
    standalone: true,
    imports: [CommonModule, MJPageLayoutComponent, MJSurfaceComponent, MJSurfaceBodyDirective, IssuesDashboardPageComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-page-layout>
            <mj-surface class="mji-section-surface" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody class="mji-section-body">
                    <bizapps-issues-dashboard-page></bizapps-issues-dashboard-page>
                </div>
            </mj-surface>
        </mj-page-layout>
    `,
    styles: [SECTION_CSS],
})
@RegisterClass(BaseResourceComponent, 'IssuesSectionResource')
export class IssuesSectionResource extends BaseResourceComponent {
    override ngOnInit(): void {
        super.ngOnInit();
        this.NotifyLoadComplete();
    }

    async GetResourceDisplayName(_data: ResourceData): Promise<string> {
        return 'Issues';
    }

    async GetResourceIconClass(_data: ResourceData): Promise<string> {
        return 'fa-solid fa-bug';
    }
}

/**
 * 2. My Issues Section Resource — User Assigned / Reported Tab
 */
@Component({
    selector: 'bizapps-my-issues-section-resource',
    standalone: true,
    imports: [CommonModule, MJPageLayoutComponent, MJSurfaceComponent, MJSurfaceBodyDirective, MyIssuesPageComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-page-layout>
            <mj-surface class="mji-section-surface" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody class="mji-section-body">
                    <bizapps-my-issues-page></bizapps-my-issues-page>
                </div>
            </mj-surface>
        </mj-page-layout>
    `,
    styles: [SECTION_CSS],
})
@RegisterClass(BaseResourceComponent, 'MyIssuesSectionResource')
export class MyIssuesSectionResource extends BaseResourceComponent {
    override ngOnInit(): void {
        super.ngOnInit();
        this.NotifyLoadComplete();
    }

    async GetResourceDisplayName(_data: ResourceData): Promise<string> {
        return 'My Issues';
    }

    async GetResourceIconClass(_data: ResourceData): Promise<string> {
        return 'fa-solid fa-user-shield';
    }
}

/**
 * 3. Triage & SLAs Section Resource — Defect Escalation & SLA Tab
 */
@Component({
    selector: 'bizapps-issue-triage-section-resource',
    standalone: true,
    imports: [CommonModule, MJPageLayoutComponent, MJSurfaceComponent, MJSurfaceBodyDirective, IssueTriagePageComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-page-layout>
            <mj-surface class="mji-section-surface" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody class="mji-section-body">
                    <bizapps-issue-triage-page></bizapps-issue-triage-page>
                </div>
            </mj-surface>
        </mj-page-layout>
    `,
    styles: [SECTION_CSS],
})
@RegisterClass(BaseResourceComponent, 'IssueTriageSectionResource')
export class IssueTriageSectionResource extends BaseResourceComponent {
    override ngOnInit(): void {
        super.ngOnInit();
        this.NotifyLoadComplete();
    }

    async GetResourceDisplayName(_data: ResourceData): Promise<string> {
        return 'Triage & SLAs';
    }

    async GetResourceIconClass(_data: ResourceData): Promise<string> {
        return 'fa-solid fa-stopwatch-20';
    }
}

/**
 * 4. Issue Types Section Resource — Types & Workflows Tab
 */
@Component({
    selector: 'bizapps-issue-types-section-resource',
    standalone: true,
    imports: [CommonModule, MJPageLayoutComponent, MJSurfaceComponent, MJSurfaceBodyDirective, IssueTypesPageComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-page-layout>
            <mj-surface class="mji-section-surface" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody class="mji-section-body">
                    <bizapps-issue-types-page></bizapps-issue-types-page>
                </div>
            </mj-surface>
        </mj-page-layout>
    `,
    styles: [SECTION_CSS],
})
@RegisterClass(BaseResourceComponent, 'IssueTypesSectionResource')
export class IssueTypesSectionResource extends BaseResourceComponent {
    override ngOnInit(): void {
        super.ngOnInit();
        this.NotifyLoadComplete();
    }

    async GetResourceDisplayName(_data: ResourceData): Promise<string> {
        return 'Types & Workflows';
    }

    async GetResourceIconClass(_data: ResourceData): Promise<string> {
        return 'fa-solid fa-tags';
    }
}

/**
 * Tree-shaking prevention anchor
 */
export function LoadIssuesSectionResources(): void {
    void IssuesSectionResource;
    void MyIssuesSectionResource;
    void IssueTriageSectionResource;
    void IssueTypesSectionResource;
}
