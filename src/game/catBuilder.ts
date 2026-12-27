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
  dropT: number; // 0..1 when dropping in
  dropActive: boolean;
  hopEnergy: number;
  shakeEnergy: number;
  blinkTimer: number;
  blinkProgress: number; // 0 open, 1 closed
  earTwitchTimer: number;
  earTwitchAmount: number;
  isConflict: boolean;
  isStarter: boolean;
  removed: boolean;
  removeT: number;
}

// Shared soft glossy glass-bead eye materials (NO nose, NO mouth!)
let sharedEyeDarkMat: THREE.MeshPhysicalMaterial | null = null;
let sharedEyeHighlightMat: THREE.MeshBasicMaterial | null = null;
let sharedBlushMat: THREE.MeshStandardMaterial | null = null;
let sharedInnerEarMat: THREE.MeshStandardMaterial | null = null;
let sharedWhiteFurMat: THREE.MeshPhysicalMaterial | null = null;
let sharedCreamFurMat: THREE.MeshPhysicalMaterial | null = null;
let sharedCapMat: THREE.MeshPhysicalMaterial | null = null;

function ensureSharedMats() {
  if (sharedEyeDarkMat) return;
  sharedEyeDarkMat = new THREE.MeshPhysicalMaterial({
    color: 0x1e1612,
    roughness: 0.06,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
  });
  sharedEyeHighlightMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
  });
  sharedBlushMat = new THREE.MeshStandardMaterial({
    color: 0xec8e87,
    roughness: 0.85,
    metalness: 0.0,
    transparent: true,
    opacity: 0.72,
  });
  sharedInnerEarMat = new THREE.MeshStandardMaterial({
    color: 0xe29d93,
    roughness: 0.82,
    metalness: 0.0,
  });
  sharedWhiteFurMat = new THREE.MeshPhysicalMaterial({
    color: 0xf7f1e6,
    roughness: 0.74,
    metalness: 0.0,
    sheen: 0.4,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xfffaf0),
  });
  sharedCreamFurMat = new THREE.MeshPhysicalMaterial({
    color: 0xeadac1,
    roughness: 0.76,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.72,
    sheenColor: new THREE.Color(0xfff1dc),
  });
  sharedCapMat = new THREE.MeshPhysicalMaterial({
    color: 0xe9d8bc,
    roughness: 0.88,
    metalness: 0.0,
    sheen: 0.45,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color(0xfff5e4),
  });
}

function makeVelvetMat(hex: number, sheenColor = 0xffffff): THREE.MeshPhysicalMaterial {
  return new THREE.MeshPhysicalMaterial({
    color: hex,
    roughness: 0.74,
    metalness: 0.0,
    sheen: 0.38,
    sheenRoughness: 0.7,
    sheenColor: new THREE.Color(sheenColor),
  });
}

/**
 * Generates a subtle procedural fur/tabby stripe texture on canvas for the Ginger cat.
 * Keeps the face completely free of nose or mouth!
 */
function makeTabbyMat(): THREE.MeshPhysicalMaterial {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#E5A25C';
  ctx.fillRect(0, 0, 256, 256);

  // Soft warm darker orange stripes
  ctx.fillStyle = '#C97C3A';
  for (let i = 0; i < 6; i++) {
    const x = 18 + i * 42;
    ctx.beginPath();
    ctx.ellipse(x, 128, 11, 130, 0.08, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle light creamy dapples
  ctx.fillStyle = 'rgba(255, 240, 212, 0.14)';
  ctx.fillRect(0, 0, 256, 256);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return new THREE.MeshPhysicalMaterial({
    map: tex,
    roughness: 0.74,
    metalness: 0.0,
    sheen: 0.55,
    sheenRoughness: 0.68,
    sheenColor: new THREE.Color(0xffe7c4),
  });
}

let cachedTabbyMat: THREE.MeshPhysicalMaterial | null = null;
function getTabbyMat(): THREE.MeshPhysicalMaterial {
  if (!cachedTabbyMat) cachedTabbyMat = makeTabbyMat();
  return cachedTabbyMat;
}

/** Builds a rounded cute triangle cat ear with soft inner recess */
function buildEar(
  outerMat: THREE.Material,
  innerMat: THREE.Material,
  scale = 1,
): THREE.Group {
  const g = new THREE.Group();

  const outerGeo = new THREE.ConeGeometry(0.115 * scale, 0.19 * scale, 20);
  outerGeo.scale(1.0, 1.0, 0.68);
  const outer = new THREE.Mesh(outerGeo, outerMat);
  outer.position.y = 0.075 * scale;
  outer.castShadow = true;
  outer.receiveShadow = true;
  g.add(outer);

  // Soft rounded ear tip so ears feel plush & toy-like
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.036 * scale, 12, 10), outerMat);
  tip.position.y = 0.15 * scale;
  tip.scale.set(1.0, 0.8, 0.7);
  g.add(tip);

  const innerGeo = new THREE.ConeGeometry(0.068 * scale, 0.118 * scale, 16);
  innerGeo.scale(1.0, 1.0, 0.35);
  const inner = new THREE.Mesh(innerGeo, innerMat);
  inner.position.set(0, 0.062 * scale, 0.044 * scale);
  g.add(inner);

  return g;
}

