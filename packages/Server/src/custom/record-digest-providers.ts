/**
 * @fileoverview BizApps Issues Record Digest source providers (`issues.org.recent`,
 * `issues.person.recent`) with strict builder ∩ audience RLS/FLS framing, cumulative
 * examined-record budgets, centralized deadline enforcement, local-vs-global limit
 * separation, cutoff-aware SLA status computation, escalation telemetry, linear-time
 * untrusted text sanitization, and startup-order-independent registry wiring.
 * @module @mj-biz-apps/issues-server
 */

import { createHash } from 'node:crypto';
import {
    ProjectEntityValuesForUser,
    RunView,
    type EntityInfo,
    type IMetadataProvider,
    type UserInfo,
} from '@memberjunction/core';
import {
    EscapeSQLString,
    GetGlobalObjectStore,
    IsValidUUID,
    NormalizeUUID,
    SafeJSONParse,
    UUIDsEqual,
} from '@memberjunction/global';
import type { mjBizAppsIssuesIssueEntityType } from '@mj-biz-apps/issues-entities';

export type RecordDigestSourceKindLike = 'ForeignKey' | 'Graph' | 'Semantic' | 'Web' | 'Plugin';
export type RecordDigestTrustTierLike = 'High' | 'Medium' | 'Low' | 'External' | 'First Person';
export type RecordDigestIdentityStatusLike = 'Internal' | 'Confirmed' | 'User Confirmed' | 'Held' | 'Rejected';
export type RecordDigestLimitReasonLike = 'None' | 'Cost Cap' | 'Time Limit' | 'Depth Limit' | 'Record Limit';
export type RecordDigestEpochScopeKindLike =
    | 'Global'
    | 'Entity'
    | 'Role'
    | 'App'
    | 'Source'
    | 'Subject'
    | 'Consent'
    | 'License'
    | 'Purpose';

export interface RecordDigestBuildLimitsLike {
    MaxCostUSD: number;
    MaxDurationSeconds: number;
    MaxDepth: number;
    MaxRecords: number;
    IdentityMatchThreshold: number;
}

export interface RecordDigestProfileInputLike {
    Purpose: string;
    ReaderRoleID: string;
    ExcludedEntityNames?: readonly string[];
    ExcludedRecordIDs?: readonly string[];
    ExcludedSourceKeys?: readonly string[];
    KnowledgeCutoffISO?: string | null;
    SecurityPartition?: string | null;
}

export interface RecordDigestTypeSourceLike {
    SourceKey: string;
    OwnerApp: string;
    Kind: RecordDigestSourceKindLike;
    ProviderKey?: string | null;
    ProviderVersion?: string | null;
    SourceEntityID?: string | null;
    PathExpression?: string | null;
    FilterExpression?: string | null;
    AllowedFieldsJSON?: string | null;
    TrustTier: RecordDigestTrustTierLike;
    IdentityThreshold?: number | null;
    MaxRecords?: number | null;
    MaxDepth?: number | null;
    MaxCostUSD?: number | null;
    ConfigurationJSON?: string | null;
    Enabled: boolean;
}

export interface RecordDigestTypeLike {
    ID: string;
    TypeKey: string;
    Name: string;
    Purpose: string;
    OwnerApp: string;
}

export interface RecordDigestEvidenceItemLike {
    EvidenceID: string;
    SourceKey: string;
    SourceKind: RecordDigestSourceKindLike;
    OwnerApp: string;
    SourceEntityID?: string | null;
    SourceEntityName?: string | null;
    SourceRecordID?: string | null;
    SourceURI?: string | null;
    EvidenceLocator: string;
    Title: string;
    ExcerptText: string;
    SourceDateISO?: string | null;
    ObservedAtISO: string;
    TrustTier: RecordDigestTrustTierLike;
    IdentityStatus: RecordDigestIdentityStatusLike;
    ConfidenceScore: number;
    AccessRuleLabel: string;
    ContentFingerprint: string;
    ConflictGroup?: string | null;
    Metadata?: Record<string, unknown>;
}

export interface RecordDigestDisambiguationCandidateLike {
    CandidateID: string;
    DisplayName: string;
    SourceKey: string;
    SourceURI?: string | null;
    MatchScore: number;
    Threshold: number;
    Reason: string;
    ExcerptPreview: string;
    Status: 'Pending' | 'ConfirmedSame' | 'ConfirmedDifferent';
    ResolvedByUserID?: string | null;
    ResolvedAtISO?: string | null;
    ResolutionNotes?: string | null;
}

export interface RecordDigestRevocationDependencyLike {
    ScopeKind: RecordDigestEpochScopeKindLike;
    ScopeKey: string;
}

export interface RecordDigestSourceEstimateLike {
    EstimatedCostUSD: number;
    EstimatedRecords: number;
    MaxPossibleCostUSD: number;
}

export interface RecordDigestSourceValidationResultLike {
    Valid: boolean;
    Errors: string[];
}

export interface RecordDigestCollectionContextLike {
    DigestType: RecordDigestTypeLike;
    Source: RecordDigestTypeSourceLike;
    TargetEntityID: string;
    TargetEntityName: string;
    TargetRecordID: string;
    TargetRecordFields: Record<string, unknown>;
    BuildUser: UserInfo;
    ReaderRoleID: string;
    Provider: IMetadataProvider;
    Limits: RecordDigestBuildLimitsLike;
    RemainingCostUSD: number;
    RemainingRecords: number;
    DeadlineEpochMs: number;
    Profile: RecordDigestProfileInputLike;
    AllowedFields: readonly string[];
}

export interface RecordDigestCollectionResultLike {
    Evidence: RecordDigestEvidenceItemLike[];
    HeldCandidates: RecordDigestDisambiguationCandidateLike[];
    CostUSD: number;
    RecordsExamined: number;
    LimitHit?: RecordDigestLimitReasonLike | null;
    RevocationDependencies?: RecordDigestRevocationDependencyLike[];
    Checkpoint?: Record<string, unknown> | null;
}

/**
 * Structural contract identical to `@memberjunction/record-digests-base`'s
 * `IRecordDigestSourceProvider`, enabling OpenApps to compile cleanly against published MJ
 * while registering directly into live `RecordDigestSourceProviderRegistry` instances.
 */
export interface RecordDigestSourceProviderContract {
    readonly ProviderKey: string;
    readonly ProviderVersion: string;
    readonly SupportedKinds: readonly RecordDigestSourceKindLike[];

    ValidateConfiguration(source: RecordDigestTypeSourceLike): RecordDigestSourceValidationResultLike;
    Estimate?(context: RecordDigestCollectionContextLike): Promise<RecordDigestSourceEstimateLike>;
    Collect(context: RecordDigestCollectionContextLike): Promise<RecordDigestCollectionResultLike>;
}

export interface RecordDigestSourceProviderRegistryLike {
    Register(
        provider: RecordDigestSourceProviderContract,
        options?: { IsDefaultForKinds?: boolean },
    ): void;
    Get?(providerKey: string): RecordDigestSourceProviderContract | undefined;
    Has?(providerKey: string): boolean;
    List?(): RecordDigestSourceProviderContract[];
    ResolveForSource?(source: RecordDigestTypeSourceLike): RecordDigestSourceProviderContract | undefined;
}

export type IssueSlaIndicator = 'Breached' | 'At Risk' | 'On Track' | 'Met';

export interface IssueSlaEvaluation {
    Overall: IssueSlaIndicator | null;
    FirstResponse: IssueSlaIndicator | null;
    Resolution: IssueSlaIndicator | null;
    Summary: string | null;
}

