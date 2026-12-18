# Environments and per-branch data isolation

The rule this whole reference exists to enforce:

> **A pull request must never be able to reach the production database.**

Not "should not" — *must not be able to*. Documentation asking for care is not
isolation. The gate is a check that fails the PR when the deployed app is talking
to the wrong database.

## Environment tiers

Tiers follow the branching model chosen in `git-flow.md`. Each tier owns its own
database, its own credentials and its own URL. A tier sharing a database with
another tier is not a tier — it is production with a different hostname.

| Tier | Lives as long as | Data |
|------|------------------|------|
| Local | the developer's machine | personal branch or local container |
| Preview | the pull request | ephemeral branch, copy of production schema |
| Staging | the staging branch (models B/C only) | long-lived, production-like, non-production |
| Production | forever | the real thing |

Do not create a staging tier the branching model does not call for. An
environment nobody deploys to is a stale liability that will one day be trusted.

## Isolation by provider

The goal is the same everywhere: **each PR gets its own database, created from
the production schema, migrated with that PR's migrations, destroyed when the PR
closes.** Only the mechanism differs.

### Neon (Postgres)

Native branching, copy-on-write, near-instant. The reference implementation.

```yaml
- uses: neondatabase/create-branch-action@v6
  id: neon
  with:
    project_id: ${{ vars.NEON_PROJECT_ID }}
    parent_branch: ${{ vars.NEON_PRODUCTION_BRANCH || 'main' }}
    branch_name: preview/pr-${{ github.event.pull_request.number }}
    api_key: ${{ secrets.NEON_API_KEY }}
```

Then apply migrations against `steps.neon.outputs.db_url` (direct connection —
the pooler breaks migrations) and build/deploy against
`steps.neon.outputs.db_url_pooled`.

Delete on `pull_request: [closed]` with `neondatabase/delete-branch-action@v3`
and `continue-on-error: true` — the branch may never have been created.

Two things that bite:

- Branches accumulate against the project quota. Add a scheduled job listing
  `preview/*` branches with no open PR.
- If the host has its own Neon integration enabled (e.g. Vercel↔Neon), it creates
  its own branches in parallel with yours and they will not be cleaned up by your
  workflow. Either disable the integration or handle its naming too.

### Supabase

Native preview branches; also covers auth, storage and edge functions, which is
usually why it was chosen.

```bash
supabase branches create "pr-${PR_NUMBER}" --experimental
supabase db push --db-url "$BRANCH_DB_URL"
supabase branches delete "pr-${PR_NUMBER}" --experimental
```

Preview branches require the Git integration and a paid plan. If unavailable,
fall back to the generic container strategy for CI, and accept that the preview
*deployment* points at a shared non-production project — then say so explicitly
in the handoff rather than implying isolation you do not have.

### PlanetScale / Vitess

Branches plus deploy requests are the native model; the deploy request *is* the
schema review. Use `pscale branch create`, run the app against the branch, and
promote via deploy request. Note that foreign key support and online DDL
semantics differ from stock MySQL — do not carry Postgres migration assumptions
over.

### Generic Postgres/MySQL (Docker, VPS, RDS, self-hosted)

No native branching. Two distinct needs, do not conflate them:

**1. Migration correctness in CI** — a throwaway database per run:

```yaml
services:
  postgres:
    image: postgres:17-alpine
    env: { POSTGRES_USER: postgres, POSTGRES_PASSWORD: postgres, POSTGRES_DB: postgres }
    ports: ["5432:5432"]
    options: >-
      --health-cmd "pg_isready -U postgres" --health-interval 5s
      --health-timeout 5s --health-retries 10
```

Then, on an empty database:
- apply the full migration history from zero — catches broken ordering and
  invalid SQL;
- diff the schema source against the migration history — catches a schema edited
  without a migration, or a migration with no schema change. This drift check is
  the highest-value database check in CI and almost nobody has it.

Replaying the migration history needs a second, throwaway **shadow database** —
create it alongside the first. Migration CLIs move this setting between releases
(Prisma 7, for instance, dropped `--shadow-database-url` in favour of
configuration, and renamed `--to-schema-datamodel` to `--to-schema`), so verify
the exact flags against the version in the repo's lockfile rather than from
memory, and make the step distinguish a broken command from real drift — see
`cicd.md`.

**2. A preview deployment with real data** — needs a real server. Options, in
order of preference:

