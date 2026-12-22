import * as THREE from 'three';

export interface ArchMaterials {
  trimMat: THREE.Material;
  plinthMat: THREE.Material;
  ironMat: THREE.Material;
  woodMat: THREE.Material;
  darkWoodMat: THREE.Material;
  goldMat: THREE.Material;
  domeMat: THREE.Material;
  domeAccentMat: THREE.Material;
  windowMat: THREE.Material;
  glassMat: THREE.Material;
  lampBulbMat: THREE.Material;
  foliageMat: THREE.Material;
  hedgeMat: THREE.Material;
  waterMat: THREE.Material;
  brickMat: THREE.Material;
  stonePathMat: THREE.Material;
  lawnMat: THREE.Material;
  carpetMat: THREE.Material;
  cushionMat: THREE.Material;
  cypressMat: THREE.Material;
  flowerRedMat: THREE.Material;
  flowerYellowMat: THREE.Material;
  flowerPinkMat: THREE.Material;
  terracottaPotMat: THREE.Material;
  shutterBlueMat: THREE.Material;
  shutterGreenMat: THREE.Material;
  shutterBrownMat: THREE.Material;
  barkMat?: THREE.Material;
  leafMat?: THREE.Material;
  leafDepthMat?: THREE.Material;
  leafCanopyGeo?: THREE.BufferGeometry;
  branchTrunkGeo?: THREE.BufferGeometry;
}

export class ArchGeometryBank {
  readonly unitBox = new THREE.BoxGeometry(1, 1, 1);
  readonly unitCyl = new THREE.CylinderGeometry(1, 1, 1, 10);
  readonly unitCylLow = new THREE.CylinderGeometry(1, 1, 1, 6);
  readonly unitSphere = new THREE.SphereGeometry(1, 10, 8);
  readonly unitCone4 = new THREE.ConeGeometry(1, 1, 4);
  readonly unitCone6 = new THREE.ConeGeometry(1, 1, 6);
  readonly unitCone8 = new THREE.ConeGeometry(1, 1, 8);
  readonly unitOcta = new THREE.DodecahedronGeometry(1, 1);
  readonly domeLathe: THREE.LatheGeometry;
  readonly miniDomeLathe: THREE.LatheGeometry;
  readonly pointedArchCache = new Map<string, THREE.ExtrudeGeometry>();
  readonly gableRoofCache = new Map<string, THREE.ExtrudeGeometry>();
  readonly hipRoofCache = new Map<string, THREE.BufferGeometry>();
  readonly mansardCache = new Map<string, THREE.ExtrudeGeometry>();

  private readonly extra: THREE.BufferGeometry[] = [];

  constructor() {
    this.domeLathe = createSamarkandDomeGeometry(1, 1.35, 24);
    this.miniDomeLathe = createSamarkandDomeGeometry(1, 1.18, 16);
  }

  track<T extends THREE.BufferGeometry>(g: T): T {
    this.extra.push(g);
    return g;
  }

  getPointedArch(
    outerW: number,
    outerH: number,
    openingW: number,
    openingH: number,
    depth: number,
    bevel = false,
  ): THREE.ExtrudeGeometry {
    const key = `${outerW.toFixed(2)}_${outerH.toFixed(2)}_${openingW.toFixed(2)}_${openingH.toFixed(2)}_${depth.toFixed(2)}_${bevel ? 1 : 0}`;
    const existing = this.pointedArchCache.get(key);
    if (existing) return existing;

    const hw = outerW * 0.5;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(hw, 0);
    shape.lineTo(hw, outerH);
    shape.lineTo(-hw, outerH);
    shape.closePath();

    const hole = createPointedArchPath(openingW, openingH);
    shape.holes.push(hole);

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth,
      bevelEnabled: bevel,
      bevelThickness: bevel ? 0.08 : 0,
      bevelSize: bevel ? 0.06 : 0,
      bevelSegments: bevel ? 2 : 1,
      curveSegments: 10,
    });
    geo.translate(0, 0, -depth * 0.5);
    this.pointedArchCache.set(key, geo);
    return geo;
  }

  getGableRoof(width: number, depth: number, height: number, overhang = 0.45): THREE.ExtrudeGeometry {
    const key = `${width.toFixed(2)}_${depth.toFixed(2)}_${height.toFixed(2)}_${overhang.toFixed(2)}`;
    const existing = this.gableRoofCache.get(key);
    if (existing) return existing;

    const hw = width * 0.5 + overhang;
    const shape = new THREE.Shape();
    shape.moveTo(-hw, 0);
    shape.lineTo(0, height);
    shape.lineTo(hw, 0);
    shape.lineTo(hw - 0.12, -0.18);
    shape.lineTo(0, height - 0.24);
    shape.lineTo(-hw + 0.12, -0.18);
    shape.closePath();

    const geo = new THREE.ExtrudeGeometry(shape, {
      depth: depth + overhang * 2,
      bevelEnabled: false,
    });
    geo.translate(0, 0, -(depth + overhang * 2) * 0.5);
    this.gableRoofCache.set(key, geo);
    return geo;
  }

  getHipRoof(width: number, depth: number, height: number, overhang = 0.5): THREE.BufferGeometry {
    const key = `${width.toFixed(2)}_${depth.toFixed(2)}_${height.toFixed(2)}_${overhang.toFixed(2)}`;
    const existing = this.hipRoofCache.get(key);
    if (existing) return existing;

    const hw = width * 0.5 + overhang;
    const hd = depth * 0.5 + overhang;
    const ridgeHalf = Math.max(0.25, Math.abs(hw - hd) * 0.72);
    const alongX = hw >= hd;

    const r1: [number, number, number] = alongX ? [-ridgeHalf, height, 0] : [0, height, -ridgeHalf];
    const r2: [number, number, number] = alongX ? [ridgeHalf, height, 0] : [0, height, ridgeHalf];

    const c0: [number, number, number] = [-hw, 0, -hd];
    const c1: [number, number, number] = [hw, 0, -hd];
    const c2: [number, number, number] = [hw, 0, hd];
    const c3: [number, number, number] = [-hw, 0, hd];

    const verts: number[] = [];
    const uvs: number[] = [];
    const pushTri = (
      a: [number, number, number],
      b: [number, number, number],
      c: [number, number, number],
    ) => {
      verts.push(...a, ...b, ...c);
      uvs.push(a[0] * 0.25, a[2] * 0.25 + a[1] * 0.3, b[0] * 0.25, b[2] * 0.25 + b[1] * 0.3, c[0] * 0.25, c[2] * 0.25 + c[1] * 0.3);
    };

    if (alongX) {
      pushTri(c0, r1, c1);
      pushTri(c1, r1, r2);
      pushTri(c1, r2, c2);
      pushTri(c2, r2, c3);
      pushTri(c3, r2, r1);
      pushTri(c3, r1, c0);
    } else {
      pushTri(c0, c3, r1);
      pushTri(c3, r2, r1);
      pushTri(c3, c2, r2);
      pushTri(c2, c1, r2);
      pushTri(c1, r1, r2);
      pushTri(c1, c0, r1);
    }
    // Bottom soffit cap
    pushTri(c0, c1, c2);
    pushTri(c0, c2, c3);

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    this.hipRoofCache.set(key, geo);
    return geo;
  }

  dispose(): void {
    this.unitBox.dispose();
    this.unitCyl.dispose();
    this.unitCylLow.dispose();
    this.unitSphere.dispose();
    this.unitCone4.dispose();
    this.unitCone6.dispose();
    this.unitCone8.dispose();
    this.unitOcta.dispose();
    this.domeLathe.dispose();
    this.miniDomeLathe.dispose();
    this.pointedArchCache.forEach((g) => g.dispose());
    this.gableRoofCache.forEach((g) => g.dispose());
    this.hipRoofCache.forEach((g) => g.dispose());
    this.mansardCache.forEach((g) => g.dispose());
    this.extra.forEach((g) => g.dispose());
  }
}

