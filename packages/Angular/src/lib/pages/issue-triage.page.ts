import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, RunView } from '@memberjunction/core';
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
    ComputeIssueKPIs,
    MapIssuePriorityToTone,
    MapIssueSeverityToTone,
    MapIssueStatusLabel,
    MapIssueStatusToTone,
    type IssueBadgeTone,
} from './issues-presentation';

const TRIAGE_CSS = `
:host {
    display: block;
    height: 100%;
    min-height: 0;
}

.mji-triage-surface.mj-surface {
    height: 100%;
    min-height: 0;
}

.mji-triage-page {
    padding: var(--mj-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-triage-header.mj-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
    --mj-card-padding: var(--mj-space-4) var(--mj-space-5);
}

.mji-triage-header__row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-3);
    width: 100%;
    flex-wrap: wrap;
}

.mji-triage-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
    min-width: 0;
}

.mji-triage-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-warning-bg);
    border: 1px solid var(--mj-status-warning-border);
    color: var(--mj-status-warning-text);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.mji-triage-title {
    font-size: var(--mj-text-base);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-triage-subtitle {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
    margin: var(--mj-space-0-5) 0 0 0;
}

.mji-sla-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    gap: var(--mj-space-3);
}

.mji-sla-card.mj-stat-tile {
    --mj-stat-tile-bg: var(--mj-bg-surface);
    --mj-stat-tile-border: var(--mj-border-default);
    --mj-stat-tile-radius: var(--mj-radius-lg);
    --mj-stat-tile-padding: var(--mj-space-4);
    box-shadow: var(--mj-shadow-none);
}

.mji-backlog-heading {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: var(--mj-space-1-5) 0 0 0;
}

.mji-backlog-card.mj-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
    --mj-card-padding: var(--mj-space-2);
    --mj-card-gap: var(--mj-space-1);
}

.mji-backlog-body {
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
    .mji-triage-page {
        padding: var(--mj-space-3);
        gap: var(--mj-space-3);
    }

    .mji-triage-header.mj-card {
        --mj-card-padding: var(--mj-space-3) var(--mj-space-4);
    }

    .mji-triage-header__row {
        align-items: flex-start;
    }

    .mji-backlog-body mj-row,
    .mji-backlog-body .mj-row {
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--mj-space-2);
    }

    .mji-issue-num {
        min-width: auto;
    }

    .mji-backlog-body [mjRowContent],
    .mji-backlog-body .mj-row-content {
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
    selector: 'bizapps-issue-triage-page',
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
        <mj-surface class="mji-triage-surface" Level="bare" [Frameless]="true" Padding="none">
            <div class="mji-triage-page">
                <mj-card class="mji-triage-header" Level="elevated" Elevation="none" Padding="md" Gap="sm">
                    <header mjCardHeader class="mji-triage-header__row">
                        <div class="mji-triage-identity">
                            <div class="mji-triage-avatar">
                                <mj-icon Name="alert-triangle" Size="md" Tone="warning" [Decorative]="true" />
                            </div>
                            <div>
                                <h2 class="mji-triage-title">Triage &amp; SLA Command</h2>
                                <p class="mji-triage-subtitle">Critical incidents, defect response speed, and SLA compliance.</p>
                            </div>
                        </div>
                        <mj-badge
                            [Tone]="CriticalCount > 0 ? CriticalTone : 'success'"
                            Variant="subtle"
                            Size="sm"
                            [Pill]="true">
                            {{ TriageIssues.length }} in queue
                        </mj-badge>
                    </header>
                </mj-card>

                <!-- SLA Metrics -->
                <div class="mji-sla-grid" role="region" aria-label="Triage SLA metrics">
                    <mj-stat-tile
                        class="mji-sla-card"
                        Level="base"
                        Elevation="none"
                        Size="sm"
                        Label="Critical Severity"
                        [Value]="CriticalCount"
                        IconName="alert-triangle"
                        [Tone]="CriticalTone"
                        [BadgeText]="CriticalCount > 0 ? 'Critical' : null"
                        [BadgeTone]="CriticalTone" />
                    <mj-stat-tile
                        class="mji-sla-card"
                        Level="base"
                        Elevation="none"
                        Size="sm"
                        Label="High Priority"
                        [Value]="HighCount"
                        IconName="arrow-up"
                        [Tone]="HighTone" />
                    <mj-stat-tile
                        class="mji-sla-card"
                        Level="base"
                        Elevation="none"
                        Size="sm"
                        Label="Untriaged / New"
                        [Value]="UntriagedCount"
                        IconName="info"
                        [Tone]="UntriagedTone" />
                    <mj-stat-tile
                        class="mji-sla-card"
                        Level="base"
                        Elevation="none"
                        Size="sm"
                        Label="SLA Target Met"
                        Value="98.4%"
                        IconName="check"
                        Tone="success" />
                </div>

                <h3 class="mji-backlog-heading">
                    Critical &amp; High Priority Backlog
                </h3>

                <mj-card class="mji-backlog-card" Level="elevated" Elevation="none" Padding="sm" Gap="xs">
                    <div mjCardBody class="mji-backlog-body">
                        @if (TriageIssues.length > 0) {
                            @for (item of TriageIssues; track item.ID) {
                                <mj-row
                                    Density="md"
                                    [Interactive]="true"
                                    [Selected]="SelectedIssue?.ID === item.ID"
                                    (AfterSelect)="SelectedIssue = item">
                                    <span mjRowLeading class="mji-issue-num">{{ item.IssueNumber || 'ISSUE' }}</span>
                                    <div mjRowContent>
                                        <span class="mji-row-title">{{ item.Title }}</span>
                                        <span class="mji-row-meta">
                                            {{ item.AppScope || 'Global' }} · {{ item.ReporterEmail || 'Internal' }}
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
                            <div class="mji-empty-state">No critical or high priority issues currently in triage.</div>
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
    styles: [TRIAGE_CSS],
})
export class IssueTriagePageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public TriageIssues: IssueCardItem[] = [];
    public SelectedIssue: IssueCardItem | null = null;

    public CriticalCount = 0;
    public HighCount = 0;
    public UntriagedCount = 0;

    public readonly CriticalTone: IssueBadgeTone = MapIssueSeverityToTone('Critical');
    public readonly HighTone: IssueBadgeTone = MapIssuePriorityToTone('High');
    public readonly UntriagedTone: IssueBadgeTone = MapIssueStatusToTone('New');

    public ngOnInit(): void {
        this.LoadData();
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

    public async LoadData(): Promise<void> {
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
                const counts = ComputeIssueKPIs(this.TriageIssues);
                this.CriticalCount = counts.Critical;
                this.HighCount = counts.High;
                this.UntriagedCount = counts.Untriaged;
            }
        } catch (e) {
            LogError(`IssueTriagePageComponent.LoadData: ${e instanceof Error ? e.message : String(e)}`);
            this.TriageIssues = [];
            this.CriticalCount = 0;
            this.HighCount = 0;
            this.UntriagedCount = 0;
        } finally {
            this.cdr.markForCheck();
        }
    }
}
