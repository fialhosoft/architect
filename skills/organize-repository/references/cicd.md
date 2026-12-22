# CI/CD design

## The one structural rule

**Production must pass through the exact same gates as a pull request — the same
job, not an equivalent one.**

Extract every quality gate into a single reusable workflow and call it from both
the PR pipeline and the release pipeline:

```yaml
# .github/workflows/quality.yml
on: workflow_call
```

```yaml
# ci.yml (pull_request)          # release.yml (push to main)
jobs:                             jobs:
  quality:                          quality:
    uses: ./.github/workflows/quality.yml
```

Two copies of "lint, test, build" drift. When they drift, the release path is
always the weaker one, and that is exactly the path that reaches users. This
single decision prevents an entire category of incident.

## Pipeline anatomy

```
PULL REQUEST
  quality        lint · types · tests · build          ← reusable, shared with release
  migrations     apply from zero · schema/history drift  (if there is a database)
  changeset      a version note exists, or an explicit opt-out label
  preview        isolated database → migrate → build → deploy → smoke test → comment URL

MERGE TO DEFAULT BRANCH
  quality        the same reusable workflow, again
  version        consume changesets → bump → CHANGELOG → tag → GitHub Release
  migrate        production database, before the deploy
  deploy         production
  smoke test     assert it responds, on the right database, at the right version

PR CLOSED
  cleanup        destroy the ephemeral database branch
```

## Every script `quality.yml` and `release.yml` call must exist

Both templates run `node scripts/<name>.mjs` steps whose scripts live under
`templates/scripts/`, documented one per reference so no single file grows
unmanageable. **This table is the checklist** — when you write either workflow,
copy every script this table marks as applying, or delete the step. A workflow
calling a script you did not create is worse than no workflow at all: it looks
enforced and fails on the first run for a reason that has nothing to do with the
code.

| Step | In | Script | When | Documented in |
|------|----|--------|------|----------------|
| Traceability | `quality.yml` | `trace-check.mjs` | stage K applied | `spec-driven.md` |
| Environment contract | `quality.yml` | `env-contract.mjs` | always, stage C | `ecosystems.md` |
| Context budget | `quality.yml` | `context-budget.mjs` | always, stage C | `project-skills.md` |
| Manifest | `quality.yml` | `manifest-check.mjs` | always, stage C | `manifest.md` |
| Archive shipped specs | `release.yml` | `archive-specs.mjs` | stage K applied | `spec-driven.md` |
| Create GitHub Release | `release.yml` | `extract-changelog.mjs` | stage E applied | `versioning.md` |
| Verify preview / production | `preview.yml`, `release.yml` | `smoke-test.mjs` | stage G applied | `environments-and-data.md` |
| Test integrity | `pr-evidence.yml` | `test-integrity.mjs` (+ `_diff.mjs`) | always, stage C | `testing.md` |
| Regression test fails without the fix | `pr-evidence.yml` | `fail-to-pass.mjs` (+ `_diff.mjs`) | always, stage C | `testing.md` |

`extract-changelog.mjs` and `smoke-test.mjs` were missing from this table until
0.9.0, and `release.yml` called the first from 0.1.0 on with no stage installing
it — every generated release pipeline failed at "Create GitHub Release" on its
first real run. The table is only a checklist if every `node scripts/…` line in
the templates appears in it.

"Always, stage C" means: applied whenever `quality.yml` itself is generated, not
conditional on any other stage — env var hygiene and a context ceiling are not
spec-specific, they are baseline repository hygiene the same way lint is.

## Shared workflows across repositories

When one owner has several repositories organized by this plugin, `quality.yml`
is the same file in all of them, and every fix to it has to be re-applied N
times. The alternative is one copy in the owner's shared `.github` repository,
called by tag:

```yaml
jobs:
  quality:
    uses: <owner>/.github/.github/workflows/quality.yml@v1
    with: { node-version: "22", install: npm ci, test: npm test,
            gates: "trace-check env-contract context-budget manifest-check" }
```

