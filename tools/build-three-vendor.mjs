import { build } from 'esbuild';
import { mkdir, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'src/ui/3d/vendor/three-slim.js');

const EXPORTS = [
  'ACESFilmicToneMapping',
  'AdditiveBlending',
  'AmbientLight',
  'BackSide',
  'BoxGeometry',
  'BufferGeometry',
  'CanvasTexture',
  'CapsuleGeometry',
  'CatmullRomCurve3',
  'CircleGeometry',
  'Color',
  'ConeGeometry',
  'CylinderGeometry',
  'DirectionalLight',
  'DodecahedronGeometry',
  'DoubleSide',
  'ExtrudeGeometry',
  'Float32BufferAttribute',
  'FogExp2',
  'Group',
  'HemisphereLight',
  'IcosahedronGeometry',
  'LatheGeometry',
  'Mesh',
  'MeshBasicMaterial',
  'MeshStandardMaterial',
  'OctahedronGeometry',
  'PCFSoftShadowMap',
  'PerspectiveCamera',
  'PlaneGeometry',
  'PointLight',
  'Points',
  'PointsMaterial',
  'Raycaster',
  'RepeatWrapping',
  'RingGeometry',
  'SRGBColorSpace',
  'Scene',
  'Shape',
  'SphereGeometry',
  'Sprite',
  'SpriteMaterial',
  'TorusGeometry',
  'TubeGeometry',
  'Vector2',
  'Vector3',
  'WebGLRenderer',
];

await mkdir(dirname(OUT), { recursive: true });
await build({
  stdin: {
    contents: `export { ${EXPORTS.join(', ')} } from 'three';\n`,
    resolveDir: ROOT,
  },
  bundle: true,
  format: 'esm',
  minify: true,
  outfile: OUT,
});

const info = await stat(OUT);
process.stdout.write(`Built ${OUT} (${(info.size / 1024).toFixed(1)} KB)\n`);
