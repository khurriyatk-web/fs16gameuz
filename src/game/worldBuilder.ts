import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  FARM_SILO_POS,
  FIELD_CONFIGS,
  LIVESTOCK_COW_POS,
  LIVESTOCK_HORSE_POS,
  SELL_POINTS,
  SHOP_YARD_POS,
  WORLD_HALF_SIZE,
} from './constants';
import { disposeObject3D } from './models';
import {
  FUEL_STATION_POS,
  LIVESTOCK_ZONES,
  POND_POS,
  ROAD_SEGMENTS,
  TOWN_BUILDINGS,
  VALLEY_LAKES,
  sampleTerrainHeight,
} from './roads';
import {
  createContactShadowTexture,
  createCorrugatedMetalTexture,
  createMeadowTexture,
  createRoadTexture,
  createSpeedSignTexture,
} from './textures';

export interface WorldStaticHandles {
  beaconMeshes: THREE.Mesh[];
  zoneRings: THREE.Mesh[];
  waterMesh?: THREE.Mesh;
  waterMeshes?: THREE.Mesh[];
  dispose: () => void;
}

export function buildValleyWorld(
  scene: THREE.Scene,
  maxAniso: number,
): WorldStaticHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const beaconMeshes: THREE.Mesh[] = [];
  const zoneRings: THREE.Mesh[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const meadowTex = createMeadowTexture(maxAniso);
  const asphaltTex = createRoadTexture(maxAniso, false);
  const dirtTex = createRoadTexture(maxAniso, true);
  const redBarnTex = createCorrugatedMetalTexture('#991b1b', '#7f1d1d', maxAniso);
  const steelSiloTex = createCorrugatedMetalTexture('#cbd5e1', '#94a3b8', maxAniso);
  const shadowTex = createContactShadowTexture();
  const sign30Tex = createSpeedSignTexture('30', maxAniso);
  const sign50Tex = createSpeedSignTexture('50', maxAniso);
  const sign80Tex = createSpeedSignTexture('80', maxAniso);
  disposables.push(
    meadowTex,
    asphaltTex,
    dirtTex,
    redBarnTex,
    steelSiloTex,
    shadowTex,
    sign30Tex,
    sign50Tex,
    sign80Tex,
  );

  // 1. Extended 100x Valley Terrain Plane (4,320m x 4,320m) + Smooth Contoured Basins & Alpine Rim
  const groundGeo = new THREE.PlaneGeometry(WORLD_HALF_SIZE * 3.2, WORLD_HALF_SIZE * 3.2, 168, 168);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  const vColors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const hy = sampleTerrainHeight(vx, vz);
    posAttr.setY(i, hy);

    if (hy < -0.25) {
      cTmp.setHex(0x82724e);
    } else if (hy > 42) {
      cTmp.setHex(0xdbe4ee);
    } else if (hy > 18) {
      cTmp.setHex(0x8b8a78);
    } else if (hy > 4.2) {
      cTmp.setHex(0x9ab377);
    } else {
      const n = Math.sin(vx * 0.025) * Math.cos(vz * 0.025);
      cTmp.setHex(n > 0.1 ? 0xd9e8c8 : 0xc6dab4);
    }
    vColors[i * 3] = cTmp.r;
    vColors[i * 3 + 1] = cTmp.g;
    vColors[i * 3 + 2] = cTmp.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
  groundGeo.computeVertexNormals();

  const groundMat = new THREE.MeshStandardMaterial({
    map: meadowTex,
    vertexColors: true,
    roughness: 0.93,
    metalness: 0.01,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  worldGroup.add(groundMesh);
  disposables.push(groundGeo, groundMat);

  // 1b. Central Irrigation Pond (with shoreline stone ring) + Two Grand Valley Lakes
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x26646b,
    roughness: 0.08,
    metalness: 0.28,
    transparent: true,
    opacity: 0.88,
  });
  disposables.push(waterMat);

  const pondGeo = new THREE.CircleGeometry(1, 28);
  pondGeo.rotateX(-Math.PI / 2);
  pondGeo.scale(POND_POS.rx * 0.9, 1, POND_POS.rz * 0.9);
  const waterMesh = new THREE.Mesh(pondGeo, waterMat);
  waterMesh.position.set(POND_POS.x, 0.05, POND_POS.z);
  waterMesh.receiveShadow = true;
  worldGroup.add(waterMesh);
  waterMeshes.push(waterMesh);
  disposables.push(pondGeo);

  const pondRimGeo = new THREE.RingGeometry(0.86, 1.06, 28);
  pondRimGeo.rotateX(-Math.PI / 2);
  pondRimGeo.scale(POND_POS.rx, 1, POND_POS.rz);
  const pondRimMat = new THREE.MeshStandardMaterial({ color: 0x857456, roughness: 0.96 });
  const pondRim = new THREE.Mesh(pondRimGeo, pondRimMat);
  pondRim.position.set(POND_POS.x, 0.03, POND_POS.z);
  pondRim.receiveShadow = true;
  worldGroup.add(pondRim);
  disposables.push(pondRimGeo, pondRimMat);

  for (const lake of VALLEY_LAKES) {
    const lGeo = new THREE.CircleGeometry(1, 44);
    lGeo.rotateX(-Math.PI / 2);
    lGeo.scale(lake.rx * 0.92, 1, lake.rz * 0.92);
    const lMesh = new THREE.Mesh(lGeo, waterMat);
    lMesh.position.set(lake.x, -0.35, lake.z);
    lMesh.receiveShadow = true;
    worldGroup.add(lMesh);
    waterMeshes.push(lMesh);
    disposables.push(lGeo);
  }

  // 2. Pro Road & Highway Network from ROAD_SEGMENTS
  const railMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.35,
    metalness: 0.8,
  });
  const bollardMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 });
  const reflectorMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    emissive: 0xea580c,
    emissiveIntensity: 0.4,
  });
  disposables.push(railMat, bollardMat, reflectorMat);

  const roadTexCache = new Map<string, THREE.Texture>();
  const bollardPostGeos: THREE.BufferGeometry[] = [];
  const bollardCapGeos: THREE.BufferGeometry[] = [];

  const isInsideOtherRoadOrYard = (px: number, pz: number, ownerId: string): boolean => {
    // Exclude Farmyard, Shop apron, expanded City quarters, and Livestock farm
    if (px >= 1 && px <= 31 && pz >= 12 && pz <= 47) return true;
    if (px >= 36 && px <= 72 && pz >= 13 && pz <= 42) return true;
    if (px >= 1 && px <= 79 && pz >= 57 && pz <= 70) return true;
    if (px >= 1 && px <= 18 && pz >= 62 && pz <= 99) return true;
    if (px >= 88 && px <= 106 && pz >= 16 && pz <= 78) return true;
    if (px >= -86 && px <= -11 && pz >= 67 && pz <= 105) return true;

    for (const other of ROAD_SEGMENTS) {
      if (other.id === ownerId) continue;
      const hw = (other.orientation === 'ns' ? other.width : other.length) * 0.5 + 1.8;
      const hd = (other.orientation === 'ns' ? other.length : other.width) * 0.5 + 1.8;
      if (Math.abs(px - other.x) <= hw && Math.abs(pz - other.z) <= hd) return true;
    }
    return false;
  };

  for (const seg of ROAD_SEGMENTS) {
    const isDirt = seg.surface === 'dirt';
    const repeatY = Math.max(1, Math.round(seg.length / 9));
    const cacheKey = `${isDirt ? 'd' : 'a'}_${repeatY}`;
    let tex = roadTexCache.get(cacheKey);
    if (!tex) {
      tex = (isDirt ? dirtTex : asphaltTex).clone();
      tex.needsUpdate = true;
      tex.repeat.set(1, repeatY);
      roadTexCache.set(cacheKey, tex);
      disposables.push(tex);
    }

    const geo = new THREE.PlaneGeometry(seg.width, seg.length);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: isDirt ? 0.92 : 0.76,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const road = new THREE.Mesh(geo, mat);
    road.position.set(seg.x, isDirt ? 0.018 : 0.025, seg.z);
    road.rotation.y = seg.orientation === 'ew' ? Math.PI / 2 : 0;
    road.receiveShadow = true;
    worldGroup.add(road);
    disposables.push(geo, mat);

    // Roadside Reflector Bollards along asphalt highways (spaced efficiently for 2.7km network)
    if (!isDirt && seg.length >= 40) {
      const spacing = seg.length > 400 ? 64 : 24;
      const steps = Math.floor(seg.length / spacing);
      for (let i = -Math.floor(steps / 2); i <= Math.floor(steps / 2); i++) {
        const offsetAlong = i * spacing;
        for (const side of [-1, 1]) {
          const bx =
            seg.orientation === 'ns'
              ? seg.x + side * (seg.width * 0.5 + 0.65)
              : seg.x + offsetAlong;
          const bz =
            seg.orientation === 'ns'
              ? seg.z + offsetAlong
              : seg.z + side * (seg.width * 0.5 + 0.65);

          if (isInsideOtherRoadOrYard(bx, bz, seg.id)) continue;

          const postGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
          postGeo.translate(bx, 0.36, bz);
          bollardPostGeos.push(postGeo);

          const capGeo = new THREE.BoxGeometry(0.16, 0.12, 0.16);
          capGeo.translate(bx, 0.62, bz);
          bollardCapGeos.push(capGeo);
        }
      }
    }
  }

  if (bollardPostGeos.length > 0) {
    const mergedPosts = mergeGeometries(bollardPostGeos);
    for (const g of bollardPostGeos) g.dispose();
    if (mergedPosts) {
      const postsMesh = new THREE.Mesh(mergedPosts, bollardMat);
      postsMesh.castShadow = true;
      worldGroup.add(postsMesh);
    }
  }
  if (bollardCapGeos.length > 0) {
    const mergedCaps = mergeGeometries(bollardCapGeos);
    for (const g of bollardCapGeos) g.dispose();
    if (mergedCaps) {
      worldGroup.add(new THREE.Mesh(mergedCaps, reflectorMat));
    }
  }

  // Speed Limit Signs at Key Entrances (30 km/h Town, 50 km/h Central, 80 km/h Expressways)
  const signPoleGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.4, 8);
  const signFaceGeo = new THREE.CylinderGeometry(0.42, 0.42, 0.06, 18);
  const sign30Mat = new THREE.MeshStandardMaterial({ map: sign30Tex, roughness: 0.4 });
  const sign50Mat = new THREE.MeshStandardMaterial({ map: sign50Tex, roughness: 0.4 });
  const sign80Mat = new THREE.MeshStandardMaterial({ map: sign80Tex, roughness: 0.4 });
  disposables.push(signPoleGeo, signFaceGeo, sign30Mat, sign50Mat, sign80Mat);

  const addSpeedSign = (x: number, z: number, rotY: number, limit: 30 | 50 | 80) => {
    const grp = new THREE.Group();
    const pole = new THREE.Mesh(signPoleGeo, railMat);
    pole.position.y = 1.2;
    pole.castShadow = true;
    grp.add(pole);

    const mat = limit === 80 ? sign80Mat : limit === 50 ? sign50Mat : sign30Mat;
    const face = new THREE.Mesh(signFaceGeo, mat);
    face.rotation.x = Math.PI / 2;
    face.position.y = 2.25;
    grp.add(face);
    grp.position.set(x, 0, z);
    grp.rotation.y = rotY;
    worldGroup.add(grp);
  };

  addSpeedSign(-9.8, -12, 0, 50); // Leaving farmyard Northbound -> 50 km/h
  addSpeedSign(-9.8, 2.0, Math.PI, 30); // Entering farm/town zone -> 30 km/h
  addSpeedSign(-9.8, -118, 0, 80); // Entering outer expressway Northbound -> 80 km/h
  addSpeedSign(-9.8, 118, Math.PI, 80); // Entering outer expressway Southbound -> 80 km/h
  addSpeedSign(-24, -71.8, Math.PI / 2, 50); // North Hwy -> 50 km/h
  addSpeedSign(-120, -71.8, -Math.PI / 2, 80); // Outer West Expressway -> 80 km/h
  addSpeedSign(120, -71.8, Math.PI / 2, 80); // Outer East Expressway -> 80 km/h
  addSpeedSign(78.6, -12, -Math.PI / 2, 50); // East connector -> 50 km/h
  addSpeedSign(16, 49.4, Math.PI / 2, 30); // Shaharcha boulevard -> 30 km/h

  // 3. Farmyard Concrete Pad (East of Main Highway, South of Farm Ave) + Barn + Twin Silos + Fuel Station
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.85,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const padGeo = new THREE.PlaneGeometry(28, 32);
  padGeo.rotateX(-Math.PI / 2);
  const farmPad = new THREE.Mesh(padGeo, padMat);
  farmPad.position.set(16, 0.024, 30);
  farmPad.receiveShadow = true;
  worldGroup.add(farmPad);
  disposables.push(padGeo, padMat);

  const barn = buildBarnGroup(redBarnTex);
  barn.position.set(22, 0, 37);
  barn.rotation.y = Math.PI; // Double doors open cleanly North onto Farmyard pad
  worldGroup.add(barn);

  const siloGroup = buildSiloComplex(steelSiloTex);
  siloGroup.position.set(FARM_SILO_POS.x, 0, FARM_SILO_POS.z);
  worldGroup.add(siloGroup);

  const siloRing = createTriggerRing(FARM_SILO_POS.radius * 0.65, 0x22c55e);
  siloRing.position.set(FARM_SILO_POS.x, 0.04, FARM_SILO_POS.z + 4.5);
  worldGroup.add(siloRing);
  zoneRings.push(siloRing);

  // Farmyard Diesel Fuel Station
  const fuelStation = buildFuelStationGroup(railMat);
  fuelStation.position.set(FUEL_STATION_POS.x, 0, FUEL_STATION_POS.z);
  worldGroup.add(fuelStation);

  const fuelRing = createTriggerRing(FUEL_STATION_POS.radius * 0.62, 0xf59e0b);
  fuelRing.position.set(FUEL_STATION_POS.x + 2.8, 0.042, FUEL_STATION_POS.z);
  worldGroup.add(fuelRing);
  zoneRings.push(fuelRing);

  // 4. Machinery Shop Yard & Concrete Apron
  const shopPadGeo = new THREE.PlaneGeometry(34, 26);
  shopPadGeo.rotateX(-Math.PI / 2);
  const shopPad = new THREE.Mesh(shopPadGeo, padMat);
  shopPad.position.set(SHOP_YARD_POS.x, 0.024, SHOP_YARD_POS.z + 2);
  shopPad.receiveShadow = true;
  worldGroup.add(shopPad);
  disposables.push(shopPadGeo);

  const shopGroup = buildShopBuilding();
  shopGroup.position.set(SHOP_YARD_POS.x, 0, SHOP_YARD_POS.z + 10);
  worldGroup.add(shopGroup);

  // 4b. Expanded City Districts (Main Boulevard + West Downtown Plaza + East City Quarter + Fountain Plaza)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: 0xb6bec8,
    roughness: 0.88,
    metalness: 0.04,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const mainSidewalkGeo = new THREE.PlaneGeometry(76, 3.2);
  mainSidewalkGeo.rotateX(-Math.PI / 2);
  const sidewalk = new THREE.Mesh(mainSidewalkGeo, sidewalkMat);
  sidewalk.position.set(40, 0.028, 59.5);
  sidewalk.receiveShadow = true;
  worldGroup.add(sidewalk);

  const westSidewalkGeo = new THREE.PlaneGeometry(4.8, 38);
  westSidewalkGeo.rotateX(-Math.PI / 2);
  const westSidewalk = new THREE.Mesh(westSidewalkGeo, sidewalkMat);
  westSidewalk.position.set(3.8, 0.028, 79);
  westSidewalk.receiveShadow = true;
  worldGroup.add(westSidewalk);

  const eastSidewalkGeo = new THREE.PlaneGeometry(4.8, 58);
  eastSidewalkGeo.rotateX(-Math.PI / 2);
  const eastSidewalk = new THREE.Mesh(eastSidewalkGeo, sidewalkMat);
  eastSidewalk.position.set(90.5, 0.028, 47);
  eastSidewalk.receiveShadow = true;
  worldGroup.add(eastSidewalk);

  disposables.push(mainSidewalkGeo, westSidewalkGeo, eastSidewalkGeo, sidewalkMat);

  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const townWindowMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.35,
    roughness: 0.25,
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  const doorDarkMat = new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.8 });
  disposables.push(lampGlowMat, townWindowMat, trimWhiteMat, doorDarkMat);

  // City Streetlights across all 3 quarters
  const lampPoleGeos: THREE.BufferGeometry[] = [];
  const lampBulbGeos: THREE.BufferGeometry[] = [];
  const addStreetLamp = (lx: number, lz: number, armDirX: number, armDirZ: number) => {
    const post = new THREE.CylinderGeometry(0.06, 0.09, 4.3, 8);
    post.translate(lx, 2.15, lz);
    lampPoleGeos.push(post);

    const armLen = 0.95;
    const arm = new THREE.BoxGeometry(
      armDirX !== 0 ? armLen : 0.08,
      0.08,
      armDirZ !== 0 ? armLen : 0.08,
    );
    arm.translate(lx + armDirX * armLen * 0.45, 4.28, lz + armDirZ * armLen * 0.45);
    lampPoleGeos.push(arm);

    const bulb = new THREE.BoxGeometry(
      armDirX !== 0 ? 0.22 : 0.32,
      0.14,
      armDirZ !== 0 ? 0.22 : 0.32,
    );
    bulb.translate(lx + armDirX * armLen * 0.88, 4.2, lz + armDirZ * armLen * 0.88);
    lampBulbGeos.push(bulb);
  };

  for (const lx of [10, 22, 34, 46, 58, 70]) {
    addStreetLamp(lx, 58.7, 0, -1);
  }
  for (const lz of [70, 82, 94]) {
    addStreetLamp(3.2, lz, -1, 0);
  }
  for (const lz of [22, 36, 50, 64, 74]) {
    addStreetLamp(90.0, lz, -1, 0);
  }
  const mergedLampPoles = mergeGeometries(lampPoleGeos);
  for (const g of lampPoleGeos) g.dispose();
  if (mergedLampPoles) worldGroup.add(new THREE.Mesh(mergedLampPoles, railMat));

  const mergedLampBulbs = mergeGeometries(lampBulbGeos);
  for (const g of lampBulbGeos) g.dispose();
  if (mergedLampBulbs) worldGroup.add(new THREE.Mesh(mergedLampBulbs, lampGlowMat));

  // City Park Water Fountain Plaza at (26, 76)
  const fountainPlaza = buildCityFountainPlaza();
  fountainPlaza.position.set(26, 0, 76);
  worldGroup.add(fountainPlaza);

  // All Expanded City Buildings
  for (const b of TOWN_BUILDINGS) {
    const house = buildTownBuildingGroup(b, trimWhiteMat, doorDarkMat, townWindowMat);
    house.position.set(b.x, 0, b.z);
    worldGroup.add(house);
  }

  // 4c. Livestock Farm Complex (Chorvachilik va Otchilik Fermasi - South-West Valley)
  const livestockApronGeo = new THREE.PlaneGeometry(56, 7.5);
  livestockApronGeo.rotateX(-Math.PI / 2);
  const livestockApronMat = new THREE.MeshStandardMaterial({
    color: 0x8b775c,
    roughness: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const livestockApron = new THREE.Mesh(livestockApronGeo, livestockApronMat);
  livestockApron.position.set(-43, 0.022, 76.2);
  livestockApron.receiveShadow = true;
  worldGroup.add(livestockApron);
  disposables.push(livestockApronGeo, livestockApronMat);

  const horseStables = buildHorseStablesGroup(trimWhiteMat);
  horseStables.position.set(LIVESTOCK_ZONES.horseBarn.x, 0, LIVESTOCK_ZONES.horseBarn.z);
  worldGroup.add(horseStables);

  const horseRing = createTriggerRing(LIVESTOCK_HORSE_POS.radius * 0.52, 0xf59e0b);
  horseRing.position.set(LIVESTOCK_HORSE_POS.x, 0.045, LIVESTOCK_HORSE_POS.z);
  worldGroup.add(horseRing);
  zoneRings.push(horseRing);

  const cowBarn = buildCowBarnGroup(redBarnTex, steelSiloTex, trimWhiteMat);
  cowBarn.position.set(LIVESTOCK_ZONES.cowBarn.x, 0, LIVESTOCK_ZONES.cowBarn.z);
  worldGroup.add(cowBarn);

  const cowRing = createTriggerRing(LIVESTOCK_COW_POS.radius * 0.52, 0x38bdf8);
  cowRing.position.set(LIVESTOCK_COW_POS.x, 0.045, LIVESTOCK_COW_POS.z);
  worldGroup.add(cowRing);
  zoneRings.push(cowRing);

  const paddocksGroup = buildLivestockPaddocks();
  worldGroup.add(paddocksGroup);

  // 5. Six Regional Sell Points (Central + North, West & South Valley Hubs)
  for (const sp of SELL_POINTS) {
    const landmark = buildSellPointLandmark(sp.id, sp.accentHex, steelSiloTex);
    landmark.position.set(sp.x, 0, sp.z);
    if (sp.id === 'shimol_baza') landmark.rotation.y = Math.PI;
    else if (sp.id === 'garb_port') landmark.rotation.y = -Math.PI / 2;
    worldGroup.add(landmark);

    const ring = createTriggerRing(sp.triggerRadius * 0.62, sp.accentHex);
    ring.position.set(sp.x, 0.045, sp.z);
    worldGroup.add(ring);
    zoneRings.push(ring);
  }

  // 5b. Regional Scenic Outposts & Valley Wind Turbine Ridge (Panoramic Scale Landmarks)
  for (const [ox, oz] of [
    [-1060, -1040],
    [1060, -1040],
  ]) {
    const outPad = new THREE.Mesh(new THREE.PlaneGeometry(36, 30), padMat);
    outPad.rotation.x = -Math.PI / 2;
    outPad.position.set(ox, 0.022, oz);
    outPad.receiveShadow = true;
    worldGroup.add(outPad);

    const outBarn = buildBarnGroup(redBarnTex);
    outBarn.position.set(ox, 0, oz);
    worldGroup.add(outBarn);

    const outSilo = buildSiloComplex(steelSiloTex);
    outSilo.position.set(ox + 12, 0, oz - 4);
    worldGroup.add(outSilo);
  }

  const turbinePoleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.25 });
  const turbineGeos: THREE.BufferGeometry[] = [];
  const turbineCoords: Array<[number, number, number]> = [
    [-1120, -760, 0.4],
    [-1130, -420, 0.3],
    [-1120, -80, 0.45],
    [-1135, 280, 0.25],
    [-1125, 680, 0.35],
    [1120, -760, -0.4],
    [1130, -380, -0.35],
    [1120, 20, -0.3],
    [1135, 420, -0.45],
    [1125, 780, -0.25],
    [-480, -1120, 0.1],
    [480, -1120, -0.15],
  ];
  for (const [wx, wz, rot] of turbineCoords) {
    const wy = sampleTerrainHeight(wx, wz);
    const mast = new THREE.CylinderGeometry(0.65, 1.35, 36, 10);
    mast.translate(wx, wy + 18, wz);
    turbineGeos.push(mast);

    const nacelle = new THREE.BoxGeometry(2.4, 2.2, 5.2);
    nacelle.rotateY(rot);
    nacelle.translate(wx, wy + 36.2, wz);
    turbineGeos.push(nacelle);

    for (let b = 0; b < 3; b++) {
      const blade = new THREE.BoxGeometry(0.75, 15.5, 0.25);
      blade.translate(0, 8.0, 0);
      blade.rotateZ((b * Math.PI * 2) / 3 + rot);
      blade.rotateY(rot);
      blade.translate(wx + Math.sin(rot) * 2.6, wy + 36.2, wz + Math.cos(rot) * 2.6);
      turbineGeos.push(blade);
    }
  }
  const mergedTurbines = mergeGeometries(turbineGeos);
  for (const g of turbineGeos) g.dispose();
  if (mergedTurbines) {
    const tMesh = new THREE.Mesh(mergedTurbines, turbinePoleMat);
    tMesh.castShadow = true;
    worldGroup.add(tMesh);
    disposables.push(mergedTurbines, turbinePoleMat);
  }

  // 6. Field Corner L-Fences, Fieldstone Clusters & Field Number Signposts
  const postGeo = new THREE.CylinderGeometry(0.11, 0.13, 1.28, 8);
  const railBarGeo = new THREE.BoxGeometry(4.4, 0.09, 0.07);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x6b4c35, roughness: 0.9 });
  const rockGeo = new THREE.DodecahedronGeometry(0.45, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.94 });
  const signWoodMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 });
  const signBoardGeo = new THREE.BoxGeometry(1.15, 0.55, 0.08);
  const signBadgeGeo = new THREE.BoxGeometry(0.96, 0.14, 0.1);
  const signOwnedMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.5 });
  const signLockedMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  disposables.push(
    postGeo,
    railBarGeo,
    postMat,
    rockGeo,
    rockMat,
    signWoodMat,
    signBoardGeo,
    signBadgeGeo,
    signOwnedMat,
    signLockedMat,
  );

  for (let fi = 0; fi < FIELD_CONFIGS.length; fi++) {
    const fc = FIELD_CONFIGS[fi];
    const hx = fc.width / 2 + 1.45;
    const hz = fc.depth / 2 + 1.45;
    const corners: Array<[number, number, number, number]> = [
      [fc.centerX - hx, fc.centerZ - hz, 1, 1],
      [fc.centerX + hx, fc.centerZ - hz, -1, 1],
      [fc.centerX - hx, fc.centerZ + hz, 1, -1],
      [fc.centerX + hx, fc.centerZ + hz, -1, -1],
    ];

    for (let ci = 0; ci < corners.length; ci++) {
      const [cx, cz, dirX, dirZ] = corners[ci];
      for (const [px, pz] of [
        [cx, cz],
        [cx + dirX * 4.4, cz],
        [cx, cz + dirZ * 4.4],
      ]) {
        const post = new THREE.Mesh(postGeo, postMat);
        post.position.set(px, 0.64, pz);
        post.castShadow = true;
        worldGroup.add(post);
      }
      for (const ry of [0.46, 0.95]) {
        const railX = new THREE.Mesh(railBarGeo, postMat);
        railX.position.set(cx + dirX * 2.2, ry, cz);
        railX.castShadow = true;
        worldGroup.add(railX);

        const railZ = new THREE.Mesh(railBarGeo, postMat);
        railZ.rotation.y = Math.PI / 2;
        railZ.position.set(cx, ry, cz + dirZ * 2.2);
        railZ.castShadow = true;
        worldGroup.add(railZ);
      }

      const rock = new THREE.Mesh(rockGeo, rockMat);
      rock.position.set(cx - dirX * 0.65, 0.24, cz - dirZ * 0.65);
      rock.scale.set(1.2, 0.72, 0.95);
      rock.rotation.y = ci * 1.1 + fi;
      rock.castShadow = true;
      worldGroup.add(rock);
    }

    const signX = fc.centerX + hx - 2.2;
    const signZ = fc.centerZ + hz + 0.55;
    const signPost = new THREE.Mesh(postGeo, postMat);
    signPost.position.set(signX, 0.78, signZ);
    signPost.scale.y = 1.25;
    signPost.castShadow = true;
    worldGroup.add(signPost);

    const board = new THREE.Mesh(signBoardGeo, signWoodMat);
    board.position.set(signX, 1.38, signZ);
    board.castShadow = true;
    worldGroup.add(board);

    const badge = new THREE.Mesh(signBadgeGeo, fc.defaultOwned ? signOwnedMat : signLockedMat);
    badge.position.set(signX, 1.52, signZ);
    worldGroup.add(badge);
  }

  // 7. Organic Multi-Lobe Instanced Trees, Valley Groves, Lake Shorelines & Hay Bales
  const treeCount = 720;
  const t1 = new THREE.CylinderGeometry(0.22, 0.38, 3.1, 7);
  t1.translate(0, 1.55, 0);
  const t2 = new THREE.CylinderGeometry(0.11, 0.18, 1.35, 6);
  t2.rotateZ(0.55);
  t2.translate(-0.42, 2.55, 0.12);
  const t3 = new THREE.CylinderGeometry(0.1, 0.16, 1.25, 6);
  t3.rotateZ(-0.48);
  t3.rotateX(0.32);
  t3.translate(0.38, 2.45, -0.2);
  const trunkGeo = mergeGeometries([t1, t2, t3]) || t1;
  t1.dispose();
  t2.dispose();
  t3.dispose();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x563b2d, roughness: 0.94 });

  const lobeSpecs: Array<[number, number, number, number, number]> = [
    [0, 4.35, 0, 2.05, 0.85],
    [-1.05, 3.85, 0.55, 1.45, 0.82],
    [1.0, 3.95, -0.45, 1.5, 0.8],
    [0.25, 5.15, 0.35, 1.35, 0.88],
  ];
  const lobeGeos: THREE.BufferGeometry[] = lobeSpecs.map(([lx, ly, lz, lr, sy]) => {
    const g = new THREE.DodecahedronGeometry(lr, 1);
    g.scale(1, sy, 1);
    g.translate(lx, ly, lz);
    return g;
  });
  const canopyGeo = mergeGeometries(lobeGeos) || lobeGeos[0];
  for (const g of lobeGeos) g.dispose();
  const canopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.88 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, treeCount);
  trunks.castShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;

  const isClearForNature = (x: number, z: number): boolean => {
    for (const seg of ROAD_SEGMENTS) {
      const hw = (seg.orientation === 'ns' ? seg.width : seg.length) * 0.5 + 4.2;
      const hd = (seg.orientation === 'ns' ? seg.length : seg.width) * 0.5 + 4.2;
      if (Math.abs(x - seg.x) < hw && Math.abs(z - seg.z) < hd) return false;
    }
    if (x >= 0 && x <= 32 && z >= 12 && z <= 48) return false;
    if (Math.abs(x - SHOP_YARD_POS.x) < 19 && Math.abs(z - (SHOP_YARD_POS.z + 2)) < 15) return false;
    if (x >= 1 && x <= 80 && z >= 50 && z <= 73) return false;
    if (x >= 1 && x <= 20 && z >= 64 && z <= 101) return false;
    if (Math.hypot(x - 26, z - 76) < 8.5) return false;
    if (x >= 86 && x <= 109 && z >= 16 && z <= 78) return false;
    if (x >= -87 && x <= -11 && z >= 66 && z <= 106) return false;

    for (const fc of FIELD_CONFIGS) {
      if (Math.abs(x - fc.centerX) < fc.width * 0.5 + 5.0 && Math.abs(z - fc.centerZ) < fc.depth * 0.5 + 5.0) {
        return false;
      }
    }
    for (const sp of SELL_POINTS) {
      if (Math.hypot(x - sp.x, z - sp.z) < 22) return false;
    }
    for (const [ox, oz] of [
      [-1060, -1040],
      [1060, -1040],
    ]) {
      if (Math.hypot(x - ox, z - oz) < 26) return false;
    }
    const pdx = (x - POND_POS.x) / POND_POS.rx;
    const pdz = (z - POND_POS.z) / POND_POS.rz;
    if (Math.hypot(pdx, pdz) < 1.15) return false;
    for (const lake of VALLEY_LAKES) {
      const ldx = (x - lake.x) / lake.rx;
      const ldz = (z - lake.z) / lake.rz;
      if (Math.hypot(ldx, ldz) < 1.05) return false;
    }
    return true;
  };

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  let placed = 0;
  for (let i = 0; i < 3200 && placed < treeCount; i++) {
    let tx: number;
    let tz: number;
    if (i < 220) {
      // Inner heartland grove framing central farm & town
      const angle = (i * 2.39996) % (Math.PI * 2);
      const radius = i % 4 === 0 ? 58 + ((i * 19) % 46) : 94 + ((i * 17) % 42);
      tx = Math.cos(angle) * radius;
      tz = Math.sin(angle) * radius;
    } else if (i < 340) {
      // Scenic shoreline tree belts around both Grand Valley Lakes
      const lake = VALLEY_LAKES[i % VALLEY_LAKES.length];
      const ang = (i * 2.39996) % (Math.PI * 2);
      const scaleR = 1.08 + ((i * 13) % 25) / 100;
      tx = lake.x + Math.cos(ang) * lake.rx * scaleR;
      tz = lake.z + Math.sin(ang) * lake.rz * scaleR;
    } else {
      // Wide valley forests, field windbreaks & foothill woods up to 1,240m
      const angle = (i * 2.39996) % (Math.PI * 2);
      const radius = 160 + ((i * 173) % 1080);
      tx = Math.cos(angle) * radius;
      tz = Math.sin(angle) * radius;
    }
    if (!isClearForNature(tx, tz)) continue;

    const ty = sampleTerrainHeight(tx, tz);
    if (ty > 32) continue; // Keep alpine snowy peaks clear of lowland broadleaf trees
    const scale = 0.85 + ((i * 37) % 45) / 100;
    dummy.position.set(tx, ty - 0.08, tz);
    dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
    dummy.scale.set(scale, scale * (0.92 + (i % 4) * 0.08), scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    canopies.setMatrixAt(placed, dummy.matrix);

    const greens = [0x3d7335, 0x4b8739, 0x5c9442, 0x356430, 0x6c9c48, 0x487d44];
    color.setHex(greens[placed % greens.length]);
    canopies.setColorAt(placed, color);
    placed++;
  }
  trunks.count = placed;
  canopies.count = placed;
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  worldGroup.add(trunks, canopies);
  disposables.push(trunkGeo, trunkMat, canopyGeo, canopyMat);

  // 7b. Instanced Meadow Grass Tufts & Pond/Lake Shoreline Reeds
  const tuftParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 5; b++) {
    const blade = new THREE.ConeGeometry(0.11, 0.72 + (b % 2) * 0.22, 4);
    blade.translate(0, 0.36, 0);
    blade.rotateZ((b - 2) * 0.22);
    blade.rotateY(b * 1.25);
    tuftParts.push(blade);
  }
  const tuftGeo = mergeGeometries(tuftParts) || tuftParts[0];
  for (const g of tuftParts) g.dispose();
  const tuftMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const tuftCount = 620;
  const tufts = new THREE.InstancedMesh(tuftGeo, tuftMat, tuftCount);

  let tPlaced = 0;
  for (let i = 0; i < 36 && tPlaced < tuftCount; i++) {
    const ang = (i / 36) * Math.PI * 2 + (i % 3) * 0.08;
    const radScale = 0.94 + (i % 4) * 0.05;
    const gx = POND_POS.x + Math.cos(ang) * POND_POS.rx * radScale;
    const gz = POND_POS.z + Math.sin(ang) * POND_POS.rz * radScale;
    const gy = sampleTerrainHeight(gx, gz);
    const s = 1.15 + (i % 3) * 0.28;
    dummy.position.set(gx, gy - 0.06, gz);
    dummy.rotation.set(0, ang, 0);
    dummy.scale.set(s * 0.9, s * 1.55, s * 0.9);
    dummy.updateMatrix();
    tufts.setMatrixAt(tPlaced, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0x5c8540 : 0x769848);
    tufts.setColorAt(tPlaced, color);
    tPlaced++;
  }
  for (let i = 0; i < 2400 && tPlaced < tuftCount; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const r = i < 400 ? 18 + ((i * 29) % 94) : 130 + ((i * 149) % 1020);
    const gx = Math.cos(ang) * r;
    const gz = Math.sin(ang) * r;
    if (!isClearForNature(gx, gz)) continue;
    const gy = sampleTerrainHeight(gx, gz);
    if (gy > 16) continue;
    const s = (r > 130 ? 1.25 : 0.85) + (i % 5) * 0.26;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    tufts.setMatrixAt(tPlaced, dummy.matrix);
    const tuftPalette = [0x619143, 0x74a34c, 0x4f7d3a, 0x9aa454];
    color.setHex(tuftPalette[tPlaced % tuftPalette.length]);
    tufts.setColorAt(tPlaced, color);
    tPlaced++;
  }
  tufts.count = tPlaced;
  tufts.instanceMatrix.needsUpdate = true;
  if (tufts.instanceColor) tufts.instanceColor.needsUpdate = true;
  tufts.computeBoundingSphere();
  worldGroup.add(tufts);
  disposables.push(tuftGeo, tuftMat);

  // 7c. Golden Round Hay Bales stacked neatly near Barn & West Field Edge
  const baleGeos: THREE.BufferGeometry[] = [];
  const balePlacements: Array<[number, number, number, number]> = [
    [26.2, 0.65, 22.5, 0.2],
    [27.8, 0.65, 22.8, 0.15],
    [27.0, 1.85, 22.6, 0.18],
    [26.4, 0.65, 24.4, 0.45],
    [-13.5, 0.65, 19.5, 1.2],
    [-13.6, 0.65, 21.2, 1.1],
  ];
  for (const [bx, by, bz, rot] of balePlacements) {
    const bg = new THREE.CylinderGeometry(0.68, 0.68, 1.25, 14);
    bg.rotateZ(Math.PI / 2);
    bg.rotateY(rot);
    bg.translate(bx, by, bz);
    baleGeos.push(bg);
  }
  const mergedBales = mergeGeometries(baleGeos);
  for (const g of baleGeos) g.dispose();
  if (mergedBales) {
    const baleMat = new THREE.MeshStandardMaterial({ color: 0xd4a94e, roughness: 0.94 });
    const balesMesh = new THREE.Mesh(mergedBales, baleMat);
    balesMesh.castShadow = true;
    balesMesh.receiveShadow = true;
    worldGroup.add(balesMesh);
    disposables.push(mergedBales, baleMat);
  }

  return {
    beaconMeshes,
    zoneRings,
    waterMesh,
    waterMeshes,
    dispose: () => {
      scene.remove(worldGroup);
      disposeObject3D(worldGroup);
      disposables.forEach((d) => d.dispose());
    },
  };
}

