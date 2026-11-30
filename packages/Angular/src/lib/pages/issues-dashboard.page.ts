import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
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
import {
    IssueEngineBase,
    type mjBizAppsIssuesIssueStatusEntity,
    type mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import { IssueKanbanComponent, IssueCardItem } from '../components/issue-kanban/issue-kanban.component';
import { IssueDetailPanelComponent } from '../components/issue-detail-panel/issue-detail-panel.component';
import { IssueEditPanelComponent } from '../components/issue-edit-panel/issue-edit-panel.component';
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
    width: 100%;
    height: 100%;
}

.mji-dashboard {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-4);
    padding: var(--mj-space-5);
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
    scrollbar-width: thin;
}

.mji-header-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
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
    background: var(--mj-status-error-bg);
    color: var(--mj-status-error-text);
    border: 1px solid var(--mj-status-error-border);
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

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: var(--mj-space-3);
    padding-top: var(--mj-space-3);
    border-top: 1px solid var(--mj-border-subtle);
}

.mji-kpi-tile {
    --mj-stat-tile-bg: transparent;
    --mj-stat-tile-border: transparent;
    --mj-stat-tile-shadow: var(--mj-shadow-none);
    --mj-stat-tile-padding: var(--mj-space-1) 0;
    --mj-stat-tile-gap: var(--mj-space-1);
    min-width: 0;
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
    box-sizing: border-box;
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-2) var(--mj-space-3) var(--mj-space-2) calc(var(--mj-space-6) + var(--mj-space-2));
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
}

.mji-select-filter {
    background: var(--mj-bg-surface);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-1-5) var(--mj-space-2-5);
    font-size: var(--mj-text-xs);
}

.mji-list-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
}

.mji-list-header-title {
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
}

.mji-list-body {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-1-5);
}

.mji-issue-row {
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
    selector: 'bizapps-issues-dashboard-page',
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
        IssueKanbanComponent,
        IssueDetailPanelComponent,
        IssueEditPanelComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-page-layout>
            <div class="mji-dashboard">
                <!-- 1. Header Toolbar & Quick Stats -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
                    <mj-card Level="base" Elevation="none" Padding="md" Gap="md" class="mji-header-card">
                        <div class="mji-header-top">
                            <div class="mji-identity">
                                <div class="mji-avatar">
                                    <mj-icon Name="activity" Size="md" [Decorative]="true" />
                                </div>
                                <div>
                                    <h1 class="mji-title">Issues &amp; Defect Triage</h1>
                                    <p class="mji-subtitle">Incident tracking, defect triage, Kanban workflows, and resolution lifecycle.</p>
                                </div>
                            </div>

                            <div class="mji-actions-strip">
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
                        <div class="mji-kpi-bar" role="region" aria-label="Issues key metrics">
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="bare"
                                Elevation="none"
                                Size="sm"
                                Label="Active Issues"
                                [Value]="KPIs.TotalActive"
                                Tone="neutral"
                                IconName="activity" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="bare"
                                Elevation="none"
                                Size="sm"
                                Label="Critical Severity"
                                [Value]="KPIs.Critical"
                                [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                                IconName="alert-triangle" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="bare"
                                Elevation="none"
                                Size="sm"
                                Label="In Triage"
                                [Value]="KPIs.InTriage"
                                Tone="warning"
                                IconName="info" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="bare"
                                Elevation="none"
                                Size="sm"
                                Label="Resolved"
                                [Value]="KPIs.Resolved"
                                Tone="success"
                                IconName="check" />
                            <mj-stat-tile
                                class="mji-kpi-tile"
                                Level="bare"
                                Elevation="none"
                                Size="sm"
                                Label="Closed"
                                [Value]="KPIs.Closed"
                                Tone="info"
                                IconName="circle" />
                        </div>
                    </mj-card>
                </mj-surface>

                <!-- 2. Search & Filter Bar -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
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
                </mj-surface>

                <!-- 3. Primary Content Views -->
                <mj-surface Level="bare" [Frameless]="true" Padding="none">
                    @if (ViewMode === 'kanban') {
                        <bizapps-issue-kanban
                            [Issues]="FilteredIssues"
                            [Statuses]="Statuses"
                            (IssueSelected)="OnIssueSelect($event)">
                        </bizapps-issue-kanban>
                    } @else {
                        <mj-card Level="base" Elevation="none" Padding="sm" Gap="xs" class="mji-list-card">
                            <div mjCardHeader>
                                <span class="mji-list-header-title">Issues</span>
                                <mj-badge Tone="neutral" Variant="subtle" Size="xs" Pill>{{ FilteredIssues.length }}</mj-badge>
                            </div>
                            <div mjCardBody class="mji-list-body">
                                @if (FilteredIssues.length > 0) {
                                    @for (item of FilteredIssues; track item.ID) {
                                        <mj-row
                                            class="mji-issue-row"
                                            [Interactive]="true"
                                            Density="md"
                                            [Selected]="SelectedIssue?.ID === item.ID"
                                            (AfterSelect)="OnIssueSelect(item)">
                                            <span mjRowLeading class="mji-row-leading">
                                                <mj-icon
                                                    [Name]="GetSeverityIcon(item.Severity)"
                                                    Size="sm"
                                                    [Tone]="GetSeverityTone(item.Severity)"
                                                    [Decorative]="true" />
                                                <span class="mji-issue-num">{{ item.IssueNumber || 'ISSUE' }}</span>
                                            </span>
                                            <span mjRowContent class="mji-row-content">
                                                <span class="mji-row-title">{{ item.Title }}</span>
                                                <span class="mji-row-meta">{{ item.AppScope || 'Global' }} · {{ item.ReporterEmail || 'Internal' }} · {{ FormatDate(item.CreatedAt) }}</span>
                                            </span>
                                            <span mjRowTrailing class="mji-row-trailing">
                                                <mj-badge [Tone]="GetSeverityTone(item.Severity)" Variant="subtle" Size="xs" Pill>{{ item.Severity }}</mj-badge>
                                                <mj-badge [Tone]="GetSeverityTone(item.Priority)" Variant="outline" Size="xs" Pill>{{ item.Priority }}</mj-badge>
                                                <mj-badge [Tone]="GetStatusTone(item.StatusName)" Variant="subtle" Size="xs" Pill>{{ item.StatusName || 'Reported' }}</mj-badge>
                                            </span>
                                        </mj-row>
                                    }
                                } @else {
                                    <div class="mji-empty-state">
                                        <mj-icon Name="info" Size="sm" [Decorative]="true" />
                                        <span>No issues match the current filter criteria.</span>
                                    </div>
                                }
                            </div>
                        </mj-card>
                    }
                </mj-surface>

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

    public ngOnInit(): void {
        void this.LoadData();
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
            console.error('[IssuesDashboard] Failed to load data:', e);
        } finally {
            this.cdr.markForCheck();
        }
    }

    public ComputeKPIs(): void {
        this.KPIs = {
            TotalActive: this.AllIssues.filter((i) => !i.ResolvedAt).length,
            Critical: this.AllIssues.filter((i) => i.Severity === 'Critical' && !i.ResolvedAt).length,
            InTriage: this.AllIssues.filter(
                (i) => i.StatusName?.toLowerCase().includes('triage') || i.StatusName?.toLowerCase() === 'reported',
            ).length,
            Resolved: this.AllIssues.filter((i) => !!i.ResolvedAt).length,
            Closed: this.AllIssues.filter((i) => i.StatusName?.toLowerCase() === 'closed').length,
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
