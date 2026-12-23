import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  ChevronDown,
  ChevronUp,
  Grid3X3,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Sparkles,
  SunMedium,
  X,
} from 'lucide-react';
import { buildProceduralModel, type GeneratedModelSpec } from '../lib/procedural3d.ts';

type ModelId = 'widow' | 'orrery' | 'prism' | 'custom';
type LightingPreset = 'studio' | 'crimson' | 'cyber';
type CameraPreset = 'hero' | 'top' | 'side' | 'close';

const SEARCH_SUGGESTIONS = ['Rocket', 'Sports Car', 'Dragon', 'Castle', 'Robot', 'Guitar'];

interface ThreeDViewModalProps {
  open: boolean;
  onClose: () => void;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(0,0,0,0.68)');
    grad.addColorStop(0.45, 'rgba(0,0,0,0.28)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFloorGridTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0d1018';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(214, 224, 240, 0.08)';
    ctx.lineWidth = 2;
    const step = 64;
    for (let i = 0; i <= size; i += step) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(232, 163, 61, 0.16)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, size - 2, size - 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function buildWidowMech(isSoftwareGl: boolean) {
  const group = new THREE.Group();
  const obsidian = new THREE.MeshPhysicalMaterial({
    color: 0x161822,
    metalness: 0.72,
    roughness: 0.24,
    clearcoat: 0.9,
    clearcoatRoughness: 0.16,
  });
  const matteJoint = new THREE.MeshStandardMaterial({
    color: 0x262936,
    metalness: 0.35,
    roughness: 0.68,
  });
  const goldTrim = new THREE.MeshStandardMaterial({
    color: 0xe8a33d,
    metalness: 0.95,
    roughness: 0.18,
  });
  const crimsonGlow = new THREE.MeshStandardMaterial({
    color: 0xff2d55,
    emissive: 0xff1e4d,
    emissiveIntensity: 1.5,
    roughness: 0.22,
    metalness: 0.15,
  });
  const glassEye = new THREE.MeshPhysicalMaterial({
    color: 0xff3b5c,
    emissive: 0xff1f4b,
    emissiveIntensity: 1.25,
    roughness: 0.08,
    metalness: 0.1,
    clearcoat: 1,
    transmission: isSoftwareGl ? 0 : 0.35,
  });

  // Pedestal mount disc so spider legs grip cleanly
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(2.35, 2.55, 0.18, 48),
    new THREE.MeshStandardMaterial({ color: 0x151822, metalness: 0.55, roughness: 0.45 })
  );
  plinth.position.y = 0.09;
  plinth.receiveShadow = true;
  group.add(plinth);

  const plinthRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.36, 0.025, 16, 64),
    goldTrim
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = 0.185;
  group.add(plinthRing);

  const bodyRig = new THREE.Group();
  bodyRig.position.y = 1.15;
  group.add(bodyRig);

  // Armored cephalothorax
  const thorax = new THREE.Mesh(new THREE.SphereGeometry(0.62, 32, 24), obsidian);
  thorax.scale.set(1.05, 0.72, 1.18);
  thorax.position.set(0, 0, 0.38);
  thorax.castShadow = true;
  bodyRig.add(thorax);