function createTriggerRing(radius: number, colorHex: number): THREE.Mesh {
  const geo = new THREE.RingGeometry(radius - 0.35, radius, 40);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
  });
  return new THREE.Mesh(geo, mat);
}

function buildBarnGroup(wallTex: THREE.Texture): THREE.Group {
  const grp = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.72 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.35 });

  // Main lower barn
  const body = new THREE.Mesh(new THREE.BoxGeometry(11, 5.2, 15), wallMat);
  body.position.set(0, 2.6, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  // Gable Roof (ExtrudeGeometry)
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-6.2, 0);
  roofShape.lineTo(0, 3.6);
  roofShape.lineTo(6.2, 0);
  roofShape.lineTo(5.6, -0.3);
  roofShape.lineTo(0, 3.0);
  roofShape.lineTo(-5.6, -0.3);
  roofShape.closePath();

  const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 16,
    bevelEnabled: false,
  });
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 5.1, -8);
  roof.castShadow = true;
  grp.add(roof);

  // Double Timber Doors
  const door = new THREE.Mesh(new THREE.BoxGeometry(4.2, 3.6, 0.2), trimMat);
  door.position.set(0, 1.8, 7.55);
  grp.add(door);

  const doorCross = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.25, 0.28), wallMat);
  doorCross.position.set(0, 1.8, 7.58);
  grp.add(doorCross);

  return grp;
}

