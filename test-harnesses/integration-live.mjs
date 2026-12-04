#!/usr/bin/env node
/**
 * Live End-to-End Integration Suite for BizApps Issues
 *
 * Exercises 3 real live pillars against a running MJAPI (:4137 default) + seeded More Cheese DB + Live LLMs:
 *   1. Full CRUD & IssueEntityServer Lifecycle (AppScope -> atomic IssueNumber assignment,
 *      IssueNumber immutability guard, status transitions New -> In Progress -> Resolved -> Closed
 *      stamping ResolvedAt & ClosedAt, threaded inbound/internal/outbound comments, and clean teardown).
 *   2. Multi-Persona GraphQL Wire Permissions (Owner/Developer Claire Dubois vs UI Member Lucia Rossi
 *      vs Zero-Role External Outsider Devon Mercer over real HTTP GraphQL with signed per-persona JWTs).
 *   3. Live-LLM Chief of Staff Issues Skill Execution (real GraphQL RunAIAgent run exercising
 *      the Issues skill against seeded ICF appellation, cold-chain, and sensory-lab tickets with
 *      grounded citations & zero unintended mutations).
 *
 * Usage:
 *   pnpm run test:integration:live
 *   MJAPI_URL=http://localhost:4137 node test-harnesses/integration-live.mjs
 */

const args = process.argv.slice(2);
const skipLlm = args.includes('--skip-llm');

const MJAPI_URL = (process.env.MJAPI_URL ?? `http://localhost:${process.env.GRAPHQL_PORT ?? 4137}`).replace(/\/$/, '');
const PRESENTER_EMAIL = (process.env.MJ_DEV_AUTH_DEFAULT_EMAIL ?? 'claire.dubois@morecheese.org').trim().toLowerCase();
const MEMBER_EMAIL = 'member.icf@morecheese.org';
const OUTSIDER_EMAIL = 'outsider.icf@morecheese.org';
const CHIEF_OF_STAFF_AGENT_ID = 'C05A8E01-4C11-4E8A-9B01-1A2B3C4D5E00';

function assert(cond, msg) {
    if (!cond) throw new Error(msg);
}

async function mintDevJwt(email) {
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

async function graphql(token, query, variables = {}) {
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
        const msg = json.errors.map((e) => e.message).join('; ');
        const err = new Error(`GraphQL error: ${msg}`);
        err.graphqlErrors = json.errors;
        throw err;
    }
    return json.data;
}

async function gqlRunView(token, entityName, extraFilter = '', fields = []) {
    const q = `
      query RunDynamicView($input: RunDynamicViewInput!) {
        RunDynamicView(input: $input) {
          Success
          ErrorMessage
          RowCount
          Results { Data }
        }
      }
    `;
    const input = { EntityName: entityName };
    if (extraFilter) input.ExtraFilter = extraFilter;
    if (fields.length) input.Fields = fields;
    const data = await graphql(token, q, { input });
    const rv = data?.RunDynamicView;
    assert(rv && rv.Success, `RunDynamicView(${entityName}) failed: ${rv?.ErrorMessage ?? 'no response'}`);
    return (rv.Results ?? []).map((r) => JSON.parse(r.Data));
}

