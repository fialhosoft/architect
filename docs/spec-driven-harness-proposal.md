# Proposal — evolving `architect` into a spec-driven development harness

Status: proposal, not yet implemented.
Date: 2026-08-03.

---

## 1. Diagnosis

`architect` today builds **one layer** of the harness, and builds it well:

| Layer | What it is | State |
| ----- | ---------- | ----- |
| **L1 — repository harness** | branching, protection, environments, DB isolation, CI/CD, versioning, testing baseline, `AGENTS.md`, project skills | **strong** |
| **L0 — intent harness** | what this project is *for*; the standard an action is judged against | **missing** |
| **L2 — work harness** | the loop from "I want X" to a merged PR: spec → plan → tasks → code → proof | **thin** (`develop-feature` is a 8-step procedure with no artifacts) |
| **L3 — enforcement harness** | mechanisms that *stop* a wrong action rather than advising against it | **partial** (CI gates yes; agent-side hooks absent) |

The gap matters because the plugin's own first principle — *an executable gate beats
a documented rule* — is applied to the repository but not to the work. Everything
about how a change is conceived, scoped, agreed and proven is currently prose in a
skill, which is exactly the category the plugin says to distrust.

The three additions below close that, and they compose: L0 gives the agent a
standard, L2 gives it artifacts to check against that standard, L3 makes the check
non-optional.

---

## 2. What the research actually supports

Condensed, with the operative conclusion only.

| Finding | Source | Conclusion for `architect` |
| ------- | ------ | -------------------------- |
| Constitution → specify → plan → tasks → implement is the converged shape | GitHub Spec Kit | Adopt the shape. Do not adopt its nine articles. |
| EARS (`WHEN <trigger> THE SYSTEM SHALL <behaviour>`) is parseable by humans, LLMs and scripts | AWS Kiro, Rolls-Royce origin | Acceptance criteria in EARS + stable IDs. This is what makes traceability mechanical. |
| **Spec drift is the dominant failure mode** — "invisible: a linter does not flag it, CI does not flag it" | multiple practitioner reports | Drift must become a CI check. This is the single highest-leverage item. |
| Specs as *sole* source of truth does not survive contact with maintenance | Thoughtworks (SDD is in "Assess", not "Adopt") | **Spec-anchored, code-coupled.** Code stays the source of truth, tests are the enforcer, the spec is the anchor CI ties them to. |
| Delta specs (change-scoped diffs against a living spec) beat full-rewrite specs on existing codebases | OpenSpec | Specs are per-change and get archived on merge; a living product doc absorbs the durable part. |
| Five real failure modes: building before understanding, SDD everywhere, specifying too early, insufficient review, isolated authoring | Nearform | Explicit spike phase; **tiering**; a spec review gate. |
| `[NEEDS CLARIFICATION]` markers, enforced as a gate | Spec Kit | Ambiguity must be *marked*, not silently resolved. No plan while markers are open. |
| Hooks are deterministic; prompts are weighted inputs to a sampler | Claude Code hooks docs + practitioners | Anything that must happen becomes a hook, not a bullet in `AGENTS.md`. |
| The agent doing the work must not be the one grading it | Anthropic (verification loops) | Review runs in a fresh-context read-only subagent, holding the spec. |
| Context rot: performance degrades with context length; long tasks span 100+ turns | long-horizon agent research | Progressive disclosure, per-feature decision journal, `SessionStart` re-anchoring. |

### What NOT to copy

- **Spec Kit's constitutional articles I and II** (every feature is a standalone
  library; every capability exposes a CLI). Dogma from one team's context. The
  constitution should hold *this project's* non-negotiables, generated from the
  audit, not a fixed nine.
- **"Code is regenerated output; specs are the source of truth."** Rejected by
  practitioners and incompatible with maintenance. Keep the spec as anchor.
- **A six-command ceremony for every change.** The plugin's own rule — *ceremony
  should scale with blast radius, and nothing else* — applies here more than
  anywhere. See P2.
- **Spec theater.** Long AI-generated markdown nobody reads. Every spec section
  must change a downstream decision or be deleted.

---

## 3. Proposals

### P1 — The constitution (L0): give the agent something to judge against

**Problem.** `AGENTS.md` records *deliberate decisions* but never records what the
project is *for*. An agent with no stated objective cannot evaluate whether a
request serves it; it can only comply. "Judge my actions" is impossible without a
standard.

**Mechanism.** `organize-repository` gains **Stage I — Constitution**, generating
`docs/constitution.md` (~40 lines, versioned, amendment log at the bottom):

