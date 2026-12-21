<!--
TEMPLATE — keep only items specific to THIS repository's real failure modes.
A checklist nobody can fail teaches people to tick boxes without reading.
-->

Spec: <!-- docs/specs/NNN-slug, or "tier 0/1 — no spec" -->

## Summary

<!-- One or two sentences, from the point of view of whoever uses this. -->

Closes #<!-- issue number; "Refs #N" if this PR does not fully resolve it; delete if there is no issue -->

## Acceptance criteria

<!-- Delete for tier 0 and 1. One row per criterion, each with the test that
     proves it. If a row has no test, CI will say so — fill it in here first,
     while it is still cheap to notice. -->

| Criterion | Proven by |
| --------- | --------- |
| AC-001 | `{{path/to.test.ts}}` |

## Verification

<!-- What happened when the change was USED, not what the tests say: the
     verifier agent's table (tier 2+: copied from notes.md), or for a bug fix
     the reported steps on the fixed build and what they now do. -->

## Test changes

<!-- Leave empty when no existing test was deleted, skipped or weakened.
     Otherwise say why, per file: CI's test-integrity job fails until this
     section explains it, and the person merging reads it here. -->

## Out of scope / deliberately not done

<!-- What a reviewer might expect and will not find. Carried from the spec, plus
     anything noticed and left alone during implementation. -->

## How to test

<!-- Steps in the preview environment, or "covered by tests X and Y". -->

## Screenshots

<!-- Any UI change: drag the captures in here (before/after when it helps), or
     write "no UI change". A reviewer cannot judge a screen from a diff. Delete
     this section in repositories with no UI. -->

## Checklist

- [ ] `{{VERIFY_COMMAND}}` passes locally
- [ ] New or changed behaviour has a test; a fixed bug has a regression test that fails without the fix (CI checks it)
- [ ] If there is a spec, it still describes what this branch actually does
- [ ] Any exception taken to a constitution article is recorded in the plan
- [ ] There is a {{changeset/conventional commit}} describing the change
- [ ] If I changed the schema, the migration is additive
- [ ] If I added an environment variable, it is set in every environment that
      needs it — and it is **not** marked as unreadable/sensitive if the build
      reads it

## Migrations

<!-- Pick one -->

- [ ] No migration in this pull request
- [ ] Additive migration (adds a column/table, or makes a column optional)
- [ ] **Destructive** migration — the two-step plan is described below

<!--
A destructive migration (DROP COLUMN, RENAME, type change, NOT NULL without a
default) cannot ship in one pull request. Migrations run BEFORE the deploy, so
the currently-deployed code keeps serving traffic against the new schema.

Expand/contract, across two releases:
  1. Add the new shape, write to both, deploy.
  2. Once nothing reads the old shape, drop it.
-->
