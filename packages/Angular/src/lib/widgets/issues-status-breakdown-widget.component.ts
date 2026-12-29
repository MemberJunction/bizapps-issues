import { CommonModule } from '@angular/common';
import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  EventEmitter,
  Input,
  Output,
} from '@angular/core';
import { LogError, RunView } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import type { JsonObject, WidgetHostProps } from '@memberjunction/interactive-component-types';
import {
  BaseDashboardPart,
  type DashboardPanel,
  type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import {
  MJBadgeComponent,
  MJCardComponent,
  MJIconComponent,
  MJMetricComponent,
  MJRowComponent,
  MJRowContentDirective,
  MJRowLeadingDirective,
  MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import { ISSUES_WIDGET_SHARED_CSS } from './issues-widget-helpers';
import {
  EMPTY_STATUS_BREAKDOWN_SUMMARY,
  ISSUES_EXTENDED_WIDGET_CSS,
  ISSUES_STATUS_BREAKDOWN_DISCOVERY_METADATA,
  ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS,
  LoadScopedStatusBreakdownWidgetData,
  STATUS_BREAKDOWN_LOG_OPERATION,
  type IssueStatusBreakdownCounts,
  type IssueStatusBreakdownSegment,
} from './issues-extended-widget-helpers';

/**
 * Standalone compiled Angular dashboard widget surfacing issue distribution across
 * workflow statuses alongside active, resolved, and closed totals.
 */
@RegisterClass(BaseDashboardPart, ISSUES_STATUS_BREAKDOWN_WIDGET_CLASS)
@Component({
  standalone: true,
  selector: 'mj-issues-status-breakdown-widget',
  imports: [
    CommonModule,
    MJSurfaceComponent,
    MJCardComponent,
    MJMetricComponent,
    MJBadgeComponent,
    MJRowComponent,
    MJRowLeadingDirective,
    MJRowContentDirective,
    MJIconComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <mj-surface
      class="mji-widget-shell"
      Level="bare"
      [Frameless]="true"
      Padding="none"
      aria-label="Issue status breakdown">
      <div class="mji-widget-metrics">
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="Active"
            [Value]="Counts.Active"
            Tone="info"
            Size="sm"
            Density="sm" />
        </mj-card>
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="Resolved"
            [Value]="Counts.Resolved"
            Tone="success"
            Size="sm"
            Density="sm" />
        </mj-card>
        <mj-card class="mji-widget-metric-card" Level="elevated" Elevation="sm" Padding="sm" Gap="none">
          <mj-metric
            Label="Closed"
            [Value]="Counts.Closed"
            Tone="neutral"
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
      } @else if (Segments.length > 0) {
        <mj-card class="mji-widget-rows" Level="base" Padding="sm" Gap="sm">
          <div class="mji-breakdown-list">
            @for (segment of Segments; track segment.Key) {
              <div class="mji-breakdown-row">
                <div class="mji-breakdown-top">
                  <mj-badge [Tone]="segment.Tone" Variant="subtle" Size="xs" Pill>{{ segment.Label }}</mj-badge>
                  <span class="mji-breakdown-stats">{{ segment.Count }} ({{ segment.Percent }}%)</span>
                </div>
                <div class="mji-breakdown-track" aria-hidden="true">
                  <div
                    class="mji-breakdown-fill"
                    [ngClass]="'mji-breakdown-fill--' + segment.Tone"
                    [style.width.%]="segment.Percent">
                  </div>
                </div>
              </div>
            }
          </div>
        </mj-card>
      } @else {
        <mj-card Level="sunken" Padding="md" Gap="none">
          <mj-row Density="sm">
            <span mjRowLeading aria-hidden="true">
              <mj-icon Name="info" Size="sm" Tone="neutral" [Decorative]="true" />
            </span>
            <span mjRowContent class="mji-widget-state-text">No tracked issues found.</span>
          </mj-row>
        </mj-card>
      }
    </mj-surface>
  `,
  styles: [ISSUES_WIDGET_SHARED_CSS, ISSUES_EXTENDED_WIDGET_CSS],
})
export class IssuesStatusBreakdownWidgetComponent extends BaseDashboardPart {
  public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
    ISSUES_STATUS_BREAKDOWN_DISCOVERY_METADATA;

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
  @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

  public Counts: IssueStatusBreakdownCounts = { ...EMPTY_STATUS_BREAKDOWN_SUMMARY.Counts };
  public Segments: IssueStatusBreakdownSegment[] = [];

  constructor(cdr: ChangeDetectorRef) {
    super(cdr);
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
      const result = await LoadScopedStatusBreakdownWidgetData({
        Provider: provider,
        RunViewRunner: provider ? RunView.FromMetadataProvider(provider) : undefined,
        HostContext: this._widgetHostProps?.hostContext ?? null,
        LogError: (message: string) => LogError(message),
      });

      this.ErrorMessage = result.ErrorMessage;
      this.Counts = { ...result.Summary.Counts };
      this.Segments = [...result.Summary.Segments];
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load issue status breakdown.';
      LogError(`${STATUS_BREAKDOWN_LOG_OPERATION}: ${msg}`);
      this.ErrorMessage = msg;
      this.Counts = { ...EMPTY_STATUS_BREAKDOWN_SUMMARY.Counts };
      this.Segments = [];
    } finally {
      this.IsLoading = false;
      this.cdr.markForCheck();
    }
  }
}
