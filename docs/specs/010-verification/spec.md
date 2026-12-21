---
id: 010
title: Verification an agent cannot talk its way past
tier: 3
status: in-progress
owns:
  - skills/organize-repository/templates/scripts/fail-to-pass.mjs
  - skills/organize-repository/templates/scripts/test-integrity.mjs
  - agents/verifier.md
---

# 010 · Verification an agent cannot talk its way past

## Why

The repositories this plugin organizes ship code nobody reads line by line. The
harness already asks for a failing test first, a regression test per bug, and a
screenshot after a UI change. Every one of those is either an instruction or a
check the implementing agent satisfies by itself:

- "the regression test fails without the fix" is a sentence; nothing runs it;
- nothing notices a test that was deleted, skipped or had its assertion removed
  to turn CI green, which is the most reported way coding agents cheat a gate;
- the screenshot proves the agent looked, and the agent that wrote the screen
  is the one judging it; agents grading their own output overrate it;
- what the agent checked on screen is gone after the session: it never becomes
  a test that runs again.

## Acceptance criteria

```
AC-101  WHEN a pull request is a bug fix (title starting with "fix" or branch
        starting with "fix/") THE SYSTEM SHALL fail the fail-to-pass gate unless
        at least one test file the PR adds or changes fails against the base
        branch's source and passes against the PR's source.
AC-102  WHEN a bug-fix pull request changes source but no test file THE SYSTEM
        SHALL fail the fail-to-pass gate and say a regression test is missing.
AC-103  WHEN a pull request that is not a bug fix adds tests that already pass
        against the base source THE SYSTEM SHALL warn and name them, without
        failing.
AC-104  IF the working tree has uncommitted changes THE SYSTEM SHALL refuse to
        run fail-to-pass (exit 2), because it swaps source files in place.
AC-105  WHEN fail-to-pass finishes, in any outcome, THE SYSTEM SHALL leave the
        working tree exactly as it found it.
AC-106  WHEN a pull request deletes a test file, lowers a file's test count,
        adds a skip/only/disable marker, or removes more assertions than it adds
        in a test file THE SYSTEM SHALL fail the test-integrity gate, naming the
        file and the finding.
AC-107  WHERE the pull request body has a "Test changes" section with real text
        THE SYSTEM SHALL report test-integrity findings as warnings and pass.
AC-108  WHEN gh pr create runs on a tier-2+ spec branch whose notes.md has no
        "## Verification" section, or one with an unresolved ❌, THE SYSTEM
        SHALL refuse it and point at the verifier agent.
AC-109  THE SYSTEM SHALL ship a verifier agent that, in a fresh context and
        without editing code, runs the application and checks each acceptance
        criterion (or the bug report) as a user would, with evidence per item.
```

AC-101..AC-108 are gate behaviour and are proven by `evals/run.mjs` cases that
name the id. AC-109 is an agent definition; `verify-templates.mjs` proves it is
discoverable, and its contract is checked by reading it.

## Also in this change (documentation, no gate)

- `references/testing.md`: fail-to-pass, test integrity, the independent
  verifier, turning the on-screen check into an end-to-end test named with the
  criterion id, and mutation testing on changed lines as a signal (not a gate).
- A bug issue form whose steps become the failing test.
- `AGENTS.md`, PR template, `fix-bug`, `develop-feature`, `open-pull-request`,
  `implement-spec`, `spec-reviewer`, audit rubric, upgrade table, changelog.

## Out of scope

- Mutation testing as a blocking gate: too slow and too ecosystem-specific to
  ship as one script. Documented as a signal.
- Automatic rollback when a production smoke test fails: deploy targets differ
  per repo; `cicd.md` already requires the rollback command to be documented.
- Hashing or write-locking test files: the integrity scan plus a required
  human-readable justification covers the same cheat without blocking the
  legitimate test edits that refactors need.
- Pixel-diff visual regression suites (unchanged advice in `testing.md`).

## Decisions taken without asking

- **Bug fix detection** by PR title prefix `fix` or branch prefix `fix/`, the
  conventions this harness already generates. A fix labelled otherwise skips the
  hard requirement; the integrity gate and the verifier still apply.
- **Whole suite as the fallback runner.** With `commands.testFiles` (a command
  with a `{files}` placeholder) the gate reports per file; without it, it runs
  `commands.test` once against the swapped source, which works in any ecosystem.
- **The verifier is enforced only on tier-2+ spec branches**, through the same
  `notes.md` mechanism the spec-reviewer already uses. Tier 0/1 changes keep the
  screenshot gate.
