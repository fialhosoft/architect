# Testing baseline

## The two rules worth enforcing

1. **New or changed behaviour ships with a test.**
2. **A fixed bug ships with a test that fails without the fix.**

Rule 2 is the one that compounds. Without it the same regression returns every
few months and nobody can explain why. Put both in `AGENTS.md`, in the PR
template, and in the reviewer agent — three places, because this is the rule
agents skip most often when they are close to done.

Coverage percentage is not one of the rules. A number can be satisfied by tests
that assert nothing. Enforce that *behaviour* is covered; use coverage as a
signal for finding gaps, not as a gate — unless the repo already has a threshold
that people respect, in which case keep it.

## One command

There must be a single command that runs exactly what CI runs:

```json
"verify": "npm run lint && npm run typecheck && npm test && npm run build"
```

This is disproportionately valuable. It removes the entire class of "passes
locally, fails in CI", it gives the agent an unambiguous definition of done, and
it makes the PR checklist honest. If the repo has no such command, adding it is
usually the highest value-per-minute change in the whole engagement.

Keep it fast enough to actually run. Past a few minutes it gets skipped, and a
skipped gate is no gate.

## Test layers, in order of value per unit of effort

1. **Pure logic** — business rules, calculations, validation. No mocks, fastest,
   catches the most. If a rule is buried inside a UI component or an HTTP
   handler, extract it into a testable module first; that refactor is usually the
   real fix.
2. **Data access** — with a mocked client for speed, or a real ephemeral database
   for truth. Provide the repo with one documented mocking helper so every test
   does it the same way.
3. **HTTP handlers** — call the exported handler with a real request object.
   Cheap, and covers the status-code and error-translation layer where bugs hide.
4. **Component tests** — for behaviour, not markup. Assert what the user can do,
   not the DOM structure, or the tests break on every restyle.
5. **End-to-end** — a handful, on the critical path only. They find real
   integration breakage and they are the first to become flaky. A flaky E2E suite
   is worse than none, because it teaches people to re-run red builds.

## Framework selection

Follow the ecosystem, and follow the repo. Do not migrate a working test suite
for taste — a half-migrated suite is a permanent tax.

| Ecosystem | Default | Notes |
|-----------|---------|-------|
| Vite / modern TS | Vitest | fast, ESM-native |
| React Native / Expo | Jest | the ecosystem assumes it |
| Node backend | Vitest or `node:test` | `node:test` for zero dependencies |
| Python | pytest | |
| Go | `go test` | table-driven is the idiom |
| Rust | built-in | |

Separate the fast suite from the slow one (`test` vs `test:integration`) so the
common path stays fast, and run both in CI.

## Determinism

Flakiness destroys the value of the gate faster than missing tests do. The usual
causes, all avoidable:

- **Time.** Freeze it. A test asserting "15 minutes before the start" must not
  depend on when it runs. Inject the clock or use fake timers.
- **Time zones and locale.** Pin them in the test setup. A suite that passes in
  UTC and fails in UTC-3 will be discovered by the person who is furthest from
  help.
- **Shared state.** Each test creates and destroys its own data. Ordering
  dependence surfaces as a failure in a *different* test, which is the most
  expensive kind to debug.
- **Real network.** Never in the fast suite.
- **Randomness.** Seed it, and print the seed on failure.

## Looking at the screen

Tests assert what someone thought to assert. A UI change can pass every one and
still render a blank page, an overlapping layout or the wrong copy — failures
nobody writes a test for until after they ship. So for any repository with a
web UI, "done" includes **looking**:

- **Locally**: `.claude/launch.json` (stage M) names the dev server; the Claude
  desktop app's built-in browser starts it and the agent takes a screenshot.
- **Against the preview**: open the PR's preview URL in the browser tool, or
  `node scripts/capture-screen.mjs <url>`, which saves a PNG under
  `ui.evidenceDir` through the Playwright CLI with no dependency added to the
  project. A preview behind deployment protection redirects to a login page
  that answers 200 — capture the local server instead, or use the browser tool
  where the human is signed in.

Declare `ui.paths` in `.architect.json` and the `Stop` hook enforces it: a turn
that changed a UI file with no screenshot since does not end quietly (see
`enforcement.md`). The screenshot proves someone looked, not that what they saw
was right — the agent still has to say what the screen shows, and the PR's
Screenshots section shows the human the same thing.

Visual regression suites (pixel diffs in CI) are a different, heavier tool:
worth it for a design system, rarely for an app whose screens change weekly.

## Proving a test proves something

Since 0.10.0 three checks stand between "the agent says it is tested" and
"it is". They exist because nobody reads the code in the repositories this
harness serves, so a test that asserts nothing, or a test quietly switched off,
is the gap a bug ships through.

### Fail-to-pass: the regression test fails without the fix

