# Changelog

## 0.10.1

- **`guard-bash` asks the right repository whether it is on the production
  branch.** It ran `git branch --show-current` in `CLAUDE_PROJECT_DIR`, so a
  commit from a worktree on a feature branch was refused whenever the main
  checkout sat on main, and so was a commit in any second repository. Agents
  learned `git -C <dir> commit` to get past it, which also walked past every
  other git rule: `git -C . push --force` was allowed. The hook now starts at
  the event's `cwd`, follows `cd` and honours `git -C`, and strips git's global
  options (`-C`, `-c`, `--git-dir`, ...) before matching. Seven eval cases, four
  of which fail on 0.9.1.

## 0.10.0

Verification an agent cannot talk its way past. The harness already asked for
a failing test first, a regression test per bug and a screenshot after a UI
change; each was an instruction, or a check the implementing agent satisfied
by itself. For repositories where nobody reads the generated code, that is
where bugs ship. Spec: `docs/specs/010-verification`.

- **`fail-to-pass.mjs`** (new gate, `pr-evidence.yml`). Keeps the PR's tests,
  puts the base branch's source back, runs them, restores. A bug fix (title
  `fix…` or branch `fix/…`) fails unless an added/changed test fails on the
  base and passes with the fix; a fix with no test change fails outright. For
  other PRs, new tests that already passed on the base are a warning. Per file
  with `commands.testFiles` (`{files}` placeholder), else the whole suite.
  Swaps and restores with `git checkout` (line endings and modes survive),
  refuses only when the files it swaps are dirty, ignores output a test run
  leaves behind. `tests.e2e` names tests that need a running app (left to the
  verifier); fixtures and helpers (`tests.support`, sensible defaults) stay at
  the PR's version so a missing fixture cannot fake a failure on base.
- **`test-integrity.mjs`** (new gate, `pr-evidence.yml`). Per test file, base vs
  PR: deleted, fewer tests, a new skip/only/xfail marker, fewer assertions.
  Knows JS/TS, pytest, Go, Rust, JUnit and xUnit/NUnit/MSTest.
  Fails until the PR body explains it under `## Test changes`; then warns, in
  the job summary, apart from the code's verdict. Changing the test instead of
  the code is the most reported way coding agents game a gate.
- **`_diff.mjs`**: base resolution, diff, globs and PR context shared by both.
- **`pr-evidence.yml`**: a workflow of its own so it re-runs on a PR title or
  body edit (`edited`) without re-running the quality gate; fail-to-pass
  re-runs on an edit only when the title changed.
- **`architect:verifier` agent.** Fresh context, never edits code: starts the
  app, uses each acceptance criterion through the interface a user has, one
  edge per criterion, console and network read, screenshot per item, verdict
  table in `notes.md` under `## Verification`. It ends by naming the flows
  worth an end-to-end test.
- **`guard-pr` requires `## Verification`** on tier 2+ spec branches, and
  refuses one with a ❌. `ARCHITECT_ALLOW_UNVERIFIED_PR=1` skips only that.
- **Bug issue form** (`ISSUE_TEMPLATE/bug.yml`): steps, expected, actual: the
  first draft of the regression test.
- PR template, `AGENTS.md` (rules 2 and 8), `develop-feature`, `fix-bug`,
  `open-pull-request`, `implement-spec` and `spec-reviewer` carry the new
  steps. `testing.md` gains "Proving a test proves something": the three
  checks, turning a hand check into an end-to-end test named with the
  criterion id, and mutation testing on changed lines as a signal (not a gate).
  Audit axis 8 asks whether any of this is checked rather than asked for.
- `env-contract.mjs` knows the PR gates' variables (`PR_TITLE`, `PR_BODY`,
  `GITHUB_HEAD_REF`, `GITHUB_STEP_SUMMARY`) and the harness's escape hatches.
- **Fix: the upgrade table had no 0.9.2 row**, so `/upgrade` could not find
  repos still carrying the old `agent-merge` guard. Added, with the 0.10.0 rows.