/**
 * Builds an oversized glossy glass-bead eye with twin crisp white starlight highlights.
 * Strictly NO nose and NO mouth anywhere on the face!
 */
function buildGlossyEye(radius = 0.044, rimColor?: number): THREE.Group {
  ensureSharedMats();
  const g = new THREE.Group();

  // Optional soft pale halo ring (gives the Grey Tuxedo cat extra innocent sparkle!)
  if (rimColor !== undefined) {
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(radius * 1.02, radius * 0.15, 10, 20),
      new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.35 }),
    );
    rim.position.z = -radius * 0.1;
    g.add(rim);
  }

  const ball = new THREE.Mesh(new THREE.SphereGeometry(radius, 18, 16), sharedEyeDarkMat!);
  ball.scale.set(1.0, 1.06, 0.72);
  g.add(ball);

  // Big primary starlight highlight
  const hi1 = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.32, 10, 10),
    sharedEyeHighlightMat!,
  );
  hi1.position.set(-radius * 0.28, radius * 0.28, radius * 0.62);
  g.add(hi1);

  // Tiny secondary sparkle catchlight
  const hi2 = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 0.14, 8, 8),
    sharedEyeHighlightMat!,
  );
  hi2.position.set(radius * 0.24, -radius * 0.26, radius * 0.66);
  g.add(hi2);

  return g;
}

/** Builds a peaceful closed crescent sleeping eye (^ ^) — zero nose, zero mouth! */
function buildSleepyCrescentEye(scale = 1): THREE.Group {
  ensureSharedMats();
  const g = new THREE.Group();
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(-0.042 * scale, -0.008 * scale, 0),
    new THREE.Vector3(0, 0.028 * scale, 0.008 * scale),
    new THREE.Vector3(0.042 * scale, -0.008 * scale, 0),
  );
  const mesh = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 14, 0.0115 * scale, 8, false),
    sharedEyeDarkMat!,
  );
  g.add(mesh);

  // Rounded end caps
  const capGeo = new THREE.SphereGeometry(0.0115 * scale, 8, 8);
  const c1 = new THREE.Mesh(capGeo, sharedEyeDarkMat!);
  c1.position.set(-0.042 * scale, -0.008 * scale, 0);
  const c2 = new THREE.Mesh(capGeo, sharedEyeDarkMat!);
  c2.position.set(0.042 * scale, -0.008 * scale, 0);
  g.add(c1, c2);
  return g;
}

function addRosyBlush(parent: THREE.Group, xSpread: number, y: number, z: number, scale = 1) {
  ensureSharedMats();
  const geo = new THREE.SphereGeometry(0.036 * scale, 12, 10);
  geo.scale(1.35, 0.72, 0.35);
  const left = new THREE.Mesh(geo, sharedBlushMat!);
  left.position.set(-xSpread, y, z);
  const right = new THREE.Mesh(geo, sharedBlushMat!);
  right.position.set(xSpread, y, z);
  parent.add(left, right);
}

function buildCurvedTail(
  points: THREE.Vector3[],
  radius: number,
  mat: THREE.Material,
  tipMat?: THREE.Material,
): THREE.Group {
  const g = new THREE.Group();
  const curve = new THREE.CatmullRomCurve3(points);
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, radius, 10, false), mat);
  tube.castShadow = true;
  g.add(tube);

  const end = points[points.length - 1];
  const tip = new THREE.Mesh(
    new THREE.SphereGeometry(radius * 1.05, 12, 10),
    tipMat ?? mat,
  );
  tip.position.copy(end);
  tip.castShadow = true;
  g.add(tip);
  return g;
}

function buildPaw(mat: THREE.Material, rx = 0.055, ry = 0.045, rz = 0.068): THREE.Group {
  const g = new THREE.Group();
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 12), mat);
  mesh.scale.set(rx, ry, rz);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  g.add(mesh);
  return g;
}

