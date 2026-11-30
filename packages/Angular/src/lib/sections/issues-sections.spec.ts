import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MJGlobal } from '@memberjunction/global';
import { BaseFormComponent } from '@memberjunction/ng-base-forms';
import { BaseResourceComponent } from '@memberjunction/ng-shared';
import { describe, expect, it } from 'vitest';
import {
    IssueTriageSectionResource,
    IssueTypesSectionResource,
    IssuesSectionResource,
    LoadBizAppsIssuesClient,
    MyIssuesSectionResource,
} from '../../public-api';

const CURRENT_DIR = dirname(fileURLToPath(import.meta.url));
const SECTIONS_PATH = resolve(CURRENT_DIR, './issues-sections.component.ts');
const MY_ISSUES_PAGE_PATH = resolve(CURRENT_DIR, '../pages/my-issues.page.ts');

describe('Issues Section Resources & OpenApp Parity', () => {
    it('registers all 4 DefaultNavItems BaseResourceComponent DriverClasses and all 5 BaseFormComponent classes', () => {
        LoadBizAppsIssuesClient();

        const resourceRegistrations: ReadonlyArray<[
            string,
            | typeof IssuesSectionResource
            | typeof MyIssuesSectionResource
            | typeof IssueTriageSectionResource
            | typeof IssueTypesSectionResource,
        ]> = [
            ['IssuesSectionResource', IssuesSectionResource],
            ['MyIssuesSectionResource', MyIssuesSectionResource],
            ['IssueTriageSectionResource', IssueTriageSectionResource],
            ['IssueTypesSectionResource', IssueTypesSectionResource],
        ];
        for (const [driverClass, expectedClass] of resourceRegistrations) {
            const reg = MJGlobal.Instance.ClassFactory.GetRegistration(BaseResourceComponent, driverClass);
            expect(reg?.SubClass).toBe(expectedClass);
        }

        const entityNames = [
            'MJ_BizApps_Issues: Issues',
            'MJ_BizApps_Issues: Issue Comments',
            'MJ_BizApps_Issues: Issue Number Sequences',
            'MJ_BizApps_Issues: Issue Status',
            'MJ_BizApps_Issues: Issue Types',
        ];
        for (const entityName of entityNames) {
            expect(MJGlobal.Instance.ClassFactory.GetRegistration(BaseFormComponent, entityName)).toBeDefined();
        }
    });

    it('wraps all 4 section resource templates in <mj-page-layout> and avoids raw color literals', () => {
        const source = readFileSync(SECTIONS_PATH, 'utf8');
        const pageLayoutCount = (source.match(/<mj-page-layout>/g) ?? []).length;
        expect(pageLayoutCount).toBe(4);
        expect(source).toContain('NotifyLoadComplete()');
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
        expect(source).not.toMatch(/\brgba?\s*\(|\bhsla?\s*\(/i);
    });

    it('mounts <mj-report-issue> in MyIssuesPageComponent with semantic --mj-* tokens only', () => {
        const source = readFileSync(MY_ISSUES_PAGE_PATH, 'utf8');
        expect(source).toContain('<mj-report-issue');
        expect(source).toContain('ChangeDetectionStrategy.OnPush');
        expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
        expect(source).not.toMatch(/\brgba?\s*\(|\bhsla?\s*\(/i);
        expect(source).not.toMatch(/\blocalStorage\b|\bsessionStorage\b|\bwindow\.print\b/);
    });
});
