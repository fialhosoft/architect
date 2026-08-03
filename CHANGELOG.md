# Changelog

## 0.1.0

First release.

- `organize-repository`: five-phase consultancy (audit → decide → plan → apply →
  verify), with references for the audit rubric, branching, environments and data
  isolation, CI/CD, versioning, testing and project skills.
- `record-learning`: the four-rung ladder for turning incidents into safeguards,
  including deleting prose that an automated check supersedes.
- `evolve-architect`: contributing structural lessons back to this plugin.
- `auditor` subagent: read-only scorecard across nine axes.
- `/organize` and `/audit` commands.
- Templates: reusable quality workflow, PR gate with changeset check, release
  pipeline ordered so a rejected version push leaves production untouched,
  preview with per-PR database isolation, cleanup, smoke test asserting the
  deployed app is on the expected database and version, `AGENTS.md` skeleton, PR
  template, permission settings, and project skill starters.

## 0.2.0

- Audit now greps every workflow for `${{ github.event.* }}` inside `run:`
  blocks — expressions are substituted before the shell parses the script, so
  backticks in a pull request title or body execute as commands on the runner.
  Found live in a real repository, where a release-notes linter executed `npm`
  from a PR description. Caps the CI/CD axis at 1 when present.
- CI/CD reference gained the rule and the `env:` fix.

## 0.3.0

- CI/CD reference: a gate must distinguish "the thing is wrong" from "the gate
  is broken". Collapsing every non-zero exit into the domain failure makes a
  broken check announce a problem that does not exist — seen live when a flag
  renamed across a major version made a drift check report schema drift on every
  run, sending the author to generate an unnecessary migration. Includes the
  exit-code pattern and the rule that a gate you have only seen pass is a gate
  you have not tested.
- Environments reference: the shadow database needed to replay migration
  history, and a warning to check migration CLI flags against the lockfile
  version rather than from memory.

## 0.4.0

- Project-skills reference: commit with the identity the repository is
  configured with, never one taken from the agent session. A mismatched email
  is not cosmetic — deploy integrations refuse to build a commit they cannot
  attribute to an account, and correcting it costs an authorship rewrite and a
  force-push.

## 0.5.0

- Project-skills reference: a merge conflict resolution is a hypothesis, not a
  fact, until the build or typecheck confirms it. Seen live reconciling a
  branch: both sides of an import conflict looked individually consistent, and
  both were wrong for the installed package version — the fix combined pieces
  of each, findable only by running tsc, not by re-reading the diff.
