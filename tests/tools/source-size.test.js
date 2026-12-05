import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve, relative } from 'node:path';

const SRC = resolve('src');
const MAX_FILE_LINES = 800;
const MAX_BARREL_LINES = 400;
const SPLIT_FILES = ['models.js', 'environments.js', 'textures.js', 'showcase.js'];

function listSources(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'vendor') return [];
    const full = join(dir, entry.name);
    if (entry.isDirectory()) return listSources(full);
    return entry.name.endsWith('.js') ? [full] : [];
  });
}

function lineCount(file) {
  const text = readFileSync(file, 'utf8');
  return text.split('\n').length - (text.endsWith('\n') ? 1 : 0);
}

describe('原始碼檔案大小', () => {
  it('src 下每個 .js 檔不超過 800 行(vendor 除外)', () => {
    const tooLong = listSources(SRC)
      .map((file) => ({ file: relative(SRC, file), lines: lineCount(file) }))
      .filter((item) => item.lines > MAX_FILE_LINES);
    expect(tooLong).toEqual([]);
  });

  it('models、environments、textures、showcase 各不超過 400 行', () => {
    const tooLong = SPLIT_FILES
      .map((name) => ({ name, lines: lineCount(join(SRC, 'ui', '3d', name)) }))
      .filter((item) => item.lines > MAX_BARREL_LINES);
    expect(tooLong).toEqual([]);
  });
});