`scripts/fail-to-pass.mjs`, in `pr-evidence.yml`. It keeps the PR's tests,
puts the base branch's source back, runs them, and puts the PR's source back.

- A **bug fix** (title `fix…`, branch `fix/…`) fails unless at least one added
  or changed test fails on the base source. A fix with no test change fails
  outright.
- **Anything else**: a new test that already passed on the base is reported as
  a warning. It may not prove anything the change did.

It swaps files in place, so it refuses when the files it would swap have
uncommitted changes (exit 2), and always restores them with `git checkout`.
Untracked output a test run leaves behind (coverage, reports) does not matter.
Locally: commit, then `node scripts/fail-to-pass.mjs --fix`. Give it
`commands.testFiles` (see `ecosystems.md`) for a per-file verdict.

Two `tests` keys in `.architect.json` tune it:

- `tests.e2e`: globs for tests that need a running app (Playwright). They stay
  in `tests.globs` for trace-check, but fail-to-pass leaves them out; a fix
  proven only by one gets a warning and relies on the verifier.
- `tests.support`: fixtures and helpers beyond the defaults (`conftest.py`,
  `fixtures/`, `__mocks__/`, `test-utils/`, `testdata/`, and anything under
  `tests/`, `test/`, `spec/`, `e2e/`). They stay at the PR's version during
  the base run, so a new test cannot "fail on base" just because its fixture
  is missing there.

A test can fail on base because what it imports does not exist there yet. For a
feature that is expected, which is why only fixes are held to it: in a fix the
code exists, so the failure is the bug being caught.

### Test integrity: no test deleted, skipped or weakened in silence

`scripts/test-integrity.mjs`, in `pr-evidence.yml`. Per test file, base vs PR:
deleted file, fewer test declarations, a new `skip`/`only`/`xfail`/`t.Skip`/
`#[ignore]` marker, fewer assertions. Any finding fails the PR until its body
has a `## Test changes` section with a real reason; then the findings print as
warnings and in the job summary, apart from the code's verdict. The heading
may be in the repository's language (`## Mudanças nos testes`, `## Cambios en
las pruebas`).

It does not forbid test edits, because refactors and removed features need
them. It makes them a decision a human reads, instead of a side effect of
getting CI green. Telling an agent "do not touch the tests" changes little;
a check plus a written reason does.

### The verifier: someone other than the builder uses it

The `architect:verifier` agent (plugin agent, fresh context, never edits code)
starts the app, does what each acceptance criterion describes through the
interface a user has, tries one edge per criterion, reads the console and saves
a screenshot per item. It writes `## Verification` into the spec's `notes.md`,
and `guard-pr` refuses the PR on tier 2+ without it or with a ❌ in it.

This is the generator/evaluator split: an agent grading its own output
overrates it, a separate one with the criteria and a browser does not share the
assumptions that produced the bug.

### What was checked by hand becomes a test

A screenshot or a verifier pass proves the change worked once. For each
user-facing criterion on a screen, write an end-to-end test (Playwright for
the web) that walks the same flow and **names the criterion id**, so
`trace-check` counts it and CI repeats it on every later change. The verifier's
report ends with the flows worth this. Keep the suite small and on the critical
path (see "Test layers").

### Mutation testing on the changed lines: a signal, not a gate

A test that covers a line and asserts nothing about it passes coverage and
proves nothing. Mutation testing changes the code (flips a `+`, drops a
condition) and checks some test fails. Run it **only on the files the PR
changed**, as a report:

| Ecosystem | Tool | Diff-only mode |
|-----------|------|----------------|
| JS/TS | StrykerJS | `--mutate <changed files>`, `--incremental` with the cache in CI cache |
| Python | mutmut | `paths_to_mutate` set to the changed files |
| Rust | cargo-mutants | `--in-diff <diff file>` |
| JVM | PIT | `scmMutationCoverage` / changed classes |

Not a gate in the templates: too slow and too tool-specific to keep green on
every PR. Worth running when a change touches the money path or a core rule, or
when the verifier keeps finding bugs the tests missed.

## Wiring into CI

- The fast suite on every PR, inside the reusable quality workflow.
- `pr-evidence.yml` beside `ci.yml`: test integrity and fail-to-pass. Its own
  workflow because it re-runs when the PR title or body is edited.
- Integration tests needing a database as their own job with a service container.
- Upload a machine-readable report so failures are visible in the PR without
  opening logs.
- On mobile, build both platforms — they break independently.

## What to write first in a repo with no tests

Do not attempt broad coverage retroactively; it stalls and gets abandoned. Start
where failure is expensive and behaviour is stable:

1. The core domain rules — the logic that, if wrong, corrupts data or money.
2. The last three bugs from the git history, as regression tests. They are proof
   the harness works, and they are the bugs most likely to return.
3. One end-to-end path through the primary user flow.

Then enforce rule 1 going forward. New code accumulates coverage naturally; old
code gets covered when it next changes.
