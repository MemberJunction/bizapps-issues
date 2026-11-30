import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, inject } from '@angular/core';
import type { IMetadataProvider, RunViewParams, UserInfo } from '@memberjunction/core';
import { EscapeSQLString, IsValidUUID, NormalizeUUID, RegisterClass, UUIDsEqual } from '@memberjunction/global';
import type { JsonObject, WidgetSurface } from '@memberjunction/interactive-component-types';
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
    AssertRunViewResultSuccess,
    BaseIssuesWidgetComponent,
    BuildIssuesWidgetDiscoveryMetadata,
    BuildSeverityExtraFilter,
    CanReadEntityMetadata,
    CreateScopedRunView,
    DEFAULT_WIDGET_MAX_ITEMS,
    ExtractRunViewCount,
    ISSUES_ENTITY_NAME,
    ISSUE_WIDGET_FIELDS,
    IsOpenIssueRow,
    MapWidgetIssueRow,
    MergeUniqueIssueRows,
    OPEN_ISSUE_SQL_PREDICATE,
    PEOPLE_ENTITY_NAME,
    ReadBooleanSetting,
    ReadPanelConfigValue,
    ResolveIssuesWidgetScope,
    SortIssueRowsByUrgency,
    URGENT_SEVERITY_SQL_PREDICATE,
    type IssueWidgetDisplayItem,
    type IssueWidgetEmptyReason,
    type IssueWidgetRow,
    type IssuesWidgetDiscoveryMetadata,
} from './issues-widget-shared';

/** Registered `BaseDashboardPart` ClassFactory key for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_CLASS = 'IssuesMyAssignedWidget' as const;

/** Stable widget catalog identifier for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_ID = 'issues-my-assigned' as const;

/** Canonical host surfaces supported by {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES = [
    'home',
    'dashboard',
    'tray',
    'companion',
] as const satisfies readonly WidgetSurface[];

/** Discovery metadata descriptor for {@link IssuesMyAssignedWidgetComponent}. */
export const ISSUES_MY_ASSIGNED_WIDGET_METADATA: IssuesWidgetDiscoveryMetadata =
    BuildIssuesWidgetDiscoveryMetadata({
        id: ISSUES_MY_ASSIGNED_WIDGET_ID,
        classRegistrationKey: ISSUES_MY_ASSIGNED_WIDGET_CLASS,
        title: 'Issues: My Assigned',
        description: 'Issues assigned to the current signed-in user across active workflows.',
        category: 'Personal',
        icon: 'fa-solid fa-list-check',
        supportedSurfaces: ISSUES_MY_ASSIGNED_SUPPORTED_SURFACES,
        defaultColSpan: 6,
        defaultRowSpan: 2,
        properties: [
            {
                name: 'maxItems',
                type: 'number',
                required: false,
                defaultValue: DEFAULT_WIDGET_MAX_ITEMS,
                description: 'Maximum number of assigned issues displayed.',
            },
            {
                name: 'openOnly',
                type: 'boolean',
                required: false,
                defaultValue: false,
                description: 'When true, hides closed issues assigned to the current user.',
            },
            {
                name: 'appScope',
                type: 'string',
                required: false,
                description: 'Optional AppScope filter narrowing assigned issues.',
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
                appScope: {
                    type: 'string',
                    title: 'Application scope filter',
                    maxLength: 50,
                },
            },
            additionalProperties: false,
        },
    });

interface PersonLookupRow {
    ID: string;
}

/**
 * Builds the SQL `ExtraFilter` restricting `Issues` to `candidateIds` (and open/scope filters when set).
 */
export function BuildMyAssignedExtraFilter(
    candidateIds: readonly string[],
    openOnly: boolean,
    appScopeFilter: string | null,
): string {
    const validIds = candidateIds
        .map((id) => id.trim())
        .filter((id) => IsValidUUID(id))
        .map((id) => NormalizeUUID(id));

    if (validIds.length === 0) {
        throw new Error('BuildMyAssignedExtraFilter requires at least one valid UUID');
    }

    const assigneePredicate =
        validIds.length === 1
            ? `AssigneeRecordID = '${EscapeSQLString(validIds[0])}'`
            : `AssigneeRecordID IN (${validIds.map((id) => `'${EscapeSQLString(id)}'`).join(',')})`;

    const parts: string[] = [assigneePredicate];
    if (openOnly) {
        parts.push(OPEN_ISSUE_SQL_PREDICATE);
    }
    if (appScopeFilter) {
        parts.push(`AppScope = '${EscapeSQLString(appScopeFilter)}'`);
    }
    return parts.join(' AND ');
}