```markdown
# Constitution — <project>

## Intent
What this exists to do, for whom, and what "working well" means. Two sentences.

## Success and failure
- Success looks like: <observable>
- The worst outcome is: <the thing that must never happen>
- Blast radius of a bad deploy: <nobody notices | users see errors | data corrupted | money lost>

## Articles
Non-negotiable. An exception requires an explicit entry in a plan's exception log.

1. <e.g. No write endpoint ships without authorization.> — why
2. <e.g. Migrations are additive; expand/contract always.> — why
3. <e.g. Simplicity: no new service, no new datastore, no new abstraction layer
   without a written justification. Prefer the framework's own feature.> — why

## Standing constraints
Budget, compliance, performance floor, supported platforms.

## Amendments
| Date | Article | Change | Who |
```

The articles are **derived from the audit**, not from a fixed list: axis 1 gives
blast radius, axis 5 gives the data article, axis 9 gives the integration article.

**Consumed by:** the plan template's constitution gate (P2), the pushback protocol
(P7), and the reviewer subagent (P6).

**Why a separate file rather than a section of `AGENTS.md`:** different lifecycles.
`AGENTS.md` changes whenever the stack does; the constitution changes rarely and
each change deserves a deliberate amendment. Mixing them means the important part
gets edited casually. `AGENTS.md` links to it.

---

### P2 — The work loop (L2), right-sized

**Problem.** `develop-feature` goes straight from "understand the scope" to
"write the tests". The understanding is never written down, so it cannot be
reviewed, disagreed with, or checked against later.

**Mechanism.** Per-change artifacts under `docs/specs/NNN-slug/`:

| File | Holds | Written by |
| ---- | ----- | ---------- |
| `spec.md` | WHAT and WHY. User stories, EARS acceptance criteria with IDs, out-of-scope, assumptions, open questions | `/specify` |
| `plan.md` | HOW. Approach, files touched, data model, contracts, constitution gate, risks, rollback | `/plan` |
| `tasks.md` | ordered atomic tasks, each mapped to AC IDs, each with its verification command | `/plan` |
| `notes.md` | append-only decision journal: what was decided mid-flight and why | `/implement` |

**The tiering rule — the part most SDD tooling gets wrong.** Ceremony is chosen by
mechanical triggers, not by taste:

| Tier | Trigger | Required artifacts |
| ---- | ------- | ------------------ |
| **0 Trivial** | copy/typo, dependency bump, ≤1 file, no behaviour change | none — just do it, conventional commit |
| **1 Small** | one behaviour change, no schema / contract / auth / money path | inline plan in the PR body; AC IDs in the test names |
| **2 Standard** | new capability, multiple files, or a new test surface | `spec.md` + `tasks.md` |
| **3 High-risk** | touches `<schema>`, `migrations/`, `auth/`, `payments/`, a public API contract, `.github/workflows/`, or deletes data | full set + rollback plan + explicit human approval before `/implement` |

Triggers are **paths and diff shape**, declared in `.architect.json` (P10), so a
script and a hook can compute the tier — the agent does not get to choose its own
ceremony level downward. It may always choose upward.

This directly answers Nearform's failure mode 2 ("applying SDD everywhere") and
Thoughtworks' "review overload for small features", which are the two reasons
teams abandon SDD after a month.

**Spec template essentials** (each earns its place by changing a later decision):

```markdown
---
id: 007
title: <capability>
tier: 2
status: draft | ready | in-progress | shipped
owns: ["src/upload/**", "src/api/upload/**"]   # for the drift gate
---

## Problem
Who has it, how often, what they do today instead.

## Out of scope
The explicit list. Prevents scope creep from being reinterpreted as "obviously included".

## Assumptions about the system today
Each one VERIFIED against the code before planning, with the file that proves it.
- The uploader currently rejects nothing client-side (`src/upload/client.ts:40`) ✓

## Acceptance criteria
AC-001  WHEN a file over 10 MB is selected THE SYSTEM SHALL reject it and show
        the limit in the message.
AC-002  WHILE an upload is in flight THE SYSTEM SHALL disable the submit control.
AC-003  IF storage returns 5xx THE SYSTEM SHALL retry twice, then surface a
        retryable error.

## Non-functional
Latency budget, limits, quota, accessibility, i18n — only what is actually binding.

## Open questions
- [NEEDS CLARIFICATION: does the 10 MB limit apply per file or per batch?]
```

**Why EARS:** `WHEN/WHILE/IF ... THE SYSTEM SHALL ...` is a closed grammar. It is
greppable, it forces a trigger and an observable behaviour into every criterion,
and it makes "this criterion is untestable" visible at authoring time rather than
at review time.

