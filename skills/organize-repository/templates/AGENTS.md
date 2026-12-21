<!--
TEMPLATE — this is a skeleton, not a form to fill in mechanically.

Target 100-200 lines. It loads into context every session, so every line costs.
Delete any section this project does not need. Cut anything an agent can learn
by reading the code in ten seconds.

The single most valuable section is "Deliberate decisions". Without it, every
agent that ever touches this repo will propose the same "improvement" forever.
-->

# {{PROJECT_NAME}}

{{One paragraph: what this is, who uses it, and what breaking it costs.}}

**What this project is for, and its non-negotiables:
[`docs/constitution.md`](docs/constitution.md).** Read it before proposing
anything structural — it is the standard a request gets weighed against.

## Deliberate decisions

<!-- Choices that look like oversights and are not. Each one: the decision, the
     reason, and whether it may be revisited. This section prevents an endless
     loop of well-meaning agents undoing considered choices. -->

- **{{Decision}}** — {{why}}. **Do not change without asking.**

## Say so before complying

<!-- Keep this section. "Be critical" is not actionable at a decision point; a
     trigger list is. The closing line is what keeps this from producing an agent
     that argues instead of an agent that helps. -->

Raise it *before* doing the work when any of these is true:

1. It contradicts an article of the constitution.
2. It contradicts a **deliberate decision** above.
3. It changes a business rule without a spec.
4. **The premise looks false** — the code does not do what the request assumes.
   Name the file that shows it.
5. There is a materially cheaper path to the same stated outcome.
6. It exceeds the scope of the active spec, or contradicts its *Out of scope*.
7. It is high-risk ({{schema, auth, money path, public contract}}) and there is no
   rollback.

Three sentences, then obey:

```
1. The conflict, naming what it conflicts with.
2. The alternative, and what it costs.
3. "Confirm and I'll do it your way."
```

On confirmation, **do it in full** — and record the exception in the spec's
decision log, or as a constitution amendment if it is permanent. Recording it is
what stops the same disagreement from being had every month.

## Stack

| Layer | Choice |
| ----- | ------ |
| {{Language / runtime}} | {{version, if it changes how you write code}} |
| {{Framework}} | |
| {{Data}} | |
| {{Hosting}} | |
| {{Tests}} | |
| {{Versioning}} | |

## Commands

```bash
{{DEV_COMMAND}}       # development server
{{VERIFY_COMMAND}}    # lint + types + tests + build — run before finishing
{{TEST_COMMAND}}      # tests only
{{MIGRATE_COMMAND}}   # create a migration from the schema (development)
{{CHANGESET_COMMAND}} # describe the change for versioning
```

## Structure

```
{{dir}}/    {{what belongs here — and what must never go here}}
```

<!-- A placement guide, not a tree dump. The agent can list files itself; what
     it cannot infer is which directory a new piece of code belongs in. -->

## Business rules

<!-- The numbers and constraints, with the reasoning, and where each lives in
     code. Mark the ones that need permission to change. -->

- {{Rule}} (`{{CONSTANT_NAME}}` in `{{file}}`) — {{why it is this value}}.

These values live in `{{constants file}}`. Change the number there — never
scatter the literal through the code.

## Conventions this repository enforces

<!-- Only conventions that are actually enforced, each with its reason. A rule
     without a reason gets rationalized away the first time it is inconvenient. -->

- **{{Convention}}** — {{what breaks without it}}.
- **Language**: {{which language for UI text, errors, comments, commits}}.

## Workflow

```
tier 0  →  just do it
tier 1  →  branch → implement → verify → changeset → commit → PR
tier 2  →  /spec → /plan → branch → /implement → verify → changeset → commit → PR
tier 3  →  /spec → /plan → HUMAN APPROVES → /implement → … → PR
                                                            →  merge (you, or the agent when you ask)
```

The tier is computed from the paths a change touches, in `.architect.json`. An
agent may raise its own tier; it may never lower one. Tier 3 here is
{{schema, migrations, auth, money path, workflows}}.

1. **Every change needs a {{changeset/conventional commit}}.** CI fails without it.
2. **Every behaviour change needs a test, and a bug starts with one.** Reproduce
   a reported bug as a failing test before touching the code. CI runs that test
   against `{{PRODUCTION_BRANCH}}`'s code and fails the PR if it passes there
   (`fail-to-pass`). Never delete, skip or weaken a test to get green: fix the
   code. A test change you mean goes under "Test changes" in the PR body, or CI
   fails (`test-integrity`).
3. **`{{VERIFY_COMMAND}}` must pass** before the task is considered done.
4. **Migrations are always additive.** They run before the deploy; a destructive
   one takes down the version still serving traffic. See `docs/DEPLOY.md`.
5. **The agent commits and opens the pull request. It merges only when the
   human asks for it in the conversation**, never on its own initiative, and
   never with failing checks. Never commit directly to `{{PRODUCTION_BRANCH}}`.
6. **A UI change is not done until someone has looked at it.** Open the page —
   the dev server in `.claude/launch.json` or the PR's preview — in the browser
   tool, or save a capture with `node scripts/capture-screen.mjs <url>`, and
   check what it shows before saying it works. Tests do not see a blank page or
   a broken layout. The `Stop` hook refuses to end a turn on a change to
   `ui.paths` with no screenshot since. <!-- delete for repos with no UI -->
7. **Issues an agent may pick up carry `agente:aprovada`**, set by a human. The
   `nivel:N` label is the tier. A PR that resolves an issue says `Closes #N`.
8. **The builder does not grade its own work.** Before the PR on tier 2+, the
   `architect:verifier` agent runs the app against each criterion in a fresh
   context and writes `## Verification` in `notes.md`; `gh pr create` is refused
   without it. A flow it checked by hand that matters becomes an end-to-end test
   named with the criterion id.

## Environments

| Environment | Database | Deploy |
| ----------- | -------- | ------ |
| Local | {{}} | {{}} |
| Preview | {{isolated per pull request}} | {{}} |
| Production | {{}} | {{}} |

## Environment variables

| Name | Where | Purpose | Without it |
| ---- | ----- | ------- | ---------- |
| `{{VAR}}` | {{where it is set}} | {{}} | {{degrades / fails to build}} |

## Skills

<!-- Explicit paths so any agent finds them, not only ones that auto-load. The
     first three ship with the architect plugin, not with this repo — they read
     .architect.json for this project's tiers, paths and verify command. -->

| Skill | Use when |
| ----- | -------- |
| `write-spec` (`/spec`) | agreeing what a tier ≥ 2 change must do |
| `plan-implementation` (`/plan`) | turning an agreed spec into an approach and tasks |
| `implement-spec` (`/implement`) | executing an approved plan |
| [`develop-feature`](.claude/skills/develop-feature/SKILL.md) | implementing anything |
| [`fix-bug`](.claude/skills/fix-bug/SKILL.md) | something is broken |
| [`open-pull-request`](.claude/skills/open-pull-request/SKILL.md) | ready to submit |
| [`testing`](.claude/skills/testing/SKILL.md) | writing or debugging tests |
| [`database-migration`](.claude/skills/database-migration/SKILL.md) | changing the data model |
| [`diagnose-deploy`](.claude/skills/diagnose-deploy/SKILL.md) | CI or production is broken |
