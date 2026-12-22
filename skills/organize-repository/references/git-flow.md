# Branching model, protection and pull requests

## Always ask which model

This is the one decision that does not follow from the code. It follows from how
the human wants to work, how many people are involved, and whether anything needs
to be validated by someone before users get it.

Present all three with a recommendation argued from the audit. Do not present
them as equals if the evidence favours one.

### A. Trunk with preview per PR

```
feat/x ──PR──▶ main ──▶ version + deploy to production
               │
               └── every PR gets an isolated preview env + database branch
```

The default for one or two people with a fast rollback path. Every PR is
reviewable in a real deployed environment, so a staging tier would only add a
merge step without adding information.

**Choose when:** small team, deploys are cheap and reversible, no external QA
step, no scheduled release train.

**Cost:** `main` is always releasable — that discipline has to be real. Anything
merged goes out.

### B. Trunk with a release branch

```
feat/x ──PR──▶ main (continuous deploy to staging)
                │
                └──PR──▶ release ──▶ production, on demand
```

`main` stays continuously deployed to a staging environment; production is cut
deliberately. Version is closed when `release` advances.

**Choose when:** you want continuous integration but deliberate production
releases — a mobile app awaiting store review, a customer-facing service with
announced release windows, or a client who validates before go-live.

**Cost:** two deploy paths to maintain, and production can lag `main` far enough
that hotfixes need their own path (branch from `release`, merge to both).

### C. Three tier: develop → staging → main

```
feat/x ──PR──▶ staging ──▶ deploy to homologation
                  │
                  └──PR──▶ main ──▶ close version + deploy to production
```

**Choose when:** multiple developers integrating in parallel, a real homologation
step with someone other than the author validating, or a regulated/audited
release.

**Cost:** the highest. Two merges per change, three environments, three
databases, and a permanent risk of drift between `staging` and `main`. On a solo
project this is ceremony that gets bypassed within a month — say that out loud if
the audit shows a single committer.

### Hotfix path

Whichever model, define it explicitly or it gets improvised during an outage:

- Model A: a normal PR. Nothing special.
- Models B/C: branch from the production branch, PR into it, then **immediately
  back-merge** into the integration branch. The back-merge is the step everyone
  forgets, and its absence silently reverts the fix on the next release.

## Protection

Check availability first — private repos on GitHub Free have no rulesets.

### When available

Prefer rulesets over classic branch protection: they compose, apply to multiple
branches, and can be inspected as data.

```bash
gh api repos/{owner}/{repo}/rulesets --method POST --input ruleset.json
```

Baseline for a production branch:

- Require a pull request before merging.
- Require status checks to pass; list the *specific* check names, not "all".
- Block force pushes.
- Restrict deletion.
- Require linear history (pairs with squash merge).

Approvals: on a solo repo, requiring one approval means you cannot merge your own
PR. Set required approvals to 0 and rely on the checks — the gate that matters
for a solo developer is the pipeline, not a rubber-stamp review. Raise it the
moment a second person joins.

**Bots and the release commit.** A release workflow that pushes a version commit
back to the protected branch will be blocked by required status checks. Options,
in order of preference: (1) have the release workflow open a PR instead of
pushing; (2) add a ruleset bypass for the GitHub Actions app; (3) push with a
PAT. Whichever you choose, make the failure message explain it — a release that
dies on a rejected push at 2am should say why in the job log.

Order the release steps so a rejected push costs nothing: push the version commit
**before** running migrations and deploying. Then a refusal means production was
never touched.

### When unavailable (private repo, free plan)

State the limitation, then apply the fallbacks and label them advisory:

1. A `pre-push` hook rejecting direct pushes to the protected branches.
   ```sh
   # .husky/pre-push  — advisory only; `--no-verify` bypasses it
   branch=$(git rev-parse --abbrev-ref HEAD)
   case "$branch" in
     main|staging) echo "Direct push to $branch is not allowed. Open a PR."; exit 1 ;;
   esac
   ```
2. Agent-level enforcement in `.claude/settings.json` `deny`: direct pushes to
   the protected branch, force pushes, and merging PRs.
3. A CI job on push to the default branch that fails when the commit has no
   associated pull request — catches it after the fact, which is still better
   than never.

## Repository settings worth setting

```bash
gh repo edit --enable-squash-merge --enable-auto-merge \
             --delete-branch-on-merge \
             --enable-merge-commit=false --enable-rebase-merge=false
```

Squash-only produces one commit per PR on the default branch, which makes
`git log` a changelog and every revert a single commit.

## Branch naming

Pick one convention and put it in `AGENTS.md`, because agents will follow
whatever they see:

```
feat/<slug>   fix/<slug>   chore/<slug>   docs/<slug>   refactor/<slug>
```

Match the commit type prefixes so branch, commits and changelog entry agree.
If the repo uses release-please or semantic-release, the commit convention is
load-bearing — it determines the version bump — so document it as a rule, not a
preference, and enforce it with a commit-lint check.

## Labels and issues — the same in every repository

Labels are only useful across repositories if the names are identical. A
dashboard, or an agent looking for approved work, filters on exact names; the
repository that spelled one differently silently drops out of every query.

`templates/labels.json` is the standard set — copy it to `.github/labels.json`
and run `node scripts/sync-labels.mjs` (dry run) then `--apply` once the human
agrees, since it writes to GitHub:

| Label | Meaning |
| ----- | ------- |
| `agente:aprovada` | a **human** approved this issue for an agent to implement. Nothing automated takes an issue without it |
| `nivel:0` … `nivel:3` | the change's tier, the same scale as `.architect.json` `tiers` and the spec loop |

The names are fixed identifiers, not prose: do not translate them per
repository. The script never deletes labels — Dependabot's and a team's own
stay.

Ideas enter as issues from `templates/ISSUE_TEMPLATE/idea.yml`, which requires
acceptance criteria in the WHEN … THE SYSTEM SHALL form. Asking at the moment
the idea is written is what lets `write-spec` turn them into AC-ids later
instead of inventing them, and what lets an agent pick the issue up without
guessing. The form never applies `agente:aprovada`: approval is a human act.

Bugs enter from `templates/ISSUE_TEMPLATE/bug.yml` (since 0.10.0): steps,
expected, actual. The steps are what the regression test does and "expected"
is what it asserts, which is how `fix-bug` writes a test that fails for the
reported reason and how `fail-to-pass` can then prove it.

## Pull request template

The template exists to make the author check the things CI cannot. Every item
must be actionable and specific to this repo. Delete anything generic — a
checklist nobody can fail teaches people to tick boxes without reading.

Good items are the ones tied to a real failure mode of *this* project:

```markdown
- [ ] `npm run verify` passes locally
- [ ] New or changed behaviour has a test
- [ ] There is a changeset describing the change
- [ ] If the schema changed, the migration is additive (see docs/DEPLOY.md)
- [ ] If I added an env var, it is set in every environment that needs it
```

Every template carries **Summary**, **Verification** (what happened when the
change was used), **Test changes** (why a test was deleted, skipped or
weakened; `test-integrity` reads it), **How to test**, **Screenshots** (repos
with a UI) and a `Closes #N` line: the link is how an issue closes on merge and
how anything reading the issue tracker learns the idea shipped.

Include a migration section forcing an explicit choice when the data model
changes — see `environments-and-data.md` for the expand/contract wording.
