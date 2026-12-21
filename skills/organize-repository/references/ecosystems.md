# Detecting the ecosystem

The plugin ships **one** set of templates, not one per language. Everything
variable — install, lint, test, build, the CI setup step, where tests live — is
detected once and written into `.architect.json`. Templates then reference
`{{commands.*}}`.

This is a token decision as much as a design one. Four parallel template trees
would quadruple what an agent reads to set up one repository, and three of the
four would be stale within a year because nobody exercises them.

## Detect from the manifest, not from file extensions

A repo with one `.py` script and a `package.json` is a Node repo. Read the
manifest; extensions lie.

| Manifest present | Ecosystem | Package manager |
|------------------|-----------|-----------------|
| `pnpm-lock.yaml` | node | pnpm |
| `bun.lockb` / `bun.lock` | node | bun |
| `yarn.lock` | node | yarn |
| `package-lock.json` / `package.json` | node | npm |
| `uv.lock` | python | uv |
| `poetry.lock` | python | poetry |
| `Pipfile.lock` | python | pipenv |
| `pyproject.toml` / `requirements.txt` | python | pip |
| `go.mod` | go | go |
| `Cargo.toml` | rust | cargo |
| `build.gradle{,.kts}` | jvm | gradle |
| `pom.xml` | jvm | maven |
| `*.csproj` / `*.sln` | dotnet | dotnet |
| `Gemfile.lock` | ruby | bundler |
| `composer.json` | php | composer |
| `mix.exs` | elixir | mix |
| `pubspec.yaml` | dart | flutter / dart |
| `Package.swift` | swift | swift |

More than one hit means a **polyglot repo**. Do not pick a winner: record each
one with its root path, and generate a `verify` that runs them in sequence.

## Commands per ecosystem

Starting points. **Read the manifest's own scripts first** — a repo that defines
`make check` or a `scripts` block has already answered this, and its answer wins.

| Ecosystem | install | lint | types | test | build |
|-----------|---------|------|-------|------|-------|
| node | `<pm> install --frozen-lockfile` | `<pm> run lint` | `<pm> run typecheck` | `<pm> test` | `<pm> run build` |
| python (uv) | `uv sync --locked` | `uv run ruff check .` | `uv run mypy .` | `uv run pytest -q` | `uv build` |
| python (poetry) | `poetry install --no-root` | `poetry run ruff check .` | `poetry run mypy .` | `poetry run pytest -q` | `poetry build` |
| go | `go mod download` | `golangci-lint run` | `go vet ./...` | `go test ./...` | `go build ./...` |
| rust | `cargo fetch --locked` | `cargo clippy -- -D warnings` | `cargo check` | `cargo test` | `cargo build --release` |
| jvm (gradle) | `./gradlew --version` | `./gradlew check -x test` | — | `./gradlew test` | `./gradlew build -x test` |
| jvm (maven) | `mvn -B dependency:go-offline` | `mvn -B checkstyle:check` | — | `mvn -B test` | `mvn -B package -DskipTests` |
| dotnet | `dotnet restore` | `dotnet format --verify-no-changes` | — | `dotnet test` | `dotnet build -c Release` |
| ruby | `bundle install` | `bundle exec rubocop` | — | `bundle exec rspec` | — |
| php | `composer install --no-interaction` | `composer exec phpcs` | `composer exec phpstan` | `composer exec phpunit` | — |
| elixir | `mix deps.get` | `mix format --check-formatted` | `mix dialyzer` | `mix test` | `mix compile --warnings-as-errors` |
| dart | `flutter pub get` | `dart format --set-exit-if-changed .` | `dart analyze` | `flutter test` | `flutter build <target>` |
| swift | `swift package resolve` | `swiftlint` | — | `swift test` | `swift build -c release` |

**`commands.testFiles`** (since 0.10.0) runs only the named test files, with a
`{files}` placeholder. `fail-to-pass.mjs` uses it to say *which* new test
failed without the fix; without it the gate runs `commands.test` once, which
still works but reports for the suite as a whole.

| Ecosystem | `testFiles` |
|-----------|-------------|
| node (vitest) | `npx vitest run {files}` |
| node (jest) | `npx jest {files}` |
| node (node:test) | `node --test {files}` |
| python | `<runner> pytest -q {files}` |
| rust, go, jvm, dotnet | leave it out: tests are not addressed by file; the suite fallback applies |

