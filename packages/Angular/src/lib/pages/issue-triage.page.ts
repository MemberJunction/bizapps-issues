import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, RunView } from '@memberjunction/core';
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
    ComputeIssueTriageKPIs,
    FormatIssueCountLabel,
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

const TRIAGE_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-triage-page {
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

.mji-triage-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-3);
    flex-wrap: wrap;
}

.mji-triage-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
    min-inline-size: 0;
}

.mji-triage-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-warning);
    color: var(--mj-status-on-warning);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--mj-text-base);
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
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--mj-space-3);
}

.mji-backlog-heading {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: var(--mj-space-1-5) 0 0 0;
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
    selector: 'bizapps-issue-triage-page',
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
            <div class="mji-triage-page">
                <mj-card Level="elevated" Elevation="sm" Padding="md" Gap="none" aria-label="Triage and SLA header">
                    <div class="mji-triage-header-row">
                        <div class="mji-triage-identity">
                            <div class="mji-triage-avatar" aria-hidden="true">
                                <i class="fa-solid fa-stopwatch-20"></i>
                            </div>
                            <div>
                                <h2 class="mji-triage-title">Triage &amp; SLA Command</h2>
                                <p class="mji-triage-subtitle">Critical incidents, defect response speed, and SLA compliance.</p>
                            </div>
                        </div>
                        <mj-badge [Tone]="TriageIssues.length > 0 ? 'warning' : 'neutral'" Variant="subtle" Size="sm" Pill>
                            {{ FormatCount(TriageIssues.length, 'queued issue') }}
                        </mj-badge>
                    </div>
                </mj-card>

                <!-- SLA Metrics -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none" aria-label="SLA triage metrics">
                    <div class="mji-sla-grid">
                        <mj-stat-tile
                            Label="Critical Severity"
                            [Value]="CriticalCount"
                            IconName="alert-triangle"
                            [Tone]="CriticalCount > 0 ? 'error' : 'neutral'"
                            [IconTone]="CriticalCount > 0 ? 'error' : 'neutral'"
                            Size="md"
                            Level="elevated"
                            Elevation="sm" />
                        <mj-stat-tile
                            Label="High Priority"
                            [Value]="HighCount"
                            IconName="alert-triangle"
                            [Tone]="HighCount > 0 ? 'warning' : 'neutral'"
                            [IconTone]="HighCount > 0 ? 'warning' : 'neutral'"
                            Size="md"
                            Level="elevated"
                            Elevation="sm" />
                        <mj-stat-tile
                            Label="Untriaged / New"
                            [Value]="UntriagedCount"
                            IconName="info"
                            [Tone]="UntriagedCount > 0 ? 'info' : 'neutral'"
                            [IconTone]="UntriagedCount > 0 ? 'info' : 'neutral'"
                            Size="md"
                            Level="elevated"
                            Elevation="sm" />
                        <mj-stat-tile
                            Label="SLA Target Met"
                            Value="98.4%"
                            IconName="check"
                            Tone="success"
                            IconTone="success"
                            Size="md"
                            Level="elevated"
                            Elevation="sm" />
                    </div>
                </mj-surface>

                <h3 class="mji-backlog-heading">
                    Critical &amp; High Priority Backlog
                </h3>

                @if (TriageIssues.length > 0) {
                    <mj-card Level="elevated" Elevation="sm" Padding="xs" Gap="xs">
                        @for (item of TriageIssues; track item.ID) {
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
                                <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                            </span>
                            <span mjRowContent class="mji-empty-text">
                                No critical, high-priority, or untriaged issues in the backlog.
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
    styles: [TRIAGE_CSS]
})
export class IssueTriagePageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public TriageIssues: IssueCardItem[] = [];
    public SelectedIssue: IssueCardItem | null = null;

    public CriticalCount = 0;
    public HighCount = 0;
    public UntriagedCount = 0;

    public ngOnInit(): void {
        this.LoadData();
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

    public FormatCount(count: number, singular: string): string {
        return FormatIssueCountLabel(count, singular);
    }

    public FormatMeta(item: IssueCardItem): string {
        return FormatIssueRowMeta(item.AppScope, item.ReporterEmail, item.CreatedAt);
    }

    public async LoadData(): Promise<void> {
        try {
            const rv = new RunView();
            const res = await rv.RunView<IssueSimpleRow>({
                EntityName: 'MJ_BizApps_Issues: Issues',
                ExtraFilter: `Severity IN ('Critical', 'High') OR StatusID IS NULL`,
                OrderBy: '__mj_CreatedAt DESC',
                Fields: [...ISSUE_LIST_FIELDS],
                ResultType: 'simple'
            });

            if (res?.Success && res.Results) {
                this.TriageIssues = res.Results.map(MapIssueSimpleRowToCardItem);
                const kpis = ComputeIssueTriageKPIs(res.Results);
                this.CriticalCount = kpis.Critical;
                this.HighCount = kpis.High;
                this.UntriagedCount = kpis.Untriaged;
            }
        } catch (err) {
            LogError(`IssueTriagePageComponent.LoadData: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
