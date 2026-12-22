# Audit rubric

Read-only. Produce evidence, not impressions. Every score must point at a file,
a command output, or the absence of one.

## Scoring

| Score | Meaning |
|-------|---------|
| 0 | Absent. Nothing addresses this. |
| 1 | Present but ineffective — exists, does not actually prevent the failure. |
| 2 | Works, with a known gap. |
| 3 | Enforced automatically; the failure mode is structurally impossible. |

The gap between 1 and 3 is almost always *enforcement*. A `CONTRIBUTING.md`
asking for tests is a 1. A CI job failing PRs without them is a 3.

## First: establish ground truth

```bash
git log --oneline -30
git log --format='%an' | sort | uniq -c | sort -rn   # how many people, really
git branch -a
gh pr list --state merged --limit 20 --json number,title,mergedAt,labels
gh repo view --json visibility,isPrivate,defaultBranchRef,nameWithOwner
```

**Read commits before docs.** A repo whose README describes a rigorous process
and whose history is 40 direct commits to `main` is a repo with no process. Score
the history.

**Team size changes the right answer.** One person shipping to ten users does not
need a staging tier; four people shipping to paying customers do. Count actual
distinct committers in the last few months, not the contributor list.

## Environment constraints (check before promising anything)

```bash
gh api repos/{owner}/{repo}/rulesets              # 403 => no branch protection
gh api repos/{owner}/{repo}/branches/{main}/protection
```

GitHub Free does not offer rulesets or required status checks on **private**
repositories. If you get `403 Upgrade to GitHub Pro or make this repository
public`, protection is unavailable and the honest options are:

- make the repo public (if the code allows it),
- upgrade the plan,
- or fall back to: a `pre-push` hook blocking direct pushes to the default
  branch, plus a CI job that fails when a push to the default branch has no
  associated PR. This is advisory, not enforcement — say so explicitly.

Never record a protection gate as "configured" when the API refused it.

## Axis 1 — Project identity

What it ships, who consumes it, what breaking it costs.

- Kind: web app, API, CLI, library, mobile app, monorepo, static site, data
  pipeline, infrastructure.
- Distribution: deployed service, published package, app store binary, container.
  **This drives the whole release design.** A published library needs semver
  discipline; an app-store binary needs build numbers and staged rollout; an
  internal service needs neither.
- Runtime targets: does it need to build on more than one OS or runtime version?
  Only then does a CI matrix earn its cost.
- Blast radius of a bad deploy: nobody notices / users see errors / data is
  corrupted / money is lost. Ceremony should scale with this, and nothing else.

## Axis 2 — Agent instructions

- Is there `AGENTS.md` / `CLAUDE.md` / equivalent? Is it accurate *today*?
- Does it contain what an agent cannot infer: business rules, non-obvious
  constraints, "do not do X because Y"?
- Or is it a restatement of the directory tree? That is a 1 — it costs context
  and teaches nothing.
- Are there skills? Do they encode workflows, or just describe the stack?
- **Duplication check:** multiple competing instruction files (`.ai/`, `.cursor/`,
  `docs/ai/`, `AGENTS.md`) that disagree are worse than one. Note which is
  authoritative and which are stale.

Signals of a good existing setup, worth preserving: instructions that explain
*why* a rule exists, references to past incidents, explicit "ask before" rules.

**Measure what loads every session.** Instruction files only grow — each
incident adds a paragraph and nothing removes one — until the three rules that
matter are buried among forty that do not.

```bash
node scripts/context-budget.mjs --verbose   # if installed
wc -l AGENTS.md CLAUDE.md docs/constitution.md 2>/dev/null
```

Report the number, not an impression. Over roughly 12k resident tokens the axis
caps at 2 however good the content is: past that, the cost is paid on every
request and the marginal rule is not read. The fix is almost always to promote
rules to checks and delete the prose, not to write more concisely.

## Axis 3 — Git flow and protection

- Default branch, and whether commits land on it directly.
- Existing long-lived branches — are they used or abandoned? Check last commit
  date on each. An abandoned `staging` branch is a trap for the next agent.
- Protection: required reviews, required checks, linear history, force-push
  block, auto-delete merged branches.
- Merge strategy. Squash keeps history readable and makes revert trivial; merge
  commits preserve detail nobody reads. Prefer squash unless the repo has a
  reason.
- Is there a PR template? Does it have a checklist people actually complete, or
  is it decoration?

## Axis 4 — Environments

- How many tiers exist, and is each one *actually* separate — separate database,
  separate credentials, separate URL?