`—` means the ecosystem folds that step into another. **Do not invent a command
to fill a column.** A `verify` that runs a non-existent target fails for a reason
that has nothing to do with the code, which is exactly the broken-gate failure
mode the whole plugin is built against.

**Verify every command by running it** before writing it into `.architect.json`.
This is not optional; it is the single most common way a generated setup is
useless.

## Test globs

`trace-check` needs to know which files are tests. Defaults:

| Ecosystem | `tests.globs` |
|-----------|---------------|
| node | `["**/*.{test,spec}.{ts,tsx,js,jsx,mjs}", "e2e/**/*.{ts,js}"]` |
| python | `["**/test_*.py", "**/*_test.py", "tests/**/*.py"]` |
| go | `["**/*_test.go"]` |
| rust | `["tests/**/*.rs", "src/**/*.rs"]` (unit tests live inline) |
| jvm | `["src/test/**/*.{java,kt}"]` |
| dotnet | `["**/*Tests/**/*.cs", "**/*Test.cs"]` |
| ruby | `["spec/**/*_spec.rb", "test/**/*_test.rb"]` |
| php | `["tests/**/*Test.php"]` |
| elixir | `["test/**/*_test.exs"]` |
| dart | `["test/**/*_test.dart"]` |
| swift | `["Tests/**/*.swift"]` |

Confirm the glob matches real files. `trace-check` exits 2 when it matches
nothing, on purpose — a traceability gate scanning zero files reports success
while checking nothing.

## The CI setup step

The only genuinely ecosystem-specific block in the workflow templates. Everything
after it runs `{{commands.*}}`.

| Ecosystem | Setup |
|-----------|-------|
| node | `actions/setup-node@v5` with `node-version` + `cache: <pm>` |
| python | `astral-sh/setup-uv@v5`, or `actions/setup-python@v5` with `cache: pip` |
| go | `actions/setup-go@v5` with `cache: true` |
| rust | `dtolnay/rust-toolchain@stable` + `Swatinem/rust-cache@v2` |
| jvm | `actions/setup-java@v4` with `distribution: temurin`, `cache: gradle\|maven` |
| dotnet | `actions/setup-dotnet@v4` |
| ruby | `ruby/setup-ruby@v1` with `bundler-cache: true` |
| php | `shivammathur/setup-php@v2` |
| elixir | `erlef/setup-beam@v1` |
| dart | `subosito/flutter-action@v2` |
| swift | preinstalled on macOS runners; `swift-actions/setup-swift@v2` on Linux |

Pin third-party actions to a commit SHA when they will see repository secrets.
GitHub-owned `actions/*` may be pinned to a major tag.

## Install the environment contract with stage C

Copy `templates/scripts/env-contract.mjs` to `scripts/env-contract.mjs` and wire
it into `quality.yml` whenever that file is generated — see `cicd.md`'s script
checklist. It matches how seventeen runtimes read the environment (`os.environ`,
`os.Getenv`, `process.env`, `ENV[]`...), so this is the one repository-hygiene
script that needs no ecosystem branch at all.

Set `env.contract` in `.architect.json` to whichever file already lists the
project's variables (`.env.example` is the default). If none exists, create one
by reading every place the code calls into the environment — the script will
tell you what it found on its first run either way.

## The gate scripts stay Node, in every ecosystem

`trace-check`, `spec-freshness`, `env-contract` and the hooks are `.mjs` whatever
the project is written in. This is deliberate:

- **Their logic is already language-agnostic.** They read globs, markdown and a
  git diff. Nothing in them knows what the project compiles to.
- **GitHub-hosted runners ship Node preinstalled** on every image, regardless of
  the project's language, so CI needs no extra setup step for them.
- One implementation is one thing to keep correct. Five ports would drift, and
  the drifted ones would fail open without anyone noticing.

Local hooks on a machine with no Node fail open and say so — the CI copy of each
check is what makes the rule real. That is the standing rule from
`enforcement.md`, and it is what makes this trade-off acceptable rather than a
hole.

If the project genuinely cannot depend on Node even in CI, say so in the handoff
and generate the checks as workflow steps in the project's own language instead
of pretending they were installed.

## Non-code repositories

Documentation sites, infrastructure, data pipelines and content repos have no
`build` and often no `test`. Do not synthesize them.

`verify` becomes whatever real check exists — a link checker, `terraform
validate`, a schema lint, `markdownlint`. If nothing exists, say the testing axis
scores 0 and offer the smallest real check rather than scaffolding a test
framework nobody asked for.