export function createSamarkandDomeGeometry(
  radius: number,
  height: number,
  radialSegments = 24,
): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(radius * 0.92, 0),
    new THREE.Vector2(radius * 1.04, height * 0.14),
    new THREE.Vector2(radius * 1.06, height * 0.28),
    new THREE.Vector2(radius * 1.0, height * 0.44),
    new THREE.Vector2(radius * 0.85, height * 0.6),
    new THREE.Vector2(radius * 0.62, height * 0.74),
    new THREE.Vector2(radius * 0.35, height * 0.86),
    new THREE.Vector2(radius * 0.12, height * 0.95),
    new THREE.Vector2(0.0, height),
  ];
  return new THREE.LatheGeometry(pts, radialSegments);
}

export function createPointedArchPath(openingW: number, openingH: number): THREE.Path {
  const hw = openingW * 0.5;
  const springY = openingH * 0.62;
  const path = new THREE.Path();
  path.moveTo(-hw, 0);
  path.lineTo(-hw, springY);
  path.quadraticCurveTo(-hw * 0.92, openingH * 0.88, 0, openingH);
  path.quadraticCurveTo(hw * 0.92, openingH * 0.88, hw, springY);
  path.lineTo(hw, 0);
  path.closePath();
  return path;
}

export function addBox(
  parent: THREE.Object3D,
  bank: ArchGeometryBank,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
  castShadow = false,
  receiveShadow = false,
): THREE.Mesh {
  const m = new THREE.Mesh(bank.unitBox, mat);
  m.position.set(x, y, z);
  m.scale.set(w, h, d);
  m.castShadow = castShadow;
  m.receiveShadow = receiveShadow;
  parent.add(m);
  return m;
}

export function addCyl(
  parent: THREE.Object3D,
  bank: ArchGeometryBank,
  mat: THREE.Material,
  x: number,
  y: number,
  z: number,
  radius: number,
  height: number,
  castShadow = false,
  lowPoly = false,
): THREE.Mesh {
  const m = new THREE.Mesh(lowPoly ? bank.unitCylLow : bank.unitCyl, mat);
  m.position.set(x, y, z);
  m.scale.set(radius, height, radius);
  m.castShadow = castShadow;
  parent.add(m);
  return m;
}

/**
 * Framed architectural window with stone casing, sill, lintel/pediment,
 * mullion crossbars, optional side shutters, and optional arched header.
 */
