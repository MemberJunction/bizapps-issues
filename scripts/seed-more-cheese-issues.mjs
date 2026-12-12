#!/usr/bin/env node
/**
 * International Cheese Federation (ICF) — "More Cheese" BizApps Issues Showcase Seeder
 *
 * Idempotently seeds a rich, public-safe International Cheese Federation (ICF) case &
 * issue-tracking dataset over live MJAPI GraphQL (works identically on SQL Server and
 * PostgreSQL with zero raw SQL mutations):
 *   - 7 ICF creamery & association organizations
 *   - 9 ICF personas (presenter Claire Dubois + staff leads + RLS test personas)
 *   - 12 domain-authentic ICF issues (appellation labeling disputes, cold-chain excursions,
 *     sensory lab tickets, certification uploads, exhibition logistics) across every status,
 *     severity, priority, and predictive escalation risk tier
 *   - 18+ threaded comments covering inbound reporter inquiries, outbound resolutions, and
 *     internal staff root-cause notes
 *
 * Usage:
 *   pnpm run seed:showcase
 *   MJAPI_URL=http://localhost:4137 node scripts/seed-more-cheese-issues.mjs
 *   node scripts/seed-more-cheese-issues.mjs --presenter claire.dubois@morecheese.org
 */
import { createHash } from 'node:crypto';

const args = process.argv.slice(2);
const argVal = (flag, fallback = null) => {
    const idx = args.indexOf(flag);
    return idx >= 0 && idx + 1 < args.length ? args[idx + 1] : fallback;
};

const MJAPI_URL = (argVal('--api') ?? process.env.MJAPI_URL ?? `http://localhost:${process.env.GRAPHQL_PORT ?? 4137}`).replace(/\/$/, '');
const PRESENTER_EMAIL = (argVal('--presenter') ?? process.env.MJ_DEV_AUTH_DEFAULT_EMAIL ?? 'claire.dubois@morecheese.org').trim().toLowerCase();

const PEOPLE_ENTITY_NAME = 'MJ_BizApps_Common: People';

function deterministicUuid(seed) {
    const h = createHash('sha256').update(`icf-more-cheese-issues:${seed}`).digest('hex');
    return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`.toUpperCase();
}

const q = (v) => String(v ?? '').replace(/'/g, "''");

async function devLogin(email) {
    const res = await fetch(`${MJAPI_URL}/auth/dev-login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
    });
    const text = await res.text();
    let json;
    try {
        json = JSON.parse(text);
    } catch {
        throw new Error(`dev-login(${email}) returned non-JSON (${res.status}): ${text.slice(0, 200)}`);
    }
    const token = json.token ?? json.Token;
    if (!res.ok || !token) {
        throw new Error(`dev-login(${email}) failed (${res.status}): ${json.error ?? text.slice(0, 200)}`);
    }
    return token;
}

async function gql(token, query, variables = {}) {
    const res = await fetch(`${MJAPI_URL}/`, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query, variables }),
    });
    const json = await res.json();
    if (json.errors?.length) {
        throw new Error(`GraphQL error: ${json.errors.map((e) => e.message).join('; ')}`);
    }
    return json.data;
}

async function runView(token, entityName, extraFilter = '', fields = []) {
    const query = `
      query RunDynamicView($input: RunDynamicViewInput!) {
        RunDynamicView(input: $input) {
          Success
          ErrorMessage
          Results { Data }
        }
      }
    `;
    const input = { EntityName: entityName };
    if (extraFilter) input.ExtraFilter = extraFilter;
    if (fields.length) input.Fields = fields;
    const data = await gql(token, query, { input });
    const rv = data?.RunDynamicView;
    if (!rv?.Success) {
        throw new Error(`RunDynamicView(${entityName}) failed: ${rv?.ErrorMessage ?? 'unknown'}`);
    }
    return (rv.Results ?? []).map((r) => JSON.parse(r.Data));
}

async function txSave(token, entityName, operationType, payload) {
    const mutation = `
      mutation ExecuteTransactionGroup($group: TransactionInputType!) {
        ExecuteTransactionGroup(group: $group) {
          Success
          ErrorMessages
          ResultsJSON
        }
      }
    `;
    const data = await gql(token, mutation, {
        group: {
            Items: [
                {
                    EntityName: entityName,
                    OperationType: operationType,
                    EntityObjectJSON: JSON.stringify(payload),
                },
            ],
        },
    });
    const out = data?.ExecuteTransactionGroup;
    if (!out?.Success) {
        throw new Error(`${operationType} ${entityName} failed: ${(out?.ErrorMessages ?? []).join('; ')}`);
    }
    return out.ResultsJSON?.[0] ? JSON.parse(out.ResultsJSON[0]) : payload;
}

