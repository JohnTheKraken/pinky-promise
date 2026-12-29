import * as THREE from 'three';

export interface MaterialTextureSet {
  map: THREE.CanvasTexture;
  bumpMap?: THREE.CanvasTexture;
  roughnessMap?: THREE.CanvasTexture;
}

export interface TextureLibrary {
  asphalt: MaterialTextureSet;
  stone: MaterialTextureSet;
  brick: MaterialTextureSet;
  wood: MaterialTextureSet;
  pinkyFur: MaterialTextureSet;
  velvet: MaterialTextureSet;
  lace: MaterialTextureSet;
  promisePalBanner: THREE.CanvasTexture;
  promisePalTag: THREE.CanvasTexture;
  toyShopSign: THREE.CanvasTexture;
  chapelSign: THREE.CanvasTexture;
  clinicSign: THREE.CanvasTexture;
  cottageSign: THREE.CanvasTexture;
  stainedGlass: THREE.CanvasTexture;
}

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 8;
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/** Deterministic PRNG so procedural textures look identical across loads. */
function seededRandom(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createAsphaltTextures(): MaterialTextureSet {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);
  const rand = seededRandom(101);

  ctx.fillStyle = '#181a20';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#c8c8c8';
  rCtx.fillRect(0, 0, size, size);

  // Fine asphalt aggregate grain
  for (let i = 0; i < 16000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const v = Math.floor(18 + rand() * 32);
    ctx.fillStyle = `rgb(${v},${v + 2},${v + 6})`;
    ctx.fillRect(x, y, 2, 2);

    const bv = Math.floor(90 + rand() * 80);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Wet rain puddles (dark reflective patches -> low roughness)
  for (let i = 0; i < 9; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const rx = 36 + rand() * 78;
    const ry = 26 + rand() * 62;

    const gradC = ctx.createRadialGradient(px, py, 6, px, py, rx);
    gradC.addColorStop(0, 'rgba(8, 12, 18, 0.7)');
    gradC.addColorStop(1, 'rgba(8, 12, 18, 0)');
    ctx.fillStyle = gradC;
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();

    const gradR = rCtx.createRadialGradient(px, py, 8, px, py, rx);
    gradR.addColorStop(0, 'rgba(28, 28, 28, 0.95)');
    gradR.addColorStop(0.65, 'rgba(65, 65, 65, 0.65)');
    gradR.addColorStop(1, 'rgba(200, 200, 200, 0)');
    rCtx.fillStyle = gradR;
    rCtx.beginPath();
    rCtx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
    rCtx.fill();
  }

  // Subtle asphalt cracks
  ctx.strokeStyle = 'rgba(5, 6, 8, 0.85)';
  bCtx.strokeStyle = 'rgba(20, 20, 20, 0.9)';
  for (let c = 0; c < 6; c++) {
    let cx = rand() * size;
    let cy = rand() * size;
    ctx.lineWidth = 1.6;
    bCtx.lineWidth = 2.2;
    ctx.beginPath();
    bCtx.beginPath();
    ctx.moveTo(cx, cy);
    bCtx.moveTo(cx, cy);
    for (let s = 0; s < 14; s++) {
      cx += (rand() - 0.5) * 34;
      cy += (rand() - 0.5) * 34;
      ctx.lineTo(cx, cy);
      bCtx.lineTo(cx, cy);
    }
    ctx.stroke();
    bCtx.stroke();
  }

  return {
    map: finalizeTexture(cColor, 12, 12, true),
    bumpMap: finalizeTexture(cBump, 12, 12, false),
    roughnessMap: finalizeTexture(cRough, 12, 12, false),
  };
}

function createStoneTextures(): MaterialTextureSet {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const [cRough, rCtx] = makeCanvas(size, size);
  const rand = seededRandom(202);

  // Dark damp mortar
  ctx.fillStyle = '#181412';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#1c1c1c';
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = '#e5e5e5';
  rCtx.fillRect(0, 0, size, size);

  const rows = 8;
  const rowH = size / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = size / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset + 3;
      const by = r * rowH + 3;
      const bw = colW - 6;
      const bh = rowH - 6;
      const tone = 44 + Math.floor(rand() * 34);
      const warm = Math.floor(rand() * 14);
      const moss = rand() > 0.72;

      ctx.fillStyle = moss
        ? `rgb(${tone - 4}, ${tone + 6}, ${tone - 6})`
        : `rgb(${tone + warm}, ${tone + warm - 3}, ${tone - 4})`;
      ctx.fillRect(bx, by, bw, bh);

      const bv = 145 + Math.floor(rand() * 70);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(bx + 2, by + 2, bw - 4, bh - 4);

      const rv = 135 + Math.floor(rand() * 75);
      rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rCtx.fillRect(bx, by, bw, bh);

      // Stone surface pitting & weathering
      for (let p = 0; p < 45; p++) {
        const px = bx + rand() * bw;
        const py = by + rand() * bh;
        const d = rand() > 0.5 ? 'rgba(255,245,230,0.06)' : 'rgba(0,0,0,0.16)';
        ctx.fillStyle = d;
        ctx.fillRect(px, py, 3 + rand() * 5, 2 + rand() * 4);
      }
    }
  }

  // Damp grime streaks
  for (let i = 0; i < 18; i++) {
    const x = rand() * size;
    const grad = ctx.createLinearGradient(x, 0, x, size);
    grad.addColorStop(0, 'rgba(12, 10, 8, 0.35)');
    grad.addColorStop(0.5, 'rgba(15, 22, 12, 0.14)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, 0, 8 + rand() * 16, size);
  }

  return {
    map: finalizeTexture(cColor, 3, 2, true),
    bumpMap: finalizeTexture(cBump, 3, 2, false),
    roughnessMap: finalizeTexture(cRough, 3, 2, false),
  };
}

