// Empties dist/ before a build, so a file deleted from src/ never ships from
// an old build. Plain Node, no shell commands (Windows and macOS too).
import { rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
rmSync(path.join(root, 'dist'), { recursive: true, force: true });
