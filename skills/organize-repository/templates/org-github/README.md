<!--
TEMPLATE — the README of the owner's shared `.github` repository.
organize-repository GENERATES these files; it never creates the remote
repository. Creating it, choosing its visibility and moving the v1 tag are the
owner's decisions. See references/cicd.md, "Shared workflows".
If the repository will be public (fialhosoft/.github is), this file and the
workflow must stay generic: no secret, token, personal e-mail or name of a
private repository. Project-specific values go in each caller's `with:`.
-->

# .github — shared CI for {{owner}}'s repositories

`.github/workflows/quality.yml` is the quality gate every project calls, pinned
to a tag:

```yaml
jobs:
  quality:
    uses: {{owner}}/.github/.github/workflows/quality.yml@v1
    with:
      node-version: "22"
      install: npm ci
      test: npm test
      gates: trace-check env-contract context-budget manifest-check
```

## Releasing a change to the gate

1. Change the workflow on a branch, open a PR, merge it.
2. Move the tag: `git tag -f v1 && git push -f origin v1` — every caller picks
   it up on its next run. A change that would fail existing callers is `v2`.

## Access

Private callers of the same owner: enable Settings → Actions → General →
Access on this repository. Callers owned by another account need this
repository to be public.