---

### P3 — Traceability as an executable gate: the drift killer

**This is the highest-value item in the proposal.** Everything else is organization;
this is the mechanism that makes the organization survive.

**Problem.** Spec drift is invisible to every existing tool. Every practitioner
report names it as the reason SDD degrades over time.

**Mechanism.** Two scripts, both in the `verify` command and in CI.

**`scripts/trace-check.mjs`** — the spec↔test coupling:

```
for each AC-ID in docs/specs/**/spec.md (status: ready | in-progress | shipped):
    it must appear in at least one test name or test file
for each AC-ID referenced in tests:
    it must exist in some spec        ← the direction nobody checks; catches
                                        criteria silently deleted from the spec
fail listing both sets
```

Test names carry the ID:

```ts
it('AC-001: rejects a file over 10 MB and states the limit', () => { ... })
```

**`scripts/spec-freshness.mjs`** — the code↔spec coupling:

```
for each file changed in this PR:
    find specs whose `owns:` globs match it
    if such a spec exists and is `shipped` and is not itself changed in this PR:
        tier 3 → fail    "this PR changes behaviour owned by spec 007 without updating it"
        tier <3 → warn
```

**Why this resolves the source-of-truth argument.** The spec is not the source of
truth — the code is, and the test proves it. The spec is the *anchor*, and CI
enforces the rope between them. Prose that no test references is either promoted
to a test or deleted, which is exactly rung 3 of `record-learning` applied to
specifications. The instruction set cannot grow silently stale, because staleness
is now a failing check.

**Cost check.** `trace-check` is ~80 lines of regex over two globs. It runs in
under a second. This is not a heavyweight traceability matrix.

---

### P4 — The clarification gate: alignment before code

**Problem.** The expensive failure is not bad code; it is correct code for the
wrong requirement, discovered 400 lines in. Nearform's failure mode 1 cost three
days on a wrong baseline assumption.

**Mechanism.** Three gates, all mechanical.

1. **Mark, do not guess.** Every ambiguity resolved by inference gets
   `[NEEDS CLARIFICATION: <the specific question>]` in the spec. The instruction is
   inverted from the default: the agent is graded on *finding* ambiguity, not on
   producing a clean-looking document.
2. **No plan while markers are open.** `/plan` refuses to run — checked by a script,
   not asked for politely. `/specify` ends by presenting the open markers as one
   batched round of questions, **each with a recommended answer and its
   consequence**, matching the plugin's existing question style. Cap at 5; if there
   are more, the change is too big and should be split.
3. **Verify the premises.** For tier ≥ 2, every entry under *Assumptions about the
   system today* must be confirmed against the code with a file reference before
   planning. An unverified assumption is itself a `[NEEDS CLARIFICATION]`.

**Why it works.** It converts the most common source of rework into a question
asked at the cheapest possible moment, and it makes "the agent guessed" a
detectable state rather than an invisible one.

---

### P5 — Hooks: the deterministic enforcement layer (L3)

**Problem.** Everything above is still prose an agent can rationalize away under
context pressure. The plugin already knows this — it is principle 1. It just has
not applied it to the agent's own behaviour. `settings.json` deny-lists are
pattern matches on command strings and are trivially bypassed by rephrasing.

**Mechanism.** `organize-repository` gains **Stage J — Enforcement**, generating
`.claude/hooks/` and wiring it in `.claude/settings.json`:

| Event | Hook | Prevents |
| ----- | ---- | -------- |
| `SessionStart` | print active spec, branch, tier, open clarifications, and whether `verify` is currently green | starting work with no idea what the current change is — the main cross-session context loss |
| `UserPromptSubmit` | if the prompt is implementation-shaped and no spec is active at the required tier, inject a pointer to `/specify` | drifting into unspecced work |
| `PreToolUse(Edit\|Write)` | **tier guard** — refuse writes to tier-3 paths unless an approved `plan.md` exists for the active spec (exit 2 with the reason) | schema/auth/workflow edits with no plan, the class of change that is expensive to unwind |
| `PreToolUse(Bash)` | parse the real command: block commit/push on the production branch, `push --force`, `rm -rf`, reads of `.env*`, `gh pr merge` | the deny-list's blind spots |
| `PostToolUse(Edit\|Write)` | format + lint the touched file only | lint debt accumulating to the end of the task, where it competes with attention |
| `Stop` | **verification gate** — block the turn from ending if `verify` has not passed since the last edit, or `trace-check` fails, or work is uncommitted on a work branch after a "done" claim | the single most common bad outcome: reporting done on unverified work |

**Two honest constraints, both to be written into the generated files:**