/** Cozy curved night sleeping cap with fluffy pom-pom for the Calico Sleepy Cat */
function buildSleepingCap(): THREE.Group {
  ensureSharedMats();
  const g = new THREE.Group();

  // Soft brim cuff
  const cuff = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.028, 12, 24),
    sharedCapMat!,
  );
  cuff.rotation.x = Math.PI / 2 - 0.12;
  cuff.castShadow = true;
  g.add(cuff);

  // Drooping curved cap cone via TubeGeometry with tapering spheres
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(0.02, 0.12, -0.02),
    new THREE.Vector3(0.09, 0.18, -0.08),
    new THREE.Vector3(0.18, 0.12, -0.13),
  ]);
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const p = curve.getPoint(t);
    const r = THREE.MathUtils.lerp(0.105, 0.026, t);
    const blob = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), sharedCapMat!);
    blob.position.copy(p);
    blob.castShadow = true;
    g.add(blob);
  }

  // Fluffy cream pom-pom
  const pom = new THREE.Mesh(new THREE.SphereGeometry(0.045, 14, 12), sharedWhiteFurMat!);
  pom.position.set(0.19, 0.115, -0.14);
  pom.castShadow = true;
  g.add(pom);

  return g;
}

/** Cute tiny green twin-leaf sprout sitting on top of the Matcha/Biscuit Sprout Cat */
function buildLeafSprout(): THREE.Group {
  const g = new THREE.Group();
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x6ea05a, roughness: 0.7 });
  const leafMat = new THREE.MeshPhysicalMaterial({
    color: 0x8cc66e,
    roughness: 0.55,
    sheen: 0.4,
    sheenColor: new THREE.Color(0xcff0b5),
  });

  const stemCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.01, 0.06, 0),
    new THREE.Vector3(0, 0.11, 0.005),
  ]);
  const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 8, 0.013, 8, false), stemMat);
  g.add(stem);

  const leafGeo = new THREE.SphereGeometry(0.055, 12, 10);
  leafGeo.scale(1.4, 0.35, 0.78);

  const l1 = new THREE.Mesh(leafGeo, leafMat);
  l1.position.set(-0.058, 0.115, 0.01);
  l1.rotation.z = 0.42;
  l1.castShadow = true;

  const l2 = new THREE.Mesh(leafGeo, leafMat);
  l2.position.set(0.056, 0.125, -0.005);
  l2.rotation.z = -0.35;
  l2.castShadow = true;

  g.add(l1, l2);
  return g;
}

/** Sweet pastel ribbon bow collar for the Peach Mochi Cat */
function buildNeckBow(colorHex = 0xe98f8c): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    roughness: 0.58,
    sheen: 0.6,
    sheenColor: new THREE.Color(0xffe1dc),
  });

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.019, 10, 26), mat);
  collar.rotation.x = Math.PI / 2;
  g.add(collar);

  const loopGeo = new THREE.SphereGeometry(0.044, 12, 10);
  loopGeo.scale(1.25, 0.75, 0.55);
  const left = new THREE.Mesh(loopGeo, mat);
  left.position.set(-0.048, -0.005, 0.165);
  left.rotation.z = 0.25;
  const right = new THREE.Mesh(loopGeo, mat);
  right.position.set(0.048, -0.005, 0.165);
  right.rotation.z = -0.25;
  const knot = new THREE.Mesh(new THREE.SphereGeometry(0.025, 10, 10), mat);
  knot.position.set(0, -0.006, 0.172);
  g.add(left, right, knot);

  return g;
}

/**
 * Builds one of the 6 ultra-cute 3D dumpling cat models.
 * STRICT RULE: ONLY eyes + body + ears/paws/tail (+ cozy accessory) — NO nose, NO mouth!
 * Pivot is strictly bottom-center at y = 0.
 */
