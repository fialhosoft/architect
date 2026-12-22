---
name: upgrade-harness
description: Bring a repository's already-installed architect harness up to date with the current plugin version — without repeating the full audit. Use when the user says "update this repo's harness", "is this repo behind", "upgrade to the latest architect", "/upgrade", or when .architect.json's architectVersion is older than the installed plugin.
---

# Upgrade an already-organized repository

`organize-repository`'s phase 4 already promises "on a later run, read
`.architect.json` first... propose only the delta." This skill is that promise,
made fast: it skips phase 1's audit entirely and goes straight to computing what
changed between the version that organized this repo and the version now
installed.

Every release since 0.6.0 has left repositories behind it slightly stale. That is
expected — the alternative is re-running `/organize` after every plugin update,
which nobody will do. What must not happen is the staleness going unnoticed
forever, which is the failure this skill exists to close.

## 0. Read both versions

```bash
cat .architect.json                              # architectVersion, stageVersions
cat "$CLAUDE_PLUGIN_ROOT/.claude-plugin/plugin.json"   # version — what is installed now
```

No `.architect.json`: this repo was never organized. Say so and hand off to
`/organize` — there is no delta to compute against nothing.

`architectVersion` equals the plugin's version: report up to date, stop. Nothing
below applies.

## 1. Read what changed

```bash
cat "$CLAUDE_PLUGIN_ROOT/CHANGELOG.md"
```

Find every entry strictly newer than `architectVersion`. Cross-reference against
the table below for the versions it covers; for anything past the table's last
row, read that changelog entry directly and use judgement — then see the note at
the end about extending this table, because a gap here is exactly the kind of
drift `record-learning` rung 3 exists to close.

## Known migrations

Each row: the check to run, and what to do when it comes back negative. Run
every row between the repo's `architectVersion` (exclusive) and the plugin's
version (inclusive); skip a row if `stagesDeclined` already covers the stage it
belongs to.

