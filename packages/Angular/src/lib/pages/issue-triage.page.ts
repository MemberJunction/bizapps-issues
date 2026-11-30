import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RunView } from '@memberjunction/core';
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

const TRIAGE_CSS = `
.mji-triage-page {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-triage-header,
.mji-backlog-card {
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
    color: var(--mj-status-warning);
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

.mji-sla-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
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
        <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-triage-page">
            <mj-card Level="elevated" Elevation="sm" Padding="md" class="mji-triage-header">
                <div mjCardHeader class="mji-header-top">
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-hero-wrapper">
                        <div class="mji-identity">
                            <div class="mji-avatar">
                                <mj-icon Name="alert-triangle" Size="md" Tone="warning" [Decorative]="true" />
                            </div>
                            <div>
                                <h2 class="mji-heading">Triage &amp; SLA Command</h2>
                                <p class="mji-subheading">Critical incidents, defect response speed, and SLA compliance.</p>
                            </div>
                        </div>
                    </mj-surface>

                    <mj-badge
                        [Tone]="CriticalCount > 0 ? 'error' : 'success'"
                        Variant="subtle"
                        Size="sm"
                        [Pill]="true">
                        {{ CriticalCount > 0 ? CriticalCount + ' Critical Open' : 'SLA Healthy' }}
                    </mj-badge>
                </div>

                <!-- SLA Metrics -->
                <div mjCardBody>
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-sla-grid" aria-label="Triage SLA metrics">
                        <mj-stat-tile
                            Label="Critical Severity"
                            [Value]="CriticalCount"
                            [Tone]="CriticalCount > 0 ? 'error' : 'neutral'"
                            IconName="alert-triangle"
                            [BadgeText]="CriticalCount > 0 ? 'Escalate' : 'Clear'"
                            [BadgeTone]="CriticalCount > 0 ? 'error' : 'success'"
                            Size="sm" />
                        <mj-stat-tile
                            Label="High Priority"
                            [Value]="HighCount"
                            Tone="warning"
                            IconName="arrow-up"
                            BadgeText="Priority"
                            BadgeTone="warning"
                            Size="sm" />
                        <mj-stat-tile
                            Label="Untriaged / New"
                            [Value]="UntriagedCount"
                            Tone="info"
                            IconName="activity"
                            BadgeText="Queue"
                            BadgeTone="info"
                            Size="sm" />
                        <mj-stat-tile
                            Label="SLA Target Met"
                            Value="98.4%"
                            Tone="success"
                            IconName="check"
                            BadgeText="On Target"
                            BadgeTone="success"
                            Size="sm" />
                    </mj-surface>
                </div>
            </mj-card>

            <mj-card Level="base" Elevation="none" Padding="md" class="mji-backlog-card">
                <div mjCardHeader class="mji-card-header-row">
                    <span class="mji-card-header-title">
                        <mj-icon Name="chart-line" Size="sm" Tone="warning" [Decorative]="true" />
                        Critical &amp; High Priority Backlog
                    </span>
                    <mj-badge Tone="warning" Variant="subtle" Size="xs" [Pill]="true">
                        {{ TriageIssues.length }} items
                    </mj-badge>
                </div>
                <div mjCardBody class="mji-row-list" role="list">
                    @for (item of TriageIssues; track item.ID) {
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
                                <span class="mji-row-meta">{{ item.AppScope }} · {{ item.ReporterEmail || 'Internal' }} · {{ FormatDate(item.CreatedAt) }}</span>
                            </div>
                            <div mjRowTrailing class="mji-row-badges">
                                <mj-badge [Tone]="SeverityTone(item.Severity)" Variant="solid" Size="xs" [Pill]="true">
                                    {{ item.Severity }}
                                </mj-badge>
                                <mj-badge [Tone]="SeverityTone(item.Priority)" Variant="subtle" Size="xs" [Pill]="true">
                                    {{ item.Priority }}
                                </mj-badge>
                                <mj-badge [Tone]="StatusTone(item.StatusName, item.ResolvedAt)" Variant="outline" Size="xs" [Pill]="true">
                                    {{ item.StatusName }}
                                </mj-badge>
                            </div>
                        </mj-row>
                    } @empty {
                        <mj-row Density="sm" Tone="success">
                            <span mjRowLeading>
                                <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                            </span>
                            <div mjRowContent class="mji-row-main">
                                <span class="mji-row-title">No critical or high-priority issues in backlog</span>
                                <span class="mji-row-meta">All SLA triage items are currently clear.</span>
                            </div>
                            <div mjRowTrailing class="mji-row-badges">
                                <mj-badge Tone="success" Variant="subtle" Size="xs" [Pill]="true">Clear</mj-badge>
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
    styles: [TRIAGE_CSS],
})
export class IssueTriagePageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

    public TriageIssues: IssueCardItem[] = [];
    public SelectedIssue: IssueCardItem | null = null;

    public CriticalCount = 0;
    public HighCount = 0;
    public UntriagedCount = 0;

    public ngOnInit(): void {
        void this.LoadData();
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

                this.CriticalCount = this.TriageIssues.filter((i) => i.Severity === 'Critical' && !i.ResolvedAt).length;
                this.HighCount = this.TriageIssues.filter((i) => i.Severity === 'High' && !i.ResolvedAt).length;
                this.UntriagedCount = this.TriageIssues.filter((i) => {
                    const st = (i.StatusName || '').trim().toLowerCase();
                    return !st || st === 'new' || st === 'reported';
                }).length;
            }
        } catch (e) {
            console.error('[IssueTriage] Failed to load triage issues:', e);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
