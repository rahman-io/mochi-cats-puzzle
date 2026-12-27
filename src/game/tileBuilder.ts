import * as THREE from 'three';
import { StudioTextureBundle } from './textures';
import { REGION_PALETTE, TileState } from './types';

export interface TileMeshEntry {
  r: number;
  c: number;
  regionId: number;
  group: THREE.Group;
  capMesh: THREE.Mesh;
  hitMesh: THREE.Mesh;
  conflictRing: THREE.Mesh;
  hintRing: THREE.Mesh;
  baseY: number;
  pressOffset: number;
  targetPress: number;
  hoverGlow: number;
  popEnergy: number;
  isActive: boolean;
  state: TileState;
}

export interface SharedTileMaterialBank {
  sideMats: Map<number, THREE.MeshStandardMaterial>;
  topMats: Map<string, THREE.MeshStandardMaterial>;
  conflictRingMat: THREE.MeshBasicMaterial;
  hintRingMat: THREE.MeshBasicMaterial;
  hitMat: THREE.MeshBasicMaterial;
  getSideMat: (regionId: number) => THREE.MeshStandardMaterial;
  getTopMat: (regionId: number, state: TileState, textures: StudioTextureBundle) => THREE.MeshStandardMaterial;
  dispose: () => void;
}

/** Creates a smooth rounded-square 2D shape centered at (0,0) */
export function makeRoundedSquareShape(size: number, radius: number): THREE.Shape {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = Math.min(radius, h * 0.48);
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

function makeRoundedSquareHole(cx: number, cy: number, size: number, radius: number): THREE.Path {
  const p = new THREE.Path();
  const h = size / 2;
  const r = Math.min(radius, h * 0.48);
  p.moveTo(cx - h + r, cy - h);
  p.lineTo(cx + h - r, cy - h);
  p.quadraticCurveTo(cx + h, cy - h, cx + h, cy - h + r);
  p.lineTo(cx + h, cy + h - r);
  p.quadraticCurveTo(cx + h, cy + h, cx + h - r, cy + h);
  p.lineTo(cx - h + r, cy + h);
  p.quadraticCurveTo(cx - h, cy + h, cx - h, cy + h - r);
  p.lineTo(cx - h, cy - h + r);
  p.quadraticCurveTo(cx - h, cy - h, cx - h + r, cy - h);
  return p;
}

/** Global per-region shared satin-ceramic material bank (cuts 128+ materials down to ~24!) */
export function createTileMaterialBank(textures: StudioTextureBundle): SharedTileMaterialBank {
  const sideMats = new Map<number, THREE.MeshStandardMaterial>();
  const topMats = new Map<string, THREE.MeshStandardMaterial>();

  const conflictRingMat = new THREE.MeshBasicMaterial({
    color: 0xe87765,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const hintRingMat = new THREE.MeshBasicMaterial({
    map: textures.pawGlow,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const getSideMat = (regionId: number): THREE.MeshStandardMaterial => {
    const idx = regionId % REGION_PALETTE.length;
    let mat = sideMats.get(idx);
    if (!mat) {
      const pal = REGION_PALETTE[idx];
      mat = new THREE.MeshStandardMaterial({
        color: new THREE.Color(pal.tileHex),
        roughness: 0.4,
        metalness: 0.04,
        envMapIntensity: 0.9,
      });
      sideMats.set(idx, mat);
    }
    return mat;
  };

  const getTopMat = (
    regionId: number,
    state: TileState,
    texBundle: StudioTextureBundle,
  ): THREE.MeshStandardMaterial => {
    const idx = regionId % REGION_PALETTE.length;
    const key = `${idx}|${state}`;
    let mat = topMats.get(key);
    if (!mat) {
      const pal = REGION_PALETTE[idx];
      const tSet = texBundle.getTileSet(pal.tileHex, pal.tileGrooveHex);
      const map = state === 'x' ? tSet.xMap : state === 'paw' ? tSet.pawMap : tSet.emptyMap;
      const bumpMap = state === 'x' ? tSet.xBump : state === 'paw' ? tSet.pawBump : tSet.emptyBump;
      const bumpScale = state === 'x' ? 0.044 : state === 'paw' ? 0.048 : 0.018;
      mat = new THREE.MeshStandardMaterial({
        map,
        bumpMap,
        bumpScale,
        roughness: 0.44,
        metalness: 0.03,
        envMapIntensity: 0.85,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      topMats.set(key, mat);
    }
    return mat;
  };

  return {
    sideMats,
    topMats,
    conflictRingMat,
    hintRingMat,
    hitMat,
    getSideMat,
    getTopMat,
    dispose: () => {
      sideMats.forEach((m) => m.dispose());
      sideMats.clear();
      topMats.forEach((m) => m.dispose());
      topMats.clear();
      conflictRingMat.dispose();
      hintRingMat.dispose();
      hitMat.dispose();
    },
  };
}

/**
 * Builds the thick, pillowy matte-ceramic puzzle tray with optimized tessellation:
 * ~55% fewer triangles than high-segment extrusion while preserving silky rounded bevels.
 */
export function buildCeramicTray(
  gridSize: number,
  tilePitch: number,
  tileSize: number,
  textures: StudioTextureBundle,
): { group: THREE.Group; dispose: () => void } {
  const trayGroup = new THREE.Group();
  const innerSpan = gridSize * tilePitch;
  const rimPad = tilePitch * 0.34;
  const outerSize = innerSpan + rimPad * 2;
  const outerRadius = tilePitch * 0.42;

  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf4eee3,
    map: textures.ceramicAlbedo,
    roughness: 0.46,
    metalness: 0.03,
    envMapIntensity: 0.9,
  });

  const wellFloorMat = new THREE.MeshStandardMaterial({
    color: 0xe7dfd1,
    roughness: 0.78,
    metalness: 0.0,
    envMapIntensity: 0.65,
  });

  // 1. Solid tray bottom slab
  const baseShape = makeRoundedSquareShape(outerSize, outerRadius);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.09,
    bevelSegments: 3,
    curveSegments: 9,
  });
  baseGeo.rotateX(-Math.PI / 2);
  const baseMesh = new THREE.Mesh(baseGeo, ceramicMat);
  baseMesh.position.y = -0.34;
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  trayGroup.add(baseMesh);

  // 2. Slightly recessed inner well basin plate
  const wellShape = makeRoundedSquareShape(innerSpan + tilePitch * 0.06, tilePitch * 0.16);
  const wellGeo = new THREE.ExtrudeGeometry(wellShape, {
    depth: 0.04,
    bevelEnabled: false,
    curveSegments: 7,
  });
  wellGeo.rotateX(-Math.PI / 2);
  const wellMesh = new THREE.Mesh(wellGeo, wellFloorMat);
  wellMesh.position.y = 0.05;
  wellMesh.receiveShadow = true;
  trayGroup.add(wellMesh);

  // 3. Raised ceramic grid bezel with punched-out rounded pockets
  const bezelShape = makeRoundedSquareShape(outerSize, outerRadius);
  const holeSize = tileSize + tilePitch * 0.032;
  const holeRadius = holeSize * 0.22;
  const start = -(gridSize - 1) * tilePitch * 0.5;

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const x = start + c * tilePitch;
      const z = start + r * tilePitch;
      bezelShape.holes.push(makeRoundedSquareHole(x, -z, holeSize, holeRadius));
    }
  }

  const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
    depth: 0.21,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.042,
    bevelSegments: 2,
    curveSegments: 6,
  });
  bezelGeo.rotateX(-Math.PI / 2);
  const bezelMesh = new THREE.Mesh(bezelGeo, ceramicMat);
  bezelMesh.position.y = 0.05;
  bezelMesh.castShadow = true;
  bezelMesh.receiveShadow = true;
  trayGroup.add(bezelMesh);

  // 4. Soft grounded contact shadow underneath the ceramic tray on the oak desk
  const shadowGeo = new THREE.PlaneGeometry(outerSize * 1.24, outerSize * 1.24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.set(0.18, -0.425, 0.28);
  trayGroup.add(shadowPlane);

  return {
    group: trayGroup,
    dispose: () => {
      baseGeo.dispose();
      wellGeo.dispose();
      bezelGeo.dispose();
      shadowGeo.dispose();
      ceramicMat.dispose();
      wellFloorMat.dispose();
      shadowMat.dispose();
    },
  };
}

