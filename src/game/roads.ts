import { FARM_SILO_POS, FIELD_CONFIGS, SELL_POINTS, SHOP_YARD_POS } from './constants';
import { SurfaceType } from '../types/game';

export interface RoadSegmentDef {
  id: string;
  x: number;
  z: number;
  width: number;
  length: number;
  orientation: 'ns' | 'ew'; // ns = length along Z, ew = length along X
  surface: 'asphalt' | 'dirt';
  speedLimitKmh: number;
  hasGuardrail?: boolean;
}

export interface BoxCollider {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const FUEL_STATION_POS = { x: 8, z: 39, radius: 6.0 };

export interface TownBuildingDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  wallHex: number;
  roofHex: number;
  isShop: boolean;
  facing?: 'north' | 'west' | 'east';
  floors?: number;
}

export const TOWN_BUILDINGS: TownBuildingDef[] = [
  // Main Shahar Boulevard (south side of road_town_south, facing north)
  { id: 'town_cafe', x: 14, z: 66, width: 10, depth: 7.5, height: 4.4, wallHex: 0xfef3c7, roofHex: 0x0f766e, isShop: true, facing: 'north' },
  { id: 'town_house_1', x: 29, z: 66, width: 8.6, depth: 7.0, height: 4.0, wallHex: 0xf1f5f9, roofHex: 0xb45309, isShop: false, facing: 'north' },
  { id: 'town_house_2', x: 44, z: 66, width: 9.0, depth: 7.2, height: 4.2, wallHex: 0xe0f2fe, roofHex: 0x334155, isShop: false, facing: 'north' },
  { id: 'town_hall', x: 58.5, z: 66, width: 10.2, depth: 7.8, height: 5.4, wallHex: 0xe2e8f0, roofHex: 0x991b1b, isShop: true, facing: 'north', floors: 2 },
  { id: 'city_tower', x: 71.5, z: 66, width: 8.6, depth: 7.4, height: 8.2, wallHex: 0xdbeafe, roofHex: 0x1e3a8a, isShop: true, facing: 'north', floors: 3 },
  // West Downtown Plaza (east of hwy_ns_main, facing west onto highway)
  { id: 'city_bank', x: 11, z: 79, width: 8.0, depth: 10.0, height: 7.8, wallHex: 0xf8fafc, roofHex: 0x0f172a, isShop: true, facing: 'west', floors: 3 },
  { id: 'city_bakery', x: 11, z: 92, width: 8.0, depth: 10.0, height: 4.6, wallHex: 0xfde68a, roofHex: 0xb91c1c, isShop: true, facing: 'west' },
  // East City Quarter (east of road_ns_east, facing west onto east avenue)
  { id: 'city_villa_1', x: 99, z: 25, width: 8.4, depth: 10.0, height: 4.8, wallHex: 0xfef2f2, roofHex: 0x9a3412, isShop: false, facing: 'west', floors: 2 },
  { id: 'city_villa_2', x: 99, z: 39, width: 8.4, depth: 10.0, height: 4.5, wallHex: 0xecfdf5, roofHex: 0x065f46, isShop: false, facing: 'west', floors: 2 },
  { id: 'city_school', x: 99.5, z: 54, width: 9.2, depth: 11.4, height: 6.2, wallHex: 0xf1f5f9, roofHex: 0x7c2d12, isShop: true, facing: 'west', floors: 2 },
  { id: 'city_apt_2', x: 99, z: 69, width: 8.4, depth: 10.4, height: 8.6, wallHex: 0xe2e8f0, roofHex: 0x334155, isShop: false, facing: 'west', floors: 3 },
];

export const LIVESTOCK_ZONES = {
  horseBarn: { x: -60, z: 81, width: 12, depth: 8 },
  horsePaddock: { minX: -83, maxX: -48, minZ: 87, maxZ: 103 },
  cowBarn: { x: -26, z: 81.5, width: 14, depth: 9 },
  cowPasture: { minX: -45, maxX: -14, minZ: 87, maxZ: 103 },
} as const;

