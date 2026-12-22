export type CropType = 'wheat' | 'canola' | 'corn' | 'beet' | 'potato';

export type SoilState = 'harvested' | 'cultivated' | 'seeded';

export type FieldId =
  | 'field_1'
  | 'field_2'
  | 'field_3'
  | 'field_4'
  | 'field_5'
  | 'field_6'
  | 'field_7'
  | 'field_8'
  | 'field_9'
  | 'field_10';

export type VehicleKind = 'tractor' | 'harvester' | 'supercar';

export type ImplementKind = 'cultivator' | 'seeder' | 'tipper' | 'weight';

export type HitchSide = 'front' | 'rear';

export type SellPointId =
  | 'tegirmon'
  | 'gavan'
  | 'elevator'
  | 'shimol_baza'
  | 'garb_port'
  | 'janub_zavod';

export type CameraMode = 'chase' | 'cockpit' | 'orbit';

export type PriceTrend = 'up' | 'down' | 'stable';

export interface CropDefinition {
  id: CropType;
  nameUz: string;
  seedCostPerCell: number;
  yieldLitersPerCell: number;
  basePricePer1000L: number;
  growDurationSec: number;
  stalkColorHex: number;
  ripeColorHex: number;
  uiColor: string;
}

export interface FieldCell {
  soil: SoilState;
  crop: CropType | null;
  growth: number; // 0 to 1
}

export interface FieldConfig {
  id: FieldId;
  nameUz: string;
  centerX: number;
  centerZ: number;
  width: number;
  depth: number;
  cols: number;
  rows: number;
  price: number;
  defaultOwned: boolean;
}

export interface FieldRuntime {
  config: FieldConfig;
  owned: boolean;
  cells: FieldCell[];
  dirtyTexture: boolean;
  dirtyCrops: boolean;
}

export interface ShopCatalogItem {
  id: string;
  category: 'tractor' | 'harvester' | 'supercar' | 'implement' | 'livestock';
  nameUz: string;
  subtitleUz: string;
  price: number;
  colorHex: number;
  accentHex: number;
  maxSpeed: number; // m/s
  power: number;
  workWidth: number; // meters
  capacity: number; // liters (harvester bunker or tipper)
  implementKind?: ImplementKind;
  mountSide?: HitchSide;
  vehicleKind?: VehicleKind;
  livestockKind?: 'cow' | 'horse';
  supportedCrops?: CropType[];
  uniqueMasterpiece?: boolean;
  tier?: number;
}

export type SurfaceType = 'asphalt' | 'dirt' | 'field' | 'grass';

export type DisasterType = 'clear' | 'storm' | 'sandstorm' | 'drought' | 'wind' | 'hail';

export interface DisasterState {
  type: DisasterType;
  nameUz: string;
  intensity: number; // 0..1
  remainingSec: number;
  autoEnabled: boolean;
}

export interface VehicleEntity {
  uid: string;
  catalogId: string;
  nameUz: string;
  kind: VehicleKind;
  colorHex: number;
  accentHex: number;
  x: number;
  z: number;
  heading: number; // radians, 0 = +Z
  speed: number;
  maxSpeed: number;
  steerAngle: number;
  wheelSpin: number;
  pitch: number;
  roll: number;
  fuel: number; // 0..100 percent
  rpm: number; // 800..2200
  fourWheelDrive: boolean;
  diffLock: boolean;
  slipRatio: number; // 0..1
  ptoSpin: number;
  frontAxleTilt: number;
  frontHitchLift: number; // 0..1
  rearHitchLift: number; // 0..1
  workWidth: number;
  capacity: number;
  tier?: number;
  fillLevel: number;
  fillCrop: CropType | null;
  isWorking: boolean;
  attachedImplementUid: string | null;
  frontImplementUid: string | null;
  aiActive: boolean;
  aiTargetFieldId: FieldId | null;
  aiRowIndex: number;
  aiDir: 1 | -1;
  aiAxis?: 'x' | 'z';
  aiPhase?: 'work' | 'turn';
}

