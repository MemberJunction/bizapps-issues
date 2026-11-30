import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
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

export type IssueViewMode = 'kanban' | 'list';

export interface IssueKPIs {
    TotalActive: number;
    Critical: number;
    InTriage: number;
    Resolved: number;
    Closed: number;
}

const DASHBOARD_CSS = `
.mji-dashboard {
    gap: 16px;
    padding: 20px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
    scrollbar-width: thin;
}

.mji-header-card {
    --mj-card-radius: var(--mj-radius-lg);
    padding: 14px 22px;
    gap: 12px;
}

.mji-header-top {
    --mj-row-padding-block: 0px;
    --mj-row-padding-inline: 0px;
    --mj-row-min-height: 0px;
    --mj-row-gap: 14px;
    flex-wrap: wrap;
}

.mji-avatar {
    width: 44px;
    height: 44px;
    border-radius: 10px;
    background: var(--mj-status-error-bg);
    color: var(--mj-status-error-text);
    border: 1px solid var(--mj-status-error-border);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 18px;
    flex-shrink: 0;
}

.mji-title {
    font-size: 18px;
    font-weight: 700;
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-subtitle {
    font-size: 12.5px;
    color: var(--mj-text-secondary);
    margin: 2px 0 0 0;
}

.mji-actions-strip {
    display: flex;
    align-items: center;
    gap: 10px;
}

.mji-view-toggle {
    display: flex;
    background: var(--mj-bg-surface-sunken);
    border: 1px solid var(--mj-border-default);
    border-radius: 8px;
    padding: 2px;
}

.mji-view-btn {
    padding: 6px 12px;
    border-radius: 6px;
    font-size: 12px;
    font-weight: 600;
    color: var(--mj-text-secondary);
    background: none;
    border: none;
    cursor: pointer;
    transition: all 0.15s ease;
    display: flex;
    align-items: center;
    gap: 6px;
}

.mji-view-btn.active {
    background: var(--mj-bg-surface-elevated);
    color: var(--mj-text-primary);
    box-shadow: var(--mj-shadow-sm);
}

.mji-btn-primary {
    background: var(--mj-brand-primary);
    color: var(--mj-brand-on-primary);
    font-size: 12.5px;
    font-weight: 700;
    padding: 8px 16px;
    border-radius: 8px;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: all 0.15s ease;
}

.mji-btn-primary:hover {
    filter: brightness(1.08);
    transform: translateY(-1px);
}

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 12px;
    padding-top: 11px;
    border-top: 1px solid var(--mj-border-subtle);
}

.mji-kpi-bar mj-stat-tile.mji-kpi-tile {
    --mj-stat-tile-bg: transparent;
    --mj-stat-tile-border: transparent;
    --mj-stat-tile-shadow: none;
    --mj-stat-tile-padding: 0;
    --mj-stat-tile-gap: 8px;
    --mj-metric-value-size: 18px;
    --_mj-metric-min-height: 0px;
    --_mj-metric-gap: 2px;
    flex-direction: row;
    align-items: center;
    padding: 0;
    gap: 8px;
    min-height: 0;
}

.mji-filters-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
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
    border-radius: 8px;
    color: var(--mj-text-primary);
    padding: 8px 12px 8px 32px;
    font-size: 12.5px;
    box-sizing: border-box;
}

.mji-search-icon {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--mj-text-muted);
    font-size: 12px;
}

.mji-filter-group {
    display: flex;
    align-items: center;
    gap: 8px;
}

.mji-select-filter {
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: 8px;
    color: var(--mj-text-primary);
    padding: 6px 10px;
    font-size: 12px;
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
    selector: 'bizapps-issues-dashboard-page',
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
        IssueKanbanComponent,
        IssueListComponent,
        IssueDetailPanelComponent,
        IssueEditPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface class="mji-dashboard" Level="bare" [Frameless]="true" Padding="none">
            <!-- 1. Header Toolbar & Quick Stats -->
            <mj-card class="mji-header-card" Level="base" Elevation="none" Padding="md" Gap="md">
                <mj-row class="mji-header-top" Density="md">
                    <div mjRowLeading class="mji-avatar" aria-hidden="true">
                        <i class="fa-solid fa-bug" aria-hidden="true"></i>
                    </div>
                    <div mjRowContent>
                        <h1 class="mji-title">Issues &amp; Defect Triage</h1>
                        <p class="mji-subtitle">Incident tracking, defect triage, Kanban workflows, and resolution lifecycle.</p>
                    </div>
                    <div mjRowTrailing class="mji-actions-strip">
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
                </mj-row>

                <!-- Live KPI Strip -->
                <div class="mji-kpi-bar">
                    <mj-stat-tile
                        class="mji-kpi-tile"
                        Label="Active Issues"
                        [Value]="KPIs.TotalActive"
                        IconName="activity"
                        IconTone="neutral"
                        Tone="neutral"
                        Size="sm"
                        Level="bare"
                        Elevation="none" />
                    <mj-stat-tile
                        class="mji-kpi-tile"
                        Label="Critical Severity"
                        [Value]="KPIs.Critical"
                        IconName="alert-triangle"
                        [IconTone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                        [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                        Size="sm"
                        Level="bare"
                        Elevation="none" />
                    <mj-stat-tile
                        class="mji-kpi-tile"
                        Label="In Triage"
                        [Value]="KPIs.InTriage"
                        IconName="info"
                        IconTone="warning"
                        Tone="warning"
                        Size="sm"
                        Level="bare"
                        Elevation="none" />
                    <mj-stat-tile
                        class="mji-kpi-tile"
                        Label="Resolved"
                        [Value]="KPIs.Resolved"
                        IconName="check"
                        IconTone="success"
                        Tone="success"
                        Size="sm"
                        Level="bare"
                        Elevation="none" />
                    <mj-stat-tile
                        class="mji-kpi-tile"
                        Label="Closed"
                        [Value]="KPIs.Closed"
                        IconName="check"
                        IconTone="info"
                        Tone="info"
                        Size="sm"
                        Level="bare"
                        Elevation="none" />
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

                    <mj-badge class="mji-filter-count" Tone="neutral" Variant="subtle" Size="sm" Pill>
                        {{ FilteredIssues.length }} shown
                    </mj-badge>
                </div>
            </div>

            <!-- 3. Primary Content Views -->
            @if (HasError) {
                <mj-card class="mji-error-card" Level="base" Elevation="none" Padding="md" Gap="sm">
                    <mj-row Density="md">
                        <span mjRowLeading aria-hidden="true">
                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                        </span>
                        <span mjRowContent>
                            <span class="mji-state-title">Unable to load issues</span>
                            <span class="mji-state-subtitle">Check your connection and try refreshing.</span>
                        </span>
                        <span mjRowTrailing>
                            <mj-badge Tone="error" Variant="subtle" Size="xs" Pill>Error</mj-badge>
                        </span>
                    </mj-row>
                </mj-card>
            } @else if (ViewMode === 'kanban') {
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
        </mj-surface>
    `,
    styles: [DASHBOARD_CSS]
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
    public HasError = false;

    public SelectedIssue: IssueCardItem | null = null;
    public ShowNewDialog = false;

    public KPIs: IssueKPIs = {
        TotalActive: 0,
        Critical: 0,
        InTriage: 0,
        Resolved: 0,
        Closed: 0
    };

    public ngOnInit(): void {
        void this.LoadData();
    }

    public SetView(mode: IssueViewMode): void {
        this.ViewMode = mode;
        this.cdr.markForCheck();
    }

    public async LoadData(): Promise<void> {
        this.HasError = false;
        try {
            const rv = new RunView();
            const [, issueRes] = await Promise.all([
                IssueEngineBase.Instance.Config(false),
                rv.RunView<IssueSimpleRow>({
                    EntityName: 'MJ_BizApps_Issues: Issues',
                    OrderBy: '__mj_CreatedAt DESC',
                    MaxRows: 100,
                    Fields: [...ISSUE_LIST_FIELDS],
                    ResultType: 'simple'
                })
            ]);

            this.Statuses = IssueEngineBase.Instance.OrderedStatuses;
            this.IssueTypes = IssueEngineBase.Instance.IssueTypes;

            if (issueRes?.Success && issueRes.Results) {
                this.AllIssues = issueRes.Results.map(MapIssueSimpleRowToCardItem);

                const scopes = new Set<string>();
                this.AllIssues.forEach(i => { if (i.AppScope) scopes.add(i.AppScope); });
                this.AppScopes = Array.from(scopes);

                this.ComputeKPIs();
                this.ApplyFilters();
            } else if (issueRes && !issueRes.Success) {
                this.HasError = true;
                this.AllIssues = [];
                this.FilteredIssues = [];
                this.ComputeKPIs();
                LogError('[IssuesDashboard] Failed to load issues dashboard data:', undefined, issueRes.ErrorMessage);
            }
        } catch (e) {
            this.HasError = true;
            this.AllIssues = [];
            this.FilteredIssues = [];
            this.ComputeKPIs();
            LogError('[IssuesDashboard] Failed to load issues dashboard data:', undefined, e);
        } finally {
            this.cdr.markForCheck();
        }
    }

    public ComputeKPIs(): void {
        this.KPIs = {
            TotalActive: this.AllIssues.filter(i => !i.ResolvedAt).length,
            Critical: this.AllIssues.filter(i => i.Severity === 'Critical' && !i.ResolvedAt).length,
            InTriage: this.AllIssues.filter(i => i.StatusName?.toLowerCase().includes('triage') || i.StatusName?.toLowerCase() === 'reported').length,
            Resolved: this.AllIssues.filter(i => !!i.ResolvedAt).length,
            Closed: this.AllIssues.filter(i => i.StatusName?.toLowerCase() === 'closed').length
        };
    }

    public ApplyFilters(): void {
        const q = this.SearchTerm.trim().toLowerCase();
        this.FilteredIssues = this.AllIssues.filter(i => {
            const matchesSearch = !q || i.Title.toLowerCase().includes(q) || i.IssueNumber.toLowerCase().includes(q) || i.Description.toLowerCase().includes(q);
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