export const ISSUES_DIGEST_OWNER_APP = 'BizApps Issues';

export const ISSUES_DIGEST_TYPE_IDS = Object.freeze({
    ORGANIZATION_PROFILE: '15E94300-9094-4DAF-9A46-7EA3B260782C',
    PERSON_PROFESSIONAL: '49A96E4D-F633-41F8-A0C3-ACA8FD58D679',
} as const);

export const ISSUES_DIGEST_PROVIDER_KEYS = Object.freeze({
    ORG_RECENT: 'issues.org.recent',
    PERSON_RECENT: 'issues.person.recent',
} as const);

const REGISTRY_SINGLETON_GLOBAL_KEY = '___SINGLETON__RecordDigestSourceProviderRegistry';
const PENDING_PROVIDERS_GLOBAL_KEY = '___MJ_RECORD_DIGEST_PENDING_PROVIDERS__';
const REGISTRY_HOOK_GLOBAL_KEY = '___MJ_RECORD_DIGEST_REGISTRY_HOOK_INSTALLED__';

const ENTITY_PEOPLE = 'MJ_BizApps_Common: People';
const ENTITY_ORGANIZATIONS = 'MJ_BizApps_Common: Organizations';
const ENTITY_ISSUES = 'MJ_BizApps_Issues: Issues';

const HARD_SOURCE_ROW_CAP = 50;
const DEFAULT_MAX_EXCERPT_CHARS = 1_200;
const DEFAULT_LOOKBACK_DAYS = 180;
const MAX_LOOKBACK_DAYS = 3_650;
const MS_PER_DAY = 86_400_000;
/** Issues with an unmet SLA due within 24 hours of the reference timestamp are flagged At Risk. */
const SLA_AT_RISK_WINDOW_MS = MS_PER_DAY;
const MAX_DESCRIPTION_SNIPPET_CHARS = 320;

const ISSUE_SELECT_FIELDS = [
    'ID',
    'IssueNumber',
    'Title',
    'Description',
    'IssueType',
    'Status',
    'Severity',
    'Priority',
    'OrganizationID',
    'Organization',
    'ReporterPersonID',
    'ReporterPerson',
    'AssigneeEntityID',
    'AssigneeRecordID',
    'AssigneeRecordUUID',
    'SourceEntityID',
    'SourceRecordID',
    'SourceRecordUUID',
    'AppScope',
    'IsCriticalEscalation',
    'PredictedEscalationRiskBand',
    'PredictedEscalationScoredAt',
    'FirstResponseDueAt',
    'FirstRespondedAt',
    'ResolutionDueAt',
    'ResolvedAt',
    'ClosedAt',
    'CommentsCount',
    '__mj_CreatedAt',
    '__mj_UpdatedAt',
] as const satisfies readonly (keyof mjBizAppsIssuesIssueEntityType)[];

export type IssueDigestFieldName = (typeof ISSUE_SELECT_FIELDS)[number];

type IssueDigestFieldValue<K extends IssueDigestFieldName> =
    mjBizAppsIssuesIssueEntityType[K] extends Date | null
        ? Date | string | null
        : mjBizAppsIssuesIssueEntityType[K] extends Date
            ? Date | string
            : mjBizAppsIssuesIssueEntityType[K];

/** Strongly typed subset of `MJ_BizApps_Issues: Issues` fields projected for Record Digests. */
export type IssueDigestRow = {
    [K in IssueDigestFieldName]?: IssueDigestFieldValue<K>;
};

interface ResolvedIssuesRecentConfig {
    lookbackDays: number;
    includeClosed: boolean;
}

interface EffectiveBudget {
    SourceCap: number;
    GlobalRemaining: number;
    MaxDepth: number;
    LimitHit: RecordDigestLimitReasonLike | null;
}

function stripHtmlBlock(input: string, tagName: string): string {
    const lower = input.toLowerCase();
    const openPrefix = `<${tagName}`;
    const closePrefix = `</${tagName}`;
    let out = '';
    let cursor = 0;
    while (cursor < input.length) {
        const start = lower.indexOf(openPrefix, cursor);
        if (start === -1) {
            out += input.slice(cursor);
            break;
        }
        const afterOpen = lower[start + openPrefix.length] ?? '';
        const isBoundary = afterOpen === '' || afterOpen === '>' || afterOpen === '/' || /\s/.test(afterOpen);
        if (!isBoundary) {
            out += input.slice(cursor, start + openPrefix.length);
            cursor = start + openPrefix.length;
            continue;
        }
        out += input.slice(cursor, start) + ' ';
        const openEnd = lower.indexOf('>', start + openPrefix.length);
        if (openEnd === -1) {
            break;
        }
        let searchFrom = openEnd + 1;
        let closeEnd = -1;
        while (searchFrom < lower.length) {
            const closeStart = lower.indexOf(closePrefix, searchFrom);
            if (closeStart === -1) {
                break;
            }
            const nextCh = lower[closeStart + closePrefix.length] ?? '';
            if (nextCh === '>' || /\s/.test(nextCh)) {
                const gt = lower.indexOf('>', closeStart + closePrefix.length);
                closeEnd = gt === -1 ? lower.length : gt + 1;
                break;
            }
            searchFrom = closeStart + closePrefix.length;
        }
        if (closeEnd === -1) {
            break;
        }
        cursor = closeEnd;
    }
    return out;
}

function isHtmlTagStartChar(ch: string | undefined): boolean {
    if (!ch) {
        return false;
    }
    const code = ch.charCodeAt(0);
    return (
        (code >= 65 && code <= 90) || // A-Z
        (code >= 97 && code <= 122) || // a-z
        ch === '/' ||
        ch === '!' ||
        ch === '?'
    );
}

/**
 * Strips HTML tags and comments in strict O(n) linear time while preserving ordinary
 * plain-text comparisons such as `Rate < 5% after update`, `x<y`, and `if actual<target`.
 */
function stripHtmlTagsLinear(input: string): string {
    let out = '';
    let i = 0;
    while (i < input.length) {
        const ch = input[i];
        if (ch === '<' && isHtmlTagStartChar(input[i + 1])) {
            let j = i + 2;
            while (j < input.length && input[j] !== '>' && input[j] !== '<') {
                j += 1;
            }
            if (j < input.length && input[j] === '>') {
                out += ' ';
                i = j + 1;
                continue;
            }
        }
        out += ch;
        i += 1;
    }
    return out;
}

/** Linear-time, ReDoS-safe untrusted evidence text sanitizer matching core Record Digests. */
export function SanitizeDigestEvidenceText(
    rawText: string,
    maxChars: number = DEFAULT_MAX_EXCERPT_CHARS,
): string {
    if (!rawText) {
        return '';
    }
    const withoutBlocks = stripHtmlBlock(stripHtmlBlock(stripHtmlBlock(rawText, 'script'), 'style'), 'iframe');
    const stripped = stripHtmlTagsLinear(withoutBlocks)
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
        .replace(/\s+/g, ' ')
        .trim();
    if (stripped.length <= maxChars) {
        return stripped;
    }
    return stripped.slice(0, Math.max(0, maxChars - 1)).trimEnd() + '…';
}

function computeContentFingerprint(locator: string, excerpt: string, sourceDateISO?: string | null): string {
    return createHash('sha256')
        .update(`${locator}\n${excerpt}\n${sourceDateISO ?? ''}`, 'utf8')
        .digest('hex');
}

