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

The last row is not academic: if this repository hit the ordering bug this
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
