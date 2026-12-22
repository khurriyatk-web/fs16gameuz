import * as THREE from 'three';
import {
  ArchGeometryBank,
  ArchMaterials,
  addBox,
  addCornerPilastersAndBands,
  addCyl,
  buildCafeTableSet,
  buildChimney,
  buildCourtyardHovuz,
  buildCourtyardTandir,
  buildCypressTree,
  buildDetailedWindow,
  buildFencePillar,
  buildFlowerBed,
  buildFruitTree,
  buildIronBalcony,
  buildIronFenceSegment,
  buildRoofDormer,
  buildTopchanAyvon,
  buildWindowFlowerBox,
  populateWallWindows,
} from './architectureHelpers';
import { TOWN_BUILDINGS, TownBuildingDef } from './roads';
import {
  createCitySignTexture,
  createCobblestoneTexture,
  createRoofTileTexture,
  createStuccoBrickTexture,
  createTurquoiseDomeTexture,
} from './textures';

export interface CityTrafficAgent {
  mesh: THREE.Group;
  wheels: THREE.Object3D[];
  waypoints: Array<[number, number]>;
  segIdx: number;
  t: number;
  speed: number;
  maxSpeed: number;
  x: number;
  z: number;
  heading: number;
  laneOffset: number;
}

export interface CityGlowMaterials {
  windowMat: THREE.MeshStandardMaterial;
  lampBulbMat: THREE.MeshStandardMaterial;
  domeAccentMat: THREE.MeshStandardMaterial;
  signMats: THREE.MeshStandardMaterial[];
  headlightMat: THREE.MeshStandardMaterial;
}

export interface CityDistrictHandles {
  cityGroup: THREE.Group;
  glowMats: CityGlowMaterials;
  fountainSpray?: THREE.Mesh;
  trafficAgents: CityTrafficAgent[];
  dispose: () => void;
}

export interface SharedCityFoliage {
  barkMat: THREE.Material;
  leafMat: THREE.Material;
  leafDepthMat: THREE.Material;
  branchTrunkGeo: THREE.BufferGeometry;
  leafCanopyGeo: THREE.BufferGeometry;
}

