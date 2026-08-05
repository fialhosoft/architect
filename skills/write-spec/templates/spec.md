---
id: NNN
title: {{short capability name}}
tier: {{1 | 2 | 3}}
status: draft            # draft → ready → in-progress → shipped
owns: []                 # narrow globs this change lives in, e.g. ["src/upload/**"]
                         # the freshness gate uses these — "src/**" fires on every PR
created: {{YYYY-MM-DD}}
---

<!--
TEMPLATE. Delete every section that does not change a later decision — a section
kept "for completeness" is spec theater and costs the reader's attention.

Tier 1 does not need this file at all: a paragraph in the conversation and the
ac ids in the test names is the whole ceremony.
-->

# {{Title}}

## Problem

{{Who has it, how often, and what they do today instead. Not the solution.}}

## Outcome

{{What is true after this ships that is not true now. One sentence, observable.}}

## Out of scope

<!-- What a reasonable reader might assume is included and is not. This section
     is what stops scope creep being reinterpreted later as "obviously part of
     it". Do not delete it. -->

- {{thing}} — {{why not now}}

## Assumptions about the system today

<!-- Each one VERIFIED against the code, with the file and line that proves it.
     An assumption you could not verify is a [NEEDS CLARIFICATION], not an
     assumption. Building on a wrong baseline is the most expensive mistake
     available in this process. -->

- {{what the system currently does}} (`{{file}}:{{line}}`) ✓

## Acceptance criteria

<!-- EARS. Ids are permanent: never renumber, never reuse. Tests reference them
     by name and CI checks the link in both directions.

     WHEN <trigger> THE SYSTEM SHALL <observable behaviour>
     WHILE <state> THE SYSTEM SHALL <observable behaviour>
     IF <condition> THEN THE SYSTEM SHALL <observable behaviour>
     WHERE <feature present> THE SYSTEM SHALL <observable behaviour>

     One behaviour per id. Observable from outside. Include the failure paths —
     an agent given only the happy path will invent the error handling. -->

```
AC-001  WHEN {{trigger}} THE SYSTEM SHALL {{behaviour}}.
AC-002  WHILE {{state}} THE SYSTEM SHALL {{behaviour}}.
AC-003  IF {{failure condition}} THEN THE SYSTEM SHALL {{behaviour}}.
```

## Non-functional

<!-- Only what actually binds a decision: a latency budget, a limit, a quota, an
     accessibility or i18n requirement. Delete if nothing here binds. -->

## Open questions

<!-- Every ambiguity you resolved by inference belongs here as a marker. Finding
     them is the job; a clean document on a genuinely new capability usually
     means the guessing happened silently.

     plan-implementation greps for this string and refuses to run while any
     remain. Resolve them with the human, then replace with the answer. -->

- [NEEDS CLARIFICATION: {{the specific question}}]

## Decision log

<!-- Appended during planning and implementation: exceptions taken to the
     constitution, criteria dropped or added, and anything the human overruled.
     This is what stops the same disagreement from being had again in a month. -->

| Date | Decision | Why |
| ---- | -------- | --- |
