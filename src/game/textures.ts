import * as THREE from 'three';
import { FieldRuntime } from '../types/game';

function seededNoise(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

export function createMeadowTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#487631';
  ctx.fillRect(0, 0, 512, 512);

  // Soft soil/meadow color mottling for natural non-uniform turf
  for (let i = 0; i < 210; i++) {
    const x = seededNoise(i, 11.4) * 512;
    const y = seededNoise(i, 23.7) * 512;
    const r = 18 + seededNoise(i, 5.2) * 38;
    const tint = seededNoise(i, 19.1);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(
      0,
      tint > 0.62
        ? 'rgba(118, 168, 56, 0.24)'
        : tint > 0.3
          ? 'rgba(46, 86, 30, 0.26)'
          : 'rgba(128, 108, 52, 0.16)',
    );
    g.addColorStop(1, 'rgba(72, 118, 49, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine grass blades & dry clover speckles
  for (let i = 0; i < 5200; i++) {
    const x = seededNoise(i, 1.3) * 512;
    const y = seededNoise(i, 7.9) * 512;
    const r = 1.2 + seededNoise(i, 3.1) * 3.4;
    const shade = seededNoise(i, 9.7);
    ctx.fillStyle =
      shade > 0.72
        ? 'rgba(138, 192, 68, 0.36)'
        : shade > 0.36
          ? 'rgba(44, 88, 30, 0.34)'
          : shade > 0.12
            ? 'rgba(148, 130, 62, 0.2)'
            : 'rgba(224, 212, 136, 0.14)';
    ctx.fillRect(x, y, r * 0.75, r * 1.5);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(280, 280);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRoadTexture(maxAniso: number, isDirt = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (isDirt) {
    // Rich natural compacted farm dirt road with soft grass/gravel borders & dual wheel ruts
    ctx.fillStyle = '#8d7352';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle feathered sandy verges
    const leftEdge = ctx.createLinearGradient(0, 0, 62, 0);
    leftEdge.addColorStop(0, '#6a7446');
    leftEdge.addColorStop(0.55, '#8c7651');
    leftEdge.addColorStop(1, 'rgba(141, 115, 82, 0)');
    ctx.fillStyle = leftEdge;
    ctx.fillRect(0, 0, 62, 512);

    const rightEdge = ctx.createLinearGradient(512, 0, 450, 0);
    rightEdge.addColorStop(0, '#6a7446');
    rightEdge.addColorStop(0.55, '#8c7651');
    rightEdge.addColorStop(1, 'rgba(141, 115, 82, 0)');
    ctx.fillStyle = rightEdge;
    ctx.fillRect(450, 0, 62, 512);

    // Dual tractor tire ruts
    for (const rx of [128, 344]) {
      const grad = ctx.createLinearGradient(rx - 36, 0, rx + 76, 0);
      grad.addColorStop(0, 'rgba(65, 48, 32, 0)');
      grad.addColorStop(0.35, 'rgba(62, 46, 30, 0.34)');
      grad.addColorStop(0.65, 'rgba(62, 46, 30, 0.32)');
      grad.addColorStop(1, 'rgba(65, 48, 32, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(rx - 36, 0, 112, 512);
    }
    // Slight lighter dusty center crown
    ctx.fillStyle = 'rgba(202, 178, 136, 0.16)';
    ctx.fillRect(216, 0, 80, 512);

    // Pebbles & organic soil speckles
    for (let i = 0; i < 4200; i++) {
      const x = seededNoise(i, 2.2) * 512;
      const y = seededNoise(i, 4.7) * 512;
      const s = 1.2 + seededNoise(i, 9.3) * 2.4;
      ctx.fillStyle =
        seededNoise(i, 6.1) > 0.52 ? 'rgba(235, 220, 190, 0.14)' : 'rgba(42, 30, 18, 0.2)';
      ctx.fillRect(x, y, s, s);
    }
  } else {
    // High-clarity dark crushed-basalt asphalt highway
    ctx.fillStyle = '#363c44';
    ctx.fillRect(0, 0, 512, 512);

    // Crisp compacted gravel shoulders
    ctx.fillStyle = '#6c706b';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);

    // Subtle darkened wheel-track polishing in both lanes
    for (const lx of [122, 190, 322, 390]) {
      const wGrad = ctx.createLinearGradient(lx - 20, 0, lx + 20, 0);
      wGrad.addColorStop(0, 'rgba(20, 24, 28, 0)');
      wGrad.addColorStop(0.5, 'rgba(18, 22, 26, 0.24)');
      wGrad.addColorStop(1, 'rgba(20, 24, 28, 0)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(lx - 20, 0, 40, 512);
    }

    // Fine mineral aggregate micro-texture (zero blotchy stretching)
    for (let i = 0; i < 7200; i++) {
      const x = seededNoise(i, 5.1) * 512;
      const y = seededNoise(i, 8.4) * 512;
      const lum = seededNoise(i, 1.9);
      ctx.fillStyle = lum > 0.54 ? 'rgba(255,255,255,0.065)' : 'rgba(0,0,0,0.18)';
      ctx.fillRect(x, y, 2, 2);
    }

    // Crisp reflective white edge lines
    ctx.fillStyle = '#e8edf2';
    ctx.fillRect(32, 0, 10, 512);
    ctx.fillRect(470, 0, 10, 512);

    // Clean dashed center divider (double-dash cadence per tile)
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(250, 28, 12, 160);
    ctx.fillRect(250, 284, 12, 160);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createIntersectionTexture(
  maxAniso: number,
  withCrosswalk: boolean,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#363c44';
  ctx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 4200; i++) {
    const x = seededNoise(i, 15.1) * 512;
    const y = seededNoise(i, 21.4) * 512;
    ctx.fillStyle = seededNoise(i, 3.7) > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle corner edge curbing marks
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(0, 0, 24, 8);
  ctx.fillRect(488, 0, 24, 8);
  ctx.fillRect(0, 504, 24, 8);
  ctx.fillRect(488, 504, 24, 8);

  if (withCrosswalk) {
    // Crisp town pedestrian zebra crossings on all 4 edges
    ctx.fillStyle = '#f1f5f9';
    for (let i = 0; i < 6; i++) {
      const p = 68 + i * 68;
      // North & South bars
      ctx.fillRect(p, 16, 36, 44);
      ctx.fillRect(p, 452, 36, 44);
      // West & East bars
      ctx.fillRect(16, p, 44, 36);
      ctx.fillRect(452, p, 44, 36);
    }
  } else {
    // Subtle dark tire turn-wear arc
    ctx.strokeStyle = 'rgba(20, 24, 28, 0.25)';
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.arc(0, 0, 240, 0, Math.PI * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(512, 512, 240, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRoadPatchTexture(maxAniso: number, isDirt = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Organic rounded rectangular repair patch ("yama") with dark tarred border seam
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(42, 30);
  ctx.bezierCurveTo(100, 20, 175, 22, 214, 34);
  ctx.bezierCurveTo(232, 72, 232, 180, 216, 222);
  ctx.bezierCurveTo(164, 236, 86, 236, 38, 220);
  ctx.bezierCurveTo(22, 176, 24, 78, 42, 30);
  ctx.closePath();

  if (isDirt) {
    ctx.fillStyle = 'rgba(138, 122, 92, 0.92)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(88, 72, 48, 0.55)';
    ctx.stroke();
  } else {
    ctx.fillStyle = 'rgba(34, 38, 44, 0.95)';
    ctx.fill();
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(12, 14, 18, 0.85)';
    ctx.stroke();
  }
  ctx.clip();

  for (let i = 0; i < 1600; i++) {
    const x = seededNoise(i, 41.2) * 256;
    const y = seededNoise(i, 19.8) * 256;
    ctx.fillStyle =
      seededNoise(i, 7.1) > 0.5
        ? isDirt
          ? 'rgba(220,206,178,0.22)'
          : 'rgba(165,175,185,0.1)'
        : 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createPotholeTexture(maxAniso: number, isDirt = false): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  // Outer cracked asphalt / eroded soil lip
  ctx.save();
  ctx.beginPath();
  for (let i = 0; i < 20; i++) {
    const ang = (i / 20) * Math.PI * 2;
    const r = 82 + seededNoise(i, 88.3) * 32;
    const px = 128 + Math.cos(ang) * r;
    const py = 128 + Math.sin(ang) * (r * 0.84);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  const rimGrad = ctx.createRadialGradient(128, 128, 18, 128, 128, 112);
  if (isDirt) {
    rimGrad.addColorStop(0, 'rgba(46, 36, 24, 0.96)');
    rimGrad.addColorStop(0.55, 'rgba(84, 65, 42, 0.92)');
    rimGrad.addColorStop(0.88, 'rgba(122, 98, 66, 0.6)');
    rimGrad.addColorStop(1, 'rgba(122, 98, 66, 0)');
  } else {
    rimGrad.addColorStop(0, 'rgba(16, 18, 22, 0.98)');
    rimGrad.addColorStop(0.48, 'rgba(34, 34, 34, 0.95)');
    rimGrad.addColorStop(0.75, 'rgba(86, 80, 72, 0.88)');
    rimGrad.addColorStop(1, 'rgba(40, 44, 50, 0)');
  }
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Exposed gravel flecks inside cavity
  for (let i = 0; i < 420; i++) {
    const ang = seededNoise(i, 12.7) * Math.PI * 2;
    const rad = seededNoise(i, 29.3) * 74;
    const x = 128 + Math.cos(ang) * rad;
    const y = 128 + Math.sin(ang) * (rad * 0.8);
    ctx.fillStyle = seededNoise(i, 51.1) > 0.48 ? 'rgba(152,140,120,0.42)' : 'rgba(10,12,14,0.45)';
    ctx.fillRect(x, y, 2.5, 2.5);
  }

  // Fine radial hairline cracks outward
  ctx.strokeStyle = isDirt ? 'rgba(40,28,16,0.45)' : 'rgba(14,16,20,0.75)';
  ctx.lineWidth = 2;
  for (let c = 0; c < 6; c++) {
    const a = (c / 6) * Math.PI * 2 + seededNoise(c, 5.5) * 0.5;
    ctx.beginPath();
    ctx.moveTo(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 52);
    ctx.lineTo(128 + Math.cos(a + 0.08) * 96, 128 + Math.sin(a + 0.08) * 80);
    ctx.lineTo(128 + Math.cos(a - 0.06) * 116, 128 + Math.sin(a - 0.06) * 98);
    ctx.stroke();
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createTireTreadTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, 256, 256);

  // Chevron agricultural lug treads
  ctx.strokeStyle = '#2d323a';
  ctx.lineWidth = 10;
  for (let y = -16; y < 272; y += 28) {
    ctx.beginPath();
    ctx.moveTo(12, y);
    ctx.lineTo(122, y + 16);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(244, y + 14);
    ctx.lineTo(134, y + 30);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createSpeedSignTexture(limitText: string, maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);

  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#dc2626';
  ctx.stroke();

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 52px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(limitText, 64, 66);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCorrugatedMetalTexture(
  baseHex: string,
  stripeHex: string,
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let x = 0; x < 256; x += 16) {
    ctx.fillStyle = stripeHex;
    ctx.fillRect(x, 0, 6, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 10, 64, 64, 62);
  grad.addColorStop(0, 'rgba(10, 14, 10, 0.52)');
  grad.addColorStop(0.55, 'rgba(10, 14, 10, 0.24)');
  grad.addColorStop(1, 'rgba(10, 14, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class FieldSoilTexture {
  public readonly canvas: HTMLCanvasElement;
  public readonly bumpCanvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  public readonly bumpTexture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly bumpCtx: CanvasRenderingContext2D;

  constructor(_cols: number, _rows: number, maxAniso: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 512;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAniso;
    this.texture.magFilter = THREE.LinearFilter;
    this.texture.minFilter = THREE.LinearMipmapLinearFilter;

    this.bumpCanvas = document.createElement('canvas');
    this.bumpCanvas.width = 512;
    this.bumpCanvas.height = 512;
    this.bumpCtx = this.bumpCanvas.getContext('2d')!;
    this.bumpTexture = new THREE.CanvasTexture(this.bumpCanvas);
    this.bumpTexture.anisotropy = maxAniso;
    this.bumpTexture.magFilter = THREE.LinearFilter;
    this.bumpTexture.minFilter = THREE.LinearMipmapLinearFilter;
  }

  public redraw(field: FieldRuntime): void {
    const { cols, rows } = field.config;
    const cellW = this.canvas.width / cols;
    const cellH = this.canvas.height / rows;
    const bCellW = this.bumpCanvas.width / cols;
    const bCellH = this.bumpCanvas.height / rows;
    const ctx = this.ctx;
    const bCtx = this.bumpCtx;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = field.cells[r * cols + c];
        const x = c * cellW;
        const y = r * cellH;
        const bx = c * bCellW;
        const by = r * bCellH;
        const seedBase = r * 73 + c * 31;

        if (cell.soil === 'harvested') {
          // Warm sun-dried stubble earth with golden chopped straw swaths & fine tire imprint
          const shade = seededNoise(r, c) > 0.5 ? '#8f774b' : '#856e43';
          ctx.fillStyle = shade;
          ctx.fillRect(x, y, cellW + 0.6, cellH + 0.6);

          bCtx.fillStyle = '#787878';
          bCtx.fillRect(bx, by, bCellW + 0.6, bCellH + 0.6);

          // Central straw chopper swath band
          if ((r + c) % 3 === 0) {
            ctx.fillStyle = 'rgba(218, 186, 98, 0.32)';
            ctx.fillRect(x, y + cellH * 0.28, cellW + 0.5, cellH * 0.44);
          }

          // Scattered golden cut straw flecks
          for (let s = 0; s < 4; s++) {
            const sx = x + seededNoise(seedBase + s, 1.7) * Math.max(1, cellW - 4);
            const sy = y + seededNoise(seedBase + s, 4.3) * Math.max(1, cellH - 3);
            ctx.fillStyle = s % 2 === 0 ? 'rgba(232, 202, 118, 0.65)' : 'rgba(196, 162, 86, 0.54)';
            ctx.fillRect(sx, sy, 4.5 + (s % 3), 1.5);
          }
          bCtx.fillStyle = '#9e9e9e';
          bCtx.fillRect(bx, by + bCellH * 0.42, bCellW + 0.5, 2.2);
        } else if (cell.soil === 'cultivated') {
          // Deep rich loamy plowed soil with sculpted ridges and furrows (~35cm spacing)
          ctx.fillStyle = '#43301f';
          ctx.fillRect(x, y, cellW + 0.6, cellH + 0.6);

          bCtx.fillStyle = '#626262';
          bCtx.fillRect(bx, by, bCellW + 0.6, bCellH + 0.6);

          const furrowCount = 2;
          const stepH = cellH / furrowCount;
          const bStepH = bCellH / furrowCount;
          for (let f = 0; f < furrowCount; f++) {
            const fy = y + f * stepH;
            ctx.fillStyle = '#2d1e12';
            ctx.fillRect(x, fy + stepH * 0.14, cellW + 0.6, stepH * 0.3);
            ctx.fillStyle = '#5a412b';
            ctx.fillRect(x, fy + stepH * 0.52, cellW + 0.6, stepH * 0.34);

            const bfy = by + f * bStepH;
            bCtx.fillStyle = '#2b2b2b';
            bCtx.fillRect(bx, bfy + bStepH * 0.14, bCellW + 0.6, bStepH * 0.3);
            bCtx.fillStyle = '#d2d2d2';
            bCtx.fillRect(bx, bfy + bStepH * 0.52, bCellW + 0.6, bStepH * 0.34);
          }
        } else {
          // Seeded harrowed bed + planted row lines + undergrowth tint
          ctx.fillStyle = '#392718';
          ctx.fillRect(x, y, cellW + 0.6, cellH + 0.6);

          bCtx.fillStyle = '#707070';
          bCtx.fillRect(bx, by, bCellW + 0.6, bCellH + 0.6);

          const isRidgeCrop = cell.crop === 'beet' || cell.crop === 'potato' || cell.crop === 'corn';
          const rowCount = isRidgeCrop ? 2 : 3;
          const rowH = cellH / rowCount;
          const bRowH = bCellH / rowCount;
          for (let f = 0; f < rowCount; f++) {
            const ry = y + f * rowH;
            ctx.fillStyle = '#2a1c10';
            ctx.fillRect(x, ry + rowH * 0.16, cellW + 0.6, rowH * 0.25);
            ctx.fillStyle = '#4a3421';
            ctx.fillRect(x, ry + rowH * 0.48, cellW + 0.6, rowH * 0.32);

            const bry = by + f * bRowH;
            bCtx.fillStyle = isRidgeCrop ? '#b8b8b8' : '#949494';
            bCtx.fillRect(bx, bry + bRowH * 0.46, bCellW + 0.6, bRowH * 0.34);
          }

          if (cell.growth > 0.12) {
            ctx.fillStyle =
              cell.growth > 0.85
                ? 'rgba(190, 158, 58, 0.28)'
                : cell.growth > 0.45
                  ? 'rgba(56, 118, 44, 0.34)'
                  : 'rgba(64, 128, 50, 0.22)';
            ctx.fillRect(x, y, cellW + 0.6, cellH + 0.6);
          }
        }
      }
    }

    // Subtle compacted headland perimeter band + ownership accent border
    ctx.strokeStyle = 'rgba(78, 60, 38, 0.42)';
    ctx.lineWidth = 14;
    ctx.strokeRect(7, 7, this.canvas.width - 14, this.canvas.height - 14);

    ctx.strokeStyle = field.owned ? 'rgba(255,255,255,0.1)' : 'rgba(239, 68, 68, 0.45)';
    ctx.lineWidth = 5;
    ctx.strokeRect(2.5, 2.5, this.canvas.width - 5, this.canvas.height - 5);

    this.texture.needsUpdate = true;
    this.bumpTexture.needsUpdate = true;
    field.dirtyTexture = false;
  }

  public dispose(): void {
    this.texture.dispose();
    this.bumpTexture.dispose();
    this.canvas.width = 0;
    this.canvas.height = 0;
    this.bumpCanvas.width = 0;
    this.bumpCanvas.height = 0;
  }
}

export interface DashboardReadout {
  mode?: 'tractor' | 'harvester' | 'supercar';
  rpm: number;
  speedKmh: number;
  gear: string;
  fuelPct: number;
  fourWheelDrive: boolean;
  diffLock: boolean;
  slipPct: number;
  ptoActive: boolean;
  bunkerPct?: number;
}

export function createHazardStripeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#111827';
  for (let x = -64; x < 320; x += 36) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 18, 64);
    ctx.lineTo(x + 50, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createGrilleMeshTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#15191f';
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = '#333b47';
  for (let y = 0; y < 256; y += 8) {
    for (let x = (y % 16 === 0 ? 0 : 4); x < 256; x += 8) {
      ctx.fillRect(x, y, 4, 4);
    }
  }

  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 250, 250);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export class TractorDashboardCanvas {
  public readonly canvas: HTMLCanvasElement;
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;

  constructor(maxAniso: number) {
    this.canvas = document.createElement('canvas');
    this.canvas.width = 512;
    this.canvas.height = 256;
    this.ctx = this.canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.anisotropy = maxAniso;
    this.texture.minFilter = THREE.LinearFilter;
    this.texture.magFilter = THREE.LinearFilter;
    this.redraw({
      mode: 'tractor',
      rpm: 850,
      speedKmh: 0,
      gear: 'N',
      fuelPct: 100,
      fourWheelDrive: true,
      diffLock: false,
      slipPct: 0,
      ptoActive: false,
      bunkerPct: 0,
    });
  }

  public redraw(d: DashboardReadout): void {
    const ctx = this.ctx;
    const isHarvester = d.mode === 'harvester';
    ctx.fillStyle = '#090e14';
    ctx.fillRect(0, 0, 512, 256);

    // Outer instrument bezel + subtle header bar
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 5;
    ctx.strokeRect(4, 4, 504, 248);

    ctx.fillStyle = '#131d29';
    ctx.fillRect(8, 8, 496, 26);
    ctx.fillStyle = isHarvester ? '#eab308' : '#22c55e';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(isHarvester ? 'CEBIS HARVEST TELEMETRY' : 'AGRODRIVE TERMINAL', 16, 25);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(d.ptoActive ? 'WORK: ON' : 'ROAD MODE', 494, 25);

    // Left Dial: RPM Tachometer
    const cx = 104;
    const cy = 136;
    const r = 74;
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 2.25);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 11;
    ctx.stroke();

    const rpmNorm = THREE.MathUtils.clamp((d.rpm - 600) / 1800, 0, 1);
    ctx.beginPath();
    ctx.arc(cx, cy, r, Math.PI * 0.75, Math.PI * 0.75 + rpmNorm * Math.PI * 1.5);
    ctx.strokeStyle = rpmNorm > 0.82 ? '#ef4444' : '#22c55e';
    ctx.lineWidth = 11;
    ctx.stroke();

    // Tick marks around dial
    for (let t = 0; t <= 8; t++) {
      const ang = Math.PI * 0.75 + (t / 8) * Math.PI * 1.5;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * 58, cy + Math.sin(ang) * 58);
      ctx.lineTo(cx + Math.cos(ang) * 68, cy + Math.sin(ang) * 68);
      ctx.strokeStyle = t >= 7 ? '#ef4444' : '#64748b';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // Needle
    const needleAng = Math.PI * 0.75 + rpmNorm * Math.PI * 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needleAng) * 60, cy + Math.sin(needleAng) * 60);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 24px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${Math.round(d.rpm)}`, cx, cy + 36);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '12px sans-serif';
    ctx.fillText('RPM', cx, cy + 54);

    // Center Digital Display: Speed + Gear + Combine Drum/Header schematic
    ctx.fillStyle = '#111924';
    ctx.fillRect(202, 46, 146, 118);
    ctx.strokeStyle = '#263445';
    ctx.lineWidth = 2;
    ctx.strokeRect(202, 46, 146, 118);

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 48px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`${d.speedKmh}`, 275, 100);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '14px sans-serif';
    ctx.fillText('km/h', 275, 122);

    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`UZATMA: ${d.gear}`, 275, 150);

    // Right Column: Fuel & Bunker/Slip + Moisture/Rotor load bars
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px sans-serif';
    ctx.fillText(`YOQILG'I ${Math.round(d.fuelPct)}%`, 366, 62);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(366, 68, 126, 16);
    ctx.fillStyle = d.fuelPct <= 20 ? '#ef4444' : '#22c55e';
    ctx.fillRect(366, 68, (126 * THREE.MathUtils.clamp(d.fuelPct, 0, 100)) / 100, 16);

    if (isHarvester) {
      const bnk = Math.round(d.bunkerPct ?? 0);
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`BUNKER ${bnk}%`, 366, 108);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(366, 114, 126, 18);
      ctx.fillStyle = bnk >= 90 ? '#ef4444' : '#eab308';
      ctx.fillRect(366, 114, (126 * THREE.MathUtils.clamp(bnk, 0, 100)) / 100, 18);

      ctx.fillStyle = '#94a3b8';
      ctx.font = '11px monospace';
      ctx.fillText(d.ptoActive ? 'BARABAN: 940 RPM' : 'BARABAN: KUTISH', 366, 152);
      ctx.fillText(d.ptoActive ? 'JATKA BAL: 14 cm' : 'NAMLIK: 13.4%', 366, 168);
    } else {
      ctx.fillStyle = '#94a3b8';
      ctx.fillText(`SIRPANISH ${d.slipPct}%`, 366, 108);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(366, 114, 126, 18);
      ctx.fillStyle = d.slipPct > 25 ? '#f59e0b' : '#38bdf8';
      ctx.fillRect(366, 114, (126 * THREE.MathUtils.clamp(d.slipPct, 0, 100)) / 100, 18);
    }

    // Bottom Indicator Lamps
    const lamps: Array<{ label: string; on: boolean; color: string; x: number }> = isHarvester
      ? [
          { label: 'JATKA', on: d.ptoActive, color: '#22c55e', x: 202 },
          { label: 'BARABAN', on: d.ptoActive, color: '#38bdf8', x: 278 },
          { label: 'MAYDAL', on: d.ptoActive, color: '#a855f7', x: 354 },
          { label: 'BUNKER', on: (d.bunkerPct ?? 0) >= 92, color: '#ef4444', x: 430 },
        ]
      : [
          { label: '4WD', on: d.fourWheelDrive, color: '#22c55e', x: 202 },
          { label: 'DIFF', on: d.diffLock, color: '#f59e0b', x: 298 },
          { label: 'PTO', on: d.ptoActive, color: '#38bdf8', x: 394 },
        ];
    const lampW = isHarvester ? 66 : 88;
    for (const lamp of lamps) {
      ctx.fillStyle = lamp.on ? lamp.color : '#1e293b';
      ctx.fillRect(lamp.x, 184, lampW, 46);
      ctx.strokeStyle = lamp.on ? '#ffffff' : '#334155';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lamp.x, 184, lampW, 46);
      ctx.fillStyle = lamp.on ? '#090d12' : '#64748b';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(lamp.label, lamp.x + lampW / 2, 212);
    }

    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
    this.canvas.width = 0;
    this.canvas.height = 0;
  }
}

export function createCropFoliageTexture(
  kind: 'wheat' | 'canola' | 'corn' | 'root' | 'stubble',
  maxAniso: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);

  if (kind === 'wheat') {
    // 18 overlapping wheat stalks with dark root AO, arching blades, plump bearded grain spikes
    for (let i = 0; i < 18; i++) {
      const bx = 22 + (i / 17) * 212 + (seededNoise(i, 1.2) - 0.5) * 14;
      const lean = (seededNoise(i, 3.7) - 0.5) * 44;
      const topY = 26 + seededNoise(i, 5.1) * 34;
      const tx = bx + lean;

      // Stem gradient (shaded olive-tan root to warm straw stalk)
      const grad = ctx.createLinearGradient(bx, 256, tx, topY);
      grad.addColorStop(0, '#5a5024');
      grad.addColorStop(0.45, '#9d8938');
      grad.addColorStop(1, '#d8b74e');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bx, 256);
      ctx.quadraticCurveTo(bx + lean * 0.35, 145, tx, topY + 26);
      ctx.stroke();

      // Arching narrow wheat leaves along lower-mid stalk
      if (i % 2 === 0) {
        const lx = bx + lean * 0.32;
        const ly = 152 + seededNoise(i, 7.2) * 36;
        const dir = i % 4 === 0 ? 1 : -1;
        ctx.strokeStyle = '#7b742c';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx + dir * 24, ly - 18, lx + dir * 42, ly + 10);
        ctx.stroke();
      }

      // Segmented Bearded Wheat Ear (Boshoq + Qiltiq)
      const earAng = Math.atan2(lean * 0.65, -(256 - topY));
      ctx.save();
      ctx.translate(tx, topY + 18);
      ctx.rotate(earAng);

      // Fine awns (qiltiq)
      ctx.strokeStyle = 'rgba(255, 232, 150, 0.85)';
      ctx.lineWidth = 1.1;
      for (let a = -2; a <= 2; a++) {
        ctx.beginPath();
        ctx.moveTo(a * 2, -16);
        ctx.lineTo(a * 3.8, -38 - Math.abs(a) * 2);
        ctx.stroke();
      }

      // Plump overlapping spikelets
      for (let k = 0; k < 7; k++) {
        const ky = -18 + k * 5.2;
        const side = k % 2 === 0 ? -3.2 : 3.2;
        ctx.fillStyle = k < 3 ? '#f4cd5e' : '#deb23e';
        ctx.beginPath();
        ctx.ellipse(side, ky, 4.4, 3.2, side > 0 ? 0.45 : -0.45, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#8b681d';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (kind === 'canola') {
    // Branching bright-green stems topped with clusters of 4-petal rapeseed flowers
    for (let i = 0; i < 14; i++) {
      const bx = 26 + (i / 13) * 204;
      const lean = (seededNoise(i, 2.3) - 0.5) * 48;
      const topY = 38 + seededNoise(i, 6.4) * 42;
      const tx = bx + lean;

      ctx.strokeStyle = '#4d7c2b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, 256);
      ctx.quadraticCurveTo(bx + lean * 0.4, 155, tx, topY);
      ctx.stroke();

      for (let f = 0; f < 6; f++) {
        const fx = tx + (seededNoise(i * 7 + f, 1.1) - 0.5) * 28;
        const fy = topY + (seededNoise(i * 7 + f, 4.4) - 0.3) * 38;
        ctx.fillStyle = f % 2 === 0 ? '#facc15' : '#eab308';
        ctx.beginPath();
        ctx.arc(fx, fy, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(fx - 1.5, fy - 1.5, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (kind === 'corn') {
    // Thick ribbed maize stalks, broad arching leaves, golden ears & top tassels
    for (let i = 0; i < 5; i++) {
      const bx = 42 + i * 42;
      const lean = (seededNoise(i, 9.1) - 0.5) * 18;
      const grad = ctx.createLinearGradient(bx, 256, bx + lean, 16);
      grad.addColorStop(0, '#365e24');
      grad.addColorStop(0.6, '#568c32');
      grad.addColorStop(1, '#7ca340');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.moveTo(bx, 256);
      ctx.lineTo(bx + lean, 34);
      ctx.stroke();

      // Arching broad corn leaves
      for (let l = 0; l < 5; l++) {
        const dir = (l + i) % 2 === 0 ? 1 : -1;
        const ly = 72 + l * 34;
        const lx = bx + lean * (1 - ly / 256);
        ctx.fillStyle = l % 2 === 0 ? '#4d8a31' : '#3d7427';
        ctx.beginPath();
        ctx.moveTo(lx, ly);
        ctx.quadraticCurveTo(lx + dir * 36, ly - 26, lx + dir * 64, ly + 18);
        ctx.quadraticCurveTo(lx + dir * 32, ly - 6, lx, ly + 9);
        ctx.closePath();
        ctx.fill();
      }

      // Golden corn cob + top tassel
      ctx.fillStyle = '#eab308';
      ctx.beginPath();
      ctx.ellipse(bx + (i % 2 === 0 ? 9 : -9), 132, 6, 16, i % 2 === 0 ? 0.35 : -0.35, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#d4b459';
      ctx.lineWidth = 2;
      for (let t = -2; t <= 2; t++) {
        ctx.beginPath();
        ctx.moveTo(bx + lean, 36);
        ctx.lineTo(bx + lean + t * 8, 10 + Math.abs(t) * 3);
        ctx.stroke();
      }
    }
  } else if (kind === 'root') {
    // Broad crinkled leafy beet / potato foliage mound
    for (let i = 0; i < 11; i++) {
      const ang = -1.1 + (i / 10) * 2.2;
      const len = 110 + seededNoise(i, 3.3) * 65;
      ctx.save();
      ctx.translate(128, 248);
      ctx.rotate(ang);
      ctx.fillStyle = i % 2 === 0 ? '#428735' : '#346e2b';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-24, -len * 0.6, 0, -len);
      ctx.quadraticCurveTo(24, -len * 0.6, 0, 0);
      ctx.fill();
      ctx.strokeStyle = '#6db356';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(0, -len * 0.85);
      ctx.stroke();
      ctx.restore();
    }
  } else {
    // Stubble: short jagged cut golden straw stalks
    for (let i = 0; i < 20; i++) {
      const bx = 18 + (i / 19) * 220;
      const h = 48 + seededNoise(i, 8.8) * 38;
      const lean = (seededNoise(i, 2.2) - 0.5) * 18;
      ctx.strokeStyle = i % 2 === 0 ? '#cdb163' : '#b2954b';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bx, 256);
      ctx.lineTo(bx + lean, 256 - h);
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCombineLiveryTexture(
  bodyHex: number,
  accentHex: number,
  modelLabel: string,
  maxAniso: number,
  powerHp = 480,
  isMasterpiece = false,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(0.5, 0.5);

  const bCanvas = document.createElement('canvas');
  bCanvas.width = 512;
  bCanvas.height = 256;
  const bCtx = bCanvas.getContext('2d')!;
  bCtx.scale(0.5, 0.5);

  const baseColor = new THREE.Color(bodyHex);
  const darkBody = baseColor.clone().multiplyScalar(0.76);
  const bodyCol = '#' + baseColor.getHexString();
  const darkBodyCol = '#' + darkBody.getHexString();
  const accCol = '#' + new THREE.Color(accentHex).getHexString();

  const bodyGrad = ctx.createLinearGradient(0, 0, 0, 512);
  bodyGrad.addColorStop(0, bodyCol);
  bodyGrad.addColorStop(0.65, bodyCol);
  bodyGrad.addColorStop(1, darkBodyCol);
  ctx.fillStyle = bodyGrad;
  ctx.fillRect(0, 0, 1024, 512);

  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 1024, 512);

  // Sweeping metallic accent stripe + diagonal speed slash (plus gilded twin championship pinstripes on Masterpiece)
  ctx.fillStyle = accCol;
  ctx.fillRect(0, 48, 1024, isMasterpiece ? 44 : 54);
  if (isMasterpiece) {
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(0, 38, 1024, 6);
    ctx.fillRect(0, 96, 1024, 6);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 420, 1024, 8);
  }
  ctx.beginPath();
  ctx.moveTo(640, 48);
  ctx.lineTo(710, 48);
  ctx.lineTo(660, 128);
  ctx.lineTo(590, 128);
  ctx.closePath();
  ctx.fill();

  // Lower dark steel rocker skirt + caution strip
  ctx.fillStyle = '#181e26';
  ctx.fillRect(0, 434, 1024, 78);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 428, 1024, 6);

  // 4 Detailed Gull-Wing Service Door Bays with Bump Grooves, Latches & Cooling Louvers
  const doors = [
    [32, 128, 220, 278],
    [272, 128, 240, 278],
    [532, 128, 220, 278],
    [772, 128, 220, 278],
  ];
  for (let idx = 0; idx < doors.length; idx++) {
    const [dx, dy, dw, dh] = doors[idx];
    ctx.strokeStyle = 'rgba(10, 15, 24, 0.72)';
    ctx.lineWidth = 7;
    ctx.strokeRect(dx, dy, dw, dh);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 3;
    ctx.strokeRect(dx + 5, dy + 5, dw - 10, dh - 10);

    bCtx.strokeStyle = '#242424';
    bCtx.lineWidth = 8;
    bCtx.strokeRect(dx, dy, dw, dh);

    // Top hinge brackets
    for (const hx of [dx + 32, dx + dw - 48]) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(hx, dy - 10, 18, 16);
      bCtx.fillStyle = '#d4d4d4';
      bCtx.fillRect(hx, dy - 10, 18, 16);
    }

    // Recessed latch handle pocket
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(dx + dw - 42, dy + dh * 0.56, 26, 16);
    bCtx.fillStyle = '#383838';
    bCtx.fillRect(dx + dw - 42, dy + dh * 0.56, 26, 16);

    // Safety warning triangle decal on front & rear bays
    if (idx === 0 || idx === 2) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(dx + 28, dy + 22);
      ctx.lineTo(dx + 44, dy + 48);
      ctx.lineTo(dx + 12, dy + 48);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 16px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', dx + 28, dy + 43);
    }

    // Slatted metallic engine louvers on the rear two bays
    if (idx >= 2) {
      for (let ly = dy + 32; ly < dy + dh - 32; ly += 20) {
        ctx.fillStyle = '#121820';
        ctx.fillRect(dx + 26, ly, dw - 76, 10);
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(dx + 26, ly + 10, dw - 76, 3);

        bCtx.fillStyle = '#1e1e1e';
        bCtx.fillRect(dx + 26, ly, dw - 76, 10);
        bCtx.fillStyle = '#bdbdbd';
        bCtx.fillRect(dx + 26, ly + 10, dw - 76, 3);
      }
    }
  }

  // Model Badge Nameplate & Power Class Decal
  ctx.fillStyle = '#090d14';
  ctx.fillRect(256, 36, 424, 74);
  ctx.strokeStyle = isMasterpiece ? '#fbbf24' : '#f8fafc';
  ctx.lineWidth = isMasterpiece ? 4 : 3;
  ctx.strokeRect(258, 38, 420, 70);

  if (isMasterpiece) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('★', 284, 72);
    ctx.fillText('★', 652, 72);
  }

  ctx.fillStyle = isMasterpiece ? '#fef3c7' : '#f8fafc';
  ctx.font = 'bold 27px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(modelLabel.toUpperCase().slice(0, 22), 468, 64);

  ctx.fillStyle = isMasterpiece ? '#fbbf24' : '#eab308';
  ctx.font = 'bold 14px monospace';
  ctx.fillText(
    isMasterpiece ? `YAGONA DURDONA 1/1 · ${powerHp} HP` : `PRO HARVEST · ${powerHp} HP`,
    468,
    93,
  );

  // Structural rivets along upper & lower seam rails
  for (let rx = 24; rx < 1000; rx += 36) {
    ctx.fillStyle = isMasterpiece ? '#fbbf24' : 'rgba(255,255,255,0.32)';
    ctx.fillRect(rx, 18, 5, 5);
    ctx.fillRect(rx, 444, 5, 5);
    bCtx.fillStyle = '#dedede';
    bCtx.fillRect(rx, 18, 5, 5);
    bCtx.fillRect(rx, 444, 5, 5);
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

export function createGrainPileTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#d4a135';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 950; i++) {
    const x = seededNoise(i, 1.3) * 256;
    const y = seededNoise(i, 5.7) * 256;
    const ang = seededNoise(i, 9.1) * Math.PI;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(ang);
    ctx.fillStyle = i % 3 === 0 ? '#f3ca5a' : i % 3 === 1 ? '#deb041' : '#b88824';
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.2, 2.1, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createChevronReflectorTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 256, 64);

  ctx.fillStyle = '#dc2626';
  for (let x = -64; x < 320; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 64);
    ctx.lineTo(x + 24, 64);
    ctx.lineTo(x + 56, 0);
    ctx.lineTo(x + 32, 0);
    ctx.closePath();
    ctx.fill();
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createStuccoBrickTexture(
  maxAniso: number,
  baseHex: number,
  isBrick = false,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const c = new THREE.Color(baseHex);
  const baseStr = `#${c.getHexString()}`;
  ctx.fillStyle = baseStr;
  ctx.fillRect(0, 0, 256, 256);

  if (isBrick) {
    const rowH = 16;
    const brickW = 32;
    for (let r = 0; r < 16; r++) {
      const y = r * rowH;
      const offset = (r % 2) * (brickW * 0.5);
      for (let col = -1; col < 9; col++) {
        const x = col * brickW + offset;
        const v = (seededNoise(r * 13 + col, 4.2) - 0.5) * 0.14;
        const bc = c.clone().offsetHSL(0, 0, v);
        ctx.fillStyle = `#${bc.getHexString()}`;
        ctx.fillRect(x + 1, y + 1, brickW - 2, rowH - 2);
      }
    }
  } else {
    // Classic dressed limestone / ashlar courses + subtle plaster grain
    ctx.strokeStyle = 'rgba(80, 68, 52, 0.14)';
    ctx.lineWidth = 1.5;
    for (let y = 0; y < 256; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = ((y / 32) % 2) * 32;
      for (let x = offset; x < 256; x += 64) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 32);
        ctx.stroke();
      }
    }
    for (let i = 0; i < 1400; i++) {
      const x = seededNoise(i, 12.1) * 256;
      const y = seededNoise(i, 7.7) * 256;
      ctx.fillStyle = seededNoise(i, 3.3) > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,48,32,0.05)';
      ctx.fillRect(x, y, 2, 2);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createRoofTileTexture(maxAniso: number, baseHex: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const base = new THREE.Color(baseHex);
  ctx.fillStyle = `#${base.getHexString()}`;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 20) {
    const off = ((y / 20) % 2) * 12;
    for (let x = -12; x < 268; x += 24) {
      const v = (seededNoise(x * 0.1, y * 0.1) - 0.5) * 0.12;
      const tc = base.clone().offsetHSL(0, 0, v);
      ctx.fillStyle = `#${tc.getHexString()}`;
      ctx.beginPath();
      ctx.arc(x + off + 12, y + 10, 11.5, 0, Math.PI, false);
      ctx.lineTo(x + off + 0.5, y);
      ctx.lineTo(x + off + 23.5, y);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.28)';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 2);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createTurquoiseDomeTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#1aa6b7');
  grad.addColorStop(0.55, '#0e7490');
  grad.addColorStop(1, '#0c4a6e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Ribbed vertical ceramic seams
  for (let x = 0; x < 256; x += 16) {
    ctx.strokeStyle = 'rgba(207, 250, 254, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 256);
    ctx.stroke();
  }

  // Samarkand geometric diamond lattice belt near drum base
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 3;
  ctx.strokeRect(0, 212, 256, 28);
  ctx.strokeStyle = '#fef3c7';
  ctx.lineWidth = 2;
  for (let x = 0; x < 256; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x + 16, 212);
    ctx.lineTo(x + 32, 226);
    ctx.lineTo(x + 16, 240);
    ctx.lineTo(x, 226);
    ctx.closePath();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(2, 1);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCobblestoneTexture(maxAniso: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#9b9588';
  ctx.fillRect(0, 0, 256, 256);

  const rowH = 24;
  const stoneW = 32;
  for (let r = 0; r < 11; r++) {
    const y = r * rowH;
    const off = (r % 2) * 16;
    for (let c = -1; c < 9; c++) {
      const x = c * stoneW + off;
      const n = seededNoise(r * 19 + c, 6.4);
      ctx.fillStyle = n > 0.65 ? '#cfc7b7' : n > 0.35 ? '#beb5a3' : '#a89f8d';
      ctx.fillRect(x + 2, y + 2, stoneW - 4, rowH - 4);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.anisotropy = maxAniso;
  return tex;
}

export function createCitySignTexture(
  maxAniso: number,
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 512, 160);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.strokeRect(5, 5, 502, 150);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 54px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 256, subtitle ? 68 : 82);

  if (subtitle) {
    ctx.fillStyle = accentHex;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(subtitle, 256, 118);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-detail alpha-cutout deciduous leaf cluster spray (~44 individual serrated/lobed leaves
 * on a branching woody twig with veins, midribs & sunlit inner/outer color depth).
 */
export function createLeafClusterTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const cx = size * 0.5;
  const cy = size * 0.52;

  // Fine branching woody twig inside the leaf spray
  ctx.strokeStyle = '#4e3522';
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.94);
  ctx.quadraticCurveTo(cx - 8, cy + 40, cx + 4, size * 0.16);
  ctx.stroke();

  const branches: Array<[number, number, number, number]> = [
    [cx - 3, size * 0.72, size * 0.22, size * 0.52],
    [cx + 1, size * 0.68, size * 0.8, size * 0.48],
    [cx - 2, size * 0.5, size * 0.18, size * 0.28],
    [cx + 2, size * 0.46, size * 0.82, size * 0.28],
    [cx, size * 0.32, size * 0.32, size * 0.12],
    [cx + 2, size * 0.3, size * 0.68, size * 0.13],
  ];
  ctx.lineWidth = 4.5;
  for (const [x1, y1, x2, y2] of branches) {
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  // Helper to paint one realistic pointed leaf with gradient, midrib & veins
  const drawLeaf = (
    lx: number,
    ly: number,
    angle: number,
    len: number,
    wid: number,
    hueShift: number,
    bright: number,
  ) => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(angle);

    const g = ctx.createLinearGradient(0, 0, len, 0);
    const lBase = Math.round(Math.max(18, Math.min(72, bright)));
    const lTip = Math.round(Math.max(24, Math.min(82, bright + 13)));
    g.addColorStop(0, `hsl(${hueShift}, 56%, ${lBase}%)`);
    g.addColorStop(0.55, `hsl(${hueShift - 3}, 60%, ${lBase + 7}%)`);
    g.addColorStop(1, `hsl(${hueShift - 6}, 64%, ${lTip}%)`);

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.28, -wid * 0.88, len * 0.72, -wid * 0.62, len, 0);
    ctx.bezierCurveTo(len * 0.72, wid * 0.62, len * 0.28, wid * 0.88, 0, 0);
    ctx.closePath();
    ctx.fill();

    // Subtle crisp midrib & side veins
    ctx.strokeStyle = `hsla(${hueShift - 8}, 45%, ${Math.min(90, lTip + 12)}%, 0.45)`;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(len * 0.06, 0);
    ctx.lineTo(len * 0.9, 0);
    ctx.stroke();

    ctx.lineWidth = 1;
    for (let v = 0.25; v <= 0.7; v += 0.22) {
      ctx.beginPath();
      ctx.moveTo(len * v, 0);
      ctx.lineTo(len * (v + 0.14), -wid * 0.34);
      ctx.moveTo(len * v, 0);
      ctx.lineTo(len * (v + 0.14), wid * 0.34);
      ctx.stroke();
    }

    ctx.restore();
  };

  // Layer 1: Dense darker interior foliage of 260 small delicate leaves
  const leafCount = 260;
  for (let i = 0; i < leafCount; i++) {
    const rNorm = Math.sqrt((i + 0.5) / leafCount);
    const theta = i * 2.39996 + seededNoise(i, 4.1) * 0.55;
    const rad = rNorm * size * 0.4;
    const lx = cx + Math.cos(theta) * rad;
    const ly = cy + Math.sin(theta) * rad * 0.94;
    const angle = theta + (seededNoise(i, 9.2) - 0.5) * 1.4;
    const len = 16 + seededNoise(i, 2.7) * 12;
    const wid = 7 + seededNoise(i, 6.3) * 6.5;
    const hue = 96 + (seededNoise(i, 12.1) - 0.5) * 24;
    const bright = 20 + rNorm * 24 + (seededNoise(i, 15.8) - 0.5) * 13;
    drawLeaf(lx, ly, angle, len, wid, hue, bright);
  }

  // Layer 2: 96 sunlit outer tiny tip leaves giving crisp airy feathery silhouettes
  for (let i = 0; i < 96; i++) {
    const theta = (i / 96) * Math.PI * 2 + seededNoise(i, 21.3) * 0.35;
    const rad = size * (0.31 + seededNoise(i, 3.8) * 0.14);
    const lx = cx + Math.cos(theta) * rad;
    const ly = cy + Math.sin(theta) * rad * 0.94;
    const len = 13 + seededNoise(i, 7.1) * 10;
    const wid = 5.5 + seededNoise(i, 11.4) * 5;
    const hue = 84 + (seededNoise(i, 5.5) - 0.5) * 20;
    const bright = 36 + seededNoise(i, 14.9) * 20;
    drawLeaf(lx, ly, theta + (seededNoise(i, 1.9) - 0.5) * 0.75, len, wid, hue, bright);
  }

  // Layer 3: Subtle fine twigs peeking through inner canopy gaps
  ctx.strokeStyle = 'rgba(72, 52, 34, 0.65)';
  ctx.lineWidth = 2.0;
  for (let b = 0; b < 10; b++) {
    const ang = (b / 10) * Math.PI * 2 + seededNoise(b, 3.3) * 0.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * 12, cy + Math.sin(ang) * 12);
    ctx.lineTo(cx + Math.cos(ang) * (size * 0.31), cy + Math.sin(ang) * (size * 0.3));
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Procedural rugged alpine granite cliff & wind-drifted snow texture for
 * mountain interiors, crag outcrops, and steep rocky peaks.
 */
export function createMountainRockSnowTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  // Base cool slate granite
  ctx.fillStyle = '#5c636d';
  ctx.fillRect(0, 0, size, size);

  // Horizontal sedimentary rock strata & fractured cliff bands
  for (let y = 0; y < size; y += 6) {
    const n = seededNoise(y, 1.7);
    const tone = Math.round(68 + n * 48);
    ctx.fillStyle = `rgba(${tone}, ${tone + 4}, ${tone + 10}, ${0.32 + n * 0.28})`;
    ctx.fillRect(0, y, size, 3 + Math.floor(n * 8));
  }

  // Angular granite blocks & sharp dark fissures
  for (let i = 0; i < 420; i++) {
    const rx = seededNoise(i, 2.3) * size;
    const ry = seededNoise(i, 5.1) * size;
    const rw = 14 + seededNoise(i, 7.9) * 44;
    const rh = 10 + seededNoise(i, 11.4) * 32;
    const shade = 52 + Math.floor(seededNoise(i, 13.7) * 74);
    ctx.fillStyle = `rgba(${shade}, ${shade + 4}, ${shade + 11}, 0.42)`;
    ctx.beginPath();
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx + rw, ry + (seededNoise(i, 16.2) - 0.5) * 14);
    ctx.lineTo(rx + rw * 0.85, ry + rh);
    ctx.lineTo(rx + (seededNoise(i, 19.5) - 0.5) * 12, ry + rh * 0.9);
    ctx.closePath();
    ctx.fill();

    // Dark crack edge
    ctx.strokeStyle = 'rgba(26, 32, 40, 0.48)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // Fine mineral grain speckles
  for (let i = 0; i < 1600; i++) {
    const px = seededNoise(i, 31.1) * size;
    const py = seededNoise(i, 41.7) * size;
    const bright = seededNoise(i, 51.3) > 0.5 ? 205 : 32;
    ctx.fillStyle = `rgba(${bright}, ${bright + 4}, ${bright + 10}, 0.14)`;
    ctx.fillRect(px, py, 2, 2);
  }

  // Drifted crisp alpine snow patches settling into upper rock ledges & gullies
  for (let i = 0; i < 95; i++) {
    const sx = seededNoise(i, 61.3) * size;
    const sy = seededNoise(i, 71.9) * size * 0.72;
    const sw = 24 + seededNoise(i, 81.1) * 72;
    const sh = 6 + seededNoise(i, 91.5) * 18;
    const grad = ctx.createLinearGradient(sx, sy, sx, sy + sh);
    grad.addColorStop(0, 'rgba(244, 249, 255, 0.86)');
    grad.addColorStop(1, 'rgba(206, 222, 240, 0.18)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(sx, sy, sw * 0.5, sh * 0.5, (seededNoise(i, 95.1) - 0.5) * 0.35, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Dense natural alpha-cutout meadow grass clump texture (~38 curved blades,
 * clover accents & subtle golden seed heads) for lush swaying fields & lawns.
 */
export function createGrassTuftTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const bladeCount = 56;
  for (let i = 0; i < bladeCount; i++) {
    const t = i / (bladeCount - 1);
    const baseX = size * (0.08 + t * 0.84) + (seededNoise(i, 2.1) - 0.5) * 18;
    const sway = (t - 0.5) * 130 + (seededNoise(i, 7.3) - 0.5) * 65;
    const tipX = baseX + sway;
    const height = size * (0.34 + seededNoise(i, 4.9) * 0.44);
    const tipY = size - height;
    const halfW = 4.5 + seededNoise(i, 9.4) * 4.5;
    const hue = 88 + (seededNoise(i, 13.2) - 0.5) * 22;
    const isGolden = seededNoise(i, 18.7) > 0.9;

    const grad = ctx.createLinearGradient(baseX, size, tipX, tipY);
    if (isGolden) {
      grad.addColorStop(0, '#3e5c21');
      grad.addColorStop(0.55, '#8fa03e');
      grad.addColorStop(1, '#e8cf72');
    } else {
      grad.addColorStop(0, `hsl(${hue + 8}, 52%, 20%)`);
      grad.addColorStop(0.45, `hsl(${hue}, 58%, 35%)`);
      grad.addColorStop(1, `hsl(${hue - 8}, 64%, 56%)`);
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(baseX - halfW, size);
    ctx.quadraticCurveTo(baseX + sway * 0.25 - halfW * 0.5, size - height * 0.55, tipX, tipY);
    ctx.quadraticCurveTo(baseX + sway * 0.25 + halfW * 0.5, size - height * 0.55, baseX + halfW, size);
    ctx.closePath();
    ctx.fill();

    // Subtle meadow grass seed head on tall blades
    if (isGolden && height > size * 0.65) {
      ctx.fillStyle = '#f3df8a';
      ctx.beginPath();
      ctx.ellipse(tipX, tipY + 14, 7, 20, sway * 0.0025, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Furrowed natural hardwood bark texture for branching tree trunks & limbs.
 */
export function createBarkTexture(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#4f3828';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 90; i++) {
    const x = seededNoise(i, 1.7) * size;
    const w = 3 + seededNoise(i, 5.2) * 8;
    const shade = seededNoise(i, 9.8);
    ctx.fillStyle =
      shade > 0.62
        ? 'rgba(104, 77, 54, 0.55)'
        : shade > 0.28
          ? 'rgba(42, 28, 19, 0.55)'
          : 'rgba(78, 92, 52, 0.22)';
    ctx.fillRect(x, 0, w, size);
  }
  for (let j = 0; j < 260; j++) {
    const x = seededNoise(j, 11.4) * size;
    const y = seededNoise(j, 15.1) * size;
    ctx.fillStyle = seededNoise(j, 4.4) > 0.5 ? 'rgba(28, 18, 12, 0.35)' : 'rgba(130, 102, 74, 0.25)';
    ctx.fillRect(x, y, 3, 18 + seededNoise(j, 6.6) * 28);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 3);
  tex.anisotropy = maxAniso;
  return tex;
}

