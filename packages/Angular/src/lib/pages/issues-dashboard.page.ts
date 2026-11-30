import { Component, OnInit, ChangeDetectionStrategy, ChangeDetectorRef, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RunView } from '@memberjunction/core';
import { NavigationService } from '@memberjunction/ng-shared';
import type { PrimitiveTone } from '@memberjunction/ui-primitives-core';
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

/** Maps an issue severity or priority label onto a semantic MJ UI Primitive tone. */
export function GetSeverityBadgeTone(level: string | null | undefined): PrimitiveTone {
    switch ((level ?? '').trim().toLowerCase()) {
        case 'critical':
            return 'error';
        case 'high':
            return 'warning';
        case 'medium':
            return 'info';
        default:
            return 'neutral';
    }
}

/** Maps an issue workflow status and resolved state onto a semantic MJ UI Primitive tone. */
export function GetStatusBadgeTone(
    statusName: string | null | undefined,
    resolvedAt?: Date | null,
): PrimitiveTone {
    if (resolvedAt) {
        return 'success';
    }
    const normalized = (statusName ?? '').trim().toLowerCase();
    if (normalized === 'resolved' || normalized === 'closed' || normalized === 'done') {
        return 'success';
    }
    if (normalized.includes('triage') || normalized.includes('block') || normalized.includes('escalat')) {
        return 'warning';
    }
    if (normalized) {
        return 'info';
    }
    return 'neutral';
}

/** Maps an issue severity level onto a built-in MJ UI Primitive icon slug. */
export function GetSeverityIconName(severity: string | null | undefined): string {
    switch ((severity ?? '').trim().toLowerCase()) {
        case 'critical':
        case 'high':
            return 'alert-triangle';
        case 'medium':
            return 'activity';
        default:
            return 'info';
    }
}