export function buildDetailedWindow(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  w: number,
  h: number,
  opts?: {
    shutterMat?: THREE.Material;
    arched?: boolean;
    pediment?: boolean;
    glow?: boolean;
  },
): THREE.Group {
  const grp = new THREE.Group();
  const paneMat = opts?.glow === false ? mats.glassMat : mats.windowMat;

  // Recessed glass pane
  addBox(grp, bank, paneMat, 0, 0, -0.02, w, h, 0.06);

  // Outer perimeter casing frame (top, bottom, left, right)
  const ft = 0.11;
  const fd = 0.12;
  addBox(grp, bank, mats.trimMat, -w * 0.5 - ft * 0.4, 0, 0.01, ft, h + ft, fd);
  addBox(grp, bank, mats.trimMat, w * 0.5 + ft * 0.4, 0, 0.01, ft, h + ft, fd);
  addBox(grp, bank, mats.trimMat, 0, h * 0.5 + ft * 0.4, 0.01, w + ft * 1.8, ft, fd);

  // Projecting stone sill & subtle underside brackets
  addBox(grp, bank, mats.trimMat, 0, -h * 0.5 - 0.07, 0.08, w + 0.36, 0.13, 0.28);
  addBox(grp, bank, mats.plinthMat, -w * 0.36, -h * 0.5 - 0.16, 0.05, 0.12, 0.1, 0.16);
  addBox(grp, bank, mats.plinthMat, w * 0.36, -h * 0.5 - 0.16, 0.05, 0.12, 0.1, 0.16);

  // Inner mullions (crossbars)
  addBox(grp, bank, mats.trimMat, 0, 0, 0.02, 0.06, h, 0.05);
  addBox(grp, bank, mats.trimMat, 0, h * 0.14, 0.02, w, 0.055, 0.05);

  // Optional arched lintel or triangular European pediment
  if (opts?.arched) {
    const cap = new THREE.Mesh(bank.unitCyl, mats.trimMat);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(0, h * 0.5 + 0.06, 0.02);
    cap.scale.set(w * 0.54, 0.12, 0.34);
    grp.add(cap);
  } else if (opts?.pediment) {
    addBox(grp, bank, mats.trimMat, 0, h * 0.5 + 0.16, 0.06, w + 0.42, 0.12, 0.22);
    const tri = new THREE.Mesh(bank.unitCone4, mats.trimMat);
    tri.rotation.y = Math.PI / 4;
    tri.position.set(0, h * 0.5 + 0.34, 0.05);
    tri.scale.set(w * 0.48, 0.28, 0.16);
    grp.add(tri);
  } else {
    addBox(grp, bank, mats.trimMat, 0, h * 0.5 + 0.15, 0.05, w + 0.34, 0.11, 0.18);
  }

  // Optional shutters on left and right
  if (opts?.shutterMat) {
    const sw = Math.min(0.42, w * 0.32);
    addBox(grp, bank, opts.shutterMat, -w * 0.5 - ft - sw * 0.45, 0, 0.03, sw, h + 0.02, 0.06);
    addBox(grp, bank, opts.shutterMat, w * 0.5 + ft + sw * 0.45, 0, 0.03, sw, h + 0.02, 0.06);
  }

  return grp;
}

/**
 * Adds a row of windows along a building wall whose outward normal faces local -Z, +Z, -X, or +X.
 */
export function populateWallWindows(
  parent: THREE.Object3D,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  side: 'front' | 'back' | 'left' | 'right',
  wallOffset: number,
  xPositions: number[],
  yCenter: number,
  winW: number,
  winH: number,
  opts?: { shutterMat?: THREE.Material; arched?: boolean; pediment?: boolean; glow?: boolean },
): void {
  for (const pos of xPositions) {
    const w = buildDetailedWindow(bank, mats, winW, winH, opts);
    if (side === 'front') {
      w.position.set(pos, yCenter, -wallOffset);
      w.rotation.y = Math.PI;
    } else if (side === 'back') {
      w.position.set(pos, yCenter, wallOffset);
    } else if (side === 'left') {
      w.position.set(-wallOffset, yCenter, pos);
      w.rotation.y = -Math.PI / 2;
    } else {
      w.position.set(wallOffset, yCenter, pos);
      w.rotation.y = Math.PI / 2;
    }
    parent.add(w);
  }
}

/**
 * Wrought-iron balcony with stone slab, decorative corbel brackets,
 * corner newel posts, vertical balusters/spindles, and optional flower planter box.
 */
export function buildIronBalcony(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  w: number,
  d: number,
  withPlanter = true,
): THREE.Group {
  const grp = new THREE.Group();
  // Stone floor slab extending toward local +Z (caller rotates to face street)
  addBox(grp, bank, mats.trimMat, 0, 0, d * 0.5, w, 0.2, d, true, true);
  // Subtle moulded edge lip
  addBox(grp, bank, mats.plinthMat, 0, -0.11, d * 0.5, w - 0.14, 0.08, d - 0.1);

  // Corbel brackets underneath
  const bCount = Math.max(2, Math.floor(w / 1.4));
  for (let i = 0; i < bCount; i++) {
    const bx = -w * 0.38 + (i / Math.max(1, bCount - 1)) * (w * 0.76);
    addBox(grp, bank, mats.trimMat, bx, -0.26, d * 0.28, 0.16, 0.32, d * 0.48);
  }

  // Top & bottom iron rails
  const railH = 0.88;
  addBox(grp, bank, mats.ironMat, 0, railH, d - 0.06, w, 0.07, 0.07);
  addBox(grp, bank, mats.ironMat, 0, 0.18, d - 0.06, w, 0.05, 0.05);
  // Side rails
  for (const sx of [-w * 0.5 + 0.05, w * 0.5 - 0.05]) {
    addBox(grp, bank, mats.ironMat, sx, railH, d * 0.5, 0.07, 0.07, d);
    addBox(grp, bank, mats.ironMat, sx, 0.18, d * 0.5, 0.05, 0.05, d);
    // Corner posts + brass ball finial
    addBox(grp, bank, mats.ironMat, sx, railH * 0.5 + 0.05, d - 0.06, 0.09, railH + 0.06, 0.09);
    const fin = new THREE.Mesh(bank.unitSphere, mats.goldMat);
    fin.position.set(sx, railH + 0.11, d - 0.06);
    fin.scale.setScalar(0.055);
    grp.add(fin);
  }

  // Real vertical wrought-iron balusters
  const spindles = Math.max(5, Math.floor(w / 0.26));
  for (let i = 1; i < spindles; i++) {
    const sx = -w * 0.5 + (i / spindles) * w;
    addBox(grp, bank, mats.ironMat, sx, railH * 0.5 + 0.08, d - 0.06, 0.032, railH - 0.14, 0.032);
  }
  const sideSpindles = Math.max(2, Math.floor(d / 0.28));
  for (const sx of [-w * 0.5 + 0.05, w * 0.5 - 0.05]) {
    for (let j = 1; j < sideSpindles; j++) {
      const sz = (j / sideSpindles) * d;
      addBox(grp, bank, mats.ironMat, sx, railH * 0.5 + 0.08, sz, 0.03, railH - 0.14, 0.03);
    }
  }

  if (withPlanter) {
    addBox(grp, bank, mats.terracottaPotMat, 0, railH - 0.08, d + 0.06, Math.min(1.4, w * 0.55), 0.22, 0.24);
    const bloomMats = [mats.flowerRedMat, mats.flowerPinkMat, mats.flowerYellowMat];
    const fCount = Math.max(3, Math.floor(Math.min(1.4, w * 0.55) / 0.28));
    for (let k = 0; k < fCount; k++) {
      const fx = -(fCount - 1) * 0.13 + k * 0.26;
      const b = new THREE.Mesh(bank.unitOcta, bloomMats[k % bloomMats.length]);
      b.position.set(fx, railH + 0.1, d + 0.06);
      b.scale.set(0.11, 0.09, 0.1);
      grp.add(b);
    }
  }

  return grp;
}

