<!--
TEMPLATE. One commit's worth of work per task. Each carries an id, the acceptance
criteria it advances, and the command that proves it is done — a task with no
verification command is a task whose completion is an opinion.

Ordering: tests before the code they constrain, contracts and schema before
what depends on them, reversible before irreversible.
-->

# Tasks — spec {{NNN}} {{title}}

Legend: `[P]` may run in parallel with the task above · `[H]` needs the human

- [ ] **T1** {{Write the failing test for the size limit}} — `AC-001`
      Verify: `{{npm test -- upload.handler}}`

- [ ] **T2** {{Reject oversize files in the handler}} — `AC-001`
      Verify: `{{npm test -- upload.handler}}`

- [ ] **T3** [P] {{Disable submit while in flight}} — `AC-002`
      Verify: `{{npm test -- upload.ui}}`

- [ ] **T4** [H] {{Set the storage bucket quota}} — `AC-003`
      Verify: {{what the human checks, and where}}

- [ ] **T{{n}}** Full verification
      Verify: `{{verify}}` && `node scripts/trace-check.mjs` && `node scripts/spec-freshness.mjs`

- [ ] **T{{n+1}}** Archive the spec — `status: shipped`, move to
      `{{specs.archive}}/`, fold what is still true into the product docs.

<!-- The archive task is on every change on purpose. Left to discipline it never
     happens, and the specs directory becomes forty historical documents the
     next agent reads as a description of the current system. -->

## Coverage check

<!-- Every acceptance criterion must appear against at least one task. An
     uncovered criterion is either forgotten work or something nobody wants. -->

| Criterion | Tasks |
| --------- | ----- |
| AC-001 | T1, T2 |