export function buildCat(archetype: CatArchetype, phase = 0, baseYaw = 0): CatRig {
  ensureSharedMats();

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

  const apricotPatchMat = makeVelvetMat(0xe8bd8f, 0xffeed6);
  const caramelMat = makeVelvetMat(0xc9884e, 0xf2c99e);
  const charcoalMat = makeVelvetMat(0x56504d, 0x918b86);
  const slateGreyMat = makeVelvetMat(0x888b92, 0xc3c6cc);
  const peachCreamMat = makeVelvetMat(0xfbe5d8, 0xfff5ee);
  const matchaTipMat = makeVelvetMat(0xaec88d, 0xdeefd0);

  if (archetype === 'joy') {
    // 1. CREAM STANDING JOY CAT — arms raised happily, pear-drop dumpling body, NO nose/mouth!
    const torso = new THREE.Mesh(
      new THREE.SphereGeometry(0.215, 24, 20),
      sharedCreamFurMat!,
    );
    torso.scale.set(1.04, 1.12, 0.94);
    torso.position.set(0, 0.27, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    // Chubby stubby legs sitting flush on y = 0
    const legGeo = new THREE.SphereGeometry(0.068, 14, 12);
    legGeo.scale(0.95, 0.82, 1.15);
    const lLeg = new THREE.Mesh(legGeo, sharedCreamFurMat!);
    lLeg.position.set(-0.088, 0.055, 0.03);
    lLeg.castShadow = true;
    const rLeg = new THREE.Mesh(legGeo, sharedCreamFurMat!);
    rLeg.position.set(0.088, 0.055, 0.03);
    rLeg.castShadow = true;
    body.add(lLeg, rLeg);

    // Raised waving arms
    leftPaw = new THREE.Group();
    leftPaw.position.set(-0.185, 0.31, 0.03);
    const la = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.11, 8, 12), sharedCreamFurMat!);
    la.position.set(-0.045, 0.075, 0.01);
    la.rotation.z = 0.62;
    la.castShadow = true;
    leftPaw.add(la);
    const lPatch = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), apricotPatchMat);
    lPatch.position.set(-0.078, 0.115, 0.012);
    lPatch.scale.set(0.9, 1.0, 0.85);
    leftPaw.add(lPatch);

    rightPaw = new THREE.Group();
    rightPaw.position.set(0.185, 0.31, 0.03);
    const ra = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, 0.11, 8, 12), sharedCreamFurMat!);
    ra.position.set(0.045, 0.075, 0.01);
    ra.rotation.z = -0.62;
    ra.castShadow = true;
    rightPaw.add(ra);
    const rPatch = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 10), apricotPatchMat);
    rPatch.position.set(0.078, 0.115, 0.012);
    rPatch.scale.set(0.9, 1.0, 0.85);
    rightPaw.add(rPatch);
    body.add(leftPaw, rightPaw);

    // Soft oversized dumpling head
    head.position.set(0, 0.49, 0.015);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 20), sharedWhiteFurMat!);
    skull.scale.set(1.16, 0.96, 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    // Subtle warm biscuit forehead patch
    const patch = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), apricotPatchMat);
    patch.position.set(0.015, 0.11, 0.07);
    patch.scale.set(1.35, 0.72, 0.9);
    head.add(patch);

    leftEar = buildEar(sharedWhiteFurMat!, sharedInnerEarMat!, 0.96);
    leftEar.position.set(-0.155, 0.125, 0.0);
    leftEar.rotation.z = 0.28;
    rightEar = buildEar(apricotPatchMat, sharedInnerEarMat!, 0.96);
    rightEar.position.set(0.155, 0.125, 0.0);
    rightEar.rotation.z = -0.28;
    head.add(leftEar, rightEar);

    // ONLY eyes + subtle blush — NO nose, NO mouth!
    leftEye = buildGlossyEye(0.042);
    leftEye.position.set(-0.088, 0.0, 0.198);
    rightEye = buildGlossyEye(0.042);
    rightEye.position.set(0.088, 0.0, 0.198);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.138, -0.048, 0.175, 0.95);

    body.add(head);

    tail = buildCurvedTail(
      [
        new THREE.Vector3(0, 0.14, -0.15),
        new THREE.Vector3(-0.08, 0.2, -0.25),
        new THREE.Vector3(-0.13, 0.3, -0.22),
      ],
      0.044,
      sharedCreamFurMat!,
      apricotPatchMat,
    );
    body.add(tail);
  } else if (archetype === 'sleepy') {
    // 2. CALICO SLEEPY HAT CAT — loafing with sleeping cap & peaceful ^ ^ closed eyes!
    isSleepingEyes = true;
    const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.24, 24, 20), sharedWhiteFurMat!);
    loaf.scale.set(1.0, 0.68, 1.32);
    loaf.position.set(0, 0.15, -0.04);
    loaf.castShadow = true;
    loaf.receiveShadow = true;
    body.add(loaf);

    // Calico caramel & charcoal saddle patches
    const p1 = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), caramelMat);
    p1.scale.set(0.95, 0.62, 1.1);
    p1.position.set(-0.09, 0.22, -0.08);
    const p2 = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 12), charcoalMat);
    p2.scale.set(0.9, 0.65, 1.0);
    p2.position.set(0.11, 0.2, -0.16);
    body.add(p1, p2);

    // Tucked cozy bean paws flush at y = 0
    leftPaw = buildPaw(sharedWhiteFurMat!, 0.058, 0.042, 0.082);
    leftPaw.position.set(-0.095, 0.04, 0.22);
    rightPaw = buildPaw(sharedWhiteFurMat!, 0.058, 0.042, 0.082);
    rightPaw.position.set(0.095, 0.04, 0.22);
    body.add(leftPaw, rightPaw);

    // Round calico head
    head.position.set(0, 0.245, 0.19);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 20), sharedWhiteFurMat!);
    skull.scale.set(1.16, 0.92, 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    // Calico ear patches
    const hPatchL = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), charcoalMat);
    hPatchL.position.set(-0.095, 0.095, 0.01);
    hPatchL.scale.set(1.0, 0.72, 0.92);
    const hPatchR = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), caramelMat);
    hPatchR.position.set(0.1, 0.09, 0.01);
    hPatchR.scale.set(0.98, 0.72, 0.9);
    head.add(hPatchL, hPatchR);

    leftEar = buildEar(charcoalMat, sharedInnerEarMat!, 0.9);
    leftEar.position.set(-0.142, 0.115, -0.01);
    leftEar.rotation.z = 0.34;
    rightEar = buildEar(caramelMat, sharedInnerEarMat!, 0.9);
    rightEar.position.set(0.142, 0.115, -0.01);
    rightEar.rotation.z = -0.34;
    head.add(leftEar, rightEar);

    // Peaceful curved crescent sleeping eyes — NO nose, NO mouth!
    leftEye = buildSleepyCrescentEye(0.98);
    leftEye.position.set(-0.082, 0.01, 0.188);
    rightEye = buildSleepyCrescentEye(0.98);
    rightEye.position.set(0.082, 0.01, 0.188);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.132, -0.036, 0.168, 0.9);

    // Cozy sleeping cap with pom-pom!
    accessory = buildSleepingCap();
    accessory.position.set(0.015, 0.16, -0.02);
    accessory.rotation.set(-0.18, 0.3, -0.16);
    head.add(accessory);

    body.add(head);

    tail = buildCurvedTail(
      [
        new THREE.Vector3(0.05, 0.08, -0.32),
        new THREE.Vector3(0.2, 0.075, -0.25),
        new THREE.Vector3(0.25, 0.085, -0.06),
      ],
      0.048,
      charcoalMat,
      caramelMat,
    );
    body.add(tail);
  } else if (archetype === 'ginger') {
    // 3. GINGER TABBY POUNCING CAT — playful low stretch, white socks, upright curled tail!
    const tabbyMat = getTabbyMat();
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.195, 24, 20), tabbyMat);
    torso.scale.set(0.98, 0.82, 1.38);
    torso.position.set(0, 0.185, -0.02);
    torso.rotation.x = 0.14;
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    // White belly chest
    const chest = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 14), sharedWhiteFurMat!);
    chest.position.set(0, 0.13, 0.13);
    chest.scale.set(0.95, 0.72, 0.85);
    body.add(chest);

    // Hind legs seated slightly higher
    const hLegGeo = new THREE.SphereGeometry(0.072, 14, 12);
    hLegGeo.scale(0.88, 1.0, 1.08);
    const hl = new THREE.Mesh(hLegGeo, tabbyMat);
    hl.position.set(-0.11, 0.072, -0.16);
    hl.castShadow = true;
    const hr = new THREE.Mesh(hLegGeo, tabbyMat);
    hr.position.set(0.11, 0.072, -0.16);
    hr.castShadow = true;
    body.add(hl, hr);

    // Playfully stretched front paws with white socks
    leftPaw = new THREE.Group();
    leftPaw.position.set(-0.105, 0.055, 0.22);
    const lp = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.12, 8, 12), tabbyMat);
    lp.rotation.x = Math.PI / 2 - 0.15;
    lp.castShadow = true;
    const lSock = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), sharedWhiteFurMat!);
    lSock.position.set(0, -0.01, 0.085);
    lSock.scale.set(1.05, 0.76, 1.2);
    leftPaw.add(lp, lSock);

    rightPaw = new THREE.Group();
    rightPaw.position.set(0.105, 0.055, 0.22);
    const rp = new THREE.Mesh(new THREE.CapsuleGeometry(0.044, 0.12, 8, 12), tabbyMat);
    rp.rotation.x = Math.PI / 2 - 0.15;
    rp.castShadow = true;
    const rSock = new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), sharedWhiteFurMat!);
    rSock.position.set(0, -0.01, 0.085);
    rSock.scale.set(1.05, 0.76, 1.2);
    rightPaw.add(rp, rSock);
    body.add(leftPaw, rightPaw);

    // Cute tilted ginger head
    head.position.set(0, 0.265, 0.19);
    head.rotation.x = -0.08;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.205, 24, 20), tabbyMat);
    skull.scale.set(1.16, 0.94, 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    // Cream cheek bib (keeps NO nose, NO mouth!)
    const cheekBib = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), sharedWhiteFurMat!);
    cheekBib.position.set(0, -0.05, 0.115);
    cheekBib.scale.set(1.15, 0.75, 0.72);
    head.add(cheekBib);

    leftEar = buildEar(tabbyMat, sharedInnerEarMat!, 0.96);
    leftEar.position.set(-0.15, 0.12, 0.01);
    leftEar.rotation.z = 0.28;
    rightEar = buildEar(tabbyMat, sharedInnerEarMat!, 0.96);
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
      [
        new THREE.Vector3(0, 0.21, -0.26),
        new THREE.Vector3(0.03, 0.34, -0.34),
        new THREE.Vector3(-0.02, 0.48, -0.28),
      ],
      0.044,
      tabbyMat,
      sharedWhiteFurMat!,
    );
    body.add(tail);
  } else if (archetype === 'tuxedo') {
    // 4. GREY TUXEDO LOAF CAT — super round plump loaf with big glowing innocent bead eyes!
    const loaf = new THREE.Mesh(new THREE.SphereGeometry(0.245, 24, 20), slateGreyMat);
    loaf.scale.set(1.06, 0.76, 1.24);
    loaf.position.set(0, 0.17, -0.02);
    loaf.castShadow = true;
    loaf.receiveShadow = true;
    body.add(loaf);

    // White tuxedo belly bib
    const bib = new THREE.Mesh(new THREE.SphereGeometry(0.155, 16, 14), sharedWhiteFurMat!);
    bib.position.set(0, 0.11, 0.18);
    bib.scale.set(0.95, 0.78, 0.8);
    body.add(bib);

    leftPaw = buildPaw(sharedWhiteFurMat!, 0.06, 0.045, 0.078);
    leftPaw.position.set(-0.098, 0.042, 0.24);
    rightPaw = buildPaw(sharedWhiteFurMat!, 0.06, 0.045, 0.078);
    rightPaw.position.set(0.098, 0.042, 0.24);
    body.add(leftPaw, rightPaw);

    head.position.set(0, 0.28, 0.16);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 20), slateGreyMat);
    skull.scale.set(1.16, 0.96, 1.0);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    // Soft white lower face triangle marking (STILL ZERO NOSE, ZERO MOUTH!)
    const whiteMask = new THREE.Mesh(new THREE.SphereGeometry(0.135, 18, 14), sharedWhiteFurMat!);
    whiteMask.position.set(0, -0.045, 0.125);
    whiteMask.scale.set(1.08, 0.78, 0.78);
    head.add(whiteMask);

    leftEar = buildEar(slateGreyMat, sharedInnerEarMat!, 0.95);
    leftEar.position.set(-0.155, 0.13, 0.0);
    leftEar.rotation.z = 0.24;
    rightEar = buildEar(slateGreyMat, sharedInnerEarMat!, 0.95);
    rightEar.position.set(0.155, 0.13, 0.0);
    rightEar.rotation.z = -0.24;
    head.add(leftEar, rightEar);

    // Extra big innocent glossy eyes with soft cream rim
    leftEye = buildGlossyEye(0.049, 0xd8dadf);
    leftEye.position.set(-0.09, 0.014, 0.2);
    rightEye = buildGlossyEye(0.049, 0xd8dadf);
    rightEye.position.set(0.09, 0.014, 0.2);
    head.add(leftEye, rightEye);
    addRosyBlush(head, 0.145, -0.04, 0.18, 0.95);

    body.add(head);

    tail = buildCurvedTail(
      [
        new THREE.Vector3(0, 0.14, -0.28),
        new THREE.Vector3(-0.06, 0.26, -0.34),
        new THREE.Vector3(-0.02, 0.39, -0.28),
      ],
      0.046,
      slateGreyMat,
      sharedWhiteFurMat!,
    );
    body.add(tail);
  } else if (archetype === 'mochi') {
    // 5. PEACH MOCHI SITTING CAT — chubby pear mochi body with sweet coral neck ribbon bow!
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.225, 24, 20), peachCreamMat);
    torso.scale.set(1.06, 0.96, 1.0);
    torso.position.set(0, 0.2, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    leftPaw = buildPaw(sharedWhiteFurMat!, 0.056, 0.044, 0.072);
    leftPaw.position.set(-0.092, 0.04, 0.18);
    rightPaw = buildPaw(sharedWhiteFurMat!, 0.056, 0.044, 0.072);
    rightPaw.position.set(0.092, 0.04, 0.18);
    body.add(leftPaw, rightPaw);

    accessory = buildNeckBow(0xe98c7a);
    accessory.position.set(0, 0.325, 0.02);
    body.add(accessory);

    head.position.set(0, 0.455, 0.015);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.215, 24, 20), sharedWhiteFurMat!);
    skull.scale.set(1.18, 0.94, 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    // Peach top-cap ear accent
    leftEar = buildEar(peachCreamMat, sharedInnerEarMat!, 0.98);
    leftEar.position.set(-0.155, 0.12, 0.0);
    leftEar.rotation.z = 0.28;
    rightEar = buildEar(makeVelvetMat(0xf2b5a2, 0xffe6dc), sharedInnerEarMat!, 0.98);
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
      [
        new THREE.Vector3(0, 0.12, -0.2),
        new THREE.Vector3(0.09, 0.18, -0.28),
        new THREE.Vector3(0.14, 0.29, -0.24),
      ],
      0.044,
      peachCreamMat,
      makeVelvetMat(0xf2b5a2, 0xffe6dc),
    );
    body.add(tail);
  } else {
    // 6. MATCHA SPROUT DUMPLING CAT — plump cream dumpling with tiny swaying twin green leaf sprout!
    const torso = new THREE.Mesh(new THREE.SphereGeometry(0.23, 24, 20), sharedCreamFurMat!);
    torso.scale.set(1.1, 0.9, 1.06);
    torso.position.set(0, 0.19, 0);
    torso.castShadow = true;
    torso.receiveShadow = true;
    body.add(torso);

    leftPaw = buildPaw(sharedWhiteFurMat!, 0.058, 0.042, 0.072);
    leftPaw.position.set(-0.098, 0.04, 0.185);
    rightPaw = buildPaw(sharedWhiteFurMat!, 0.058, 0.042, 0.072);
    rightPaw.position.set(0.098, 0.04, 0.185);
    body.add(leftPaw, rightPaw);

    head.position.set(0, 0.43, 0.02);
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 24, 20), sharedWhiteFurMat!);
    skull.scale.set(1.16, 0.95, 1.02);
    skull.castShadow = true;
    skull.receiveShadow = true;
    head.add(skull);

    leftEar = buildEar(matchaTipMat, sharedInnerEarMat!, 0.95);
    leftEar.position.set(-0.15, 0.125, 0.0);
    leftEar.rotation.z = 0.27;
    rightEar = buildEar(matchaTipMat, sharedInnerEarMat!, 0.95);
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
      [
        new THREE.Vector3(0, 0.12, -0.21),
        new THREE.Vector3(-0.08, 0.2, -0.29),
        new THREE.Vector3(-0.04, 0.31, -0.26),
      ],
      0.046,
      sharedCreamFurMat!,
      matchaTipMat,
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
 */
