import { build } from 'esbuild';
import { mkdir, readFile, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/ui/share/vendor/qrcode-generator.js');

const pkg = JSON.parse(await readFile(resolve(ROOT, 'node_modules/qrcode-generator/package.json'), 'utf8'));
// esbuild drops the library's comments, so the MIT notice is written back as a banner.
const BANNER = `/*! qrcode-generator ${pkg.version} | Copyright (c) 2009 Kazuhiko Arase | MIT License | https://github.com/kazuhikoarase/qrcode-generator */`;

await mkdir(dirname(OUT), { recursive: true });
await build({
  stdin: {
    contents: `export { default as qrcode } from 'qrcode-generator';\n`,
    resolveDir: ROOT,
  },
  bundle: true,
  format: 'esm',
  platform: 'browser',
  minify: true,
  banner: { js: BANNER },
  outfile: OUT,
});

const info = await stat(OUT);
process.stdout.write(`Built ${OUT} (${(info.size / 1024).toFixed(1)} KB)\n`);
