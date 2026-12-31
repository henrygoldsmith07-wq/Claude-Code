#!/usr/bin/env node
/**
 * Stale app references.
 *
 * Apps are renamed and moved out of this repo, but scripts, workflow files and
 * config files keep naming the old directories: a budget or an audit entry
 * pointed at nothing behaves as a silent no-op. This gate scans executable and
 * data files for `apps/<name>` references whose directory no longer exists.
 * Comment lines are ignored, and .github/dependabot.yml is skipped because
 * scripts/check-dependabot-config.mjs already owns it.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const scanDirs = ['scripts', '.github', 'config'];
const extensions = new Set(['.mjs', '.js', '.json', '.yml', '.yaml']);
const skip = new Set(['scripts/check-stale-app-refs.mjs', '.github/dependabot.yml']);
const findings = [];

function scan(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') scan(full);
      continue;
    }
    if (!extensions.has(path.extname(entry.name))) continue;
    const rel = path.relative(root, full).split(path.sep).join('/');
    if (skip.has(rel)) continue;
    const lines = readFileSync(full, 'utf8').split(/\r?\n/);
    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('*') || trimmed.startsWith('/*') || trimmed.startsWith('#')) continue;
      for (const match of line.matchAll(/apps\/([a-z0-9][a-z0-9-]*)/g)) {
        const name = match[1];
        if (line[match.index + match[0].length] === '.') continue;
        if (existsSync(path.join(root, 'apps', name))) continue;
        findings.push(rel + ': apps/' + name + ' does not exist');
      }
    }
  }
}

for (const dir of scanDirs) scan(path.join(root, dir));

const unique = [...new Set(findings)].sort();
if (unique.length) {
  console.error('Stale app references:');
  for (const item of unique) console.error('  - ' + item);
  process.exit(1);
}
console.log('App references OK: every apps/<name> path exists.');
