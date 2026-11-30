import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import { MJPageLayoutComponent } from '@memberjunction/ng-ui-components';
import {
    MJBadgeComponent,
    MJCardComponent,
    MJIconComponent,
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
    ComputeIssueDashboardKPIs,
    FormatIssueCountLabel,
    type IssueDashboardKPIs,
} from './issues-presentation.helpers';

export type IssueViewMode = 'kanban' | 'list';
export type IssueKPIs = IssueDashboardKPIs;

const DASHBOARD_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-dashboard {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    padding: var(--mj-space-5);
    flex: 1 1 auto;
    min-block-size: 0;
    overflow-y: auto;
    scrollbar-gutter: stable;
    background: var(--mj-bg-surface-sunken);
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
    min-inline-size: 0;
}

.mji-avatar {
    width: 44px;
    height: 44px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-status-error);
    color: var(--mj-brand-on-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: var(--mj-text-lg);
    flex-shrink: 0;
}

.mji-title-row {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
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
    background: transparent;
    border: none;
    cursor: pointer;
    transition: all var(--mj-transition-fast);
    display: inline-flex;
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
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    transition: background-color var(--mj-transition-fast), transform var(--mj-transition-fast);
}

.mji-btn-primary:hover {
    background: var(--mj-brand-primary-hover);
    transform: translateY(-1px);
}

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: var(--mj-space-3);
}

.mji-filters-row {
    display: flex;
    flex-direction: row;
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
    box-sizing: border-box;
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
    pointer-events: none;
}

.mji-filter-group {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-select-filter {
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-1-5) var(--mj-space-2-5);
    font-size: var(--mj-text-xs);
}
`;

@Component({
    selector: 'bizapps-issues-dashboard-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJPageLayoutComponent,
        MJSurfaceComponent,
        MJCardComponent,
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
        <mj-page-layout>
            <div class="mji-dashboard">
                <!-- 1. Header Toolbar & Quick Stats -->
                <mj-card Level="elevated" Elevation="sm" Padding="md" Gap="md" aria-label="Issues overview header">
                    <div class="mji-header-top">
                        <div class="mji-identity">
                            <div class="mji-avatar" aria-hidden="true">
                                <i class="fa-solid fa-bug"></i>
                            </div>
                            <div>
                                <div class="mji-title-row">
                                    <h1 class="mji-title">Issues &amp; Defect Triage</h1>
                                    <mj-badge Tone="info" Variant="subtle" Size="xs" Pill>
                                        {{ FormatCount(FilteredIssues.length, 'issue') }}
                                    </mj-badge>
                                </div>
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
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" aria-label="Issues summary metrics">
                        <div class="mji-kpi-bar">
                            <mj-stat-tile
                                Label="Active Issues"
                                [Value]="KPIs.TotalActive"
                                IconName="activity"
                                IconTone="info"
                                Size="sm"
                                Level="base"
                                Elevation="none" />
                            <mj-stat-tile
                                Label="Critical Severity"
                                [Value]="KPIs.Critical"
                                IconName="alert-triangle"
                                [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                                [IconTone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                                Size="sm"
                                Level="base"
                                Elevation="none" />
                            <mj-stat-tile
                                Label="In Triage"
                                [Value]="KPIs.InTriage"
                                IconName="info"
                                [Tone]="KPIs.InTriage > 0 ? 'warning' : 'neutral'"
                                [IconTone]="KPIs.InTriage > 0 ? 'warning' : 'neutral'"
                                Size="sm"
                                Level="base"
                                Elevation="none" />
                            <mj-stat-tile
                                Label="Resolved"
                                [Value]="KPIs.Resolved"
                                IconName="check"
                                [Tone]="KPIs.Resolved > 0 ? 'success' : 'neutral'"
                                [IconTone]="KPIs.Resolved > 0 ? 'success' : 'neutral'"
                                Size="sm"
                                Level="base"
                                Elevation="none" />
                            <mj-stat-tile
                                Label="Closed"
                                [Value]="KPIs.Closed"
                                IconName="check"
                                IconTone="info"
                                Size="sm"
                                Level="base"
                                Elevation="none" />
                        </div>
                    </mj-surface>
                </mj-card>

                <!-- 2. Search & Filter Bar -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none" aria-label="Issue filters">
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
                            <mj-icon Name="info" Size="xs" Tone="neutral" [Decorative]="true" />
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
                </mj-surface>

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
        </mj-page-layout>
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

    public KPIs: IssueKPIs = ComputeIssueDashboardKPIs([]);

    public ngOnInit(): void {
        this.LoadData();
    }

    public SetView(mode: IssueViewMode): void {
        this.ViewMode = mode;
        this.cdr.markForCheck();
    }

    public FormatCount(count: number, singular: string): string {
        return FormatIssueCountLabel(count, singular);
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
            }
        } catch (err) {
            LogError(`IssuesDashboardPageComponent.LoadData: ${err instanceof Error ? err.message : String(err)}`);
        } finally {
            this.cdr.markForCheck();
        }
    }

    public ComputeKPIs(): void {
        this.KPIs = ComputeIssueDashboardKPIs(this.AllIssues);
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