- Hooks are Claude Code-specific. `AGENTS.md` stays vendor-neutral; hooks are an
  additional layer, never the only one.
- **Every hook check must also exist as a CI check.** Same rule the plugin already
  applies to branch protection: never rely solely on a layer a given environment
  might not have. The hook makes the feedback immediate; CI makes it real.

The `Stop` hook is what makes "I practically cannot do the wrong thing" literal
rather than aspirational. It is also the one that must be built carefully — it
needs a bounded retry and an explicit escape hatch, or a broken `verify` command
traps the session.

---

### P6 — Verification loops and the second opinion

**Problem.** The current reviewer subagent checks *conventions*. It cannot check
the thing that matters most — whether the change does what was agreed — because
nothing wrote down what was agreed. P2 fixes that; the reviewer should now use it.

**Mechanism.** Three additions to the generated skill set:

- **`verify-change`** (embedded loop, invoked at the end of `develop-feature` and by
  the `Stop` hook): run `verify` → `trace-check` → `spec-freshness` → fix → rerun,
  until green or until a failure needs a human decision. Explicit stop condition so
  it cannot loop forever.
- **`review-branch`** — upgrade of the reviewer subagent. Runs **fresh-context and
  read-only**, and is handed the spec. Its question is no longer "does this follow
  the conventions" but:

  > For each acceptance criterion, point at the code that satisfies it and the test
  > that proves it. Name any criterion you cannot trace. Name anything in the diff
  > that no criterion asked for.

  That second question catches scope creep, which is where unreviewed agent work
  usually goes wrong. Keep the existing instruction not to invent findings — a
  reviewer that always finds three things trains people to ignore it.
- **`challenge-request`** — the pushback protocol, P7.

**Principle to encode explicitly:** the agent that wrote the code does not grade
it. The review runs in a subagent with fresh context, read-only tools, and the
constitution + spec in hand.

---

### P7 — The disagreement protocol: "judge my actions" made concrete

**Problem.** "Be critical" and "push back when appropriate" produce nothing —
they are not actionable at a decision point. The agent needs a trigger list and a
script.

**Mechanism.** A section in `AGENTS.md` and a step in `develop-feature`.

**Push back *before* complying when any of these is true:**

1. The request contradicts an article of the constitution.
2. The request contradicts a *deliberate decision* recorded in `AGENTS.md`.
3. The request changes a business rule without a spec.
4. The request's premise appears false — the code does not do what the request
   assumes. (State the file that proves it.)
5. There is a materially cheaper path to the same stated outcome.
6. The request exceeds the active spec's scope, or contradicts its *Out of scope*.
7. The change is tier 3 and no rollback exists.

**The script — three sentences, then obey:**

```
1. The conflict, in one sentence, naming what it conflicts with.
2. The recommended alternative and what it costs.
3. "Confirm and I'll do it your way."

On confirmation: do it, in full, and record the exception in the spec's
decision log (or the constitution's amendment table if it is an article).
```

**Why the third line is mandatory.** Without it, "the agent judges my actions"
becomes an agent that argues. The plugin's existing stance is already right —
*raise it, do not silently comply* — and the missing half is *and then comply once
the human has decided*. Recording the exception is what keeps this healthy: the
disagreement becomes a durable artifact rather than a repeated argument, and the
next agent reads the decision instead of relitigating it.

---

### P8 — Restructure the plugin

The engine ships in the plugin; the **bindings** are generated per repository.

```
skills/
  organize-repository/   L1 + new stages I (constitution) and J (hooks)
  specify/               author or refine a spec; owns the clarification gate
  plan/                  spec → plan.md + tasks.md; owns the constitution gate
  implement/             tasks → code, one task at a time, verify per task
  record-learning/       unchanged
  evolve-architect/      unchanged
agents/
  auditor.md             unchanged
  spec-reviewer.md       fresh-context, read-only, holds spec + constitution
commands/
  /audit  /organize  /specify  /plan  /implement  /verify-change
```

**The split, and why it matters:** `specify` / `plan` / `implement` are generic and
live in the plugin, so they are available in any repository the moment the plugin
is installed, and they improve for every repo on `/plugin marketplace update`.
`organize-repository` generates only the repo-specific bindings — the constitution,
the tier triggers, `owns:` globs, the trace-check script, the hooks — into
`.architect.json`. The generic skills read that file.

The alternative (copying a large spec engine into every repo) means every
improvement requires re-running the setup in every project, and the copies drift.
This is the same argument the plugin already makes for rung 3 vs rung 2.

---

### P9 — Audit the new layers

Two axes added to the rubric, scored the same 0–3 way:

