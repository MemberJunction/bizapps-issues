import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RunView } from '@memberjunction/core';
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
    background: var(--mj-bg-surface-sunken);
    scrollbar-width: thin;
}

.mji-hero-surface,
.mji-kpi-surface {
    width: 100%;
}

.mji-header-card {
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
    background: transparent;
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
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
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
    background: var(--mj-bg-surface-card);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-2) var(--mj-space-3) var(--mj-space-2) var(--mj-space-6);
    font-size: var(--mj-text-xs);
}

.mji-search-icon {
    position: absolute;
    left: var(--mj-space-2);
    top: 50%;
    transform: translateY(-50%);
    color: var(--mj-text-muted);
    pointer-events: none;
}

.mji-filter-group {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
}

.mji-select-filter {
    background: var(--mj-bg-surface-card);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: var(--mj-space-1-5) var(--mj-space-2-5);
    font-size: var(--mj-text-xs);
}

.mji-summary-row {
    background: var(--mj-bg-surface-card);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-md);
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
        <div class="mji-dashboard">
            <!-- 1. Hero & KPI Summary -->
            <mj-surface class="mji-hero-surface" Level="bare" [Frameless]="true" Padding="none" aria-label="Issues dashboard header">
                <mj-card class="mji-header-card" Level="elevated" Elevation="sm" Padding="lg" Gap="md">
                    <div mjCardHeader class="mji-header-top">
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
                            <mj-badge Tone="info" Variant="subtle" Size="sm" Pill>
                                {{ FilteredIssues.length }} shown
                            </mj-badge>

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

                    <div mjCardBody>
                        <mj-surface class="mji-kpi-surface" Level="bare" [Frameless]="true" Padding="none" aria-label="Issue KPI summary">
                            <div class="mji-kpi-bar">
                                <mj-stat-tile
                                    Label="Active Issues"
                                    [Value]="KPIs.TotalActive"
                                    IconName="activity"
                                    IconTone="info"
                                    Size="sm"
                                    Level="sunken"
                                    Elevation="none"
                                    BadgeText="Open"
                                    BadgeTone="info"
                                    BadgeVariant="subtle"
                                />
                                <mj-stat-tile
                                    Label="Critical Severity"
                                    [Value]="KPIs.Critical"
                                    IconName="alert-triangle"
                                    [IconTone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                                    [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                                    Size="sm"
                                    Level="sunken"
                                    Elevation="none"
                                    [BadgeText]="KPIs.Critical > 0 ? 'Urgent' : 'Clear'"
                                    [BadgeTone]="KPIs.Critical > 0 ? 'error' : 'success'"
                                    BadgeVariant="subtle"
                                />
                                <mj-stat-tile
                                    Label="In Triage"
                                    [Value]="KPIs.InTriage"
                                    IconName="info"
                                    IconTone="warning"
                                    Tone="warning"
                                    Size="sm"
                                    Level="sunken"
                                    Elevation="none"
                                    BadgeText="Queue"
                                    BadgeTone="warning"
                                    BadgeVariant="subtle"
                                />
                                <mj-stat-tile
                                    Label="Resolved"
                                    [Value]="KPIs.Resolved"
                                    IconName="check"
                                    IconTone="success"
                                    Tone="success"
                                    Size="sm"
                                    Level="sunken"
                                    Elevation="none"
                                    BadgeText="Verified"
                                    BadgeTone="success"
                                    BadgeVariant="subtle"
                                />
                                <mj-stat-tile
                                    Label="Closed"
                                    [Value]="KPIs.Closed"
                                    IconName="circle"
                                    IconTone="neutral"
                                    Size="sm"
                                    Level="sunken"
                                    Elevation="none"
                                    BadgeText="Done"
                                    BadgeTone="neutral"
                                    BadgeVariant="outline"
                                />
                            </div>
                        </mj-surface>
                    </div>
                </mj-card>
            </mj-surface>

            <!-- 2. Search & Filter Bar -->
            <div class="mji-filters-row">
                <div class="mji-search-box">
                    <!-- Keep fa-solid fa-magnifying-glass: ui-primitives-core Wave-1 mj-icon does not ship a search/magnifying-glass glyph (falls back to circle). -->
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

            <!-- 3. Active Status Strip -->
            <mj-row class="mji-summary-row" Density="sm" [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'">
                <span mjRowLeading>
                    <mj-icon
                        [Name]="KPIs.Critical > 0 ? 'alert-triangle' : 'check'"
                        Size="sm"
                        [Tone]="KPIs.Critical > 0 ? 'error' : 'success'"
                        [Decorative]="true" />
                </span>
                <span mjRowContent>
                    Showing {{ FilteredIssues.length }} of {{ AllIssues.length }} issues &middot; {{ KPIs.Critical }} critical open
                </span>
                <span mjRowTrailing>
                    <mj-badge [Tone]="HasActiveFilter ? 'info' : 'neutral'" Variant="subtle" Size="xs" Pill>
                        {{ ViewMode === 'kanban' ? 'Board View' : 'List View' }}
                    </mj-badge>
                </span>
            </mj-row>

            <!-- 4. Primary Content Views -->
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

            <!-- 5. Slide-in Detail Drawer -->
            @if (SelectedIssue) {
                <bizapps-issue-detail-panel
                    [Issue]="SelectedIssue"
                    (Close)="SelectedIssue = null">
                </bizapps-issue-detail-panel>
            }

            <!-- 6. Create Issue Modal -->
            @if (ShowNewDialog) {
                <bizapps-issue-edit-panel
                    [IssueTypes]="IssueTypes"
                    [Statuses]="Statuses"
                    (Saved)="OnIssueSaved()"
                    (Cancel)="ShowNewDialog = false">
                </bizapps-issue-edit-panel>
            }
        </div>
    `,
    styles: [DASHBOARD_CSS]
})
export class IssuesDashboardPageComponent implements OnInit {
    private cdr = inject(ChangeDetectorRef);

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
        Closed: 0
    };

    public get HasActiveFilter(): boolean {
        return this.SearchTerm.trim().length > 0 || this.SeverityFilter !== 'all' || this.ScopeFilter !== 'all';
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
        } catch (e) {
            console.error('[IssuesDashboard] Failed to load data:', e);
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