- A dedicated preview server where CI creates a database *per PR*
  (`app_pr_<n>`) from a sanitized template, and drops it on close. Requires
  admin credentials in CI — scope them to a role that cannot touch production.
- One shared preview database, reset per run. Cheaper, but concurrent PRs
  interfere; acceptable only for a solo repo, and it must be stated.
- No preview deployment at all — CI correctness only. Perfectly reasonable for a
  library or an internal tool. Better than a fake preview pointing at production.

Never solve this by pointing preview at production with "read-only intentions".
There is no such thing.

### Firebase / Firestore, DynamoDB, MongoDB Atlas

Isolation is per project/cluster, not per branch. Use a separate project for
non-production, and namespace per PR by collection/table prefix where the data
model allows. Emulators (Firebase Emulator Suite, DynamoDB Local, `mongodb-
memory-server`) cover CI correctness well and cost nothing.

### No database

Skip this entire axis. Do not scaffold environments a static site or a CLI does
not have. Preview for a static site is just a preview deploy; for a library it is
a published prerelease or nothing at all.

### An unrecognized provider

Do not guess, and do not ask a blank question.

1. Search for the provider's branching / ephemeral environment / preview database
   support, and for its migration tooling.
2. Determine whether isolation is per branch, per project, per schema, or
   unavailable.
3. Come back with two or three concrete options with their real costs, and a
   recommendation. Then ask.

Record the answer in `.architect.json` so the next run does not repeat the
research.

## Proving isolation — the check that matters

Creating an isolated database means nothing if the deployed app does not use it.
The build may have baked in a different URL; the host may override the variable;
a stale env file may win. Assert it from outside.

Expose an endpoint (protected by a shared secret) that reports which database the
running app is connected to — the host identifier only, never credentials:

```
GET /api/health  →  { "db": "ep-cool-frost-123", "migrations": "applied", "version": "1.4.2" }
```

Then, after deploying, fail the job unless it matches the database that job
created:

```bash
node scripts/smoke-test.mjs "$DEPLOY_URL"   # asserts db === EXPECTED_DB_ENDPOINT
```

The script reads `EXPECTED_DB_ENDPOINT`, `EXPECTED_VERSION`, `HEALTH_SECRET` and
`BYPASS_SECRET`. Declare all four in `.env.example` (empty values, a comment on
what each one proves): `env-contract` reads destructured variables and fails on
undeclared ones, and the declaration is what tells the next person the deploy
job needs them.

Do this on **production releases too** — the same check proves production is on
the production database with this release's migrations applied. It converts "the
deploy finished" into "the deploy works", which is the difference between a green
check and a true one.

If the app cannot expose such an endpoint, the fallback is comparing the
connection host the deploy was configured with against the production host and
failing on a match. Weaker, still worth having.

## Migrations and deploy ordering

Fixed order, and the reasoning is not optional:

```
quality gates → version → migrate → deploy → smoke test
```

Migrations run **before** the new code is promoted, because the new code may
depend on new columns. That leaves a window where the *old* code runs against the
*new* schema — which is precisely why:

> **Every migration must be additive (expand/contract).**

- Expand: add the column/table, make it nullable or defaulted, deploy code that
  writes both old and new.
- Migrate data in the background.
- Contract: only once no running code reads the old shape — a *later* release —
  drop it.

A `DROP COLUMN`, a `RENAME`, a type change, or adding `NOT NULL` without a
default in the same PR as the code change will take down the currently-deployed
version. Enforce this in the PR template and in the reviewer agent, and explain
the window in the repo's deploy doc. Agents will otherwise generate the obvious
destructive migration every time.

Also: migrations need a **direct** connection. Connection poolers do not support
the session-level operations migrations use. Keep a separate unpooled URL, and
document which is which — this is a very common and confusing failure.

## Environment variable hygiene

- One documented table of every variable: name, which environments need it, what
  it does, and whether the app degrades or dies without it.
- Validate at startup or in CI. An undocumented required variable is the classic
  "works in preview, dies in production".
- Prefer graceful degradation: a missing optional integration key should disable
  a feature with a log line, not crash the build.
- Never read a required secret at module top level — it breaks imports in every
  environment that lacks it, including tests. Read it inside the function.
- CI needs *shaped* placeholders, not arbitrary strings. If the app validates a
  key's format, a placeholder like `"test"` makes the build silently produce a
  degraded artifact. Use a real-shaped, throwaway value.
