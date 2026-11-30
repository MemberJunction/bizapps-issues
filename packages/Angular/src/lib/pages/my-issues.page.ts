import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import {
    MJBadgeComponent,
    MJCardComponent,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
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
.mji-my-issues {
    padding: 20px;
    gap: 16px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-header-row {
    --mj-row-padding-block: 0px;
    --mj-row-padding-inline: 0px;
    --mj-row-min-height: 0px;
    --mj-row-gap: 12px;
    flex-wrap: wrap;
}

.mji-my-issues-avatar {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    background: var(--mj-status-success-bg);
    color: var(--mj-status-success-text);
    border: 1px solid var(--mj-status-success-border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    flex-shrink: 0;
}

.mji-my-issues-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-my-issues-subtitle {
    font-size: 12px;
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-tabs {
    display: flex;
    gap: 8px;
}

.mji-tab-btn {
    padding: 6px 14px;
    border-radius: 8px;
    font-size: 12.5px;
    font-weight: 600;
    color: var(--mj-text-secondary);
    background: none;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all 0.15s ease;
    display: inline-flex;
    align-items: center;
    gap: 6px;
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-state-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--mj-text-primary);
}

.mji-state-subtitle {
    font-size: 12px;
    color: var(--mj-text-secondary);
}
`;

@Component({
    selector: 'bizapps-my-issues-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJSurfaceComponent,
        MJCardComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJBadgeComponent,
        MJIconComponent,
        IssueListComponent,
        IssueDetailPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface class="mji-my-issues" Level="bare" [Frameless]="true" Padding="none">
            <mj-card class="mji-header" Level="base" Elevation="none" Padding="md" Gap="none">
                <mj-row class="mji-header-row" Density="md">
                    <div mjRowLeading class="mji-my-issues-avatar" aria-hidden="true">
                        <i class="fa-solid fa-user-shield" aria-hidden="true"></i>
                    </div>
                    <div mjRowContent>
                        <h2 class="mji-my-issues-title">My Issues Hub</h2>
                        <p class="mji-my-issues-subtitle">Issues reported by or assigned to you.</p>
                    </div>
                    <div mjRowTrailing class="mji-tabs">
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'reported'"
                            (click)="SetTab('reported')">
                            <span>Reported by Me</span>
                            <mj-badge [Tone]="ActiveTab === 'reported' ? 'info' : 'neutral'" Variant="subtle" Size="xs" Pill>
                                {{ ReportedIssues.length }}
                            </mj-badge>
                        </button>
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'open'"
                            (click)="SetTab('open')">
                            <span>Active Unresolved</span>
                            <mj-badge [Tone]="ActiveTab === 'open' ? 'info' : 'neutral'" Variant="subtle" Size="xs" Pill>
                                {{ OpenIssues.length }}
                            </mj-badge>
                        </button>
                    </div>
                </mj-row>
            </mj-card>

            @if (HasError) {
                <mj-card class="mji-state-card mji-error-card" Level="base" Elevation="none" Padding="md" Gap="sm">
                    <mj-row Density="md">
                        <span mjRowLeading aria-hidden="true">
                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                        </span>
                        <span mjRowContent>
                            <span class="mji-state-title">Unable to load your issues</span>
                            <span class="mji-state-subtitle">Check your connection and try refreshing.</span>
                        </span>
                        <span mjRowTrailing>
                            <mj-badge Tone="error" Variant="subtle" Size="xs" Pill>Error</mj-badge>
                        </span>
                    </mj-row>
                </mj-card>
            } @else if (!HasCurrentUser) {
                <mj-card class="mji-state-card mji-empty-user-state" Level="base" Elevation="none" Padding="md" Gap="sm">
                    <mj-row Density="md">
                        <span mjRowLeading aria-hidden="true">
                            <mj-icon Name="user" Size="sm" Tone="neutral" [Decorative]="true" />
                        </span>
                        <span mjRowContent>
                            <span class="mji-state-title">No signed-in user</span>
                            <span class="mji-state-subtitle">Sign in to view issues reported by or assigned to your account.</span>
                        </span>
                        <span mjRowTrailing>
                            <mj-badge Tone="neutral" Variant="subtle" Size="xs" Pill>Signed out</mj-badge>
                        </span>
                    </mj-row>
                </mj-card>
            } @else {
                <bizapps-issue-list
                    [Issues]="DisplayedIssues"
                    (IssueSelected)="SelectedIssue = $event">
                </bizapps-issue-list>
            }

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
    public HasCurrentUser = false;
    public HasError = false;

    public get DisplayedIssues(): IssueCardItem[] {
        return this.ActiveTab === 'reported' ? this.ReportedIssues : this.OpenIssues;
    }

    public ngOnInit(): void {
        void this.LoadData();
    }

    public SetTab(tab: 'reported' | 'open'): void {
        this.ActiveTab = tab;
        this.cdr.markForCheck();
    }

    public async LoadData(): Promise<void> {
        this.HasError = false;
        try {
            // "My Issues" must only ever show the viewer's own reported issues — never
            // other users' issues or reporter emails. Scope the query to the current
            // user's email (the field report-issue stamps); with no identified user,
            // show an empty state and make zero RunView calls.
            const currentUserEmail = new Metadata().CurrentUser?.Email?.trim();
            if (!currentUserEmail) {
                this.HasCurrentUser = false;
                this.ReportedIssues = [];
                this.OpenIssues = [];
                return;
            }

            this.HasCurrentUser = true;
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
            } else if (res && !res.Success) {
                this.HasError = true;
                this.ReportedIssues = [];
                this.OpenIssues = [];
                LogError('[MyIssues] Failed to load my issues:', undefined, res.ErrorMessage);
            }
        } catch (e) {
            this.HasError = true;
            this.ReportedIssues = [];
            this.OpenIssues = [];
            LogError('[MyIssues] Failed to load my issues:', undefined, e);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
