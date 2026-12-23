import * as THREE from 'three';

export type PrimitiveShape =
  | 'box'
  | 'sphere'
  | 'cylinder'
  | 'cone'
  | 'torus'
  | 'capsule'
  | 'octahedron'
  | 'dodecahedron'
  | 'icosahedron'
  | 'ring';

export type PartAnim = 'none' | 'spinY' | 'spinX' | 'spinZ' | 'bob' | 'pulse';

export interface ModelPartSpec {
  shape: PrimitiveShape;
  pos: [number, number, number];
  rot: [number, number, number]; // degrees
  scale: [number, number, number];
  color: string;
  metalness?: number;
  roughness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  opacity?: number;
  anim?: PartAnim;
}

export interface GeneratedModelSpec {
  title: string;
  description: string;
  parts: ModelPartSpec[];
}

const VALID_SHAPES = new Set<PrimitiveShape>([
  'box',
  'sphere',
  'cylinder',
  'cone',
  'torus',
  'capsule',
  'octahedron',
  'dodecahedron',
  'icosahedron',
  'ring',
]);

const VALID_ANIMS = new Set<PartAnim>(['none', 'spinY', 'spinX', 'spinZ', 'bob', 'pulse']);

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function safeHex(raw: unknown, fallback = '#cbd5e1'): string {
  if (typeof raw === 'string' && /^#[0-9a-fA-F]{6}$/.test(raw.trim())) {
    return raw.trim();
  }
  return fallback;
}

function makeGeometry(shape: PrimitiveShape): THREE.BufferGeometry {
  switch (shape) {
    case 'box':
      return new THREE.BoxGeometry(1, 1, 1);
    case 'sphere':
      return new THREE.SphereGeometry(0.5, 24, 18);
    case 'cylinder':
      return new THREE.CylinderGeometry(0.5, 0.5, 1, 24);
    case 'cone':
      return new THREE.ConeGeometry(0.5, 1, 24);
    case 'torus':
      return new THREE.TorusGeometry(0.5, 0.16, 14, 36);
    case 'capsule':
      return new THREE.CapsuleGeometry(0.32, 0.5, 10, 18);
    case 'octahedron':
      return new THREE.OctahedronGeometry(0.5, 0);
    case 'dodecahedron':
      return new THREE.DodecahedronGeometry(0.5, 0);
    case 'icosahedron':
      return new THREE.IcosahedronGeometry(0.5, 0);
    case 'ring':
      return new THREE.TorusGeometry(0.5, 0.06, 12, 40);
    default:
      return new THREE.BoxGeometry(1, 1, 1);
  }
}

export function buildProceduralModel(spec: GeneratedModelSpec): {
  group: THREE.Group;
  targetY: number;
  idealDist: number;
  update: (elapsed: number) => void;
} {
  const root = new THREE.Group();
  const content = new THREE.Group();
  root.add(content);

  const animated: {
    mesh: THREE.Mesh;
    anim: PartAnim;
    baseY: number;
    baseScale: THREE.Vector3;
    baseRot: THREE.Euler;
    phase: number;
  }[] = [];

  spec.parts.slice(0, 72).forEach((raw, idx) => {
    const shape: PrimitiveShape = VALID_SHAPES.has(raw.shape) ? raw.shape : 'box';
    const px = clamp(Number(raw.pos?.[0] ?? 0), -6, 6);
    const py = clamp(Number(raw.pos?.[1] ?? 0), -6, 8);
    const pz = clamp(Number(raw.pos?.[2] ?? 0), -6, 6);

    const rx = THREE.MathUtils.degToRad(clamp(Number(raw.rot?.[0] ?? 0), -360, 360));
    const ry = THREE.MathUtils.degToRad(clamp(Number(raw.rot?.[1] ?? 0), -360, 360));
    const rz = THREE.MathUtils.degToRad(clamp(Number(raw.rot?.[2] ?? 0), -360, 360));

    const sx = clamp(Math.abs(Number(raw.scale?.[0] ?? 1)), 0.03, 8);
    const sy = clamp(Math.abs(Number(raw.scale?.[1] ?? 1)), 0.03, 8);
    const sz = clamp(Math.abs(Number(raw.scale?.[2] ?? 1)), 0.03, 8);

    const opacity = clamp(Number(raw.opacity ?? 1), 0.12, 1);
    const metalness = clamp(Number(raw.metalness ?? 0.28), 0, 1);
    const roughness = clamp(Number(raw.roughness ?? 0.45), 0.05, 1);
    const emissiveHex = raw.emissive ? safeHex(raw.emissive, '#000000') : '#000000';
    const emissiveIntensity = raw.emissive
      ? clamp(Number(raw.emissiveIntensity ?? 0.8), 0, 2.5)
      : 0;

    const mat = new THREE.MeshStandardMaterial({
      color: safeHex(raw.color),
      metalness,
      roughness,
      emissive: emissiveHex,
      emissiveIntensity,
      transparent: opacity < 0.99,
      opacity,
      depthWrite: opacity >= 0.92,
    });

    const mesh = new THREE.Mesh(makeGeometry(shape), mat);
    mesh.position.set(px, py, pz);
    mesh.rotation.set(rx, ry, rz);
    mesh.scale.set(sx, sy, sz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    content.add(mesh);

    const anim: PartAnim = raw.anim && VALID_ANIMS.has(raw.anim) ? raw.anim : 'none';
    if (anim !== 'none') {
      animated.push({
        mesh,
        anim,
        baseY: py,
        baseScale: new THREE.Vector3(sx, sy, sz),
        baseRot: new THREE.Euler(rx, ry, rz),
        phase: idx * 0.45,
      });
    }
  });

  // Auto-center X/Z, normalize scale to ~3.4 max dimension, and seat flush on y = 0.02
  content.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(content);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.25);
  const normScale = clamp(3.3 / maxDim, 0.35, 3.2);
  content.scale.setScalar(normScale);
  content.position.set(
    -center.x * normScale,
    -box.min.y * normScale + 0.02,
    -center.z * normScale
  );

  // Compute framed height and camera distance
  root.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(root);
  const finalSize = new THREE.Vector3();
  finalBox.getSize(finalSize);
  const targetY = Math.max(0.6, finalSize.y * 0.48);
  const idealDist = clamp(Math.max(finalSize.x, finalSize.y, finalSize.z) * 1.95, 4.4, 9.2);

  return {
    group: root,
    targetY,
    idealDist,
    update(elapsed: number) {
      for (const a of animated) {
        if (a.anim === 'spinY') {
          a.mesh.rotation.y = a.baseRot.y + elapsed * 1.8;
        } else if (a.anim === 'spinX') {
          a.mesh.rotation.x = a.baseRot.x + elapsed * 1.8;
        } else if (a.anim === 'spinZ') {
          a.mesh.rotation.z = a.baseRot.z + elapsed * 1.8;
        } else if (a.anim === 'bob') {
          a.mesh.position.y = a.baseY + Math.sin(elapsed * 2.2 + a.phase) * 0.1;
        } else if (a.anim === 'pulse') {
          const s = 1 + Math.sin(elapsed * 3.1 + a.phase) * 0.08;
          a.mesh.scale.set(a.baseScale.x * s, a.baseScale.y * s, a.baseScale.z * s);
        }
      }
    },
  };
}
