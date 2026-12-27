import * as THREE from 'three';
import { StudioTextureBundle } from './textures';
import { REGION_PALETTE, TileState } from './types';

export interface TileMeshEntry {
  r: number;
  c: number;
  regionId: number;
  group: THREE.Group;
  capMesh: THREE.Mesh;
  topMat: THREE.MeshPhysicalMaterial;
  sideMat: THREE.MeshPhysicalMaterial;
  hitMesh: THREE.Mesh;
  conflictRing: THREE.Mesh;
  hintRing: THREE.Mesh;
  baseY: number;
  pressOffset: number;
  targetPress: number;
  hoverGlow: number;
  popEnergy: number;
  state: TileState;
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

/**
 * Builds the thick, pillowy matte-ceramic puzzle tray matching the reference component sheet:
 * - Outer warm ivory rim with soft generous bevels
 * - Recessed inner well floor with rounded square pockets for every cell
 */
export function buildCeramicTray(
  gridSize: number,
  tilePitch: number,
  tileSize: number,
  textures: StudioTextureBundle,
): THREE.Group {
  const trayGroup = new THREE.Group();
  const innerSpan = gridSize * tilePitch;
  const rimPad = tilePitch * 0.34;
  const outerSize = innerSpan + rimPad * 2;
  const outerRadius = tilePitch * 0.42;

  const ceramicMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4eee3,
    map: textures.ceramicAlbedo,
    bumpMap: textures.ceramicBump,
    bumpScale: 0.008,
    roughness: 0.56,
    metalness: 0.0,
    clearcoat: 0.18,
    clearcoatRoughness: 0.42,
  });

  const wellFloorMat = new THREE.MeshStandardMaterial({
    color: 0xe7dfd1,
    roughness: 0.78,
    metalness: 0.0,
  });

  // 1. Solid tray bottom slab
  const baseShape = makeRoundedSquareShape(outerSize, outerRadius);
  const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.09,
    bevelSegments: 5,
    curveSegments: 16,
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
    curveSegments: 12,
  });
  wellGeo.rotateX(-Math.PI / 2);
  const wellMesh = new THREE.Mesh(wellGeo, wellFloorMat);
  wellMesh.position.y = 0.05;
  wellMesh.receiveShadow = true;
  trayGroup.add(wellMesh);

  // 3. Raised ceramic grid bezel with punched-out rounded pockets!
  const bezelShape = makeRoundedSquareShape(outerSize, outerRadius);
  const holeSize = tileSize + tilePitch * 0.032;
  const holeRadius = holeSize * 0.22;
  const start = -(gridSize - 1) * tilePitch * 0.5;

  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const x = start + c * tilePitch;
      // Note: ExtrudeGeometry sits in XY, then rotateX(-PI/2) maps +Y -> -Z.
      // So cy = -z aligns hole with tile at world (x, z)!
      const z = start + r * tilePitch;
      bezelShape.holes.push(makeRoundedSquareHole(x, -z, holeSize, holeRadius));
    }
  }

  const bezelGeo = new THREE.ExtrudeGeometry(bezelShape, {
    depth: 0.21,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.042,
    bevelSegments: 4,
    curveSegments: 12,
  });
  bezelGeo.rotateX(-Math.PI / 2);
  const bezelMesh = new THREE.Mesh(bezelGeo, ceramicMat);
  bezelMesh.position.y = 0.05;
  bezelMesh.castShadow = true;
  bezelMesh.receiveShadow = true;
  trayGroup.add(bezelMesh);

  // 4. Soft grounded contact shadow underneath the ceramic tray on the oak desk
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(outerSize * 1.24, outerSize * 1.24),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.set(0.18, -0.425, 0.28);
  trayGroup.add(shadowPlane);

  return trayGroup;
}