export function buildGrandCity(
  maxAniso: number,
  sharedFoliage?: SharedCityFoliage,
): CityDistrictHandles {
  const cityGroup = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const signMats: THREE.MeshStandardMaterial[] = [];
  const bank = new ArchGeometryBank();

  // Shared Procedural Architectural Textures
  const creamStoneTex = createStuccoBrickTexture(maxAniso, 0xf3ead7, false);
  const sandStoneTex = createStuccoBrickTexture(maxAniso, 0xe8d6b8, false);
  const brickTex = createStuccoBrickTexture(maxAniso, 0xb86446, true);
  const terracottaTileTex = createRoofTileTexture(maxAniso, 0xb45309);
  const slateTileTex = createRoofTileTexture(maxAniso, 0x334155);
  const tealTileTex = createRoofTileTexture(maxAniso, 0x0f766e);
  const domeTex = createTurquoiseDomeTexture(maxAniso);
  const cobbleTex = createCobblestoneTexture(maxAniso);
  disposables.push(
    creamStoneTex,
    sandStoneTex,
    brickTex,
    terracottaTileTex,
    slateTileTex,
    tealTileTex,
    domeTex,
    cobbleTex,
  );

  // Shared Materials with strong roughness/metalness contrast between adjacent materials
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xfaf5eb, roughness: 0.72, metalness: 0.04 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.88, metalness: 0.05 });
  const brickMat = new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.86, metalness: 0.02 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.36, metalness: 0.82 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x854d0e, roughness: 0.84, metalness: 0.02 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.86, metalness: 0.02 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.22, metalness: 0.9 });
  const domeMat = new THREE.MeshStandardMaterial({ map: domeTex, roughness: 0.26, metalness: 0.22 });
  const domeAccentMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: 0x0891b2,
    emissiveIntensity: 0.08,
    roughness: 0.28,
    metalness: 0.25,
  });
  const cobbleMat = new THREE.MeshStandardMaterial({ map: cobbleTex, roughness: 0.9, metalness: 0.02 });
  const stonePathMat = new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.84, metalness: 0.04 });
  const lawnMat = new THREE.MeshStandardMaterial({ color: 0x4c8c42, roughness: 0.95, metalness: 0.0 });
  const carpetMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.92, metalness: 0.0 });
  const cushionMat = new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.88, metalness: 0.0 });
  const cypressMat = new THREE.MeshStandardMaterial({ color: 0x27572c, roughness: 0.92, metalness: 0.0 });
  const redCrossMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45, metalness: 0.1 });
  const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45, metalness: 0.1 });
  const flowerRedMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.78 });
  const flowerYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.78 });
  const flowerPinkMat = new THREE.MeshStandardMaterial({ color: 0xec4899, roughness: 0.78 });
  const terracottaPotMat = new THREE.MeshStandardMaterial({ color: 0xc2410c, roughness: 0.85 });
  const shutterBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.65 });
  const shutterGreenMat = new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.65 });
  const shutterBrownMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.72 });
  const glassDayMat = new THREE.MeshStandardMaterial({ color: 0x7dd3fc, roughness: 0.12, metalness: 0.55 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.9, metalness: 0.0 });
  const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x2f6831, roughness: 0.92, metalness: 0.0 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.08,
    metalness: 0.3,
    transparent: true,
    opacity: 0.88,
  });

  // Dynamic Day/Night Emissive Materials
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xfde68a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.12,
    roughness: 0.16,
    metalness: 0.3,
  });
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.2,
    roughness: 0.15,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfef08a,
    emissiveIntensity: 0.25,
    roughness: 0.1,
  });

  const terracottaMat = new THREE.MeshStandardMaterial({ map: terracottaTileTex, roughness: 0.64, metalness: 0.08 });
  const slateRoofMat = new THREE.MeshStandardMaterial({ map: slateTileTex, roughness: 0.54, metalness: 0.22 });
  const tealRoofMat = new THREE.MeshStandardMaterial({ map: tealTileTex, roughness: 0.5, metalness: 0.2 });

  const archMats: ArchMaterials = {
    trimMat,
    plinthMat,
    ironMat,
    woodMat,
    darkWoodMat,
    goldMat,
    domeMat,
    domeAccentMat,
    windowMat,
    glassMat: glassDayMat,
    lampBulbMat,
    foliageMat,
    hedgeMat,
    waterMat,
    brickMat,
    stonePathMat,
    lawnMat,
    carpetMat,
    cushionMat,
    cypressMat,
    flowerRedMat,
    flowerYellowMat,
    flowerPinkMat,
    terracottaPotMat,
    shutterBlueMat,
    shutterGreenMat,
    shutterBrownMat,
    ...(sharedFoliage
      ? {
          barkMat: sharedFoliage.barkMat,
          leafMat: sharedFoliage.leafMat,
          leafDepthMat: sharedFoliage.leafDepthMat,
          branchTrunkGeo: sharedFoliage.branchTrunkGeo,
          leafCanopyGeo: sharedFoliage.leafCanopyGeo,
        }
      : {}),
  };

  const wallTexMat = (hex: number) => {
    const tex =
      hex === 0xebe4d4 || hex === 0xf3e7cf || hex === 0xebd9be || hex === 0xe6d4bc
        ? sandStoneTex
        : creamStoneTex;
    return new THREE.MeshStandardMaterial({ color: hex, map: tex, roughness: 0.78, metalness: 0.02 });
  };
  const roofMatFor = (hex: number) => {
    if (hex === 0x0e7490 || hex === 0x0f766e || hex === 0x065f46) return tealRoofMat;
    if (hex === 0x334155 || hex === 0x1e293b || hex === 0x1e3a8a) return slateRoofMat;
    return terracottaMat;
  };

  disposables.push(
    trimMat,
    plinthMat,
    brickMat,
    ironMat,
    woodMat,
    darkWoodMat,
    goldMat,
    domeMat,
    domeAccentMat,
    cobbleMat,
    stonePathMat,
    lawnMat,
    carpetMat,
    cushionMat,
    cypressMat,
    redCrossMat,
    emeraldMat,
    flowerRedMat,
    flowerYellowMat,
    flowerPinkMat,
    terracottaPotMat,
    shutterBlueMat,
    shutterGreenMat,
    shutterBrownMat,
    glassDayMat,
    foliageMat,
    hedgeMat,
    waterMat,
    windowMat,
    lampBulbMat,
    headlightMat,
    terracottaMat,
    slateRoofMat,
    tealRoofMat,
  );

  const makeSignMesh = (
    w: number,
    h: number,
    title: string,
    subtitle: string,
    bgHex: string,
    accentHex: string,
  ): THREE.Mesh => {
    const tex = createCitySignTexture(maxAniso, title, subtitle, bgHex, accentHex);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissive: new THREE.Color(accentHex),
      emissiveMap: tex,
      emissiveIntensity: 0.15,
      roughness: 0.35,
    });
    signMats.push(mat);
    disposables.push(tex, mat);
    return new THREE.Mesh(bank.track(new THREE.BoxGeometry(w, h, 0.18)), mat);
  };

  const addSidewalkSlab = (x: number, z: number, w: number, d: number, y = 0.062) => {
    const geo = bank.track(new THREE.PlaneGeometry(w, d));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, cobbleMat);
    mesh.position.set(x, y, z);
    mesh.renderOrder = 6;
    mesh.receiveShadow = true;
    cityGroup.add(mesh);
  };

  // --- District Plazas & Cobblestone Aprons ---
  addSidewalkSlab(40, 66, 76, 16);
  addSidewalkSlab(129, 34, 62, 28);
  addSidewalkSlab(129, 67, 68, 16);
  addSidewalkSlab(129, 100, 48, 30);
  addSidewalkSlab(36, 86, 36, 26, 0.059);
  addSidewalkSlab(28, 132, 44, 18);

  // --- 0. Timurid Pointed-Arch City Entrance Arch spanning road_town_south (x: 2.5, z: 54) ---
  const arch = buildCityEntranceArch(bank, archMats, makeSignMesh);
  arch.position.set(2.5, 0, 54);
  cityGroup.add(arch);

  // --- 1. Build Sculpted Architecture for Every Building & Courtyard Villa ---
  TOWN_BUILDINGS.forEach((b, idx) => {
    const wm = wallTexMat(b.wallHex);
    const rm = roofMatFor(b.roofHex);
    disposables.push(wm);

    let grp: THREE.Group;
    if (b.style === 'mosque') {
      grp = buildMosqueComplex(b, bank, archMats, wm, makeSignMesh);
    } else if (b.style === 'bazaar') {
      grp = buildGrandBazaarHall(b, bank, archMats, wm, makeSignMesh);
    } else if (b.style === 'hall') {
      grp = buildTownHallComplex(b, bank, archMats, wm, rm, makeSignMesh);
    } else if (b.style === 'hospital') {
      grp = buildHospitalComplex(b, bank, archMats, wm, rm, redCrossMat, makeSignMesh);
    } else if (b.style === 'school') {
      grp = buildSchoolComplex(b, bank, archMats, wm, rm, makeSignMesh);
    } else if (b.style === 'villa') {
      grp = buildCourtyardVilla(b, idx, bank, archMats, wm, rm);
    } else if (b.style === 'apartment') {
      grp = buildClassicApartment(b, idx, bank, archMats, wm, rm);
    } else {
      grp = buildCommercialBuilding(b, bank, archMats, wm, rm, emeraldMat, makeSignMesh);
    }

    grp.position.set(b.x, 0, b.z);
    if (b.facing === 'west') grp.rotation.y = Math.PI / 2;
    else if (b.facing === 'east') grp.rotation.y = -Math.PI / 2;
    else if (b.facing === 'south') grp.rotation.y = Math.PI;
    cityGroup.add(grp);
  });

  // --- 2. Stocked Open Market Stalls & Evening Billboards in Bozor District ---
  const stallAwningColors = [0xdc2626, 0x0e7490, 0xd97706, 0x16a34a, 0x9333ea];
  const stallXs = [104, 114, 124, 134, 144, 154];
  stallXs.forEach((sx, idx) => {
    const awMat = new THREE.MeshStandardMaterial({
      color: stallAwningColors[idx % stallAwningColors.length],
      roughness: 0.85,
    });
    disposables.push(awMat);
    const stall = buildMarketStall(bank, archMats, awMat, idx);
    stall.position.set(sx, 0, 45.2);
    cityGroup.add(stall);
  });

  const bb1 = buildBillboardPylon(
    bank,
    archMats,
    makeSignMesh(5.8, 1.9, 'YANGI BOZOR', 'Har kuni 07:00 - 22:00', '#0f172a', '#22d3ee'),
  );
  bb1.position.set(94, 0, 48.2);
  bb1.rotation.y = 0.25;
  cityGroup.add(bb1);

  const bb2 = buildBillboardPylon(
    bank,
    archMats,
    makeSignMesh(5.8, 1.9, 'TOSHKENT CITY', 'Zamonaviy Ferma Shahri', '#1e1b4b', '#fbbf24'),
  );
  bb2.position.set(94, 0, 118);
  bb2.rotation.y = -0.35;
  cityGroup.add(bb2);

  // Marked Parking Bay Lines at Bozor North Apron
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9 });
  disposables.push(lineMat);
  const lineGeo = bank.track(new THREE.PlaneGeometry(0.16, 4.6));
  lineGeo.rotateX(-Math.PI / 2);
  for (let px = 104; px <= 152; px += 4.8) {
    const bar = new THREE.Mesh(lineGeo, lineMat);
    bar.position.set(px, 0.068, 21.8);
    bar.renderOrder = 7;
    cityGroup.add(bar);
  }

  // --- 3. Bog' (Central City Park): Animated Fountain, Gazebo, Pond Pier, Playground & Flower Beds ---
  const fountain = buildAnimatedFountainPlaza(bank, archMats);
  fountain.root.position.set(26, 0, 77);
  cityGroup.add(fountain.root);

  const gazebo = buildParkGazebo(bank, archMats, tealRoofMat);
  gazebo.position.set(43.5, 0, 77);
  cityGroup.add(gazebo);

  const pier = buildPondPier(bank, archMats);
  pier.position.set(23.5, 0, 91.5);
  cityGroup.add(pier);

  const playground = buildPlayground(bank, archMats, redCrossMat, emeraldMat);
  playground.position.set(55, 0, 104.5);
  cityGroup.add(playground);

  // Instanced Colorful Tulip/Rose Flower Beds around the Park & Mosque
  const flowerGeo = bank.track(new THREE.DodecahedronGeometry(0.26, 0));
  const flowerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });
  const flowerCoords: Array<[number, number]> = [];
  for (let i = 0; i < 64; i++) {
    const ang = (i / 64) * Math.PI * 2;
    flowerCoords.push([26 + Math.cos(ang) * 6.5, 77 + Math.sin(ang) * 6.5]);
  }
  for (let x = 22; x <= 48; x += 2.2) {
    flowerCoords.push([x, 81.2], [x, 82.0]);
  }
  for (let z = 88; z <= 112; z += 2.4) {
    flowerCoords.push([110, z], [148, z]);
  }
  const flowers = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCoords.length);
  const fDummy = new THREE.Object3D();
  const fColor = new THREE.Color();
  const fPalette = [0xef4444, 0xfacc15, 0xec4899, 0xf97316, 0xa855f7, 0xf8fafc];
  flowerCoords.forEach(([fx, fz], i) => {
    fDummy.position.set(fx + Math.sin(i * 3.1) * 0.25, 0.22, fz + Math.cos(i * 2.3) * 0.25);
    const sc = 0.8 + (i % 4) * 0.16;
    fDummy.scale.set(sc, sc * 0.72, sc);
    fDummy.updateMatrix();
    flowers.setMatrixAt(i, fDummy.matrix);
    fColor.setHex(fPalette[i % fPalette.length]);
    flowers.setColorAt(i, fColor);
  });
  flowers.instanceMatrix.needsUpdate = true;
  if (flowers.instanceColor) flowers.instanceColor.needsUpdate = true;
  flowers.computeBoundingSphere();
  cityGroup.add(flowers);
  disposables.push(flowerMat);

  // Ornamental Park & District Trees framing the 4 city blocks
  const parkTreePositions: Array<[number, number, number]> = [
    [22, 81.5, 0.9], [31, 81.5, 1.05], [38, 76, 0.85], [49, 77, 1.1],
    [101, 51, 0.9], [158, 51, 0.95], [100, 22, 1.0], [159, 22, 1.05],
    [109, 86, 1.15], [149, 86, 1.15], [109, 114, 1.05], [149, 114, 1.05],
    [11, 122, 0.95], [48, 122, 1.0], [28, 146, 0.9], [46, 146, 1.0],
    [94, 126, 1.0], [165, 126, 1.0],
  ];
  parkTreePositions.forEach(([tx, tz, sc], i) => {
    const t = i % 3 === 0 ? buildCypressTree(bank, archMats, sc * 0.95) : buildFruitTree(bank, archMats, sc * 1.1);
    t.position.set(tx, 0, tz);
    t.rotation.y = i * 1.1;
    cityGroup.add(t);
  });

  // Classic Ornate Wrought-Iron Street Lamps across avenues
  const lampLocations: Array<[number, number]> = [
    [95, 58.6], [116, 58.6], [138, 58.6], [162, 58.6],
    [95, 49.4], [120, 49.4], [148, 49.4],
    [167.2, 76], [167.2, 102], [167.2, 128], [167.2, 152],
    [20, 157.2], [50, 157.2], [80, 157.2], [112, 157.2], [144, 157.2],
    [22, 109.8], [46, 109.8], [72, 109.8],
    [118, 108], [140, 108], [32, 74], [32, 82],
    [14, 58.6], [30, 58.6], [49, 58.6], [67, 58.6],
  ];
  for (const [lx, lz] of lampLocations) {
    const lamp = new THREE.Group();
    lamp.position.set(lx, 0, lz);
    addCyl(lamp, bank, ironMat, 0, 0.25, 0, 0.2, 0.5, false, true);
    addCyl(lamp, bank, ironMat, 0, 2.2, 0, 0.065, 3.9, true, true);
    const bulb = new THREE.Mesh(bank.unitSphere, lampBulbMat);
    bulb.position.y = 4.35;
    bulb.scale.setScalar(0.24);
    const hat = new THREE.Mesh(bank.unitCone6, ironMat);
    hat.position.y = 4.62;
    hat.scale.set(0.32, 0.18, 0.32);
    lamp.add(bulb, hat);
    cityGroup.add(lamp);
  }

  // --- 4. Moving AI City Traffic Fleet ---
  const loopWest: Array<[number, number]> = [
    [-4, 54],
    [84, 54],
    [84, 114],
    [-4, 114],
  ];
  const loopEast: Array<[number, number]> = [
    [84, 54],
    [172, 54],
    [172, 162],
    [84, 162],
  ];
  const loopGrand: Array<[number, number]> = [
    [-4, 8],
    [84, 8],
    [84, 162],
    [-4, 162],
  ];

  const trafficSpecs: Array<{
    kind: 'sedan' | 'suv' | 'truck' | 'ambulance';
    color: number;
    loop: Array<[number, number]>;
    startSeg: number;
    startT: number;
    speed: number;
  }> = [
    { kind: 'sedan', color: 0xef4444, loop: loopWest, startSeg: 0, startT: 0.25, speed: 6.8 },
    { kind: 'suv', color: 0x1e293b, loop: loopWest, startSeg: 1, startT: 0.45, speed: 6.2 },
    { kind: 'sedan', color: 0x2563eb, loop: loopWest, startSeg: 2, startT: 0.65, speed: 6.6 },
    { kind: 'ambulance', color: 0xffffff, loop: loopWest, startSeg: 3, startT: 0.3, speed: 7.4 },
    { kind: 'truck', color: 0xe2e8f0, loop: loopEast, startSeg: 0, startT: 0.35, speed: 5.2 },
    { kind: 'sedan', color: 0x16a34a, loop: loopEast, startSeg: 1, startT: 0.25, speed: 6.5 },
    { kind: 'suv', color: 0xf59e0b, loop: loopEast, startSeg: 2, startT: 0.55, speed: 6.0 },
    { kind: 'sedan', color: 0xf8fafc, loop: loopEast, startSeg: 3, startT: 0.4, speed: 6.4 },
    { kind: 'truck', color: 0x0284c7, loop: loopGrand, startSeg: 0, startT: 0.6, speed: 5.8 },
    { kind: 'sedan', color: 0x7c3aed, loop: loopGrand, startSeg: 2, startT: 0.3, speed: 7.0 },
  ];

  const trafficAgents: CityTrafficAgent[] = trafficSpecs.map((spec) => {
    const built = buildCityTrafficVehicle(
      bank,
      spec.kind,
      spec.color,
      glassDayMat,
      ironMat,
      headlightMat,
      redCrossMat,
      disposables,
    );
    cityGroup.add(built.root);
    const a = spec.loop[spec.startSeg];
    const b = spec.loop[(spec.startSeg + 1) % spec.loop.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.max(0.01, Math.hypot(dx, dz));
    const rightX = -dz / len;
    const rightZ = dx / len;
    const laneOff = 2.05;
    const px = THREE.MathUtils.lerp(a[0], b[0], spec.startT) + rightX * laneOff;
    const pz = THREE.MathUtils.lerp(a[1], b[1], spec.startT) + rightZ * laneOff;
    const hdg = Math.atan2(dx, dz);
    built.root.position.set(px, 0.06, pz);
    built.root.rotation.y = hdg;
    return {
      mesh: built.root,
      wheels: built.wheels,
      waypoints: spec.loop,
      segIdx: spec.startSeg,
      t: spec.startT,
      speed: spec.speed,
      maxSpeed: spec.speed,
      x: px,
      z: pz,
      heading: hdg,
      laneOffset: laneOff,
    };
  });

  return {
    cityGroup,
    glowMats: { windowMat, lampBulbMat, domeAccentMat, signMats, headlightMat },
    fountainSpray: fountain.spray,
    trafficAgents,
    dispose: () => {
      bank.dispose();
      disposables.forEach((d) => d.dispose());
    },
  };
}

/**
 * Timurid Pointed-Arch City Entrance Gate spanning road_town_south.
 */
