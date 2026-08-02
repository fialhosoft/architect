<!--
TEMPLATE — keep only items specific to THIS repository's real failure modes.
A checklist nobody can fail teaches people to tick boxes without reading.
-->

## What changes

<!-- One or two sentences, from the point of view of whoever uses this. -->

## How to validate

<!-- Steps in the preview environment, or "covered by tests X and Y". -->

## Checklist

- [ ] `{{VERIFY_COMMAND}}` passes locally
- [ ] New or changed behaviour has a test (a fixed bug has a regression test)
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