/** Creates a normalized UV-mapped rounded-square face geometry for crisp carved X / paw decals */
function makeTileTopGeometry(size: number, radius: number): THREE.ShapeGeometry {
  const shape = makeRoundedSquareShape(size, radius);
  const geo = new THREE.ShapeGeometry(shape, 7);
  const pos = geo.attributes.position;
  const uvs = geo.attributes.uv;
  const half = size / 2;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uvs.setXY(i, (x + half) / size, (y + half) / size);
  }
  uvs.needsUpdate = true;
  geo.rotateX(-Math.PI / 2);
  return geo;
}

/** Builds all pillowy beveled pastel tiles sharing geometries & per-region materials */
export function buildBoardTiles(
  regions: number[][],
  tilePitch: number,
  tileSize: number,
  textures: StudioTextureBundle,
  matBank: SharedTileMaterialBank,
): {
  group: THREE.Group;
  tiles: TileMeshEntry[][];
  hitMeshes: THREE.Mesh[];
  topSurfaceY: number;
  dispose: () => void;
} {
  const n = regions.length;
  const group = new THREE.Group();
  const tiles: TileMeshEntry[][] = [];
  const hitMeshes: THREE.Mesh[] = [];

  const bodyHeight = 0.21;
  const bevelT = 0.055;
  const bevelS = 0.048;
  const innerSize = tileSize - bevelS * 1.95;
  const cornerR = innerSize * 0.22;

  const tileBodyShape = makeRoundedSquareShape(innerSize, cornerR);
  const tileBodyGeo = new THREE.ExtrudeGeometry(tileBodyShape, {
    depth: bodyHeight,
    bevelEnabled: true,
    bevelThickness: bevelT,
    bevelSize: bevelS,
    bevelSegments: 2,
    curveSegments: 6,
  });
  tileBodyGeo.rotateX(-Math.PI / 2);

  const topCapGeo = makeTileTopGeometry(innerSize * 1.04, cornerR * 1.04);
  const hitGeo = new THREE.BoxGeometry(tilePitch * 0.96, 0.5, tilePitch * 0.96);

  const conflictRingGeo = new THREE.RingGeometry(tileSize * 0.36, tileSize * 0.44, 24);
  conflictRingGeo.rotateX(-Math.PI / 2);

  const hintRingGeo = new THREE.PlaneGeometry(tileSize * 1.15, tileSize * 1.15);
  hintRingGeo.rotateX(-Math.PI / 2);

  const start = -(n - 1) * tilePitch * 0.5;
  const baseTileY = 0.085;
  const localTopOffset = bodyHeight + bevelT + 0.0025;
  const topSurfaceY = baseTileY + localTopOffset;

  for (let r = 0; r < n; r++) {
    const rowArr: TileMeshEntry[] = [];
    for (let c = 0; c < n; c++) {
      const regId = regions[r][c];
      const sideMat = matBank.getSideMat(regId);
      const topMat = matBank.getTopMat(regId, 'empty', textures);

      const tGroup = new THREE.Group();
      const x = start + c * tilePitch;
      const z = start + r * tilePitch;
      tGroup.position.set(x, baseTileY, z);

      const bodyMesh = new THREE.Mesh(tileBodyGeo, sideMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      tGroup.add(bodyMesh);

      const capMesh = new THREE.Mesh(topCapGeo, topMat);
      capMesh.position.y = localTopOffset;
      capMesh.receiveShadow = true;
      tGroup.add(capMesh);

      const conflictRing = new THREE.Mesh(conflictRingGeo, matBank.conflictRingMat);
      conflictRing.position.y = localTopOffset + 0.012;
      conflictRing.visible = false;
      tGroup.add(conflictRing);

      const hintRing = new THREE.Mesh(hintRingGeo, matBank.hintRingMat);
      hintRing.position.y = localTopOffset + 0.015;
      hintRing.visible = false;
      tGroup.add(hintRing);

      const hitMesh = new THREE.Mesh(hitGeo, matBank.hitMat);
      hitMesh.position.set(x, baseTileY + 0.25, z);
      hitMesh.userData = { r, c };
      group.add(hitMesh);
      hitMeshes.push(hitMesh);

      group.add(tGroup);
      rowArr.push({
        r,
        c,
        regionId: regId,
        group: tGroup,
        capMesh,
        hitMesh,
        conflictRing,
        hintRing,
        baseY: baseTileY,
        pressOffset: 0,
        targetPress: 0,
        hoverGlow: 0,
        popEnergy: 0,
        isActive: false,
        state: 'empty',
      });
    }
    tiles.push(rowArr);
  }

  return {
    group,
    tiles,
    hitMeshes,
    topSurfaceY,
    dispose: () => {
      tileBodyGeo.dispose();
      topCapGeo.dispose();
      hitGeo.dispose();
      conflictRingGeo.dispose();
      hintRingGeo.dispose();
    },
  };
}

/** O(1) instant material swap — zero texture re-upload and zero material allocation! */
export function applyTileVisualState(
  entry: TileMeshEntry,
  state: TileState,
  textures: StudioTextureBundle,
  matBank: SharedTileMaterialBank,
): void {
  if (entry.state === state) return;
  entry.state = state;
  entry.capMesh.material = matBank.getTopMat(entry.regionId, state, textures);
}
