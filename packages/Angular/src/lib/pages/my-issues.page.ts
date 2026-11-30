import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, Metadata, RunView } from '@memberjunction/core';
import { EscapeSQLString } from '@memberjunction/global';
import {
    MJButtonDirective,
    MJPageBodyComponent,
    MJPageHeaderComponent,
    MJPageLayoutComponent,
} from '@memberjunction/ng-ui-components';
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
    MJSurfaceBodyDirective,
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
import {
    BuildMyIssuesKpiTiles,
    ComputeMyIssuesKPIs,
    FormatIssueCount,
    FormatIssueDateShort,
    FormatIssuePriorityLabel,
    FormatIssueSeverityLabel,
    FormatIssueStatusLabel,
    MapIssuePriorityToTone,
    MapIssueSeverityToIcon,
    MapIssueSeverityToTone,
    MapIssueStatusToTone,
    type IssueKpiTileViewModel,
    type IssuePrimitiveIconName,
    type MyIssuesKPIs,
} from './issues-presentation';

const MY_ISSUES_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-my-issues {
    height: 100%;
}

.mji-header-meta {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
}

.mji-tabs {
    display: flex;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-page-surface {
    width: 100%;
}

.mji-page-body {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
}

.mji-kpi-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: var(--mj-space-3);
}

.mji-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-2);
    width: 100%;
}

.mji-card-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-row-list {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-2);
}

.mji-row-main {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-0-5);
    min-width: 0;
}

.mji-row-headline {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-issue-num {
    font-weight: var(--mj-font-bold);
    color: var(--mj-brand-primary);
    font-size: var(--mj-text-xs);
}

.mji-issue-title {
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-primary);
    font-size: var(--mj-text-sm);
}

.mji-row-meta {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-muted);
}

