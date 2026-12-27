import * as THREE from 'three';
import { StudioTextureBundle } from './textures';
import { VFX_PASTEL_COLORS } from './types';

interface RippleInstance {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  startScale: number;
  endScale: number;
}

interface HeartInstance {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  active: boolean;
  age: number;
  life: number;
  vel: THREE.Vector3;
  spin: THREE.Vector3;
  baseScale: number;
}

interface SparkleInstance {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  active: boolean;
  age: number;
  life: number;
  vel: THREE.Vector3;
  baseScale: number;
}

interface RibbonInstance {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  active: boolean;
  age: number;
  life: number;
  axis: 'row' | 'col';
  startCoord: number;
}

interface DustMote {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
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
    bevelSegments: 2,
    curveSegments: 9,
  });
  geo.center();
  return geo;
}

const MAX_RIPPLES = 10;
const MAX_RIBBONS = 6;
const MAX_HEARTS = 24;
const MAX_SPARKLES = 36;
const DUST_COUNT = 14;

/**
 * Zero-allocation pre-warmed VFX object pool:
 * - Concentric cream water-like impact ripples
 * - Sweeping silky warm-gold row/column light ribbon waves
 * - Rising 3D puffy pastel beveled hearts (MeshStandardMaterial — fast mobile shader!)
 * - Twinkling 4-point star sparkles
 * - Lazy floating sunlit dust motes
 *
 * Zero runtime Material allocation, zero GC stalls, zero shader recompilation!
 */
export class VfxSystem {
  public readonly group = new THREE.Group();
  private textures: StudioTextureBundle;
  private heartGeo: THREE.ExtrudeGeometry;
  private rippleGeo: THREE.PlaneGeometry;
  private ribbonGeo: THREE.PlaneGeometry;
  private pawAuraGeo: THREE.PlaneGeometry;

  private ripples: RippleInstance[] = [];
  private hearts: HeartInstance[] = [];
  private sparkles: SparkleInstance[] = [];
  private ribbons: RibbonInstance[] = [];
  private dustMotes: DustMote[] = [];

  private pawAuraMesh: THREE.Mesh;
  private pawAuraMat: THREE.MeshBasicMaterial;
  private pawAuraVisible = false;

