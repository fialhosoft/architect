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
