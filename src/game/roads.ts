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

export type CityBuildingStyle =
  | 'cafe'
  | 'school'
  | 'hall'
  | 'hospital'
  | 'bank'
  | 'bakery'
  | 'bazaar'
  | 'supermarket'
  | 'pharmacy'
  | 'restaurant'
  | 'mosque'
  | 'villa'
  | 'apartment';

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
  facing?: 'north' | 'south' | 'west' | 'east';
  floors?: number;
  style?: CityBuildingStyle;
  hasCourtyard?: boolean;
  courtyardW?: number;
  courtyardD?: number;
  labelUz?: string;
}

export const CITY_DISTRICTS = {
  markaz: { nameUz: 'Markaz (Hokimiyat)', x: 40, z: 66 },
  bozor: { nameUz: 'Bozor Tumani', x: 129, z: 42 },
  turarJoy: { nameUz: 'Turar-joy & Masjid', x: 129, z: 124 },
  bog: { nameUz: "Istirohat Bog'i", x: 36, z: 86 },
  masjid: { nameUz: 'Jome Masjidi', x: 129, z: 102 },
} as const;

export const TOWN_BUILDINGS: TownBuildingDef[] = [
  // 1-TUMAN: MARKAZ (south side of road_town_south z:54, facing north)
  { id: 'town_cafe', x: 14, z: 66.5, width: 11, depth: 8, height: 4.8, wallHex: 0xf6ecd6, roofHex: 0x0e7490, isShop: true, facing: 'north', style: 'cafe', labelUz: 'CHOYXONA' },
  { id: 'town_school', x: 30.5, z: 67, width: 15, depth: 8.8, height: 6.8, wallHex: 0xf3e7cf, roofHex: 0x9a3412, isShop: false, facing: 'north', floors: 2, style: 'school', labelUz: 'MAKTAB' },
  { id: 'town_hall', x: 49, z: 67, width: 15, depth: 9.2, height: 7.4, wallHex: 0xefe9dc, roofHex: 0x0f766e, isShop: false, facing: 'north', floors: 2, style: 'hall', labelUz: 'HOKIMIYAT' },
  { id: 'town_hospital', x: 67.5, z: 67, width: 14, depth: 9, height: 7.2, wallHex: 0xf8fafc, roofHex: 0x334155, isShop: false, facing: 'north', floors: 2, style: 'hospital', labelUz: 'SHIFOXONA' },
  // West Downtown Plaza (east of hwy_ns_main, facing west)
  { id: 'city_bank', x: 11.5, z: 81.5, width: 8.6, depth: 11.2, height: 10.2, wallHex: 0xebe4d4, roofHex: 0x1e293b, isShop: true, facing: 'west', floors: 3, style: 'bank', labelUz: 'BANK' },
  { id: 'city_bakery', x: 11.5, z: 96.5, width: 8.6, depth: 10.4, height: 5.0, wallHex: 0xfde8c8, roofHex: 0xb45309, isShop: true, facing: 'west', floors: 1, style: 'bakery', labelUz: 'NONVOYXONA' },

  // 2-TUMAN: BOZOR (East Commercial & Grand Covered Bazaar)
  { id: 'grand_bazaar', x: 129, z: 33, width: 24, depth: 16, height: 7.6, wallHex: 0xf1e5ce, roofHex: 0x0e7490, isShop: true, facing: 'south', floors: 2, style: 'bazaar', labelUz: 'BOZOR' },
  { id: 'bazaar_supermarket', x: 108, z: 66.5, width: 14, depth: 9, height: 7.2, wallHex: 0xf3eee4, roofHex: 0x1e3a8a, isShop: true, facing: 'north', floors: 2, style: 'supermarket', labelUz: 'MARKET' },
  { id: 'bazaar_pharmacy', x: 129, z: 66.5, width: 12, depth: 8.4, height: 6.4, wallHex: 0xf0fdf4, roofHex: 0x065f46, isShop: true, facing: 'north', floors: 2, style: 'pharmacy', labelUz: 'DORIXONA' },
  { id: 'bazaar_restaurant', x: 150, z: 66.5, width: 14, depth: 9, height: 5.4, wallHex: 0xf8e5c5, roofHex: 0x9a3412, isShop: true, facing: 'north', floors: 1, style: 'restaurant', labelUz: 'OSH MARKAZI' },

  // 3-TUMAN: TURAR-JOY (Jome Masjidi + Enclosed Courtyard Villas + Classic Apartments)
  { id: 'jome_masjid', x: 129, z: 100, width: 20, depth: 16, height: 9.2, wallHex: 0xf8f3e8, roofHex: 0x0e7490, isShop: false, facing: 'south', floors: 2, style: 'mosque', labelUz: 'JOME MASJIDI' },
  { id: 'villa_e1', x: 103, z: 142, width: 11, depth: 9.5, height: 6.4, wallHex: 0xf5ecd8, roofHex: 0xb45309, isShop: false, facing: 'south', floors: 2, style: 'villa', hasCourtyard: true, courtyardW: 20, courtyardD: 24 },
  { id: 'villa_e2', x: 129, z: 142, width: 11.5, depth: 9.5, height: 6.6, wallHex: 0xebd9be, roofHex: 0x0f766e, isShop: false, facing: 'south', floors: 2, style: 'villa', hasCourtyard: true, courtyardW: 21, courtyardD: 24 },
  { id: 'villa_e3', x: 154, z: 142, width: 11, depth: 9.5, height: 6.4, wallHex: 0xf4dfd0, roofHex: 0x334155, isShop: false, facing: 'south', floors: 2, style: 'villa', hasCourtyard: true, courtyardW: 20, courtyardD: 24 },
  // South-Central Classic Residences & Courtyard Villa (south of park road z:114)
  { id: 'apt_sc1', x: 18, z: 132, width: 15, depth: 10.5, height: 12.6, wallHex: 0xeee5d5, roofHex: 0x334155, isShop: true, facing: 'north', floors: 4, style: 'apartment' },
  { id: 'apt_sc2', x: 39, z: 132, width: 14, depth: 10, height: 10.2, wallHex: 0xe6d4bc, roofHex: 0x9a3412, isShop: true, facing: 'north', floors: 3, style: 'apartment' },
  { id: 'villa_sc1', x: 64, z: 140, width: 11, depth: 9.5, height: 6.4, wallHex: 0xf5eee2, roofHex: 0x991b1b, isShop: false, facing: 'south', floors: 2, style: 'villa', hasCourtyard: true, courtyardW: 20, courtyardD: 24 },
];

