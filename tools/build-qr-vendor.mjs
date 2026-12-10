import { build } from 'esbuild';
import { mkdir, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/ui/share/vendor/qrcode-generator.js');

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
  outfile: OUT,
});

const info = await stat(OUT);
process.stdout.write(`Built ${OUT} (${(info.size / 1024).toFixed(1)} KB)\n`);
