import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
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
:host {
    display: block;
    width: 100%;
    height: 100%;
}

.mji-dashboard {
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
    scrollbar-width: thin;
}

.mji-header-card {
    border-radius: var(--mj-radius-lg);
    padding: 18px 22px;
}

.mji-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: 14px;
}

.mji-avatar {
    width: 44px;
    height: 44px;
    border-radius: var(--mj-radius-md);
    background: var(--mj-tone-error-bg);
    color: var(--mj-tone-error-text);
    border: 1px solid var(--mj-tone-error-border);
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
    border-radius: var(--mj-radius-md);
    padding: 2px;
}

.mji-view-btn {
    padding: 6px 12px;
    border-radius: var(--mj-radius-sm);
    font-size: 12px;
    font-weight: 600;
    color: var(--mj-text-secondary);
    background: none;
    border: none;
    cursor: pointer;
    transition: all var(--mj-transition-fast);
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
    border-radius: var(--mj-radius-md);
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 6px;
    transition: all var(--mj-transition-fast);
}

.mji-btn-primary:hover {
    filter: brightness(1.08);
    transform: translateY(-1px);
}

.mji-kpi-bar {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(130px, 1fr));
    gap: 12px;
    padding-top: 14px;
    border-top: 1px solid var(--mj-border-subtle);
}

.mji-filters-row {
    width: 100%;
    --mj-row-min-height: 0px;
    --mj-row-padding-block: 0px;
    --mj-row-padding-inline: 0px;
    --mj-row-gap: 12px;
    flex-wrap: wrap;
}

.mji-filter-summary {
    display: flex;
    flex-direction: row;
    align-items: center;
    gap: 8px;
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
    padding: 8px 12px 8px 32px;
    font-size: 12.5px;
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
    border-radius: var(--mj-radius-md);
    color: var(--mj-text-primary);
    padding: 6px 10px;
    font-size: 12px;
}

.mji-bare-region {
    gap: var(--mj-space-0);
}
`;

@Component({
    selector: 'bizapps-issues-dashboard-page',
    standalone: true,
    imports: [
        CommonModule,
        FormsModule,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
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
        <mj-surface class="mji-dashboard" Level="bare" [Frameless]="true" Padding="none">
            <!-- 1. Header Toolbar & Quick Stats -->
            <mj-card class="mji-header-card" Level="base" Padding="md" Gap="md">
                <div mjCardHeader class="mji-header-top">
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
                <div mjCardBody>
                    <div class="mji-kpi-bar">
                        <mj-stat-tile
                            Label="Active Issues"
                            [Value]="KPIs.TotalActive"
                            IconName="activity"
                            IconTone="info"
                            BadgeText="Active"
                            BadgeTone="info"
                            Size="sm">
                        </mj-stat-tile>
                        <mj-stat-tile
                            Label="Critical Severity"
                            [Value]="KPIs.Critical"
                            IconName="alert-triangle"
                            [IconTone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                            [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                            [BadgeText]="KPIs.Critical > 0 ? 'Alert' : 'Clear'"
                            [BadgeTone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                            Size="sm">
                        </mj-stat-tile>
                        <mj-stat-tile
                            Label="In Triage"
                            [Value]="KPIs.InTriage"
                            IconName="info"
                            IconTone="warning"
                            Tone="warning"
                            BadgeText="Triage"
                            BadgeTone="warning"
                            Size="sm">
                        </mj-stat-tile>
                        <mj-stat-tile
                            Label="Resolved"
                            [Value]="KPIs.Resolved"
                            IconName="check"
                            IconTone="success"
                            Tone="success"
                            BadgeText="Done"
                            BadgeTone="success"
                            Size="sm">
                        </mj-stat-tile>
                        <mj-stat-tile
                            Label="Closed"
                            [Value]="KPIs.Closed"
                            IconName="circle"
                            IconTone="info"
                            Tone="info"
                            BadgeText="Closed"
                            BadgeTone="info"
                            Size="sm">
                        </mj-stat-tile>
                    </div>
                </div>
            </mj-card>

            <!-- 2. Search & Filter Bar -->
            <mj-surface class="mji-bare-region" Level="bare" [Frameless]="true" Padding="none">
                <mj-row Density="sm" class="mji-filters-row">
                    <div mjRowLeading class="mji-search-box">
                        <i class="fa-solid fa-magnifying-glass mji-search-icon" aria-hidden="true"></i>
                        <input
                            class="mji-search-input"
                            [(ngModel)]="SearchTerm"
                            (ngModelChange)="ApplyFilters()"
                            placeholder="Search issues..." />
                    </div>

                    <div mjRowContent class="mji-filter-summary">
                        <mj-icon Name="chart-line" Size="xs" Tone="info" [Decorative]="true"></mj-icon>
                        <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                            {{ FilteredIssues.length }} shown
                        </mj-badge>
                        @if (IsLoading) {
                            <mj-badge Tone="neutral" Variant="outline" Size="xs" [Pill]="true">Loading...</mj-badge>
                        }
                        @if (SeverityFilter !== 'all') {
                            <mj-badge Tone="warning" Variant="outline" Size="xs" [Pill]="true">{{ SeverityFilter }}</mj-badge>
                        }
                        @if (ScopeFilter !== 'all') {
                            <mj-badge Tone="neutral" Variant="outline" Size="xs" [Pill]="true">{{ ScopeFilter }}</mj-badge>
                        }
                    </div>

                    <div mjRowTrailing class="mji-filter-group">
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
                </mj-row>
            </mj-surface>

            <!-- 3. Primary Content Views -->
            <mj-surface class="mji-bare-region" Level="bare" [Frameless]="true" Padding="none">
                <div mjSurfaceBody>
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
                </div>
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
    public IsLoading = false;

    public KPIs: IssueKPIs = {
        TotalActive: 0,
        Critical: 0,
        InTriage: 0,
        Resolved: 0,
        Closed: 0
    };

    public ngOnInit(): void {
        this.LoadData();
    }

    public SetView(mode: IssueViewMode): void {
        this.ViewMode = mode;
        this.cdr.markForCheck();
    }

    public async LoadData(): Promise<void> {
        this.IsLoading = true;
        this.cdr.markForCheck();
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
            this.IsLoading = false;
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