function createBrickTextures(): MaterialTextureSet {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const rand = seededRandom(303);

  ctx.fillStyle = '#201a18';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#222222';
  bCtx.fillRect(0, 0, size, size);

  const rows = 14;
  const cols = 7;
  const rh = size / rows;
  const cw = size / cols;

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * cw + off + 2;
      const y = r * rh + 2;
      const w = cw - 4;
      const h = rh - 4;
      const red = 62 + Math.floor(rand() * 34);
      const grn = 34 + Math.floor(rand() * 18);
      const blu = 30 + Math.floor(rand() * 14);
      ctx.fillStyle = `rgb(${red},${grn},${blu})`;
      ctx.fillRect(x, y, w, h);

      const bv = 150 + Math.floor(rand() * 65);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 1, y + 1, w - 2, h - 2);
    }
  }

  return {
    map: finalizeTexture(cColor, 3, 2, true),
    bumpMap: finalizeTexture(cBump, 3, 2, false),
  };
}

function createWoodTextures(): MaterialTextureSet {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const rand = seededRandom(404);

  ctx.fillStyle = '#332318';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#7c7c7c';
  bCtx.fillRect(0, 0, size, size);

  const planks = 8;
  const pw = size / planks;
  for (let i = 0; i < planks; i++) {
    const x = i * pw;
    const tone = 42 + Math.floor(rand() * 24);
    ctx.fillStyle = `rgb(${tone + 14}, ${tone}, ${tone - 12})`;
    ctx.fillRect(x + 2, 0, pw - 4, size);

    // Grain fibers
    for (let g = 0; g < 60; g++) {
      const gx = x + 3 + rand() * (pw - 6);
      ctx.strokeStyle = rand() > 0.5 ? 'rgba(18, 10, 6, 0.28)' : 'rgba(110, 82, 54, 0.14)';
      ctx.lineWidth = 1 + rand() * 1.5;
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.bezierCurveTo(
        gx + (rand() - 0.5) * 6,
        size * 0.33,
        gx + (rand() - 0.5) * 6,
        size * 0.66,
        gx,
        size
      );
      ctx.stroke();

      bCtx.strokeStyle = rand() > 0.5 ? 'rgba(40,40,40,0.4)' : 'rgba(210,210,210,0.28)';
      bCtx.beginPath();
      bCtx.moveTo(gx, 0);
      bCtx.lineTo(gx, size);
      bCtx.stroke();
    }

    // Plank seam
    ctx.fillStyle = '#120b07';
    ctx.fillRect(x, 0, 2, size);
    bCtx.fillStyle = '#101010';
    bCtx.fillRect(x, 0, 3, size);
  }

  return {
    map: finalizeTexture(cColor, 2, 2, true),
    bumpMap: finalizeTexture(cBump, 2, 2, false),
  };
}

