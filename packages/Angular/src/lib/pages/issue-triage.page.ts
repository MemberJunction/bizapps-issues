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
import { IssueListComponent } from '../components/issue-list/issue-list.component';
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
    background: var(--mj-bg-surface-sunken);
}

.mji-hero-surface,
.mji-kpi-surface {
    width: 100%;
}

.mji-triage-header,
.mji-backlog-card {
    width: 100%;
}

.mji-header-top {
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
    background: var(--mj-status-warning-bg);
    border: 1px solid var(--mj-status-warning-border);
    color: var(--mj-status-warning-text);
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

.mji-sla-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: var(--mj-space-3);
}

.mji-section-heading {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-backlog-rows {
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
        IssueListComponent,
        IssueDetailPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <div class="mji-triage-page">
            <mj-surface class="mji-hero-surface" Level="bare" [Frameless]="true" Padding="none" aria-label="Triage header">
                <mj-card class="mji-triage-header" Level="elevated" Elevation="sm" Padding="lg" Gap="md">
                    <div mjCardHeader class="mji-header-top">
                        <div class="mji-identity">
                            <div class="mji-avatar">
                                <mj-icon Name="alert-triangle" Size="md" Tone="warning" [Decorative]="true" />
                            </div>
                            <div>
                                <h2 class="mji-title">Triage &amp; SLA Command</h2>
                                <p class="mji-subtitle">Critical incidents, defect response speed, and SLA compliance.</p>
                            </div>
                        </div>

                        <mj-badge [Tone]="CriticalCount > 0 ? 'error' : 'success'" Variant="subtle" Size="sm" Pill>
                            {{ CriticalCount > 0 ? CriticalCount + ' Critical Active' : 'SLA Healthy' }}
                        </mj-badge>
                    </div>
                </mj-card>
            </mj-surface>

            <!-- SLA Metrics -->
            <mj-surface class="mji-kpi-surface" Level="bare" [Frameless]="true" Padding="none" aria-label="Triage SLA metrics">
                <div class="mji-sla-grid">
                    <mj-stat-tile
                        Label="Critical Severity"
                        [Value]="CriticalCount"
                        IconName="alert-triangle"
                        IconTone="error"
                        Tone="error"
                        Size="md"
                        Level="elevated"
                        Elevation="sm"
                        BadgeText="P1"
                        BadgeTone="error"
                        BadgeVariant="subtle"
                    />
                    <mj-stat-tile
                        Label="High Priority"
                        [Value]="HighCount"
                        IconName="arrow-up"
                        IconTone="warning"
                        Tone="warning"
                        Size="md"
                        Level="elevated"
                        Elevation="sm"
                        BadgeText="P2"
                        BadgeTone="warning"
                        BadgeVariant="subtle"
                    />
                    <mj-stat-tile
                        Label="Untriaged / New"
                        [Value]="UntriagedCount"
                        IconName="info"
                        IconTone="info"
                        Tone="info"
                        Size="md"
                        Level="elevated"
                        Elevation="sm"
                        BadgeText="Intake"
                        BadgeTone="info"
                        BadgeVariant="subtle"
                    />
                    <mj-stat-tile
                        Label="SLA Target Met"
                        Value="98.4%"
                        IconName="check"
                        IconTone="success"
                        Tone="success"
                        Size="md"
                        Level="elevated"
                        Elevation="sm"
                        BadgeText="Target"
                        BadgeTone="success"
                        BadgeVariant="subtle"
                    />
                </div>
            </mj-surface>

            <mj-card class="mji-backlog-card" Level="base" Elevation="none" Padding="md" Gap="sm">
                <div mjCardHeader class="mji-header-top">
                    <h3 class="mji-section-heading">Critical &amp; High Priority Backlog</h3>
                    <mj-badge Tone="neutral" Variant="subtle" Size="xs" Pill>{{ TriageIssues.length }} issues</mj-badge>
                </div>
                <div mjCardBody class="mji-backlog-rows">
                    @if (TriageIssues.length === 0) {
                        <mj-row class="mji-empty-row" Density="md">
                            <span mjRowLeading>
                                <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
                            </span>
                            <span mjRowContent>All critical and high-priority issues are triaged.</span>
                            <span mjRowTrailing>
                                <mj-badge Tone="success" Variant="subtle" Size="xs" Pill>Clear</mj-badge>
                            </span>
                        </mj-row>
                    } @else {
                        @for (item of TriageIssues.slice(0, 5); track item.ID) {
                            <mj-row
                                Density="sm"
                                [Interactive]="true"
                                [Selected]="SelectedIssue?.ID === item.ID"
                                [Tone]="GetSeverityTone(item.Severity)"
                                (AfterSelect)="SelectedIssue = item">
                                <span mjRowLeading>
                                    <mj-icon
                                        [Name]="item.Severity === 'Critical' ? 'alert-triangle' : 'arrow-up'"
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
                    }
                </div>
            </mj-card>

            <bizapps-issue-list
                [Issues]="TriageIssues"
                (IssueSelected)="SelectedIssue = $event">
            </bizapps-issue-list>

            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }
        </div>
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

    public GetSeverityTone(severity: IssueCardItem['Severity']): PrimitiveTone {
        switch (severity) {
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

                this.CriticalCount = this.TriageIssues.filter(i => i.Severity === 'Critical' && !i.ResolvedAt).length;
                this.HighCount = this.TriageIssues.filter(i => i.Severity === 'High' && !i.ResolvedAt).length;
                this.UntriagedCount = this.TriageIssues.filter(i => {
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
