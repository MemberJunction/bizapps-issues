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
    MJStatTileComponent,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import { ReportIssueComponent } from '../components/report-issue/report-issue.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';
import { GetSeverityIcon, GetSeverityTone } from '../shared/issue-severity-utils';

const MY_ISSUES_CSS = `
.mji-my-issues {
    padding: var(--mj-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-hero-surface,
.mji-kpi-surface {
    width: 100%;
}

.mji-header-card,
.mji-queue-card,
.mji-empty-card {
    width: 100%;
}

.mji-header {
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
}

.mji-avatar {
    width: var(--mj-control-height-md);
    height: var(--mj-control-height-md);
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

.mji-header-actions {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2-5);
    flex-wrap: wrap;
}

.mji-btn-primary {
    background: var(--mj-brand-primary);
    color: var(--mj-brand-on-primary);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    padding: var(--mj-space-2) var(--mj-space-4);
    border-radius: var(--mj-radius-md);
    border: none;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    transition: all var(--mj-transition-fast);
}

.mji-btn-primary:hover {
    background: var(--mj-brand-primary-hover);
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
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--mj-space-3);
    padding-top: var(--mj-space-3);
    border-top: 1px solid var(--mj-border-subtle);
}

.mji-queue-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
}

.mji-queue-rows {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-1-5);
}

.mji-row-badges {
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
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
        IssueListComponent,
        IssueDetailPanelComponent,
        ReportIssueComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="mji-my-issues">
            <mj-surface class="mji-hero-surface" Level="bare" [Frameless]="true" Padding="none" aria-label="My Issues header">
                <mj-card class="mji-header-card" Level="elevated" Elevation="sm" Padding="lg" Gap="md">
                    <div mjCardHeader class="mji-header">
                        <div class="mji-identity">
                            <div class="mji-avatar">
                                <mj-icon Name="user" Size="md" Tone="success" [Decorative]="true" />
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
                                    <span>Reported by Me</span>
                                    <mj-badge Tone="info" Variant="subtle" Size="xs" Pill>{{ ReportedIssues.length }}</mj-badge>
                                </button>
                                <button
                                    type="button"
                                    class="mji-tab-btn"
                                    [class.active]="ActiveTab === 'open'"
                                    (click)="SetTab('open')">
                                    <span>Active Unresolved</span>
                                    <mj-badge [Tone]="OpenIssues.length > 0 ? 'warning' : 'success'" Variant="subtle" Size="xs" Pill>{{ OpenIssues.length }}</mj-badge>
                                </button>
                            </div>

                            <button type="button" class="mji-btn-primary" (click)="OpenReportDialog()">
                                <i class="fa-solid fa-plus" aria-hidden="true"></i> Report Issue
                            </button>
                        </div>
                    </div>

                    <div mjCardBody>
                        <mj-surface class="mji-kpi-surface" Level="bare" [Frameless]="true" Padding="none" aria-label="My Issues summary">
                            <div class="mji-kpi-grid">
                                <mj-stat-tile
                                    Label="Reported by Me"
                                    [Value]="ReportedIssues.length"
                                    IconName="user"
                                    IconTone="info"
                                    Size="sm"
                                    Level="sunken"
                                    Elevation="none"
                                    BadgeText="Total"
                                    BadgeTone="info"
                                    BadgeVariant="subtle"
                                />
                                <mj-stat-tile
                                    Label="Active Unresolved"
                                    [Value]="OpenIssues.length"
                                    IconName="activity"
                                    [IconTone]="OpenIssues.length > 0 ? 'warning' : 'success'"
                                    [Tone]="OpenIssues.length > 0 ? 'warning' : 'neutral'"
                                    Size="sm"
                                    Level="sunken"
                                    Elevation="none"
                                    [BadgeText]="OpenIssues.length > 0 ? 'Open' : 'Clear'"
                                    [BadgeTone]="OpenIssues.length > 0 ? 'warning' : 'success'"
                                    BadgeVariant="subtle"
                                />
                            </div>
                        </mj-surface>
                    </div>
                </mj-card>
            </mj-surface>

            @if (DisplayedIssues.length === 0) {
                <mj-card class="mji-empty-card" Level="sunken" Elevation="none" Padding="md" Gap="sm">
                    <div mjCardBody>
                        <mj-row class="mji-empty-row" Density="md">
                            <span mjRowLeading>
                                <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            </span>
                            <span mjRowContent>No issues found in this queue.</span>
                            <span mjRowTrailing>
                                <mj-badge Tone="neutral" Variant="subtle" Size="xs" Pill>0 items</mj-badge>
                            </span>
                        </mj-row>
                    </div>
                </mj-card>
            } @else {
                <mj-card class="mji-queue-card" Level="base" Elevation="none" Padding="md" Gap="sm">
                    <div mjCardHeader class="mji-header">
                        <span class="mji-queue-title">Quick Queue</span>
                        <mj-badge Tone="info" Variant="subtle" Size="xs" Pill>{{ DisplayedIssues.length }} items</mj-badge>
                    </div>
                    <div mjCardBody class="mji-queue-rows">
                        @for (item of DisplayedIssues.slice(0, 5); track item.ID) {
                            <mj-row
                                Density="sm"
                                [Interactive]="true"
                                [Selected]="SelectedIssue?.ID === item.ID"
                                [Tone]="GetSeverityTone(item.Severity)"
                                (AfterSelect)="SelectedIssue = item">
                                <span mjRowLeading>
                                    <mj-icon
                                        [Name]="GetSeverityIcon(item.Severity)"
                                        Size="sm"
                                        [Tone]="GetSeverityTone(item.Severity)"
                                        [Decorative]="true" />
                                </span>
                                <span mjRowContent>{{ item.IssueNumber }} &mdash; {{ item.Title }}</span>
                                <span mjRowTrailing class="mji-row-badges">
                                    <mj-badge [Tone]="GetSeverityTone(item.Severity)" Variant="subtle" Size="xs" Pill>
                                        {{ item.Severity }}
                                    </mj-badge>
                                    <mj-badge Tone="neutral" Variant="outline" Size="xs">
                                        {{ item.StatusName }}
                                    </mj-badge>
                                </span>
                            </mj-row>
                        }
                    </div>
                </mj-card>
            }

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

    public OpenReportDialog(): void {
        this.ShowReportDialog = true;
        this.cdr.markForCheck();
    }

    public async OnIssueReported(): Promise<void> {
        this.ShowReportDialog = false;
        await this.LoadData();
    }

    public readonly GetSeverityTone = GetSeverityTone;
    public readonly GetSeverityIcon = GetSeverityIcon;

    public async LoadData(): Promise<void> {
        try {
            // "My Issues" must only ever show the viewer's own reported issues — never
            // other users' issues or reporter emails. Scope the query to the current
            // user's email (the field report-issue stamps); with no identified user,
            // show nothing rather than everything.
            const currentUserEmail = new Metadata().CurrentUser?.Email?.trim();
            this.CurrentUserEmail = currentUserEmail || null;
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
