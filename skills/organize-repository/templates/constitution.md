<!--
TEMPLATE — the project's standing intent and non-negotiables.

Target 40 lines. It is read whenever an agent needs to judge whether a request
serves the project, so it must stay short enough to actually be read.

Articles are derived from the audit, not from a fixed list — see
references/constitution.md. Three to seven of them. Past seven they stop being
non-negotiable and become a style guide.

Do NOT restate anything CI already enforces. That is a check; this is for the
standards a check cannot express.
-->

# Constitution — {{PROJECT_NAME}}

## Intent

{{What this exists to do, for whom. Two sentences. Not what it is built with —
what it is for.}}

## Success and failure

- **Working well looks like:** {{something observable — a number, a behaviour a
  user would notice}}
- **The worst outcome is:** {{the thing that must never happen. Usually silent,
  undetectable wrongness rather than downtime. Push past the first answer.}}
- **Blast radius of a bad deploy:** {{nobody notices | users see errors | data is
  corrupted | money is lost}}

## Articles

Non-negotiable. An exception requires an entry in the plan's exception log; a
permanent change requires an amendment below.

1. **{{Rule, stated so a violation is recognizable}}** — {{what breaks without
   it}}.
2. **{{Rule}}** — {{mechanism}}.
3. **Simplicity.** No new service, no new datastore and no new abstraction layer
   without a written justification in the plan. Prefer the framework's own
   feature over a wrapper — {{why this project in particular cannot afford the
   layer: team size, maintenance budget, on-call reality}}.

## Standing constraints

{{Budget, compliance regime, performance floor, supported platforms, languages
of user-facing text. Only what actually binds a decision — delete the rest.}}

## Amendments

| Date | Article | Change | Who |
| ---- | ------- | ------ | --- |
| {{YYYY-MM-DD}} | — | Ratified | {{who}} |
