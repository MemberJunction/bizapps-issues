import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, RunView } from '@memberjunction/core';
import {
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
    BuildTriageKpiTiles,
    ComputeIssueTriageKPIs,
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
    type IssueTriageKPIs,
} from './issues-presentation';

const TRIAGE_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-triage-page {
    height: 100%;
}

.mji-header-meta {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
}

.mji-page-surface {
    width: 100%;
}

.mji-page-body {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
}

.mji-sla-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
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
    selector: 'bizapps-issue-triage-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJPageLayoutComponent,
        MJPageHeaderComponent,
        MJPageBodyComponent,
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
        <mj-page-layout class="mji-triage-page">
            <mj-page-header
                Title="Triage & SLA Command"
                Icon="fa-solid fa-stopwatch-20"
                Subtitle="Critical incidents, defect response speed, and SLA compliance.">
                <div meta class="mji-header-meta">
                    <mj-badge
                        [Tone]="CriticalCount > 0 ? 'error' : 'success'"
                        Variant="subtle"
                        Size="sm"
                        [Pill]="true">
                        {{ FormatCount(TriageIssues.length) }} queued
                    </mj-badge>
                </div>
            </mj-page-header>

            <mj-page-body [Padding]="true">
                <mj-surface class="mji-page-surface" Level="bare" [Frameless]="true" Padding="none">
                    <div mjSurfaceBody class="mji-page-body">
                        <!-- SLA Metrics -->
                        <div class="mji-sla-grid">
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
                                <h2 class="mji-card-title">Critical &amp; High Priority Backlog</h2>
                                <mj-badge Tone="info" Variant="subtle" Size="sm" [Pill]="true">
                                    {{ FormatCount(TriageIssues.length) }}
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
                                } @else if (TriageIssues.length === 0) {
                                    <mj-row Density="md" Tone="success">
                                        <span mjRowLeading>
                                            <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                                        </span>
                                        <span mjRowContent>No critical or high-priority issues awaiting triage.</span>
                                        <span mjRowTrailing>
                                            <mj-badge Tone="success" Variant="subtle" Size="sm" [Pill]="true">Clear</mj-badge>
                                        </span>
                                    </mj-row>
                                } @else {
                                    @for (item of TriageIssues; track item.ID) {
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
                                                    {{ item.AppScope }} &middot; {{ item.ReporterEmail || 'Internal' }} &middot; {{ FormatDate(item.CreatedAt) }}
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
    styles: [TRIAGE_CSS],
})
export class IssueTriagePageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public TriageIssues: IssueCardItem[] = [];
    public SelectedIssue: IssueCardItem | null = null;
    public LoadError: string | null = null;

    public CriticalCount = 0;
    public HighCount = 0;
    public UntriagedCount = 0;
    public TriageKPIs: IssueTriageKPIs = ComputeIssueTriageKPIs([]);
    public KpiTiles: readonly IssueKpiTileViewModel[] = BuildTriageKpiTiles(this.TriageKPIs);

    public ngOnInit(): void {
        void this.LoadData();
    }

    public async LoadData(): Promise<void> {
        this.LoadError = null;
        try {
            const rv = new RunView();
            const res = await rv.RunView<IssueSimpleRow>({
                EntityName: 'MJ_BizApps_Issues: Issues',
                ExtraFilter: `Severity IN ('Critical', 'High') OR StatusID IS NULL`,
                OrderBy: '__mj_CreatedAt DESC',
                Fields: [...ISSUE_LIST_FIELDS],
                ResultType: 'simple',
            });

            if (res?.Success && res.Results) {
                this.TriageIssues = res.Results.map(MapIssueSimpleRowToCardItem);
            } else {
                this.TriageIssues = [];
            }
            this.UpdateMetrics();
        } catch (e) {
            LogError(`IssueTriagePageComponent.LoadData: ${e instanceof Error ? e.message : String(e)}`);
            this.TriageIssues = [];
            this.LoadError = 'Unable to load triage backlog. Please try again.';
            this.UpdateMetrics();
        } finally {
            this.cdr.markForCheck();
        }
    }

    private UpdateMetrics(): void {
        this.TriageKPIs = ComputeIssueTriageKPIs(this.TriageIssues);
        this.CriticalCount = this.TriageKPIs.CriticalCount;
        this.HighCount = this.TriageKPIs.HighCount;
        this.UntriagedCount = this.TriageKPIs.UntriagedCount;
        this.KpiTiles = BuildTriageKpiTiles(this.TriageKPIs);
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