  // Brass collar spine ring
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.055, 14, 32), goldTrim);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.05, 0.2);
  bodyRig.add(collar);

  // Bulbous widow abdomen
  const abdomen = new THREE.Mesh(new THREE.SphereGeometry(0.92, 36, 28), obsidian);
  abdomen.scale.set(0.98, 0.88, 1.24);
  abdomen.position.set(0, 0.28, -0.95);
  abdomen.castShadow = true;
  bodyRig.add(abdomen);

  // Dorsal armored ridge plates
  for (let i = 0; i < 3; i++) {
    const plate = new THREE.Mesh(
      new THREE.TorusGeometry(0.56 - i * 0.08, 0.045, 10, 24, Math.PI),
      matteJoint
    );
    plate.position.set(0, 0.36 - i * 0.04, -0.45 - i * 0.34);
    plate.rotation.y = Math.PI;
    bodyRig.add(plate);
  }

  // Signature glowing crimson hourglass emblem on top of abdomen
  const triShape = new THREE.Shape();
  triShape.moveTo(0, 0);
  triShape.lineTo(-0.22, 0.28);
  triShape.lineTo(0.22, 0.28);
  triShape.closePath();
  const triGeo = new THREE.ExtrudeGeometry(triShape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.015 });
  const hgTop = new THREE.Mesh(triGeo, crimsonGlow);
  hgTop.position.set(0, 1.07, -0.95);
  hgTop.rotation.x = -Math.PI / 2 + 0.14;
  bodyRig.add(hgTop);
  const hgBot = new THREE.Mesh(triGeo, crimsonGlow);
  hgBot.position.set(0, 1.07, -0.95);
  hgBot.rotation.x = -Math.PI / 2 + 0.14;
  hgBot.rotation.z = Math.PI;
  bodyRig.add(hgBot);

  // Eyes array (6 crisp ruby sensors)
  const eyeConfigs = [
    [-0.2, 0.08, 1.04, 0.11],
    [0.2, 0.08, 1.04, 0.11],
    [-0.36, 0.18, 0.9, 0.065],
    [0.36, 0.18, 0.9, 0.065],
    [-0.1, 0.24, 0.96, 0.055],
    [0.1, 0.24, 0.96, 0.055],
  ];
  eyeConfigs.forEach(([x, y, z, r]) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 16), glassEye);
    eye.position.set(x, y, z);
    bodyRig.add(eye);
  });

  // Twin curved fangs / mandibles
  [-1, 1].forEach((side) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.22, -0.1, 0.95),
      new THREE.Vector3(side * 0.26, -0.26, 1.24),
      new THREE.Vector3(side * 0.11, -0.42, 1.18),
    ]);
    const fang = new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.055, 10, false), goldTrim);
    bodyRig.add(fang);
  });

  // 8 articulated legs anchored down onto the plinth
  const legPivots: { pivot: THREE.Group; phase: number; side: number }[] = [];
  const legConfigs = [
    { z: 0.72, spread: 0.56, footX: 1.55, footZ: 1.55 },
    { z: 0.42, spread: 0.62, footX: 1.92, footZ: 0.62 },
    { z: 0.12, spread: 0.6, footX: 1.88, footZ: -0.35 },
    { z: -0.16, spread: 0.52, footX: 1.52, footZ: -1.35 },
  ];

  legConfigs.forEach((cfg, idx) => {
    [-1, 1].forEach((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * cfg.spread, -0.04, cfg.z);
      bodyRig.add(pivot);

      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 14), matteJoint);
      pivot.add(hip);

      const kneeLocal = new THREE.Vector3(
        side * ((cfg.footX - cfg.spread) * 0.65),
        0.92 + (idx === 0 ? 0.14 : 0),
        (cfg.footZ - cfg.z) * 0.48
      );
      const footLocal = new THREE.Vector3(
        side * (cfg.footX - cfg.spread),
        -0.96,
        cfg.footZ - cfg.z
      );

      const upperCurve = new THREE.LineCurve3(new THREE.Vector3(0, 0, 0), kneeLocal);
      const upperLeg = new THREE.Mesh(new THREE.TubeGeometry(upperCurve, 6, 0.068, 10, false), obsidian);
      upperLeg.castShadow = true;
      pivot.add(upperLeg);

      const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.095, 14, 14), goldTrim);
      kneeCap.position.copy(kneeLocal);
      pivot.add(kneeCap);

      const lowerCurve = new THREE.LineCurve3(kneeLocal, footLocal);
      const lowerLeg = new THREE.Mesh(new THREE.TubeGeometry(lowerCurve, 6, 0.042, 10, false), obsidian);
      lowerLeg.castShadow = true;
      pivot.add(lowerLeg);

      const tip = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), crimsonGlow);
      tip.position.copy(footLocal);
      pivot.add(tip);

      legPivots.push({ pivot, phase: idx * 0.9 + (side < 0 ? 0 : Math.PI * 0.5), side });
    });
  });

  return {
    group,
    update(elapsed: number) {
      bodyRig.position.y = 1.15 + Math.sin(elapsed * 2.1) * 0.045;
      bodyRig.rotation.x = Math.sin(elapsed * 1.4) * 0.025;
      abdomen.rotation.x = Math.sin(elapsed * 2.1 - 0.6) * 0.04;
      for (const lp of legPivots) {
        lp.pivot.rotation.z = Math.sin(elapsed * 2.6 + lp.phase) * 0.04 * lp.side;
      }
    },
  };
}

