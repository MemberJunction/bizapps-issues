import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { RegisterClassEx } from '@memberjunction/global';
import { BaseFormPanel } from '@memberjunction/ng-base-forms';
import { UserInfoEngine } from '@memberjunction/core-entities';
import type { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import {
    BuildHeroStatTiles,
    FormatHeroLifecycleStatus,
    MapPriorityBadgePresentation,
    MapSeverityBadgePresentation,
    ResolveHeroHeaderMetadata,
    type HeroStatTileDefinition,
    type IssueBadgePresentation,
} from './issue-overview-presentation';

const ISSUE_HERO_CSS = `
:host {
    display: block;
    margin-bottom: var(--mj-space-4);
}

.mji-hero-card.mj-card {
    --mj-card-bg: var(--mj-bg-surface);
    --mj-card-border: var(--mj-border-default);
    --mj-card-radius: var(--mj-radius-lg);
}

.mji-hero__main-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--mj-space-4);
    width: 100%;
}

.mji-hero__identity {
    display: flex;
    align-items: center;
    gap: var(--mj-space-3);
    min-width: 0;
}

.mji-hero__avatar {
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
    transition: all var(--mj-transition-fast);
}

.mji-hero__avatar--collapsed {
    width: 30px;
    height: 30px;
    border-radius: var(--mj-radius-sm);
}

.mji-hero__copy {
    display: flex;
    flex-direction: column;
    gap: var(--mj-space-0-5);
    min-width: 0;
}

.mji-hero__title-row {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    flex-wrap: wrap;
}

.mji-hero__issue-num {
    font-family: var(--mj-font-family);
    font-size: var(--mj-text-sm);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-link);
}

.mji-hero__title {
    font-size: var(--mj-text-lg);
    font-weight: var(--mj-font-bold);
    color: var(--mj-text-primary);
    margin: 0;
    line-height: var(--mj-leading-tight);
    overflow-wrap: anywhere;
}

.mji-hero__title--collapsed {
    font-size: var(--mj-text-sm);
}

.mji-hero__meta {
    display: flex;
    align-items: center;
    gap: var(--mj-space-2);
    color: var(--mj-text-secondary);
    font-size: var(--mj-text-xs);
    flex-wrap: wrap;
    overflow-wrap: anywhere;
}

.mji-hero__collapse-btn {
    width: var(--mj-control-height-sm);
    height: var(--mj-control-height-sm);
    border-radius: var(--mj-radius-sm);
    background: var(--mj-bg-surface-sunken);
    border: 1px solid var(--mj-border-default);
    color: var(--mj-text-secondary);
    display: flex;
    align-items: center;
    justify-content: center;
    cursor: pointer;
    transition: all var(--mj-transition-fast);
    flex-shrink: 0;
}

.mji-hero__collapse-btn:hover {
    color: var(--mj-text-primary);
    border-color: var(--mj-brand-primary);
    background: var(--mj-bg-surface-hover);
}

.mji-hero__expanded {
    padding-top: var(--mj-space-3);
    border-top: 1px solid var(--mj-border-subtle);
}

.mji-hero__stats {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 8.5rem), 1fr));
    gap: var(--mj-space-3);
}

.mji-hero__stat-tile.mj-stat-tile {
    --mj-stat-tile-bg: var(--mj-bg-surface-sunken);
    --mj-stat-tile-border: var(--mj-border-subtle);
    --mj-stat-tile-padding: var(--mj-space-2) var(--mj-space-3);
    --mj-stat-tile-gap: var(--mj-space-1);
    box-shadow: var(--mj-shadow-none);
}

@media (max-width: 640px) {
    .mji-hero__main-row {
        align-items: flex-start;
        gap: var(--mj-space-2);
    }

    .mji-hero__identity {
        align-items: flex-start;
        gap: var(--mj-space-2-5);
    }

    .mji-hero__avatar:not(.mji-hero__avatar--collapsed) {
        width: 36px;
        height: 36px;
    }

    .mji-hero__title:not(.mji-hero__title--collapsed) {
        font-size: var(--mj-text-base);
    }
}
`;

@RegisterClassEx(BaseFormPanel, {
    key: 'form-panel:Issues:header',
    metadata: {
        entity: 'MJ_BizApps_Issues: Issues',
        slot: 'header',
        sortKey: 100,
        contributionKey: 'header',
    },
})
@Component({
    standalone: false,
    selector: 'mji-issue-hero-header-panel',
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <mj-surface Level="bare" [Frameless]="true" Padding="none">
            <mj-card
                class="mji-hero-card"
                Level="elevated"
                Elevation="none"
                [Padding]="IsCollapsed ? 'sm' : 'md'"
                Gap="sm">
                <header mjCardHeader class="mji-hero__main-row">
                    <div class="mji-hero__identity">
                        <div class="mji-hero__avatar" [class.mji-hero__avatar--collapsed]="IsCollapsed">
                            <mj-icon
                                Name="alert-triangle"
                                [Size]="IsCollapsed ? 'sm' : 'md'"
                                Tone="error"
                                [Decorative]="true" />
                        </div>
                        <div class="mji-hero__copy">
                            <div class="mji-hero__title-row">
                                @if (IssueNumber) {
                                    <span class="mji-hero__issue-num">{{ IssueNumber }}</span>
                                }
                                <h1 class="mji-hero__title" [class.mji-hero__title--collapsed]="IsCollapsed">
                                    {{ Title }}
                                </h1>
                                <mj-badge
                                    [Tone]="SeverityBadge.Tone"
                                    [Variant]="SeverityBadge.Variant"
                                    Size="xs"
                                    [Pill]="true">
                                    {{ Severity }}
                                </mj-badge>
                                <mj-badge
                                    [Tone]="PriorityBadge.Tone"
                                    [Variant]="PriorityBadge.Variant"
                                    Size="xs"
                                    [Pill]="true">
                                    {{ Priority }}
                                </mj-badge>
                            </div>
                            <div class="mji-hero__meta">
                                @if (ReporterInfo) {
                                    <span>Reported by <strong>{{ ReporterInfo }}</strong></span>
                                    <span>&bull;</span>
                                }
                                @if (AppScope) {
                                    <span>Scope: <strong>{{ AppScope }}</strong></span>
                                    <span>&bull;</span>
                                }
                                <span>Severity: <strong>{{ Severity }}</strong></span>
                            </div>
                        </div>
                    </div>

                    <button
                        type="button"
                        class="mji-hero__collapse-btn"
                        (click)="ToggleCollapse()"
                        [title]="IsCollapsed ? 'Expand details' : 'Collapse details'"
                        [attr.aria-label]="IsCollapsed ? 'Expand details' : 'Collapse details'"
                        [attr.aria-expanded]="!IsCollapsed">
                        <i
                            class="fa-solid"
                            [class.fa-chevron-up]="!IsCollapsed"
                            [class.fa-chevron-down]="IsCollapsed"
                            aria-hidden="true"></i>
                    </button>
                </header>

                @if (!IsCollapsed) {
                    <div mjCardBody class="mji-hero__expanded">
                        <div class="mji-hero__stats" role="region" aria-label="Issue hero metrics">
                            @for (tile of HeroStatTiles; track tile.Key) {
                                <mj-stat-tile
                                    class="mji-hero__stat-tile"
                                    Level="sunken"
                                    Elevation="none"
                                    Size="xs"
                                    [Label]="tile.Label"
                                    [Value]="tile.Value"
                                    [IconName]="tile.IconName"
                                    [IconTone]="tile.Tone"
                                    [Tone]="tile.Tone" />
                            }
                        </div>
                    </div>
                }
            </mj-card>
        </mj-surface>
    `,
    styles: [ISSUE_HERO_CSS],
})
export class IssueHeroHeaderPanel extends BaseFormPanel<mjBizAppsIssuesIssueEntity> implements OnInit {
    private cdr = inject(ChangeDetectorRef);
    public IsCollapsed = false;

    private get StorageKey(): string {
        const id = this.Record?.ID ? String(this.Record.ID).toLowerCase() : 'new';
        return `mj.issueHero.collapsed.${id}`;
    }

    public ngOnInit(): void {
        const raw = UserInfoEngine.Instance.GetSetting(this.StorageKey);
        if (raw) {
            try {
                this.IsCollapsed = JSON.parse(raw) === true;
            } catch {
                this.IsCollapsed = false;
            }
            this.cdr.markForCheck();
        }
    }

    public ToggleCollapse(): void {
        this.IsCollapsed = !this.IsCollapsed;
        UserInfoEngine.Instance.SetSettingDebounced(this.StorageKey, JSON.stringify(this.IsCollapsed));
        this.cdr.markForCheck();
    }

    public get IssueNumber(): string {
        return ResolveHeroHeaderMetadata(this.Record).IssueNumber;
    }

    public get Title(): string {
        return ResolveHeroHeaderMetadata(this.Record).Title;
    }

    public get Severity(): string {
        return ResolveHeroHeaderMetadata(this.Record).Severity;
    }

    public get Priority(): string {
        return ResolveHeroHeaderMetadata(this.Record).Priority;
    }

    public get AppScope(): string {
        return ResolveHeroHeaderMetadata(this.Record).AppScope;
    }

    public get ReporterInfo(): string {
        return ResolveHeroHeaderMetadata(this.Record).ReporterInfo;
    }

    public get StatusLabel(): string {
        return FormatHeroLifecycleStatus(this.Record);
    }

    public get SeverityBadge(): IssueBadgePresentation {
        return MapSeverityBadgePresentation(this.Severity);
    }

    public get PriorityBadge(): IssueBadgePresentation {
        return MapPriorityBadgePresentation(this.Priority);
    }

    public get HeroStatTiles(): readonly HeroStatTileDefinition[] {
        return BuildHeroStatTiles(this.Record);
    }
}
