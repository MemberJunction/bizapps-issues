import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';

const MY_ISSUES_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-my-issues {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-header {
    border-radius: var(--mj-radius-lg);
    padding: 16px 20px;
}

.mji-header-row {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
}

.mji-my-identity {
    display: flex;
    align-items: center;
    gap: 12px;
}

.mji-my-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-tone-success-bg);
    color: var(--mj-tone-success-text);
    border: 1px solid var(--mj-tone-success-border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    flex-shrink: 0;
}

.mji-my-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-my-subtitle {
    font-size: 12px;
    font-weight: 400;
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-tabs {
    display: flex;
    gap: 8px;
}

.mji-tab-btn {
    padding: 6px 14px;
    border-radius: var(--mj-radius-md);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--mj-text-secondary);
    background: none;
    border: 1px solid transparent;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 8px;
    transition: all var(--mj-transition-fast);
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-scope-row {
    width: 100%;
    --mj-row-min-height: 0px;
    --mj-row-padding-block: 0px;
    --mj-row-padding-inline: 0px;
    --mj-row-gap: 8px;
}

.mji-scope-label {
    font-size: 12.5px;
    font-weight: 600;
    color: var(--mj-text-secondary);
}

.mji-bare-region {
    gap: var(--mj-space-0);
}
`;

@Component({
    selector: 'bizapps-my-issues-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
        IssueListComponent,
        IssueDetailPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface class="mji-my-issues" Level="bare" [Frameless]="true" Padding="none">
            <mj-card class="mji-header" Level="base" Padding="md" Gap="sm">
                <div mjCardHeader class="mji-header-row">
                    <div class="mji-my-identity">
                        <div class="mji-my-avatar">
                            <i class="fa-solid fa-user-shield" aria-hidden="true"></i>
                        </div>
                        <div>
                            <h2 class="mji-my-title">My Issues Hub</h2>
                            <p class="mji-my-subtitle">Issues reported by or assigned to you.</p>
                        </div>
                    </div>

                    <div class="mji-tabs">
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'reported'"
                            (click)="SetTab('reported')">
                            <span>Reported by Me</span>
                            <mj-badge [Tone]="ActiveTab === 'reported' ? 'info' : 'neutral'" Variant="subtle" Size="xs" [Pill]="true">
                                {{ ReportedIssues.length }}
                            </mj-badge>
                        </button>
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'open'"
                            (click)="SetTab('open')">
                            <span>Active Unresolved</span>
                            <mj-badge [Tone]="ActiveTab === 'open' ? 'warning' : 'neutral'" Variant="subtle" Size="xs" [Pill]="true">
                                {{ OpenIssues.length }}
                            </mj-badge>
                        </button>
                    </div>
                </div>

                <div mjCardBody>
                    <mj-row Density="xs" class="mji-scope-row">
                        <span mjRowLeading>
                            <mj-icon Name="user" Size="xs" Tone="info" [Decorative]="true"></mj-icon>
                        </span>
                        <span mjRowContent class="mji-scope-label">
                            {{ ActiveTab === 'reported' ? 'Issues reported by your account' : 'Active unresolved issues reported by you' }}
                        </span>
                        <span mjRowTrailing>
                            @if (IsLoading) {
                                <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">Loading...</mj-badge>
                            }
                            <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                                {{ DisplayedIssues.length }} {{ DisplayedIssues.length === 1 ? 'issue' : 'issues' }}
                            </mj-badge>
                        </span>
                    </mj-row>
                </div>
            </mj-card>

            <mj-surface class="mji-bare-region" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody>
                    <bizapps-issue-list
                        [Issues]="DisplayedIssues"
                        (IssueSelected)="SelectedIssue = $event">
                    </bizapps-issue-list>
                </div>
            </mj-surface>

            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }
        </mj-surface>
    `,
    styles: [MY_ISSUES_CSS]
})
export class MyIssuesPageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public ActiveTab: 'reported' | 'open' = 'reported';
    public ReportedIssues: IssueCardItem[] = [];
    public OpenIssues: IssueCardItem[] = [];
    public SelectedIssue: IssueCardItem | null = null;
    public IsLoading = false;

    public get DisplayedIssues(): IssueCardItem[] {
        return this.ActiveTab === 'reported' ? this.ReportedIssues : this.OpenIssues;
    }

    public ngOnInit(): void {
        this.LoadData();
    }

    public SetTab(tab: 'reported' | 'open'): void {
        this.ActiveTab = tab;
        this.cdr.markForCheck();
    }

    public async LoadData(): Promise<void> {
        this.IsLoading = true;
        this.cdr.markForCheck();
        try {
            // "My Issues" must only ever show the viewer's own reported issues — never
            // other users' issues or reporter emails. Scope the query to the current
            // user's email (the field report-issue stamps); with no identified user,
            // show nothing rather than everything.
            const currentUserEmail = new Metadata().CurrentUser?.Email?.trim();
            if (!currentUserEmail) {
                this.ReportedIssues = [];
                this.OpenIssues = [];
                return;
            }

            const rv = new RunView();
            const res = await rv.RunView<IssueSimpleRow>({
                EntityName: 'MJ_BizApps_Issues: Issues',
                ExtraFilter: `ReporterEmail='${EscapeSQLString(currentUserEmail)}'`,
                OrderBy: '__mj_CreatedAt DESC',
                MaxRows: 50,
                Fields: [...ISSUE_LIST_FIELDS],
                ResultType: 'simple'
            });

            if (res?.Success && res.Results) {
                const items: IssueCardItem[] = res.Results.map(MapIssueSimpleRowToCardItem);

                this.ReportedIssues = items;
                this.OpenIssues = items.filter(i => !i.ResolvedAt);
            }
        } catch (e) {
            console.error('[MyIssues] Failed to load issues:', e);
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }
}
