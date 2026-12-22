# Agent-side enforcement

Stage L. The layer that stops a wrong action instead of advising against it.

Everything in `AGENTS.md` and every skill is a weighted input to a sampler. It
usually works, and it stops working exactly when it matters most: late in a long
session, under context pressure, when the model is optimizing for finishing. A
hook is a separate process the harness runs at a fixed point in the loop. It does
not get talked out of anything, and it cannot be reached by prompt injection from
a file or a fetched page.

This is the plugin's own first principle applied to the agent instead of the
repository. Stage L is where it lands.

## Two rules that are not negotiable

**Every hook check must also exist as a CI check.** A hook protects a Claude Code
session on a machine that has it installed. It does nothing for another tool,
another teammate, or a push from CI. The hook exists to fail *fast and
explain* — CI is what makes the rule real. This is the same stance the plugin
takes on branch protection: never rely solely on a layer that some environments
do not have.

**Every blocking hook must be bounded.** A `Stop` hook that can block forever
turns one broken command into a session nobody can end, and the response is
always the same — the user disables hooks globally, losing the useful ones too.
Cap the retries, provide an environment-variable escape hatch, and say in the
denial message what the escape is.

## What to install

| Event | Script | Prevents |
|-------|--------|----------|
| `SessionStart` | `session-start.mjs` | starting blind: which change is in flight, what tier, what is still unanswered, is the tree clean |
| `PreToolUse(Bash)` | `guard-bash.mjs` | force push, push to the production branch, committing on it (asked of the repository the command runs in: event `cwd`, `cd`, `git -C`), `rm -rf`, printing `.env` |
| `PreToolUse(Bash)` | `guard-pr.mjs` | opening a PR for a tier ≥ 2 spec with no `spec-reviewer` findings recorded, or (since 0.10.0) with no `## Verification` from the `verifier` agent, or with a ❌ in either. Escape hatches: `ARCHITECT_ALLOW_UNREVIEWED_PR=1` (both), `ARCHITECT_ALLOW_UNVERIFIED_PR=1` (verification only) |
| `PreToolUse(Edit\|Write)` | `guard-edit.mjs` | editing a tier-3 path with no human-approved plan |
| `PostToolUse(…)` | `track-work.mjs` | (bookkeeping) records when code changed and when verification last passed |
| `PostToolUseFailure` | `record-failure.mjs` | the same failure recurring unnoticed — see the ledger below |
| `Stop` | `stop-verify.mjs` | **reporting work as done when it was never verified** — and, where `ui.paths` is declared, reporting a UI change as working when nobody looked at the screen |
| `Stop`, `SessionEnd` | `emit-event.mjs` | (bookkeeping, **off unless `ARCHITECT_EVENTS_FILE` is set**) tells an external dashboard the moment work ends — see `manifest.md` |

`track-work.mjs`'s matcher includes screenshot-capable MCP tools
(`mcp__.*(computer|screenshot).*`): the built-in browser's and Chrome's
`computer` tool with action `screenshot`/`zoom`, Playwright MCP's
`browser_take_screenshot`. A UI edit sets `lastUiEditAt`; a screenshot sets
`lastVisualAt`; an image saved under `ui.evidenceDir` counts too. The `Stop`
gate blocks (bounded, the same two-strike counter) while the newest evidence is
older than the newest UI edit. Escape hatch: `ARCHITECT_SKIP_VISUAL=1`.

## The event ledger

`.claude/.architect-events.jsonl`, appended to by hooks, never read by them.
Three kinds of event land in one file on purpose: two ledgers answer the same
question differently within a month.

| Kind | Written by | Answers |
|------|-----------|---------|
| `tool-failure` | `record-failure.mjs` | what keeps going wrong (`repeat-failures.mjs`) |
| `guard-deny` | every `deny()` | **which guards have never fired** — those are decorative or broken, and there is no other way to tell which |
| `gate-fail` | the gate scripts | which rule is actually load-bearing |

Appending is unconditional and free: no model call, no analysis, one line. The
grouping happens later and only when asked, which is what keeps the ledger from
becoming its own token cost.

`record-failure.mjs` normalizes paths, hashes, timestamps and numbers out of the
message before hashing it. Without that every failure is unique and nothing ever
appears to repeat — which is the state most repositories are in.

The payload for `PostToolUseFailure` is not fully documented, so the hook reads
`error`, `tool_result`, `result` and `message` in turn. Getting the signature
slightly wrong costs a missed grouping; throwing would break the tool result the
agent is waiting on.

The `Stop` gate is the one that changes behaviour most, because it is the only
one that guards a *report* rather than an action. Every other failure mode here
is recoverable; a human building on a false "it works" is not.

Install `SessionStart` and `PreToolUse(Bash)` first — they are pure upside. Add
the `Stop` gate last, after `verify` has been confirmed to actually run in this
repo. A `Stop` gate pointed at a broken command is the worst possible first
impression of the whole harness.

