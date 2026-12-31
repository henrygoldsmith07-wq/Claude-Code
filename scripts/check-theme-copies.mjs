#!/usr/bin/env node
/**
 * Theme copy drift.
 *
 * packages/theme/le-studio.css is the canonical Le Studio theme; two apps keep
 * a verbatim copy under src/. Both had drifted from it by one declaration
 * (px instead of rem on a button rule), which is how the shipped theme stops
 * matching the documented one. This gate fails when any copy differs.
 */
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const canonical = path.join('packages', 'theme', 'le-studio.css');
const copies = [
  path.join('apps', 'emotion-tracker', 'src', 'app', 'le-studio.css'),
  path.join('apps', 'food-shopping-os', 'src', 'le-studio.css'),
];

const source = readFileSync(path.join(root, canonical), 'utf8').replace(/\r\n/g, '\n');
const drift = [];
for (const copy of copies) {
  const full = path.join(root, copy);
  if (!existsSync(full)) {
    drift.push(copy + ' is missing');
    continue;
  }
  if (readFileSync(full, 'utf8').replace(/\r\n/g, '\n') !== source) drift.push(copy + ' differs from ' + canonical);
}

if (drift.length) {
  console.error('Theme copies out of sync:');
  for (const item of drift) console.error('  - ' + item);
  process.exit(1);
}
console.log('Theme copies OK: ' + copies.length + ' copies match ' + canonical + '.');
