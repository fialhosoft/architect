---
description: Measure whether the harness is working — change size, direct pushes, spec drift, which guards fire and which never have.
---

Report on the harness in this repository, not on the code.

Window, in days (may be empty — default 90): $ARGUMENTS

```bash
node scripts/harness-report.mjs --days <window>
```

If that script is not present, gather the same figures directly with `git log`
and the rubric in the `organize-repository` skill's `references/audit.md`, and
say that installing stage K would make this repeatable.

Read the output and say what it means — the numbers are the input, not the
answer. Three questions worth answering explicitly:

1. **Is the drift count moving?** Stale specs are the only number here that
   silently gets worse while everything looks fine.
2. **Which guards have never fired?** Each is unnecessary or broken. Recommend
   testing one and deleting it if it works and nobody ever hits it — an unused
   guard costs context and latency on every tool call, forever.
3. **Is the median change growing?** That usually means tiering is being skipped
   or tasks are being batched rather than landed one at a time.

End with at most three recommendations, ordered by what they cost to do. Do not
list everything that could be improved; this report is read to decide one thing.
