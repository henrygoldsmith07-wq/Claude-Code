#!/usr/bin/env node
/**
 * Dependabot configuration contract: .github/dependabot.yml names a directory
 * for every npm update entry. When an app is renamed or removed its entry keeps
 * pointing at a directory that no longer exists, so Dependabot errors on every
 * run and the lockfile of the new directory silently stops getting updates.
 * Exit 1 on failure (CI-friendly).
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const configPath = path.join(root, '.github', 'dependabot.yml');
const appsDir = path.join(root, 'apps');
const LOCKFILES = ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lock', 'bun.lockb'];

const errors = [];
const source = readFileSync(configPath, 'utf8');
const entries = [];
let current = null;
for (const line of source.split(/\r?\n/)) {
  const start = line.match(/^\s*-\s*package-ecosystem:\s*(\S+)\s*$/);
  if (start) {
    current = { ecosystem: start[1], directory: null };
    entries.push(current);
    continue;
  }
  if (current && /^\S/.test(line)) {
    current = null;
    continue;
  }
  if (!current) continue;
  const dir = line.match(/^\s*directory:\s*"?([^"#\s]+)"?/);
  if (dir) current.directory = dir[1];
}

if (!entries.length) {
  console.error('check-dependabot-config: no package-ecosystem entries found in .github/dependabot.yml');
  process.exit(1);
}

const npmDirs = new Set();
for (const entry of entries) {
  if (!entry.directory) {
    errors.push(entry.ecosystem + ' update entry has no directory');
    continue;
  }
  if (!existsSync(path.join(root, entry.directory))) {
    errors.push(entry.ecosystem + ' directory ' + entry.directory + ' does not exist');
  }
  if (entry.ecosystem === 'npm') npmDirs.add(path.posix.normalize(entry.directory).replace(/\/$/, ''));
}

for (const dirent of readdirSync(appsDir, { withFileTypes: true })) {
  if (!dirent.isDirectory()) continue;
  const hasLock = LOCKFILES.some((name) => existsSync(path.join(appsDir, dirent.name, name)));
  if (hasLock && !npmDirs.has('/apps/' + dirent.name)) {
    errors.push('apps/' + dirent.name + ' has a lockfile but no npm update entry');
  }
}

if (errors.length) {
  console.error('Dependabot config problems:');
  for (const error of errors) console.error('  - ' + error);
  process.exit(1);
}
console.log('Dependabot config OK: ' + entries.length + ' update entries, every directory exists.');
