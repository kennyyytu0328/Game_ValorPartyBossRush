// Photographs the 3D boss and hero models with headless Chrome (Playwright) and writes assets/boss-<id>.webp and
// assets/hero-<id>.webp. Run after a model changes: npm run avatars [-- <boss or hero id> ...]
import { readFile, writeFile } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const ORIGIN = 'http://avatars.invalid';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const PHOTO = { size: 256, supersample: 2, quality: 0.8, fov: 26, idleTime: 0.8 };

// top / bottom: background gradient. x, y: the point the camera looks at. span: height of the view there, in world
// units. yaw: how far the model turns, in radians.
const BOSS_SHOTS = {
  'stone-golem': { top: '#6f9c62', bottom: '#1d3a24', x: 0, y: 2.75, span: 3.5, yaw: 0.2 },
  'spore-king': { top: '#8a4fb8', bottom: '#2a1746', x: 0, y: 2.0, span: 3.4, yaw: 0.2 },
  'goblin-chief': { top: '#d9853a', bottom: '#5a2a12', x: 0, y: 2.45, span: 3.1, yaw: 0.2 },
  'lava-colossus': { top: '#c9483a', bottom: '#4a1212', x: 0, y: 2.45, span: 2.9, yaw: 0.2 },
  'flame-shaman': { top: '#e08a3a', bottom: '#5a1f12', x: 0, y: 2.65, span: 3.2, yaw: 0.2 },
  'magma-dragon': { top: '#f0a040', bottom: '#6a2410', x: 0, y: 2.95, span: 3.3, yaw: 0.2 },
  'frost-yeti': { top: '#4f86c4', bottom: '#1a3566', x: 0, y: 2.3, span: 3.4, yaw: 0.2 },
  'ice-lich': { top: '#4a4aa8', bottom: '#181a48', x: 0, y: 2.7, span: 2.9, yaw: 0.2 },
  'frost-wyrm': { top: '#3aa0c0', bottom: '#0f3a5a', x: 0, y: 2.95, span: 3.2, yaw: 0.2 },
  'abyss-gargoyle': { top: '#6a3ab0', bottom: '#221048', x: 0, y: 2.9, span: 3.3, yaw: 0.2 },
  'abyss-assassin': { top: '#a86ad8', bottom: '#38185e', x: 0, y: 2.4, span: 2.8, yaw: 0.2 },
  'void-mage': { top: '#a04ac8', bottom: '#2c1050', x: 0, y: 2.8, span: 3.1, yaw: 0.2 },
  'temple-warden': { top: '#5fa0d8', bottom: '#234a7a', x: 0, y: 2.9, span: 3.3, yaw: 0.2 },
  'storm-hawk-knight': { top: '#4a86e0', bottom: '#1a3278', x: 0, y: 3.0, span: 3.7, yaw: 0.2 },
  'fallen-angel': { top: '#a05ab8', bottom: '#3c1c5a', x: 0, y: 2.9, span: 3.1, yaw: 0.2 },
  'coral-crab': { top: '#2aa8b8', bottom: '#0c4a5c', x: 0, y: 2.1, span: 4.2, yaw: 0.2 },
  'abyss-siren': { top: '#2f8fa0', bottom: '#0e3a4c', x: 0, y: 2.9, span: 2.7, yaw: 0.2 },
  'abyss-leviathan': { top: '#5ab4d8', bottom: '#144a70', x: 0, y: 2.6, span: 5.6, yaw: 0.2 },
  'bog-crocodile': { top: '#b0a848', bottom: '#4a4418', x: 0, y: 1.5, span: 4.4, yaw: 0.2 },
  'sticky-slime': { top: '#5a8a6a', bottom: '#1e3a34', x: 0, y: 1.7, span: 3.4, yaw: 0.2 },
  'plague-matron': { top: '#8a9a48', bottom: '#343c18', x: 0, y: 2.7, span: 3.0, yaw: 0.2 },
};

