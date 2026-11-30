import { describe, expect, it, vi } from 'vitest';
import { RunView } from '@memberjunction/core';
import { WIDGET_SURFACES } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart, DiscoverPluggableWidgets } from '@memberjunction/ng-dashboard-viewer';
import { LoadBizAppsIssuesClient } from '../../public-api';
import {
    ISSUES_MY_ASSIGNED_WIDGET_METADATA,
    ISSUES_OPEN_QUEUE_WIDGET_METADATA,
    IsCanonicalWidgetSurface,
    LoadIssuesWidgets,
} from './index';
import { CreateSimpleRunViewResult, CreateWidgetTestProvider } from './issues-widget-test-support';

describe('Issues Pluggable Widget Surfaces', () => {
    it('ensures every registered surface on both widgets belongs to canonical WIDGET_SURFACES and excludes mobile', () => {
        const canonicalSet = new Set<string>(WIDGET_SURFACES);
        const allDescriptors = [
            ISSUES_OPEN_QUEUE_WIDGET_METADATA,
            ISSUES_MY_ASSIGNED_WIDGET_METADATA,
        ];

        for (const descriptor of allDescriptors) {
            expect(descriptor.SupportedSurfaces).toEqual(descriptor.supportedSurfaces);
            expect(descriptor.SupportedSurfaces.length).toBeGreaterThan(0);

            for (const surface of descriptor.SupportedSurfaces) {
                expect(canonicalSet.has(surface)).toBe(true);
                expect(IsCanonicalWidgetSurface(surface)).toBe(true);
                expect(surface).not.toBe('mobile');
            }
        }
    });

    it('discovers each widget via DiscoverPluggableWidgets only for its declared surfaces', async () => {
        LoadBizAppsIssuesClient();
        LoadIssuesWidgets();

        vi.spyOn(RunView.prototype, 'RunView').mockResolvedValue(CreateSimpleRunViewResult([]));
        const provider = CreateWidgetTestProvider();

        const homeWidgets = await DiscoverPluggableWidgets(provider, 'home', {
            BaseClass: BaseDashboardPart,
        });
        expect(homeWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesOpenQueueWidget')).toBe(true);
        expect(homeWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesMyAssignedWidget')).toBe(true);

        const desktopWidgets = await DiscoverPluggableWidgets(provider, 'desktop-widget', {
            BaseClass: BaseDashboardPart,
        });
        expect(desktopWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesOpenQueueWidget')).toBe(true);
        expect(desktopWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesMyAssignedWidget')).toBe(false);

        const trayWidgets = await DiscoverPluggableWidgets(provider, 'tray', {
            BaseClass: BaseDashboardPart,
        });
        expect(trayWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesOpenQueueWidget')).toBe(false);
        expect(trayWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesMyAssignedWidget')).toBe(true);

        const companionWidgets = await DiscoverPluggableWidgets(provider, 'companion', {
            BaseClass: BaseDashboardPart,
        });
        expect(companionWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesOpenQueueWidget')).toBe(false);
        expect(companionWidgets.some((w) => w.CompiledWidgetClassName === 'IssuesMyAssignedWidget')).toBe(true);
    });
});