function parseDateISO(value: Date | string | null | undefined): string | null {
    if (value == null) {
        return null;
    }
    if (typeof value === 'string' && value.trim().length === 0) {
        return null;
    }
    const d = value instanceof Date ? value : new Date(value);
    return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function parseEpochMs(value: Date | string | null | undefined): number | null {
    const iso = parseDateISO(value);
    if (!iso) {
        return null;
    }
    const ms = Date.parse(iso);
    return Number.isFinite(ms) ? ms : null;
}

/**
 * Parses an optional `KnowledgeCutoffISO`. Returns `null` when absent/blank and throws an
 * explicit error when a non-empty malformed timestamp is provided (M-04).
 */
function resolveKnowledgeCutoffMs(cutoffISO: string | null | undefined): number | null {
    if (cutoffISO == null) {
        return null;
    }
    const trimmed = cutoffISO.trim();
    if (trimmed.length === 0) {
        return null;
    }
    const ms = Date.parse(trimmed);
    if (!Number.isFinite(ms)) {
        throw new Error(`Invalid KnowledgeCutoffISO '${cutoffISO}': expected a valid ISO-8601 timestamp.`);
    }
    return ms;
}

function isAfterCutoffMs(dateISO: string | null, cutoffMs: number | null): boolean {
    if (!dateISO || cutoffMs == null) {
        return false;
    }
    const d = Date.parse(dateISO);
    if (!Number.isFinite(d)) {
        return false;
    }
    return d > cutoffMs;
}

function isDeadlineExpired(context: RecordDigestCollectionContextLike): boolean {
    return Date.now() > context.DeadlineEpochMs;
}

function resolveEffectiveBudget(context: RecordDigestCollectionContextLike): EffectiveBudget {
    if (isDeadlineExpired(context)) {
        return { SourceCap: 0, GlobalRemaining: 0, MaxDepth: 0, LimitHit: 'Time Limit' };
    }
    const maxDepth = Math.min(
        context.Source.MaxDepth ?? context.Limits.MaxDepth,
        context.Limits.MaxDepth,
    );
    if (maxDepth < 1) {
        return { SourceCap: 0, GlobalRemaining: 0, MaxDepth: 0, LimitHit: 'Depth Limit' };
    }
    const globalRemaining = Math.max(0, Math.floor(context.RemainingRecords));
    if (globalRemaining <= 0) {
        return { SourceCap: 0, GlobalRemaining: 0, MaxDepth: maxDepth, LimitHit: 'Record Limit' };
    }
    const sourceMax = context.Source.MaxRecords != null
        ? Math.max(0, Math.floor(context.Source.MaxRecords))
        : globalRemaining;
    const sourceCap = Math.min(sourceMax, globalRemaining, HARD_SOURCE_ROW_CAP);
    // Local source MaxRecords === 0 skips this source without aborting sibling sources (H4).
    return { SourceCap: sourceCap, GlobalRemaining: globalRemaining, MaxDepth: maxDepth, LimitHit: null };
}

/**
 * Only signal global `'Record Limit'` when the shared build allowance (`GlobalRemaining`)
 * has been exhausted — hitting a smaller per-source `Source.MaxRecords` cap MUST return
 * `null` so `RecordDigestEngine` continues executing sibling sources (H4).
 */
function resolvePostCollectionLimitHit(
    timeExpired: boolean,
    examined: number,
    budget: EffectiveBudget,
): RecordDigestLimitReasonLike | null {
    if (timeExpired) {
        return 'Time Limit';
    }
    if (examined >= budget.GlobalRemaining) {
        return 'Record Limit';
    }
    return null;
}

function isEntityExcluded(entityName: string, context: RecordDigestCollectionContextLike): boolean {
    const normalized = entityName.trim().toLowerCase();
    return Boolean(
        context.Profile.ExcludedEntityNames?.some((e) => e.trim().toLowerCase() === normalized),
    );
}

function isRecordExcluded(recordId: string | null | undefined, context: RecordDigestCollectionContextLike): boolean {
    if (!recordId) {
        return false;
    }
    return Boolean(
        context.Profile.ExcludedRecordIDs?.some((excluded) => UUIDsEqual(excluded, recordId)),
    );
}

function resolveReadableEntity(
    provider: IMetadataProvider,
    entityName: string,
    buildUser: UserInfo,
): EntityInfo | null {
    const entity = provider.EntityByName(entityName);
    if (!entity) {
        return null;
    }
    if (!entity.GetUserPermisions(buildUser).CanRead) {
        return null;
    }
    return entity;
}

function copyProjectedIssueField<K extends IssueDigestFieldName>(
    target: IssueDigestRow,
    source: IssueDigestRow,
    fieldName: K,
): void {
    if (Object.prototype.hasOwnProperty.call(source, fieldName)) {
        target[fieldName] = source[fieldName];
    }
}

function projectAllowedIssueFields(
    provider: IMetadataProvider,
    entity: EntityInfo,
    rawRow: IssueDigestRow,
    buildUser: UserInfo,
    allowedFields: readonly string[],
): IssueDigestRow {
    const flsProjected: IssueDigestRow = ProjectEntityValuesForUser(provider, entity, rawRow, buildUser) ?? {};
    const allowSet =
        allowedFields && allowedFields.length > 0
            ? new Set(allowedFields.map((f) => f.trim().toLowerCase()))
            : null;
    const projected: IssueDigestRow = {};
    for (const fieldName of ISSUE_SELECT_FIELDS) {
        if (allowSet && !allowSet.has(fieldName.toLowerCase())) {
            continue;
        }
        copyProjectedIssueField(projected, flsProjected, fieldName);
    }
    return projected;
}

function nonEmptyString(value: string | null | undefined): string | null {
    if (value == null) {
        return null;
    }
    const s = value.trim();
    return s.length > 0 ? s : null;
}

function parseNonNegativeInt(value: number | null | undefined): number | null {
    if (value == null) {
        return null;
    }
    if (!Number.isFinite(value) || value < 0) {
        return null;
    }
    return Math.floor(value);
}

function isCriticalEscalationFlag(value: string | null | undefined): boolean {
    const normalized = nonEmptyString(value)?.toLowerCase();
    return normalized === 'escalated' || normalized === 'true' || normalized === 'yes' || normalized === '1';
}

function buildRevocationDependencies(
    source: RecordDigestTypeSourceLike,
    entities: ReadonlyArray<EntityInfo | null>,
): RecordDigestRevocationDependencyLike[] {
    const deps: RecordDigestRevocationDependencyLike[] = [
        { ScopeKind: 'App', ScopeKey: source.OwnerApp || ISSUES_DIGEST_OWNER_APP },
        { ScopeKind: 'Source', ScopeKey: source.SourceKey },
    ];
    const seenEntityKeys = new Set<string>();
    for (const entity of entities) {
        if (!entity) {
            continue;
        }
        const normalizedKey = NormalizeUUID(entity.ID);
        if (seenEntityKeys.has(normalizedKey)) {
            continue;
        }
        seenEntityKeys.add(normalizedKey);
        deps.push({ ScopeKind: 'Entity', ScopeKey: entity.ID });
    }
    return deps;
}

function parsePlainObjectConfig(rawJson: string | null | undefined): Record<string, unknown> | null {
    if (!rawJson?.trim()) {
        return {};
    }
    const parsed = SafeJSONParse<unknown>(rawJson);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
        return null;
    }
    return parsed as Record<string, unknown>;
}