function buildCityEntranceArch(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  makeSign: (w: number, h: number, t: string, s: string, bg: string, acc: string) => THREE.Mesh,
): THREE.Group {
  const grp = new THREE.Group();
  // Real pointed arch cutout spanning local Z (rotated along road)
  const archWall = new THREE.Mesh(bank.getPointedArch(12.2, 8.6, 8.6, 6.2, 1.5, true), mats.trimMat);
  archWall.rotation.y = Math.PI / 2;
  archWall.castShadow = true;
  archWall.receiveShadow = true;
  grp.add(archWall);

  // Turquoise ornamental arch spandrel inlay
  const archTrim = new THREE.Mesh(bank.getPointedArch(10.6, 7.6, 8.5, 6.15, 1.62, false), mats.domeMat);
  archTrim.rotation.y = Math.PI / 2;
  grp.add(archTrim);

  // Stepped brick piers, side mini-domes & golden finials
  for (const sz of [-5.25, 5.25]) {
    addBox(grp, bank, mats.plinthMat, 0, 0.7, sz, 2.2, 1.4, 2.2, true);
    addBox(grp, bank, mats.brickMat, 0, 4.9, sz, 1.85, 7.0, 1.85, true);
    addBox(grp, bank, mats.trimMat, 0, 8.6, sz, 2.2, 0.5, 2.2);
    const dome = new THREE.Mesh(bank.miniDomeLathe, mats.domeMat);
    dome.position.set(0, 8.85, sz);
    dome.scale.set(0.88, 1.15, 0.88);
    dome.castShadow = true;
    grp.add(dome);
    addCyl(grp, bank, mats.goldMat, 0, 10.65, sz, 0.08, 0.9, false, true);
    const orb = new THREE.Mesh(bank.unitSphere, mats.goldMat);
    orb.position.set(0, 11.15, sz);
    orb.scale.setScalar(0.18);
    grp.add(orb);
    // Warm entrance lantern sconce
    for (const sx of [-1.05, 1.05]) {
      const s = new THREE.Mesh(bank.unitSphere, mats.lampBulbMat);
      s.position.set(sx, 5.2, sz);
      s.scale.setScalar(0.18);
      grp.add(s);
    }
  }

  // Stepped central cornice crest
  addBox(grp, bank, mats.trimMat, 0, 8.85, 0, 1.9, 0.55, 12.6, true);
  addBox(grp, bank, mats.domeMat, 0, 9.28, 0, 1.5, 0.35, 8.6);

  const archSignF = makeSign(5.6, 1.1, 'XUSH KELIBSIZ', 'MARKAZIY SHAHAR', '#0e7490', '#fbbf24');
  archSignF.rotation.y = Math.PI / 2;
  archSignF.position.set(0.96, 7.6, 0);
  const archSignB = makeSign(5.6, 1.1, 'XUSH KELIBSIZ', 'MARKAZIY SHAHAR', '#0e7490', '#fbbf24');
  archSignB.rotation.y = -Math.PI / 2;
  archSignB.position.set(-0.96, 7.6, 0);
  grp.add(archSignF, archSignB);
  return grp;
}

/**
 * Grand Samarkand-Inspired Jome Masjidi with real pointed Pishtaq arch,
 * LatheGeometry bulbous ribbed dome, flanking arched colonnade galleries,
 * twin tapered minarets with corbeled balconies, and domed tahoratxona pavilion.
 */
function buildMosqueComplex(
  b: TownBuildingDef,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  makeSign: (w: number, h: number, t: string, s: string, bg: string, acc: string) => THREE.Mesh,
): THREE.Group {
  const grp = new THREE.Group();
  const baseH = 0.55;
  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, 0, b.width + 1.8, baseH, b.depth + 1.8, false, true);
  addBox(grp, bank, wallMat, 0, baseH + b.height * 0.5, 0, b.width, b.height, b.depth, true, true);
  addCornerPilastersAndBands(grp, bank, mats, b.width, b.depth, b.height, baseH, [4.6]);

  // Stepped turquoise parapet frieze
  addBox(grp, bank, mats.domeMat, 0, baseH + b.height + 0.52, 0, b.width + 0.4, 0.36, b.depth + 0.4);

  // High Cylindrical Drum with Arched Clerestory Windows + Bulbous LatheGeometry Ribbed Dome
  const drumBaseY = baseH + b.height + 0.7;
  addCyl(grp, bank, mats.trimMat, 0, drumBaseY + 1.65, 0, 5.75, 3.3, true);
  addCyl(grp, bank, mats.domeMat, 0, drumBaseY + 3.05, 0, 5.9, 0.65);
  const glowRing = new THREE.Mesh(bank.track(new THREE.TorusGeometry(5.95, 0.14, 6, 28)), mats.domeAccentMat);
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = drumBaseY + 3.45;
  grp.add(glowRing);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const cw = buildDetailedWindow(bank, mats, 0.95, 1.5, { arched: true });
    cw.position.set(Math.sin(a) * 5.78, drumBaseY + 1.75, Math.cos(a) * 5.78);
    cw.rotation.y = a;
    grp.add(cw);
  }

  const mainDome = new THREE.Mesh(bank.domeLathe, mats.domeMat);
  mainDome.position.y = drumBaseY + 3.2;
  mainDome.scale.set(5.6, 5.9, 5.6);
  mainDome.castShadow = true;
  grp.add(mainDome);

  // Golden finial spire & crescent
  addCyl(grp, bank, mats.goldMat, 0, drumBaseY + 12.2, 0, 0.12, 2.8, false, true);
  const crescent = new THREE.Mesh(bank.track(new THREE.TorusGeometry(0.48, 0.09, 8, 16, Math.PI * 1.45)), mats.goldMat);
  crescent.position.y = drumBaseY + 13.7;
  crescent.rotation.z = Math.PI * 0.7;
  grp.add(crescent);

  // 4 Secondary Corner Mini-Domes on Octagonal Drums
  for (const cx of [-7.0, 7.0]) {
    for (const cz of [-5.4, 5.4]) {
      addCyl(grp, bank, mats.trimMat, cx, baseH + b.height + 1.05, cz, 1.9, 1.0, false, true);
      const mini = new THREE.Mesh(bank.miniDomeLathe, mats.domeMat);
      mini.position.set(cx, baseH + b.height + 1.5, cz);
      mini.scale.set(1.85, 2.15, 1.85);
      mini.castShadow = true;
      grp.add(mini);
      addCyl(grp, bank, mats.goldMat, cx, baseH + b.height + 4.3, cz, 0.06, 0.7, false, true);
    }
  }

  // Grand Sculpted Pishtaq Portal with Real Pointed Arch Cutout (facing local -Z)
  const frontZ = -b.depth * 0.5;
  const pishtaq = new THREE.Mesh(bank.getPointedArch(8.6, b.height + 3.6, 5.4, 7.2, 2.2, true), mats.trimMat);
  pishtaq.position.set(0, baseH, frontZ - 1.0);
  pishtaq.castShadow = true;
  grp.add(pishtaq);

  const pishtaqInlay = new THREE.Mesh(bank.getPointedArch(7.6, b.height + 2.8, 5.3, 7.1, 2.32, false), mats.domeMat);
  pishtaqInlay.position.set(0, baseH, frontZ - 1.0);
  grp.add(pishtaqInlay);

  // Recessed glowing arched portal door inside Pishtaq
  addBox(grp, bank, mats.darkWoodMat, 0, baseH + 2.8, frontZ - 0.15, 4.4, 5.6, 0.3);
  addBox(grp, bank, mats.windowMat, 0, baseH + 3.2, frontZ - 0.24, 3.2, 4.2, 0.14);
  // Wide front staircase
  for (let s = 0; s < 3; s++) {
    addBox(grp, bank, mats.trimMat, 0, 0.1 + s * 0.18, frontZ - 2.9 + s * 0.45, 7.2 - s * 0.6, 0.2, 0.5);
  }

  // Flanking arched gallery windows on front, sides, and back
  populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 + 0.04, [-6.8, 6.8], baseH + 4.4, 2.0, 3.6, { arched: true });
  populateWallWindows(grp, bank, mats, 'left', b.width * 0.5 + 0.04, [-4.2, 0, 4.2], baseH + 4.4, 1.8, 3.4, { arched: true });
  populateWallWindows(grp, bank, mats, 'right', b.width * 0.5 + 0.04, [-4.2, 0, 4.2], baseH + 4.4, 1.8, 3.4, { arched: true });
  populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.04, [-6.2, 0, 6.2], baseH + 4.4, 1.9, 3.4, { arched: true });

  // Twin Tapered Minarets with Corbeled Sharafa Balconies, Open Lanterns & Bulbous Caps
  for (const mx of [-14, 14]) {
    addCyl(grp, bank, mats.plinthMat, mx, 1.2, 10, 1.75, 2.4, true, true);
    addCyl(grp, bank, mats.domeMat, mx, 2.65, 10, 1.62, 0.55);
    const shaft = new THREE.Mesh(bank.track(new THREE.CylinderGeometry(0.92, 1.38, 17.5, 16)), wallMat);
    shaft.position.set(mx, 11.6, 10);
    shaft.castShadow = true;
    grp.add(shaft);
    // Decorative turquoise bands up shaft
    for (const by of [6.5, 11.5, 16.0]) {
      addCyl(grp, bank, mats.domeMat, mx, by, 10, 1.32 - (by - 6.5) * 0.025, 0.55);
    }
    // Corbeled balcony
    addCyl(grp, bank, mats.trimMat, mx, 18.8, 10, 1.55, 0.7, true);
    addCyl(grp, bank, mats.ironMat, mx, 19.45, 10, 1.58, 0.45);
    // Open glowing lantern rotunda + onion dome cap
    addCyl(grp, bank, mats.windowMat, mx, 21.1, 10, 0.78, 2.4);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      addCyl(grp, bank, mats.trimMat, mx + Math.sin(a) * 0.92, 21.1, 10 + Math.cos(a) * 0.92, 0.1, 2.6, false, true);
    }
    const tipDome = new THREE.Mesh(bank.miniDomeLathe, mats.domeMat);
    tipDome.position.set(mx, 22.35, 10);
    tipDome.scale.set(1.08, 2.25, 1.08);
    grp.add(tipDome);
    addCyl(grp, bank, mats.goldMat, mx, 25.3, 10, 0.09, 1.2, false, true);
  }

  // Sculpted Domed Courtyard Ablution Pavilion (Tahoratxona)
  const pavZ = frontZ - 6.0;
  const hovuz = buildCourtyardHovuz(bank, mats);
  hovuz.position.set(0, 0, pavZ);
  grp.add(hovuz);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addCyl(grp, bank, mats.trimMat, Math.cos(a) * 2.1, 1.85, pavZ + Math.sin(a) * 2.1, 0.13, 3.6, true, true);
  }
  const pavDome = new THREE.Mesh(bank.miniDomeLathe, mats.domeMat);
  pavDome.position.set(0, 3.65, pavZ);
  pavDome.scale.set(2.35, 1.8, 2.35);
  grp.add(pavDome);

  const sign = makeSign(5.6, 1.15, b.labelUz ?? 'JOME MASJIDI', '', '#0c4a6e', '#fbbf24');
  sign.position.set(0, b.height + 1.8, frontZ - 2.25);
  sign.rotation.y = Math.PI;
  grp.add(sign);

  return grp;
}

/**
 * Grand Covered Uzbek Bazaar with Real Pointed-Arch Colonnade Arcade,
 * Ribbed Samarkand Central Dome, Side Toqi Domes & Clerestory Drum.
 */