function buildSiloComplex(steelTex: THREE.Texture): THREE.Group {
  const grp = new THREE.Group();
  const steelMat = new THREE.MeshStandardMaterial({
    map: steelTex,
    roughness: 0.34,
    metalness: 0.75,
  });
  const darkSteel = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.45,
    metalness: 0.7,
  });
  const grateMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.75,
    metalness: 0.6,
  });

  for (const sx of [-2.8, 2.8]) {
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 10.5, 20), steelMat);
    cyl.position.set(sx, 5.25, -2.5);
    cyl.castShadow = true;
    cyl.receiveShadow = true;
    grp.add(cyl);

    const cone = new THREE.Mesh(new THREE.ConeGeometry(2.45, 2.1, 20), steelMat);
    cone.position.set(sx, 11.55, -2.5);
    cone.castShadow = true;
    grp.add(cone);
  }

  // Overhead Auger Pipe & Unload Grate
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.55, 0.75), darkSteel);
  bridge.position.set(0, 12.1, -2.5);
  grp.add(bridge);

  const spoutPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 7.5, 10), darkSteel);
  spoutPipe.position.set(0, 8.2, 1.2);
  spoutPipe.rotation.x = 0.65;
  grp.add(spoutPipe);

  const grate = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.08, 4.2), grateMat);
  grate.position.set(0, 0.04, 4.5);
  grate.receiveShadow = true;
  grp.add(grate);

  return grp;
}

