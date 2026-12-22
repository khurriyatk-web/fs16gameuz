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
import { buildGrandCity, CityDistrictHandles } from './cityBuilder';
import {
  FUEL_STATION_POS,
  LIVESTOCK_ZONES,
  POND_POS,
  RIVER_HALF_WIDTH,
  ROAD_DEFECTS,
  ROAD_INTERSECTIONS,
  ROAD_SEGMENTS,
  VALLEY_LAKES,
  isInsideRoadCorridor,
  sampleRiverCenterX,
  sampleSeaShoreZ,
  sampleTerrainHeight,
} from './roads';
import {
  createBranchingTrunkGeometry,
  createCrossedGrassClumpGeometry,
  createRichLeafCanopyGeometry,
} from './architectureHelpers';
import {
  createBarkTexture,
  createContactShadowTexture,
  createCorrugatedMetalTexture,
  createGrassTuftTexture,
  createIntersectionTexture,
  createLeafClusterTexture,
  createMeadowTexture,
  createMountainRockSnowTexture,
  createPotholeTexture,
  createRoadPatchTexture,
  createRoadTexture,
  createSpeedSignTexture,
} from './textures';

export interface WorldStaticHandles {
  beaconMeshes: THREE.Mesh[];
  zoneRings: THREE.Mesh[];
  waterMesh?: THREE.Mesh;
  waterMeshes?: THREE.Mesh[];
  potholeMats?: THREE.MeshStandardMaterial[];
  turbineRotors?: THREE.Group[];
  foliageWindUniform?: { value: number };
  waterTimeUniform?: { value: number };
  city?: CityDistrictHandles;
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
  const potholeMats: THREE.MeshStandardMaterial[] = [];
  const turbineRotors: THREE.Group[] = [];
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const meadowTex = createMeadowTexture(maxAniso);
  const asphaltTex = createRoadTexture(maxAniso, false);
  const dirtTex = createRoadTexture(maxAniso, true);
  const ixPlainTex = createIntersectionTexture(maxAniso, false);
  const ixCrosswalkTex = createIntersectionTexture(maxAniso, true);
  const patchAsphaltTex = createRoadPatchTexture(maxAniso, false);
  const patchDirtTex = createRoadPatchTexture(maxAniso, true);
  const potholeAsphaltTex = createPotholeTexture(maxAniso, false);
  const potholeDirtTex = createPotholeTexture(maxAniso, true);
  const redBarnTex = createCorrugatedMetalTexture('#991b1b', '#7f1d1d', maxAniso);
  const steelSiloTex = createCorrugatedMetalTexture('#cbd5e1', '#94a3b8', maxAniso);
  const shadowTex = createContactShadowTexture();
  const sign30Tex = createSpeedSignTexture('30', maxAniso);
  const sign50Tex = createSpeedSignTexture('50', maxAniso);
  const sign80Tex = createSpeedSignTexture('80', maxAniso);
  const leafTex = createLeafClusterTexture(maxAniso);
  const grassTex = createGrassTuftTexture(maxAniso);
  const barkTex = createBarkTexture(maxAniso);
  const mountainRockTex = createMountainRockSnowTexture(maxAniso);
  const foliageWindUniform = { value: 0 };
  const waterTimeUniform = { value: 0 };

  // Shared realistic botanical materials (used by both valley forest and city park/courtyard trees)
  const barkMat = new THREE.MeshStandardMaterial({
    map: barkTex,
    roughness: 0.94,
    metalness: 0.0,
  });

