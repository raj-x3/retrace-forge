import * as THREE from 'three';

function createSeededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export interface PbrTextureSet {
  map: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Converts a grayscale height canvas into a true tangent-space Sobel normalMap
 * for crisp directional & IBL micro-surface shading.
 */
function heightCanvasToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  repeatX = 1,
  repeatY = 1,
  anisotropy = 8
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const hCtx = heightCanvas.getContext('2d')!;
  const src = hCtx.getImageData(0, 0, w, h).data;

  const normalCanvas = document.createElement('canvas');
  normalCanvas.width = w;
  normalCanvas.height = h;
  const nCtx = normalCanvas.getContext('2d')!;
  const dst = nCtx.createImageData(w, h);
  const out = dst.data;

  const sample = (x: number, y: number) => {
    const wx = ((x % w) + w) % w;
    const wy = ((y % h) + h) % h;
    return src[(wy * w + wx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = tr + 2 * r + br - (tl + 2 * l + bl);
      const dY = bl + 2 * b + br - (tl + 2 * t + tr);

      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const len = Math.hypot(nx, ny, nz) || 1;
      nx /= len;
      ny /= len;
      nz /= len;

      const idx = (y * w + x) * 4;
      out[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      out[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      out[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }

  nCtx.putImageData(dst, 0, 0);
  return finalizeTexture(normalCanvas, false, repeatX, repeatY, anisotropy);
}

export function createFloorTileTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(4102);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#dfe3df';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(96, 96, 96)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(148, 148, 148)';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 5500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const radius = 0.8 + rand() * 2.4;
    const tone = Math.floor(206 + rand() * 24);
    cCtx.fillStyle = `rgba(${tone}, ${tone + 2}, ${tone - 1}, 0.34)`;
    cCtx.beginPath();
    cCtx.arc(x, y, radius, 0, Math.PI * 2);
    cCtx.fill();

    const rVal = Math.floor(72 + rand() * 48);
    rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.3)`;
    rCtx.fillRect(x, y, radius, radius);

    const hVal = Math.floor(138 + rand() * 20);
    hCtx.fillStyle = `rgba(${hVal}, ${hVal}, ${hVal}, 0.25)`;
    hCtx.fillRect(x, y, radius, radius);
  }

  const step = size / 2;
  cCtx.strokeStyle = '#b3bbb5';
  cCtx.lineWidth = 3;
  rCtx.strokeStyle = 'rgb(185, 185, 185)';
  rCtx.lineWidth = 4;
  hCtx.strokeStyle = 'rgb(64, 64, 64)';
  hCtx.lineWidth = 4;

  for (let g = 0; g <= size; g += step) {
    cCtx.beginPath();
    cCtx.moveTo(g, 0);
    cCtx.lineTo(g, size);
    cCtx.moveTo(0, g);
    cCtx.lineTo(size, g);
    cCtx.stroke();

    rCtx.beginPath();
    rCtx.moveTo(g, 0);
    rCtx.lineTo(g, size);
    rCtx.moveTo(0, g);
    rCtx.lineTo(size, g);
    rCtx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(g, 0);
    hCtx.lineTo(g, size);
    hCtx.moveTo(0, g);
    hCtx.lineTo(size, g);
    hCtx.stroke();
  }

  return {
    map: finalizeTexture(colorCanvas, true, 10, 18, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 10, 18, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.2, 10, 18, anisotropy),
  };
}

export function createExteriorPaverTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(8221);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#d8dcdf';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(188, 188, 188)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(142, 142, 142)';
  hCtx.fillRect(0, 0, size, size);

  // Subtle architectural broom-finish linear streaks + stone aggregate speckles
  for (let y = 0; y < size; y += 2) {
    const v = Math.floor(204 + rand() * 18);
    cCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 3}, 0.28)`;
    cCtx.fillRect(0, y, size, 1);
    const hv = Math.floor(126 + rand() * 32);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.28)`;
    hCtx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 6800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.4;
    const v = Math.floor(182 + rand() * 38);
    cCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.34)`;
    cCtx.fillRect(x, y, w, w);

    const bVal = Math.floor(108 + rand() * 68);
    hCtx.fillStyle = `rgba(${bVal}, ${bVal}, ${bVal}, 0.34)`;
    hCtx.fillRect(x, y, w, w);

    const rVal = Math.floor(155 + rand() * 75);
    rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.3)`;
    rCtx.fillRect(x, y, w, w);
  }

  // Wide architectural expansion joints (2x2 slab modules)
  const step = size / 2;
  cCtx.strokeStyle = '#a8b0b6';
  cCtx.lineWidth = 3;
  hCtx.strokeStyle = 'rgb(48, 48, 48)';
  hCtx.lineWidth = 4;

  for (let g = 0; g <= size; g += step) {
    cCtx.beginPath();
    cCtx.moveTo(g, 0);
    cCtx.lineTo(g, size);
    cCtx.moveTo(0, g);
    cCtx.lineTo(size, g);
    cCtx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(g, 0);
    hCtx.lineTo(g, size);
    hCtx.moveTo(0, g);
    hCtx.lineTo(size, g);
    hCtx.stroke();
  }

  return {
    map: finalizeTexture(colorCanvas, true, 4, 8, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 4, 8, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.6, 4, 8, anisotropy),
  };
}

/**
 * Weathered industrial asphalt aggregate PBR set for exterior facility drive apron.
 */
export function createAsphaltTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(9417);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#7c848d';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(208, 208, 208)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(120, 120, 120)';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 2.2;
    const isQuartz = rand() > 0.88;
    const v = isQuartz ? Math.floor(142 + rand() * 34) : Math.floor(104 + rand() * 26);
    cCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.6)`;
    cCtx.fillRect(x, y, w, w);

    const hv = isQuartz ? Math.floor(175 + rand() * 65) : Math.floor(75 + rand() * 75);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.65)`;
    hCtx.fillRect(x, y, w, w);

    const rv = isQuartz ? 148 : Math.floor(185 + rand() * 55);
    rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.5)`;
    rCtx.fillRect(x, y, w, w);
  }

  return {
    map: finalizeTexture(colorCanvas, true, 22, 16, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 22, 16, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 3.0, 22, 16, anisotropy),
  };
}