async function upsertByFilter(token, entityName, filter, createFields, updateFields = null) {
    const existing = await runView(token, entityName, filter, ['ID']);
    if (existing.length > 0) {
        const id = existing[0].ID;
        if (updateFields && Object.keys(updateFields).length > 0) {
            return txSave(token, entityName, 'Update', { ID: id, ...updateFields });
        }
        return existing[0];
    }
    return txSave(token, entityName, 'Create', createFields);
}

async function main() {
    console.log(`\n=== More Cheese (ICF) — BizApps Issues Showcase Seeder (${MJAPI_URL}) ===`);
    console.log(`Presenter: ${PRESENTER_EMAIL}\n`);

    const token = await devLogin(PRESENTER_EMAIL);

    // 1. Lookup reference metadata (Entities, Roles, Issue Types, Issue Statuses)
    const [entities, roles, issueTypes, issueStatuses, apps] = await Promise.all([
        runView(token, 'MJ: Entities', `Name = '${q(PEOPLE_ENTITY_NAME)}'`, ['ID', 'Name']),
        runView(token, 'MJ: Roles', `Name IN ('UI', 'Developer', 'Integration')`, ['ID', 'Name']),
        runView(token, 'MJ_BizApps_Issues: Issue Types', '', ['ID', 'Name']),
        runView(token, 'MJ_BizApps_Issues: Issue Status', '', ['ID', 'Name', 'Sequence']),
        runView(token, 'MJ: Applications', `Name = 'Issues'`, ['ID', 'Name']),
    ]);

    const peopleEntityId = entities[0]?.ID;
    if (!peopleEntityId) throw new Error(`Entity '${PEOPLE_ENTITY_NAME}' not found`);

    const roleByName = new Map(roles.map((r) => [r.Name, r.ID]));
    const typeByName = new Map(issueTypes.map((t) => [t.Name, t.ID]));
    const statusByName = new Map(issueStatuses.map((s) => [s.Name, s.ID]));
    const issuesAppId = apps[0]?.ID;

    for (const reqStatus of ['New', 'Triaged', 'In Progress', 'Waiting on Reporter', 'Resolved', 'Closed']) {
        if (!statusByName.has(reqStatus)) {
            throw new Error(`Required Issue Status '${reqStatus}' missing — push bizapps-issues metadata first.`);
        }
    }
    for (const reqType of ['Bug', 'Feature Request', 'Question', 'Feedback']) {
        if (!typeByName.has(reqType)) {
            throw new Error(`Required Issue Type '${reqType}' missing — push bizapps-issues metadata first.`);
        }
    }

    // 2. Ensure ICF Organizations
    const orgSpecs = [
        { key: 'icf', Name: 'International Cheese Federation (ICF)', Website: 'https://morecheese.org', Description: 'Global association of artisan cheesemakers, affineurs, and PDO creameries.' },
        { key: 'jura', Name: 'Fromagerie des Alpes Jura', Website: 'https://jura.morecheese.org', Description: 'Protected Comté and Beaufort alpine cooperative.' },
        { key: 'valle', Name: "Caseificio Valle d'Oro", Website: 'https://valledoro.morecheese.org', Description: 'Emilia-Romagna Parmigiano Reggiano and aged hard cheese producer.' },
        { key: 'moreau', Name: 'Maison Moreau Affineurs', Website: 'https://moreau.morecheese.org', Description: 'Limestone cave affinage house for washed-rind and bloomy cheeses.' },
        { key: 'kaasgilde', Name: 'Noord-Holland Kaasgilde', Website: 'https://kaasgilde.morecheese.org', Description: 'Farmstead Gouda cooperative and heritage dairy guild.' },
        { key: 'vermont', Name: 'Vermont Pasture Creamery', Website: 'https://vermont.morecheese.org', Description: 'North American pasture-raised alpine and clothbound cheddar creamery.' },
        { key: 'hokkaido', Name: 'Hokkaido Meadow Dairy', Website: 'https://hokkaido.morecheese.org', Description: 'Artisan raclette and washed-rind creamery in Tokachi.' },
    ];

    const orgIds = new Map();
    for (const spec of orgSpecs) {
        const rec = await upsertByFilter(
            token,
            'MJ_BizApps_Common: Organizations',
            `Name = '${q(spec.Name)}'`,
            { ID: deterministicUuid(`org:${spec.key}`), Name: spec.Name, Website: spec.Website, Description: spec.Description },
        );
        orgIds.set(spec.key, rec.ID);
    }
    console.log(`  ✔ Organizations ready (${orgIds.size})`);

    // 3. Ensure ICF Personas (People + RLS test Users)
    const peopleSpecs = [
        { key: 'claire', FirstName: 'Claire', LastName: 'Dubois', Email: PRESENTER_EMAIL, Title: 'Managing Director, ICF', isUser: false },
        { key: 'bianca', FirstName: 'Bianca', LastName: 'Fonseca', Email: 'bianca.fonseca@morecheese.org', Title: 'Director of Member Services', isUser: true, roles: ['UI'] },
        { key: 'marco', FirstName: 'Marco', LastName: 'Bellini', Email: 'marco.bellini@morecheese.org', Title: 'Chief Food-Safety & Appellation Officer', isUser: true, roles: ['UI'] },
        { key: 'haruto', FirstName: 'Haruto', LastName: 'Yamamoto', Email: 'haruto.yamamoto@morecheese.org', Title: 'Director of Sensory Lab & Judging', isUser: true, roles: ['UI'] },
        { key: 'astrid', FirstName: 'Astrid', LastName: 'Lindqvist', Email: 'astrid.lindqvist@morecheese.org', Title: 'VP of Congress Operations', isUser: true, roles: ['UI'] },
        { key: 'elena', FirstName: 'Elena', LastName: 'Kovacs', Email: 'elena.kovacs@morecheese.org', Title: 'Senior Cold-Chain & Exhibition Support Lead', isUser: true, roles: ['UI'] },
        { key: 'member', FirstName: 'Lucia', LastName: 'Rossi', Email: 'member.icf@morecheese.org', Title: "Head Cheesemaker, Caseificio Valle d'Oro", isUser: true, roles: ['UI'] },
        { key: 'outsider', FirstName: 'Devon', LastName: 'Mercer', Email: 'outsider.icf@morecheese.org', Title: 'Independent Dairy Trade Observer', isUser: true, roles: [] },
        { key: 'pieter', FirstName: 'Pieter', LastName: 'van Dijk', Email: 'pieter.vandijk@morecheese.org', Title: 'Quality Inspector, Noord-Holland Kaasgilde', isUser: false },
    ];

    const personIds = new Map();
    for (const p of peopleSpecs) {
        const rec = await upsertByFilter(
            token,
            PEOPLE_ENTITY_NAME,
            `LOWER(Email) = '${q(p.Email.toLowerCase())}'`,
            {
                ID: deterministicUuid(`person:${p.key}`),
                FirstName: p.FirstName,
                LastName: p.LastName,
                Email: p.Email,
                Title: p.Title,
            },
        );
        personIds.set(p.key, rec.ID);

        if (p.isUser) {
            const u = await upsertByFilter(
                token,
                'MJ: Users',
                `LOWER(Email) = '${q(p.Email.toLowerCase())}'`,
                {
                    ID: deterministicUuid(`user:${p.key}`),
                    Name: `${p.FirstName} ${p.LastName}`,
                    FirstName: p.FirstName,
                    LastName: p.LastName,
                    Title: p.Title,
                    Email: p.Email,
                    Type: 'User',
                    IsActive: true,
                },
            );
            for (const roleName of p.roles) {
                const roleId = roleByName.get(roleName);
                if (roleId) {
                    await upsertByFilter(
                        token,
                        'MJ: User Roles',
                        `UserID = '${q(u.ID)}' AND RoleID = '${q(roleId)}'`,
                        { ID: deterministicUuid(`userrole:${p.key}:${roleName}`), UserID: u.ID, RoleID: roleId },
                    );
                }
            }
            if (p.roles.includes('UI') && issuesAppId) {
                await upsertByFilter(
                    token,
                    'MJ: User Applications',
                    `UserID = '${q(u.ID)}' AND ApplicationID = '${q(issuesAppId)}'`,
                    { ID: deterministicUuid(`userapp:${p.key}:issues`), UserID: u.ID, ApplicationID: issuesAppId, Sequence: 20, IsActive: true },
                );
            }
        }
    }
    console.log(`  ✔ ICF personas & multi-persona accounts ready (${personIds.size})`);

    // 4. Seed 12 rich International Cheese Federation issues across all statuses & escalation bands
    const nowIso = new Date().toISOString();
    const issueSpecs = [
        {
            key: 'pdo-comte-dispute',
            Title: 'PDO Comté 24-Month Labeling Dispute — Unauthorized Alpine Seal on Export Lots',
            Description: 'Fromagerie des Alpes Jura reported three export palettes entering Zurich carrying the ICF Protected Appellation Alpine Seal without matching cave-aging lot certificates. Immediate compliance review and customs hold notice required before the World Cheese Congress showcase.',
            IssueType: 'Bug',
            Status: 'In Progress',
            Severity: 'Critical',
            Priority: 'Critical',
            Reporter: 'claire',
            Assignee: 'marco',
            AppScope: 'Appellation',
            EscalationProb: 0.942,
            EscalationBand: 'Critical',
            comments: [
                { key: 'c1', Author: 'member', Source: 'inbound', Body: 'Customs inspectors at Basel flagged Lot #FR-JURA-2026-884 after QR verification returned an unissued seal serial. Photos of the wheel stencil and export manifest attached in the member portal.' },
                { key: 'c2', Author: 'marco', Source: 'internal', Body: 'Root cause traced to a third-party co-packer reusing an archived 2025 PDF template. Drafting formal cease-and-desist advisory with Appellation Counsel and locking serial range #880–#895.' },
                { key: 'c3', Author: 'claire', Source: 'outbound', Body: 'Thank you for escalating immediately. ICF Appellation Compliance has placed an administrative hold on the affected serial range and issued a replacement verification certificate for the verified Jura lots.' },
            ],
        },
        {
            key: 'cold-chain-pavilion-b',
            Title: 'Cold-Chain Telemetry Excursion (+6.8°C) in Pavilion B Refrigerated Vault',
            Description: 'Continuous glycol sensors in Pavilion B (Raw-Milk Alpine & Blue Cheese Staging) recorded a 42-minute climb from 3.4°C to 6.8°C during overnight compressor defrost cycle. 118 competition wheels require food-safety clearance before blind judging opens.',
            IssueType: 'Bug',
            Status: 'Triaged',
            Severity: 'Critical',
            Priority: 'Critical',
            Reporter: 'elena',
            Assignee: 'elena',
            AppScope: 'Cold-Chain',
            EscalationProb: 0.918,
            EscalationBand: 'Critical',
            comments: [
                { key: 'c1', Author: 'elena', Source: 'internal', Body: 'Backup chiller loop engaged automatically at 04:18 UTC; core probe checks on 6 sentinel wheels remained below 4.9°C. Food-safety signoff from Marco Bellini scheduled for 09:00.' },
                { key: 'c2', Author: 'marco', Source: 'internal', Body: 'Reviewed thermal curve and core probes — zero microbiological threshold breach for raw-milk wheels aged >60 days. Requesting valve actuator replacement before Day 2 load-in.' },
            ],
        },
        {
            key: 'sensory-lab-barcode',
            Title: 'Sensory Lab Blind-Tasting Barcode Scanner Mismatch on Entry Batch #412',
            Description: 'Hand-held Zebra scanners on Judging Tables 4 and 5 map Batch #412 Washed-Rind entries to the Bloomy-Rind score rubric when scanned offline. Judges temporarily switched to manual blind entry codes.',
            IssueType: 'Bug',
            Status: 'New',
            Severity: 'High',
            Priority: 'High',
            Reporter: 'haruto',
            Assignee: 'astrid',
            AppScope: 'Sensory-Lab',
            EscalationProb: 0.815,
            EscalationBand: 'High',
            comments: [
                { key: 'c1', Author: 'haruto', Source: 'inbound', Body: 'Confirmed reproducible on Scanner #04 and #05 whenever Wi-Fi roams between Hall A and the Sensory Annex. Offline lookup table appears to sort category prefixes lexicographically instead of by ID.' },
            ],
        },
        {
            key: 'listeria-certificate-utf8',
            Title: 'Raw-Milk Listeria Swab Certificate Upload Fails for French Accented Filenames',
            Description: 'Artisan creameries uploading mandatory microbiology certificates named with accented characters (e.g., Époisses_Contrôle_Lot14.pdf) receive HTTP 400 on the portal upload endpoint.',
            IssueType: 'Bug',
            Status: 'In Progress',
            Severity: 'High',
            Priority: 'High',
            Reporter: 'claire',
            Assignee: 'marco',
            AppScope: 'Certification',
            EscalationProb: 0.764,
            EscalationBand: 'High',
            comments: [
                { key: 'c1', Author: 'member', Source: 'inbound', Body: 'Every PDF exported by our Jura veterinary lab includes accented characters in the filename. Renaming works around it, but 14 member creameries hit this error during registration.' },
                { key: 'c2', Author: 'bianca', Source: 'outbound', Body: 'We have reproduced the UTF-8 header normalization bug and are deploying a fix today so original lab filenames are preserved automatically.' },
            ],
        },
        {
            key: 'hokkaido-customs-pack',
            Title: 'Hokkaido Meadow Dairy Phytosanitary Cold-Pack Delayed at Zurich Freight Hub',
            Description: 'Air-freight consignment containing 18 Tokachi washed-rind entries for the International Trophy is held pending secondary dairy-origin attestation signature from ICF Secretariat.',
            IssueType: 'Bug',
            Status: 'In Progress',
            Severity: 'High',
            Priority: 'Critical',
            Reporter: 'claire',
            Assignee: 'elena',
            AppScope: 'Cold-Chain',
            EscalationProb: 0.831,
            EscalationBand: 'High',
            comments: [
                { key: 'c1', Author: 'elena', Source: 'outbound', Body: 'Countersigned veterinary attestation transmitted to Zurich perishable cargo desk; dry-ice top-up confirmed at 2.6°C.' },
                { key: 'c2', Author: 'claire', Source: 'internal', Body: 'Keep flagged Critical priority until customs release scan clears into Pavilion B receiving.' },
            ],
        },
        {
            key: 'parmigiano-api-timeout',
            Title: 'Parmigiano Reggiano Consorzio Geo-Origin Verification Webhook Rate-Limit Timeout',
            Description: 'Bulk verification of 140 Italian member creamery seals times out after 30 seconds during nightly accreditation sync because the partner API enforces a 20 req/min burst ceiling.',
            IssueType: 'Bug',
            Status: 'Triaged',
            Severity: 'High',
            Priority: 'High',
            Reporter: 'marco',
            Assignee: 'astrid',
            AppScope: 'Appellation',
            EscalationProb: 0.741,
            EscalationBand: 'High',
            comments: [
                { key: 'c1', Author: 'marco', Source: 'internal', Body: 'Switching batch worker to jittered token-bucket pacing (15 req/min) with resumable cursor checkpoints.' },
            ],
        },
        {
            key: 'congress-booth-power',
            Title: 'World Cheese Congress 2027 Exhibitor Booth 3-Phase Refrigeration Power Allocation',
            Description: 'Caseificio Valle d\'Oro requested an upgrade from 16A single-phase to 32A 3-phase power for dual Parmigiano cutting & temperature-controlled tasting counters at Stand C-14.',
            IssueType: 'Question',
            Status: 'Waiting on Reporter',
            Severity: 'Medium',
            Priority: 'High',
            Reporter: 'member',
            Assignee: 'astrid',
            AppScope: 'Congress',
            EscalationProb: 0.482,
            EscalationBand: 'Medium',
            comments: [
                { key: 'c1', Author: 'astrid', Source: 'outbound', Body: 'Venue engineering approved 32A 3-phase drop at Stand C-14. Please confirm plug connector standard (CEE 5-pin red) and chiller nameplate amperage by Friday.' },
            ],
        },
        {
            key: 'eu-allergen-export',
            Title: 'Multilingual Allergen & Milk-Type Disclosure Export for EU Customs Manifests',
            Description: 'Member creameries exporting mixed tasting flights ask for one-click CSV/PDF export declaring milk species (Cow, Goat, Sheep, Water Buffalo), pasteurization status, and rennet type in EN/FR/IT/DE.',
            IssueType: 'Feature Request',
            Status: 'New',
            Severity: 'Medium',
            Priority: 'Medium',
            Reporter: 'claire',
            Assignee: 'bianca',
            AppScope: 'Appellation',
            EscalationProb: 0.391,
            EscalationBand: 'Medium',
            comments: [
                { key: 'c1', Author: 'bianca', Source: 'internal', Body: 'Requested by 22 European guild members ahead of the 2027 Lyon Congress; clean candidate for next sprint alongside accreditation portal.' },
            ],
        },
        {
            key: 'gouda-vat-invoice',
            Title: 'Noord-Holland Kaasgilde Renewal Invoice PDF Missing EU VAT Registration Line',
            Description: 'Annual cooperative dues receipt omitted the NL-VAT reverse-charge registration block required by Dutch accounting teams.',
            IssueType: 'Feedback',
            Status: 'Waiting on Reporter',
            Severity: 'Medium',
            Priority: 'Medium',
            Reporter: 'pieter',
            Assignee: 'bianca',
            AppScope: 'Certification',
            EscalationProb: 0.415,
            EscalationBand: 'Medium',
            comments: [
                { key: 'c1', Author: 'bianca', Source: 'outbound', Body: 'Updated template ready in staging. Waiting on Pieter van Dijk to confirm the cooperative NL-VAT ID string before regenerating the 2026 receipt.' },
            ],
        },
        {
            key: 'buffalo-aroma-wheel',
            Title: 'Sensory Panelist Calibration Rubric — Add Water Buffalo Mozzarella Aroma Descriptors',
            Description: 'Expand the ICF Sensory Lab flavor wheel with sweet-cream, grassy-whey, and lactic-porcelain descriptors for Mozzarella di Bufala Campana judging panels.',
            IssueType: 'Feature Request',
            Status: 'Triaged',
            Severity: 'Low',
            Priority: 'Medium',
            Reporter: 'haruto',
            Assignee: 'haruto',
            AppScope: 'Sensory-Lab',
            EscalationProb: 0.184,
            EscalationBand: 'Low',
            comments: [
                { key: 'c1', Author: 'haruto', Source: 'internal', Body: 'Sensory Standards Subcommittee endorsed the 8 new aroma descriptors; scheduled for the Q1 rubric refresh.' },
            ],
        },
        {
            key: 'cave-humidity-drift',
            Title: 'Humidity Sensor Drift in Cave #4 Affinage Demonstration Pod (Root-Cause Resolved)',
            Description: 'Relative humidity readout in Cave #4 drifted +7% RH above handheld psychrometer verification during washed-rind affinage workshop.',
            IssueType: 'Bug',
            Status: 'Resolved',
            Severity: 'High',
            Priority: 'High',
            Reporter: 'elena',
            Assignee: 'elena',
            AppScope: 'Cold-Chain',
            EscalationProb: 0.21,
            EscalationBand: 'Low',
            comments: [
                { key: 'c1', Author: 'elena', Source: 'internal', Body: 'Root cause: salt-brine aerosol buildup on capacitive sensor filter cap. Replaced sintered PTFE filter, recalibrated against two-point salt standard, and verified ±0.4% RH accuracy over 24 hours.' },
                { key: 'c2', Author: 'claire', Source: 'outbound', Body: 'Confirmed steady 91.5% RH telemetry across the Cave #4 pod — adding monthly PTFE cap rinse to the facility preventive maintenance checklist.' },
            ],
        },
        {
            key: 'duplicate-judge-badge',
            Title: 'Duplicate Judge Credential Badge Printed for 2026 Regional Semi-Finals',
            Description: 'Two lanyard badges were emitted for Judge Camille Moreau after a quick last-minute table reassignment.',
            IssueType: 'Bug',
            Status: 'Closed',
            Severity: 'Low',
            Priority: 'Low',
            Reporter: 'astrid',
            Assignee: 'bianca',
            AppScope: 'Congress',
            EscalationProb: 0.062,
            EscalationBand: 'Low',
            comments: [
                { key: 'c1', Author: 'bianca', Source: 'outbound', Body: 'Voided older barcode, enabled badge-print idempotency key per judging session, and verified single active pass at check-in desk.' },
            ],
        },
    ];

    let createdIssues = 0;
    let updatedIssues = 0;
    let totalComments = 0;

    const tokenByKey = new Map([['claire', token]]);
    for (const p of peopleSpecs) {
        if (p.isUser && p.roles.includes('UI')) {
            try {
                tokenByKey.set(p.key, await devLogin(p.Email));
            } catch {
                // fallback to presenter token if dev-login unavailable for persona
            }
        }
    }

    for (const spec of issueSpecs) {
        const reporterId = personIds.get(spec.Reporter);
        const reporterEmail = peopleSpecs.find((p) => p.key === spec.Reporter)?.Email ?? PRESENTER_EMAIL;
        const assigneeId = personIds.get(spec.Assignee);
        const typeId = typeByName.get(spec.IssueType);
        const statusId = statusByName.get(spec.Status);

        const existing = await runView(
            token,
            'MJ_BizApps_Issues: Issues',
            `Title = '${q(spec.Title)}'`,
            ['ID', 'IssueNumber', 'StatusID'],
        );

        let issueId;
        if (existing.length > 0) {
            issueId = existing[0].ID;
            await txSave(token, 'MJ_BizApps_Issues: Issues', 'Update', {
                ID: issueId,
                Description: spec.Description,
                IssueTypeID: typeId,
                StatusID: statusId,
                Severity: spec.Severity,
                Priority: spec.Priority,
                ReporterPersonID: reporterId,
                ReporterEmail: reporterEmail,
                AssigneeEntityID: peopleEntityId,
                AssigneeRecordID: assigneeId,
                AppScope: spec.AppScope,
                PredictedCriticalEscalationProbability: spec.EscalationProb,
                PredictedEscalationRiskBand: spec.EscalationBand,
                PredictedEscalationScoredAt: nowIso,
            });
            updatedIssues++;
        } else {
            const created = await txSave(token, 'MJ_BizApps_Issues: Issues', 'Create', {
                ID: deterministicUuid(`issue:${spec.key}`),
                Title: spec.Title,
                Description: spec.Description,
                IssueTypeID: typeId,
                StatusID: statusId,
                Severity: spec.Severity,
                Priority: spec.Priority,
                ReporterPersonID: reporterId,
                ReporterEmail: reporterEmail,
                AssigneeEntityID: peopleEntityId,
                AssigneeRecordID: assigneeId,
                CreatedByPersonID: reporterId,
                AppScope: spec.AppScope,
                PredictedCriticalEscalationProbability: spec.EscalationProb,
                PredictedEscalationRiskBand: spec.EscalationBand,
                PredictedEscalationScoredAt: nowIso,
            });
            issueId = created.ID;
            createdIssues++;
        }

        for (const c of spec.comments) {
            const authorId = personIds.get(c.Author);
            const authorEmail = peopleSpecs.find((p) => p.key === c.Author)?.Email ?? PRESENTER_EMAIL;
            const authorToken = tokenByKey.get(c.Author) ?? token;
            const cId = deterministicUuid(`comment:${spec.key}:${c.key}`);
            const existingComment = await runView(token, 'MJ_BizApps_Issues: Issue Comments', `ID = '${q(cId)}'`, ['ID', 'AuthorEmail']);
            if (existingComment.length > 0 && existingComment[0].AuthorEmail?.toLowerCase() !== authorEmail.toLowerCase() && tokenByKey.has(c.Author)) {
                await txSave(token, 'MJ_BizApps_Issues: Issue Comments', 'Delete', { ID: cId }).catch(() => {});
                await txSave(authorToken, 'MJ_BizApps_Issues: Issue Comments', 'Create', {
                    ID: cId,
                    IssueID: issueId,
                    Body: c.Body,
                    AuthorPersonID: authorId,
                    AuthorEmail: authorEmail,
                    Source: c.Source,
                });
            } else if (existingComment.length === 0) {
                await txSave(authorToken, 'MJ_BizApps_Issues: Issue Comments', 'Create', {
                    ID: cId,
                    IssueID: issueId,
                    Body: c.Body,
                    AuthorPersonID: authorId,
                    AuthorEmail: authorEmail,
                    Source: c.Source,
                });
            }
            totalComments++;
        }
    }

    console.log(`  ✔ Issues ready: ${createdIssues} created, ${updatedIssues} updated (12 total across 6 statuses)`);
    console.log(`  ✔ Threaded comments ready: ${totalComments} (inbound + outbound + internal)`);
    console.log('\nPASS — More Cheese (ICF) BizApps Issues showcase dataset is ready.\n');
}

main().catch((err) => {
    console.error('\n[seed:showcase] FAILED:', err);
    process.exit(1);
});
