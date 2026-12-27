import * as THREE from 'three';
import { StudioTextureBundle } from './textures';
import { VFX_PASTEL_COLORS } from './types';

interface RippleInstance {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

interface HeartInstance {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  baseScale: number;
}

interface SparkleInstance {
  sprite: THREE.Sprite;
  age: number;
  life: number;
  vel: THREE.Vector3;
  baseScale: number;
}

interface RibbonInstance {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  axis: 'row' | 'col';
  startCoord: number;
  span: number;
}

interface DustMote {
  sprite: THREE.Sprite;
  basePos: THREE.Vector3;
  speed: number;
  phase: number;
  baseOpacity: number;
}

function buildHeartGeometry(): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(0, -0.45);
  s.bezierCurveTo(0.05, -0.45, 0.55, -0.1, 0.55, 0.22);
  s.bezierCurveTo(0.55, 0.48, 0.3, 0.58, 0.0, 0.32);
  s.bezierCurveTo(-0.3, 0.58, -0.55, 0.48, -0.55, 0.22);
  s.bezierCurveTo(-0.55, -0.1, -0.05, -0.45, 0, -0.45);

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 0.22,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.12,
    bevelSegments: 4,
    curveSegments: 14,
  });
  geo.center();
  return geo;
}

/**
 * Recreates every signature VFX from the reference video & component sheet:
 * - Concentric cream water-like impact ripples
 * - Sweeping silky warm-gold row/column light ribbon waves
 * - Rising 3D puffy pastel beveled hearts
 * - Twinkling 4-point star sparkles
 * - Lazy floating sunlit dust motes
 */
export class VfxSystem {
  public readonly group = new THREE.Group();
  private textures: StudioTextureBundle;
  private heartGeo: THREE.ExtrudeGeometry;
  private rippleGeo: THREE.PlaneGeometry;
  private ribbonGeo: THREE.PlaneGeometry;
  private ripples: RippleInstance[] = [];
  private hearts: HeartInstance[] = [];
  private sparkles: SparkleInstance[] = [];
  private ribbons: RibbonInstance[] = [];
  private dustMotes: DustMote[] = [];
  private pawAuraMesh: THREE.Mesh | null = null;
  private pawAuraPos = new THREE.Vector3();
  private pawAuraVisible = false;

  constructor(textures: StudioTextureBundle) {
    this.textures = textures;
    this.heartGeo = buildHeartGeometry();
    this.rippleGeo = new THREE.PlaneGeometry(1, 1);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.ribbonGeo = new THREE.PlaneGeometry(1, 1);
    this.ribbonGeo.rotateX(-Math.PI / 2);

    this.initAmbientDust();
    this.initPawAura();
  }

  private initAmbientDust(): void {
    for (let i = 0; i < 24; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.sparkleGlow,
        color: i % 3 === 0 ? 0xfff5d4 : 0xffffff,
        transparent: true,
        opacity: 0.2 + Math.random() * 0.35,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const bx = (Math.random() - 0.5) * 10;
      const by = 0.6 + Math.random() * 4.5;
      const bz = (Math.random() - 0.5) * 9;
      sprite.position.set(bx, by, bz);
      const sc = 0.08 + Math.random() * 0.14;
      sprite.scale.setScalar(sc);
      this.group.add(sprite);
      this.dustMotes.push({
        sprite,
        basePos: new THREE.Vector3(bx, by, bz),
        speed: 0.35 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        baseOpacity: mat.opacity,
      });
    }
  }

