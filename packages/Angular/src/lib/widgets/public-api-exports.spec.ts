import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MJGlobal } from '@memberjunction/global';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import { describe, expect, it } from 'vitest';
import {
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_MY_ASSIGNED_WIDGET_METADATA,
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_WIDGET_METADATA,
    IssuesModule,
    IssuesMyAssignedWidgetComponent,
    IssuesOpenQueueWidgetComponent,
    LoadBizAppsIssuesClient,
    LoadIssuesMyAssignedWidget,
    LoadIssuesOpenQueueWidget,
    LoadIssuesWidgets,
} from '../../public-api';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const PUBLIC_API_PATH = resolve(CURRENT_DIR, '../../public-api.ts');

describe('public-api.ts Pluggable Widget Exports & Retention', () => {
    it('AC-3: exports both widget classes, metadata constants, and loader helpers from public-api.ts', () => {
        expect(IssuesOpenQueueWidgetComponent).toBeDefined();
        expect(IssuesMyAssignedWidgetComponent).toBeDefined();
        expect(ISSUES_OPEN_QUEUE_WIDGET_CLASS).toBe('IssuesOpenQueueWidget');
        expect(ISSUES_MY_ASSIGNED_WIDGET_CLASS).toBe('IssuesMyAssignedWidget');
        expect(ISSUES_OPEN_QUEUE_WIDGET_METADATA).toBe(
            IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata,
        );
        expect(ISSUES_MY_ASSIGNED_WIDGET_METADATA).toBe(
            IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata,
        );
        expect(typeof LoadIssuesOpenQueueWidget).toBe('function');
        expect(typeof LoadIssuesMyAssignedWidget).toBe('function');
        expect(typeof LoadIssuesWidgets).toBe('function');
        expect(typeof LoadBizAppsIssuesClient).toBe('function');
        expect(IssuesModule).toBeDefined();
    });

    it('retains both BaseDashboardPart registrations when LoadBizAppsIssuesClient() executes', () => {
        LoadBizAppsIssuesClient();

        const openQueueReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'IssuesOpenQueueWidget',
        );
        const myAssignedReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'IssuesMyAssignedWidget',
        );
        expect(openQueueReg?.SubClass).toBe(IssuesOpenQueueWidgetComponent);
        expect(myAssignedReg?.SubClass).toBe(IssuesMyAssignedWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        const ids = new Set(discovered.map((w) => w.CompiledWidgetClassName));
        expect(ids.has('IssuesOpenQueueWidget')).toBe(true);
        expect(ids.has('IssuesMyAssignedWidget')).toBe(true);
    });

    it('does not re-export external MJ or UI primitive packages from public-api.ts', () => {
        const publicApiSource = readFileSync(PUBLIC_API_PATH, 'utf8');
        expect(publicApiSource).toContain("export * from './lib/widgets';");
        expect(publicApiSource).toContain('LoadIssuesWidgets()');
        expect(publicApiSource).not.toContain('@memberjunction/ng-dashboard-viewer');
        expect(publicApiSource).not.toContain('@memberjunction/ui-primitives-core');
    });
});