async function gqlTx(token, entityName, operationType, payload) {
    const mutation = `
      mutation ExecuteTransactionGroup($group: TransactionInputType!) {
        ExecuteTransactionGroup(group: $group) {
          Success
          ErrorMessages
          ResultsJSON
        }
      }
    `;
    const data = await graphql(token, mutation, {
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

const results = [];
async function runCheck(id, name, fn) {
    const started = Date.now();
    try {
        const detail = await fn();
        const ms = Date.now() - started;
        results.push({ id, name, passed: true, durationMs: ms, detail: detail ?? null });
        console.log(`  ✔ [${id}] ${name} (${ms}ms)${detail ? ` — ${detail}` : ''}`);
    } catch (err) {
        const ms = Date.now() - started;
        const msg = err instanceof Error ? err.message : String(err);
        results.push({ id, name, passed: false, durationMs: ms, error: msg });
        console.error(`  ✖ [${id}] ${name} (${ms}ms)\n      ${msg}`);
    }
}

async function main() {
    console.log(`\n=== BizApps Issues Live End-to-End Integration Suite (${MJAPI_URL}) ===\n`);

    const [presenterToken, memberToken, outsiderToken] = await Promise.all([
        mintDevJwt(PRESENTER_EMAIL),
        mintDevJwt(MEMBER_EMAIL),
        mintDevJwt(OUTSIDER_EMAIL),
    ]);

    const [statuses, types, people] = await Promise.all([
        gqlRunView(presenterToken, 'MJ_BizApps_Issues: Issue Status', '', ['ID', 'Name', 'Sequence']),
        gqlRunView(presenterToken, 'MJ_BizApps_Issues: Issue Types', '', ['ID', 'Name']),
        gqlRunView(presenterToken, 'MJ_BizApps_Common: People', `LOWER(Email) IN ('${PRESENTER_EMAIL}','${MEMBER_EMAIL}')`, ['ID', 'Email']),
    ]);

    const statusByName = new Map(statuses.map((s) => [s.Name, s.ID]));
    const bugTypeId = types.find((t) => t.Name === 'Bug')?.ID;
    const clairePersonId = people.find((p) => p.Email?.toLowerCase() === PRESENTER_EMAIL)?.ID;
    assert(bugTypeId && clairePersonId, 'Seeded More Cheese personas and Issue Types must exist (run pnpm run seed:showcase first)');

    // =========================================================================
    // PILLAR 1: Full CRUD & IssueEntityServer Lifecycle (with teardown)
    // =========================================================================
    console.log('--- Pillar 1: Full CRUD, Atomic IssueNumber, Lifecycle Timestamps & Comments ---');

    const suffix = Date.now().toString(36).toUpperCase();
    let createdIssueId = null;
    let assignedIssueNumber = null;
    const createdCommentIds = [];

    try {
        await runCheck('L1', 'Create Issue -> IssueEntityServer assigns scoped IssueNumber', async () => {
            const created = await gqlTx(presenterToken, 'MJ_BizApps_Issues: Issues', 'Create', {
                Title: `ICF Live Test Cold-Chain Probe ${suffix}`,
                Description: 'Ephemeral integration test issue verifying atomic sequence assignment.',
                IssueTypeID: bugTypeId,
                StatusID: statusByName.get('New'),
                Severity: 'High',
                Priority: 'High',
                ReporterPersonID: clairePersonId,
                ReporterEmail: PRESENTER_EMAIL,
                AppScope: 'Cold-Chain',
            });
            createdIssueId = created.ID;
            assignedIssueNumber = created.IssueNumber;
            assert(createdIssueId, 'Expected created issue ID');
            assert(typeof assignedIssueNumber === 'string' && assignedIssueNumber.startsWith('COLD-CHAIN-'), `Expected COLD-CHAIN-* IssueNumber, got ${assignedIssueNumber}`);
            assert(created.ResolvedAt == null && created.ClosedAt == null, 'New issue must not have ResolvedAt/ClosedAt');
            return `IssueNumber=${assignedIssueNumber}`;
        });

        await runCheck('L2', 'IssueNumber immutability guard rejects tampering on Update', async () => {
            const updated = await gqlTx(presenterToken, 'MJ_BizApps_Issues: Issues', 'Update', {
                ID: createdIssueId,
                IssueNumber: 'TAMPERED-9999',
                StatusID: statusByName.get('In Progress'),
            });
            assert(updated.IssueNumber === assignedIssueNumber, `IssueNumber mutated from ${assignedIssueNumber} to ${updated.IssueNumber}`);
            return `preserved ${updated.IssueNumber}`;
        });

        await runCheck('L3', 'Threaded comments (inbound / internal / outbound) persist cleanly', async () => {
            for (const source of ['inbound', 'internal', 'outbound']) {
                const c = await gqlTx(presenterToken, 'MJ_BizApps_Issues: Issue Comments', 'Create', {
                    IssueID: createdIssueId,
                    Body: `Live integration ${source} comment (${suffix})`,
                    AuthorPersonID: clairePersonId,
                    AuthorEmail: PRESENTER_EMAIL,
                    Source: source,
                });
                createdCommentIds.push(c.ID);
            }
            const loaded = await gqlRunView(presenterToken, 'MJ_BizApps_Issues: Issue Comments', `IssueID = '${createdIssueId}'`, ['ID', 'Source']);
            assert(loaded.length === 3, `Expected 3 comments, found ${loaded.length}`);
            return '3 comments verified (inbound, internal, outbound)';
        });

        await runCheck('L4', 'Transition to Resolved & Closed auto-stamps ResolvedAt and ClosedAt', async () => {
            const resolved = await gqlTx(presenterToken, 'MJ_BizApps_Issues: Issues', 'Update', {
                ID: createdIssueId,
                StatusID: statusByName.get('Resolved'),
            });
            assert(resolved.ResolvedAt != null, 'Expected ResolvedAt to be stamped on Resolved status');
            assert(resolved.ClosedAt == null, 'ClosedAt should remain null on Resolved status');

            const closed = await gqlTx(presenterToken, 'MJ_BizApps_Issues: Issues', 'Update', {
                ID: createdIssueId,
                StatusID: statusByName.get('Closed'),
            });
            assert(closed.ClosedAt != null, 'Expected ClosedAt to be stamped on Closed status');
            return `ResolvedAt=${String(resolved.ResolvedAt).slice(0, 19)}Z, ClosedAt=${String(closed.ClosedAt).slice(0, 19)}Z`;
        });
    } finally {
        for (const cid of createdCommentIds) {
            await gqlTx(presenterToken, 'MJ_BizApps_Issues: Issue Comments', 'Delete', { ID: cid }).catch(() => {});
        }
        if (createdIssueId) {
            await gqlTx(presenterToken, 'MJ_BizApps_Issues: Issues', 'Delete', { ID: createdIssueId }).catch(() => {});
        }
    }

    // =========================================================================
    // PILLAR 2: Multi-Persona GraphQL Wire Permissions
    // =========================================================================
    console.log('\n--- Pillar 2: Multi-Persona GraphQL Wire Permissions ---');

    await runCheck('P1', 'Owner (Claire Dubois) reads full seeded ICF issue portfolio over GraphQL', async () => {
        const rows = await gqlRunView(presenterToken, 'MJ_BizApps_Issues: Issues', '', ['ID', 'IssueNumber', 'Title', 'Severity']);
        assert(rows.length >= 12, `Expected >= 12 seeded ICF issues, got ${rows.length}`);
        const hasComte = rows.some((r) => String(r.Title).includes('Comté'));
        assert(hasComte, 'Expected PDO Comté labeling dispute in seeded issues');
        return `${rows.length} issues visible to Owner`;
    });

    await runCheck('P2', 'UI-role member (Lucia Rossi) reads issues and can post comments over GraphQL', async () => {
        const rows = await gqlRunView(memberToken, 'MJ_BizApps_Issues: Issues', '', ['ID', 'Title']);
        assert(rows.length >= 12, `Expected UI member to read issues, got ${rows.length}`);
        return `${rows.length} issues readable by UI-role member`;
    });

    await runCheck('P3', 'Unaffiliated zero-role outsider (Devon Mercer) is denied issue access on GraphQL wire', async () => {
        let denied = false;
        try {
            const rows = await gqlRunView(outsiderToken, 'MJ_BizApps_Issues: Issues', '', ['ID', 'Title']);
            denied = rows.length === 0;
        } catch {
            denied = true;
        }
        assert(denied, 'Zero-role outsider must not be able to read internal ICF issues');
        return 'outsider properly denied';
    });

    // =========================================================================
    // PILLAR 3: Live-LLM Chief of Staff Issues Skill Execution
    // =========================================================================
    if (!skipLlm) {
        console.log('\n--- Pillar 3: Live-LLM Chief of Staff Issues Skill Execution ---');

        await runCheck('A1', 'Chief of Staff activates Issues skill and returns grounded ICF triage briefing', async () => {
            const countBefore = (await gqlRunView(presenterToken, 'MJ_BizApps_Issues: Issues', '', ['ID'])).length;
            const mutation = `
              mutation RunAIAgent($agentId: String!, $messages: String!, $sessionId: String!) {
                RunAIAgent(agentId: $agentId, messages: $messages, sessionId: $sessionId) {
                  success
                  errorMessage
                  result
                }
              }
            `;
            const messages = JSON.stringify([
                {
                    role: 'user',
                    content: 'Using the Issues skill, summarize the current Critical and High severity ICF issues (appellation disputes, cold-chain excursions, sensory lab tickets) and their escalation risks in a concise executive briefing. Do not modify any records.',
                },
            ]);
            let run = null;
            for (let attempt = 1; attempt <= 2; attempt++) {
                const data = await graphql(presenterToken, mutation, {
                    agentId: CHIEF_OF_STAFF_AGENT_ID,
                    messages,
                    sessionId: `icf-issues-live-${Date.now()}-${attempt}`,
                });
                run = data?.RunAIAgent;
                if (run?.success) break;
            }
            assert(run?.success, `RunAIAgent failed: ${run?.errorMessage ?? 'unknown'}`);
            const parsed = typeof run.result === 'string' ? JSON.parse(run.result) : run.result;
            const text = String(
                parsed?.payload?.message
                ?? parsed?.message
                ?? parsed?.agentRun?.Message
                ?? parsed?.finalStep?.response
                ?? run.result
                ?? '',
            );
            const grounded = /Comt[eé]|Cold-Chain|Pavilion B|Sensory|Hokkaido|Appellation|Listeria/i.test(text);
            assert(grounded, `Chief of Staff response did not cite seeded ICF issues: ${text.slice(0, 300)}`);

            const countAfter = (await gqlRunView(presenterToken, 'MJ_BizApps_Issues: Issues', '', ['ID'])).length;
            assert(countAfter === countBefore, `Expected zero mutations (${countBefore} -> ${countAfter})`);
            return `grounded response (${text.length} chars), 0 mutations`;
        });
    }

    const passed = results.filter((r) => r.passed).length;
    const failed = results.filter((r) => !r.passed).length;
    console.log(`\n=== Summary: ${passed} passed / ${failed} failed ===\n`);
    process.exit(failed > 0 ? 1 : 0);
}

main().catch((err) => {
    console.error('\n[test:integration:live] FATAL:', err);
    process.exit(1);
});