  constructor(textures: StudioTextureBundle) {
    this.textures = textures;
    this.heartGeo = buildHeartGeometry();
    this.rippleGeo = new THREE.PlaneGeometry(1, 1);
    this.rippleGeo.rotateX(-Math.PI / 2);
    this.ribbonGeo = new THREE.PlaneGeometry(1, 1);
    this.ribbonGeo.rotateX(-Math.PI / 2);
    this.pawAuraGeo = new THREE.PlaneGeometry(0.95, 0.95);
    this.pawAuraGeo.rotateX(-Math.PI / 2);

    this.pawAuraMat = new THREE.MeshBasicMaterial({
      map: this.textures.pawGlow,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.pawAuraMesh = new THREE.Mesh(this.pawAuraGeo, this.pawAuraMat);
    this.pawAuraMesh.visible = false;
    this.group.add(this.pawAuraMesh);

    this.initPools();
    this.initAmbientDust();
  }

  private initPools(): void {
    for (let i = 0; i < MAX_RIPPLES; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.rippleRing,
        color: 0xfffaf0,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(this.rippleGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ripples.push({ mesh, mat, active: false, age: 0, life: 0.85, startScale: 0.45, endScale: 2.6 });
    }

    for (let i = 0; i < MAX_RIBBONS; i++) {
      const mat = new THREE.MeshBasicMaterial({
        map: this.textures.ribbonGlow,
        color: 0xffe9b5,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(this.ribbonGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.ribbons.push({ mesh, mat, active: false, age: 0, life: 0.72, axis: 'row', startCoord: 0 });
    }

    for (let i = 0; i < MAX_HEARTS; i++) {
      const hex = VFX_PASTEL_COLORS[i % VFX_PASTEL_COLORS.length];
      const col = new THREE.Color(hex);
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.36,
        metalness: 0.02,
        emissive: col,
        emissiveIntensity: 0.22,
        transparent: true,
        opacity: 0,
      });
      const mesh = new THREE.Mesh(this.heartGeo, mat);
      mesh.visible = false;
      this.group.add(mesh);
      this.hearts.push({
        mesh,
        mat,
        active: false,
        age: 0,
        life: 1.5,
        vel: new THREE.Vector3(),
        spin: new THREE.Vector3(),
        baseScale: 0.16,
      });
    }

    for (let i = 0; i < MAX_SPARKLES; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.sparkleGlow,
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      this.group.add(sprite);
      this.sparkles.push({
        sprite,
        mat,
        active: false,
        age: 0,
        life: 0.9,
        vel: new THREE.Vector3(),
        baseScale: 0.22,
      });
    }
  }

  private initAmbientDust(): void {
    for (let i = 0; i < DUST_COUNT; i++) {
      const mat = new THREE.SpriteMaterial({
        map: this.textures.sparkleGlow,
        color: i % 3 === 0 ? 0xfff5d4 : 0xffffff,
        transparent: true,
        opacity: 0.22 + Math.random() * 0.32,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      const bx = (Math.random() - 0.5) * 9.5;
      const by = 0.65 + Math.random() * 4.0;
      const bz = (Math.random() - 0.5) * 8.5;
      sprite.position.set(bx, by, bz);
      const sc = 0.09 + Math.random() * 0.14;
      sprite.scale.setScalar(sc);
      this.group.add(sprite);
      this.dustMotes.push({
        sprite,
        mat,
        basePos: new THREE.Vector3(bx, by, bz),
        speed: 0.35 + Math.random() * 0.5,
        phase: Math.random() * Math.PI * 2,
        baseOpacity: mat.opacity,
      });
    }
  }

  public showPawAura(x: number, y: number, z: number): void {
    this.pawAuraVisible = true;
    this.pawAuraMesh.position.set(x, y, z);
    this.pawAuraMesh.visible = true;
  }

  public hidePawAura(): void {
    this.pawAuraVisible = false;
    this.pawAuraMesh.visible = false;
  }

  private acquireRipple(): RippleInstance {
    let oldest = this.ripples[0];
    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.active) return r;
      if (r.age / r.life > oldest.age / oldest.life) oldest = r;
    }
    return oldest;
  }

  private acquireRibbon(): RibbonInstance {
    let oldest = this.ribbons[0];
    for (let i = 0; i < this.ribbons.length; i++) {
      const r = this.ribbons[i];
      if (!r.active) return r;
      if (r.age / r.life > oldest.age / oldest.life) oldest = r;
    }
    return oldest;
  }

  private acquireHeart(): HeartInstance {
    let oldest = this.hearts[0];
    for (let i = 0; i < this.hearts.length; i++) {
      const h = this.hearts[i];
      if (!h.active) return h;
      if (h.age / h.life > oldest.age / oldest.life) oldest = h;
    }
    return oldest;
  }

  private acquireSparkle(): SparkleInstance {
    let oldest = this.sparkles[0];
    for (let i = 0; i < this.sparkles.length; i++) {
      const s = this.sparkles[i];
      if (!s.active) return s;
      if (s.age / s.life > oldest.age / oldest.life) oldest = s;
    }
    return oldest;
  }

  /** Spawns expanding concentric water-like ripple rings around a tile or landed cat */
  public spawnRipple(x: number, y: number, z: number, startScale = 0.45, endScale = 2.6, life = 0.85): void {
    const r = this.acquireRipple();
    r.active = true;
    r.age = 0;
    r.life = life;
    r.startScale = startScale;
    r.endScale = endScale;
    r.mesh.position.set(x, y + 0.02, z);
    r.mesh.scale.setScalar(startScale);
    r.mat.opacity = 0.9;
    r.mesh.visible = true;
  }

  /** Spawns silky golden-cream light ribbons sweeping across the row & column */
  public spawnRowColRibbons(x: number, y: number, z: number, boardSpan: number): void {
    for (let a = 0; a < 2; a++) {
      const axis = a === 0 ? 'row' : 'col';
      const rb = this.acquireRibbon();
      rb.active = true;
      rb.age = 0;
      rb.life = 0.72;
      rb.axis = axis;
      rb.startCoord = axis === 'row' ? z : x;
      rb.mat.opacity = 0.82;
      if (axis === 'row') {
        rb.mesh.scale.set(boardSpan * 1.15, 1, 0.95);
        rb.mesh.position.set(0, y + 0.16, z);
      } else {
        rb.mesh.scale.set(0.95, 1, boardSpan * 1.15);
        rb.mesh.position.set(x, y + 0.18, 0);
      }
      rb.mesh.visible = true;
    }
  }

  /** Bursts floating 3D puffy pastel hearts & twinkling star sparkles from pre-warmed pools */
  public spawnCelebrationBurst(
    x: number,
    y: number,
    z: number,
    heartCount = 6,
    sparkleCount = 10,
  ): void {
    const hc = Math.min(heartCount, MAX_HEARTS);
    for (let i = 0; i < hc; i++) {
      const h = this.acquireHeart();
      const hex = VFX_PASTEL_COLORS[i % VFX_PASTEL_COLORS.length];
      h.mat.color.set(hex);
      h.mat.emissive.set(hex);
      h.mat.opacity = 1;
      const angle = (i / Math.max(1, hc)) * Math.PI * 2 + Math.random() * 0.5;
      const spread = 0.18 + Math.random() * 0.28;
      h.mesh.position.set(
        x + Math.cos(angle) * spread,
        y + 0.45 + Math.random() * 0.25,
        z + Math.sin(angle) * spread,
      );
      h.baseScale = 0.14 + Math.random() * 0.11;
      h.mesh.scale.setScalar(0.01);
      h.mesh.rotation.set(Math.random() * 0.3, Math.random() * Math.PI, (Math.random() - 0.5) * 0.4);
      h.vel.set(
        Math.cos(angle) * (0.45 + Math.random() * 0.55),
        1.15 + Math.random() * 0.8,
        Math.sin(angle) * (0.45 + Math.random() * 0.55),
      );
      h.spin.set(
        (Math.random() - 0.5) * 1.4,
        1.8 + Math.random() * 2.0,
        (Math.random() - 0.5) * 1.2,
      );
      h.age = -i * 0.04;
      h.life = 1.4 + Math.random() * 0.4;
      h.active = true;
      h.mesh.visible = true;
    }

    const sc = Math.min(sparkleCount, MAX_SPARKLES);
    for (let i = 0; i < sc; i++) {
      const s = this.acquireSparkle();
      const hex = i % 2 === 0 ? '#FFFFFF' : VFX_PASTEL_COLORS[i % VFX_PASTEL_COLORS.length];
      s.mat.color.set(hex);
      s.mat.opacity = 0;
      const angle = Math.random() * Math.PI * 2;
      const rad = 0.15 + Math.random() * 0.55;
      s.sprite.position.set(
        x + Math.cos(angle) * rad,
        y + 0.35 + Math.random() * 0.55,
        z + Math.sin(angle) * rad,
      );
      s.baseScale = 0.18 + Math.random() * 0.24;
      s.sprite.scale.setScalar(0.01);
      s.vel.set(
        Math.cos(angle) * (0.35 + Math.random() * 0.55),
        0.65 + Math.random() * 0.9,
        Math.sin(angle) * (0.35 + Math.random() * 0.55),
      );
      s.age = -Math.random() * 0.16;
      s.life = 0.72 + Math.random() * 0.5;
      s.active = true;
      s.sprite.visible = true;
    }
  }

  /** Cozy victory cascade across the whole board using pooled particles */
  public spawnVictoryCascade(boardSpan: number, topY: number): void {
    for (let i = 0; i < 4; i++) {
      const rx = (Math.random() - 0.5) * boardSpan * 0.8;
      const rz = (Math.random() - 0.5) * boardSpan * 0.8;
      this.spawnCelebrationBurst(rx, topY + 0.1, rz, 5, 7);
      this.spawnRipple(rx, topY, rz, 0.5, 3.0, 1.05);
    }
  }

  /** Updates active VFX pools; returns true when burst effects need 60fps pacing */
  public update(dt: number, elapsed: number): boolean {
    let burstActive = false;

    for (let i = 0; i < this.ripples.length; i++) {
      const r = this.ripples[i];
      if (!r.active) continue;
      burstActive = true;
      r.age += dt;
      const p = r.age / r.life;
      if (p >= 1) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const easeOut = 1 - Math.pow(1 - p, 3);
      r.mesh.scale.setScalar(r.startScale + (r.endScale - r.startScale) * easeOut);
      r.mat.opacity = (1 - p) * 0.88;
    }

    for (let i = 0; i < this.ribbons.length; i++) {
      const rb = this.ribbons[i];
      if (!rb.active) continue;
      burstActive = true;
      rb.age += dt;
      const p = rb.age / rb.life;
      if (p >= 1) {
        rb.active = false;
        rb.mesh.visible = false;
        continue;
      }
      rb.mat.opacity = Math.sin(p * Math.PI) * 0.72;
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

    for (let i = 0; i < this.hearts.length; i++) {
      const h = this.hearts[i];
      if (!h.active) continue;
      burstActive = true;
      h.age += dt;
      if (h.age < 0) continue;
      const p = h.age / h.life;
      if (p >= 1) {
        h.active = false;
        h.mesh.visible = false;
        continue;
      }
      h.mesh.position.addScaledVector(h.vel, dt);
      const damp = 1 - dt * 1.15;
      h.vel.multiplyScalar(damp);
      h.mesh.rotation.x += h.spin.x * dt;
      h.mesh.rotation.y += h.spin.y * dt;
      h.mesh.rotation.z += h.spin.z * dt;
      const pop = p < 0.16 ? p / 0.16 : 1;
      const fade = p > 0.68 ? 1 - (p - 0.68) / 0.32 : 1;
      h.mesh.scale.setScalar(
        h.baseScale * (pop < 1 ? Math.sin(pop * Math.PI * 0.6) * 1.18 : 1) * (0.7 + fade * 0.3),
      );
      h.mat.opacity = fade;
    }

    for (let i = 0; i < this.sparkles.length; i++) {
      const s = this.sparkles[i];
      if (!s.active) continue;
      burstActive = true;
      s.age += dt;
      if (s.age < 0) continue;
      const p = s.age / s.life;
      if (p >= 1) {
        s.active = false;
        s.sprite.visible = false;
        continue;
      }
      s.sprite.position.addScaledVector(s.vel, dt);
      s.vel.multiplyScalar(1 - dt * 1.4);
      const sinP = Math.sin(p * Math.PI);
      const twinkle = sinP * (0.85 + Math.sin(elapsed * 18 + i) * 0.18);
      s.sprite.scale.setScalar(s.baseScale * twinkle);
      s.mat.opacity = Math.max(0, sinP);
    }

    // Gentle ambient floating sunlit dust motes
    for (let i = 0; i < this.dustMotes.length; i++) {
      const d = this.dustMotes[i];
      d.sprite.position.x = d.basePos.x + Math.sin(elapsed * d.speed + d.phase) * 0.32;
      d.sprite.position.y = d.basePos.y + Math.cos(elapsed * d.speed * 0.7 + d.phase) * 0.24;
      d.mat.opacity = d.baseOpacity * (0.6 + 0.4 * Math.sin(elapsed * 1.6 + d.phase));
    }

    // Glowing golden paw aura rotation
    if (this.pawAuraVisible) {
      this.pawAuraMesh.rotation.z = elapsed * 0.55;
      const pulse = 0.88 + Math.sin(elapsed * 4.0) * 0.12;
      this.pawAuraMesh.scale.setScalar(pulse);
      this.pawAuraMat.opacity = 0.55 + Math.sin(elapsed * 4.0) * 0.22;
    }

    return burstActive;
  }

  public dispose(): void {
    this.heartGeo.dispose();
    this.rippleGeo.dispose();
    this.ribbonGeo.dispose();
    this.pawAuraGeo.dispose();
    this.pawAuraMat.dispose();
    this.ripples.forEach((r) => r.mat.dispose());
    this.hearts.forEach((h) => h.mat.dispose());
    this.sparkles.forEach((s) => s.mat.dispose());
    this.ribbons.forEach((rb) => rb.mat.dispose());
    this.dustMotes.forEach((d) => d.mat.dispose());
  }
}