/**
 * Adds classical corner pilasters & stone quoins along all 4 corners of a building body.
 */
export function addCornerPilastersAndBands(
  parent: THREE.Object3D,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  width: number,
  depth: number,
  height: number,
  baseY: number,
  bandYs: number[],
): void {
  const hw = width * 0.5;
  const hd = depth * 0.5;
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      // Corner pilaster column
      addBox(parent, bank, mats.trimMat, sx * (hw + 0.04), baseY + height * 0.5, sz * (hd + 0.04), 0.42, height, 0.42);
      // Base plinth cap & capital
      addBox(parent, bank, mats.plinthMat, sx * (hw + 0.05), baseY + 0.22, sz * (hd + 0.05), 0.52, 0.44, 0.52);
      addBox(parent, bank, mats.trimMat, sx * (hw + 0.06), baseY + height - 0.18, sz * (hd + 0.06), 0.56, 0.36, 0.56);
    }
  }
  for (const by of bandYs) {
    addBox(parent, bank, mats.trimMat, 0, baseY + by, 0, width + 0.28, 0.22, depth + 0.28);
  }
  // Upper stepped classical cornice
  addBox(parent, bank, mats.trimMat, 0, baseY + height + 0.08, 0, width + 0.55, 0.22, depth + 0.55);
  addBox(parent, bank, mats.trimMat, 0, baseY + height + 0.28, 0, width + 0.85, 0.24, depth + 0.85);
}

/**
 * Adds a dormer window projecting from a sloped pitched/hipped roof (faces local +Z or -Z).
 */
export function buildRoofDormer(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  roofMat: THREE.Material,
  w = 1.65,
  h = 1.45,
  d = 1.85,
): THREE.Group {
  const grp = new THREE.Group();
  addBox(grp, bank, mats.trimMat, 0, h * 0.5, 0, w, h, d, true);
  const dRoof = new THREE.Mesh(bank.getGableRoof(w, d, 0.72, 0.22), roofMat);
  dRoof.position.y = h;
  dRoof.castShadow = true;
  grp.add(dRoof);
  const win = buildDetailedWindow(bank, mats, w * 0.62, h * 0.66, { arched: true });
  win.position.set(0, h * 0.52, -d * 0.5 - 0.02);
  win.rotation.y = Math.PI;
  grp.add(win);
  return grp;
}

/**
 * Adds a detailed brick chimney with stepped stone cap & twin clay flue pots.
 */
export function buildChimney(bank: ArchGeometryBank, mats: ArchMaterials, h = 2.1): THREE.Group {
  const grp = new THREE.Group();
  addBox(grp, bank, mats.brickMat, 0, h * 0.5, 0, 0.76, h, 0.76, true);
  addBox(grp, bank, mats.trimMat, 0, h + 0.1, 0, 0.96, 0.18, 0.96);
  addBox(grp, bank, mats.plinthMat, 0, h + 0.22, 0, 0.82, 0.08, 0.82);
  for (const px of [-0.18, 0.18]) {
    addCyl(grp, bank, mats.terracottaPotMat, px, h + 0.42, 0, 0.1, 0.34, false, true);
  }
  return grp;
}

/**
 * Builds a classic Mediterranean/Uzbek conical Cypress tree.
 */
export function buildCypressTree(bank: ArchGeometryBank, mats: ArchMaterials, scale = 1): THREE.Group {
  const grp = new THREE.Group();
  addCyl(grp, bank, mats.woodMat, 0, 0.45 * scale, 0, 0.12 * scale, 0.9 * scale, true, true);
  const tiers: Array<[number, number, number]> = [
    [1.65, 0.68, 2.3],
    [2.9, 0.56, 2.1],
    [4.0, 0.38, 1.8],
  ];
  for (const [ty, tr, th] of tiers) {
    const c = new THREE.Mesh(bank.unitCone8, mats.cypressMat);
    c.position.y = ty * scale;
    c.scale.set(tr * scale, th * scale, tr * scale);
    c.castShadow = true;
    grp.add(c);
  }
  return grp;
}