.mji-row-badges {
    display: flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    flex-wrap: wrap;
}
`;

@Component({
    selector: 'bizapps-my-issues-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJPageLayoutComponent,
        MJPageHeaderComponent,
        MJPageBodyComponent,
        MJButtonDirective,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJStatTileComponent,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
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
        <mj-page-layout class="mji-my-issues">
            <mj-page-header
                Title="My Issues Hub"
                Icon="fa-solid fa-user-shield"
                Subtitle="Issues reported by or assigned to you.">
                <div meta class="mji-header-meta">
                    <mj-badge Tone="info" Variant="subtle" Size="sm" [Pill]="true">
                        {{ FormatCount(DisplayedIssues.length) }} shown
                    </mj-badge>
                </div>

                <div actions class="mji-tabs">
                    <button
                        type="button"
                        mjButton
                        [Variant]="ActiveTab === 'reported' ? 'primary' : 'outline'"
                        Size="sm"
                        [Toggleable]="true"
                        [Selected]="ActiveTab === 'reported'"
                        (click)="SetTab('reported')">
                        <i class="fa-solid fa-paper-plane" aria-hidden="true"></i>
                        Reported by Me ({{ FormatCount(ReportedIssues.length) }})
                    </button>
                    <button
                        type="button"
                        mjButton
                        [Variant]="ActiveTab === 'open' ? 'primary' : 'outline'"
                        Size="sm"
                        [Toggleable]="true"
                        [Selected]="ActiveTab === 'open'"
                        (click)="SetTab('open')">
                        <i class="fa-solid fa-circle-dot" aria-hidden="true"></i>
                        Active Unresolved ({{ FormatCount(OpenIssues.length) }})
                    </button>
                </div>
            </mj-page-header>

            <mj-page-body [Padding]="true">
                <mj-surface class="mji-page-surface" Level="bare" [Frameless]="true" Padding="none">
                    <div mjSurfaceBody class="mji-page-body">
                        <div class="mji-kpi-grid">
                            @for (tile of KpiTiles; track tile.Id) {
                                <mj-stat-tile
                                    Level="base"
                                    Elevation="none"
                                    Size="sm"
                                    [Label]="tile.Label"
                                    [Value]="tile.Value"
                                    [Tone]="tile.Tone"
                                    [IconName]="tile.IconName"
                                    [IconTone]="tile.Tone"
                                    [BadgeText]="tile.BadgeText"
                                    [BadgeTone]="tile.BadgeTone"
                                    BadgeVariant="subtle" />
                            }
                        </div>

                        <mj-card Level="base" Elevation="none" Padding="md" Gap="sm">
                            <div mjCardHeader class="mji-card-header">
                                <h2 class="mji-card-title">
                                    {{ ActiveTab === 'reported' ? 'Reported by Me' : 'Active Unresolved' }}
                                </h2>
                                <mj-badge Tone="info" Variant="subtle" Size="sm" [Pill]="true">
                                    {{ FormatCount(DisplayedIssues.length) }}
                                </mj-badge>
                            </div>

                            <div mjCardBody class="mji-row-list">
                                @if (LoadError) {
                                    <mj-row Density="md" Tone="error" role="alert">
                                        <span mjRowLeading>
                                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                                        </span>
                                        <span mjRowContent>{{ LoadError }}</span>
                                        <span mjRowTrailing>
                                            <mj-badge Tone="error" Variant="subtle" Size="sm" [Pill]="true">Error</mj-badge>
                                        </span>
                                    </mj-row>
                                } @else if (DisplayedIssues.length === 0) {
                                    <mj-row Density="md" Tone="neutral">
                                        <span mjRowLeading>
                                            <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                                        </span>
                                        <span mjRowContent>No issues found in this view.</span>
                                        <span mjRowTrailing>
                                            <mj-badge Tone="neutral" Variant="subtle" Size="sm" [Pill]="true">0 Issues</mj-badge>
                                        </span>
                                    </mj-row>
                                } @else {
                                    @for (item of DisplayedIssues; track item.ID) {
                                        <mj-row
                                            Density="md"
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
                                            <div mjRowContent class="mji-row-main">
                                                <div class="mji-row-headline">
                                                    <span class="mji-issue-num">{{ item.IssueNumber }}</span>
                                                    <span class="mji-issue-title">{{ item.Title }}</span>
                                                </div>
                                                <span class="mji-row-meta">
                                                    {{ item.AppScope }} &middot; {{ FormatDate(item.CreatedAt) }}
                                                </span>
                                            </div>
                                            <div mjRowTrailing class="mji-row-badges">
                                                <mj-badge [Tone]="GetSeverityTone(item.Severity)" Variant="subtle" Size="sm" [Pill]="true">
                                                    {{ FormatSeverity(item.Severity) }}
                                                </mj-badge>
                                                <mj-badge [Tone]="GetPriorityTone(item.Priority)" Variant="outline" Size="sm" [Pill]="true">
                                                    {{ FormatPriority(item.Priority) }}
                                                </mj-badge>
                                                <mj-badge [Tone]="GetStatusTone(item.StatusName)" Variant="subtle" Size="sm" [Pill]="true">
                                                    {{ FormatStatus(item.StatusName) }}
                                                </mj-badge>
                                            </div>
                                        </mj-row>
                                    }
                                }
                            </div>
                        </mj-card>
                    </div>
                </mj-surface>
            </mj-page-body>

            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }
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
    public LoadError: string | null = null;

    public MyKPIs: MyIssuesKPIs = ComputeMyIssuesKPIs([]);
    public KpiTiles: readonly IssueKpiTileViewModel[] = BuildMyIssuesKpiTiles(this.MyKPIs);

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
        this.LoadError = null;
        try {
            // "My Issues" must only ever show the viewer's own reported issues — never
            // other users' issues or reporter emails. Scope the query to the current
            // user's email (the field report-issue stamps); with no identified user,
            // show nothing rather than everything.
            const currentUserEmail = new Metadata().CurrentUser?.Email?.trim();
            if (!currentUserEmail) {
                this.ReportedIssues = [];
                this.OpenIssues = [];
                this.UpdateMetrics();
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
            } else {
                this.ReportedIssues = [];
                this.OpenIssues = [];
            }
            this.UpdateMetrics();
        } catch (e) {
            LogError(`MyIssuesPageComponent.LoadData: ${e instanceof Error ? e.message : String(e)}`);
            this.ReportedIssues = [];
            this.OpenIssues = [];
            this.LoadError = 'Unable to load your issues. Please try again.';
            this.UpdateMetrics();
        } finally {
            this.cdr.markForCheck();
        }
    }

    private UpdateMetrics(): void {
        this.MyKPIs = ComputeMyIssuesKPIs(this.ReportedIssues);
        this.KpiTiles = BuildMyIssuesKpiTiles(this.MyKPIs);
    }

    public GetSeverityTone(severity: string): PrimitiveTone {
        return MapIssueSeverityToTone(severity);
    }

    public GetPriorityTone(priority: string): PrimitiveTone {
        return MapIssuePriorityToTone(priority);
    }

    public GetStatusTone(status: string): PrimitiveTone {
        return MapIssueStatusToTone(status);
    }

    public GetSeverityIcon(severity: string): IssuePrimitiveIconName {
        return MapIssueSeverityToIcon(severity);
    }

    public FormatSeverity(severity: string): string {
        return FormatIssueSeverityLabel(severity);
    }

    public FormatPriority(priority: string): string {
        return FormatIssuePriorityLabel(priority);
    }

    public FormatStatus(status: string): string {
        return FormatIssueStatusLabel(status);
    }

    public FormatCount(count: number): string {
        return FormatIssueCount(count);
    }

    public FormatDate(value: Date): string {
        return FormatIssueDateShort(value);
    }
}
