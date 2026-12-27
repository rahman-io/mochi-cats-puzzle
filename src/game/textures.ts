import * as THREE from 'three';

export interface TileTextureSet {
  emptyMap: THREE.CanvasTexture;
  xMap: THREE.CanvasTexture;
  pawMap: THREE.CanvasTexture;
  emptyBump: THREE.CanvasTexture;
  xBump: THREE.CanvasTexture;
  pawBump: THREE.CanvasTexture;
  dispose: () => void;
}

export interface StudioTextureBundle {
  woodAlbedo: THREE.CanvasTexture;
  ceramicAlbedo: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  rippleRing: THREE.CanvasTexture;
  pawGlow: THREE.CanvasTexture;
  sparkleGlow: THREE.CanvasTexture;
  ribbonGlow: THREE.CanvasTexture;
  tileSets: Map<string, TileTextureSet>;
  getTileSet: (tileHex: string, grooveHex: string) => TileTextureSet;
  dispose: () => void;
}

function makeCanvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function configureTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  wrap: THREE.Wrapping = THREE.ClampToEdgeWrapping,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = anisotropy;
  tex.wrapS = wrap;
  tex.wrapT = wrap;
  tex.needsUpdate = true;
  return tex;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/** Draws the soft rounded recessed X groove matching the reference component sheet */
function drawSoftXShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  halfSpan: number,
  lineWidth: number,
  strokeStyle: string,
) {
  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - halfSpan, cy - halfSpan);
  ctx.lineTo(cx + halfSpan, cy + halfSpan);
  ctx.moveTo(cx + halfSpan, cy - halfSpan);
  ctx.lineTo(cx - halfSpan, cy + halfSpan);
  ctx.stroke();
  ctx.restore();
}

