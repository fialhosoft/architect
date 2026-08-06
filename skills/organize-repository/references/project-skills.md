# Agent instructions and project skills

What you leave behind here decides whether the next agent works *with* the repo
or against it. This is the highest-leverage stage, and the one most often done
badly — by restating the directory tree instead of encoding judgement.

## Layout

Vendor-neutral content, one physical location, an index any tool can follow.

```
AGENTS.md                    ← source of truth, committed. Open standard.
CLAUDE.md                    ← one line: @AGENTS.md
.claude/
  skills/<name>/SKILL.md     ← workflows
  agents/reviewer.md         ← read-only review subagent
  settings.json              ← permissions (committed; settings.local.json is not)
docs/DEPLOY.md               ← deep reference the skills link to
```

Why this shape:

- `AGENTS.md` is the cross-tool standard — Codex, Cursor, Copilot, Antigravity
  and others read it. It holds everything portable.
- `CLAUDE.md` is a one-line import so there is exactly one file to maintain:
  ```markdown
  @AGENTS.md
  ```
- Skills live under `.claude/skills/` because that is the only path a tool
  auto-loads, and there is no setting to point elsewhere. The *content* is plain
  markdown with no vendor coupling, and `AGENTS.md` indexes each one by explicit
  path — so an agent that does not auto-load them still finds them.
- Committed symlinks are not a portable alternative: they break on Windows
  without developer mode. Do not introduce them.

**If the repo already uses a tool for this** (agentlink, or its own convention),
respect it. Detect `.agentlink/`, `.agents/`, `.cursor/rules/` and work within
what is there rather than adding a competing layout.

**If the repo has competing instruction files**, consolidate. Multiple sources
that disagree are worse than one imperfect source: pick the authoritative one,
merge what is still true, and delete or clearly mark the rest as historical.

## Writing `AGENTS.md`

Target 100–200 lines. It is loaded into context every session, so every line
costs. Cut anything an agent can discover by reading the code in ten seconds.