export const ROAD_SEGMENTS: RoadSegmentDef[] = [
  // Primary North-South Trans-Valley Expressway (z: -1220..1220)
  {
    id: 'hwy_ns_main',
    x: -4,
    z: 0,
    width: 10,
    length: 2440,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 80,
    hasGuardrail: true,
  },
  // Northern East-West Trans-Valley Expressway (x: -1220..1220)
  {
    id: 'hwy_ew_north',
    x: 0,
    z: -66,
    width: 10,
    length: 2440,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 80,
    hasGuardrail: true,
  },
  // Grand Valley Ring Expressway (±960m Square Loop)
  {
    id: 'ring_north',
    x: 0,
    z: -960,
    width: 10,
    length: 1930,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 80,
    hasGuardrail: true,
  },
  {
    id: 'ring_south',
    x: 0,
    z: 960,
    width: 10,
    length: 1930,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 80,
    hasGuardrail: true,
  },
  {
    id: 'ring_west',
    x: -960,
    z: 0,
    width: 10,
    length: 1930,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 80,
    hasGuardrail: true,
  },
  {
    id: 'ring_east',
    x: 960,
    z: 0,
    width: 10,
    length: 1930,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 80,
    hasGuardrail: true,
  },
  // Quadrant Collector Highways serving Outer Mega-Fields & Lakes
  {
    id: 'road_nw_ns',
    x: -505,
    z: -513,
    width: 8,
    length: 894,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  {
    id: 'road_nw_ew',
    x: -482,
    z: -495,
    width: 8,
    length: 956,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  {
    id: 'road_ne_ns',
    x: 540,
    z: -513,
    width: 8,
    length: 894,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  {
    id: 'road_ne_ew',
    x: 478,
    z: -495,
    width: 8,
    length: 964,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  {
    id: 'road_sw_ns',
    x: -510,
    z: 447,
    width: 8,
    length: 1026,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  {
    id: 'road_sw_ew',
    x: -482,
    z: 480,
    width: 8,
    length: 956,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  {
    id: 'road_se_ns',
    x: 535,
    z: 447,
    width: 8,
    length: 1026,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  {
    id: 'road_se_ew',
    x: 478,
    z: 495,
    width: 8,
    length: 964,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 70,
  },
  // Farmyard & Shop East-West Avenue (south of Field 1 & Field 2)
  {
    id: 'hwy_ew_farm',
    x: 0,
    z: 8,
    width: 9,
    length: 204,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Shahar Boulevard linking Main Highway to East Connector
  {
    id: 'road_town_south',
    x: 40,
    z: 54,
    width: 8,
    length: 88,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Eastern Connector Road (North Hwy <-> Bozor elevatori & East City Quarter)
  {
    id: 'road_ns_east',
    x: 84,
    z: 11,
    width: 8.4,
    length: 154,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 50,
  },
  // Western Dirt Field Access Track (west of Field 1, clear of crops)
  {
    id: 'track_west_fields',
    x: -82,
    z: -29,
    width: 5.8,
    length: 74,
    orientation: 'ns',
    surface: 'dirt',
    speedLimitKmh: 30,
  },
  // Livestock Farm Road (Chorvachilik va Otchilik Fermasi)
  {
    id: 'spur_livestock',
    x: -44,
    z: 71,
    width: 7.0,
    length: 80,
    orientation: 'ew',
    surface: 'dirt',
    speedLimitKmh: 30,
  },
  // Tegirmon Approach Spur
  {
    id: 'spur_tegirmon',
    x: -86,
    z: -74,
    width: 8,
    length: 16,
    orientation: 'ns',
    surface: 'dirt',
    speedLimitKmh: 30,
  },
  // Gavan ombori Approach Spur
  {
    id: 'spur_gavan',
    x: 68,
    z: -74,
    width: 8,
    length: 16,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Bozor elevatori Approach Spur
  {
    id: 'spur_elevator',
    x: 76,
    z: 88,
    width: 8,
    length: 16,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Outer Regional Sell Hub Spurs
  {
    id: 'spur_shimol_baza',
    x: -180,
    z: -948,
    width: 9,
    length: 26,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  {
    id: 'spur_garb_port',
    x: -946,
    z: 180,
    width: 9,
    length: 28,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  {
    id: 'spur_janub_zavod',
    x: 320,
    z: 946,
    width: 9,
    length: 26,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
];

export const STATIC_COLLIDERS: BoxCollider[] = [
  // Red Barn at (22, 37)
  { id: 'barn', minX: 16.4, maxX: 27.6, minZ: 29.4, maxZ: 44.6 },
  // Twin Silo Towers at FARM_SILO_POS (8, 22)
  { id: 'silo_towers', minX: FARM_SILO_POS.x - 5.4, maxX: FARM_SILO_POS.x + 5.4, minZ: FARM_SILO_POS.z - 5.2, maxZ: FARM_SILO_POS.z + 0.2 },
  // Shop Building at (SHOP_YARD_POS.x, SHOP_YARD_POS.z + 10) -> (54, 36)
  { id: 'shop_hall', minX: SHOP_YARD_POS.x - 7.3, maxX: SHOP_YARD_POS.x + 7.3, minZ: SHOP_YARD_POS.z + 5.3, maxZ: SHOP_YARD_POS.z + 14.7 },
  // Fuel Station Canopy Pillars at (8, 39)
  { id: 'fuel_pump', minX: FUEL_STATION_POS.x - 2.6, maxX: FUEL_STATION_POS.x + 0.6, minZ: FUEL_STATION_POS.z - 1.2, maxZ: FUEL_STATION_POS.z + 1.2 },
  // Sell Point Buildings
  { id: 'sp_tegirmon', minX: SELL_POINTS[0].x - 4.4, maxX: SELL_POINTS[0].x + 4.4, minZ: SELL_POINTS[0].z - 11.4, maxZ: SELL_POINTS[0].z - 3.8 },
  { id: 'sp_gavan', minX: SELL_POINTS[1].x - 6.4, maxX: SELL_POINTS[1].x + 6.4, minZ: SELL_POINTS[1].z - 12.8, maxZ: SELL_POINTS[1].z - 4.2 },
  { id: 'sp_elevator', minX: SELL_POINTS[2].x - 4.8, maxX: SELL_POINTS[2].x + 4.8, minZ: SELL_POINTS[2].z - 11.2, maxZ: SELL_POINTS[2].z - 5.8 },
  { id: 'sp_shimol_baza', minX: SELL_POINTS[3].x - 6.8, maxX: SELL_POINTS[3].x + 6.8, minZ: SELL_POINTS[3].z + 4.2, maxZ: SELL_POINTS[3].z + 13.0 },
  { id: 'sp_garb_port', minX: SELL_POINTS[4].x + 4.2, maxX: SELL_POINTS[4].x + 13.0, minZ: SELL_POINTS[4].z - 6.6, maxZ: SELL_POINTS[4].z + 6.6 },
  { id: 'sp_janub_zavod', minX: SELL_POINTS[5].x - 6.8, maxX: SELL_POINTS[5].x + 6.8, minZ: SELL_POINTS[5].z - 13.0, maxZ: SELL_POINTS[5].z - 4.2 },
  // Regional Scenic Outpost Barns/Silos
  { id: 'outpost_nw_barn', minX: -1067, maxX: -1053, minZ: -1048, maxZ: -1032 },
  { id: 'outpost_se_barn', minX: 1053, maxX: 1067, minZ: -1048, maxZ: -1032 },
  // Livestock Barns & Pastures
  {
    id: 'horse_barn',
    minX: LIVESTOCK_ZONES.horseBarn.x - 6.2,
    maxX: LIVESTOCK_ZONES.horseBarn.x + 6.2,
    minZ: LIVESTOCK_ZONES.horseBarn.z - 4.2,
    maxZ: LIVESTOCK_ZONES.horseBarn.z + 4.2,
  },
  {
    id: 'cow_barn',
    minX: LIVESTOCK_ZONES.cowBarn.x - 7.2,
    maxX: LIVESTOCK_ZONES.cowBarn.x + 7.2,
    minZ: LIVESTOCK_ZONES.cowBarn.z - 4.7,
    maxZ: LIVESTOCK_ZONES.cowBarn.z + 4.7,
  },
  {
    id: 'horse_paddock_fence',
    minX: LIVESTOCK_ZONES.horsePaddock.minX - 0.3,
    maxX: LIVESTOCK_ZONES.horsePaddock.maxX + 0.3,
    minZ: LIVESTOCK_ZONES.horsePaddock.minZ - 0.3,
    maxZ: LIVESTOCK_ZONES.horsePaddock.maxZ + 0.3,
  },
  {
    id: 'cow_pasture_fence',
    minX: LIVESTOCK_ZONES.cowPasture.minX - 0.3,
    maxX: LIVESTOCK_ZONES.cowPasture.maxX + 0.3,
    minZ: LIVESTOCK_ZONES.cowPasture.minZ - 0.3,
    maxZ: LIVESTOCK_ZONES.cowPasture.maxZ + 0.3,
  },
  // City Buildings
  ...TOWN_BUILDINGS.map((b) => ({
    id: b.id,
    minX: b.x - b.width * 0.5 - 0.2,
    maxX: b.x + b.width * 0.5 + 0.2,
    minZ: b.z - b.depth * 0.5 - 0.2,
    maxZ: b.z + b.depth * 0.5 + 0.2,
  })),
];

export const POND_POS = { x: 36, z: 92, rx: 14, rz: 10 };

export const VALLEY_LAKES = [
  { id: 'oasis_north', x: 280, z: -760, rx: 120, rz: 85 },
  { id: 'grand_west', x: -680, z: 620, rx: 150, rz: 105 },
] as const;

export function sampleTerrainHeight(x: number, z: number): number {
  let flatMask = 0;

  // Farmyard concrete pad at (16, 30) size 28x32
  const farmPadDist = Math.max(Math.abs(x - 16) - 14, Math.abs(z - 30) - 16);
  if (farmPadDist < 6) {
    flatMask = Math.max(flatMask, Math.min(1, (6 - farmPadDist) / 6));
  }
  // Shop yard apron at (54, 28) size 34x26
  const shopPadDist = Math.max(Math.abs(x - SHOP_YARD_POS.x) - 17, Math.abs(z - (SHOP_YARD_POS.z + 2)) - 13);
  if (shopPadDist < 6) {
    flatMask = Math.max(flatMask, Math.min(1, (6 - shopPadDist) / 6));
  }
  // Main Shahar & West Downtown flat terrace
  const townPadDist = Math.max(Math.abs(x - 39) - 38, Math.abs(z - 67) - 10);
  if (townPadDist < 6) {
    flatMask = Math.max(flatMask, Math.min(1, (6 - townPadDist) / 6));
  }
  const westCityDist = Math.max(Math.abs(x - 11) - 10, Math.abs(z - 84) - 15);
  if (westCityDist < 6) {
    flatMask = Math.max(flatMask, Math.min(1, (6 - westCityDist) / 6));
  }
  // East City Quarter terrace
  const eastCityDist = Math.max(Math.abs(x - 98) - 10, Math.abs(z - 47) - 30);
  if (eastCityDist < 6) {
    flatMask = Math.max(flatMask, Math.min(1, (6 - eastCityDist) / 6));
  }
  // Livestock Farm terrace (Ot va Sigir Fermasi)
  const livestockDist = Math.max(Math.abs(x - (-49)) - 38, Math.abs(z - 87) - 18);
  if (livestockDist < 6) {
    flatMask = Math.max(flatMask, Math.min(1, (6 - livestockDist) / 6));
  }

  // Fields + headland margin
  for (const fc of FIELD_CONFIGS) {
    const fd = Math.max(
      Math.abs(x - fc.centerX) - fc.width * 0.5 - 4,
      Math.abs(z - fc.centerZ) - fc.depth * 0.5 - 4,
    );
    if (fd < 8) {
      flatMask = Math.max(flatMask, Math.min(1, (8 - fd) / 8));
    }
  }

  // Roads + shoulder blend
  for (const seg of ROAD_SEGMENTS) {
    const halfW = (seg.orientation === 'ns' ? seg.width : seg.length) * 0.5 + 3.5;
    const halfD = (seg.orientation === 'ns' ? seg.length : seg.width) * 0.5 + 3.5;
    const rd = Math.max(Math.abs(x - seg.x) - halfW, Math.abs(z - seg.z) - halfD);
    if (rd < 7) {
      flatMask = Math.max(flatMask, Math.min(1, (7 - rd) / 7));
    }
  }

  // Sell points pads
  for (const sp of SELL_POINTS) {
    const sd = Math.hypot(x - sp.x, z - sp.z) - 18;
    if (sd < 7) {
      flatMask = Math.max(flatMask, Math.min(1, (7 - sd) / 7));
    }
  }

  // Regional outposts pads
  for (const [ox, oz] of [
    [-1060, -1040],
    [1060, -1040],
  ]) {
    const od = Math.hypot(x - ox, z - oz) - 24;
    if (od < 8) {
      flatMask = Math.max(flatMask, Math.min(1, (8 - od) / 8));
    }
  }

  // Natural irrigation pond depression at POND_POS
  const pdx = (x - POND_POS.x) / POND_POS.rx;
  const pdz = (z - POND_POS.z) / POND_POS.rz;
  const pondRad = Math.hypot(pdx, pdz);
  let pondDepth = 0;
  if (pondRad < 1.35) {
    const t = Math.max(0, 1 - pondRad / 1.25);
    pondDepth = -1.65 * t * t;
  }

  // Grand Valley Lakes depressions
  for (const lake of VALLEY_LAKES) {
    const ldx = (x - lake.x) / lake.rx;
    const ldz = (z - lake.z) / lake.rz;
    const lr = Math.hypot(ldx, ldz);
    if (lr < 1.25) {
      const t = Math.max(0, 1 - lr / 1.2);
      pondDepth = Math.min(pondDepth, -3.4 * t * t);
    }
  }

  const dist = Math.max(Math.abs(x), Math.abs(z));
  const valleySwell =
    (Math.sin(x * 0.018 + 0.7) * Math.cos(z * 0.016 - 0.4) * 1.45 +
      Math.sin((x + z) * 0.0065) * 1.85 +
      Math.cos(x * 0.0045 - z * 0.0052) * 1.15 +
      0.65) *
    (1 - flatMask);

  // Outer Valley Alpine Mountain Ring (beyond 1140m from origin, keeping flat roads/outposts clear)
  let mountain = 0;
  if (dist > 1140) {
    const t = (dist - 1140) / 360;
    const ridgeNoise =
      Math.sin(x * 0.0095) * Math.cos(z * 0.0095) * 16 +
      Math.sin((x - z) * 0.017) * 9.5;
    mountain =
      (Math.pow(t, 1.35) * 58 + ridgeNoise * Math.min(1, t * 1.4)) *
      (1 - flatMask * 0.92);
  }

  return Math.max(-3.4, valleySwell + pondDepth + Math.max(0, mountain));
}

export function sampleTerrainSlope(
  x: number,
  z: number,
): { height: number; slopeX: number; slopeZ: number } {
  const eps = 0.85;
  const h = sampleTerrainHeight(x, z);
  const hx = sampleTerrainHeight(x + eps, z) - sampleTerrainHeight(x - eps, z);
  const hz = sampleTerrainHeight(x, z + eps) - sampleTerrainHeight(x, z - eps);
  return {
    height: h,
    slopeX: hx / (2 * eps),
    slopeZ: hz / (2 * eps),
  };
}

export interface SurfaceQueryResult {
  surface: SurfaceType;
  rollingResistance: number;
  grip: number;
  speedLimitKmh: number;
}

export function querySurfaceAt(x: number, z: number): SurfaceQueryResult {
  let onDirt = false;
  for (const seg of ROAD_SEGMENTS) {
    const halfW = (seg.orientation === 'ns' ? seg.width : seg.length) * 0.5;
    const halfD = (seg.orientation === 'ns' ? seg.length : seg.width) * 0.5;
    if (Math.abs(x - seg.x) <= halfW && Math.abs(z - seg.z) <= halfD) {
      if (seg.surface === 'asphalt') {
        const nearTownZone =
          (x >= -6 && x <= 78 && z >= 4 && z <= 96) ||
          (x >= 79 && x <= 90 && z >= 18 && z <= 76) ||
          SELL_POINTS.some((sp) => Math.hypot(x - sp.x, z - sp.z) < 20);
        const centralHwyZone = Math.abs(x) < 110 && Math.abs(z) < 110;
        return {
          surface: 'asphalt',
          rollingResistance: 0.015,
          grip: 1.0,
          speedLimitKmh: nearTownZone ? 30 : centralHwyZone ? Math.min(seg.speedLimitKmh, 50) : seg.speedLimitKmh,
        };
      }
      onDirt = true;
    }
  }

  // Farmyard concrete pad, shop apron, town sidewalks, and livestock aprons
  if (Math.abs(x - 16) <= 14 && Math.abs(z - 30) <= 16) {
    return { surface: 'asphalt', rollingResistance: 0.02, grip: 0.96, speedLimitKmh: 30 };
  }
  if (Math.abs(x - SHOP_YARD_POS.x) <= 17 && Math.abs(z - (SHOP_YARD_POS.z + 2)) <= 13) {
    return { surface: 'asphalt', rollingResistance: 0.02, grip: 0.96, speedLimitKmh: 30 };
  }
  if (
    (x >= 1 && x <= 78 && z >= 58 && z <= 62) ||
    (x >= 1 && x <= 6 && z >= 62 && z <= 98) ||
    (x >= 88.2 && x <= 93 && z >= 18 && z <= 76)
  ) {
    return { surface: 'asphalt', rollingResistance: 0.02, grip: 0.96, speedLimitKmh: 25 };
  }

  if (onDirt || (x >= -70 && x <= -16 && z >= 73 && z <= 77)) {
    return { surface: 'dirt', rollingResistance: 0.045, grip: 0.88, speedLimitKmh: 30 };
  }

  for (const fc of FIELD_CONFIGS) {
    if (
      Math.abs(x - fc.centerX) <= fc.width * 0.5 &&
      Math.abs(z - fc.centerZ) <= fc.depth * 0.5
    ) {
      return { surface: 'field', rollingResistance: 0.088, grip: 0.8, speedLimitKmh: 35 };
    }
  }

  return { surface: 'grass', rollingResistance: 0.055, grip: 0.85, speedLimitKmh: 40 };
}