/** Creates a normalized UV-mapped rounded-square face geometry for crisp carved X / paw decals */
function makeTileTopGeometry(size: number, radius: number): THREE.ShapeGeometry {
  const shape = makeRoundedSquareShape(size, radius);
  const geo = new THREE.ShapeGeometry(shape, 12);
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

/** Builds all pillowy beveled pastel silicone/ceramic tiles for the board */
export function buildBoardTiles(
  regions: number[][],
  tilePitch: number,
  tileSize: number,
  textures: StudioTextureBundle,
): { group: THREE.Group; tiles: TileMeshEntry[][]; hitMeshes: THREE.Mesh[]; topSurfaceY: number } {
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
    bevelSegments: 5,
    curveSegments: 12,
  });
  tileBodyGeo.rotateX(-Math.PI / 2);

  // Crisp flat top cushion inlay with perfect 0..1 UVs for carved X & paw-print maps
  const topCapGeo = makeTileTopGeometry(innerSize * 1.04, cornerR * 1.04);

  const hitGeo = new THREE.BoxGeometry(tilePitch * 0.96, 0.5, tilePitch * 0.96);
  const hitMat = new THREE.MeshBasicMaterial({ visible: false });

  const conflictRingGeo = new THREE.RingGeometry(tileSize * 0.36, tileSize * 0.44, 32);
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
      const pal = REGION_PALETTE[regId % REGION_PALETTE.length];
      const tSet = textures.getTileSet(pal.tileHex, pal.tileGrooveHex);

      const tGroup = new THREE.Group();
      const x = start + c * tilePitch;
      const z = start + r * tilePitch;
      tGroup.position.set(x, baseTileY, z);

      const sideMat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(pal.tileHex),
        roughness: 0.48,
        metalness: 0.0,
        clearcoat: 0.24,
        clearcoatRoughness: 0.42,
      });

      const bodyMesh = new THREE.Mesh(tileBodyGeo, sideMat);
      bodyMesh.castShadow = true;
      bodyMesh.receiveShadow = true;
      tGroup.add(bodyMesh);

      const topMat = new THREE.MeshPhysicalMaterial({
        map: tSet.emptyMap,
        bumpMap: tSet.emptyBump,
        bumpScale: 0.022,
        roughness: 0.5,
        metalness: 0.0,
        clearcoat: 0.16,
        clearcoatRoughness: 0.48,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const capMesh = new THREE.Mesh(topCapGeo, topMat);
      capMesh.position.y = localTopOffset;
      capMesh.receiveShadow = true;
      tGroup.add(capMesh);

      // Gentle warm coral conflict ring (shown only when a rule is violated)
      const conflictRing = new THREE.Mesh(
        conflictRingGeo,
        new THREE.MeshBasicMaterial({
          color: 0xe87765,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      conflictRing.position.y = localTopOffset + 0.012;
      conflictRing.visible = false;
      tGroup.add(conflictRing);

      // Glowing golden paw hint halo (mirrors the glowing paw aura in the component sheet!)
      const hintRing = new THREE.Mesh(
        hintRingGeo,
        new THREE.MeshBasicMaterial({
          map: textures.pawGlow,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        }),
      );
      hintRing.position.y = localTopOffset + 0.015;
      hintRing.visible = false;
      tGroup.add(hintRing);

      // Invisible hit target proxy for rock-solid fast raycasting
      const hitMesh = new THREE.Mesh(hitGeo, hitMat);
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
        topMat,
        sideMat,
        hitMesh,
        conflictRing,
        hintRing,
        baseY: baseTileY,
        pressOffset: 0,
        targetPress: 0,
        hoverGlow: 0,
        popEnergy: 0,
        state: 'empty',
      });
    }
    tiles.push(rowArr);
  }

  return { group, tiles, hitMeshes, topSurfaceY };
}

export function applyTileVisualState(
  entry: TileMeshEntry,
  state: TileState,
  textures: StudioTextureBundle,
): void {
  if (entry.state === state) return;
  entry.state = state;
  const pal = REGION_PALETTE[entry.regionId % REGION_PALETTE.length];
  const tSet = textures.getTileSet(pal.tileHex, pal.tileGrooveHex);

  if (state === 'x') {
    entry.topMat.map = tSet.xMap;
    entry.topMat.bumpMap = tSet.xBump;
    entry.topMat.bumpScale = 0.048;
  } else if (state === 'paw') {
    entry.topMat.map = tSet.pawMap;
    entry.topMat.bumpMap = tSet.pawBump;
    entry.topMat.bumpScale = 0.052;
  } else {
    entry.topMat.map = tSet.emptyMap;
    entry.topMat.bumpMap = tSet.emptyBump;
    entry.topMat.bumpScale = 0.02;
  }
  entry.topMat.needsUpdate = true;
}