/**
 * Cotton-candy pastel pink, baby-blue, and lavender-white plush fur texture
 * matching pinky.png's unmistakable mottled demonic-toy aesthetic.
 */
function createPinkyFurTextures(): MaterialTextureSet {
  const size = 512;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const rand = seededRandom(505);

  // Base lavender-pink plush
  ctx.fillStyle = '#d7b5d8';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#707070';
  bCtx.fillRect(0, 0, size, size);

  // Soft cotton-candy pastel clouds (pink, sky blue, lilac, faint grimy tint)
  const palette = [
    'rgba(235, 168, 212, 0.55)',
    'rgba(162, 206, 232, 0.52)',
    'rgba(244, 224, 240, 0.5)',
    'rgba(196, 152, 214, 0.45)',
    'rgba(128, 98, 120, 0.22)',
  ];
  for (let i = 0; i < 42; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = 34 + rand() * 88;
    const grad = ctx.createRadialGradient(px, py, 4, px, py, r);
    const col = palette[Math.floor(rand() * palette.length)];
    grad.addColorStop(0, col);
    grad.addColorStop(1, 'rgba(215, 181, 216, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Dense plush hair strands for fur specular & bump
  for (let i = 0; i < 11000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const len = 5 + rand() * 11;
    const ang = Math.PI * 0.5 + (rand() - 0.5) * 0.65;
    const x2 = x + Math.cos(ang) * len;
    const y2 = y + Math.sin(ang) * len;

    ctx.strokeStyle =
      rand() > 0.55
        ? 'rgba(255, 244, 252, 0.32)'
        : rand() > 0.3
          ? 'rgba(214, 146, 198, 0.28)'
          : 'rgba(92, 62, 86, 0.24)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const bv = rand() > 0.5 ? 215 : 42;
    bCtx.strokeStyle = `rgba(${bv},${bv},${bv},0.55)`;
    bCtx.lineWidth = 1.1;
    bCtx.beginPath();
    bCtx.moveTo(x, y);
    bCtx.lineTo(x2, y2);
    bCtx.stroke();
  }

  return {
    map: finalizeTexture(cColor, 2, 2, true),
    bumpMap: finalizeTexture(cBump, 2, 2, false),
  };
}

function createVelvetTextures(): MaterialTextureSet {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);
  const rand = seededRandom(606);

  ctx.fillStyle = '#3b101d';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, size, size);

  for (let i = 0; i < 4000; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const r = 46 + Math.floor(rand() * 34);
    const g = 10 + Math.floor(rand() * 14);
    const b = 18 + Math.floor(rand() * 18);
    ctx.fillStyle = `rgb(${r},${g},${b})`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 100 + Math.floor(rand() * 70);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle tattered smudges & gold thread trim along bottom
  ctx.fillStyle = '#9c7838';
  ctx.fillRect(0, size - 14, size, 8);
  ctx.fillStyle = '#5c4119';
  ctx.fillRect(0, size - 6, size, 6);

  return {
    map: finalizeTexture(cColor, 1, 1, true),
    bumpMap: finalizeTexture(cBump, 1, 1, false),
  };
}

function createLaceTextures(): MaterialTextureSet {
  const size = 256;
  const [cColor, ctx] = makeCanvas(size, size);
  const [cBump, bCtx] = makeCanvas(size, size);

  ctx.fillStyle = '#cbbca1';
  ctx.fillRect(0, 0, size, size);
  bCtx.fillStyle = '#9a9a9a';
  bCtx.fillRect(0, 0, size, size);

  // Pleated grime folds
  for (let x = 0; x < size; x += 16) {
    ctx.fillStyle = 'rgba(54, 38, 26, 0.25)';
    ctx.fillRect(x, 0, 6, size);
    bCtx.fillStyle = '#404040';
    bCtx.fillRect(x, 0, 5, size);
  }

  return {
    map: finalizeTexture(cColor, 2, 1, true),
    bumpMap: finalizeTexture(cBump, 2, 1, false),
  };
}

function createBannerTexture(
  text: string,
  bgColor: string,
  textColor: string,
  borderColor: string,
  subtitle?: string
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 160);
  const rand = seededRandom(text.length * 97);

  ctx.fillStyle = bgColor;
  ctx.fillRect(0, 0, 512, 160);

  // Weathered stains
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = `rgba(24, 14, 10, ${0.04 + rand() * 0.12})`;
    ctx.beginPath();
    ctx.arc(rand() * 512, rand() * 160, 12 + rand() * 44, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 492, 140);

  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = subtitle ? 'bold 48px Georgia, serif' : 'bold 64px Georgia, serif';
  ctx.fillText(text, 256, subtitle ? 64 : 84);

  if (subtitle) {
    ctx.font = 'italic 24px Georgia, serif';
    ctx.fillStyle = borderColor;
    ctx.fillText(subtitle, 256, 118);
  }

  return finalizeTexture(canvas, 1, 1, true);
}

function createStainedGlassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 512);
  ctx.fillStyle = '#18101c';
  ctx.fillRect(0, 0, 256, 512);

  const colors = ['#7a1d32', '#9e5422', '#2d4c7a', '#63295c', '#c99338'];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 4; x++) {
      ctx.fillStyle = colors[(x * 3 + y * 5) % colors.length];
      ctx.fillRect(x * 64 + 4, y * 64 + 4, 56, 56);
    }
  }
  // Gothic rose center
  ctx.fillStyle = '#e0587c';
  ctx.beginPath();
  ctx.arc(128, 130, 58, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0d090e';
  ctx.lineWidth = 8;
  ctx.stroke();

  return finalizeTexture(canvas, 1, 1, true);
}

export function createTextureLibrary(): TextureLibrary {
  return {
    asphalt: createAsphaltTextures(),
    stone: createStoneTextures(),
    brick: createBrickTextures(),
    wood: createWoodTextures(),
    pinkyFur: createPinkyFurTextures(),
    velvet: createVelvetTextures(),
    lace: createLaceTextures(),
    promisePalBanner: createBannerTexture('PROMISE PAL', '#c4aa89', '#4a1219', '#6e282d'),
    promisePalTag: createBannerTexture('PROMISE PAL', '#d4c0a1', '#5a161d', '#8c3b3b', 'KEEP IT'),
    toyShopSign: createBannerTexture(
      "BARNABY'S TOYS",
      '#1e1218',
      '#ff70a8',
      '#e2a857',
      'CURIOS & PROMISES · EST. 1962'
    ),
    chapelSign: createBannerTexture(
      "ST. JUDE'S CHAPEL",
      '#18181f',
      '#d8cfb8',
      '#80755c',
      'SANCTUARY WARD'
    ),
    clinicSign: createBannerTexture(
      'HOLLOWBROOK CLINIC',
      '#0d1a24',
      '#7ee0ff',
      '#397d99',
      'ICU WING — MAYA'
    ),
    cottageSign: createBannerTexture(
      "HOLLOWAY'S BAKERY",
      '#241812',
      '#f2c583',
      '#996d3c',
      'CLOSED FOR NIGHT'
    ),
    stainedGlass: createStainedGlassTexture(),
  };
}
