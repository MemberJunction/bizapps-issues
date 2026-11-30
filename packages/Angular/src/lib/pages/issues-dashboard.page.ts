import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { LogError, RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import {
    MJButtonDirective,
    MJPageBodyComponent,
    MJPageHeaderComponent,
    MJPageLayoutComponent,
} from '@memberjunction/ng-ui-components';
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
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core/core';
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
    BuildDashboardKpiTiles,
    ComputeIssueDashboardKPIs,
    FormatIssueCount,
    FormatIssueDateShort,
    FormatIssuePriorityLabel,
    FormatIssueSeverityLabel,
    FormatIssueStatusLabel,
    MapIssuePriorityToTone,
    MapIssueSeverityToIcon,
    MapIssueSeverityToTone,
    MapIssueStatusToTone,
    type IssueDashboardKPIs,
    type IssueKpiTileViewModel,
    type IssuePrimitiveIconName,
} from './issues-presentation';

export type IssueViewMode = 'kanban' | 'list';
export type IssueKPIs = IssueDashboardKPIs;

const DASHBOARD_CSS = `
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-dashboard {
    height: 100%;
}

.mji-header-meta {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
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
    gap: var(--mj-space-0-5);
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
    transition: background-color var(--mj-transition-fast), color var(--mj-transition-fast);
    display: inline-flex;
    align-items: center;
    gap: var(--mj-space-1-5);
}

.mji-view-btn.active {
    background: var(--mj-bg-surface-elevated);
    color: var(--mj-text-primary);
    box-shadow: var(--mj-shadow-sm);
}

.mji-filters-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-3);
    flex-wrap: wrap;
    width: 100%;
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
}

.mji-select-filter {
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-1-5) var(--mj-space-2-5);
    font-size: var(--mj-text-xs);
}

.mji-page-surface {
    width: 100%;
}

.mji-page-body {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
}

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: var(--mj-space-3);
}

.mji-card-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-2);
    width: 100%;
}

.mji-card-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
}

.mji-row-list {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-2);
}

.mji-row-main {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-0-5);
    min-width: 0;
}

.mji-row-headline {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-issue-num {
    font-weight: var(--mj-font-bold);
    color: var(--mj-brand-primary);
    font-size: var(--mj-text-xs);
}

.mji-issue-title {
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-primary);
    font-size: var(--mj-text-xs);
}

.mji-row-meta {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-muted);
}

.mji-row-badges {
    display: flex;
    align-items: center;
    gap: var(--mj-space-1-5);
    flex-wrap: wrap;
}
`;

