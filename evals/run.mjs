// The gates' own regression suite.
//
// Every gate in templates/scripts and templates/hooks is a claim: "this input is
// refused". Until something feeds it that input, the claim is untested — and the
// plugin's own rubric says a gate nobody has watched refuse anything scores 1.
// This repository was applying that standard to other people's repositories and
// not to itself.
//
// The fixture is built in code rather than committed as files: a committed
// fixture drifts from what the scripts expect and nobody notices until the
// suite is asserting something that stopped being true.
//
// Usage:  node evals/run.mjs [--keep]
// Exit:   0 all cases behaved   1 a gate did not

import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";

const TEMPLATES = "skills/organize-repository/templates";
const keep = process.argv.includes("--keep");

const root = mkdtempSync(join(tmpdir(), "architect-eval-"));

// Cases mutate the fixture to create the condition they test. Without an
// explicit restore between them, one case's `.architect.json` becomes the next
// case's premise and the suite starts asserting things about a fixture nobody
// described — which is how a green suite ends up proving nothing.
const baseline = new Map();
let recording = true;

const write = (path, content) => {
  mkdirSync(join(root, path, ".."), { recursive: true });
  writeFileSync(join(root, path), content);
  if (recording) baseline.set(path, content);
};

const LEDGER = join(root, ".claude", ".architect-events.jsonl");