function buildShopBuilding(): THREE.Group {
  const grp = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.45, metalness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.15, metalness: 0.2 });

  const hall = new THREE.Mesh(new THREE.BoxGeometry(14, 5.4, 9), wallMat);
  hall.position.set(0, 2.7, 0);
  hall.castShadow = true;
  hall.receiveShadow = true;
  grp.add(hall);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.55, 10.2), roofMat);
  roof.position.set(0, 5.65, 0);
  roof.castShadow = true;
  grp.add(roof);

  const showroomGlass = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.2, 0.2), glassMat);
  showroomGlass.position.set(0, 2.1, -4.52);
  grp.add(showroomGlass);

  return grp;
}

function buildSellPointLandmark(
  id: string,
  accentHex: number,
  steelTex: THREE.Texture,
): THREE.Group {
  const grp = new THREE.Group();
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.48,
    metalness: 0.25,
  });
  const baseMat = new THREE.MeshStandardMaterial({ color: 0xd6d3d1, roughness: 0.78 });
  const steelMat = new THREE.MeshStandardMaterial({
    map: steelTex,
    roughness: 0.36,
    metalness: 0.72,
  });

  // Unload pit grate
  const pit = new THREE.Mesh(
    new THREE.BoxGeometry(6.8, 0.08, 5.2),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.8 }),
  );
  pit.position.set(0, 0.04, 0);
  pit.receiveShadow = true;
  grp.add(pit);

  if (id === 'tegirmon') {
    const millBody = new THREE.Mesh(new THREE.BoxGeometry(8, 7.5, 7), baseMat);
    millBody.position.set(0, 3.75, -7.5);
    millBody.castShadow = true;
    grp.add(millBody);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.2, 3.6, 4), accentMat);
    roof.rotation.y = Math.PI / 4;
    roof.position.set(0, 9.2, -7.5);
    roof.castShadow = true;
    grp.add(roof);
  } else if (id === 'gavan' || id === 'garb_port') {
    const depot = new THREE.Mesh(new THREE.BoxGeometry(12, 5.5, 8), accentMat);
    depot.position.set(0, 2.75, -8.5);
    depot.castShadow = true;
    grp.add(depot);
    const craneTower = new THREE.Mesh(new THREE.BoxGeometry(1.2, 11.5, 1.2), steelMat);
    craneTower.position.set(5.2, 5.75, -8.5);
    craneTower.castShadow = true;
    grp.add(craneTower);
    const boom = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.75, 0.9), accentMat);
    boom.position.set(2.2, 11.2, -8.5);
    grp.add(boom);
  } else if (id === 'shimol_baza') {
    const hall = new THREE.Mesh(new THREE.BoxGeometry(13, 6.2, 8.2), baseMat);
    hall.position.set(0, 3.1, -8.5);
    hall.castShadow = true;
    grp.add(hall);
    const dome = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.4, 12, 18), steelMat);
    dome.position.set(-3.4, 6.0, -8.5);
    dome.castShadow = true;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(3.4, 2.4, 18), accentMat);
    cap.position.set(-3.4, 13.2, -8.5);
    grp.add(dome, cap);
  } else if (id === 'janub_zavod') {
    const plant = new THREE.Mesh(new THREE.BoxGeometry(13, 6.8, 8.4), baseMat);
    plant.position.set(0, 3.4, -8.5);
    plant.castShadow = true;
    grp.add(plant);
    for (const sx of [-3.6, 3.6]) {
      const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.2, 15.5, 14), accentMat);
      stack.position.set(sx, 7.75, -9.2);
      stack.castShadow = true;
      grp.add(stack);
    }
  } else {
    for (const sx of [-2.4, 2.4]) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 13, 18), steelMat);
      tower.position.set(sx, 6.5, -8.5);
      tower.castShadow = true;
      grp.add(tower);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(2.25, 2, 18), accentMat);
      cap.position.set(sx, 14, -8.5);
      grp.add(cap);
    }
  }

  return grp;
}

