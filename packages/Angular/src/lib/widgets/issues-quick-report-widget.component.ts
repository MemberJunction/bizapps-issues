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
import { CompositeKey, LogError, Metadata } from '@memberjunction/core';
import { RegisterClass } from '@memberjunction/global';
import type { JsonObject, WidgetHostProps } from '@memberjunction/interactive-component-types';
import {
  BaseDashboardPart,
  type DashboardPanel,
  type WidgetDiscoveryMetadata,
} from '@memberjunction/ng-dashboard-viewer';
import { NavigationService } from '@memberjunction/ng-shared';
import {
  MJCardComponent,
  MJIconComponent,
  MJRowComponent,
  MJRowContentDirective,
  MJRowLeadingDirective,
  MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import type {
  mjBizAppsIssuesIssueEntity,
  mjBizAppsIssuesIssueTypeEntity,
} from '@mj-biz-apps/issues-entities';
import {
  DispatchWidgetOpenIssue,
  ISSUES_WIDGET_SHARED_CSS,
  type IssueSeverity,
} from './issues-widget-helpers';
import {
  ISSUES_EXTENDED_WIDGET_CSS,
  ISSUES_QUICK_REPORT_DISCOVERY_METADATA,
  ISSUES_QUICK_REPORT_WIDGET_CLASS,
  LoadQuickReportOptions,
  QUICK_REPORT_LOG_OPERATION,
  ResolveWidgetAppScope,
  SubmitQuickReportIssue,
  ValidateQuickReportDraft,
} from './issues-extended-widget-helpers';

/**
 * Standalone compiled Angular dashboard widget enabling inline issue submission
 * directly from Home, Dashboard, Tray, and Companion surfaces.
 */
@RegisterClass(BaseDashboardPart, ISSUES_QUICK_REPORT_WIDGET_CLASS)
@Component({
  standalone: true,
  selector: 'mj-issues-quick-report-widget',
  imports: [
    CommonModule,
    MJSurfaceComponent,
    MJCardComponent,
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
      aria-label="Quick report issue">
      @if (CreatedIssueID) {
        <mj-card Level="sunken" Padding="md" Gap="sm" Tone="success">
          <mj-row Density="sm" [Interactive]="true" (AfterSelect)="OnOpenCreatedIssue()">
            <span mjRowLeading aria-hidden="true">
              <mj-icon Name="check" Size="sm" Tone="success" [Decorative]="true" />
            </span>
            <span mjRowContent class="mji-widget-row-body">
              <span class="mji-widget-row-title">{{ CreatedIssueTitle || 'Issue submitted' }}</span>
              <span class="mji-widget-row-meta">{{ CreatedIssueNumber || 'ISSUE' }} &middot; Click to open</span>
            </span>
          </mj-row>
          <div class="mji-widget-actions">
            <button type="button" class="mji-widget-btn" (click)="ResetForm()">
              Report another
            </button>
          </div>
        </mj-card>
      } @else {
        <mj-card Level="base" Padding="sm" Gap="sm">
          @if (ErrorMessage) {
            <mj-card Level="sunken" Padding="xs" Gap="none" Tone="error">
              <mj-row Density="sm">
                <span mjRowLeading aria-hidden="true">
                  <mj-icon Name="alert-triangle" Size="sm" Tone="error" [Decorative]="true" />
                </span>
                <span mjRowContent class="mji-widget-state-text">{{ ErrorMessage }}</span>
              </mj-row>
            </mj-card>
          }

          <form class="mji-widget-form" (submit)="OnSubmit($event)">
            <div class="mji-widget-field-row">
              <label class="mji-widget-field">
                <span class="mji-widget-label">Type</span>
                <select
                  class="mji-widget-select"
                  [value]="SelectedTypeID || ''"
                  (change)="OnTypeChange($event)">
                  @for (issueType of IssueTypes; track issueType.ID) {
                    <option [value]="issueType.ID">{{ issueType.Name }}</option>
                  }
                </select>
              </label>

              <label class="mji-widget-field">
                <span class="mji-widget-label">Severity</span>
                <select
                  class="mji-widget-select"
                  [value]="Severity"
                  (change)="OnSeverityChange($event)">
                  @for (sev of SeverityOptions; track sev) {
                    <option [value]="sev">{{ sev }}</option>
                  }
                </select>
              </label>
            </div>

            <label class="mji-widget-field">
              <span class="mji-widget-label">Title</span>
              <input
                class="mji-widget-input"
                type="text"
                maxlength="500"
                placeholder="Short summary of the issue"
                [value]="Title"
                (input)="OnTitleInput($event)" />
            </label>

            <label class="mji-widget-field">
              <span class="mji-widget-label">Description</span>
              <textarea
                class="mji-widget-textarea"
                rows="3"
                placeholder="Steps to reproduce, expected vs. actual..."
                [value]="Description"
                (input)="OnDescriptionInput($event)"></textarea>
            </label>

            <div class="mji-widget-actions">
              <button
                type="submit"
                class="mji-widget-btn mji-widget-btn--primary"
                [disabled]="!CanSubmit">
                @if (IsSubmitting) { Submitting... } @else { Submit Issue }
              </button>
            </div>
          </form>
        </mj-card>
      }
    </mj-surface>
  `,
  styles: [ISSUES_WIDGET_SHARED_CSS, ISSUES_EXTENDED_WIDGET_CSS],
})
export class IssuesQuickReportWidgetComponent extends BaseDashboardPart {
  public static readonly WidgetDiscoveryMetadata: WidgetDiscoveryMetadata =
    ISSUES_QUICK_REPORT_DISCOVERY_METADATA;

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
  @Input() public AppScope: string | null = null;
  @Output() public UserSettingsChanged = new EventEmitter<JsonObject>();

  public readonly SeverityOptions: readonly IssueSeverity[] = ['Low', 'Medium', 'High', 'Critical'];

  public IssueTypes: mjBizAppsIssuesIssueTypeEntity[] = [];
  public SelectedTypeID: string | null = null;
  public DefaultStatusID: string | null = null;
  public Title = '';
  public Description = '';
  public Severity: IssueSeverity = 'Medium';
  public IsSubmitting = false;

  public CreatedIssueID: string | null = null;
  public CreatedIssueNumber: string | null = null;
  public CreatedIssueTitle: string | null = null;

  private readonly navigationService = inject(NavigationService, { optional: true });

  constructor(cdr: ChangeDetectorRef) {
    super(cdr);
  }

  public get EffectiveAppScope(): string | null {
    return ResolveWidgetAppScope(this._widgetHostProps, this.Panel?.config, this.AppScope);
  }

  public get CanSubmit(): boolean {
    if (this.IsSubmitting) {
      return false;
    }
    return ValidateQuickReportDraft({
      Title: this.Title,
      Description: this.Description,
      IssueTypeID: this.SelectedTypeID,
      DefaultStatusID: this.DefaultStatusID,
      Severity: this.Severity,
      AppScope: this.EffectiveAppScope,
    }).Valid;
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
    this.IsLoading = true;
    this.cdr.markForCheck();

    try {
      const options = await LoadQuickReportOptions(
        this.ProviderToUse,
        this._widgetHostProps?.hostContext ?? null,
        (message: string) => LogError(message),
      );
      this.ErrorMessage = options.ErrorMessage;
      this.IssueTypes = [...options.IssueTypes];
      this.DefaultStatusID = options.DefaultStatusID;
      if (!this.SelectedTypeID || !this.IssueTypes.some((t) => t.ID === this.SelectedTypeID)) {
        this.SelectedTypeID = this.IssueTypes[0]?.ID ?? null;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load issue options.';
      LogError(`${QUICK_REPORT_LOG_OPERATION}: ${msg}`);
      this.ErrorMessage = msg;
      this.IssueTypes = [];
      this.SelectedTypeID = null;
      this.DefaultStatusID = null;
    } finally {
      this.IsLoading = false;
      this.cdr.markForCheck();
    }
  }

  public OnTypeChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    this.SelectedTypeID = target?.value || null;
    this.cdr.markForCheck();
  }

  public OnSeverityChange(event: Event): void {
    const target = event.target as HTMLSelectElement | null;
    const value = target?.value;
    if (value === 'Low' || value === 'Medium' || value === 'High' || value === 'Critical') {
      this.Severity = value;
    }
    this.cdr.markForCheck();
  }

  public OnTitleInput(event: Event): void {
    const target = event.target as HTMLInputElement | null;
    this.Title = target?.value ?? '';
    this.cdr.markForCheck();
  }

  public OnDescriptionInput(event: Event): void {
    const target = event.target as HTMLTextAreaElement | null;
    this.Description = target?.value ?? '';
    this.cdr.markForCheck();
  }

  public async OnSubmit(event: Event): Promise<void> {
    event.preventDefault();
    if (!this.CanSubmit) {
      return;
    }

    this.IsSubmitting = true;
    this.ErrorMessage = null;
    this.cdr.markForCheck();

    const provider = this.ProviderToUse;
    try {
      const result = await SubmitQuickReportIssue({
        Provider: provider,
        HostContext: this._widgetHostProps?.hostContext ?? null,
        Draft: {
          Title: this.Title,
          Description: this.Description,
          IssueTypeID: this.SelectedTypeID,
          DefaultStatusID: this.DefaultStatusID,
          Severity: this.Severity,
          AppScope: this.EffectiveAppScope,
        },
        IssueTypes: this.IssueTypes,
        CreateIssueEntity: async () => {
          if (provider) {
            return provider.GetEntityObject<mjBizAppsIssuesIssueEntity>(
              'MJ_BizApps_Issues: Issues',
              provider.CurrentUser,
            );
          }
          const md = new Metadata();
          return md.GetEntityObject<mjBizAppsIssuesIssueEntity>('MJ_BizApps_Issues: Issues');
        },
        LogError: (message: string) => LogError(message),
      });

      if (result.Success) {
        this.CreatedIssueID = result.CreatedIssueID;
        this.CreatedIssueNumber = result.CreatedIssueNumber;
        this.CreatedIssueTitle = result.CreatedIssueTitle;
      } else {
        this.ErrorMessage = result.ErrorMessage;
      }
    } finally {
      this.IsSubmitting = false;
      this.cdr.markForCheck();
    }
  }

  public ResetForm(): void {
    this.Title = '';
    this.Description = '';
    this.Severity = 'Medium';
    this.ErrorMessage = null;
    this.CreatedIssueID = null;
    this.CreatedIssueNumber = null;
    this.CreatedIssueTitle = null;
    this.SelectedTypeID = this.IssueTypes[0]?.ID ?? null;
    this.cdr.markForCheck();
  }

  public OnOpenCreatedIssue(): void {
    if (!this.CreatedIssueID) {
      return;
    }
    DispatchWidgetOpenIssue(this.CreatedIssueID, {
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