- Does every PR get an isolated deployment, or do reviewers test on their laptop?
- Is production deployed from CI, or from someone's machine? Manual deploys are
  a 0 regardless of how careful the person is.
- Are auto-deploys from the host (Vercel/Netlify/Amplify git integration) still
  on *alongside* a CI pipeline? That is a silent double-deploy path that
  bypasses every gate — a common and dangerous 1.

## Axis 5 — Data and migrations

The axis where mistakes are unrecoverable. Be thorough.

- Is there a schema source of truth, and a migration history?
- Are migrations applied by CI, or by a human running a command locally?
- **Does anything stop a PR from connecting to the production database?** Look
  at where preview/CI environment variables come from. A shared `DATABASE_URL`
  across all environments is the single most dangerous finding in this rubric —
  flag it as critical regardless of the rest of the score.
- Is there drift detection between schema and migration history?
- Do migrations run *before* the deploy of code that needs them, and are they
  additive (expand/contract)? A destructive migration plus a rolling deploy means
  the old code runs against the new schema — for seconds or minutes.
- Backups and restore: does anyone know the recovery procedure? Untested backup
  is a 1.

## Axis 6 — CI/CD

- What runs on a PR: lint, types, tests, build?
- **Is production held to the same bar as a PR?** The common failure is a
  thorough PR pipeline and a release pipeline that just deploys. If the checks
  are not literally the same job, they will drift. Score 3 only when the release
  path reuses the exact same workflow.
- Concurrency: does a new push cancel the previous run (PRs) and does the release
  queue rather than cancel (never abandon a deploy mid-flight)?
- **Script injection.** Grep every workflow for `${{ github.event.` appearing
  inside a `run:` block. Expressions are substituted into the script *before*
  the shell parses it, so backticks or `$(...)` in a pull request title, body or
  branch name execute as commands. This is a live remote-execution path in an
  alarming share of hand-written workflows:

  ```bash
  grep -rn 'run:' -A20 .github/workflows/ | grep '\${{ *github\.event'
  ```

  **Then separate the hits, or the finding gets dismissed.** The dangerous
  fields are the ones a human types: `title`, `body`, `head.ref` (branch name),
  `*.login`, `*.name`, comment and label text. Fields GitHub generates —
  `.number`, `.id`, `.sha` — cannot carry shell metacharacters and are not
  findings. Reporting `github.event.pull_request.number` as a remote-execution
  risk alongside a genuine one teaches the reader that this check cries wolf,
  and the real hit goes out with it.

  Score the axis no higher than 1 when an attacker-controllable field is
  present, whatever else is right.
- Are third-party actions pinned? Unpinned `@main` on an action with repo secrets
  is a supply-chain finding.
- Does any job verify the deploy *worked* — a smoke test against the deployed
  URL — or does it report success when the upload finished?
- Runtime of the PR pipeline. Over ~10 minutes people start bypassing it.

## Axis 7 — Versioning and release

- Is there a version at all, and does it change on release?
- Changelog: generated from commits/changesets, hand-written, or absent?
- Tags and GitHub Releases created automatically?
- **Can you answer "what is in production right now" in one command?** If not,
  rollback is guesswork.
- Existing tooling to respect: `changesets`, `release-please`, `semantic-release`,
  `standard-version`. Keep what works; do not migrate for taste.

## Axis 8 — Testing

- Framework, and whether it runs in CI or only locally.
- What is covered: pure logic, data access, HTTP handlers, UI, end-to-end?
- **Is there a regression test culture?** Look for tests referencing issue or PR
  numbers. Their absence means fixed bugs come back.
- **Is "the regression test fails without the fix" checked, or only asked
  for?** Without `fail-to-pass` (or an equivalent CI job) it is a sentence, and
  a test written after the fix usually passes either way.
- **Can a test be deleted, skipped or weakened without anyone being told?**
  Agents under pressure to get green do exactly that; `test-integrity` makes it
  visible.
- **Does anyone other than the builder use the change before it ships?** A
  verifier with a fresh context, a human trying the preview, end-to-end tests
  on the critical path. The builder's own "it works" is the weakest evidence
  available.
- Is there one command that runs everything CI runs? Its absence guarantees
  "works on my machine" PRs.
- Coverage thresholds, if any — and whether they are enforced or reported.

## Axis 9 — Backend and integrations

- External services: database, auth, payments, storage, push, email, analytics,
  LLM providers.