**Axis 10 — Specification and traceability**
- Is the project's intent written anywhere, or does it live in one person's head?
- Do changes of tier ≥ 2 have a spec? Sample the last 10 merged PRs.
- Are acceptance criteria traceable to tests, and is the link enforced?
- **Staleness measurement:** for each `shipped` spec, compare its last commit date
  against the last commit to the paths it claims. Report the count of specs whose
  code has moved without them. This number *is* the drift, quantified.

**Axis 11 — Agent enforcement**
- Does the harness *stop* a wrong action, or only advise against it?
- Are hooks present, and does each one have a CI counterpart?
- Is there a verification gate before a turn can end?
- Are permissions calibrated by consequence, or copied from a template?

Score 3 on either axis only when the mechanism is executable.

---

### P10 — Supporting pieces

**`.architect.json` becomes the harness config,** read by hooks, scripts and the
generic skills — not just a record of what was done:

```jsonc
{
  "architectVersion": "0.6.0",
  "specs": { "dir": "docs/specs", "archive": "docs/specs/archive" },
  "verify": "npm run verify",
  "productionBranch": "main",
  "tiers": {
    "3": { "paths": ["prisma/schema.prisma", "migrations/**", "src/auth/**",
                     ".github/workflows/**"], "diff": { "deletesData": true } },
    "2": { "paths": ["src/**"], "minFilesChanged": 3 }
  },
  "decisions": { "branchingModel": "trunk-with-preview", "versioning": "changesets" },
  "stagesApplied": ["A", "B", "C", "D", "I", "J"]
}
```

**Archive on merge.** A `shipped` spec moves to `docs/specs/archive/` and its
durable part folds into a living `docs/product.md`. Without this, `docs/specs/`
becomes forty stale documents that the next agent reads as current truth — worse
than having none, and the most likely way this whole proposal fails in year two.

**Spike mode.** A tier ≥ 2 spec may be preceded by a timeboxed spike on a
`spike/*` branch. The output is the *Assumptions* section of the spec; the code is
discarded. Labelled explicitly, so no agent tries to productionize it. This is the
direct fix for "three days building on a wrong baseline".

**Definition of Ready / Done** in the PR template, as checkboxes that mirror the
CI checks rather than duplicating prose.

**Harness evals.** A handful of scenario fixtures asserting that the gates fire:
edit `schema.prisma` with no plan → blocked; spec with an open clarification →
`/plan` refuses; AC with no test → `trace-check` fails. Without these, the harness
is itself unverified — and the plugin's own principle 2 says prove the dangerous
thing.

---

## 4. Suggested sequencing

Ordered by leverage per unit of work; each stage is independently useful.

| # | Stage | Why here |
| - | ----- | -------- |
| 1 | **P1 constitution** + **P7 disagreement protocol** | Pure prose, no infrastructure, immediately changes agent behaviour. Nothing else can be judged without it. |
| 2 | **P2 spec/plan/tasks + tiering** and the `specify` / `plan` / `implement` skills | The loop itself. Tiering is what keeps it from being abandoned. |
| 3 | **P3 trace-check + spec-freshness** | The drift killer. Do not ship P2 without it for long, or the specs rot. |
| 4 | **P5 hooks** | Needs P2's artifacts to guard. Start with `SessionStart` and `PreToolUse(Bash)`; add `Stop` last and carefully. |
| 5 | **P6 verification loops + spec-reviewer** | Compounds with P3. |
| 6 | **P9 audit axes 10–11**, **P10 archive/spike/evals** | Closes the loop: the plugin can now diagnose the layers it installs. |

`architect` should adopt every stage on itself as it ships it. A plugin that
prescribes a constitution and has none is not credible, and dogfooding is the only
honest test of whether the ceremony is worth its cost.

---

## 5. What this buys, against the stated goal

| Goal | Mechanism |
| ---- | --------- |
| "practically cannot do things wrong" | P5 hooks (blocked, not advised) + P3 (drift cannot pass CI) + P2 tier 3 gate |
| "always guided to the best path" | P2 tiering picks the right ceremony automatically; P8 slash commands make the next step obvious |
| "AI aligned with my objective" | P1 constitution is the written objective; P4 forbids silent guessing |
| "judges my actions, offers alternatives" | P7 trigger list + three-line script + recorded exception |
| "healthy workflow, few setbacks" | P4 moves the expensive discovery to the cheapest moment; P2 tier 0/1 keeps small work fast; P7 ends with compliance, not argument |
| "documentation-oriented, AI-compatible" | Specs are the documentation, and P3 is what stops them becoming fiction |
