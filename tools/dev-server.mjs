import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { dirname, extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = 5173;
const HOST = process.argv.includes('--host') ? '0.0.0.0' : '127.0.0.1';

// Only these top-level entries are served; everything else (.git, docs, tests, ...) is 404.
const SERVED_ENTRIES = ['index.html', 'manifest.webmanifest', 'sw.js', 'assets', 'styles', 'src'];

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(body);
}

async function resolveFile(urlPath) {
  const pathname = decodeURIComponent(urlPath.split('?')[0]);
  const target = resolve(join(ROOT, pathname));
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return { status: 403 };
  if (target !== ROOT && !SERVED_ENTRIES.includes(target.slice(ROOT.length + 1).split(sep)[0])) return { status: 404 };
  const info = await stat(target).catch(() => null);
  if (!info) return { status: 404 };
  return { status: 200, file: info.isDirectory() ? join(target, 'index.html') : target };
}

const server = createServer(async (req, res) => {
  try {
    const found = await resolveFile(req.url ?? '/');
    if (found.status !== 200) return send(res, found.status, found.status === 403 ? 'Forbidden' : 'Not Found');
    const body = await readFile(found.file);
    return send(res, 200, body, TYPES[extname(found.file)] ?? 'application/octet-stream');
  } catch (error) {
    const status = error instanceof URIError ? 400 : 404;
    return send(res, status, status === 400 ? 'Bad Request' : 'Not Found');
  }
});

server.listen(PORT, HOST, () => {
  process.stdout.write(`dev server: http://${HOST}:${PORT}/\n`);
});