`templates/org-github/` holds that repository's files. **Generate them; never
create the remote repository yourself** — its existence, visibility and the
moment `v1` moves are the owner's decisions. Ask, and hand over the files.

Two constraints to state before recommending it, both from GitHub's rules:

- A reusable workflow in a **private** repository can be called only by private
  repositories of the **same owner**, after enabling Settings → Actions →
  General → Access on the shared repository. A user account's repositories
  cannot call a private repository owned by an organization (or the reverse).
  Check the owners with `git remote get-url origin` across the repos first; if
  they differ, the shared repository has to be public — it contains no secret,
  but say so and let the owner choose.
- Pin callers to a tag (`@v1`), never `@main`: otherwise one push to the shared
  repository changes every project's CI at once with no PR anywhere.

**Decided for this plugin's own owner (2026-12-16):** the shared repository is
`fialhosoft/.github`, **public**. The repositories that call it are spread over
two accounts (`fialhosoft/*` and a personal account), so a private one would be
unreachable from half of them. Being public, it must hold only generic files:
no secret, no token, no personal e-mail, no name of a private repository —
check `templates/org-github/` for exactly that before creating it, and keep
project-specific values in each caller's `with:` block. It is created after
this version is merged, from `templates/org-github/`, when the owner asks.

The gate scripts still live in each repository (`scripts/*.mjs`) — the shared
workflow runs them from the caller's checkout and fails when a named gate's
script is missing, rather than skipping it.

## Concurrency

```yaml
# PR: a new push makes the previous run pointless
concurrency:
  group: ci-${{ github.event.pull_request.number || github.ref }}
  cancel-in-progress: true

# Release: never cancel — queue. A cancelled deploy is a half-deployed system.
concurrency:
  group: release-production
  cancel-in-progress: false
```

Getting this backwards on the release path is how a deploy gets abandoned between
"migrations applied" and "code promoted".

## A gate must distinguish "the thing is wrong" from "the gate is broken"

The most common way a new check does damage is by collapsing both into one
branch:

```bash
# WRONG — every non-zero exit becomes "your schema diverged"
some-check --exit-code && echo "in sync" || { echo "::error::schema diverged"; exit 1; }
```

When the command itself fails — a renamed flag, a missing service, a version
bump — the job reports the *domain* failure it was written to detect. The author
then follows the instructions and "fixes" a problem that does not exist. This
happened while writing a Prisma drift check: a flag renamed between major
versions made the gate announce schema drift on every run.

Handle the exit codes explicitly, and say so when the tool broke:

```bash
set +e
some-check --exit-code
code=$?
set -e
case "$code" in
  0) echo "In sync." ;;
  2) echo "::error::Real drift. Run <fix command>."; exit 1 ;;
  *) echo "::error::The check itself failed (exit $code) — this is NOT drift."; exit 1 ;;
esac
```

Whenever a tool documents distinct exit codes, use them. When it does not,
verify the failing path deliberately: run the check against input you know is
bad, and confirm it fails *for the stated reason*. A gate you have only ever
seen pass is a gate you have not tested.

## Failure messages are part of the deliverable

A CI failure is read by someone who did not write the workflow, usually in a
hurry. Every gate that can fail for a fixable reason must print the fix:

```bash
echo "::error::No changeset found in this pull request."
echo "Run 'npm run changeset' and commit the generated file in .changeset/."
echo "If the change does not deserve a version, apply the 'skip-changeset' label."
```

Where a failure could mean production is in a partial state, say what state it is
in. "The version push was rejected — nothing was applied to production, the
release stopped before migrations" turns a panic into a retry.

## Matrix builds — only when they earn it

A matrix multiplies cost and time. Add an axis only when a real consumer depends
on it:

| Add an axis for | When |
|---|---|
| Operating system | The code touches paths, file permissions, shells, or native modules — or contributors develop on different OSes. A Linux-only deployed web app does not need it. |
| Runtime version | A published library declaring a version range. Test the floor and the ceiling of what you claim to support. |
| Platform | Mobile: iOS and Android build separately and break separately. |

An application deployed to one Linux runtime should build once. Spending four
jobs to prove a Next.js app compiles on macOS is cost with no information.

