import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntityInfo, IMetadataProvider, UserInfo } from '@memberjunction/core';
import { RunView } from '@memberjunction/core';
import { BaseSingleton, GetGlobalObjectStore, IsValidUUID, NormalizeUUID, UUIDsEqual } from '@memberjunction/global';
import type { mjBizAppsIssuesIssueEntity } from '@mj-biz-apps/issues-entities';
import {
    ComputeIssueSlaStatus,
    CreateIssuesRecordDigestProviders,
    ISSUES_DIGEST_OWNER_APP,
    ISSUES_DIGEST_PROVIDER_KEYS,
    ISSUES_DIGEST_TYPE_IDS,
    IssuesOrgRecentDigestProvider,
    IssuesPersonRecentDigestProvider,
    RegisterIssuesRecordDigestProviders,
    SanitizeDigestEvidenceText,
    type IssueDigestRow,
    type RecordDigestCollectionContextLike,
    type RecordDigestSourceProviderContract,
    type RecordDigestTypeSourceLike,
} from '../custom/record-digest-providers.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = join(__dirname, '..', '..', '..', '..');

// Synthetic International Cheese Federation (more-cheese) fixture IDs
const ORG_OSTERGAARD_ID = 'F0216BE5-58B9-58CF-9906-8B29B4284A40';
const PERSON_TOM_REYES_ID = '8A87AB15-2766-52DB-8B17-10F08727BE37';
const PERSON_LIV_CHEVALIER_ID = 'C94BDCF1-D9BC-5A0B-A944-278E6D4D6C5B';
const PERSON_BOB_KOWALSKI_ID = '8090D46F-6D4D-54FE-B90B-8541EEF33569';
const PERSON_DAMIEN_QUILL_IVES_ID = 'E8ABB3D2-116F-549C-A214-9BF70988FFBF';
const PERSON_JING_FONSECA_ID = '18514560-40CA-5819-A3D6-B162641141CF';

const ISSUE_MC_0116_ID = '14FDB3E1-98BD-56B1-B5E4-DB4185F7FF2A';
const ISSUE_MC_0117_ID = '5ABD6B5F-07BF-5531-AEEE-31D2F413EE3E';
const ISSUE_MC_0131_ID = '17DA8DC2-ED6C-5E48-A9AD-2D74A5108AEF';
const ISSUE_CLOSED_ID = 'BE90AFD1-F2E1-5310-8035-06EBDDC0D18C';
const ISSUE_FUTURE_ID = '88888888-1111-4222-8333-444444444444';
const ISSUE_STALE_ID = '77777777-1111-4222-8333-444444444444';

const ENTITY_IDS: Record<string, string> = {
    'MJ_BizApps_Common: People': 'E1000000-0000-4000-8000-000000000001',
    'MJ_BizApps_Common: Organizations': 'E1000000-0000-4000-8000-000000000002',
    'MJ_BizApps_Issues: Issues': 'E2000000-0000-4000-8000-000000000001',
};

function makeMockUser(id = 'U1000000-0000-4000-8000-000000000001'): UserInfo {
    const user: Partial<UserInfo> = {
        ID: id,
        Name: 'ICF Member Analyst',
        Email: 'analyst@morecheese.example',
        Type: 'User',
        IsActive: true,
        UserRoles: [{ RoleID: 'R1000000-0000-4000-8000-000000000001', Role: 'UI' } as UserInfo['UserRoles'][number]],
    };
    return user as UserInfo;
}

/**
 * Faithful EntityInfo fixture implementing the exact FLS hooks consumed by
 * `@memberjunction/core`'s `ProjectEntityValuesForUser` across both 6.3.0-edge.4
 * (`FieldLevelSecurityApplies` + `GetDeniedReadFields`) and MJ `next`
 * (`EffectiveReadFieldSecurityApplies` + `GetEffectiveDeniedReadFields`).
 */
function makeMockEntity(
    name: string,
    opts?: { canRead?: boolean; deniedReadFields?: string[] },
): EntityInfo {
    const canRead = opts?.canRead ?? true;
    const deniedSet = new Set((opts?.deniedReadFields ?? []).map((f) => f.toLowerCase()));
    const stub = {
        ID: ENTITY_IDS[name] ?? 'E9999999-0000-4000-8000-000000000000',
        Name: name,
        Fields: [],
        FieldLevelSecurityApplies: deniedSet.size > 0,
        EffectiveReadFieldSecurityApplies: deniedSet.size > 0,
        GetDeniedReadFields: (_user?: UserInfo) => deniedSet,
        GetEffectiveDeniedReadFields(this: { GetDeniedReadFields: (user: UserInfo) => Set<string> }, user: UserInfo) {
            return this.GetDeniedReadFields(user);
        },
        GetUserPermisions: () => ({ CanRead: canRead, CanCreate: false, CanUpdate: false, CanDelete: false }),
    };
    return stub as unknown as EntityInfo;
}

function makeMockProvider(entities: Record<string, EntityInfo>): IMetadataProvider {
    const list = Object.values(entities);
    const byName = new Map(Object.entries(entities).map(([k, v]) => [k.toLowerCase(), v]));
    const stub = {
        Entities: list,
        EntityByName: (name: string) => byName.get(name.toLowerCase()),
        EntityByID: (id: string) => list.find((e) => UUIDsEqual(e.ID, id)),
    };
    return stub as unknown as IMetadataProvider;
}

function makeContext(overrides: Partial<RecordDigestCollectionContextLike> & {
    Source: RecordDigestTypeSourceLike;
    Provider: IMetadataProvider;
}): RecordDigestCollectionContextLike {
    const targetEntityName = overrides.TargetEntityName ?? 'MJ_BizApps_Common: Organizations';
    const isOrg = targetEntityName === 'MJ_BizApps_Common: Organizations';
    return {
        DigestType: {
            ID: isOrg ? ISSUES_DIGEST_TYPE_IDS.ORGANIZATION_PROFILE : ISSUES_DIGEST_TYPE_IDS.PERSON_PROFESSIONAL,
            TypeKey: isOrg ? 'common.organization.profile' : 'common.person.professional',
            Name: isOrg ? 'Organization Profile Dossier' : 'Person Professional Dossier',
            Purpose: 'ICF dossier',
            OwnerApp: 'BizApps Common',
        },
        TargetEntityID: ENTITY_IDS[targetEntityName] ?? ENTITY_IDS['MJ_BizApps_Common: Organizations'],
        TargetEntityName: targetEntityName,
        TargetRecordID: isOrg ? ORG_OSTERGAARD_ID : PERSON_TOM_REYES_ID,
        TargetRecordFields: isOrg
            ? { Name: 'Ostergaard Farmstead Creamery' }
            : { DisplayName: 'Tom Reyes' },
        BuildUser: makeMockUser(),
        ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
        Limits: {
            MaxCostUSD: 0.35,
            MaxDurationSeconds: 45,
            MaxDepth: 2,
            MaxRecords: 50,
            IdentityMatchThreshold: 0.85,
        },
        RemainingCostUSD: 0.35,
        RemainingRecords: 50,
        DeadlineEpochMs: Date.now() + 30_000,
        Profile: {
            Purpose: 'ICF dossier',
            ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
        },
        AllowedFields: [],
        ...overrides,
    };
}