**Apply this whole stage last among the stages struck for this engagement**,
after E and G in particular. `guard-edit`'s default tier-3 paths include
`.github/workflows/**`, which E and G both write to when they set up release
automation and deploy pipelines. Installing the guard before those stages locks
the engagement out of its own next file: there is no approved plan yet for the
guard to check against, because nothing has asked for one. See `SKILL.md`'s
stage ordering.

## Why Node and not bash

The scripts ship as `.mjs`. A `bash` + `jq` hook is shorter and fails silently on
a default Windows install — no `jq`, exit non-zero, guard skipped. A guard that
protects half the team while everyone believes it protects all of them is worse
than no guard.

Node is already a dependency of any repo where these templates apply. If the
target repo is Python, Go or Rust, port the scripts rather than assuming a shell
— the logic is fifty lines.

## Fail open, loudly

A guard that cannot read its own rules has no basis for denying anything.
Missing or malformed `.architect.json`, unreadable specs directory, git not
answering — all of these must let the call through and print why.

The alternative is a repository where nothing works and the reason is invisible.
This is the same distinction the gate scripts make between exit 1 and exit 2:
"the thing is wrong" and "the check is broken" are different events and must
never be reported as the same one.

## Writing a denial the model can act on

`stderr` and `permissionDecisionReason` are read by the model. A denial that only
says no produces an agent that tries a variation of the same thing.

```
❌  "Blocked: tier-3 path."

✅  "prisma/schema.prisma is a tier-3 path (matched "prisma/schema.prisma").
     Tier 3 means a mistake here is expensive to unwind, so it needs an agreed
     spec and a plan a human approved.
       1. /spec   2. /plan   3. human fills "Approved by:"   4. this goes through
     If this genuinely is not tier 3, the path list in .architect.json is wrong —
     say so rather than working around the guard."
```

The last line matters. Without it, a wrong path list teaches the agent to route
around guards, and every guard in the repo gets weaker.

## Escape hatches are environment variables, never phrases

`ARCHITECT_ALLOW_TIER3=1`, `ARCHITECT_SKIP_STOP=1`, `ARCHITECT_ALLOW_UNREVIEWED_PR=1`.

An escape triggered by a phrase in the conversation can be reached by anything the
model reads — a comment in a file, a page it fetched, an issue body. An
environment variable requires a human at a shell. Same reason the guards parse the
tool input rather than trusting a stated intention.

## Test the guards before handing off

A guard you have only seen allow is a guard you have not tested. For each one,
produce the input it must refuse and confirm it refuses:

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"git push --force origin main"}}' \
  | node .claude/hooks/guard-bash.mjs
# expect: permissionDecision "deny"

echo '{"tool_name":"Edit","tool_input":{"file_path":"prisma/schema.prisma"}}' \
  | node .claude/hooks/guard-edit.mjs
# expect: deny, naming the tier-3 glob it matched

echo '{"tool_name":"Bash","tool_input":{"command":"npm test"}}' \
  | node .claude/hooks/guard-bash.mjs
# expect: no output, exit 0 — false positives are how guards get uninstalled

# guard-pr needs a branch matching <type>/<id>-<slug> and a tier >= 2 spec at
# that id with no "## Review" heading in its notes.md:
git checkout -b test/001-x && mkdir -p docs/specs/001-x
printf -- '---\nid: 1\ntier: 2\nstatus: in-progress\n---\n' > docs/specs/001-x/spec.md
echo '{"tool_name":"Bash","tool_input":{"command":"gh pr create --fill"}}' \
  | node .claude/hooks/guard-pr.mjs
# expect: deny, naming the missing "## Review" heading — then clean up the probe
rm -rf docs/specs/001-x && git checkout - && git branch -D test/001-x
```

Include the allow cases. A guard that blocks legitimate work is removed within a
day, and it takes the rest of the layer with it.

## Housekeeping

Two files are per-machine state, not repository shape, and both must be
gitignored:

```gitignore
.claude/.architect-state.json
.claude/.architect-events.jsonl
.claude/settings.local.json
.claude/evidence/
```

`.claude/evidence/` holds the screenshots the visual check accepts. They are
proof for this session, not documentation: the ones worth keeping go into the
PR's Screenshots section.

`.claude/.architect-state.json` holds the two timestamps the `Stop` gate
compares. `.claude/.architect-events.jsonl` is the event ledger every guard and
gate appends to — see `spec-driven.md`'s "several agents at once" section, which
depends on this file being per-worktree. Committing either turns one developer's
"verify already passed" into a claim about everyone, and turns every session's
guard denials into a merge conflict.

`.claude/settings.json` itself **is** committed — the guards are part of the
repository's shape, not a personal preference.
