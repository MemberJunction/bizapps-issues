import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import { MJPageLayoutComponent } from '@memberjunction/ng-ui-components';
import {
    MJBadgeComponent,
    MJCardComponent,
    MJIconComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJStatTileComponent,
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
    ComputeMyIssuesCounts,
    FormatIssueRowMeta,
    FormatPriorityLabel,
    FormatSeverityLabel,
    FormatStatusLabel,
    MapPriorityToTone,
    MapSeverityToIcon,
    MapSeverityToTone,
    MapStatusToTone,
    type IssueBadgeTone,
    type IssuePrimitiveIconName,
} from './issues-presentation.helpers';

const MY_ISSUES_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-my-issues {
    padding: var(--mj-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    flex: 1 1 auto;
    min-block-size: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
    background: var(--mj-bg-surface-sunken);
}

.mji-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-3);
    flex-wrap: wrap;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
    min-inline-size: 0;
}

.mji-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-success);
    color: var(--mj-brand-on-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--mj-text-base);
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
    background: transparent;
    border: 1px solid transparent;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-2);
    transition: all var(--mj-transition-fast);
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--mj-space-3);
}

.mji-row-title-line {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    min-inline-size: 0;
}

.mji-issue-num {
    font-family: monospace;
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    color: var(--mj-brand-primary);
    flex-shrink: 0;
}

.mji-issue-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-issue-meta {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
}

