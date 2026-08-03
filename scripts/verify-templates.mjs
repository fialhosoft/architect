// This repository ships templates, not an application, so "does it work" means
// "would every file we generate be valid where it lands".
//
// The failure this exists to prevent: a plugin release that writes a syntax
// error into someone else's repository. Nobody reads generated scaffolding
// twice, so a broken template is discovered by the person it breaks, weeks
// later, in a repo that is not this one.
//
// Usage:  node scripts/verify-templates.mjs
// Exit:   0 all good   1 a template is broken

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, extname } from "node:path";
import { execFileSync } from "node:child_process";

const failures = [];
const checked = { mjs: 0, json: 0, frontmatter: 0, workflows: 0 };

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, files);
    else files.push(full);
  }
  return files;
}

const all = walk(".");

// 1. Every shipped script must parse. `node --check` catches what a reviewer
//    reading markdown never will.
for (const file of all.filter((f) => extname(f) === ".mjs")) {
  checked.mjs++;
  try {
    execFileSync(process.execPath, ["--check", file], {
      stdio: ["ignore", "ignore", "pipe"],
    });
  } catch (error) {
    failures.push(`${file}: ${(error.stderr ?? "").toString().split("\n")[1] ?? "syntax error"}`);
  }
}

// 2. Every JSON we ship must parse — including the settings template, which is
//    written verbatim into a target repo and silently disables the whole
//    permissions layer if malformed.
for (const file of all.filter((f) => extname(f) === ".json")) {
  checked.json++;
  try {
    JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    failures.push(`${file}: ${error.message}`);
  }
}

// 3. Skills and agents are only discoverable through their frontmatter. A
//    missing description means the skill exists and never fires — the most
//    expensive kind of broken, because everything looks installed.
for (const file of all) {
  const isSkill = file.endsWith(`skills${join("/", "")}`) === false && file.endsWith("SKILL.md");
  const isAgent = file.includes(join("agents", "")) && extname(file) === ".md";
  const isCommand = file.includes(join("commands", "")) && extname(file) === ".md";
  if (!isSkill && !isAgent && !isCommand) continue;
  if (file.includes(join("templates", ""))) continue; // templates carry placeholders

  checked.frontmatter++;
  const text = readFileSync(file, "utf8");
  const block = text.match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  if (!block) {
    failures.push(`${file}: no frontmatter — it will never be discovered`);
    continue;
  }
  if (!/^description:\s*\S/m.test(block)) {
    failures.push(`${file}: no description — nothing decides when to load it`);
  }
  if ((isSkill || isAgent) && !/^name:\s*\S/m.test(block)) {
    failures.push(`${file}: no name`);
  }
}

// 4. The script-injection rule this plugin audits other repositories for. A
//    template violating it would plant a remote-execution path in every repo
//    organized afterwards.
for (const file of all.filter((f) => f.endsWith(".yml") || f.endsWith(".yaml"))) {
  checked.workflows++;
  const lines = readFileSync(file, "utf8").split("\n");
  let inRun = false;
  let runIndent = 0;
  lines.forEach((line, i) => {
    const runMatch = line.match(/^(\s*)(-\s+)?run:\s*\|?/);
    if (runMatch) {
      inRun = true;
      runIndent = runMatch[1].length;
      return;
    }
    if (inRun && line.trim() && line.search(/\S/) <= runIndent) inRun = false;
    if (!inRun) return;
    for (const [, field] of line.matchAll(/\$\{\{\s*(github\.event\.[\w.]+)/g)) {
      // Numeric ids and SHAs cannot carry shell metacharacters: GitHub generates
      // them. Everything a human can type — title, body, branch name, login,
      // label — can, and is substituted into the script before the shell parses
      // it. Flagging the safe ones too would make this check cry wolf, and a
      // check people learn to ignore protects nothing.
      if (/\.(number|id|sha)$/.test(field)) continue;
      failures.push(
        `${file}:${i + 1}: ${field} inside a run: block. The expression is ` +
          `substituted before the shell parses it, so backticks or $(…) in that ` +
          `value execute on the runner. Pass it through env: instead.`,
      );
    }
  });
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`::error::${failure}`);
  console.error(`\n${failures.length} problem(s).`);
  process.exit(1);
}

console.log(
  `Templates verified: ${checked.mjs} scripts parse, ${checked.json} JSON files parse, ` +
    `${checked.frontmatter} skills/agents/commands have discoverable frontmatter, ` +
    `${checked.workflows} workflows are free of run-block injection.`,
);
