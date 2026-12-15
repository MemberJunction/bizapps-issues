import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, Metadata, RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJIconComponent,
    MJMetricComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowTrailingDirective,
    MJStatTileComponent,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import {
    IssueEngineBase,
    type mjBizAppsIssuesIssueStatusEntity,
    type mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import { IssueKanbanComponent, IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import { IssueListComponent } from '../components/issue-list/issue-list.component';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import { IssueEditPanelComponent } from '../components/issue-edit-panel/issue-edit-panel.component';
import {
    ISSUE_LIST_FIELDS,
    MapIssueSimpleRowToCardItem,
    type IssueSimpleRow,
} from '../shared/issue-query-types';
import {
    ComputeIssueKPIs,
    MapIssueSeverityToTone,
    MapIssueStatusToTone,
    type IssueBadgeTone,
} from './issues-presentation';

export type IssueViewMode = 'kanban' | 'list';

export interface IssueKPIs {
    TotalActive: number;
    Critical: number;
    InTriage: number;
    Resolved: number;
    Closed: number;
}

const DASHBOARD_CSS = `
:host {
    display: block;
    height: 100%;
    min-height: 0;
}

.mji-dashboard-surface.mj-surface {
    height: 100%;
    min-height: 0;
}

.mji-dashboard {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    padding: var(--mj-space-5);
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
    scrollbar-width: thin;
}

.mji-header-card.mj-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
    --mj-card-padding: var(--mj-space-4) var(--mj-space-5);
    --mj-card-gap: var(--mj-space-4);
}

.mji-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-4);
    flex-wrap: wrap;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
    min-width: 0;
}

.mji-avatar {
    width: 44px;
    height: 44px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-error-bg);
    border: 1px solid var(--mj-status-error-border);
    color: var(--mj-status-error-text);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.mji-title {
    font-size: var(--mj-text-lg);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-subtitle {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
    margin: var(--mj-space-0-5) 0 0 0;
}

.mji-actions-strip {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2-5);
    flex-wrap: wrap;
}

.mji-view-toggle {
    display: flex;
    background: var(--mj-bg-surface-sunken);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    padding: var(--mj-space-0-5);
}

.mji-view-btn {
    padding: var(--mj-space-1-5) var(--mj-space-3);
    border-radius: var(--mj-radius-sm);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-secondary);
    background: none;
    border: none;
    cursor: pointer;
    transition: all var(--mj-transition-fast);
    display: flex;
    align-items: center;
    gap: var(--mj-space-1-5);
}

.mji-view-btn.active {
    background: var(--mj-bg-surface-elevated);
    color: var(--mj-text-primary);
    box-shadow: var(--mj-shadow-sm);
}

.mji-btn-primary {
    background: var(--mj-brand-primary);
    color: var(--mj-brand-on-primary);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    padding: var(--mj-space-2) var(--mj-space-4);
    border-radius: var(--mj-radius-md);
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    transition: all var(--mj-transition-fast);
}

.mji-btn-primary:hover {
    background: var(--mj-brand-primary-hover);
}

.mji-header-body {
    gap: var(--mj-space-3);
}

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 130px), 1fr));
    gap: var(--mj-space-3);
    padding-top: var(--mj-space-3);
    border-top: 1px solid var(--mj-border-subtle);
}

.mji-kpi-tile.mj-stat-tile {
    --mj-stat-tile-bg: var(--mj-bg-surface-sunken);
    --mj-stat-tile-border: var(--mj-border-subtle);
    --mj-stat-tile-padding: var(--mj-space-2-5) var(--mj-space-3);
    --mj-stat-tile-gap: var(--mj-space-1);
    box-shadow: var(--mj-shadow-none);
}

.mji-summary-row.mj-row {
    --mj-row-padding-block: var(--mj-space-1);
    --mj-row-padding-inline: var(--mj-space-2);
    --mj-row-min-height: var(--mj-control-height-xs);
    --mj-row-bg: var(--mj-bg-surface-sunken);
    --mj-row-border: var(--mj-border-subtle);
}

.mji-summary-text {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
}

.mji-summary-badges {
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-filters-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-3);
    flex-wrap: wrap;
}

.mji-search-box {
    position: relative;
    width: 260px;
}

.mji-search-input {
    width: 100%;
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-2) var(--mj-space-3) var(--mj-space-2) var(--mj-space-6);
    font-size: var(--mj-text-xs);
}

.mji-search-icon {
    position: absolute;
    left: var(--mj-space-2-5);
    top: 50%;
    transform: translateY(-50%);
    color: var(--mj-text-muted);
    font-size: var(--mj-text-xs);
}

.mji-filter-group {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
    max-width: 100%;
}

.mji-select-filter {
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-1-5) var(--mj-space-2-5);
    font-size: var(--mj-text-xs);
    max-width: 100%;
}

@media (max-width: 640px) {
    .mji-dashboard {
        padding: var(--mj-space-3);
        gap: var(--mj-space-3);
    }

    .mji-header-card.mj-card {
        --mj-card-padding: var(--mj-space-3) var(--mj-space-4);
    }

    .mji-summary-row.mj-row {
        flex-wrap: wrap;
        gap: var(--mj-space-2);
    }

    .mji-search-box {
        width: 100%;
    }

    .mji-filter-group {
        width: 100%;
    }

    .mji-select-filter {
        flex: 1 1 140px;
        min-width: 0;
        width: 100%;
    }
}
`;

@Component({
    selector: 'bizapps-issues-dashboard-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJSurfaceComponent,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJStatTileComponent,
        MJMetricComponent,
        MJBadgeComponent,
        MJRowComponent,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJIconComponent,
        IssueKanbanComponent,
        IssueListComponent,
        IssueDetailPanelComponent,
        IssueEditPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface class="mji-dashboard-surface" Level="bare" [Frameless]="true" Padding="none">
            <div class="mji-dashboard">
                <!-- 1. Header Toolbar & Quick Stats -->
                <mj-card class="mji-header-card" Level="elevated" Elevation="none" Padding="md" Gap="md">
                    <header mjCardHeader class="mji-header-top">
                        <div class="mji-identity">
                            <div class="mji-avatar">
                                <mj-icon Name="activity" Size="md" Tone="error" [Decorative]="true" />
                            </div>
                            <div>
                                <h1 class="mji-title">Issues &amp; Defect Triage</h1>
                                <p class="mji-subtitle">Incident tracking, defect triage, Kanban workflows, and resolution lifecycle.</p>
                            </div>
                        </div>

                        <div class="mji-actions-strip">
                            <!-- View Toggle -->
                            <div class="mji-view-toggle">
                                <button
                                    type="button"
                                    class="mji-view-btn"
                                    [class.active]="ViewMode === 'kanban'"
                                    (click)="SetView('kanban')">
                                    <i class="fa-solid fa-columns" aria-hidden="true"></i> Board
                                </button>
                                <button
                                    type="button"
                                    class="mji-view-btn"
                                    [class.active]="ViewMode === 'list'"
                                    (click)="SetView('list')">
                                    <i class="fa-solid fa-list" aria-hidden="true"></i> List
                                </button>
                            </div>

                            <button type="button" class="mji-btn-primary" (click)="ShowNewDialog = true">
                                <i class="fa-solid fa-plus" aria-hidden="true"></i> Report Issue
                            </button>
                        </div>
                    </header>

                    <!-- Live KPI Strip -->
                    <div mjCardBody class="mji-header-body">
                        <div class="mji-kpi-bar" role="region" aria-label="Issues key metrics">
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="sunken"
                                Elevation="none"
                                Size="xs"
                                Label="Active Issues"
                                [Value]="KPIs.TotalActive"
                                IconName="activity"
                                Tone="neutral" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="sunken"
                                Elevation="none"
                                Size="xs"
                                Label="Critical Severity"
                                [Value]="KPIs.Critical"
                                IconName="alert-triangle"
                                [Tone]="CriticalTileTone"
                                [BadgeText]="KPIs.Critical > 0 ? 'Critical' : null"
                                [BadgeTone]="CriticalTileTone" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="sunken"
                                Elevation="none"
                                Size="xs"
                                Label="In Triage"
                                [Value]="KPIs.InTriage"
                                IconName="info"
                                [Tone]="TriageTileTone" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="sunken"
                                Elevation="none"
                                Size="xs"
                                Label="Resolved"
                                [Value]="KPIs.Resolved"
                                IconName="check"
                                [Tone]="ResolvedTileTone" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="sunken"
                                Elevation="none"
                                Size="xs"
                                Label="Closed"
                                [Value]="KPIs.Closed"
                                IconName="minus"
                                [Tone]="ClosedTileTone" />
                        </div>

                        <mj-row class="mji-summary-row" Density="xs" [Interactive]="false">
                            <span mjRowContent class="mji-summary-text">
                                <mj-metric
                                    Label="Filtered View"
                                    [Value]="FilteredIssues.length"
                                    Unit="shown"
                                    Size="xs"
                                    Density="xs"
                                    Tone="neutral" />
                            </span>
                            <span mjRowTrailing class="mji-summary-badges">
                                <mj-badge Tone="neutral" Variant="subtle" Size="xs" [Pill]="true">
                                    {{ AllIssues.length }} total
                                </mj-badge>
                                @if (KPIs.Critical > 0) {
                                    <mj-badge [Tone]="CriticalTileTone" Variant="subtle" Size="xs" [Pill]="true">
                                        {{ KPIs.Critical }} critical open
                                    </mj-badge>
                                }
                            </span>
                        </mj-row>
                    </div>
                </mj-card>

                <!-- 2. Search & Filter Bar -->
                <div class="mji-filters-row">
                    <div class="mji-search-box">
                        <i class="fa-solid fa-magnifying-glass mji-search-icon" aria-hidden="true"></i>
                        <input
                            class="mji-search-input"
                            [(ngModel)]="SearchTerm"
                            (ngModelChange)="ApplyFilters()"
                            placeholder="Search issues..." />
                    </div>

                    <div class="mji-filter-group">
                        <select class="mji-select-filter" [(ngModel)]="SeverityFilter" (ngModelChange)="ApplyFilters()">
                            <option value="all">All Severities</option>
                            <option value="Critical">Critical</option>
                            <option value="High">High</option>
                            <option value="Medium">Medium</option>
                            <option value="Low">Low</option>
                        </select>

                        <select class="mji-select-filter" [(ngModel)]="ScopeFilter" (ngModelChange)="ApplyFilters()">
                            <option value="all">All Scopes</option>
                            @for (scope of AppScopes; track scope) {
                                <option [value]="scope">{{ scope }}</option>
                            }
                        </select>
                    </div>
                </div>

                <!-- 3. Primary Content Views -->
                @if (ViewMode === 'kanban') {
                    <bizapps-issue-kanban
                        [Issues]="FilteredIssues"
                        [Statuses]="Statuses"
                        (IssueSelected)="OnIssueSelect($event)">
                    </bizapps-issue-kanban>
                } @else {
                    <bizapps-issue-list
                        [Issues]="FilteredIssues"
                        (IssueSelected)="OnIssueSelect($event)">
                    </bizapps-issue-list>
                }

                <!-- 4. Slide-in Detail Drawer -->
                @if (SelectedIssue) {
                    <bizapps-issue-detail-panel
                        [Issue]="SelectedIssue"
                        (Close)="SelectedIssue = null">
                    </bizapps-issue-detail-panel>
                }

                <!-- 5. Create Issue Modal -->
                @if (ShowNewDialog) {
                    <bizapps-issue-edit-panel
                        [IssueTypes]="IssueTypes"
                        [Statuses]="Statuses"
                        (Saved)="OnIssueSaved()"
                        (Cancel)="ShowNewDialog = false">
                    </bizapps-issue-edit-panel>
                }
            </div>
        </mj-surface>
    `,
    styles: [DASHBOARD_CSS],
})
export class IssuesDashboardPageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);
    private navService = inject(NavigationService, { optional: true });

    public ViewMode: IssueViewMode = 'kanban';
    public AllIssues: IssueCardItem[] = [];
    public FilteredIssues: IssueCardItem[] = [];
    public Statuses: mjBizAppsIssuesIssueStatusEntity[] = [];
    public IssueTypes: mjBizAppsIssuesIssueTypeEntity[] = [];
    public AppScopes: string[] = [];

    public SearchTerm = '';
    public SeverityFilter = 'all';
    public ScopeFilter = 'all';

    public SelectedIssue: IssueCardItem | null = null;
    public ShowNewDialog = false;

    public KPIs: IssueKPIs = {
        TotalActive: 0,
        Critical: 0,
        InTriage: 0,
        Resolved: 0,
        Closed: 0,
    };

    public get CriticalTileTone(): IssueBadgeTone {
        return this.KPIs.Critical > 0 ? MapIssueSeverityToTone('Critical') : 'neutral';
    }

    public get TriageTileTone(): IssueBadgeTone {
        return MapIssueStatusToTone('New');
    }

    public get ResolvedTileTone(): IssueBadgeTone {
        return MapIssueStatusToTone('Resolved');
    }

    public get ClosedTileTone(): IssueBadgeTone {
        return MapIssueStatusToTone('Closed');
    }

    public ngOnInit(): void {
        this.LoadData();
    }

    public SetView(mode: IssueViewMode): void {
        this.ViewMode = mode;
        this.cdr.markForCheck();
    }

    public async LoadData(): Promise<void> {
        try {
            const rv = new RunView();
            const [, issueRes] = await Promise.all([
                IssueEngineBase.Instance.Config(false),
                rv.RunView<IssueSimpleRow>({
                    EntityName: 'MJ_BizApps_Issues: Issues',
                    OrderBy: '__mj_CreatedAt DESC',
                    MaxRows: 100,
                    Fields: [...ISSUE_LIST_FIELDS],
                    ResultType: 'simple',
                }),
            ]);

            this.Statuses = IssueEngineBase.Instance.OrderedStatuses;
            this.IssueTypes = IssueEngineBase.Instance.IssueTypes;

            if (issueRes?.Success && issueRes.Results) {
                this.AllIssues = issueRes.Results.map(MapIssueSimpleRowToCardItem);

                const scopes = new Set<string>();
                this.AllIssues.forEach((i) => {
                    if (i.AppScope) scopes.add(i.AppScope);
                });
                this.AppScopes = Array.from(scopes);

                this.ComputeKPIs();
                this.ApplyFilters();
            }
        } catch (e) {
            LogError(`IssuesDashboardPageComponent.LoadData: ${e instanceof Error ? e.message : String(e)}`);
            this.AllIssues = [];
            this.FilteredIssues = [];
            this.ComputeKPIs();
        } finally {
            this.cdr.markForCheck();
        }
    }

    public ComputeKPIs(): void {
        const user = new Metadata().CurrentUser;
        const counts = ComputeIssueKPIs(this.AllIssues, { UserID: user?.ID ?? null });
        this.KPIs = {
            TotalActive: counts.Open,
            Critical: counts.Critical,
            InTriage: counts.InTriage,
            Resolved: counts.Resolved,
            Closed: counts.Closed,
        };
    }

    public ApplyFilters(): void {
        const q = this.SearchTerm.trim().toLowerCase();
        this.FilteredIssues = this.AllIssues.filter((i) => {
            const matchesSearch =
                !q ||
                i.Title.toLowerCase().includes(q) ||
                i.IssueNumber.toLowerCase().includes(q) ||
                i.Description.toLowerCase().includes(q);
            const matchesSev = this.SeverityFilter === 'all' || i.Severity === this.SeverityFilter;
            const matchesScope = this.ScopeFilter === 'all' || i.AppScope === this.ScopeFilter;
            return matchesSearch && matchesSev && matchesScope;
        });
        this.cdr.markForCheck();
    }

    public OnIssueSelect(item: IssueCardItem): void {
        this.SelectedIssue = item;
        this.cdr.markForCheck();
    }

    public async OnIssueSaved(): Promise<void> {
        this.ShowNewDialog = false;
        await this.LoadData();
    }
}