function buildGrandBazaarHall(
  b: TownBuildingDef,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  makeSign: (w: number, h: number, t: string, s: string, bg: string, acc: string) => THREE.Mesh,
): THREE.Group {
  const grp = new THREE.Group();
  const baseH = 0.45;
  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, 0, b.width + 1.2, baseH, b.depth + 1.2, false, true);
  addBox(grp, bank, wallMat, 0, baseH + b.height * 0.5, 0, b.width, b.height, b.depth, true, true);
  addCornerPilastersAndBands(grp, bank, mats, b.width, b.depth, b.height, baseH, [4.8]);

  // Decorative parapet crenellations around roof edge
  for (let cx = -b.width * 0.46; cx <= b.width * 0.46; cx += 2.2) {
    addBox(grp, bank, mats.domeMat, cx, baseH + b.height + 0.65, -b.depth * 0.5 - 0.12, 0.85, 0.55, 0.25);
    addBox(grp, bank, mats.domeMat, cx, baseH + b.height + 0.65, b.depth * 0.5 + 0.12, 0.85, 0.55, 0.25);
  }

  // Central Drum + Bulbous Turquoise Dome + Side Toqi Domes
  const roofY = baseH + b.height + 0.45;
  addCyl(grp, bank, mats.trimMat, 0, roofY + 1.0, 0, 5.3, 2.0, true);
  const mainDome = new THREE.Mesh(bank.domeLathe, mats.domeMat);
  mainDome.position.y = roofY + 1.9;
  mainDome.scale.set(5.2, 4.4, 5.2);
  mainDome.castShadow = true;
  grp.add(mainDome);
  addCyl(grp, bank, mats.goldMat, 0, roofY + 8.3, 0, 0.12, 1.5, false, true);

  for (const sx of [-7.9, 7.9]) {
    addCyl(grp, bank, mats.trimMat, sx, roofY + 0.6, 0, 2.8, 1.2);
    const sideDome = new THREE.Mesh(bank.miniDomeLathe, mats.domeMat);
    sideDome.position.set(sx, roofY + 1.15, 0);
    sideDome.scale.set(2.7, 2.5, 2.7);
    sideDome.castShadow = true;
    grp.add(sideDome);
  }

  // Real Pointed-Arch Front Colonnade Arcade (facing local -Z)
  const frontZ = -b.depth * 0.5;
  for (let i = -3; i <= 3; i++) {
    const ax = i * 3.3;
    const archBay = new THREE.Mesh(bank.getPointedArch(3.4, 5.0, 2.4, 3.8, 0.65), mats.trimMat);
    archBay.position.set(ax, baseH, frontZ - 1.55);
    archBay.castShadow = true;
    grp.add(archBay);
  }
  addBox(grp, bank, mats.domeMat, 0, baseH + 5.15, frontZ - 1.1, b.width + 0.4, 0.36, 2.4);

  // Arched glowing market windows along front, sides & back
  populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 + 0.04, [-8.4, -4.2, 0, 4.2, 8.4], baseH + 2.4, 2.2, 3.1, { arched: true });
  populateWallWindows(grp, bank, mats, 'left', b.width * 0.5 + 0.04, [-4.4, 0, 4.4], baseH + 3.2, 1.9, 2.8, { arched: true });
  populateWallWindows(grp, bank, mats, 'right', b.width * 0.5 + 0.04, [-4.4, 0, 4.4], baseH + 3.2, 1.9, 2.8, { arched: true });
  populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.04, [-8.0, -3.0, 3.0, 8.0], baseH + 3.2, 2.0, 2.8, { arched: true });

  const sign = makeSign(8.4, 1.75, b.labelUz ?? 'BOZOR', 'MARKAZIY SAVDO PAVILIONI', '#0e7490', '#fbbf24');
  sign.position.set(0, baseH + 6.4, frontZ - 1.55);
  sign.rotation.y = Math.PI;
  grp.add(sign);

  return grp;
}

/**
 * Neoclassical H-Wing Town Hall Palace with Fluted Columns, Pediment,
 * Clock Tower with Round Clock Dials & LatheGeometry Cupola.
 */
function buildTownHallComplex(
  b: TownBuildingDef,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  makeSign: (w: number, h: number, t: string, s: string, bg: string, acc: string) => THREE.Mesh,
): THREE.Group {
  const grp = new THREE.Group();
  const baseH = 0.55;
  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, 0, b.width + 1.4, baseH, b.depth + 1.4, false, true);
  // Central higher pavilion + recessed side wings
  addBox(grp, bank, wallMat, 0, baseH + b.height * 0.5, 0, b.width * 0.56, b.height, b.depth + 0.8, true, true);
  for (const sx of [-1, 1]) {
    const wingW = b.width * 0.25;
    const wingH = b.height * 0.86;
    addBox(grp, bank, wallMat, sx * (b.width * 0.39), baseH + wingH * 0.5, 0.35, wingW, wingH, b.depth - 0.8, true, true);
    addCornerPilastersAndBands(grp, bank, mats, wingW, b.depth - 0.8, wingH, baseH, [3.4]);
    const wRoof = new THREE.Mesh(bank.getHipRoof(wingW, b.depth - 0.8, 1.35, 0.35), roofMat);
    wRoof.position.set(sx * (b.width * 0.39), baseH + wingH + 0.35, 0.35);
    wRoof.castShadow = true;
    grp.add(wRoof);
  }
  addCornerPilastersAndBands(grp, bank, mats, b.width * 0.56, b.depth + 0.8, b.height, baseH, [3.7]);

  // Portico Columns + Grand Stairs + Triangular Pediment (facing local -Z)
  const frontZ = -(b.depth + 0.8) * 0.5;
  for (let s = 0; s < 3; s++) {
    addBox(grp, bank, mats.trimMat, 0, 0.1 + s * 0.18, frontZ - 2.6 + s * 0.42, 8.6 - s * 0.7, 0.2, 0.48);
  }
  for (const cx of [-3.4, -1.15, 1.15, 3.4]) {
    addBox(grp, bank, mats.plinthMat, cx, baseH + 0.25, frontZ - 1.55, 0.72, 0.5, 0.72);
    addCyl(grp, bank, mats.trimMat, cx, baseH + (b.height - 0.5) * 0.5 + 0.25, frontZ - 1.55, 0.28, b.height - 0.5, true);
    addBox(grp, bank, mats.trimMat, cx, baseH + b.height - 0.08, frontZ - 1.55, 0.78, 0.26, 0.78);
  }
  addBox(grp, bank, mats.trimMat, 0, baseH + b.height + 0.18, frontZ - 1.0, 9.2, 0.45, 2.5);
  const ped = new THREE.Mesh(bank.getGableRoof(8.8, 1.6, 2.1, 0.25), roofMat);
  ped.position.set(0, baseH + b.height + 0.42, frontZ - 1.5);
  ped.castShadow = true;
  grp.add(ped);

  // Clock Drum + Clock Faces + LatheGeometry Cupola
  const tY = baseH + b.height + 0.45;
  addCyl(grp, bank, mats.trimMat, 0, tY + 1.45, 0, 2.15, 2.9, true);
  // 4 round clock faces
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    const dial = new THREE.Mesh(bank.unitCyl, mats.windowMat);
    dial.rotation.x = Math.PI / 2;
    dial.rotation.z = a;
    dial.position.set(Math.sin(a) * 2.18, tY + 1.6, Math.cos(a) * 2.18);
    dial.scale.set(0.72, 0.1, 0.72);
    grp.add(dial);
  }
  const cupola = new THREE.Mesh(bank.miniDomeLathe, mats.domeMat);
  cupola.position.y = tY + 2.85;
  cupola.scale.set(2.2, 2.4, 2.2);
  cupola.castShadow = true;
  grp.add(cupola);
  addCyl(grp, bank, mats.goldMat, 0, tY + 6.0, 0, 0.08, 1.5, false, true);

  // Framed windows on ALL 4 facades
  populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 + 0.44, [-2.4, 2.4], baseH + 2.1, 1.25, 1.6, { arched: true });
  populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 + 0.44, [-2.4, 0, 2.4], baseH + 5.2, 1.25, 1.6, { pediment: true });
  populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.44, [-2.4, 0, 2.4], baseH + 2.1, 1.25, 1.6);
  populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.44, [-2.4, 0, 2.4], baseH + 5.2, 1.25, 1.6);
  for (const sx of [-1, 1]) {
    populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 - 0.71, [sx * (b.width * 0.39)], baseH + 2.1, 1.35, 1.6, { arched: true });
    populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 - 0.71, [sx * (b.width * 0.39)], baseH + 4.8, 1.25, 1.45, { pediment: true });
  }
  populateWallWindows(grp, bank, mats, 'left', b.width * 0.515 + 0.04, [-1.5, 1.8], baseH + 2.4, 1.2, 1.5);
  populateWallWindows(grp, bank, mats, 'right', b.width * 0.515 + 0.04, [-1.5, 1.8], baseH + 2.4, 1.2, 1.5);

  const sign = makeSign(6.2, 1.1, b.labelUz ?? 'HOKIMIYAT', "SHAHAR MA'MURIYATI", '#0f766e', '#fde68a');
  sign.position.set(0, baseH + 4.1, frontZ - 1.82);
  sign.rotation.y = Math.PI;
  grp.add(sign);
  return grp;
}

/**
 * Multi-Wing Modern-Classic Medical Center with Stepped Tower,
 * Cantilevered Emergency Canopy, Rooftop Helipad & Louvered Windows.
 */
function buildHospitalComplex(
  b: TownBuildingDef,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  redMat: THREE.Material,
  makeSign: (w: number, h: number, t: string, s: string, bg: string, acc: string) => THREE.Mesh,
): THREE.Group {
  const grp = new THREE.Group();
  const baseH = 0.45;
  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, 0, b.width + 1.0, baseH, b.depth + 1.0, false, true);
  // Central taller core + stepped side wings
  addBox(grp, bank, wallMat, 0, baseH + (b.height + 1.4) * 0.5, 0, b.width * 0.46, b.height + 1.4, b.depth + 0.6, true, true);
  addCornerPilastersAndBands(grp, bank, mats, b.width * 0.46, b.depth + 0.6, b.height + 1.4, baseH, [3.4, 6.2]);
  for (const sx of [-1, 1]) {
    const ww = b.width * 0.3;
    addBox(grp, bank, wallMat, sx * (b.width * 0.35), baseH + b.height * 0.5, 0.25, ww, b.height, b.depth - 0.5, true, true);
    addBox(grp, bank, roofMat, sx * (b.width * 0.35), baseH + b.height + 0.25, 0.25, ww + 0.35, 0.45, b.depth - 0.2);
  }
  addBox(grp, bank, roofMat, 0, baseH + b.height + 1.65, 0, b.width * 0.46 + 0.5, 0.5, b.depth + 1.0);

  // Rooftop Helipad Pad & Red Cross Turret
  addCyl(grp, bank, mats.plinthMat, 4.2, baseH + b.height + 0.52, 0.25, 2.0, 0.14);
  const heliRing = new THREE.Mesh(bank.track(new THREE.RingGeometry(1.3, 1.55, 24)), mats.goldMat);
  heliRing.rotation.x = -Math.PI / 2;
  heliRing.position.set(4.2, baseH + b.height + 0.62, 0.25);
  grp.add(heliRing);

  const frontZ = -(b.depth + 0.6) * 0.5;
  // Emergency Canopy Portico with Illuminated Fascia
  addBox(grp, bank, mats.trimMat, 0, 3.45, frontZ - 1.65, 6.8, 0.42, 3.4, true);
  addBox(grp, bank, redMat, 0, 3.68, frontZ - 3.3, 6.8, 0.18, 0.16);
  for (const px of [-2.9, 2.9]) {
    addBox(grp, bank, mats.ironMat, px, 1.72, frontZ - 3.0, 0.28, 3.45, 0.28, true);
  }

  // Illuminated Red Cross Emblem
  addBox(grp, bank, redMat, 0, baseH + 6.9, frontZ - 0.18, 0.72, 2.25, 0.28);
  addBox(grp, bank, redMat, 0, baseH + 6.9, frontZ - 0.18, 2.25, 0.72, 0.28);

  // Glass Entry & Framed Windows on All 4 Sides
  addBox(grp, bank, mats.glassMat, 0, baseH + 1.45, frontZ - 0.04, 3.4, 2.8, 0.12);
  populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 - 0.46, [-4.8, 4.8], baseH + 2.2, 1.6, 1.45, { glow: true });
  populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 - 0.46, [-4.8, 4.8], baseH + 5.0, 1.6, 1.45, { glow: true });
  populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 + 0.34, [-1.8, 1.8], baseH + 5.0, 1.4, 1.45);
  populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.04, [-4.8, 4.8], baseH + 2.2, 1.6, 1.45);
  populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.04, [-4.8, 4.8], baseH + 5.0, 1.6, 1.45);
  populateWallWindows(grp, bank, mats, 'left', b.width * 0.5 + 0.04, [-1.8, 1.8], baseH + 2.2, 1.4, 1.4);
  populateWallWindows(grp, bank, mats, 'right', b.width * 0.5 + 0.04, [-1.8, 1.8], baseH + 2.2, 1.4, 1.4);

  const sign = makeSign(5.4, 1.0, b.labelUz ?? 'SHIFOXONA', 'TEZ YORDAM 103', '#991b1b', '#fecaca');
  sign.position.set(0, 4.08, frontZ - 3.38);
  sign.rotation.y = Math.PI;
  grp.add(sign);
  return grp;
}

