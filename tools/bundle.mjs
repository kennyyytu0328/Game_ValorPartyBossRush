import { build } from 'esbuild';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const STYLESHEETS = [
  'styles/base.css', 'styles/screens.css', 'styles/battle.css', 'styles/battle-fx.css', 'styles/battle-impacts.css', 'styles/formation.css', 'styles/variant.css', 'styles/themes.css', 'styles/nuke.css', 'styles/valor.css', 'styles/hard.css', 'styles/plague.css', 'styles/phone.css',
];
const ENTRY = 'src/main.js';
const DEFAULT_OUT = 'dist/valor-party.html';

// 把 `</tag` 換成 `<\/tag`(保留原本大小寫),避免內嵌時提早結束標籤。
// 注意:原始碼要寫 '<\\/',因為 JS 字串裡的 '<\/' 就等於 '</',換了等於沒換。
// 在 JS 字串與 CSS 字串/註解裡,反斜線加 '/' 都等於 '/',語意不變。
const escapeEndTag = (text, tag) =>
  text.replace(new RegExp(`</(${tag})`, 'gi'), (_, name) => `<\\/${name}`);

export const escapeScript = (js) => escapeEndTag(js, 'script');
export const escapeStyle = (css) => escapeEndTag(css, 'style');

const STRIPPED = [
  /[ \t]*<link[^>]+rel=["']manifest["'][^>]*>\r?\n?/gi,
  /[ \t]*<link[^>]+rel=["']apple-touch-icon["'][^>]*>\r?\n?/gi,
  /[ \t]*<link[^>]+rel=["']icon["'][^>]*>\r?\n?/gi,
  /[ \t]*<link[^>]+rel=["']stylesheet["'][^>]*>\r?\n?/gi,
  /[ \t]*<script[^>]+src=[^>]*><\/script>\r?\n?/gi,
];

async function bundleScript(rootDir) {
  const result = await build({
    entryPoints: [join(rootDir, ENTRY)],
    bundle: true,
    format: 'iife',
    minify: true,
    write: false,
    charset: 'utf8',
    logLevel: 'silent',
  });
  return escapeScript(result.outputFiles[0].text);
}

async function readStyles(rootDir) {
  const parts = await Promise.all(STYLESHEETS.map((p) => readFile(join(rootDir, p), 'utf8')));
  return escapeStyle(parts.join('\n'));
}

// CSS 的 ../assets/x 與 JS 的 assets/x 在單檔裡都會指錯位置(itch.io 也沒有 assets 資料夾),
// 所以把圖片換成 data URI,讓單檔真正自給自足。
const ASSET_REF = /(?:\.\.\/)?assets\/([\w.-]+\.(webp|png|jpe?g))/gi;
const MIME = { webp: 'image/webp', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };

export async function inlineAssets(text, rootDir) {
  const names = [...new Set([...text.matchAll(ASSET_REF)].map((m) => m[1]))];
  const uris = new Map(await Promise.all(names.map(async (name) => {
    const bytes = await readFile(join(rootDir, 'assets', name));
    const mime = MIME[name.split('.').pop().toLowerCase()];
    return [name, `data:${mime};base64,${bytes.toString('base64')}`];
  })));
  return text.replace(ASSET_REF, (_, name) => uris.get(name));
}

export async function buildSingleFile({ rootDir, outFile }) {
  const root = resolve(rootDir);
  const [source, css, js] = await Promise.all([
    readFile(join(root, 'index.html'), 'utf8'),
    readStyles(root),
    bundleScript(root),
  ]);
  const stripped = STRIPPED.reduce((text, re) => text.replace(re, ''), source);
  // 用函式取代,避免內容裡的 $ 被當成取代樣式
  const html = await inlineAssets(stripped
    .replace('</head>', () => `<style>${css}</style>\n</head>`)
    .replace('</body>', () => `<script>${js}</script>\n</body>`), root);
  await mkdir(dirname(resolve(outFile)), { recursive: true });
  await writeFile(outFile, html, 'utf8');
  return { bytes: Buffer.byteLength(html, 'utf8') };
}

const isEntry = process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (isEntry) {
  const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const outFile = join(rootDir, DEFAULT_OUT);
  const { bytes } = await buildSingleFile({ rootDir, outFile });
  process.stdout.write(`${outFile} (${(bytes / 1024).toFixed(1)} KB)\n`);
}
