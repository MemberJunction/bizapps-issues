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
  ISSUES_WIDGET_SHARED_CSS,
  ResolveWidgetMaxItems,
} from './issues-widget-helpers';
import {
  EMPTY_SLA_HEALTH_SUMMARY,
  ISSUES_SLA_HEALTH_DISCOVERY_METADATA,
  ISSUES_SLA_HEALTH_WIDGET_CLASS,
  LoadScopedSlaHealthWidgetData,
  SLA_HEALTH_LOG_OPERATION,
  type IssueSlaHealthCounts,
  type IssueSlaHealthItem,
} from './issues-extended-widget-helpers';

/**
 * Standalone compiled Angular dashboard widget surfacing SLA attainment, breached
 * and due-soon response/resolution targets, and untriaged issue backlog.
 */
@RegisterClass(BaseDashboardPart, ISSUES_SLA_HEALTH_WIDGET_CLASS)
@Component({
  standalone: true,
  selector: 'mj-issues-sla-health-widget',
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
      aria-label="SLA and triage health">
      <div class="mji-widget-metrics">
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="At Risk"
            [Value]="Counts.AtRisk"
            [Tone]="Counts.Breached > 0 ? 'error' : Counts.DueSoon > 0 ? 'warning' : 'success'"
            Size="sm"
            Density="sm" />
        </mj-card>
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="Untriaged"
            [Value]="Counts.Untriaged"
            [Tone]="Counts.Untriaged > 0 ? 'warning' : 'neutral'"
            Size="sm"
            Density="sm" />
        </mj-card>
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="On Track"
            [Value]="Counts.OnTrackPercent !== null ? Counts.OnTrackPercent + '%' : '—'"
            [Tone]="Counts.OnTrackPercent === null ? 'neutral' : Counts.OnTrackPercent >= 90 ? 'success' : Counts.OnTrackPercent >= 70 ? 'warning' : 'error'"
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
                  [Name]="item.SlaState === 'breached' || item.SlaState === 'due-soon' ? 'alert-triangle' : 'activity'"
                  Size="sm"
                  [Tone]="item.SlaTone"
                  [Decorative]="true" />
              </span>
              <span mjRowContent class="mji-widget-row-body">
                <span class="mji-widget-row-title">{{ item.Title }}</span>
                <span class="mji-widget-row-meta">{{ item.IssueNumber }} &middot; {{ item.AppScope }}</span>
              </span>
              <span mjRowTrailing class="mji-widget-row-trailing">
                <mj-badge [Tone]="item.SlaTone" Variant="subtle" Size="xs" Pill>{{ item.SlaLabel }}</mj-badge>
                <mj-badge [Tone]="item.PriorityTone" Variant="outline" Size="xs" Pill>{{ item.Priority }}</mj-badge>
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
            <span mjRowContent class="mji-widget-state-text">All SLA targets are clear.</span>
          </mj-row>
        </mj-card>
      }
    </mj-surface>
  `,
  styles: [ISSUES_WIDGET_SHARED_CSS],
})
export class IssuesSlaHealthWidgetComponent extends BaseDashboardPart {
  public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
    ISSUES_SLA_HEALTH_DISCOVERY_METADATA;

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

  public Counts: IssueSlaHealthCounts = { ...EMPTY_SLA_HEALTH_SUMMARY.Counts };
  public TopRows: IssueSlaHealthItem[] = [];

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

  public async loadContent(): Promise<void> {
    this.ErrorMessage = null;
    const provider = this.ProviderToUse;
    this.IsLoading = true;
    this.cdr.markForCheck();

    try {
      const result = await LoadScopedSlaHealthWidgetData({
        Provider: provider,
        RunViewRunner: provider ? RunView.FromMetadataProvider(provider) : undefined,
        HostContext: this._widgetHostProps?.hostContext ?? null,
        MaxItems: this.EffectiveMaxItems,
        LogError: (message: string) => LogError(message),
      });

      this.ErrorMessage = result.ErrorMessage;
      this.Counts = { ...result.Summary.Counts };
      this.TopRows = [...result.Summary.TopRows];
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load SLA health.';
      LogError(`${SLA_HEALTH_LOG_OPERATION}: ${msg}`);
      this.ErrorMessage = msg;
      this.Counts = { ...EMPTY_SLA_HEALTH_SUMMARY.Counts };
      this.TopRows = [];
    } finally {
      this.IsLoading = false;
      this.cdr.markForCheck();
    }
  }

  public OnOpenIssue(item: IssueSlaHealthItem): void {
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
