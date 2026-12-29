// Gate V8 — bundle budgets (§2.1):
//   initial JS (entry chunk + transitive static imports): ≤ 250 KB gzipped
//   per-lesson chunk:                                      ≤  60 KB gzipped
// Uses the Vite build manifest to distinguish initial vs lazy chunks.

import { existsSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

const INITIAL_BUDGET_KB = 250;
const LESSON_BUDGET_KB = 60;

const manifestPath = path.resolve('dist/.vite/manifest.json');
if (!existsSync(manifestPath)) {
  console.error('✗ dist/.vite/manifest.json not found — run `npm run build` first.');
  process.exit(1);
}

const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));

function gzipSize(file) {
  const buf = readFileSync(path.resolve('dist', file));
  return gzipSync(buf).length;
}

// BFS from the entry chunk through *static* imports → initial JS.
const entryKey = Object.keys(manifest).find((k) => manifest[k].isEntry === true);
if (entryKey === undefined) {
  console.error('✗ no entry chunk in manifest');
  process.exit(1);
}
const initial = new Set();
const queue = [entryKey];
while (queue.length > 0) {
  const key = queue.pop();
  if (key === undefined || initial.has(key)) continue;
  initial.add(key);
  for (const imp of manifest[key].imports ?? []) queue.push(imp);
}

const initialJs = [...initial]
  .map((k) => manifest[k])
  .filter((m) => m.file.endsWith('.js'));
const initialBytes = initialJs.reduce((acc, m) => acc + gzipSize(m.file), 0);

const rows = [];
for (const key of initial) {
  const m = manifest[key];
  if (m.file.endsWith('.js')) {
    rows.push({ chunk: key, file: m.file, kb: (gzipSize(m.file) / 1024).toFixed(1), kind: 'initial' });
  }
}

let failures = 0;
const initialKb = initialBytes / 1024;
if (initialKb > INITIAL_BUDGET_KB) failures += 1;

// Lesson chunks (dynamic entries living under tracks/lessons/).
const lessonFiles = Object.entries(manifest).filter(
  ([key, m]) => m.isDynamicEntry === true && key.includes('tracks/lessons/') && m.file.endsWith('.js'),
);
for (const [key, m] of lessonFiles) {
  const kb = gzipSize(m.file) / 1024;
  rows.push({ chunk: key, file: m.file, kb: kb.toFixed(1), kind: 'lesson' });
  if (kb > LESSON_BUDGET_KB) failures += 1;
}

console.log('Bundle budget report (gzip):');
for (const r of rows.sort((a, b) => b.kb - a.kb)) {
  console.log(`  ${r.kind.padEnd(7)} ${String(r.kb).padStart(7)} KB  ${path.basename(r.file)}  (${r.chunk})`);
}
console.log(`  initial JS: ${initialKb.toFixed(1)} KB / ${INITIAL_BUDGET_KB} KB`);
console.log(`  lesson chunks: ${lessonFiles.length} checked @ ${LESSON_BUDGET_KB} KB each`);

if (failures > 0) {
  console.error(`✗ ${failures} bundle budget violation(s)`);
  process.exit(1);
}
console.log('✓ bundle budgets met');
