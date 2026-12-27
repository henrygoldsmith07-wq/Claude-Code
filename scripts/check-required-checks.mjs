#!/usr/bin/env node
/**
 * Required-status-check contract.
 *
 * scripts/apply-branch-protection.sh is the executable branch-protection
 * intent for main. A required check that no workflow reports leaves every pull
 * request stuck on "Expected — Waiting for status to be reported" forever, and
 * a check from a path-filtered workflow reports nothing whenever the filter
 * excludes the pull request (docs/branch-protection.md §1).
 *
 * This gate keeps the places that name the required checks in agreement:
 * 1. Every name in REQUIRED_CHECKS resolves to a job in .github/workflows/*.yml.
 * 2. That job's workflow has no `paths:` / `paths-ignore:` filter.
 * 3. The §2 table in docs/branch-protection.md lists exactly those checks.
 *
 * Exit 1 on failure (CI-friendly).
 */
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const scriptPath = path.join(root, 'scripts', 'apply-branch-protection.sh');
const docPath = path.join(root, 'docs', 'branch-protection.md');
const workflowDir = path.join(root, '.github', 'workflows');

const errors = [];

const script = readFileSync(scriptPath, 'utf8');
const block = script.match(/REQUIRED_CHECKS=\(([\s\S]*?)\n\)/);
if (!block) {
  console.error('check-required-checks: REQUIRED_CHECKS=( ... ) not found in scripts/apply-branch-protection.sh');
  process.exit(1);
}
const required = [...block[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
if (!required.length) {
  console.error('check-required-checks: REQUIRED_CHECKS is empty');
  process.exit(1);
}

function parseWorkflow(source) {
  const jobs = [];
  let inJobs = false;
  let inOn = false;
  let pathFiltered = false;
  let current = null;
  for (const line of source.split(/\r?\n/)) {
    if (/^on:\s*$/.test(line)) { inOn = true; continue; }
    if (/^\S/.test(line)) inOn = false;
    if (inOn && /^\s+paths(?:-ignore)?:/.test(line)) pathFiltered = true;
    if (/^jobs:\s*$/.test(line)) { inJobs = true; continue; }
    if (inJobs && /^\S/.test(line)) { inJobs = false; current = null; }
    if (!inJobs) continue;
    const jobKey = line.match(/^  ([A-Za-z0-9_-]+):\s*$/);
    if (jobKey) {
      current = { key: jobKey[1], name: null };
      jobs.push(current);
      continue;
    }
    if (current) {
      const nameMatch = line.match(/^    name:\s*(.+?)\s*$/);
      if (nameMatch) current.name = nameMatch[1].replace(/^["']|["']$/g, '');
    }
  }
  return { jobs, pathFiltered };
}

const workflows = readdirSync(workflowDir)
  .filter((file) => /\.ya?ml$/.test(file))
  .map((file) => ({ file, ...parseWorkflow(readFileSync(path.join(workflowDir, file), 'utf8')) }));

for (const check of required) {
  const matches = [];
  for (const wf of workflows) {
    for (const job of wf.jobs) {
      const effective = job.name ?? job.key;
      if (effective === check) matches.push(wf);
    }
  }
  if (!matches.length) {
    const matrix = workflows.some((wf) => wf.jobs.some((job) => (job.name ?? '').includes('${{')));
    errors.push(
      `required check "${check}" has no job in .github/workflows/*.yml — GitHub would wait for it forever`
      + (matrix ? ' (matrix job names cannot be resolved statically; pin them with a literal name:)' : ''),
    );
    continue;
  }
  for (const wf of matches) {
    if (wf.pathFiltered) {
      errors.push(`required check "${check}" comes from path-filtered workflow ${wf.file} — GitHub reports nothing when the filter excludes a PR`);
    }
  }
}

const doc = readFileSync(docPath, 'utf8');
const section = doc.match(/^## 2\. Required status checks\s*$([\s\S]*?)(?=^## )/m);
const docChecks = new Set();
if (section) {
  for (const line of section[1].split(/\r?\n/)) {
    const m = line.match(/^\|\s*`([^`]+)`\s*\|/);
    if (m) docChecks.add(m[1]);
  }
}
if (!section) errors.push('docs/branch-protection.md: "## 2. Required status checks" section not found');
for (const check of required) {
  if (!docChecks.has(check)) errors.push(`docs/branch-protection.md §2 table is missing required check "${check}"`);
}
for (const check of docChecks) {
  if (!required.includes(check)) errors.push(`docs/branch-protection.md §2 table lists "${check}" but REQUIRED_CHECKS does not`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  console.error(`\nRequired-check contract failed: ${errors.length} error(s).`);
  process.exit(1);
}
console.log(`Required-check contract passed: ${required.length} required check(s) resolve to unfiltered workflow jobs and match docs/branch-protection.md §2.`);
