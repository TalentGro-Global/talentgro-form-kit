// Fails when the grid imports anything that only exists inside one app:
// `~/` or `@/` aliases, `next/*`, `@sentry/*`, or another `@talentgro/*`
// package (an app that installs the grid from npm could not resolve them). Scans src/ (tests excluded) and dist/ when it exists.
// Runs at the end of `pnpm build`. Plain Node, works on Windows and macOS.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const BANNED = /(?:from\s*|import\s*\(\s*|import\s+|require\s*\(\s*)["'](~\/|@\/|next\/|next["']|@sentry\/|@talentgro\/)/;

const bad = [];
for (const dir of ['src', 'dist']) {
  const abs = path.join(root, dir);
  if (!existsSync(abs)) continue;
  for (const name of readdirSync(abs, { recursive: true })) {
    const file = String(name);
    if (!/\.(m?[jt]sx?|d\.ts)$/.test(file) || /\.test\.[jt]sx?$/.test(file)) continue;
    const lines = readFileSync(path.join(abs, file), 'utf8').split(/\r?\n/);
    lines.forEach((line, i) => {
      if (BANNED.test(line)) bad.push(`${dir}/${file}:${i + 1}: ${line.trim()}`);
    });
  }
}

if (bad.length) {
  console.error('data-grid: app-only imports found (the published package cannot use them):');
  for (const b of bad) console.error('  ' + b);
  process.exit(1);
}
console.log('data-grid: no app-only imports in src/ or dist/');
