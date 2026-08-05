// This repository's single verification command — the one `.architect.json`
// names and the one CI runs. Two steps, in cost order:
//
//   1. every file we generate would be valid where it lands
//   2. every gate we ship refuses what it claims to refuse
//
// Step 2 is the one that matters. A plugin whose rubric says "a gate nobody has
// watched refuse anything scores 1" and which never tested its own gates was
// holding other repositories to a standard it did not meet.
//
// Usage:  node scripts/verify.mjs
// Exit:   0 all good   1 something is broken

import { execFileSync } from "node:child_process";

const steps = [
  ["Templates", "scripts/verify-templates.mjs"],
  ["Gate behaviour", "evals/run.mjs"],
];

for (const [label, script] of steps) {
  console.log(`\n── ${label} ${"─".repeat(Math.max(0, 50 - label.length))}`);
  try {
    execFileSync(process.execPath, [script], { stdio: "inherit" });
  } catch {
    console.error(`\n${label} failed.`);
    process.exit(1);
  }
}

console.log("\nVerified.");