export function updateCatRig(rig: CatRig, dt: number, elapsed: number, victoryDance = false): void {
  const t = elapsed + rig.phase;

  // 1. Removal shrink-out
  if (rig.removed) {
    rig.removeT = Math.min(1, rig.removeT + dt * 6.5);
    const s = Math.max(0.001, 1 - rig.removeT * rig.removeT);
    rig.squash.scale.set(s * (1 + rig.removeT * 0.2), s * (1 - rig.removeT * 0.25), s * (1 + rig.removeT * 0.2));
    rig.squash.position.y = rig.removeT * 0.25;
    return;
  }

  // 2. Drop-in squash-and-stretch choreography (mirrors the reference video's bouncy drop!)
  let dropY = 0;
  let sx = 1;
  let sy = 1;
  let sz = 1;

  if (rig.dropActive) {
    rig.dropT = Math.min(1, rig.dropT + dt * 2.15);
    if (rig.dropT < 0) {
      rig.squash.visible = false;
      return;
    }
    rig.squash.visible = true;
    const p = rig.dropT;
    if (p < 0.36) {
      // Falling swiftly with playful vertical stretch
      const f = p / 0.36;
      const eased = f * f;
      dropY = THREE.MathUtils.lerp(2.4, 0, eased);
      sy = 1 + (1 - f * 0.35) * 0.26;
      sx = sz = 1 / Math.sqrt(sy);
    } else if (p < 0.56) {
      // Impact squash! Flat mochi pancake rebound
      const f = (p - 0.36) / 0.2;
      const squashWave = Math.sin(f * Math.PI);
      sy = 1 - squashWave * 0.34;
      sx = sz = 1 + squashWave * 0.22;
      dropY = 0;
    } else if (p < 0.8) {
      // Cute secondary bounce up!
      const f = (p - 0.56) / 0.24;
      const bounce = Math.sin(f * Math.PI);
      dropY = bounce * 0.22;
      sy = 1 + bounce * 0.14;
      sx = sz = 1 - bounce * 0.06;
    } else {
      // Gentle settle
      const f = (p - 0.8) / 0.2;
      const settle = Math.sin(f * Math.PI) * (1 - f);
      sy = 1 - settle * 0.08;
      sx = sz = 1 + settle * 0.04;
      if (p >= 1) rig.dropActive = false;
    }
  }

  // 3. Petting / celebration hop impulse
  if (rig.hopEnergy > 0.001) {
    rig.hopEnergy = Math.max(0, rig.hopEnergy - dt * 2.4);
    const hopArc = Math.sin(rig.hopEnergy * Math.PI);
    dropY += hopArc * 0.28;
    sy *= 1 + hopArc * 0.12;
    sx *= 1 - hopArc * 0.05;
    sz *= 1 - hopArc * 0.05;
  }

  // 4. Victory joyful bounce wave
  if (victoryDance) {
    const wave = Math.max(0, Math.sin(t * 6.2));
    dropY += wave * 0.24;
    sy *= 0.96 + wave * 0.12;
    sx *= 1.02 - wave * 0.04;
    sz *= 1.02 - wave * 0.04;
  }

  // 5. Continuous cozy breathing (subtle chest expansion so the board feels alive!)
  const breath = Math.sin(t * 2.5);
  sy *= 1 + breath * 0.026;
  sx *= 1 - breath * 0.015;
  sz *= 1 - breath * 0.015;

  // 6. Gentle conflict shake (surprised little wiggle!)
  let shakeX = 0;
  let shakeRot = 0;
  if (rig.shakeEnergy > 0.001 || rig.isConflict) {
    rig.shakeEnergy = Math.max(0, rig.shakeEnergy - dt * 2.2);
    const amp = rig.isConflict ? Math.max(0.35, rig.shakeEnergy) : rig.shakeEnergy;
    shakeX = Math.sin(elapsed * 26 + rig.phase) * 0.032 * amp;
    shakeRot = Math.sin(elapsed * 24 + rig.phase) * 0.11 * amp;
  }

  rig.squash.position.set(shakeX, dropY, 0);
  rig.squash.scale.set(sx, sy, sz);
  rig.body.rotation.z = Math.sin(t * 1.4) * 0.035 + shakeRot;
  rig.body.rotation.x = Math.cos(t * 1.1) * 0.025;

  // Subtle adorable head sway & tilt
  rig.head.rotation.z = Math.sin(t * 1.85) * 0.065;
  rig.head.rotation.y = Math.sin(t * 0.9) * 0.1;
  rig.head.rotation.x = Math.sin(t * 2.5) * 0.03;

  // Happy tail wagging
  rig.tail.rotation.y = Math.sin(t * 3.4) * 0.24;
  rig.tail.rotation.x = Math.cos(t * 2.7) * 0.08;

  // Waving paws for Joy cat & cozy wiggle for others
  if (rig.archetype === 'joy') {
    const wave = Math.sin(t * 4.2) * 0.18;
    rig.leftPaw.rotation.z = wave;
    rig.rightPaw.rotation.z = -wave;
  }

  // Accessory gentle sway (sleeping cap bob / green leaf sprout jiggle!)
  if (rig.accessory) {
    if (rig.archetype === 'sprout') {
      rig.accessory.rotation.z = Math.sin(t * 3.8) * 0.11;
      rig.accessory.rotation.x = Math.cos(t * 2.6) * 0.06;
    } else if (rig.archetype === 'sleepy') {
      rig.accessory.rotation.z = -0.16 + Math.sin(t * 2.1) * 0.04;
    }
  }

  // Ear twitching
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

  // Natural glossy eye blinking!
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
    const eyeScaleY = rig.blinkProgress > 0 ? Math.max(0.08, Math.abs(Math.cos(rig.blinkProgress * Math.PI))) : 1;
    rig.leftEye.scale.y = eyeScaleY;
    rig.rightEye.scale.y = eyeScaleY;
  }
}