@Component({
    selector: 'bizapps-issues-dashboard-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJPageLayoutComponent,
        MJPageHeaderComponent,
        MJPageBodyComponent,
        MJButtonDirective,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJStatTileComponent,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJBadgeComponent,
        MJRowComponent,
        MJRowLeadingDirective,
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
        <mj-page-layout class="mji-dashboard">
            <mj-page-header
                Title="Issues & Defect Triage"
                Icon="fa-solid fa-bug"
                Subtitle="Incident tracking, defect triage, Kanban workflows, and resolution lifecycle.">
                <div meta class="mji-header-meta">
                    <mj-badge
                        [Tone]="KPIs.Critical > 0 ? 'error' : 'info'"
                        Variant="subtle"
                        Size="sm"
                        [Pill]="true">
                        {{ FormatCount(FilteredIssues.length) }} of {{ FormatCount(AllIssues.length) }} issues
                    </mj-badge>
                </div>

                <div actions class="mji-actions-strip">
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

                    <button type="button" mjButton Variant="primary" Size="sm" (click)="ShowNewDialog = true">
                        <i class="fa-solid fa-plus" aria-hidden="true"></i> Report Issue
                    </button>
                </div>

                <div toolbar class="mji-filters-row">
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
            </mj-page-header>

            <mj-page-body [Padding]="true">
                <mj-surface class="mji-page-surface" Level="bare" [Frameless]="true" Padding="none">
                    <div mjSurfaceBody class="mji-page-body">
                        <!-- Live KPI Strip -->
                        <div class="mji-kpi-bar">
                            @for (tile of KpiTiles; track tile.Id) {
                                <mj-stat-tile
                                    Level="base"
                                    Elevation="none"
                                    Size="sm"
                                    [Label]="tile.Label"
                                    [Value]="tile.Value"
                                    [Tone]="tile.Tone"
                                    [IconName]="tile.IconName"
                                    [IconTone]="tile.Tone"
                                    [BadgeText]="tile.BadgeText"
                                    [BadgeTone]="tile.BadgeTone"
                                    BadgeVariant="subtle" />
                            }
                        </div>

                        @if (LoadError) {
                            <mj-card Level="sunken" Elevation="none" Padding="md" Gap="sm" Tone="error" role="alert">
                                <div mjCardBody class="mji-row-list">
                                    <mj-row Density="sm" Tone="error">
                                        <span mjRowLeading>
                                            <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                                        </span>
                                        <span mjRowContent>{{ LoadError }}</span>
                                        <span mjRowTrailing>
                                            <mj-badge Tone="error" Variant="subtle" Size="sm" [Pill]="true">Load Error</mj-badge>
                                        </span>
                                    </mj-row>
                                </div>
                            </mj-card>
                        } @else if (CriticalSpotlight.length > 0) {
                            <mj-card Level="base" Elevation="none" Padding="md" Gap="sm">
                                <div mjCardHeader class="mji-card-header">
                                    <h2 class="mji-card-title">Escalated Watchlist</h2>
                                    <mj-badge Tone="error" Variant="subtle" Size="sm" [Pill]="true">
                                        {{ FormatCount(CriticalSpotlight.length) }} urgent
                                    </mj-badge>
                                </div>
                                <div mjCardBody class="mji-row-list">
                                    @for (item of CriticalSpotlight; track item.ID) {
                                        <mj-row
                                            Density="sm"
                                            [Interactive]="true"
                                            [Selected]="SelectedIssue?.ID === item.ID"
                                            [Tone]="GetSeverityTone(item.Severity)"
                                            (AfterSelect)="OnIssueSelect(item)">
                                            <span mjRowLeading>
                                                <mj-icon
                                                    [Name]="GetSeverityIcon(item.Severity)"
                                                    Size="sm"
                                                    [Tone]="GetSeverityTone(item.Severity)"
                                                    [Decorative]="true" />
                                            </span>
                                            <div mjRowContent class="mji-row-main">
                                                <div class="mji-row-headline">
                                                    <span class="mji-issue-num">{{ item.IssueNumber }}</span>
                                                    <span class="mji-issue-title">{{ item.Title }}</span>
                                                </div>
                                                <span class="mji-row-meta">
                                                    {{ item.AppScope }} &middot; {{ item.ReporterEmail || 'Internal' }} &middot; {{ FormatDate(item.CreatedAt) }}
                                                </span>
                                            </div>
                                            <div mjRowTrailing class="mji-row-badges">
                                                <mj-badge [Tone]="GetSeverityTone(item.Severity)" Variant="subtle" Size="sm" [Pill]="true">
                                                    {{ FormatSeverity(item.Severity) }}
                                                </mj-badge>
                                                <mj-badge [Tone]="GetPriorityTone(item.Priority)" Variant="outline" Size="sm" [Pill]="true">
                                                    {{ FormatPriority(item.Priority) }}
                                                </mj-badge>
                                                <mj-badge [Tone]="GetStatusTone(item.StatusName)" Variant="subtle" Size="sm" [Pill]="true">
                                                    {{ FormatStatus(item.StatusName) }}
                                                </mj-badge>
                                            </div>
                                        </mj-row>
                                    }
                                </div>
                            </mj-card>
                        } @else if (FilteredIssues.length === 0) {
                            <mj-card Level="base" Elevation="none" Padding="md" Gap="sm">
                                <div mjCardBody class="mji-row-list">
                                    <mj-row Density="sm" Tone="neutral">
                                        <span mjRowLeading>
                                            <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                                        </span>
                                        <span mjRowContent>No issues match the current filter criteria.</span>
                                        <span mjRowTrailing>
                                            <mj-badge Tone="neutral" Variant="subtle" Size="sm" [Pill]="true">0 Issues</mj-badge>
                                        </span>
                                    </mj-row>
                                </div>
                            </mj-card>
                        }

                        <!-- Primary Content Views -->
                        @if (ViewMode === 'kanban') {
                            <bizapps-issue-kanban
                                [Issues]="FilteredIssues"
                                [Statuses]="Statuses"
                                (IssueSelected)="OnIssueSelect($event)">
                            </bizapps-issue-kanban>
                        } @else {
                            <mj-card Level="base" Elevation="none" Padding="none" Gap="none">
                                <div mjCardBody>
                                    <bizapps-issue-list
                                        [Issues]="FilteredIssues"
                                        (IssueSelected)="OnIssueSelect($event)">
                                    </bizapps-issue-list>
                                </div>
                            </mj-card>
                        }
                    </div>
                </mj-surface>
            </mj-page-body>

            <!-- Slide-in Detail Drawer -->
            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }

            <!-- Create Issue Modal -->
            @if (ShowNewDialog) {
                <bizapps-issue-edit-panel
                    [IssueTypes]="IssueTypes"
                    [Statuses]="Statuses"
                    (Saved)="OnIssueSaved()"
                    (Cancel)="ShowNewDialog = false">
                </bizapps-issue-edit-panel>
            }
        </mj-page-layout>
    `,
    styles: [DASHBOARD_CSS],
})
export class IssuesDashboardPageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);
    private navService = inject(NavigationService, { optional: true });

    public ViewMode: IssueViewMode = 'kanban';
    public AllIssues: IssueCardItem[] = [];
    public FilteredIssues: IssueCardItem[] = [];
    public CriticalSpotlight: IssueCardItem[] = [];
    public Statuses: mjBizAppsIssuesIssueStatusEntity[] = [];
    public IssueTypes: mjBizAppsIssuesIssueTypeEntity[] = [];
    public AppScopes: string[] = [];
    public LoadError: string | null = null;

    public SearchTerm = '';
    public SeverityFilter = 'all';
    public ScopeFilter = 'all';

    public SelectedIssue: IssueCardItem | null = null;
    public ShowNewDialog = false;

    public KPIs: IssueDashboardKPIs = ComputeIssueDashboardKPIs([]);
    public KpiTiles: readonly IssueKpiTileViewModel[] = BuildDashboardKpiTiles(this.KPIs);

    public ngOnInit(): void {
        void this.LoadData();
    }

    public SetView(mode: IssueViewMode): void {
        this.ViewMode = mode;
        this.cdr.markForCheck();
    }

    public async LoadData(): Promise<void> {
        this.LoadError = null;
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
                    if (i.AppScope) {
                        scopes.add(i.AppScope);
                    }
                });
                this.AppScopes = Array.from(scopes);

                this.ComputeKPIs();
                this.ApplyFilters();
            } else {
                this.AllIssues = [];
                this.FilteredIssues = [];
                this.CriticalSpotlight = [];
                this.AppScopes = [];
                this.ComputeKPIs();
            }
        } catch (e) {
            LogError(`IssuesDashboardPageComponent.LoadData: ${e instanceof Error ? e.message : String(e)}`);
            this.AllIssues = [];
            this.FilteredIssues = [];
            this.CriticalSpotlight = [];
            this.AppScopes = [];
            this.LoadError = 'Unable to load issues. Please try again.';
            this.ComputeKPIs();
        } finally {
            this.cdr.markForCheck();
        }
    }

    public ComputeKPIs(): void {
        this.KPIs = ComputeIssueDashboardKPIs(this.AllIssues);
        this.KpiTiles = BuildDashboardKpiTiles(this.KPIs);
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
        this.CriticalSpotlight = this.FilteredIssues.filter((i) => i.Severity === 'Critical' && !i.ResolvedAt).slice(0, 3);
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

    public GetSeverityTone(severity: string): PrimitiveTone {
        return MapIssueSeverityToTone(severity);
    }

    public GetPriorityTone(priority: string): PrimitiveTone {
        return MapIssuePriorityToTone(priority);
    }

    public GetStatusTone(status: string): PrimitiveTone {
        return MapIssueStatusToTone(status);
    }

    public GetSeverityIcon(severity: string): IssuePrimitiveIconName {
        return MapIssueSeverityToIcon(severity);
    }

    public FormatSeverity(severity: string): string {
        return FormatIssueSeverityLabel(severity);
    }

    public FormatPriority(priority: string): string {
        return FormatIssuePriorityLabel(priority);
    }

    public FormatStatus(status: string): string {
        return FormatIssueStatusLabel(status);
    }

    public FormatCount(count: number): string {
        return FormatIssueCount(count);
    }

    public FormatDate(value: Date): string {
        return FormatIssueDateShort(value);
    }
}
