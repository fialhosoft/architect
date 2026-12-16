<!--
TEMPLATE — written by organize from the audit, never left with placeholders.
Save as the path in .architect.json `docs.architecture` (docs/architecture.md,
or docs/arquitetura.md in a Portuguese repository) and write it in the repo's
language.

A dashboard outside the repository renders the FIRST ```mermaid block of this
file. manifest-check.mjs fails when the file has none. Draw what exists, from
the audit — not the target architecture, and not a service the repo might use
one day. Delete every node that does not apply.
-->

# Architecture — {{project}}

{{One paragraph: what this ships and who uses it.}}

```mermaid
flowchart LR
  user([User]) --> app["{{app}} — {{framework}}"]
  app --> db[("{{database}} — {{provider}}")]
  app --> ext["{{external service}}"]

  subgraph delivery [Delivery]
    pr[Pull request] --> ci[CI: quality]
    ci --> preview["Preview + isolated DB branch"]
    merge[Merge to {{productionBranch}}] --> release[Release: migrations → deploy → smoke test]
  end

  release --> app
```

## Components

| Component | Where it runs | Owner of its data |
| --------- | ------------- | ----------------- |
| {{app}} | {{Vercel project / host}} | {{database}} |

## Environments

| Environment | URL | Database |
| ----------- | --- | -------- |
| Production | {{urls.production}} | {{production branch}} |
| Preview | {{urls.preview}} | {{per-PR branch}} |

## Decisions worth knowing

<!-- The two or three choices a newcomer would otherwise undo. Link the
     constitution article or the spec where each was made. -->
