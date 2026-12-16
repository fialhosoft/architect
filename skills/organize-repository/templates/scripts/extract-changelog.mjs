// TEMPLATE — works as-is for any changelog whose versions are `## <version>`
// headings (Changesets, release-please, Keep a Changelog, hand-written).
//
// Prints one version's section of CHANGELOG.md, to become the body of the
// GitHub Release. `release.yml` called this script from 0.1.0 on while no stage
// installed it — every generated release pipeline failed at "Create GitHub
// Release" on its first real run. It ships now, and cicd.md's script checklist
// names it.
//
// A missing section prints nothing and exits 0: the very first release often
// has no entry yet, and the workflow falls back to a one-line body. Failing the
// release over release notes would put production behind prose.
//
// Usage:  node scripts/extract-changelog.mjs <version> [path]
// Exit:   0 printed (possibly empty)   2 called wrong

import { readFileSync, existsSync } from "node:fs";

const [version, file = "CHANGELOG.md"] = process.argv.slice(2);
if (!version) {
  console.error("Usage: node scripts/extract-changelog.mjs <version> [path]");
  process.exit(2);
}
if (!existsSync(file)) process.exit(0);

const wanted = version.replace(/^v/, "");
const lines = readFileSync(file, "utf8").split(/\r?\n/);
const heading = /^##\s+\[?v?([^\]\s]+)\]?/;

const start = lines.findIndex((line) => heading.exec(line)?.[1] === wanted);
if (start === -1) process.exit(0);

let end = lines.length;
for (let i = start + 1; i < lines.length; i++) {
  if (heading.test(lines[i])) {
    end = i;
    break;
  }
}

process.stdout.write(`${lines.slice(start + 1, end).join("\n").trim()}\n`);