function buildFuelStationGroup(steelMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.25 });
  const tankMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45, metalness: 0.35 });

  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 3.6, 16), tankMat);
  tank.rotation.x = Math.PI / 2;
  tank.position.set(-1.2, 1.35, 0);
  tank.castShadow = true;
  grp.add(tank);

  for (const sz of [-1.1, 1.1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 0.25), steelMat);
    leg.position.set(-1.2, 0.32, sz);
    grp.add(leg);
  }

  const pump = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.65, 0.65), redMat);
  pump.position.set(0.25, 0.825, 0);
  pump.castShadow = true;
  grp.add(pump);

  const canopy = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.2, 4.4), redMat);
  canopy.position.set(-0.4, 3.3, 0);
  canopy.castShadow = true;
  grp.add(canopy);

  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), steelMat);
  pillar.position.set(-2.1, 1.6, 1.8);
  grp.add(pillar);

  return grp;
}

function buildTownBuildingGroup(
  b: (typeof TOWN_BUILDINGS)[number],
  trimMat: THREE.Material,
  doorMat: THREE.Material,
  windowMat: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const sideFacing = b.facing === 'west' || b.facing === 'east';
  const localW = sideFacing ? b.depth : b.width;
  const localD = sideFacing ? b.width : b.depth;
  const floors = b.floors ?? (b.height >= 4.8 ? 2 : 1);

  if (b.facing === 'west') {
    grp.rotation.y = Math.PI / 2;
  } else if (b.facing === 'east') {
    grp.rotation.y = -Math.PI / 2;
  }

  const wallMat = new THREE.MeshStandardMaterial({ color: b.wallHex, roughness: 0.78 });
  const roofMat = new THREE.MeshStandardMaterial({ color: b.roofHex, roughness: 0.56, metalness: 0.18 });
  const plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });

  const plinth = new THREE.Mesh(new THREE.BoxGeometry(localW + 0.4, 0.35, localD + 0.4), plinthMat);
  plinth.position.y = 0.175;
  plinth.receiveShadow = true;
  grp.add(plinth);

  const walls = new THREE.Mesh(new THREE.BoxGeometry(localW, b.height, localD), wallMat);
  walls.position.y = 0.35 + b.height * 0.5;
  walls.castShadow = true;
  walls.receiveShadow = true;
  grp.add(walls);

  // Flat modernist parapet roof for 3+ story city towers, pitched gable roof for 1-2 story buildings
  const halfW = localW * 0.5 + 0.4;
  const roofH = b.isShop ? 2.0 : 2.35;
  if (floors >= 3) {
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(localW + 0.5, 0.5, localD + 0.5), roofMat);
    parapet.position.y = 0.35 + b.height + 0.25;
    parapet.castShadow = true;
    grp.add(parapet);

    const penthouse = new THREE.Mesh(
      new THREE.BoxGeometry(localW * 0.48, 1.1, localD * 0.46),
      roofMat,
    );
    penthouse.position.y = 0.35 + b.height + 1.0;
    penthouse.castShadow = true;
    grp.add(penthouse);
  } else {
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-halfW, 0);
    roofShape.lineTo(0, roofH);
    roofShape.lineTo(halfW, 0);
    roofShape.lineTo(halfW - 0.3, -0.2);
    roofShape.lineTo(0, roofH - 0.35);
    roofShape.lineTo(-halfW + 0.3, -0.2);
    roofShape.closePath();

    const roofGeo = new THREE.ExtrudeGeometry(roofShape, {
      depth: localD + 0.8,
      bevelEnabled: false,
    });
    roofGeo.translate(0, 0, -(localD + 0.8) * 0.5);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.32 + b.height;
    roof.castShadow = true;
    grp.add(roof);
  }

  // Front facade faces local -Z (rotated to street by grp.rotation.y)
  const frontZ = -localD * 0.5 - 0.04;
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.25, 0.1), doorMat);
  door.position.set(0, 1.45, frontZ);
  grp.add(door);

  const doorStep = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.22, 0.9), trimMat);
  doorStep.position.set(0, 0.11, frontZ - 0.45);
  grp.add(doorStep);

  // Ground floor windows
  const winOffsets = localW >= 9.4 ? [-3.1, 3.1] : [-2.4, 2.4];
  for (const wx of winOffsets) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(b.isShop ? 2.1 : 1.35, 1.35, 0.08), windowMat);
    win.position.set(wx, 2.25, frontZ);
    grp.add(win);

    const frame = new THREE.Mesh(new THREE.BoxGeometry((b.isShop ? 2.1 : 1.35) + 0.18, 1.52, 0.05), trimMat);
    frame.position.set(wx, 2.25, frontZ + 0.02);
    grp.add(frame);
  }

  // Upper floor windows (2nd and 3rd floors)
  for (let fl = 2; fl <= floors; fl++) {
    const wy = 2.25 + (fl - 1) * 2.15;
    if (wy + 0.7 > b.height + 0.2) continue;
    for (const wx of [-3.0, 0, 3.0]) {
      if (Math.abs(wx) > localW * 0.38) continue;
      const topWin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.15, 0.08), windowMat);
      topWin.position.set(wx, wy, frontZ);
      grp.add(topWin);
    }
  }

  if (b.isShop) {
    const awning = new THREE.Mesh(new THREE.BoxGeometry(localW - 1.2, 0.18, 1.45), roofMat);
    awning.position.set(0, 3.15, frontZ - 0.72);
    awning.rotation.x = 0.22;
    awning.castShadow = true;
    grp.add(awning);
  } else if (floors < 3) {
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.5, 0.7), roofMat);
    chimney.position.set(localW * 0.26, 0.35 + b.height + roofH * 0.72, 1.1);
    chimney.castShadow = true;
    grp.add(chimney);
  }

  return grp;
}