/**
 * Dark architectural anodized rainscreen composite cladding (ALPOLIC / aluminum panels).
 */
export function createMetalCladdingTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(3108);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#e9ecef';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(96, 96, 96)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(148, 148, 148)';
  hCtx.fillRect(0, 0, size, size);

  for (let x = 0; x < size; x++) {
    const shade = Math.floor(218 + rand() * 14);
    cCtx.fillStyle = `rgba(${shade}, ${shade + 2}, ${shade + 4}, 0.25)`;
    cCtx.fillRect(x, 0, 1, size);
    const rVal = Math.floor(80 + rand() * 34);
    rCtx.fillStyle = `rgba(${rVal}, ${rVal}, ${rVal}, 0.3)`;
    rCtx.fillRect(x, 0, 1, size);
  }

  // Deep horizontal and vertical cassette reveal seams
  cCtx.strokeStyle = '#bdc3c9';
  cCtx.lineWidth = 4;
  hCtx.strokeStyle = 'rgb(42, 42, 42)';
  hCtx.lineWidth = 5;
  for (let p = 0; p <= size; p += 128) {
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(0, p);
    hCtx.lineTo(size, p);
    hCtx.stroke();
  }
  for (let p = 0; p <= size; p += 256) {
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(p, 0);
    hCtx.lineTo(p, size);
    hCtx.stroke();
  }

  return {
    map: finalizeTexture(colorCanvas, true, 3, 2, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 3, 2, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.8, 3, 2, anisotropy),
  };
}

export function createGraniteTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(1987);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#13161c';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(44, 44, 44)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(128, 128, 128)';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 10500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 0.6 + rand() * 1.6;
    const quartz = rand() > 0.85 ? 88 + rand() * 38 : 20 + rand() * 30;
    cCtx.fillStyle = `rgba(${quartz}, ${quartz + 3}, ${quartz + 7}, 0.58)`;
    cCtx.fillRect(x, y, r, r);

    const roughVal = Math.floor(30 + rand() * 38);
    rCtx.fillStyle = `rgb(${roughVal}, ${roughVal}, ${roughVal})`;
    rCtx.fillRect(x, y, r, r);

    const hv = Math.floor(118 + rand() * 20);
    hCtx.fillStyle = `rgb(${hv}, ${hv}, ${hv})`;
    hCtx.fillRect(x, y, r, r);
  }

  return {
    map: finalizeTexture(colorCanvas, true, 2, 1, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 2, 1, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 0.85, 2, 1, anisotropy),
  };
}

export function createBrushedMetalTextures(anisotropy = 8): {
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const rand = createSeededRandom(3344);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  rCtx.fillStyle = 'rgb(74, 74, 74)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(128, 128, 128)';
  hCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const shade = Math.floor(54 + rand() * 54);
    rCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.58)`;
    rCtx.fillRect(0, y, size, 1);

    const hv = Math.floor(104 + rand() * 48);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.55)`;
    hCtx.fillRect(0, y, size, 1);
  }

  return {
    roughnessMap: finalizeTexture(roughCanvas, false, 2, 2, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 1.3, 2, 2, anisotropy),
  };
}

export function createKnurlingTextures(anisotropy = 8): {
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 256;
  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  hCtx.fillStyle = 'rgb(74, 74, 74)';
  hCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(148, 148, 148)';
  rCtx.fillRect(0, 0, size, size);

  const step = 16;
  for (let y = -size; y < size * 2; y += step) {
    hCtx.strokeStyle = 'rgb(230, 230, 230)';
    hCtx.lineWidth = 5;
    hCtx.beginPath();
    hCtx.moveTo(0, y);
    hCtx.lineTo(size, y + size);
    hCtx.moveTo(0, y + size);
    hCtx.lineTo(size, y);
    hCtx.stroke();

    rCtx.strokeStyle = 'rgb(56, 56, 56)';
    rCtx.lineWidth = 5;
    rCtx.beginPath();
    rCtx.moveTo(0, y);
    rCtx.lineTo(size, y + size);
    rCtx.moveTo(0, y + size);
    rCtx.lineTo(size, y);
    rCtx.stroke();
  }

  return {
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.8, 4, 2, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 4, 2, anisotropy),
  };
}