function buildCelestialOrrery() {
  const group = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({
    color: 0xe6a844,
    metalness: 0.94,
    roughness: 0.2,
  });
  const darkSlate = new THREE.MeshStandardMaterial({
    color: 0x161923,
    metalness: 0.45,
    roughness: 0.58,
  });
  const sunMat = new THREE.MeshStandardMaterial({
    color: 0xffc864,
    emissive: 0xff8c1a,
    emissiveIntensity: 1.65,
    roughness: 0.28,
    metalness: 0.1,
  });

  // Stepped pedestal base grounded flush at y=0
  const base1 = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.72, 0.24, 48), darkSlate);
  base1.position.y = 0.12;
  base1.receiveShadow = true;
  base1.castShadow = true;
  group.add(base1);

  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(1.48, 0.04, 14, 64), brass);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.24;
  group.add(baseRing);

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.28, 1.25, 24), brass);
  stem.position.y = 0.85;
  stem.castShadow = true;
  group.add(stem);

  const coreCenter = new THREE.Group();
  coreCenter.position.y = 2.05;
  group.add(coreCenter);

  // Outer brass meridian cradle rings
  const outerRingA = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.045, 16, 80), brass);
  coreCenter.add(outerRingA);
  const outerRingB = new THREE.Mesh(new THREE.TorusGeometry(1.85, 0.032, 14, 80), brass);
  outerRingB.rotation.y = Math.PI / 2;
  coreCenter.add(outerRingB);

  // Glowing golden star core
  const sun = new THREE.Mesh(new THREE.SphereGeometry(0.42, 32, 32), sunMat);
  coreCenter.add(sun);

  // Orbiting planet rigs
  const planets: { pivot: THREE.Group; speed: number; tilt: number }[] = [];
  const orbitSpecs = [
    { r: 0.85, size: 0.11, color: 0x62b6ff, speed: 1.5, tilt: 0.18 },
    { r: 1.2, size: 0.15, color: 0xff4d6d, speed: -0.95, tilt: -0.22 },
    { r: 1.58, size: 0.2, color: 0xf4c77b, speed: 0.62, tilt: 0.12, hasRing: true },
  ];

  orbitSpecs.forEach((spec) => {
    const track = new THREE.Mesh(
      new THREE.TorusGeometry(spec.r, 0.012, 10, 72),
      new THREE.MeshStandardMaterial({ color: 0x9aa6b8, metalness: 0.8, roughness: 0.35 })
    );
    track.rotation.x = Math.PI / 2 + spec.tilt;
    coreCenter.add(track);

    const pivot = new THREE.Group();
    pivot.rotation.x = spec.tilt;
    coreCenter.add(pivot);

    const planet = new THREE.Mesh(
      new THREE.SphereGeometry(spec.size, 24, 24),
      new THREE.MeshStandardMaterial({
        color: spec.color,
        roughness: 0.38,
        metalness: 0.28,
      })
    );
    planet.position.set(spec.r, 0, 0);
    planet.castShadow = true;
    pivot.add(planet);

    if (spec.hasRing) {
      const pRing = new THREE.Mesh(
        new THREE.TorusGeometry(spec.size * 1.65, 0.028, 8, 40),
        brass
      );
      pRing.rotation.x = Math.PI * 0.42;
      planet.add(pRing);
    }

    planets.push({ pivot, speed: spec.speed, tilt: spec.tilt });
  });

  return {
    group,
    update(elapsed: number) {
      outerRingA.rotation.y = elapsed * 0.18;
      outerRingB.rotation.x = elapsed * 0.12;
      sun.rotation.y = elapsed * 0.4;
      for (const p of planets) {
        p.pivot.rotation.y = elapsed * p.speed;
      }
    },
  };
}