/** Draws the plump 4-toe + heart-bean paw print matching the reference component sheet */
function drawPawPrint(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  fillStyle: string,
) {
  ctx.save();
  ctx.translate(cx, cy + scale * 0.05);
  ctx.fillStyle = fillStyle;

  // Main rounded palm pad
  ctx.beginPath();
  ctx.ellipse(0, scale * 0.19, scale * 0.3, scale * 0.23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-scale * 0.13, scale * 0.23, scale * 0.16, scale * 0.17, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(scale * 0.13, scale * 0.23, scale * 0.16, scale * 0.17, 0.35, 0, Math.PI * 2);
  ctx.fill();

  // 4 cute oval toes in an arc
  const toes = [
    { x: -0.39, y: -0.09, rx: 0.11, ry: 0.145, rot: -0.42 },
    { x: -0.15, y: -0.29, rx: 0.115, ry: 0.16, rot: -0.14 },
    { x: 0.15, y: -0.29, rx: 0.115, ry: 0.16, rot: 0.14 },
    { x: 0.39, y: -0.09, rx: 0.11, ry: 0.145, rot: 0.42 },
  ];
  for (const toe of toes) {
    ctx.save();
    ctx.translate(toe.x * scale, toe.y * scale);
    ctx.rotate(toe.rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, toe.rx * scale, toe.ry * scale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function addCeramicSpeckle(ctx: CanvasRenderingContext2D, size: number, alpha: number, seed = 42) {
  let s = seed;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
  for (let i = 0; i < 420; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.4;
    const dark = rand() > 0.45;
    ctx.fillStyle = dark ? `rgba(120, 98, 78, ${alpha})` : `rgba(255, 255, 255, ${alpha * 1.15})`;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function createWoodTextures(anisotropy: number) {
  const size = 256;
  const [albedoC, aCtx] = makeCanvas(size);

  // Warm sunlit Scandinavian honey-oak base
  aCtx.fillStyle = '#CFAF86';
  aCtx.fillRect(0, 0, size, size);

  // Horizontal subtle wood plank bands
  const planks = 4;
  const plankH = size / planks;
  const tones = ['#D6B892', '#CAA87E', '#D2B38B', '#C6A378'];
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    aCtx.fillStyle = tones[p % tones.length];
    aCtx.fillRect(0, y0, size, plankH);

    // Subtle grain streaks
    for (let i = 0; i < 48; i++) {
      const yy = y0 + (i / 48) * plankH;
      const wave = Math.sin(i * 0.55 + p * 2.1) * 2.2;
      const alpha = 0.035 + (Math.sin(i * 1.7 + p) * 0.5 + 0.5) * 0.06;
      aCtx.strokeStyle = i % 3 === 0 ? `rgba(255, 248, 236, ${alpha * 1.1})` : `rgba(168, 134, 98, ${alpha})`;
      aCtx.lineWidth = 0.7 + (i % 4) * 0.35;
      aCtx.beginPath();
      aCtx.moveTo(0, yy);
      aCtx.bezierCurveTo(size * 0.33, yy + wave, size * 0.66, yy - wave, size, yy);
      aCtx.stroke();
    }

    // Subtle plank seam
    aCtx.fillStyle = 'rgba(155, 125, 96, 0.18)';
    aCtx.fillRect(0, y0, size, 1.2);
  }

  // Diagonal dappled sunlight wash
  const sun = aCtx.createLinearGradient(0, 0, size, size);
  sun.addColorStop(0, 'rgba(255, 250, 238, 0.22)');
  sun.addColorStop(0.5, 'rgba(255, 248, 232, 0.02)');
  sun.addColorStop(1, 'rgba(195, 168, 138, 0.12)');
  aCtx.fillStyle = sun;
  aCtx.fillRect(0, 0, size, size);

  const woodAlbedo = configureTexture(albedoC, true, anisotropy, THREE.RepeatWrapping);
  woodAlbedo.repeat.set(3, 3);
  return { woodAlbedo };
}

function createCeramicBaseTextures(anisotropy: number) {
  const size = 128;
  const [aC, aCtx] = makeCanvas(size);

  aCtx.fillStyle = '#F6F0E6';
  aCtx.fillRect(0, 0, size, size);
  addCeramicSpeckle(aCtx, size, 0.032, 108);

  const ceramicAlbedo = configureTexture(aC, true, anisotropy, THREE.RepeatWrapping);
  ceramicAlbedo.repeat.set(2, 2);
  return { ceramicAlbedo };
}

function createTileTextureSet(tileHex: string, grooveHex: string, anisotropy: number): TileTextureSet {
  // 256x256 is 3-4x oversampled on mobile tiles while cutting VRAM by 4x and upload time by 4x!
  const size = 256;
  const mid = size / 2;

  const paintBase = (ctx: CanvasRenderingContext2D) => {
    ctx.fillStyle = tileHex;
    ctx.fillRect(0, 0, size, size);

    // Subtle soft cushion lighting gradient (bright top-left, gentle warm shade bottom-right)
    const grad = ctx.createRadialGradient(size * 0.34, size * 0.3, size * 0.08, mid, mid, size * 0.72);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.24)');
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.0)');
    grad.addColorStop(1, 'rgba(110, 88, 68, 0.14)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Soft pillow inner rim highlight
    drawRoundedRectPath(ctx, 14, 14, size - 28, size - 28, 38);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 4;
    ctx.stroke();

    addCeramicSpeckle(ctx, size, 0.022, 73);
  };

  // --- BLANK ---
  const [eAC, eACtx] = makeCanvas(size);
  paintBase(eACtx);
  const [eBC, eBCtx] = makeCanvas(size);
  eBCtx.fillStyle = '#B8B8B8';
  eBCtx.fillRect(0, 0, size, size);
  const eGrad = eBCtx.createRadialGradient(mid, mid, 10, mid, mid, size * 0.6);
  eGrad.addColorStop(0, '#DCDCDC');
  eGrad.addColorStop(0.85, '#B5B5B5');
  eGrad.addColorStop(1, '#858585');
  eBCtx.fillStyle = eGrad;
  eBCtx.fillRect(0, 0, size, size);

  // --- CARVED X (layered soft bevel strokes — zero slow ctx.filter blur!) ---
  const [xAC, xACtx] = makeCanvas(size);
  paintBase(xACtx);
  drawSoftXShape(xACtx, mid + 3, mid + 3.5, 54, 23, 'rgba(255, 255, 255, 0.46)');
  drawSoftXShape(xACtx, mid - 2.5, mid - 2.5, 54, 22, 'rgba(85, 65, 50, 0.22)');
  drawSoftXShape(xACtx, mid, mid, 54, 19, grooveHex);
  drawSoftXShape(xACtx, mid - 1, mid - 1, 53, 11, 'rgba(72, 54, 40, 0.16)');

  const [xBC, xBCtx] = makeCanvas(size);
  xBCtx.fillStyle = '#DCDCDC';
  xBCtx.fillRect(0, 0, size, size);
  drawSoftXShape(xBCtx, mid, mid, 54, 30, 'rgba(70, 70, 70, 0.35)');
  drawSoftXShape(xBCtx, mid, mid, 54, 24, 'rgba(42, 42, 42, 0.6)');
  drawSoftXShape(xBCtx, mid, mid, 54, 15, '#101010');

  // --- CARVED PAW PRINT (layered soft bevel fills — zero slow ctx.filter blur!) ---
  const [pAC, pACtx] = makeCanvas(size);
  paintBase(pACtx);
  drawPawPrint(pACtx, mid + 3, mid + 4, 128, 'rgba(255, 255, 255, 0.48)');
  drawPawPrint(pACtx, mid - 2, mid - 2, 128, 'rgba(85, 65, 50, 0.22)');
  drawPawPrint(pACtx, mid, mid, 124, grooveHex);
  drawPawPrint(pACtx, mid - 0.5, mid - 0.5, 112, 'rgba(72, 54, 40, 0.14)');

  const [pBC, pBCtx] = makeCanvas(size);
  pBCtx.fillStyle = '#DCDCDC';
  pBCtx.fillRect(0, 0, size, size);
  drawPawPrint(pBCtx, mid, mid, 134, 'rgba(80, 80, 80, 0.35)');
  drawPawPrint(pBCtx, mid, mid, 128, 'rgba(46, 46, 46, 0.6)');
  drawPawPrint(pBCtx, mid, mid, 116, '#101010');

  const emptyMap = configureTexture(eAC, true, anisotropy);
  const xMap = configureTexture(xAC, true, anisotropy);
  const pawMap = configureTexture(pAC, true, anisotropy);
  const emptyBump = configureTexture(eBC, false, anisotropy);
  const xBump = configureTexture(xBC, false, anisotropy);
  const pawBump = configureTexture(pBC, false, anisotropy);

  return {
    emptyMap,
    xMap,
    pawMap,
    emptyBump,
    xBump,
    pawBump,
    dispose: () => {
      emptyMap.dispose();
      xMap.dispose();
      pawMap.dispose();
      emptyBump.dispose();
      xBump.dispose();
      pawBump.dispose();
    },
  };
}

function createVfxSpriteTextures(anisotropy: number) {
  // Soft radial contact shadow (128x128 — silky smooth radial gradient at 4x less VRAM)
  const [csC, csCtx] = makeCanvas(128);
  const csG = csCtx.createRadialGradient(64, 64, 6, 64, 64, 62);
  csG.addColorStop(0, 'rgba(110, 82, 54, 0.38)');
  csG.addColorStop(0.55, 'rgba(128, 98, 68, 0.18)');
  csG.addColorStop(1, 'rgba(128, 98, 68, 0)');
  csCtx.fillStyle = csG;
  csCtx.fillRect(0, 0, 128, 128);

  // Concentric silky water-ripple rings
  const [rrC, rrCtx] = makeCanvas(128);
  rrCtx.clearRect(0, 0, 128, 128);
  const radii = [28, 41, 54];
  const widths = [5.5, 3.5, 2.25];
  const alphas = [0.85, 0.56, 0.3];
  radii.forEach((r, i) => {
    rrCtx.strokeStyle = `rgba(255, 252, 240, ${alphas[i]})`;
    rrCtx.lineWidth = widths[i];
    rrCtx.beginPath();
    rrCtx.arc(64, 64, r, 0, Math.PI * 2);
    rrCtx.stroke();
  });

  // Glowing golden paw aura ring
  const [pgC, pgCtx] = makeCanvas(128);
  pgCtx.clearRect(0, 0, 128, 128);
  const glow = pgCtx.createRadialGradient(64, 64, 10, 64, 64, 61);
  glow.addColorStop(0, 'rgba(255, 244, 206, 0.65)');
  glow.addColorStop(0.55, 'rgba(255, 218, 148, 0.35)');
  glow.addColorStop(1, 'rgba(255, 218, 148, 0)');
  pgCtx.fillStyle = glow;
  pgCtx.fillRect(0, 0, 128, 128);
  pgCtx.strokeStyle = 'rgba(255, 244, 205, 0.92)';
  pgCtx.lineWidth = 3.5;
  pgCtx.lineCap = 'round';
  [
    [0.2, 1.35],
    [1.8, 2.9],
    [3.4, 4.45],
    [4.95, 6.0],
  ].forEach(([a0, a1]) => {
    pgCtx.beginPath();
    pgCtx.arc(64, 64, 46, a0, a1);
    pgCtx.stroke();
  });
  drawPawPrint(pgCtx, 64, 63, 59, 'rgba(255, 232, 165, 0.95)');

  // 4-point star sparkle
  const [spC, spCtx] = makeCanvas(64);
  spCtx.clearRect(0, 0, 64, 64);
  const sg = spCtx.createRadialGradient(32, 32, 1, 32, 32, 26);
  sg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  sg.addColorStop(0.4, 'rgba(255, 244, 208, 0.55)');
  sg.addColorStop(1, 'rgba(255, 244, 208, 0)');
  spCtx.fillStyle = sg;
  spCtx.fillRect(0, 0, 64, 64);
  spCtx.fillStyle = '#FFFFFF';
  spCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? 24 : 5.5;
    const x = 32 + Math.cos(angle) * rad;
    const y = 32 + Math.sin(angle) * rad;
    if (i === 0) spCtx.moveTo(x, y);
    else spCtx.lineTo(x, y);
  }
  spCtx.closePath();
  spCtx.fill();

  // Silky warm light ribbon gradient
  const [rbC, rbCtx] = makeCanvas(128);
  rbCtx.clearRect(0, 0, 128, 128);
  const rbG = rbCtx.createLinearGradient(0, 0, 128, 0);
  rbG.addColorStop(0, 'rgba(255, 245, 210, 0)');
  rbG.addColorStop(0.28, 'rgba(255, 243, 198, 0.65)');
  rbG.addColorStop(0.5, 'rgba(255, 252, 232, 0.95)');
  rbG.addColorStop(0.72, 'rgba(255, 243, 198, 0.65)');
  rbG.addColorStop(1, 'rgba(255, 245, 210, 0)');
  rbCtx.fillStyle = rbG;
  rbCtx.fillRect(0, 0, 128, 128);
  const rbV = rbCtx.createLinearGradient(0, 0, 0, 128);
  rbV.addColorStop(0, 'rgba(255,255,255,0)');
  rbV.addColorStop(0.2, 'rgba(255,255,255,1)');
  rbV.addColorStop(0.8, 'rgba(255,255,255,1)');
  rbV.addColorStop(1, 'rgba(255,255,255,0)');
  rbCtx.globalCompositeOperation = 'destination-in';
  rbCtx.fillStyle = rbV;
  rbCtx.fillRect(0, 0, 128, 128);

  return {
    contactShadow: configureTexture(csC, true, anisotropy),
    rippleRing: configureTexture(rrC, true, anisotropy),
    pawGlow: configureTexture(pgC, true, anisotropy),
    sparkleGlow: configureTexture(spC, true, anisotropy),
    ribbonGlow: configureTexture(rbC, true, anisotropy),
  };
}

export function createStudioTextures(renderer: THREE.WebGLRenderer): StudioTextureBundle {
  const isCompact = typeof window !== 'undefined' && window.innerWidth <= 900;
  const anisotropy = Math.min(isCompact ? 2 : 4, renderer.capabilities.getMaxAnisotropy());
  const { woodAlbedo } = createWoodTextures(anisotropy);
  const { ceramicAlbedo } = createCeramicBaseTextures(anisotropy);
  const vfx = createVfxSpriteTextures(anisotropy);
  const tileSets = new Map<string, TileTextureSet>();

  const getTileSet = (tileHex: string, grooveHex: string): TileTextureSet => {
    const key = `${tileHex}|${grooveHex}`;
    let existing = tileSets.get(key);
    if (!existing) {
      existing = createTileTextureSet(tileHex, grooveHex, anisotropy);
      tileSets.set(key, existing);
    }
    return existing;
  };

  return {
    woodAlbedo,
    ceramicAlbedo,
    ...vfx,
    tileSets,
    getTileSet,
    dispose: () => {
      woodAlbedo.dispose();
      ceramicAlbedo.dispose();
      vfx.contactShadow.dispose();
      vfx.rippleRing.dispose();
      vfx.pawGlow.dispose();
      vfx.sparkleGlow.dispose();
      vfx.ribbonGlow.dispose();
      tileSets.forEach((s) => s.dispose());
      tileSets.clear();
    },
  };
}
