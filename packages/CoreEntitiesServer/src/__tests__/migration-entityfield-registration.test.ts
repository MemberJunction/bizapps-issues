import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Contract: a column that a migration adds to an existing table must reach MJ's metadata.
 *
 * MJ reads every entity through its base view (`SELECT *`). When the view returns a column that has
 * no `EntityField` row:
 *   - `BaseEntity.SetMany(data, false)` throws `Field <X> does not exist on <Entity>` (record load), and
 *   - SQL Server saves fail, because `@ResultTable` is declared from the entity's fields while
 *     `INSERT INTO @ResultTable EXEC spCreate/spUpdate` receives every view column
 *     ("Column name or number of supplied values does not match table definition").
 *
 * Issue #130: V202612081500 added the persisted computed columns `Issue.AssigneeRecordUUID` and
 * `Issue.SourceRecordUUID` without any EntityField registration, so creating an Issue on v7 failed.
 * CodeGen normally writes these rows; a hand-written schema migration that skips CodeGen does not.
 * This test fails the build whenever that happens again, on either database platform.
 */

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');

type Dialect = 'sqlserver' | 'postgresql';

interface MigrationFile {
    name: string;
    sql: string;
}

interface AddedColumn {
    migration: string;
    table: string;
    column: string;
}

/** Migrations of one dialect in Flyway order (B baseline first, then V by version). */
function loadMigrations(dialect: Dialect): MigrationFile[] {
    const dir = path.join(REPO_ROOT, dialect === 'sqlserver' ? 'migrations' : 'migrations-pg');
    const names = fs
        .readdirSync(dir)
        .filter((n) => n.endsWith('.sql') && /^[BV]\d+__/.test(n))
        .sort((a, b) => flywayVersion(a).localeCompare(flywayVersion(b)) || a.localeCompare(b));
    if (names.length === 0) {
        throw new Error(`No migrations found in ${dir}`);
    }
    return names.map((name) => ({ name, sql: fs.readFileSync(path.join(dir, name), 'utf8') }));
}

function flywayVersion(fileName: string): string {
    const match = /^[BV](\d+)__/.exec(fileName);
    if (!match) {
        throw new Error(`Not a Flyway migration file name: ${fileName}`);
    }
    return match[1];
}

/** Strips `--` line comments and block comments so commented-out DDL is never counted. */
function stripComments(sql: string): string {
    return sql.replace(/\/\*[\s\S]*?\*\//g, '').replace(/--[^\n]*/g, '');
}

const IDENT = String.raw`(?:\[([^\]]+)\]|"([^"]+)"|([A-Za-z_][A-Za-z0-9_]*))`;
const QUALIFIED_TABLE = String.raw`(?:(?:\[[^\]]+\]|"[^"]+"|\$\{[^}]+\}|[A-Za-z_][A-Za-z0-9_]*)\.)?${IDENT}`;

/** Splits on commas that are not inside parentheses or string literals. */
function splitTopLevel(text: string): string[] {
    const parts: string[] = [];
    let depth = 0;
    let inString = false;
    let current = '';
    for (const ch of text) {
        if (ch === "'") inString = !inString;
        if (!inString && ch === '(') depth++;
        if (!inString && ch === ')') depth--;
        if (!inString && depth === 0 && ch === ',') {
            parts.push(current);
            current = '';
            continue;
        }
        current += ch;
    }
    parts.push(current);
    return parts;
}

/**
 * Columns added to an existing table by `ALTER TABLE ... ADD [COLUMN] <name> ...`, including every
 * column of a comma-separated list (`ADD a INT, b BIT` on SQL Server, `ADD COLUMN a ..., ADD COLUMN b ...`
 * on PostgreSQL). Skips constraints and MJ's own `__mj_*` timestamp columns (CodeGen registers those).
 */
function findAddedColumns(migrations: MigrationFile[]): AddedColumn[] {
    const alter = new RegExp(String.raw`ALTER\s+TABLE\s+${QUALIFIED_TABLE}\s+ADD\s+`, 'gi');
    const columnName = new RegExp(String.raw`^\s*(?:ADD\s+)?(?:COLUMN\s+)?(?:IF\s+NOT\s+EXISTS\s+)?${IDENT}`, 'i');
    const added: AddedColumn[] = [];
    for (const m of migrations) {
        const sql = stripComments(m.sql);
        for (const match of sql.matchAll(alter)) {
            const table = match[1] ?? match[2] ?? match[3];
            const bodyStart = (match.index ?? 0) + match[0].length;
            const rest = sql.slice(bodyStart);
            const end = rest.search(/;|\n\s*GO\b/i);
            const body = end === -1 ? rest : rest.slice(0, end);
            for (const segment of splitTopLevel(body)) {
                const col = columnName.exec(segment);
                if (!col) continue;
                const column = col[1] ?? col[2] ?? col[3];
                if (/^(CONSTRAINT|PRIMARY|FOREIGN|UNIQUE|CHECK|DEFAULT)$/i.test(column) || column.startsWith('__mj_')) {
                    continue;
                }
                added.push({ migration: m.name, table, column });
            }
        }
    }
    return added;
}

/** The text of every `INSERT INTO <mj>.EntityField` statement, up to its batch/statement end. */
function entityFieldInsertBlocks(migrations: MigrationFile[]): string[] {
    const insert = /INSERT\s+INTO\s+(?:\[[^\]]+\]|"[^"]+"|\$\{[^}]+\}|\w+)\s*\.\s*(?:\[EntityField\]|"EntityField"|EntityField(?![A-Za-z0-9_]))/gi;
    const blocks: string[] = [];
    for (const m of migrations) {
        const sql = stripComments(m.sql);
        for (const match of sql.matchAll(insert)) {
            const start = match.index ?? 0;
            const rest = sql.slice(start);
            const end = rest.search(/\n\s*GO\b|\bEND\s*;|ON\s+CONFLICT\b|;\s*\n/i);
            blocks.push(end === -1 ? rest : rest.slice(0, end));
        }
    }
    return blocks;
}

