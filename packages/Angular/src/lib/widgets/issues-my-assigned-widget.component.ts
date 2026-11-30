import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input } from '@angular/core';
import type { IMetadataProvider } from '@memberjunction/core';
import { EscapeSQLString, RegisterClass, UUIDsEqual } from '@memberjunction/global';
import type { JsonObject, WidgetSettingsSchema, WidgetSurface } from '@memberjunction/interactive-component-types';
import { BaseDashboardPart } from '@memberjunction/ng-dashboard-viewer';
import {
    MJBadgeComponent,
    MJCardBodyDirective,
    MJCardComponent,
    MJCardHeaderDirective,
    MJIconComponent,
    MJMetricComponent,
    MJRowComponent,
    MJRowContentDirective,
    MJRowLeadingDirective,
    MJRowTrailingDirective,
    MJSurfaceBodyDirective,
    MJSurfaceComponent,
} from '@memberjunction/ui-primitives-core/angular';
import {
    BaseIssuesWidgetComponent,
    BuildIssuesWidgetDiscoveryMetadata,
    CanReadEntityMetadata,
    CreateScopedRunView,
    DEFAULT_WIDGET_MAX_ITEMS,
    ISSUES_ENTITY_NAME,
    ISSUES_WIDGET_CATEGORY,
    IsOpenIssueRow,
    MapWidgetIssueRow,
    PEOPLE_ENTITY_NAME,
    ReadBooleanSetting,
    ReadPanelConfigProp,
    ResolveCurrentUser,
    SortIssueRowsByUrgency,
    WIDGET_ISSUE_FIELDS,
    type IssuesWidgetDiscoveryMetadata,
    type WidgetIssueDisplayItem,
    type WidgetIssueRow,
} from './issues-widget-shared';

/** Registered `BaseDashboardPart` ClassFactory key for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_CLASS = 'IssuesMyAssignedWidget';

/** Canonical supported host surfaces for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES = [
    'home',
    'dashboard',
    'tray',
    'companion',
] as const satisfies readonly WidgetSurface[];

/** Discovery metadata descriptor for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_METADATA: IssuesWidgetDiscoveryMetadata =
    BuildIssuesWidgetDiscoveryMetadata({
        classRegistrationKey: ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        title: 'My Assigned Issues',
        description: 'Issues assigned to the current user across active triage and resolution workflows.',
        category: ISSUES_WIDGET_CATEGORY,
        icon: 'fa-solid fa-list-check',
        supportedSurfaces: ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES,
        defaultSizeClass: 'md',
        defaultColSpan: 6,
        defaultRowSpan: 2,
        properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_WIDGET_MAX_ITEMS,
                description: 'Maximum number of assigned issues shown.',
            },
            {
                name: 'openOnly',
                type: 'boolean',
                required: false,
                defaultValue: false,
                description: 'When true, hides closed issues assigned to the current user.',
            },
        ],
        settingsSchema: {
            type: 'object',
            title: 'My Assigned Issues Settings',
            properties: {
                maxItems: {
                    type: 'integer',
                    title: 'Maximum issues displayed',
                    minimum: 1,
                    maximum: 25,
                    default: DEFAULT_WIDGET_MAX_ITEMS,
                },
                openOnly: {
                    type: 'boolean',
                    title: 'Open issues only',
                    default: false,
                },
            },
            additionalProperties: false,
        },
    });

interface PersonLookupRow {
    ID: string;
}

/**
 * Standalone compiled Angular dashboard widget displaying Issues assigned to the
 * current user across `home`, `dashboard`, `tray`, and `companion` surfaces.
 */
