# The spec-driven work loop

Stage J installs the loop the *next* agent follows for every change; stage K
installs the gates that stop it from rotting. Both are generated into the target
repo; the procedures themselves live in this plugin's `write-spec`,
`plan-implementation` and `implement-spec` skills, so they improve for every
repository on a plugin update rather than being copied and left to drift.

What goes into the repo is the **binding**: which paths are high-risk here, what
`verify` is called here, where specs live here. That is `.architect.json`.

## Why this stage exists

`develop-feature` currently goes from "understand the scope" to "write the tests".
The understanding is never written down, so it cannot be reviewed, disagreed with,
or checked against afterwards. Every expensive failure in AI-assisted work is in
that gap: correct code for the wrong requirement, discovered four hundred lines
in.

The counter-argument is real and must be respected: spec ceremony applied to every
change is the reason teams abandon this after a month. The answer is tiering, and
it is not optional — see below.

## What NOT to build

Learn from where the published toolkits fail:

- **A fixed set of universal principles.** Articles come from this repo's audit,
  not from a list. See `constitution.md`.
- **"The spec is the source of truth and code is regenerated output."** It does
  not survive maintenance. The code is the source of truth, the test is the
  enforcer, and the spec is the anchor CI ties them together with.
- **A six-command ceremony for a typo.** The plugin's own rule — ceremony scales
  with blast radius and nothing else — binds here hardest.
- **Long generated markdown nobody reads.** Every section of a generated spec must
  change a later decision. If it cannot, delete the section from the template for
  this repo.

## Tiering — derive it from the repo, write it into `.architect.json`

The tier decides which artifacts a change requires. It is computed from **paths
and diff shape**, never from the agent's or the human's sense of importance, so
that a script and a hook can evaluate it and nobody can quietly opt out.

| Tier | Meaning | Artifacts required |
|------|---------|--------------------|
| **0** Trivial | copy, typo, dependency bump, ≤1 file, no behaviour change | none — conventional commit |
| **1** Small | one behaviour change, none of the tier-3 paths | inline plan in the PR body; AC ids in test names |
| **2** Standard | new capability, several files, or a new test surface | `spec.md` + `tasks.md` |
| **3** High-risk | see below | full set + rollback + human approval before implementing |

**Tier 3 paths are found in the audit, not guessed.** The list is whatever, in
*this* repo, is expensive to unwind:

- the schema and the migration directory (axis 5)
- authentication and authorization (axis 9)
- anything on the money path
- published API surface — the contract other people's code depends on (axis 1)
- `.github/workflows/**` — a workflow edit can exfiltrate secrets (axis 6)
- infrastructure-as-code and anything holding production configuration

Plus diff-shape triggers: a migration that drops or renames a column, deleting a
file that exports a public symbol, a change to a value listed as a business rule
in `AGENTS.md`.

An agent may always raise its own tier. It may never lower one.

Calibrate the tier-2 threshold to the repo's real rhythm. On a repo where the
median PR is 400 lines, `minFilesChanged: 3` makes everything tier 2 and the
system gets ignored. Read the last twenty merged PRs and pick a number that
leaves the routine ones at tier 1.

## `.architect.json` is the harness config, not a receipt

Everything generated in stages J, K and L reads it. It is the single place a path
or a command is written down, so a rename does not have to be chased through
hooks, scripts, skills and workflows.

```jsonc
{
  "architectVersion": "0.6.0",
  "lastRun": "2026-08-03",

  "verify": "npm run verify",
  "productionBranch": "main",
  "specs": { "dir": "docs/specs", "archive": "docs/specs/archive" },
  "tests": { "globs": ["**/*.test.ts", "**/*.spec.ts", "e2e/**/*.ts"] },

  "tiers": {
    "3": {
      "paths": ["prisma/schema.prisma", "prisma/migrations/**", "src/auth/**",
                "src/billing/**", ".github/workflows/**", "infra/**"],
      "diff": { "dropsColumn": true, "deletesExportedSymbol": true }
    },
    "2": { "paths": ["src/**", "app/**"], "minFilesChanged": 3 }
  },

  "decisions": { "branchingModel": "trunk-with-preview", "language": "en",
                 "versioning": "changesets",
                 "database": { "provider": "neon", "isolation": "branch-per-pr" } },
  "stagesApplied": ["I", "A", "B", "J", "C", "K"],
  "stagesDeclined": ["F"],
  "manualSetupPending": ["NEON_API_KEY"]
}
```

Write it with real values from the audit. A `verify` key naming a script that does
not exist turns every downstream gate into a broken gate — and a broken gate
reports a failure that does not exist, which is the failure mode `cicd.md` warns
about at length.

## The artifacts

Generated into `{{specs.dir}}/NNN-slug/`. The templates ship with the skills that
produce them — `skills/write-spec/templates/spec.md`,
`skills/plan-implementation/templates/{plan,tasks}.md` — and are **not** copied
into the target repo. One copy, updated by a plugin update.