function buildObsidianPrism(isSoftwareGl: boolean) {
  const group = new THREE.Group();
  const plinthMat = new THREE.MeshStandardMaterial({
    color: 0x151822,
    metalness: 0.52,
    roughness: 0.46,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf5be6b,
    metalness: 0.96,
    roughness: 0.14,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x8be9fd,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1,
    ior: 1.55,
    thickness: 1.2,
    transparent: true,
    opacity: isSoftwareGl ? 0.36 : 0.92,
    transmission: isSoftwareGl ? 0 : 0.85,
    depthWrite: false,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0xff2d55,
    emissive: 0xff1744,
    emissiveIntensity: 1.8,
    roughness: 0.18,
    metalness: 0.25,
  });

  // Architectural stepped base grounded at y=0
  const baseA = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.95, 0.22, 6), plinthMat);
  baseA.position.y = 0.11;
  baseA.receiveShadow = true;
  baseA.castShadow = true;
  group.add(baseA);

  const baseB = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.45, 0.18, 6), plinthMat);
  baseB.position.y = 0.31;
  baseB.castShadow = true;
  group.add(baseB);

  const trimHex = new THREE.Mesh(new THREE.TorusGeometry(1.26, 0.035, 12, 6), goldMat);
  trimHex.rotation.x = Math.PI / 2;
  trimHex.position.y = 0.4;
  group.add(trimHex);

  const floatGroup = new THREE.Group();
  floatGroup.position.y = 1.95;
  group.add(floatGroup);

  // Inner glowing energy octahedron
  const innerCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), coreMat);
  floatGroup.add(innerCore);

  // Translucent crystal prism shell
  const outerCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.95, 0), glassMat);
  outerCrystal.renderOrder = 2;
  floatGroup.add(outerCrystal);

  // 3 counter-rotating gold gyroscope rings
  const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.036, 16, 72), goldMat);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.028, 16, 72), goldMat);
  const ring3 = new THREE.Mesh(new THREE.TorusGeometry(1.72, 0.022, 16, 72), goldMat);
  floatGroup.add(ring1, ring2, ring3);

  return {
    group,
    update(elapsed: number) {
      floatGroup.position.y = 1.95 + Math.sin(elapsed * 1.65) * 0.12;
      innerCore.rotation.y = elapsed * 1.1;
      innerCore.rotation.x = elapsed * 0.65;
      outerCrystal.rotation.y = -elapsed * 0.35;
      ring1.rotation.x = elapsed * 0.55;
      ring1.rotation.y = elapsed * 0.28;
      ring2.rotation.y = -elapsed * 0.42;
      ring2.rotation.z = elapsed * 0.3;
      ring3.rotation.x = -elapsed * 0.25;
      ring3.rotation.z = -elapsed * 0.38;
    },
  };
}

