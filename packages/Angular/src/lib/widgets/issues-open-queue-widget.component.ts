import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
} from '@angular/core';
import { CompositeKey, LogError, RunView } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import type { JsonObject, WidgetHostProps } from '@memberjunction/interactive-component-types';
import {
  BaseDashboardPart,
  type DashboardPanel,
  type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import {
  MJBadgeComponent,
  MJCardComponent,
  MJIconComponent,
  MJMetricComponent,
  MJRowComponent,
  MJRowContentDirective,
  MJRowLeadingDirective,
  MJRowTrailingDirective,
  MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import {
  DEFAULT_ISSUES_WIDGET_MAX_ITEMS,
  DispatchWidgetOpenIssue,
  EMPTY_ISSUES_WIDGET_SUMMARY,
  ISSUES_OPEN_QUEUE_DISCOVERY_METADATA,
  ISSUES_OPEN_QUEUE_WIDGET_CLASS,
  ISSUES_WIDGET_SHARED_CSS,
  LoadOpenQueueWidgetData,
  LoadScopedIssuesWidgetData,
  OPEN_QUEUE_LOG_OPERATION,
  ResolveWidgetMaxItems,
  type IssuePriorityCounts,
  type IssueWidgetSummaryItem,
} from './issues-widget-helpers';

/**
 * Standalone compiled Angular dashboard widget surfacing open issue queue priority
 * counts and top open issues for Home, Dashboard, and Desktop Widget hosts.
 */
@RegisterClass(BaseDashboardPart, ISSUES_OPEN_QUEUE_WIDGET_CLASS)
@Component({
  standalone: true,
  selector: 'mj-issues-open-queue-widget',
  imports: [
    CommonModule,
    MJSurfaceComponent,
    MJCardComponent,
    MJMetricComponent,
    MJBadgeComponent,
    MJRowComponent,
    MJRowLeadingDirective,
    MJRowContentDirective,
    MJRowTrailingDirective,
    MJIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mj-surface
      class="mji-widget-shell"
      Level="bare"
      [Frameless]="true"
      Padding="none"
      aria-label="Open issue queue">
      <div class="mji-widget-metrics">
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="Open Queue"
            [Value]="Counts.Total"
            Tone="info"
            Size="sm"
            Density="sm" />
        </mj-card>
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="Critical"
            [Value]="Counts.Critical"
            [Tone]="Counts.Critical > 0 ? 'error' : 'neutral'"
            Size="sm"
            Density="sm" />
        </mj-card>
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="High"
            [Value]="Counts.High"
            [Tone]="Counts.High > 0 ? 'warning' : 'neutral'"
            Size="sm"
            Density="sm" />
        </mj-card>
      </div>

      @if (ErrorMessage) {
        <mj-card Level="sunken" Padding="sm" Gap="none" Tone="error">
          <mj-row Density="sm">
            <span mjRowLeading aria-hidden="true">
              <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
            </span>
            <span mjRowContent class="mji-widget-state-text">{{ ErrorMessage }}</span>
          </mj-row>
        </mj-card>
      } @else if (TopRows.length > 0) {
        <mj-card class="mji-widget-rows" Level="base" Padding="xs" Gap="xs">
          @for (item of TopRows; track item.ID) {
            <mj-row
              Density="sm"
              [Interactive]="true"
              (AfterSelect)="OnOpenIssue(item)">
              <span mjRowLeading aria-hidden="true">
                <mj-icon
                  [Name]="item.PriorityTone === 'error' || item.PriorityTone === 'warning' ? 'alert-triangle' : 'activity'"
                  Size="sm"
                  [Tone]="item.PriorityTone"
                  [Decorative]="true" />
              </span>
              <span mjRowContent class="mji-widget-row-body">
                <span class="mji-widget-row-title">{{ item.Title }}</span>
                <span class="mji-widget-row-meta">{{ item.IssueNumber }} &middot; {{ item.AppScope }}</span>
              </span>
              <span mjRowTrailing class="mji-widget-row-trailing">
                <mj-badge [Tone]="item.PriorityTone" Variant="subtle" Size="xs" Pill>{{ item.Priority }}</mj-badge>
                <mj-badge [Tone]="item.StatusTone" Variant="outline" Size="xs" Pill>{{ item.StatusName }}</mj-badge>
              </span>
            </mj-row>
          }
        </mj-card>
      } @else {
        <mj-card Level="sunken" Padding="md" Gap="none">
          <mj-row Density="sm">
            <span mjRowLeading aria-hidden="true">
              <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
            </span>
            <span mjRowContent class="mji-widget-state-text">No open issues in queue.</span>
          </mj-row>
        </mj-card>
      }
    </mj-surface>
  `,
  styles: [ISSUES_WIDGET_SHARED_CSS],
})
export class IssuesOpenQueueWidgetComponent extends BaseDashboardPart {
  public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
    ISSUES_OPEN_QUEUE_DISCOVERY_METADATA;

  private _widgetHostProps: WidgetHostProps | null = null;
  private hasInitialized = false;
  private loadScheduled = false;

  @Input()
  public set WidgetHostProps(value: WidgetHostProps | null) {
    this._widgetHostProps = value;
    if (this.hasInitialized) {
      this.scheduleLoad();
    }
  }
  public get WidgetHostProps(): WidgetHostProps | null {
    return this._widgetHostProps;
  }

  @Input() public UserStateScope: string | null = null;
  @Input() public MaxItems: number = DEFAULT_ISSUES_WIDGET_MAX_ITEMS;
  @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

  public Counts: IssuePriorityCounts = { ...EMPTY_ISSUES_WIDGET_SUMMARY.Counts };
  public TopRows: IssueWidgetSummaryItem[] = [];

  private readonly navigationService = inject(NavigationService, { optional: true });

  constructor(cdr: ChangeDetectorRef) {
    super(cdr);
  }

  public get EffectiveMaxItems(): number {
    return ResolveWidgetMaxItems(this._widgetHostProps, this.Panel?.config, this.MaxItems);
  }

  protected override initialize(): void {
    this.hasInitialized = true;
    this.scheduleLoad();
  }

  protected override onPanelChanged(
    newPanel: DashboardPanel | null,
    _oldPanel: DashboardPanel | null,
  ): void {
    if (newPanel && this.hasInitialized) {
      this.scheduleLoad();
    }
  }

  private scheduleLoad(): void {
    if (this.loadScheduled) {
      return;
    }
    this.loadScheduled = true;
    queueMicrotask(() => {
      this.loadScheduled = false;
      void this.loadContent();
    });
  }

  // case-violation-ok-legacy-back-compat: Legacy public API (>14d) — preserved for backwards compatibility
  public async loadContent(): Promise<void> {
    this.ErrorMessage = null;
    const provider = this.ProviderToUse;
    this.IsLoading = true;
    this.cdr.markForCheck();

    try {
      const result = await LoadScopedIssuesWidgetData(
        {
          Provider: provider,
          RunViewRunner: provider ? RunView.FromMetadataProvider(provider) : undefined,
          HostContext: this._widgetHostProps?.hostContext ?? null,
          MaxItems: this.EffectiveMaxItems,
          LogError: (message: string) => LogError(message),
        },
        OPEN_QUEUE_LOG_OPERATION,
        LoadOpenQueueWidgetData,
      );

      this.ErrorMessage = result.ErrorMessage;
      this.Counts = { ...result.Summary.Counts };
      this.TopRows = [...result.Summary.TopRows];
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load open issue queue.';
      LogError(`${OPEN_QUEUE_LOG_OPERATION}: ${msg}`);
      this.ErrorMessage = msg;
      this.Counts = { ...EMPTY_ISSUES_WIDGET_SUMMARY.Counts };
      this.TopRows = [];
    } finally {
      this.IsLoading = false;
      this.cdr.markForCheck();
    }
  }

  public OnOpenIssue(item: IssueWidgetSummaryItem): void {
    DispatchWidgetOpenIssue(item.ID, {
      HasPanelNavigationListener: Boolean(this.Panel && this.NavigationRequested.observers.length > 0),
      RequestPanelOpenEntityRecord: (entityName: string, recordId: string) =>
        this.RequestOpenEntityRecord(entityName, recordId, 'view'),
      WidgetHostProps: this._widgetHostProps,
      OpenViaNavigationService: this.navigationService
        ? (entityName: string, key: CompositeKey) =>
            this.navigationService?.OpenEntityRecord(entityName, key)
        : undefined,
    });
  }
}
