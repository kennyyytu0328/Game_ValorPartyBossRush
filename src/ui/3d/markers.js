// Battle markers (rings and discs) that read on bright and dark ground: the coloured additive
// shape sits on a dark, normally blended backing. The backing follows the coloured material's
// opacity, so code that fades or hides a marker through `mat.opacity` keeps working.
import {
  AdditiveBlending,
  CircleGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  RingGeometry,
} from './vendor/three-slim.js';

const BACKING_MARGIN = 0.12; // of the ring width, on each side
const BACKING_DROP = 0.005; // backing sits this far under the coloured shape
const BACKING_STRENGTH = 0.6; // backing opacity relative to the coloured shape
const RING_SEGMENTS = 32;
const DISC_SEGMENTS = 40;

function colouredMaterial(color, opacity) {
  return new MeshBasicMaterial({
    color, transparent: true, opacity, side: DoubleSide, blending: AdditiveBlending, depthWrite: false,
  });
}

function backingMesh(geometry, mat) {
  const backMat = new MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: mat.opacity * BACKING_STRENGTH,
    side: DoubleSide, depthWrite: false, // default blending is normal
  });
  const back = new Mesh(geometry, backMat);
  back.rotation.x = -Math.PI / 2;
  back.position.y = -BACKING_DROP;
  back.onBeforeRender = () => {
    backMat.opacity = mat.opacity * BACKING_STRENGTH;
  };
  return back;
}

function flatMesh(geometry, mat) {
  const mesh = new Mesh(geometry, mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

export function makeGroundRing({ inner, outer, color, opacity, segments = RING_SEGMENTS }) {
  const mat = colouredMaterial(color, opacity);
  const margin = (outer - inner) * BACKING_MARGIN;
  const group = new Group();
  group.add(
    backingMesh(new RingGeometry(inner - margin, outer + margin, segments), mat),
    flatMesh(new RingGeometry(inner, outer, segments), mat),
  );
  return { group, mat };
}

export function makeGroundDisc({ radius, color, opacity, segments = DISC_SEGMENTS }) {
  const mat = colouredMaterial(color, opacity);
  const group = new Group();
  group.add(
    backingMesh(new CircleGeometry(radius, segments), mat),
    flatMesh(new CircleGeometry(radius, segments), mat),
  );
  return { group, mat };
}
