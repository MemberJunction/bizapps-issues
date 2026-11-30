import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RunView } from '@memberjunction/core';
import {
    MJBadgeComponent,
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
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import type { IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';

const TRIAGE_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-triage-page {
    padding: 20px;
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
}

.mji-triage-header {
    border-radius: var(--mj-radius-lg);
    padding: 16px 20px;
}

.mji-triage-header-row {
    width: 100%;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
}

.mji-triage-identity {
    display: flex;
    align-items: center;
    gap: 12px;
}

.mji-triage-avatar {
    width: 38px;
    height: 38px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-tone-warning-bg);
    color: var(--mj-tone-warning-text);
    border: 1px solid var(--mj-tone-warning-border);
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
    font-weight: 400;
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-sla-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
    gap: 12px;
}

.mji-backlog-header {
    width: 100%;
    --mj-row-min-height: 0px;
    --mj-row-padding-block: 0px;
    --mj-row-padding-inline: 0px;
    --mj-row-gap: 8px;
    margin-top: 4px;
}

.mji-backlog-title {
    font-size: 14px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-bare-region {
    gap: var(--mj-space-0);
}
`;

@Component({
    selector: 'bizapps-issue-triage-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJCardComponent,
        MJCardHeaderDirective,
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
        <mj-surface class="mji-triage-page" Level="bare" [Frameless]="true" Padding="none">
            <mj-card class="mji-triage-header" Level="base" Padding="md" Gap="sm">
                <div mjCardHeader class="mji-triage-header-row">
                    <div class="mji-triage-identity">
                        <div class="mji-triage-avatar">
                            <i class="fa-solid fa-stopwatch-20" aria-hidden="true"></i>
                        </div>
                        <div>
                            <h2 class="mji-triage-title">Triage &amp; SLA Command</h2>
                            <p class="mji-triage-subtitle">Critical incidents, defect response speed, and SLA compliance.</p>
                        </div>
                    </div>

                    <mj-badge Tone="warning" Variant="subtle" Size="sm" [Pill]="true">
                        {{ TriageIssues.length }} in queue
                    </mj-badge>
                </div>
            </mj-card>

            <!-- SLA Metrics -->
            <mj-surface class="mji-bare-region" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody class="mji-sla-grid">
                    <mj-stat-tile
                        Label="Critical Severity"
                        [Value]="CriticalCount"
                        IconName="alert-triangle"
                        IconTone="error"
                        Tone="error"
                        BadgeText="Critical"
                        BadgeTone="error"
                        Size="sm">
                    </mj-stat-tile>
                    <mj-stat-tile
                        Label="High Priority"
                        [Value]="HighCount"
                        IconName="activity"
                        IconTone="warning"
                        Tone="warning"
                        BadgeText="High"
                        BadgeTone="warning"
                        Size="sm">
                    </mj-stat-tile>
                    <mj-stat-tile
                        Label="Untriaged / New"
                        [Value]="UntriagedCount"
                        IconName="info"
                        IconTone="info"
                        Tone="info"
                        BadgeText="New"
                        BadgeTone="info"
                        Size="sm">
                    </mj-stat-tile>
                    <mj-stat-tile
                        Label="SLA Target Met"
                        Value="98.4%"
                        IconName="check"
                        IconTone="success"
                        Tone="success"
                        BadgeText="SLA"
                        BadgeTone="success"
                        Size="sm">
                    </mj-stat-tile>
                </div>
            </mj-surface>

            <mj-row Density="sm" class="mji-backlog-header">
                <span mjRowLeading>
                    <mj-icon Name="alert-triangle" Size="sm" Tone="warning" [Decorative]="true"></mj-icon>
                </span>
                <h3 mjRowContent class="mji-backlog-title">Critical &amp; High Priority Backlog</h3>
                <span mjRowTrailing>
                    @if (IsLoading) {
                        <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">Loading...</mj-badge>
                    }
                    <mj-badge Tone="neutral" Variant="outline" Size="xs" [Pill]="true">
                        {{ TriageIssues.length }} {{ TriageIssues.length === 1 ? 'issue' : 'issues' }}
                    </mj-badge>
                </span>
            </mj-row>

            <mj-surface class="mji-bare-region" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody>
                    <bizapps-issue-list
                        [Issues]="TriageIssues"
                        (IssueSelected)="SelectedIssue = $event">
                    </bizapps-issue-list>
                </div>
            </mj-surface>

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
    public IsLoading = false;

    public ngOnInit(): void {
        this.LoadData();
    }

    public async LoadData(): Promise<void> {
        this.IsLoading = true;
        this.cdr.markForCheck();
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
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }
}