function isRegistered(column: string, blocks: string[]): boolean {
    const literal = new RegExp(String.raw`N?'${column}'`);
    return blocks.some((b) => literal.test(b));
}

describe('migrations register every added column as an EntityField (issue #130)', () => {
    for (const dialect of ['sqlserver', 'postgresql'] as const) {
        it(`${dialect}: each ALTER TABLE ... ADD column has an EntityField row`, () => {
            const migrations = loadMigrations(dialect);
            const blocks = entityFieldInsertBlocks(migrations);
            const added = findAddedColumns(migrations);
            // Guard against a parser regression that would make this test vacuous.
            // PredictedEscalationScoredAt is the last column of a multi-column ADD list.
            expect(added.map((c) => c.column)).toEqual(
                expect.arrayContaining(['AssigneeRecordUUID', 'SourceRecordUUID', 'IsResolved', 'PredictedEscalationScoredAt'])
            );

            const missing = added
                .filter((c) => !isRegistered(c.column, blocks))
                .map((c) => `${c.table}.${c.column} (added in ${c.migration})`);
            expect(missing, 'columns returned by a base view with no EntityField row break load and save').toEqual([]);
        });
    }

    for (const dialect of ['sqlserver', 'postgresql'] as const) {
        it(`${dialect}: each ALTER TABLE ... ADD column has a column description`, () => {
            // CodeGen copies the column description into EntityField.Description (AutoUpdateDescription = 1).
            // Without one, the next CodeGen run clears whatever description the migration registered.
            const migrations = loadMigrations(dialect);
            const corpus = migrations.map((m) => stripComments(m.sql)).join('\n');
            const missing = findAddedColumns(migrations)
                .filter((c) => {
                    const described =
                        dialect === 'sqlserver'
                            ? new RegExp(String.raw`sp_addextendedproperty[\s\S]{0,600}?@level2name\s*=\s*N?'${c.column}'`, 'i')
                            : new RegExp(String.raw`COMMENT\s+ON\s+COLUMN\s+[^;]*\.\s*"?${c.column}"?\s+IS`, 'i');
                    return !described.test(corpus);
                })
                .map((c) => `${c.table}.${c.column} (added in ${c.migration})`);
            expect(missing, 'added columns without a description lose their EntityField description on CodeGen').toEqual([]);
        });
    }

    it('sqlserver: vwIssuesGenerated and vwIssues are refreshed after the RecordUUID columns are added', () => {
        // SQL Server binds `SELECT i.*` to the column list at view creation. Without sp_refreshview (or a
        // recreate) after V202612081500, the views may or may not expose the new columns depending on the
        // host's history, and the EntityField rows would then disagree with the view.
        const migrations = loadMigrations('sqlserver');
        const addIndex = migrations.findIndex((m) => /ADD\s+\[SourceRecordUUID\]/i.test(m.sql));
        expect(addIndex).toBeGreaterThanOrEqual(0);
        const later = migrations.slice(addIndex + 1).map((m) => stripComments(m.sql)).join('\n');
        for (const view of ['vwIssuesGenerated', 'vwIssues']) {
            // CodeGen refreshes a layered view inside sp_executesql, so its name may sit in doubled quotes ('').
            const refreshed = new RegExp(String.raw`sp_refreshview\s+N?'{1,2}\[?\$\{flyway:defaultSchema\}\]?\.\[?${view}\]?'`, 'i');
            const recreated = new RegExp(String.raw`CREATE\s+(OR\s+ALTER\s+)?VIEW\s+\[?\$\{flyway:defaultSchema\}\]?\.\[?${view}\]?\s`, 'i');
            expect(refreshed.test(later) || recreated.test(later), `${view} must be refreshed after V202612081500`).toBe(true);
        }
    });

    for (const dialect of ['sqlserver', 'postgresql'] as const) {
        it(`${dialect}: vwIssueComments exposes the Issue virtual column and registers its EntityField (#133)`, () => {
            const migrations = loadMigrations(dialect);
            const blocks = entityFieldInsertBlocks(migrations);
            expect(isRegistered('Issue', blocks), 'Issue Comments.Issue EntityField must be registered').toBe(true);

            const corpus = migrations.map((m) => stripComments(m.sql)).join('\n');
            const issueColInView =
                dialect === 'sqlserver'
                    ? /\.\[IssueNumber\]\s+AS\s+\[Issue\]/i
                    : /\."IssueNumber"\s+AS\s+"Issue"/i;
            expect(issueColInView.test(corpus), `vwIssueComments must project IssueNumber AS Issue on ${dialect}`).toBe(true);
        });

        it(`${dialect}: vwIssuesGenerated exposes the Organization virtual column and registers its EntityField (#133)`, () => {
            const migrations = loadMigrations(dialect);
            const blocks = entityFieldInsertBlocks(migrations);
            expect(isRegistered('Organization', blocks), 'Issues.Organization EntityField must be registered').toBe(true);

            const corpus = migrations.map((m) => stripComments(m.sql)).join('\n');
            const orgColInView =
                dialect === 'sqlserver'
                    ? /Organization_OrganizationID\.\[Name\]\s+AS\s+\[Organization\]/i
                    : /Organization_OrganizationID\."Name"\s+AS\s+"Organization"/i;
            expect(orgColInView.test(corpus), `vwIssuesGenerated must project Organization Name AS Organization on ${dialect}`).toBe(true);
        });
    }
});