function buildCityFountainPlaza(): THREE.Group {
  const grp = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.8 });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.82 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.12,
    metalness: 0.25,
    transparent: true,
    opacity: 0.88,
  });

  const basePad = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.0, 0.14, 16), stoneMat);
  basePad.position.y = 0.07;
  basePad.receiveShadow = true;
  grp.add(basePad);

  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.3, 0.24, 10, 24), stoneMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.38;
  rim.castShadow = true;
  grp.add(rim);

  const poolWater = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.28, 20), waterMat);
  poolWater.position.y = 0.24;
  grp.add(poolWater);

  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.65, 12), stoneMat);
  column.position.y = 0.95;
  column.castShadow = true;
  grp.add(column);

  const upperBowl = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 0.45, 0.25, 16), stoneMat);
  upperBowl.position.y = 1.68;
  upperBowl.castShadow = true;
  grp.add(upperBowl);

  const spray = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 10), waterMat);
  spray.position.y = 2.2;
  grp.add(spray);

  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.42, 0.55), benchMat);
    bench.position.set(Math.cos(ang) * 4.2, 0.28, Math.sin(ang) * 4.2);
    bench.rotation.y = -ang + Math.PI / 2;
    bench.castShadow = true;
    grp.add(bench);
  }

  return grp;
}