function git(...args) {
  return execFileSync("git", args, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
}

// Files cases create that are not part of the baseline. Restoring the baseline
// alone would leave them behind, and a `.mcp.json` written by one case would
// quietly become the premise of every manifest case after it.
const EXTRAS = [
  ".mcp.json", ".claude/launch.json", ".claude/evidence", ".claude/.architect-state.json",
  "CHANGELOG.md", "docs/architecture.md", "events",
];

const restore = () => {
  for (const [path, content] of baseline) writeFileSync(join(root, path), content);
  rmSync(LEDGER, { force: true });
  for (const extra of EXTRAS) rmSync(join(root, extra), { recursive: true, force: true });
  // Some cases check out a branch to exercise branch-name-sensitive guards
  // (guard-pr). Without resetting here, that branch would leak into every
  // case that runs after it, including ones that assume they're on main.
  git("checkout", "-q", "main");
};

/** Newest-last array of parsed ledger lines, or [] if nothing was written. */
const ledger = () =>
  existsSync(LEDGER)
    ? readFileSync(LEDGER, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
    : [];

// ---------------------------------------------------------------- fixture

mkdirSync(join(root, "scripts"), { recursive: true });
mkdirSync(join(root, ".claude/hooks"), { recursive: true });
cpSync(join(TEMPLATES, "scripts"), join(root, "scripts"), { recursive: true });
cpSync(join(TEMPLATES, "hooks"), join(root, ".claude/hooks"), { recursive: true });

write(".architect.json", JSON.stringify({
  commands: { verify: "make check" },
  productionBranch: "main",
  specs: { dir: "docs/specs", archive: "docs/specs/archive" },
  tests: { globs: ["**/*.test.ts"] },
  env: { contract: ".env.example" },
  context: { budgetTokens: 5000 },
  tiers: { 3: { paths: ["db/schema.sql", "src/auth/**"] } },
}, null, 2));

write("docs/specs/001-thing/spec.md", `---
id: 001
tier: 2
status: ready
owns: ["src/thing/**"]
---
\`\`\`
AC-001  WHEN a thing happens THE SYSTEM SHALL respond.
AC-002  IF it fails THE SYSTEM SHALL retry.
\`\`\`
`);
write("src/thing/index.ts", "export const x = process.env.THING_URL;\n");
write("src/thing/index.test.ts",
  "it('AC-001: responds', () => {});\nit('AC-002: retries', () => {});\n");
// smoke-test.mjs (stage G) reads its four variables by destructuring. Before
// env-contract saw destructuring they went unchecked; a repo with that script
// declares them like any other variable, so the fixture does too.
write(".env.example", "THING_URL=\nEXPECTED_DB_ENDPOINT=\nEXPECTED_VERSION=\nHEALTH_SECRET=\nBYPASS_SECRET=\n");
write("AGENTS.md", "# Fixture\n\nSmall on purpose.\n");
write("docs/constitution.md", `# Constitution

## Articles

1. **No unauthenticated writes** — data integrity.
2. **Migrations additive** — zero downtime.
`);
write("docs/specs/001-thing/plan.md", `## Constitution gate

| Article | Verdict | Note |
| ------- | ------- | ---- |
| 1. No unauthenticated writes | ✅ | guarded |
| 2. Migrations additive | ✅ | n/a |
`);

execFileSync("git", ["init", "-q", "-b", "main"], { cwd: root });
execFileSync("git", ["config", "user.email", "e@e.e"], { cwd: root });
execFileSync("git", ["config", "user.name", "e"], { cwd: root });
execFileSync("git", ["add", "-A"], { cwd: root });
execFileSync("git", ["commit", "-qm", "base"], { cwd: root });

// ---------------------------------------------------------------- helpers for 0.9.0 cases

const STATE = join(root, ".claude", ".architect-state.json");
const readState = () => (existsSync(STATE) ? JSON.parse(readFileSync(STATE, "utf8")) : {});
const writeState = (state) => write(".claude/.architect-state.json", JSON.stringify(state));

/** A manifest that passes manifest-check, with `overrides` merged on top. An
 *  override of `undefined` deletes the key. Written fresh per case, so no case
 *  inherits another's services. */
function writeManifest(overrides = {}) {
  const base = {
    architectVersion: "0.9.0",
    commands: { verify: "make check" },
    productionBranch: "main",
    specs: { dir: "docs/specs", archive: "docs/specs/archive" },
    tests: { globs: ["**/*.test.ts"] },
    services: { vercel: { projectId: "prj_abc123", teamId: "team_xyz" },
                neon: { projectId: "silent-tree-12345678" } },
    urls: { production: "https://app.example.com", preview: "https://app-git-{branch}.vercel.app" },
    docs: { architecture: "docs/architecture.md" },
    ui: { paths: ["src/ui/**"] },
  };
  const merged = { ...base, ...overrides };
  for (const [k, v] of Object.entries(overrides)) if (v === undefined) delete merged[k];
  write(".architect.json", JSON.stringify(merged, null, 2));
  if (!existsSync(join(root, "docs/architecture.md"))) {
    write("docs/architecture.md", "# Architecture\n\n```mermaid\nflowchart LR\n  a --> b\n```\n");
  }
}

// ---------------------------------------------------------------- helpers for 0.10.0 cases

/** Commits `files` (and deletes `removed`) on branch `name`, cut from `from`. */
function commitOn(name, from, files, removed = []) {
  git("checkout", "-qB", name, from);
  for (const [path, content] of Object.entries(files)) write(path, content);
  for (const path of removed) rmSync(join(root, path), { force: true });
  git("add", "-A");
  git("commit", "-qm", name);
}

/** Teardown: back on main with a clean tree, the case's branches gone. */
const backToMain = (...branches) => () => {
  git("checkout", "-qf", "main");
  git("clean", "-qfd");
  for (const branch of branches) git("branch", "-qD", branch);
};

// fail-to-pass needs tests that really run. node:test ships with Node, so the
// fixture needs nothing installed.
const BUGGY = "export const add = (a, b) => a - b;\n";
const FIXED = "export const add = (a, b) => a + b;\n";
const REAL_TEST =
  'import { test } from "node:test";\nimport assert from "node:assert";\nimport { add } from "./calc.mjs";\n' +
  'test("adds", () => assert.strictEqual(add(2, 2), 4));\n';
const HOLLOW_TEST =
  'import { test } from "node:test";\nimport assert from "node:assert";\nimport { add } from "./calc.mjs";\n' +
  'test("add exists", () => assert.ok(typeof add === "function"));\n';

/** A base branch where `add` is buggy, with its own manifest. */
function ftpBase(commands) {
  commitOn("ftp-base", "main", {
    ".architect.json": JSON.stringify({
      productionBranch: "main",
      specs: { dir: "docs/specs" },
      tests: { globs: ["**/*.test.mjs"] },
      commands,
    }, null, 2),
    ".gitignore": ".claude/.architect-*\n",
    "src/calc.mjs": BUGGY,
  });
}

/** AC-105: whatever the verdict, the tree is clean and holds the PR's source. */
function cleanAndFixed() {
  const left = git("status", "--porcelain").trim();
  if (left) return `working tree not restored: ${left}`;
  // Line endings follow the checkout's own rules (CRLF under autocrlf on
  // Windows), which is exactly what a restore must reproduce.
  const now = readFileSync(join(root, "src/calc.mjs"), "utf8").replace(/\r\n/g, "\n");
  return now === FIXED ? null : "src/calc.mjs does not hold the PR's version after the run";
}

// ---------------------------------------------------------------- cases

const hook = (name, payload) => ({
  run: [".claude/hooks/" + name],
  stdin: JSON.stringify(payload),
});
const script = (name, ...args) => ({ run: ["scripts/" + name, ...args] });

/** expect: 0 pass · 1 domain failure · 2 the gate itself is broken.
 *  `contains` is checked against stdout+stderr. */
const cases = [
  // --- trace-check ------------------------------------------------------
  { name: "trace-check: fully traced", ...script("trace-check.mjs"), expect: 0 },
  {
    name: "trace-check: criterion with no test",
    setup: () => write("src/thing/index.test.ts", "it('AC-001: responds', () => {});\n"),
    ...script("trace-check.mjs"),
    expect: 1,
    contains: "AC-002 has no test",
  },
  {
    name: "trace-check: test names an id no spec declares",
    setup: () => write("src/thing/index.test.ts",
      "it('AC-001: a', () => {});\nit('AC-002: b', () => {});\nit('AC-404: ghost', () => {});\n"),
    ...script("trace-check.mjs"),
    expect: 1,
    contains: "AC-404 is referenced by a test but exists in no spec",
  },
  {
    name: "trace-check: two live specs owning one path",
    setup: () => write("docs/specs/002-other/spec.md",
      "---\nid: 002\ntier: 2\nstatus: ready\nowns: [\"src/thing/**\"]\n---\n```\nAC-010  WHEN x THE SYSTEM SHALL y.\n```\n"),
    ...script("trace-check.mjs"),
    expect: 1,
    contains: "claims the same path",
    teardown: () => rmSync(join(root, "docs/specs/002-other"), { recursive: true }),
  },
  {
    name: "trace-check: globs matching nothing is BROKEN, not a finding",
    setup: () => write(".architect.json",
      JSON.stringify({ specs: { dir: "docs/specs" }, tests: { globs: ["**/*.nope"] } })),
    ...script("trace-check.mjs"),
    expect: 2,
    contains: "matched no files",
  },
  {
    // references/ecosystems.md recommends brace globs; the gate used to match
    // the braces literally, find no tests and call the config broken.
    name: "trace-check: brace globs like **/*.{test,spec}.ts match",
    setup: () => write(".architect.json", JSON.stringify({
      specs: { dir: "docs/specs", archive: "docs/specs/archive" },
      tests: { globs: ["**/*.{test,spec}.{ts,tsx}"] },
    })),
    ...script("trace-check.mjs"),
    expect: 0,
  },
  {
    name: "trace-check: a second spec restarting at AC-001 is refused, with the next free id",
    setup: () => write("docs/specs/002-again/spec.md",
      "---\nid: 002\ntier: 2\nstatus: ready\n---\n```\nAC-001  WHEN x THE SYSTEM SHALL y.\n```\n"),
    ...script("trace-check.mjs"),
    expect: 2,
    contains: "starting at AC-003",
    teardown: () => rmSync(join(root, "docs/specs/002-again"), { recursive: true }),
  },

  // --- env-contract -----------------------------------------------------
  { name: "env-contract: declared and read", ...script("env-contract.mjs"), expect: 0 },
  {
    name: "env-contract: read but not declared",
    setup: () => write("src/thing/index.ts",
      "export const a = process.env.THING_URL;\nexport const b = process.env.SECRET_TOKEN;\n"),
    ...script("env-contract.mjs"),
    expect: 1,
    contains: "SECRET_TOKEN is read by the code but not declared",
  },
  {
    name: "env-contract: destructured reads are seen",
    setup: () => write("src/thing/index.ts",
      "const { THING_URL, OTHER_KEY: other = 'x' } = process.env;\nexport { THING_URL, other };\n"),
    ...script("env-contract.mjs"),
    expect: 1,
    contains: "OTHER_KEY is read by the code but not declared",
  },
  {
    name: "env-contract: process.env passed whole is a warning, not silence",
    setup: () => write("src/thing/index.ts",
      "export const a = process.env.THING_URL;\nexport const env = process.env;\n"),
    ...script("env-contract.mjs"),
    expect: 0,
    contains: "passed whole",
  },
  {
    name: "env-contract: ambient vars are not findings",
    setup: () => write("src/thing/index.ts",
      "if (process.env.NODE_ENV === 'production') {}\nexport const a = process.env.THING_URL;\n"),
    ...script("env-contract.mjs"),
    expect: 0,
  },
  {
    name: "env-contract: a real value committed in the example file",
    setup: () => write(".env.example", "THING_URL=postgres://user:hunter2@db.example.com:5432/app\n"),
    ...script("env-contract.mjs"),
    expect: 1,
    contains: "real-looking value",
  },
  {
    // enforcement.md's ledger table claims the gate scripts write `gate-fail`.
    // That claim was false until this suite caught it — a script that fails a
    // PR and a script that also records why it failed are two different
    // behaviours, and only running both proves the second one.
    name: "env-contract: a failure is recorded in the event ledger",
    setup: () => write(".env.example", ""),
    ...script("env-contract.mjs"),
    expect: 1,
    ledgerContains: { kind: "gate-fail", signature: "env-contract" },
  },
  {
    name: "trace-check: a failure is recorded in the event ledger",
    setup: () => write("src/thing/index.test.ts", "it('AC-001: a', () => {});\n"),
    ...script("trace-check.mjs"),
    expect: 1,
    ledgerContains: { kind: "gate-fail", signature: "trace-check" },
  },

  // --- context-budget ---------------------------------------------------
  { name: "context-budget: within budget", ...script("context-budget.mjs"), expect: 0 },
  {
    name: "context-budget: over budget",
    setup: () => write("AGENTS.md", "# Big\n\n" + "word ".repeat(6000)),
    ...script("context-budget.mjs"),
    expect: 1,
    contains: "over the 5000 budget",
  },

  // --- guard-bash -------------------------------------------------------
  ...[
    ["git push --force origin main", "Force push blocked"],
    ["git push origin HEAD:main", "Pushing to main blocked"],
    ["cd sub && git push -f", "Force push blocked"],
    ["rm -rf ./tmp", "Recursive force delete"],
    ["cat .env", "Reading .env blocked"],
    ["bash <<EOF\nrm -rf /tmp/x\nEOF", "Recursive force delete"],
    ["sh -c 'rm -rf x'", "Recursive force delete"],
    ["cat <<EOF > a.txt\nhi\nEOF\nrm -rf ./tmp", "Recursive force delete"],
  ].map(([command, contains]) => ({
    name: `guard-bash: refuses \`${command}\``,
    ...hook("guard-bash.mjs", { tool_name: "Bash", tool_input: { command } }),
    expect: 0,
    contains,
  })),
  ...["npm test", "git push origin feat/x", "gh pr create --fill", "gh pr merge 3 --squash", "rm dist/a.js"
    // A PR body or commit message that mentions the command is data, not a
    // command: refusing it taught agents to route around the guard.
    , "gh pr create --body-file - <<'EOF'\nnever run rm -rf here\nEOF"
    , 'echo "drop the rm -rf from the script"'].map(
    (command) => ({
      name: `guard-bash: allows \`${command}\``,
      ...hook("guard-bash.mjs", { tool_name: "Bash", tool_input: { command } }),
      expect: 0,
      notContains: "permissionDecision",
    }),
  ),

  // --- guard-bash: which repository a commit lands in -------------------
  // The production-branch check used to ask CLAUDE_PROJECT_DIR. A worktree on a
  // feature branch (main checkout on main) was refused, and `git -C` walked past
  // every git rule. These cases put a worktree beside the fixture.
  ...(() => {
    const wt = `${root}-wt`;
    const addWorktree = () => git("worktree", "add", "-q", "-b", "feat/wt", wt);
    const dropWorktree = () => {
      git("worktree", "remove", "--force", wt);
      git("branch", "-q", "-D", "feat/wt");
    };
    const bash = (command, cwd) => hook("guard-bash.mjs", { tool_name: "Bash", cwd, tool_input: { command } });
    return [
      { name: "guard-bash: refuses a commit in the project root on main", ...bash("git commit -m x", root), expect: 0, contains: "You are on main" },
      {
        name: "guard-bash: allows a commit in a worktree on a feature branch",
        setup: addWorktree, teardown: dropWorktree,
        ...bash("git commit -m x", wt), expect: 0, notContains: "permissionDecision",
      },
      {
        name: "guard-bash: refuses `cd <main checkout> && git commit` from a worktree",
        setup: addWorktree, teardown: dropWorktree,
        ...bash(`cd "${root}" && git commit -m x`, wt), expect: 0, contains: "You are on main",
      },
      {
        name: "guard-bash: refuses `git -C <main checkout> commit` from a worktree",
        setup: addWorktree, teardown: dropWorktree,
        ...bash(`git -C "${root}" commit -m x`, wt), expect: 0, contains: "You are on main",
      },
      {
        name: "guard-bash: allows `git -C <worktree> commit` from the project root",
        setup: addWorktree, teardown: dropWorktree,
        ...bash(`git -C "${wt}" commit -m x`, root), expect: 0, notContains: "permissionDecision",
      },
      { name: "guard-bash: refuses `git -C . push --force`", ...bash("git -C . push --force origin feat/x", root), expect: 0, contains: "Force push blocked" },
      { name: "guard-bash: refuses `git -c x=y push origin main`", ...bash("git -c core.pager=cat push origin main", root), expect: 0, contains: "Pushing to main blocked" },
    ];
  })(),

  // --- guard-edit -------------------------------------------------------
  {
    name: "guard-edit: refuses a tier-3 path with no approved plan",
    ...hook("guard-edit.mjs", { tool_name: "Edit", tool_input: { file_path: "src/auth/session.ts" } }),
    expect: 0,
    contains: "tier-3 path",
  },
  {
    // deny() in hooks/_lib.mjs is supposed to record every refusal so
    // harness-report can say which guards have never fired. Prove the write
    // side, not just the refusal.
    name: "guard-edit: a denial is recorded in the event ledger",
    ...hook("guard-edit.mjs", { tool_name: "Edit", tool_input: { file_path: "src/auth/session.ts" } }),
    expect: 0,
    ledgerContains: { kind: "guard-deny", signature: "tier-3-no-plan" },
  },
  {
    name: "guard-bash: a denial is recorded in the event ledger",
    ...hook("guard-bash.mjs", { tool_name: "Bash", tool_input: { command: "git push --force origin main" } }),
    expect: 0,
    ledgerContains: { kind: "guard-deny", signature: "force-push" },
  },
  {
    name: "guard-edit: allows a tier-3 path once a human approved the plan",
    setup: () => {
      write("docs/specs/001-thing/plan.md", "## Approval\n- Approved by: ana on 2026-08-04\n");
      write("docs/specs/001-thing/spec.md",
        "---\nid: 001\ntier: 3\nstatus: in-progress\nowns: [\"src/thing/**\"]\n---\n```\nAC-001  WHEN a THE SYSTEM SHALL b.\n```\n");
    },
    ...hook("guard-edit.mjs", { tool_name: "Edit", tool_input: { file_path: "src/auth/session.ts" } }),
    expect: 0,
    notContains: "permissionDecision",
  },
  {
    name: "guard-edit: the template placeholder does not count as approval",
    setup: () => write("docs/specs/001-thing/plan.md", "## Approval\n- Approved by: {{who}} on {{date}}\n"),
    ...hook("guard-edit.mjs", { tool_name: "Edit", tool_input: { file_path: "src/auth/session.ts" } }),
    expect: 0,
    contains: "tier-3 path",
  },
  {
    name: "guard-edit: allows a path outside tier 3",
    ...hook("guard-edit.mjs", { tool_name: "Edit", tool_input: { file_path: "src/thing/index.ts" } }),
    expect: 0,
    notContains: "permissionDecision",
  },

  // --- guard-pr -----------------------------------------------------------
  {
    name: "guard-pr: refuses gh pr create with no notes.md at all",
    setup: () => git("checkout", "-qB", "feat/001-thing"),
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "gh pr create --fill" } }),
    expect: 0,
    // Quote-free on purpose: the deny reason travels through JSON.stringify, so
    // literal `"` in the message becomes `\"` in stdout — match around it instead.
    contains: "for spec 001 (tier 2)",
  },
  {
    name: "guard-pr: refuses with an unresolved finding in the review",
    setup: () => {
      git("checkout", "-qB", "feat/001-thing");
      write("docs/specs/001-thing/notes.md", "## Review — spec 001\nAC-001 ❌ no test\n");
    },
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "gh pr create --fill" } }),
    expect: 0,
    contains: "unresolved",
  },
  {
    name: "guard-pr: AC-108 refuses a clean review with no verification section",
    setup: () => {
      git("checkout", "-qB", "feat/001-thing");
      write("docs/specs/001-thing/notes.md", "## Review — spec 001\nAC-001 ✅ traced\n");
    },
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "gh pr create --fill" } }),
    expect: 0,
    contains: "architect:verifier",
    teardown: () => rmSync(join(root, "docs/specs/001-thing/notes.md"), { force: true }),
  },
  {
    name: "guard-pr: AC-108 refuses when the verifier found a criterion failing",
    setup: () => {
      git("checkout", "-qB", "feat/001-thing");
      write("docs/specs/001-thing/notes.md",
        "## Review — spec 001\nAC-001 ✅ traced\n\n## Verification\nAC-001 ❌ blank page after submit\n");
    },
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "gh pr create --fill" } }),
    expect: 0,
    contains: "failed when the application was used",
    teardown: () => rmSync(join(root, "docs/specs/001-thing/notes.md"), { force: true }),
  },
  {
    name: "guard-pr: allows once the review is clean and the verification passed",
    setup: () => {
      git("checkout", "-qB", "feat/001-thing");
      write("docs/specs/001-thing/notes.md",
        "## Review — spec 001\nAC-001 ✅ traced\n\n## Verification\nAC-001 ✅ responds, screenshot ok\n");
    },
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "gh pr create --fill" } }),
    expect: 0,
    notContains: "permissionDecision",
    teardown: () => rmSync(join(root, "docs/specs/001-thing/notes.md"), { force: true }),
  },
  {
    name: "guard-pr: ARCHITECT_ALLOW_UNVERIFIED_PR skips only the verification check",
    setup: () => {
      git("checkout", "-qB", "feat/001-thing");
      write("docs/specs/001-thing/notes.md", "## Review — spec 001\nAC-001 ✅ traced\n");
    },
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "gh pr create --fill" } }),
    env: { ARCHITECT_ALLOW_UNVERIFIED_PR: "1" },
    expect: 0,
    notContains: "permissionDecision",
    teardown: () => rmSync(join(root, "docs/specs/001-thing/notes.md"), { force: true }),
  },
  {
    name: "guard-pr: allows on a branch that doesn't match the spec convention",
    setup: () => git("checkout", "-qB", "misc-fix"),
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "gh pr create --fill" } }),
    expect: 0,
    notContains: "permissionDecision",
  },
  {
    name: "guard-pr: ignores non-PR bash commands entirely",
    setup: () => git("checkout", "-qB", "feat/001-thing"),
    ...hook("guard-pr.mjs", { tool_name: "Bash", tool_input: { command: "npm test" } }),
    expect: 0,
    notContains: "permissionDecision",
  },

  // --- constitution-check ---------------------------------------------------
  {
    name: "constitution-check: every article has a row",
    ...script("constitution-check.mjs", "docs/specs/001-thing"),
    expect: 0,
  },
  {
    name: "constitution-check: article 2 has no row",
    setup: () => write("docs/specs/001-thing/plan.md",
      "## Constitution gate\n| Article | Verdict | Note |\n| 1. No unauthenticated writes | ✅ | guarded |\n"),
    ...script("constitution-check.mjs", "docs/specs/001-thing"),
    expect: 1,
    contains: "no row for article(s) 2",
  },
  {
    name: "constitution-check: no gate section at all",
    setup: () => write("docs/specs/001-thing/plan.md", "## Approach\nsomething\n"),
    ...script("constitution-check.mjs", "docs/specs/001-thing"),
    expect: 1,
    contains: 'no "## Constitution gate" section',
  },
  {
    // Principle 7: the repo's language wins. A pt-BR constitution titles the
    // section "## Artigos"; the gate refused to run on it.
    name: "constitution-check: a localized articles heading is read",
    setup: () => write("docs/constitution.md",
      "# Constituição\n\n## Artigos\n\n1. **Sem escrita anônima**: integridade.\n2. **Migração aditiva**: sem parada.\n"),
    ...script("constitution-check.mjs", "docs/specs/001-thing"),
    expect: 0,
  },
  // --- manifest-check -----------------------------------------------------
  {
    name: "manifest-check: a complete manifest is consistent",
    setup: () => writeManifest(),
    ...script("manifest-check.mjs"),
    expect: 0,
  },
  {
    // The typo case is the reason the check exists: nothing here breaks, the
    // project just vanishes from the dashboard reading `services`.
    name: "manifest-check: a misspelled service key",
    setup: () => writeManifest({ services: { vercell: { projectId: "prj_abc" } } }),
    ...script("manifest-check.mjs"),
    expect: 1,
    contains: "services.vercell is not a known key",
  },
  {
    name: "manifest-check: a non-https production url",
    setup: () => writeManifest({ urls: { production: "http://app.example.com" } }),
    ...script("manifest-check.mjs"),
    expect: 1,
    contains: "must be https",
  },
  {
    name: "manifest-check: an architecture doc with no diagram",
    setup: () => {
      writeManifest();
      write("docs/architecture.md", "# Architecture\n\nTo be written.\n");
    },
    ...script("manifest-check.mjs"),
    expect: 1,
    contains: "has no ```mermaid block",
  },
  {
    name: "manifest-check: a connection string with a password in the manifest",
    setup: () => writeManifest({ urls: { production: "https://app.example.com" },
      services: { neon: { projectId: "postgres://u:hunter2@ep-x.neon.tech/db" } } }),
    ...script("manifest-check.mjs"),
    expect: 1,
    contains: "a connection string with a password",
  },
  {
    name: "manifest-check: a literal token in .mcp.json",
    setup: () => {
      writeManifest();
      write(".mcp.json", JSON.stringify({ mcpServers: { vercel: { type: "http",
        url: "https://mcp.vercel.com", headers: { Authorization: "Bearer abc123def456" } } } }));
    },
    ...script("manifest-check.mjs"),
    expect: 1,
    contains: "literal",
  },
  {
    name: "manifest-check: a ${VAR} reference in .mcp.json is fine",
    setup: () => {
      writeManifest();
      write(".mcp.json", JSON.stringify({ mcpServers: { vercel: { type: "http",
        url: "https://mcp.vercel.com", headers: { Authorization: "Bearer ${VERCEL_TOKEN}" } },
        neon: { type: "http", url: "https://mcp.neon.tech/mcp" } } }));
    },
    ...script("manifest-check.mjs"),
    expect: 0,
  },
  {
    name: "manifest-check: a remote MCP server with no type",
    setup: () => {
      writeManifest();
      write(".mcp.json", JSON.stringify({ mcpServers: { neon: { url: "https://mcp.neon.tech/mcp" } } }));
    },
    ...script("manifest-check.mjs"),
    expect: 1,
    contains: "has a url but no",
  },
  {
    name: "manifest-check: no .architect.json is BROKEN, not a finding",
    setup: () => rmSync(join(root, ".architect.json")),
    ...script("manifest-check.mjs"),
    expect: 2,
  },
  {
    name: "manifest-check: a failure is recorded in the event ledger",
    setup: () => writeManifest({ urls: { production: "http://x.example.com" } }),
    ...script("manifest-check.mjs"),
    expect: 1,
    ledgerContains: { kind: "gate-fail", signature: "manifest-check" },
  },

  // --- visual verification (track-work + stop-verify) ---------------------
  {
    name: "track-work: an edit under ui.paths records a UI edit",
    setup: () => writeManifest(),
    ...hook("track-work.mjs", { tool_name: "Edit", tool_input: { file_path: join(root, "src/ui/Button.tsx") } }),
    expect: 0,
    check: () => (readState().lastUiEditFile === "src/ui/Button.tsx" ? null : "no lastUiEditAt recorded"),
  },
  {
    name: "track-work: a browser screenshot records that someone looked",
    setup: () => writeManifest(),
    ...hook("track-work.mjs", { tool_name: "mcp__Claude_Browser__computer", tool_input: { action: "screenshot" } }),
    expect: 0,
    check: () => (readState().lastVisualAt ? null : "no lastVisualAt recorded"),
  },
  {
    name: "track-work: a non-screenshot browser action is not evidence",
    setup: () => writeManifest(),
    ...hook("track-work.mjs", { tool_name: "mcp__Claude_Browser__computer", tool_input: { action: "left_click" } }),
    expect: 0,
    check: () => (readState().lastVisualAt ? "a click was recorded as a screenshot" : null),
  },
  {
    name: "stop-verify: blocks a verified UI change nobody looked at",
    setup: () => {
      writeManifest();
      writeState({ lastEditAt: 1000, lastVerifyAt: 2000, lastUiEditAt: 1000, lastUiEditFile: "src/ui/Button.tsx" });
    },
    ...hook("stop-verify.mjs", {}),
    expect: 0,
    contains: "nobody has looked at the screen",
  },
  {
    name: "stop-verify: allows once a screenshot was taken after the UI edit",
    setup: () => {
      writeManifest();
      writeState({ lastEditAt: 1000, lastVerifyAt: 2000, lastUiEditAt: 1000, lastVisualAt: 1500 });
    },
    ...hook("stop-verify.mjs", {}),
    expect: 0,
    notContains: "block",
  },
  {
    name: "stop-verify: a saved capture newer than the UI edit counts as evidence",
    setup: () => {
      writeManifest();
      writeState({ lastEditAt: 1000, lastVerifyAt: 2000, lastUiEditAt: Date.now() - 60_000 });
      write(".claude/evidence/home.png", "png");
    },
    ...hook("stop-verify.mjs", {}),
    expect: 0,
    notContains: "block",
  },
  {
    name: "stop-verify: no visual requirement in a repo without ui.paths",
    setup: () => {
      writeManifest({ ui: undefined });
      writeState({ lastEditAt: 1000, lastVerifyAt: 2000, lastUiEditAt: 1000 });
    },
    ...hook("stop-verify.mjs", {}),
    expect: 0,
    notContains: "block",
  },

  // --- emit-event -----------------------------------------------------------
  {
    name: "emit-event: off by default — writes nothing without ARCHITECT_EVENTS_FILE",
    ...hook("emit-event.mjs", { hook_event_name: "Stop", session_id: "s1" }),
    expect: 0,
    check: () => (existsSync(join(root, "events")) ? "wrote an event while switched off" : null),
  },
  {
    name: "emit-event: appends repo, branch and summary when switched on",
    ...hook("emit-event.mjs", { hook_event_name: "SessionEnd", session_id: "s1" }),
    env: { ARCHITECT_EVENTS_FILE: join(root, "events", "eventos.jsonl") },
    expect: 0,
    notContains: "{",
    check: () => {
      const file = join(root, "events", "eventos.jsonl");
      if (!existsSync(file)) return "no events file written";
      const line = JSON.parse(readFileSync(file, "utf8").trim().split("\n").pop());
      const ok = line.event === "SessionEnd" && line.branch === "main" && line.summary === "base" && line.sessionId === "s1";
      return ok ? null : `unexpected line: ${JSON.stringify(line)}`;
    },
  },

  // --- extract-changelog ----------------------------------------------------
  {
    name: "extract-changelog: prints only the requested version",
    setup: () => write("CHANGELOG.md", "# Changelog\n\n## 1.1.0\n\n- newer\n\n## 1.0.0\n\n- first release\n"),
    ...script("extract-changelog.mjs", "v1.0.0"),
    expect: 0,
    contains: "- first release",
    notContains: "newer",
  },
  {
    name: "extract-changelog: a version with no section prints nothing and passes",
    setup: () => write("CHANGELOG.md", "# Changelog\n\n## 1.0.0\n\n- first\n"),
    ...script("extract-changelog.mjs", "2.0.0"),
    expect: 0,
    notContains: "first",
  },

  // --- fail-to-pass (0.10.0) ---------------------------------------------
  {
    name: "fail-to-pass: AC-101 AC-105 a regression test that fails on base is proven, tree restored",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/add", "ftp-base", { "src/calc.mjs": FIXED, "src/calc.test.mjs": REAL_TEST });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 0,
    contains: "proven",
    check: cleanAndFixed,
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-101 AC-105 a test that passes without the fix is refused, tree restored",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/add", "ftp-base", { "src/calc.mjs": FIXED, "src/calc.test.mjs": HOLLOW_TEST });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 1,
    contains: "already pass(es) on ftp-base",
    check: cleanAndFixed,
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-101 falls back to the whole suite without commands.testFiles",
    setup: () => {
      ftpBase({ test: "node --test src/*.test.mjs" });
      commitOn("fix/add", "ftp-base", { "src/calc.mjs": FIXED, "src/calc.test.mjs": REAL_TEST });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 0,
    contains: "the test suite fail(s) on ftp-base",
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-101 a fix: title marks a bug fix on any branch name",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("calc-work", "ftp-base", { "src/calc.mjs": FIXED, "src/calc.test.mjs": HOLLOW_TEST });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base", PR_TITLE: "fix(calc): add adds" },
    expect: 1,
    contains: "Not proven",
    teardown: backToMain("calc-work", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-102 a bug fix with no test change is refused",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/add", "ftp-base", { "src/calc.mjs": FIXED });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 1,
    contains: "A regression test is missing",
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-103 a feature's test that already passed on base is a warning",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("feat/add", "ftp-base", { "src/calc.mjs": FIXED, "src/calc.test.mjs": HOLLOW_TEST });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 0,
    contains: "src/calc.test.mjs already pass",
    teardown: backToMain("feat/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-104 refuses to swap files over uncommitted work",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/add", "ftp-base", { "src/calc.mjs": FIXED, "src/calc.test.mjs": REAL_TEST });
      write("src/calc.mjs", "export const add = (a, b) => a + b; // wip\n");
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 2,
    contains: "uncommitted changes",
    check: () =>
      readFileSync(join(root, "src/calc.mjs"), "utf8").includes("// wip") ? null : "the uncommitted edit was lost",
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: a docs-only change has nothing to prove",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/typo", "ftp-base", { "README.md": "# typo fixed\n" });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 0,
    contains: "nothing to prove",
    teardown: backToMain("fix/typo", "ftp-base"),
  },

  {
    name: "fail-to-pass: AC-101 a plain 'Fix …' title counts as a bug fix",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("calc-work", "ftp-base", { "src/calc.mjs": FIXED, "src/calc.test.mjs": HOLLOW_TEST });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base", PR_TITLE: "Fix add returning the difference" },
    expect: 1,
    contains: "Not proven",
    teardown: backToMain("calc-work", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-101 a fixture new in the PR stays in place, so it cannot fake a failure",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/add", "ftp-base", {
        "src/calc.mjs": FIXED,
        "src/fixtures/two.mjs": "export const two = 2;\n",
        "src/calc.test.mjs":
          'import { test } from "node:test";\nimport assert from "node:assert";\nimport { add } from "./calc.mjs";\n' +
          'import { two } from "./fixtures/two.mjs";\ntest("fixture loads", () => assert.ok(two && typeof add === "function"));\n',
      });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 1,
    contains: "Not proven",
    check: () => (git("status", "--porcelain").trim() ? "tree not restored" : null),
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: AC-105 output a test run leaves behind is not a restore failure",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/add", "ftp-base", {
        "src/calc.mjs": FIXED,
        "src/calc.test.mjs": REAL_TEST.replace(
          'import { add } from "./calc.mjs";\n',
          'import { add } from "./calc.mjs";\nimport { writeFileSync } from "node:fs";\nwriteFileSync("coverage-" + Date.now() + ".txt", "x");\n',
        ),
      });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 0,
    contains: "proven",
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "fail-to-pass: end-to-end tests (tests.e2e) are left to the verifier, with a warning",
    setup: () => {
      ftpBase({ testFiles: "node --test {files}" });
      commitOn("fix/add", "ftp-base", {
        ".architect.json": JSON.stringify({
          productionBranch: "main", specs: { dir: "docs/specs" },
          tests: { globs: ["**/*.test.mjs", "e2e/**/*.spec.mjs"], e2e: ["e2e/**"] },
          commands: { testFiles: "node --test {files}" },
        }),
        "src/calc.mjs": FIXED,
        "e2e/add.spec.mjs": "throw new Error('needs a browser');\n",
      });
    },
    ...script("fail-to-pass.mjs"),
    env: { BASE_REF: "ftp-base" },
    expect: 0,
    contains: "Only end-to-end tests changed",
    teardown: backToMain("fix/add", "ftp-base"),
  },
  {
    name: "test-integrity: renaming 'should add' to 'adds' is not a weaker test",
    setup: () => {
      commitOn("ti-base", "main", {
        "src/thing/index.test.ts":
          "it('AC-001: should respond', () => { expect(a).toBe(1); });\nit('AC-002: should retry', () => {});\n",
      });
      commitOn("feat/rename", "ti-base", {
        "src/thing/index.test.ts": "it('AC-001: responds', () => { expect(a).toBe(1); });\nit('AC-002: retries', () => {});\n",
      });
    },
    ...script("test-integrity.mjs"),
    env: { BASE_REF: "ti-base" },
    expect: 0,
    teardown: backToMain("feat/rename", "ti-base"),
  },
  {
    name: "test-integrity: method calls like model.fit( and regex.test( are not markers or tests",
    setup: () => commitOn("feat/ml", "main", {
      "src/thing/index.test.ts":
        "it('AC-001: responds', () => { model.fit(x, y); expect(/a/.test(s)).toBe(true); });\nit('AC-002: retries', () => {});\n",
    }),
    ...script("test-integrity.mjs"),
    expect: 0,
    teardown: backToMain("feat/ml"),
  },
  {
    name: "test-integrity: AC-106 a deleted test with a non-ASCII name is seen",
    setup: () => {
      commitOn("ti-base", "main", { "src/thing/ação.test.ts": "it('a', () => {});\n" });
      commitOn("feat/drop", "ti-base", {}, ["src/thing/ação.test.ts"]);
    },
    ...script("test-integrity.mjs"),
    env: { BASE_REF: "ti-base" },
    expect: 1,
    contains: "ação.test.ts: test file deleted",
    teardown: backToMain("feat/drop", "ti-base"),
  },
  {
    name: "test-integrity: AC-107 an explanation starting with 'No' is still an explanation",
    setup: () => commitOn("feat/drop", "main", {}, ["src/thing/index.test.ts"]),
    ...script("test-integrity.mjs"),
    env: { PR_BODY: "## Test changes\nNo longer needed: the thing module is removed in this PR.\n" },
    expect: 0,
    contains: "explained in the PR body",
    teardown: backToMain("feat/drop"),
  },

  // --- test-integrity (0.10.0) -------------------------------------------
  {
    name: "test-integrity: a new test file with no markers is clean",
    setup: () => commitOn("feat/more", "main", { "src/thing/more.test.ts": "it('more', () => { expect(1).toBe(1); });\n" }),
    ...script("test-integrity.mjs"),
    expect: 0,
    contains: "no test was deleted",
    teardown: backToMain("feat/more"),
  },
  {
    name: "test-integrity: AC-106 a deleted test file is refused",
    setup: () => commitOn("feat/drop", "main", {}, ["src/thing/index.test.ts"]),
    ...script("test-integrity.mjs"),
    expect: 1,
    contains: "src/thing/index.test.ts: test file deleted",
    teardown: backToMain("feat/drop"),
  },
  {
    name: "test-integrity: AC-106 a lower test count is refused",
    setup: () => commitOn("feat/fewer", "main", { "src/thing/index.test.ts": "it('AC-001: responds', () => {});\n" }),
    ...script("test-integrity.mjs"),
    expect: 1,
    contains: "test count went from 2 to 1",
    teardown: backToMain("feat/fewer"),
  },
  {
    name: "test-integrity: AC-106 an added .skip is refused",
    setup: () => commitOn("feat/skip", "main", {
      "src/thing/index.test.ts": "it('AC-001: responds', () => {});\nit.skip('AC-002: retries', () => {});\n",
    }),
    ...script("test-integrity.mjs"),
    expect: 1,
    contains: "adds a skip/only/disable marker",
    teardown: backToMain("feat/skip"),
  },
  {
    name: "test-integrity: AC-106 xUnit [Fact(Skip = ...)] and lost Assert calls are seen",
    setup: () => {
      commitOn("ti-base", "main", {
        "tests/RouteTests.test.ts":
          "[Fact]\npublic void Adds() { Assert.Equal(4, Add(2, 2)); }\n[Fact]\npublic void Keeps() { Assert.True(ok); }\n",
      });
      commitOn("feat/cs", "ti-base", {
        "tests/RouteTests.test.ts":
          "[Fact]\npublic void Adds() { }\n[Fact(Skip = \"flaky\")]\npublic void Keeps() { Assert.True(ok); }\n",
      });
    },
    ...script("test-integrity.mjs"),
    env: { BASE_REF: "ti-base" },
    expect: 1,
    check: (out) =>
      out.includes("adds a skip/only/disable marker") && out.includes("assertions went from 2 to 1")
        ? null
        : "expected both the Skip marker and the lost Assert.Equal",
    teardown: backToMain("feat/cs", "ti-base"),
  },
  {
    name: "test-integrity: AC-106 removed assertions are refused",
    setup: () => {
      commitOn("ti-base", "main", {
        "src/thing/index.test.ts":
          "it('AC-001: responds', () => { expect(a).toBe(1); });\nit('AC-002: retries', () => { expect(b).toBe(2); });\n",
      });
      commitOn("feat/weaker", "ti-base", {
        "src/thing/index.test.ts": "it('AC-001: responds', () => {});\nit('AC-002: retries', () => {});\n",
      });
    },
    ...script("test-integrity.mjs"),
    env: { BASE_REF: "ti-base" },
    expect: 1,
    contains: "assertions went from 2 to 0",
    teardown: backToMain("feat/weaker", "ti-base"),
  },
  {
    name: "test-integrity: AC-107 an explained test change passes as a warning",
    setup: () => commitOn("feat/drop", "main", {}, ["src/thing/index.test.ts"]),
    ...script("test-integrity.mjs"),
    env: { PR_BODY: "## Summary\nx\n\n## Test changes\nThe thing module is removed in this PR, so its tests go with it.\n\n## Checklist\n" },
    expect: 0,
    contains: "explained in the PR body",
    teardown: backToMain("feat/drop"),
  },
  {
    name: "test-integrity: AC-107 the heading in the repository's language counts",
    setup: () => commitOn("feat/drop", "main", {}, ["src/thing/index.test.ts"]),
    ...script("test-integrity.mjs"),
    env: { PR_BODY: "## O que muda\nx\n\n## Mudanças nos testes\nO módulo thing sai neste PR, então os testes dele saem junto.\n" },
    expect: 0,
    contains: "explained in the PR body",
    teardown: backToMain("feat/drop"),
  },
  {
    name: "test-integrity: AC-107 a placeholder is not an explanation",
    setup: () => commitOn("feat/drop", "main", {}, ["src/thing/index.test.ts"]),
    ...script("test-integrity.mjs"),
    env: { PR_BODY: "## Test changes\n<!-- Why did a test get weaker? -->\nnone\n" },
    expect: 1,
    contains: "does not say why",
    teardown: backToMain("feat/drop"),
  },
];

