import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { MJGlobal } from '@memberjunction/global';
import { WIDGET_SURFACES } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart, DiscoverCompiledWidgets } from '@memberjunction/ng-dashboard-viewer';
import {
    ISSUES_MY_ASSIGNED_WIDGET_CLASS,
    ISSUES_OPEN_QUEUE_WIDGET_CLASS,
    IssuesMyAssignedWidgetComponent,
    IssuesOpenQueueWidgetComponent,
    LoadIssuesWidgets,
} from '../../public-api';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ANGULAR_PACKAGE_ROOT = resolve(__dirname, '../../..');
const REPO_ROOT = resolve(ANGULAR_PACKAGE_ROOT, '../..');

describe('Issues pluggable widgets registration, exports & documentation parity', () => {
    it('retains both standalone BaseDashboardPart registrations via LoadIssuesWidgets()', () => {
        LoadIssuesWidgets();

        const openQueueReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_OPEN_QUEUE_WIDGET_CLASS,
        );
        expect(openQueueReg).toBeDefined();
        expect(openQueueReg?.Key).toBe('IssuesOpenQueueWidget');
        expect(openQueueReg?.SubClass).toBe(IssuesOpenQueueWidgetComponent);

        const myAssignedReg = MJGlobal.Instance.ClassFactory.GetRegistration(
            BaseDashboardPart,
            ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        );
        expect(myAssignedReg).toBeDefined();
        expect(myAssignedReg?.Key).toBe('IssuesMyAssignedWidget');
        expect(myAssignedReg?.SubClass).toBe(IssuesMyAssignedWidgetComponent);

        const discovered = DiscoverCompiledWidgets(BaseDashboardPart);
        expect(discovered.some((entry) => entry.CompiledWidgetClassName === 'IssuesOpenQueueWidget')).toBe(true);
        expect(discovered.some((entry) => entry.CompiledWidgetClassName === 'IssuesMyAssignedWidget')).toBe(true);
    });

    it('enforces canonical WIDGET_SURFACES on every registered widget and rejects mobile', () => {
        const widgets = [
            IssuesOpenQueueWidgetComponent.WidgetDiscoveryMetadata,
            IssuesMyAssignedWidgetComponent.WidgetDiscoveryMetadata,
        ];

        for (const meta of widgets) {
            expect(meta.kind).toBe('compiled-angular');
            expect(meta.Kind).toBe('compiled-angular');
            expect(meta.sourceApp).toBe('Issues');
            expect(meta.supportedSurfaces).toEqual(meta.SupportedSurfaces);
            for (const surface of meta.supportedSurfaces) {
                expect(WIDGET_SURFACES).toContain(surface);
                expect(String(surface)).not.toBe('mobile');
            }
        }
    });

    it('exports widgets and LoadIssuesWidgets() from public-api.ts and excludes widgets from all NgModules', () => {
        const publicApi = readFileSync(resolve(ANGULAR_PACKAGE_ROOT, 'src/public-api.ts'), 'utf8');
        expect(publicApi).toContain('IssuesOpenQueueWidgetComponent');
        expect(publicApi).toContain('IssuesMyAssignedWidgetComponent');
        expect(publicApi).toContain('LoadIssuesWidgets');
        expect(publicApi).toMatch(/LoadBizAppsIssuesClient\(\):\s*void\s*\{[\s\S]*?LoadIssuesWidgets\(\)/);

        const issuesModule = readFileSync(resolve(ANGULAR_PACKAGE_ROOT, 'src/lib/issues.module.ts'), 'utf8');
        expect(issuesModule).not.toContain('IssuesOpenQueueWidgetComponent');
        expect(issuesModule).not.toContain('IssuesMyAssignedWidgetComponent');
    });

    it('declares @memberjunction/ng-dashboard-viewer in packages/Angular/package.json and matches README & changeset', () => {
        const pkg = JSON.parse(readFileSync(resolve(ANGULAR_PACKAGE_ROOT, 'package.json'), 'utf8')) as {
            peerDependencies?: Record<string, string>;
        };
        expect(pkg.peerDependencies?.['@memberjunction/ng-dashboard-viewer']).toBeDefined();
        expect(pkg.peerDependencies?.['@memberjunction/interactive-component-types']).toBeDefined();
        expect(pkg.peerDependencies?.['@memberjunction/ui-primitives-core']).toBeDefined();

        const readme = readFileSync(resolve(ANGULAR_PACKAGE_ROOT, 'README.md'), 'utf8');
        expect(readme).toContain('IssuesOpenQueueWidget');
        expect(readme).toContain('IssuesOpenQueueWidgetComponent');
        expect(readme).toContain('fa-solid fa-bug');
        expect(readme).toContain("['home', 'dashboard', 'desktop-widget']");

        expect(readme).toContain('IssuesMyAssignedWidget');
        expect(readme).toContain('IssuesMyAssignedWidgetComponent');
        expect(readme).toContain('fa-solid fa-list-check');
        expect(readme).toContain("['home', 'dashboard', 'tray', 'companion']");

        const changeset = readFileSync(
            resolve(REPO_ROOT, '.changeset/s6-issues-pluggable-widgets.md'),
            'utf8',
        );
        expect(changeset).toContain('"@mj-biz-apps/issues-ng": minor');
        expect(changeset).toContain('IssuesOpenQueueWidgetComponent');
        expect(changeset).toContain('IssuesMyAssignedWidgetComponent');
        expect(changeset).toContain('LoadIssuesWidgets()');
    });
});