function validateIssuesRecentConfig(source: RecordDigestTypeSourceLike): RecordDigestSourceValidationResultLike {
    const errors: string[] = [];
    const obj = parsePlainObjectConfig(source.ConfigurationJSON);
    if (!obj) {
        errors.push(`Source '${source.SourceKey}' ConfigurationJSON must be a JSON object.`);
        return { Valid: false, Errors: errors };
    }
    const allowedKeys = new Set(['lookbackDays', 'includeClosed']);
    for (const [k, v] of Object.entries(obj)) {
        if (!allowedKeys.has(k)) {
            errors.push(`Source '${source.SourceKey}' has unsupported configuration key '${k}'.`);
            continue;
        }
        if (
            k === 'lookbackDays' &&
            (typeof v !== 'number' || !Number.isInteger(v) || v < 1 || v > MAX_LOOKBACK_DAYS)
        ) {
            errors.push(
                `Source '${source.SourceKey}' lookbackDays must be an integer in [1, ${MAX_LOOKBACK_DAYS}].`,
            );
        } else if (k === 'includeClosed' && typeof v !== 'boolean') {
            errors.push(`Source '${source.SourceKey}' includeClosed must be a boolean.`);
        }
    }
    return { Valid: errors.length === 0, Errors: errors };
}

function parseAndValidateIssuesRecentConfig(source: RecordDigestTypeSourceLike): ResolvedIssuesRecentConfig {
    const validation = validateIssuesRecentConfig(source);
    if (!validation.Valid) {
        throw new Error(validation.Errors.join(' '));
    }
    const obj = parsePlainObjectConfig(source.ConfigurationJSON) ?? {};
    const lookbackDays =
        typeof obj['lookbackDays'] === 'number' ? obj['lookbackDays'] : DEFAULT_LOOKBACK_DAYS;
    const includeClosed = obj['includeClosed'] === true;
    return { lookbackDays, includeClosed };
}

function isSupportedTargetEntity(targetEntityName: string, expectedEntityName: string): boolean {
    return targetEntityName.trim().toLowerCase() === expectedEntityName.trim().toLowerCase();
}

function assertRunViewSuccess(
    res: { Success: boolean; ErrorMessage?: string },
    entityName: string,
    sourceKey: string,
): void {
    if (!res.Success) {
        throw new Error(
            `Record Digest source '${sourceKey}' failed querying '${entityName}': ${res.ErrorMessage ?? 'unknown error'}`,
        );
    }
}

function toSqlIsoTimestamp(epochMs: number): string {
    return new Date(epochMs).toISOString();
}

function evaluateSingleSlaTimer(
    dueAt: Date | string | null | undefined,
    completedAt: Date | string | null | undefined,
    closedAtMs: number | null,
    referenceEpochMs: number,
): { Indicator: IssueSlaIndicator; DueDateLabel: string; CompletedDateLabel: string | null } | null {
    const dueISO = parseDateISO(dueAt);
    const dueMs = parseEpochMs(dueISO);
    if (!dueISO || dueMs == null) {
        return null;
    }

    const completedISO = parseDateISO(completedAt);
    const completedMs = parseEpochMs(completedISO);
    // Never treat a completion timestamp after the reference clock (cutoff or now) as completed (M-06).
    const effectiveCompleted = completedMs != null && completedMs <= referenceEpochMs;
    if (effectiveCompleted && completedMs != null && completedISO) {
        return {
            Indicator: completedMs > dueMs ? 'Breached' : 'Met',
            DueDateLabel: dueISO.slice(0, 10),
            CompletedDateLabel: completedISO.slice(0, 10),
        };
    }

    // Terminal statuses stop SLA timers at ClosedAt (M-06): freeze evaluation at closure instead
    // of continuing to accumulate breaches after the issue closed.
    if (closedAtMs != null && closedAtMs <= referenceEpochMs) {
        return {
            Indicator: closedAtMs > dueMs ? 'Breached' : 'Met',
            DueDateLabel: dueISO.slice(0, 10),
            CompletedDateLabel: null,
        };
    }

    if (referenceEpochMs > dueMs) {
        return {
            Indicator: 'Breached',
            DueDateLabel: dueISO.slice(0, 10),
            CompletedDateLabel: null,
        };
    }
    if (dueMs - referenceEpochMs <= SLA_AT_RISK_WINDOW_MS) {
        return {
            Indicator: 'At Risk',
            DueDateLabel: dueISO.slice(0, 10),
            CompletedDateLabel: null,
        };
    }
    return {
        Indicator: 'On Track',
        DueDateLabel: dueISO.slice(0, 10),
        CompletedDateLabel: null,
    };
}

/**
 * Evaluates First Response and Resolution SLA status from FLS-projected issue fields
 * relative to `KnowledgeCutoffISO` (when provided) or `nowEpochMs`. Throws on malformed
 * non-empty `KnowledgeCutoffISO`.
 */
export function ComputeIssueSlaStatus(
    projectedFields: IssueDigestRow,
    knowledgeCutoffISO?: string | null,
    nowEpochMs: number = Date.now(),
): IssueSlaEvaluation {
    const cutoffMs = resolveKnowledgeCutoffMs(knowledgeCutoffISO);
    const referenceMs = cutoffMs ?? nowEpochMs;
    const closedMs = parseEpochMs(projectedFields.ClosedAt);

    const firstResponse = evaluateSingleSlaTimer(
        projectedFields.FirstResponseDueAt,
        projectedFields.FirstRespondedAt,
        closedMs,
        referenceMs,
    );
    const resolution = evaluateSingleSlaTimer(
        projectedFields.ResolutionDueAt,
        projectedFields.ResolvedAt,
        closedMs,
        referenceMs,
    );

    if (!firstResponse && !resolution) {
        return { Overall: null, FirstResponse: null, Resolution: null, Summary: null };
    }

    const indicators: IssueSlaIndicator[] = [];
    if (firstResponse) indicators.push(firstResponse.Indicator);
    if (resolution) indicators.push(resolution.Indicator);

    let overall: IssueSlaIndicator;
    if (indicators.includes('Breached')) {
        overall = 'Breached';
    } else if (indicators.includes('At Risk')) {
        overall = 'At Risk';
    } else if (indicators.every((i) => i === 'Met')) {
        overall = 'Met';
    } else {
        overall = 'On Track';
    }

    const details: string[] = [];
    if (firstResponse) {
        details.push(
            firstResponse.CompletedDateLabel
                ? `first response ${firstResponse.Indicator.toLowerCase()} (due ${firstResponse.DueDateLabel}, responded ${firstResponse.CompletedDateLabel})`
                : `first response ${firstResponse.Indicator.toLowerCase()} (due ${firstResponse.DueDateLabel})`,
        );
    }
    if (resolution) {
        details.push(
            resolution.CompletedDateLabel
                ? `resolution ${resolution.Indicator.toLowerCase()} (due ${resolution.DueDateLabel}, resolved ${resolution.CompletedDateLabel})`
                : `resolution ${resolution.Indicator.toLowerCase()} (due ${resolution.DueDateLabel})`,
        );
    }

    return {
        Overall: overall,
        FirstResponse: firstResponse?.Indicator ?? null,
        Resolution: resolution?.Indicator ?? null,
        Summary: `${overall} (${details.join('; ')})`,
    };
}