- For each: is there a failure mode that takes down the app, and is it handled?
  A missing optional key should degrade a feature, not break the build.
- Where are secrets defined, and is the list of required variables documented and
  *validated at startup or in CI*? Undocumented required env vars are the most
  common cause of "works in preview, broken in production".
- Provider-specific footguns worth checking explicitly, because each has burned a
  real project:
  - **Vercel**: variables marked `sensitive` cannot be read back, so `vercel pull`
    writes `[SENSITIVE]` into the build env and bakes that string into the
    bundle. Any variable read at build time must be `encrypted`, never
    `sensitive`.
  - **GitHub Actions `schedule`**: heavily deprioritized on low-traffic repos;
    a `*/5` cron can fire once every 1–3 hours. Never rely on it for anything
    time-sensitive.
  - **Connection poolers** (PgBouncer, Neon pooler, Supabase pooler): break
    migrations. Migrations need a direct connection.
  - **Dependabot PRs**: run with a separate secret vault. Secrets from Actions
    arrive empty, so any workflow needing them must skip those PRs explicitly.
- Is each hosted service **named** somewhere a machine can read — the project
  ids in `.architect.json` `services`, the URLs in `urls`? Ids scattered across
  workflow `vars.*` and a README answer the question for a human only. Absence
  is a finding for stage M (`manifest.md`).
- Can an agent reach those services without a token in a file? `.mcp.json`
  with the providers' OAuth servers, or nothing — a committed token is a
  critical finding, not a convenience.
- Web UI: is there a `.claude/launch.json` an agent can start, and does any
  rule or hook make someone look at the screen before a UI change is called
  done? "Tests pass" is the only evidence most repos ask for, and tests do not
  see a blank page.

## Axis 10 — Specification and traceability

Whether the *intent* of a change survives the change.

- **Is the project's intent written down anywhere**, or does it live in one
  person's head? No `docs/constitution.md` or equivalent is a 0 — there is
  nothing an agent can weigh a request against, so it can only comply.
- Do changes of any size get a written agreement before code? Sample the last ten
  merged PRs: how many describe what was agreed, versus only what was done?
- Are acceptance criteria **traceable to tests**, and is the link enforced? Prose
  requirements no test references are a 1 however well written.
- **Staleness, measured.** For each spec claiming to describe current behaviour,
  compare its last commit date against the last commit to the paths it covers:

  ```bash
  git log -1 --format=%cd --date=short -- docs/specs/007-upload/
  git log -1 --format=%cd --date=short -- src/upload/
  ```

  The count of specs whose code has moved without them **is** the drift,
  quantified. Report the number. It is the most predictive single figure in this
  axis, and a repo with forty stale specs scores worse than one with none —
  agents read stale specs as current truth.
- Is there ceremony proportionality, or does every change get the same treatment?
  A repo where a typo needs a spec has already lost; check whether the process is
  being followed or worked around.

## Axis 11 — Agent enforcement

Whether the harness *stops* a wrong action or only advises against it. This is
the axis that separates instructions from a harness.

- Are there hooks (`.claude/settings.json` `hooks`, or the equivalent), or is
  every rule prose in an instructions file?
- **Does each hook have a CI counterpart?** A hook protects one tool on one
  machine. If the only thing preventing a push to the default branch is a local
  hook, the rule does not exist for anyone else — score 1.
- Is there a verification gate before an agent can report work as done, or is
  "it's done" an unchecked claim?
- Are permissions calibrated by consequence, or copied from a template? A
  `deny` list that does not match the branching model is decoration.
- Test the guards rather than reading them. A guard nobody has seen refuse
  anything is a guard that has not been shown to work:

  ```bash
  echo '{"tool_name":"Bash","tool_input":{"command":"git push --force origin main"}}' \
    | node .claude/hooks/guard-bash.mjs
  ```

Score 3 only where the mechanism is executable and has been observed to refuse.

## Output format

```markdown
## Audit — <repo>

**What this is:** <one sentence: kind, distribution, blast radius, team size>
**Environment constraints:** <protection availability, plan limits, anything blocking>

| Axis | Score | Evidence | Cost to fix |
|------|-------|----------|-------------|
| 1. Identity | 2 | ... | — |

### Critical findings
<anything that can destroy data or ship broken code silently. Be direct.>

### What already works — keep it
<explicitly list what not to touch. This builds trust and prevents churn.>

### Recommended stages
<ordered, with the reasoning for the order>
```

Do not pad the report. A repo scoring 3 across the board should get a short
report saying so, not manufactured findings.