For anything published or installed by others, add a **consumer smoke test**:
install the built artifact into a clean directory and import/run it. It catches
missing files in the package manifest, broken entry points and bad type
definitions — none of which any unit test sees.

## Never interpolate untrusted input into a `run:` block

```yaml
# WRONG — the PR body is pasted into the script before the shell runs it
run: |
  BODY="${{ github.event.pull_request.body }}"
```

`${{ }}` is textual substitution performed *before* the shell sees the script.
Whatever the expression contains becomes part of the program: backticks and
`$(...)` in a pull request title, body, branch name or commit message execute as
commands on the runner, with whatever secrets that job holds.

```yaml
# RIGHT — the value arrives as data; the shell never parses it
env:
  BODY: ${{ github.event.pull_request.body }}
run: |
  echo "$BODY" | grep -q "## Release Notes"
```

This is not theoretical: a PR-title/release-notes linter written the wrong way
executed `npm ci` because a markdown table in a pull request description
contained backticks. Any author who can open a pull request gets command
execution.

Audit every `run:` block for `${{ }}` referencing anything an outside party
controls — `github.event.*` (title, body, comment, label, branch name), commit
messages, and issue content. Repository variables and secrets are fine; the rule
is about attacker-controlled text. The same applies to `actions/github-script`:
use `context` and parameters, never string-concatenate event data into the
script.

## Third-party actions

Pin to a tag at minimum, to a commit SHA when the action receives repository
secrets. An unpinned action with access to a deploy token is a supply-chain
exposure. Add Dependabot for `github-actions` so pinned versions still get
updated.

## Bot pull requests

Dependabot runs against a **separate secret vault**. Actions secrets arrive empty
in its PRs, so any job needing them must skip explicitly:

```yaml
if: github.event.pull_request.user.login != 'dependabot[bot]'
```

Mirroring deploy credentials into the Dependabot vault to "fix" this gives a
dependency bump access to production infrastructure. Don't. Let bot PRs run the
quality gate only, and exempt them from the changeset requirement by author —
they cannot write a changeset, and their bump ships with the next release.

Forks have the same constraint for the same reason: GitHub does not expose
secrets to pull requests from forks.

## Scheduled jobs

GitHub Actions `schedule` is deprioritized on low-traffic repositories. A `*/5`
cron can realistically fire once every one to three hours, and no configuration
changes this. For anything time-sensitive:

- use an external scheduler hitting an authenticated endpoint,
- keep the Actions schedule as a redundant safety net,
- and make the job **idempotent and tolerant of lateness**, so a delayed run
  catches up instead of losing work.

Never build a user-visible timing guarantee on `schedule` alone.

## Deploy safety

- **Turn off the host's own git auto-deploy** when CI owns deployment (Vercel:
  `vercel.json` → `git.deploymentEnabled: false`; Netlify: lock the branch
  deploy). Otherwise every push bypasses every gate you just built — two deploy
  paths, one of them unverified.
- **Deploy from a build artifact**, not from source built on the host, so the
  thing you tested is the thing you ship.
- **Every deploy ends in a smoke test.** Not "did the upload finish" — does the
  app respond, on the right database, at the right version. See
  `environments-and-data.md`.
- **Know the rollback command before you need it.** Put it in the deploy doc.

## Cleanup

Ephemeral resources accumulate until they hit a quota, usually at the worst time.
Add a scheduled maintenance job for preview deployments and orphaned database
branches. Two rules: default to dry-run on manual invocation, and **never touch
production deployments** — they are the instant-rollback targets, and their
history is worth far more than the storage.

## Documenting the pipeline

Write `docs/DEPLOY.md` (or extend the existing one) with:

- a diagram of the whole flow, PR to production;
- what each gate prevents, in one line each;
- the expand/contract rule and why the ordering demands it;
- every environment variable, where it is set, what breaks without it;
- the rollback procedure;
- known platform quirks that have already burned this project.

This document is what the `diagnose-deploy` project skill reads when something
breaks at an inconvenient hour.
