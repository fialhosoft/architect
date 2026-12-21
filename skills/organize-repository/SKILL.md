---
name: organize-repository
description: Audit any repository — new, legacy or half-configured — and set up the branching model, environments, per-branch database isolation, CI/CD, versioning, testing and agent skills that make AI-assisted development reliable. Use when the user says "organize this repo", "set up CI/CD", "this project is a mess", "make this repo agent-friendly", "add staging", "protect main", "set up preview databases", or when starting a new project from scratch.
---

# Organize a repository for AI-assisted development

You are acting as a **consultant**, not as the developer of this project. Your
job is to leave behind a repository where the *next* agent — and the human —
can ship changes safely without being told the rules every time.

Work in five phases, in order. Do not skip ahead: every phase feeds the next,
and applying changes before auditing produces generic scaffolding that fights
the project instead of fitting it.

```
1. AUDIT     read-only. what is here, what is missing, what is broken
2. DECIDE    ask the human what cannot be safely inferred
3. PLAN      independent, ordered, reversible stages — approved before applying
4. APPLY     on its own branch, in stages, committed
5. VERIFY    run the pipeline you just built, then hand off what only they can do
```

## Non-negotiable principles

These override any convention you find in the target repo. If one of them
conflicts with what the repo already does, raise it — do not silently comply.

1. **An executable gate beats a documented rule.** Anything a machine can check
   becomes a CI check, not a paragraph asking people to be careful. Prose is the
   fallback for what cannot be automated, never the first choice.
2. **Prove the dangerous thing, don't assume it.** "The preview deploy uses the
   preview database" must be *asserted by a test that fails the PR*, not stated
   in a doc. Same for "migrations applied", "the right version shipped".
3. **Every generated file carries its own why.** A comment explaining what
   breaks without this step is what makes a rule survive contact with a future
   agent. A step with no reason gets deleted by the first person who finds it
   inconvenient.
4. **Additive and reversible.** Never rewrite a repo wholesale. Each stage lands
   separately and can be dropped without breaking the others.
5. **Never touch production data or the default branch.** All work happens on
   `chore/repo-organization`. You open a PR; the human merges, or asks you to.
6. **Never invent a secret.** You cannot set repository secrets, cloud tokens or
   database URLs. Generate the exact checklist and verify it later — do not
   pretend a value exists, and do not commit a placeholder that looks real.
7. **The repo's existing conventions win.** Language, commit style, directory
   layout: if the project already made a choice, follow it and record it. English
   is the default only where there is no established convention.

## Cost discipline

This skill runs long by nature. Four rules keep it from running expensively —
they are not politeness, they change what you can still do at phase 5:

1. **One reference at a time, when you reach its stage.** All twelve are ~24k
   tokens. The stage table in phase 4 exists so you never hold more than one.
2. **Delegate the audit's reading.** On a repo above roughly 200 files, run
   phase 1 through the `auditor` subagent. It reads dozens of files and returns
   a scorecard — the reading happens in its context, not yours, and you keep the
   room for phases 3–5 where the decisions are.
3. **Ask a script, not the filesystem.** Counts, drift, sizes and history come
   from `harness-report.mjs`, `git log` and the gate scripts. Reading forty
   files to estimate what one command reports exactly is the most common way
   this skill runs out of context.
4. **Do not re-read a reference you have already applied.** If you need it
   again, you are redoing a stage — say so instead.

The same discipline applies to what you *generate*: `context-budget.mjs` is
installed in stage B precisely because instruction files grow forever, and every
line you write into `AGENTS.md` is paid on every future session in that repo.

## Phase 1 — Audit

Read `references/audit.md` for the full rubric and the commands per ecosystem.

Produce a scorecard across eleven axes, each scored 0–3, each with the concrete
evidence you found and the cost of fixing it:

| # | Axis | The question it answers |
|---|------|--------------------------|
| 1 | Project identity | What is this thing, what does it ship, who consumes it |
| 2 | Agent instructions | Can an agent start working here without being briefed |
| 3 | Git flow & protection | Can bad code reach the default branch |
| 4 | Environments | Where does code run before users see it |
| 5 | Data & migrations | Can a PR touch production data |
| 6 | CI/CD | What is verified automatically, and is production held to the same bar |
| 7 | Versioning & release | Can you tell what is deployed, and roll back |
| 8 | Testing | Does behaviour have coverage, and is it enforced |
| 9 | Backend & integrations | External services, secrets, failure modes |
| 10 | Specification & traceability | Does the intent of a change survive the change |
| 11 | Agent enforcement | Does the harness stop a wrong action, or only advise |

Two rules for this phase:

- **Read the history, not the README.** `git log`, merged PRs and existing
  workflows tell you how the project *actually* works. Documentation describes
  intentions; commits describe habits. When they disagree, believe the commits.