function buildHorseStablesGroup(trimMat: THREE.Material): THREE.Group {
  const grp = new THREE.Group();
  const timberWallMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.85 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.55, metalness: 0.2 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.88 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(12, 4.2, 8), timberWallMat);
  body.position.set(0, 2.1, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-6.6, 0);
  roofShape.lineTo(0, 2.8);
  roofShape.lineTo(6.6, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 8.8, bevelEnabled: false });
  roofGeo.translate(0, 0, -4.4);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 4.15, 0);
  roof.castShadow = true;
  grp.add(roof);

  // 3 Horse Stall Dutch Doors facing North (-Z toward dirt access spur)
  for (const sx of [-3.6, 0, 3.6]) {
    const stall = new THREE.Mesh(new THREE.BoxGeometry(1.75, 2.5, 0.14), darkWoodMat);
    stall.position.set(sx, 1.25, -4.04);
    grp.add(stall);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 0.16), trimMat);
    frame.position.set(sx, 2.52, -4.05);
    grp.add(frame);
  }

  // Front hitching rail facing spur_livestock
  const railPost1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 1.1, 8), darkWoodMat);
  railPost1.position.set(-4.8, 0.55, -5.1);
  const railPost2 = railPost1.clone();
  railPost2.position.x = -1.8;
  const hitchBar = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.1, 0.1), trimMat);
  hitchBar.position.set(-3.3, 0.95, -5.1);
  grp.add(railPost1, railPost2, hitchBar);

  return grp;
}

