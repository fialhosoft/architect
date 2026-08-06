# The constitution

The one document that says what the project is *for*.

Without it an agent can only comply, because there is no standard to weigh a
request against. Every "the AI should push back when I'm about to do something
counterproductive" reduces to this: counterproductive *relative to what?* The
constitution is the answer, written down once, so the judgement is repeatable
instead of depending on which agent happens to be in the session.

It is also short. Forty lines that get read beat four hundred that do not.

## Why a separate file and not a section of `AGENTS.md`

Different lifecycles. `AGENTS.md` changes whenever the stack, the commands or the
directory layout changes — often, and casually. The constitution changes rarely,
and each change deserves a deliberate amendment with a date and a reason.

Merge them and the important part gets edited in passing, in a commit about
something else. Keep them apart, link from `AGENTS.md`, and an amendment stays
visible in the diff.

## Deriving the articles from the audit

Do not open a fixed list of principles and ask which ones apply. The articles come
from what the audit actually found — that is what makes them binding rather than
decorative.

| From audit axis | The article it produces |
|-----------------|-------------------------|
| 1 — identity, blast radius | the ceremony floor: what is always required before shipping |
| 3 — git flow | who merges, and what may never reach the default branch |
| 5 — data | the migration and data-loss article. Mandatory wherever a database exists |
| 6 — CI/CD | production is never held to a weaker bar than a pull request |
| 8 — testing | what must ship with a test |
| 9 — integrations | the failure-mode article: what a dead external service may and may not take down |

Plus, on nearly every project, a **simplicity article** — no new service, no new
datastore, no new abstraction layer without a written justification; prefer the
framework's own feature. It is the one an agent violates most often, because
adding a layer always looks locally reasonable.

Three to seven articles. Past seven, they stop being non-negotiable and become a
style guide, and the agent starts triaging which ones it takes seriously.

## What makes an article binding

Each one needs three parts, and fails without any of them:

1. **The rule**, stated so a violation is recognizable. "Be secure" is not an
   article. "No write endpoint ships without an authorization check" is.
2. **The mechanism** — what breaks if it is violated. This is what survives contact
   with a future agent in a hurry. A rule with no consequence attached gets
   rationalized away the first time it is inconvenient.
3. **How an exception is taken** — because articles with no escape hatch get
   violated silently. An exception is recorded in the plan's exception log
   (see `spec-driven.md`), or, if it is permanent, becomes an amendment.

Anything the CI already enforces does **not** belong here. It is a check; the
constitution is for the standards a check cannot express. Restating an automated
gate in prose creates two sources that drift — the same reason `record-learning`
deletes rung 2 prose once rung 3 exists.

## Writing "the worst outcome"

The single highest-value line in the document, and the one most often skipped.

> The worst outcome is: a resident's payment is recorded twice and we cannot tell
> which charge was real.

An agent that knows this weighs a caching change differently, questions a retry
without idempotency, and stops treating all failures as equally bad. "Downtime" is
usually not the worst outcome; silent, undetectable wrongness usually is. Push the
human past the first answer.

## The amendment log

```markdown
## Amendments
| Date | Article | Change | Who |
| 2026-03-11 | 4 | Relaxed: background jobs may write without auth, they run as system | ana |
```

Its purpose is to stop the same argument from being had twice. An article that was
deliberately relaxed reads as a mistake to the next agent unless the relaxation is
recorded — and it will helpfully propose tightening it, forever.

## Verify it is real

Before finishing, take the last three merged pull requests and check each against
the articles. If all three would have violated an article, you have written
aspiration, not constitution — either the project genuinely intends to change, or
the article is wrong. Ask which.

This is the same test the audit applies everywhere else: score the commits, not
the documentation.

## Install the completeness check alongside it

A constitution with articles nobody checks is a document, not a gate. Copy
`templates/scripts/constitution-check.mjs` to `scripts/constitution-check.mjs` —
it confirms every article got a row in a plan's `## Constitution gate` table,
which is the mechanical half of the gate `plan-implementation` and
`spec-reviewer` both perform. It cannot judge whether a ✅ was earned, only that
no article was silently skipped while filling in a checklist about one's own
plan — which is exactly the kind of self-grading this plugin distrusts
everywhere else it appears.

It is **not** wired into `quality.yml`: CI has no reliable way to know which of
possibly several in-progress specs a given push belongs to. It runs on demand,
from the two skills that already know exactly which spec is in play — see
`spec-driven.md` and `enforcement.md`'s script checklist for where the rest of
the gates live.
