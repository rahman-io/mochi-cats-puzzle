import * as THREE from 'three';
import { CatArchetype } from './types';

export interface CatRig {
  root: THREE.Group;
  squash: THREE.Group;
  body: THREE.Group;
  head: THREE.Group;
  leftEar: THREE.Group;
  rightEar: THREE.Group;
  tail: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  leftPaw: THREE.Group;
  rightPaw: THREE.Group;
  accessory: THREE.Group | null;
  isSleepingEyes: boolean;
  archetype: CatArchetype;
  baseYaw: number;
  phase: number;
  // Transient animation states
  dropT: number;
  dropActive: boolean;
  hopEnergy: number;
  shakeEnergy: number;
  blinkTimer: number;
  blinkProgress: number;
  earTwitchTimer: number;
  earTwitchAmount: number;
  isConflict: boolean;
  isStarter: boolean;
  removed: boolean;
  removeT: number;
}

// --- Global Shared Material & Geometry Cache (zero shader bloat & zero VRAM leaks!) ---
interface SharedCatAssets {
  // Materials
  eyeDarkMat: THREE.MeshPhysicalMaterial; // Tiny glass-bead eyes keep clearcoat sparkle!
  eyeHighlightMat: THREE.MeshBasicMaterial;
  eyeRimMat: THREE.MeshStandardMaterial;
  blushMat: THREE.MeshStandardMaterial;
  innerEarMat: THREE.MeshStandardMaterial;
  whiteFurMat: THREE.MeshStandardMaterial;
  creamFurMat: THREE.MeshStandardMaterial;
  capMat: THREE.MeshStandardMaterial;
  apricotPatchMat: THREE.MeshStandardMaterial;
  caramelMat: THREE.MeshStandardMaterial;
  charcoalMat: THREE.MeshStandardMaterial;
  slateGreyMat: THREE.MeshStandardMaterial;
  peachCreamMat: THREE.MeshStandardMaterial;
  peachAccentMat: THREE.MeshStandardMaterial;
  matchaTipMat: THREE.MeshStandardMaterial;
  tabbyMat: THREE.MeshStandardMaterial;
  tabbyTex: THREE.CanvasTexture;
  stemMat: THREE.MeshStandardMaterial;
  leafMat: THREE.MeshStandardMaterial;
  bowMat: THREE.MeshStandardMaterial;

  // Reusable Primitives (shared across every cat on the board!)
  sphereHi: THREE.SphereGeometry;
  sphereMed: THREE.SphereGeometry;
  sphereLo: THREE.SphereGeometry;
  earOuterGeo: THREE.ConeGeometry;
  earInnerGeo: THREE.ConeGeometry;
  earTipGeo: THREE.SphereGeometry;
  blushGeo: THREE.SphereGeometry;
  capsuleArmGeo: THREE.CapsuleGeometry;
  capsuleStretchPawGeo: THREE.CapsuleGeometry;
  sleepyEyeTubeGeo: THREE.TubeGeometry;
  sleepyEyeCapGeo: THREE.SphereGeometry;
  capCuffGeo: THREE.TorusGeometry;
  collarGeo: THREE.TorusGeometry;
  eyeRimGeo: THREE.TorusGeometry;
  stemGeo: THREE.TubeGeometry;
  leafGeo: THREE.SphereGeometry;
  bowLoopGeo: THREE.SphereGeometry;
  tailGeos: Map<string, THREE.TubeGeometry>;
}

let sharedAssets: SharedCatAssets | null = null;

function createTabbyTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E5A25C';
  ctx.fillRect(0, 0, 128, 128);
  ctx.fillStyle = '#C97C3A';
  for (let i = 0; i < 6; i++) {
    const x = 9 + i * 21;
    ctx.beginPath();
    ctx.ellipse(x, 64, 5.5, 65, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 240, 212, 0.14)';
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makePlushMat(hex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex,
    roughness: 0.72,
    metalness: 0.0,
    envMapIntensity: 0.8,
  });
}