  private initPawAura(): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.pawGlow,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), mat);
    mesh.rotation.x = -Math.PI / 2;
    mesh.visible = false;
    this.pawAuraMesh = mesh;
    this.group.add(mesh);
  }

  public showPawAura(x: number, y: number, z: number): void {
    this.pawAuraPos.set(x, y, z);
    this.pawAuraVisible = true;
    if (this.pawAuraMesh) {
      this.pawAuraMesh.position.copy(this.pawAuraPos);
      this.pawAuraMesh.visible = true;
    }
  }

  public hidePawAura(): void {
    this.pawAuraVisible = false;
    if (this.pawAuraMesh) this.pawAuraMesh.visible = false;
  }

  /** Spawns expanding concentric water-like ripple rings around a tile or landed cat */
  public spawnRipple(x: number, y: number, z: number, startScale = 0.45, endScale = 2.6, life = 0.85): void {
    const mat = new THREE.MeshBasicMaterial({
      map: this.textures.rippleRing,
      color: 0xfffaf0,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.rippleGeo, mat);
    mesh.position.set(x, y + 0.02, z);
    mesh.scale.setScalar(startScale);
    this.group.add(mesh);
    this.ripples.push({ mesh, age: 0, life, startScale, endScale });
  }

  /** Spawns silky golden-cream light ribbons sweeping across the row & column */
  public spawnRowColRibbons(x: number, y: number, z: number, boardSpan: number): void {
    (['row', 'col'] as const).forEach((axis) => {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.ribbonGlow,
        color: 0xffe9b5,
        transparent: true,
        opacity: 0.82,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(this.ribbonGeo, mat);
      if (axis === 'row') {
        mesh.scale.set(boardSpan * 1.15, 1, 0.95);
        mesh.position.set(0, y + 0.16, z);
      } else {
        mesh.scale.set(0.95, 1, boardSpan * 1.15);
        mesh.position.set(x, y + 0.18, 0);
      }
      this.group.add(mesh);
      this.ribbons.push({
        mesh,
        age: 0,
        life: 0.72,
        axis,
        startCoord: axis === 'row' ? z : x,
        span: boardSpan,
      });
    });
  }

  /** Bursts floating 3D puffy pastel hearts & twinkling star sparkles */
  public spawnCelebrationBurst(
    x: number,
    y: number,
    z: number,
    heartCount = 7,
    sparkleCount = 12,
  ): void {
    for (let i = 0; i < heartCount; i++) {
      const hex = VFX_PASTEL_COLORS[i % VFX_PASTEL_COLORS.length];
      const mat = new THREE.MeshPhysicalMaterial({
        color: new THREE.Color(hex),
        roughness: 0.34,
        metalness: 0.0,
        clearcoat: 0.35,
        clearcoatRoughness: 0.25,
        emissive: new THREE.Color(hex),
        emissiveIntensity: 0.2,
        transparent: true,
        opacity: 1,
      });
      const mesh = new THREE.Mesh(this.heartGeo, mat);
      const angle = (i / heartCount) * Math.PI * 2 + Math.random() * 0.5;
      const spread = 0.18 + Math.random() * 0.28;
      mesh.position.set(
        x + Math.cos(angle) * spread,
        y + 0.45 + Math.random() * 0.25,
        z + Math.sin(angle) * spread,
      );
      const baseScale = 0.14 + Math.random() * 0.11;
      mesh.scale.setScalar(0.01);
      mesh.rotation.set(Math.random() * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.4);
      this.group.add(mesh);

      this.hearts.push({
        mesh,
        age: -i * 0.04,
        life: 1.45 + Math.random() * 0.45,
        vel: new THREE.Vector3(
          Math.cos(angle) * (0.45 + Math.random() * 0.55),
          1.15 + Math.random() * 0.8,
          Math.sin(angle) * (0.45 + Math.random() * 0.55),
        ),
        spin: new THREE.Vector3(
          (Math.random() - 0.5) * 1.4,
          1.8 + Math.random() * 2.0,
          (Math.random() - 0.5) * 1.2,
        ),
        baseScale,
      });
    }

    for (let i = 0; i < sparkleCount; i++) {
      const hex = i % 2 === 0 ? '#FFFFFF' : VFX_PASTEL_COLORS[i % VFX_PASTEL_COLORS.length];
      const mat = new THREE.SpriteMaterial({
        map: this.textures.sparkleGlow,
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 1,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const angle = Math.random() * Math.PI * 2;
      const rad = 0.15 + Math.random() * 0.55;
      sprite.position.set(
        x + Math.cos(angle) * rad,
        y + 0.35 + Math.random() * 0.55,
        z + Math.sin(angle) * rad,
      );
      const baseScale = 0.18 + Math.random() * 0.24;
      sprite.scale.setScalar(0.01);
      this.group.add(sprite);

      this.sparkles.push({
        sprite,
        age: -Math.random() * 0.18,
        life: 0.75 + Math.random() * 0.55,
        vel: new THREE.Vector3(
          Math.cos(angle) * (0.35 + Math.random() * 0.55),
          0.65 + Math.random() * 0.9,
          Math.sin(angle) * (0.35 + Math.random() * 0.55),
        ),
        baseScale,
      });
    }
  }

  /** Massive cozy victory cascade across the whole board */
  public spawnVictoryCascade(boardSpan: number, topY: number): void {
    for (let i = 0; i < 6; i++) {
      const rx = (Math.random() - 0.5) * boardSpan * 0.85;
      const rz = (Math.random() - 0.5) * boardSpan * 0.85;
      this.spawnCelebrationBurst(rx, topY + 0.1, rz, 5, 8);
      this.spawnRipple(rx, topY, rz, 0.5, 3.2, 1.1);
    }
  }

  public update(dt: number, elapsed: number): void {
    // 1. Concentric ripples
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      const p = r.age / r.life;
      if (p >= 1) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.ripples.splice(i, 1);
        continue;
      }
      const easeOut = 1 - Math.pow(1 - p, 3);
      r.mesh.scale.setScalar(THREE.MathUtils.lerp(r.startScale, r.endScale, easeOut));
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.88;
    }

    // 2. Silky row/col light ribbons
    for (let i = this.ribbons.length - 1; i >= 0; i--) {
      const rb = this.ribbons[i];
      rb.age += dt;
      const p = rb.age / rb.life;
      if (p >= 1) {
        this.group.remove(rb.mesh);
        (rb.mesh.material as THREE.Material).dispose();
        this.ribbons.splice(i, 1);
        continue;
      }
      const alpha = Math.sin(p * Math.PI) * 0.72;
      (rb.mesh.material as THREE.MeshBasicMaterial).opacity = alpha;
      const drift = (p - 0.5) * 0.45;
      if (rb.axis === 'row') {
        rb.mesh.position.z = rb.startCoord + drift * 0.3;
        rb.mesh.scale.z = 0.75 + p * 0.75;
      } else {
        rb.mesh.position.x = rb.startCoord + drift * 0.3;
        rb.mesh.scale.x = 0.75 + p * 0.75;
      }
      rb.mesh.position.y += dt * 0.5;
    }

    // 3. 3D puffy pastel hearts
    for (let i = this.hearts.length - 1; i >= 0; i--) {
      const h = this.hearts[i];
      h.age += dt;
      if (h.age < 0) continue;
      const p = h.age / h.life;
      if (p >= 1) {
        this.group.remove(h.mesh);
        (h.mesh.material as THREE.Material).dispose();
        this.hearts.splice(i, 1);
        continue;
      }
      h.mesh.position.addScaledVector(h.vel, dt);
      h.vel.multiplyScalar(1 - dt * 1.15);
      h.mesh.rotation.x += h.spin.x * dt;
      h.mesh.rotation.y += h.spin.y * dt;
      h.mesh.rotation.z += h.spin.z * dt;
      const pop = p < 0.16 ? p / 0.16 : 1;
      const fade = p > 0.68 ? 1 - (p - 0.68) / 0.32 : 1;
      h.mesh.scale.setScalar(h.baseScale * (pop < 1 ? Math.sin(pop * Math.PI * 0.6) * 1.18 : 1) * (0.7 + fade * 0.3));
      (h.mesh.material as THREE.MeshPhysicalMaterial).opacity = fade;
    }

    // 4. Twinkling 4-point star sparkles
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.age += dt;
      if (s.age < 0) continue;
      const p = s.age / s.life;
      if (p >= 1) {
        this.group.remove(s.sprite);
        s.sprite.material.dispose();
        this.sparkles.splice(i, 1);
        continue;
      }
      s.sprite.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(1 - dt * 1.4);
      const twinkle = Math.sin(p * Math.PI) * (0.85 + Math.sin(elapsed * 18 + i) * 0.18);
      s.sprite.scale.setScalar(s.baseScale * twinkle);
      s.sprite.material.opacity = Math.max(0, Math.sin(p * Math.PI));
    }

    // 5. Ambient floating sunlit dust motes
    for (const d of this.dustMotes) {
      d.sprite.position.x = d.basePos.x + Math.sin(elapsed * d.speed + d.phase) * 0.32;
      d.sprite.position.y = d.basePos.y + Math.cos(elapsed * d.speed * 0.7 + d.phase) * 0.24;
      d.sprite.material.opacity = d.baseOpacity * (0.6 + 0.4 * Math.sin(elapsed * 1.6 + d.phase));
    }

    // 6. Glowing golden paw aura rotation
    if (this.pawAuraVisible && this.pawAuraMesh) {
      this.pawAuraMesh.rotation.z = elapsed * 0.55;
      const pulse = 0.88 + Math.sin(elapsed * 4.0) * 0.12;
      this.pawAuraMesh.scale.setScalar(pulse);
      (this.pawAuraMesh.material as THREE.MeshBasicMaterial).opacity =
        0.55 + Math.sin(elapsed * 4.0) * 0.22;
    }
  }

  public dispose(): void {
    this.heartGeo.dispose();
    this.rippleGeo.dispose();
    this.ribbonGeo.dispose();
    this.ripples.forEach((r) => (r.mesh.material as THREE.Material).dispose());
    this.hearts.forEach((h) => (h.mesh.material as THREE.Material).dispose());
    this.sparkles.forEach((s) => s.sprite.material.dispose());
    this.ribbons.forEach((rb) => (rb.mesh.material as THREE.Material).dispose());
    this.dustMotes.forEach((d) => d.sprite.material.dispose());
    if (this.pawAuraMesh) {
      this.pawAuraMesh.geometry.dispose();
      (this.pawAuraMesh.material as THREE.Material).dispose();
    }
  }
}