function buildCowBarnGroup(
  barnTex: THREE.Texture,
  steelTex: THREE.Texture,
  trimMat: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ map: barnTex, roughness: 0.74 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ map: steelTex, roughness: 0.25, metalness: 0.8 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(14, 4.6, 9), wallMat);
  body.position.set(0, 2.3, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  grp.add(body);

  const roofShape = new THREE.Shape();
  roofShape.moveTo(-7.6, 0);
  roofShape.lineTo(0, 3.0);
  roofShape.lineTo(7.6, 0);
  roofShape.closePath();
  const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 9.8, bevelEnabled: false });
  roofGeo.translate(0, 0, -4.9);
  const roof = new THREE.Mesh(roofGeo, roofMat);
  roof.position.set(0, 4.55, 0);
  roof.castShadow = true;
  grp.add(roof);

  // Double dairy barn doors facing North (-Z toward spur_livestock)
  const door = new THREE.Mesh(new THREE.BoxGeometry(3.8, 3.2, 0.15), trimMat);
  door.position.set(-1.2, 1.6, -4.55);
  grp.add(door);

  // Stainless steel milk cooling tank beside dairy door
  const milkTank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.2, 16), steelMat);
  milkTank.rotation.z = Math.PI / 2;
  milkTank.position.set(4.2, 1.35, -5.2);
  milkTank.castShadow = true;
  grp.add(milkTank);

  // Mini dairy silage silo at east corner of cow barn
  const miniSilo = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, 7.2, 16), steelMat);
  miniSilo.position.set(8.2, 3.6, 0.5);
  miniSilo.castShadow = true;
  const miniCap = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.4, 16), roofMat);
  miniCap.position.set(8.2, 7.9, 0.5);
  grp.add(miniSilo, miniCap);

  return grp;
}

function buildLivestockPaddocks(): THREE.Group {
  const grp = new THREE.Group();
  const whiteFenceGeos: THREE.BufferGeometry[] = [];
  const woodFenceGeos: THREE.BufferGeometry[] = [];

  const appendFenceRun = (
    target: THREE.BufferGeometry[],
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    gateMinX?: number,
    gateMaxX?: number,
  ) => {
    const len = Math.hypot(x2 - x1, z2 - z1);
    const steps = Math.max(1, Math.round(len / 3.2));
    for (let i = 0; i < steps; i++) {
      const t0 = i / steps;
      const t1 = (i + 1) / steps;
      const mx = (x1 + (x2 - x1) * ((t0 + t1) * 0.5));
      if (gateMinX !== undefined && gateMaxX !== undefined && mx >= gateMinX && mx <= gateMaxX) {
        continue;
      }
      const px = x1 + (x2 - x1) * t0;
      const pz = z1 + (z2 - z1) * t0;
      const post = new THREE.BoxGeometry(0.16, 1.25, 0.16);
      post.translate(px, 0.625, pz);
      target.push(post);

      const segDx = (x2 - x1) / steps;
      const segDz = (z2 - z1) / steps;
      const segLen = Math.hypot(segDx, segDz);
      const ang = Math.atan2(segDx, segDz);
      for (const ry of [0.48, 0.96]) {
        const rail = new THREE.BoxGeometry(0.08, 0.1, segLen);
        rail.rotateY(ang);
        rail.translate(px + segDx * 0.5, ry, pz + segDz * 0.5);
        target.push(rail);
      }
    }
    const endPost = new THREE.BoxGeometry(0.16, 1.25, 0.16);
    endPost.translate(x2, 0.625, z2);
    target.push(endPost);
  };

  // Horse paddock perimeter (white equestrian fencing, gate at x: -62..-58 on minZ)
  const hp = LIVESTOCK_ZONES.horsePaddock;
  appendFenceRun(whiteFenceGeos, hp.minX, hp.minZ, hp.maxX, hp.minZ, -62.2, -57.8);
  appendFenceRun(whiteFenceGeos, hp.maxX, hp.minZ, hp.maxX, hp.maxZ);
  appendFenceRun(whiteFenceGeos, hp.maxX, hp.maxZ, hp.minX, hp.maxZ);
  appendFenceRun(whiteFenceGeos, hp.minX, hp.maxZ, hp.minX, hp.minZ);

  // Cow pasture perimeter (natural oak timber fencing, gate at x: -28..-24 on minZ)
  const cp = LIVESTOCK_ZONES.cowPasture;
  appendFenceRun(woodFenceGeos, cp.minX, cp.minZ, cp.maxX, cp.minZ, -28.2, -23.8);
  appendFenceRun(woodFenceGeos, cp.maxX, cp.minZ, cp.maxX, cp.maxZ);
  appendFenceRun(woodFenceGeos, cp.maxX, cp.maxZ, cp.minX, cp.maxZ);
  appendFenceRun(woodFenceGeos, cp.minX, cp.maxZ, cp.minX, cp.minZ);

  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9 });

  const mergedWhite = mergeGeometries(whiteFenceGeos);
  for (const g of whiteFenceGeos) g.dispose();
  if (mergedWhite) {
    const m = new THREE.Mesh(mergedWhite, whiteMat);
    m.castShadow = true;
    grp.add(m);
  }

  const mergedWood = mergeGeometries(woodFenceGeos);
  for (const g of woodFenceGeos) g.dispose();
  if (mergedWood) {
    const m = new THREE.Mesh(mergedWood, woodMat);
    m.castShadow = true;
    grp.add(m);
  }

  // Sandy Horse Riding Ring + 2 Show Jumping Hurdles inside Horse Paddock
  const sandRingGeo = new THREE.RingGeometry(4.2, 6.4, 32);
  sandRingGeo.rotateX(-Math.PI / 2);
  const sandMat = new THREE.MeshStandardMaterial({
    color: 0xd6b888,
    roughness: 0.96,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const ridingRing = new THREE.Mesh(sandRingGeo, sandMat);
  ridingRing.position.set(-66, 0.03, 95);
  ridingRing.receiveShadow = true;
  grp.add(ridingRing);

  const hurdleBarMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 });
  for (const [hx, hz, rot] of [
    [-73, 94, 0.15],
    [-55, 96, -0.25],
  ] as const) {
    const hGrp = new THREE.Group();
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 0.16), whiteMat);
    p1.position.set(-1.3, 0.57, 0);
    const p2 = p1.clone();
    p2.position.x = 1.3;
    const bar1 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), hurdleBarMat);
    bar1.rotation.z = Math.PI / 2;
    bar1.position.y = 0.72;
    const bar2 = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.7, 8), whiteMat);
    bar2.rotation.z = Math.PI / 2;
    bar2.position.y = 0.44;
    hGrp.add(p1, p2, bar1, bar2);
    hGrp.position.set(hx, 0, hz);
    hGrp.rotation.y = rot;
    grp.add(hGrp);
  }

  // Feed Bunk (hay) & Water Trough inside Cow Pasture
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xd4a94e, roughness: 0.94 });
  const troughWaterMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.2 });

  const cowFeeder = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.55, 1.35), woodMat);
  cowFeeder.position.set(-28, 0.275, 90.5);
  cowFeeder.castShadow = true;
  const cowHay = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.42, 1.05), hayMat);
  cowHay.position.set(-28, 0.52, 90.5);
  grp.add(cowFeeder, cowHay);

  const waterTub = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.5, 1.0), woodMat);
  waterTub.position.set(-37, 0.25, 91.5);
  const waterFill = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.1, 0.78), troughWaterMat);
  waterFill.position.set(-37, 0.48, 91.5);
  grp.add(waterTub, waterFill);

  const horseWaterTub = waterTub.clone();
  horseWaterTub.position.set(-53, 0.25, 90);
  const horseWaterFill = waterFill.clone();
  horseWaterFill.position.set(-53, 0.48, 90);
  grp.add(horseWaterTub, horseWaterFill);

  return grp;
}


