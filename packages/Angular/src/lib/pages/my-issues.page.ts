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
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';

const MY_ISSUES_CSS = `
.mji-my-issues {
    padding: var(--mj-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-page);
}

.mji-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-3);
    flex-wrap: wrap;
}

.mji-my-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
}

.mji-my-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-success-text);
    color: var(--mj-brand-on-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--mj-text-base);
    flex-shrink: 0;
}

.mji-my-title {
    font-size: var(--mj-text-base);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-my-subtitle {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-tabs {
    display: flex;
    gap: var(--mj-space-2);
}

.mji-tab-btn {
    padding: 6px 14px;
    border-radius: var(--mj-radius-md);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-secondary);
    background: transparent;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all var(--mj-transition-fast);
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-issues-card {
    overflow: hidden;
}

.mji-row-header {
    display: grid;
    grid-template-columns: 120px minmax(200px, 1fr) 90px 90px 115px 110px 180px 80px;
    align-items: center;
    gap: var(--mj-space-3);
    padding: var(--mj-space-2-5) var(--mj-space-4);
    border-bottom: 1px solid var(--mj-border-default);
    background: var(--mj-bg-surface-sunken);
    color: var(--mj-text-muted);
    font-size: 11px;
    font-weight: var(--mj-font-bold);
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.mji-issue-row {
    border-radius: 0;
    border: none;
    border-bottom: 1px solid var(--mj-border-subtle);
    padding: var(--mj-space-3) var(--mj-space-4);
}

.mji-issue-row:last-child {
    border-bottom: none;
}

.mji-issue-num {
    width: 120px;
    font-family: monospace;
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    color: var(--mj-brand-primary);
    flex-shrink: 0;
}

.mji-row-main {
    min-width: 0;
}

.mji-row-title {
    color: var(--mj-text-primary);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-row-meta {
    display: grid;
    grid-template-columns: 90px 90px 115px 110px 180px 80px;
    align-items: center;
    justify-items: start;
    gap: var(--mj-space-3);
}

.mji-meta-text {
    max-width: 100%;
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-empty-state {
    padding: var(--mj-space-6);
    text-align: center;
    color: var(--mj-text-muted);
    font-size: var(--mj-text-xs);
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--mj-space-2);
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
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
        IssueDetailPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-my-issues">
            <mj-card class="mji-header" Level="base" Elevation="none" Padding="md">
                <div class="mji-header-row">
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
                            Reported by Me
                            <mj-badge Tone="neutral" Variant="subtle" Size="xs">{{ ReportedIssues.length }}</mj-badge>
                        </button>
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'open'"
                            (click)="SetTab('open')">
                            Active Unresolved
                            <mj-badge Tone="neutral" Variant="subtle" Size="xs">{{ OpenIssues.length }}</mj-badge>
                        </button>
                    </div>
                </div>
            </mj-card>

            <mj-card class="mji-issues-card" Level="base" Elevation="none" Padding="none" Gap="none">
                @if (HasError) {
                    <mj-row Density="sm" Tone="error">
                        <span mjRowLeading>
                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                        </span>
                        <div mjRowContent>
                            <span>Unable to load your issues: {{ ErrorMessage }}</span>
                        </div>
                    </mj-row>
                } @else if (!HasSessionUser) {
                    <div class="mji-empty-state" data-testid="my-issues-empty-user">
                        <i class="fa-solid fa-user-shield" aria-hidden="true"></i>
                        <span>Sign in to view issues reported by or assigned to you.</span>
                    </div>
                } @else if (DisplayedIssues.length > 0) {
                    <div class="mji-row-header" role="row">
                        <span>Issue #</span>
                        <span>Title</span>
                        <span>Severity</span>
                        <span>Priority</span>
                        <span>Status</span>
                        <span>Scope</span>
                        <span>Reporter</span>
                        <span>Created</span>
                    </div>
                    @for (item of DisplayedIssues; track item.ID) {
                        <mj-row
                            class="mji-issue-row"
                            [Interactive]="true"
                            Density="md"
                            (AfterSelect)="SelectedIssue = item">
                            <span mjRowLeading class="mji-issue-num">{{ item.IssueNumber || 'ISSUE' }}</span>
                            <div mjRowContent class="mji-row-main">
                                <span class="mji-row-title">{{ item.Title }}</span>
                            </div>
                            <div mjRowTrailing class="mji-row-meta">
                                <mj-badge [Tone]="GetSeverityTone(item.Severity)" Variant="subtle" Size="xs">{{ item.Severity }}</mj-badge>
                                <mj-badge [Tone]="GetSeverityTone(item.Priority)" Variant="subtle" Size="xs">{{ item.Priority }}</mj-badge>
                                <mj-badge Tone="neutral" Variant="outline" Size="xs">{{ item.StatusName || 'Reported' }}</mj-badge>
                                <span class="mji-meta-text">{{ item.AppScope || 'Global' }}</span>
                                <span class="mji-meta-text">{{ item.ReporterEmail || 'Internal' }}</span>
                                <span class="mji-meta-text">{{ FormatDate(item.CreatedAt) }}</span>
                            </div>
                        </mj-row>
                    }
                } @else {
                    <div class="mji-empty-state" data-testid="my-issues-empty-list">
                        <i class="fa-solid fa-inbox" aria-hidden="true"></i>
                        <span>No issues match the current filter criteria.</span>
                    </div>
                }
            </mj-card>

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
    public HasSessionUser = false;
    public HasError = false;
    public ErrorMessage = '';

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

    public GetSeverityTone(value: string): PrimitiveTone {
        switch (value) {
            case 'Critical':
                return 'error';
            case 'High':
                return 'warning';
            case 'Medium':
                return 'info';
            default:
                return 'neutral';
        }
    }

    public FormatDate(d: Date): string {
        if (!d) return '—';
        return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    public async LoadData(): Promise<void> {
        this.HasError = false;
        this.ErrorMessage = '';
        try {
            // "My Issues" must only ever show the viewer's own reported issues — never
            // other users' issues or reporter emails. Scope the query to the current
            // user's email (the field report-issue stamps); with no identified user,
            // show nothing rather than everything.
            const currentUserEmail = new Metadata().CurrentUser?.Email?.trim();
            if (!currentUserEmail) {
                this.HasSessionUser = false;
                this.ReportedIssues = [];
                this.OpenIssues = [];
                return;
            }

            this.HasSessionUser = true;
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
                this.ErrorMessage = res.ErrorMessage || 'Failed to load issues.';
                this.ReportedIssues = [];
                this.OpenIssues = [];
                LogError(`MyIssuesPageComponent.LoadData: ${this.ErrorMessage}`);
            }
        } catch (e) {
            this.HasError = true;
            this.ErrorMessage = e instanceof Error ? e.message : String(e);
            this.ReportedIssues = [];
            this.OpenIssues = [];
            LogError(`MyIssuesPageComponent.LoadData: ${this.ErrorMessage}`);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