export function createMicrometerSleeveTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4dbe4';
  ctx.fillRect(0, 0, 512, 256);

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(24, 128);
  ctx.lineTo(488, 128);
  ctx.stroke();

  for (let i = 0; i <= 25; i++) {
    const x = 36 + i * 17.5;
    const isMajor = i % 5 === 0;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = isMajor ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x, isMajor ? 92 : 108);
    ctx.stroke();

    if (i < 25) {
      ctx.beginPath();
      ctx.moveTo(x + 8.75, 128);
      ctx.lineTo(x + 8.75, 146);
      ctx.stroke();
    }

    if (isMajor) {
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 18px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(String(i), x, 78);
    }
  }

  ctx.fillStyle = '#475569';
  ctx.font = '600 15px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('0.001 mm · ISO-3611 · CAL-014', 36, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createConcreteWallTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(7093);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#eceee9';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(208, 208, 208)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(140, 140, 140)';
  hCtx.fillRect(0, 0, size, size);

  // Architectural formwork grain & subtle mineral variation
  for (let i = 0; i < 6500; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const w = 1 + rand() * 3.2;
    const v = Math.floor(222 + rand() * 20);
    cCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v - 2}, 0.3)`;
    cCtx.fillRect(x, y, w, w);

    const hv = Math.floor(120 + rand() * 38);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.34)`;
    hCtx.fillRect(x, y, w, w);

    const rv = Math.floor(185 + rand() * 50);
    rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.25)`;
    rCtx.fillRect(x, y, w, w);
  }

  cCtx.strokeStyle = '#c7cdc8';
  cCtx.lineWidth = 3;
  hCtx.strokeStyle = 'rgb(64, 64, 64)';
  hCtx.lineWidth = 4;

  for (let p = 0; p <= size; p += 256) {
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, size);
    cCtx.moveTo(0, p);
    cCtx.lineTo(size, p);
    cCtx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(p, 0);
    hCtx.lineTo(p, size);
    hCtx.moveTo(0, p);
    hCtx.lineTo(size, p);
    hCtx.stroke();
  }

  const cones = [
    [64, 64],
    [192, 64],
    [64, 192],
    [192, 192],
    [320, 64],
    [448, 64],
    [320, 192],
    [448, 192],
    [64, 320],
    [192, 320],
    [64, 448],
    [192, 448],
    [320, 320],
    [448, 320],
    [320, 448],
    [448, 448],
  ];
  for (const [cx, cy] of cones) {
    cCtx.fillStyle = '#b5bdb7';
    cCtx.beginPath();
    cCtx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    cCtx.fill();

    hCtx.fillStyle = 'rgb(65, 65, 65)';
    hCtx.beginPath();
    hCtx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    hCtx.fill();
  }

  return {
    map: finalizeTexture(colorCanvas, true, 4, 2, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 4, 2, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.4, 4, 2, anisotropy),
  };
}

/**
 * Cleanroom acoustic drop-ceiling tile grid texture set.
 */
export function createCeilingTileTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(4420);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#f4f5f2';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(212, 212, 212)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(148, 148, 148)';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 3200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(230 + rand() * 16);
    cCtx.fillStyle = `rgba(${v}, ${v + 1}, ${v - 2}, 0.35)`;
    cCtx.fillRect(x, y, 2, 2);
    const hv = Math.floor(118 + rand() * 34);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.35)`;
    hCtx.fillRect(x, y, 2, 2);
  }

  // T-bar acoustic grid dividers
  cCtx.strokeStyle = '#c8cecc';
  cCtx.lineWidth = 6;
  hCtx.strokeStyle = 'rgb(185, 185, 185)';
  hCtx.lineWidth = 6;
  for (let g = 0; g <= size; g += 128) {
    cCtx.beginPath();
    cCtx.moveTo(g, 0);
    cCtx.lineTo(g, size);
    cCtx.moveTo(0, g);
    cCtx.lineTo(size, g);
    cCtx.stroke();

    hCtx.beginPath();
    hCtx.moveTo(g, 0);
    hCtx.lineTo(g, size);
    hCtx.moveTo(0, g);
    hCtx.lineTo(size, g);
    hCtx.stroke();
  }

  return {
    map: finalizeTexture(colorCanvas, true, 7, 13, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 7, 13, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 1.8, 7, 13, anisotropy),
  };
}

/**
 * Multi-story architectural glazing facade texture for distant campus buildings.
 */
export function createDistantBuildingFacadeTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#c4ccd4';
  ctx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 4; row++) {
    const y = row * 128;
    // Glazed office ribbon window band
    const grad = ctx.createLinearGradient(0, y + 28, 0, y + 98);
    grad.addColorStop(0, '#72899e');
    grad.addColorStop(0.55, '#8fa6ba');
    grad.addColorStop(1, '#61778c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y + 28, 512, 70);

    // Subtle vertical mullions
    ctx.strokeStyle = '#8b95a0';
    ctx.lineWidth = 4;
    for (let x = 0; x <= 512; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, y + 28);
      ctx.lineTo(x, y + 98);
      ctx.stroke();
    }

    // Horizontal precast spandrel seam
    ctx.strokeStyle = '#a2acb6';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  return finalizeTexture(canvas, true, 2, 2, anisotropy);
}