/**
 * Mirrors MJ core's ES2022 `RecordDigestSourceProviderRegistry extends BaseSingleton` where
 * `super()` publishes `this` to `GetGlobalObjectStore()` BEFORE `private readonly providersByKey`
 * field initializers execute.
 */
class RecordDigestSourceProviderRegistry extends BaseSingleton<RecordDigestSourceProviderRegistry> {
    private readonly providersByKey = new Map<string, RecordDigestSourceProviderContract>();

    protected constructor() {
        super();
    }

    public static get Instance(): RecordDigestSourceProviderRegistry {
        return super.getInstance<RecordDigestSourceProviderRegistry>();
    }

    public Register(provider: RecordDigestSourceProviderContract): void {
        this.providersByKey.set(provider.ProviderKey.trim().toLowerCase(), provider);
    }

    public Get(providerKey: string): RecordDigestSourceProviderContract | undefined {
        return this.providersByKey.get(providerKey.trim().toLowerCase());
    }

    public Has(providerKey: string): boolean {
        return this.providersByKey.has(providerKey.trim().toLowerCase());
    }

    public List(): RecordDigestSourceProviderContract[] {
        return Array.from(this.providersByKey.values()).sort((a, b) => a.ProviderKey.localeCompare(b.ProviderKey));
    }

    public ResolveForSource(source: RecordDigestTypeSourceLike): RecordDigestSourceProviderContract | undefined {
        const key = source.ProviderKey?.trim();
        return key ? this.Get(key) : undefined;
    }
}

