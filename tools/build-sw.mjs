// Builds sw.js at the repo root from tools/sw-template.js with the precache list and a version.
// Run: npm run sw
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { promisify } from 'node:util';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_FILES = ['./', 'index.html', 'manifest.webmanifest'];
const DIRS = [
  { dir: 'assets', keep: () => true },
  { dir: 'styles', keep: (name) => name.endsWith('.css') },
  { dir: 'src', keep: (name) => name.endsWith('.js') },
];

// Only files git tracks: GitHub Pages serves the repo, so an untracked local file would 404 there and make
// cache.addAll (all or nothing) fail for every player. New files need `git add` before `npm run sw`.
async function trackedFiles(rootDir) {
  const { stdout } = await promisify(execFile)('git', ['ls-files', '-z', '--', ...DIRS.map((d) => d.dir)], { cwd: rootDir });
  return stdout.split('\0').filter(Boolean);
}

export async function listPrecache(rootDir) {
  const tracked = await trackedFiles(rootDir);
  const found = tracked.filter((path) => {
    const [dir] = path.split('/');
    const rule = DIRS.find((d) => d.dir === dir);
    return rule && rule.keep(path.slice(path.lastIndexOf('/') + 1));
  });
  return [...ROOT_FILES, ...found].sort();
}

export function swVersion(paths) {
  return createHash('sha256').update(paths.join('\n')).digest('hex').slice(0, 10);
}

export async function buildSw(rootDir) {
  const template = await readFile(join(rootDir, 'tools', 'sw-template.js'), 'utf8');
  const paths = await listPrecache(rootDir);
  return template
    .replace('__VERSION__', swVersion(paths))
    .replace('__PRECACHE__', JSON.stringify(paths, null, 2));
}

async function main() {
  const rootDir = resolve(fileURLToPath(new URL('..', import.meta.url)));
  await writeFile(join(rootDir, 'sw.js'), await buildSw(rootDir));
  process.stdout.write('wrote sw.js\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    process.stderr.write(`build-sw failed: ${err.message}\n`);
    process.exit(1);
  });
}
