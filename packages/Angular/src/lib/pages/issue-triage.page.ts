import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, RunView } from '@memberjunction/core';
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
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';

const TRIAGE_CSS = `
.mji-triage-page {
    padding: var(--mj-space-5);
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-page);
}

.mji-triage-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-3);
}

.mji-triage-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
}

.mji-triage-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-warning-text);
    color: var(--mj-brand-on-primary);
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
    margin: 2px 0 0 0;
}

.mji-sla-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--mj-space-3);
}

.mji-section-heading {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: var(--mj-space-1-5) 0 0 0;
}

.mji-backlog-card {
    overflow: hidden;
}

.mji-row-header {
    display: grid;
    grid-template-columns: 120px minmax(200px, 1fr) 90px 90px 115px 110px 180px 80px;
    align-items: center;
    gap: var(--mj-space-3);
    padding: var(--mj-space-2-5) var(--mj-space-4);
    border-bottom: 1px solid var(--mj-border-default);
    background: var(--mj-bg-surface-sunken);
    color: var(--mj-text-muted);
    font-size: 11px;
    font-weight: var(--mj-font-bold);
    text-transform: uppercase;
    letter-spacing: 0.04em;
}

.mji-triage-row {
    border-radius: 0;
    border: none;
    border-bottom: 1px solid var(--mj-border-subtle);
    padding: var(--mj-space-3) var(--mj-space-4);
}

.mji-triage-row:last-child {
    border-bottom: none;
}

.mji-issue-num {
    width: 120px;
    font-family: monospace;
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    color: var(--mj-brand-primary);
    flex-shrink: 0;
}

.mji-row-main {
    min-width: 0;
}

.mji-row-title {
    color: var(--mj-text-primary);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-row-meta {
    display: grid;
    grid-template-columns: 90px 90px 115px 110px 180px 80px;
    align-items: center;
    justify-items: start;
    gap: var(--mj-space-3);
}

.mji-meta-text {
    max-width: 100%;
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-empty-state {
    padding: var(--mj-space-6);
    text-align: center;
    color: var(--mj-text-muted);
    font-size: var(--mj-text-xs);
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
            <mj-card class="mji-triage-header" Level="base" Elevation="none" Padding="md">
                <div class="mji-triage-header-row">
                    <div class="mji-triage-identity">
                        <div class="mji-triage-avatar">
                            <i class="fa-solid fa-stopwatch-20" aria-hidden="true"></i>
                        </div>
                        <div>
                            <h2 class="mji-triage-title">Triage &amp; SLA Command</h2>
                            <p class="mji-triage-subtitle">Critical incidents, defect response speed, and SLA compliance.</p>
                        </div>
                    </div>
                    <mj-badge Tone="neutral" Variant="subtle" Size="xs">{{ TriageIssues.length }} backlog</mj-badge>
                </div>
            </mj-card>

            <!-- SLA Metrics -->
            <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-sla-grid" aria-label="Triage SLA metrics">
                <mj-stat-tile
                    Label="Critical Severity"
                    [Value]="CriticalCount"
                    Size="md"
                    Level="base"
                    Elevation="none"
                    IconName="alert-triangle"
                    [Tone]="CriticalCount > 0 ? 'error' : 'neutral'"
                    [IconTone]="CriticalCount > 0 ? 'error' : 'neutral'" />
                <mj-stat-tile
                    Label="High Priority"
                    [Value]="HighCount"
                    Size="md"
                    Level="base"
                    Elevation="none"
                    IconName="activity"
                    [Tone]="HighCount > 0 ? 'warning' : 'neutral'"
                    [IconTone]="HighCount > 0 ? 'warning' : 'neutral'" />
                <mj-stat-tile
                    Label="Untriaged / New"
                    [Value]="UntriagedCount"
                    Size="md"
                    Level="base"
                    Elevation="none"
                    IconName="info"
                    Tone="info"
                    IconTone="info" />
                <mj-stat-tile
                    Label="SLA Target Met"
                    Value="98.4%"
                    Size="md"
                    Level="base"
                    Elevation="none"
                    IconName="check"
                    Tone="success"
                    IconTone="success" />
            </mj-surface>

            <h3 class="mji-section-heading">
                Critical &amp; High Priority Backlog
            </h3>

            <mj-card class="mji-backlog-card" Level="base" Elevation="none" Padding="none" Gap="none">
                @if (HasError) {
                    <mj-row Density="sm" Tone="error">
                        <span mjRowLeading>
                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                        </span>
                        <div mjRowContent>
                            <span>Unable to load triage backlog: {{ ErrorMessage }}</span>
                        </div>
                    </mj-row>
                } @else if (TriageIssues.length > 0) {
                    <div class="mji-row-header" role="row">
                        <span>Issue #</span>
                        <span>Title</span>
                        <span>Severity</span>
                        <span>Priority</span>
                        <span>Status</span>
                        <span>Scope</span>
                        <span>Reporter</span>
                        <span>Created</span>
                    </div>
                    @for (item of TriageIssues; track item.ID) {
                        <mj-row
                            class="mji-triage-row"
                            [Interactive]="true"
                            Density="md"
                            (AfterSelect)="SelectedIssue = item">
                            <span mjRowLeading class="mji-issue-num">{{ item.IssueNumber || 'ISSUE' }}</span>
                            <div mjRowContent class="mji-row-main">
                                <span class="mji-row-title">{{ item.Title }}</span>
                            </div>
                            <div mjRowTrailing class="mji-row-meta">
                                <mj-badge [Tone]="GetSeverityTone(item.Severity)" Variant="subtle" Size="xs">{{ item.Severity }}</mj-badge>
                                <mj-badge [Tone]="GetSeverityTone(item.Priority)" Variant="subtle" Size="xs">{{ item.Priority }}</mj-badge>
                                <mj-badge Tone="neutral" Variant="outline" Size="xs">{{ item.StatusName || 'Reported' }}</mj-badge>
                                <span class="mji-meta-text">{{ item.AppScope || 'Global' }}</span>
                                <span class="mji-meta-text">{{ item.ReporterEmail || 'Internal' }}</span>
                                <span class="mji-meta-text">{{ FormatDate(item.CreatedAt) }}</span>
                            </div>
                        </mj-row>
                    }
                } @else {
                    <div class="mji-empty-state">
                        <i class="fa-solid fa-check-circle" aria-hidden="true"></i>
                        No critical or high priority issues in triage backlog.
                    </div>
                }
            </mj-card>

            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }
        </mj-surface>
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
    public HasError = false;
    public ErrorMessage = '';

    public ngOnInit(): void {
        void this.LoadData();
    }

    public GetSeverityTone(value: string): PrimitiveTone {
        switch (value) {
            case 'Critical':
                return 'error';
            case 'High':
                return 'warning';
            case 'Medium':
                return 'info';
            default:
                return 'neutral';
        }
    }

    public FormatDate(d: Date): string {
        if (!d) return '—';
        return new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }

    public async LoadData(): Promise<void> {
        this.HasError = false;
        this.ErrorMessage = '';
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

                this.CriticalCount = this.TriageIssues.filter(i => i.Severity === 'Critical' && !i.ResolvedAt).length;
                this.HighCount = this.TriageIssues.filter(i => i.Severity === 'High' && !i.ResolvedAt).length;
                this.UntriagedCount = this.TriageIssues.filter(i => {
                    const st = (i.StatusName || '').trim().toLowerCase();
                    return !st || st === 'new' || st === 'reported';
                }).length;
            } else if (res && !res.Success) {
                this.HasError = true;
                this.ErrorMessage = res.ErrorMessage || 'Failed to load triage issues.';
                this.TriageIssues = [];
                this.CriticalCount = 0;
                this.HighCount = 0;
                this.UntriagedCount = 0;
                LogError(`IssueTriagePageComponent.LoadData: ${this.ErrorMessage}`);
            }
        } catch (e) {
            this.HasError = true;
            this.ErrorMessage = e instanceof Error ? e.message : String(e);
            this.TriageIssues = [];
            this.CriticalCount = 0;
            this.HighCount = 0;
            this.UntriagedCount = 0;
            LogError(`IssueTriagePageComponent.LoadData: ${this.ErrorMessage}`);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