describe('BizApps Issues Record Digest metadata & source providers', () => {
    let runViewMock: ReturnType<typeof vi.fn>;

    beforeEach(() => {
        runViewMock = vi.fn();
        vi.spyOn(RunView, 'FromMetadataProvider').mockReturnValue({
            RunView: runViewMock,
        } as unknown as RunView);
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        const store = GetGlobalObjectStore();
        if (store) {
            delete store['___SINGLETON__RecordDigestSourceProviderRegistry'];
            delete store['___MJ_RECORD_DIGEST_PENDING_PROVIDERS__'];
            delete store['___MJ_RECORD_DIGEST_REGISTRY_HOOK_INSTALLED__'];
        }
    });

    it('declares valid Record Digest Type Sources metadata with unique UUIDs, sync ordering, and passing provider validation', () => {
        const syncConfig = JSON.parse(readFileSync(join(REPO_ROOT, 'metadata', '.mj-sync.json'), 'utf8')) as {
            directoryOrder: string[];
        };
        expect(syncConfig.directoryOrder).toContain('record-digest-type-sources');

        const folderSync = JSON.parse(
            readFileSync(join(REPO_ROOT, 'metadata', 'record-digest-type-sources', '.mj-sync.json'), 'utf8'),
        ) as { entity: string };
        expect(folderSync.entity).toBe('MJ: Record Digest Type Sources');

        const sources = JSON.parse(
            readFileSync(
                join(REPO_ROOT, 'metadata', 'record-digest-type-sources', '.issues-record-digest-sources.json'),
                'utf8',
            ),
        ) as Array<{ fields: Record<string, unknown>; primaryKey: { ID: string } }>;
        expect(sources).toHaveLength(2);

        const normalizedIds = sources.map((r) => NormalizeUUID(r.primaryKey.ID));
        expect(new Set(normalizedIds).size).toBe(2);
        for (const row of sources) {
            expect(IsValidUUID(row.primaryKey.ID)).toBe(true);
            expect(row.fields['OwnerApp']).toBe(ISSUES_DIGEST_OWNER_APP);
            expect(row.fields['Kind']).toBe('Plugin');
            expect(row.fields['SourceEntityID']).toBe('@lookup:MJ: Entities.Name=MJ_BizApps_Issues: Issues');
            expect(row.fields['Sequence']).toBe(70);
            expect(row.fields['TrustTier']).toBe('High');
            expect(row.fields['MaxRecords']).toBe(15);
            expect(row.fields['MaxDepth']).toBe(1);
            expect(row.fields['MaxCostUSD']).toBe(0);

            const allowedFields = JSON.parse(String(row.fields['AllowedFieldsJSON'])) as string[];
            expect(Array.isArray(allowedFields) && allowedFields.length > 0).toBe(true);
            expect(allowedFields).toContain('PredictedEscalationScoredAt');
            expect(allowedFields).not.toContain('ReporterEmail');
        }

        const byKey = new Map(sources.map((s) => [String(s.fields['SourceKey']), s]));
        expect(byKey.get(ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT)?.fields['RecordDigestTypeID']).toBe(
            ISSUES_DIGEST_TYPE_IDS.ORGANIZATION_PROFILE,
        );
        expect(byKey.get(ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT)?.fields['RecordDigestTypeID']).toBe(
            ISSUES_DIGEST_TYPE_IDS.PERSON_PROFESSIONAL,
        );

        const providersByKey = new Map(
            CreateIssuesRecordDigestProviders().map((p) => [p.ProviderKey, p]),
        );
        for (const row of sources) {
            const pKey = String(row.fields['ProviderKey']);
            const provider = providersByKey.get(pKey);
            expect(provider, `Missing provider for ${pKey}`).toBeDefined();
            const validation = provider!.ValidateConfiguration({
                SourceKey: String(row.fields['SourceKey']),
                OwnerApp: String(row.fields['OwnerApp']),
                Kind: row.fields['Kind'] as 'Plugin',
                ProviderKey: pKey,
                TrustTier: row.fields['TrustTier'] as 'High',
                ConfigurationJSON: String(row.fields['ConfigurationJSON'] ?? '{}'),
                Enabled: Boolean(row.fields['Enabled']),
            });
            expect(validation.Valid, validation.Errors.join('; ')).toBe(true);
        }
    });

    it('M-05: rejects malformed, fractional, or unsupported configurations consistently in ValidateConfiguration and Collect', async () => {
        const orgProv = new IssuesOrgRecentDigestProvider();
        const personProv = new IssuesPersonRecentDigestProvider();
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Common: People': makeMockEntity('MJ_BizApps_Common: People'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });

        const invalidConfigs = [
            '{"lookbackDays":0}',
            '{"lookbackDays":0.5}',
            '{"lookbackDays":5000}',
            '{"lookbackDays":"invalid"}',
            '{"includeClosed":"no"}',
            '{"unexpected":true}',
            '["not-an-object"]',
        ];

        for (const cfg of invalidConfigs) {
            const orgSource: RecordDigestTypeSourceLike = {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                Enabled: true,
                ConfigurationJSON: cfg,
            };
            expect(orgProv.ValidateConfiguration(orgSource).Valid, `org cfg ${cfg}`).toBe(false);
            await expect(orgProv.Collect(makeContext({ Provider: provider, Source: orgSource }))).rejects.toThrow();

            const personSource: RecordDigestTypeSourceLike = {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                Enabled: true,
                ConfigurationJSON: cfg,
            };
            expect(personProv.ValidateConfiguration(personSource).Valid, `person cfg ${cfg}`).toBe(false);
            await expect(
                personProv.Collect(makeContext({
                    Provider: provider,
                    TargetEntityName: 'MJ_BizApps_Common: People',
                    TargetRecordID: PERSON_TOM_REYES_ID,
                    Source: personSource,
                })),
            ).rejects.toThrow();
        }
        expect(runViewMock).not.toHaveBeenCalled();
    });

    it('M-04: rejects malformed non-empty KnowledgeCutoffISO explicitly instead of falling back to current time', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });
        const orgProv = new IssuesOrgRecentDigestProvider();

        await expect(orgProv.Collect(makeContext({
            Provider: provider,
            Profile: {
                Purpose: 'ICF dossier',
                ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
                KnowledgeCutoffISO: 'not-a-valid-timestamp',
            },
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                Enabled: true,
            },
        }))).rejects.toThrow(/Invalid KnowledgeCutoffISO/);

        expect(() => ComputeIssueSlaStatus({}, 'not-a-valid-timestamp')).toThrow(/Invalid KnowledgeCutoffISO/);
        expect(runViewMock).not.toHaveBeenCalled();
    });

    it('collects synthetic ICF org issues (MC-0117, MC-0131) in live mode with escalation flags, SLA status, SkipTotalRowCount, ID tie-breaker, and CommentsCount', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-10-15T00:00:00.000Z'));

        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });

        const highPriority: mjBizAppsIssuesIssueEntity['Priority'] = 'High';
        const mediumSeverity: mjBizAppsIssuesIssueEntity['Severity'] = 'Medium';
        const highRisk: mjBizAppsIssuesIssueEntity['PredictedEscalationRiskBand'] = 'High';

        runViewMock.mockImplementationOnce(async (params: {
            EntityName: string;
            ExtraFilter?: string;
            OrderBy?: string;
            CacheLocal?: boolean;
            SkipTotalRowCount?: boolean;
            Fields?: string[];
            ResultType?: string;
        }) => {
            expect(params.EntityName).toBe('MJ_BizApps_Issues: Issues');
            expect(params.CacheLocal).toBe(false);
            expect(params.SkipTotalRowCount).toBe(true);
            expect(params.ResultType).toBe('simple');
            expect(params.OrderBy).toBe('__mj_UpdatedAt DESC, __mj_CreatedAt DESC, ID ASC');
            expect(Array.isArray(params.Fields) && params.Fields.length > 0).toBe(true);
            expect(params.ExtraFilter).toContain(`OrganizationID = '${ORG_OSTERGAARD_ID}'`);
            expect(params.ExtraFilter).toContain(`SourceEntityID = '${ENTITY_IDS['MJ_BizApps_Common: Organizations']}'`);
            expect(params.ExtraFilter).toContain(`SourceRecordUUID = '${ORG_OSTERGAARD_ID}'`);
            expect(params.ExtraFilter).toContain('ClosedAt IS NULL');

            const rows: IssueDigestRow[] = [
                {
                    ID: ISSUE_MC_0131_ID,
                    IssueNumber: 'MC-0131',
                    Title: 'Employer record out of date — Ostergaard Farmstead Creamery',
                    Description: 'Reported 2026-09-28. Member profile still lists <b>Ostergaard Farmstead Creamery</b> as employer.',
                    IssueType: 'Membership & Profile',
                    Status: 'In Progress',
                    Severity: mediumSeverity,
                    Priority: 'Medium',
                    OrganizationID: null,
                    Organization: null,
                    ReporterPersonID: PERSON_DAMIEN_QUILL_IVES_ID,
                    ReporterPerson: 'Damien Quill-Ives',
                    AssigneeEntityID: ENTITY_IDS['MJ_BizApps_Common: People'],
                    AssigneeRecordUUID: PERSON_JING_FONSECA_ID,
                    SourceEntityID: ENTITY_IDS['MJ_BizApps_Common: Organizations'],
                    SourceRecordUUID: ORG_OSTERGAARD_ID,
                    IsCriticalEscalation: 'Escalated',
                    PredictedEscalationRiskBand: highRisk,
                    PredictedEscalationScoredAt: '2026-10-14T16:00:00.000Z',
                    FirstResponseDueAt: '2026-09-29T18:00:00.000Z',
                    FirstRespondedAt: '2026-09-29T12:00:00.000Z',
                    ResolutionDueAt: '2026-10-15T18:00:00.000Z',
                    ResolvedAt: null,
                    ClosedAt: null,
                    CommentsCount: 4,
                    __mj_CreatedAt: '2026-09-28T09:00:00.000Z',
                    __mj_UpdatedAt: '2026-10-14T16:00:00.000Z',
                },
                {
                    ID: ISSUE_MC_0117_ID,
                    IssueNumber: 'MC-0117',
                    Title: 'Invoice went to old Ostergaard AP contact after acquisition <script>alert(1)</script>',
                    Description: 'Reported 2026-07-01 by the member via the member portal. Invoice went to old Ostergaard AP contact after acquisition.',
                    IssueType: 'Billing & Dues',
                    Status: 'New',
                    Severity: mediumSeverity,
                    Priority: highPriority,
                    OrganizationID: ORG_OSTERGAARD_ID,
                    Organization: 'Ostergaard Farmstead Creamery',
                    ReporterPersonID: PERSON_BOB_KOWALSKI_ID,
                    ReporterPerson: 'Bob Kowalski',
                    SourceEntityID: ENTITY_IDS['MJ_BizApps_Common: People'],
                    SourceRecordUUID: PERSON_BOB_KOWALSKI_ID,
                    IsCriticalEscalation: 'Standard',
                    PredictedEscalationRiskBand: 'Medium',
                    PredictedEscalationScoredAt: '2026-07-01T15:00:00.000Z',
                    FirstResponseDueAt: '2026-07-02T17:00:00.000Z',
                    FirstRespondedAt: null,
                    ResolutionDueAt: '2026-07-08T17:00:00.000Z',
                    ResolvedAt: null,
                    ClosedAt: null,
                    CommentsCount: 1,
                    __mj_CreatedAt: '2026-07-01T14:00:00.000Z',
                    __mj_UpdatedAt: '2026-07-01T14:00:00.000Z',
                },
            ];
            return { Success: true, Results: rows };
        });

        const orgProvider = new IssuesOrgRecentDigestProvider();
        const result = await orgProvider.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            DeadlineEpochMs: Date.now() + 30_000,
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                MaxCostUSD: 0,
                ConfigurationJSON: '{"lookbackDays":180,"includeClosed":false}',
                Enabled: true,
            },
        }));

        expect(result.CostUSD).toBe(0);
        expect(result.RecordsExamined).toBe(2);
        expect(result.LimitHit).toBeNull();
        expect(result.Evidence).toHaveLength(2);
        expect(result.RevocationDependencies).toEqual([
            { ScopeKind: 'App', ScopeKey: ISSUES_DIGEST_OWNER_APP },
            { ScopeKind: 'Source', ScopeKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT },
            { ScopeKind: 'Entity', ScopeKey: ENTITY_IDS['MJ_BizApps_Issues: Issues'] },
        ]);

        const mc0131 = result.Evidence[0];
        expect(mc0131.Title).toBe('MC-0131: Employer record out of date — Ostergaard Farmstead Creamery');
        expect(mc0131.ExcerptText).toContain('role: Subject Organization');
        expect(mc0131.ExcerptText).toContain('escalation: Critical Escalation (risk band: High)');
        expect(mc0131.ExcerptText).toContain('SLA: At Risk');
        expect(mc0131.ExcerptText).toContain('comments: 4');
        expect(mc0131.Metadata?.['SlaStatus']).toBe('At Risk');
        expect(mc0131.Metadata?.['IsCriticalEscalation']).toBe(true);
        expect(mc0131.ContentFingerprint).toMatch(/^[0-9a-f]{64}$/);

        const mc0117 = result.Evidence[1];
        expect(mc0117.Title).toBe('MC-0117: Invoice went to old Ostergaard AP contact after acquisition');
        expect(mc0117.Title).not.toContain('<script>');
        expect(mc0117.ExcerptText).toContain('role: Organization');
        expect(mc0117.ExcerptText).not.toContain('Critical Escalation');
        expect(mc0117.ExcerptText).toContain('escalation risk: Medium');
        expect(mc0117.ExcerptText).toContain('SLA: Breached');
        expect(mc0117.ExcerptText).toContain('comments: 1');
        expect(mc0117.Metadata?.['SlaStatus']).toBe('Breached');
        expect(mc0117.Metadata?.['IsCriticalEscalation']).toBeUndefined();
    });

    it('H-02: omits live CommentsCount/IsCriticalEscalation and post-cutoff escalation scores during historical KnowledgeCutoffISO builds', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });

        runViewMock.mockResolvedValueOnce({
            Success: true,
            Results: [
                {
                    ID: ISSUE_MC_0131_ID,
                    IssueNumber: 'MC-0131',
                    Title: 'Historical issue that later received a 3rd comment',
                    Status: 'In Progress',
                    Severity: 'Medium',
                    Priority: 'Medium',
                    OrganizationID: ORG_OSTERGAARD_ID,
                    // Live view aggregates reflecting post-cutoff 3rd comment & post-cutoff re-score
                    IsCriticalEscalation: 'Escalated',
                    CommentsCount: 3,
                    PredictedEscalationRiskBand: 'Critical',
                    PredictedEscalationScoredAt: '2026-10-20T09:00:00.000Z',
                    __mj_CreatedAt: '2026-09-28T09:00:00.000Z',
                    __mj_UpdatedAt: '2026-10-10T09:00:00.000Z',
                },
                {
                    ID: ISSUE_MC_0117_ID,
                    IssueNumber: 'MC-0117',
                    Title: 'Historical issue scored before cutoff',
                    Status: 'New',
                    Severity: 'Medium',
                    Priority: 'High',
                    OrganizationID: ORG_OSTERGAARD_ID,
                    IsCriticalEscalation: 'Escalated',
                    CommentsCount: 5,
                    PredictedEscalationRiskBand: 'Medium',
                    PredictedEscalationScoredAt: '2026-07-02T09:00:00.000Z',
                    __mj_CreatedAt: '2026-07-01T09:00:00.000Z',
                    __mj_UpdatedAt: '2026-07-02T09:00:00.000Z',
                },
            ],
        });

        const orgProv = new IssuesOrgRecentDigestProvider();
        const res = await orgProv.Collect(makeContext({
            Provider: provider,
            Profile: {
                Purpose: 'Historical ICF dossier',
                ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
                KnowledgeCutoffISO: '2026-10-15T00:00:00.000Z',
            },
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                Enabled: true,
            },
        }));

        expect(res.Evidence).toHaveLength(2);
        // Post-cutoff comment count, live escalation flag, and post-cutoff risk band MUST be omitted
        expect(res.Evidence[0].ExcerptText).not.toContain('Critical Escalation');
        expect(res.Evidence[0].ExcerptText).not.toContain('comments:');
        expect(res.Evidence[0].ExcerptText).not.toContain('escalation risk:');
        expect(res.Evidence[0].Metadata?.['IsCriticalEscalation']).toBeUndefined();
        expect(res.Evidence[0].Metadata?.['CommentsCount']).toBeUndefined();
        expect(res.Evidence[0].Metadata?.['PredictedEscalationRiskBand']).toBeUndefined();

        // Pre-cutoff PredictedEscalationRiskBand IS preserved, while live comment aggregates stay omitted
        expect(res.Evidence[1].ExcerptText).toContain('escalation risk: Medium');
        expect(res.Evidence[1].ExcerptText).not.toContain('Critical Escalation');
        expect(res.Evidence[1].ExcerptText).not.toContain('comments:');
    });

    it('collects synthetic ICF person issues (MC-0116) for both Reporter and Assignee roles', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-10-15T00:00:00.000Z'));

        const provider = makeMockProvider({
            'MJ_BizApps_Common: People': makeMockEntity('MJ_BizApps_Common: People'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });

        const mc0116Row: IssueDigestRow = {
            ID: ISSUE_MC_0116_ID,
            IssueNumber: 'MC-0116',
            Title: 'How do I submit written testimony through the federation?',
            Description: 'Reported 2026-06-16 by the member via the member portal. How do I submit written testimony through the federation?',
            IssueType: 'Question',
            Status: 'In Progress',
            Severity: 'Medium',
            Priority: 'Low',
            ReporterPersonID: PERSON_TOM_REYES_ID,
            ReporterPerson: 'Tom Reyes',
            AssigneeEntityID: ENTITY_IDS['MJ_BizApps_Common: People'],
            AssigneeRecordUUID: PERSON_LIV_CHEVALIER_ID,
            SourceEntityID: ENTITY_IDS['MJ_BizApps_Common: People'],
            SourceRecordUUID: PERSON_TOM_REYES_ID,
            IsCriticalEscalation: 'Standard',
            PredictedEscalationRiskBand: 'Low',
            FirstResponseDueAt: '2026-06-18T17:00:00.000Z',
            FirstRespondedAt: '2026-06-17T10:30:00.000Z',
            ResolutionDueAt: '2026-10-20T17:00:00.000Z',
            ResolvedAt: null,
            ClosedAt: null,
            CommentsCount: 2,
            __mj_CreatedAt: '2026-06-16T11:00:00.000Z',
            __mj_UpdatedAt: '2026-06-17T10:30:00.000Z',
        };

        runViewMock.mockImplementationOnce(async (params: {
            ExtraFilter?: string;
            OrderBy?: string;
            SkipTotalRowCount?: boolean;
        }) => {
            expect(params.SkipTotalRowCount).toBe(true);
            expect(params.OrderBy).toBe('__mj_UpdatedAt DESC, __mj_CreatedAt DESC, ID ASC');
            expect(params.ExtraFilter).toContain(`ReporterPersonID = '${PERSON_TOM_REYES_ID}'`);
            expect(params.ExtraFilter).toContain(`AssigneeEntityID = '${ENTITY_IDS['MJ_BizApps_Common: People']}'`);
            expect(params.ExtraFilter).toContain(`AssigneeRecordUUID = '${PERSON_TOM_REYES_ID}'`);
            return { Success: true, Results: [mc0116Row] };
        });

        const personProv = new IssuesPersonRecentDigestProvider();
        const reporterRes = await personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_TOM_REYES_ID,
            DeadlineEpochMs: Date.now() + 30_000,
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                ConfigurationJSON: '{"lookbackDays":180,"includeClosed":false}',
                Enabled: true,
            },
        }));

        expect(reporterRes.Evidence).toHaveLength(1);
        expect(reporterRes.Evidence[0].Title).toBe('MC-0116: How do I submit written testimony through the federation?');
        expect(reporterRes.Evidence[0].ExcerptText).toContain('role: Reporter');
        expect(reporterRes.Evidence[0].ExcerptText).toContain('SLA: On Track');
        expect(reporterRes.Evidence[0].ExcerptText).toContain('comments: 2');

        // Assignee perspective for Liv Chevalier
        runViewMock.mockResolvedValueOnce({ Success: true, Results: [mc0116Row] });
        const assigneeRes = await personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_LIV_CHEVALIER_ID,
            DeadlineEpochMs: Date.now() + 30_000,
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                ConfigurationJSON: '{"lookbackDays":180,"includeClosed":false}',
                Enabled: true,
            },
        }));
        expect(assigneeRes.Evidence).toHaveLength(1);
        expect(assigneeRes.Evidence[0].ExcerptText).toContain('role: Assignee');
    });

    it('enforces real ProjectEntityValuesForUser FLS stripping, AllowedFields intersection, and preserves title-only projections (L-03)', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-10-15T00:00:00.000Z'));

        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues', {
                deniedReadFields: ['Description', 'FirstResponseDueAt', 'PredictedEscalationRiskBand'],
            }),
        });

        runViewMock.mockResolvedValueOnce({
            Success: true,
            Results: [
                {
                    ID: ISSUE_MC_0117_ID,
                    IssueNumber: 'MC-0117',
                    Title: 'Invoice went to old Ostergaard AP contact after acquisition',
                    Description: 'RESTRICTED_FLS_DESCRIPTION',
                    IssueType: 'Billing & Dues',
                    Status: 'New',
                    Severity: 'Medium',
                    Priority: 'High',
                    OrganizationID: ORG_OSTERGAARD_ID,
                    ReporterEmail: 'secret.pii@morecheese.example',
                    IsCriticalEscalation: 'Standard',
                    PredictedEscalationRiskBand: 'Critical',
                    FirstResponseDueAt: '2026-07-02T17:00:00.000Z',
                    FirstRespondedAt: null,
                    ResolutionDueAt: null,
                    ResolvedAt: null,
                    ClosedAt: null,
                    CommentsCount: 2,
                    __mj_UpdatedAt: '2026-07-01T14:00:00.000Z',
                },
            ],
        });

        const orgProv = new IssuesOrgRecentDigestProvider();
        const result = await orgProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            DeadlineEpochMs: Date.now() + 30_000,
            AllowedFields: [
                'ID', 'IssueNumber', 'Title', 'Description', 'Status', 'Severity', 'Priority',
                'FirstResponseDueAt', 'PredictedEscalationRiskBand', 'CommentsCount', '__mj_UpdatedAt',
            ],
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                Enabled: true,
            },
        }));

        expect(result.Evidence).toHaveLength(1);
        const item = result.Evidence[0];
        expect(item.ExcerptText).toContain('MC-0117');
        expect(item.ExcerptText).not.toContain('RESTRICTED_FLS_DESCRIPTION');
        expect(item.ExcerptText).not.toContain('secret.pii@morecheese.example');
        expect(item.ExcerptText).not.toContain('escalation risk: Critical');
        expect(item.ExcerptText).not.toContain('SLA:');
        expect(item.Metadata?.['SlaStatus']).toBeUndefined();
        expect(item.Metadata?.['PredictedEscalationRiskBand']).toBeUndefined();

        // L-03: Title-only AllowedFields = ['ID', 'Title'] MUST still produce evidence
        runViewMock.mockResolvedValueOnce({
            Success: true,
            Results: [
                {
                    ID: ISSUE_MC_0117_ID,
                    Title: 'Invoice went to old Ostergaard AP contact after acquisition',
                    Status: 'New',
                    __mj_UpdatedAt: '2026-07-01T14:00:00.000Z',
                },
            ],
        });
        const titleOnlyRes = await orgProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            DeadlineEpochMs: Date.now() + 30_000,
            AllowedFields: ['ID', 'Title'],
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                Enabled: true,
            },
        }));
        expect(titleOnlyRes.Evidence).toHaveLength(1);
        expect(titleOnlyRes.Evidence[0].Title).toBe('Invoice went to old Ostergaard AP contact after acquisition');
        expect(titleOnlyRes.Evidence[0].ExcerptText).toBe('Invoice went to old Ostergaard AP contact after acquisition');
    });

    it('M-06: computes SLA indicators accurately across Breached, At Risk, On Track, Met, future completions without cutoff, and closed terminal-state timers', () => {
        const cutoff = '2026-10-15T12:00:00.000Z';

        // 1. Overdue first response -> Breached
        const breached = ComputeIssueSlaStatus({
            FirstResponseDueAt: '2026-10-14T12:00:00.000Z',
            FirstRespondedAt: null,
            ResolutionDueAt: '2026-10-20T12:00:00.000Z',
            ResolvedAt: null,
        }, cutoff);
        expect(breached.Overall).toBe('Breached');
        expect(breached.FirstResponse).toBe('Breached');
        expect(breached.Resolution).toBe('On Track');

        // 2. Late completion -> Breached
        const late = ComputeIssueSlaStatus({
            FirstResponseDueAt: '2026-10-10T12:00:00.000Z',
            FirstRespondedAt: '2026-10-11T12:00:00.000Z',
        }, cutoff);
        expect(late.Overall).toBe('Breached');
        expect(late.FirstResponse).toBe('Breached');

        // 3. First response met, resolution due within 24h -> At Risk
        const atRisk = ComputeIssueSlaStatus({
            FirstResponseDueAt: '2026-10-10T12:00:00.000Z',
            FirstRespondedAt: '2026-10-10T08:00:00.000Z',
            ResolutionDueAt: '2026-10-16T06:00:00.000Z',
            ResolvedAt: null,
        }, cutoff);
        expect(atRisk.Overall).toBe('At Risk');
        expect(atRisk.FirstResponse).toBe('Met');
        expect(atRisk.Resolution).toBe('At Risk');

        // 4. Both met on time -> Met
        const met = ComputeIssueSlaStatus({
            FirstResponseDueAt: '2026-10-10T12:00:00.000Z',
            FirstRespondedAt: '2026-10-10T09:00:00.000Z',
            ResolutionDueAt: '2026-10-14T12:00:00.000Z',
            ResolvedAt: '2026-10-13T18:00:00.000Z',
        }, cutoff);
        expect(met.Overall).toBe('Met');

        // 5. Post-cutoff completion MUST NOT leak as Met relative to cutoff
        const futureCompletion = ComputeIssueSlaStatus({
            ResolutionDueAt: '2026-10-15T06:00:00.000Z',
            ResolvedAt: '2026-10-15T18:00:00.000Z',
        }, cutoff);
        expect(futureCompletion.Overall).toBe('Breached');
        expect(futureCompletion.Summary).not.toContain('resolved 2026-10-15');

        // 6. M-06: Without an explicit cutoff, a future completion (> nowEpochMs) MUST NOT count as Met
        const nowMs = Date.parse('2026-10-15T12:00:00.000Z');
        const futureWithoutCutoff = ComputeIssueSlaStatus({
            ResolutionDueAt: '2026-10-18T12:00:00.000Z',
            ResolvedAt: '2026-10-17T12:00:00.000Z',
        }, null, nowMs);
        expect(futureWithoutCutoff.Overall).toBe('On Track');
        expect(futureWithoutCutoff.Summary).not.toContain('resolved 2026-10-17');

        // 7. M-06: Terminal ClosedAt stops open SLA timers (closed before due date -> Met, NOT Breached later)
        const closedBeforeDue = ComputeIssueSlaStatus({
            FirstResponseDueAt: '2026-10-02T12:00:00.000Z',
            FirstRespondedAt: null,
            ResolutionDueAt: '2026-10-05T12:00:00.000Z',
            ResolvedAt: null,
            ClosedAt: '2026-10-01T18:00:00.000Z',
        }, null, nowMs);
        expect(closedBeforeDue.Overall).toBe('Met');
        expect(closedBeforeDue.FirstResponse).toBe('Met');
        expect(closedBeforeDue.Resolution).toBe('Met');

        // 8. Closed AFTER due date -> Breached
        const closedAfterDue = ComputeIssueSlaStatus({
            FirstResponseDueAt: '2026-10-02T12:00:00.000Z',
            FirstRespondedAt: null,
            ClosedAt: '2026-10-03T18:00:00.000Z',
        }, null, nowMs);
        expect(closedAfterDue.Overall).toBe('Breached');

        // 9. No SLA targets -> null
        const none = ComputeIssueSlaStatus({}, cutoff);
        expect(none.Overall).toBeNull();
        expect(none.Summary).toBeNull();
    });

    it('filters closed, post-cutoff, stale, and excluded issues (including when timestamps are omitted from AllowedFields)', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });

        runViewMock.mockResolvedValueOnce({
            Success: true,
            Results: [
                {
                    ID: ISSUE_CLOSED_ID,
                    IssueNumber: 'MC-0031',
                    Title: 'Closed issue must be dropped',
                    ClosedAt: '2026-10-01T00:00:00.000Z',
                    __mj_UpdatedAt: '2026-10-01T00:00:00.000Z',
                },
                {
                    ID: ISSUE_FUTURE_ID,
                    IssueNumber: 'MC-9999',
                    Title: 'Future post-cutoff issue must be dropped',
                    ClosedAt: null,
                    __mj_UpdatedAt: '2026-12-20T00:00:00.000Z',
                },
                {
                    ID: ISSUE_STALE_ID,
                    IssueNumber: 'MC-0001',
                    Title: 'Stale issue outside 180-day lookback must be dropped',
                    ClosedAt: null,
                    __mj_UpdatedAt: '2025-01-01T00:00:00.000Z',
                },
                {
                    ID: ISSUE_MC_0117_ID,
                    IssueNumber: 'MC-0117',
                    Title: 'Valid open issue inside window',
                    Status: 'New',
                    ClosedAt: null,
                    __mj_UpdatedAt: '2026-07-01T14:00:00.000Z',
                },
            ],
        });

        const orgProv = new IssuesOrgRecentDigestProvider();
        const res = await orgProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            Profile: {
                Purpose: 'ICF dossier',
                ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
                KnowledgeCutoffISO: '2026-10-15T00:00:00.000Z',
            },
            // Deliberately omit __mj_UpdatedAt from AllowedFields to confirm raw cutoff guard holds
            AllowedFields: ['ID', 'IssueNumber', 'Title', 'Status'],
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                ConfigurationJSON: '{"lookbackDays":180,"includeClosed":false}',
                Enabled: true,
            },
        }));

        expect(res.RecordsExamined).toBe(4);
        expect(res.Evidence).toHaveLength(1);
        expect(res.Evidence[0].SourceRecordID).toBe(ISSUE_MC_0117_ID);

        // Verify includeClosed: true omits ClosedAt IS NULL and retains closed issues
        runViewMock.mockImplementationOnce(async (params: { ExtraFilter?: string }) => {
            expect(params.ExtraFilter).not.toContain('ClosedAt IS NULL');
            return {
                Success: true,
                Results: [
                    {
                        ID: ISSUE_CLOSED_ID,
                        IssueNumber: 'MC-0031',
                        Title: 'Historical closed issue',
                        Status: 'Closed',
                        ClosedAt: '2026-10-01T00:00:00.000Z',
                        __mj_UpdatedAt: '2026-10-01T00:00:00.000Z',
                    },
                ],
            };
        });
        const closedIncluded = await orgProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            Profile: {
                Purpose: 'ICF dossier',
                ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
                KnowledgeCutoffISO: '2026-10-15T00:00:00.000Z',
            },
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                ConfigurationJSON: '{"lookbackDays":180,"includeClosed":true}',
                Enabled: true,
            },
        }));
        expect(closedIncluded.Evidence).toHaveLength(1);
        expect(closedIncluded.Evidence[0].ExcerptText).toContain('closed: 2026-10-01');
    });

    it('H2, H4 & L-01: enforces literal zero-lookahead examined-record budget and separates local cap from global Record Limit', async () => {
        const provider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });
        const orgProv = new IssuesOrgRecentDigestProvider();

        // L-01 + H2 + H4: Proxy array asserts index >= 1 is NEVER read when RemainingRecords=1
        const backingRows: IssueDigestRow[] = [
            { ID: ISSUE_MC_0117_ID, IssueNumber: 'MC-0117', Title: 'Excluded', __mj_UpdatedAt: '2026-07-01T00:00:00Z' },
            { ID: ISSUE_MC_0131_ID, IssueNumber: 'MC-0131', Title: 'Beyond cap', __mj_UpdatedAt: '2026-09-28T00:00:00Z' },
        ];
        let beyondCapRead = false;
        const guardedRows = new Proxy(backingRows, {
            get(target, prop, receiver) {
                if (prop === '1') {
                    beyondCapRead = true;
                }
                return Reflect.get(target, prop, receiver);
            },
        });
        runViewMock.mockImplementationOnce(async (params: { MaxRows?: number }) => {
            expect(params.MaxRows).toBe(1);
            return { Success: true, Results: guardedRows };
        });
        const globalExhausted = await orgProv.Collect(makeContext({
            Provider: provider,
            RemainingRecords: 1,
            Profile: {
                Purpose: 'ICF dossier',
                ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
                KnowledgeCutoffISO: '2026-10-15T00:00:00.000Z',
                ExcludedRecordIDs: [ISSUE_MC_0117_ID.toLowerCase()],
            },
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                TrustTier: 'High',
                MaxRecords: 15,
                MaxDepth: 1,
                Enabled: true,
            },
        }));
        expect(beyondCapRead).toBe(false);
        expect(globalExhausted.RecordsExamined).toBe(1);
        expect(globalExhausted.Evidence).toHaveLength(0);
        expect(globalExhausted.LimitHit).toBe('Record Limit');

        // H4 local cap: Source.MaxRecords=1 with RemainingRecords=50 -> LimitHit: null so sibling sources run!
        runViewMock.mockImplementationOnce(async (params: { MaxRows?: number }) => {
            expect(params.MaxRows).toBe(1);
            return {
                Success: true,
                Results: [
                    { ID: ISSUE_MC_0117_ID, IssueNumber: 'MC-0117', Title: 'Local capped issue', Status: 'New', __mj_UpdatedAt: '2026-07-01T00:00:00Z' },
                ],
            };
        });
        const localCapped = await orgProv.Collect(makeContext({
            Provider: provider,
            RemainingRecords: 50,
            Profile: {
                Purpose: 'ICF dossier',
                ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
                KnowledgeCutoffISO: '2026-10-15T00:00:00.000Z',
            },
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                TrustTier: 'High',
                MaxRecords: 1,
                MaxDepth: 1,
                Enabled: true,
            },
        }));
        expect(localCapped.RecordsExamined).toBe(1);
        expect(localCapped.Evidence).toHaveLength(1);
        expect(localCapped.LimitHit).toBeNull();

        // H4 local MaxRecords=0 skips cleanly with LimitHit: null
        const zeroLocal = await orgProv.Collect(makeContext({
            Provider: provider,
            RemainingRecords: 50,
            Source: {
                SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                OwnerApp: ISSUES_DIGEST_OWNER_APP,
                Kind: 'Plugin',
                ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
                TrustTier: 'High',
                MaxRecords: 0,
                MaxDepth: 1,
                Enabled: true,
            },
        }));
        expect(zeroLocal.RecordsExamined).toBe(0);
        expect(zeroLocal.LimitHit).toBeNull();
    });

    it('H3 & M-01: enforces deadlines before dispatch, during await, and during final-row processing without masking RunView errors', async () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-10-15T12:00:00.000Z'));

        const provider = makeMockProvider({
            'MJ_BizApps_Common: People': makeMockEntity('MJ_BizApps_Common: People'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });
        const personProv = new IssuesPersonRecentDigestProvider();
        const baseSource: RecordDigestTypeSourceLike = {
            SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
            OwnerApp: ISSUES_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
            TrustTier: 'High',
            MaxRecords: 15,
            MaxDepth: 1,
            Enabled: true,
        };

        // 1. Already expired before call
        const preExpired = await personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_TOM_REYES_ID,
            DeadlineEpochMs: Date.now() - 10,
            Source: baseSource,
        }));
        expect(preExpired.LimitHit).toBe('Time Limit');
        expect(runViewMock).not.toHaveBeenCalled();

        // 2. H-03: Deadline expires during synchronous query prep right before RunView dispatch
        const prepExpiredProvider = makeMockProvider({
            'MJ_BizApps_Common: People': makeMockEntity('MJ_BizApps_Common: People'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
        });
        const origEntityByName = prepExpiredProvider.EntityByName.bind(prepExpiredProvider);
        let lookupCalls = 0;
        prepExpiredProvider.EntityByName = (name: string) => {
            lookupCalls += 1;
            if (lookupCalls === 2) {
                vi.advanceTimersByTime(5_000);
            }
            return origEntityByName(name);
        };
        const prepExpiredRes = await personProv.Collect(makeContext({
            Provider: prepExpiredProvider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_TOM_REYES_ID,
            DeadlineEpochMs: Date.now() + 1_000,
            Source: baseSource,
        }));
        expect(prepExpiredRes.LimitHit).toBe('Time Limit');
        expect(runViewMock).not.toHaveBeenCalled();

        // 3. Expires while RunView is awaiting (successful response)
        runViewMock.mockImplementationOnce(async () => {
            vi.advanceTimersByTime(5_000);
            return {
                Success: true,
                Results: [{ ID: ISSUE_MC_0116_ID, IssueNumber: 'MC-0116', Title: 'Late row', __mj_UpdatedAt: '2026-06-17T00:00:00Z' }],
            };
        });
        const midFlightExpired = await personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_TOM_REYES_ID,
            DeadlineEpochMs: Date.now() + 1_000,
            Source: baseSource,
        }));
        expect(midFlightExpired.LimitHit).toBe('Time Limit');
        expect(midFlightExpired.Evidence).toHaveLength(0);

        // 4. M-01: Failed RunView resolving AFTER deadline MUST still throw the RunView error
        runViewMock.mockImplementationOnce(async () => {
            vi.advanceTimersByTime(5_000);
            return { Success: false, ErrorMessage: 'Database connection reset after timeout' };
        });
        await expect(personProv.Collect(makeContext({
            Provider: provider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_TOM_REYES_ID,
            DeadlineEpochMs: Date.now() + 1_000,
            Source: baseSource,
        }))).rejects.toThrow(/Database connection reset after timeout/);

        // 5. H-03: Deadline expires during final-row FLS projection -> MUST NOT emit stale evidence with LimitHit: null
        const slowFlsEntity = makeMockEntity('MJ_BizApps_Issues: Issues', { deniedReadFields: ['ReporterEmail'] });
        const origGetDenied = slowFlsEntity.GetDeniedReadFields.bind(slowFlsEntity);
        slowFlsEntity.GetDeniedReadFields = (user: UserInfo) => {
            vi.advanceTimersByTime(5_000);
            return origGetDenied(user);
        };
        const slowFlsProvider = makeMockProvider({
            'MJ_BizApps_Common: People': makeMockEntity('MJ_BizApps_Common: People'),
            'MJ_BizApps_Issues: Issues': slowFlsEntity,
        });
        runViewMock.mockResolvedValueOnce({
            Success: true,
            Results: [{ ID: ISSUE_MC_0116_ID, IssueNumber: 'MC-0116', Title: 'Final row', Status: 'New', __mj_UpdatedAt: '2026-06-17T00:00:00Z' }],
        });
        const finalRowExpired = await personProv.Collect(makeContext({
            Provider: slowFlsProvider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_TOM_REYES_ID,
            DeadlineEpochMs: Date.now() + 1_000,
            Source: baseSource,
        }));
        expect(finalRowExpired.LimitHit).toBe('Time Limit');
        expect(finalRowExpired.Evidence).toHaveLength(0);
    });

    it('fails closed on RLS CanRead=false, excluded entity, wrong target entity, malformed UUIDs, and zero depth', async () => {
        const restrictedProvider = makeMockProvider({
            'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
            'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues', { canRead: false }),
        });
        const orgProv = new IssuesOrgRecentDigestProvider();
        const baseSource: RecordDigestTypeSourceLike = {
            SourceKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
            OwnerApp: ISSUES_DIGEST_OWNER_APP,
            Kind: 'Plugin',
            ProviderKey: ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
            TrustTier: 'High',
            Enabled: true,
        };

        const rlsDenied = await orgProv.Collect(makeContext({
            Provider: restrictedProvider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            Source: baseSource,
        }));
        expect(rlsDenied.Evidence).toHaveLength(0);
        expect(runViewMock).not.toHaveBeenCalled();

        const badId = await orgProv.Collect(makeContext({
            Provider: restrictedProvider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: "' OR 1=1 --",
            Source: baseSource,
        }));
        expect(badId.Evidence).toHaveLength(0);

        const wrongTarget = await orgProv.Collect(makeContext({
            Provider: restrictedProvider,
            TargetEntityName: 'MJ_BizApps_Common: People',
            TargetRecordID: PERSON_TOM_REYES_ID,
            Source: baseSource,
        }));
        expect(wrongTarget.Evidence).toHaveLength(0);

        const zeroDepth = await orgProv.Collect(makeContext({
            Provider: restrictedProvider,
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            Source: { ...baseSource, MaxDepth: 0 },
        }));
        expect(zeroDepth.LimitHit).toBe('Depth Limit');

        const excludedEntity = await orgProv.Collect(makeContext({
            Provider: makeMockProvider({
                'MJ_BizApps_Common: Organizations': makeMockEntity('MJ_BizApps_Common: Organizations'),
                'MJ_BizApps_Issues: Issues': makeMockEntity('MJ_BizApps_Issues: Issues'),
            }),
            TargetEntityName: 'MJ_BizApps_Common: Organizations',
            TargetRecordID: ORG_OSTERGAARD_ID,
            Profile: {
                Purpose: 'ICF dossier',
                ReaderRoleID: 'R1000000-0000-4000-8000-000000000001',
                ExcludedEntityNames: ['MJ_BizApps_Issues: Issues'],
            },
            Source: baseSource,
        }));
        expect(excludedEntity.Evidence).toHaveLength(0);
        expect(runViewMock).not.toHaveBeenCalled();
    });

    it('H1: registers providers regardless of startup order and cooperates with sibling OpenApps on the shared pending queue', () => {
        // Order A: Sibling OpenApp + BizApps Issues bootstrap BEFORE ES2022 registry construction
        const store = GetGlobalObjectStore()!;
        const siblingProvider: RecordDigestSourceProviderContract = {
            ProviderKey: 'common.org.people',
            ProviderVersion: '1.0.0',
            SupportedKinds: ['Plugin'],
            ValidateConfiguration: () => ({ Valid: true, Errors: [] }),
            Collect: async () => ({ Evidence: [], HeldCandidates: [], CostUSD: 0, RecordsExamined: 0 }),
        };
        const pendingMap = new Map<string, RecordDigestSourceProviderContract>([
            [siblingProvider.ProviderKey, siblingProvider],
        ]);
        store['___MJ_RECORD_DIGEST_PENDING_PROVIDERS__'] = pendingMap;

        RegisterIssuesRecordDigestProviders();
        const lateRegistry = RecordDigestSourceProviderRegistry.Instance;
        expect(lateRegistry.List().map((p) => p.ProviderKey)).toEqual([
            'common.org.people',
            ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
            ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
        ]);
        expect(lateRegistry.Has(ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT)).toBe(true);
        expect(lateRegistry.Has(ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT)).toBe(true);

        // Order B: Registry created FIRST, BizApps Issues bootstraps SECOND
        delete store['___SINGLETON__RecordDigestSourceProviderRegistry'];
        delete store['___MJ_RECORD_DIGEST_PENDING_PROVIDERS__'];
        delete store['___MJ_RECORD_DIGEST_REGISTRY_HOOK_INSTALLED__'];

        const earlyRegistry = RecordDigestSourceProviderRegistry.Instance;
        expect(earlyRegistry.List()).toHaveLength(0);
        RegisterIssuesRecordDigestProviders();
        expect(earlyRegistry.List().map((p) => p.ProviderKey)).toEqual([
            ISSUES_DIGEST_PROVIDER_KEYS.ORG_RECENT,
            ISSUES_DIGEST_PROVIDER_KEYS.PERSON_RECENT,
        ]);
    });

    it('L-04: strips HTML tags/scripts linearly while preserving ordinary plain-text comparisons', () => {
        const dirty = 'MC-0117 <script type="text/javascript">evil()</script><style>body{}</style><iframe src="x">bad</iframe><b>AP Contact</b>\u0007 update';
        expect(SanitizeDigestEvidenceText(dirty)).toBe('MC-0117 AP Contact update');
        expect(SanitizeDigestEvidenceText('Rate < 5% after update; latency <= 200ms')).toBe('Rate < 5% after update; latency <= 200ms');
        expect(SanitizeDigestEvidenceText('if actual<target then retry (x<y)')).toBe('if actual<target then retry (x<y)');
    });
});
