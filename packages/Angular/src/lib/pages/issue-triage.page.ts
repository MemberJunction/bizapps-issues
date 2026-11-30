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
    padding: 20px;
    gap: 16px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-triage-header-row {
    --mj-row-padding-block: 0px;
    --mj-row-padding-inline: 0px;
    --mj-row-min-height: 0px;
    --mj-row-gap: 12px;
}

.mji-triage-avatar {
    width: 38px;
    height: 38px;
    border-radius: 8px;
    background: var(--mj-status-warning-bg);
    color: var(--mj-status-warning-text);
    border: 1px solid var(--mj-status-warning-border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 16px;
    flex-shrink: 0;
}

.mji-triage-title {
    font-size: 16px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-triage-subtitle {
    font-size: 12px;
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-sla-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 12px;
}

.mji-backlog-heading {
    font-size: 14px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 6px 0 0 0;
}

.mji-state-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--mj-text-primary);
}

.mji-state-subtitle {
    font-size: 12px;
    color: var(--mj-text-secondary);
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
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJStatTileComponent,
        MJBadgeComponent,
        MJIconComponent,
        IssueListComponent,
        IssueDetailPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface class="mji-triage-page" Level="bare" [Frameless]="true" Padding="none">
            <mj-card class="mji-triage-header" Level="base" Elevation="none" Padding="md" Gap="none">
                <mj-row class="mji-triage-header-row" Density="md">
                    <div mjRowLeading class="mji-triage-avatar" aria-hidden="true">
                        <i class="fa-solid fa-stopwatch-20" aria-hidden="true"></i>
                    </div>
                    <div mjRowContent>
                        <h2 class="mji-triage-title">Triage &amp; SLA Command</h2>
                        <p class="mji-triage-subtitle">Critical incidents, defect response speed, and SLA compliance.</p>
                    </div>
                    <div mjRowTrailing>
                        <mj-badge [Tone]="CriticalCount > 0 ? 'error' : 'success'" Variant="subtle" Size="xs" Pill>
                            {{ TriageIssues.length }} in queue
                        </mj-badge>
                    </div>
                </mj-row>
            </mj-card>

            <!-- SLA Metrics -->
            <div class="mji-sla-grid">
                <mj-stat-tile
                    class="mji-sla-card"
                    Label="Critical Severity"
                    [Value]="CriticalCount"
                    IconName="alert-triangle"
                    IconTone="error"
                    Tone="error"
                    BadgeText="Critical"
                    BadgeTone="error"
                    BadgeVariant="subtle"
                    Size="sm"
                    Level="base"
                    Elevation="none" />
                <mj-stat-tile
                    class="mji-sla-card"
                    Label="High Priority"
                    [Value]="HighCount"
                    IconName="alert-triangle"
                    IconTone="warning"
                    Tone="warning"
                    BadgeText="High"
                    BadgeTone="warning"
                    BadgeVariant="subtle"
                    Size="sm"
                    Level="base"
                    Elevation="none" />
                <mj-stat-tile
                    class="mji-sla-card"
                    Label="Untriaged / New"
                    [Value]="UntriagedCount"
                    IconName="info"
                    IconTone="info"
                    Tone="info"
                    BadgeText="New"
                    BadgeTone="info"
                    BadgeVariant="subtle"
                    Size="sm"
                    Level="base"
                    Elevation="none" />
                <mj-stat-tile
                    class="mji-sla-card"
                    Label="SLA Target Met"
                    Value="98.4%"
                    IconName="check"
                    IconTone="success"
                    Tone="success"
                    BadgeText="On Target"
                    BadgeTone="success"
                    BadgeVariant="subtle"
                    Size="sm"
                    Level="base"
                    Elevation="none" />
            </div>

            <h3 class="mji-backlog-heading">
                Critical &amp; High Priority Backlog
            </h3>

            @if (HasError) {
                <mj-card class="mji-error-card" Level="base" Elevation="none" Padding="md" Gap="sm">
                    <mj-row Density="md">
                        <span mjRowLeading aria-hidden="true">
                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                        </span>
                        <span mjRowContent>
                            <span class="mji-state-title">Unable to load triage backlog</span>
                            <span class="mji-state-subtitle">Check your connection and try refreshing.</span>
                        </span>
                        <span mjRowTrailing>
                            <mj-badge Tone="error" Variant="subtle" Size="xs" Pill>Error</mj-badge>
                        </span>
                    </mj-row>
                </mj-card>
            } @else {
                <bizapps-issue-list
                    [Issues]="TriageIssues"
                    (IssueSelected)="SelectedIssue = $event">
                </bizapps-issue-list>
            }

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
    public HasError = false;

    public CriticalCount = 0;
    public HighCount = 0;
    public UntriagedCount = 0;

    public ngOnInit(): void {
        void this.LoadData();
    }

    public async LoadData(): Promise<void> {
        this.HasError = false;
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
                this.TriageIssues = [];
                this.CriticalCount = 0;
                this.HighCount = 0;
                this.UntriagedCount = 0;
                LogError('[IssueTriage] Failed to load triage issues:', undefined, res.ErrorMessage);
            }
        } catch (e) {
            this.HasError = true;
            this.TriageIssues = [];
            this.CriticalCount = 0;
            this.HighCount = 0;
            this.UntriagedCount = 0;
            LogError('[IssueTriage] Failed to load triage issues:', undefined, e);
        } finally {
            this.cdr.markForCheck();
        }
    }
}