`evals/run.mjs` grew 28 cases (96 in all): twelve for fail-to-pass against
real `node:test` runs (proven, refused, suite fallback, `fix:` and plain "Fix"
titles, no test, feature warning naming the file, dirty tree untouched,
docs-only, a new fixture kept in place, leftover test output, e2e-only), eleven
for test-integrity (including the false positives a review found: "should" in
a renamed test, `model.fit(`, `regex.test(`, a non-ASCII file name, and the
"Test changes" heading in Portuguese, and xUnit's `[Fact(Skip = ...)]`),
and guard-pr's verification checks (the "clean review" case now also needs a
clean verification). The suite strips `BASE_REF`, `PR_TITLE`, `PR_BODY` and
`GITHUB_*` from its environment so a developer's shell cannot decide a case.
fail-to-pass was also run on a real past fix (tecnoversus's IPv4 resolution
fix, pytest): its regression test fails on the parent commit and passes with
the fix, and the tree came back clean. That run is what found the line-ending
bug in the first restore. One agent added; the plugin's resident cost grows by
its one-line description.

## 0.9.2

- **The agent may merge when the user asks.** `guard-bash` no longer refuses
  `gh pr merge` (the `agent-merge` rule is gone) and the settings template no
  longer denies it. A hook cannot tell whether the user asked, so the rule
  moved to the text: `AGENTS.md`, `open-pull-request` and `develop-feature`
  now say the agent merges only on the user's request in the conversation,
  never on its own initiative, and never with failing checks. Repos organized
  before 0.9.2 keep the old guard until `/upgrade`.

## 0.9.1

Five gate fixes found by organizing a real pt-BR repository with 0.9.0. Each
one made a gate refuse something it should accept, or accept something it
should refuse; each now has an eval case.

- **Brace globs work** in `trace-check`, `spec-freshness` and the hooks'
  `_lib.mjs`. `references/ecosystems.md` recommends `**/*.{test,spec}.ts`, but
  the glob matcher read the braces literally, matched nothing and reported a
  broken config for the very pattern the plugin suggested.
- **`trace-check` names the next free AC id** when two live specs declare the
  same one, and `write-spec` now says ids are global across specs. A second
  spec restarting at `AC-001` used to stop the gate with "renumber one" and no
  hint of which number was free.
- **`constitution-check` reads a localized articles heading** (`## Artigos`,
  `## Artículos`, `## Artikel`, `## Articoli`). Principle 7 tells repos to keep
  their own language; the gate then refused to run on the result.
- **`guard-bash` stops refusing text that only mentions a delete.** A heredoc
  body (a PR body, a file being written) and quoted arguments
  (`git commit -m "..."`) are data. A heredoc into bash/sh/zsh/pwsh, `sh -c`,
  `pwsh -Command` and `eval` still count as commands. The false positive was
  teaching agents to route around the guard.
- **`env-contract` sees destructured reads** (`const { A } = <env object>`) and
  warns where the env object is passed whole, since nothing read through it
  can be checked. This immediately found `smoke-test.mjs`'s four variables,
  which no repo was declaring: see the upgrade row.

## 0.9.0

`.architect.json` becomes an interface read from outside the repository: a
dashboard can show every organized project's state — services, URLs,
architecture, what just changed — by reading each repo live instead of copying
state into a second place that goes stale. Plus the agent-side pieces that
make the same information usable inside a session: reach the services, start
the app, look at the screen.

- **Stage M — manifest and service access** (`references/manifest.md`). New
  `.architect.json` fields: `services` (Vercel, Neon, Cloudflare, WordPress, by
  identifier — never by token), `urls` (production, staging, preview with a
  `{pr}`/`{branch}` placeholder), `docs.architecture`, and `ui` (which paths are
  UI, where screenshots land). Stage M needs no secrets and joins the floor
  (I, A, M, B, J).