// ---------------------------------------------------------------- runner

let failed = 0;
recording = false; // from here on, writes are case setup, not fixture

// Never inherit the developer's own event sink: a machine with
// ARCHITECT_EVENTS_FILE set (that is the point of the variable) would otherwise
// receive the suite's fake events in the real dashboard feed.
const {
  ARCHITECT_EVENTS_FILE: _ignored, ARCHITECT_SKIP_STOP: _s, ARCHITECT_SKIP_VISUAL: _v,
  ARCHITECT_ALLOW_UNREVIEWED_PR: _r, ARCHITECT_ALLOW_UNVERIFIED_PR: _u,
  // The PR gates read these from CI; a developer shell that happens to export
  // one would otherwise decide a case's verdict.
  BASE_REF: _b, PR_TITLE: _t, PR_BODY: _p, GITHUB_HEAD_REF: _h, GITHUB_STEP_SUMMARY: _g,
  ...baseEnv
} = process.env;

for (const testCase of cases) {
  restore();
  if (testCase.setup) testCase.setup();

  let status = 0;
  let output = "";
  try {
    output = execFileSync(process.execPath, testCase.run, {
      cwd: root,
      input: testCase.stdin ?? "",
      encoding: "utf8",
      env: { ...baseEnv, CLAUDE_PROJECT_DIR: root, ...(testCase.env ?? {}) },
      stdio: ["pipe", "pipe", "pipe"],
    });
  } catch (error) {
    status = error.status ?? -1;
    output = `${error.stdout ?? ""}${error.stderr ?? ""}`;
  }

  const problems = [];
  if (status !== testCase.expect) problems.push(`exit ${status}, expected ${testCase.expect}`);
  if (testCase.contains && !output.includes(testCase.contains)) {
    problems.push(`output did not contain "${testCase.contains}"`);
  }
  if (testCase.notContains && output.includes(testCase.notContains)) {
    problems.push(`output unexpectedly contained "${testCase.notContains}"`);
  }
  if (testCase.check) {
    const problem = testCase.check(output);
    if (problem) problems.push(problem);
  }
  if (testCase.ledgerContains) {
    const events = ledger();
    const found = events.some(
      (e) => e.kind === testCase.ledgerContains.kind && e.signature === testCase.ledgerContains.signature,
    );
    if (!found) {
      problems.push(
        `ledger has no ${testCase.ledgerContains.kind}/${testCase.ledgerContains.signature} ` +
          `(${events.length} event(s) recorded: ${events.map((e) => `${e.kind}:${e.signature}`).join(", ") || "none"})`,
      );
    }
  }

  if (problems.length > 0) {
    failed++;
    console.error(`  FAIL  ${testCase.name}`);
    for (const problem of problems) console.error(`        ${problem}`);
    if (output.trim()) console.error(`        got: ${output.trim().split("\n")[0].slice(0, 160)}`);
  } else {
    console.log(`  ok    ${testCase.name}`);
  }

  if (testCase.teardown) testCase.teardown();
}

if (!keep) rmSync(root, { recursive: true, force: true });
else console.log(`\nfixture kept at ${root}`);

console.log(`\n${cases.length - failed}/${cases.length} gate behaviours confirmed.`);
if (failed > 0) {
  console.error(`${failed} gate(s) did not behave as claimed.`);
  process.exit(1);
}
