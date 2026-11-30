import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import { MJPageLayoutComponent } from '@memberjunction/ng-ui-components';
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
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';
import {
    FormatIssueShortDate,
    MapSeverityToPrimitiveIcon,
    MapSeverityToPrimitiveTone,
    MapStatusToPrimitiveTone,
} from '../shared/issue-primitive-helpers';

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
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-header-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
}

.mji-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-4);
    flex-wrap: wrap;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
}

.mji-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-success-bg);
    color: var(--mj-status-success-text);
    border: 1px solid var(--mj-status-success-border);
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
    align-items: center;
    gap: var(--mj-space-2);
}

.mji-tab-btn {
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    padding: var(--mj-space-1-5) var(--mj-space-3);
    border-radius: var(--mj-radius-md);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-secondary);
    background: none;
    border: 1px solid transparent;
    cursor: pointer;
    transition: all var(--mj-transition-fast);
}

.mji-tab-btn.active {
    background: var(--mj-bg-surface-elevated);
    border-color: var(--mj-border-default);
    color: var(--mj-text-primary);
}

.mji-list-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
}

.mji-list-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
}

.mji-list-body {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-1-5);
}

.mji-issue-row {
    --mj-row-border: var(--mj-border-subtle);
}

.mji-row-leading {
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-2);
    min-width: 132px;
}

.mji-issue-num {
    font-family: var(--mj-font-family);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    color: var(--mj-brand-primary);
}

.mji-row-content {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-0-5);
    min-width: 0;
}

.mji-row-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-row-meta {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
}

.mji-row-trailing {
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-empty-state {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--mj-space-2);
    padding: var(--mj-space-6);
    color: var(--mj-text-muted);
    font-size: var(--mj-text-sm);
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
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJBadgeComponent,
        MJIconComponent,
        IssueDetailPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-page-layout>
            <div class="mji-my-issues">
                <!-- 1. Header Card -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
                    <mj-card Level="base" Elevation="none" Padding="md" Gap="sm" class="mji-header-card">
                        <div class="mji-header-row">
                            <div class="mji-identity">
                                <div class="mji-avatar">
                                    <mj-icon Name="user" Size="md" [Decorative]="true" />
                                </div>
                                <div>
                                    <h2 class="mji-title">My Issues Hub</h2>
                                    <p class="mji-subtitle">Issues reported by or assigned to you.</p>
                                </div>
                            </div>

                            <div class="mji-tabs" role="tablist" aria-label="My issues view">
                                <button
                                    type="button"
                                    role="tab"
                                    class="mji-tab-btn"
                                    [attr.aria-selected]="ActiveTab === 'reported'"
                                    [class.active]="ActiveTab === 'reported'"
                                    (click)="SetTab('reported')">
                                    <span>Reported by Me</span>
                                    <mj-badge Tone="neutral" Variant="subtle" Size="xs" Pill>{{ ReportedIssues.length }}</mj-badge>
                                </button>
                                <button
                                    type="button"
                                    role="tab"
                                    class="mji-tab-btn"
                                    [attr.aria-selected]="ActiveTab === 'open'"
                                    [class.active]="ActiveTab === 'open'"
                                    (click)="SetTab('open')">
                                    <span>Active Unresolved</span>
                                    <mj-badge [Tone]="OpenIssues.length > 0 ? 'warning' : 'neutral'" Variant="subtle" Size="xs" Pill>{{ OpenIssues.length }}</mj-badge>
                                </button>
                            </div>
                        </div>
                    </mj-card>
                </mj-surface>

                <!-- 2. Issue Queue Card -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
                    <mj-card Level="base" Elevation="none" Padding="sm" Gap="xs" class="mji-list-card">
                        <div mjCardHeader>
                            <span class="mji-list-title">{{ ActiveTab === 'reported' ? 'Reported by Me' : 'Active Unresolved' }}</span>
                            <mj-badge Tone="neutral" Variant="subtle" Size="xs" Pill>{{ DisplayedIssues.length }}</mj-badge>
                        </div>
                        <div mjCardBody class="mji-list-body">
                            @if (DisplayedIssues.length > 0) {
                                @for (issue of DisplayedIssues; track issue.ID) {
                                    <mj-row
                                        class="mji-issue-row"
                                        [Interactive]="true"
                                        Density="md"
                                        [Selected]="SelectedIssue?.ID === issue.ID"
                                        (AfterSelect)="OnSelectIssue(issue)">
                                        <span mjRowLeading class="mji-row-leading">
                                            <mj-icon
                                                [Name]="GetSeverityIcon(issue.Severity)"
                                                Size="sm"
                                                [Tone]="GetSeverityTone(issue.Severity)"
                                                [Decorative]="true" />
                                            <span class="mji-issue-num">{{ issue.IssueNumber || 'ISSUE' }}</span>
                                        </span>
                                        <span mjRowContent class="mji-row-content">
                                            <span class="mji-row-title">{{ issue.Title }}</span>
                                            <span class="mji-row-meta">{{ issue.AppScope || 'Global' }} · {{ issue.ReporterEmail || 'Internal' }} · {{ FormatDate(issue.CreatedAt) }}</span>
                                        </span>
                                        <span mjRowTrailing class="mji-row-trailing">
                                            <mj-badge [Tone]="GetSeverityTone(issue.Severity)" Variant="subtle" Size="xs" Pill>{{ issue.Severity }}</mj-badge>
                                            <mj-badge [Tone]="GetSeverityTone(issue.Priority)" Variant="outline" Size="xs" Pill>{{ issue.Priority }}</mj-badge>
                                            <mj-badge [Tone]="GetStatusTone(issue.StatusName)" Variant="subtle" Size="xs" Pill>{{ issue.StatusName || 'Reported' }}</mj-badge>
                                        </span>
                                    </mj-row>
                                }
                            } @else {
                                <div class="mji-empty-state">
                                    <mj-icon Name="info" Size="sm" [Decorative]="true" />
                                    <span>No issues match the current filter criteria.</span>
                                </div>
                            }
                        </div>
                    </mj-card>
                </mj-surface>

                @if (SelectedIssue) {
                    <bizapps-issue-detail-panel
                        [Issue]="SelectedIssue"
                        (Close)="SelectedIssue = null">
                    </bizapps-issue-detail-panel>
                }
            </div>
        </mj-page-layout>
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

    public ngOnInit(): void {
        void this.LoadData();
    }

    public SetTab(tab: 'reported' | 'open'): void {
        this.ActiveTab = tab;
        this.cdr.markForCheck();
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

    public OnSelectIssue(issue: IssueCardItem): void {
        this.SelectedIssue = issue;
        this.cdr.markForCheck();
    }

    public GetSeverityTone(severity: string): PrimitiveTone {
        return MapSeverityToPrimitiveTone(severity);
    }

    public GetStatusTone(statusName: string): PrimitiveTone {
        return MapStatusToPrimitiveTone(statusName);
    }

    public GetSeverityIcon(severity: string): string {
        return MapSeverityToPrimitiveIcon(severity);
    }

    public FormatDate(d: Date): string {
        return FormatIssueShortDate(d);
    }
}
