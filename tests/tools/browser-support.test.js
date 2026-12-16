import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';

const SRC = resolve('src');

function listSources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'vendor') return [];
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return listSources(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

describe('older browsers', () => {
  // Object.hasOwn needs Safari 15.4+: on an older iPad it throws, and in save loading that reads as a corrupt save.
  it('src avoids Object.hasOwn (vendor excepted)', () => {
    const offenders = listSources(SRC)
      .filter((file) => readFileSync(file, 'utf8').includes('Object.hasOwn('))
      .map((file) => relative(SRC, file));
    expect(offenders).toEqual([]);
  });
});