/**
 * Winged Classic Schoolhouse with Projecting Entry Gable, Roof Dormers,
 * Clock Bell Turret, Flagpole & Framed Windows on All 4 Facades.
 */
function buildSchoolComplex(
  b: TownBuildingDef,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  makeSign: (w: number, h: number, t: string, s: string, bg: string, acc: string) => THREE.Mesh,
): THREE.Group {
  const grp = new THREE.Group();
  const baseH = 0.45;
  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, 0, b.width + 1.0, baseH, b.depth + 1.0, false, true);
  addBox(grp, bank, wallMat, 0, baseH + b.height * 0.5, 0, b.width, b.height, b.depth, true, true);
  addCornerPilastersAndBands(grp, bank, mats, b.width, b.depth, b.height, baseH, [3.5]);

  // Projecting central entry pavilion
  const frontZ = -b.depth * 0.5;
  addBox(grp, bank, wallMat, 0, baseH + b.height * 0.5, frontZ - 0.65, 5.2, b.height, 1.3, true);
  const entryRoof = new THREE.Mesh(bank.getGableRoof(5.4, 2.8, 2.0, 0.35), roofMat);
  entryRoof.position.set(0, baseH + b.height + 0.32, frontZ - 0.25);
  entryRoof.castShadow = true;
  grp.add(entryRoof);

  // Main pitched terracotta roof + 2 dormer windows
  const roof = new THREE.Mesh(bank.getHipRoof(b.width, b.depth, 2.6, 0.55), roofMat);
  roof.position.y = baseH + b.height + 0.35;
  roof.castShadow = true;
  grp.add(roof);
  for (const dx of [-4.4, 4.4]) {
    const dormer = buildRoofDormer(bank, mats, roofMat, 1.65, 1.4, 1.85);
    dormer.position.set(dx, baseH + b.height + 0.72, frontZ + 1.65);
    grp.add(dormer);
  }

  // Sculpted Bell/Clock Turret with Spire
  const turY = baseH + b.height + 2.4;
  addBox(grp, bank, mats.trimMat, 0, turY + 1.0, 0, 2.5, 2.1, 2.5, true);
  const turRoof = new THREE.Mesh(bank.unitCone4, roofMat);
  turRoof.rotation.y = Math.PI / 4;
  turRoof.position.set(0, turY + 2.8, 0);
  turRoof.scale.set(2.05, 1.65, 2.05);
  grp.add(turRoof);
  addCyl(grp, bank, mats.goldMat, 0, turY + 3.9, 0, 0.08, 0.9, false, true);

  // Arched front door & windows on ALL 4 facades
  addBox(grp, bank, mats.darkWoodMat, 0, baseH + 1.45, frontZ - 1.32, 2.2, 2.9, 0.16);
  for (const wy of [baseH + 2.0, baseH + 4.9]) {
    populateWallWindows(grp, bank, mats, 'front', b.depth * 0.5 + 0.04, [-5.2, -3.2, 3.2, 5.2], wy, 1.35, 1.5, { shutterMat: mats.shutterGreenMat });
    populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.04, [-5.2, -2.6, 0, 2.6, 5.2], wy, 1.35, 1.5);
    populateWallWindows(grp, bank, mats, 'left', b.width * 0.5 + 0.04, [-2.0, 2.0], wy, 1.35, 1.5);
    populateWallWindows(grp, bank, mats, 'right', b.width * 0.5 + 0.04, [-2.0, 2.0], wy, 1.35, 1.5);
  }

  // Flagpole & courtyard flower beds
  addCyl(grp, bank, mats.ironMat, 5.8, 4.1, frontZ - 2.6, 0.075, 8.2, true, true);
  const ball = new THREE.Mesh(bank.unitSphere, mats.goldMat);
  ball.position.set(5.8, 8.3, frontZ - 2.6);
  ball.scale.setScalar(0.18);
  grp.add(ball);
  const flagMat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.7 });
  addBox(grp, bank, flagMat, 4.85, 7.6, frontZ - 2.6, 1.85, 0.95, 0.06);

  const fBed = buildFlowerBed(bank, mats, 3.8, 1.4);
  fBed.position.set(-4.6, 0, frontZ - 2.2);
  grp.add(fBed);

  const sign = makeSign(5.6, 1.0, b.labelUz ?? 'MAKTAB', "1-UMUMTA'LIM MAKTABI", '#1e3a8a', '#fbbf24');
  sign.position.set(0, baseH + 3.6, frontZ - 1.42);
  sign.rotation.y = Math.PI;
  grp.add(sign);
  return grp;
}

/**
 * Richly Sculpted Uzbek-European Courtyard Villa ("Hovli"):
 * - Multi-volume L-shaped / stepped 2-story house with projecting bay wing, columned porch,
 *   hip+gable roof, dormer window, brick chimney, spindle wrought-iron balcony, & framed shuttered windows on ALL 4 sides.
 * - Multi-zone enclosed courtyard: cobblestone driveway, lawn beds, stepping-stone path,
 *   detailed tiled garage, authentic Uzbek Topchan Ayvon pergola with carpet/cushions/teapot/grapevines,
 *   octagonal hovuzcha fountain, brick tandir/BBQ alcove, cypress & fruit trees, flower beds,
 *   wrought-iron spear-tipped fence with lantern piers & ornate open darvoza gate!
 */