function ensureSharedAssets(): SharedCatAssets {
  if (sharedAssets) return sharedAssets;

  const tabbyTex = createTabbyTexture();

  const earOuterGeo = new THREE.ConeGeometry(0.115, 0.19, 12);
  earOuterGeo.scale(1.0, 1.0, 0.68);
  const earInnerGeo = new THREE.ConeGeometry(0.068, 0.118, 10);
  earInnerGeo.scale(1.0, 1.0, 0.35);
  const blushGeo = new THREE.SphereGeometry(0.036, 8, 6);
  blushGeo.scale(1.35, 0.72, 0.35);

  const sleepyCurve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.042, -0.008, 0),
    new THREE.Vector3(0, 0.028, 0.008),
    new THREE.Vector3(0.042, -0.008, 0),
  );
  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.01, 0.06, 0),
    new THREE.Vector3(0, 0.11, 0.005),
  ]);
  const leafGeo = new THREE.SphereGeometry(0.055, 8, 6);
  leafGeo.scale(1.4, 0.35, 0.78);
  const bowLoopGeo = new THREE.SphereGeometry(0.044, 8, 6);
  bowLoopGeo.scale(1.25, 0.75, 0.55);

  sharedAssets = {
    // Only tiny glass-bead eyes use clearcoat (<0.2% pixels, keeps signature sparkling charm!)
    eyeDarkMat: new THREE.MeshPhysicalMaterial({
      color: 0x1e1612,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
    }),
    eyeHighlightMat: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    eyeRimMat: new THREE.MeshStandardMaterial({ color: 0xd8dadf, roughness: 0.38 }),
    blushMat: new THREE.MeshStandardMaterial({
      color: 0xec8e87,
      roughness: 0.85,
      transparent: true,
      opacity: 0.72,
    }),
    innerEarMat: makePlushMat(0xe29d93),
    whiteFurMat: makePlushMat(0xf7f1e6),
    creamFurMat: makePlushMat(0xeadac1),
    capMat: makePlushMat(0xe9d8bc),
    apricotPatchMat: makePlushMat(0xe8bd8f),
    caramelMat: makePlushMat(0xc9884e),
    charcoalMat: makePlushMat(0x56504d),
    slateGreyMat: makePlushMat(0x888b92),
    peachCreamMat: makePlushMat(0xfbe5d8),
    peachAccentMat: makePlushMat(0xf2b5a2),
    matchaTipMat: makePlushMat(0xaec88d),
    tabbyMat: new THREE.MeshStandardMaterial({
      map: tabbyTex,
      roughness: 0.72,
      metalness: 0.0,
      envMapIntensity: 0.8,
    }),
    tabbyTex,
    stemMat: makePlushMat(0x6ea05a),
    leafMat: makePlushMat(0x8cc66e),
    bowMat: makePlushMat(0xe98c7a),

    // Balanced smooth tessellation (~65% fewer triangles than 24x20 spheres!)
    sphereHi: new THREE.SphereGeometry(1, 16, 12),
    sphereMed: new THREE.SphereGeometry(1, 12, 9),
    sphereLo: new THREE.SphereGeometry(1, 8, 6),
    earOuterGeo,
    earInnerGeo,
    earTipGeo: new THREE.SphereGeometry(0.036, 8, 6),
    blushGeo,
    capsuleArmGeo: new THREE.CapsuleGeometry(0.05, 0.11, 5, 8),
    capsuleStretchPawGeo: new THREE.CapsuleGeometry(0.044, 0.12, 5, 8),
    sleepyEyeTubeGeo: new THREE.TubeGeometry(sleepyCurve, 10, 0.0115, 6, false),
    sleepyEyeCapGeo: new THREE.SphereGeometry(0.0115, 6, 6),
    capCuffGeo: new THREE.TorusGeometry(0.115, 0.028, 7, 16),
    collarGeo: new THREE.TorusGeometry(0.155, 0.019, 6, 16),
    eyeRimGeo: new THREE.TorusGeometry(1.02, 0.15, 6, 14),
    stemGeo: new THREE.TubeGeometry(stemCurve, 6, 0.013, 6, false),
    leafGeo,
    bowLoopGeo,
    tailGeos: new Map(),
  };

  return sharedAssets;
}

export function disposeSharedCatAssets(): void {
  if (!sharedAssets) return;
  const a = sharedAssets;
  a.eyeDarkMat.dispose();
  a.eyeHighlightMat.dispose();
  a.eyeRimMat.dispose();
  a.blushMat.dispose();
  a.innerEarMat.dispose();
  a.whiteFurMat.dispose();
  a.creamFurMat.dispose();
  a.capMat.dispose();
  a.apricotPatchMat.dispose();
  a.caramelMat.dispose();
  a.charcoalMat.dispose();
  a.slateGreyMat.dispose();
  a.peachCreamMat.dispose();
  a.peachAccentMat.dispose();
  a.matchaTipMat.dispose();
  a.tabbyMat.dispose();
  a.tabbyTex.dispose();
  a.stemMat.dispose();
  a.leafMat.dispose();
  a.bowMat.dispose();

  a.sphereHi.dispose();
  a.sphereMed.dispose();
  a.sphereLo.dispose();
  a.earOuterGeo.dispose();
  a.earInnerGeo.dispose();
  a.earTipGeo.dispose();
  a.blushGeo.dispose();
  a.capsuleArmGeo.dispose();
  a.capsuleStretchPawGeo.dispose();
  a.sleepyEyeTubeGeo.dispose();
  a.sleepyEyeCapGeo.dispose();
  a.capCuffGeo.dispose();
  a.collarGeo.dispose();
  a.eyeRimGeo.dispose();
  a.stemGeo.dispose();
  a.leafGeo.dispose();
  a.bowLoopGeo.dispose();
  a.tailGeos.forEach((g) => g.dispose());
  a.tailGeos.clear();
  sharedAssets = null;
}

function getTailTube(key: string, points: THREE.Vector3[], radius: number): THREE.TubeGeometry {
  const a = ensureSharedAssets();
  let geo = a.tailGeos.get(key);
  if (!geo) {
    const curve = new THREE.CatmullRomCurve3(points);
    geo = new THREE.TubeGeometry(curve, 10, radius, 6, false);
    a.tailGeos.set(key, geo);
  }
  return geo;
}

function buildEar(
  outerMat: THREE.Material,
  innerMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const outer = new THREE.Mesh(a.earOuterGeo, outerMat);
  outer.position.y = 0.075;
  outer.castShadow = true;
  g.add(outer);

  const tip = new THREE.Mesh(a.earTipGeo, outerMat);
  tip.position.y = 0.15;
  tip.scale.set(1.0, 0.8, 0.7);
  g.add(tip);

  const inner = new THREE.Mesh(a.earInnerGeo, innerMat);
  inner.position.set(0, 0.062, 0.044);
  g.add(inner);

  return g;
}

