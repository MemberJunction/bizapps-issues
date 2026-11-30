import { describe, expect, it } from 'vitest';
import { MJGlobal } from '@memberjunction/global';
import { BaseDashboardPart } from '@memberjunction/ng-dashboard-viewer';
import * as publicApi from '../../public-api';

describe('Issues Angular Public API & Standalone Widget Retention', () => {
    it('exports both widget components, metadata descriptors, and LoadIssuesWidgets from public-api.ts', () => {
        expect(publicApi.IssuesOpenQueueWidgetComponent).toBeDefined();
        expect(publicApi.IssuesMyAssignedWidgetComponent).toBeDefined();
        expect(publicApi.ISSUES_OPEN_QUEUE_WIDGET_METADATA).toBeDefined();
        expect(publicApi.ISSUES_MY_ASSIGNED_WIDGET_METADATA).toBeDefined();
        expect(typeof publicApi.LoadIssuesWidgets).toBe('function');
        expect(typeof publicApi.LoadBizAppsIssuesClient).toBe('function');
    });

    it('retains both widgets in ClassFactory when LoadBizAppsIssuesClient is invoked', () => {
        publicApi.LoadBizAppsIssuesClient();

        const openQueueReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'IssuesOpenQueueWidget',
        );
        const myAssignedReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            'IssuesMyAssignedWidget',
        );

        expect(openQueueReg?.SubClass).toBe(publicApi.IssuesOpenQueueWidgetComponent);
        expect(myAssignedReg?.SubClass).toBe(publicApi.IssuesMyAssignedWidgetComponent);
    });

    it('keeps both widgets standalone and absent from all NgModule declarations and exports', () => {
        const openQueueCmp = Reflect.get(publicApi.IssuesOpenQueueWidgetComponent, 'ɵcmp');
        const myAssignedCmp = Reflect.get(publicApi.IssuesMyAssignedWidgetComponent, 'ɵcmp');
        expect(Reflect.get(Object(openQueueCmp), 'standalone')).toBe(true);
        expect(Reflect.get(Object(myAssignedCmp), 'standalone')).toBe(true);

        for (const mod of [
            publicApi.IssuesModule,
            publicApi.GeneratedFormsModule,
            publicApi.CustomFormsModule,
        ]) {
            const ngMod = Reflect.get(mod, 'ɵmod');
            const declarations = Reflect.get(Object(ngMod), 'declarations');
            const exportsList = Reflect.get(Object(ngMod), 'exports');

            if (Array.isArray(declarations)) {
                expect(declarations).not.toContain(publicApi.IssuesOpenQueueWidgetComponent);
                expect(declarations).not.toContain(publicApi.IssuesMyAssignedWidgetComponent);
            }
            if (Array.isArray(exportsList)) {
                expect(exportsList).not.toContain(publicApi.IssuesOpenQueueWidgetComponent);
                expect(exportsList).not.toContain(publicApi.IssuesMyAssignedWidgetComponent);
            }
        }
    });
});