function buildCourtyardVilla(
  b: TownBuildingDef,
  idx: number,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const cw = b.courtyardW ?? 20;
  const cd = b.courtyardD ?? 24;
  const hw = cw * 0.5;
  const hd = cd * 0.5;
  const shutterPalette = [mats.shutterBlueMat, mats.shutterGreenMat, mats.shutterBrownMat];
  const shutterMat = shutterPalette[idx % shutterPalette.length];
  const flipSide = idx % 2 === 1;
  const sideSign = flipSide ? -1 : 1;

  // --- A. Multi-Zone Courtyard Ground Surfaces (strict Y steps, zero Z-fighting) ---
  addBox(grp, bank, mats.stonePathMat, 0, 0.06, 0, cw, 0.12, cd, false, true);
  // Lush lawn bed framing garden side
  addBox(grp, bank, mats.lawnMat, sideSign * (hw - 4.4), 0.125, -2.5, 7.6, 0.06, 13.0, false, true);
  addBox(grp, bank, mats.lawnMat, 0, 0.125, hd - 2.3, cw - 2.0, 0.06, 3.6, false, true);
  // Decorative cobblestone driveway lane leading from open gate straight to garage
  const garX = -sideSign * (hw - 3.6);
  addBox(grp, bank, mats.plinthMat, garX, 0.128, -hd + 4.4, 4.6, 0.05, 8.8, false, true);
  // Stepping stone path from front gate to main porch steps
  for (let pz = -hd + 1.4; pz <= -2.0; pz += 1.35) {
    addBox(grp, bank, mats.trimMat, 0, 0.145, pz, 1.85, 0.06, 0.72, false, true);
  }

  // --- B. Sculpted Multi-Volume Villa Core (L-Shaped / Stepped Massing) ---
  const houseZ = 3.2;
  const baseH = 0.5;
  const bw = b.width;
  const bd = b.depth;
  const bh = b.height;

  // Stepped stone foundation plinth
  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, houseZ, bw + 0.9, baseH, bd + 0.9, true, true);
  // Main 2-story villa body
  addBox(grp, bank, wallMat, 0, baseH + bh * 0.5, houseZ, bw, bh, bd, true, true);
  addCornerPilastersAndBands(grp, bank, mats, bw, bd, bh, baseH, [3.25]);

  // Projecting front gable bay wing on one side for genuine L-shape architectural depth
  const bayW = bw * 0.42;
  const bayD = 2.15;
  const bayX = -sideSign * (bw * 0.25);
  const bayZ = houseZ - bd * 0.5 - bayD * 0.45;
  addBox(grp, bank, mats.plinthMat, bayX, baseH * 0.5, bayZ, bayW + 0.6, baseH, bayD + 0.5);
  addBox(grp, bank, wallMat, bayX, baseH + (bh + 0.3) * 0.5, bayZ, bayW, bh + 0.3, bayD, true, true);
  addCornerPilastersAndBands(grp, bank, mats, bayW, bayD, bh + 0.3, baseH, [3.25]);
  const bayRoof = new THREE.Mesh(bank.getGableRoof(bayW, bayD + 1.8, 2.0, 0.38), roofMat);
  bayRoof.position.set(bayX, baseH + bh + 0.62, bayZ + 0.8);
  bayRoof.castShadow = true;
  grp.add(bayRoof);

  // Main hipped tile roof with overhanging eaves + dormer window + brick chimney
  const mainRoof = new THREE.Mesh(bank.getHipRoof(bw, bd, 3.0, 0.6), roofMat);
  mainRoof.position.set(0, baseH + bh + 0.35, houseZ);
  mainRoof.castShadow = true;
  grp.add(mainRoof);

  const dormer = buildRoofDormer(bank, mats, roofMat, 1.7, 1.45, 1.85);
  dormer.position.set(sideSign * 2.2, baseH + bh + 0.72, houseZ - bd * 0.5 + 1.55);
  grp.add(dormer);

  const chimney = buildChimney(bank, mats, 2.4);
  chimney.position.set(sideSign * (bw * 0.3), baseH + bh + 1.35, houseZ + 1.6);
  grp.add(chimney);

  // Covered Columned Entry Porch (Ayvon) beside projecting bay + Staircase
  const porchX = sideSign * (bw * 0.22);
  const fZ = houseZ - bd * 0.5;
  addBox(grp, bank, mats.plinthMat, porchX, baseH * 0.5, fZ - 1.3, 4.4, baseH, 2.6, true, true);
  for (let s = 0; s < 3; s++) {
    addBox(grp, bank, mats.trimMat, porchX, 0.08 + s * 0.16, fZ - 2.9 + s * 0.38, 3.0, 0.18, 0.42);
  }
  for (const cx of [-1.75, 1.75]) {
    addBox(grp, bank, mats.plinthMat, porchX + cx, baseH + 0.3, fZ - 2.25, 0.56, 0.6, 0.56);
    addCyl(grp, bank, mats.trimMat, porchX + cx, baseH + 1.9, fZ - 2.25, 0.18, 2.7, true);
    addBox(grp, bank, mats.trimMat, porchX + cx, baseH + 3.3, fZ - 2.25, 0.52, 0.2, 0.52);
  }
  // Ornate wrought-iron balcony ABOVE entry porch
  const balcony = buildIronBalcony(bank, mats, 4.4, 2.4, true);
  balcony.rotation.y = Math.PI;
  balcony.position.set(porchX, baseH + 3.4, fZ - 0.05);
  grp.add(balcony);

  // Carved double entry door + French balcony door + flanking porch lanterns
  addBox(grp, bank, mats.darkWoodMat, porchX, baseH + 1.25, fZ - 0.06, 1.65, 2.4, 0.16);
  addBox(grp, bank, mats.trimMat, porchX, baseH + 2.52, fZ - 0.1, 2.0, 0.18, 0.2);
  const fDoor = buildDetailedWindow(bank, mats, 1.55, 2.05, { arched: true });
  fDoor.position.set(porchX, baseH + 4.65, fZ - 0.05);
  fDoor.rotation.y = Math.PI;
  grp.add(fDoor);
  for (const lx of [-1.15, 1.15]) {
    const sconce = new THREE.Mesh(bank.unitSphere, mats.lampBulbMat);
    sconce.position.set(porchX + lx, baseH + 1.95, fZ - 0.16);
    sconce.scale.setScalar(0.11);
    grp.add(sconce);
  }

  // Detailed Shuttered Mullioned Windows on ALL 4 Facades (bay front, rear, left, right) + Flowerboxes
  const bayFrontZ = bayZ - bayD * 0.5;
  populateWallWindows(grp, bank, mats, 'front', -bayFrontZ + 0.03, [bayX], baseH + 1.9, 1.85, 1.55, { shutterMat, pediment: true });
  populateWallWindows(grp, bank, mats, 'front', -bayFrontZ + 0.03, [bayX], baseH + 4.85, 1.65, 1.45, { shutterMat, arched: true });
  populateWallWindows(grp, bank, mats, 'back', houseZ + bd * 0.5 + 0.04, [-3.2, 0, 3.2], baseH + 2.0, 1.45, 1.4, { shutterMat });
  populateWallWindows(grp, bank, mats, 'back', houseZ + bd * 0.5 + 0.04, [-3.2, 0, 3.2], baseH + 4.85, 1.45, 1.35, { shutterMat });
  populateWallWindows(grp, bank, mats, 'left', bw * 0.5 + 0.04, [houseZ - 2.1, houseZ + 2.1], baseH + 2.0, 1.4, 1.4, { shutterMat });
  populateWallWindows(grp, bank, mats, 'left', bw * 0.5 + 0.04, [houseZ - 2.1, houseZ + 2.1], baseH + 4.85, 1.4, 1.35, { shutterMat });
  populateWallWindows(grp, bank, mats, 'right', bw * 0.5 + 0.04, [houseZ - 2.1, houseZ + 2.1], baseH + 2.0, 1.4, 1.4, { shutterMat });
  populateWallWindows(grp, bank, mats, 'right', bw * 0.5 + 0.04, [houseZ - 2.1, houseZ + 2.1], baseH + 4.85, 1.4, 1.35, { shutterMat });

  // Charming terracotta flowerboxes below bay front windows & golden roof ridge finials
  for (const fy of [baseH + 1.0, baseH + 3.98]) {
    const fBox = buildWindowFlowerBox(bank, mats, 1.65);
    fBox.position.set(bayX, fy, bayFrontZ - 0.14);
    grp.add(fBox);
  }
  const ridgeFin1 = new THREE.Mesh(bank.unitSphere, mats.goldMat);
  ridgeFin1.position.set(bayX, baseH + bh + 2.75, bayZ - bayD * 0.35);
  ridgeFin1.scale.setScalar(0.16);
  grp.add(ridgeFin1);

  // Decorative terracotta entryway flower pots flanking the carved front door
  for (const px of [-1.2, 1.2]) {
    addCyl(grp, bank, mats.terracottaPotMat, porchX + px, baseH + 0.24, fZ - 1.95, 0.22, 0.48, true);
    const bush = new THREE.Mesh(bank.unitOcta, mats.hedgeMat);
    bush.position.set(porchX + px, baseH + 0.65, fZ - 1.95);
    bush.scale.set(0.32, 0.36, 0.32);
    grp.add(bush);
    const bloom = new THREE.Mesh(bank.unitOcta, idx % 2 === 0 ? mats.flowerRedMat : mats.flowerPinkMat);
    bloom.position.set(porchX + px + 0.06, baseH + 0.88, fZ - 1.95);
    bloom.scale.setScalar(0.13);
    grp.add(bloom);
  }

  // Ornamental timber floral arbor spanning the villa walkway
  const arborZ = -hd + 3.2;
  for (const ax of [-1.55, 1.55]) {
    addBox(grp, bank, mats.darkWoodMat, ax, 1.35, arborZ, 0.14, 2.7, 0.14, true);
    addBox(grp, bank, mats.hedgeMat, ax, 1.6, arborZ, 0.24, 1.6, 0.24);
  }
  addBox(grp, bank, mats.woodMat, 0, 2.72, arborZ, 3.6, 0.14, 0.9, true);
  addBox(grp, bank, mats.hedgeMat, 0, 2.86, arborZ, 3.4, 0.22, 0.86);
  for (let fi = -2; fi <= 2; fi++) {
    const fl = new THREE.Mesh(bank.unitOcta, fi % 2 === 0 ? mats.flowerPinkMat : mats.flowerYellowMat);
    fl.position.set(fi * 0.62, 2.98, arborZ + (fi % 2 === 0 ? 0.2 : -0.2));
    fl.scale.setScalar(0.16);
    grp.add(fl);
  }

  // --- C. Detailed Pitched-Roof Private Garage ---
  const garZ = -2.2;
  addBox(grp, bank, mats.plinthMat, garX, 0.16, garZ, 4.9, 0.32, 6.4, true, true);
  addBox(grp, bank, wallMat, garX, 1.75, garZ, 4.6, 2.9, 6.0, true, true);
  const gRoof = new THREE.Mesh(bank.getGableRoof(4.8, 6.2, 1.35, 0.32), roofMat);
  gRoof.position.set(garX, 3.22, garZ);
  gRoof.castShadow = true;
  grp.add(gRoof);
  // Paneled garage door with frame & side horizontal rib seams
  addBox(grp, bank, mats.trimMat, garX, 1.32, garZ - 3.04, 3.5, 2.45, 0.12);
  for (let ry = 0.55; ry <= 2.15; ry += 0.4) {
    addBox(grp, bank, mats.plinthMat, garX, ry, garZ - 3.09, 3.25, 0.04, 0.06);
  }
  const gSconce = new THREE.Mesh(bank.unitSphere, mats.lampBulbMat);
  gSconce.position.set(garX + 1.95, 2.35, garZ - 3.08);
  gSconce.scale.setScalar(0.11);
  grp.add(gSconce);

  // --- D. Authentic Uzbek Topchan / Ayvon Pergola Pavilion ---
  const ayvon = buildTopchanAyvon(bank, mats);
  ayvon.position.set(sideSign * (hw - 4.1), 0.12, -5.2);
  ayvon.rotation.y = sideSign > 0 ? -0.18 : 0.18;
  grp.add(ayvon);

  // --- E. Octagonal Hovuzcha Fountain + Brick Tandir + Flower Beds ---
  const hovuz = buildCourtyardHovuz(bank, mats);
  hovuz.position.set(sideSign * 3.0, 0.12, -8.8);
  grp.add(hovuz);

  const tandir = buildCourtyardTandir(bank, mats);
  tandir.position.set(-sideSign * (hw - 2.6), 0.12, 6.4);
  tandir.rotation.y = sideSign > 0 ? Math.PI / 2 : -Math.PI / 2;
  grp.add(tandir);

  const fb1 = buildFlowerBed(bank, mats, 4.4, 1.25);
  fb1.position.set(sideSign * (hw - 3.6), 0.12, -9.8);
  const fb2 = buildFlowerBed(bank, mats, 3.8, 1.15);
  fb2.position.set(porchX, 0.12, fZ - 3.6);
  grp.add(fb1, fb2);

  // --- F. Varied-Size Lush Cypress & Fruit Trees (with apples/oranges) ---
  const fruitTree1 = buildFruitTree(bank, mats, 1.28, mats.flowerRedMat);
  fruitTree1.position.set(sideSign * (hw - 2.2), 0.12, 3.2);
  const fruitTree2 = buildFruitTree(bank, mats, 0.78, mats.flowerYellowMat);
  fruitTree2.position.set(-sideSign * (hw - 2.5), 0.12, 9.2);
  const cyp1 = buildCypressTree(bank, mats, 1.24);
  cyp1.position.set(sideSign * (hw - 2.0), 0.12, -10.0);
  const cyp2 = buildCypressTree(bank, mats, 0.76);
  cyp2.position.set(-sideSign * 2.9, 0.12, -10.2);
  grp.add(fruitTree1, fruitTree2, cyp1, cyp2);

  // --- G. Ornate Perimeter Wall + Wrought-Iron Spear Fence + Open Darvoza Gate ---
  const wallH = 1.65;
  addBox(grp, bank, mats.plinthMat, 0, 0.2, hd, cw, 0.4, 0.42, true, true);
  addBox(grp, bank, mats.trimMat, 0, 0.4 + (wallH - 0.4) * 0.5, hd, cw, wallH - 0.4, 0.3, true, true);
  for (const sx of [-1, 1]) {
    addBox(grp, bank, mats.plinthMat, sx * hw, 0.2, 0, 0.42, 0.4, cd, true, true);
    addBox(grp, bank, mats.trimMat, sx * hw, 0.4 + (wallH - 0.4) * 0.5, 0, 0.3, wallH - 0.4, cd, true, true);
    // Corner ornate masonry pillars
    for (const sz of [-hd, hd]) {
      const p = buildFencePillar(bank, mats, 2.05, sz === -hd);
      p.position.set(sx * hw, 0, sz);
      grp.add(p);
    }
    // Side mid-pillars
    const mp = buildFencePillar(bank, mats, 1.9, false);
    mp.position.set(sx * hw, 0, 0);
    grp.add(mp);
  }

  // Front wrought-iron spear fence leaving 5.0m open Darvoza entrance
  const gateHalf = 2.5;
  const frontSegW = (cw - gateHalf * 2) * 0.5;
  for (const dir of [-1, 1]) {
    const fSeg = buildIronFenceSegment(bank, mats, frontSegW, 0.72, 0.92);
    fSeg.position.set(dir * (gateHalf + frontSegW * 0.5), 0, -hd);
    grp.add(fSeg);

    const gPillar = buildFencePillar(bank, mats, 2.35, true);
    gPillar.position.set(dir * gateHalf, 0, -hd);
    grp.add(gPillar);

    // Ornate carved gate leaf swung open inward cleanly
    const leaf = new THREE.Group();
    leaf.position.set(dir * (gateHalf - 0.1), 0, -hd + 0.15);
    leaf.rotation.y = dir * 1.15;
    addBox(leaf, bank, mats.ironMat, -dir * 1.1, 1.05, 0, 2.1, 1.75, 0.08, true);
    addBox(leaf, bank, mats.goldMat, -dir * 1.1, 1.05, 0, 1.45, 0.95, 0.11);
    grp.add(leaf);
  }

  // Subtle decorative steel arch beam spanning top of villa gate
  const gateArch = new THREE.Mesh(bank.getPointedArch(5.4, 1.1, 4.4, 0.65, 0.25), mats.ironMat);
  gateArch.position.set(0, 2.32, -hd);
  grp.add(gateArch);

  return grp;
}

