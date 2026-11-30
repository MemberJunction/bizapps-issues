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
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    padding: var(--mj-space-5);
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-page);
    scrollbar-width: thin;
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
}

.mji-avatar {
    width: 44px;
    height: 44px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-error-text);
    color: var(--mj-brand-on-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--mj-text-lg);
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
    margin: 2px 0 0 0;
}

.mji-actions-strip {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2-5);
}

.mji-view-toggle {
    display: flex;
    background: var(--mj-bg-surface-sunken);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    padding: 2px;
}

.mji-view-btn {
    padding: 6px 12px;
    border-radius: var(--mj-radius-sm);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-secondary);
    background: transparent;
    border: none;
    cursor: pointer;
    transition: all var(--mj-transition-fast);
    display: flex;
    align-items: center;
    gap: var(--mj-space-1-5);
}

.mji-view-btn.active {
    background: var(--mj-bg-surface);
    color: var(--mj-text-primary);
    box-shadow: var(--mj-shadow-sm);
}

.mji-btn-primary {
    background: var(--mj-brand-primary);
    color: var(--mj-brand-on-primary);
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-bold);
    padding: 8px 16px;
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
    transform: translateY(-1px);
}

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: var(--mj-space-3);
    padding-top: var(--mj-space-3);
    border-top: 1px solid var(--mj-border-subtle);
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
    padding: 8px 12px 8px 32px;
    font-size: var(--mj-text-xs);
}

.mji-search-icon {
    position: absolute;
    left: 10px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--mj-text-muted);
    font-size: var(--mj-text-xs);
}

.mji-filter-group {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
}

.mji-select-filter {
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: 6px 10px;
    font-size: var(--mj-text-xs);
}

.mji-state-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-primary);
}

.mji-state-copy {
    font-size: var(--mj-text-xs);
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
        MJStatTileComponent,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJIconComponent,
        IssueKanbanComponent,
        IssueListComponent,
        IssueDetailPanelComponent,
        IssueEditPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-dashboard">
            <!-- 1. Header Toolbar & Quick Stats -->
            <mj-card class="mji-header-card" Level="base" Elevation="none" Padding="md" Gap="md">
                <div class="mji-header-top">
                    <div class="mji-identity">
                        <div class="mji-avatar">
                            <i class="fa-solid fa-bug" aria-hidden="true"></i>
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
                </div>

                <!-- Live KPI Strip -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-kpi-bar" aria-label="Issues summary KPIs">
                    <mj-stat-tile
                        Label="Active Issues"
                        [Value]="KPIs.TotalActive"
                        Size="sm"
                        Level="base"
                        Elevation="none"
                        IconName="activity"
                        IconTone="neutral" />
                    <mj-stat-tile
                        Label="Critical Severity"
                        [Value]="KPIs.Critical"
                        Size="sm"
                        Level="base"
                        Elevation="none"
                        IconName="alert-triangle"
                        [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                        [IconTone]="KPIs.Critical > 0 ? 'error' : 'neutral'" />
                    <mj-stat-tile
                        Label="In Triage"
                        [Value]="KPIs.InTriage"
                        Size="sm"
                        Level="base"
                        Elevation="none"
                        IconName="info"
                        Tone="warning"
                        IconTone="warning" />
                    <mj-stat-tile
                        Label="Resolved"
                        [Value]="KPIs.Resolved"
                        Size="sm"
                        Level="base"
                        Elevation="none"
                        IconName="check"
                        Tone="success"
                        IconTone="success" />
                    <mj-stat-tile
                        Label="Closed"
                        [Value]="KPIs.Closed"
                        Size="sm"
                        Level="base"
                        Elevation="none"
                        IconName="circle"
                        Tone="info"
                        IconTone="info" />
                </mj-surface>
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
                    <mj-badge Tone="neutral" Variant="subtle" Size="xs">{{ FilteredIssues.length }} shown</mj-badge>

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

            <!-- 3. Error / Empty / Primary Content Views -->
            @if (HasError) {
                <mj-card class="mji-state-card" Level="base" Elevation="none" Padding="md" Tone="error">
                    <mj-row Density="sm" Tone="error">
                        <span mjRowLeading>
                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                        </span>
                        <div mjRowContent>
                            <span class="mji-state-title">Unable to load issues</span>
                            <span class="mji-state-copy">{{ ErrorMessage }}</span>
                        </div>
                    </mj-row>
                </mj-card>
            } @else if (HasLoaded && AllIssues.length === 0) {
                <mj-card class="mji-state-card" Level="base" Elevation="none" Padding="md">
                    <mj-row Density="sm">
                        <span mjRowLeading>
                            <i class="fa-solid fa-inbox" aria-hidden="true"></i>
                        </span>
                        <div mjRowContent>
                            <span class="mji-state-title">No issues reported yet</span>
                            <span class="mji-state-copy">Use Report Issue to log a new defect, feedback item, or operational incident.</span>
                        </div>
                    </mj-row>
                </mj-card>
            }

            @if (!HasError) {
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

    public SelectedIssue: IssueCardItem | null = null;
    public ShowNewDialog = false;
    public HasLoaded = false;
    public HasError = false;
    public ErrorMessage = '';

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
        this.ErrorMessage = '';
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
                this.ErrorMessage = issueRes.ErrorMessage || 'Failed to load issues.';
                this.AllIssues = [];
                this.FilteredIssues = [];
                this.ComputeKPIs();
                LogError(`IssuesDashboardPageComponent.LoadData: ${this.ErrorMessage}`);
            }
            this.HasLoaded = true;
        } catch (e) {
            this.HasError = true;
            this.ErrorMessage = e instanceof Error ? e.message : String(e);
            this.AllIssues = [];
            this.FilteredIssues = [];
            this.ComputeKPIs();
            this.HasLoaded = true;
            LogError(`IssuesDashboardPageComponent.LoadData: ${this.ErrorMessage}`);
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