const HERO_SHOTS = {
  'shield-knight': { top: '#7fa6ea', bottom: '#24407e', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'flame-swordsman': { top: '#f08a3c', bottom: '#7a1f16', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'star-mage': { top: '#5a62c8', bottom: '#1a1d58', x: -0.06, y: 1.45, span: 1.8, yaw: 0.2 },
  'gale-ranger': { top: '#58c4a0', bottom: '#14504a', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'shadow-blade': { top: '#8a4cc4', bottom: '#2a1048', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'dawn-priest': { top: '#ffc070', bottom: '#a04a3c', x: -0.06, y: 1.38, span: 1.72, yaw: 0.2 },
  'forest-guardian': { top: '#8cc05a', bottom: '#2c4a22', x: 0, y: 1.42, span: 1.76, yaw: 0.2 },
  'frost-queen': { top: '#8ad0fa', bottom: '#2c5cae', x: -0.06, y: 1.38, span: 1.72, yaw: 0.2 },
  'thunder-valkyrie': { top: '#7a66cc', bottom: '#262060', x: 0, y: 1.34, span: 1.68, yaw: 0.2 },
  'starlight-bard': { top: '#b46ad0', bottom: '#401e66', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'storm-duelist': { top: '#3f78e0', bottom: '#12266a', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'ember-gunner': { top: '#e0683a', bottom: '#5a1a12', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'glacier-paladin': { top: '#52b8d8', bottom: '#144460', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'aurora-oracle': { top: '#2f9c78', bottom: '#0c4238', x: -0.06, y: 1.27, span: 1.52, yaw: 0.2 },
  'winter-berserker': { top: '#5a86c8', bottom: '#1c2c58', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'moon-mystic': { top: '#7c62cc', bottom: '#2a1c62', x: -0.06, y: 1.45, span: 1.8, yaw: 0.2 },
  'curse-breaker': { top: '#c04a60', bottom: '#4c1022', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'void-walker': { top: '#8a3cc8', bottom: '#260c4c', x: 0, y: 1.27, span: 1.52, yaw: 0.2 },
  'seraph-healer': { top: '#ffe08a', bottom: '#9a7cc8', x: -0.06, y: 1.38, span: 1.72, yaw: 0.2 },
  'tide-warden': { top: '#4cbcf0', bottom: '#15508c', x: -0.06, y: 1.38, span: 1.72, yaw: 0.2 },
  'swamp-jaguar': { top: '#5fae7a', bottom: '#1a4a38', x: 0, y: 1.22, span: 1.5, yaw: 0.2 },
};

const named = (kind, shots) => Object.entries(shots).map(([id, shot]) => ({ kind, id, shot }));
const SHOTS = [...named('boss', BOSS_SHOTS), ...named('hero', HERO_SHOTS)];

// Runs in the page. Returns the photo as a data URL.
async function photograph({ kind, id, shot, photo }) {
  const T = await import('/src/ui/3d/vendor/three-slim.js');
  const { createEnemyModel, createHeroModel } = await import('/src/ui/3d/models.js');
  const { HERO_BY_ID } = await import('/src/data/heroes.js');
  const px = photo.size * photo.supersample;
  const renderer = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(px, px);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  const scene = new T.Scene();
  scene.add(new T.HemisphereLight(0xeaf2ff, 0x6a5a4a, 1.5));
  const addLight = (color, intensity, position) => {
    const light = new T.DirectionalLight(color, intensity);
    light.position.set(...position);
    scene.add(light);
  };
  addLight(0xfff0d8, 2.1, [3, 6, 8]);
  addLight(0xbfe0ff, 1.6, [-6, 5, -5]);
  const isHero = kind === 'hero';
  const rig = isHero ? createHeroModel(HERO_BY_ID[id]) : createEnemyModel({ id, kind: 'boss' }, id);
  rig.idle?.(photo.idleTime);
  // The crystals and orbs that circle a boss would drift across its face; a hero's are the heads of staffs, and stay.
  for (const hidden of [rig.baseRing, ...(isHero ? [] : rig.orbitals ?? [])]) hidden.visible = false;
  rig.root.rotation.y = shot.yaw;
  scene.add(rig.root);
  const distance = shot.span / 2 / Math.tan((photo.fov * Math.PI) / 360);
  const camera = new T.PerspectiveCamera(photo.fov, 1, 0.1, 100);
  camera.position.set(shot.x, shot.y + distance * 0.06, distance);
  camera.lookAt(shot.x, shot.y, 0);
  renderer.render(scene, camera);

  const canvas = document.createElement('canvas');
  canvas.width = photo.size;
  canvas.height = photo.size;
  const ctx = canvas.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, photo.size);
  sky.addColorStop(0, shot.top);
  sky.addColorStop(1, shot.bottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, photo.size, photo.size);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(renderer.domElement, 0, 0, photo.size, photo.size);
  renderer.dispose();
  renderer.forceContextLoss();
  return canvas.toDataURL('image/webp', photo.quality);
}

// Serves the repo's own files to the page, so no dev server is needed.
async function serveRepo(route) {
  const { pathname } = new URL(route.request().url());
  if (pathname === '/') return route.fulfill({ contentType: TYPES['.html'], body: '<!DOCTYPE html><body></body>' });
  const file = join(ROOT, decodeURIComponent(pathname));
  if (!file.startsWith(join(ROOT, 'src') + sep)) return route.fulfill({ status: 404 });
  return route.fulfill({ contentType: TYPES[extname(file)] ?? 'application/octet-stream', body: await readFile(file) });
}

async function main() {
  const wanted = process.argv.slice(2);
  const unknown = wanted.filter((id) => !SHOTS.some((s) => s.id === id));
  if (unknown.length > 0) throw new Error(`unknown boss or hero id: ${unknown.join(', ')}`);
  const shots = wanted.length > 0 ? SHOTS.filter((s) => wanted.includes(s.id)) : SHOTS;
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist'] });
  try {
    const page = await browser.newPage();
    await page.route(`${ORIGIN}/**`, serveRepo);
    await page.goto(`${ORIGIN}/`);
    let total = 0;
    for (const { kind, id, shot } of shots) {
      const url = await page.evaluate(photograph, { kind, id, shot, photo: PHOTO });
      const bytes = Buffer.from(url.split(',')[1], 'base64');
      await writeFile(join(ROOT, 'assets', `${kind}-${id}.webp`), bytes);
      total += bytes.length;
    }
    process.stdout.write(`wrote ${shots.length} avatars (${(total / 1024).toFixed(1)} KB)\n`);
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  process.stderr.write(`build-avatars failed: ${err.message}\n`);
  process.exit(1);
});