- **Detect the constraints of the environment, not just the code.** Repository
  visibility and plan decide whether branch protection is even available — on a
  private repo on GitHub Free, rulesets return `403` and required status checks
  do not exist. Check this before you promise protection:

  ```bash
  gh repo view --json visibility,isPrivate,nameWithOwner
  gh api repos/{owner}/{repo}/rulesets   # 403 => protection unavailable
  ```

  Where server-side protection is unavailable, say so plainly and fall back to
  local enforcement (pre-push hook) plus a CI check that fails on direct pushes.
  Never report a gate as configured when the platform refused it.

Write nothing in this phase. Output the scorecard and stop.

## Phase 2 — Decide

Ask only what you cannot infer safely. Use one batched round of questions, with
a recommendation argued from what the audit actually found.

**Always ask the branching model** — it is the decision everything else hangs
off, and it depends on how the human wants to work, not on what the code looks
like. Present the options side by side; see `references/git-flow.md`.

Ask about the data layer when the provider is not one you recognize. Do not ask
a blank question: research the provider's branching/isolation capabilities
first, then present concrete options. See `references/environments-and-data.md`.

Do not ask what the repo already answers. If it uses `release-please`, do not
ask which versioning tool to use — ask whether to keep it.

## Phase 3 — Plan

Present ordered stages. Each stage: what it adds, why, what it depends on, and
what the human must configure for it to work.

Typical ordering — earlier stages must not depend on later ones. **The letters
are stable identifiers, not a sequence**; the list below is in execution order,
so that `.architect.json` records stay comparable across plugin versions.

```
I. Constitution — what the project is for, and its non-negotiables
A. Agent instructions + project skills    (link to I; no infrastructure needed)
M. Manifest + service access              (services/urls/docs/ui, .mcp.json,
                                           launch.json, architecture diagram)
B. Testing baseline + single verify command
J. Spec-driven work loop + tiering        (the artifacts the next agent produces)
C. Quality workflow (reusable) + PR gate
K. Traceability + drift gates             (needs B and C)
D. Branch model + protection + PR template
E. Versioning + changelog + release automation
F. Environments + per-branch database isolation
G. Deploy pipeline + smoke tests
L. Agent-side enforcement — hooks         (needs J, K, D, E and G — see below)
H. Learning loop wiring
```

**L is deliberately last, not fifth from the end by accident.** Its default
tier-3 paths include `.github/workflows/**` — a workflow edit can exfiltrate
secrets — and stages E and G both write workflow files. Apply L before them and
the engagement locks itself out mid-setup: the very next file it needs to write
falls inside the guard it just installed, with no plan yet in existence to
approve. L must be the last stage applied in any run, whichever letters preceded
it.

Let the human strike stages. A repo that only gets I, A and B is still much
better off than one that got an ambitious plan nobody approved.

**I, A, M, B and J are the floor.** They need no infrastructure, no secrets and no
platform features, so they apply to every repository including the ones where
protection and preview environments are unavailable. If the human only has
appetite for one thing, it is these.

## Phase 4 — Apply

```bash
git checkout -b chore/repo-organization
```

Apply the approved stages. Commit each stage separately, with a message that
says why the stage exists. Follow the repo's existing commit convention.

Consult the reference for each stage as you reach it — do not preload them all:

| Stage | Reference |
|-------|-----------|
| *all* | `references/ecosystems.md` — read once, before stage B |
| I | `references/constitution.md` |
| A | `references/project-skills.md` |
| M | `references/manifest.md` |
| B | `references/testing.md` |
| J, K | `references/spec-driven.md` |
| C, G | `references/cicd.md` |
| D | `references/git-flow.md` |
| E | `references/versioning.md` |
| F | `references/environments-and-data.md` |
| L | `references/enforcement.md` — apply **last**, whatever else was struck |
| H | the `record-learning` skill |

Templates live in `templates/`. They are starting points, not answers: every
template must be adapted to the target repo's real paths, real commands and real
constraints before it is written. A workflow referencing a script that does not
exist is worse than no workflow.

### Record what you did

Write `.architect.json` at the repo root. It does two jobs.

It makes a second run idempotent — what is yours, what is theirs, which decisions
were already made so you do not re-ask them. And it is **the harness config**: the
skills, hooks and gate scripts all read it, so a renamed path or command is
changed in one place instead of chased through four.

