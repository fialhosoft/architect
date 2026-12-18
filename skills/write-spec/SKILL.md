---
name: write-spec
description: Agree on WHAT a change must do before any code is written — user stories, testable acceptance criteria with stable ids, explicit out-of-scope, and every ambiguity surfaced as a question instead of a guess. Use when the user says "I want to add", "we need a feature", "let's build", "spec this out", "write a spec", before starting anything non-trivial, or when a request is bigger than one obvious edit.
---

# Write a spec

The expensive failure in AI-assisted work is not bad code. It is correct code for
the wrong requirement, discovered four hundred lines in. This skill exists to move
that discovery to the cheapest possible moment.

Your output is an agreement, not a document. If nothing here changes what gets
built, you have written spec theater.

## 0. Read the harness

```bash
cat .architect.json          # tiers, specs dir, verify command, production branch
cat docs/constitution.md     # what this project is for, and its articles
```

No `.architect.json`? This repo has not been set up. Use these defaults —
specs in `docs/specs/`, tier 3 = schema, auth, money path, workflows — and say
once, at the end, that `/organize` would install the gates that make this stick.
Do not stop to set it up now; the user asked for a spec.

## 1. Decide the tier before writing anything

The tier decides how much of this skill applies. Get it from `.architect.json`
`tiers`, evaluated against the paths the change will plausibly touch.

| Tier | This skill produces |
|------|--------------------|
| **0** trivial — typo, copy, dep bump, one file, no behaviour change | **nothing.** Say "this is tier 0, doing it directly" and go do it |
| **1** small — one behaviour change, no tier-3 path | a short spec inline in the conversation; the ac ids go in the test names and the PR body |
| **2** standard | `spec.md` |
| **3** high-risk — tier-3 paths or diff shape | `spec.md`, and the plan that follows needs explicit human approval |

**Tier 0 and 1 are the common case.** Writing a full spec for a copy change is
how this practice gets abandoned. Raise the tier when unsure; never lower it.

State the tier and the trigger that produced it in one line before continuing.

## 2. Understand before specifying

A spec written on a wrong assumption about the current system is worse than no
spec: it is confidently wrong, and everything downstream inherits it.

For tier ≥ 2, write the **Assumptions about the system today** section by reading
the code, and cite the file and line that proves each one:

```markdown
- Uploads are not size-checked client-side (`src/upload/client.ts:40`) ✓
- Storage errors surface as a generic toast (`src/upload/ui.tsx:88`) ✓
```

An assumption you could not verify is not an assumption. It is a
`[NEEDS CLARIFICATION]`.

**When the premise of the request itself looks false** — the code already does
this, or does something incompatible — stop and say so, naming the file. Do not
write a spec for work that does not need doing.

### When you do not know enough to specify

If the shape of the solution depends on something nobody can answer from a desk —
how an API actually behaves, whether an approach performs — propose a **spike**
instead: timeboxed, on a `spike/*` branch, code discarded, output is one paragraph
in this spec's assumptions. Say plainly that the code will be thrown away, or
someone will try to ship it.

## 3. Write it

Copy `templates/spec.md`. Fill the sections that change a later decision and
delete the ones that do not.

### Allocating the number

Do **not** just look at the specs directory and add one. Another agent — in
another worktree, on another branch — may have taken the next number without
having merged yet, and two specs sharing an id makes `trace-check` unable to say
which one an `AC-` belongs to.

Take the highest id ever created on **any** branch, plus the working tree:

```bash
{ git log --all --diff-filter=A --name-only --format= -- docs/specs/ ;
  ls -d docs/specs/*/ 2>/dev/null ; } \
| grep -oE '[0-9]{3}' | sort -n | tail -1
```

Then commit the spec directory as soon as it exists, before writing the body.
The residual race — two agents allocating in the same minute — closes only by
one of them landing first.

`{{specs.dir}}/008-upload-limits/spec.md`.

### Acceptance criteria — EARS, with stable ids

Every criterion follows one of four patterns. The grammar is closed on purpose:
it forces a trigger and an observable behaviour into every line, which is what
makes "this is not testable" visible now instead of at review.

```
AC-001  WHEN <trigger> THE SYSTEM SHALL <observable behaviour>
AC-002  WHILE <state> THE SYSTEM SHALL <observable behaviour>
AC-003  IF <condition> THEN THE SYSTEM SHALL <observable behaviour>
AC-004  WHERE <feature is present> THE SYSTEM SHALL <observable behaviour>
```

Real example:

```
AC-001  WHEN a file larger than 10 MB is selected THE SYSTEM SHALL reject it and
        show the limit in the message.
AC-002  WHILE an upload is in flight THE SYSTEM SHALL disable the submit control.
AC-003  IF object storage returns 5xx THE SYSTEM SHALL retry twice, then surface
        a retryable error.
```

Rules that matter:

- **Ids are permanent.** `AC-003` means the same thing for the life of the repo.
  When a criterion is dropped, delete the id — do not renumber the others, and do
  not reuse the number. The ids are what the tests reference.
- **Ids are global, not per spec.** A new spec continues from the highest id in
  any spec, live or archived (`grep -rhoE '^\s*AC-[0-9]+' docs/specs | sort -V | tail -1`).
  Two live specs that both start at `AC-001` make `trace-check` refuse to run,
  because a test named `AC-001` could be proving either one.
- **Observable from outside.** "THE SYSTEM SHALL validate correctly" is not a
  criterion; nobody can write the test. Name what the caller sees.
- **One behaviour per id.** An `and` in the behaviour clause is usually two
  criteria, and it will be half-implemented.
- **Include the failure paths.** Agents implement the happy path from a story and
  invent the error handling. If the error handling matters, it is a criterion.

### Out of scope is not optional

The section that prevents scope creep from being reinterpreted later as "obviously
included". List what a reasonable reader might assume is in and is not.

## 4. The clarification gate

**Mark every ambiguity you resolved by inference:**

```markdown
- [NEEDS CLARIFICATION: does the 10 MB limit apply per file or per batch?]
```

You are doing this right when you find ambiguity, not when you produce a clean
document. A spec with no open questions on a genuinely new capability usually
means the guessing happened silently.

Then, in **one batched round**, ask them — with a recommended answer and its
consequence for each, so the human can approve rather than compose:

> **Per file or per batch?** Recommend per file — matches what the storage
> provider bills and is what users assume from other tools. Per batch means a
> user with ten 2 MB files hits a limit they cannot see.

Cap it at five. More than five open questions means the change is too big to
specify as one unit — propose splitting it, that is the finding.

**No plan may be produced while a marker is open.** This is checked, not
requested: `plan-implementation` greps for `[NEEDS CLARIFICATION` and refuses.

## 5. Close

- Set `status: ready` in the frontmatter only when no markers remain.
- Fill `owns:` with **narrow** globs for the paths this change will live in. The
  freshness gate uses them; a spec claiming `src/**` fires on every future PR and
  gets disabled.
- Show the acceptance criteria back and ask for confirmation. This is the
  cheapest review in the whole cycle.
- Commit the spec on its own, before any implementation:
  `docs: spec 007 — upload size limits`.

Then hand off to `plan-implementation`. Do not start coding from the spec
directly: the plan is where the constitution gate runs, and skipping it is how
tier-3 changes get made without anyone deciding to make them.