/**
 * MJ's migration rules forbid existence guards in hand-written DDL: Skyway runs each migration once, so a
 * guard only hides schema drift, and `mj migrate convert` cannot translate them (it silently drops a
 * guarded `sp_refreshview` and emits invalid PL/pgSQL for `sys.extended_properties` lookups). CodeGen's
 * own output may contain guards, so only the hand-written part above the CodeGen banner is checked.
 * Released migrations are immutable, so the rule applies from the first migration written after it.
 */
const GUARD_RULE_FROM_VERSION = '202612131830';
// The banner line itself (` * CODEGEN OUTPUT` inside a block comment), not any mention of CODEGEN: a stray
// `-- CODEGEN note` above a guard must not hide it.
const CODEGEN_BANNER = /^\s*\*\s*CODEGEN OUTPUT\s*$/m;
const EXISTENCE_GUARDS: ReadonlyArray<{ name: string; pattern: RegExp }> = [
    { name: 'IF OBJECT_ID(...)', pattern: /\bIF\s+OBJECT_ID\s*\(/i },
    { name: 'IF COL_LENGTH(...)', pattern: /\bIF\s+COL_LENGTH\s*\(/i },
    { name: 'IF [NOT] EXISTS (SELECT ... sys.*)', pattern: /\bIF\s+(?:NOT\s+)?EXISTS\s*\(\s*SELECT[\s\S]{0,400}?\bsys\./i },
    { name: 'DROP ... IF EXISTS', pattern: /\bDROP\s+\w+\s+IF\s+EXISTS\b/i },
];

function handWrittenPart(sql: string): string {
    const banner = CODEGEN_BANNER.exec(sql);
    return stripComments(banner ? sql.slice(0, banner.index) : sql);
}

function findExistenceGuards(sql: string): string[] {
    const handWritten = handWrittenPart(sql);
    return EXISTENCE_GUARDS.filter((g) => g.pattern.test(handWritten)).map((g) => g.name);
}

describe('hand-written migration DDL has no existence guards', () => {
    const current = loadMigrations('sqlserver').filter((m) => flywayVersion(m.name) >= GUARD_RULE_FROM_VERSION);

    it('applies to at least one migration', () => {
        expect(current.length).toBeGreaterThan(0);
    });

    it('finds a guard that a comment mentioning CODEGEN sits above', () => {
        const sql = "-- CODEGEN note\nIF OBJECT_ID(N'x.y', N'V') IS NOT NULL EXEC sp_refreshview N'x.y';\nGO\n";
        expect(findExistenceGuards(sql)).toEqual(['IF OBJECT_ID(...)']);
    });

    it('ignores guards below the CODEGEN OUTPUT banner', () => {
        const sql = "EXEC sp_addextendedproperty N'MS_Description';\nGO\n/****\n * CODEGEN OUTPUT\n ****/\nIF NOT EXISTS (SELECT 1 FROM sys.objects) BEGIN SELECT 1 END;\n";
        expect(findExistenceGuards(sql)).toEqual([]);
    });

    for (const migration of current) {
        it(`sqlserver: ${migration.name}`, () => {
            expect(findExistenceGuards(migration.sql), `existence guards above the CodeGen banner in ${migration.name}`).toEqual([]);
        });
    }
});