function buildIssueEvidenceItem(params: {
    context: RecordDigestCollectionContextLike;
    issueEntity: EntityInfo;
    rowId: string;
    fields: IssueDigestRow;
    roleLabel: string | null;
    accessRuleLabel: string;
    observedAtISO: string;
    nowEpochMs: number;
    cutoffMs: number | null;
}): RecordDigestEvidenceItemLike | null {
    const {
        context,
        issueEntity,
        rowId,
        fields,
        roleLabel,
        accessRuleLabel,
        observedAtISO,
        nowEpochMs,
        cutoffMs,
    } = params;

    const isHistorical = cutoffMs != null;
    const issueNumber = nonEmptyString(fields.IssueNumber);
    const title = nonEmptyString(fields.Title);
    const issueType = nonEmptyString(fields.IssueType);
    const status = nonEmptyString(fields.Status);
    const severity = nonEmptyString(fields.Severity);
    const priority = nonEmptyString(fields.Priority);
    const organization = nonEmptyString(fields.Organization);
    const reporterPerson = nonEmptyString(fields.ReporterPerson);
    const description = nonEmptyString(fields.Description);

    // H-02: `CommentsCount` and `IsCriticalEscalation` are live comment-table aggregates in
    // `vwIssues` without a date cutoff, so omit them in historical KnowledgeCutoffISO builds.
    const isCriticalEscalation = !isHistorical && isCriticalEscalationFlag(fields.IsCriticalEscalation);
    const commentsCount = !isHistorical ? parseNonNegativeInt(fields.CommentsCount) : null;

    // For historical builds, only emit `PredictedEscalationRiskBand` when `PredictedEscalationScoredAt`
    // proves the score was computed at or before the cutoff.
    const rawRiskBand = nonEmptyString(fields.PredictedEscalationRiskBand);
    const scoredAtMs = parseEpochMs(fields.PredictedEscalationScoredAt);
    const escalationRiskBand =
        !isHistorical || (scoredAtMs != null && scoredAtMs <= cutoffMs)
            ? rawRiskBand
            : null;

    const resolvedAtISO = parseDateISO(fields.ResolvedAt);
    const closedAtISO = parseDateISO(fields.ClosedAt);
    const sourceDateISO = parseDateISO(fields.__mj_UpdatedAt ?? fields.__mj_CreatedAt);

    const sla = ComputeIssueSlaStatus(fields, context.Profile.KnowledgeCutoffISO, nowEpochMs);

    const headingPrefix = issueNumber && title
        ? `${issueNumber}: ${title}`
        : (title ?? issueNumber ?? 'Issue');

    const parts: string[] = [];
    if (issueNumber) parts.push(`issue: ${issueNumber}`);
    if (roleLabel) parts.push(`role: ${roleLabel}`);
    if (issueType) parts.push(`type: ${issueType}`);
    if (status) parts.push(`status: ${status}`);
    if (severity) parts.push(`severity: ${severity}`);
    if (priority) parts.push(`priority: ${priority}`);
    if (organization) parts.push(`organization: ${organization}`);
    if (reporterPerson) parts.push(`reporter: ${reporterPerson}`);
    if (isCriticalEscalation && escalationRiskBand) {
        parts.push(`escalation: Critical Escalation (risk band: ${escalationRiskBand})`);
    } else if (isCriticalEscalation) {
        parts.push('escalation: Critical Escalation');
    } else if (escalationRiskBand) {
        parts.push(`escalation risk: ${escalationRiskBand}`);
    }
    if (sla.Summary) {
        parts.push(`SLA: ${sla.Summary}`);
    }
    if (commentsCount != null) {
        parts.push(`comments: ${commentsCount}`);
    }
    if (resolvedAtISO && !isAfterCutoffMs(resolvedAtISO, cutoffMs)) {
        parts.push(`resolved: ${resolvedAtISO.slice(0, 10)}`);
    }
    if (closedAtISO && !isAfterCutoffMs(closedAtISO, cutoffMs)) {
        parts.push(`closed: ${closedAtISO.slice(0, 10)}`);
    }
    if (description) {
        const snippet = SanitizeDigestEvidenceText(description, MAX_DESCRIPTION_SNIPPET_CHARS);
        if (snippet) {
            parts.push(`summary: ${snippet}`);
        }
    }
    // L-03: Preserve title-only projections (e.g. AllowedFields = ['ID', 'Title']) instead of
    // dropping the row when no auxiliary metadata columns were projected.
    if (parts.length === 0 && title) {
        parts.push(title);
    }

    const excerpt = SanitizeDigestEvidenceText(parts.join('; '));
    if (!excerpt) {
        return null;
    }

    const metadata: Record<string, unknown> = {};
    if (issueNumber) metadata['IssueNumber'] = issueNumber;
    if (issueType) metadata['IssueType'] = issueType;
    if (status) metadata['Status'] = status;
    if (severity) metadata['Severity'] = severity;
    if (priority) metadata['Priority'] = priority;
    if (roleLabel) metadata['Role'] = roleLabel;
    if (isCriticalEscalation) metadata['IsCriticalEscalation'] = true;
    if (escalationRiskBand) metadata['PredictedEscalationRiskBand'] = escalationRiskBand;
    if (sla.Overall) metadata['SlaStatus'] = sla.Overall;
    if (sla.FirstResponse) metadata['FirstResponseSla'] = sla.FirstResponse;
    if (sla.Resolution) metadata['ResolutionSla'] = sla.Resolution;
    if (commentsCount != null) metadata['CommentsCount'] = commentsCount;

    const locator = `${ENTITY_ISSUES}:${rowId}`;
    return {
        EvidenceID: `${context.Source.SourceKey}:${rowId}`,
        SourceKey: context.Source.SourceKey,
        SourceKind: context.Source.Kind,
        OwnerApp: context.Source.OwnerApp || ISSUES_DIGEST_OWNER_APP,
        SourceEntityID: issueEntity.ID,
        SourceEntityName: issueEntity.Name,
        SourceRecordID: rowId,
        EvidenceLocator: locator,
        Title: SanitizeDigestEvidenceText(headingPrefix, 200),
        ExcerptText: excerpt,
        SourceDateISO: sourceDateISO,
        ObservedAtISO: observedAtISO,
        TrustTier: context.Source.TrustTier,
        IdentityStatus: 'Internal',
        ConfidenceScore: 1.0,
        AccessRuleLabel: accessRuleLabel,
        ContentFingerprint: computeContentFingerprint(locator, excerpt, sourceDateISO),
        Metadata: Object.keys(metadata).length > 0 ? metadata : undefined,
    };
}

function buildDateWindowClauses(
    config: ResolvedIssuesRecentConfig,
    cutoffMs: number | null,
    nowEpochMs: number,
): { Clauses: string[]; LookbackFloorMs: number } {
    const anchorMs = cutoffMs ?? nowEpochMs;
    const lookbackFloorMs = anchorMs - config.lookbackDays * MS_PER_DAY;

    const clauses: string[] = [];
    if (!config.includeClosed) {
        clauses.push('ClosedAt IS NULL');
    }
    clauses.push(
        `(__mj_UpdatedAt IS NULL OR __mj_UpdatedAt >= '${EscapeSQLString(toSqlIsoTimestamp(lookbackFloorMs))}')`,
    );
    if (cutoffMs != null) {
        const cutoffSql = EscapeSQLString(toSqlIsoTimestamp(cutoffMs));
        clauses.push(`(__mj_UpdatedAt IS NULL OR __mj_UpdatedAt <= '${cutoffSql}')`);
        clauses.push(`(__mj_CreatedAt IS NULL OR __mj_CreatedAt <= '${cutoffSql}')`);
    }
    return { Clauses: clauses, LookbackFloorMs: lookbackFloorMs };
}

