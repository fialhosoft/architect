---
name: fix-bug
description: Investigate and fix bugs in {{PROJECT_NAME}}, with a mandatory regression test. Use when the request is "it's not working", "there's an error", "fix", "the deploy failed", "the tests broke", or any report of wrong behaviour.
---

<!-- TEMPLATE — adapt paths, commands, and especially the "known weak points"
     section, which should be filled from this repo's actual incident history
     (`git log --grep=fix`). That section is what makes this skill worth more
     than generic debugging advice. -->

# Fix a bug

## The rule that is never waived

**Reproduce with a failing test first, then fix.**

A fix without a test that fails without it is a guess. You cannot prove you
fixed the reported problem, and nothing stops it returning. If the bug seems
untestable, that is usually a sign the logic needs extracting into a testable
module — do that first.

## 1. Reproduce before diagnosing

Get the exact symptom: what was done, what happened, what was expected. Vague
reports ("it's slow", "it broke") need narrowing before any code is read.

For a production or CI failure, read the actual logs before forming a theory:

```bash
gh run list --limit 5
gh run view <id> --log-failed
```

Read the error message completely. Most time lost on bugs is lost by acting on
the first plausible theory instead of the one the message states.

## 2. Write the failing test

Put it where the behaviour belongs — see the `testing` skill. Run it and
**confirm it fails for the right reason**. A test that passes before the fix is
testing something else.

Reference the issue or PR number in the test name. Future readers need to know
why an odd-looking case is being asserted.

## 3. Find the cause, not the symptom

Ask why until you reach something structural. "The value was undefined" is a
symptom; "this value is read at module load, before the environment is
configured" is a cause.

Fix the cause. If the symptom appears in three places, fixing three places means
you have not found it yet.

## 4. Fix, verify, and check the neighbourhood

```bash
{{VERIFY_COMMAND}}
```

Then ask whether the same mistake exists elsewhere. A bug found in one endpoint
is often a pattern repeated across several — search for it.

## 5. Consider whether it should become a check

If a machine could have caught this, the fix is incomplete. See the
`record-learning` skill: a CI check that makes the bug impossible is worth more
than a fix plus a note asking people to be careful.

## 6. Version note and pull request

`patch`, described from the user's perspective: what was broken, not what you
edited internally.

Follow the `open-pull-request` skill.

## Known weak points of this repository

<!-- Fill from real history. Each entry: symptom → cause → where to look. This
     turns hours of rediscovery into minutes. -->

| Symptom | Usual cause | Where to look |
| ------- | ----------- | ------------- |
| {{}} | {{}} | {{}} |
