---
description: Agree on what a change must do — testable acceptance criteria, explicit out-of-scope, and every ambiguity asked rather than guessed.
---

Use the `write-spec` skill for this request.

What the user wants (may be empty — if so, ask what they want to build before
anything else): $ARGUMENTS

Decide the tier first and say it out loud. If it is tier 0 or 1, say so and do
**not** produce a spec document — that is the point of tiering. Otherwise write
the spec, surface every ambiguity as a `[NEEDS CLARIFICATION]` marker, and end
with one batched round of questions, each carrying a recommended answer.

Write no implementation code in this command.
