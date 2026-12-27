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
  woodBump: THREE.CanvasTexture;
  ceramicAlbedo: THREE.CanvasTexture;
  ceramicBump: THREE.CanvasTexture;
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
  const size = 512;
  const [albedoC, aCtx] = makeCanvas(size);
  const [bumpC, bCtx] = makeCanvas(size);

  // Warm sunlit Scandinavian honey-oak base
  aCtx.fillStyle = '#CFAF86';
  aCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  // Horizontal subtle wood plank bands
  const planks = 4;
  const plankH = size / planks;
  const tones = ['#D6B892', '#CAA87E', '#D2B38B', '#C6A378'];
  for (let p = 0; p < planks; p++) {
    const y0 = p * plankH;
    aCtx.fillStyle = tones[p % tones.length];
    aCtx.fillRect(0, y0, size, plankH);

    // Subtle grain streaks
    for (let i = 0; i < 95; i++) {
      const yy = y0 + (i / 95) * plankH;
      const wave = Math.sin(i * 0.4 + p * 2.1) * 4;
      const alpha = 0.03 + (Math.sin(i * 1.7 + p) * 0.5 + 0.5) * 0.06;
      aCtx.strokeStyle = i % 3 === 0 ? `rgba(255, 248, 236, ${alpha * 1.1})` : `rgba(168, 134, 98, ${alpha})`;
      aCtx.lineWidth = 1 + (i % 4) * 0.6;
      aCtx.beginPath();
      aCtx.moveTo(0, yy);
      aCtx.bezierCurveTo(size * 0.33, yy + wave, size * 0.66, yy - wave, size, yy);
      aCtx.stroke();

      bCtx.strokeStyle = `rgba(${i % 2 === 0 ? 150 : 108}, ${i % 2 === 0 ? 150 : 108}, ${i % 2 === 0 ? 150 : 108}, 0.25)`;
      bCtx.lineWidth = 1.2;
      bCtx.beginPath();
      bCtx.moveTo(0, yy);
      bCtx.bezierCurveTo(size * 0.33, yy + wave, size * 0.66, yy - wave, size, yy);
      bCtx.stroke();
    }

    // Subtle plank seam
    aCtx.fillStyle = 'rgba(155, 125, 96, 0.16)';
    aCtx.fillRect(0, y0, size, 1.5);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(0, y0, size, 2);
  }

  // Diagonal dappled sunlight wash
  const sun = aCtx.createLinearGradient(0, 0, size, size);
  sun.addColorStop(0, 'rgba(255, 250, 238, 0.22)');
  sun.addColorStop(0.5, 'rgba(255, 248, 232, 0.02)');
  sun.addColorStop(1, 'rgba(195, 168, 138, 0.12)');
  aCtx.fillStyle = sun;
  aCtx.fillRect(0, 0, size, size);

  const woodAlbedo = configureTexture(albedoC, true, anisotropy, THREE.RepeatWrapping);
  const woodBump = configureTexture(bumpC, false, anisotropy, THREE.RepeatWrapping);
  woodAlbedo.repeat.set(3, 3);
  woodBump.repeat.set(3, 3);
  return { woodAlbedo, woodBump };
}

function createCeramicBaseTextures(anisotropy: number) {
  const size = 256;
  const [aC, aCtx] = makeCanvas(size);
  const [bC, bCtx] = makeCanvas(size);

  aCtx.fillStyle = '#F6F0E6';
  aCtx.fillRect(0, 0, size, size);
  addCeramicSpeckle(aCtx, size, 0.032, 108);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  addCeramicSpeckle(bCtx, size, 0.08, 108);

  const ceramicAlbedo = configureTexture(aC, true, anisotropy, THREE.RepeatWrapping);
  const ceramicBump = configureTexture(bC, false, anisotropy, THREE.RepeatWrapping);
  ceramicAlbedo.repeat.set(2, 2);
  ceramicBump.repeat.set(2, 2);
  return { ceramicAlbedo, ceramicBump };
}

