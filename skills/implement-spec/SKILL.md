---
name: implement-spec
description: Execute an approved plan one task at a time, verifying each before starting the next, recording decisions as they are made, and proving every acceptance criterion with a test that names its id. Use after plan-implementation, or when the user says "implement it", "go ahead", "build it", "start coding" and a spec and plan already exist.
---

# Implement against the spec

The plan is agreed. The job now is to not drift from it — and to leave behind the
evidence that you did not.

## 0. Preconditions

```bash
git branch --show-current      # must not be the production branch
```

On the production branch: **stop and say so.** Branch first, named for the spec:
`feat/007-upload-limits`.

Confirm the plan exists and, for tier 3, that it was approved. Implementing an
unapproved tier-3 plan is the failure this whole loop exists to prevent.

## 1. One task at a time

For each task in `tasks.md`, in order:

```
1. write the failing test naming the ac id   →  it('AC-001: rejects files over 10 MB', ...)
2. run it, confirm it fails for the right reason
3. write the smallest code that passes it
4. run the task's own verify command
5. tick the box in tasks.md
```

Do not batch. The reason is not tidiness: an agent that writes six tasks' worth of
code before running anything ends up debugging six interacting changes at once,
and the context needed to do that is exactly the context that has already been
spent writing them.

**Step 2 is the one that gets skipped and matters most.** A test that passes
before the implementation exists is testing nothing. Confirm the failure message
is the one you expect — not an import error, not a typo in the fixture.

### The ac id in the test name is load-bearing

```ts
it('AC-001: rejects a file over 10 MB and states the limit', () => { ... })
```

`trace-check` reads it. A criterion with no test naming it fails the PR, and a
test naming an id that no longer exists in any spec also fails the PR. That second
direction is what catches a criterion quietly dropped mid-implementation.

If you find yourself wanting to drop a criterion: that is a spec change. Go edit
the spec, say why, and let the human see it. Do not just stop implementing it.

## 2. Record decisions as you make them

Append to `notes.md` whenever you decide something the plan did not specify:

```markdown
## T4 — retry backoff
Plan said "retry twice". Used 200 ms / 1 s rather than immediate: the provider
returns 503 on burst and an immediate retry reproduces it. Not in the spec
because nobody knew the provider did this.
```

Two reasons this is not busywork. It is the answer to "why is this like that"
six months from now, when the code shows the what and nothing shows the why. And
it is what survives a context compaction in a long session — when the conversation
is summarized away, `notes.md` is still on disk.

## 3. When reality contradicts the plan

It will. The rule is **stop and say so, do not improvise past it**:

| What happened | Do |
|---------------|-----|
| A task is impossible as written | Say why, propose the alternative, wait |
| The change needs a tier-3 path the plan did not list | **Stop.** The tier was wrong; re-plan |
| A new acceptance criterion is needed | Add it to the spec with a new id, tell the human, then implement |
| Something unrelated is broken | Note it, do not fix it here — it has no spec and no test |

That last row is the discipline that keeps a diff reviewable. An unrelated fix
smuggled into a feature branch is invisible to review and untraceable in the
history. Offer to do it next, on its own.

## 4. Verify before claiming anything

```bash
<verify from .architect.json>       # lint, types, tests, build — what CI runs
node scripts/trace-check.mjs        # every ac proven, no orphan ids
node scripts/spec-freshness.mjs     # owned code not changed behind a spec's back
node scripts/test-integrity.mjs     # no existing test deleted, skipped or weakened
```

Never reach green by changing a test you did not mean to change. If an existing
test breaks, either your code is wrong or the spec changed what that test
asserts; only in the second case edit it, and record why for the PR body's
"Test changes" section (CI fails without it).

**Do not report the task as done before these pass.** Reporting completion on
unverified work is the single worst outcome available here — worse than not
finishing, because it transfers a false belief to the human, who then builds on
it.

If a check fails and you cannot fix it, say exactly that, with the output.

## 5. Review with fresh eyes

Run the `spec-reviewer` subagent before opening the PR. It is read-only, starts
with no memory of the decisions you made, and holds the spec:

> For each acceptance criterion, point at the code that satisfies it and the test
> that proves it. Name any you cannot trace. Name anything in the diff that no
> criterion asked for.

The second question catches scope creep, which is where unreviewed agent work
usually goes wrong.

**The agent that wrote the code does not grade it.** Your own reading of your own
diff shares every assumption that produced it.

**Append the subagent's findings to `notes.md` under a `## Review` heading.**
For tier ≥ 2, this is not optional bookkeeping: `guard-pr` reads the branch name
for the spec id (this is why the branch is `<type>/<id>-<slug>` — step 0 again)
and refuses `gh pr create` until that heading exists with no unresolved `❌` in
it. Mark a finding resolved by fixing it, or by replacing the `❌` with a line
saying why it will not be fixed and who accepted that.

## 5b. Use it, with someone else's eyes

The spec-reviewer reads the diff. Nobody has yet **used** the change. Run the
`architect:verifier` subagent with the spec directory: in a fresh context it
starts the application, does what each criterion describes through the
interface a user has, tries one edge per criterion, reads the console and
saves a screenshot per item. It appends `## Verification` to `notes.md`.

For tier ≥ 2 `guard-pr` refuses `gh pr create` until that section exists with
no `❌`. A `❌` is a bug: fix it (with a failing test first, like any bug),
then run the verifier again and replace the section.

Its last line names the flows worth an end-to-end test. Write those tests now,
each carrying its criterion id, so what was checked by hand once is checked on
every later change.

## 6. Ship

Follow the repo's `open-pull-request` skill. The PR body must carry:

- `Spec: docs/specs/007-upload-limits` — for the human reviewer and the history.
  The freshness gate does not read it; it matches the diff against each spec's
  `owns:` globs, so a missing trailer weakens review, not enforcement.
- the acceptance criteria, each with the test that proves it
- the verifier's table, under "Verification"
- under "Test changes", why any existing test was deleted, skipped or weakened
- the exception log from the plan, if there is one, so it is visible at review
- what was deliberately left out

Then archive the spec, as the last task says. `status: shipped`, move to the
archive directory, fold what is still true into the product documentation.