/**
 * Builds a realistic branching hardwood trunk (flared root base, curved main stem,
 * 5 primary limbs & secondary forks) so trees never look like straight cylinders.
 */
export function createBranchingTrunkGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const pushCyl = (
    rTop: number,
    rBot: number,
    h: number,
    segs: number,
    tx: number,
    ty: number,
    tz: number,
    rx = 0,
    rz = 0,
  ) => {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, segs);
    g.translate(0, h * 0.5, 0);
    if (rx !== 0) g.rotateX(rx);
    if (rz !== 0) g.rotateZ(rz);
    g.translate(tx, ty, tz);
    parts.push(g);
  };
  // Flared root buttress + main trunk
  pushCyl(0.28, 0.52, 0.85, 8, 0, 0, 0);
  pushCyl(0.18, 0.3, 2.75, 8, 0, 0.72, 0, 0.04, -0.03);
  // 5 spreading primary limbs reaching into crown clusters
  const limbs: Array<[number, number, number, number, number, number, number]> = [
    [0.08, 0.16, 2.15, 0.04, 2.35, 0.04, 0.62],
    [0.07, 0.14, 1.95, -0.05, 2.55, -0.04, -0.68],
    [0.07, 0.14, 2.05, 0.0, 2.6, 0.06, 0.12],
    [0.06, 0.12, 1.75, -0.04, 2.85, 0.02, -0.25],
    [0.07, 0.13, 1.8, 0.02, 3.05, -0.03, 0.22],
  ];
  limbs.forEach(([rt, rb, h, x, y, z, rz], idx) => {
    const rx = idx === 2 ? 0.58 : idx === 3 ? -0.56 : idx === 4 ? 0.3 : (idx === 0 ? 0.25 : -0.22);
    pushCyl(rt, rb, h, 6, x, y, z, rx, rz);
  });

  // Merge safely without external import (simple indexed->non-indexed concat)
  return mergeSimpleGeometries(parts);
}

/**
 * Builds an ultra-lush multi-cluster canopy of 44 curved overlapping alpha-cutout leaf spray cards
 * (44 cards × ~118 painted leaves = ~5,200 visible leaves per tree!).
 */
export function createRichLeafCanopyGeometry(cardCount = 44): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const centers: Array<[number, number, number, number]> = [
    [0, 4.55, 0, 2.95],
    [-1.55, 3.9, 0.65, 2.45],
    [1.52, 3.98, -0.52, 2.45],
    [0.15, 3.85, 1.48, 2.38],
    [-0.2, 4.05, -1.42, 2.35],
    [-0.95, 5.05, -0.82, 2.25],
    [0.98, 5.0, 0.78, 2.25],
    [0.18, 5.72, 0.12, 2.15],
    [0, 3.25, 0.08, 2.15],
  ];

  for (let i = 0; i < cardCount; i++) {
    const c = centers[i % centers.length];
    const ang = i * 2.39996;
    const elev = ((i % 5) - 2) * 0.28;
    const size = c[3] * (0.94 + (i % 3) * 0.14);
    const card = new THREE.PlaneGeometry(size, size, 2, 2);
    const pos = card.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const px = pos.getX(v);
      const py = pos.getY(v);
      const curve = -(px * px + py * py) * 0.12;
      pos.setZ(v, curve);
    }
    card.computeVertexNormals();
    card.rotateX(elev + (i % 2 === 0 ? 0.22 : -0.24));
    card.rotateY(ang);
    card.rotateZ(((i % 7) - 3) * 0.22);
    card.translate(
      c[0] + Math.cos(ang) * 0.42,
      c[1] + Math.sin(i * 1.9) * 0.32,
      c[2] + Math.sin(ang) * 0.42,
    );
    parts.push(card);
  }
  return mergeSimpleGeometries(parts);
}

/**
 * Builds a fine, compact crossed 3-plane grass clump geometry for soft dense swaying lawns & meadows.
 */
export function createCrossedGrassClumpGeometry(width = 0.88, height = 0.38): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const g = new THREE.PlaneGeometry(width, height, 1, 2);
    g.translate(0, height * 0.5, 0);
    const pos = g.attributes.position;
    for (let v = 0; v < pos.count; v++) {
      const py = pos.getY(v);
      if (py > height * 0.4) {
        pos.setZ(v, pos.getZ(v) + (py / height) * 0.09 * (i % 2 === 0 ? 1 : -1));
      }
    }
    g.rotateY((i * Math.PI) / 3);
    g.computeVertexNormals();
    parts.push(g);
  }
  return mergeSimpleGeometries(parts);
}

/**
 * Builds a charming terracotta window sill flowerbox overflowing with colorful blossoms.
 */
export function buildWindowFlowerBox(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  width = 1.28,
): THREE.Group {
  const grp = new THREE.Group();
  addBox(grp, bank, mats.terracottaPotMat, 0, 0, 0, width, 0.2, 0.24, true);
  addBox(grp, bank, mats.hedgeMat, 0, 0.14, 0, width * 0.9, 0.14, 0.2);
  const blooms = [mats.flowerRedMat, mats.flowerPinkMat, mats.flowerYellowMat];
  const count = Math.max(3, Math.floor(width / 0.24));
  for (let i = 0; i < count; i++) {
    const bx = -width * 0.38 + (i / Math.max(1, count - 1)) * (width * 0.76);
    const b = new THREE.Mesh(bank.unitOcta, blooms[i % blooms.length]);
    b.position.set(bx, 0.23, (i % 2 === 0 ? 0.03 : -0.02));
    b.scale.set(0.11, 0.085, 0.1);
    grp.add(b);
  }
  return grp;
}

