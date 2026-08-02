# architect

A Claude Code plugin that acts as a **repository organization consultant**.

Point it at any repository — greenfield, legacy, or half-configured — and it
audits what is there, decides what is missing, and sets up the branching model,
environments, per-branch database isolation, CI/CD, versioning, testing and
agent instructions that make AI-assisted development reliable.

It does not write your application. It builds the environment your application
gets developed in — including the project-specific skills the *next* agent will
follow.

## Install

```
/plugin marketplace add fialhosoft/architect
/plugin install architect
```

Update later with `/plugin marketplace update fialhosoft`.

## Use

| Command | Does |
| ------- | ---- |
| `/audit` | Read-only health check against the rubric. Changes nothing. |
| `/organize` | The full engagement: audit → decide → plan → apply → verify. |

The skills also trigger on their own — asking "set up CI for this", "protect
main", "this repo is a mess", or "every project should have this" reaches the
right one without the slash command.

## What it sets up

- **Agent instructions** — `AGENTS.md` as the vendor-neutral source of truth,
  plus project-specific skills (`develop-feature`, `fix-bug`,
  `open-pull-request`, `testing`, `database-migration`, `diagnose-deploy`) and a
  read-only reviewer subagent.
- **Git flow** — a branching model chosen with you, branch protection where the
  platform allows it and honest fallbacks where it does not, PR template.
- **Environments and data** — an isolated database per pull request, migrations
  applied to it, destroyed on close. Neon, Supabase, PlanetScale, generic
  Postgres/MySQL in containers, or none.
- **CI/CD** — one reusable quality workflow shared by the PR and release paths,
  so production is never held to a weaker bar than a pull request.
- **Versioning** — changesets or release-please, changelog, tags, GitHub
  Releases, and a gate requiring a version note on every PR.
- **Testing** — a single `verify` command matching CI exactly, and the rule that
  behaviour changes ship with tests.

## The principles it works from

1. **An executable gate beats a documented rule.** Anything a machine can check
   becomes a check, not a paragraph asking people to be careful.
2. **Prove the dangerous thing.** "The preview uses the preview database" is
   asserted by a test that fails the PR — not stated in a doc.
3. **Every generated file carries its own why.** A rule without a reason gets
   deleted by the first person who finds it inconvenient.
4. **Additive and reversible.** Stages land independently; nothing is rewritten
   wholesale.
5. **Never touch production data or the default branch.** It works on a branch
   and opens a PR; you merge.
6. **Never invent a secret.** It produces the checklist of what only you can
   configure, then verifies it.
7. **The repo's existing conventions win.** English is the default only where no
   convention exists.

## The learning loop

`record-learning` turns an incident into a safeguard at the right level, using a
four-rung ladder:

| Rung | When | Where it goes |
| ---- | ---- | ------------- |
| 1. Context | happened once | a note |
| 2. Procedure | an agent would hit it again | a skill step, with the mechanism |
| 3. Automated check | a machine can detect it | CI — **and the rung 2 prose is deleted** |
| 4. Structural | every repo of this kind has it | upstream, via `evolve-architect` |

Rung 3 is what keeps the instruction set from growing without bound: rules that
become checks leave the text.

## Structure

```
skills/
  organize-repository/     the consultant: SKILL.md + references/ + templates/
  record-learning/         the four-rung ladder
  evolve-architect/        contribute a structural lesson back here
agents/auditor.md          read-only audit subagent
commands/                  /organize · /audit
```

Templates are starting points, never answers — every one is adapted to the
target repository's real paths, commands and constraints before it is written.
