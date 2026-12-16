# The manifest, and what reads it from outside — stage M

`.architect.json` started as this plugin's own config. Since 0.9.0 it is also an
**interface**: a dashboard outside the repository reads it to show every
project's state live — which services it runs on, where it is deployed, how it
is built — without copying any of that state into a second place that would go
stale. Stage M fills in the parts of the manifest that tool reads, plus the
three files that let an agent *reach* those services and *see* the app:
`.mcp.json`, `.claude/launch.json` and the architecture document.

Stage M needs no secrets and no platform features. It belongs with the floor
(I, A, B, J): apply it right after A.

## The fields

Everything below is optional except `architectVersion`. Write a field only when
the audit found the real value; a guessed project id is worse than none,
because the dashboard will show it with confidence.

```jsonc
{
  "architectVersion": "0.9.0",

  // Which hosted services this repository runs on, by IDENTIFIER. An id grants
  // nothing on its own — CI already passes these as `vars.*`, not secrets.
  // Tokens, passwords and connection strings never go here.
  "services": {
    "vercel":     { "projectId": "prj_…", "projectName": "app", "teamId": "team_…" },
    "neon":       { "projectId": "word-word-12345678", "projectName": "app",
                    "productionBranch": "main", "region": "aws-sa-east-1" },
    "cloudflare": { "accountId": "<32 hex>", "zones": ["example.com"],
                    "workers": ["api"], "pages": ["site"] },
    "wordpress":  { "siteUrl": "https://example.com", "adminUrl": "https://example.com/wp-admin" }
  },

  // Where people see it. `preview` may carry {pr} or {branch} for the part
  // that varies per pull request.
  "urls": {
    "production": "https://app.example.com",
    "staging":    "https://staging.example.com",
    "preview":    "https://app-git-{branch}-team.vercel.app"
  },

  // Documents the dashboard links to. `architecture` must contain a
  // ```mermaid block — the dashboard renders the first one.
  "docs": { "architecture": "docs/architecture.md", "deploy": "docs/DEPLOY.md" },

  // Which files are UI, and where screenshots land. Enables the Stop gate's
  // visual check (references/enforcement.md). Leave out in repos with no UI.
  "ui": { "paths": ["src/app/**", "src/components/**"], "evidenceDir": ".claude/evidence" }
}
```

| Field | Where the value comes from |
| ----- | -------------------------- |
| `services.vercel.projectId` / `teamId` | `.vercel/project.json` (`projectId`, `orgId`), or Vercel → Settings |
| `services.neon.projectId` | the `NEON_PROJECT_ID` repository variable, or Neon console → Settings |
| `services.cloudflare.*` | `wrangler.toml` / `wrangler.jsonc` (`name`, `account_id`, routes) |
| `services.wordpress.siteUrl` | the site itself — ask if the repo does not say |
| `urls.production` | `vars.PRODUCTION_URL`, the host's domains, or the README |
| `urls.preview` | the preview workflow's comment, or the host's preview URL pattern |

`manifest-check.mjs` enforces the shape in `quality.yml` (stage C) and in the
repository's verify command. It fails on: an unknown key under `services` or
`urls` (typos are the common case, and a typo hides the project from the
dashboard instead of breaking anything here), a non-https URL, a `docs` path
that does not exist, an architecture doc with no diagram, and anything that
looks like a credential anywhere in the file. It is the executable form of this
section — when the two disagree, fix whichever is wrong in the same change.

## `.mcp.json` — the services, reachable by the agent

Commit `.mcp.json` at the root with **only** the servers for services declared
in `services`, from `templates/mcp.json`. Every server there is the provider's
own hosted endpoint, authenticated by OAuth inside the session (`/mcp` →
Authenticate), which is what makes the file safe to commit: it contains no
credential.

| Service | Server | Notes |
| ------- | ------ | ----- |
| Vercel | `https://mcp.vercel.com` | |
| Neon | `https://mcp.neon.tech/mcp` | labelled preview by Neon; `?readonly=true` restricts it |
| Cloudflare | `https://mcp.cloudflare.com/mcp` | product-specific servers also exist at `*.mcp.cloudflare.com/mcp` |
| UI repos | Playwright MCP (`npx @playwright/mcp@latest`) | local, for the visual check |

The template has no WordPress server on purpose: choose one with the human,
since whatever server it is will hold write access to a live site, and that is
not a default to pick on someone's behalf.

Every remote entry needs `"type": "http"`: Claude Code reads a `url` with no
`type` as a stdio server and fails to start it with an error that does not say
why. `manifest-check.mjs` refuses that, and refuses any literal token,
`Authorization` header or secret-named value — reference `${VAR}` instead and
keep the value in the environment. A declared service with no server is
reported as a note, not a failure: the human may have declined it.

## `.claude/launch.json` — the app, startable by the agent

For any repository with a web UI, write `.claude/launch.json` from
`templates/launch.json` with the **real** dev command and port — run it once
first. The Claude desktop app's built-in browser starts that configuration and
opens it, which is how the agent looks at the screen locally. A launch config
pointing at a script that does not exist sends the visual check to an error
page, and the agent may well screenshot that and call it evidence.

## The architecture document

Write `docs.architecture` from `templates/docs/architecture.md`, from what the
audit found: the app, its data store, every external service in `services`,
and the delivery path the pipeline actually implements. Draw what exists, not
the intended architecture. Name it `docs/architecture.md`, or
`docs/arquitetura.md` in a Portuguese repository — the manifest field carries
the path, so the dashboard never guesses.

## The event hook — telling the dashboard the moment work ends

`emit-event.mjs` (stage L wires it, on `Stop` and `SessionEnd`) appends one JSON
line — repo, remote, branch, head, last commit subject, uncommitted file count,
session id — to the file named by `ARCHITECT_EVENTS_FILE`. **Unset, it does
nothing**, and it is unset by default.

The path is personal, so it is never in a committed file. Set it once per
machine, in the `env` block of `~/.claude/settings.json`:

```json
{ "env": { "ARCHITECT_EVENTS_FILE": "C:/Users/<you>/dashboard/events.jsonl" } }
```

That one variable turns the hook on in every repository that has it wired.
`Stop` fires at the end of each turn and `SessionEnd` when a session closes; the
`event` field tells them apart. The hook never blocks and never writes to
stdout — bookkeeping that could stop a turn would cost more than the dashboard
it feeds.

## Second runs

On `/upgrade` to 0.9.0, fill only what the audit can establish now. A repository
with no hosted services gets no `services` key at all — an empty object would
tell the dashboard "audited, found nothing", which is a claim.