function mergeSimpleGeometries(geometries: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const nonIndexed = geometries.map((g) => (g.index ? g.toNonIndexed() : g));
  let totalVerts = 0;
  for (const g of nonIndexed) totalVerts += g.attributes.position.count;

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);

  let offset = 0;
  for (const g of nonIndexed) {
    const count = g.attributes.position.count;
    positions.set(g.attributes.position.array as Float32Array, offset * 3);
    if (g.attributes.normal) {
      normals.set(g.attributes.normal.array as Float32Array, offset * 3);
    }
    if (g.attributes.uv) {
      uvs.set(g.attributes.uv.array as Float32Array, offset * 2);
    }
    offset += count;
    g.dispose();
  }
  for (const g of geometries) g.dispose();

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  return merged;
}

/**
 * Builds a lifelike branching fruit/shade tree with furrowed bark and hundreds/thousands
 * of crisp alpha-cutout leaves (falls back cleanly to layered clusters if textures omitted).
 */
export function buildFruitTree(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  scale = 1,
  fruitMat?: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  if (mats.branchTrunkGeo && mats.leafCanopyGeo && mats.barkMat && mats.leafMat) {
    const trunk = new THREE.Mesh(mats.branchTrunkGeo, mats.barkMat);
    trunk.scale.setScalar(scale * 0.78);
    trunk.castShadow = true;
    trunk.receiveShadow = true;
    grp.add(trunk);

    const canopy = new THREE.Mesh(mats.leafCanopyGeo, mats.leafMat);
    canopy.scale.setScalar(scale * 0.78);
    canopy.castShadow = true;
    canopy.receiveShadow = true;
    if (mats.leafDepthMat) {
      canopy.customDepthMaterial = mats.leafDepthMat;
    }
    grp.add(canopy);

    if (fruitMat) {
      const pts: Array<[number, number, number]> = [
        [-1.05, 2.85, 0.78],
        [0.95, 3.05, 0.55],
        [0.12, 3.15, -1.02],
        [0.62, 3.65, 0.62],
        [-0.58, 3.45, -0.58],
        [-0.18, 2.75, 1.12],
      ];
      for (const [fx, fy, fz] of pts) {
        const f = new THREE.Mesh(bank.unitSphere, fruitMat);
        f.position.set(fx * scale, fy * scale, fz * scale);
        f.scale.setScalar(0.11 * scale);
        grp.add(f);
      }
    }
    return grp;
  }

  addCyl(grp, bank, mats.woodMat, 0, 0.95 * scale, 0, 0.15 * scale, 1.9 * scale, true, true);
  const lobes: Array<[number, number, number, number]> = [
    [0, 2.55, 0, 1.05],
    [-0.68, 2.25, 0.38, 0.72],
    [0.65, 2.32, -0.35, 0.76],
    [0.18, 3.05, 0.25, 0.68],
  ];
  for (const [lx, ly, lz, lr] of lobes) {
    const m = new THREE.Mesh(bank.unitOcta, mats.foliageMat);
    m.position.set(lx * scale, ly * scale, lz * scale);
    m.scale.set(lr * scale, lr * 0.82 * scale, lr * scale);
    m.castShadow = true;
    grp.add(m);
  }
  return grp;
}

/**
 * Decorative Uzbek/European wrought-iron fence segment with stone base,
 * masonry pillars, iron rails, vertical spear pickets, and optional lamp sconce.
 */
export function buildIronFenceSegment(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  length: number,
  wallH = 0.72,
  ironH = 0.9,
): THREE.Group {
  const grp = new THREE.Group();
  // Low stone plinth + plastered middle wall + cap
  addBox(grp, bank, mats.plinthMat, 0, 0.14, 0, length, 0.28, 0.36, true, true);
  addBox(grp, bank, mats.trimMat, 0, 0.28 + (wallH - 0.28) * 0.5, 0, length, wallH - 0.28, 0.28, true, true);
  addBox(grp, bank, mats.plinthMat, 0, wallH + 0.05, 0, length + 0.06, 0.1, 0.36);

  // Iron rails
  const botY = wallH + 0.2;
  const topY = wallH + ironH;
  addBox(grp, bank, mats.ironMat, 0, botY, 0, length, 0.05, 0.06);
  addBox(grp, bank, mats.ironMat, 0, topY - 0.12, 0, length, 0.055, 0.06);

  // Vertical pickets + spear finials
  const count = Math.max(4, Math.floor(length / 0.36));
  for (let i = 0; i <= count; i++) {
    const px = -length * 0.5 + 0.16 + (i / count) * (length - 0.32);
    addBox(grp, bank, mats.ironMat, px, wallH + ironH * 0.5 + 0.06, 0, 0.036, ironH, 0.036);
    const spear = new THREE.Mesh(bank.unitCone4, mats.goldMat);
    spear.position.set(px, topY + 0.09, 0);
    spear.scale.set(0.045, 0.12, 0.045);
    grp.add(spear);
  }
  return grp;
}

/**
 * Ornate masonry fence pillar with stepped cap and glowing lantern globe.
 */
