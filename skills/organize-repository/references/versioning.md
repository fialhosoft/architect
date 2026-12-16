# Versioning, changelog and release

## What versioning is for

Two questions must be answerable in one command, at any time, by someone who did
not do the deploy:

1. **What is running in production right now?**
2. **What changed between that and the previous version?**

If either takes investigation, rollback becomes guesswork during an incident.
Everything below serves those two questions.

## Choosing the tool

Respect what the repo already uses. Migrating versioning tooling is disruptive
and rarely worth it — only propose it when the current setup actively fails.

| Tool | Version decided by | Fits |
|------|--------------------|------|
| **Changesets** | an intent file written by the author | Node/JS apps and monorepos; when you want the author to describe the change in their own words |
| **release-please** | conventional commit messages | any ecosystem; when commit discipline already exists and you want zero extra files |
| **semantic-release** | conventional commits, publishes immediately | libraries published on every merge |
| **Manual + tags** | a human | small internal tools where nobody consumes the version |

### Changesets

Strengths: the author writes the user-facing description at the moment they have
the context, and the bump type is explicit rather than inferred from a commit
prefix. Monorepo-aware.

Gate it in CI:

```bash
git fetch origin main:refs/remotes/origin/main
npx changeset status --since=origin/main
```

Two details that cause confusion, worth commenting in the workflow:

- `changeset --empty` does **not** satisfy `status --since` — an empty changeset
  declares no release. The escape hatch for changes that genuinely deserve no
  version is a `skip-changeset` label, not an empty file.
- Bot PRs cannot write changesets. Exempt them **by author**, not by label — a
  bot can only apply labels that already exist and nobody is there to add one.

### release-please

Strengths: nothing extra to write; the changelog comes from commits. It opens a
release PR that accumulates changes, so releasing is merging that PR.

Costs: commit messages become load-bearing infrastructure — a mistyped `feat:`
ships a minor bump. Pair it with a commit-lint check on PR titles, and remember
that with squash merges the **PR title** becomes the commit message, so that is
what must be linted.

### Where the version actually lives

Depends on what ships, and getting this wrong makes the version cosmetic:

- Deployed service: `package.json` + git tag + an endpoint exposing it, so the
  smoke test can assert the deployed version.
- Published package: the manifest is authoritative; the registry is the record.
- Mobile app: semver plus a monotonically increasing build number the stores
  require. The build number must never repeat, even across failed submissions.
- Container: an immutable tag per release. Never rely on `latest`.

## Changelog

Written for whoever consumes the software, not for the person who wrote the code.

- Good: *"Bookings can now be given a duration instead of an end time."*
- Useless: *"refactor BookingForm, extract computeEnd"*

Generate tags and GitHub Releases automatically, with the notes for that version
extracted from the changelog. A GitHub Release is what makes "what shipped when"
answerable from outside the repo, and it costs one workflow step. Copy
`templates/scripts/extract-changelog.mjs` with `release.yml` — the workflow's
"Create GitHub Release" step calls it, and it reads any `## <version>` heading.

## Release workflow ordering

```
1. quality gates (the same reusable workflow the PR ran)
2. compute the version, update the changelog, commit, tag, push
3. create the GitHub Release
4. run migrations against production
5. deploy
6. smoke test: responds · right database · right version
```

Step 2 comes before 4 and 5 deliberately. If the push of the version commit is
rejected — usually branch protection blocking the bot — the release stops with
**production untouched**. Ordering it the other way leaves a deployed version
that has no tag and no changelog entry, which is the worst possible state to
debug.

Make that failure explain itself:

```
::error::Push of the version commit to main was rejected.
Nothing was applied to production — the release stopped before migrations.
Usually this is the branch ruleset blocking the GitHub Actions bot.
Fix: allow the Actions app to bypass required checks, or push with a PAT.
Then re-run: gh workflow run release.yml
```

Use `[skip ci]` in the version commit message so the release does not retrigger
itself. Note that a push made with the default `GITHUB_TOKEN` does not trigger
workflows anyway — that is by design and is the usual loop protection.

## Prereleases

Only add a prerelease channel when someone actually consumes it: a staging tier
that must be installable, an app-store beta track, or external testers. For
branching models B and C, the staging branch publishes `X.Y.Z-rc.N` and the merge
to the production branch promotes it. Without a real consumer, a prerelease
channel is a second thing to keep working for no benefit.