export function createDialGaugeTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.44;

  ctx.fillStyle = '#f3f5f7';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  const topAngle = -Math.PI / 2;
  const maxAngleSpread = Math.PI * 0.72;
  const tolAngle = (0.005 / 0.025) * maxAngleSpread;

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 24, topAngle - tolAngle, topAngle + tolAngle);
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 24, topAngle + tolAngle, topAngle + maxAngleSpread * 0.68);
  ctx.stroke();

  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 24, topAngle + maxAngleSpread * 0.68, topAngle + maxAngleSpread);
  ctx.stroke();

  for (let i = -25; i <= 25; i++) {
    const frac = i / 25;
    const angle = topAngle + frac * maxAngleSpread;
    const isMajor = i % 5 === 0;
    const len = isMajor ? 22 : 11;
    const inner = r - len;
    ctx.strokeStyle = i > 5 ? '#991b1b' : '#0f172a';
    ctx.lineWidth = isMajor ? 3 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * (r - 2), cy + Math.sin(angle) * (r - 2));
    ctx.stroke();

    if ((isMajor && i % 10 === 0) || i === 5 || i === -5 || i === 18) {
      const labelR = r - 48;
      ctx.fillStyle = '#0f172a';
      ctx.font = '600 18px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      const label = i === 0 ? '0' : i > 0 ? `+${i}` : `${i}`;
      ctx.fillText(label, cx + Math.cos(angle) * labelR, cy + Math.sin(angle) * labelR);
    }
  }

  // Secondary revolution sub-dial ring
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy - 52, 28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.font = '600 12px monospace';
  ctx.fillText('0', cx, cy - 68);
  ctx.fillText('1', cx + 16, cy - 48);
  ctx.fillText('2', cx - 16, cy - 48);

  ctx.fillStyle = '#334155';
  ctx.font = '600 20px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('CAL-014 AUDIT', cx, cy + 56);
  ctx.fillStyle = '#64748b';
  ctx.font = '500 16px monospace';
  ctx.fillText('0.001 mm · ±0.005 LIMIT', cx, cy + 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export interface DynamicCanvasScreen {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
}

export function createBenchConsoleScreen(anisotropy = 8): DynamicCanvasScreen {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  drawBenchConsoleScreen(ctx, 0.002, false);
  texture.needsUpdate = true;
  return { canvas, ctx, texture };
}

export function drawBenchConsoleScreen(
  ctx: CanvasRenderingContext2D,
  driftMm: number,
  isWarning: boolean
) {
  const w = ctx.canvas.width;
  const h = ctx.canvas.height;

  ctx.fillStyle = '#f7f7f4';
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = '#dde1dc';
  ctx.lineWidth = 1;
  for (let x = 32; x < w; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  for (let y = 32; y < h; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }

  ctx.fillStyle = isWarning ? '#fbf2e6' : '#ffffff';
  ctx.fillRect(0, 0, w, 54);
  ctx.strokeStyle = isWarning ? '#e5cba4' : '#dde1dc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 54);
  ctx.lineTo(w, 54);
  ctx.stroke();

  ctx.fillStyle = isWarning ? '#a96c20' : '#515a55';
  ctx.font = '600 17px monospace';
  ctx.textAlign = 'left';
  ctx.fillText('BAY 02 REFERENCE ANALYZER · CAL-014', 22, 34);

  ctx.fillStyle = isWarning ? '#a96c20' : '#202521';
  ctx.font = '700 68px monospace';
  ctx.fillText(`+${driftMm.toFixed(3)} mm`, 22, 152);

  const barX = 24;
  const barY = 186;
  const barW = w - 48;
  ctx.fillStyle = '#dde1dc';
  ctx.fillRect(barX, barY, barW, 18);

  ctx.fillStyle = '#347253';
  ctx.fillRect(barX, barY, barW * 0.28, 18);

  const markerFrac = Math.min(1, driftMm / 0.022);
  ctx.fillStyle = isWarning ? '#a96c20' : '#315b72';
  ctx.fillRect(barX, barY, barW * markerFrac, 18);

  ctx.fillStyle = isWarning ? '#a96c20' : '#347253';
  ctx.font = '700 20px sans-serif';
  ctx.fillText(
    isWarning ? 'OUTSIDE TOLERANCE · LOCKOUT REQUIRED' : 'NOMINAL ENVELOPE · LIMIT ±0.005 mm',
    22,
    254
  );

  ctx.fillStyle = '#737d76';
  ctx.font = '500 15px monospace';
  ctx.fillText('MASTER RING REF: 35.000 mm · S/N 8492014', 22, 290);
}

export function createMicrometerPodScreen(anisotropy = 8): DynamicCanvasScreen {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = anisotropy;
  drawMicrometerPodScreen(ctx, 35.002, false);
  texture.needsUpdate = true;
  return { canvas, ctx, texture };
}

export function drawMicrometerPodScreen(
  ctx: CanvasRenderingContext2D,
  readingMm: number,
  isWarning: boolean
) {
  const w = 512;
  const h = 256;

  // Backlit industrial LCD background
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (isWarning) {
    bg.addColorStop(0, '#fcf4e8');
    bg.addColorStop(1, '#f5e6cf');
  } else {
    bg.addColorStop(0, '#eef3ef');
    bg.addColorStop(1, '#dfe7e2');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Subtle LCD matrix micro-lines
  ctx.fillStyle = 'rgba(32, 37, 33, 0.025)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }

  // Inner LCD recessed border
  ctx.strokeStyle = isWarning ? 'rgba(169, 108, 32, 0.45)' : 'rgba(49, 91, 114, 0.35)';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, w - 16, h - 16);

  // Top status bar
  ctx.fillStyle = isWarning ? '#a96c20' : '#315b72';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(isWarning ? 'ABS · OUT OF TOL' : 'ABS · ZERO/SET', 26, 46);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#515a55';
  ctx.font = '600 20px monospace';
  ctx.fillText('RES 0.001', w - 26, 46);

  // Hairline divider
  ctx.fillStyle = 'rgba(32, 37, 33, 0.12)';
  ctx.fillRect(26, 62, w - 52, 2);

  // Primary digital readout
  ctx.textAlign = 'left';
  ctx.fillStyle = isWarning ? '#8e4d0c' : '#161b18';
  ctx.font = '700 94px monospace';
  ctx.fillText(readingMm.toFixed(3), 26, 174);

  ctx.fillStyle = '#515a55';
  ctx.font = '600 34px monospace';
  ctx.fillText('mm', 416, 174);

  // Bottom bar
  ctx.fillStyle = '#515a55';
  ctx.font = '600 18px monospace';
  ctx.fillText('CAL-014 · 25-50mm', 26, 224);
  ctx.textAlign = 'right';
  ctx.fillStyle = isWarning ? '#b83c35' : '#347253';
  ctx.fillText(isWarning ? 'BIAS +0.018' : 'TOL ±0.005', w - 26, 224);
}

export function createComparatorScreenTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, 24, c, c, 245);
  grad.addColorStop(0, '#ecfdf5');
  grad.addColorStop(0.7, '#d1fae5');
  grad.addColorStop(1, '#6ee7b7');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.beginPath();
  ctx.arc(c + 12, c - 8, 125, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d1fae5';
  ctx.beginPath();
  ctx.arc(c + 12, c - 8, 66, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.65)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, c);
  ctx.lineTo(size, c);
  ctx.moveTo(c, 0);
  ctx.lineTo(c, size);
  ctx.stroke();

  for (let i = 40; i < size; i += 40) {
    ctx.beginPath();
    ctx.moveTo(i, c - 8);
    ctx.lineTo(i, c + 8);
    ctx.moveTo(c - 8, i);
    ctx.lineTo(c + 8, i);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createCleanroomEnvDisplayTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 512, 256);
  ctx.strokeStyle = '#dde1dc';
  ctx.lineWidth = 4;
  ctx.strokeRect(8, 8, 496, 240);

  ctx.fillStyle = '#515a55';
  ctx.font = '600 18px monospace';
  ctx.fillText('ISO-17025 CLEANROOM ENVELOPE', 30, 48);

  ctx.fillStyle = '#202521';
  ctx.font = '700 54px monospace';
  ctx.fillText('20.00 °C', 30, 128);
  ctx.fillStyle = '#315b72';
  ctx.font = '700 44px monospace';
  ctx.fillText('45.2% RH', 284, 128);

  ctx.fillStyle = '#347253';
  ctx.font = '600 20px monospace';
  ctx.fillText('POSITIVE PRESSURE +15.0 Pa · BAY 01–04', 30, 198);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWorkstationScreenTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1152;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2, 2);

  ctx.fillStyle = '#f7f7f4';
  ctx.fillRect(0, 0, 1024, 576);

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1024, 52);
  ctx.strokeStyle = '#dde1dc';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 52);
  ctx.lineTo(1024, 52);
  ctx.stroke();

  ctx.fillStyle = '#202521';
  ctx.font = '700 18px sans-serif';
  ctx.fillText('RETRACE', 28, 33);
  ctx.fillStyle = '#515a55';
  ctx.font = '500 13px monospace';
  ctx.fillText('INV-044 · CAL-014 IMPACT INVESTIGATION', 142, 32);

  const kpis = [
    ['INSTRUMENT', 'CAL-014', '#a96c20'],
    ['AS-FOUND DRIFT', '+0.018 mm', '#a96c20'],
    ['LAST CALIBRATED', '03 DEC 2026', '#202521'],
    ['LINKED RECORDS', '27 TOTAL', '#315b72'],
  ];
  kpis.forEach(([label, val, color], idx) => {
    const x = 28 + idx * 244;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, 72, 228, 78);
    ctx.strokeStyle = '#dde1dc';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, 72, 228, 78);

    ctx.fillStyle = '#737d76';
    ctx.font = '500 11px monospace';
    ctx.fillText(label, x + 16, 98);
    ctx.fillStyle = color;
    ctx.font = '600 22px monospace';
    ctx.fillText(val, x + 16, 132);
  });

  ctx.fillStyle = '#f0f1ed';
  ctx.fillRect(28, 170, 620, 376);
  ctx.strokeStyle = '#dde1dc';
  ctx.strokeRect(28, 170, 620, 376);

  const nodes: [string, string, number, number, string][] = [
    ['WO-4812', 'Cleared', 70, 225, '#347253'],
    ['WO-4839', 'Quarantined', 70, 335, '#b83c35'],
    ['WO-4874', 'Pending', 70, 445, '#a96c20'],
    ['CAL-014', '+0.018 mm', 280, 335, '#a96c20'],
    ['LOT-209A', '12 Sleeves', 280, 215, '#b83c35'],
    ['TR-9942', '42.004 mm', 495, 245, '#a96c20'],
    ['INV-044', 'MRB Review', 495, 395, '#315b72'],
  ];

  ctx.strokeStyle = '#9aa8b2';
  ctx.lineWidth = 2;
  const edges = [
    [0, 3],
    [1, 3],
    [2, 3],
    [1, 4],
    [3, 4],
    [3, 5],
    [3, 6],
    [5, 6],
  ];
  for (const [a, b] of edges) {
    ctx.beginPath();
    ctx.moveTo(nodes[a][2] + 62, nodes[a][3] + 24);
    ctx.lineTo(nodes[b][2] + 62, nodes[b][3] + 24);
    ctx.stroke();
  }

  for (const [code, sub, nx, ny, col] of nodes) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(nx, ny, 124, 52);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.strokeRect(nx, ny, 124, 52);
    ctx.fillStyle = '#202521';
    ctx.font = '600 13px monospace';
    ctx.fillText(code, nx + 12, ny + 22);
    ctx.fillStyle = col;
    ctx.font = '500 11px sans-serif';
    ctx.fillText(sub, nx + 12, ny + 40);
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(668, 170, 328, 376);
  ctx.strokeStyle = '#dde1dc';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(668, 170, 328, 376);

  ctx.fillStyle = '#315b72';
  ctx.font = '600 12px monospace';
  ctx.fillText('EVIDENCE INSPECTOR · INV-044', 690, 204);
  ctx.fillStyle = '#202521';
  ctx.font = '600 20px sans-serif';
  ctx.fillText('CAL-014 · Bore Instrument', 690, 236);

  const lines = [
    ['Exposure Window', '14 Oct 2026 — 28 Nov 2026'],
    ['Affected Scope', '14 cleared · 13 open hold'],
    ['Jira Tracking', 'QA-1408 · MFG-2914 · MFG-2967'],
    ['Human Review', 'MRB review open · M. Lindqvist'],
  ];
  lines.forEach(([k, v], i) => {
    const y = 278 + i * 56;
    ctx.fillStyle = '#737d76';
    ctx.font = '500 11px monospace';
    ctx.fillText(k.toUpperCase(), 690, y);
    ctx.fillStyle = '#202521';
    ctx.font = '500 14px sans-serif';
    ctx.fillText(v, 690, y + 20);
  });

  ctx.fillStyle = '#315b72';
  ctx.fillRect(690, 492, 284, 34);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 13px sans-serif';
  ctx.fillText('ENTER LIVE WORKSTATION', 746, 514);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createWoodGrainTextures(
  anisotropy = 8,
  variant: 'walnut' | 'oak' = 'walnut'
): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(variant === 'walnut' ? 5119 : 6203);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  const baseColor = variant === 'walnut' ? '#583b28' : '#c9ae8b';
  const darkStreak = variant === 'walnut' ? '36, 22, 14' : '162, 134, 102';
  const lightStreak = variant === 'walnut' ? '110, 74, 48' : '214, 192, 162';

  cCtx.fillStyle = baseColor;
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = variant === 'walnut' ? 'rgb(112, 112, 112)' : 'rgb(156, 156, 156)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(132, 132, 132)';
  hCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const wave = Math.sin(y * 0.045) * 0.5 + Math.sin(y * 0.13) * 0.5;
    const isDark = wave > 0.15;
    const alpha = 0.08 + rand() * 0.14;
    cCtx.fillStyle = isDark ? `rgba(${darkStreak}, ${alpha})` : `rgba(${lightStreak}, ${alpha * 0.7})`;
    cCtx.fillRect(0, y, size, 1);

    const rShade = isDark ? 132 : 96;
    rCtx.fillStyle = `rgba(${rShade}, ${rShade}, ${rShade}, 0.28)`;
    rCtx.fillRect(0, y, size, 1);

    const hShade = isDark ? 108 : 148;
    hCtx.fillStyle = `rgba(${hShade}, ${hShade}, ${hShade}, 0.28)`;
    hCtx.fillRect(0, y, size, 1);
  }

  for (let i = 0; i < 1800; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 14 + rand() * 52;
    cCtx.fillStyle = `rgba(${darkStreak}, 0.22)`;
    cCtx.fillRect(x, y, len, 1.2);
    hCtx.fillStyle = 'rgba(66, 66, 66, 0.42)';
    hCtx.fillRect(x, y, len, 1.2);
  }

  return {
    map: finalizeTexture(colorCanvas, true, 2, 1, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 2, 1, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 1.8, 2, 1, anisotropy),
  };
}

