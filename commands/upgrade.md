---
description: Bring this repository's harness up to date with the currently installed architect version, without repeating the full audit.
---

Use the `upgrade-harness` skill.

Anything the user wants to exclude or prioritize (may be empty): $ARGUMENTS

Compute the delta between `.architect.json`'s `architectVersion` and the
installed plugin's version first, and show it before changing anything — the
same "propose only the delta, let the human strike items" discipline
`organize-repository` uses for its own stages. If the repo is already current,
say so and stop.