/**
 * European-Classic 3-4 Story Apartment Building with Corner Bay Projections,
 * Ground-Floor Arched Shopfronts, Real Spindle Wrought-Iron Balconies & Mansard Dormers.
 */
function buildClassicApartment(
  b: TownBuildingDef,
  idx: number,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const floors = b.floors ?? 3;
  const baseH = 0.5;
  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, 0, b.width + 0.8, baseH, b.depth + 0.8, false, true);
  addBox(grp, bank, wallMat, 0, baseH + b.height * 0.5, 0, b.width, b.height, b.depth, true, true);
  const beltYs: number[] = [3.15];
  for (let f = 2; f < floors; f++) beltYs.push(3.15 + (f - 1) * 2.85);
  addCornerPilastersAndBands(grp, bank, mats, b.width, b.depth, b.height, baseH, beltYs);

  const frontZ = -b.depth * 0.5;
  // Projecting corner bays for sculptural depth
  for (const sx of [-1, 1]) {
    const bx = sx * (b.width * 0.34);
    addBox(grp, bank, wallMat, bx, baseH + b.height * 0.5, frontZ - 0.38, 3.3, b.height, 0.78, true);
    addBox(grp, bank, mats.trimMat, bx, baseH + b.height + 0.14, frontZ - 0.45, 3.6, 0.28, 0.96);
  }

  // Mansard-inspired sloped hipped roof + dormers + brick chimneys
  const mRoof = new THREE.Mesh(bank.getHipRoof(b.width, b.depth, 2.35, 0.48), roofMat);
  mRoof.position.y = baseH + b.height + 0.35;
  mRoof.castShadow = true;
  grp.add(mRoof);
  for (const dx of [-b.width * 0.26, 0, b.width * 0.26]) {
    const dm = buildRoofDormer(bank, mats, roofMat, 1.45, 1.25, 1.65);
    dm.position.set(dx, baseH + b.height + 0.58, frontZ + 1.4);
    grp.add(dm);
  }
  const ch = buildChimney(bank, mats, 1.8);
  ch.position.set(b.width * 0.32, baseH + b.height + 1.55, 1.2);
  grp.add(ch);

  // Ground-floor arched storefront arcade with striped awnings
  const awningMat = idx % 2 === 0 ? mats.domeMat : mats.terracottaPotMat;
  for (const sx of [-4.4, 0, 4.4]) {
    if (Math.abs(sx) > b.width * 0.36) continue;
    const isBay = Math.abs(sx) > 2;
    const zOff = isBay ? frontZ - 0.78 : frontZ - 0.04;
    addBox(grp, bank, mats.glassMat, sx, baseH + 1.35, zOff, 2.55, 2.5, 0.12);
    const aw = addBox(grp, bank, awningMat, sx, baseH + 2.75, zOff - 0.55, 2.75, 0.16, 1.15, true);
    aw.rotation.x = 0.22;
    const pot = new THREE.Mesh(bank.unitCyl, mats.terracottaPotMat);
    pot.position.set(sx + 1.5, baseH * 0.5 + 0.2, zOff - 0.35);
    pot.scale.set(0.22, 0.44, 0.22);
    grp.add(pot);
    const sh = new THREE.Mesh(bank.unitOcta, mats.hedgeMat);
    sh.position.set(sx + 1.5, baseH + 0.45, zOff - 0.35);
    sh.scale.set(0.3, 0.38, 0.3);
    grp.add(sh);
  }
  // Decorative gilded parapet medallions along apartment roof edge
  for (const mx of [-b.width * 0.34, 0, b.width * 0.34]) {
    const fin = new THREE.Mesh(bank.unitSphere, mats.goldMat);
    fin.position.set(mx, baseH + b.height + 0.55, frontZ - 0.48);
    fin.scale.setScalar(0.16);
    grp.add(fin);
  }

  // Upper floor framed French windows + REAL spindle wrought-iron balconies on ALL facades
  for (let fl = 2; fl <= floors; fl++) {
    const wy = baseH + 1.8 + (fl - 1) * 2.85;
    if (wy + 0.8 > b.height + baseH) continue;
    for (const wx of [-4.4, 0, 4.4]) {
      if (Math.abs(wx) > b.width * 0.38) continue;
      const isBay = Math.abs(wx) > 2;
      const zOff = isBay ? frontZ - 0.78 : frontZ - 0.04;
      const wObj = buildDetailedWindow(bank, mats, 1.4, 1.65, { arched: true, shutterMat: mats.shutterGreenMat });
      wObj.position.set(wx, wy, zOff);
      wObj.rotation.y = Math.PI;
      grp.add(wObj);

      const balc = buildIronBalcony(bank, mats, 2.25, 0.85, fl === 2 || wx === 0);
      balc.rotation.y = Math.PI;
      balc.position.set(wx, wy - 0.88, zOff - 0.02);
      grp.add(balc);
    }
    populateWallWindows(grp, bank, mats, 'back', b.depth * 0.5 + 0.04, [-4.2, 0, 4.2], wy, 1.3, 1.45);
    populateWallWindows(grp, bank, mats, 'left', b.width * 0.5 + 0.04, [-2.2, 2.2], wy, 1.25, 1.45);
    populateWallWindows(grp, bank, mats, 'right', b.width * 0.5 + 0.04, [-2.2, 2.2], wy, 1.25, 1.45);
  }
  return grp;
}

/**
 * Style-Specific Sculpted Commercial Buildings (Choyxona, Bank, Nonvoyxona, Market, Dorixona, Osh Markazi).
 */
function buildCommercialBuilding(
  b: TownBuildingDef,
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  wallMat: THREE.Material,
  roofMat: THREE.Material,
  emeraldMat: THREE.Material,
  makeSign: (w: number, h: number, t: string, s: string, bg: string, acc: string) => THREE.Mesh,
): THREE.Group {
  const grp = new THREE.Group();
  const sideFacing = b.facing === 'west' || b.facing === 'east';
  const localW = sideFacing ? b.depth : b.width;
  const localD = sideFacing ? b.width : b.depth;
  const floors = b.floors ?? 1;
  const baseH = 0.45;
  const frontZ = -localD * 0.5;

  addBox(grp, bank, mats.plinthMat, 0, baseH * 0.5, 0, localW + 0.7, baseH, localD + 0.7, false, true);
  addBox(grp, bank, wallMat, 0, baseH + b.height * 0.5, 0, localW, b.height, localD, true, true);
  addCornerPilastersAndBands(grp, bank, mats, localW, localD, b.height, baseH, floors >= 2 ? [3.45] : []);

  if (b.style === 'bank') {
    // Grand Classical Bank with columns & pediment
    addBox(grp, bank, roofMat, 0, baseH + b.height + 0.38, 0, localW + 0.4, 0.5, localD + 0.4);
    for (const cx of [-2.8, -0.95, 0.95, 2.8]) {
      addCyl(grp, bank, mats.trimMat, cx, baseH + b.height * 0.48, frontZ - 1.05, 0.28, b.height * 0.9, true);
    }
    const ped = new THREE.Mesh(bank.getGableRoof(localW * 0.85, 1.4, 1.7, 0.2), mats.trimMat);
    ped.position.set(0, baseH + b.height + 0.25, frontZ - 0.85);
    grp.add(ped);
  } else if (floors >= 3) {
    addBox(grp, bank, roofMat, 0, baseH + b.height + 0.4, 0, localW + 0.5, 0.65, localD + 0.5);
  } else {
    const r = new THREE.Mesh(bank.getHipRoof(localW, localD, 2.25, 0.48), roofMat);
    r.position.y = baseH + b.height + 0.32;
    r.castShadow = true;
    grp.add(r);
  }

  // Carved entry door + framed windows on ALL 4 facades
  addBox(grp, bank, mats.darkWoodMat, 0, baseH + 1.25, frontZ - 0.05, 1.65, 2.45, 0.14);
  populateWallWindows(grp, bank, mats, 'front', localD * 0.5 + 0.04, [-localW * 0.32, localW * 0.32], baseH + 1.9, 2.0, 1.55, { arched: b.style === 'cafe' || b.style === 'bakery' || b.style === 'restaurant' });
  populateWallWindows(grp, bank, mats, 'back', localD * 0.5 + 0.04, [-localW * 0.28, localW * 0.28], baseH + 1.9, 1.5, 1.4);
  populateWallWindows(grp, bank, mats, 'left', localW * 0.5 + 0.04, [0], baseH + 1.9, 1.5, 1.4);
  populateWallWindows(grp, bank, mats, 'right', localW * 0.5 + 0.04, [0], baseH + 1.9, 1.5, 1.4);
  if (floors >= 2) {
    populateWallWindows(grp, bank, mats, 'front', localD * 0.5 + 0.04, [-localW * 0.32, 0, localW * 0.32], baseH + 4.85, 1.45, 1.4, { shutterMat: mats.shutterBlueMat });
    populateWallWindows(grp, bank, mats, 'back', localD * 0.5 + 0.04, [-localW * 0.28, localW * 0.28], baseH + 4.85, 1.35, 1.35);
  }

  // Wooden Uzbek Ayvon Porch / Awning + Outdoor Cafe Tables with Umbrellas
  const isFood = b.style === 'cafe' || b.style === 'restaurant';
  if (isFood) {
    for (let px = -localW * 0.42; px <= localW * 0.42; px += localW * 0.28) {
      addCyl(grp, bank, mats.darkWoodMat, px, baseH + 1.55, frontZ - 1.95, 0.11, 3.1, true, true);
    }
    const ayv = addBox(grp, bank, mats.woodMat, 0, baseH + 3.15, frontZ - 1.15, localW - 0.3, 0.22, 2.35, true);
    ayv.rotation.x = 0.08;
    for (const tx of [-3.0, 3.0]) {
      const set = buildCafeTableSet(bank, mats, b.style === 'cafe' ? mats.domeMat : mats.terracottaPotMat);
      set.position.set(tx, 0, frontZ - 3.05);
      grp.add(set);
    }
  } else {
    const aw = addBox(grp, bank, roofMat, 0, baseH + 3.0, frontZ - 0.9, localW - 0.9, 0.18, 1.75, true);
    aw.rotation.x = 0.16;
  }

  if (b.style === 'bakery') {
    const ovenCh = buildChimney(bank, mats, 2.6);
    ovenCh.position.set(localW * 0.3, baseH + b.height + 0.85, 0.8);
    grp.add(ovenCh);
  }

  if (b.style === 'pharmacy') {
    addBox(grp, bank, emeraldMat, 0, baseH + 4.45, frontZ - 0.14, 0.45, 1.4, 0.18);
    addBox(grp, bank, emeraldMat, 0, baseH + 4.45, frontZ - 0.14, 1.4, 0.45, 0.18);
  }

  // Decorative terracotta potted shrubs & glowing lantern sconces flanking commercial doorway
  for (const px of [-1.25, 1.25]) {
    addCyl(grp, bank, mats.terracottaPotMat, px, baseH + 0.24, frontZ - 0.52, 0.2, 0.48, true);
    const shrub = new THREE.Mesh(bank.unitOcta, mats.hedgeMat);
    shrub.position.set(px, baseH + 0.62, frontZ - 0.52);
    shrub.scale.set(0.28, 0.34, 0.28);
    grp.add(shrub);
    const lamp = new THREE.Mesh(bank.unitSphere, mats.lampBulbMat);
    lamp.position.set(px * 1.1, baseH + 2.15, frontZ - 0.14);
    lamp.scale.setScalar(0.12);
    grp.add(lamp);
  }
  // Window flowerboxes under front upper-floor windows
  if (floors >= 2) {
    for (const wx of [-localW * 0.32, localW * 0.32]) {
      const fb = buildWindowFlowerBox(bank, mats, 1.3);
      fb.position.set(wx, baseH + 4.02, frontZ - 0.14);
      grp.add(fb);
    }
  }

  if (b.labelUz) {
    const signBg = b.style === 'pharmacy' ? '#065f46' : b.style === 'bank' ? '#0f172a' : '#7c2d12';
    const sign = makeSign(Math.min(5.2, localW - 2.0), 0.95, b.labelUz, '', signBg, '#fde68a');
    sign.position.set(0, baseH + 3.7, frontZ - (isFood ? 2.15 : 1.5));
    sign.rotation.y = Math.PI;
    grp.add(sign);
  }
  return grp;
}

