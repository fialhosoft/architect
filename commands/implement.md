---
description: Execute an approved plan one task at a time, verifying each before the next, with every acceptance criterion proven by a test that names its id.
---

Use the `implement-spec` skill.

Which spec or which tasks (may be empty — if so, take the spec with
`status: ready` and its plan): $ARGUMENTS

One task at a time: failing test first, confirm it fails for the right reason,
smallest code that passes, run the task's verify command, tick the box. Do not
batch tasks.

Stop and ask rather than improvising when reality contradicts the plan — in
particular when the change turns out to need a tier-3 path the plan did not list.

Before reporting anything as done, run the full verification and the trace and
freshness checks, then have the `spec-reviewer` subagent review the branch with
fresh context.
