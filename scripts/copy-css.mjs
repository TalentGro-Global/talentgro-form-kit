// Copies the kit's stylesheet into dist/ after tsc (tsc only emits .js and
// .d.ts). Plain Node, no shell commands, so it runs the same on Windows,
// macOS and Linux.
import { copyFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(path.join(root, 'dist'), { recursive: true });
copyFileSync(path.join(root, 'src', 'form-kit.css'), path.join(root, 'dist', 'form-kit.css'));
console.log('copied src/form-kit.css -> dist/form-kit.css');
