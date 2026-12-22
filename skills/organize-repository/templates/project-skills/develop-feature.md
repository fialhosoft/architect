---
name: develop-feature
description: Full flow for implementing any feature or change in {{PROJECT_NAME}} — from planning to a pull request ready to merge. Use whenever the request is "implement", "add", "create", "change the behaviour of", "improve", or any code change. Covers where each kind of code belongs, required tests, versioning notes, migrations and the CI gates.
---

<!--
TEMPLATE — this is the anchor skill of the repository. Adapt every path and
command to the real project. Delete sections that do not apply.

The single thing that makes this skill work is the WHY on each step. Where a
step exists because of a past incident, say so — that is what stops a future
agent from skipping it.
-->

# Implement a feature

Follow in order. Each step exists because its absence has caused a real problem.

## 0. Before writing code

Read `AGENTS.md` if you have not this session — it holds the business rules and
the conventions CI enforces.

```bash
git branch --show-current
```

If you are on `{{PRODUCTION_BRANCH}}`, **stop and tell the user.** Branch first.

## 1. Decide the tier

Read `tiers` in `.architect.json` and compare against the paths this will touch.

| Tier | Then |
| ---- | ---- |
| **0** typo, copy, dep bump, one file, no behaviour change | continue from step 2 |
| **1** one behaviour change, no tier-3 path | continue from step 2; ac ids go in the test names and the PR body |
| **2** new capability, several files, or a new test surface | **use `/spec` then `/plan` first**, then come back |
| **3** {{schema, migrations, auth, money path, workflows}} | `/spec`, `/plan`, **and a human approves the plan** before any code |

You may raise the tier. You may not lower it. If you discover mid-task that the
change needs a tier-3 path, **stop** — the tier was wrong and the plan has to be
redone with someone watching.

## 2. Understand the scope

Answer before editing:

- **Does it change the data model?** → needs a migration → read the
  `database-migration` skill *before* touching the schema.
- **Does it change a business rule?** → the number goes in
  `{{CONSTANTS_FILE}}`, the rule in `{{DOMAIN_FILE}}`, and it needs a test.
- **Is it only interface?** → `{{UI_DIR}}`. Files in `{{GENERATED_UI_DIR}}` are
  generated — do not hand-edit them.
- **Does it touch an integration?** → `{{INTEGRATION_FILE}}`, and check what
  happens when the external service is unavailable.

### For any new business rule or limit

1. **The number lives in `{{CONSTANTS_FILE}}`, with a comment explaining why it
   is that value.** Never scatter the literal — changing it later must mean
   editing one place.
2. **Test the number and its effect**: the boundary value itself, and what
   happens when the rule is violated.
3. **Update the user-facing explanation** wherever the rules are shown. Import
   the constant and interpolate it; do not retype the number.
4. **Error messages must be specific**: what the person did, what the limit is,
   and when they can retry. "Limit reached" forces the user to guess.
5. **Update `AGENTS.md`** if the rule is significant enough to be listed there.

### Before implementing any limit, check its data premise

A limit of the form "no more than N in the last D days" only works if the
records actually survive D days. If a cleanup job deletes them sooner, the limit
silently becomes something else entirely.

Sketch the abuse scenario across several days, not a single API call. Ask "what
stops someone repeating this every day?", not just "what stops this request?".
If the fix requires changing a documented rule, **ask the user first**.

## 3. Where each kind of code belongs

| Kind | File |
| ---- | ---- |
| Domain constant or error | `{{CONSTANTS_FILE}}` |
| Business rule touching the database | `{{DOMAIN_FILE}}` |
| Pure calculation | `{{UTILS_FILE}}` |
| HTTP endpoint | `{{API_DIR}}` |
| Domain component | `{{UI_DIR}}` |

Structural rules CI enforces:

- **{{CONSTANTS_FILE}} must not import {{FORBIDDEN_IMPORT}}** — {{reason}}.
- **Extract pure logic before testing it.** A rule buried inside a component or
  an HTTP handler should move to a module and be tested there.
- **Endpoints do not duplicate validation** — they call the domain layer and
  translate its errors into status codes.

## 4. Write the tests

Not optional. See the `testing` skill for the patterns used here.

- Pure logic → direct test, no mocks.
- Database access → the repo's mock helper: `{{MOCK_HELPER}}`.
- Endpoints → call the exported handler with a real request object.

```bash
{{TEST_COMMAND}}
```

Write each test **before** its code and watch it fail first: a test that
passes before the implementation exists tests nothing. Never delete, skip or
loosen an existing test to make a new change pass; if an old test is wrong
for the new behaviour, change it on purpose and say why under "Test changes"
in the PR body (CI's `test-integrity` job fails until you do).

For a user-facing criterion on a screen, add an end-to-end test that walks
the flow and carries the criterion id in its name. Checking it by hand once
proves it today; the test proves it on every later change.

## 5. Migration, if the data model changed

Read the `database-migration` skill. In short: edit the schema, generate the
migration, and confirm it is **additive**. CI compares the schema against the
migration history and fails on drift.

## 6. Version note

```bash
{{CHANGESET_COMMAND}}
```

| Type | When |
| ---- | ---- |
| patch | bug fix, copy change, refactor |
| minor | new user-visible capability |
| major | breaking change |

Write the summary **from the user's point of view** — it becomes the changelog.

## 7. Verify

```bash
{{VERIFY_COMMAND}}
```

This runs exactly what CI runs. **Do not consider the task done before it
passes.**

Then **use it**. Tests prove what someone thought to assert. At tier 2+, run
the `architect:verifier` subagent with the spec: in a fresh context it starts
the app, checks each criterion as a user would and writes `## Verification` in
the spec's `notes.md`. Fix every ❌ and run it again. For a smaller change,
open it yourself (browser for a screen, a real request for an endpoint, a real
run for a CLI) and say what you saw.

## 8. Commit

**You commit** — do not ask. The user merges, or asks you to merge.

Two conditions, both required: verification passed, and you are not on
`{{PRODUCTION_BRANCH}}`.

```bash
git status --porcelain   # nothing from .env*, build output or generated dirs
git add -A
git commit -m "<type>: <imperative summary>"
```

Types: `feat`, `fix`, `chore`, `refactor`, `docs`, `test`, `ci`, `perf`.
Align the type with the version bump. One commit per logical unit.

## 9. Open the pull request

Follow the `open-pull-request` skill. Then report: what changed and why, which
tests cover it, whether there is a migration and whether it is additive, and the
PR URL with its check status.

## What CI will demand

| Check | Reproduce locally |
| ----- | ----------------- |
| Lint, types, tests, build | `{{VERIFY_COMMAND}}` |
| Every acceptance criterion has a test naming its id | `node scripts/trace-check.mjs` |
| No test deleted, skipped or weakened without a reason in the PR body | `node scripts/test-integrity.mjs --body-file <body>` |
| A test added by a feature that already passed before it is flagged | `node scripts/fail-to-pass.mjs` (clean tree) |
| Code owned by a shipped spec did not change behind its back | `node scripts/spec-freshness.mjs` |
| Migrations apply from zero | `database-migration` skill |
| Schema matches migration history | `database-migration` skill |
| A version note exists | `{{CHANGESET_STATUS_COMMAND}}` |
| The preview responds on its own database | CI only |
