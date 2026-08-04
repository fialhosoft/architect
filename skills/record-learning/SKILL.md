---
name: record-learning
description: Turn something that just went wrong — or a non-obvious discovery — into a durable safeguard at the right level, from a note up to an automated CI check. Use after fixing a production incident, after debugging something that cost real time, when the user says "remember this", "make sure this never happens again", "document this", or when you notice an agent (including yourself) making the same mistake twice.
---

# Record a learning

Most "lessons learned" end up as a paragraph nobody reads. The value is not in
writing it down — it is in **placing it at the level where it will actually
prevent the next occurrence**, and in removing it from the places where it is
just noise.

## Let the repo tell you what to record

You do not have to rely on someone remembering that this went wrong before. If
the repository has the event ledger installed:

```bash
node scripts/repeat-failures.mjs
```

Anything appearing three or more times has a mechanism, whether or not anyone
named it. Start there rather than from memory — the failures people report are
the ones that were annoying, which is not the same set as the ones that are
frequent.

When you fix one, the ledger is also how you find out whether the fix worked:
the count stops growing.

## First, state the failure precisely

Before choosing where it goes, write one sentence with all four parts. If you
cannot, you do not yet understand it well enough to encode it.

> **When** \<condition\>, **X happens**, because \<mechanism\>, and it costs \<consequence\>.

Example:
> When an environment variable is marked `sensitive` on Vercel, `vercel pull`
> writes the literal string `[SENSITIVE]` instead of the value, because sensitive
> variables cannot be read back — so the build bakes that string into the bundle
> and the feature dies silently in production.

Vague inputs produce useless safeguards. "Be careful with env vars" prevents
nothing.

## Then climb the ladder

Go to the **highest rung that applies**. Each rung is strictly stronger than the
one below, and reaching a higher rung means the lower ones become redundant.

### Rung 1 — Context

*It happened once, it is unlikely to recur, but knowing it saves time later.*

Goes in memory or in a short note. Historical facts, one-off environment quirks,
"we tried X and it did not work because Y".

Do not put this in a skill. A skill full of trivia costs context on every run and
buries the steps that matter.

### Rung 2 — Procedure

*An agent following the current instructions would hit this again.*

Becomes a step in the relevant project skill, or a rule in `AGENTS.md` — **with
the mechanism attached**. Not "check the env var type", but "check the env var
type, because a `sensitive` variable is read back as `[SENSITIVE]` and gets baked
into the bundle".

The reason is the load-bearing part. A rule without one gets rationalized away by
the first agent in a hurry.

Placement: `AGENTS.md` for a standing constraint that applies to all work; a
skill step for something tied to a specific workflow.

### Rung 3 — Automated check

*A machine can detect this condition.*

**This is the rung to aim for.** Write the check, wire it into CI or a hook, and
make its failure message explain the fix.

Ask directly: *what would have caught this automatically?* Usually the answer
exists and is small — a script comparing two things, an assertion after a deploy,
a lint rule, a schema validation.

```
"the preview might use the production database"
  → an endpoint reporting the connected database
  + a post-deploy assertion that it matches the one this job created
  → the PR fails. The rule is now impossible to violate.
```

When you reach rung 3, **go back and delete the rung 2 prose it replaces.** Leave
only a one-line pointer to the check. This is what stops the instruction set from
growing without bound: automated rules leave the text, and the text stays short
enough to be read.

If the check is expensive or slow, it may still belong in a scheduled job rather
than the PR path — but prefer the PR path, where the feedback reaches the person
who caused it.

### Rung 4 — Structural

*Every repository of this kind has this failure mode.*

Belongs upstream in the `architect` plugin, so future repositories are born with
the safeguard. Use the `evolve-architect` skill.

Test for rung 4: would you want this in a brand-new project on day one, before
the mistake has ever been made? If yes, it is structural. If it is specific to
this codebase's shape, it stops at rung 3.

## Placement checklist

Before finishing:

- [ ] The failure is stated with condition, symptom, mechanism and cost.
- [ ] It is recorded at the **highest** applicable rung, not the easiest one.
- [ ] Any prose superseded by a new automated check has been deleted.
- [ ] The safeguard has been **verified to work** — the check fails on the bad
      input, the skill step runs, the command exists.
- [ ] If it is a bug, there is a regression test that fails without the fix.
- [ ] It is written where it will be *read at the right time*: a deploy pitfall
      belongs in the deploy skill, not in a general document.

## Anti-patterns

- **Everything at rung 2.** The instruction set grows until nobody reads it and
  the important rules are invisible. If it can be checked, check it.
- **Rung 3 without deleting rung 2.** Duplicate rules drift; the prose version
  eventually contradicts the check.
- **Recording the symptom instead of the mechanism.** "The notifications broke"
  teaches nothing. "Variables marked sensitive cannot be read back" is reusable.
- **Blaming the agent.** "Claude should be more careful" is not a safeguard. The
  question is always what structure would have made the mistake impossible.
- **Recording what the code already says.** If reading the function answers it,
  it does not need a note.