/** Oversized glossy glass-bead eye with twin crisp white catchlights — NO nose, NO mouth! */
function buildGlossyEye(radius = 0.044, withRim = false): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();

  if (withRim) {
    const rim = new THREE.Mesh(a.eyeRimGeo, a.eyeRimMat);
    rim.scale.setScalar(radius);
    rim.position.z = -radius * 0.1;
    g.add(rim);
  }

  const ball = new THREE.Mesh(a.sphereMed, a.eyeDarkMat);
  ball.scale.set(radius, radius * 1.06, radius * 0.72);
  g.add(ball);

  const hi1 = new THREE.Mesh(a.sphereLo, a.eyeHighlightMat);
  hi1.scale.setScalar(radius * 0.32);
  hi1.position.set(-radius * 0.28, radius * 0.28, radius * 0.62);
  g.add(hi1);

  const hi2 = new THREE.Mesh(a.sphereLo, a.eyeHighlightMat);
  hi2.scale.setScalar(radius * 0.14);
  hi2.position.set(radius * 0.24, -radius * 0.26, radius * 0.66);
  g.add(hi2);

  return g;
}

/** Peaceful closed crescent sleeping eye (^ ^) — zero nose, zero mouth! */
function buildSleepyCrescentEye(scale = 1): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();
  g.scale.setScalar(scale);

  const mesh = new THREE.Mesh(a.sleepyEyeTubeGeo, a.eyeDarkMat);
  g.add(mesh);

  const c1 = new THREE.Mesh(a.sleepyEyeCapGeo, a.eyeDarkMat);
  c1.position.set(-0.042, -0.008, 0);
  const c2 = new THREE.Mesh(a.sleepyEyeCapGeo, a.eyeDarkMat);
  c2.position.set(0.042, -0.008, 0);
  g.add(c1, c2);
  return g;
}

function addRosyBlush(parent: THREE.Group, xSpread: number, y: number, z: number, scale = 1) {
  const a = ensureSharedAssets();
  const left = new THREE.Mesh(a.blushGeo, a.blushMat);
  left.scale.setScalar(scale);
  left.position.set(-xSpread, y, z);
  const right = new THREE.Mesh(a.blushGeo, a.blushMat);
  right.scale.setScalar(scale);
  right.position.set(xSpread, y, z);
  parent.add(left, right);
}

function buildCurvedTail(
  key: string,
  points: THREE.Vector3[],
  radius: number,
  mat: THREE.Material,
  tipMat?: THREE.Material,
): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();
  const tube = new THREE.Mesh(getTailTube(key, points, radius), mat);
  tube.castShadow = true;
  g.add(tube);

  const end = points[points.length - 1];
  const tip = new THREE.Mesh(a.sphereLo, tipMat ?? mat);
  tip.scale.setScalar(radius * 1.05);
  tip.position.copy(end);
  g.add(tip);
  return g;
}

function buildPaw(mat: THREE.Material, rx = 0.055, ry = 0.045, rz = 0.068): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(a.sphereLo, mat);
  mesh.scale.set(rx, ry, rz);
  g.add(mesh);
  return g;
}

function buildSleepingCap(): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();

  const cuff = new THREE.Mesh(a.capCuffGeo, a.capMat);
  cuff.rotation.x = Math.PI / 2 - 0.12;
  cuff.castShadow = true;
  g.add(cuff);

  // Smooth drooping cap built with 6 tapering spheres (replaces 13 heavy spheres)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(0.02, 0.12, -0.02),
    new THREE.Vector3(0.09, 0.18, -0.08),
    new THREE.Vector3(0.18, 0.12, -0.13),
  ]);
  const segs = 6;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const r = THREE.MathUtils.lerp(0.105, 0.032, t);
    const blob = new THREE.Mesh(a.sphereMed, a.capMat);
    blob.scale.setScalar(r);
    blob.position.copy(p);
    blob.castShadow = i === 0 || i === 3;
    g.add(blob);
  }

  const pom = new THREE.Mesh(a.sphereLo, a.whiteFurMat);
  pom.scale.setScalar(0.045);
  pom.position.set(0.19, 0.115, -0.14);
  g.add(pom);

  return g;
}

function buildLeafSprout(): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();
  const stem = new THREE.Mesh(a.stemGeo, a.stemMat);
  g.add(stem);

  const l1 = new THREE.Mesh(a.leafGeo, a.leafMat);
  l1.position.set(-0.058, 0.115, 0.01);
  l1.rotation.z = 0.42;

  const l2 = new THREE.Mesh(a.leafGeo, a.leafMat);
  l2.position.set(0.056, 0.125, -0.005);
  l2.rotation.z = -0.35;

  g.add(l1, l2);
  return g;
}

function buildNeckBow(): THREE.Group {
  const a = ensureSharedAssets();
  const g = new THREE.Group();

  const collar = new THREE.Mesh(a.collarGeo, a.bowMat);
  collar.rotation.x = Math.PI / 2;
  g.add(collar);

  const left = new THREE.Mesh(a.bowLoopGeo, a.bowMat);
  left.position.set(-0.048, -0.005, 0.165);
  left.rotation.z = 0.25;
  const right = new THREE.Mesh(a.bowLoopGeo, a.bowMat);
  right.position.set(0.048, -0.005, 0.165);
  right.rotation.z = -0.25;
  const knot = new THREE.Mesh(a.sphereLo, a.bowMat);
  knot.scale.setScalar(0.025);
  knot.position.set(0, -0.006, 0.172);
  g.add(left, right, knot);

  return g;
}