export function buildFencePillar(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  height = 2.0,
  withLantern = false,
): THREE.Group {
  const grp = new THREE.Group();
  addBox(grp, bank, mats.plinthMat, 0, 0.22, 0, 0.68, 0.44, 0.68, true, true);
  addBox(grp, bank, mats.brickMat, 0, 0.44 + (height - 0.56) * 0.5, 0, 0.54, height - 0.56, 0.54, true);
  addBox(grp, bank, mats.trimMat, 0, height - 0.08, 0, 0.66, 0.16, 0.66);
  const cap = new THREE.Mesh(bank.unitCone4, mats.domeMat);
  cap.rotation.y = Math.PI / 4;
  cap.position.y = height + 0.14;
  cap.scale.set(0.46, 0.28, 0.46);
  grp.add(cap);

  if (withLantern) {
    addCyl(grp, bank, mats.ironMat, 0, height + 0.34, 0, 0.05, 0.16, false, true);
    const bulb = new THREE.Mesh(bank.unitSphere, mats.lampBulbMat);
    bulb.position.y = height + 0.52;
    bulb.scale.setScalar(0.16);
    grp.add(bulb);
    const hat = new THREE.Mesh(bank.unitCone6, mats.ironMat);
    hat.position.y = height + 0.69;
    hat.scale.set(0.22, 0.14, 0.22);
    grp.add(hat);
  }
  return grp;
}

/**
 * Authentic Uzbek Wooden Ayvon / Topchan Courtyard Pavilion with
 * raised carpeted platform, corner posts, carved railings, low table, cushions,
 * latticed pergola rafters, and leafy grapevine canopy.
 */
export function buildTopchanAyvon(bank: ArchGeometryBank, mats: ArchMaterials): THREE.Group {
  const grp = new THREE.Group();
  const w = 4.4;
  const d = 3.8;

  // Raised brick pad & wooden topchan platform
  addBox(grp, bank, mats.plinthMat, 0, 0.14, 0, w + 0.4, 0.28, d + 0.4, true, true);
  addBox(grp, bank, mats.woodMat, 0, 0.52, 0, w - 0.2, 0.48, d - 0.2, true, true);
  // Traditional red patterned carpet on top
  addBox(grp, bank, mats.carpetMat, 0, 0.78, 0, w - 0.55, 0.06, d - 0.55);

  // Corner legs & tall carved ayvon posts
  for (const px of [-w * 0.45, w * 0.45]) {
    for (const pz of [-d * 0.44, d * 0.44]) {
      addBox(grp, bank, mats.darkWoodMat, px, 1.55, pz, 0.16, 2.8, 0.16, true);
      addBox(grp, bank, mats.trimMat, px, 0.36, pz, 0.26, 0.18, 0.26);
      addBox(grp, bank, mats.woodMat, px, 2.88, pz, 0.28, 0.16, 0.28);
    }
  }

  // Carved topchan backrests (back + left + right, leaving front open toward house/gate)
  addBox(grp, bank, mats.darkWoodMat, 0, 1.24, d * 0.43, w - 0.3, 0.12, 0.1);
  for (let i = -5; i <= 5; i++) {
    addBox(grp, bank, mats.woodMat, i * 0.34, 1.0, d * 0.43, 0.06, 0.44, 0.06);
  }
  for (const sx of [-w * 0.44, w * 0.44]) {
    addBox(grp, bank, mats.darkWoodMat, sx, 1.24, 0.25, 0.1, 0.12, d - 0.85);
    for (let j = -3; j <= 3; j++) {
      addBox(grp, bank, mats.woodMat, sx, 1.0, 0.25 + j * 0.38, 0.06, 0.44, 0.06);
    }
  }

  // Colorful bolsters / kurpacha cushions along perimeter + low chontak table
  for (const cx of [-1.2, 0, 1.2]) {
    addBox(grp, bank, cx === 0 ? mats.goldMat : mats.cushionMat, cx, 0.9, d * 0.32, 0.82, 0.2, 0.42);
  }
  for (const cz of [-0.6, 0.45]) {
    addBox(grp, bank, mats.cushionMat, -w * 0.33, 0.9, cz, 0.42, 0.2, 0.82);
    addBox(grp, bank, mats.cushionMat, w * 0.33, 0.9, cz, 0.42, 0.2, 0.82);
  }
  addBox(grp, bank, mats.darkWoodMat, 0, 1.08, -0.05, 1.35, 0.08, 0.95);
  addBox(grp, bank, mats.darkWoodMat, 0, 0.94, -0.05, 1.05, 0.24, 0.65);
  // Golden teapot accent
  const pot = new THREE.Mesh(bank.unitSphere, mats.goldMat);
  pot.position.set(0.15, 1.22, -0.05);
  pot.scale.set(0.14, 0.12, 0.14);
  grp.add(pot);

  // Lattice pergola roof rafters + grapevine leaf clusters
  addBox(grp, bank, mats.darkWoodMat, 0, 2.98, -d * 0.44, w + 0.5, 0.18, 0.16, true);
  addBox(grp, bank, mats.darkWoodMat, 0, 2.98, d * 0.44, w + 0.5, 0.18, 0.16, true);
  for (let rx = -w * 0.5; rx <= w * 0.5; rx += 0.55) {
    addBox(grp, bank, mats.woodMat, rx, 3.12, 0, 0.1, 0.14, d + 0.55, true);
  }
  for (const [vx, vz, vs] of [
    [-1.4, -0.8, 0.85],
    [0.2, -0.5, 0.95],
    [1.3, 0.2, 0.82],
    [-0.9, 0.9, 0.78],
    [0.8, 1.0, 0.72],
  ] as const) {
    const vine = new THREE.Mesh(bank.unitOcta, mats.foliageMat);
    vine.position.set(vx, 3.28, vz);
    vine.scale.set(vs * 1.25, 0.28, vs);
    vine.castShadow = true;
    grp.add(vine);
  }

  // Hanging lantern inside ayvon
  addCyl(grp, bank, mats.ironMat, 0, 2.75, 0, 0.025, 0.45, false, true);
  const bulb = new THREE.Mesh(bank.unitSphere, mats.lampBulbMat);
  bulb.position.set(0, 2.48, 0);
  bulb.scale.setScalar(0.13);
  grp.add(bulb);

  return grp;
}

