---
name: open-pull-request
description: Commit, push and open a pull request for {{PROJECT_NAME}}, with pre-flight validation and follow-through on the CI checks. Use when the user says "open the PR", "submit this", "send it for review", or asks why the checks are failing.
---

<!-- TEMPLATE — adapt commands and the target branch to the real project. -->

# Open a pull request

In this repository **you commit, push and open the pull request.** The user's
only decision is the merge: they merge, or ask you to.

## 1. Pre-flight

Run in order, and **do not open the pull request if anything fails**:

```bash
git branch --show-current          # must not be {{PRODUCTION_BRANCH}}
git status --short                 # what is still uncommitted
{{VERIFY_COMMAND}}                 # lint + types + tests + build
```

Confirm a version note exists:

```bash
git fetch origin {{TARGET_BRANCH}}
{{CHANGESET_STATUS_COMMAND}}
```

If there is none, stop and offer to create one — CI fails without it. If the
change genuinely deserves no version, the route is the `skip-changeset` label,
not an empty changeset.

If the schema changed, confirm the migration is additive and say so in the
description.

If this branch implements a spec at tier ≥ 2, run the `spec-reviewer` subagent
first and append its findings to the spec's `notes.md` under a `## Review`
heading, then the `architect:verifier` subagent, whose report goes under
`## Verification`. `gh pr create` is refused without both, and finding that
out after everything else here has already passed wastes the whole pre-flight.

If any existing test was deleted, skipped or had assertions removed, the body
needs a "Test changes" section saying why, or CI's `test-integrity` fails.
Check before opening:

```bash
node scripts/test-integrity.mjs
```

## 2. Commit what is pending

Follow the commit convention in the `develop-feature` skill. Before staging,
check nothing unwanted is entering:

```bash
git status --porcelain
```

Nothing from `.env*`, build output, or generated directories. If any appear,
`.gitignore` is wrong — fix that first rather than staging selectively.

## 3. Push and open

```bash
git push -u origin "$(git branch --show-current)"

gh pr create --base {{TARGET_BRANCH}} --title "<type>: <short summary>" --body "$(cat <<'EOF'
## Summary

<one or two sentences, from the user's point of view>

## How to test

<steps in the preview environment, or "covered by tests X and Y">

## Verification

<what happened when the change was used: the verifier's table from notes.md,
or for a bug fix the reported steps on the fixed build and what they do now>

## Test changes

<empty, or per file: which test was deleted/skipped/weakened and why>

## Screenshots

<for a UI change: what the screen looks like now — the preview URL plus the
capture paths, or "no UI change">

Closes #<issue>

## Checklist

- [x] `{{VERIFY_COMMAND}}` passes locally
- [x] New or changed behaviour has a test
- [x] There is a version note
- [ ] Migration — none / additive / destructive (two-step plan below)
EOF
)"
```

`Closes #N` links the issue and closes it on merge — that is how a dashboard
knows the idea shipped. Leave the line out only when there is no issue; never
point it at an issue this PR does not fully resolve (use `Refs #N` then).
Screenshots cannot be uploaded by `gh`; list the files under `.claude/evidence`
and the preview URL, and tell the human to drag the images in if the PR needs
them inline.

Fill the checklist honestly. An unchecked box with an explanation is useful; a
checked box that is not true is worse than no template.

## 4. Follow the checks

```bash
gh pr checks --watch
```

Do not hand off on a red pipeline. If a check fails:

| Failing check | First thing to look at |
| ------------- | ---------------------- |
| Quality | reproduce with `{{VERIFY_COMMAND}}`; it runs the same steps |
| Migrations | schema and migration history disagree — see `database-migration` |
| Changeset | no version note, or the wrong base for comparison |
| Preview | see the `diagnose-deploy` skill |

Some failures are environmental (missing secret, a fork or bot PR without
access). Distinguish those from real failures and say which is which — do not
report an environmental failure as "the checks are green".

## 5. Report

Give the user: the PR URL, what changed and why, which tests cover it, whether
there is a migration and whether it is additive, and the current check status.
Then stop. **Merge only if the user asks you to** in the conversation, with
the checks green (`gh pr merge --squash`); never on your own initiative.
