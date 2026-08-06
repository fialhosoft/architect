---
name: plan-implementation
description: Turn an agreed spec into HOW — approach, files touched, contracts, risks, rollback — checked against the project's constitution, and broken into ordered atomic tasks each mapped to an acceptance criterion. Use after write-spec, or when the user says "plan this", "how would you build it", "break this down", "what's the approach" before implementing something non-trivial.
---

# Plan the implementation

The spec says what. This says how, and proves the how is allowed.

Two things happen here that happen nowhere else: the change is checked against the
project's own non-negotiables, and the work is cut into pieces small enough that
each one can be verified before the next begins. Skipping to implementation means
neither ever happens.

## 0. Refuse to start if the spec is not ready

```bash
grep -n "NEEDS CLARIFICATION" docs/specs/<NNN>-*/spec.md
```

**Any match: stop.** Report the open questions and hand back to `write-spec`.
Planning around an open question means picking an answer without telling anyone —
which is exactly the failure the marker exists to prevent.

Also refuse when `status:` is not `ready`, and when the spec has no acceptance
criteria at all.

Read `.architect.json` and `docs/constitution.md` before continuing.

## 1. The constitution gate

For each article, one line: how this plan complies, or why it cannot.

```markdown
## Constitution gate
| Article | Verdict | Note |
| 1. No unauthenticated writes | ✅ | endpoint sits behind the existing session guard |
| 3. Simplicity — no new layer   | ⚠️ exception | see below |
```

**An exception is a decision, not a note.** It requires:

```markdown
### Exception log
**Article 3 — new abstraction layer.**
Adding `src/upload/queue.ts` between the handler and storage.
- Why the simple version does not work: retries must survive a cold start; doing
  it in the handler loses the job on redeploy.
- What was considered instead: the provider's own retry — rejected, it retries
  the whole upload rather than the failed part.
- Cost of the exception: one more module to keep tested; no new dependency.
```

If the exception cannot be argued that concretely, it is not an exception. It is
the plan being wrong. Take the article seriously and find another approach.

**Do not silently pass the gate on an article you did not check.** A gate that
always shows green is not a gate — this is the same rule the plugin applies to CI
checks, and it applies to a checklist an agent fills in about itself even harder.

Prove the table is complete rather than trusting your own count of the articles:

```bash
node scripts/constitution-check.mjs docs/specs/<this-spec>
```

It cannot check whether a verdict is *right* — that is what `spec-reviewer` and
the human are for — only that no article was silently skipped. A missing row is
not a formatting slip; it means that article was never actually considered.

## 2. Write the plan

Copy `templates/plan.md`. What earns its place:

- **Approach** — a few sentences, and the alternative you rejected with the reason.
  The rejected option is the useful part; without it the next agent re-proposes it.
- **Files** — what gets created, modified, deleted, with one line each on why.
  Written before the work, so the diff can be checked against an intention.
- **Data model / contract changes** — the exact shape, and whether it is additive.
- **Risks** — what could go wrong at runtime, not what could go wrong while coding.
- **Rollback** — required for tier 3, and it must be real. "Revert the commit" is
  not a rollback when a migration ran. Say what happens to data written under the
  new behaviour.

Keep it to a page. The plan is read once by a human deciding whether to approve
and once by an agent implementing it. Both are looking for the decisions, not
prose.

## 3. Cut the tasks

Copy `templates/tasks.md`. Each task is one commit's worth of work and carries
three things:

```markdown
- [ ] **T3** Reject oversize files in the handler — `AC-001`
      Verify: `npm test -- upload.handler`
```

The id, the acceptance criteria it advances, and **the command that proves it is
done**. A task with no verification command is a task whose completion is an
opinion.

Ordering rules:

- **Tests first where the behaviour is decidable.** Write the failing test for
  `AC-001`, then make it pass. This is the loop that keeps each increment small
  enough to review, and it is the only reliable way to stop an agent from
  grading its own work.
- Contracts and schema before the code that depends on them.
- Anything reversible before anything that is not.
- The last task of every change: **archive the spec** — move it to the archive
  directory and fold what is still true into the product documentation. Left to
  discipline, this never happens, and the specs directory becomes a graveyard the
  next agent reads as current truth.

Mark tasks that can run in parallel, and mark the ones that need the human.

**Every acceptance criterion must be covered by at least one task.** Check this
explicitly before finishing — an uncovered criterion is either forgotten work or
a criterion nobody actually wants.

## 4. Approval

| Tier | Before implementing |
|------|--------------------|
| 1–2 | show the plan, proceed unless the human objects |
| **3** | **stop and get explicit approval.** Do not begin. |

Tier 3 is where an unreviewed plan is expensive to unwind — schema, auth, money,
published contracts, workflows. Present the constitution gate, the exception log
and the rollback, then wait.

Commit the plan with the spec: `docs: plan for spec 007`.

Then hand off to `implement-spec`.
