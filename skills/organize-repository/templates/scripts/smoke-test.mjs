// TEMPLATE — adapt the health endpoint path and field names to the target app.
//
// Turns "the deploy finished" into "the deploy works".
//
// A deployment that returns 200 is not proof of anything useful. The two
// failures that actually hurt are silent:
//   - the app is connected to the WRONG DATABASE (a preview writing to
//     production, or production pointed at a leftover branch);
//   - the deploy shipped an older build than the release claims.
//
// Both are invisible in the deploy log and both are caught here.
//
// Usage:  node smoke-test.mjs <url>
// Env:    EXPECTED_DB_ENDPOINT  (required) database host identifier this deploy must use
//         EXPECTED_VERSION      (optional) version this deploy must be serving
//         HEALTH_SECRET         (optional) bearer token for the health endpoint
//         BYPASS_SECRET         (optional) for hosts that gate previews behind SSO

const url = process.argv[2];
if (!url) {
  console.error("Usage: node smoke-test.mjs <url>");
  process.exit(1);
}

const { EXPECTED_DB_ENDPOINT, EXPECTED_VERSION, HEALTH_SECRET, BYPASS_SECRET } =
  process.env;

const headers = {};
if (HEALTH_SECRET) headers.Authorization = `Bearer ${HEALTH_SECRET}`;
// Preview deployments behind deployment protection return the SSO login page
// instead of the app — without the bypass the smoke test would validate a
// login screen and pass.
if (BYPASS_SECRET) headers["x-vercel-protection-bypass"] = BYPASS_SECRET;

const failures = [];

/** Retry: a deployment can need a few seconds to start serving. */
async function get(path, attempts = 5) {
  let lastError;
  for (let i = 0; i < attempts; i++) {
    try {
      const response = await fetch(new URL(path, url), {
        headers,
        signal: AbortSignal.timeout(15_000),
      });
      if (response.ok) return response;
      lastError = new Error(`HTTP ${response.status} ${response.statusText}`);
    } catch (error) {
      lastError = error;
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
  }
  throw lastError;
}

console.log(`Smoke testing ${url}`);

// 1. It responds at all.
let health;
try {
  health = await (await get("/api/health")).json();
  console.log(`  responds: ${JSON.stringify(health)}`);
} catch (error) {
  console.error(`::error::${url} did not respond: ${error.message}`);
  process.exit(1);
}

// 2. It is talking to the database this job created. This is the assertion
//    that makes database isolation real rather than aspirational.
if (EXPECTED_DB_ENDPOINT) {
  if (health.db === EXPECTED_DB_ENDPOINT) {
    console.log(`  database: ${health.db} (correct)`);
  } else {
    failures.push(
      `Wrong database. Expected "${EXPECTED_DB_ENDPOINT}", got "${health.db}". ` +
        `The deployment is not using the database this job provisioned — check ` +
        `whether the host is overriding the connection variable.`,
    );
  }
} else {
  failures.push(
    "EXPECTED_DB_ENDPOINT was not set, so database isolation was NOT verified. " +
      "This check is the point of the smoke test — set it.",
  );
}

// 3. It is serving the build this release produced.
if (EXPECTED_VERSION && health.version !== EXPECTED_VERSION) {
  failures.push(
    `Wrong version. Expected "${EXPECTED_VERSION}", serving "${health.version}". ` +
      `The deploy may have promoted a stale build.`,
  );
}

// 4. Migrations for this release are applied.
if (health.migrations && health.migrations !== "applied") {
  failures.push(`Migrations are not applied: "${health.migrations}".`);
}

if (failures.length > 0) {
  for (const failure of failures) console.error(`::error::${failure}`);
  process.exit(1);
}

console.log("Smoke test passed.");
