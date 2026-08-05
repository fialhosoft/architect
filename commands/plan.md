---
description: Turn an agreed spec into an approach, a constitution check and ordered tasks — each mapped to an acceptance criterion and its verification command.
---

Use the `plan-implementation` skill.

Which spec, and any constraints on the approach (may be empty — if so, use the
most recent spec with `status: ready`): $ARGUMENTS

Refuse to proceed while the spec has an open `[NEEDS CLARIFICATION]` marker or is
not `ready`. Run the constitution gate honestly — an article you did not check is
not a passing article.

For tier 3, stop after presenting the plan and wait for explicit approval. Write
no implementation code in this command.