/** Formats an issue timestamp for compact row metadata display. */
export function FormatIssueDate(dateValue: Date | string | null | undefined): string {
    if (!dateValue) {
        return '—';
    }
    return new Date(dateValue).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const DASHBOARD_CSS = `
.mji-dashboard {
    display: flex;
    flex-direction: column;
    gap: 16px;
    height: 100%;
    overflow-y: auto;
    background: var(--mj-bg-surface-sunken);
    scrollbar-width: thin;
}

.mji-header-card {
    width: 100%;
}

.mji-hero-wrapper {
    flex: 1 1 280px;
    min-width: 0;
}

.mji-header-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    flex-wrap: wrap;
    width: 100%;
}

.mji-identity {
    display: flex;
    align-items: center;
    gap: 14px;
}

.mji-avatar {
    width: 44px;
    height: 44px;
    border-radius: var(--mj-radius-md, 10px);
    background: var(--mj-bg-surface-elevated);
    border: 1px solid var(--mj-border-default);
    color: var(--mj-brand-primary);
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
}

.mji-title-row {
    display: flex;
    align-items: center;
    gap: 10px;
    flex-wrap: wrap;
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
    border-radius: var(--mj-radius-sm, 8px);
    padding: 2px;
}

.mji-view-btn {
    padding: 6px 12px;
    border-radius: var(--mj-radius-xs, 6px);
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
    color: var(--mj-brand-on-primary, var(--mj-text-inverse));
    font-size: 12.5px;
    font-weight: 700;
    padding: 8px 16px;
    border-radius: var(--mj-radius-sm, 8px);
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
    grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
    gap: 12px;
    margin-top: 12px;
    width: 100%;
}

.mji-filter-card,
.mji-queue-card {
    width: 100%;
}

.mji-filters-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    flex-wrap: wrap;
    width: 100%;
}

.mji-search-box {
    position: relative;
    flex: 1 1 240px;
    max-width: 320px;
}

.mji-search-input {
    box-sizing: border-box;
    width: 100%;
    background: var(--mj-bg-surface-sunken);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-sm, 8px);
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
    flex-wrap: wrap;
}

.mji-select-filter {
    background: var(--mj-bg-surface-sunken);
    border: 1px solid var(--mj-border-default);
    border-radius: var(--mj-radius-sm, 8px);
    color: var(--mj-text-primary);
    padding: 6px 10px;
    font-size: 12px;
}

.mji-card-header-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    width: 100%;
}

.mji-card-header-title {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 13.5px;
    font-weight: 700;
    color: var(--mj-text-primary);
}

.mji-row-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
}

.mji-row-main {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
}

.mji-row-title {
    font-size: 13px;
    font-weight: 600;
    color: var(--mj-text-primary);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-row-meta {
    font-size: 11.5px;
    color: var(--mj-text-muted);
}

.mji-row-badges {
    display: flex;
    align-items: center;
    gap: 6px;
    flex-wrap: wrap;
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
        <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-dashboard">
            <!-- 1. Header Toolbar & Quick Stats -->
            <mj-card Level="elevated" Elevation="sm" Padding="md" class="mji-header-card">
                <div mjCardHeader class="mji-header-top">
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-hero-wrapper">
                        <div class="mji-identity">
                            <div class="mji-avatar">
                                <mj-icon Name="activity" Size="md" Tone="info" [Decorative]="true" />
                            </div>
                            <div>
                                <div class="mji-title-row">
                                    <h1 class="mji-title">Issues &amp; Defect Triage</h1>
                                    <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                                        {{ AllIssues.length }} Total
                                    </mj-badge>
                                </div>
                                <p class="mji-subtitle">Incident tracking, defect triage, Kanban workflows, and resolution lifecycle.</p>
                            </div>
                        </div>
                    </mj-surface>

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
                    <mj-surface Level="bare" [Frameless]="true" Padding="none" class="mji-kpi-bar" aria-label="Issue portfolio summary">
                        <mj-stat-tile
                            Label="Active Issues"
                            [Value]="KPIs.TotalActive"
                            Tone="info"
                            IconName="activity"
                            BadgeText="Open"
                            BadgeTone="info"
                            Size="sm" />
                        <mj-stat-tile
                            Label="Critical Severity"
                            [Value]="KPIs.Critical"
                            [Tone]="KPIs.Critical > 0 ? 'error' : 'neutral'"
                            IconName="alert-triangle"
                            [BadgeText]="KPIs.Critical > 0 ? 'Escalate' : 'Clear'"
                            [BadgeTone]="KPIs.Critical > 0 ? 'error' : 'success'"
                            Size="sm" />
                        <mj-stat-tile
                            Label="In Triage"
                            [Value]="KPIs.InTriage"
                            Tone="warning"
                            IconName="chart-line"
                            BadgeText="Queue"
                            BadgeTone="warning"
                            Size="sm" />
                        <mj-stat-tile
                            Label="Resolved"
                            [Value]="KPIs.Resolved"
                            Tone="success"
                            IconName="check"
                            BadgeText="Done"
                            BadgeTone="success"
                            Size="sm" />
                        <mj-stat-tile
                            Label="Closed"
                            [Value]="KPIs.Closed"
                            Tone="neutral"
                            IconName="info"
                            BadgeText="Archived"
                            BadgeTone="neutral"
                            Size="sm" />
                    </mj-surface>
                </div>
            </mj-card>

            <!-- 2. Search & Filter Bar -->
            <mj-card Level="base" Elevation="none" Padding="sm" class="mji-filter-card">
                <div mjCardBody>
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

                            <mj-badge Tone="neutral" Variant="subtle" Size="xs" [Pill]="true">
                                {{ FilteredIssues.length }} matching
                            </mj-badge>
                        </div>
                    </div>
                </div>
            </mj-card>

            <!-- 3. Priority & Status Watchlist -->
            <mj-card Level="base" Elevation="none" Padding="md" class="mji-queue-card">
                <div mjCardHeader class="mji-card-header-row">
                    <span class="mji-card-header-title">
                        <mj-icon Name="chart-line" Size="sm" Tone="info" [Decorative]="true" />
                        Priority &amp; Status Watchlist
                    </span>
                    <mj-badge Tone="info" Variant="subtle" Size="xs" [Pill]="true">
                        {{ HighlightIssues.length }} shown
                    </mj-badge>
                </div>
                <div mjCardBody class="mji-row-list" role="list">
                    @for (item of HighlightIssues; track item.ID) {
                        <mj-row
                            Density="sm"
                            [Interactive]="true"
                            [Tone]="SeverityTone(item.Severity)"
                            (AfterSelect)="OnIssueSelect(item)">
                            <span mjRowLeading>
                                <mj-icon [Name]="SeverityIcon(item.Severity)" Size="sm" [Tone]="SeverityTone(item.Severity)" [Decorative]="true" />
                            </span>
                            <div mjRowContent class="mji-row-main">
                                <span class="mji-row-title">{{ item.IssueNumber }} — {{ item.Title }}</span>
                                <span class="mji-row-meta">{{ item.AppScope }} · {{ FormatDate(item.CreatedAt) }}</span>
                            </div>
                            <div mjRowTrailing class="mji-row-badges">
                                <mj-badge [Tone]="SeverityTone(item.Priority)" Variant="subtle" Size="xs" [Pill]="true">
                                    {{ item.Priority }}
                                </mj-badge>
                                <mj-badge [Tone]="StatusTone(item.StatusName, item.ResolvedAt)" Variant="outline" Size="xs" [Pill]="true">
                                    {{ item.StatusName }}
                                </mj-badge>
                            </div>
                        </mj-row>
                    } @empty {
                        <mj-row Density="sm" Tone="neutral">
                            <span mjRowLeading>
                                <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
                            </span>
                            <div mjRowContent class="mji-row-main">
                                <span class="mji-row-title">No matching issues in queue</span>
                                <span class="mji-row-meta">Adjust filters or report a new issue to populate the board.</span>
                            </div>
                            <div mjRowTrailing class="mji-row-badges">
                                <mj-badge Tone="neutral" Variant="subtle" Size="xs" [Pill]="true">0</mj-badge>
                            </div>
                        </mj-row>
                    }
                </div>
            </mj-card>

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

    public get HighlightIssues(): IssueCardItem[] {
        return this.FilteredIssues.slice(0, 5);
    }

    public ngOnInit(): void {
        void this.LoadData();
    }

    public SetView(mode: IssueViewMode): void {
        this.ViewMode = mode;
        this.cdr.markForCheck();
    }

    public SeverityTone(level: string | null | undefined): PrimitiveTone {
        return GetSeverityBadgeTone(level);
    }

    public StatusTone(statusName: string | null | undefined, resolvedAt?: Date | null): PrimitiveTone {
        return GetStatusBadgeTone(statusName, resolvedAt);
    }

    public SeverityIcon(severity: string | null | undefined): string {
        return GetSeverityIconName(severity);
    }

    public FormatDate(dateValue: Date | string | null | undefined): string {
        return FormatIssueDate(dateValue);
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
                    if (i.AppScope) {
                        scopes.add(i.AppScope);
                    }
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
}
