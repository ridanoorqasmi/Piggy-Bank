#!/usr/bin/env node
/**
 * Lighthouse installability audit.
 *
 * Runs a subset of Lighthouse audits that cover PWA installability:
 *   - installable-manifest
 *   - service-worker
 *   - viewport
 *   - maskable-icon        (warning only – nice to have)
 *   - apple-touch-icon     (warning only – nice to have)
 *
 * Lighthouse v12 removed the "PWA" category, but the individual audits
 * that previously composed it still exist and are the authoritative
 * signal browsers use. We shell out to `npx lighthouse` so the dep
 * doesn't need to be in package.json.
 *
 * Usage:
 *   node scripts/lighthouse-pwa.mjs [url]
 *   LH_URL=http://localhost:3100 node scripts/lighthouse-pwa.mjs
 *
 * Exits non-zero on any required audit failure.
 */

import { spawnSync } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"

const REQUIRED_AUDITS = ["installable-manifest", "service-worker", "viewport"]
const RECOMMENDED_AUDITS = ["maskable-icon", "apple-touch-icon"]

const url = process.argv[2] ?? process.env.LH_URL ?? "http://localhost:3100"
const tmp = mkdtempSync(join(tmpdir(), "lh-pwa-"))
const outPath = join(tmp, "report.json")

console.log(`[lighthouse-pwa] auditing ${url}`)

const args = [
  "--yes",
  "lighthouse",
  url,
  `--output=json`,
  `--output-path=${outPath}`,
  "--quiet",
  "--only-audits=" + [...REQUIRED_AUDITS, ...RECOMMENDED_AUDITS].join(","),
  "--chrome-flags=--headless=new --no-sandbox --disable-gpu",
]

const npx = process.platform === "win32" ? "npx.cmd" : "npx"
const res = spawnSync(npx, args, { stdio: "inherit" })

if (res.status !== 0) {
  console.error("[lighthouse-pwa] lighthouse exited with code", res.status)
  rmSync(tmp, { recursive: true, force: true })
  process.exit(res.status ?? 1)
}

const report = JSON.parse(readFileSync(outPath, "utf8"))
rmSync(tmp, { recursive: true, force: true })

/**
 * @param {string} id
 * @returns {{ id: string, title: string, score: number | null, passed: boolean, explanation?: string }}
 */
function summarize(id) {
  const audit = report.audits?.[id]
  if (!audit) {
    return { id, title: id, score: null, passed: false, explanation: "audit not found" }
  }
  // Lighthouse scores: 1 = pass, 0 = fail, null = informational/n-a.
  // For binary audits like installable-manifest, score = 1 is the pass.
  const passed = audit.score === 1 || audit.scoreDisplayMode === "notApplicable"
  return {
    id,
    title: audit.title,
    score: audit.score,
    passed,
    explanation: audit.explanation || audit.description,
  }
}

const required = REQUIRED_AUDITS.map(summarize)
const recommended = RECOMMENDED_AUDITS.map(summarize)

console.log("\n[lighthouse-pwa] REQUIRED audits")
for (const r of required) {
  console.log(`  ${r.passed ? "PASS" : "FAIL"}  ${r.id}  (score=${r.score})`)
  if (!r.passed && r.explanation) console.log(`        ${r.explanation}`)
}

console.log("\n[lighthouse-pwa] RECOMMENDED audits")
for (const r of recommended) {
  console.log(`  ${r.passed ? "PASS" : "WARN"}  ${r.id}  (score=${r.score})`)
  if (!r.passed && r.explanation) console.log(`        ${r.explanation}`)
}

const failed = required.filter((r) => !r.passed)
if (failed.length > 0) {
  console.error(
    `\n[lighthouse-pwa] FAILED: ${failed.map((f) => f.id).join(", ")}`,
  )
  process.exit(1)
}
console.log("\n[lighthouse-pwa] OK – app is installable by Lighthouse criteria.")