/**
 * Builds one of the 6 ultra-cute 3D dumpling cat models using globally pooled assets.
 * STRICT RULE: ONLY eyes + body + ears/paws/tail (+ cozy accessory) — NO nose, NO mouth!
 * Pivot is strictly bottom-center at y = 0.
 */
export function buildCat(archetype: CatArchetype, phase = 0, baseYaw = 0): CatRig {
  const a = ensureSharedAssets();

  const root = new THREE.Group();
  const squash = new THREE.Group();
  const body = new THREE.Group();
  const head = new THREE.Group();
  let leftEar = new THREE.Group();
  let rightEar = new THREE.Group();
  let tail = new THREE.Group();
  let leftEye = new THREE.Group();
  let rightEye = new THREE.Group();
  let leftPaw = new THREE.Group();
  let rightPaw = new THREE.Group();
  let accessory: THREE.Group | null = null;
  let isSleepingEyes = false;

  squash.add(body);
  root.add(squash);

  if (archetype === 'joy') {
    const torso = new THREE.Mesh(a.sphereHi, a.creamFurMat);
    torso.scale.set(0.215 * 1.04, 0.215 * 1.12, 0.215 * 0.94);
    torso.position.set(0, 0.27, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    const lLeg = new THREE.Mesh(a.sphereLo, a.creamFurMat);
    lLeg.scale.set(0.068 * 0.95, 0.068 * 0.82, 0.068 * 1.15);
    lLeg.position.set(-0.088, 0.055, 0.03);
    const rLeg = new THREE.Mesh(a.sphereLo, a.creamFurMat);
    rLeg.scale.set(0.068 * 0.95, 0.068 * 0.82, 0.068 * 1.15);
    rLeg.position.set(0.088, 0.055, 0.03);
    body.add(lLeg, rLeg);

    leftPaw = new THREE.Group();
    leftPaw.position.set(-0.185, 0.31, 0.03);
    const la = new THREE.Mesh(a.capsuleArmGeo, a.creamFurMat);
    la.position.set(-0.045, 0.075, 0.01);
    la.rotation.z = 0.62;
    la.castShadow = true;
    leftPaw.add(la);
    const lPatch = new THREE.Mesh(a.sphereLo, a.apricotPatchMat);
    lPatch.scale.set(0.048 * 0.9, 0.048, 0.048 * 0.85);
    lPatch.position.set(-0.078, 0.115, 0.012);
    leftPaw.add(lPatch);

    rightPaw = new THREE.Group();
    rightPaw.position.set(0.185, 0.31, 0.03);
    const ra = new THREE.Mesh(a.capsuleArmGeo, a.creamFurMat);
    ra.position.set(0.045, 0.075, 0.01);
    ra.rotation.z = -0.62;
    ra.castShadow = true;
    rightPaw.add(ra);
    const rPatch = new THREE.Mesh(a.sphereLo, a.apricotPatchMat);
    rPatch.scale.set(0.048 * 0.9, 0.048, 0.048 * 0.85);
    rPatch.position.set(0.078, 0.115, 0.012);
    rightPaw.add(rPatch);
    body.add(leftPaw, rightPaw);

    head.position.set(0, 0.49, 0.015);
    const skull = new THREE.Mesh(a.sphereHi, a.whiteFurMat);
    skull.scale.set(0.215 * 1.16, 0.215 * 0.96, 0.215 * 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    const patch = new THREE.Mesh(a.sphereMed, a.apricotPatchMat);
    patch.position.set(0.015, 0.11, 0.07);
    patch.scale.set(0.125 * 1.35, 0.125 * 0.72, 0.125 * 0.9);
    head.add(patch);

    leftEar = buildEar(a.whiteFurMat, a.innerEarMat, 0.96);
    leftEar.position.set(-0.155, 0.125, 0.0);
    leftEar.rotation.z = 0.28;
    rightEar = buildEar(a.apricotPatchMat, a.innerEarMat, 0.96);
    rightEar.position.set(0.155, 0.125, 0.0);
    rightEar.rotation.z = -0.28;
    head.add(leftEar, rightEar);

    leftEye = buildGlossyEye(0.042);
    leftEye.position.set(-0.088, 0.0, 0.198);
    rightEye = buildGlossyEye(0.042);
    rightEye.position.set(0.088, 0.0, 0.198);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.138, -0.048, 0.175, 0.95);
    body.add(head);

    tail = buildCurvedTail(
      'joy',
      [
        new THREE.Vector3(0, 0.14, -0.15),
        new THREE.Vector3(-0.08, 0.2, -0.25),
        new THREE.Vector3(-0.13, 0.3, -0.22),
      ],
      0.044,
      a.creamFurMat,
      a.apricotPatchMat,
    );
    body.add(tail);
  } else if (archetype === 'sleepy') {
    isSleepingEyes = true;
    const loaf = new THREE.Mesh(a.sphereHi, a.whiteFurMat);
    loaf.scale.set(0.24, 0.24 * 0.68, 0.24 * 1.32);
    loaf.position.set(0, 0.15, -0.04);
    loaf.castShadow = true;
    loaf.receiveShadow = true;
    body.add(loaf);

    const p1 = new THREE.Mesh(a.sphereMed, a.caramelMat);
    p1.scale.set(0.14 * 0.95, 0.14 * 0.62, 0.14 * 1.1);
    p1.position.set(-0.09, 0.22, -0.08);
    const p2 = new THREE.Mesh(a.sphereMed, a.charcoalMat);
    p2.scale.set(0.125 * 0.9, 0.125 * 0.65, 0.125);
    p2.position.set(0.11, 0.2, -0.16);
    body.add(p1, p2);

    leftPaw = buildPaw(a.whiteFurMat, 0.058, 0.042, 0.082);
    leftPaw.position.set(-0.095, 0.04, 0.22);
    rightPaw = buildPaw(a.whiteFurMat, 0.058, 0.042, 0.082);
    rightPaw.position.set(0.095, 0.04, 0.22);
    body.add(leftPaw, rightPaw);

    head.position.set(0, 0.245, 0.19);
    const skull = new THREE.Mesh(a.sphereHi, a.whiteFurMat);
    skull.scale.set(0.195 * 1.16, 0.195 * 0.92, 0.195 * 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    const hPatchL = new THREE.Mesh(a.sphereMed, a.charcoalMat);
    hPatchL.position.set(-0.095, 0.095, 0.01);
    hPatchL.scale.set(0.115, 0.115 * 0.72, 0.115 * 0.92);
    const hPatchR = new THREE.Mesh(a.sphereMed, a.caramelMat);
    hPatchR.position.set(0.1, 0.09, 0.01);
    hPatchR.scale.set(0.11 * 0.98, 0.11 * 0.72, 0.11 * 0.9);
    head.add(hPatchL, hPatchR);

    leftEar = buildEar(a.charcoalMat, a.innerEarMat, 0.9);
    leftEar.position.set(-0.142, 0.115, -0.01);
    leftEar.rotation.z = 0.34;
    rightEar = buildEar(a.caramelMat, a.innerEarMat, 0.9);
    rightEar.position.set(0.142, 0.115, -0.01);
    rightEar.rotation.z = -0.34;
    head.add(leftEar, rightEar);

    leftEye = buildSleepyCrescentEye(0.98);
    leftEye.position.set(-0.082, 0.01, 0.188);
    rightEye = buildSleepyCrescentEye(0.98);
    rightEye.position.set(0.082, 0.01, 0.188);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.132, -0.036, 0.168, 0.9);

    accessory = buildSleepingCap();
    accessory.position.set(0.015, 0.16, -0.02);
    accessory.rotation.set(-0.18, 0.3, -0.16);
    head.add(accessory);
    body.add(head);

    tail = buildCurvedTail(
      'sleepy',
      [
        new THREE.Vector3(0.05, 0.08, -0.32),
        new THREE.Vector3(0.2, 0.075, -0.25),
        new THREE.Vector3(0.25, 0.085, -0.06),
      ],
      0.048,
      a.charcoalMat,
      a.caramelMat,
    );
    body.add(tail);
  } else if (archetype === 'ginger') {
    const torso = new THREE.Mesh(a.sphereHi, a.tabbyMat);
    torso.scale.set(0.195 * 0.98, 0.195 * 0.82, 0.195 * 1.38);
    torso.position.set(0, 0.185, -0.02);
    torso.rotation.x = 0.14;
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    const chest = new THREE.Mesh(a.sphereMed, a.whiteFurMat);
    chest.position.set(0, 0.13, 0.13);
    chest.scale.set(0.14 * 0.95, 0.14 * 0.72, 0.14 * 0.85);
    body.add(chest);

    const hl = new THREE.Mesh(a.sphereLo, a.tabbyMat);
    hl.scale.set(0.072 * 0.88, 0.072, 0.072 * 1.08);
    hl.position.set(-0.11, 0.072, -0.16);
    const hr = new THREE.Mesh(a.sphereLo, a.tabbyMat);
    hr.scale.set(0.072 * 0.88, 0.072, 0.072 * 1.08);
    hr.position.set(0.11, 0.072, -0.16);
    body.add(hl, hr);

    leftPaw = new THREE.Group();
    leftPaw.position.set(-0.105, 0.055, 0.22);
    const lp = new THREE.Mesh(a.capsuleStretchPawGeo, a.tabbyMat);
    lp.rotation.x = Math.PI / 2 - 0.15;
    const lSock = new THREE.Mesh(a.sphereLo, a.whiteFurMat);
    lSock.position.set(0, -0.01, 0.085);
    lSock.scale.set(0.048 * 1.05, 0.048 * 0.76, 0.048 * 1.2);
    leftPaw.add(lp, lSock);

    rightPaw = new THREE.Group();
    rightPaw.position.set(0.105, 0.055, 0.22);
    const rp = new THREE.Mesh(a.capsuleStretchPawGeo, a.tabbyMat);
    rp.rotation.x = Math.PI / 2 - 0.15;
    const rSock = new THREE.Mesh(a.sphereLo, a.whiteFurMat);
    rSock.position.set(0, -0.01, 0.085);
    rSock.scale.set(0.048 * 1.05, 0.048 * 0.76, 0.048 * 1.2);
    rightPaw.add(rp, rSock);
    body.add(leftPaw, rightPaw);

    head.position.set(0, 0.265, 0.19);
    head.rotation.x = -0.08;
    const skull = new THREE.Mesh(a.sphereHi, a.tabbyMat);
    skull.scale.set(0.205 * 1.16, 0.205 * 0.94, 0.205 * 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    const cheekBib = new THREE.Mesh(a.sphereMed, a.whiteFurMat);
    cheekBib.position.set(0, -0.05, 0.115);
    cheekBib.scale.set(0.13 * 1.15, 0.13 * 0.75, 0.13 * 0.72);
    head.add(cheekBib);

    leftEar = buildEar(a.tabbyMat, a.innerEarMat, 0.96);
    leftEar.position.set(-0.15, 0.12, 0.01);
    leftEar.rotation.z = 0.28;
    rightEar = buildEar(a.tabbyMat, a.innerEarMat, 0.96);
    rightEar.position.set(0.15, 0.12, 0.01);
    rightEar.rotation.z = -0.28;
    head.add(leftEar, rightEar);

    leftEye = buildGlossyEye(0.043);
    leftEye.position.set(-0.088, 0.012, 0.195);
    rightEye = buildGlossyEye(0.043);
    rightEye.position.set(0.088, 0.012, 0.195);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.136, -0.036, 0.174, 0.92);
    body.add(head);

    tail = buildCurvedTail(
      'ginger',
      [
        new THREE.Vector3(0, 0.21, -0.26),
        new THREE.Vector3(0.03, 0.34, -0.34),
        new THREE.Vector3(-0.02, 0.48, -0.28),
      ],
      0.044,
      a.tabbyMat,
      a.whiteFurMat,
    );
    body.add(tail);
  } else if (archetype === 'tuxedo') {
    const loaf = new THREE.Mesh(a.sphereHi, a.slateGreyMat);
    loaf.scale.set(0.245 * 1.06, 0.245 * 0.76, 0.245 * 1.24);
    loaf.position.set(0, 0.17, -0.02);
    loaf.castShadow = true;
    loaf.receiveShadow = true;
    body.add(loaf);

    const bib = new THREE.Mesh(a.sphereMed, a.whiteFurMat);
    bib.position.set(0, 0.11, 0.18);
    bib.scale.set(0.155 * 0.95, 0.155 * 0.78, 0.155 * 0.8);
    body.add(bib);

    leftPaw = buildPaw(a.whiteFurMat, 0.06, 0.045, 0.078);
    leftPaw.position.set(-0.098, 0.042, 0.24);
    rightPaw = buildPaw(a.whiteFurMat, 0.06, 0.045, 0.078);
    rightPaw.position.set(0.098, 0.042, 0.24);
    body.add(leftPaw, rightPaw);

    head.position.set(0, 0.28, 0.16);
    const skull = new THREE.Mesh(a.sphereHi, a.slateGreyMat);
    skull.scale.set(0.215 * 1.16, 0.215 * 0.96, 0.215);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    const whiteMask = new THREE.Mesh(a.sphereMed, a.whiteFurMat);
    whiteMask.position.set(0, -0.045, 0.125);
    whiteMask.scale.set(0.135 * 1.08, 0.135 * 0.78, 0.135 * 0.78);
    head.add(whiteMask);

    leftEar = buildEar(a.slateGreyMat, a.innerEarMat, 0.95);
    leftEar.position.set(-0.155, 0.13, 0.0);
    leftEar.rotation.z = 0.24;
    rightEar = buildEar(a.slateGreyMat, a.innerEarMat, 0.95);
    rightEar.position.set(0.155, 0.13, 0.0);
    rightEar.rotation.z = -0.24;
    head.add(leftEar, rightEar);

    leftEye = buildGlossyEye(0.049, true);
    leftEye.position.set(-0.09, 0.014, 0.2);
    rightEye = buildGlossyEye(0.049, true);
    rightEye.position.set(0.09, 0.014, 0.2);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.145, -0.04, 0.18, 0.95);
    body.add(head);

    tail = buildCurvedTail(
      'tuxedo',
      [
        new THREE.Vector3(0, 0.14, -0.28),
        new THREE.Vector3(-0.06, 0.26, -0.34),
        new THREE.Vector3(-0.02, 0.39, -0.28),
      ],
      0.046,
      a.slateGreyMat,
      a.whiteFurMat,
    );
    body.add(tail);
  } else if (archetype === 'mochi') {
    const torso = new THREE.Mesh(a.sphereHi, a.peachCreamMat);
    torso.scale.set(0.225 * 1.06, 0.225 * 0.96, 0.225);
    torso.position.set(0, 0.2, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    leftPaw = buildPaw(a.whiteFurMat, 0.056, 0.044, 0.072);
    leftPaw.position.set(-0.092, 0.04, 0.18);
    rightPaw = buildPaw(a.whiteFurMat, 0.056, 0.044, 0.072);
    rightPaw.position.set(0.092, 0.04, 0.18);
    body.add(leftPaw, rightPaw);

    accessory = buildNeckBow();
    accessory.position.set(0, 0.325, 0.02);
    body.add(accessory);

    head.position.set(0, 0.455, 0.015);
    const skull = new THREE.Mesh(a.sphereHi, a.whiteFurMat);
    skull.scale.set(0.215 * 1.18, 0.215 * 0.94, 0.215 * 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    leftEar = buildEar(a.peachCreamMat, a.innerEarMat, 0.98);
    leftEar.position.set(-0.155, 0.12, 0.0);
    leftEar.rotation.z = 0.28;
    rightEar = buildEar(a.peachAccentMat, a.innerEarMat, 0.98);
    rightEar.position.set(0.155, 0.12, 0.0);
    rightEar.rotation.z = -0.28;
    head.add(leftEar, rightEar);

    leftEye = buildGlossyEye(0.046);
    leftEye.position.set(-0.088, 0.006, 0.2);
    rightEye = buildGlossyEye(0.046);
    rightEye.position.set(0.088, 0.006, 0.2);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.142, -0.042, 0.178, 1.02);
    body.add(head);

    tail = buildCurvedTail(
      'mochi',
      [
        new THREE.Vector3(0, 0.12, -0.2),
        new THREE.Vector3(0.09, 0.18, -0.28),
        new THREE.Vector3(0.14, 0.29, -0.24),
      ],
      0.044,
      a.peachCreamMat,
      a.peachAccentMat,
    );
    body.add(tail);
  } else {
    const torso = new THREE.Mesh(a.sphereHi, a.creamFurMat);
    torso.scale.set(0.23 * 1.1, 0.23 * 0.9, 0.23 * 1.06);
    torso.position.set(0, 0.19, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    leftPaw = buildPaw(a.whiteFurMat, 0.058, 0.042, 0.072);
    leftPaw.position.set(-0.098, 0.04, 0.185);
    rightPaw = buildPaw(a.whiteFurMat, 0.058, 0.042, 0.072);
    rightPaw.position.set(0.098, 0.04, 0.185);
    body.add(leftPaw, rightPaw);

    head.position.set(0, 0.43, 0.02);
    const skull = new THREE.Mesh(a.sphereHi, a.whiteFurMat);
    skull.scale.set(0.21 * 1.16, 0.21 * 0.95, 0.21 * 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    leftEar = buildEar(a.matchaTipMat, a.innerEarMat, 0.95);
    leftEar.position.set(-0.15, 0.125, 0.0);
    leftEar.rotation.z = 0.27;
    rightEar = buildEar(a.matchaTipMat, a.innerEarMat, 0.95);
    rightEar.position.set(0.15, 0.125, 0.0);
    rightEar.rotation.z = -0.27;
    head.add(leftEar, rightEar);

    leftEye = buildGlossyEye(0.045);
    leftEye.position.set(-0.086, 0.008, 0.198);
    rightEye = buildGlossyEye(0.045);
    rightEye.position.set(0.086, 0.008, 0.198);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.138, -0.04, 0.175, 0.96);

    accessory = buildLeafSprout();
    accessory.position.set(0, 0.185, 0.01);
    head.add(accessory);
    body.add(head);

    tail = buildCurvedTail(
      'sprout',
      [
        new THREE.Vector3(0, 0.12, -0.21),
        new THREE.Vector3(-0.08, 0.2, -0.29),
        new THREE.Vector3(-0.04, 0.31, -0.26),
      ],
      0.046,
      a.creamFurMat,
      a.matchaTipMat,
    );
    body.add(tail);
  }

  root.rotation.y = baseYaw;

  return {
    root,
    squash,
    body,
    head,
    leftEar,
    rightEar,
    tail,
    leftEye,
    rightEye,
    leftPaw,
    rightPaw,
    accessory,
    isSleepingEyes,
    archetype,
    baseYaw,
    phase,
    dropT: 1,
    dropActive: false,
    hopEnergy: 0,
    shakeEnergy: 0,
    blinkTimer: 1.5 + Math.random() * 3.5,
    blinkProgress: 0,
    earTwitchTimer: 2.2 + Math.random() * 4.5,
    earTwitchAmount: 0,
    isConflict: false,
    isStarter: false,
    removed: false,
    removeT: 0,
  };
}

/**
 * Updates a cat's cozy living idle motion, squash-and-stretch landing, blinking,
 * ear twitches, tail wag, celebration hops, and surprised conflict shake.
 * Returns true if energetic motion requires 60fps pacing (and shadow updates on large displacement).
 */
export function updateCatRig(rig: CatRig, dt: number, elapsed: number, victoryDance = false): boolean {
  const t = elapsed + rig.phase;

  if (rig.removed) {
    rig.removeT = Math.min(1, rig.removeT + dt * 6.5);
    const s = Math.max(0.001, 1 - rig.removeT * rig.removeT);
    rig.squash.scale.set(
      s * (1 + rig.removeT * 0.2),
      s * (1 - rig.removeT * 0.25),
      s * (1 + rig.removeT * 0.2),
    );
    rig.squash.position.y = rig.removeT * 0.25;
    return true;
  }

  let energetic = victoryDance;
  let dropY = 0;
  let sx = 1;
  let sy = 1;
  let sz = 1;

  if (rig.dropActive) {
    energetic = true;
    rig.dropT = Math.min(1, rig.dropT + dt * 2.15);
    if (rig.dropT < 0) {
      rig.squash.visible = false;
      return true;
    }
    rig.squash.visible = true;
    const p = rig.dropT;
    if (p < 0.36) {
      const f = p / 0.36;
      const eased = f * f;
      dropY = 2.4 * (1 - eased);
      sy = 1 + (1 - f * 0.35) * 0.26;
      sx = sz = 1 / Math.sqrt(sy);
    } else if (p < 0.56) {
      const f = (p - 0.36) / 0.2;
      const squashWave = Math.sin(f * Math.PI);
      sy = 1 - squashWave * 0.34;
      sx = sz = 1 + squashWave * 0.22;
      dropY = 0;
    } else if (p < 0.8) {
      const f = (p - 0.56) / 0.24;
      const bounce = Math.sin(f * Math.PI);
      dropY = bounce * 0.22;
      sy = 1 + bounce * 0.14;
      sx = sz = 1 - bounce * 0.06;
    } else {
      const f = (p - 0.8) / 0.2;
      const settle = Math.sin(f * Math.PI) * (1 - f);
      sy = 1 - settle * 0.08;
      sx = sz = 1 + settle * 0.04;
      if (p >= 1) rig.dropActive = false;
    }
  }

  if (rig.hopEnergy > 0.001) {
    energetic = true;
    rig.hopEnergy = Math.max(0, rig.hopEnergy - dt * 2.4);
    const hopArc = Math.sin(rig.hopEnergy * Math.PI);
    dropY += hopArc * 0.28;
    sy *= 1 + hopArc * 0.12;
    sx *= 1 - hopArc * 0.05;
    sz *= 1 - hopArc * 0.05;
  }

  if (victoryDance) {
    const wave = Math.max(0, Math.sin(t * 6.2));
    dropY += wave * 0.24;
    sy *= 0.96 + wave * 0.12;
    sx *= 1.02 - wave * 0.04;
    sz *= 1.02 - wave * 0.04;
  }

  const breath = Math.sin(t * 2.5);
  sy *= 1 + breath * 0.026;
  sx *= 1 - breath * 0.015;
  sz *= 1 - breath * 0.015;

  let shakeX = 0;
  let shakeRot = 0;
  if (rig.shakeEnergy > 0.001 || rig.isConflict) {
    energetic = true;
    rig.shakeEnergy = Math.max(0, rig.shakeEnergy - dt * 2.2);
    const amp = rig.isConflict ? Math.max(0.35, rig.shakeEnergy) : rig.shakeEnergy;
    shakeX = Math.sin(elapsed * 26 + rig.phase) * 0.032 * amp;
    shakeRot = Math.sin(elapsed * 24 + rig.phase) * 0.11 * amp;
  }

  rig.squash.position.set(shakeX, dropY, 0);
  rig.squash.scale.set(sx, sy, sz);
  rig.body.rotation.z = Math.sin(t * 1.4) * 0.035 + shakeRot;
  rig.body.rotation.x = Math.cos(t * 1.1) * 0.025;

  rig.head.rotation.z = Math.sin(t * 1.85) * 0.065;
  rig.head.rotation.y = Math.sin(t * 0.9) * 0.1;
  rig.head.rotation.x = Math.sin(t * 2.5) * 0.03;

  rig.tail.rotation.y = Math.sin(t * 3.4) * 0.24;
  rig.tail.rotation.x = Math.cos(t * 2.7) * 0.08;

  if (rig.archetype === 'joy') {
    const wave = Math.sin(t * 4.2) * 0.18;
    rig.leftPaw.rotation.z = wave;
    rig.rightPaw.rotation.z = -wave;
  }

  if (rig.accessory) {
    if (rig.archetype === 'sprout') {
      rig.accessory.rotation.z = Math.sin(t * 3.8) * 0.11;
      rig.accessory.rotation.x = Math.cos(t * 2.6) * 0.06;
    } else if (rig.archetype === 'sleepy') {
      rig.accessory.rotation.z = -0.16 + Math.sin(t * 2.1) * 0.04;
    }
  }

  rig.earTwitchTimer -= dt;
  if (rig.earTwitchTimer <= 0) {
    rig.earTwitchTimer = 2.6 + Math.random() * 4.2;
    rig.earTwitchAmount = 1;
  }
  if (rig.earTwitchAmount > 0.01) {
    rig.earTwitchAmount = Math.max(0, rig.earTwitchAmount - dt * 5.2);
    const twitch = Math.sin(rig.earTwitchAmount * Math.PI * 2) * 0.22;
    rig.rightEar.rotation.z = -0.28 + twitch;
  } else {
    const baseTilt = rig.archetype === 'sleepy' ? 0.34 : 0.28;
    rig.leftEar.rotation.z = baseTilt + Math.sin(t * 1.5) * 0.025;
    rig.rightEar.rotation.z = -baseTilt - Math.sin(t * 1.5) * 0.025;
  }

  if (!rig.isSleepingEyes) {
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0 && rig.blinkProgress === 0) {
      rig.blinkProgress = 0.001;
    }
    if (rig.blinkProgress > 0) {
      rig.blinkProgress += dt * 7.8;
      if (rig.blinkProgress >= 1) {
        rig.blinkProgress = 0;
        rig.blinkTimer = 2.2 + Math.random() * 3.8;
      }
    }
    const eyeScaleY =
      rig.blinkProgress > 0 ? Math.max(0.08, Math.abs(Math.cos(rig.blinkProgress * Math.PI))) : 1;
    rig.leftEye.scale.y = eyeScaleY;
    rig.rightEye.scale.y = eyeScaleY;
  }

  return energetic;
}