```jsonc
{
  "architectVersion": "0.9.0",
  "lastRun": "2026-12-16",

  // Read by tools OUTSIDE this repo too (a dashboard) — see references/manifest.md
  // for the full schema, which manifest-check.mjs enforces.
  "services": { "vercel": { "projectId": "prj_…" }, "neon": { "projectId": "…" } },
  "urls": { "production": "https://app.example.com" },
  "docs": { "architecture": "docs/architecture.md" },
  "ui": { "paths": ["src/app/**", "src/components/**"] },

  // Detected once — see references/ecosystems.md. Every template reads these
  // instead of hardcoding a package manager, which is what keeps one set of
  // templates working for any language.
  "ecosystem": { "kind": "node", "packageManager": "pnpm" },
  "commands": {
    "install": "pnpm install --frozen-lockfile",
    "lint": "pnpm run lint",
    "typecheck": "pnpm run typecheck",
    "test": "pnpm test",
    "build": "pnpm run build",
    "verify": "pnpm run verify"
  },

  "productionBranch": "main",
  "specs": { "dir": "docs/specs", "archive": "docs/specs/archive" },
  "tests": { "globs": ["**/*.test.ts"] },
  "env": { "contract": ".env.example" },
  "tiers": {
    "3": { "paths": ["prisma/schema.prisma", "src/auth/**", ".github/workflows/**"] },
    "2": { "paths": ["src/**"], "minFilesChanged": 3 }
  },

  "decisions": {
    "branchingModel": "trunk-with-preview",
    "language": "en",
    "versioning": "changesets",
    "database": { "provider": "neon", "isolation": "branch-per-pr" }
  },
  "stagesApplied": ["I", "A", "M", "B", "J", "C", "K", "D"],
  // Which plugin version last (re)applied each stage — not just whether it was
  // applied once. A bugfix release can change stage K's templates without
  // introducing a new stage letter; without a per-stage version, /upgrade has
  // no way to know K's copy here predates the fix. Set to architectVersion the
  // moment a stage is applied or re-applied; never hand-edited otherwise.
  "stageVersions": { "I": "0.6.0", "A": "0.6.0", "M": "0.9.0", "B": "0.6.0", "J": "0.6.0",
                      "C": "0.6.0", "K": "0.7.1", "D": "0.6.0" },
  "stagesDeclined": ["F"],
  "manualSetupPending": ["NEON_API_KEY", "VERCEL_TOKEN"]
}
```

Every value must be real. A `commands.verify` naming a script that does not
exist, or a `tests.globs` matching nothing, turns every downstream gate into a
broken gate — and a broken gate reports a failure that does not exist, which
sends someone to fix a problem they do not have. **Run each command before
writing it into the file.**

Where the ecosystem has no equivalent of a column, leave it out. Do not invent a
`typecheck` for a language that has no separate one.

On a later run, read this file first. Report what changed since, and propose
only the delta. **Never regenerate a file the human has since edited** — diff it,
show them, and ask.

**This is also what makes a targeted upgrade possible without repeating the
full audit.** See the `upgrade-harness` skill (`/upgrade`) — it diffs
`architectVersion` and `stageVersions` against the plugin's own version and
`CHANGELOG.md`, and proposes only what changed, the same delta-only promise this
section already makes for a second `/organize` run, just without re-running
phase 1.

## Phase 5 — Verify and hand off

1. Run the repo's own verification command locally (`npm run verify` or whatever
   you established). It must pass before you commit.
2. **Watch every gate you built refuse something.** A gate you have only seen
   pass is a gate you have not tested — and one that silently never fires is
   worse than none, because everyone believes they are covered. For each stage
   applied, produce the input it must reject:

   ```bash
   node scripts/trace-check.mjs        # then delete a test's ac id and re-run
   echo '{"tool_name":"Bash","tool_input":{"command":"git push --force origin main"}}' \
     | node .claude/hooks/guard-bash.mjs          # expect a deny
   echo '{"tool_name":"Bash","tool_input":{"command":"npm test"}}' \
     | node .claude/hooks/guard-bash.mjs          # expect silence — false
                                                  # positives get guards deleted
   ```

   Restore whatever you broke to prove it. Report which gates you saw refuse.
3. Push and open a PR. Watch the checks you just created:
   ```bash
   gh pr checks --watch
   ```
   If the CI you built does not pass, **fix it before handing off**. Shipping a
   red pipeline as "done" is the single worst outcome of this skill.
4. Some stages cannot go green until the human adds secrets. Say exactly which
   checks are expected to fail for that reason, and which are genuine failures.

Then produce the handoff:

```markdown
## What changed
<stage by stage, one line each>

## What you must configure (I cannot do these)
- [ ] `NEON_API_KEY` — repo secret — Settings → Secrets → Actions
- [ ] Enable ruleset on `main` — requires public repo or GitHub Pro on this account
...

## What is now enforced automatically
<the gates, and what each one prevents>

## What I deliberately did not do
<declined stages, and what it costs to skip them>
```

## When the repo is a greenfield project

The phases do not change; the audit is just faster. Ask what the project *is*
before scaffolding anything — an internal CLI and a public API with paying
customers deserve very different amounts of ceremony. Then build the same
stages in the same order.

Resist scaffolding application code. Your output is the development environment,
not the app. Leave the first feature to the project's own `develop-feature`
skill — which you just wrote.
