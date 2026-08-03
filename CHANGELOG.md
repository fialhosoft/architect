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

## 0.6.0

The plugin set up the repository but not the work done inside it. A repo could
score well on every axis and still have an agent implement the wrong thing
perfectly, because nothing wrote down what was agreed. Four additions close that.

- **Stage I — constitution.** `docs/constitution.md`: intent, the worst outcome,
  and three to seven articles derived from the audit axes, with an amendment log
  so a deliberately relaxed rule is not read as a mistake by the next agent.
  Without a written objective an agent can only comply — there is nothing to
  weigh a request against.
- **A disagreement protocol in `AGENTS.md`.** Seven concrete triggers and a
  three-sentence script that ends in compliance. "Be critical" is not actionable
  at a decision point and produces an agent that either ignores it or objects to
  everything.
- **Stage J — the spec loop**, as plugin skills (`/spec`, `/plan`, `/implement`)
  reading each repo's bindings from `.architect.json`. EARS acceptance criteria
  under permanent ids, a constitution gate with an exception log, tasks that each
  carry the command proving them. Tiered by blast radius: tier 0 and 1 produce no
  document at all.
- **Stage K — the drift gates.** `trace-check.mjs` ties criteria to tests in both
  directions; the backward pass catches a criterion dropped mid-implementation
  whose test stayed green. `spec-freshness.mjs` catches code moving behind a
  shipped spec's back. Spec drift is invisible to every existing tool and is the
  named reason this practice degrades after a few months.
- **Stage L — enforcement hooks.** Instructions are a weighted input to a
  sampler and stop working exactly when it matters most. Hooks are run by the
  harness: `PreToolUse(Bash)` parses the real command, so `git push origin
  HEAD:main` is caught where a deny pattern misses it; `PreToolUse(Edit)` refuses
  tier-3 paths without an approved plan; `Stop` refuses to end a turn on
  unverified work — the only guard protecting a *report* rather than an action.
  Node rather than bash+jq, because a guard absent on Windows while everyone
  believes it is running is worse than none.
- **`spec-reviewer` subagent**: fresh context, read-only, holding the spec. Asks
  which criteria are actually satisfied and what is in the diff no criterion
  asked for — the scope-creep question nothing else in the pipeline asks.
- **Audit axes 10 and 11**: specification traceability, with staleness as a
  measured count rather than an impression; and agent enforcement, scored on
  whether guards have been observed to refuse anything.
- **The script-injection rule now separates the fields.** `.number`, `.id` and
  `.sha` cannot carry shell metacharacters; reporting them next to a real finding
  teaches readers the check cries wolf, and the genuine hit goes out with it.
- `.architect.json` is now the harness config the skills, hooks and gates all
  read, rather than only a record of what was done.

## 0.5.0

- Project-skills reference: a merge conflict resolution is a hypothesis, not a
  fact, until the build or typecheck confirms it. Seen live reconciling a
  branch: both sides of an import conflict looked individually consistent, and
  both were wrong for the installed package version — the fix combined pieces
  of each, findable only by running tsc, not by re-reading the diff.
