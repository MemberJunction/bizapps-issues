import {
    ChangeDetectionStrategy,
    ChangeDetectorRef,
    Component,
    Input,
    OnChanges,
    OnInit,
    SimpleChanges,
    inject,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RunView } from '@memberjunction/core';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardFooterDirective,
    MJCardHeaderDirective,
    MJIconComponent,
    MJMetricComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { BaseFormComponent } from '@memberjunction/ng-base-forms';
import type { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import { ISSUE_COMMENT_FIELDS, type IssueCommentSimpleRow } from '../../shared/issue-query-types';
import {
    BuildOverviewCards,
    BuildOverviewSummaryRows,
    ComputeOverviewLifecycleState,
    FormatIssueShortDate,
    FormatIssueShortId,
    FormatOverviewStatusState,
    type OverviewCardDefinition,
    type OverviewCardKey,
    type OverviewLifecycleState,
    type OverviewSummaryRowDefinition,
} from '../../custom/form-panels/issue-overview-presentation';

/**
 * Escape a value for inlining into an ExtraFilter string literal (NUL-strip + quote doubling).
 * Local mirror of @memberjunction/global's EscapeSQLString, which this repo's MJ floor
 * (6.1.0-edge.4) predates; swap for the import when the floor is raised.
 */
function escapeFilterValue(value: string): string {
    return value.replace(/\0/g, '').replace(/'/g, "''");
}

interface IssueCommentSummary {
    ID: string;
    Comment: string;
    CreatedAt: Date;
    User: string;
}

const ISSUE_OVERVIEW_CSS = `
:host {
    display: block;
    width: 100%;
}

.mji-overview-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: stretch;
    gap: var(--mj-space-4);
    width: 100%;
}

.mji-overview-card.mj-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
    min-width: 0;
    overflow: hidden;
}

.mji-card-title-group {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2-5);
    min-width: 0;
}

.mji-card-titles {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-0-5);
    min-width: 0;
}

.mji-card-title {
    margin: 0;
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    line-height: var(--mj-leading-tight);
}

.mji-card-subtitle {
    margin: 0;
    font-size: var(--mj-text-xs);
    color: var(--mj-text-secondary);
    line-height: var(--mj-leading-tight);
}

.mji-chart-bars {
    height: 110px;
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--mj-space-2);
    padding: var(--mj-space-2-5) 0 var(--mj-space-1) 0;
}

.mji-bar-col {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--mj-space-1-5);
    height: 100%;
    justify-content: flex-end;
}

.mji-bar-fill {
    width: 100%;
    max-width: 28px;
    min-height: 4px;
    border-radius: var(--mj-radius-sm) var(--mj-radius-sm) 0 0;
    background: var(--mj-brand-primary);
    transition: all var(--mj-transition-fast);
}

.mji-bar-fill--peak {
    background: var(--mj-status-success-text);
}

.mji-bar-lbl {
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-muted);
    line-height: 1.3;
    flex-shrink: 0;
    text-align: center;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
}

.mji-summary-rows {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-2);
}

.mji-summary-row.mj-row {
    --mj-row-bg: var(--mj-bg-surface-sunken);
    --mj-row-border: var(--mj-border-subtle);
    --mj-row-padding-block: var(--mj-space-2);
    --mj-row-padding-inline: var(--mj-space-3);
}

.mji-row-primary {
    font-size: var(--mj-text-xs);
    font-weight: var(--mj-font-semibold);
    color: var(--mj-text-primary);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.mji-row-secondary {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
}

.mji-timeline {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-1-5);
    max-height: 210px;
    overflow-y: auto;
    scrollbar-width: thin;
    padding-right: var(--mj-space-1);
}

.mji-timeline-row.mj-row {
    --mj-row-bg: var(--mj-bg-surface-sunken);
    --mj-row-border: var(--mj-border-subtle);
    --mj-row-padding-block: var(--mj-space-1-5);
    --mj-row-padding-inline: var(--mj-space-2-5);
}

.mji-empty-state {
    font-size: var(--mj-text-xs);
    color: var(--mj-text-muted);
    padding: var(--mj-space-4);
    text-align: center;
    font-style: italic;
}

.mji-card-footer-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--mj-space-2);
    width: 100%;
    min-width: 0;
}

.mji-card-footer-metrics mj-metric,
.mji-card-footer-metrics .mj-metric {
    min-width: 0;
    max-width: 100%;
    overflow-wrap: anywhere;
    word-break: break-word;
}

@media (max-width: 640px) {
    .mji-overview-grid {
        grid-template-columns: 1fr;
    }

    .mji-overview-card [mjCardHeader],
    .mji-overview-card .mj-card-header {
        flex-wrap: wrap;
        align-items: flex-start;
        gap: var(--mj-space-2);
    }

    .mji-bar-lbl {
        font-size: 10px;
    }

    .mji-card-footer-metrics {
        grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr));
        gap: var(--mj-space-3);
    }
}
`;

@Component({
    standalone: true,
    selector: 'mji-issue-overview',
    imports: [
        CommonModule,
        MJSurfaceComponent,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJCardFooterDirective,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJBadgeComponent,
        MJMetricComponent,
        MJIconComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface Level="bare" [Frameless]="true" Padding="none">
            <div class="mji-overview-grid">
                @for (card of OverviewCards; track card.Key) {
                    <mj-card
                        class="mji-overview-card"
                        Level="elevated"
                        Elevation="none"
                        Padding="md"
                        Gap="md">
                        <header mjCardHeader>
                            <div class="mji-card-title-group">
                                <mj-icon [Name]="card.IconName" Size="sm" Tone="info" [Decorative]="true" />
                                <div class="mji-card-titles">
                                    <h3 class="mji-card-title">{{ card.Title }}</h3>
                                    <p class="mji-card-subtitle">{{ card.Subtitle }}</p>
                                </div>
                            </div>
                            <mj-badge [Tone]="card.BadgeTone" Variant="subtle" Size="xs" [Pill]="true">
                                {{ card.BadgeText }}
                            </mj-badge>
                        </header>

                        <div mjCardBody>
                            @switch (card.Key) {
                                @case ('sla') {
                                    <div class="mji-chart-bars" role="img" [attr.aria-label]="'Lifecycle stage: ' + LifecycleState.LifecycleStageLabel">
                                        @for (bar of LifecycleState.Bars; track bar.Key) {
                                            <div class="mji-bar-col">
                                                <div
                                                    class="mji-bar-fill"
                                                    [class.mji-bar-fill--peak]="bar.IsPeak"
                                                    [style.height.%]="bar.HeightPercent">
                                                </div>
                                                <span class="mji-bar-lbl">{{ bar.Label }}</span>
                                            </div>
                                        }
                                    </div>
                                }
                                @case ('impact') {
                                    <div class="mji-summary-rows">
                                        @for (row of RowsForCard('impact'); track row.Key) {
                                            <mj-row class="mji-summary-row" Density="sm" [Interactive]="false">
                                                <mj-icon
                                                    mjRowLeading
                                                    [Name]="row.IconName"
                                                    Size="sm"
                                                    [Tone]="row.IconTone"
                                                    [Decorative]="true" />
                                                <div mjRowContent>
                                                    <span class="mji-row-primary">{{ row.Title }}</span>
                                                    <span class="mji-row-secondary">{{ row.Subtitle }}</span>
                                                </div>
                                                <mj-badge
                                                    mjRowTrailing
                                                    [Tone]="row.BadgeTone"
                                                    Variant="subtle"
                                                    Size="xs"
                                                    [Pill]="true">
                                                    {{ row.BadgeText }}
                                                </mj-badge>
                                            </mj-row>
                                        }
                                    </div>
                                }
                                @case ('discussion') {
                                    <div class="mji-timeline">
                                        @if (Comments.length > 0) {
                                            @for (c of Comments; track c.ID) {
                                                <mj-row class="mji-timeline-row" Density="sm" [Interactive]="false">
                                                    <mj-icon
                                                        mjRowLeading
                                                        Name="user"
                                                        Size="xs"
                                                        Tone="info"
                                                        [Decorative]="true" />
                                                    <div mjRowContent>
                                                        <span class="mji-row-primary">{{ c.User }}</span>
                                                        <span class="mji-row-secondary">{{ c.Comment }}</span>
                                                    </div>
                                                </mj-row>
                                            }
                                        } @else {
                                            <div class="mji-empty-state">No comments posted on this issue yet.</div>
                                        }
                                    </div>
                                }
                                @case ('context') {
                                    <div class="mji-summary-rows">
                                        @for (row of RowsForCard('context'); track row.Key) {
                                            <mj-row class="mji-summary-row" Density="sm" [Interactive]="false">
                                                <mj-icon
                                                    mjRowLeading
                                                    [Name]="row.IconName"
                                                    Size="sm"
                                                    [Tone]="row.IconTone"
                                                    [Decorative]="true" />
                                                <div mjRowContent>
                                                    <span class="mji-row-primary">{{ row.Title }}</span>
                                                    <span class="mji-row-secondary">{{ row.Subtitle }}</span>
                                                </div>
                                                <mj-badge
                                                    mjRowTrailing
                                                    [Tone]="row.BadgeTone"
                                                    Variant="subtle"
                                                    Size="xs"
                                                    [Pill]="true">
                                                    {{ row.BadgeText }}
                                                </mj-badge>
                                            </mj-row>
                                        }
                                    </div>
                                }
                            }
                        </div>

                        <footer mjCardFooter>
                            <div class="mji-card-footer-metrics">
                                @for (metric of card.FooterMetrics; track metric.Key) {
                                    <mj-metric
                                        [Label]="metric.Label"
                                        [Value]="metric.Value"
                                        [Tone]="metric.Tone"
                                        Size="xs"
                                        Density="xs" />
                                }
                            </div>
                        </footer>
                    </mj-card>
                }
            </div>
        </mj-surface>
    `,
    styles: [ISSUE_OVERVIEW_CSS],
})
export class IssueOverviewComponent implements OnInit, OnChanges {
    @Input() public Record: mjBizAppsIssuesIssueEntity | null = null;
    @Input() public FormComponent: BaseFormComponent | null = null;

    private cdr = inject(ChangeDetectorRef);

    public Comments: IssueCommentSummary[] = [];
    public IsLoading = false;

    public get LifecycleState(): OverviewLifecycleState {
        return ComputeOverviewLifecycleState(this.Record, this.Comments.length);
    }

    public get OverviewCards(): readonly OverviewCardDefinition[] {
        return BuildOverviewCards(this.Record, this.Comments.length);
    }

    public get IsResolved(): boolean {
        return this.LifecycleState.IsResolved;
    }

    public get IsFixStaged(): boolean {
        return this.LifecycleState.IsFixStaged;
    }

    public get IsRootCaused(): boolean {
        return this.LifecycleState.IsRootCaused;
    }

    public get IsTriaged(): boolean {
        return this.LifecycleState.IsTriaged;
    }

    public get LifecycleStageLabel(): string {
        return this.LifecycleState.LifecycleStageLabel;
    }

    public get ShortId(): string {
        return FormatIssueShortId(this.Record?.ID);
    }

    public get AppScopeLabel(): string {
        return this.Record?.AppScope || 'Global Scope';
    }

    public get ResolvedDateLabel(): string {
        return FormatIssueShortDate(this.Record?.ResolvedAt, 'In Progress');
    }

    public get StatusStateLabel(): string {
        return FormatOverviewStatusState(this.Record);
    }

    public get CreatedDateLabel(): string {
        return FormatIssueShortDate(this.Record?.__mj_CreatedAt, '—');
    }

    public RowsForCard(cardKey: Extract<OverviewCardKey, 'impact' | 'context'>): readonly OverviewSummaryRowDefinition[] {
        return BuildOverviewSummaryRows(this.Record).filter((row) => row.CardKey === cardKey);
    }

    public ngOnInit(): void {
        this.LoadComments();
    }

    public ngOnChanges(changes: SimpleChanges): void {
        if (changes['Record'] && !changes['Record'].firstChange) {
            this.LoadComments();
        }
    }

    public async LoadComments(): Promise<void> {
        if (!this.Record?.ID) return;
        this.IsLoading = true;

        try {
            const rv = new RunView();
            const res = await rv.RunView<IssueCommentSimpleRow>({
                EntityName: 'MJ_BizApps_Issues: Issue Comments',
                ExtraFilter: `IssueID = '${escapeFilterValue(this.Record.ID)}'`,
                OrderBy: '__mj_CreatedAt DESC',
                MaxRows: 10,
                Fields: [...ISSUE_COMMENT_FIELDS],
                ResultType: 'simple',
            });

            if (res?.Success && res.Results) {
                this.Comments = res.Results.map((c) => ({
                    ID: c.ID || '',
                    Comment: c.Body || 'Comment posted',
                    CreatedAt: new Date(c.__mj_CreatedAt ?? Date.now()),
                    User: c.AuthorPerson || c.AuthorEmail || 'Team Member',
                }));
            }
        } catch (e) {
            console.warn('[IssueOverview] Error loading comments:', e);
        } finally {
            this.IsLoading = false;
            this.cdr.markForCheck();
        }
    }
}
