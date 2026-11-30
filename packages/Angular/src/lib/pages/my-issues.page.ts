import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import { ReportIssueComponent } from '../components/report-issue/report-issue.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';

const MY_ISSUES_CSS = `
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
    background: var(--mj-bg-surface-card);
    border: 1px solid var(--mj-border-default);
    border-radius: 12px;
    padding: 16px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: 12px;
}

.mji-avatar {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    background: var(--mj-status-success);
    color: var(--mj-text-inverse);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
}

.mji-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-subtitle {
    font-size: 12px;
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-header-actions {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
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
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-report-btn {
    background: var(--mj-brand-primary);
    color: var(--mj-text-inverse);
    font-size: 12.5px;
    font-weight: 700;
    padding: 7px 14px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: filter 0.15s ease;
}

.mji-report-btn:hover {
    filter: brightness(1.08);
}
`;

@Component({
    selector: 'bizapps-my-issues-page',
    standalone: true,
    imports: [CommonModule, FormsModule, IssueListComponent, IssueDetailPanelComponent, ReportIssueComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="mji-my-issues">
            <div class="mji-header">
                <div class="mji-identity">
                    <div class="mji-avatar">
                        <i class="fa-solid fa-user-shield" aria-hidden="true"></i>
                    </div>
                    <div>
                        <h2 class="mji-title">My Issues Hub</h2>
                        <p class="mji-subtitle">Issues reported by or assigned to you.</p>
                    </div>
                </div>

                <div class="mji-header-actions">
                    <div class="mji-tabs">
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'reported'"
                            (click)="SetTab('reported')">
                            Reported by Me ({{ ReportedIssues.length }})
                        </button>
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'open'"
                            (click)="SetTab('open')">
                            Active Unresolved ({{ OpenIssues.length }})
                        </button>
                    </div>

                    <button
                        type="button"
                        class="mji-report-btn"
                        (click)="ShowReportDialog = true">
                        <i class="fa-solid fa-plus" aria-hidden="true"></i> Report Issue
                    </button>
                </div>
            </div>

            <bizapps-issue-list
                [Issues]="DisplayedIssues"
                (IssueSelected)="SelectedIssue = $event">
            </bizapps-issue-list>

            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }

            <mj-report-issue
                [(Visible)]="ShowReportDialog"
                [ReporterEmail]="CurrentUserEmail"
                (Submitted)="OnIssueReported()">
            </mj-report-issue>
        </div>
    `,
    styles: [MY_ISSUES_CSS]
})
export class MyIssuesPageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public ActiveTab: 'reported' | 'open' = 'reported';
    public ReportedIssues: IssueCardItem[] = [];
    public OpenIssues: IssueCardItem[] = [];
    public SelectedIssue: IssueCardItem | null = null;
    public ShowReportDialog = false;
    public CurrentUserEmail: string | null = null;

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

    public OnIssueReported(): void {
        this.ShowReportDialog = false;
        void this.LoadData();
    }

    public async LoadData(): Promise<void> {
        try {
            // "My Issues" must only ever show the viewer's own reported issues — never
            // other users' issues or reporter emails. Scope the query to the current
            // user's email (the field report-issue stamps); with no identified user,
            // show nothing rather than everything.
            const currentUserEmail = new Metadata().CurrentUser?.Email?.trim() ?? null;
            this.CurrentUserEmail = currentUserEmail;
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
            this.cdr.markForCheck();
        }
    }
}
