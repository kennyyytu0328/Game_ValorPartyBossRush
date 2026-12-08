// Renders the installable PNG icons from assets/icon.svg with headless Chrome (Playwright).
// Run: npm run icons
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const BG = '#12182b';
const SAFE_AREA = 0.8; // maskable icons: launchers may crop everything outside the centre 80%
const ICONS = [
  { file: 'assets/icon-192.png', size: 192, scale: 1 },
  { file: 'assets/icon-512.png', size: 512, scale: 1 },
  { file: 'assets/icon-maskable-512.png', size: 512, scale: SAFE_AREA },
  { file: 'assets/apple-touch-icon-180.png', size: 180, scale: 1 },
];

function iconPage(svg, size, scale) {
  const art = Math.round(size * scale);
  return `<!DOCTYPE html><html><body style="margin:0;width:${size}px;height:${size}px;background:${BG};display:grid;place-items:center">
<img src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}" width="${art}" height="${art}" style="display:block">
</body></html>`;
}

async function main() {
  const svg = readFileSync(resolve('assets/icon.svg'), 'utf8');
  const browser = await chromium.launch({ channel: 'chrome' });
  try {
    for (const icon of ICONS) {
      const page = await browser.newPage({ viewport: { width: icon.size, height: icon.size }, deviceScaleFactor: 1 });
      await page.setContent(iconPage(svg, icon.size, icon.scale));
      await page.locator('img').evaluate((img) => img.decode());
      await page.screenshot({ path: resolve(icon.file), omitBackground: false });
      await page.close();
      process.stdout.write(`wrote ${icon.file}\n`);
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  process.stderr.write(`build-icons failed: ${err.message}\n`);
  process.exit(1);
});