@RegisterClass(BaseDashboardPart, ISSUES_MY_ASSIGNED_WIDGET_CLASS)
@Component({
    standalone: true,
    selector: 'mj-issues-my-assigned-widget',
    imports: [
        CommonModule,
        MJSurfaceComponent,
        MJSurfaceBodyDirective,
        MJCardComponent,
        MJCardHeaderDirective,
        MJCardBodyDirective,
        MJMetricComponent,
        MJRowComponent,
        MJRowLeadingDirective,
        MJRowContentDirective,
        MJRowTrailingDirective,
        MJBadgeComponent,
        MJIconComponent,
    ],
    templateUrl: './issues-my-assigned-widget.component.html',
    styleUrls: ['./issues-my-assigned-widget.component.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class IssuesMyAssignedWidgetComponent extends BaseIssuesWidgetComponent {
    public static readonly WidgetDiscoveryMetadata: IssuesWidgetDiscoveryMetadata =
        ISSUES_MY_ASSIGNED_WIDGET_METADATA;

    @Input() public OpenOnly = false;

    public VisibleIssues: WidgetIssueDisplayItem[] = [];
    public TotalAssignedCount = 0;
    public OpenAssignedCount = 0;
    public UrgentCount = 0;

    constructor(cdr: ChangeDetectorRef) {
        super(cdr);
    }

    public get EffectiveOpenOnly(): boolean {
        const fromUserSettings = ReadBooleanSetting(this.userSettings['openOnly']);
        if (fromUserSettings !== null) {
            return fromUserSettings;
        }
        const fromPanelProps = ReadBooleanSetting(
            ReadPanelConfigProp(this.Panel?.config, 'openOnly'),
        );
        if (fromPanelProps !== null) {
            return fromPanelProps;
        }
        return this.OpenOnly;
    }

    public SetOpenOnly(openOnly: boolean): void {
        this.OpenOnly = openOnly;
        const nextSettings: JsonObject = {
            ...this.userSettings,
            openOnly,
        };
        if (this.WidgetHostProps) {
            this.WidgetHostProps = {
                ...this.WidgetHostProps,
                userSettings: nextSettings,
            };
        }
        void this.onSaveUserSettings(nextSettings);
        if (!this.WidgetHostProps) {
            void this.loadContent();
        }
    }

    protected override defaultPlacementId(): string {
        return ISSUES_MY_ASSIGNED_WIDGET_CLASS;
    }

    protected override defaultSettingsSchema(): WidgetSettingsSchema | undefined {
        return ISSUES_MY_ASSIGNED_WIDGET_METADATA.SettingsSchema;
    }

    public override async loadContent(): Promise<void> {
        const requestId = ++this.activeRequestId;
        this.ErrorMessage = null;

        const provider = this.ProviderToUse;
        if (!CanReadEntityMetadata(provider, ISSUES_ENTITY_NAME)) {
            this.resetCounts();
            this.IsLoading = false;
            this.cdr.markForCheck();
            return;
        }

        const currentUser = ResolveCurrentUser(provider);
        const currentUserId = currentUser?.ID?.trim() || '';
        const currentUserEmail = currentUser?.Email?.trim() || '';

        if (!currentUserId && !currentUserEmail) {
            this.resetCounts();
            this.IsLoading = false;
            this.cdr.markForCheck();
            return;
        }

        this.IsLoading = true;
        this.cdr.markForCheck();

        try {
            const rv = CreateScopedRunView(provider);
            const candidateIds = await this.resolveCurrentUserAssigneeIds(
                rv,
                provider,
                currentUserId,
                currentUserEmail,
            );

            if (requestId !== this.activeRequestId) {
                return;
            }

            if (candidateIds.length === 0) {
                this.resetCounts();
                return;
            }

            const assigneePredicate =
                candidateIds.length === 1
                    ? `AssigneeRecordID = '${EscapeSQLString(candidateIds[0])}'`
                    : `AssigneeRecordID IN (${candidateIds.map((id) => `'${EscapeSQLString(id)}'`).join(',')})`;
            const extraFilter = this.EffectiveOpenOnly
                ? `${assigneePredicate} AND ClosedAt IS NULL`
                : assigneePredicate;

            const maxItems = this.EffectiveMaxItems;
            const result = await rv.RunView<WidgetIssueRow>(
                {
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: extraFilter,
                    Fields: [...WIDGET_ISSUE_FIELDS],
                    OrderBy: '__mj_CreatedAt DESC',
                    MaxRows: maxItems * 3,
                    ResultType: 'simple',
                },
                currentUser ?? undefined,
            );

            if (requestId !== this.activeRequestId) {
                return;
            }

            if (!result?.Success) {
                this.ErrorMessage = result?.ErrorMessage || 'Unable to load assigned issues.';
                this.resetCounts();
                return;
            }

            const rawRows = Array.isArray(result.Results) ? result.Results : [];
            const assignedRows = rawRows.filter((row) =>
                this.matchesCandidateAssignee(row.AssigneeRecordID, candidateIds),
            );
            const filteredRows = this.EffectiveOpenOnly
                ? assignedRows.filter((row) => IsOpenIssueRow(row))
                : assignedRows;

            const openSorted = SortIssueRowsByUrgency(filteredRows.filter((row) => IsOpenIssueRow(row)));
            const closedSorted = SortIssueRowsByUrgency(filteredRows.filter((row) => !IsOpenIssueRow(row)));
            const mapped = [...openSorted, ...closedSorted].map(MapWidgetIssueRow);

            this.TotalAssignedCount = mapped.length;
            this.OpenAssignedCount = mapped.filter((item) => !item.IsClosed).length;
            this.UrgentCount = mapped.filter(
                (item) => !item.IsClosed && (item.Severity === 'Critical' || item.Severity === 'High'),
            ).length;
            this.VisibleIssues = mapped.slice(0, maxItems);
        } catch (err) {
            if (requestId !== this.activeRequestId) {
                return;
            }
            this.ErrorMessage = err instanceof Error ? err.message : 'Unable to load assigned issues.';
            this.resetCounts();
        } finally {
            if (requestId === this.activeRequestId) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    private async resolveCurrentUserAssigneeIds(
        rv: ReturnType<typeof CreateScopedRunView>,
        provider: IMetadataProvider | null | undefined,
        currentUserId: string,
        currentUserEmail: string,
    ): Promise<string[]> {
        const ids: string[] = [];
        if (currentUserId.length > 0) {
            ids.push(currentUserId);
        }

        const hasPeopleEntity = Boolean(
            provider &&
                typeof provider.EntityByName === 'function' &&
                provider.EntityByName(PEOPLE_ENTITY_NAME) &&
                CanReadEntityMetadata(provider, PEOPLE_ENTITY_NAME),
        );

        if (hasPeopleEntity && currentUserEmail.length > 0) {
            const personResult = await rv.RunView<PersonLookupRow>(
                {
                    EntityName: PEOPLE_ENTITY_NAME,
                    ExtraFilter: `LOWER(Email) = '${EscapeSQLString(currentUserEmail.toLowerCase())}'`,
                    Fields: ['ID'],
                    MaxRows: 5,
                    ResultType: 'simple',
                },
                provider?.CurrentUser,
            );
            if (personResult?.Success && Array.isArray(personResult.Results)) {
                for (const row of personResult.Results) {
                    const personId = row.ID?.trim();
                    if (personId && !ids.some((existing) => UUIDsEqual(existing, personId))) {
                        ids.push(personId);
                    }
                }
            }
        }

        return ids;
    }

    private matchesCandidateAssignee(
        assigneeRecordId: string | null | undefined,
        candidateIds: readonly string[],
    ): boolean {
        const candidate = assigneeRecordId?.trim();
        if (!candidate) {
            return false;
        }
        return candidateIds.some((id) => UUIDsEqual(id, candidate));
    }

    private resetCounts(): void {
        this.VisibleIssues = [];
        this.TotalAssignedCount = 0;
        this.OpenAssignedCount = 0;
        this.UrgentCount = 0;
    }
}