function matchesRawDateAndCloseGuards(
    raw: IssueDigestRow,
    includeClosed: boolean,
    lookbackFloorMs: number,
    cutoffMs: number | null,
): boolean {
    if (!includeClosed && parseDateISO(raw.ClosedAt) != null) {
        return false;
    }
    const rawUpdatedISO = parseDateISO(raw.__mj_UpdatedAt);
    const rawCreatedISO = parseDateISO(raw.__mj_CreatedAt);
    if (isAfterCutoffMs(rawUpdatedISO, cutoffMs) || isAfterCutoffMs(rawCreatedISO, cutoffMs)) {
        return false;
    }
    const activityISO = rawUpdatedISO ?? rawCreatedISO;
    if (activityISO) {
        const ts = Date.parse(activityISO);
        if (Number.isFinite(ts) && ts < lookbackFloorMs) {
            return false;
        }
    }
    return true;
}

function resolveOrgLinkRole(
    fields: IssueDigestRow,
    targetOrgId: string,
    orgEntityId: string | null,
): string | null {
    const fieldOrgId = nonEmptyString(fields.OrganizationID);
    const fieldSourceEntityId = nonEmptyString(fields.SourceEntityID);
    const fieldSourceUuid = nonEmptyString(fields.SourceRecordUUID) ?? nonEmptyString(fields.SourceRecordID);

    const isDirectOrg = fieldOrgId != null && UUIDsEqual(fieldOrgId, targetOrgId);
    const isSourceOrg =
        orgEntityId != null &&
        fieldSourceEntityId != null &&
        UUIDsEqual(fieldSourceEntityId, orgEntityId) &&
        fieldSourceUuid != null &&
        UUIDsEqual(fieldSourceUuid, targetOrgId);

    if (isDirectOrg && isSourceOrg) {
        return 'Organization & Subject';
    }
    if (isDirectOrg) {
        return 'Organization';
    }
    if (isSourceOrg) {
        return 'Subject Organization';
    }
    return null;
}

function resolvePersonLinkRole(
    fields: IssueDigestRow,
    targetPersonId: string,
    personEntityId: string | null,
): string | null {
    const fieldReporterId = nonEmptyString(fields.ReporterPersonID);
    const fieldAssigneeEntityId = nonEmptyString(fields.AssigneeEntityID);
    const fieldAssigneeUuid = nonEmptyString(fields.AssigneeRecordUUID) ?? nonEmptyString(fields.AssigneeRecordID);

    const isReporter = fieldReporterId != null && UUIDsEqual(fieldReporterId, targetPersonId);
    const isAssignee =
        personEntityId != null &&
        fieldAssigneeEntityId != null &&
        UUIDsEqual(fieldAssigneeEntityId, personEntityId) &&
        fieldAssigneeUuid != null &&
        UUIDsEqual(fieldAssigneeUuid, targetPersonId);

    if (isReporter && isAssignee) {
        return 'Reporter & Assignee';
    }
    if (isReporter) {
        return 'Reporter';
    }
    if (isAssignee) {
        return 'Assignee';
    }
    return null;
}

/**
 * Collects recent `MJ_BizApps_Issues: Issues` directly linked to a target
 * `MJ_BizApps_Common: Organizations` record via `OrganizationID` or polymorphic
 * `(SourceEntityID, SourceRecordUUID)` under strict RLS/FLS, cumulative examined-record
 * budgets, centralized deadline enforcement, and cutoff-aware SLA status computation.
 */
export class IssuesOrgRecentDigestProvider implements RecordDigestSourceProviderContract {
    public readonly ProviderKey = ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT;
    public readonly ProviderVersion = '1.0.0';
    public readonly SupportedKinds = ['Plugin'] as const;

    public ValidateConfiguration(source: RecordDigestTypeSourceLike): RecordDigestSourceValidationResultLike {
        return validateIssuesRecentConfig(source);
    }

    public async Estimate(context: RecordDigestCollectionContextLike): Promise<RecordDigestSourceEstimateLike> {
        const budget = resolveEffectiveBudget(context);
        return { EstimatedCostUSD: 0, EstimatedRecords: budget.SourceCap, MaxPossibleCostUSD: 0 };
    }