.mji-empty-text {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-muted);
}
`;

@Component({
    selector: 'bizapps-my-issues-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJPageLayoutComponent,
        MJSurfaceComponent,
        MJCardComponent,
        MJStatTileComponent,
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
        <mj-page-layout>
            <div class="mji-my-issues">
                <mj-card Level="elevated" Elevation="sm" Padding="md" Gap="none" aria-label="My Issues header">
                    <div class="mji-header-row">
                        <div class="mji-identity">
                            <div class="mji-avatar" aria-hidden="true">
                                <i class="fa-solid fa-user-shield"></i>
                            </div>
                            <div>
                                <h2 class="mji-title">My Issues Hub</h2>
                                <p class="mji-subtitle">Issues reported by or assigned to you.</p>
                            </div>
                        </div>

                        <div class="mji-tabs" role="tablist" aria-label="My issue queues">
                            <button
                                type="button"
                                role="tab"
                                class="mji-tab-btn"
                                [class.active]="ActiveTab === 'reported'"
                                [attr.aria-selected]="ActiveTab === 'reported'"
                                (click)="SetTab('reported')">
                                <span>Reported by Me</span>
                                <mj-badge Tone="info" Variant="subtle" Size="xs" Pill>{{ ReportedCount }}</mj-badge>
                            </button>
                            <button
                                type="button"
                                role="tab"
                                class="mji-tab-btn"
                                [class.active]="ActiveTab === 'open'"
                                [attr.aria-selected]="ActiveTab === 'open'"
                                (click)="SetTab('open')">
                                <span>Active Unresolved</span>
                                <mj-badge [Tone]="OpenCount > 0 ? 'warning' : 'neutral'" Variant="subtle" Size="xs" Pill>{{ OpenCount }}</mj-badge>
                            </button>
                        </div>
                    </div>
                </mj-card>

                <mj-surface Level="bare" [Frameless]="true" Padding="none" aria-label="My issues summary metrics">
                    <div class="mji-kpi-grid">
                        <mj-stat-tile
                            Label="Reported by Me"
                            [Value]="ReportedCount"
                            IconName="activity"
                            IconTone="info"
                            Size="sm"
                            Level="elevated"
                            Elevation="sm"
                            [Interactive]="true"
                            [Selected]="ActiveTab === 'reported'"
                            (AfterActivate)="SetTab('reported')" />
                        <mj-stat-tile
                            Label="Active Unresolved"
                            [Value]="OpenCount"
                            IconName="alert-triangle"
                            [Tone]="OpenCount > 0 ? 'warning' : 'neutral'"
                            [IconTone]="OpenCount > 0 ? 'warning' : 'neutral'"
                            Size="sm"
                            Level="elevated"
                            Elevation="sm"
                            [Interactive]="true"
                            [Selected]="ActiveTab === 'open'"
                            (AfterActivate)="SetTab('open')" />
                    </div>
                </mj-surface>

                @if (DisplayedIssues.length > 0) {
                    <mj-card Level="elevated" Elevation="sm" Padding="xs" Gap="xs">
                        @for (item of DisplayedIssues; track item.ID) {
                            <mj-row
                                Density="md"
                                [Interactive]="true"
                                [Tone]="SeverityTone(item.Severity)"
                                (AfterSelect)="SelectedIssue = item">
                                <span mjRowLeading aria-hidden="true">
                                    <mj-icon
                                        [Name]="SeverityIcon(item.Severity)"
                                        Size="sm"
                                        [Tone]="SeverityTone(item.Severity)"
                                        [Decorative]="true" />
                                </span>
                                <span mjRowContent>
                                    <span class="mji-row-title-line">
                                        <span class="mji-issue-num">{{ item.IssueNumber || 'ISSUE' }}</span>
                                        <span class="mji-issue-title">{{ item.Title }}</span>
                                    </span>
                                    <span class="mji-issue-meta">
                                        {{ FormatMeta(item) }}
                                    </span>
                                </span>
                                <span mjRowTrailing>
                                    <mj-badge [Tone]="SeverityTone(item.Severity)" Variant="subtle" Size="xs" Pill>
                                        {{ SeverityLabel(item.Severity) }}
                                    </mj-badge>
                                    <mj-badge [Tone]="PriorityTone(item.Priority)" Variant="outline" Size="xs" Pill>
                                        {{ PriorityLabel(item.Priority) }}
                                    </mj-badge>
                                    <mj-badge [Tone]="StatusTone(item.StatusName)" Variant="subtle" Size="xs" Pill>
                                        {{ StatusLabel(item.StatusName) }}
                                    </mj-badge>
                                </span>
                            </mj-row>
                        }
                    </mj-card>
                } @else {
                    <mj-card Level="sunken" Padding="md" Gap="none">
                        <mj-row Density="sm">
                            <span mjRowLeading aria-hidden="true">
                                <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            </span>
                            <span mjRowContent class="mji-empty-text">
                                No issues match the current queue.
                            </span>
                        </mj-row>
                    </mj-card>
                }

                @if (SelectedIssue) {
                    <bizapps-issue-detail-panel
                        [Issue]="SelectedIssue"
                        (Close)="SelectedIssue = null">
                    </bizapps-issue-detail-panel>
                }
            </div>
        </mj-page-layout>
    `,
    styles: [MY_ISSUES_CSS]
})
export class MyIssuesPageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public ActiveTab: 'reported' | 'open' = 'reported';
    public ReportedIssues: IssueCardItem[] = [];
    public OpenIssues: IssueCardItem[] = [];
    public ReportedCount = 0;
    public OpenCount = 0;
    public SelectedIssue: IssueCardItem | null = null;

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

    public SeverityTone(severity: string): IssueBadgeTone {
        return MapSeverityToTone(severity);
    }

    public PriorityTone(priority: string): IssueBadgeTone {
        return MapPriorityToTone(priority);
    }

    public StatusTone(status: string): IssueBadgeTone {
        return MapStatusToTone(status);
    }

    public SeverityIcon(severity: string): IssuePrimitiveIconName {
        return MapSeverityToIcon(severity);
    }

    public SeverityLabel(severity: string): string {
        return FormatSeverityLabel(severity);
    }

    public PriorityLabel(priority: string): string {
        return FormatPriorityLabel(priority);
    }

    public StatusLabel(status: string): string {
        return FormatStatusLabel(status);
    }

    public FormatMeta(item: IssueCardItem): string {
        return FormatIssueRowMeta(item.AppScope, item.ReporterEmail, item.CreatedAt);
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
                const counts = ComputeMyIssuesCounts(res.Results);

                this.ReportedIssues = items;
                this.OpenIssues = items.filter(i => !i.ResolvedAt);
                this.ReportedCount = counts.Reported;
                this.OpenCount = counts.Open;
            }
        } catch (err) {
            LogError(`MyIssuesPageComponent.LoadData: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