| To version | Check | If missing |
|------------|-------|------------|
| 0.6.0 | `test -f docs/constitution.md` | Apply stage I — `references/constitution.md` |
| 0.6.0 | `grep -q "Say so before complying" AGENTS.md` | Add the disagreement protocol — `references/project-skills.md` |
| 0.6.0 | `test -d .claude/skills` and `.architect.json` has a `specs` key | Apply stage J — `references/spec-driven.md` |
| 0.6.0 | `test -f scripts/trace-check.mjs -a -f scripts/spec-freshness.mjs` | Apply stage K — `references/spec-driven.md` |
| 0.6.0 | `test -f .claude/hooks/stop-verify.mjs` | Apply stage L — `references/enforcement.md` (apply **last**, see below) |
| 0.6.0 | `grep -q '"context"' .architect.json` — axis 10/11 exist in the last audit | Re-run `/audit`; nothing to apply, just re-score |
| 0.7.0 | `.architect.json` has a top-level `commands` object, not a bare `verify` string | Migrate to the `ecosystem`/`commands` shape — `references/ecosystems.md` |
| 0.7.0 | `test -f scripts/env-contract.mjs` | Copy it in, wire into `quality.yml` — `references/ecosystems.md` + `references/cicd.md`'s script checklist |
| 0.7.0 | `test -f .claude/hooks/record-failure.mjs` | Add the failure ledger — `references/enforcement.md` |
| 0.7.0 | `test -f scripts/context-budget.mjs` | Copy it in, wire into `quality.yml` — `references/project-skills.md` |
| 0.7.0 | `test -f scripts/archive-specs.mjs` and `grep -q archive-specs .github/workflows/release.yml` | Wire it into the release path — `references/spec-driven.md`'s "Archive on merge" |
| 0.7.0 | `test -f evals/run.mjs`, or ask whether the repo wants its own gate-behaviour suite | Optional — this is the plugin's own practice, not mandatory for every repo it organizes |
| 0.7.1 | `grep -q architect-events .gitignore` | Add the missing gitignore line — `references/enforcement.md`'s Housekeeping section |
| 0.7.1 | `grep -q _ledger scripts/trace-check.mjs` | Re-copy the four gate scripts — they gained `gate-fail` ledger writes |
| 0.7.1 | `grep -q cwd.*projectDir .claude/hooks/session-start.mjs` | Re-copy `session-start.mjs` and `guard-bash.mjs` — cwd fix |
| 0.7.1 | In the applied-stages list, L was applied at an earlier `stageVersions` entry than E or G | Nothing to *change* — confirm no `.github/workflows/**` edit is currently blocked by a guard with no plan; if so, `ARCHITECT_ALLOW_TIER3=1` once, by hand, to finish this very upgrade |
| 0.9.0 | `test -f scripts/extract-changelog.mjs` where `release.yml` exists; `grep -q "node scripts/smoke-test" .github/workflows/*.yml` | Copy `extract-changelog.mjs` (release.yml called it with nothing installing it); point the smoke-test steps at `scripts/` where the script actually is — `references/cicd.md` script table |
| 0.9.0 | `.architect.json` has `services`/`urls`/`docs` keys for what the repo runs on | Apply stage M — `references/manifest.md`. Fill only values the repo proves; no `services` key at all when there are none |
| 0.9.0 | `test -f scripts/manifest-check.mjs` and `grep -q manifest-check .github/workflows/quality.yml` | Copy it in, add the Manifest step to `quality.yml`, run it — `references/cicd.md` |
| 0.9.0 | Web UI only: `test -f .claude/launch.json` and `.architect.json` has `ui.paths` | Stage M's launch config + `ui` block; copy `capture-screen.mjs`; add `.claude/evidence/` to `.gitignore` — `references/testing.md` "Looking at the screen" |
| 0.9.0 | `grep -q emit-event .claude/settings.json`, `grep -q lastUiEditAt .claude/hooks/track-work.mjs`, `grep -q needsVisual .claude/hooks/stop-verify.mjs` | Re-copy `track-work.mjs`, `stop-verify.mjs`, add `emit-event.mjs`; update the PostToolUse matcher and add the Stop/SessionEnd entries from `templates/settings.json` — `references/enforcement.md` |
| 0.9.0 | `test -f .mcp.json` when `services` names vercel, neon or cloudflare | Add the official servers from `templates/mcp.json` — no credentials — `references/manifest.md` |
| 0.9.0 | `test -f .github/labels.json -a -f .github/ISSUE_TEMPLATE/idea.yml` (or its translated name); PR template has `Closes #` | Stage D additions — `references/git-flow.md` "Labels and issues". `sync-labels.mjs --apply` only with the human's yes |
| 0.9.0 | `docs.architecture` set and `grep -q '```mermaid' <that file>` | Write it from `templates/docs/architecture.md` — `references/manifest.md` |
| 0.9.1 | `grep -q globSource scripts/trace-check.mjs scripts/spec-freshness.mjs .claude/hooks/_lib.mjs` | Re-copy the three files; brace globs in `tests.globs` and `owns` start matching |
| 0.9.1 | `grep -q duplicates scripts/trace-check.mjs` and `grep -q ARTICLE_HEADINGS scripts/constitution-check.mjs` | Re-copy both scripts |
| 0.9.1 | `grep -q dropHeredocBodies .claude/hooks/guard-bash.mjs` | Re-copy `guard-bash.mjs`; if the repo added its own rules, port them over |
| 0.9.1 | `grep -q opaque scripts/env-contract.mjs` | Re-copy `env-contract.mjs`, run it, and declare what it now finds. With `smoke-test.mjs` that is `EXPECTED_DB_ENDPOINT`, `EXPECTED_VERSION`, `HEALTH_SECRET`, `BYPASS_SECRET`: until declared, the gate fails CI |
| 0.9.2 | `grep -q agent-merge .claude/hooks/guard-bash.mjs` or `grep -q "gh pr merge" .claude/settings.json` (should be absent) | Re-copy `guard-bash.mjs` (port any rules the repo added), drop the `gh pr merge` deny from `.claude/settings.json`, and copy rule 5 of `templates/AGENTS.md` (merge only when the human asks) |
| 0.10.0 | `test -f scripts/fail-to-pass.mjs -a -f scripts/test-integrity.mjs -a -f scripts/_diff.mjs -a -f .github/workflows/pr-evidence.yml` | Copy the three scripts and `templates/workflows/pr-evidence.yml` (adapt setup/install/branch like `ci.yml`). Set `commands.test` if missing and `commands.testFiles` where the ecosystem addresses tests by file (`references/ecosystems.md`). Run both on a clean tree before committing. Needs `tests.globs` — if the repo has none yet, apply stage B first |
| 0.10.0 | `grep -q GITHUB_HEAD_REF scripts/env-contract.mjs` | Re-copy `env-contract.mjs` (knows the PR gates' variables) |
| 0.10.0 | `grep -q unverified-pr .claude/hooks/guard-pr.mjs` | Re-copy `guard-pr.mjs`: tier 2+ PRs now also need `## Verification` from the `architect:verifier` agent in `notes.md` |
| 0.10.0 | `grep -q "Test changes" .github/pull_request_template.md` and `test -f .github/ISSUE_TEMPLATE/bug.yml` | PR template gains "Verification" and "Test changes"; add the bug issue form (translated). Same text in the `open-pull-request` skill's body |
| 0.10.0 | `grep -q fail-to-pass AGENTS.md` (or the repo's instruction file) and `grep -q verifier .claude/skills/develop-feature/SKILL.md .claude/skills/fix-bug/SKILL.md` | Port rule 2 and rule 8 of `templates/AGENTS.md` and the 0.10.0 paragraphs of `develop-feature`, `fix-bug`, `open-pull-request`, in the repo's language — `references/testing.md` "Proving a test proves something" |
| 0.10.1 | `grep -q GIT_GLOBAL .claude/hooks/guard-bash.mjs` | Re-copy `guard-bash.mjs`: commits from a worktree on a feature branch stop being refused, and `git -C` no longer skips the git rules |

The 0.7.1 ordering row is not academic: if this repository hit the ordering bug this
skill's own migration is trying to fix, applying stage L's updated files is
itself an edit that guard might currently refuse. Fix workflows before hooks
when both are due in the same pass, same as a fresh `/organize` would now.

## 2. Present the delta, apply it like any other stage set

From here this **is** `organize-repository`'s phase 3 (Plan) through phase 5
(Verify and hand off), scoped to only the rows that came back missing. Same
branch, same one-commit-per-item discipline, same rule about never silently
overwriting a file the human has since edited — diff it and ask.

Do not re-derive `.architect.json`'s `decisions` block; it is already correct
for this repo. Only add what is new, and bump `architectVersion` plus every
touched stage's entry in `stageVersions` to the plugin's current version at the
end — that bump **is** the record that this pass happened, and it is what the
next `/upgrade` diffs against.

## Extending this table

Every release that changes a stage's generated files — a template, a script, a
hook, a workflow step — needs a row here, or repositories organized by the
previous version silently stay on the old, possibly-buggy copy forever with no
way to discover it. `evolve-architect` must add one alongside the `CHANGELOG.md`
entry for any change that is not purely internal to this plugin's own repo
(evals, this plugin's own docs). Treat a missing row the same way
`record-learning` treats a rule with no automated check behind it — the gap
where the next repository quietly falls behind.
