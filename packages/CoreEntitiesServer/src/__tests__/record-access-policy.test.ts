import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');

describe('bizapps-issues — Record Access Slice 7B Metadata & Dual-DB Migration Contract', () => {
    it('declares EntityAccessPolicy rows for Issue (creator, reporter, polymorphic assignees) and IssueComment (author + ParentInherit)', () => {
        const policies = JSON.parse(
            fs.readFileSync(path.join(REPO_ROOT, 'metadata/entity-access-policies/.entity-access-policies.json'), 'utf8')
        ) as Array<{ fields: { Name: string; PolicyKind: string; PrincipalSourceType: string | null; VisibilityTierMapJSON?: string | null } }>;
        expect(policies).toHaveLength(7);
        const names = policies.map((p) => p.fields.Name);
        expect(names).toContain('Issues: CreatedByPerson Owner');
        expect(names).toContain('Issues: ReporterPerson Owner');
        expect(names).toContain('Issues: Assignee User');
        expect(names).toContain('Issues: Assignee Employee');
        expect(names).toContain('Issues: Assignee Person');
        expect(names).toContain('IssueComments: Author Person');
        expect(names).toContain('IssueComments: Parent Issue Inherit');
        const commentAuthor = policies.find((p) => p.fields.Name === 'IssueComments: Author Person');
        expect(JSON.parse(commentAuthor!.fields.VisibilityTierMapJSON!)).toEqual({
            inbound: 2,
            internal: 1,
            outbound: 2,
        });
    });

    it('ships dual-DB migrations with ANSI/QUOTED_IDENTIFIER, AssigneeRecordUUID trigger projection, and atomic backfill before RecordGrant flip', () => {
        const ss = fs.readFileSync(path.join(REPO_ROOT, 'migrations/V202612081500__v1.5.x__RecordAccess_RLS.sql'), 'utf8');
        const pg = fs.readFileSync(path.join(REPO_ROOT, 'migrations-pg/V202612081500__v1.5.x__RecordAccess_RLS.pg.sql'), 'utf8');
        expect(ss.indexOf('SET QUOTED_IDENTIFIER ON;')).toBeLessThan(ss.indexOf('ADD [AssigneeRecordUUID] AS TRY_CONVERT'));
        expect(ss).toContain('ADD [AssigneeRecordUUID] AS TRY_CONVERT');
        expect(ss).toContain('ADD [SourceRecordUUID] AS TRY_CONVERT');
        expect(ss).toContain('i.[AssigneeRecordUUID] AS [PrincipalID]');
        expect(pg).toContain('ADD COLUMN "AssigneeRecordUUID" uuid GENERATED ALWAYS AS');
        expect(pg).toContain('ADD COLUMN "SourceRecordUUID" uuid GENERATED ALWAYS AS');
        expect(pg).toContain('i."AssigneeRecordUUID" AS "PrincipalID"');
        expect(ss.indexOf('INSERT INTO [${mjSchema}].[RecordAccessGrant]')).toBeLessThan(
            ss.indexOf("SET [RecordAccessModel] = N'RecordGrant'")
        );
        expect(pg.indexOf('INSERT INTO "${mjSchema}"."RecordAccessGrant"')).toBeLessThan(
            pg.indexOf(`SET "RecordAccessModel" = 'RecordGrant'`)
        );
    });
});