function createTileTextureSet(tileHex: string, grooveHex: string, anisotropy: number): TileTextureSet {
  const size = 512;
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
    drawRoundedRectPath(ctx, 28, 28, size - 56, size - 56, 76);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 8;
    ctx.stroke();

    addCeramicSpeckle(ctx, size, 0.024, 73);
  };

  // --- BLANK ---
  const [eAC, eACtx] = makeCanvas(size);
  paintBase(eACtx);
  const [eBC, eBCtx] = makeCanvas(size);
  eBCtx.fillStyle = '#B8B8B8';
  eBCtx.fillRect(0, 0, size, size);
  const eGrad = eBCtx.createRadialGradient(mid, mid, 20, mid, mid, size * 0.6);
  eGrad.addColorStop(0, '#DCDCDC');
  eGrad.addColorStop(0.85, '#B5B5B5');
  eGrad.addColorStop(1, '#858585');
  eBCtx.fillStyle = eGrad;
  eBCtx.fillRect(0, 0, size, size);

  // --- CARVED X ---
  const [xAC, xACtx] = makeCanvas(size);
  paintBase(xACtx);
  // Subtle light bevel catch on bottom-right edge of groove
  drawSoftXShape(xACtx, mid + 6, mid + 7, 108, 46, 'rgba(255, 255, 255, 0.44)');
  // Soft inner shadow top-left
  drawSoftXShape(xACtx, mid - 5, mid - 5, 108, 44, 'rgba(85, 65, 50, 0.22)');
  // Deepest warm groove core
  drawSoftXShape(xACtx, mid, mid, 108, 38, grooveHex);
  // Subtle soft inner core depth
  drawSoftXShape(xACtx, mid - 2, mid - 2, 106, 22, 'rgba(72, 54, 40, 0.16)');

  const [xBC, xBCtx] = makeCanvas(size);
  xBCtx.fillStyle = '#DCDCDC';
  xBCtx.fillRect(0, 0, size, size);
  xBCtx.filter = 'blur(8px)';
  drawSoftXShape(xBCtx, mid, mid, 108, 52, '#343434');
  xBCtx.filter = 'blur(2px)';
  drawSoftXShape(xBCtx, mid, mid, 108, 30, '#101010');
  xBCtx.filter = 'none';

  // --- CARVED PAW PRINT ---
  const [pAC, pACtx] = makeCanvas(size);
  paintBase(pACtx);
  drawPawPrint(pACtx, mid + 6, mid + 8, 255, 'rgba(255, 255, 255, 0.46)');
  drawPawPrint(pACtx, mid - 4, mid - 4, 255, 'rgba(85, 65, 50, 0.22)');
  drawPawPrint(pACtx, mid, mid, 248, grooveHex);
  drawPawPrint(pACtx, mid - 1, mid - 1, 225, 'rgba(72, 54, 40, 0.14)');

  const [pBC, pBCtx] = makeCanvas(size);
  pBCtx.fillStyle = '#DCDCDC';
  pBCtx.fillRect(0, 0, size, size);
  pBCtx.filter = 'blur(7px)';
  drawPawPrint(pBCtx, mid, mid, 258, '#3A3A3A');
  pBCtx.filter = 'blur(2px)';
  drawPawPrint(pBCtx, mid, mid, 232, '#101010');
  pBCtx.filter = 'none';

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
  // Soft radial contact shadow
  const [csC, csCtx] = makeCanvas(256);
  const csG = csCtx.createRadialGradient(128, 128, 12, 128, 128, 124);
  csG.addColorStop(0, 'rgba(110, 82, 54, 0.38)');
  csG.addColorStop(0.55, 'rgba(128, 98, 68, 0.18)');
  csG.addColorStop(1, 'rgba(128, 98, 68, 0)');
  csCtx.fillStyle = csG;
  csCtx.fillRect(0, 0, 256, 256);

  // Concentric silky water-ripple rings (just like the reference video when a cat lands!)
  const [rrC, rrCtx] = makeCanvas(256);
  rrCtx.clearRect(0, 0, 256, 256);
  const radii = [56, 82, 108];
  const widths = [11, 7, 4.5];
  const alphas = [0.85, 0.56, 0.3];
  radii.forEach((r, i) => {
    rrCtx.strokeStyle = `rgba(255, 252, 240, ${alphas[i]})`;
    rrCtx.lineWidth = widths[i];
    rrCtx.beginPath();
    rrCtx.arc(128, 128, r, 0, Math.PI * 2);
    rrCtx.stroke();
  });

  // Glowing golden paw aura ring (matches bottom row icon of component sheet!)
  const [pgC, pgCtx] = makeCanvas(256);
  pgCtx.clearRect(0, 0, 256, 256);
  const glow = pgCtx.createRadialGradient(128, 128, 20, 128, 128, 122);
  glow.addColorStop(0, 'rgba(255, 244, 206, 0.65)');
  glow.addColorStop(0.55, 'rgba(255, 218, 148, 0.35)');
  glow.addColorStop(1, 'rgba(255, 218, 148, 0)');
  pgCtx.fillStyle = glow;
  pgCtx.fillRect(0, 0, 256, 256);
  // Broken glowing golden arcs around paw
  pgCtx.strokeStyle = 'rgba(255, 244, 205, 0.92)';
  pgCtx.lineWidth = 7;
  pgCtx.lineCap = 'round';
  [
    [0.2, 1.35],
    [1.8, 2.9],
    [3.4, 4.45],
    [4.95, 6.0],
  ].forEach(([a0, a1]) => {
    pgCtx.beginPath();
    pgCtx.arc(128, 128, 92, a0, a1);
    pgCtx.stroke();
  });
  drawPawPrint(pgCtx, 128, 126, 118, 'rgba(255, 232, 165, 0.95)');

  // 4-point star sparkle
  const [spC, spCtx] = makeCanvas(128);
  spCtx.clearRect(0, 0, 128, 128);
  const sg = spCtx.createRadialGradient(64, 64, 2, 64, 64, 52);
  sg.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  sg.addColorStop(0.4, 'rgba(255, 244, 208, 0.55)');
  sg.addColorStop(1, 'rgba(255, 244, 208, 0)');
  spCtx.fillStyle = sg;
  spCtx.fillRect(0, 0, 128, 128);
  spCtx.fillStyle = '#FFFFFF';
  spCtx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? 48 : 11;
    const x = 64 + Math.cos(angle) * rad;
    const y = 64 + Math.sin(angle) * rad;
    if (i === 0) spCtx.moveTo(x, y);
    else spCtx.lineTo(x, y);
  }
  spCtx.closePath();
  spCtx.fill();

  // Silky warm light ribbon gradient
  const [rbC, rbCtx] = makeCanvas(256);
  rbCtx.clearRect(0, 0, 256, 256);
  const rbG = rbCtx.createLinearGradient(0, 0, 256, 0);
  rbG.addColorStop(0, 'rgba(255, 245, 210, 0)');
  rbG.addColorStop(0.28, 'rgba(255, 243, 198, 0.65)');
  rbG.addColorStop(0.5, 'rgba(255, 252, 232, 0.95)');
  rbG.addColorStop(0.72, 'rgba(255, 243, 198, 0.65)');
  rbG.addColorStop(1, 'rgba(255, 245, 210, 0)');
  rbCtx.fillStyle = rbG;
  rbCtx.fillRect(0, 0, 256, 256);
  // Subtle fade at top & bottom edges of ribbon
  const rbV = rbCtx.createLinearGradient(0, 0, 0, 256);
  rbV.addColorStop(0, 'rgba(255,255,255,0)');
  rbV.addColorStop(0.2, 'rgba(255,255,255,1)');
  rbV.addColorStop(0.8, 'rgba(255,255,255,1)');
  rbV.addColorStop(1, 'rgba(255,255,255,0)');
  rbCtx.globalCompositeOperation = 'destination-in';
  rbCtx.fillStyle = rbV;
  rbCtx.fillRect(0, 0, 256, 256);

  return {
    contactShadow: configureTexture(csC, true, anisotropy),
    rippleRing: configureTexture(rrC, true, anisotropy),
    pawGlow: configureTexture(pgC, true, anisotropy),
    sparkleGlow: configureTexture(spC, true, anisotropy),
    ribbonGlow: configureTexture(rbC, true, anisotropy),
  };
}

export function createStudioTextures(renderer: THREE.WebGLRenderer): StudioTextureBundle {
  const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const { woodAlbedo, woodBump } = createWoodTextures(anisotropy);
  const { ceramicAlbedo, ceramicBump } = createCeramicBaseTextures(anisotropy);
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
    woodBump,
    ceramicAlbedo,
    ceramicBump,
    ...vfx,
    tileSets,
    getTileSet,
    dispose: () => {
      woodAlbedo.dispose();
      woodBump.dispose();
      ceramicAlbedo.dispose();
      ceramicBump.dispose();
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