export function createFabricWeaveTextures(anisotropy = 8): {
  roughnessMap: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
} {
  const size = 256;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  rCtx.fillStyle = 'rgb(198, 198, 198)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(110, 110, 110)';
  hCtx.fillRect(0, 0, size, size);

  const pitch = 8;
  for (let y = 0; y < size; y += pitch) {
    for (let x = 0; x < size; x += pitch) {
      const parity = ((x + y) / pitch) % 2 === 0;
      hCtx.fillStyle = parity ? 'rgb(174, 174, 174)' : 'rgb(88, 88, 88)';
      hCtx.fillRect(x + 1, y + 1, pitch - 2, pitch - 2);
      rCtx.fillStyle = parity ? 'rgb(174, 174, 174)' : 'rgb(218, 218, 218)';
      rCtx.fillRect(x + 1, y + 1, pitch - 2, pitch - 2);
    }
  }

  return {
    roughnessMap: finalizeTexture(roughCanvas, false, 10, 10, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 1.9, 10, 10, anisotropy),
  };
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  const grad = ctx.createRadialGradient(c, c, size * 0.04, c, c, size * 0.48);
  grad.addColorStop(0, 'rgba(32, 37, 33, 0.44)');
  grad.addColorStop(0.45, 'rgba(32, 37, 33, 0.24)');
  grad.addColorStop(0.78, 'rgba(32, 37, 33, 0.08)');
  grad.addColorStop(1, 'rgba(32, 37, 33, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createMasterRingFaceTexture(anisotropy = 8): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const c = size / 2;

  ctx.fillStyle = '#c8a354';
  ctx.fillRect(0, 0, size, size);

  for (let r = 110; r < 248; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,244,210,0.14)' : 'rgba(65,45,15,0.12)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = '#291f0e';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('35.000 mm', c, c - 175);
  ctx.font = '600 16px monospace';
  ctx.fillText('GRADE 0 · ISO-3611', c, c + 190);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createPaperWorkOrderTexture(
  woCode: string,
  title: string,
  detail: string,
  statusLabel: string,
  accentHex: string,
  anisotropy = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 340;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 340);

  ctx.fillStyle = '#202521';
  ctx.fillRect(0, 0, 256, 44);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 18px monospace';
  ctx.fillText(woCode, 16, 28);

  ctx.fillStyle = accentHex;
  ctx.fillRect(16, 58, 224, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 13px monospace';
  ctx.fillText(statusLabel, 24, 77);

  ctx.fillStyle = '#202521';
  ctx.font = '700 15px sans-serif';
  ctx.fillText(title, 16, 114);

  ctx.fillStyle = '#515a55';
  ctx.font = '500 12px monospace';
  ctx.fillText(detail, 16, 138);

  ctx.strokeStyle = '#dde1dc';
  ctx.lineWidth = 1.5;
  for (let y = 166; y <= 290; y += 24) {
    ctx.beginPath();
    ctx.moveTo(16, y);
    ctx.lineTo(240, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#202521';
  for (let x = 18; x < 170; x += 5) {
    const bw = x % 3 === 0 ? 3 : 1.5;
    ctx.fillRect(x, 302, bw, 22);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createSignagePylonTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f7f7f4';
  ctx.fillRect(0, 0, 512, 1024);

  ctx.strokeStyle = '#dde1dc';
  ctx.lineWidth = 2;
  for (let y = 0; y < 1024; y += 256) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  ctx.fillStyle = '#315b72';
  ctx.fillRect(48, 96, 56, 8);

  ctx.fillStyle = '#202521';
  ctx.font = '700 44px sans-serif';
  ctx.fillText('RETRACE', 48, 170);

  ctx.fillStyle = '#515a55';
  ctx.font = '600 22px monospace';
  ctx.fillText('METROLOGY FACILITY 04', 48, 214);
  ctx.fillText('ISO/IEC 17025 CALIBRATION', 48, 250);

  ctx.fillStyle = '#315b72';
  ctx.font = '500 20px monospace';
  ctx.fillText('BAY 01 · CMM COORDINATE', 48, 356);
  ctx.fillText('BAY 02 · MASTER BENCH', 48, 396);
  ctx.fillText('BAY 03 · TRACE STAGING', 48, 436);
  ctx.fillText('BAY 04 · MRB ARCHIVE', 48, 476);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Aerospace powder-coated satin enamel PBR set (micro orange-peel & subtle panel joints).
 */
export function createPaintedEnamelTextures(
  baseHex = '#cfd6df',
  anisotropy = 8
): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(2891);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(88, 88, 88)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(134, 134, 134)';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 6200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 1 + rand() * 2.2;
    const shade = Math.floor(195 + rand() * 30);
    cCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 8}, 0.14)`;
    cCtx.fillRect(x, y, r, r);

    const hv = Math.floor(118 + rand() * 32);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.3)`;
    hCtx.fillRect(x, y, r, r);
  }

  // Subtle inspection housing panel seam + ventilation louver lines
  cCtx.strokeStyle = 'rgba(30, 41, 59, 0.35)';
  cCtx.lineWidth = 2;
  hCtx.strokeStyle = 'rgb(52, 52, 52)';
  hCtx.lineWidth = 3;
  for (const pos of [128, 384]) {
    cCtx.beginPath();
    cCtx.moveTo(0, pos);
    cCtx.lineTo(size, pos);
    cCtx.stroke();
    hCtx.beginPath();
    hCtx.moveTo(0, pos);
    hCtx.lineTo(size, pos);
    hCtx.stroke();
  }

  return {
    map: finalizeTexture(colorCanvas, true, 1, 1, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 1, 1, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 1.35, 1, 1, anisotropy),
  };
}

/**
 * Molded elastomer / pleated rubber texture set for CMM bellows, drag chains, and caster treads.
 */
export function createRubberTextures(anisotropy = 8): PbrTextureSet {
  const size = 256;
  const rand = createSeededRandom(6771);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#181c22';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(198, 198, 198)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(128, 128, 128)';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4200; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(18 + rand() * 22);
    cCtx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.55)`;
    cCtx.fillRect(x, y, 1.5, 1.5);
    const hv = Math.floor(105 + rand() * 48);
    hCtx.fillStyle = `rgba(${hv}, ${hv}, ${hv}, 0.45)`;
    hCtx.fillRect(x, y, 1.5, 1.5);
  }

  return {
    map: finalizeTexture(colorCanvas, true, 3, 3, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 3, 3, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 1.75, 3, 3, anisotropy),
  };
}

/**
 * Speckled anti-static ESD nitrile floor mat with diamond safety pattern & beveled amber border.
 */
export function createEsdMatTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(7331);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#4a525d';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(188, 188, 188)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(118, 118, 118)';
  hCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 5000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(82 + rand() * 26);
    cCtx.fillStyle = `rgba(${v}, ${v + 4}, ${v + 8}, 0.45)`;
    cCtx.fillRect(x, y, 2, 2);
  }

  // Raised anti-slip diamond ribs
  hCtx.strokeStyle = 'rgb(205, 205, 205)';
  hCtx.lineWidth = 3;
  cCtx.strokeStyle = 'rgba(98, 108, 118, 0.4)';
  cCtx.lineWidth = 2;
  for (let y = 0; y < size; y += 24) {
    for (let x = 0; x < size; x += 24) {
      hCtx.strokeRect(x + 4, y + 4, 14, 14);
      cCtx.strokeRect(x + 4, y + 4, 14, 14);
    }
  }

  // Restrained steel-blue ESD perimeter border
  cCtx.strokeStyle = '#315b72';
  cCtx.lineWidth = 14;
  cCtx.strokeRect(10, 10, size - 20, size - 20);

  return {
    map: finalizeTexture(colorCanvas, true, 1, 1, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 1, 1, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.2, 1, 1, anisotropy),
  };
}

/**
 * Breathable technical woven mesh fabric (color + roughness + normal) for ergonomic chairs & desk mats.
 */
export function createWovenMeshTextures(
  baseHex = '#1a2029',
  accentHex = '#2a3342',
  anisotropy = 8
): PbrTextureSet {
  const size = 256;
  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(204, 204, 204)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(96, 96, 96)';
  hCtx.fillRect(0, 0, size, size);

  const pitch = 8;
  for (let y = 0; y < size; y += pitch) {
    for (let x = 0; x < size; x += pitch) {
      const parity = ((x + y) / pitch) % 2 === 0;
      cCtx.fillStyle = parity ? accentHex : baseHex;
      cCtx.fillRect(x + 1, y + 1, pitch - 2, pitch - 2);
      hCtx.fillStyle = parity ? 'rgb(184, 184, 184)' : 'rgb(88, 88, 88)';
      hCtx.fillRect(x + 1, y + 1, pitch - 2, pitch - 2);
      rCtx.fillStyle = parity ? 'rgb(172, 172, 172)' : 'rgb(218, 218, 218)';
      rCtx.fillRect(x + 1, y + 1, pitch - 2, pitch - 2);
    }
  }

  return {
    map: finalizeTexture(colorCanvas, true, 12, 12, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 12, 12, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.2, 12, 12, anisotropy),
  };
}

/**
 * Cleanroom Isopropyl Alcohol 99.8% lab solvent bottle wrap texture.
 */
export function createBottleLabelTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#dde3ea';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(32, 32, 448, 192);
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 448, 192);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(32, 32, 448, 42);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 20px monospace';
  ctx.fillText('ISOPROPANOL 99.8% · CLEANROOM', 48, 60);

  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(48, 92, 54, 54);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 28px sans-serif';
  ctx.fillText('!', 70, 129);

  ctx.fillStyle = '#1e293b';
  ctx.font = '600 18px sans-serif';
  ctx.fillText('OPTICAL & MICROMETER ANVIL SOLVENT', 120, 114);
  ctx.fillStyle = '#475569';
  ctx.font = '500 15px monospace';
  ctx.fillText('LOT IPA-8841 · ISO CLASS 5 FILTERED', 120, 144);
  ctx.fillText('BAY 02 METROLOGY USE ONLY', 48, 194);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Brushed ribbed aluminum instrument flight case texture with CAL-014 stencil.
 */
export function createFlightCaseTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(5502);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#9aa5b4';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(88, 88, 88)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(128, 128, 128)';
  hCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 16) {
    cCtx.fillStyle = y % 32 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(15,23,42,0.14)';
    cCtx.fillRect(0, y, size, 6);
    hCtx.fillStyle = y % 32 === 0 ? 'rgb(195, 195, 195)' : 'rgb(75, 75, 75)';
    hCtx.fillRect(0, y, size, 6);
  }

  for (let x = 0; x < size; x++) {
    const shade = Math.floor(140 + rand() * 30);
    rCtx.fillStyle = `rgba(${shade}, ${shade}, ${shade}, 0.16)`;
    rCtx.fillRect(x, 0, 1, size);
  }

  cCtx.fillStyle = '#0f172a';
  cCtx.font = '700 28px monospace';
  cCtx.fillText('CAL-014 MASTER KIT', 42, 260);
  cCtx.fillStyle = '#b45309';
  cCtx.fillRect(42, 276, 160, 8);

  return {
    map: finalizeTexture(colorCanvas, true, 1, 1, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 1, 1, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 1.9, 1, 1, anisotropy),
  };
}

/**
 * Industrial quarantine hazard chevron bar for Bay 03 Station 2.
 */
export function createHazardPlaqueTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#a96c20';
  ctx.fillRect(0, 0, 512, 128);

  ctx.fillStyle = '#202521';
  for (let x = -128; x < 640; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 128);
    ctx.lineTo(x + 32, 128);
    ctx.lineTo(x + 96, 0);
    ctx.lineTo(x + 64, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.fillStyle = '#ffffff';
  ctx.fillRect(96, 26, 320, 76);
  ctx.strokeStyle = '#b83c35';
  ctx.lineWidth = 4;
  ctx.strokeRect(96, 26, 320, 76);
  ctx.fillStyle = '#b83c35';
  ctx.font = '700 22px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('QUARANTINE HOLD · QA-1408', 256, 72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Perforated industrial workstation tower front bezel texture.
 */
export function createPcTowerFrontTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#1a2029';
  ctx.fillRect(0, 0, 256, 512);

  // Perforated cooling mesh grille across lower 2/3
  ctx.fillStyle = '#0d1117';
  for (let y = 160; y < 480; y += 10) {
    for (let x = 24; x < 232; x += 10) {
      ctx.beginPath();
      ctx.arc(x, y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Front I/O panel & power button
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(20, 24, 216, 110);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 14px monospace';
  ctx.fillText('MRB-NODE-04 · CAD/QA', 34, 58);
  ctx.fillStyle = '#334155';
  ctx.fillRect(34, 82, 42, 12);
  ctx.fillRect(88, 82, 42, 12);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Precision T-slotted machined steel platen texture for CMM-03 worktable.
 */
export function createMachinedPlatenTextures(anisotropy = 8): PbrTextureSet {
  const size = 512;
  const rand = createSeededRandom(9411);

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const cCtx = colorCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;

  const heightCanvas = document.createElement('canvas');
  heightCanvas.width = size;
  heightCanvas.height = size;
  const hCtx = heightCanvas.getContext('2d')!;

  cCtx.fillStyle = '#8b959e';
  cCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = 'rgb(76, 76, 76)';
  rCtx.fillRect(0, 0, size, size);
  hCtx.fillStyle = 'rgb(185, 185, 185)';
  hCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 2) {
    const shade = Math.floor(134 + rand() * 14);
    cCtx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 8}, 0.22)`;
    cCtx.fillRect(0, y, size, 1);
    const rv = Math.floor(64 + rand() * 26);
    rCtx.fillStyle = `rgba(${rv}, ${rv}, ${rv}, 0.28)`;
    rCtx.fillRect(0, y, size, 1);
  }

  for (let y = 32; y < size; y += 64) {
    cCtx.fillStyle = '#2c333b';
    cCtx.fillRect(0, y - 5, size, 10);
    cCtx.fillStyle = '#b4bdc6';
    cCtx.fillRect(0, y - 7, size, 2);
    cCtx.fillRect(0, y + 5, size, 2);

    rCtx.fillStyle = 'rgb(190, 190, 190)';
    rCtx.fillRect(0, y - 5, size, 10);

    hCtx.fillStyle = 'rgb(30, 30, 30)';
    hCtx.fillRect(0, y - 5, size, 10);
  }

  return {
    map: finalizeTexture(colorCanvas, true, 1, 2, anisotropy),
    roughnessMap: finalizeTexture(roughCanvas, false, 1, 2, anisotropy),
    normalMap: heightCanvasToNormalMap(heightCanvas, 2.4, 1, 2, anisotropy),
  };
}