  const leafMat = new THREE.MeshStandardMaterial({
    map: leafTex,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
    roughness: 0.82,
    metalness: 0.0,
  });
  leafMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = foliageWindUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float swayPhase = position.x * 0.9 + position.z * 0.7;
        #ifdef USE_INSTANCING
          swayPhase += instanceMatrix[3].x * 0.17 + instanceMatrix[3].z * 0.19;
        #endif
        float crownFlex = clamp((position.y - 2.0) / 3.9, 0.0, 1.0);
        transformed.x += sin(uWindTime * 1.45 + swayPhase) * 0.16 * crownFlex;
        transformed.z += cos(uWindTime * 1.15 + swayPhase * 1.3) * 0.1 * crownFlex;`,
      );
  };
  leafMat.customProgramCacheKey = () => 'valley-leaf-sway-v2';

  const leafDepthMat = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: leafTex,
    alphaTest: 0.38,
  });

  const grassMat = new THREE.MeshStandardMaterial({
    map: grassTex,
    alphaTest: 0.32,
    side: THREE.DoubleSide,
    roughness: 0.92,
    metalness: 0.0,
  });
  grassMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = foliageWindUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWindTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float gPhase = 0.0;
        #ifdef USE_INSTANCING
          gPhase = instanceMatrix[3].x * 0.14 + instanceMatrix[3].z * 0.16;
        #endif
        float bend = clamp(position.y / 0.38, 0.0, 1.0);
        bend = bend * bend;
        transformed.x += sin(uWindTime * 2.15 + gPhase) * 0.14 * bend;
        transformed.z += cos(uWindTime * 1.65 + gPhase * 0.85) * 0.08 * bend;`,
      );
  };
  grassMat.customProgramCacheKey = () => 'valley-grass-sway-v2';

  const branchTrunkGeo = createBranchingTrunkGeometry();
  const leafCanopyGeo = createRichLeafCanopyGeometry(44);
  const grassClumpGeo = createCrossedGrassClumpGeometry(0.88, 0.38);

  disposables.push(
    meadowTex,
    asphaltTex,
    dirtTex,
    ixPlainTex,
    ixCrosswalkTex,
    patchAsphaltTex,
    patchDirtTex,
    potholeAsphaltTex,
    potholeDirtTex,
    redBarnTex,
    steelSiloTex,
    shadowTex,
    sign30Tex,
    sign50Tex,
    sign80Tex,
    leafTex,
    grassTex,
    barkTex,
    mountainRockTex,
    barkMat,
    leafMat,
    leafDepthMat,
    grassMat,
    branchTrunkGeo,
    leafCanopyGeo,
    grassClumpGeo,
  );

  // 1. Open-Horizon Valley Terrain with One-Sided Jagged Northern Alpine Range, Sea Coast & Riverbed
  const groundGeo = new THREE.PlaneGeometry(WORLD_HALF_SIZE * 3.4, WORLD_HALF_SIZE * 3.4, 212, 212);
  groundGeo.rotateX(-Math.PI / 2);
  const posAttr = groundGeo.attributes.position;
  const vColors = new Float32Array(posAttr.count * 3);
  const cTmp = new THREE.Color();
  for (let i = 0; i < posAttr.count; i++) {
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    let hy = sampleTerrainHeight(vx, vz);
    const rCx = sampleRiverCenterX(vz);
    const nearRiver = Math.abs(vx - rCx) < RIVER_HALF_WIDTH + 10 && vz > -1300 && vz < 1150;
    // Keep terrain strictly below road corridors (except riverbed carving under bridges)
    if (!nearRiver && hy > -0.15 && isInsideRoadCorridor(vx, vz, 20)) {
      hy = Math.min(hy, -0.025);
    }
    posAttr.setY(i, hy);

    const shoreZ = sampleSeaShoreZ(vx);
    const riverBankDist = Math.abs(vx - rCx);
    if (vz > shoreZ - 42 && hy < 1.2) {
      // Golden sunlit coastal sand beach along the Sea
      cTmp.setHex(hy < -1.1 ? 0xc2b280 : 0xebdcb0);
    } else if (nearRiver && riverBankDist < RIVER_HALF_WIDTH + 8 && hy < 0.8) {
      // Pebble & wet riverbank sand
      cTmp.setHex(hy < -0.5 ? 0x706346 : 0xb8a67d);
    } else if (hy < -0.25) {
      cTmp.setHex(0x6e5f3e);
    } else if (hy > 98) {
      // Crisp bright snow-capped jagged alpine summits
      cTmp.setHex(0xf5faff);
    } else if (hy > 66) {
      // Snow-dusted granite transition ridge
      const snowBlend = Math.sin(vx * 0.022 + vz * 0.018) * 0.5 + 0.5;
      cTmp.setHex(snowBlend > 0.45 ? 0xdde7f0 : 0x6f757c);
    } else if (hy > 32) {
      // Sharp dark exposed granite rock face
      cTmp.setHex(0x6b6f69);
    } else if (hy > 7.5) {
      // Alpine conifer foothill moss
      cTmp.setHex(0x5f8544);
    } else {
      const n = Math.sin(vx * 0.018) * Math.cos(vz * 0.019);
      const isWoodland =
        (vx > -285 && vx < -120 && vz > -560 && vz < 460) ||
        (vx > 180 && vx < 340 && vz > -210 && vz < 400);
      if (isWoodland) {
        cTmp.setHex(n > 0 ? 0x699446 : 0x5c853f);
      } else {
        cTmp.setHex(n > 0.1 ? 0xa4c977 : 0x88b35d);
      }
    }
    vColors[i * 3] = cTmp.r;
    vColors[i * 3 + 1] = cTmp.g;
    vColors[i * 3 + 2] = cTmp.b;
  }
  groundGeo.setAttribute('color', new THREE.BufferAttribute(vColors, 3));
  groundGeo.computeVertexNormals();

  // Slope-aware snowy & dark granite mountain shading (steep faces = fractured rock, flat summits/ledges = crisp drifted snow)
  const normAttr = groundGeo.attributes.normal;
  const colAttr = groundGeo.attributes.color;
  for (let i = 0; i < posAttr.count; i++) {
    const hy = posAttr.getY(i);
    if (hy <= 18) continue;
    const vx = posAttr.getX(i);
    const vz = posAttr.getZ(i);
    const ny = normAttr.getY(i);
    const strata = Math.sin(hy * 0.42 + vx * 0.03) * 0.5 + 0.5;
    const ridgeNoise = Math.sin(vx * 0.045 - vz * 0.038) * 0.5 + 0.5;
    if (hy > 74 && ny > 0.72) {
      // Bright alpine glacier snow resting on high peaks & gullies
      cTmp.setHex(ny > 0.84 ? 0xf8fbff : 0xdfe9f5);
    } else if (hy > 46 && ny > 0.82 && ridgeNoise > 0.38) {
      // Mid-altitude snow pockets tucked onto ledges
      cTmp.setHex(0xd8e4f0);
    } else if (hy > 24 && ny < 0.82) {
      // Steep rocky cliff face with striated dark granite bands
      cTmp.setHex(strata > 0.52 ? 0x525861 : 0x3f454e);
    } else if (hy > 26) {
      cTmp.setHex(strata > 0.55 ? 0x6c7279 : 0x585e65);
    } else {
      continue;
    }
    colAttr.setXYZ(i, cTmp.r, cTmp.g, cTmp.b);
  }
  colAttr.needsUpdate = true;

  const groundMat = new THREE.MeshStandardMaterial({
    map: meadowTex,
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.01,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.receiveShadow = true;
  worldGroup.add(groundMesh);
  disposables.push(groundGeo, groundMat);

  // 1b. Central Irrigation Pond, Lakes, Winding Valley River ("daryo") & Vast Shimmering Sea ("dengiz")
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x227285,
    roughness: 0.09,
    metalness: 0.32,
    transparent: true,
    opacity: 0.88,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWaterTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y += sin(position.x * 0.09 + uWaterTime * 1.8) * 0.06
                       + cos(position.z * 0.07 + uWaterTime * 1.35) * 0.05;`,
      );
  };
  waterMat.customProgramCacheKey = () => 'valley-water-wave-v1';

  const seaMat = new THREE.MeshStandardMaterial({
    color: 0x0e6b9c,
    roughness: 0.06,
    metalness: 0.42,
    transparent: true,
    opacity: 0.92,
  });
  seaMat.onBeforeCompile = (shader) => {
    shader.uniforms.uWaterTime = waterTimeUniform;
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uWaterTime;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        transformed.y += sin(position.x * 0.018 + uWaterTime * 1.25) * 0.28
                       + cos(position.z * 0.024 - uWaterTime * 1.55) * 0.22;`,
      );
  };
  seaMat.customProgramCacheKey = () => 'valley-sea-wave-v1';
  disposables.push(waterMat, seaMat);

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

  // Winding River Ribbon flowing North-to-South from the snowy alpine peaks into the Southern Sea
  const riverSegs = 96;
  const riverZStart = -1260;
  const riverZEnd = 1160;
  const rPositions: number[] = [];
  const rUvs: number[] = [];
  const rIndices: number[] = [];
  for (let i = 0; i <= riverSegs; i++) {
    const t = i / riverSegs;
    const rz = THREE.MathUtils.lerp(riverZStart, riverZEnd, t);
    const rcx = sampleRiverCenterX(rz);
    const halfW = RIVER_HALF_WIDTH * (1.05 + t * 0.35);
    const ry = THREE.MathUtils.lerp(-0.52, -1.3, Math.max(0, (t - 0.85) / 0.15));
    rPositions.push(rcx - halfW, ry, rz, rcx + halfW, ry, rz);
    rUvs.push(0, t * 24, 1, t * 24);
    if (i < riverSegs) {
      const a = i * 2;
      rIndices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rPositions, 3));
  riverGeo.setAttribute('uv', new THREE.Float32BufferAttribute(rUvs, 2));
  riverGeo.setIndex(rIndices);
  riverGeo.computeVertexNormals();
  const riverMesh = new THREE.Mesh(riverGeo, waterMat);
  riverMesh.receiveShadow = true;
  worldGroup.add(riverMesh);
  disposables.push(riverGeo);

  // Vast Sparkling Southern Sea ("dengiz") extending beyond the horizon
  const seaGeo = new THREE.PlaneGeometry(6800, 2900, 64, 36);
  seaGeo.rotateX(-Math.PI / 2);
  const seaMesh = new THREE.Mesh(seaGeo, seaMat);
  seaMesh.position.set(0, -1.32, 2460);
  seaMesh.receiveShadow = true;
  worldGroup.add(seaMesh);
  disposables.push(seaGeo);

  // River Bridge Concrete Parapets & Steel Guardrails where highways cross the river
  const bridgeMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.78 });
  const bridgeRailMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.75 });
  disposables.push(bridgeMat, bridgeRailMat);
  for (const bz of [-66, -960, 960]) {
    const rcx = sampleRiverCenterX(bz);
    const bridgeLen = RIVER_HALF_WIDTH * 2.55;
    for (const side of [-1, 1]) {
      const rz = bz + side * 6.8;
      const curb = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.75, 0.65), bridgeMat);
      curb.position.set(rcx, 0.35, rz);
      curb.castShadow = true;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(bridgeLen, 0.14, 0.16), bridgeRailMat);
      rail.position.set(rcx, 1.15, rz);
      worldGroup.add(curb, rail);
      disposables.push(curb.geometry, rail.geometry);
      for (let p = -bridgeLen * 0.46; p <= bridgeLen * 0.46; p += 6.2) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.16), bridgeRailMat);
        post.position.set(rcx + p, 0.78, rz);
        worldGroup.add(post);
        disposables.push(post.geometry);
      }
    }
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
    // Exclude Farmyard, Shop apron, full 4-district Grand City, Park, Livestock farm, and outposts
    if (px >= 1 && px <= 31 && pz >= 12 && pz <= 47) return true;
    if (px >= 36 && px <= 72 && pz >= 13 && pz <= 42) return true;
    if (px >= 2 && px <= 178 && pz >= 50 && pz <= 168) return true;
    if (px >= 88 && px <= 172 && pz >= 14 && pz <= 58) return true;
    if (px >= 18 && px <= 62 && pz >= 72 && pz <= 112) return true;
    if (px >= -86 && px <= -11 && pz >= 67 && pz <= 105) return true;
    if (Math.hypot(px + 1060, pz + 1040) < 26 || Math.hypot(px - 1060, pz + 1040) < 26) return true;

    for (const ix of ROAD_INTERSECTIONS) {
      if (
        Math.abs(px - ix.x) <= ix.width * 0.5 + 3.2 &&
        Math.abs(pz - ix.z) <= ix.depth * 0.5 + 3.2
      ) {
        return true;
      }
    }

    for (const other of ROAD_SEGMENTS) {
      if (other.id === ownerId) continue;
      const hw = (other.orientation === 'ns' ? other.width : other.length) * 0.5 + 2.2;
      const hd = (other.orientation === 'ns' ? other.length : other.width) * 0.5 + 2.2;
      if (Math.abs(px - other.x) <= hw && Math.abs(pz - other.z) <= hd) return true;
    }
    return false;
  };

  // Layer 0 (y = 0.012): Gravel road shoulders/embankments under all roads
  const asphaltShoulderMat = new THREE.MeshStandardMaterial({
    color: 0x6b6d66,
    roughness: 0.96,
    metalness: 0.0,
  });
  const dirtShoulderMat = new THREE.MeshStandardMaterial({
    color: 0x76664a,
    roughness: 0.98,
    metalness: 0.0,
  });
  disposables.push(asphaltShoulderMat, dirtShoulderMat);

  for (const seg of ROAD_SEGMENTS) {
    const isDirt = seg.surface === 'dirt';
    const shoulderW = seg.width + (isDirt ? 1.2 : 2.2);
    const shoulderL = seg.length + (isDirt ? 1.2 : 2.2);
    const sGeo = new THREE.PlaneGeometry(shoulderW, shoulderL);
    sGeo.rotateX(-Math.PI / 2);
    const sMesh = new THREE.Mesh(sGeo, isDirt ? dirtShoulderMat : asphaltShoulderMat);
    sMesh.position.set(seg.x, 0.012, seg.z);
    sMesh.rotation.y = seg.orientation === 'ew' ? Math.PI / 2 : 0;
    sMesh.receiveShadow = true;
    sMesh.renderOrder = 1;
    worldGroup.add(sMesh);
    disposables.push(sGeo);

    // Main road surface (strict Y separation + renderOrder eliminates all Z-fighting)
    const repeatY = Math.max(1, Math.round(seg.length / (isDirt ? 10 : 12)));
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
      roughness: isDirt ? 0.93 : 0.78,
      metalness: 0.04,
    });
    const road = new THREE.Mesh(geo, mat);
    const roadY = isDirt ? 0.032 : seg.orientation === 'ew' ? 0.044 : 0.048;
    road.position.set(seg.x, roadY, seg.z);
    road.rotation.y = seg.orientation === 'ew' ? Math.PI / 2 : 0;
    road.renderOrder = isDirt ? 2 : seg.orientation === 'ew' ? 3 : 4;
    road.receiveShadow = true;
    worldGroup.add(road);
    disposables.push(geo, mat);

    // Roadside Reflector Bollards along asphalt highways (spaced cleanly outside intersections)
    if (!isDirt && seg.length >= 40) {
      const spacing = seg.length > 400 ? 64 : 24;
      const steps = Math.floor(seg.length / spacing);
      for (let i = -Math.floor(steps / 2); i <= Math.floor(steps / 2); i++) {
        const offsetAlong = i * spacing;
        for (const side of [-1, 1]) {
          const bx =
            seg.orientation === 'ns'
              ? seg.x + side * (seg.width * 0.5 + 0.85)
              : seg.x + offsetAlong;
          const bz =
            seg.orientation === 'ns'
              ? seg.z + offsetAlong
              : seg.z + side * (seg.width * 0.5 + 0.85);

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

  // Layer 5 (y = 0.056): Clean Auto-Computed Intersection Aprons & Crosswalks
  const ixPlainMat = new THREE.MeshStandardMaterial({
    map: ixPlainTex,
    roughness: 0.78,
    metalness: 0.04,
  });
  const ixCrosswalkMat = new THREE.MeshStandardMaterial({
    map: ixCrosswalkTex,
    roughness: 0.76,
    metalness: 0.04,
  });
  disposables.push(ixPlainMat, ixCrosswalkMat);

  for (const ix of ROAD_INTERSECTIONS) {
    const ixGeo = new THREE.PlaneGeometry(ix.width, ix.depth);
    ixGeo.rotateX(-Math.PI / 2);
    const ixMesh = new THREE.Mesh(ixGeo, ix.isTownCrosswalk ? ixCrosswalkMat : ixPlainMat);
    ixMesh.position.set(ix.x, 0.056, ix.z);
    ixMesh.renderOrder = 5;
    ixMesh.receiveShadow = true;
    worldGroup.add(ixMesh);
    disposables.push(ixGeo);
  }

  // Layer 7 (y = 0.066 - 0.070): Organic Instanced Road Patches ("yamalar") & Potholes ("chuqurlar")
  const unitPatchGeo = new THREE.PlaneGeometry(1, 1);
  unitPatchGeo.rotateX(-Math.PI / 2);
  disposables.push(unitPatchGeo);

  const patchAsphaltMat = new THREE.MeshStandardMaterial({
    map: patchAsphaltTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.84,
    metalness: 0.04,
  });
  const patchDirtMat = new THREE.MeshStandardMaterial({
    map: patchDirtTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.94,
    metalness: 0.0,
  });
  const potholeAsphaltMat = new THREE.MeshStandardMaterial({
    map: potholeAsphaltTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.88,
    metalness: 0.06,
  });
  const potholeDirtMat = new THREE.MeshStandardMaterial({
    map: potholeDirtTex,
    transparent: true,
    depthWrite: false,
    roughness: 0.94,
    metalness: 0.02,
  });
  disposables.push(patchAsphaltMat, patchDirtMat, potholeAsphaltMat, potholeDirtMat);
  potholeMats.push(potholeAsphaltMat, potholeDirtMat);

  const defDummy = new THREE.Object3D();
  const buildDefectLayer = (
    items: typeof ROAD_DEFECTS,
    mat: THREE.MeshStandardMaterial,
    yPos: number,
  ) => {
    if (items.length === 0) return;
    const inst = new THREE.InstancedMesh(unitPatchGeo, mat, items.length);
    for (let i = 0; i < items.length; i++) {
      const def = items[i];
      defDummy.position.set(def.x, yPos, def.z);
      defDummy.rotation.set(0, def.rotY, 0);
      defDummy.scale.set(def.width, 1, def.depth);
      defDummy.updateMatrix();
      inst.setMatrixAt(i, defDummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.renderOrder = 7;
    inst.receiveShadow = true;
    worldGroup.add(inst);
  };

  buildDefectLayer(
    ROAD_DEFECTS.filter((d) => d.kind === 'patch' && d.surface === 'asphalt'),
    patchAsphaltMat,
    0.066,
  );
  buildDefectLayer(
    ROAD_DEFECTS.filter((d) => d.kind === 'patch' && d.surface === 'dirt'),
    patchDirtMat,
    0.066,
  );
  buildDefectLayer(
    ROAD_DEFECTS.filter((d) => d.kind === 'pothole' && d.surface === 'asphalt'),
    potholeAsphaltMat,
    0.07,
  );
  buildDefectLayer(
    ROAD_DEFECTS.filter((d) => d.kind === 'pothole' && d.surface === 'dirt'),
    potholeDirtMat,
    0.07,
  );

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
  addSpeedSign(88, 48.2, Math.PI / 2, 30); // Grand Bazaar avenue -> 30 km/h

  // 3. Farmyard Concrete Pad (East of Main Highway, South of Farm Ave) + Barn + Twin Silos + Fuel Station
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x9ca3af,
    roughness: 0.85,
    metalness: 0.05,
  });
  const padGeo = new THREE.PlaneGeometry(28, 32);
  padGeo.rotateX(-Math.PI / 2);
  const farmPad = new THREE.Mesh(padGeo, padMat);
  farmPad.position.set(16, 0.028, 30);
  farmPad.renderOrder = 1;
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
  shopPad.position.set(SHOP_YARD_POS.x, 0.028, SHOP_YARD_POS.z + 2);
  shopPad.renderOrder = 1;
  shopPad.receiveShadow = true;
  worldGroup.add(shopPad);
  disposables.push(shopPadGeo);

  const shopGroup = buildShopBuilding();
  shopGroup.position.set(SHOP_YARD_POS.x, 0, SHOP_YARD_POS.z + 10);
  worldGroup.add(shopGroup);

  // 4b. Grand 4-District City (Markaz, Bozor, Turar-joy & Jome Masjidi, Istirohat Bog'i)
  const trimWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 });
  disposables.push(trimWhiteMat);

  const city = buildGrandCity(maxAniso, {
    barkMat,
    leafMat,
    leafDepthMat,
    branchTrunkGeo,
    leafCanopyGeo,
  });
  worldGroup.add(city.cityGroup);

  // 4c. Livestock Farm Complex (Chorvachilik va Otchilik Fermasi - South-West Valley)
  const livestockApronGeo = new THREE.PlaneGeometry(56, 7.5);
  livestockApronGeo.rotateX(-Math.PI / 2);
  const livestockApronMat = new THREE.MeshStandardMaterial({
    color: 0x8b775c,
    roughness: 0.94,
  });
  const livestockApron = new THREE.Mesh(livestockApronGeo, livestockApronMat);
  livestockApron.position.set(-43, 0.028, 76.2);
  livestockApron.renderOrder = 1;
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
    const outPadGeo = new THREE.PlaneGeometry(36, 30);
    const outPad = new THREE.Mesh(outPadGeo, padMat);
    outPad.rotation.x = -Math.PI / 2;
    outPad.position.set(ox, 0.028, oz);
    outPad.renderOrder = 1;
    outPad.receiveShadow = true;
    worldGroup.add(outPad);
    disposables.push(outPadGeo);

    const outBarn = buildBarnGroup(redBarnTex);
    outBarn.position.set(ox, 0, oz);
    worldGroup.add(outBarn);

    const outSilo = buildSiloComplex(steelSiloTex);
    outSilo.position.set(ox + 12, 0, oz - 4);
    worldGroup.add(outSilo);
  }

  const turbinePoleMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.45, metalness: 0.25 });
  const turbineGeos: THREE.BufferGeometry[] = [];
  const bladeParts: THREE.BufferGeometry[] = [];
  for (let b = 0; b < 3; b++) {
    const blade = new THREE.BoxGeometry(0.75, 15.5, 0.25);
    blade.translate(0, 8.0, 0);
    blade.rotateZ((b * Math.PI * 2) / 3);
    bladeParts.push(blade);
  }
  const hubGeo = new THREE.SphereGeometry(1.0, 10, 8);
  bladeParts.push(hubGeo);
  const sharedRotorGeo = mergeGeometries(bladeParts) || bladeParts[0];
  for (const g of bladeParts) g.dispose();
  disposables.push(sharedRotorGeo, turbinePoleMat);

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
  for (let ti = 0; ti < turbineCoords.length; ti++) {
    const [wx, wz, rot] = turbineCoords[ti];
    const wy = sampleTerrainHeight(wx, wz);
    const mast = new THREE.CylinderGeometry(0.65, 1.35, 36, 10);
    mast.translate(wx, wy + 18, wz);
    turbineGeos.push(mast);

    const nacelle = new THREE.BoxGeometry(2.4, 2.2, 5.2);
    nacelle.rotateY(rot);
    nacelle.translate(wx, wy + 36.2, wz);
    turbineGeos.push(nacelle);

    const rotorPivot = new THREE.Group();
    rotorPivot.position.set(wx + Math.sin(rot) * 2.6, wy + 36.2, wz + Math.cos(rot) * 2.6);
    rotorPivot.rotation.y = rot;
    const rotorMesh = new THREE.Mesh(sharedRotorGeo, turbinePoleMat);
    rotorMesh.rotation.z = ti * 0.7;
    rotorPivot.add(rotorMesh);
    worldGroup.add(rotorPivot);
    turbineRotors.push(rotorPivot);
  }
  const mergedTurbines = mergeGeometries(turbineGeos);
  for (const g of turbineGeos) g.dispose();
  if (mergedTurbines) {
    const tMesh = new THREE.Mesh(mergedTurbines, turbinePoleMat);
    tMesh.castShadow = true;
    worldGroup.add(tMesh);
    disposables.push(mergedTurbines);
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

  // 7. Dense Mixed Forests ("o'rmon"), Varied-Size Ultra-Leafy Hardwood Trees & Alpine Conifers
  const treeCount = 920;
  const trunks = new THREE.InstancedMesh(branchTrunkGeo, barkMat, treeCount);
  const canopies = new THREE.InstancedMesh(leafCanopyGeo, leafMat, treeCount);
  trunks.castShadow = true;
  trunks.receiveShadow = true;
  canopies.castShadow = true;
  canopies.receiveShadow = true;
  canopies.customDepthMaterial = leafDepthMat;

  const isClearForNature = (x: number, z: number): boolean => {
    for (const seg of ROAD_SEGMENTS) {
      const hw = (seg.orientation === 'ns' ? seg.width : seg.length) * 0.5 + 4.4;
      const hd = (seg.orientation === 'ns' ? seg.length : seg.width) * 0.5 + 4.4;
      if (Math.abs(x - seg.x) < hw && Math.abs(z - seg.z) < hd) return false;
    }
    if (x >= 0 && x <= 32 && z >= 12 && z <= 48) return false;
    if (Math.abs(x - SHOP_YARD_POS.x) < 19 && Math.abs(z - (SHOP_YARD_POS.z + 2)) < 15) return false;
    if (x >= 2 && x <= 178 && z >= 50 && z <= 168) return false;
    if (x >= 88 && x <= 172 && z >= 14 && z <= 58) return false;
    if (x >= 18 && x <= 62 && z >= 72 && z <= 112) return false;
    if (x >= -87 && x <= -11 && z >= 66 && z <= 106) return false;

    // Keep River channel & Southern Sea beach clear of trees/grass
    if (z > sampleSeaShoreZ(x) - 18) return false;
    if (z > -1300 && z < 1160 && Math.abs(x - sampleRiverCenterX(z)) < RIVER_HALF_WIDTH + 6.5) {
      return false;
    }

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
  for (let i = 0; i < 6500 && placed < treeCount; i++) {
    let tx: number;
    let tz: number;
    if (i < 950) {
      // Western Riverbank Dense Forest ("o'rmon") clearly visible from starter farm & fields!
      tz = -520 + ((i * 31) % 940);
      const bankSide = i % 3 === 0 ? 1 : -1;
      tx = sampleRiverCenterX(tz) + bankSide * (RIVER_HALF_WIDTH + 10 + ((i * 19) % 68));
    } else if (i < 1750) {
      // Eastern Lush Woodland Belt framing city & eastern valley
      tx = 186 + ((i * 23) % 138);
      tz = -190 + ((i * 41) % 580);
    } else if (i < 2450) {
      // Inner heartland groves framing farm & town in varied natural clumps
      const angle = (i * 2.39996) % (Math.PI * 2);
      const radius = 58 + ((i * 17) % 86);
      tx = Math.cos(angle) * radius;
      tz = Math.sin(angle) * radius;
    } else if (i < 3100) {
      // Northern Foothill Mixed Woods below jagged alpine peaks
      tx = -980 + ((i * 137) % 1960);
      tz = -680 - ((i * 53) % 340);
    } else {
      // Wide open plains sporadic scenic shade trees & field windbreaks
      const angle = (i * 2.39996) % (Math.PI * 2);
      const radius = 160 + ((i * 173) % 960);
      tx = Math.cos(angle) * radius;
      tz = Math.sin(angle) * radius;
    }
    if (!isClearForNature(tx, tz)) continue;

    const ty = sampleTerrainHeight(tx, tz);
    if (ty > 28) continue;
    // Wide natural size range: small young saplings (0.52) -> majestic tall giants (2.25)!
    const sizeRoll = (i * 37) % 100;
    const scale =
      sizeRoll < 24
        ? 0.52 + (sizeRoll / 24) * 0.34
        : sizeRoll < 74
          ? 0.88 + ((sizeRoll - 24) / 50) * 0.58
          : 1.48 + ((sizeRoll - 74) / 26) * 0.78;
    const heightStretch = 0.86 + ((i * 13) % 34) / 100;
    dummy.position.set(tx, ty - 0.12, tz);
    dummy.rotation.set(0, (i * 1.37) % (Math.PI * 2), 0);
    dummy.scale.set(scale, scale * heightStretch, scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(placed, dummy.matrix);
    canopies.setMatrixAt(placed, dummy.matrix);

    const greens = [0xecfad8, 0xf8ffe8, 0xffffff, 0xe2f5cc, 0xfaf6cc, 0xd8f0c0, 0xfff0c8];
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

  // 7a-bis. Tall Multi-Tier Mountain Pine / Spruce Forest (conifers mixed into woods & alpine slopes)
  const pineCount = 420;
  const pineParts: THREE.BufferGeometry[] = [];
  const pTiers: Array<[number, number, number]> = [
    [2.6, 2.35, 3.6],
    [4.4, 1.9, 3.2],
    [6.0, 1.4, 2.8],
    [7.4, 0.9, 2.4],
  ];
  for (const [py, pr, ph] of pTiers) {
    const cg = new THREE.ConeGeometry(pr, ph, 7);
    cg.translate(0, py, 0);
    pineParts.push(cg);
  }
  const pineCanopyGeo = mergeGeometries(pineParts) || pineParts[0];
  pineParts.forEach((g) => g.dispose());
  const pineTrunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 2.4, 6);
  pineTrunkGeo.translate(0, 1.2, 0);
  const pineCanopyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
  const pineTrunks = new THREE.InstancedMesh(pineTrunkGeo, barkMat, pineCount);
  const pineCrowns = new THREE.InstancedMesh(pineCanopyGeo, pineCanopyMat, pineCount);
  pineTrunks.castShadow = true;
  pineCrowns.castShadow = true;
  pineCrowns.receiveShadow = true;

  let pPlaced = 0;
  const pineColors = [0x265432, 0x2f6338, 0x1f472c, 0x3b6e3f, 0x2a5c3c];
  for (let i = 0; i < 3600 && pPlaced < pineCount; i++) {
    let px: number;
    let pz: number;
    if (i < 1600) {
      // Alpine foothills climbing up the lower slopes of the Northern mountain range!
      px = -1180 + ((i * 151) % 2360);
      pz = -760 - ((i * 47) % 480);
    } else if (i < 2600) {
      // Mixed conifers inside the Western riverbank forest
      pz = -480 + ((i * 37) % 860);
      px = sampleRiverCenterX(pz) - (RIVER_HALF_WIDTH + 16 + ((i * 23) % 82));
    } else {
      // Eastern forest pines
      px = 195 + ((i * 29) % 165);
      pz = -260 + ((i * 43) % 620);
    }
    if (!isClearForNature(px, pz)) continue;
    const py = sampleTerrainHeight(px, pz);
    if (py > 54) continue;
    const sc = 0.68 + ((i * 41) % 160) / 100;
    dummy.position.set(px, py - 0.14, pz);
    dummy.rotation.set(0, i * 1.17, 0);
    dummy.scale.set(sc * 0.9, sc * (0.95 + (i % 4) * 0.1), sc * 0.9);
    dummy.updateMatrix();
    pineTrunks.setMatrixAt(pPlaced, dummy.matrix);
    pineCrowns.setMatrixAt(pPlaced, dummy.matrix);
    color.setHex(pineColors[pPlaced % pineColors.length]);
    pineCrowns.setColorAt(pPlaced, color);
    pPlaced++;
  }
  pineTrunks.count = pPlaced;
  pineCrowns.count = pPlaced;
  pineTrunks.instanceMatrix.needsUpdate = true;
  pineCrowns.instanceMatrix.needsUpdate = true;
  if (pineCrowns.instanceColor) pineCrowns.instanceColor.needsUpdate = true;
  pineTrunks.computeBoundingSphere();
  pineCrowns.computeBoundingSphere();
  worldGroup.add(pineTrunks, pineCrowns);
  disposables.push(pineCanopyGeo, pineTrunkGeo, pineCanopyMat);

  // 7b. Fine Compact Swaying Meadows (6,400 Delicate Turf Clumps), Shoreline Reeds & Wildflowers
  const grassCount = 6400;
  const reedsCount = 180;
  const grassField = new THREE.InstancedMesh(grassClumpGeo, grassMat, grassCount + reedsCount);
  grassField.receiveShadow = true;

  let gPlaced = 0;
  // Tall swaying reeds ringing central irrigation pond
  for (let i = 0; i < 48 && gPlaced < reedsCount; i++) {
    const ang = (i / 48) * Math.PI * 2 + (i % 3) * 0.06;
    const radScale = 0.94 + (i % 4) * 0.045;
    const gx = POND_POS.x + Math.cos(ang) * POND_POS.rx * radScale;
    const gz = POND_POS.z + Math.sin(ang) * POND_POS.rz * radScale;
    const gy = sampleTerrainHeight(gx, gz);
    dummy.position.set(gx, gy - 0.05, gz);
    dummy.rotation.set(0, ang, 0);
    dummy.scale.set(0.95, 2.2 + (i % 3) * 0.35, 0.95);
    dummy.updateMatrix();
    grassField.setMatrixAt(gPlaced, dummy.matrix);
    color.setHex(i % 2 === 0 ? 0xd8edd0 : 0xf4f0c0);
    grassField.setColorAt(gPlaced, color);
    gPlaced++;
  }
  // Shoreline reeds along Lakes AND the winding Valley River
  for (let i = 0; i < 132 && gPlaced < reedsCount; i++) {
    let gx: number;
    let gz: number;
    if (i < 64) {
      const lake = VALLEY_LAKES[i % VALLEY_LAKES.length];
      const ang = (i * 2.39996) % (Math.PI * 2);
      gx = lake.x + Math.cos(ang) * lake.rx * 0.96;
      gz = lake.z + Math.sin(ang) * lake.rz * 0.96;
    } else {
      gz = -420 + ((i - 64) / 68) * 1240;
      const side = i % 2 === 0 ? 1 : -1;
      gx = sampleRiverCenterX(gz) + side * (RIVER_HALF_WIDTH + 1.5);
    }
    const gy = sampleTerrainHeight(gx, gz);
    dummy.position.set(gx, gy - 0.08, gz);
    dummy.rotation.set(0, i * 0.9, 0);
    dummy.scale.set(1.15, 2.35 + (i % 3) * 0.4, 1.15);
    dummy.updateMatrix();
    grassField.setMatrixAt(gPlaced, dummy.matrix);
    color.setHex(i % 3 === 0 ? 0xecf2c4 : 0xd4ebc4);
    grassField.setColorAt(gPlaced, color);
    gPlaced++;
  }

  // Fine, delicate, soft small meadow grass clumps forming a lush lawn carpet across open plains
  const meadowPalette = [0xe8f9d2, 0xffffff, 0xdcf2c4, 0xf2fad8, 0xfdf7d0, 0xd2ebb8, 0xf7efc0];
  for (let i = 0; i < 24000 && gPlaced < grassCount + reedsCount; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    let r: number;
    if (i < 6200) {
      // Soft dense fine turf right around farm, roadsides, city & pond
      r = 10 + ((i * 19) % 108);
    } else if (i < 15000) {
      // Mid-valley lush rolling pastures & river meadows
      r = 115 + ((i * 59) % 280);
    } else {
      // Open sunlit plains sweeping out toward horizon
      r = 390 + ((i * 131) % 620);
    }
    const jitter = Math.sin(i * 1.7) * 1.8;
    const gx = Math.cos(ang) * r + jitter;
    const gz = Math.sin(ang) * r + Math.cos(i * 1.3) * 1.8;
    if (!isClearForNature(gx, gz)) continue;
    const gy = sampleTerrainHeight(gx, gz);
    if (gy > 16) continue;
    // Deliberately compact fine sizing so meadows look silky and natural!
    const distScale = r > 390 ? 1.15 : r > 130 ? 0.85 : 0.56;
    const s = distScale + (i % 4) * 0.14;
    const sy = distScale * 0.82 + (i % 3) * 0.12;
    dummy.position.set(gx, gy - 0.04, gz);
    dummy.rotation.set(0, (i * 1.13) % (Math.PI * 2), 0);
    dummy.scale.set(s, sy, s);
    dummy.updateMatrix();
    grassField.setMatrixAt(gPlaced, dummy.matrix);
    color.setHex(meadowPalette[gPlaced % meadowPalette.length]);
    grassField.setColorAt(gPlaced, color);
    gPlaced++;
  }
  grassField.count = gPlaced;
  grassField.instanceMatrix.needsUpdate = true;
  if (grassField.instanceColor) grassField.instanceColor.needsUpdate = true;
  grassField.computeBoundingSphere();
  worldGroup.add(grassField);

  // Wildflower Clusters dotting the sunlit meadows (poppies, daisies, buttercups, cornflowers, lilac)
  const wildflowerCount = 1800;
  const wfGeo = new THREE.DodecahedronGeometry(0.11, 0);
  const wfMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.78 });
  const wildflowers = new THREE.InstancedMesh(wfGeo, wfMat, wildflowerCount);
  const wfPalette = [0xef4444, 0xf8fafc, 0xfacc15, 0x60a5fa, 0xc084fc, 0xfb923c];
  let wfPlaced = 0;
  for (let i = 0; i < 6500 && wfPlaced < wildflowerCount; i++) {
    const ang = (i * 2.39996 + 0.7) % (Math.PI * 2);
    const r = i < 2400 ? 14 + ((i * 23) % 106) : 120 + ((i * 97) % 340);
    const gx = Math.cos(ang) * r + Math.sin(i * 2.9) * 1.8;
    const gz = Math.sin(ang) * r + Math.cos(i * 3.1) * 1.8;
    if (!isClearForNature(gx, gz)) continue;
    const gy = sampleTerrainHeight(gx, gz);
    if (gy > 12) continue;
    const sc = 0.65 + (i % 4) * 0.18;
    dummy.position.set(gx, gy + 0.18 + (i % 3) * 0.05, gz);
    dummy.rotation.set(i * 0.3, i * 1.1, i * 0.2);
    dummy.scale.set(sc * 1.15, sc * 0.75, sc * 1.15);
    dummy.updateMatrix();
    wildflowers.setMatrixAt(wfPlaced, dummy.matrix);
    color.setHex(wfPalette[wfPlaced % wfPalette.length]);
    wildflowers.setColorAt(wfPlaced, color);
    wfPlaced++;
  }
  wildflowers.count = wfPlaced;
  wildflowers.instanceMatrix.needsUpdate = true;
  if (wildflowers.instanceColor) wildflowers.instanceColor.needsUpdate = true;
  wildflowers.computeBoundingSphere();
  worldGroup.add(wildflowers);
  disposables.push(wfGeo, wfMat);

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

  // 7d. Rugged Snowy & Rocky Alpine Crags, Cliff Outcrops & Granite Boulders
  const cragCount = 680;
  const cragGeo = new THREE.DodecahedronGeometry(1, 1);
  // Crisp faceted rock sculpting (perturb vertices deterministically)
  const cragPos = cragGeo.attributes.position;
  for (let i = 0; i < cragPos.count; i++) {
    const px = cragPos.getX(i);
    const py = cragPos.getY(i);
    const pz = cragPos.getZ(i);
    const jag = 0.78 + Math.abs(Math.sin(px * 4.3 + py * 2.9 + pz * 3.7)) * 0.44;
    cragPos.setXYZ(i, px * jag, py * (py > 0 ? 1.15 : 0.72) * jag, pz * jag);
  }
  cragGeo.computeVertexNormals();
  const cragMat = new THREE.MeshStandardMaterial({
    map: mountainRockTex,
    roughness: 0.9,
    metalness: 0.04,
  });
  const cragMesh = new THREE.InstancedMesh(cragGeo, cragMat, cragCount);
  cragMesh.castShadow = true;
  cragMesh.receiveShadow = true;

  let cragPlaced = 0;
  for (let i = 0; i < 2200 && cragPlaced < cragCount; i++) {
    let rx: number;
    let rz: number;
    if (i < 1650) {
      // Northern alpine mountains interior, steep faces, ridges & snow-dusted ledges
      rx = -1820 + ((i * 211) % 3640);
      rz = -990 - ((i * 97) % 1080);
    } else {
      // Scenic rocky granite boulders dotting riverbank & foothill trails
      rz = -880 + ((i * 61) % 1760);
      const bankSide = i % 2 === 0 ? 1 : -1;
      rx = sampleRiverCenterX(rz) + bankSide * (RIVER_HALF_WIDTH + 4 + ((i * 17) % 18));
    }
    if (isInsideRoadCorridor(rx, rz, 14)) continue;
    const ry = sampleTerrainHeight(rx, rz);
    if (i < 1650 && ry < 14) continue;

    const isHugeCliff = i < 1650 && ry > 30;
    const sx = isHugeCliff ? 12 + (i % 19) * 1.9 : 1.4 + (i % 5) * 0.9;
    const sy = isHugeCliff ? 9 + (i % 14) * 1.7 : 0.9 + (i % 4) * 0.55;
    const sz = isHugeCliff ? 11 + (i % 17) * 1.8 : 1.3 + (i % 5) * 0.8;
    dummy.position.set(rx, ry - sy * 0.25, rz);
    dummy.rotation.set(((i * 17) % 10) * 0.08, (i * 1.91) % (Math.PI * 2), ((i * 13) % 10) * 0.08);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    cragMesh.setMatrixAt(cragPlaced, dummy.matrix);

    if (ry > 78) {
      color.setHex(cragPlaced % 3 === 0 ? 0xdbe8f5 : 0xf4f9ff);
    } else if (ry > 48) {
      color.setHex(cragPlaced % 2 === 0 ? 0x9fa9b5 : 0xcdd8e3);
    } else {
      color.setHex(cragPlaced % 2 === 0 ? 0x6b7178 : 0x828890);
    }
    cragMesh.setColorAt(cragPlaced, color);
    cragPlaced++;
  }
  cragMesh.count = cragPlaced;
  cragMesh.instanceMatrix.needsUpdate = true;
  if (cragMesh.instanceColor) cragMesh.instanceColor.needsUpdate = true;
  cragMesh.computeBoundingSphere();
  worldGroup.add(cragMesh);
  disposables.push(cragGeo, cragMat);

  return {
    beaconMeshes,
    zoneRings,
    waterMesh,
    waterMeshes,
    potholeMats,
    turbineRotors,
    foliageWindUniform,
    waterTimeUniform,
    city,
    dispose: () => {
      city.dispose();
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


