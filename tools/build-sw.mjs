// Builds sw.js at the repo root from tools/sw-template.js with the precache list and a version.
// Run: npm run sw
import { createHash } from 'node:crypto';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT_FILES = ['./', 'index.html', 'manifest.webmanifest'];
const DIRS = [
  { dir: 'assets', keep: () => true },
  { dir: 'styles', keep: (name) => name.endsWith('.css') },
  { dir: 'src', keep: (name) => name.endsWith('.js') },
];

async function walk(rootDir, dir, keep) {
  const entries = await readdir(join(rootDir, dir), { withFileTypes: true });
  const nested = await Promise.all(entries.map((e) => {
    const rel = `${dir}/${e.name}`;
    if (e.isDirectory()) return walk(rootDir, rel, keep);
    return keep(e.name) ? [rel] : [];
  }));
  return nested.flat();
}

export async function listPrecache(rootDir) {
  const found = await Promise.all(DIRS.map(({ dir, keep }) => walk(rootDir, dir, keep)));
  return [...ROOT_FILES, ...found.flat()].sort();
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