| File | Holds | Produced by |
|------|-------|-------------|
| `spec.md` | WHAT and WHY: stories, EARS acceptance criteria with stable ids, out of scope, verified assumptions, open questions | `write-spec` |
| `plan.md` | HOW: approach, files touched, data model, contracts, constitution gate, exception log, risks, rollback | `plan-implementation` |
| `tasks.md` | ordered atomic tasks, each mapped to ac ids, each with its verification command | `plan-implementation` |
| `notes.md` | append-only decision journal written during implementation | `implement-spec` |

Also generate `{{specs.dir}}/README.md` — one screen explaining the tiers, the
id convention and the archive rule, for the human who opens the folder in six
months.

## Stage K — the gates that stop drift

Drift is the failure mode that kills this. It is invisible: no linter flags it, no
existing CI job flags it, and the repo ships with a spec that quietly describes a
system that no longer exists. A stale spec is worse than no spec, because agents
read it as current truth.

Two scripts, both in `verify` and in the quality workflow.

### `scripts/trace-check.mjs` — spec ↔ test

Every acceptance criterion carries a stable id, and the test that proves it names
that id:

```ts
it('AC-003: rejects a file over 10 MB and states the limit', () => { ... })
```

The check runs both directions, and the second one is the half everybody skips:

```
forward:  every AC id in a spec with status ready|in-progress|shipped
          must appear in at least one test file      → otherwise unproven
backward: every AC id referenced in a test
          must exist in some spec                    → otherwise the criterion
                                                       was deleted and the test
                                                       now proves nothing anyone
                                                       agreed to
```

This is what makes the spec *code-coupled* without making it the source of truth.
Prose no test references is either promoted to a test or deleted — the same move
`record-learning` makes when a rung 3 check supersedes rung 2 prose.

### `scripts/spec-freshness.mjs` — code ↔ spec

Each spec declares the paths it owns in its frontmatter:

```yaml
owns: ["src/upload/**", "src/api/upload/**"]
```

For each file in the PR diff, find the shipped specs that own it. If such a spec
exists and is not itself modified in this PR:

- tier 3 → **fail**: behaviour owned by spec 007 changed without updating it
- tier < 3 → warn

Keep the `owns` globs narrow. A spec claiming `src/**` makes the gate fire on
every PR, and a gate that always fires gets disabled within a week.

### Both scripts must distinguish their own breakage from a finding

Exit 1 for "the repo violates the rule", exit 2 for "the check could not run" —
a missing specs directory, unparseable frontmatter, no test glob matching
anything. A check that reports drift because it failed to read a file sends the
author to fix a problem that does not exist. See `cicd.md`.

Their failure message must name the exact file and id, and say what to do:

```
docs/specs/007-upload-limits/spec.md
  AC-002 has no test. Add it to a test name, e.g.
    it('AC-002: disables submit while an upload is in flight', ...)
  or delete the criterion if it is no longer agreed.
```

## Several agents at once

Running two or three agents in parallel worktrees is normal now, and it breaks
this system in exactly two places. Both are handled, but say so in the handoff —
otherwise the first collision looks like a bug in the harness.

**What is already safe.** `.claude/.architect-state.json` and the event ledger
are gitignored, so each worktree gets its own and the `Stop` gate in one does not
see the other's edits. Committed specs are visible everywhere through git.

**Spec ids.** An agent that numbers from the specs directory will take an id
another agent already took on an unmerged branch. `write-spec` allocates from
`git log --all` instead, and commits the directory before writing the body.

**Overlapping `owns:`.** Two live specs claiming the same paths means two
agreements about one behaviour, and `spec-freshness` cannot say which a change
belongs to. `trace-check` fails on it.

What is *not* solved: two agents editing the same file. That is a merge conflict
and git already has an answer. Do not build a lock — read
`project-skills.md` on why a resolution is a hypothesis until the compiler
agrees with it.

## Archive on merge — the thing that decides whether this survives

When a spec ships, move it to `{{specs.archive}}/` and fold the part that is still
true into the living product documentation.

Without this, the specs directory becomes forty historical documents that the next
agent reads as a description of the current system, and the whole stage turns
negative. **Do not leave it to discipline** — "the last task of every `tasks.md`"
is a fallback for the human path, not the primary mechanism.

Copy `templates/scripts/archive-specs.mjs` to `scripts/archive-specs.mjs` and
wire the "Archive shipped specs" step into `release.yml`, before the version
commit so the move lands in the same push rather than needing a second one past
the branch ruleset — see `cicd.md`'s script checklist for exactly where. This is
part of stage K: applying K without this step ships the traceability gates but
leaves the one failure mode that kills the whole practice over a year unfixed.

The audit measures whether this is happening — see axis 10's staleness count, or
run `node scripts/harness-report.mjs` for the live figure.