export interface ImplementEntity {
  uid: string;
  catalogId: string;
  nameUz: string;
  kind: ImplementKind;
  mountSide?: HitchSide;
  colorHex: number;
  accentHex: number;
  x: number;
  z: number;
  heading: number;
  workWidth: number;
  capacity: number;
  fillLevel: number;
  fillCrop: CropType | null;
  isLowered: boolean;
  attachedToVehicleUid: string | null;
  attachedSide?: HitchSide;
}

export interface SellPointConfig {
  id: SellPointId;
  nameUz: string;
  x: number;
  z: number;
  triggerRadius: number;
  accentHex: number;
}

export interface MarketPriceEntry {
  sellPointId: SellPointId;
  crop: CropType;
  pricePer1000L: number;
  trend: PriceTrend;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success' | 'warning';
}

export interface LivestockSummary {
  cowsCount: number;
  maxCows: number;
  cowFeedPct: number;
  milkLiters: number;
  horsesCount: number;
  maxHorses: number;
  horseFeedPct: number;
  horseTrainingIncome: number;
}

export interface HudSnapshot {
  balance: number;
  dayNumber: number;
  timeOfDayHours: number; // 6..21
  timeScale: 1 | 5 | 15;
  cameraMode: CameraMode;
  activeVehicleUid: string;
  activeVehicleName: string;
  activeVehicleKind: VehicleKind;
  speedKmh: number;
  fuelPct: number;
  surface: SurfaceType;
  speedLimitKmh: number;
  speedViolation: boolean;
  engineLoadPct: number;
  gearLabel: string;
  rpm: number;
  fourWheelDrive: boolean;
  diffLock: boolean;
  wheelSlipPct: number;
  isWorking: boolean;
  aiActive: boolean;
  vehicleFillLevel: number;
  vehicleCapacity: number;
  vehicleFillCrop: CropType | null;
  attachedImplementName: string | null;
  attachedImplementKind: ImplementKind | null;
  frontImplementName: string | null;
  frontImplementKind: ImplementKind | null;
  attachedFillLevel: number;
  attachedCapacity: number;
  attachedFillCrop: CropType | null;
  selectedSeed: CropType;
  nearbyImplementName: string | null;
  nearbyHitchSide: HitchSide | null;
  nearbyZoneLabel: string | null;
  canSellNow: boolean;
  canLoadFromSilo: boolean;
  canDumpToSilo: boolean;
  canRefuel: boolean;
  nearCowFarm: boolean;
  nearHorseFarm: boolean;
  livestock: LivestockSummary;
  siloInventory: Record<CropType, number>;
  vehicles: Array<{
    uid: string;
    nameUz: string;
    kind: VehicleKind;
    aiActive: boolean;
    x: number;
    z: number;
  }>;
  fields: Array<{
    id: FieldId;
    nameUz: string;
    owned: boolean;
    price: number;
    centerX: number;
    centerZ: number;
    width: number;
    depth: number;
    dominantCrop: CropType | null;
    readyRatio: number;
    cultivatedRatio: number;
    seededRatio: number;
  }>;
  marketPrices: MarketPriceEntry[];
  ownedCatalogCounts: Record<string, number>;
  muted: boolean;
  disaster: DisasterState;
  roadDefect: 'none' | 'patch' | 'pothole';
}

export interface GameSaveData {
  version: number;
  balance: number;
  dayNumber: number;
  timeOfDayHours: number;
  selectedSeed: CropType;
  siloInventory: Record<CropType, number>;
  fields: Record<
    FieldId,
    {
      owned: boolean;
      cells: FieldCell[];
    }
  >;
  vehicles: VehicleEntity[];
  implements: ImplementEntity[];
  activeVehicleUid: string;
  livestock?: LivestockSummary;
}
