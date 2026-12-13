// Copies the grid's stylesheets into dist/ after tsc (tsc only emits .js and
// .d.ts). Plain Node, no shell commands: Windows, macOS and Linux alike.
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(path.join(root, 'dist'), { recursive: true });
for (const file of ['data-grid.css', 'tailwind.css']) {
  copyFileSync(path.join(root, 'src', file), path.join(root, 'dist', file));
  console.log(`copied src/${file} -> dist/${file}`);
}
