import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core';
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
    FormatIssueDate,
    GetSeverityBadgeTone,
    GetSeverityIconName,
    GetStatusBadgeTone,
} from '../shared/issue-badge-helpers';

const MY_ISSUES_CSS = `
.mji-my-issues {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-header,
.mji-list-card {
    width: 100%;
}

.mji-hero-wrapper {
    flex: 1 1 260px;
    min-width: 0;
}

.mji-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    width: 100%;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: 12px;
}

.mji-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-sm, 8px);
    background: var(--mj-bg-surface-elevated);
    border: 1px solid var(--mj-border-default);
    color: var(--mj-status-success);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.mji-heading {
    font-size: 16px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-subheading {
    font-size: 12px;
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-tabs {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
}

.mji-tab-btn {
    padding: 6px 14px;
    border-radius: var(--mj-radius-sm, 8px);
    font-size: 12.5px;
    font-weight: 600;
    color: var(--mj-text-secondary);
    background: none;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all 0.15s ease;
    display: inline-flex;
    align-items: center;
    gap: 8px;
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
    gap: 12px;
    margin-top: 12px;
    width: 100%;
}

.mji-card-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
}

.mji-card-header-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13.5px;
    font-weight: 700;
    color: var(--mj-text-primary);
}

.mji-row-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.mji-row-main {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.mji-row-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--mj-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-row-meta {
    font-size: 11.5px;
    color: var(--mj-text-muted);
}

.mji-row-badges {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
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
        <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-my-issues">
            <mj-card Level="elevated" Elevation="sm" Padding="md" class="mji-header">
                <div mjCardHeader class="mji-header-top">
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-hero-wrapper">
                        <div class="mji-identity">
                            <div class="mji-avatar">
                                <mj-icon Name="user" Size="md" Tone="success" [Decorative]="true" />
                            </div>
                            <div>
                                <h2 class="mji-heading">My Issues Hub</h2>
                                <p class="mji-subheading">Issues reported by or assigned to you.</p>
                            </div>
                        </div>
                    </mj-surface>

                    <div class="mji-tabs">
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'reported'"
                            (click)="SetTab('reported')">
                            <span>Reported by Me</span>
                            <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                                {{ ReportedIssues.length }}
                            </mj-badge>
                        </button>
                        <button
                            type="button"
                            class="mji-tab-btn"
                            [class.active]="ActiveTab === 'open'"
                            (click)="SetTab('open')">
                            <span>Active Unresolved</span>
                            <mj-badge [Tone]="OpenIssues.length > 0 ? 'warning' : 'success'" Variant="subtle" Size="xs" [Pill]="true">
                                {{ OpenIssues.length }}
                            </mj-badge>
                        </button>
                    </div>
                </div>

                <div mjCardBody>
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-kpi-bar" aria-label="My issues summary">
                        <mj-stat-tile
                            Label="Reported by Me"
                            [Value]="ReportedIssues.length"
                            Tone="info"
                            IconName="user"
                            BadgeText="Total"
                            BadgeTone="info"
                            Size="sm" />
                        <mj-stat-tile
                            Label="Active Unresolved"
                            [Value]="OpenIssues.length"
                            [Tone]="OpenIssues.length > 0 ? 'warning' : 'success'"
                            IconName="activity"
                            [BadgeText]="OpenIssues.length > 0 ? 'Open' : 'Clear'"
                            [BadgeTone]="OpenIssues.length > 0 ? 'warning' : 'success'"
                            Size="sm" />
                        <mj-stat-tile
                            Label="Critical / High"
                            [Value]="UrgentCount"
                            [Tone]="UrgentCount > 0 ? 'error' : 'neutral'"
                            IconName="alert-triangle"
                            [BadgeText]="UrgentCount > 0 ? 'Urgent' : 'None'"
                            [BadgeTone]="UrgentCount > 0 ? 'error' : 'neutral'"
                            Size="sm" />
                        <mj-stat-tile
                            Label="Resolved"
                            [Value]="ResolvedCount"
                            Tone="success"
                            IconName="check"
                            BadgeText="Done"
                            BadgeTone="success"
                            Size="sm" />
                    </mj-surface>
                </div>
            </mj-card>

            <mj-card Level="base" Elevation="none" Padding="md" class="mji-list-card">
                <div mjCardHeader class="mji-card-header-row">
                    <span class="mji-card-header-title">
                        <mj-icon Name="activity" Size="sm" Tone="info" [Decorative]="true" />
                        {{ ActiveTab === 'reported' ? 'Reported by Me' : 'Active Unresolved' }}
                    </span>
                    <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                        {{ DisplayedIssues.length }} items
                    </mj-badge>
                </div>
                <div mjCardBody class="mji-row-list" role="list">
                    @for (item of DisplayedIssues; track item.ID) {
                        <mj-row
                            Density="sm"
                            [Interactive]="true"
                            [Tone]="SeverityTone(item.Severity)"
                            (AfterSelect)="SelectedIssue = item">
                            <span mjRowLeading>
                                <mj-icon [Name]="SeverityIcon(item.Severity)" Size="sm" [Tone]="SeverityTone(item.Severity)" [Decorative]="true" />
                            </span>
                            <div mjRowContent class="mji-row-main">
                                <span class="mji-row-title">{{ item.IssueNumber }} — {{ item.Title }}</span>
                                <span class="mji-row-meta">{{ item.AppScope }} · {{ FormatDate(item.CreatedAt) }}</span>
                            </div>
                            <div mjRowTrailing class="mji-row-badges">
                                <mj-badge [Tone]="SeverityTone(item.Priority)" Variant="subtle" Size="xs" [Pill]="true">
                                    {{ item.Priority }}
                                </mj-badge>
                                <mj-badge [Tone]="StatusTone(item.StatusName, item.ResolvedAt)" Variant="outline" Size="xs" [Pill]="true">
                                    {{ item.StatusName }}
                                </mj-badge>
                            </div>
                        </mj-row>
                    } @empty {
                        <mj-row Density="sm" Tone="neutral">
                            <span mjRowLeading>
                                <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            </span>
                            <div mjRowContent class="mji-row-main">
                                <span class="mji-row-title">No issues in this view</span>
                                <span class="mji-row-meta">Issues you report or resolve will appear here.</span>
                            </div>
                            <div mjRowTrailing class="mji-row-badges">
                                <mj-badge Tone="neutral" Variant="subtle" Size="xs" [Pill]="true">0</mj-badge>
                            </div>
                        </mj-row>
                    }
                </div>
            </mj-card>

            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }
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

    public get DisplayedIssues(): IssueCardItem[] {
        return this.ActiveTab === 'reported' ? this.ReportedIssues : this.OpenIssues;
    }

    public get UrgentCount(): number {
        return this.OpenIssues.filter((i) => i.Severity === 'Critical' || i.Severity === 'High').length;
    }

    public get ResolvedCount(): number {
        return this.ReportedIssues.filter((i) => !!i.ResolvedAt).length;
    }

    public ngOnInit(): void {
        void this.LoadData();
    }

    public SetTab(tab: 'reported' | 'open'): void {
        this.ActiveTab = tab;
        this.cdr.markForCheck();
    }

    public SeverityTone(level: string | null | undefined): PrimitiveTone {
        return GetSeverityBadgeTone(level);
    }

    public StatusTone(statusName: string | null | undefined, resolvedAt?: Date | null): PrimitiveTone {
        return GetStatusBadgeTone(statusName, resolvedAt);
    }

    public SeverityIcon(severity: string | null | undefined): string {
        return GetSeverityIconName(severity);
    }

    public FormatDate(dateValue: Date | string | null | undefined): string {
        return FormatIssueDate(dateValue);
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

                this.ReportedIssues = items;
                this.OpenIssues = items.filter((i) => !i.ResolvedAt);
            }
        } catch (e) {
            console.error('[MyIssues] Failed to load issues:', e);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