**Install the check that keeps it that way.** Copy
`templates/scripts/context-budget.mjs` to `scripts/context-budget.mjs` and wire
it into `quality.yml` (see `cicd.md`'s script checklist). Without it, "keep
`AGENTS.md` short" is a sentence in this reference that nothing enforces — the
file grows every time an incident adds a paragraph, since nothing ever removes
one, and eventually the three rules that matter are buried among forty that do
not. Set `context.budgetTokens` in `.architect.json` from what the repo
currently loads plus headroom, not from a round number picked in advance.

Sections that earn their place:

1. **What this project is** — two or three sentences, including who uses it and
   what breaking it costs.
2. **Deliberate decisions that look wrong** — the highest-value section. "There
   is no authentication; residents identify by apartment number. This is
   intentional. Do not add auth without asking." Without this, every agent
   helpfully proposes the same change forever.
3. **Stack** — a table. Versions only where they change how you write code.
4. **Commands** — the real ones, especially the single `verify` command.
5. **Structure** — one line per directory, saying what belongs there. Not a tree
   dump; a placement guide.
6. **Business rules** — the numbers and constraints, with *why*, and where each
   one lives in code. Mark them as requiring permission to change.
7. **Conventions the CI enforces** — with the reason. "This module must not
   import the ORM: it is imported by client components and would pull the whole
   client into the browser bundle." A rule with a reason survives; a bare rule
   gets rationalized away.
8. **Workflow** — the loop from branch to merge, and which steps are the human's.
9. **Environment variables** — name, where it is set, what breaks without it.
10. **Skill index** — path and one line on when to use each.

Write the *why* everywhere. It is what separates instructions that hold up from
instructions that get overridden the first time they are inconvenient.

## The disagreement protocol

Section 2b of the template, and it is not optional. Users routinely ask for an
agent that "pushes back" or "tells me when I'm wrong", and every attempt to get
that with `be critical` or `challenge my assumptions` fails for the same reason:
it is not actionable at a decision point. The model has no threshold, so it either
ignores the instruction or objects to everything.

What works is a **trigger list plus a script**. Triggers are conditions the agent
can evaluate against something concrete — the constitution, the deliberate
decisions, the active spec, the code itself. The template ships seven; add the
project's own, and delete any whose reference does not exist here.

The script is three sentences and then compliance:

```
1. The conflict, naming what it conflicts with.
2. The alternative, and what it costs.
3. "Confirm and I'll do it your way."
```

Two failure modes to write against explicitly:

- **Omitting line 3** produces an agent that argues. The human's decision ends the
  discussion; the agent's job after that is to do the thing well, not to keep
  litigating it in every subsequent message.
- **Omitting the record** produces the same argument every month. On confirmation,
  the exception goes in the spec's decision log — or becomes a constitution
  amendment if it is permanent. A future agent reading a relaxed rule with no
  recorded reason will helpfully propose tightening it back, forever.

Trigger 4 — *the premise looks false* — is the highest-value one and the easiest
to get wrong. It requires naming the file that contradicts the request. Without
that requirement it degrades into the agent doubting requests it merely finds
unfamiliar.

## Writing skills

A skill is a **procedure with judgement**, not documentation. If it does not
change what the agent does at a decision point, it should be a doc instead.

### Frontmatter

```yaml
---
name: develop-feature
description: <what it does> + <when to use it, with the literal phrases a user says>
---
```

The description is the only thing loaded until the skill triggers, so it must
carry the trigger phrases. `"Use when the user says 'implement', 'add', 'change
the behaviour of'..."` beats an abstract summary — matching is what makes a skill
fire at the right moment.

### Body

- Numbered steps in execution order.
- Real commands, copy-pasteable, with the repo's actual paths.
- **The reason for each non-obvious step**, ideally the incident behind it:
  *"This step exists because its absence broke production in March."* That
  sentence is why the step survives.
- Explicit stop conditions: when to refuse, when to ask, when to escalate.
- Links to the deep reference rather than inlining it.
- Correct and incorrect examples where a mistake is likely. Show the failure, not
  just the fix.

### The standard set

Adapt names to the repo's language convention; drop any that do not apply.

| Skill | Purpose | Include when |
|-------|---------|--------------|
| `develop-feature` | the main loop: scope → code → test → changeset → commit → PR | always |
| `fix-bug` | reproduce → regression test → fix → verify | always |
| `open-pull-request` | pre-flight checks, PR body, watching CI | always |
| `testing` | how to test *here*: mocks, fixtures, patterns | always |
| `database-migration` | expand/contract, drift, branch isolation | there is a database |
| `diagnose-deploy` | what to check when it breaks, in order | there is a deploy pipeline |

`develop-feature` is the anchor and should contain: where each kind of code
belongs, the constraints CI enforces, the testing requirement, the changeset
step, the commit convention, and who opens the PR versus who merges.

### Common failure modes in generated skills

- **Generic advice.** "Write clean code", "follow best practices". Delete. If it
  would apply to any repo, it teaches nothing about this one.
- **Restating the file tree.** The agent can read the tree. Say what *belongs*
  where and what must never go where.
- **No stop conditions.** A skill that never says "stop and ask" produces an
  agent that changes business rules unilaterally.
- **Rules without reasons.** They get overridden the first time they are
  inconvenient, and nobody knows what broke.
- **Silent staleness.** A skill referencing a command that no longer exists is
  worse than no skill. Verify every command you write actually runs.

## The reviewer subagent

A read-only agent that checks a branch against this repo's conventions before the
PR opens. It must be explicitly read-only — no edits, no commits — and it must
report findings for the main agent to fix.

Its checklist is the repo's real failure modes, in severity order:

1. **CI blockers** — missing changeset, schema/migration drift, missing test for
   changed behaviour, lint violations that are build errors here.
2. **Repo conventions** — the import constraints, magic numbers that belong in a
   constants module, language of user-facing strings, generated files edited by
   hand.
3. **Production risk** — destructive migrations, unauthenticated write endpoints,
   N+1 queries, secrets read at module top level, new env vars not configured
   everywhere.

Tell it explicitly not to invent findings to appear useful, and to state clearly
when it found nothing. An agent that always finds three things trains people to
ignore it.

## Permissions

`.claude/settings.json`, committed. Calibrate by consequence, not by tool:

```json
{
  "permissions": {
    "allow": ["read-only inspection, tests, lint, typecheck, build, git status/diff/log"],
    "ask":   ["migrations, deploys, anything writing to a real environment"],
    "deny":  ["force push, push to the protected branch, merging pull requests"]
  }
}
```

`deny` is where the branching model becomes real for the agent — especially on
repos where the platform cannot enforce protection server-side. It is the only
enforcement that exists there, so make it match the intended flow exactly.

## Resolving a merge conflict is a claim — verify it

Picking a side of a conflict (or hand-merging both) is a guess about which
version is correct until the build proves it. Two versions of the same import
or config can each look self-consistent in isolation and still both be wrong for
the dependency version actually installed.

```
<<<<<<< ours
import * as FileSystem from 'expo-file-system/legacy';   // right path, wrong usage
=======
import { documentDirectory, ... } from 'expo-file-system'; // right usage, wrong path
>>>>>>> theirs
```

Neither side alone was correct: the package's current version moved these
named exports to a `/legacy` subpath. The fix combined both — the path from one
side, the import style from the other — and it was only findable by running the
type checker, not by reading either side more carefully.

After resolving **any** conflict in a compiled or typed language, run the
build/typecheck before moving on, even when the resolution looked obvious. Treat
"I resolved the conflict" as a hypothesis and the compiler as the test of it.

## Commit as the repository, not as the session

Use the identity the repository is already configured with:

```bash
git config user.name    # use this
git config user.email   # and this
```

Never substitute an address from the agent session or the user's profile. They
are frequently different, and an email not linked to the platform account breaks
things that check commit provenance — deploy integrations refuse to build
("couldn't verify an account for the commit"), signature verification fails, and
contribution history is attributed to nobody.

If the repository has no configured identity, ask rather than guess. This is
cheap to get right and annoying to correct: fixing it means rewriting authorship
and force-pushing.

## Verify before handing off

For every command written into `AGENTS.md` or a skill, run it. A generated
instruction set full of commands that do not exist is worse than nothing: it
looks authoritative and it is wrong.