/**
 * Detailed Open Market Stall loaded with colorful fruit & produce crates.
 */
function buildMarketStall(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  awningMat: THREE.Material,
  seed: number,
): THREE.Group {
  const grp = new THREE.Group();
  for (const px of [-2.0, 2.0]) {
    for (const pz of [-1.2, 1.2]) {
      addBox(grp, bank, mats.darkWoodMat, px, 1.25, pz, 0.12, 2.5, 0.12, true);
    }
  }
  addBox(grp, bank, mats.woodMat, 0, 0.46, 0, 4.2, 0.92, 1.6, true, true);
  const roof = addBox(grp, bank, awningMat, 0, 2.65, 0, 4.7, 0.16, 3.2, true);
  roof.rotation.x = 0.16;

  // Produce crates & colorful fruits (melons, apples, oranges)
  const produceMats = [mats.flowerRedMat, mats.flowerYellowMat, mats.lawnMat, mats.terracottaPotMat];
  for (let c = -1; c <= 1; c++) {
    addBox(grp, bank, mats.darkWoodMat, c * 1.15, 1.04, 0, 0.92, 0.24, 1.15);
    const pMat = produceMats[(seed + c + 4) % produceMats.length];
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        const fruit = new THREE.Mesh(bank.unitSphere, pMat);
        fruit.position.set(c * 1.15 + i * 0.24, 1.24, j * 0.28);
        fruit.scale.setScalar(0.14);
        grp.add(fruit);
      }
    }
  }
  return grp;
}

function buildBillboardPylon(bank: ArchGeometryBank, mats: ArchMaterials, signMesh: THREE.Mesh): THREE.Group {
  const grp = new THREE.Group();
  for (const px of [-2.1, 2.1]) {
    addCyl(grp, bank, mats.plinthMat, px, 0.22, 0, 0.28, 0.44, false, true);
    addCyl(grp, bank, mats.ironMat, px, 2.3, 0, 0.13, 4.4, true, true);
  }
  signMesh.position.y = 5.1;
  grp.add(signMesh);
  return grp;
}

function buildAnimatedFountainPlaza(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
): { root: THREE.Group; spray: THREE.Mesh } {
  const grp = new THREE.Group();
  addCyl(grp, bank, mats.stonePathMat, 0, 0.08, 0, 6.0, 0.16, false, false);
  const rim = new THREE.Mesh(bank.track(new THREE.TorusGeometry(2.5, 0.28, 10, 28)), mats.trimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.42;
  grp.add(rim);
  addCyl(grp, bank, mats.waterMat, 0, 0.28, 0, 2.4, 0.3);
  addCyl(grp, bank, mats.trimMat, 0, 1.05, 0, 0.36, 1.8, true);
  addCyl(grp, bank, mats.domeMat, 0, 1.85, 0, 1.12, 0.28);
  const spray = new THREE.Mesh(bank.track(new THREE.ConeGeometry(0.55, 1.25, 12)), mats.waterMat);
  spray.position.y = 2.48;
  grp.add(spray);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const bench = addBox(grp, bank, mats.woodMat, Math.cos(ang) * 4.4, 0.34, Math.sin(ang) * 4.4, 1.9, 0.14, 0.56, true);
    bench.rotation.y = -ang + Math.PI / 2;
    const leg = addBox(grp, bank, mats.ironMat, Math.cos(ang) * 4.4, 0.16, Math.sin(ang) * 4.4, 1.5, 0.28, 0.42);
    leg.rotation.y = -ang + Math.PI / 2;
    const bulb = new THREE.Mesh(bank.unitSphere, mats.lampBulbMat);
    bulb.position.set(Math.cos(ang) * 2.5, 0.72, Math.sin(ang) * 2.5);
    bulb.scale.setScalar(0.14);
    grp.add(bulb);
  }
  return { root: grp, spray };
}

function buildParkGazebo(bank: ArchGeometryBank, mats: ArchMaterials, roofMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  addCyl(grp, bank, mats.trimMat, 0, 0.18, 0, 3.55, 0.36, true, false);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    addCyl(grp, bank, mats.darkWoodMat, Math.cos(ang) * 2.85, 1.78, Math.sin(ang) * 2.85, 0.13, 3.1, true, true);
  }
  const roof = new THREE.Mesh(bank.unitCone6, roofMat);
  roof.position.y = 4.45;
  roof.scale.set(3.9, 2.35, 3.9);
  roof.castShadow = true;
  grp.add(roof);
  const finial = new THREE.Mesh(bank.unitSphere, mats.goldMat);
  finial.position.y = 5.7;
  finial.scale.setScalar(0.24);
  grp.add(finial);
  return grp;
}

function buildPondPier(bank: ArchGeometryBank, mats: ArchMaterials): THREE.Group {
  const grp = new THREE.Group();
  addBox(grp, bank, mats.woodMat, 2.2, 0.36, 0, 5.6, 0.18, 2.6, true, true);
  for (const px of [0.2, 2.2, 4.4]) {
    for (const pz of [-1.15, 1.15]) {
      addCyl(grp, bank, mats.darkWoodMat, px, 0.35, pz, 0.11, 1.4, true, true);
    }
  }
  return grp;
}

function buildPlayground(
  bank: ArchGeometryBank,
  mats: ArchMaterials,
  redMat: THREE.Material,
  greenMat: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const sandMat = new THREE.MeshStandardMaterial({ color: 0xe6cfa0, roughness: 0.96 });
  addBox(grp, bank, sandMat, 0, 0.07, 0, 8.6, 0.14, 6.2, false, true);
  addBox(grp, bank, mats.woodMat, -2.4, 1.1, -0.8, 1.6, 1.8, 1.6, true);
  const tRoof = new THREE.Mesh(bank.unitCone4, redMat);
  tRoof.rotation.y = Math.PI / 4;
  tRoof.position.set(-2.4, 2.5, -0.8);
  tRoof.scale.set(1.4, 1.0, 1.4);
  grp.add(tRoof);
  const slide = addBox(grp, bank, mats.goldMat, -2.4, 1.0, 1.1, 0.9, 0.15, 2.8, true);
  slide.rotation.x = 0.56;

  const topBar = addCyl(grp, bank, mats.ironMat, 1.8, 2.45, -1.0, 0.08, 3.6, true, true);
  topBar.rotation.z = Math.PI / 2;
  for (const sx of [0.2, 3.4]) {
    const leg1 = addCyl(grp, bank, mats.ironMat, sx, 1.25, -1.55, 0.065, 2.7, true, true);
    leg1.rotation.x = 0.25;
    const leg2 = addCyl(grp, bank, mats.ironMat, sx, 1.25, -0.45, 0.065, 2.7, true, true);
    leg2.rotation.x = -0.25;
  }
  for (const seatX of [1.2, 2.4]) {
    addBox(grp, bank, redMat, seatX, 0.72, -1.0, 0.55, 0.08, 0.3);
  }
  addBox(grp, bank, greenMat, 1.8, 0.32, 1.55, 0.3, 0.55, 0.45);
  const plank = addBox(grp, bank, mats.goldMat, 1.8, 0.62, 1.55, 3.2, 0.1, 0.35, true);
  plank.rotation.z = 0.18;
  return grp;
}

function buildCityTrafficVehicle(
  bank: ArchGeometryBank,
  kind: 'sedan' | 'suv' | 'truck' | 'ambulance',
  colorHex: number,
  glassMat: THREE.Material,
  wheelMat: THREE.Material,
  headlightMat: THREE.Material,
  redCrossMat: THREE.Material,
  disposables: Array<{ dispose: () => void }>,
): { root: THREE.Group; wheels: THREE.Object3D[] } {
  const root = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.32, metalness: 0.48 });
  disposables.push(bodyMat);
  const wheels: THREE.Object3D[] = [];

  if (kind === 'truck' || kind === 'ambulance') {
    const isAmb = kind === 'ambulance';
    const whiteMat = isAmb ? new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 }) : bodyMat;
    if (isAmb) disposables.push(whiteMat);
    addBox(root, bank, bodyMat, 0, 1.25, 1.55, 1.9, 1.75, 1.9, true);
    addBox(root, bank, whiteMat, 0, isAmb ? 1.38 : 1.58, -1.0, 2.05, isAmb ? 1.85 : 2.25, isAmb ? 3.2 : 3.6, true);
    addBox(root, bank, glassMat, 0, 1.62, 2.5, 1.68, 0.65, 0.1);
    if (isAmb) {
      addBox(root, bank, redCrossMat, 0, 1.15, -1.0, 2.1, 0.25, 3.0);
      const sirenMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 1.4 });
      disposables.push(sirenMat);
      addBox(root, bank, sirenMat, 0, 2.22, 1.7, 0.9, 0.18, 0.28);
    }
  } else {
    const h = kind === 'suv' ? 0.72 : 0.56;
    const len = kind === 'suv' ? 4.3 : 4.1;
    addBox(root, bank, bodyMat, 0, 0.58 + h * 0.2, 0, 1.85, h, len, true);
    addBox(root, bank, glassMat, 0, 1.18 + (kind === 'suv' ? 0.1 : 0), -0.18, 1.64, kind === 'suv' ? 0.72 : 0.56, len * 0.52);
    addBox(root, bank, bodyMat, 0, 1.5 + (kind === 'suv' ? 0.16 : -0.02), -0.18, 1.68, 0.12, len * 0.48);
  }

  const frontZ = kind === 'truck' || kind === 'ambulance' ? 2.52 : 2.1;
  for (const hx of [-0.66, 0.66]) {
    addBox(root, bank, headlightMat, hx, 0.75, frontZ, 0.32, 0.16, 0.08);
  }

  const wGeo = bank.track(new THREE.CylinderGeometry(0.36, 0.36, 0.26, 12));
  wGeo.rotateZ(Math.PI / 2);
  for (const [wx, wz] of [
    [-0.94, 1.35],
    [0.94, 1.35],
    [-0.94, -1.35],
    [0.94, -1.35],
  ] as const) {
    const w = new THREE.Mesh(wGeo, wheelMat);
    w.position.set(wx, 0.36, wz);
    root.add(w);
    wheels.push(w);
  }
  return { root, wheels };
}
