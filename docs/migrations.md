# Writing migrations in this repo

MemberJunction's rules (`migrations/CLAUDE.md` in the MJ repo) apply. This page adds what this repo has
learned on top of them. Read it before you write a migration or paste CodeGen output into one.

## The hand-written part

- **No existence guards.** Do not write `IF OBJECT_ID(...)`, `IF COL_LENGTH(...)`,
  `IF [NOT] EXISTS (SELECT ... sys.*)` or `DROP ... IF EXISTS` above the CodeGen banner. Skyway runs each
  migration once, and `mj migrate convert` cannot translate guards: it drops a guarded `sp_refreshview`
  without a warning and emits invalid PL/pgSQL for `sys.extended_properties` lookups. The test
  `packages/CoreEntitiesServer/src/__tests__/migration-entityfield-registration.test.ts` enforces this for
  every SQL Server migration from `V202612131830` on.
- **Describe every new column** with `sp_addextendedproperty`. CodeGen copies the description into
  `EntityField.Description`; without one, every CodeGen run clears the description.
- **Never write `EntityField` rows by hand.** CodeGen creates them. A column a migration adds to an
  existing table must reach `EntityField`, or saves and record loads fail (#130). The same test checks this
  on both dialects.
- **Name the file for the version it ships in.** A `minor` changeset on a `7.0.x` package ships in `7.1.0`,
  so the file is `V<timestamp>__v7.1.x__<Description>.sql`.

## Appending CodeGen output

MJ's default: run `mj codegen`, paste the whole `CodeGen_Run_*.sql` below 50 blank lines and a
`CODEGEN OUTPUT` banner, and never edit it by hand. Before you paste, check what the run contains. The
generator version in use can differ from the one that produced the released migrations.

1. **Diff every regenerated view and procedure against its last released definition** (the newest
   migration that creates it). Do not call output "unchanged" until you have diffed it.
2. **Look for changes outside your change.** Typical ones with MJ 6.3 edge CodeGen:
   - **New fields on other entities.** For example, edge.4 adds an `Issue` column to `vwIssueComments`, with
     its EntityField. A new field needs the regenerated entity class and GraphQL type in the same PR. Without
     them, the browser asks for the field in its save mutation and saves fail with
     `Cannot query field "<Field>"`.
   - **Behavior changes.** For example, `INNER JOIN` becomes `LEFT OUTER JOIN` in `vwIssuesGenerated`.
   - **A literal common schema name** (`[__mj_BizAppsCommon]`). Released migrations always use the
     `${mjSchema}_BizAppsCommon` placeholder.
3. **Grants to `cdp_UI`, `cdp_Developer` and `cdp_Integration` are normal here.** Released migrations
   contain them. They are not a reason to leave CodeGen output out.

If the run contains nothing beyond your change, paste all of it. If it does, either ship those changes on
purpose (with the regenerated TypeScript) or keep only the sections for your change:

- Copy those sections verbatim. Do not edit them.
- In the banner, list each left-out change and why it was left out. Every line in the banner is a claim, so
  verify it.
- Open an issue for the left-out changes, and link it from the banner.
- Get the reviewer's confirmation on the PR.

Example: `V202612131830__v7.1.x__Issue_RecordUUID_EntityFields.sql` (PR #131) keeps only the sections for
`Issue.AssigneeRecordUUID` and `Issue.SourceRecordUUID`. The rest of that CodeGen run is tracked in #133.

## The PostgreSQL twin

- Generate it with `pnpm run mj:migrate:convert` (see [postgresql.md](postgresql.md)). Do not hand-write
  it. A hand-written twin cannot be regenerated at release time.
- `mj migrate convert` skips migrations that already have a twin. To regenerate one, convert the file in a
  scratch folder and copy the output over the twin.
- `scripts/pg-finalize.mjs` runs over every twin, and it is not idempotent on released files: it rewrites
  `V202612081500__v1.5.x__RecordAccess_RLS.pg.sql`. Revert any change it makes to a released migration.
- A database built only from migrations fails MJ's post-install metadata refresh on PostgreSQL once a
  generated column with an expression longer than 255 characters has an EntityField
  (`value too long for type character varying(255)`). That is MJ's to fix: MemberJunction/MJ#6511, tracked
  in MemberJunction/MJ#6570.
