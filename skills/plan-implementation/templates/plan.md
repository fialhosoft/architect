<!--
TEMPLATE. One page. Read twice: once by a human deciding whether to approve,
once by an agent implementing it. Both are looking for decisions, not prose.
-->

# Plan — spec {{NNN}} {{title}}

## Approach

{{A few sentences on how this gets built.}}

**Rejected:** {{the alternative}} — {{why not}}.

<!-- The rejected option is the load-bearing part. Without it recorded, the next
     agent proposes it again, and someone spends an afternoon re-deciding. -->

## Constitution gate

<!-- One row per article. Do not mark an article compliant you did not check —
     a gate that always shows green is not a gate. -->

| Article | Verdict | Note |
| ------- | ------- | ---- |
| {{1. …}} | ✅ / ⚠️ exception / ❌ | {{how it complies}} |

### Exception log

<!-- Delete if empty. An exception that cannot be argued this concretely is not
     an exception — it is the plan being wrong. -->

**Article {{n}} — {{what it says}}.**
{{What this plan does instead.}}
- Why the compliant version does not work: {{concrete}}
- Considered instead: {{option}} — {{why rejected}}
- Cost of the exception: {{what is now harder to maintain}}

## Files

| File | Change | Why |
| ---- | ------ | --- |
| `{{path}}` | new / modified / deleted | {{one line}} |

## Data model and contracts

<!-- Exact shape of any schema, API or event change, and whether it is additive.
     Delete if nothing changes. Expand/contract always — a destructive migration
     plus a rolling deploy means the old code runs against the new schema. -->

## Risks

<!-- What can go wrong at runtime, for users. Not what can go wrong while
     coding. -->

- {{risk}} → {{mitigation, or "accepted, because …"}}

## Rollback

<!-- Required for tier 3. "Revert the commit" is not a rollback once a migration
     has run: say what happens to data written under the new behaviour. -->

{{How to get back to the previous state, and what is not recoverable.}}

## Approval

<!-- Tier 3 does not proceed without an explicit yes recorded here. -->

- Tier: {{n}}
- Approved by: {{who}} on {{date}} — or: not required at this tier