export function ThreeDViewModal({ open, onClose }: ThreeDViewModalProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [modelId, setModelId] = useState<ModelId>('widow');
  const [lighting, setLighting] = useState<LightingPreset>('studio');
  const [autoSpin, setAutoSpin] = useState(true);
  const [showGrid, setShowGrid] = useState(true);
  const [hudOpen, setHudOpen] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [customMeta, setCustomMeta] = useState<{ title: string; description: string; partCount: number } | null>(null);
  const searchAbortRef = useRef<AbortController | null>(null);
  const customFramingRef = useRef<{ targetY: number; idealDist: number }>({ targetY: 1.4, idealDist: 6.2 });

  const modelIdRef = useRef<ModelId>(modelId);
  const lightingRef = useRef<LightingPreset>(lighting);
  const autoSpinRef = useRef(autoSpin);
  const showGridRef = useRef(showGrid);
  const transitionRef = useRef<{ active: boolean; pos: THREE.Vector3; target: THREE.Vector3 }>({
    active: false,
    pos: new THREE.Vector3(4.8, 3.2, 5.2),
    target: new THREE.Vector3(0, 1.25, 0),
  });
  const controlsRef = useRef<OrbitControls | null>(null);
  const sceneHooksRef = useRef<{
    applyModel?: (id: ModelId) => void;
    applyCustomSpec?: (spec: GeneratedModelSpec) => void;
    applyLighting?: (preset: LightingPreset) => void;
    applyGrid?: (visible: boolean) => void;
  }>({});

  modelIdRef.current = modelId;
  lightingRef.current = lighting;
  autoSpinRef.current = autoSpin;
  showGridRef.current = showGrid;

  useEffect(() => {
    sceneHooksRef.current.applyModel?.(modelId);
  }, [modelId]);

  useEffect(() => {
    sceneHooksRef.current.applyLighting?.(lighting);
  }, [lighting]);

  useEffect(() => {
    sceneHooksRef.current.applyGrid?.(showGrid);
  }, [showGrid]);

  useEffect(() => {
    if (!open) {
      searchAbortRef.current?.abort();
      setSearching(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput = target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';
      if (e.key === 'Escape') onClose();
      else if (!inInput && e.key.toLowerCase() === 'h') setHudOpen((v) => !v);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!open) return;
    const mount = mountRef.current;
    if (!mount) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = Math.max(1, mount.clientWidth);
    const height = Math.max(1, mount.clientHeight);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0b0d14);
    scene.fog = new THREE.FogExp2(0x0b0d14, 0.048);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(4.8, 3.2, 5.2);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.4;
    controls.maxDistance = 14;
    controls.maxPolarAngle = Math.PI * 0.49;
    controls.target.set(0, 1.25, 0);
    controls.addEventListener('start', () => {
      transitionRef.current.active = false;
    });
    controlsRef.current = controls;

    // Warm/cool balanced 3-point studio rig
    const hemi = new THREE.HemisphereLight(0xa7c5ff, 0x1a141c, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.4);
    keyLight.position.set(6, 9, 5);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -4.5;
    keyLight.shadow.camera.right = 4.5;
    keyLight.shadow.camera.top = 4.5;
    keyLight.shadow.camera.bottom = -4.5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xff4268, 1.25);
    rimLight.position.set(-6, 5, -5);
    scene.add(rimLight);

    // Ground plane + soft radial contact shadow
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const gridTex = makeFloorGridTexture(maxAniso);
    const floorMat = new THREE.MeshStandardMaterial({
      map: gridTex,
      roughness: 0.78,
      metalness: 0.18,
    });
    const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    scene.add(floor);

    const shadowTex = makeContactShadowTexture();
    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(5.6, 5.6),
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.6,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.008;
    scene.add(shadowPlane);

    const models = {
      widow: buildWidowMech(isSoftwareGl),
      orrery: buildCelestialOrrery(),
      prism: buildObsidianPrism(isSoftwareGl),
    };
    let customModel: { group: THREE.Group; update: (elapsed: number) => void } | null = null;
    const stageRoot = new THREE.Group();
    scene.add(stageRoot);
    stageRoot.add(models.widow.group);
    stageRoot.add(models.orrery.group);
    stageRoot.add(models.prism.group);

    const disposeGroup = (group: THREE.Group) => {
      group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    };

    const applyModel = (id: ModelId) => {
      models.widow.group.visible = id === 'widow';
      models.orrery.group.visible = id === 'orrery';
      models.prism.group.visible = id === 'prism';
      if (customModel) customModel.group.visible = id === 'custom';

      if (id === 'custom') {
        const { targetY, idealDist } = customFramingRef.current;
        transitionRef.current.target.set(0, targetY, 0);
        transitionRef.current.pos.set(idealDist * 0.68, targetY + idealDist * 0.34, idealDist * 0.72);
      } else {
        const targetY = id === 'widow' ? 1.1 : 1.75;
        transitionRef.current.target.set(0, targetY, 0);
        transitionRef.current.pos.set(
          id === 'widow' ? 4.8 : 5.2,
          id === 'widow' ? 3.0 : 3.4,
          id === 'widow' ? 5.2 : 5.6
        );
      }
      transitionRef.current.active = true;
    };

    const applyCustomSpec = (spec: GeneratedModelSpec) => {
      if (customModel) {
        stageRoot.remove(customModel.group);
        disposeGroup(customModel.group);
        customModel = null;
      }
      const built = buildProceduralModel(spec);
      customModel = { group: built.group, update: built.update };
      customFramingRef.current = { targetY: built.targetY, idealDist: built.idealDist };
      stageRoot.rotation.y = 0;
      stageRoot.add(built.group);
      applyModel('custom');
    };

    const applyLighting = (preset: LightingPreset) => {
      if (preset === 'studio') {
        scene.background = new THREE.Color(0x0b0d14);
        scene.fog = new THREE.FogExp2(0x0b0d14, 0.048);
        keyLight.color.setHex(0xfff1dc);
        keyLight.intensity = 2.4;
        rimLight.color.setHex(0xff4268);
        rimLight.intensity = 1.25;
        hemi.color.setHex(0xa7c5ff);
        hemi.groundColor.setHex(0x1a141c);
      } else if (preset === 'crimson') {
        scene.background = new THREE.Color(0x12060b);
        scene.fog = new THREE.FogExp2(0x12060b, 0.055);
        keyLight.color.setHex(0xff9eb0);
        keyLight.intensity = 2.2;
        rimLight.color.setHex(0xff1e4d);
        rimLight.intensity = 2.4;
        hemi.color.setHex(0xff5a79);
        hemi.groundColor.setHex(0x120408);
      } else {
        scene.background = new THREE.Color(0x06101a);
        scene.fog = new THREE.FogExp2(0x06101a, 0.052);
        keyLight.color.setHex(0xc8f4ff);
        keyLight.intensity = 2.2;
        rimLight.color.setHex(0x38bdf8);
        rimLight.intensity = 2.1;
        hemi.color.setHex(0x7dd3fc);
        hemi.groundColor.setHex(0x1b1026);
      }
    };

    const applyGrid = (visible: boolean) => {
      floor.visible = visible;
    };

    applyModel(modelIdRef.current);
    applyLighting(lightingRef.current);
    applyGrid(showGridRef.current);
    sceneHooksRef.current = { applyModel, applyCustomSpec, applyLighting, applyGrid };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let frameId = 0;
    let disposed = false;
    let lastTime = performance.now();
    let elapsed = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;

      if (autoSpinRef.current) {
        elapsed += dt;
        stageRoot.rotation.y += dt * 0.22;
      }

      if (modelIdRef.current === 'custom') {
        customModel?.update(elapsed);
      } else {
        models[modelIdRef.current].update(elapsed);
      }

      if (transitionRef.current.active) {
        const lambda = 6;
        camera.position.x = THREE.MathUtils.damp(camera.position.x, transitionRef.current.pos.x, lambda, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, transitionRef.current.pos.y, lambda, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, transitionRef.current.pos.z, lambda, dt);
        controls.target.x = THREE.MathUtils.damp(controls.target.x, transitionRef.current.target.x, lambda, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, transitionRef.current.target.y, lambda, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, transitionRef.current.target.z, lambda, dt);
        if (
          camera.position.distanceTo(transitionRef.current.pos) < 0.04 &&
          controls.target.distanceTo(transitionRef.current.target) < 0.04
        ) {
          transitionRef.current.active = false;
        }
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    const onResize = () => {
      if (!mount) return;
      const w = Math.max(1, mount.clientWidth);
      const h = Math.max(1, mount.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const resizeObs = new ResizeObserver(onResize);
    resizeObs.observe(mount);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      resizeObs.disconnect();
      sceneHooksRef.current = {};
      controlsRef.current = null;
      controls.dispose();
      gridTex.dispose();
      shadowTex.dispose();
      envTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, [open]);

  const applyCameraPreset = (preset: CameraPreset) => {
    const isCustom = modelId === 'custom';
    const targetY = isCustom ? customFramingRef.current.targetY : modelId === 'widow' ? 1.1 : 1.75;
    const dist = isCustom ? customFramingRef.current.idealDist : 6.8;
    _camTargetLook.set(0, targetY, 0);
    if (preset === 'hero') _camTargetPos.set(dist * 0.68, targetY + dist * 0.3, dist * 0.74);
    else if (preset === 'top') _camTargetPos.set(0.1, Math.max(7.2, dist * 1.12), 1.8);
    else if (preset === 'side') _camTargetPos.set(dist, targetY + 0.5, 0.2);
    else _camTargetPos.set(dist * 0.38, targetY + 0.55, dist * 0.42);
    transitionRef.current.pos.copy(_camTargetPos);
    transitionRef.current.target.copy(_camTargetLook);
    transitionRef.current.active = true;
  };

  const handleSearch3D = async (rawTerm: string) => {
    const term = rawTerm.trim();
    if (!term) return;
    setSearchError(null);
    setSearchQuery(term);

    const lower = term.toLowerCase();
    if (lower === 'widow' || lower === 'widow mech' || lower === 'spider') {
      setModelId('widow');
      return;
    }
    if (lower === 'orrery' || lower === 'celestial orrery') {
      setModelId('orrery');
      return;
    }
    if (lower === 'prism' || lower === 'obsidian prism') {
      setModelId('prism');
      return;
    }

    searchAbortRef.current?.abort();
    const ac = new AbortController();
    searchAbortRef.current = ac;
    setSearching(true);

    try {
      const res = await fetch('/api/3d-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: term }),
        signal: ac.signal,
      });
      const data = (await res.json()) as GeneratedModelSpec & { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate 3D model.');
      }
      if (!Array.isArray(data.parts) || data.parts.length === 0) {
        throw new Error('No 3D parts returned. Try a different search.');
      }
      setCustomMeta({
        title: data.title || term,
        description: data.description || `3D sculpture of ${term}`,
        partCount: data.parts.length,
      });
      setModelId('custom');
      sceneHooksRef.current.applyCustomSpec?.(data);
    } catch (err) {
      if ((err as { name?: string })?.name === 'AbortError') return;
      setSearchError(err instanceof Error ? err.message : 'Failed to build 3D model.');
    } finally {
      if (searchAbortRef.current === ac) {
        setSearching(false);
      }
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-[#0B0D14]"
      role="dialog"
      aria-modal="true"
      aria-label="3D View"
    >
      {/* Dedicated isolated WebGL canvas mount */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Top-left title badge (solid rgba, no backdrop-filter over WebGL) */}
      <div className="pointer-events-none absolute top-4 left-4 z-10 hidden max-w-[230px] items-center gap-3 rounded-xl border border-white/12 bg-[rgba(13,15,23,0.9)] px-3.5 py-2 sm:flex">
        <div className="min-w-0">
          <h2 className="truncate font-display text-sm font-semibold leading-tight text-[#F8FAFC]">
            {modelId === 'custom' && customMeta ? customMeta.title : '3D View'}
          </h2>
          <p className="truncate text-[11px] text-[#98A2B3]">
            {modelId === 'custom' && customMeta
              ? `${customMeta.partCount} parts · Drag to orbit`
              : 'Drag to orbit · Scroll to zoom'}
          </p>
        </div>
      </div>

      {/* Top-center universal 3D search bar (solid rgba, no backdrop-filter over WebGL) */}
      <div className="pointer-events-auto absolute top-4 left-4 right-24 z-10 flex flex-col items-center gap-1.5 sm:left-1/2 sm:right-auto sm:w-full sm:max-w-md sm:-translate-x-1/2">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSearch3D(searchQuery);
          }}
          className="flex w-full items-center gap-1.5 rounded-xl border border-white/15 bg-[rgba(13,15,23,0.94)] px-3 py-1.5 shadow-[0_12px_36px_-12px_rgba(0,0,0,0.85)] focus-within:border-[#E8A33D]/70"
        >
          <Search className="h-3.5 w-3.5 shrink-0 text-[#98A2B3]" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search anything to view in 3D..."
            className="min-w-0 flex-1 bg-transparent text-xs text-[#F8FAFC] placeholder-[#6B7280] outline-none"
          />
          <button
            type="submit"
            disabled={searching || !searchQuery.trim()}
            className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg bg-[#E8A33D] px-2.5 py-1 text-[11px] font-semibold text-[#090A0F] transition-colors hover:bg-[#F5BE6B] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {searching ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
            {searching ? 'Building' : 'Show'}
          </button>
        </form>

        {searchError ? (
          <div className="rounded-lg border border-[#FF3B5C]/45 bg-[rgba(28,10,16,0.94)] px-2.5 py-1 text-[11px] text-[#FF9CB0]">
            {searchError}
          </div>
        ) : (
          <div className="hidden flex-wrap items-center justify-center gap-1 sm:flex">
            {SEARCH_SUGGESTIONS.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => void handleSearch3D(item)}
                className="cursor-pointer rounded-md border border-white/10 bg-[rgba(13,15,23,0.86)] px-2 py-0.5 text-[10px] font-medium text-[#CBD5E1] transition-colors hover:border-[#E8A33D]/55 hover:text-white"
              >
                {item}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Top-right close button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close 3D View"
        className="absolute top-4 right-4 z-10 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-white/15 bg-[rgba(13,15,23,0.92)] px-3 py-2 text-xs font-medium text-[#E8ECF2] transition-colors hover:border-[#FF3B5C]/60 hover:text-white"
      >
        <X className="h-4 w-4" />
        Close
      </button>

      {/* Collapsible unified bottom dock */}
      <div
        className="pointer-events-none absolute bottom-4 left-1/2 z-10 flex -translate-x-1/2 flex-col items-center gap-2 transition-transform duration-200"
        style={{ maxWidth: 'min(940px, 94vw)' }}
      >
        <button
          type="button"
          onClick={() => setHudOpen((v) => !v)}
          className="pointer-events-auto inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/15 bg-[rgba(13,15,23,0.92)] px-3 py-1 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:text-white"
        >
          {hudOpen ? <ChevronDown className="h-3.5 w-3.5" /> : <ChevronUp className="h-3.5 w-3.5" />}
          {hudOpen ? 'Hide Controls' : 'Show Controls'}
        </button>

        {hudOpen && (
          <div className="pointer-events-auto flex w-full flex-wrap items-center justify-center gap-2 rounded-2xl border border-white/14 bg-[rgba(13,15,23,0.94)] px-3.5 py-2.5 shadow-[0_18px_50px_-15px_rgba(0,0,0,0.9)]">
            {/* Model selector */}
            <div className="flex items-center gap-1 border-r border-white/10 pr-2">
              {(
                [
                  { id: 'widow', label: 'Widow Mech' },
                  { id: 'orrery', label: 'Orrery' },
                  { id: 'prism', label: 'Prism' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModelId(m.id)}
                  className={`cursor-pointer rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    modelId === m.id
                      ? 'bg-[#E8A33D] text-[#090A0F]'
                      : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
              {customMeta && (
                <button
                  type="button"
                  onClick={() => setModelId('custom')}
                  className={`max-w-[130px] cursor-pointer truncate rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${
                    modelId === 'custom'
                      ? 'bg-[#E8A33D] text-[#090A0F]'
                      : 'text-[#CBD5E1] hover:bg-white/10 hover:text-white'
                  }`}
                  title={customMeta.description}
                >
                  {customMeta.title}
                </button>
              )}
            </div>

            {/* Lighting preset */}
            <div className="flex items-center gap-1 border-r border-white/10 pr-2">
              <SunMedium className="mr-0.5 h-3.5 w-3.5 text-[#98A2B3]" />
              {(
                [
                  { id: 'studio', label: 'Studio' },
                  { id: 'crimson', label: 'Crimson' },
                  { id: 'cyber', label: 'Cyber' },
                ] as const
              ).map((l) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setLighting(l.id)}
                  className={`cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                    lighting === l.id
                      ? 'bg-white/18 text-white'
                      : 'text-[#98A2B3] hover:bg-white/8 hover:text-white'
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>

            {/* Camera view presets */}
            <div className="flex items-center gap-1 border-r border-white/10 pr-2">
              {(['hero', 'top', 'side', 'close'] as const).map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => applyCameraPreset(p)}
                  className="cursor-pointer rounded-lg px-2 py-1 text-[11px] font-medium capitalize text-[#CBD5E1] transition-colors hover:bg-white/10 hover:text-white"
                >
                  {p}
                </button>
              ))}
            </div>

            {/* Play/Pause, Grid, Reset */}
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setAutoSpin((s) => !s)}
                title={autoSpin ? 'Pause motion' : 'Resume motion'}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-white/12 bg-white/6 px-2.5 py-1 text-[11px] font-medium text-[#E8ECF2] hover:bg-white/12"
              >
                {autoSpin ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                {autoSpin ? 'Pause' : 'Play'}
              </button>
              <button
                type="button"
                onClick={() => setShowGrid((g) => !g)}
                title="Toggle floor grid"
                className={`cursor-pointer rounded-lg border p-1.5 transition-colors ${
                  showGrid
                    ? 'border-[#E8A33D]/45 bg-[#E8A33D]/15 text-[#F5BE6B]'
                    : 'border-white/12 bg-white/5 text-[#98A2B3] hover:text-white'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => applyCameraPreset('hero')}
                title="Reset camera"
                className="cursor-pointer rounded-lg border border-white/12 bg-white/5 p-1.5 text-[#CBD5E1] transition-colors hover:bg-white/12 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