/**
 * Standalone compiled Angular dashboard widget displaying issues assigned to the current signed-in
 * user across `home`, `dashboard`, `tray`, and `companion` surfaces using `@memberjunction/ui-primitives-core`.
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

    public VisibleIssues: IssueWidgetDisplayItem[] = [];
    public TotalAssignedCount = 0;
    public OpenAssignedCount = 0;
    public UrgentCount = 0;
    public EmptyReason: IssueWidgetEmptyReason | null = 'no-scope';

    constructor() {
        super(inject(ChangeDetectorRef));
    }

    public get EffectiveOpenOnly(): boolean {
        const fromUserSettings = ReadBooleanSetting(this.CurrentUserSettings['openOnly']);
        if (fromUserSettings !== null) {
            return fromUserSettings;
        }
        const fromPanel = ReadBooleanSetting(ReadPanelConfigValue(this.Panel?.config, 'openOnly'));
        if (fromPanel !== null) {
            return fromPanel;
        }
        return this.OpenOnly;
    }

    public get EmptyTitle(): string {
        switch (this.EmptyReason) {
            case 'error':
                return 'Unable to load assigned issues';
            case 'no-scope':
                return 'Sign in to view assigned issues';
            default:
                return 'No issues assigned to you';
        }
    }

    public get EmptyMessage(): string {
        switch (this.EmptyReason) {
            case 'error':
                return 'Your assigned issues could not be loaded right now.';
            case 'no-scope':
                return 'A valid user session and scope are required to load your queue.';
            default:
                return 'No active issues are currently assigned to you.';
        }
    }

    public SetOpenOnly(openOnly: boolean): void {
        this.OpenOnly = openOnly;
        const nextSettings: JsonObject = {
            ...this.CurrentUserSettings,
            openOnly,
        };
        this.emitUserSettingsUpdate(nextSettings);
        void this.loadContent();
    }

    public override async loadContent(): Promise<void> {
        const requestId = ++this.activeRequestId;
        this.ErrorMessage = null;

        const provider = this.resolveMetadataProvider();
        const scope = ResolveIssuesWidgetScope(provider, this.WidgetHostProps, this.Panel?.config);
        if (!provider || !scope) {
            this.applyEmptyState('no-scope');
            return;
        }

        if (!CanReadEntityMetadata(provider, ISSUES_ENTITY_NAME)) {
            this.applyEmptyState('no-scope');
            return;
        }

        this.IsLoading = true;
        this.EmptyReason = null;
        this.cdr.markForCheck();

        try {
            const rv = CreateScopedRunView(provider);
            const candidateIds = await this.resolveAssigneeCandidateIds(
                rv,
                provider,
                scope.userId,
                scope.currentUser,
            );

            if (requestId !== this.activeRequestId) {
                return;
            }
            if (candidateIds.length === 0) {
                this.applyEmptyState('no-scope');
                return;
            }

            const maxItems = this.EffectiveMaxItems;
            const openOnly = this.EffectiveOpenOnly;
            const allAssignedFilter = BuildMyAssignedExtraFilter(candidateIds, false, scope.appScopeFilter);
            const openAssignedFilter = BuildMyAssignedExtraFilter(candidateIds, true, scope.appScopeFilter);
            const urgentAssignedFilter = BuildSeverityExtraFilter(
                openAssignedFilter,
                URGENT_SEVERITY_SQL_PREDICATE,
            );

            const queries: RunViewParams[] = [
                {
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: urgentAssignedFilter,
                    Fields: [...ISSUE_WIDGET_FIELDS],
                    OrderBy: 'Severity ASC, __mj_CreatedAt DESC',
                    MaxRows: maxItems * 3,
                    ResultType: 'simple',
                },
                {
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: openAssignedFilter,
                    Fields: [...ISSUE_WIDGET_FIELDS],
                    OrderBy: '__mj_CreatedAt DESC',
                    MaxRows: maxItems * 3,
                    ResultType: 'simple',
                },
                {
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: allAssignedFilter,
                    ResultType: 'count_only',
                },
                {
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: openAssignedFilter,
                    ResultType: 'count_only',
                },
                {
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: urgentAssignedFilter,
                    ResultType: 'count_only',
                },
            ];

            if (!openOnly) {
                queries.push({
                    EntityName: ISSUES_ENTITY_NAME,
                    ExtraFilter: allAssignedFilter,
                    Fields: [...ISSUE_WIDGET_FIELDS],
                    OrderBy: '__mj_CreatedAt DESC',
                    MaxRows: maxItems * 3,
                    ResultType: 'simple',
                });
            }

            const results = await rv.RunViews<IssueWidgetRow>(queries, scope.currentUser);
            if (requestId !== this.activeRequestId) {
                return;
            }

            const [
                urgentResult,
                recentOpenResult,
                totalCountResult,
                openCountResult,
                urgentCountResult,
                recentAllResult,
            ] = results;

            const verifiedUrgent = AssertRunViewResultSuccess(
                urgentResult,
                'Urgent assigned issues RunView failed',
            );
            const verifiedRecentOpen = AssertRunViewResultSuccess(
                recentOpenResult,
                'Recent open assigned issues RunView failed',
            );
            const verifiedRecentAll = !openOnly
                ? AssertRunViewResultSuccess(recentAllResult, 'Recent all assigned issues RunView failed')
                : undefined;

            const mergedRows = MergeUniqueIssueRows(
                verifiedUrgent.Results,
                verifiedRecentOpen.Results,
                verifiedRecentAll?.Results,
            );
            const assignedRows = mergedRows.filter((row) =>
                this.matchesCandidateAssignee(row.AssigneeRecordID, candidateIds),
            );
            const filteredRows = openOnly ? assignedRows.filter((row) => IsOpenIssueRow(row)) : assignedRows;

            const openSorted = SortIssueRowsByUrgency(filteredRows.filter((row) => IsOpenIssueRow(row)));
            const closedSorted = SortIssueRowsByUrgency(filteredRows.filter((row) => !IsOpenIssueRow(row)));
            const mapped = [...openSorted, ...closedSorted].map(MapWidgetIssueRow);

            this.TotalAssignedCount = ExtractRunViewCount(
                totalCountResult,
                'Total assigned count query failed',
            );
            this.OpenAssignedCount = ExtractRunViewCount(
                openCountResult,
                'Open assigned count query failed',
            );
            this.UrgentCount = ExtractRunViewCount(
                urgentCountResult,
                'Urgent assigned count query failed',
            );
            this.VisibleIssues = mapped.slice(0, maxItems);
            this.EmptyReason = this.VisibleIssues.length === 0 ? 'empty' : null;
        } catch (error) {
            if (requestId !== this.activeRequestId) {
                return;
            }
            const detail = error instanceof Error ? error.message : String(error);
            this.logLoadFailure(
                'IssuesMyAssignedWidget: load assigned issues failed',
                detail,
                error instanceof Error ? error : undefined,
            );
            this.ErrorMessage = detail || 'Unable to load assigned issues.';
            this.applyEmptyState('error');
        } finally {
            if (requestId === this.activeRequestId) {
                this.IsLoading = false;
                this.cdr.markForCheck();
            }
        }
    }

    private async resolveAssigneeCandidateIds(
        rv: ReturnType<typeof CreateScopedRunView>,
        provider: IMetadataProvider,
        normalizedUserId: string,
        currentUser: UserInfo,
    ): Promise<string[]> {
        const ids: string[] = [normalizedUserId];
        const trimmedEmail = (currentUser.Email ?? '').trim().toLowerCase();

        const hasPeopleEntity = Boolean(
            typeof provider.EntityByName === 'function' &&
                provider.EntityByName(PEOPLE_ENTITY_NAME) &&
                CanReadEntityMetadata(provider, PEOPLE_ENTITY_NAME),
        );

        if (hasPeopleEntity && trimmedEmail.length > 0) {
            const personResult = await rv.RunView<PersonLookupRow>(
                {
                    EntityName: PEOPLE_ENTITY_NAME,
                    ExtraFilter: `LOWER(Email) = '${EscapeSQLString(trimmedEmail)}'`,
                    Fields: ['ID'],
                    MaxRows: 5,
                    ResultType: 'simple',
                },
                currentUser,
            );
            if (personResult?.Success && Array.isArray(personResult.Results)) {
                for (const row of personResult.Results) {
                    const personId = row.ID?.trim();
                    if (personId && IsValidUUID(personId) && !ids.some((existing) => UUIDsEqual(existing, personId))) {
                        ids.push(NormalizeUUID(personId));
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

    private applyEmptyState(reason: IssueWidgetEmptyReason): void {
        this.VisibleIssues = [];
        this.TotalAssignedCount = 0;
        this.OpenAssignedCount = 0;
        this.UrgentCount = 0;
        this.EmptyReason = reason;
        this.IsLoading = false;
        this.cdr.markForCheck();
    }
}
