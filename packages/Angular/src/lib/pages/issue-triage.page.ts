import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RunView } from '@memberjunction/core';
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
    MJStatTileComponent,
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
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-triage-header-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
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
    background: var(--mj-status-warning-bg);
    color: var(--mj-status-warning-text);
    border: 1px solid var(--mj-status-warning-border);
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
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--mj-space-3);
}

.mji-sla-tile {
    --mj-stat-tile-bg: var(--mj-bg-surface);
    --mj-stat-tile-border: var(--mj-border-default);
    --mj-stat-tile-shadow: var(--mj-shadow-none);
    min-width: 0;
}

.mji-section-heading {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-backlog-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
}

.mji-backlog-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
}

.mji-backlog-list {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-1-5);
}

.mji-triage-row {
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
    selector: 'bizapps-issue-triage-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJPageLayoutComponent,
        MJSurfaceComponent,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJStatTileComponent,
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
            <div class="mji-triage-page">
                <!-- 1. Triage Header -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
                    <mj-card Level="base" Elevation="none" Padding="md" Gap="sm" class="mji-triage-header-card">
                        <div class="mji-triage-identity">
                            <div class="mji-triage-avatar">
                                <mj-icon Name="alert-triangle" Size="md" [Decorative]="true" />
                            </div>
                            <div>
                                <h2 class="mji-triage-title">Triage &amp; SLA Command</h2>
                                <p class="mji-triage-subtitle">Critical incidents, defect response speed, and SLA compliance.</p>
                            </div>
                        </div>
                    </mj-card>
                </mj-surface>

                <!-- 2. SLA Metrics -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
                    <div class="mji-sla-grid" role="region" aria-label="Triage SLA metrics">
                        <mj-stat-tile
                            class="mji-sla-tile"
                            Level="base"
                            Elevation="none"
                            Size="md"
                            Label="Critical Severity"
                            [Value]="CriticalCount"
                            [Tone]="CriticalCount > 0 ? 'error' : 'neutral'"
                            IconName="alert-triangle" />
                        <mj-stat-tile
                            class="mji-sla-tile"
                            Level="base"
                            Elevation="none"
                            Size="md"
                            Label="High Priority"
                            [Value]="HighCount"
                            [Tone]="HighCount > 0 ? 'warning' : 'neutral'"
                            IconName="arrow-up" />
                        <mj-stat-tile
                            class="mji-sla-tile"
                            Level="base"
                            Elevation="none"
                            Size="md"
                            Label="Untriaged / New"
                            [Value]="UntriagedCount"
                            Tone="info"
                            IconName="info" />
                        <mj-stat-tile
                            class="mji-sla-tile"
                            Level="base"
                            Elevation="none"
                            Size="md"
                            Label="SLA Target Met"
                            Value="98.4%"
                            Tone="success"
                            IconName="check" />
                    </div>
                </mj-surface>

                <!-- 3. Critical & High Priority Backlog -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
                    <mj-card Level="base" Elevation="none" Padding="sm" Gap="sm" class="mji-backlog-card">
                        <div mjCardHeader>
                            <h3 class="mji-section-heading">Critical &amp; High Priority Backlog</h3>
                            <mj-badge Tone="neutral" Variant="subtle" Size="xs" Pill>{{ TriageIssues.length }}</mj-badge>
                        </div>
                        <div mjCardBody class="mji-backlog-list">
                            @if (TriageIssues.length > 0) {
                                @for (issue of TriageIssues; track issue.ID) {
                                    <mj-row
                                        class="mji-triage-row"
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
                                    <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                                    <span>No critical or high-priority issues currently in the triage backlog.</span>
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