- **`manifest-check.mjs`**, in `quality.yml` and this repo's own verify. Fails
  on an unknown key under `services`/`urls` (a typo hides the project from the
  dashboard and breaks nothing here, which is why it needs a gate), non-https
  URLs, a `docs` path that does not exist, an architecture doc with no
  ```` ```mermaid ```` block, a credential anywhere in `.architect.json` or
  `.mcp.json`, a remote MCP entry with no `"type"` (Claude Code reads it as
  stdio and fails without saying why), and a `launch.json` configuration with
  nothing to open.
- **Visual verification.** `.claude/launch.json` (template) for web apps, so
  the desktop app's built-in browser can start the dev server; a rule in
  `AGENTS.md` that a UI change is not done until someone looked; and the `Stop`
  gate now also refuses — bounded, same two strikes — to end a turn after an
  edit under `ui.paths` with no screenshot since. Evidence is a screenshot tool
  call (`track-work.mjs` now matches `mcp__.*(computer|screenshot).*`) or an
  image under `ui.evidenceDir`, which the new `capture-screen.mjs` writes via
  the Playwright CLI with no project dependency. Escape hatch:
  `ARCHITECT_SKIP_VISUAL=1`. It proves someone looked, not that what they saw
  was right; the PR's Screenshots section shows the human the same thing.
- **`.mcp.json` template** with the providers' own hosted servers (Vercel,
  Neon, Cloudflare; Playwright MCP for UI repos), OAuth in the session, so the
  file holds no credential and can be committed.
- **Shared workflows** (`templates/org-github/`): the quality gate as a
  reusable workflow for an owner's `.github` repository, called by tag, with
  explicitly named gates that fail when their script is missing. Generated,
  never pushed: creating that repository is the owner's call. `cicd.md` states
  GitHub's constraint up front — a private reusable workflow is callable only
  by private repos of the same owner. For fialhosoft the choice is made:
  `fialhosoft/.github`, public (its callers live under two accounts), created
  from these templates after the merge.
- **`docs/architecture.md` template** with a Mermaid diagram drawn from the
  audit; the dashboard renders its first diagram.
- **Issues and PRs the same everywhere.** `labels.json` (`agente:aprovada`,
  `nivel:0`…`nivel:3`) synced by `sync-labels.mjs` (dry run by default, never
  deletes); an "idea" issue form that requires acceptance criteria in EARS
  form; the PR template and `open-pull-request` skill now carry Summary, How to
  test, Screenshots and `Closes #N`.
- **`emit-event.mjs`**, on `Stop` and `SessionEnd`: one JSONL line (repo,
  remote with any embedded credential stripped, branch, head, last commit
  subject, uncommitted count, session id) to the file in
  `ARCHITECT_EVENTS_FILE`. Off unless that per-machine variable is set; the
  path is personal and never goes in a committed file.
- **Fix: `release.yml` called `extract-changelog.mjs` and no stage installed
  it** — since 0.1.0, every generated release pipeline would fail at "Create
  GitHub Release" on its first run. The script ships now, and the workflows'
  `smoke-test.mjs` steps point at `scripts/`, where the template actually puts
  it. `cicd.md`'s script checklist gained both rows.

