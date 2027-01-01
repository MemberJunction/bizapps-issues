import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJIconComponent,
    MJMetricComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';
import {
    ComputeIssueKPIs,
    IsIssueRowOpen,
    MapIssuePriorityToTone,
    MapIssueSeverityToTone,
    MapIssueStatusLabel,
    MapIssueStatusToTone,
    type IssueBadgeTone,
} from './issues-presentation';

const MY_ISSUES_CSS = `
:host {
    display: block;
    height: 100%;
    min-height: 0;
}

.mji-my-surface.mj-surface {
    height: 100%;
    min-height: 0;
}

.mji-my-issues {
    padding: var(--mj-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-header.mj-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
    --mj-card-padding: var(--mj-space-4) var(--mj-space-5);
    --mj-card-gap: var(--mj-space-3);
}

.mji-header__top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-4);
    flex-wrap: wrap;
    width: 100%;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
    min-width: 0;
}

.mji-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-success-bg);
    border: 1px solid var(--mj-status-success-border);
    color: var(--mj-status-success-text);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.mji-title {
    font-size: var(--mj-text-base);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-subtitle {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
    margin: var(--mj-space-0-5) 0 0 0;
}

.mji-tabs {
    display: flex;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-tab-btn {
    padding: var(--mj-space-1-5) var(--mj-space-3);
    border-radius: var(--mj-radius-md);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-secondary);
    background: none;
    border: 1px solid transparent;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    transition: all var(--mj-transition-fast);
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-metrics-strip {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr));
    gap: var(--mj-space-3);
    padding-top: var(--mj-space-3);
    border-top: 1px solid var(--mj-border-subtle);
}

.mji-list-card.mj-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
    --mj-card-padding: var(--mj-space-2);
    --mj-card-gap: var(--mj-space-1);
}

.mji-list-body {
    gap: var(--mj-space-1);
}

.mji-issue-num {
    font-family: var(--mj-font-family);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-link);
    min-width: 96px;
}

.mji-row-title {
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-row-meta {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-muted);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-row-badges {
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    flex-wrap: wrap;
}

.mji-empty-state {
    padding: var(--mj-space-6);
    text-align: center;
    color: var(--mj-text-muted);
    font-size: var(--mj-text-xs);
}

@media (max-width: 640px) {
    .mji-my-issues {
        padding: var(--mj-space-3);
        gap: var(--mj-space-3);
    }

    .mji-header.mj-card {
        --mj-card-padding: var(--mj-space-3) var(--mj-space-4);
    }

    .mji-list-body mj-row,
    .mji-list-body .mj-row {
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--mj-space-2);
    }

    .mji-issue-num {
        min-width: auto;
    }

    .mji-list-body [mjRowContent],
    .mji-list-body .mj-row-content {
        flex: 1 1 100%;
        min-width: 0;
    }

    .mji-row-title {
        white-space: normal;
        overflow-wrap: anywhere;
    }

    .mji-row-meta {
        white-space: normal;
        overflow-wrap: anywhere;
    }

    .mji-row-badges {
        flex: 1 0 100%;
        justify-content: flex-start;
    }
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
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJMetricComponent,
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
        <mj-surface class="mji-my-surface" Level="bare" [Frameless]="true" Padding="none">
            <div class="mji-my-issues">
                <mj-card class="mji-header" Level="elevated" Elevation="none" Padding="md" Gap="sm">
                    <header mjCardHeader class="mji-header__top">
                        <div class="mji-identity">
                            <div class="mji-avatar">
                                <mj-icon Name="user" Size="md" Tone="success" [Decorative]="true" />
                            </div>
                            <div>
                                <h2 class="mji-title">My Issues Hub</h2>
                                <p class="mji-subtitle">Issues reported by or assigned to you.</p>
                            </div>
                        </div>

                        <div class="mji-tabs">
                            <button
                                type="button"
                                class="mji-tab-btn"
                                [class.active]="ActiveTab === 'reported'"
                                (click)="SetTab('reported')">
                                <span>Reported by Me</span>
                                <mj-badge Tone="neutral" Variant="subtle" Size="xs" [Pill]="true">
                                    {{ ReportedIssues.length }}
                                </mj-badge>
                            </button>
                            <button
                                type="button"
                                class="mji-tab-btn"
                                [class.active]="ActiveTab === 'open'"
                                (click)="SetTab('open')">
                                <span>Active Unresolved</span>
                                <mj-badge [Tone]="OpenIssues.length > 0 ? 'warning' : 'neutral'" Variant="subtle" Size="xs" [Pill]="true">
                                    {{ OpenIssues.length }}
                                </mj-badge>
                            </button>
                        </div>
                    </header>

                    <div mjCardBody class="mji-metrics-strip">
                        <mj-metric Label="Reported" [Value]="ReportedCount" Size="sm" Density="xs" Tone="neutral" />
                        <mj-metric Label="Open" [Value]="OpenCount" Size="sm" Density="xs" [Tone]="OpenCount > 0 ? 'warning' : 'neutral'" />
                        <mj-metric Label="Resolved" [Value]="ResolvedCount" Size="sm" Density="xs" Tone="success" />
                    </div>
                </mj-card>

                <mj-card class="mji-list-card" Level="elevated" Elevation="none" Padding="sm" Gap="xs">
                    <div mjCardBody class="mji-list-body">
                        @if (DisplayedIssues.length > 0) {
                            @for (item of DisplayedIssues; track item.ID) {
                                <mj-row
                                    Density="md"
                                    [Interactive]="true"
                                    [Selected]="SelectedIssue?.ID === item.ID"
                                    (AfterSelect)="SelectedIssue = item">
                                    <span mjRowLeading class="mji-issue-num">{{ item.IssueNumber || 'ISSUE' }}</span>
                                    <div mjRowContent>
                                        <span class="mji-row-title">{{ item.Title }}</span>
                                        <span class="mji-row-meta">
                                            {{ item.AppScope || 'Global' }} · {{ FormatDate(item.CreatedAt) }}
                                        </span>
                                    </div>
                                    <div mjRowTrailing class="mji-row-badges">
                                        <mj-badge [Tone]="SeverityTone(item.Severity)" Variant="subtle" Size="xs" [Pill]="true">
                                            {{ item.Severity }}
                                        </mj-badge>
                                        <mj-badge [Tone]="PriorityTone(item.Priority)" Variant="outline" Size="xs" [Pill]="true">
                                            {{ item.Priority }}
                                        </mj-badge>
                                        <mj-badge [Tone]="StatusTone(item.StatusName)" Variant="subtle" Size="xs" [Pill]="true">
                                            {{ StatusLabel(item.StatusName) }}
                                        </mj-badge>
                                    </div>
                                </mj-row>
                            }
                        } @else {
                            <div class="mji-empty-state">No issues match the current filter criteria.</div>
                        }
                    </div>
                </mj-card>

                @if (SelectedIssue) {
                    <bizapps-issue-detail-panel
                        [Issue]="SelectedIssue"
                        (Close)="SelectedIssue = null">
                    </bizapps-issue-detail-panel>
                }
            </div>
        </mj-surface>
    `,
    styles: [MY_ISSUES_CSS],
})
export class MyIssuesPageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public ActiveTab: 'reported' | 'open' = 'reported';
    public ReportedIssues: IssueCardItem[] = [];
    public OpenIssues: IssueCardItem[] = [];
    public SelectedIssue: IssueCardItem | null = null;

    public ReportedCount = 0;
    public OpenCount = 0;
    public ResolvedCount = 0;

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

    public SeverityTone(severity: string | null | undefined): IssueBadgeTone {
        return MapIssueSeverityToTone(severity);
    }

    public PriorityTone(priority: string | null | undefined): IssueBadgeTone {
        return MapIssuePriorityToTone(priority);
    }

    public StatusTone(status: string | null | undefined): IssueBadgeTone {
        return MapIssueStatusToTone(status);
    }

    public StatusLabel(status: string | null | undefined): string {
        return MapIssueStatusLabel(status);
    }

    public FormatDate(d: Date): string {
        if (!d) return '—';
        return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    public async LoadData(): Promise<void> {
        try {
            // "My Issues" must only ever show the viewer's own reported issues — never
            // other users' issues or reporter emails. Scope the query to the current
            // user's email (the field report-issue stamps); with no identified user,
            // show nothing rather than everything.
            const currentUserEmail = new Metadata().CurrentUser?.Email?.trim();
            if (!currentUserEmail) {
                this.ReportedIssues = [];
                this.OpenIssues = [];
                this.ReportedCount = 0;
                this.OpenCount = 0;
                this.ResolvedCount = 0;
                return;
            }

            const rv = new RunView();
            const res = await rv.RunView<IssueSimpleRow>({
                EntityName: 'MJ_BizApps_Issues: Issues',
                ExtraFilter: `ReporterEmail='${EscapeSQLString(currentUserEmail)}'`,
                OrderBy: '__mj_CreatedAt DESC',
                MaxRows: 50,
                Fields: [...ISSUE_LIST_FIELDS],
                ResultType: 'simple',
            });

            if (res?.Success && res.Results) {
                const items: IssueCardItem[] = res.Results.map(MapIssueSimpleRowToCardItem);
                const counts = ComputeIssueKPIs(items);

                this.ReportedIssues = items;
                this.OpenIssues = items.filter(IsIssueRowOpen);
                this.ReportedCount = counts.Total;
                this.OpenCount = counts.Open;
                this.ResolvedCount = counts.Resolved;
            }
        } catch (e) {
            LogError(`MyIssuesPageComponent.LoadData: ${e instanceof Error ? e.message : String(e)}`);
            this.ReportedIssues = [];
            this.OpenIssues = [];
            this.ReportedCount = 0;
            this.OpenCount = 0;
            this.ResolvedCount = 0;
        } finally {
            this.cdr.markForCheck();
        }
    }
}