/**
 * Laser-etched metal specification plaque texture for precision instruments.
 */
export function createInstrumentSpecPlateTexture(
  code: string,
  title: string,
  spec: string,
  anisotropy = 8
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 512, 192);
  grad.addColorStop(0, '#232930');
  grad.addColorStop(0.5, '#2d353e');
  grad.addColorStop(1, '#1d2228');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 192);

  ctx.strokeStyle = '#9aa6b2';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 492, 172);

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 38px monospace';
  ctx.fillText(code, 28, 62);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 22px sans-serif';
  ctx.fillText(title, 28, 104);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '500 20px monospace';
  ctx.fillText(spec, 28, 148);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Side-mounted CMM-03 operator HMI display texture.
 */
export function createCmmHmiScreenTexture(anisotropy = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 384;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#11161c';
  ctx.fillRect(0, 0, 512, 384);

  ctx.fillStyle = '#19222b';
  ctx.fillRect(16, 16, 480, 54);
  ctx.fillStyle = '#6fb0cf';
  ctx.font = '700 22px monospace';
  ctx.fillText('CMM-03 · BRIDGE CONTROLLER', 30, 50);

  const axes = [
    ['X', '+142.840 mm'],
    ['Y', '+088.115 mm'],
    ['Z', '-044.205 mm'],
  ];
  axes.forEach(([axis, val], idx) => {
    const y = 94 + idx * 64;
    ctx.fillStyle = '#182028';
    ctx.fillRect(16, y, 480, 52);
    ctx.strokeStyle = '#293744';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, y, 480, 52);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 26px monospace';
    ctx.fillText(axis, 34, y + 35);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(val, 92, y + 35);
  });

  ctx.fillStyle = '#152920';
  ctx.fillRect(16, 304, 480, 56);
  ctx.fillStyle = '#52b788';
  ctx.font = '700 20px monospace';
  ctx.fillText('● PROBE LOCKED · LOGGING 48,120', 32, 339);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