`evals/run.mjs` grew 21 cases: ten for `manifest-check` (including the typo,
a connection string, a literal and a `${VAR}` header in `.mcp.json`, and exit
2 with no manifest), seven for the visual gate across `track-work` and
`stop-verify` (a click is not evidence; a saved capture is), two for
`emit-event` (silent when off; the line's fields when on), two for
`extract-changelog`. The suite now strips `ARCHITECT_EVENTS_FILE` from its
environment so a machine with the dashboard switched on never receives fake
events. 58/58 confirmed. No skill, agent or command was added, so the resident
cost is unchanged.

## 0.8.0

Three additions, closing the gaps a second self-review round named explicitly:
the piece of the harness that still depended on memory, the checklist an agent
could fill in dishonestly with nothing checking it, and the fact that every
release left already-organized repositories a little more behind with no way
for them to discover it.

- **`spec-reviewer` is no longer optional by convention.** `implement-spec` has
  always said to run it before opening a PR; nothing enforced that sentence.
  `guard-pr.mjs` reads the branch name for the spec id — the existing
  `<type>/<id>-<slug>` convention exists specifically so this is possible — and
  refuses `gh pr create` on a tier ≥ 2 branch until `notes.md` has a `## Review`
  section with no unresolved `❌` in it. The agent that wrote the code still
  cannot grade it; now that rule has a mechanism behind it instead of a
  sentence. Escape hatch: `ARCHITECT_ALLOW_UNREVIEWED_PR=1`.
- **`constitution-check.mjs`.** A plan's "Constitution gate" table is filled in
  by an agent reasoning about its own plan — exactly the self-grading this
  plugin distrusts everywhere else. The script proves the mechanical half:
  every article in `docs/constitution.md` has a row in the table, so no article
  was silently skipped. It cannot judge whether a ✅ was earned — that stays
  with `spec-reviewer` and the human. Deliberately not wired into `quality.yml`:
  CI has no reliable way to know which of possibly several in-progress specs a
  given push belongs to, and guessing wrong would flag the wrong plan. Runs on
  demand from `plan-implementation` and `spec-reviewer`, where the caller
  already knows.
- **`/upgrade`** and the `upgrade-harness` skill. `organize-repository` already
  promised "read `.architect.json` first, propose only the delta" for a second
  run — this is that promise without repeating the full audit. It diffs the
  repo's `architectVersion` against the installed plugin's version, reads
  `CHANGELOG.md` for what changed, and works through a maintained table of
  concrete existence checks for every migration since 0.6.0. `.architect.json`
  gained `stageVersions`, tracking which plugin version last touched each
  stage — `stagesApplied` alone cannot distinguish a repo whose stage K is
  current from one still running 0.7.0's copy with no ledger wiring.
  `evolve-architect` now requires a new row in this table for any change that
  touches a file a repository already has a copy of, or repositories organized
  by an earlier version stay stale with nothing to notice.

`evals/run.mjs` grew twelve cases for the two new gates — including the review
guard's four states (no notes file, unresolved finding, clean, branch that
doesn't match the convention) and the constitution check's three (complete,
missing a row, no gate section at all). 37/37 confirmed. The 1050-token
resident-cost figure from 0.7.1 is now ~1180: two more skills, one more
command. `context-budget.mjs`'s own plugin-overhead constant was updated to
match — the alternative was shipping a script whose stated purpose is
catching drift while itself already drifted from the number it claims.

## 0.7.1

Self-review of the 0.7.0 branch after merge, on a fresh branch, looking
specifically for what the last release's own checks couldn't have caught —
cross-references between reference docs and templates, not syntax. Eight
findings, all fixed here.

- **Three generated workflows called scripts no stage installed.**
  `quality.yml` (stage C) runs `env-contract.mjs` and `context-budget.mjs`, and
  `release.yml` runs `archive-specs.mjs`, but `spec-driven.md`'s stage K only
  documented `trace-check.mjs` and `spec-freshness.mjs`. Any `/organize` run
  would have written a workflow calling a script that was never copied in —
  exactly the failure `SKILL.md` names as worse than no workflow at all.
  `cicd.md` now carries one checklist table naming every script either
  workflow calls, which stage installs it, and where it's documented; the
  "archive on merge" section in `spec-driven.md` and the context-budget
  install step in `project-skills.md` now give the actual copy instruction
  instead of assuming it happens elsewhere.
- **Stage L could lock an engagement out of its own next stage.** Its default
  tier-3 paths include `.github/workflows/**` — a workflow edit can exfiltrate
  secrets — but stages E and G, which write workflow files, were ordered
  *before* L. Applying L then meant the very next file the engagement needed
  to write fell inside the guard it had just installed, with no plan yet in
  existence to approve. L is now fixed as the last stage applied in any run,
  documented in both `SKILL.md` and `enforcement.md`.
- **The event ledger was never gitignored.** `.claude/.architect-events.jsonl`
  grows on every session and every guard denial; committing it turns routine
  activity into a merge conflict on every PR. Missing from both the generated
  `.gitignore` instructions in `enforcement.md` and from this repository's own
  — fixed in both, since the plugin dogfoods stage L on itself.
- **`gate-fail` events were promised and never written.** `enforcement.md`'s
  ledger table claimed the gate scripts recorded which rule fires most; none
  of them imported anything capable of writing to the ledger. Added
  `scripts/_ledger.mjs` — a dependency-free `recordGateFail`, deliberately not
  `hooks/_lib.mjs`, since a script invoked from `npm run verify` has no use for
  hook-payload parsing — wired into all four gate scripts' failure paths, and
  surfaced in `harness-report.mjs` as which checks actually catch something
  versus which never have.
- **`session-start.mjs`'s repeat-failures call had no `cwd`.** Without it, the
  child process inherited whatever directory Claude Code happened to spawn the
  hook from; the moment that wasn't the project root, the recurring-failures
  line silently stopped appearing with no visible symptom, caught by an empty
  `catch`. Same latent gap existed in `guard-bash.mjs`'s branch check and
  `session-start.mjs`'s own `git()` helper — all three now pass
  `cwd: projectDir` explicitly, consistent with `stop-verify.mjs`'s existing
  pattern.
- **`context-budget.mjs` didn't count the plugin installing it.** The
  ~1050 tokens the architect plugin's own skill, agent and command
  descriptions add to every session are not files in the target repository, so
  nothing scanned for them — a repo sitting exactly at budget was in fact
  already over it. Added as a line item, overridable via
  `context.pluginOverheadTokens` if a future plugin version's footprint drifts
  from this figure before the template catches up.
- Removed an unused `statSync` import from `context-budget.mjs`.
- This changelog itself was inconsistently ordered — 0.1.0 through 0.4.0
  chronological at the top, 0.5.0 through 0.7.0 correctly newest-first but
  stuck in the middle of the file, after 0.4.0 rather than before 0.1.0. A
  reader landing on the top entry would have seen the *oldest* release first
  and could easily have missed the last three. Reordered to newest-first
  throughout.

`evals/run.mjs` grew four cases proving the ledger writes actually land —
`gate-fail` from two different gate scripts, `guard-deny` from both hook
guards — rather than trusting the claim the way the 0.7.0 release trusted the
one this replaces. 29/29 gate behaviours confirmed.

## 0.7.0

Six gaps, most of them things the plugin already knew and had only written down.

- **Any ecosystem.** Every template was npm-bound while `SKILL.md` promised
  "commands per ecosystem" that `audit.md` never delivered. `ecosystems.md` is
  one detection table covering thirteen ecosystems plus repos with no build and
  no tests; `.architect.json` carries the detected `commands`; workflows read
  `{{commands.*}}` with a single `{{SETUP_STEP}}` as the only ecosystem-specific
  block. Four parallel template trees would have quadrupled what an agent reads
  and left three stale within a year.
- **`env-contract.mjs`.** The audit calls undocumented environment variables the
  most common cause of "works in preview, broken in production" — and then asked
  about it. Now a check, in three directions: read but not declared, declared but
  never read, and declared with a real-looking value in a committed file. It
  matches how seventeen runtimes read the environment, so one script covers every
  ecosystem.
- **The failure ledger.** `record-learning` depended on somebody noticing the
  same thing had gone wrong before — the observation nobody makes, because the
  second occurrence feels like bad luck and the tenth is normal. A
  `PostToolUseFailure` hook appends a normalized signature (paths, hashes, line
  numbers and timings stripped, or every failure looks unique) and
  `repeat-failures.mjs` groups them on demand. Guard denials share the ledger,
  which is the only way to learn which guards have **never** fired.
- **`context-budget.mjs`.** Instruction files only grow. Without a number, "keep
  it short" loses every argument against "but this one is important". At the
  ceiling, adding a rule means removing one or promoting it to a check.
- **Parallel agents.** Spec ids are now allocated from `git log --all`, not from
  the working tree, so two agents on unmerged branches stop colliding;
  `trace-check` fails when two live specs claim the same paths. Worktree state
  was verified isolated rather than assumed.
- **`/report`.** Measures the harness rather than the code: change size, commits
  reaching the default branch outside a merge, stale specs — and which guards
  have never fired, each of which is either unnecessary or broken with no way to
  tell from reading it.
- **`archive-specs.mjs`** on the release path. Left to discipline, archiving
  never happens, and the specs directory becomes historical documents the next
  agent reads as current truth — at which point the whole spec stage is worse
  than not having it.
- **`evals/run.mjs`**: 25 cases proving every shipped gate refuses what it
  claims. This repository's rubric scores an untested gate as a 1, and it had
  been applying that only to other people's repositories. The suite found a real
  bug on its first run — the gates' own environment variables were flagged by
  `env-contract`, so every repo installing them would have started with three
  findings it could do nothing about.
- **Cost discipline** is now explicit in `organize-repository`: one reference at
  a time, delegate the audit's reading to the subagent on large repos, ask a
  script rather than reading forty files to estimate what one command reports.

## 0.6.0

The plugin set up the repository but not the work done inside it. A repo could
score well on every axis and still have an agent implement the wrong thing
perfectly, because nothing wrote down what was agreed. Four additions close that.

- **Stage I — constitution.** `docs/constitution.md`: intent, the worst outcome,
  and three to seven articles derived from the audit axes, with an amendment log
  so a deliberately relaxed rule is not read as a mistake by the next agent.
  Without a written objective an agent can only comply — there is nothing to
  weigh a request against.
- **A disagreement protocol in `AGENTS.md`.** Seven concrete triggers and a
  three-sentence script that ends in compliance. "Be critical" is not actionable
  at a decision point and produces an agent that either ignores it or objects to
  everything.
- **Stage J — the spec loop**, as plugin skills (`/spec`, `/plan`, `/implement`)
  reading each repo's bindings from `.architect.json`. EARS acceptance criteria
  under permanent ids, a constitution gate with an exception log, tasks that each
  carry the command proving them. Tiered by blast radius: tier 0 and 1 produce no
  document at all.
- **Stage K — the drift gates.** `trace-check.mjs` ties criteria to tests in both
  directions; the backward pass catches a criterion dropped mid-implementation
  whose test stayed green. `spec-freshness.mjs` catches code moving behind a
  shipped spec's back. Spec drift is invisible to every existing tool and is the
  named reason this practice degrades after a few months.
- **Stage L — enforcement hooks.** Instructions are a weighted input to a
  sampler and stop working exactly when it matters most. Hooks are run by the
  harness: `PreToolUse(Bash)` parses the real command, so `git push origin
  HEAD:main` is caught where a deny pattern misses it; `PreToolUse(Edit)` refuses
  tier-3 paths without an approved plan; `Stop` refuses to end a turn on
  unverified work — the only guard protecting a *report* rather than an action.
  Node rather than bash+jq, because a guard absent on Windows while everyone
  believes it is running is worse than none.
- **`spec-reviewer` subagent**: fresh context, read-only, holding the spec. Asks
  which criteria are actually satisfied and what is in the diff no criterion
  asked for — the scope-creep question nothing else in the pipeline asks.
- **Audit axes 10 and 11**: specification traceability, with staleness as a
  measured count rather than an impression; and agent enforcement, scored on
  whether guards have been observed to refuse anything.
- **The script-injection rule now separates the fields.** `.number`, `.id` and
  `.sha` cannot carry shell metacharacters; reporting them next to a real finding
  teaches readers the check cries wolf, and the genuine hit goes out with it.
- `.architect.json` is now the harness config the skills, hooks and gates all
  read, rather than only a record of what was done.

## 0.5.0

- Project-skills reference: a merge conflict resolution is a hypothesis, not a
  fact, until the build or typecheck confirms it. Seen live reconciling a
  branch: both sides of an import conflict looked individually consistent, and
  both were wrong for the installed package version — the fix combined pieces
  of each, findable only by running tsc, not by re-reading the diff.

## 0.4.0

- Project-skills reference: commit with the identity the repository is
  configured with, never one taken from the agent session. A mismatched email
  is not cosmetic — deploy integrations refuse to build a commit they cannot
  attribute to an account, and correcting it costs an authorship rewrite and a
  force-push.

## 0.3.0

- CI/CD reference: a gate must distinguish "the thing is wrong" from "the gate
  is broken". Collapsing every non-zero exit into the domain failure makes a
  broken check announce a problem that does not exist — seen live when a flag
  renamed across a major version made a drift check report schema drift on every
  run, sending the author to generate an unnecessary migration. Includes the
  exit-code pattern and the rule that a gate you have only seen pass is a gate
  you have not tested.
- Environments reference: the shadow database needed to replay migration
  history, and a warning to check migration CLI flags against the lockfile
  version rather than from memory.

## 0.2.0

- Audit now greps every workflow for `${{ github.event.* }}` inside `run:`
  blocks — expressions are substituted before the shell parses the script, so
  backticks in a pull request title or body execute as commands on the runner.
  Found live in a real repository, where a release-notes linter executed `npm`
  from a PR description. Caps the CI/CD axis at 1 when present.
- CI/CD reference gained the rule and the `env:` fix.

## 0.1.0

First release.

- `organize-repository`: five-phase consultancy (audit → decide → plan → apply →
  verify), with references for the audit rubric, branching, environments and data
  isolation, CI/CD, versioning, testing and project skills.
- `record-learning`: the four-rung ladder for turning incidents into safeguards,
  including deleting prose that an automated check supersedes.
- `evolve-architect`: contributing structural lessons back to this plugin.
- `auditor` subagent: read-only scorecard across nine axes.
- `/organize` and `/audit` commands.
- Templates: reusable quality workflow, PR gate with changeset check, release
  pipeline ordered so a rejected version push leaves production untouched,
  preview with per-PR database isolation, cleanup, smoke test asserting the
  deployed app is on the expected database and version, `AGENTS.md` skeleton, PR
  template, permission settings, and project skill starters.