    public async Collect(context: RecordDigestCollectionContextLike): Promise<RecordDigestCollectionResultLike> {
        if (!isSupportedTargetEntity(context.TargetEntityName, ENTITY_ORGANIZATIONS)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (!IsValidUUID(context.TargetRecordID) || isRecordExcluded(context.TargetRecordID, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        const config = parseAndValidateIssuesRecentConfig(context.Source);
        const cutoffMs = resolveKnowledgeCutoffMs(context.Profile.KnowledgeCutoffISO);

        const budget = resolveEffectiveBudget(context);
        if (budget.LimitHit || budget.SourceCap <= 0) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0, LimitHit: budget.LimitHit };
        }
        if (isEntityExcluded(ENTITY_ISSUES, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        const issueEntity = resolveReadableEntity(context.Provider, ENTITY_ISSUES, context.BuildUser);
        if (!issueEntity) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        const revDeps = buildRevocationDependencies(context.Source, [issueEntity]);
        const orgEntityId =
            context.Provider.EntityByName(ENTITY_ORGANIZATIONS)?.ID ??
            (IsValidUUID(context.TargetEntityID) ? context.TargetEntityID : null);
        const safeTargetId = EscapeSQLString(context.TargetRecordID);
        const ownershipClause =
            orgEntityId && IsValidUUID(orgEntityId)
                ? `(OrganizationID = '${safeTargetId}' OR (SourceEntityID = '${EscapeSQLString(orgEntityId)}' AND SourceRecordUUID = '${safeTargetId}'))`
                : `OrganizationID = '${safeTargetId}'`;

        const nowEpochMs = Date.now();
        const { Clauses: windowClauses, LookbackFloorMs } = buildDateWindowClauses(
            config,
            cutoffMs,
            nowEpochMs,
        );
        const extraFilter = [ownershipClause, ...windowClauses].join(' AND ');
        const rv = RunView.FromMetadataProvider(context.Provider);

        // H3: Check deadline immediately before dispatching the awaited RunView call.
        if (isDeadlineExpired(context)) {
            return {
                Evidence: [],
                HeldCandidates: [],
                CostUSD: 0,
                RecordsExamined: 0,
                LimitHit: 'Time Limit',
                RevocationDependencies: revDeps,
            };
        }

        const res = await rv.RunView<IssueDigestRow>(
            {
                EntityName: ENTITY_ISSUES,
                Fields: [...ISSUE_SELECT_FIELDS],
                ExtraFilter: extraFilter,
                OrderBy: '__mj_UpdatedAt DESC, __mj_CreatedAt DESC, ID ASC',
                MaxRows: budget.SourceCap,
                SkipTotalRowCount: true,
                CacheLocal: false,
                ResultType: 'simple',
            },
            context.BuildUser,
        );
        // M1 before H3: Propagate RunView errors explicitly rather than masking them as Time Limit.
        assertRunViewSuccess(res, ENTITY_ISSUES, context.Source.SourceKey);
        if (isDeadlineExpired(context)) {
            return {
                Evidence: [],
                HeldCandidates: [],
                CostUSD: 0,
                RecordsExamined: 0,
                LimitHit: 'Time Limit',
                RevocationDependencies: revDeps,
            };
        }

        const observedAtISO = new Date(nowEpochMs).toISOString();
        const evidence: RecordDigestEvidenceItemLike[] = [];
        const rows = res.Results ?? [];
        // L-01: Bounded indexed loop prevents reading even one element beyond budget.SourceCap.
        const loopLimit = Math.min(rows.length, budget.SourceCap);
        let examined = 0;
        let timeExpired = false;

        for (let i = 0; i < loopLimit; i++) {
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            const raw = rows[i];
            examined += 1;

            const rowId = nonEmptyString(raw.ID);
            if (!rowId || isRecordExcluded(rowId, context)) {
                continue;
            }
            const rawReporterId = nonEmptyString(raw.ReporterPersonID);
            const rawAssigneeId = nonEmptyString(raw.AssigneeRecordUUID) ?? nonEmptyString(raw.AssigneeRecordID);
            const rawOrgId = nonEmptyString(raw.OrganizationID);
            if (
                isRecordExcluded(rawReporterId, context) ||
                isRecordExcluded(rawAssigneeId, context) ||
                (rawOrgId && !UUIDsEqual(rawOrgId, context.TargetRecordID) && isRecordExcluded(rawOrgId, context))
            ) {
                continue;
            }
            if (!matchesRawDateAndCloseGuards(raw, config.includeClosed, LookbackFloorMs, cutoffMs)) {
                continue;
            }

            const fields = projectAllowedIssueFields(context.Provider, issueEntity, raw, context.BuildUser, context.AllowedFields);
            const roleLabel = resolveOrgLinkRole(fields, context.TargetRecordID, orgEntityId);
            const item = buildIssueEvidenceItem({
                context,
                issueEntity,
                rowId,
                fields,
                roleLabel,
                accessRuleLabel: 'BizApps Issues Organization Issue (RLS + FLS)',
                observedAtISO,
                nowEpochMs,
                cutoffMs,
            });
            // H3: Re-check deadline before accepting evidence produced by this iteration.
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            if (item) {
                evidence.push(item);
            }
        }

        // H3: Final deadline check before returning.
        if (!timeExpired && isDeadlineExpired(context)) {
            timeExpired = true;
        }

        return {
            Evidence: evidence,
            HeldCandidates: [],
            CostUSD: 0,
            RecordsExamined: examined,
            LimitHit: resolvePostCollectionLimitHit(timeExpired, examined, budget),
            RevocationDependencies: revDeps,
        };
    }
}

/**
 * Collects recent `MJ_BizApps_Issues: Issues` reported by or polymorphically assigned to a
 * target `MJ_BizApps_Common: People` record via `ReporterPersonID` or
 * `(AssigneeEntityID, AssigneeRecordUUID)` under strict RLS/FLS, cumulative examined-record
 * budgets, centralized deadline enforcement, and cutoff-aware SLA status computation.
 */
export class IssuesPersonRecentDigestProvider implements RecordDigestSourceProviderContract {
    public readonly ProviderKey = ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT;
    public readonly ProviderVersion = '1.0.0';
    public readonly SupportedKinds = ['Plugin'] as const;

    public ValidateConfiguration(source: RecordDigestTypeSourceLike): RecordDigestSourceValidationResultLike {
        return validateIssuesRecentConfig(source);
    }

    public async Estimate(context: RecordDigestCollectionContextLike): Promise<RecordDigestSourceEstimateLike> {
        const budget = resolveEffectiveBudget(context);
        return { EstimatedCostUSD: 0, EstimatedRecords: budget.SourceCap, MaxPossibleCostUSD: 0 };
    }

    public async Collect(context: RecordDigestCollectionContextLike): Promise<RecordDigestCollectionResultLike> {
        if (!isSupportedTargetEntity(context.TargetEntityName, ENTITY_PEOPLE)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        if (!IsValidUUID(context.TargetRecordID) || isRecordExcluded(context.TargetRecordID, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        const config = parseAndValidateIssuesRecentConfig(context.Source);
        const cutoffMs = resolveKnowledgeCutoffMs(context.Profile.KnowledgeCutoffISO);

        const budget = resolveEffectiveBudget(context);
        if (budget.LimitHit || budget.SourceCap <= 0) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0, LimitHit: budget.LimitHit };
        }
        if (isEntityExcluded(ENTITY_ISSUES, context)) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }
        const issueEntity = resolveReadableEntity(context.Provider, ENTITY_ISSUES, context.BuildUser);
        if (!issueEntity) {
            return { Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 };
        }

        const revDeps = buildRevocationDependencies(context.Source, [issueEntity]);
        const personEntityId =
            context.Provider.EntityByName(ENTITY_PEOPLE)?.ID ??
            (IsValidUUID(context.TargetEntityID) ? context.TargetEntityID : null);
        const safeTargetId = EscapeSQLString(context.TargetRecordID);
        const ownershipClause =
            personEntityId && IsValidUUID(personEntityId)
                ? `(ReporterPersonID = '${safeTargetId}' OR (AssigneeEntityID = '${EscapeSQLString(personEntityId)}' AND AssigneeRecordUUID = '${safeTargetId}'))`
                : `ReporterPersonID = '${safeTargetId}'`;

        const nowEpochMs = Date.now();
        const { Clauses: windowClauses, LookbackFloorMs } = buildDateWindowClauses(
            config,
            cutoffMs,
            nowEpochMs,
        );
        const extraFilter = [ownershipClause, ...windowClauses].join(' AND ');
        const rv = RunView.FromMetadataProvider(context.Provider);

        // H3: Check deadline immediately before dispatching the awaited RunView call.
        if (isDeadlineExpired(context)) {
            return {
                Evidence: [],
                HeldCandidates: [],
                CostUSD: 0,
                RecordsExamined: 0,
                LimitHit: 'Time Limit',
                RevocationDependencies: revDeps,
            };
        }

        const res = await rv.RunView<IssueDigestRow>(
            {
                EntityName: ENTITY_ISSUES,
                Fields: [...ISSUE_SELECT_FIELDS],
                ExtraFilter: extraFilter,
                OrderBy: '__mj_UpdatedAt DESC, __mj_CreatedAt DESC, ID ASC',
                MaxRows: budget.SourceCap,
                SkipTotalRowCount: true,
                CacheLocal: false,
                ResultType: 'simple',
            },
            context.BuildUser,
        );
        // M1 before H3: Propagate RunView errors explicitly rather than masking them as Time Limit.
        assertRunViewSuccess(res, ENTITY_ISSUES, context.Source.SourceKey);
        if (isDeadlineExpired(context)) {
            return {
                Evidence: [],
                HeldCandidates: [],
                CostUSD: 0,
                RecordsExamined: 0,
                LimitHit: 'Time Limit',
                RevocationDependencies: revDeps,
            };
        }

        const observedAtISO = new Date(nowEpochMs).toISOString();
        const evidence: RecordDigestEvidenceItemLike[] = [];
        const rows = res.Results ?? [];
        // L-01: Bounded indexed loop prevents reading even one element beyond budget.SourceCap.
        const loopLimit = Math.min(rows.length, budget.SourceCap);
        let examined = 0;
        let timeExpired = false;

        for (let i = 0; i < loopLimit; i++) {
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            const raw = rows[i];
            examined += 1;

            const rowId = nonEmptyString(raw.ID);
            if (!rowId || isRecordExcluded(rowId, context)) {
                continue;
            }
            const rawOrgId = nonEmptyString(raw.OrganizationID);
            const rawReporterId = nonEmptyString(raw.ReporterPersonID);
            const rawAssigneeId = nonEmptyString(raw.AssigneeRecordUUID) ?? nonEmptyString(raw.AssigneeRecordID);
            const rawSourceId = nonEmptyString(raw.SourceRecordUUID) ?? nonEmptyString(raw.SourceRecordID);
            if (
                isRecordExcluded(rawOrgId, context) ||
                (rawReporterId && !UUIDsEqual(rawReporterId, context.TargetRecordID) && isRecordExcluded(rawReporterId, context)) ||
                (rawAssigneeId && !UUIDsEqual(rawAssigneeId, context.TargetRecordID) && isRecordExcluded(rawAssigneeId, context)) ||
                (rawSourceId && !UUIDsEqual(rawSourceId, context.TargetRecordID) && isRecordExcluded(rawSourceId, context))
            ) {
                continue;
            }
            if (!matchesRawDateAndCloseGuards(raw, config.includeClosed, LookbackFloorMs, cutoffMs)) {
                continue;
            }

            const fields = projectAllowedIssueFields(context.Provider, issueEntity, raw, context.BuildUser, context.AllowedFields);
            const roleLabel = resolvePersonLinkRole(fields, context.TargetRecordID, personEntityId);
            const item = buildIssueEvidenceItem({
                context,
                issueEntity,
                rowId,
                fields,
                roleLabel,
                accessRuleLabel: 'BizApps Issues Person Issue (RLS + FLS)',
                observedAtISO,
                nowEpochMs,
                cutoffMs,
            });
            // H3: Re-check deadline before accepting evidence produced by this iteration.
            if (isDeadlineExpired(context)) {
                timeExpired = true;
                break;
            }
            if (item) {
                evidence.push(item);
            }
        }

        // H3: Final deadline check before returning.
        if (!timeExpired && isDeadlineExpired(context)) {
            timeExpired = true;
        }

        return {
            Evidence: evidence,
            HeldCandidates: [],
            CostUSD: 0,
            RecordsExamined: examined,
            LimitHit: resolvePostCollectionLimitHit(timeExpired, examined, budget),
            RevocationDependencies: revDeps,
        };
    }
}

/** Instantiates all BizApps Issues Record Digest source providers. */
export function CreateIssuesRecordDigestProviders(): readonly RecordDigestSourceProviderContract[] {
    return [
        new IssuesOrgRecentDigestProvider(),
        new IssuesPersonRecentDigestProvider(),
    ];
}

function isRegistryLike(candidate: unknown): candidate is RecordDigestSourceProviderRegistryLike {
    return (
        typeof candidate === 'object' &&
        candidate !== null &&
        'Register' in candidate &&
        typeof (candidate as { Register: unknown }).Register === 'function'
    );
}

function getPendingProviderMap(store: Record<string, unknown>): Map<string, RecordDigestSourceProviderContract> {
    const existing = store[PENDING_PROVIDERS_GLOBAL_KEY];
    if (existing instanceof Map) {
        return existing as Map<string, RecordDigestSourceProviderContract>;
    }
    const created = new Map<string, RecordDigestSourceProviderContract>();
    store[PENDING_PROVIDERS_GLOBAL_KEY] = created;
    return created;
}

function drainPendingProviders(
    store: Record<string, unknown>,
    registry: RecordDigestSourceProviderRegistryLike,
): void {
    const pending = store[PENDING_PROVIDERS_GLOBAL_KEY];
    if (!(pending instanceof Map) || pending.size === 0) {
        return;
    }
    const snapshot = Array.from(pending.entries());
    for (const [key, provider] of snapshot) {
        registry.Register(provider);
        pending.delete(key);
    }
}

/**
 * Installs a transparent, ES2022-class-field-safe hook on the global singleton store so
 * OpenApp providers registered BEFORE `RecordDigestSourceProviderRegistry.Instance` is first
 * constructed are drained automatically on the first lookup or microtask (H1).
 */
function attachDeferredRegistryDrain(
    store: Record<string, unknown>,
    registry: RecordDigestSourceProviderRegistryLike,
): void {
    const drain = (): void => {
        drainPendingProviders(store, registry);
    };
    const origGet = registry.Get?.bind(registry);
    const origHas = registry.Has?.bind(registry);
    const origList = registry.List?.bind(registry);
    const origResolve = registry.ResolveForSource?.bind(registry);

    if (origGet) {
        registry.Get = (providerKey: string) => {
            drain();
            return origGet(providerKey);
        };
    }
    if (origHas) {
        registry.Has = (providerKey: string) => {
            drain();
            return origHas(providerKey);
        };
    }
    if (origList) {
        registry.List = () => {
            drain();
            return origList();
        };
    }
    if (origResolve) {
        registry.ResolveForSource = (source: RecordDigestTypeSourceLike) => {
            drain();
            return origResolve(source);
        };
    }
    queueMicrotask(drain);
}

function installLateRegistryHook(store: Record<string, unknown>): void {
    if (store[REGISTRY_HOOK_GLOBAL_KEY]) {
        return;
    }
    const descriptor = Object.getOwnPropertyDescriptor(store, REGISTRY_SINGLETON_GLOBAL_KEY);
    if (descriptor && descriptor.configurable === false) {
        return;
    }
    let currentValue: unknown = store[REGISTRY_SINGLETON_GLOBAL_KEY];
    Object.defineProperty(store, REGISTRY_SINGLETON_GLOBAL_KEY, {
        configurable: true,
        enumerable: true,
        get(): unknown {
            return currentValue;
        },
        set(nextValue: unknown): void {
            currentValue = nextValue;
            if (isRegistryLike(nextValue)) {
                Object.defineProperty(store, REGISTRY_SINGLETON_GLOBAL_KEY, {
                    value: nextValue,
                    writable: true,
                    enumerable: true,
                    configurable: true,
                });
                delete store[REGISTRY_HOOK_GLOBAL_KEY];
                attachDeferredRegistryDrain(store, nextValue);
            }
        },
    });
    store[REGISTRY_HOOK_GLOBAL_KEY] = true;
}

/**
 * Registers all BizApps Issues Record Digest providers into the provided registry or the live
 * `RecordDigestSourceProviderRegistry` singleton in `GetGlobalObjectStore()`. When invoked
 * before the core registry initializes, queues the providers and hooks registry creation so
 * all providers drain automatically without startup-order sensitivity (H1).
 */
export function RegisterIssuesRecordDigestProviders(
    registry?: RecordDigestSourceProviderRegistryLike,
): readonly RecordDigestSourceProviderContract[] {
    const providers = CreateIssuesRecordDigestProviders();
    if (registry) {
        for (const provider of providers) {
            registry.Register(provider);
        }
        return providers;
    }

    const store = GetGlobalObjectStore();
    if (!store) {
        return providers;
    }

    const liveRegistry = store[REGISTRY_SINGLETON_GLOBAL_KEY];
    if (isRegistryLike(liveRegistry)) {
        drainPendingProviders(store, liveRegistry);
        for (const provider of providers) {
            liveRegistry.Register(provider);
        }
        return providers;
    }

    const pending = getPendingProviderMap(store);
    for (const provider of providers) {
        pending.set(provider.ProviderKey.trim().toLowerCase(), provider);
    }
    installLateRegistryHook(store);
    return providers;
}

/** Server bootstrap entrypoint invoked by `LoadBizAppsIssuesServer()`. */
export function LoadIssuesRecordDigestProviders(): void {
    RegisterIssuesRecordDigestProviders();
}
