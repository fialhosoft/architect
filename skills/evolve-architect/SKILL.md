---
name: evolve-architect
description: Contribute a structural lesson back to the architect plugin so future repositories are set up with the safeguard from day one. Use when a learning reaches rung 4 of record-learning, when a repository setup step turns out to be wrong or incomplete, or when the user says "add this to the architect", "every project should have this", or "fix the plugin".
---

# Evolve the architect plugin

The plugin improves by absorbing what real repositories teach. This skill is how
a lesson gets from a project back into the tool.

## Qualify it first

Only **structural** lessons belong here — things that would apply to a new,
unrelated repository on day one.

Ask: *would I want this in a brand-new project before the mistake has ever been
made there?*

| Qualifies | Does not qualify |
|-----------|------------------|
| A provider footgun any project using it will hit | A quirk of this repo's schema |
| A CI gate that is missing from the standard set | A one-off workflow fix |
| A better ordering of release steps | A specific service's endpoint name |
| An audit question that would have caught a real problem earlier | A business rule |

Anything else stops at rung 3 in the target repository. When in doubt, keep it
local — a plugin bloated with situational advice makes every future setup worse.

## Locate it

```
skills/organize-repository/SKILL.md              the phases and principles
skills/organize-repository/references/audit.md   what to look for
    constitution.md · git-flow.md · environments-and-data.md · cicd.md
    versioning.md · testing.md · project-skills.md
    spec-driven.md      the work loop and the drift gates
    enforcement.md      hooks, and the rules they must obey
    manifest.md         .architect.json as an interface, .mcp.json, launch.json
skills/organize-repository/templates/            the generated files
    hooks/ · scripts/ · workflows/ · project-skills/ · org-github/
skills/write-spec · plan-implementation · implement-spec
    the work loop itself, and the spec/plan/tasks templates
skills/record-learning/SKILL.md                  the ladder itself
skills/upgrade-harness/SKILL.md                  the version-to-version migration table
docs/constitution.md                             this plugin's own articles
```

Rules of placement:

- A **new thing to detect** → a question in `audit.md`, phrased so its absence is
  a finding.
- A **new thing to generate** → the relevant reference *and* a template. A
  reference describing something with no template makes the agent improvise.
- A **provider footgun** → the provider's section, with the mechanism spelled
  out, not just the workaround.
- A **change in judgement** (when to recommend what) → the reference's decision
  table, including the cost of the option you now recommend against.
- A **rule an agent keeps violating under pressure** → a hook in
  `templates/hooks/` *and* its CI counterpart, not another paragraph. Prose is
  where a lesson goes when it cannot be executed, not where it goes first.

**If the lesson is a gate, it does not ship until it has been seen to refuse
something.** Write the input it must reject and run it. A gate you have only
watched pass is a gate you have not tested — which is article 1 applied to your
own contribution.

**If the change alters a template, script, hook or workflow a repository already
has a copy of** — as opposed to something purely internal to this plugin's own
repo, like `evals/` or these reference docs — **add a row to
`skills/upgrade-harness/SKILL.md`'s migration table.** Without it, every
repository organized by an earlier version stays on the old copy forever with no
way to discover it, silently. This is the same failure `record-learning` names
for a rule with no automated check: the gap where drift accumulates unnoticed.

Prefer editing an existing section to adding a new one. Two sections on the same
subject will disagree within a few months.

## Write it the way the plugin is written

Match what is already there — it is a deliberate register:

- State the mechanism, not just the rule. Every constraint carries its *why*.
- Prefer an executable gate to prose. If the lesson can become a check in a
  template, that is the contribution.
- Concrete over abstract: real commands, real failure messages, real costs.
- No hedging and no filler. Every line is loaded into a future agent's context.
- English, unless you are editing a section that is deliberately otherwise.

## Ship it

The plugin is a repository and follows its own advice: branch, changelog entry,
PR.

```bash
cd <architect checkout>
git checkout -b learn/<short-slug>
# edit
```

Bump `.claude-plugin/plugin.json` and add a `CHANGELOG.md` entry describing the
change **from the perspective of someone setting up a repository**:

```markdown
## 0.2.0
- Audit now checks whether the host's own git auto-deploy is still enabled
  alongside the CI pipeline — a second, unverified path to production.
```

```bash
git commit -m "learn: <what future repos now get>"
gh pr create --fill
```

If the plugin lives in an organization the user may not have write access to,
open the PR from a fork rather than assuming permission.

## Then close the loop in the source repository

The lesson usually exists in both places now. Reduce the local copy to a pointer
so it does not drift from upstream:

> Handled by the architect plugin's standard setup — see the deploy pipeline.

And tell the user to reinstall or update the plugin so their other repositories
benefit:

```
/plugin marketplace update fialhosoft
```