export const LIVESTOCK_ZONES = {
  horseBarn: { x: -60, z: 81, width: 12, depth: 8 },
  horsePaddock: { minX: -83, maxX: -48, minZ: 87, maxZ: 103 },
  cowBarn: { x: -26, z: 81.5, width: 14, depth: 9 },
  cowPasture: { minX: -45, maxX: -14, minZ: 87, maxZ: 103 },
} as const;

export const ROAD_SEGMENTS: RoadSegmentDef[] = [
  // Primary North-South Trans-Valley Expressway (flush with Grand Valley Ring: z -965..965)
  {
    id: 'hwy_ns_main',
    x: -4,
    z: 0,
    width: 10,
    length: 1930,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 80,
    hasGuardrail: true,
  },
  // Northern East-West Trans-Valley Expressway (flush with Grand Valley Ring: x -965..965)
  {
    id: 'hwy_ew_north',
    x: 0,
    z: -66,
    width: 10,
    length: 1930,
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
  // Farmyard & Shop East-West Avenue (flush between track_west_fields -82 and road_ns_east +84)
  {
    id: 'hwy_ew_farm',
    x: 1,
    z: 8,
    width: 9,
    length: 174,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Shahar Boulevard linking Main Highway (-4) to East Connector (+84)
  {
    id: 'road_town_south',
    x: 40,
    z: 54,
    width: 8,
    length: 92,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Eastern Connector Road (North Hwy -66 <-> Bozor elevatori +88 & East City Quarter)
  {
    id: 'road_ns_east',
    x: 84,
    z: 11,
    width: 8.4,
    length: 158,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 50,
  },
  // Extended City Grid Avenues (Bazaar Boulevard, Park Ave, Mid Connector, East Ave, South Blvd)
  {
    id: 'road_city_bazaar_ew',
    x: 130,
    z: 54,
    width: 8.0,
    length: 92,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  {
    id: 'road_city_park_ew',
    x: 40,
    z: 114,
    width: 7.4,
    length: 90,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  {
    id: 'road_city_mid_ns',
    x: 84,
    z: 126,
    width: 8.4,
    length: 78,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  {
    id: 'road_city_east_ns',
    x: 172,
    z: 108,
    width: 8.0,
    length: 116,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  {
    id: 'road_city_south_ew',
    x: 84,
    z: 162,
    width: 8.4,
    length: 184,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  // Western Dirt Field Access Track (west of Field 1, flush between -66 and +8)
  {
    id: 'track_west_fields',
    x: -82,
    z: -29,
    width: 5.8,
    length: 76,
    orientation: 'ns',
    surface: 'dirt',
    speedLimitKmh: 30,
  },
  // Livestock Farm Road (Chorvachilik va Otchilik Fermasi, flush with hwy_ns_main -4)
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
  // Tegirmon Approach Spur (flush with hwy_ew_north -66)
  {
    id: 'spur_tegirmon',
    x: -86,
    z: -74,
    width: 8,
    length: 18,
    orientation: 'ns',
    surface: 'dirt',
    speedLimitKmh: 30,
  },
  // Gavan ombori Approach Spur (flush with hwy_ew_north -66)
  {
    id: 'spur_gavan',
    x: 68,
    z: -74,
    width: 8,
    length: 18,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Bozor elevatori Approach Spur (flush with road_ns_east +84)
  {
    id: 'spur_elevator',
    x: 76,
    z: 88,
    width: 8,
    length: 18,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 30,
  },
  // Outer Regional Sell Hub Spurs (flush with Ring Expressway)
  {
    id: 'spur_shimol_baza',
    x: -180,
    z: -948,
    width: 9,
    length: 28,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  {
    id: 'spur_garb_port',
    x: -946,
    z: 180,
    width: 9,
    length: 30,
    orientation: 'ew',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  {
    id: 'spur_janub_zavod',
    x: 320,
    z: 946,
    width: 9,
    length: 28,
    orientation: 'ns',
    surface: 'asphalt',
    speedLimitKmh: 40,
  },
  // Regional Outpost Dirt Access Spurs connecting outer corners (-960,-960) & (960,-960)
  {
    id: 'spur_outpost_nw_x',
    x: -1010,
    z: -960,
    width: 7.0,
    length: 102,
    orientation: 'ew',
    surface: 'dirt',
    speedLimitKmh: 40,
  },
  {
    id: 'spur_outpost_nw_z',
    x: -1060,
    z: -1000,
    width: 7.0,
    length: 84,
    orientation: 'ns',
    surface: 'dirt',
    speedLimitKmh: 40,
  },
  {
    id: 'spur_outpost_se_x',
    x: 1010,
    z: -960,
    width: 7.0,
    length: 102,
    orientation: 'ew',
    surface: 'dirt',
    speedLimitKmh: 40,
  },
  {
    id: 'spur_outpost_se_z',
    x: 1060,
    z: -1000,
    width: 7.0,
    length: 84,
    orientation: 'ns',
    surface: 'dirt',
    speedLimitKmh: 40,
  },
];

export interface RoadIntersectionDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  isTownCrosswalk: boolean;
}

export const ROAD_INTERSECTIONS: RoadIntersectionDef[] = (() => {
  const list: RoadIntersectionDef[] = [];
  const asphaltSegs = ROAD_SEGMENTS.filter((s) => s.surface === 'asphalt');
  for (let i = 0; i < asphaltSegs.length; i++) {
    const a = asphaltSegs[i];
    if (a.orientation !== 'ns') continue;
    const aMinX = a.x - a.width * 0.5;
    const aMaxX = a.x + a.width * 0.5;
    const aMinZ = a.z - a.length * 0.5;
    const aMaxZ = a.z + a.length * 0.5;
    for (let j = 0; j < asphaltSegs.length; j++) {
      const b = asphaltSegs[j];
      if (b.orientation !== 'ew') continue;
      const bMinX = b.x - b.length * 0.5;
      const bMaxX = b.x + b.length * 0.5;
      const bMinZ = b.z - b.width * 0.5;
      const bMaxZ = b.z + b.width * 0.5;

      const ox = Math.min(aMaxX, bMaxX) - Math.max(aMinX, bMinX);
      const oz = Math.min(aMaxZ, bMaxZ) - Math.max(aMinZ, bMinZ);
      if (ox > 1 && oz > 1) {
        const cx = (Math.max(aMinX, bMinX) + Math.min(aMaxX, bMaxX)) * 0.5;
        const cz = (Math.max(aMinZ, bMinZ) + Math.min(aMaxZ, bMaxZ)) * 0.5;
        const isTownCrosswalk =
          (a.id === 'hwy_ns_main' ||
            a.id === 'road_ns_east' ||
            a.id === 'road_city_mid_ns' ||
            a.id === 'road_city_east_ns') &&
          (b.id === 'hwy_ew_farm' ||
            b.id === 'road_town_south' ||
            b.id === 'road_city_bazaar_ew' ||
            b.id === 'road_city_park_ew' ||
            b.id === 'road_city_south_ew');
        list.push({
          id: `ix_${a.id}_${b.id}`,
          x: cx,
          z: cz,
          width: ox + 0.25,
          depth: oz + 0.25,
          isTownCrosswalk,
        });
      }
    }
  }
  return list;
})();

export interface RoadDefectDef {
  id: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  rotY: number;
  kind: 'patch' | 'pothole';
  surface: 'asphalt' | 'dirt';
}

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

export const ROAD_DEFECTS: RoadDefectDef[] = (() => {
  const defects: RoadDefectDef[] = [];
  const nearIntersection = (px: number, pz: number, margin: number): boolean => {
    for (const ix of ROAD_INTERSECTIONS) {
      if (
        Math.abs(px - ix.x) < ix.width * 0.5 + margin &&
        Math.abs(pz - ix.z) < ix.depth * 0.5 + margin
      ) {
        return true;
      }
    }
    return false;
  };

  for (let si = 0; si < ROAD_SEGMENTS.length; si++) {
    const seg = ROAD_SEGMENTS[si];
    if (seg.length < 48) continue; // Keep short approach spurs crisp and smooth
    const isDirt = seg.surface === 'dirt';
    const step = seg.length > 500 ? 78 : isDirt ? 18 : 30;
    const count = Math.max(1, Math.floor((seg.length - 30) / step));

    for (let k = 0; k < count; k++) {
      const seed = si * 197 + k * 31 + 7;
      if (hash01(seed) < (isDirt ? 0.28 : 0.42)) continue;
      const t = ((k + 0.5) / count - 0.5) * (seg.length - 28);
      const jitterAlong = (hash01(seed + 3) - 0.5) * (step * 0.42);
      const along = t + jitterAlong;
      const laneOffset = (hash01(seed + 5) - 0.5) * (seg.width * 0.52);

      const px = seg.orientation === 'ns' ? seg.x + laneOffset : seg.x + along;
      const pz = seg.orientation === 'ns' ? seg.z + along : seg.z + laneOffset;
      if (nearIntersection(px, pz, 9)) continue;

      const isPothole = hash01(seed + 11) > (isDirt ? 0.35 : 0.56);
      const w = isPothole
        ? 1.45 + hash01(seed + 13) * 1.1
        : 2.2 + hash01(seed + 13) * 1.8;
      const d = isPothole
        ? 1.2 + hash01(seed + 17) * 0.9
        : 3.0 + hash01(seed + 17) * 2.6;
      const baseRot = seg.orientation === 'ew' ? Math.PI / 2 : 0;
      const rotY = baseRot + (hash01(seed + 19) - 0.5) * (isPothole ? 0.9 : 0.08);

      defects.push({
        id: `def_${seg.id}_${k}`,
        x: px,
        z: pz,
        width: w,
        depth: d,
        rotY,
        kind: isPothole ? 'pothole' : 'patch',
        surface: seg.surface,
      });
    }
  }
  return defects;
})();

export function queryRoadDefectAt(x: number, z: number): 'none' | 'patch' | 'pothole' {
  for (let i = 0; i < ROAD_DEFECTS.length; i++) {
    const def = ROAD_DEFECTS[i];
    const r = Math.max(def.width, def.depth) * 0.48;
    const dx = x - def.x;
    const dz = z - def.z;
    if (dx * dx + dz * dz <= r * r) {
      return def.kind;
    }
  }
  return 'none';
}

export function isInsideRoadCorridor(x: number, z: number, margin = 15): boolean {
  for (let i = 0; i < ROAD_SEGMENTS.length; i++) {
    const seg = ROAD_SEGMENTS[i];
    const halfW = (seg.orientation === 'ns' ? seg.width : seg.length) * 0.5 + margin;
    const halfD = (seg.orientation === 'ns' ? seg.length : seg.width) * 0.5 + margin;
    if (Math.abs(x - seg.x) <= halfW && Math.abs(z - seg.z) <= halfD) return true;
  }
  return false;
}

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
    minX: b.x - b.width * 0.5 - 0.35,
    maxX: b.x + b.width * 0.5 + 0.35,
    minZ: b.z - b.depth * 0.5 - 0.35,
    maxZ: b.z + b.depth * 0.5 + 0.35,
  })),
  // Mosque Twin Minaret Towers & Bazaar North Plaza
  { id: 'mosque_minaret_w', minX: 113.5, maxX: 116.5, minZ: 88.5, maxZ: 91.5 },
  { id: 'mosque_minaret_e', minX: 141.5, maxX: 144.5, minZ: 88.5, maxZ: 91.5 },
  // Park Playground Equipment Pad
  { id: 'park_playground', minX: 50.5, maxX: 59.5, minZ: 101.2, maxZ: 107.8 },
];

export const POND_POS = { x: 36, z: 92, rx: 14, rz: 10 };

export const VALLEY_LAKES = [
  { id: 'oasis_north', x: 280, z: -760, rx: 120, rz: 85 },
  { id: 'grand_west', x: -680, z: 620, rx: 150, rz: 105 },
] as const;

export const RIVER_HALF_WIDTH = 22;

export function sampleRiverCenterX(z: number): number {
  return -178 + Math.sin(z * 0.0038 + 0.4) * 28 + Math.cos(z * 0.0019) * 14;
}

export function sampleSeaShoreZ(x: number): number {
  return 1070 + Math.sin(x * 0.0024 + 0.5) * 42 + Math.cos(x * 0.0052) * 18;
}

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
  // Main Shahar, Markaz, Park, Bozor & Turar-joy flat terrace
  const townPadDist = Math.max(Math.abs(x - 40) - 42, Math.abs(z - 86) - 28);
  if (townPadDist < 8) {
    flatMask = Math.max(flatMask, Math.min(1, (8 - townPadDist) / 8));
  }
  // East Bozor & Turar-joy terrace
  const eastCityDist = Math.max(Math.abs(x - 130) - 46, Math.abs(z - 88) - 78);
  if (eastCityDist < 10) {
    flatMask = Math.max(flatMask, Math.min(1, (10 - eastCityDist) / 10));
  }
  // South-Central Residential terrace
  const southResDist = Math.max(Math.abs(x - 40) - 42, Math.abs(z - 138) - 26);
  if (southResDist < 8) {
    flatMask = Math.max(flatMask, Math.min(1, (8 - southResDist) / 8));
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

  // Roads + wide shoulder blend (prevents coarse terrain triangles from poking through highways)
  for (const seg of ROAD_SEGMENTS) {
    const halfW = (seg.orientation === 'ns' ? seg.width : seg.length) * 0.5 + 14;
    const halfD = (seg.orientation === 'ns' ? seg.length : seg.width) * 0.5 + 14;
    const rd = Math.max(Math.abs(x - seg.x) - halfW, Math.abs(z - seg.z) - halfD);
    if (rd < 16) {
      flatMask = Math.max(flatMask, Math.min(1, (16 - rd) / 16));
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

  // Meandering North-South Riverbed ("daryo") carved gracefully through the valley
  const riverCx = sampleRiverCenterX(z);
  const riverDist = Math.abs(x - riverCx);
  if (z > -1350 && z < 1180 && riverDist < RIVER_HALF_WIDTH + 18) {
    const rt = Math.max(0, 1 - riverDist / (RIVER_HALF_WIDTH + 14));
    const riverCarve = -3.2 * Math.pow(rt, 1.6);
    // Do not erase road bridge decks? Roads stay flat at y=0, water is at -0.55 so river flows cleanly beneath road bridges!
    pondDepth = Math.min(pondDepth, riverCarve);
  }

  // Wide Open Rolling Plains & Golden Meadow Swells (no enclosing wall!)
  const valleySwell =
    (Math.sin(x * 0.014 + 0.7) * Math.cos(z * 0.013 - 0.4) * 1.15 +
      Math.sin((x + z) * 0.0045) * 1.55 +
      Math.cos(x * 0.0035 - z * 0.0042) * 1.05 +
      0.45) *
    (1 - flatMask);

  // One-Sided Dramatic Jagged Alpine Mountain Range ONLY along the North/NW horizon (z < -1040)
  let mountain = 0;
  if (z < -1020) {
    const tNorth = Math.min(1.6, (-1020 - z) / 560);
    // Natural ridge variation so peaks taper gently on far East/West instead of forming a boxy wall
    const spanFade = Math.max(0.18, 1 - Math.pow(Math.max(0, Math.abs(x + 120) - 980) / 1400, 1.4));
    // Ridged multifractal math creates sharp dramatic craggy peaks (never rounded hills!)
    const r1 = 1 - Math.abs(Math.sin(x * 0.0038 + z * 0.0021));
    const r2 = 1 - Math.abs(Math.sin(x * 0.0092 - z * 0.0064 + 1.3));
    const r3 = 1 - Math.abs(Math.cos(x * 0.018 + z * 0.015));
    const sharpRidge = Math.pow(r1, 2.2) * 165 + Math.pow(r2, 2.0) * 68 + r3 * 22;
    const baseLift = Math.pow(tNorth, 1.45) * 95;
    mountain = (baseLift + sharpRidge * Math.min(1, tNorth * 1.35)) * spanFade * (1 - flatMask * 0.94);
  }

  // Sweeping Southern Golden Coastline sloping gently into the Vast Sea ("dengiz")
  let seaSlope = 0;
  const shoreZ = sampleSeaShoreZ(x);
  if (z > shoreZ - 70) {
    const st = (z - (shoreZ - 70)) / 180;
    seaSlope = -Math.min(5.2, Math.pow(Math.max(0, st), 1.35) * 4.2) * (1 - flatMask * 0.9);
  }

  return Math.max(-5.2, valleySwell + pondDepth + seaSlope + Math.max(0, mountain));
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
          (x >= -6 && x <= 178 && z >= 4 && z <= 168) ||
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