/**
 * Miniature octagonal courtyard fountain / hovuzcha with raised stone rim & turquoise water.
 */
export function buildCourtyardHovuz(bank: ArchGeometryBank, mats: ArchMaterials): THREE.Group {
  const grp = new THREE.Group();
  const base = new THREE.Mesh(bank.unitCyl, mats.trimMat);
  base.position.y = 0.22;
  base.scale.set(1.55, 0.44, 1.55);
  base.castShadow = true;
  base.receiveShadow = true;
  grp.add(base);

  const rim = new THREE.Mesh(bank.unitCyl, mats.domeMat);
  rim.position.y = 0.44;
  rim.scale.set(1.62, 0.08, 1.62);
  grp.add(rim);

  const pool = new THREE.Mesh(bank.unitCyl, mats.waterMat);
  pool.position.y = 0.46;
  pool.scale.set(1.32, 0.06, 1.32);
  grp.add(pool);

  const spoutCol = new THREE.Mesh(bank.unitCylLow, mats.trimMat);
  spoutCol.position.y = 0.65;
  spoutCol.scale.set(0.18, 0.48, 0.18);
  grp.add(spoutCol);

  const jet = new THREE.Mesh(bank.unitCone6, mats.waterMat);
  jet.position.y = 1.08;
  jet.scale.set(0.24, 0.48, 0.24);
  grp.add(jet);
  return grp;
}

/**
 * Traditional Uzbek brick Tandir / BBQ alcove tucked cleanly inside courtyard corners.
 */
export function buildCourtyardTandir(bank: ArchGeometryBank, mats: ArchMaterials): THREE.Group {
  const grp = new THREE.Group();
  addBox(grp, bank, mats.brickMat, 0, 0.55, 0, 1.7, 1.1, 1.35, true);
  addBox(grp, bank, mats.trimMat, 0, 1.12, 0, 1.82, 0.1, 1.46);
  const oven = new THREE.Mesh(bank.unitSphere, mats.brickMat);
  oven.position.set(0, 1.25, 0);
  oven.scale.set(0.56, 0.52, 0.56);
  grp.add(oven);
  const flue = new THREE.Mesh(bank.unitCylLow, mats.plinthMat);
  flue.position.set(0.42, 1.68, 0.28);
  flue.scale.set(0.14, 0.95, 0.14);
  grp.add(flue);
  const mouth = new THREE.Mesh(bank.unitCylLow, mats.darkWoodMat);
  mouth.position.set(0, 1.38, -0.45);
  mouth.rotation.x = Math.PI / 2;
  mouth.scale.set(0.22, 0.22, 0.22);
  grp.add(mouth);
  return grp;
}

/**
 * Flower planter bed with stone border, soil mound, and multi-colored blooms.
 */
export function buildFlowerBed(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  w: number,
  d: number,
): THREE.Group {
  const grp = new THREE.Group();
  addBox(grp, bank, mats.plinthMat, 0, 0.14, 0, w, 0.28, d, true, true);
  addBox(grp, bank, mats.lawnMat, 0, 0.28, 0, w - 0.24, 0.08, d - 0.24);
  const bloomMats = [mats.flowerRedMat, mats.flowerYellowMat, mats.flowerPinkMat];
  const cols = Math.max(2, Math.floor((w - 0.4) / 0.58));
  const rows = Math.max(1, Math.floor((d - 0.35) / 0.58));
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const fx = -((cols - 1) * 0.5) * 0.55 + i * 0.55;
      const fz = -((rows - 1) * 0.5) * 0.55 + j * 0.55;
      const bush = new THREE.Mesh(bank.unitOcta, mats.hedgeMat);
      bush.position.set(fx, 0.42, fz);
      bush.scale.set(0.24, 0.2, 0.24);
      grp.add(bush);
      const fl = new THREE.Mesh(bank.unitSphere, bloomMats[(i + j) % bloomMats.length]);
      fl.position.set(fx, 0.56, fz);
      fl.scale.setScalar(0.11);
      grp.add(fl);
    }
  }
  return grp;
}

/**
 * Outdoor cafe table with 4 chairs and optional shade umbrella.
 */
export function buildCafeTableSet(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  umbrellaMat?: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  addCyl(grp, bank, mats.ironMat, 0, 0.42, 0, 0.055, 0.84, true, true);
  addCyl(grp, bank, mats.ironMat, 0, 0.04, 0, 0.32, 0.08, false, true);
  addCyl(grp, bank, mats.woodMat, 0, 0.84, 0, 0.68, 0.08, true);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + 0.4;
    const cx = Math.cos(a) * 0.92;
    const cz = Math.sin(a) * 0.92;
    addBox(grp, bank, mats.darkWoodMat, cx, 0.44, cz, 0.38, 0.06, 0.38);
    addBox(grp, bank, mats.ironMat, cx, 0.22, cz, 0.06, 0.44, 0.06);
    const backX = Math.cos(a) * 1.1;
    const backZ = Math.sin(a) * 1.1;
    const back = addBox(grp, bank, mats.darkWoodMat, backX, 0.68, backZ, 0.36, 0.42, 0.05);
    back.rotation.y = -a + Math.PI / 2;
  }
  if (umbrellaMat) {
    addCyl(grp, bank, mats.ironMat, 0, 1.55, 0, 0.04, 1.9, false, true);
    const canopy = new THREE.Mesh(bank.unitCone8, umbrellaMat);
    canopy.position.y = 2.55;
    canopy.scale.set(1.38, 0.62, 1.38);
    canopy.castShadow = true;
    grp.add(canopy);
  }
  return grp;
}
