import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  CameraMode,
  CropType,
  DisasterState,
  DisasterType,
  FieldCell,
  FieldId,
  FieldRuntime,
  GameSaveData,
  HitchSide,
  HudSnapshot,
  ImplementEntity,
  LivestockSummary,
  MarketPriceEntry,
  PriceTrend,
  SellPointId,
  ToastMessage,
  VehicleEntity,
} from '../types/game';
import {
  CROPS,
  CROP_ORDER,
  FARM_SILO_POS,
  FIELD_CONFIGS,
  LIVESTOCK_COW_POS,
  LIVESTOCK_HORSE_POS,
  PLAYABLE_LIMIT,
  SAVE_STORAGE_KEY,
  SELL_POINTS,
  SHOP_CATALOG,
  SHOP_YARD_POS,
} from './constants';
import { FarmAudioEngine } from './audio';
import { FieldVisualNode, SharedFieldAssets } from './fieldRenderer';
import {
  AnimalRig,
  createCowGroup,
  createHarvesterGroup,
  createHorseGroup,
  createImplementGroup,
  createSupercarGroup,
  createTractorGroup,
  disposeObject3D,
  getTractorTierScale,
  ImplementRig,
  VehicleRig,
} from './models';
import {
  createChevronReflectorTexture,
  createCombineLiveryTexture,
  createContactShadowTexture,
  createGrainPileTexture,
  createGrilleMeshTexture,
  createHazardStripeTexture,
  createTireTreadTexture,
  TractorDashboardCanvas,
} from './textures';
import {
  FUEL_STATION_POS,
  isInsideRoadCorridor,
  LIVESTOCK_ZONES,
  queryRoadDefectAt,
  querySurfaceAt,
  RIVER_HALF_WIDTH,
  sampleRiverCenterX,
  sampleTerrainHeight,
  sampleTerrainSlope,
  STATIC_COLLIDERS,
} from './roads';
import { buildValleyWorld, WorldStaticHandles } from './worldBuilder';

// Pre-allocated scratch math helpers (Zero GC in render loop)
const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _camGoalPos = new THREE.Vector3();
const _camGoalLook = new THREE.Vector3();
const _partDummy = new THREE.Object3D();
const _partColor = new THREE.Color();
const _cZenith = new THREE.Color();
const _cHorizon = new THREE.Color();
const _cSun = new THREE.Color();
const _cHemiSky = new THREE.Color();
const _cHemiGround = new THREE.Color();

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onToast: (toast: ToastMessage) => void;
  onWebglError?: (msg: string) => void;
}

export interface VirtualInputState {
  throttle: number; // -1..1
  steer: number; // -1..1
}

const DISASTER_NAMES_UZ: Record<DisasterType, string> = {
  clear: 'Ochiq havo',
  storm: 'Jala va Momaqaldiroq',
  sandstorm: "Qum Bo'roni",
  drought: "Qurg'oqchilik",
  wind: 'Kuchli Shamol',
  hail: "Do'l",
};

const DISASTER_POOL: DisasterType[] = ['storm', 'sandstorm', 'drought', 'wind', 'hail'];

export class FarmSimulationEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly isSoftwareGl: boolean;
  private readonly clock = new THREE.Clock();
  private readonly audio = new FarmAudioEngine();
  private readonly contactShadowTex: THREE.Texture;
  private readonly tireTreadTex: THREE.Texture;
  private readonly hazardTex: THREE.Texture;
  private readonly grilleTex: THREE.Texture;
  private readonly chevronTex: THREE.Texture;
  private readonly grainTex: THREE.Texture;
  private readonly sharedEngineTextures: Set<THREE.Texture>;
  private readonly sharedFieldAssets: SharedFieldAssets;
  private readonly extraTextures: THREE.Texture[] = [];
  private readonly dashboardCanvas: TractorDashboardCanvas;

  private worldHandles: WorldStaticHandles | null = null;
  private fieldVisuals = new Map<FieldId, FieldVisualNode>();
  private vehicleRigs = new Map<string, VehicleRig>();
  private implementRigs = new Map<string, ImplementRig>();
  private cowRigs: Array<{
    rig: AnimalRig;
    x: number;
    z: number;
    heading: number;
    speed: number;
    phase: number;
    wanderTimer: number;
    grazing: boolean;
  }> = [];
  private horseRigs: Array<{
    rig: AnimalRig;
    x: number;
    z: number;
    heading: number;
    speed: number;
    phase: number;
    wanderTimer: number;
    grazing: boolean;
  }> = [];

  // Simulation State
  private fields = new Map<FieldId, FieldRuntime>();
  private vehicles: VehicleEntity[] = [];
  private implements: ImplementEntity[] = [];
  private activeVehicleUid = '';
  private balance = 1000000;
  private dayNumber = 1;
  private timeOfDayHours = 9.0;
  private timeScale: 1 | 5 | 15 = 1;
  private selectedSeed: CropType = 'wheat';
  private cameraMode: CameraMode = 'chase';
  private siloInventory: Record<CropType, number> = {
    wheat: 850,
    canola: 450,
    corn: 0,
    beet: 0,
    potato: 0,
  };
  private livestock: LivestockSummary = {
    cowsCount: 4,
    maxCows: 10,
    cowFeedPct: 80,
    milkLiters: 180,
    horsesCount: 3,
    maxHorses: 8,
    horseFeedPct: 85,
    horseTrainingIncome: 450,
  };
  private marketPrices: MarketPriceEntry[] = [];

  // Input & Loop
  private keys: Record<string, boolean> = {};
  private virtualInput: VirtualInputState = { throttle: 0, steer: 0 };
  private frameId = 0;
  private disposed = false;
  private resizeObserver: ResizeObserver | null = null;
  private hudSyncTimer = 0;
  private cropSyncTimer = 0;
  private marketTimer = 0;
  private saveTimer = 0;
  private toastCounter = 0;
  private seederHintCooldown = 0;
  private asphaltRuleCooldown = 0;
  private fuelWarningCooldown = 0;
  private speedViolationTimer = 0;
  private speedFineCooldown = 0;
  private activeTransitioning = false;
  private activeEngineLoadPct = 12;
  private activeThrottleVal = 0;
  private activeBrakeVal = 0;
  private dashRedrawTimer = 0;
  private vehicleCropLoad = new Map<string, number>();
  private vehicleHeaderSpin = new Map<string, number>();

  // Atmospheric Sky Dome & Drifting Instanced Clouds
  private skyMesh: THREE.Mesh;
  private skyUniforms: {
    uSunDir: { value: THREE.Vector3 };
    uZenithColor: { value: THREE.Color };
    uMidColor: { value: THREE.Color };
    uHorizonColor: { value: THREE.Color };
    uSunColor: { value: THREE.Color };
    uTime: { value: number };
    uStarFade: { value: number };
  };
  private cloudMesh: THREE.InstancedMesh;
  private readonly cloudCount = 28;
  private cloudPos = new Float32Array(28 * 3);
  private cloudScale = new Float32Array(28 * 3);
  private cloudSpeed = new Float32Array(28);

  // Soaring Animated Birds Flock (1 draw call, GPU wing flapping)
  private birdMesh: THREE.InstancedMesh;
  private readonly birdCount = 28;
  private birdTimeUniform = { value: 0 };
  private birdCenter = new Float32Array(28 * 2);
  private birdRadius = new Float32Array(28);
  private birdAlt = new Float32Array(28);
  private birdSpeed = new Float32Array(28);
  private birdPhase = new Float32Array(28);

  // Natural Visible Wind Breeze Streaks & Pollen Motes (1 draw call)
  private windBreezeMesh: THREE.InstancedMesh;
  private readonly windBreezeCount = 120;
  private breezePos = new Float32Array(120 * 3);
  private breezeSpeed = new Float32Array(120);

  // Particle stream for combine -> tipper unloading & dust/exhaust/straw/grain InstancedMesh pool
  private unloadStreamMesh: THREE.Mesh;
  private particleMesh: THREE.InstancedMesh;
  private readonly particleCount = 96;
  private pPos = new Float32Array(96 * 3);
  private pVel = new Float32Array(96 * 3);
  private pLife = new Float32Array(96);
  private pKind = new Uint8Array(96); // 0 = soil dust, 1 = exhaust smoke, 2 = golden chaff/straw, 3 = grain splash
  private pCursor = 0;
  private pEmitTimer = 0;

  // Natural Disasters & Road Defect State
  private disaster: DisasterState = {
    type: 'clear',
    nameUz: DISASTER_NAMES_UZ.clear,
    intensity: 0,
    remainingSec: 0,
    autoEnabled: true,
  };
  private nextDisasterTimer = 70;
  private lightningFlash = 0;
  private lightningCooldown = 5.5;
  private weatherWindTime = 0;
  private potholeBump = 0;
  private potholeRollKick = 0;
  private potholeCooldown = 0;
  private currentRoadDefect: 'none' | 'patch' | 'pothole' = 'none';
  private weatherMesh: THREE.InstancedMesh;
  private readonly weatherCount = 900;
  private weatherPos = new Float32Array(900 * 3);
  private weatherVel = new Float32Array(900);

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.02;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 1.5),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(
      container.clientWidth || window.innerWidth || 1280,
      container.clientHeight || window.innerHeight || 720,
    );

    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    const skyColor = new THREE.Color(0x5fa4e8);
    this.scene.background = skyColor;
    // Crisp clear mountain air (aerial perspective without washing out foreground/midground)
    this.scene.fog = new THREE.FogExp2(0x9ecff5, 0.00021);

    // Subtle RoomEnvironment PBR reflection map (kept low intensity so shadows stay rich & deep)
    try {
      const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.36;
      pmremGenerator.dispose();
    } catch {
      // Fallback gracefully without env map if PMREM fails on constrained GPU
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.5, 4800);
    this.camera.position.set(-14, 10, -10);

    // OrbitControls (used in Orbit mode; smoothly disabled in Chase mode)
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = !this.isSoftwareGl;
    this.controls.dampingFactor = 0.07;
    this.controls.minDistance = 7;
    this.controls.maxDistance = 420;
    this.controls.maxPolarAngle = Math.PI * 0.47;
    this.controls.enabled = false;
    this.controls.addEventListener('start', () => {
      this.activeTransitioning = false;
    });

    // High-Contrast Cinematic Daylight Rig: Vivid Warm Sun + Deep Azure Hemi + Cool Rim
    this.hemiLight = new THREE.HemisphereLight(0x5da4f2, 0x3b4d24, 0.48);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff0cc, 3.15);
    this.sunLight.position.set(55, 82, 42);
    this.sunLight.castShadow = !this.isSoftwareGl;
    const smSize = this.isSoftwareGl ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = smSize;
    this.sunLight.shadow.mapSize.height = smSize;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 260;
    const d = 82;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00045;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0x7db8f5, 0.42);
    this.rimLight.position.set(-60, 32, -45);
    this.scene.add(this.rimLight);

    const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
    this.contactShadowTex = createContactShadowTexture();
    this.tireTreadTex = createTireTreadTexture(maxAniso);
    this.hazardTex = createHazardStripeTexture(maxAniso);
    this.grilleTex = createGrilleMeshTexture(maxAniso);
    this.chevronTex = createChevronReflectorTexture(maxAniso);
    this.grainTex = createGrainPileTexture(maxAniso);
    this.dashboardCanvas = new TractorDashboardCanvas(maxAniso);
    this.sharedEngineTextures = new Set<THREE.Texture>([
      this.contactShadowTex,
      this.tireTreadTex,
      this.hazardTex,
      this.grilleTex,
      this.chevronTex,
      this.grainTex,
      this.dashboardCanvas.texture,
    ]);
    this.sharedFieldAssets = new SharedFieldAssets(maxAniso);

    // Physically-Inspired Atmospheric Sky Dome: Sapphire Zenith, Mie Sun Scatter, Cirrus Veil & Dusk Stars
    this.skyUniforms = {
      uSunDir: { value: new THREE.Vector3(0.45, 0.72, 0.35).normalize() },
      uZenithColor: { value: new THREE.Color(0x11499c) },
      uMidColor: { value: new THREE.Color(0x3a82d6) },
      uHorizonColor: { value: new THREE.Color(0x9cd0f5) },
      uSunColor: { value: new THREE.Color(0xfff1cf) },
      uTime: { value: 0 },
      uStarFade: { value: 0 },
    };
    const skyGeo = new THREE.SphereGeometry(3400, 32, 22);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uMidColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uSunColor;
        uniform float uTime;
        uniform float uStarFade;
        varying vec3 vWorldDir;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float valueNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
            mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = clamp(dir.y, 0.0, 1.0);
          // Rich 3-stop Rayleigh sky gradient (Horizon -> Azure Mid -> Deep Sapphire Zenith)
          vec3 lowToMid = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.36, h));
          vec3 sky = mix(lowToMid, uZenithColor, smoothstep(0.28, 0.92, h));

          // Mie forward-scattering golden glow near the sun & bright solar disc
          vec3 sDir = normalize(uSunDir);
          float sunDot = max(dot(dir, sDir), 0.0);
          float wideGlow = pow(sunDot, 5.0) * 0.28;
          float halo = pow(sunDot, 22.0) * 0.52;
          float disc = smoothstep(0.9972, 0.9994, sunDot) * 1.45;
          sky += uSunColor * (wideGlow + halo + disc);

          // Crisp horizon haze band
          float band = exp(-h * 11.0) * 0.24;
          sky = mix(sky, mix(uHorizonColor, uSunColor, 0.35), band * (0.5 + 0.5 * sunDot));

          // Subtle high-altitude wispy cirrus clouds
          if (h > 0.06) {
            vec2 uv = dir.xz / (h + 0.18) * 1.45 + vec2(uTime * 0.008, uTime * 0.002);
            float n = valueNoise(uv * 2.2) * 0.6 + valueNoise(uv * 5.0 + 3.1) * 0.4;
            float wisp = smoothstep(0.56, 0.84, n) * smoothstep(0.06, 0.28, h) * (1.0 - smoothstep(0.65, 0.98, h));
            vec3 cirrusCol = mix(vec3(0.95, 0.97, 1.0), uSunColor, 0.3 + 0.3 * sunDot);
            sky = mix(sky, cirrusCol, wisp * 0.28);
          }

          // Twinkling evening stars fading in smoothly after sunset
          if (uStarFade > 0.01 && h > 0.14) {
            vec2 starCell = floor(dir.xz / max(h, 0.2) * 140.0);
            float r = hash21(starCell);
            if (r > 0.988) {
              float twinkle = 0.65 + 0.35 * sin(uTime * 3.0 + r * 90.0);
              sky += vec3(0.95, 0.97, 1.0) * uStarFade * twinkle * smoothstep(0.14, 0.45, h) * 0.85;
            }
          }

          gl_FragColor = vec4(sky, 1.0);
        }
      `,
    });
    this.skyMesh = new THREE.Mesh(skyGeo, skyMat);
    this.skyMesh.frustumCulled = false;
    this.scene.add(this.skyMesh);

    // Realistic 7-Puff Volumetric-Style Cumulus Clouds (bright sunlit tops, cool soft flat bases)
    const puffSpecs: Array<[number, number, number, number, number, number, number]> = [
      [0, 0.9, 0, 5.2, 2.7, 3.6, 1],
      [-4.6, 0.25, 0.8, 3.9, 2.1, 3.1, 1],
      [4.9, 0.35, -0.5, 4.1, 2.2, 3.2, 1],
      [-2.1, 2.15, -0.9, 3.4, 2.3, 2.8, 1],
      [2.2, 1.95, 0.7, 3.1, 2.0, 2.6, 1],
      [-7.8, -0.55, 0.2, 2.8, 1.25, 2.4, 1],
      [8.0, -0.5, 0.3, 2.9, 1.3, 2.5, 1],
    ];
    const cloudParts: THREE.BufferGeometry[] = puffSpecs.map(([px, py, pz, sx, sy, sz]) => {
      const g = new THREE.IcosahedronGeometry(1.0, 2);
      g.scale(sx, sy, sz);
      // Soft flat cumulus condensation base
      const pa = g.attributes.position;
      for (let vi = 0; vi < pa.count; vi++) {
        const yv = pa.getY(vi);
        if (yv < -0.6) pa.setY(vi, -0.6 + (yv + 0.6) * 0.22);
      }
      g.translate(px, py, pz);
      return g;
    });
    const cloudGeo = mergeGeometries(cloudParts) || cloudParts[0];
    cloudParts.forEach((g) => g.dispose());
    cloudGeo.computeVertexNormals();
    // Shade cumulus undersides cool blue-slate and tops crisp warm white
    const cPosAttr = cloudGeo.attributes.position;
    const cCols = new Float32Array(cPosAttr.count * 3);
    const cShade = new THREE.Color();
    for (let vi = 0; vi < cPosAttr.count; vi++) {
      const yNorm = THREE.MathUtils.clamp((cPosAttr.getY(vi) + 1.4) / 5.4, 0, 1);
      cShade.setHex(0xb8c8dc).lerp(_partColor.setHex(0xffffff), Math.pow(yNorm, 0.75));
      cCols[vi * 3] = cShade.r;
      cCols[vi * 3 + 1] = cShade.g;
      cCols[vi * 3 + 2] = cShade.b;
    }
    cloudGeo.setAttribute('color', new THREE.BufferAttribute(cCols, 3));

    const cloudMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      vertexColors: true,
      roughness: 1.0,
      metalness: 0.0,
      transparent: true,
      opacity: 0.88,
      fog: false,
    });
    this.cloudMesh = new THREE.InstancedMesh(cloudGeo, cloudMat, this.cloudCount);
    this.cloudMesh.frustumCulled = false;
    for (let i = 0; i < this.cloudCount; i++) {
      this.cloudPos[i * 3] = -1850 + ((i * 613) % 3700);
      this.cloudPos[i * 3 + 1] = 118 + ((i * 29) % 88);
      this.cloudPos[i * 3 + 2] = -1780 + ((i * 787) % 3560);
      const baseS = 2.6 + (i % 5) * 1.15;
      this.cloudScale[i * 3] = baseS * (1.15 + (i % 3) * 0.22);
      this.cloudScale[i * 3 + 1] = baseS * (0.72 + (i % 2) * 0.16);
      this.cloudScale[i * 3 + 2] = baseS * (0.95 + (i % 3) * 0.14);
      this.cloudSpeed[i] = 2.8 + (i % 5) * 0.9;
      _partDummy.position.set(
        this.cloudPos[i * 3],
        this.cloudPos[i * 3 + 1],
        this.cloudPos[i * 3 + 2],
      );
      _partDummy.rotation.set(0, (i * 0.85) % Math.PI, 0);
      _partDummy.scale.set(
        this.cloudScale[i * 3],
        this.cloudScale[i * 3 + 1],
        this.cloudScale[i * 3 + 2],
      );
      _partDummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, _partDummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.cloudMesh);

    // Soaring Animated Valley Bird Flock (sleek flapping silhouette in 1 draw call)
    const birdVerts = new Float32Array([
      // Left wing triangle
      0, 0, 0.35, -1.25, 0.08, -0.18, 0, 0, -0.35,
      // Right wing triangle
      0, 0, 0.35, 0, 0, -0.35, 1.25, 0.08, -0.18,
      // Tail feather fan
      0, 0, -0.3, -0.26, 0.02, -0.78, 0.26, 0.02, -0.78,
    ]);
    const birdGeo = new THREE.BufferGeometry();
    birdGeo.setAttribute('position', new THREE.BufferAttribute(birdVerts, 3));
    birdGeo.computeVertexNormals();
    const birdMat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      side: THREE.DoubleSide,
    });
    birdMat.onBeforeCompile = (shader) => {
      shader.uniforms.uBirdTime = this.birdTimeUniform;
      shader.vertexShader = shader.vertexShader
        .replace(
          '#include <common>',
          `#include <common>
          uniform float uBirdTime;`,
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          float bPhase = 0.0;
          #ifdef USE_INSTANCING
            bPhase = instanceMatrix[3].x * 0.13 + instanceMatrix[3].z * 0.17;
          #endif
          float wingSpan = abs(transformed.x);
          transformed.y += sin(uBirdTime * 6.5 + bPhase) * wingSpan * 0.42;`,
        );
    };
    this.birdMesh = new THREE.InstancedMesh(birdGeo, birdMat, this.birdCount);
    this.birdMesh.frustumCulled = false;
    for (let i = 0; i < this.birdCount; i++) {
      const flockGroup = i % 4;
      this.birdCenter[i * 2] = flockGroup === 0 ? -155 : flockGroup === 1 ? 65 : flockGroup === 2 ? 220 : -30;
      this.birdCenter[i * 2 + 1] = flockGroup === 0 ? -40 : flockGroup === 1 ? 85 : flockGroup === 2 ? 140 : 460;
      this.birdRadius[i] = 48 + (i % 7) * 18;
      this.birdAlt[i] = 28 + (i % 5) * 9.5;
      this.birdSpeed[i] = 0.16 + (i % 4) * 0.04;
      this.birdPhase[i] = (i * 0.92) % (Math.PI * 2);
    }
    this.scene.add(this.birdMesh);

    // Subtle Natural Drifting Wind Breeze Streaks & Sunlit Pollen Motes (1 draw call)
    const breezeGeo = new THREE.BoxGeometry(1.6, 0.025, 0.025);
    const breezeMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.windBreezeMesh = new THREE.InstancedMesh(breezeGeo, breezeMat, this.windBreezeCount);
    this.windBreezeMesh.frustumCulled = false;
    for (let i = 0; i < this.windBreezeCount; i++) {
      this.breezePos[i * 3] = (Math.random() - 0.5) * 110;
      this.breezePos[i * 3 + 1] = 0.8 + Math.random() * 14;
      this.breezePos[i * 3 + 2] = (Math.random() - 0.5) * 110;
      this.breezeSpeed[i] = 7.5 + Math.random() * 8.5;
    }
    this.scene.add(this.windBreezeMesh);

    // Unloading grain stream visual
    const streamGeo = new THREE.CylinderGeometry(0.11, 0.25, 2.45, 8);
    const streamMat = new THREE.MeshStandardMaterial({
      color: 0xe3b34c,
      roughness: 0.72,
    });
    this.unloadStreamMesh = new THREE.Mesh(streamGeo, streamMat);
    this.unloadStreamMesh.visible = false;
    this.scene.add(this.unloadStreamMesh);

    // Dust, Exhaust, Straw Chaff & Grain Splash Particle Pool (96 slots, 1 draw call)
    const pGeo = new THREE.DodecahedronGeometry(0.3, 0);
    const pMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.94,
      transparent: true,
      opacity: 0.62,
    });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, this.particleCount);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < this.particleCount; i++) {
      _partDummy.position.set(0, -20, 0);
      _partDummy.scale.setScalar(0);
      _partDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _partDummy.matrix);
      this.particleMesh.setColorAt(i, _partColor.setHex(0xb8a37e));
    }
    if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    this.scene.add(this.particleMesh);

    // Single-draw-call Atmospheric Weather Particle Pool (Rain / Hail / Sand / Wind debris)
    const wGeo = new THREE.BoxGeometry(0.055, 1.0, 0.055);
    const wMat = new THREE.MeshBasicMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.weatherMesh = new THREE.InstancedMesh(wGeo, wMat, this.weatherCount);
    this.weatherMesh.frustumCulled = false;
    this.weatherMesh.visible = false;
    for (let i = 0; i < this.weatherCount; i++) {
      this.weatherPos[i * 3] = (Math.random() - 0.5) * 84;
      this.weatherPos[i * 3 + 1] = Math.random() * 34;
      this.weatherPos[i * 3 + 2] = (Math.random() - 0.5) * 84;
      this.weatherVel[i] = 0.78 + Math.random() * 0.45;
      _partDummy.position.set(0, -50, 0);
      _partDummy.scale.setScalar(0);
      _partDummy.updateMatrix();
      this.weatherMesh.setMatrixAt(i, _partDummy.matrix);
    }
    this.weatherMesh.instanceMatrix.needsUpdate = true;
    this.scene.add(this.weatherMesh);

    this.worldHandles = buildValleyWorld(this.scene, maxAniso);

    this.initGameState();
    this.initMarketPrices();
    this.buildFieldVisuals(maxAniso);
    this.rebuildAllEntityMeshes();
    this.snapChaseCamera();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.bindEvents();
    this.emitHudSnapshot();
    this.startLoop();
  }

  private initGameState(): void {
    const saved = this.loadSaveData();
    if (saved) {
      this.balance = Math.max(saved.balance, 1000000);
      this.dayNumber = saved.dayNumber;
      this.timeOfDayHours = saved.timeOfDayHours;
      this.selectedSeed = saved.selectedSeed;
      this.siloInventory = { ...saved.siloInventory };
      this.vehicles = saved.vehicles.map((v) => ({
        ...v,
        pitch: typeof v.pitch === 'number' ? v.pitch : 0,
        roll: typeof v.roll === 'number' ? v.roll : 0,
        fuel: typeof v.fuel === 'number' ? v.fuel : 100,
        rpm: typeof v.rpm === 'number' ? v.rpm : 850,
        fourWheelDrive: typeof v.fourWheelDrive === 'boolean' ? v.fourWheelDrive : true,
        diffLock: typeof v.diffLock === 'boolean' ? v.diffLock : false,
        slipRatio: typeof v.slipRatio === 'number' ? v.slipRatio : 0,
        ptoSpin: typeof v.ptoSpin === 'number' ? v.ptoSpin : 0,
        frontAxleTilt: typeof v.frontAxleTilt === 'number' ? v.frontAxleTilt : 0,
        frontHitchLift: typeof v.frontHitchLift === 'number' ? v.frontHitchLift : 1,
        rearHitchLift: typeof v.rearHitchLift === 'number' ? v.rearHitchLift : 1,
        frontImplementUid: v.frontImplementUid ?? null,
      }));
      this.implements = saved.implements.map((imp) => ({
        ...imp,
        mountSide: imp.mountSide ?? (imp.kind === 'weight' ? 'front' : 'rear'),
      }));
      this.activeVehicleUid = saved.activeVehicleUid;
      if (saved.livestock) {
        this.livestock = {
          cowsCount: THREE.MathUtils.clamp(saved.livestock.cowsCount ?? 4, 1, 10),
          maxCows: 10,
          cowFeedPct: THREE.MathUtils.clamp(saved.livestock.cowFeedPct ?? 80, 0, 100),
          milkLiters: Math.max(0, saved.livestock.milkLiters ?? 180),
          horsesCount: THREE.MathUtils.clamp(saved.livestock.horsesCount ?? 3, 1, 8),
          maxHorses: 8,
          horseFeedPct: THREE.MathUtils.clamp(saved.livestock.horseFeedPct ?? 85, 0, 100),
          horseTrainingIncome: Math.max(0, saved.livestock.horseTrainingIncome ?? 450),
        };
      }

      for (const cfg of FIELD_CONFIGS) {
        const sf = saved.fields[cfg.id];
        let cells: FieldCell[];
        if (sf?.cells?.length === cfg.cols * cfg.rows) {
          cells = sf.cells.map((c) => ({ ...c }));
        } else if (sf?.cells && sf.cells.length > 0) {
          // Upsample legacy coarse field grids seamlessly to the new fine resolution
          const scale = Math.sqrt((cfg.cols * cfg.rows) / sf.cells.length);
          const oldCols = Math.max(1, Math.round(cfg.cols / scale));
          const oldRows = Math.max(1, Math.round(sf.cells.length / oldCols));
          cells = [];
          for (let r = 0; r < cfg.rows; r++) {
            const or = Math.min(oldRows - 1, Math.floor((r / cfg.rows) * oldRows));
            for (let c = 0; c < cfg.cols; c++) {
              const oc = Math.min(oldCols - 1, Math.floor((c / cfg.cols) * oldCols));
              const src = sf.cells[or * oldCols + oc];
              cells.push(src ? { ...src } : { soil: 'harvested', crop: null, growth: 0 });
            }
          }
        } else {
          cells = this.createDefaultCells(cfg.id, cfg.cols, cfg.rows);
        }
        this.fields.set(cfg.id, {
          config: cfg,
          owned: sf ? sf.owned : cfg.defaultOwned,
          cells,
          dirtyTexture: true,
          dirtyCrops: true,
        });
      }
      // Ensure existing players immediately receive the new Apex V12 Supercar in their fleet
      if (!this.vehicles.some((v) => v.kind === 'supercar')) {
        const sc = SHOP_CATALOG.find((i) => i.id === 'supercar_apex');
        if (sc) {
          this.vehicles.push({
            uid: 'veh_supercar_1',
            catalogId: sc.id,
            nameUz: sc.nameUz,
            kind: 'supercar',
            colorHex: sc.colorHex,
            accentHex: sc.accentHex,
            x: 2.5,
            z: 22,
            heading: Math.PI,
            speed: 0,
            maxSpeed: sc.maxSpeed,
            steerAngle: 0,
            wheelSpin: 0,
            pitch: 0,
            roll: 0,
            fuel: 100,
            rpm: 950,
            fourWheelDrive: true,
            diffLock: false,
            slipRatio: 0,
            ptoSpin: 0,
            frontAxleTilt: 0,
            frontHitchLift: 1,
            rearHitchLift: 1,
            workWidth: 0,
            capacity: 0,
            fillLevel: 0,
            fillCrop: null,
            isWorking: false,
            attachedImplementUid: null,
            frontImplementUid: null,
            aiActive: false,
            aiTargetFieldId: null,
            aiRowIndex: 0,
            aiDir: -1,
          });
        }
      }
      return;
    }

    this.resetStateToFresh();
  }

  private createDefaultCells(fieldId: FieldId, cols: number, rows: number): FieldCell[] {
    const cells: FieldCell[] = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (fieldId === 'field_1') {
          // Starter Field 1: Ripe Bug'doy ready to harvest immediately!
          cells.push({ soil: 'seeded', crop: 'wheat', growth: 1.0 });
        } else if (fieldId === 'field_2') {
          // Starter Field 2: Half cultivated, half harvested stubble
          cells.push({
            soil: r < rows / 2 ? 'cultivated' : 'harvested',
            crop: null,
            growth: 0,
          });
        } else {
          cells.push({ soil: 'harvested', crop: null, growth: 0 });
        }
      }
    }
    return cells;
  }

  private resetStateToFresh(): void {
    this.balance = 1000000;
    this.dayNumber = 1;
    this.timeOfDayHours = 9.0;
    this.selectedSeed = 'wheat';
    this.siloInventory = {
      wheat: 850,
      canola: 450,
      corn: 0,
      beet: 0,
      potato: 0,
    };
    this.livestock = {
      cowsCount: 4,
      maxCows: 10,
      cowFeedPct: 80,
      milkLiters: 180,
      horsesCount: 3,
      maxHorses: 8,
      horseFeedPct: 85,
      horseTrainingIncome: 450,
    };

    this.fields.clear();
    for (const cfg of FIELD_CONFIGS) {
      this.fields.set(cfg.id, {
        config: cfg,
        owned: cfg.defaultOwned,
        cells: this.createDefaultCells(cfg.id, cfg.cols, cfg.rows),
        dirtyTexture: true,
        dirtyCrops: true,
      });
    }

    const durdona = SHOP_CATALOG.find((i) => i.id === 'harvester_durdona')!;
    const bizon = SHOP_CATALOG.find((i) => i.id === 'harvester_bizon')!;
    const belarus = SHOP_CATALOG.find((i) => i.id === 'tractor_belarus')!;
    const cult = SHOP_CATALOG.find((i) => i.id === 'imp_cultivator_k3')!;
    const seeder = SHOP_CATALOG.find((i) => i.id === 'imp_seeder_s4')!;
    const tipper = SHOP_CATALOG.find((i) => i.id === 'imp_tipper_pts6')!;
    const frontWeight = SHOP_CATALOG.find((i) => i.id === 'imp_front_weight')!;
    const supercar = SHOP_CATALOG.find((i) => i.id === 'supercar_apex')!;

    this.vehicles = [
      {
        uid: 'veh_supercar_1',
        catalogId: supercar.id,
        nameUz: supercar.nameUz,
        kind: 'supercar',
        colorHex: supercar.colorHex,
        accentHex: supercar.accentHex,
        x: 2.5,
        z: 22,
        heading: Math.PI,
        speed: 0,
        maxSpeed: supercar.maxSpeed,
        steerAngle: 0,
        wheelSpin: 0,
        pitch: 0,
        roll: 0,
        fuel: 100,
        rpm: 950,
        fourWheelDrive: true,
        diffLock: false,
        slipRatio: 0,
        ptoSpin: 0,
        frontAxleTilt: 0,
        frontHitchLift: 1,
        rearHitchLift: 1,
        workWidth: 0,
        capacity: 0,
        fillLevel: 0,
        fillCrop: null,
        isWorking: false,
        attachedImplementUid: null,
        frontImplementUid: null,
        aiActive: false,
        aiTargetFieldId: null,
        aiRowIndex: 0,
        aiDir: -1,
      },
      {
        uid: 'veh_harvester_durdona',
        catalogId: durdona.id,
        nameUz: durdona.nameUz,
        kind: 'harvester',
        colorHex: durdona.colorHex,
        accentHex: durdona.accentHex,
        x: -44,
        z: -10,
        heading: Math.PI,
        speed: 0,
        maxSpeed: durdona.maxSpeed,
        steerAngle: 0,
        wheelSpin: 0,
        pitch: 0,
        roll: 0,
        fuel: 100,
        rpm: 920,
        fourWheelDrive: true,
        diffLock: false,
        slipRatio: 0,
        ptoSpin: 0,
        frontAxleTilt: 0,
        frontHitchLift: 1,
        rearHitchLift: 1,
        workWidth: durdona.workWidth,
        capacity: durdona.capacity,
        fillLevel: 0,
        fillCrop: null,
        isWorking: true,
        attachedImplementUid: null,
        frontImplementUid: null,
        aiActive: false,
        aiTargetFieldId: 'field_1',
        aiRowIndex: 0,
        aiDir: -1,
      },
      {
        uid: 'veh_harvester_1',
        catalogId: bizon.id,
        nameUz: bizon.nameUz,
        kind: 'harvester',
        colorHex: bizon.colorHex,
        accentHex: bizon.accentHex,
        x: 20,
        z: 19,
        heading: 0,
        speed: 0,
        maxSpeed: bizon.maxSpeed,
        steerAngle: 0,
        wheelSpin: 0,
        pitch: 0,
        roll: 0,
        fuel: 100,
        rpm: 900,
        fourWheelDrive: true,
        diffLock: false,
        slipRatio: 0,
        ptoSpin: 0,
        frontAxleTilt: 0,
        frontHitchLift: 1,
        rearHitchLift: 1,
        workWidth: bizon.workWidth,
        capacity: bizon.capacity,
        fillLevel: 0,
        fillCrop: null,
        isWorking: false,
        attachedImplementUid: null,
        frontImplementUid: null,
        aiActive: false,
        aiTargetFieldId: 'field_1',
        aiRowIndex: 0,
        aiDir: -1,
      },
      {
        uid: 'veh_tractor_1',
        catalogId: belarus.id,
        nameUz: belarus.nameUz,
        kind: 'tractor',
        colorHex: belarus.colorHex,
        accentHex: belarus.accentHex,
        x: 13,
        z: 28,
        heading: Math.PI,
        speed: 0,
        maxSpeed: belarus.maxSpeed,
        steerAngle: 0,
        wheelSpin: 0,
        pitch: 0,
        roll: 0,
        fuel: 100,
        rpm: 850,
        fourWheelDrive: true,
        diffLock: false,
        slipRatio: 0,
        ptoSpin: 0,
        frontAxleTilt: 0,
        frontHitchLift: 1,
        rearHitchLift: 1,
        workWidth: 0,
        capacity: 0,
        tier: belarus.tier,
        fillLevel: 0,
        fillCrop: null,
        isWorking: false,
        attachedImplementUid: 'imp_tipper_1',
        frontImplementUid: null,
        aiActive: false,
        aiTargetFieldId: 'field_2',
        aiRowIndex: 0,
        aiDir: 1,
      },
    ];

    this.implements = [
      {
        uid: 'imp_tipper_1',
        catalogId: tipper.id,
        nameUz: tipper.nameUz,
        kind: 'tipper',
        mountSide: 'rear',
        colorHex: tipper.colorHex,
        accentHex: tipper.accentHex,
        x: 13,
        z: 32.5,
        heading: Math.PI,
        workWidth: 0,
        capacity: tipper.capacity,
        fillLevel: 0,
        fillCrop: null,
        isLowered: false,
        attachedToVehicleUid: 'veh_tractor_1',
        attachedSide: 'rear',
      },
      {
        uid: 'imp_cult_1',
        catalogId: cult.id,
        nameUz: cult.nameUz,
        kind: 'cultivator',
        mountSide: 'rear',
        colorHex: cult.colorHex,
        accentHex: cult.accentHex,
        x: 24,
        z: 18,
        heading: Math.PI,
        workWidth: cult.workWidth,
        capacity: 0,
        fillLevel: 0,
        fillCrop: null,
        isLowered: false,
        attachedToVehicleUid: null,
      },
      {
        uid: 'imp_seed_1',
        catalogId: seeder.id,
        nameUz: seeder.nameUz,
        kind: 'seeder',
        mountSide: 'rear',
        colorHex: seeder.colorHex,
        accentHex: seeder.accentHex,
        x: 24,
        z: 24,
        heading: Math.PI,
        workWidth: seeder.workWidth,
        capacity: 0,
        fillLevel: 0,
        fillCrop: null,
        isLowered: false,
        attachedToVehicleUid: null,
      },
      {
        uid: 'imp_weight_1',
        catalogId: frontWeight.id,
        nameUz: frontWeight.nameUz,
        kind: 'weight',
        mountSide: 'front',
        colorHex: frontWeight.colorHex,
        accentHex: frontWeight.accentHex,
        x: 16,
        z: 22,
        heading: Math.PI,
        workWidth: 0,
        capacity: 0,
        fillLevel: 0,
        fillCrop: null,
        isLowered: false,
        attachedToVehicleUid: null,
      },
    ];

    this.activeVehicleUid = 'veh_harvester_durdona';
  }

  private initMarketPrices(): void {
    this.marketPrices = [];
    for (const sp of SELL_POINTS) {
      for (const crop of CROP_ORDER) {
        const base = CROPS[crop].basePricePer1000L;
        const mult =
          sp.id === 'tegirmon' && crop === 'wheat'
            ? 1.16
            : sp.id === 'gavan' && crop === 'canola'
              ? 1.18
              : sp.id === 'elevator' && crop === 'corn'
                ? 1.14
                : sp.id === 'shimol_baza' && crop === 'beet'
                  ? 1.18
                  : sp.id === 'garb_port' && crop === 'potato'
                    ? 1.17
                    : sp.id === 'janub_zavod' && (crop === 'beet' || crop === 'corn')
                      ? 1.15
                      : 0.94 + Math.random() * 0.18;
        this.marketPrices.push({
          sellPointId: sp.id,
          crop,
          pricePer1000L: Math.round(base * mult),
          trend: mult > 1.08 ? 'up' : mult < 0.96 ? 'down' : 'stable',
        });
      }
    }
  }

  private fluctuateMarketPrices(): void {
    for (const entry of this.marketPrices) {
      const base = CROPS[entry.crop].basePricePer1000L;
      const delta = (Math.random() - 0.48) * 0.14;
      const next = Math.round(
        THREE.MathUtils.clamp(entry.pricePer1000L * (1 + delta), base * 0.78, base * 1.38),
      );
      const trend: PriceTrend =
        next > entry.pricePer1000L + 10
          ? 'up'
          : next < entry.pricePer1000L - 10
            ? 'down'
            : 'stable';
      entry.pricePer1000L = next;
      entry.trend = trend;
    }
  }

  private buildFieldVisuals(_maxAniso: number): void {
    this.fieldVisuals.forEach((v) => {
      this.scene.remove(v.soilMesh, v.stalkMesh);
      v.dispose();
    });
    this.fieldVisuals.clear();

    this.fields.forEach((field) => {
      const node = new FieldVisualNode(field, this.scene, this.sharedFieldAssets);
      this.fieldVisuals.set(field.config.id, node);
    });
  }

  private rebuildAllEntityMeshes(): void {
    this.vehicleRigs.forEach((r) => {
      this.scene.remove(r.root);
      disposeObject3D(r.root, this.sharedEngineTextures);
    });
    this.vehicleRigs.clear();
    this.implementRigs.forEach((r) => {
      this.scene.remove(r.root);
      disposeObject3D(r.root, this.sharedEngineTextures);
    });
    this.implementRigs.clear();
    this.extraTextures.forEach((t) => t.dispose());
    this.extraTextures.length = 0;

    for (const v of this.vehicles) {
      this.createMeshForVehicle(v);
    }
    for (const imp of this.implements) {
      this.createMeshForImplement(imp);
    }
    this.syncLivestockMeshes();
  }

  private syncLivestockMeshes(): void {
    // Sync Cow Herd Rigs
    while (this.cowRigs.length > this.livestock.cowsCount) {
      const rem = this.cowRigs.pop()!;
      this.scene.remove(rem.rig.root);
      disposeObject3D(rem.rig.root, this.sharedEngineTextures);
    }
    while (this.cowRigs.length < this.livestock.cowsCount) {
      const idx = this.cowRigs.length;
      const rig = createCowGroup(idx, this.contactShadowTex);
      const cp = LIVESTOCK_ZONES.cowPasture;
      const x = cp.minX + 4 + ((idx * 7.3) % (cp.maxX - cp.minX - 8));
      const z = cp.minZ + 6 + ((idx * 4.1) % (cp.maxZ - cp.minZ - 8));
      const heading = (idx * 1.45) % (Math.PI * 2);
      rig.root.position.set(x, sampleTerrainHeight(x, z), z);
      rig.root.rotation.y = heading;
      this.scene.add(rig.root);
      this.cowRigs.push({
        rig,
        x,
        z,
        heading,
        speed: 0.45,
        phase: idx * 1.3,
        wanderTimer: 2 + idx * 1.1,
        grazing: idx % 2 === 0,
      });
    }

    // Sync Horse Herd Rigs
    while (this.horseRigs.length > this.livestock.horsesCount) {
      const rem = this.horseRigs.pop()!;
      this.scene.remove(rem.rig.root);
      disposeObject3D(rem.rig.root, this.sharedEngineTextures);
    }
    while (this.horseRigs.length < this.livestock.horsesCount) {
      const idx = this.horseRigs.length;
      const rig = createHorseGroup(idx, this.contactShadowTex);
      const hp = LIVESTOCK_ZONES.horsePaddock;
      const x = hp.minX + 5 + ((idx * 8.4) % (hp.maxX - hp.minX - 10));
      const z = hp.minZ + 4 + ((idx * 5.3) % (hp.maxZ - hp.minZ - 7));
      const heading = (idx * 1.85) % (Math.PI * 2);
      rig.root.position.set(x, sampleTerrainHeight(x, z), z);
      rig.root.rotation.y = heading;
      this.scene.add(rig.root);
      this.horseRigs.push({
        rig,
        x,
        z,
        heading,
        speed: idx % 2 === 0 ? 1.85 : 0.75,
        phase: idx * 1.7,
        wanderTimer: 2.5 + idx * 0.9,
        grazing: idx % 3 === 1,
      });
    }
  }

  private createMeshForVehicle(v: VehicleEntity): void {
    let rig: VehicleRig;
    if (v.kind === 'harvester') {
      const maxAniso = Math.min(4, this.renderer.capabilities.getMaxAnisotropy());
      const catItem = SHOP_CATALOG.find((c) => c.id === v.catalogId);
      const powerHp = catItem?.power || (v.workWidth >= 13 ? 1150 : v.workWidth >= 9 ? 690 : 480);
      const isMasterpiece = v.workWidth >= 13 || Boolean(catItem?.uniqueMasterpiece);
      const livery = createCombineLiveryTexture(
        v.colorHex,
        v.accentHex,
        v.nameUz,
        maxAniso,
        powerHp,
        isMasterpiece,
      );
      this.extraTextures.push(livery.map, livery.bumpMap);
      rig = createHarvesterGroup(
        v.colorHex,
        v.accentHex,
        v.workWidth,
        this.contactShadowTex,
        this.tireTreadTex,
        this.dashboardCanvas.texture,
        this.hazardTex,
        this.grilleTex,
        livery.map,
        livery.bumpMap,
        this.chevronTex,
        this.grainTex,
      );
    } else if (v.kind === 'supercar') {
      rig = createSupercarGroup(
        v.colorHex,
        v.accentHex,
        this.contactShadowTex,
        this.tireTreadTex,
        this.dashboardCanvas.texture,
      );
    } else {
      const tier =
        v.tier ?? SHOP_CATALOG.find((c) => c.id === v.catalogId)?.tier ?? 1;
      rig = createTractorGroup(
        v.colorHex,
        v.accentHex,
        this.contactShadowTex,
        this.tireTreadTex,
        this.dashboardCanvas.texture,
        tier,
        this.grilleTex,
      );
    }
    const vehGroundY = this.sampleDriveHeight(v.x, v.z);
    rig.root.position.set(v.x, vehGroundY, v.z);
    rig.root.rotation.y = v.heading;
    this.scene.add(rig.root);
    this.vehicleRigs.set(v.uid, rig);
  }

  private createMeshForImplement(imp: ImplementEntity): void {
    const rig = createImplementGroup(
      imp.kind,
      imp.colorHex,
      imp.accentHex,
      imp.workWidth || 3.5,
      this.contactShadowTex,
      this.grainTex,
    );
    const gy = sampleTerrainHeight(imp.x, imp.z);
    rig.root.position.set(imp.x, gy, imp.z);
    rig.root.rotation.y = imp.heading;
    this.scene.add(rig.root);
    this.implementRigs.set(imp.uid, rig);
  }

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.container);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.addEventListener('pointerdown', this.handlePointerUnlock);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
  }

  private handlePointerUnlock = (): void => {
    this.audio.unlock();
  };

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onWebglError?.('3D grafik konteksti uzildi. Sahifani yangilang.');
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.audio.unlock();
    const code = e.code;
    this.keys[code] = true;

    if (code === 'Tab') {
      e.preventDefault();
      this.switchVehicle();
    } else if (code === 'Space') {
      e.preventDefault();
      this.toggleWorkOrLower();
    } else if (code === 'KeyE') {
      this.toggleAttachNearby();
    } else if (code === 'KeyC') {
      this.toggleCameraMode();
    } else if (code === 'KeyQ') {
      this.toggleAiWorker();
    } else if (code === 'KeyF') {
      this.toggleFourWheelDrive();
    } else if (code === 'KeyL') {
      this.toggleDiffLock();
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys[e.code] = false;
  };

  // --- Public UI Action Methods ---

  public setVirtualInput(input: VirtualInputState): void {
    this.audio.unlock();
    this.virtualInput = input;
  }

  public switchVehicle(uid?: string): void {
    this.audio.playClick(540);
    if (uid) {
      if (this.vehicles.some((v) => v.uid === uid)) {
        this.activeVehicleUid = uid;
      }
    } else if (this.vehicles.length > 0) {
      const idx = this.vehicles.findIndex((v) => v.uid === this.activeVehicleUid);
      this.activeVehicleUid = this.vehicles[(idx + 1) % this.vehicles.length].uid;
    }
    this.activeTransitioning = true;
    const active = this.getActiveVehicle();
    if (active) {
      this.controls.target.set(active.x, 1.4, active.z);
    }
    this.emitHudSnapshot();
  }

  public toggleWorkOrLower(): void {
    const v = this.getActiveVehicle();
    if (!v) return;
    this.audio.playHydraulic();

    if (v.kind === 'supercar') {
      this.pushToast('Supercarda agregat yoki jatka mavjud emas', 'info');
      return;
    }
    if (v.kind === 'harvester') {
      v.isWorking = !v.isWorking;
      this.pushToast(
        v.isWorking ? 'Kombayn jatkasi tushirildi' : "Kombayn jatkasi ko'tarildi",
        'info',
      );
    } else {
      const rearImp = v.attachedImplementUid
        ? this.implements.find((i) => i.uid === v.attachedImplementUid)
        : null;
      const frontImp = v.frontImplementUid
        ? this.implements.find((i) => i.uid === v.frontImplementUid)
        : null;
      const workable = [frontImp, rearImp].filter(
        (imp): imp is ImplementEntity => Boolean(imp && (imp.kind === 'cultivator' || imp.kind === 'seeder')),
      );
      if (workable.length > 0) {
        const nextLowered = !workable.some((i) => i.isLowered);
        for (const imp of workable) {
          imp.isLowered = nextLowered;
        }
        v.isWorking = nextLowered;
        this.pushToast(
          nextLowered
            ? `${workable.map((i) => i.nameUz).join(' + ')} ishchi holatga tushirildi`
            : `${workable.map((i) => i.nameUz).join(' + ')} ko'tarildi`,
          'info',
        );
      }
    }
    this.emitHudSnapshot();
  }

  public toggleAttachNearby(): void {
    const v = this.getActiveVehicle();
    if (!v || v.kind !== 'tractor') return;
    this.audio.playHydraulic();

    const nearby = this.findNearestFreeImplementWithSide(v);
    if (nearby) {
      nearby.imp.attachedToVehicleUid = v.uid;
      nearby.imp.attachedSide = nearby.side;
      nearby.imp.isLowered = false;
      if (nearby.side === 'front') {
        v.frontImplementUid = nearby.imp.uid;
      } else {
        v.attachedImplementUid = nearby.imp.uid;
      }
      this.pushToast(
        `${nearby.imp.nameUz} ${nearby.side === 'front' ? 'old' : 'orqa'} ilishga ulandi`,
        'success',
      );
      this.emitHudSnapshot();
      return;
    }

    if (v.attachedImplementUid) {
      const imp = this.implements.find((i) => i.uid === v.attachedImplementUid);
      if (imp) {
        imp.attachedToVehicleUid = null;
        imp.attachedSide = undefined;
        imp.isLowered = false;
        this.pushToast(`${imp.nameUz} orqa ilishdan ajratildi`, 'info');
      }
      v.attachedImplementUid = null;
      const frontImp = v.frontImplementUid
        ? this.implements.find((i) => i.uid === v.frontImplementUid)
        : null;
      v.isWorking = Boolean(frontImp && frontImp.isLowered);
      this.emitHudSnapshot();
      return;
    }

    if (v.frontImplementUid) {
      const imp = this.implements.find((i) => i.uid === v.frontImplementUid);
      if (imp) {
        imp.attachedToVehicleUid = null;
        imp.attachedSide = undefined;
        imp.isLowered = false;
        this.pushToast(`${imp.nameUz} old ilishdan ajratildi`, 'info');
      }
      v.frontImplementUid = null;
      v.isWorking = false;
      this.emitHudSnapshot();
      return;
    }

    this.pushToast("Yaqin atrofda ulash uchun agregat yo'q", 'warning');
  }

  public toggleFourWheelDrive(): void {
    const v = this.getActiveVehicle();
    if (!v || v.kind !== 'tractor') return;
    this.audio.playClick(520);
    v.fourWheelDrive = !v.fourWheelDrive;
    this.pushToast(
      v.fourWheelDrive ? "4WD to'liq tortish yoqildi" : "2WD orqa tortish rejimiga o'tildi",
      'info',
    );
    this.emitHudSnapshot();
  }

  public toggleDiffLock(): void {
    const v = this.getActiveVehicle();
    if (!v || v.kind !== 'tractor') return;
    this.audio.playClick(480);
    v.diffLock = !v.diffLock;
    this.pushToast(
      v.diffLock ? 'Differensial blokirovka yoqildi' : "Differensial blokirovka o'chirildi",
      'info',
    );
    this.emitHudSnapshot();
  }

  public toggleAiWorker(): void {
    const v = this.getActiveVehicle();
    if (!v) return;
    this.audio.playClick(460);

    if (v.aiActive) {
      v.aiActive = false;
      v.speed = 0;
      v.steerAngle = 0;
      this.pushToast(`${v.nameUz}: AI ishchi to'xtatildi`, 'info');
      this.emitHudSnapshot();
      return;
    }

    if (v.fuel <= 0.2) {
      this.pushToast("Yoqilg'i tugagan! AI ishchi uchun avval yoqilg'i quying", 'warning');
      return;
    }

    if (v.kind === 'harvester' && v.fillLevel >= v.capacity - 1) {
      this.pushToast(`${v.nameUz}: Bunker to'lgan! Avval tirkamaga bo'shating`, 'warning');
      return;
    }

    if (v.kind === 'supercar') {
      this.pushToast('AI ishchi faqat traktor va kombaynlar uchun', 'info');
      return;
    }
    const profile = this.getAiWorkProfile(v);
    if (!profile) {
      this.pushToast("AI ishchi uchun avval kultivator yoki seyalka ulang", 'warning');
      return;
    }

    const field = this.findBestOwnedFieldForMode(v.x, v.z, profile.mode);
    if (!field) {
      this.pushToast("AI ishchi boshlashi uchun o'z dalangiz yonida turing", 'warning');
      return;
    }

    const { width, depth, centerX, centerZ } = field.config;
    // Align swaths to the vehicle's current facing axis if inside/close, else along the longer field axis
    const insideField =
      Math.abs(v.x - centerX) <= width * 0.5 + 8 && Math.abs(v.z - centerZ) <= depth * 0.5 + 8;
    const axis: 'x' | 'z' = insideField
      ? Math.abs(Math.sin(v.heading)) >= Math.abs(Math.cos(v.heading))
        ? 'x'
        : 'z'
      : width >= depth
        ? 'x'
        : 'z';

    const perpSpan = axis === 'x' ? depth : width;
    const perpMin = (axis === 'x' ? centerZ : centerX) - perpSpan * 0.5;
    const laneSpacing = Math.max(2.0, profile.workWidth * 0.84);
    const numLanes = Math.max(1, Math.round(perpSpan / laneSpacing));
    const vehPerp = axis === 'x' ? v.z : v.x;
    const nearestLane = THREE.MathUtils.clamp(
      Math.floor(((vehPerp - perpMin) / perpSpan) * numLanes),
      0,
      numLanes - 1,
    );

    const vehFwdOnAxis = axis === 'x' ? Math.sin(v.heading) : Math.cos(v.heading);
    const vehDrive = axis === 'x' ? v.x : v.z;
    const fieldCenterDrive = axis === 'x' ? centerX : centerZ;
    const dir: 1 | -1 = insideField
      ? vehFwdOnAxis >= 0
        ? 1
        : -1
      : vehDrive <= fieldCenterDrive
        ? 1
        : -1;

    v.aiActive = true;
    v.aiTargetFieldId = field.config.id;
    v.aiAxis = axis;
    v.aiRowIndex = nearestLane;
    v.aiDir = dir;
    v.aiPhase = 'turn';
    v.isWorking = true;
    for (const uid of [v.attachedImplementUid, v.frontImplementUid]) {
      if (!uid) continue;
      const imp = this.implements.find((i) => i.uid === uid);
      if (imp && (imp.kind === 'cultivator' || imp.kind === 'seeder')) {
        imp.isLowered = true;
      }
    }
    this.pushToast(`${v.nameUz}: AI ishchi ${field.config.nameUz}da ish boshladi`, 'success');
    this.emitHudSnapshot();
  }

  public toggleCameraMode(): void {
    this.audio.playClick(620);
    const order: CameraMode[] = ['chase', 'cockpit', 'orbit'];
    const nextIdx = (order.indexOf(this.cameraMode) + 1) % order.length;
    this.cameraMode = order[nextIdx];
    this.controls.enabled = this.cameraMode === 'orbit';
    this.activeTransitioning = true;
    const v = this.getActiveVehicle();
    if (v && this.cameraMode === 'orbit') {
      this.controls.target.set(v.x, 1.5, v.z);
    }
    this.emitHudSnapshot();
  }

  public setSelectedSeed(crop: CropType): void {
    this.audio.playClick(580);
    this.selectedSeed = crop;
    this.pushToast(`Ekish uchun ${CROPS[crop].nameUz} tanlandi`, 'info');
    this.emitHudSnapshot();
  }

  public setTimeScale(scale: 1 | 5 | 15): void {
    this.audio.playClick(500);
    this.timeScale = scale;
    this.emitHudSnapshot();
  }

  public toggleMute(): void {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitHudSnapshot();
  }

  public setDisaster(type: DisasterType): void {
    this.audio.unlock();
    this.audio.playClick(type === 'clear' ? 540 : 410);
    this.disaster = {
      ...this.disaster,
      type,
      nameUz: DISASTER_NAMES_UZ[type],
      intensity: type === 'clear' ? 0 : Math.max(this.disaster.intensity, 0.35),
      remainingSec: type === 'clear' ? 0 : 48,
    };
    this.nextDisasterTimer = type === 'clear' ? 68 : 60;
    this.lightningCooldown = 2.5 + Math.random() * 4;
    if (type === 'clear') {
      this.pushToast('Ob-havo ochildi — osmon musaffo', 'success');
    } else {
      this.pushToast(`Tabiiy ofat: ${DISASTER_NAMES_UZ[type]}!`, 'warning');
      if (type === 'storm') {
        this.lightningFlash = 0.85;
        this.audio.playThunder();
      }
    }
    this.emitHudSnapshot();
  }

  public toggleAutoDisasters(): void {
    this.audio.playClick(490);
    this.disaster.autoEnabled = !this.disaster.autoEnabled;
    this.pushToast(
      this.disaster.autoEnabled ? "Tabiiy ofatlar: Avtomatik yoqildi" : "Tabiiy ofatlar: Avtomatik o'chirildi",
      'info',
    );
    this.emitHudSnapshot();
  }

  public sellAtCurrentPoint(): void {
    const v = this.getActiveVehicle();
    if (!v || !v.attachedImplementUid) return;
    const tipper = this.implements.find((i) => i.uid === v.attachedImplementUid);
    if (!tipper || tipper.kind !== 'tipper' || tipper.fillLevel <= 0 || !tipper.fillCrop) return;

    const sp = this.findSellPointAt(tipper.x, tipper.z) || this.findSellPointAt(v.x, v.z);
    if (!sp) return;

    const priceObj = this.marketPrices.find(
      (p) => p.sellPointId === sp.id && p.crop === tipper.fillCrop,
    );
    const rate = priceObj ? priceObj.pricePer1000L : CROPS[tipper.fillCrop].basePricePer1000L;
    const revenue = Math.max(10, Math.round((tipper.fillLevel / 1000) * rate));
    const liters = Math.round(tipper.fillLevel);
    const cropName = CROPS[tipper.fillCrop].nameUz;

    this.balance += revenue;
    tipper.fillLevel = 0;
    tipper.fillCrop = null;
    this.audio.playCashChime();
    this.pushToast(
      `${sp.nameUz}: ${liters} L ${cropName} sotildi (+$${revenue.toLocaleString()})`,
      'success',
    );
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public dumpToSilo(): void {
    const v = this.getActiveVehicle();
    if (!v || !v.attachedImplementUid) return;
    const tipper = this.implements.find((i) => i.uid === v.attachedImplementUid);
    if (!tipper || tipper.kind !== 'tipper' || tipper.fillLevel <= 0 || !tipper.fillCrop) return;
    if (!this.isNearSilo(v.x, v.z) && !this.isNearSilo(tipper.x, tipper.z)) return;

    const liters = Math.round(tipper.fillLevel);
    this.siloInventory[tipper.fillCrop] += liters;
    const cropName = CROPS[tipper.fillCrop].nameUz;
    tipper.fillLevel = 0;
    tipper.fillCrop = null;
    this.audio.playHydraulic();
    this.pushToast(`${liters} L ${cropName} ferma silosiga saqlandi`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public loadFromSilo(crop: CropType): void {
    const v = this.getActiveVehicle();
    if (!v || !v.attachedImplementUid) return;
    const tipper = this.implements.find((i) => i.uid === v.attachedImplementUid);
    if (!tipper || tipper.kind !== 'tipper') return;
    if (!this.isNearSilo(v.x, v.z) && !this.isNearSilo(tipper.x, tipper.z)) return;
    if (tipper.fillCrop && tipper.fillCrop !== crop && tipper.fillLevel > 0) {
      this.pushToast("Tirkamada boshqa turdagi hosil bor", 'warning');
      return;
    }

    const available = this.siloInventory[crop];
    const space = tipper.capacity - tipper.fillLevel;
    const amount = Math.min(available, space);
    if (amount <= 0) {
      this.pushToast("Silosda ushbu ekin zaxirasi yo'q yoki tirkama to'la", 'warning');
      return;
    }

    this.siloInventory[crop] -= amount;
    tipper.fillCrop = crop;
    tipper.fillLevel += amount;
    this.audio.playHydraulic();
    this.pushToast(`${Math.round(amount)} L ${CROPS[crop].nameUz} tirkamaga yuklandi`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public refuelActiveVehicle(): void {
    const v = this.getActiveVehicle();
    if (!v || !this.isNearFuelStation(v.x, v.z)) return;
    const needed = Math.max(0, 100 - v.fuel);
    if (needed < 1) {
      this.pushToast("Yoqilg'i baki allaqachon to'la", 'info');
      return;
    }
    const cost = Math.max(5, Math.round(needed * 1.2));
    if (this.balance < cost) {
      this.pushToast("Yoqilg'i quyish uchun mablag' yetarli emas", 'warning');
      return;
    }
    this.balance -= cost;
    v.fuel = 100;
    this.audio.playHydraulic();
    this.pushToast(`${v.nameUz} baki to'ldirildi (-$${cost})`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public buyCatalogItem(catalogId: string): void {
    const item = SHOP_CATALOG.find((i) => i.id === catalogId);
    if (!item) return;
    if (item.uniqueMasterpiece && this.vehicles.some((v) => v.catalogId === item.id)) {
      this.pushToast("Bu yagona durdona kombayn fermangizda allaqachon mavjud (1/1)!", 'warning');
      return;
    }
    if (this.balance < item.price) {
      this.pushToast("Mablag' yetarli emas", 'warning');
      return;
    }

    if (item.category === 'livestock' && item.livestockKind) {
      if (item.livestockKind === 'cow') {
        if (this.livestock.cowsCount >= this.livestock.maxCows) {
          this.pushToast(`Molxonada maksimal ${this.livestock.maxCows} ta sigir sig'adi`, 'warning');
          return;
        }
        this.balance -= item.price;
        this.livestock.cowsCount += 1;
        this.syncLivestockMeshes();
        this.audio.playCashChime();
        this.pushToast("Yangi sog'in sigir sut fermasiga qo'shildi!", 'success');
      } else {
        if (this.livestock.horsesCount >= this.livestock.maxHorses) {
          this.pushToast(`Otxonada maksimal ${this.livestock.maxHorses} ta ot sig'adi`, 'warning');
          return;
        }
        this.balance -= item.price;
        this.livestock.horsesCount += 1;
        this.syncLivestockMeshes();
        this.audio.playCashChime();
        this.pushToast("Yangi zotdor ot otxona yayloviga qo'shildi!", 'success');
      }
      this.saveToLocalStorage();
      this.emitHudSnapshot();
      return;
    }

    this.balance -= item.price;
    const spawnOffset = (this.vehicles.length + this.implements.length) % 4;
    const sx = SHOP_YARD_POS.x - 8 + spawnOffset * 5.2;
    const sz = SHOP_YARD_POS.z - 4;

    if (item.category === 'tractor' || item.category === 'harvester' || item.category === 'supercar') {
      const veh: VehicleEntity = {
        uid: `veh_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        catalogId: item.id,
        nameUz: item.nameUz,
        kind: item.vehicleKind!,
        colorHex: item.colorHex,
        accentHex: item.accentHex,
        x: sx,
        z: sz,
        heading: Math.PI,
        speed: 0,
        maxSpeed: item.maxSpeed,
        steerAngle: 0,
        wheelSpin: 0,
        pitch: 0,
        roll: 0,
        fuel: 100,
        rpm: 850,
        fourWheelDrive: true,
        diffLock: false,
        slipRatio: 0,
        ptoSpin: 0,
        frontAxleTilt: 0,
        frontHitchLift: 1,
        rearHitchLift: 1,
        workWidth: item.workWidth,
        capacity: item.capacity,
        tier: item.tier,
        fillLevel: 0,
        fillCrop: null,
        isWorking: false,
        attachedImplementUid: null,
        frontImplementUid: null,
        aiActive: false,
        aiTargetFieldId: null,
        aiRowIndex: 0,
        aiDir: 1,
      };
      this.vehicles.push(veh);
      this.createMeshForVehicle(veh);
      this.activeVehicleUid = veh.uid;
    } else if (item.implementKind) {
      const imp: ImplementEntity = {
        uid: `imp_${Date.now()}_${Math.floor(Math.random() * 999)}`,
        catalogId: item.id,
        nameUz: item.nameUz,
        kind: item.implementKind,
        mountSide: item.mountSide || 'rear',
        colorHex: item.colorHex,
        accentHex: item.accentHex,
        x: sx,
        z: sz + 4,
        heading: Math.PI,
        workWidth: item.workWidth,
        capacity: item.capacity,
        fillLevel: 0,
        fillCrop: null,
        isLowered: false,
        attachedToVehicleUid: null,
      };
      this.implements.push(imp);
      this.createMeshForImplement(imp);
    }

    this.audio.playCashChime();
    this.pushToast(`${item.nameUz} sotib olindi va do'kon hovlisiga yetkazildi`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public feedCows(): void {
    if (this.livestock.cowFeedPct >= 98) {
      this.pushToast("Sigirlar oxuri allaqachon yemga to'la", 'info');
      return;
    }
    const cost = 120;
    if (this.balance < cost) {
      this.pushToast("Yem sotib olish uchun mablag' yetarli emas", 'warning');
      return;
    }
    this.balance -= cost;
    this.livestock.cowFeedPct = 100;
    this.audio.playHydraulic();
    this.pushToast(`Sigirlarga yangi yem va pichan solindi (-$${cost})`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public sellMilk(): void {
    const liters = Math.floor(this.livestock.milkLiters);
    if (liters <= 0) {
      this.pushToast("Sovutgichda sotish uchun sut hali yig'ilmagan", 'warning');
      return;
    }
    const revenue = Math.round(liters * 1.9);
    this.balance += revenue;
    this.livestock.milkLiters = 0;
    this.audio.playCashChime();
    this.pushToast(`${liters} litr yangi sut sotildi (+$${revenue.toLocaleString()})`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public feedHorses(): void {
    if (this.livestock.horseFeedPct >= 98) {
      this.pushToast("Otlar yemxonasida suli va pichan yetarli", 'info');
      return;
    }
    const cost = 150;
    if (this.balance < cost) {
      this.pushToast("Suli olish uchun mablag' yetarli emas", 'warning');
      return;
    }
    this.balance -= cost;
    this.livestock.horseFeedPct = 100;
    this.audio.playHydraulic();
    this.pushToast(`Otlarga suli va toza beda berildi (-$${cost})`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public collectHorseIncome(): void {
    const income = Math.floor(this.livestock.horseTrainingIncome);
    if (income <= 0) {
      this.pushToast("Hozircha yig'iladigan ot sayri daromadi yo'q", 'info');
      return;
    }
    this.balance += income;
    this.livestock.horseTrainingIncome = 0;
    this.audio.playCashChime();
    this.pushToast(`Ot sayri va mashg'ulot daromadi olindi (+$${income.toLocaleString()})`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public buyField(fieldId: FieldId): void {
    const f = this.fields.get(fieldId);
    if (!f || f.owned) return;
    if (this.balance < f.config.price) {
      this.pushToast("Dala sotib olish uchun mablag' yetarli emas", 'warning');
      return;
    }
    this.balance -= f.config.price;
    f.owned = true;
    f.dirtyTexture = true;
    this.audio.playCashChime();
    this.pushToast(`${f.config.nameUz} sotib olindi!`, 'success');
    this.saveToLocalStorage();
    this.emitHudSnapshot();
  }

  public focusCameraOnField(fieldId: FieldId): void {
    const f = this.fields.get(fieldId);
    if (!f) return;
    this.focusCameraOnPoint(f.config.centerX, f.config.centerZ, 30);
  }

  public focusCameraOnPoint(x: number, z: number, offset = 28): void {
    this.cameraMode = 'orbit';
    this.controls.enabled = true;
    this.controls.target.set(x, 0.5, z);
    this.camera.position.set(x + offset * 0.85, offset * 0.88, z + offset);
    this.emitHudSnapshot();
  }

  public resetGame(): void {
    localStorage.removeItem(SAVE_STORAGE_KEY);
    this.resetStateToFresh();
    this.initMarketPrices();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.buildFieldVisuals(maxAniso);
    this.rebuildAllEntityMeshes();
    this.snapChaseCamera();
    this.pushToast("O'yin boshlang'ich holatga qaytarildi", 'info');
    this.emitHudSnapshot();
  }

  // --- Core Simulation Loop ---

  private startLoop(): void {
    const tick = () => {
      if (this.disposed) return;
      const rawDelta = this.clock.getDelta();
      const dt = Math.min(0.05, rawDelta > 0 ? rawDelta : 0.016);

      this.stepSimulation(dt);
      this.updateCamera(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.afterDraw(tick);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext | null;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stepSimulation(dt: number): void {
    // 1. Game Clock, Atmospheric Sky Dome, Drifting Clouds & Dynamic Sun Lighting
    this.timeOfDayHours += (dt * this.timeScale) / 28;
    if (this.timeOfDayHours >= 21.0) {
      this.timeOfDayHours = 6.5;
      this.dayNumber += 1;
      this.pushToast(`${this.dayNumber}-kun boshlandi`, 'info');
    }
    const dayProgress = THREE.MathUtils.clamp((this.timeOfDayHours - 6.5) / 14.5, 0, 1);
    const sunAngle = THREE.MathUtils.lerp(0.22, Math.PI - 0.22, dayProgress);
    const sunX = Math.cos(sunAngle);
    const sunY = Math.max(0.24, Math.sin(sunAngle) * 0.92);
    const sunZ = 0.44;
    this.skyUniforms.uSunDir.value.set(sunX, sunY, sunZ).normalize();
    this.skyUniforms.uTime.value = this.clock.elapsedTime;
    this.skyUniforms.uStarFade.value = THREE.MathUtils.clamp((dayProgress - 0.78) / 0.2, 0, 1);

    // Vivid color temperature shift: Crisp Sunrise -> Rich Midday Azure -> Golden Hour -> Deep Dusk
    if (dayProgress < 0.2) {
      const k = dayProgress / 0.2;
      _cZenith.setHex(0x214a8c).lerp(_cHemiSky.setHex(0x11499c), k);
      _cHorizon.setHex(0xf7aa68).lerp(_cHemiGround.setHex(0x9cd0f5), k);
      _cSun.setHex(0xffbe7d).lerp(_cPartColorHelper(0xfff0cc), k);
      this.skyUniforms.uMidColor.value.setHex(0x4f7eb8).lerp(_partColor.setHex(0x3a82d6), k);
      this.sunLight.intensity = THREE.MathUtils.lerp(2.25, 3.15, k);
    } else if (dayProgress > 0.72) {
      const k = (dayProgress - 0.72) / 0.28;
      _cZenith.setHex(0x11499c).lerp(_cHemiSky.setHex(0x111f45), k);
      _cHorizon.setHex(0x9cd0f5).lerp(_cHemiGround.setHex(0xeb7f4e), k);
      _cSun.setHex(0xfff0cc).lerp(_cPartColorHelper(0xff8e53), k);
      this.skyUniforms.uMidColor.value.setHex(0x3a82d6).lerp(_partColor.setHex(0x483f78), k);
      this.sunLight.intensity = THREE.MathUtils.lerp(3.15, 1.65, k);
    } else {
      _cZenith.setHex(0x11499c);
      _cHorizon.setHex(0x9cd0f5);
      _cSun.setHex(0xfff0cc);
      this.skyUniforms.uMidColor.value.setHex(0x3a82d6);
      this.sunLight.intensity = 3.15;
    }

    // 1b. Dynamic Natural Disasters Cycle & Atmospheric Blending
    if (this.disaster.type !== 'clear') {
      this.disaster.intensity = THREE.MathUtils.damp(this.disaster.intensity, 1, 1.1, dt);
      if (this.disaster.autoEnabled) {
        this.disaster.remainingSec -= dt;
        if (this.disaster.remainingSec <= 0) {
          this.disaster.type = 'clear';
          this.disaster.nameUz = DISASTER_NAMES_UZ.clear;
          this.disaster.remainingSec = 0;
          this.nextDisasterTimer = 65 + Math.random() * 35;
          this.pushToast('Ob-havo barqarorlashdi', 'success');
        }
      }
    } else {
      this.disaster.intensity = THREE.MathUtils.damp(this.disaster.intensity, 0, 1.2, dt);
      if (this.disaster.autoEnabled) {
        this.nextDisasterTimer -= dt;
        if (this.nextDisasterTimer <= 0) {
          const picked = DISASTER_POOL[Math.floor(Math.random() * DISASTER_POOL.length)];
          this.disaster.type = picked;
          this.disaster.nameUz = DISASTER_NAMES_UZ[picked];
          this.disaster.remainingSec = 42 + Math.random() * 24;
          this.nextDisasterTimer = 75;
          this.lightningCooldown = 2 + Math.random() * 4;
          this.pushToast(`Tabiiy ofat boshlandi: ${DISASTER_NAMES_UZ[picked]}!`, 'warning');
        }
      }
    }

    const wType = this.disaster.type;
    const wInt = this.disaster.intensity;
    let cloudSpeedMult = 1.0;
    // Ultra-crisp clear visibility with soft aerial perspective (dense mist reserved for disasters)
    let fogDensityTarget = dayProgress > 0.78 || dayProgress < 0.14 ? 0.00032 : 0.00019;
    let sunIntensityMult = 1.0;
    let hemiIntensityMult = 1.0;
    let windStrength = 1.0;

    if (wType === 'storm' && wInt > 0.01) {
      _cZenith.lerp(_cHemiSky.setHex(0x1f2b3a), 0.85 * wInt);
      _cHorizon.lerp(_cHemiGround.setHex(0x465868), 0.85 * wInt);
      _cSun.lerp(_partColor.setHex(0x8ba2bd), 0.7 * wInt);
      sunIntensityMult = THREE.MathUtils.lerp(1, 0.34, wInt);
      hemiIntensityMult = THREE.MathUtils.lerp(1, 0.62, wInt);
      fogDensityTarget = THREE.MathUtils.lerp(fogDensityTarget, 0.0046, wInt);
      cloudSpeedMult = 1 + 2.4 * wInt;
      windStrength = 1 + 2.3 * wInt;
      this.lightningCooldown -= dt;
      if (this.lightningCooldown <= 0) {
        this.lightningCooldown = 4.5 + Math.random() * 6.5;
        this.lightningFlash = 1.0;
        this.audio.playThunder();
      }
    } else if (wType === 'hail' && wInt > 0.01) {
      _cZenith.lerp(_cHemiSky.setHex(0x364454), 0.8 * wInt);
      _cHorizon.lerp(_cHemiGround.setHex(0x6c7c8e), 0.8 * wInt);
      _cSun.lerp(_partColor.setHex(0xc2d5e8), 0.6 * wInt);
      sunIntensityMult = THREE.MathUtils.lerp(1, 0.48, wInt);
      fogDensityTarget = THREE.MathUtils.lerp(fogDensityTarget, 0.0038, wInt);
      cloudSpeedMult = 1 + 2.0 * wInt;
      windStrength = 1 + 2.0 * wInt;
    } else if (wType === 'sandstorm' && wInt > 0.01) {
      _cZenith.lerp(_cHemiSky.setHex(0xa8763e), 0.85 * wInt);
      _cHorizon.lerp(_cHemiGround.setHex(0xcf9b5e), 0.9 * wInt);
      _cSun.lerp(_partColor.setHex(0xf2be78), 0.75 * wInt);
      sunIntensityMult = THREE.MathUtils.lerp(1, 0.62, wInt);
      fogDensityTarget = THREE.MathUtils.lerp(fogDensityTarget, 0.0068, wInt);
      cloudSpeedMult = 1 + 2.2 * wInt;
      windStrength = 1 + 2.5 * wInt;
    } else if (wType === 'drought' && wInt > 0.01) {
      _cZenith.lerp(_cHemiSky.setHex(0x4b74a8), 0.45 * wInt);
      _cHorizon.lerp(_cHemiGround.setHex(0xebd29b), 0.7 * wInt);
      _cSun.lerp(_partColor.setHex(0xffe19c), 0.65 * wInt);
      sunIntensityMult = THREE.MathUtils.lerp(1, 1.32, wInt);
      fogDensityTarget = THREE.MathUtils.lerp(fogDensityTarget, 0.0011, wInt);
      cloudSpeedMult = 0.5;
      windStrength = 0.65;
    } else if (wType === 'wind' && wInt > 0.01) {
      _cHorizon.lerp(_cHemiGround.setHex(0x9cb4be), 0.35 * wInt);
      fogDensityTarget = THREE.MathUtils.lerp(fogDensityTarget, 0.0012, wInt);
      cloudSpeedMult = 1 + 2.9 * wInt;
      windStrength = 1 + 3.0 * wInt;
    }

    if (this.lightningFlash > 0) {
      this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
      const flash = this.lightningFlash * this.lightningFlash;
      _cZenith.lerp(_cHemiSky.setHex(0xe2f0ff), flash * 0.7);
      _cHorizon.lerp(_cHemiGround.setHex(0xf8fbff), flash * 0.7);
      sunIntensityMult += flash * 3.4;
      hemiIntensityMult += flash * 2.2;
    }

    this.skyUniforms.uZenithColor.value.copy(_cZenith);
    this.skyUniforms.uHorizonColor.value.copy(_cHorizon);
    this.skyUniforms.uSunColor.value.copy(_cSun);
    this.sunLight.color.copy(_cSun);
    this.sunLight.intensity *= sunIntensityMult;
    this.hemiLight.color.copy(_cZenith).lerp(_cHorizon, 0.42);
    this.hemiLight.intensity =
      THREE.MathUtils.lerp(0.38, 0.52, Math.sin(dayProgress * Math.PI)) * hemiIntensityMult;
    this.rimLight.intensity = THREE.MathUtils.lerp(0.28, 0.45, Math.sin(dayProgress * Math.PI)) * hemiIntensityMult;
    this.rimLight.position.set(-sunX * 85, 38, -sunZ * 85);
    if (this.scene.fog instanceof THREE.FogExp2) {
      this.scene.fog.color.copy(_cHorizon);
      this.scene.fog.density = fogDensityTarget;
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(_cHorizon).lerp(_cZenith, 0.42);
    }
    this.skyMesh.position.set(this.camera.position.x, 0, this.camera.position.z);

    // Dynamic cloud lighting, tint & speed
    const cloudMat = this.cloudMesh.material as THREE.MeshStandardMaterial;
    if (wType === 'storm' || wType === 'hail') {
      cloudMat.color.setHex(0x526275).lerp(_partColor.setHex(0xffffff), 1 - wInt * 0.85);
    } else if (wType === 'sandstorm') {
      cloudMat.color.setHex(0xd6a76c).lerp(_partColor.setHex(0xffffff), 1 - wInt * 0.75);
    } else if (dayProgress > 0.72 || dayProgress < 0.2) {
      cloudMat.color.copy(_cSun).lerp(_partColor.setHex(0xffffff), 0.38);
    } else {
      cloudMat.color.setHex(0xfffdf8);
    }
    cloudMat.opacity = wType === 'drought' ? THREE.MathUtils.lerp(0.86, 0.35, wInt) : 0.88;

    // Cloud drift across the wide open sky
    for (let i = 0; i < this.cloudCount; i++) {
      this.cloudPos[i * 3] += this.cloudSpeed[i] * cloudSpeedMult * dt;
      if (this.cloudPos[i * 3] > 2050) this.cloudPos[i * 3] = -2050;
      _partDummy.position.set(
        this.cloudPos[i * 3],
        this.cloudPos[i * 3 + 1],
        this.cloudPos[i * 3 + 2],
      );
      _partDummy.rotation.set(0, (i * 0.85) % Math.PI, 0);
      _partDummy.scale.set(
        this.cloudScale[i * 3],
        this.cloudScale[i * 3 + 1],
        this.cloudScale[i * 3 + 2],
      );
      _partDummy.updateMatrix();
      this.cloudMesh.setMatrixAt(i, _partDummy.matrix);
    }
    this.cloudMesh.instanceMatrix.needsUpdate = true;

    // Soaring Animated Birds circling organically above river, forest, city & sea
    this.birdTimeUniform.value = this.clock.elapsedTime;
    const hideBirds = wType === 'storm' && wInt > 0.65;
    this.birdMesh.visible = !hideBirds;
    if (!hideBirds) {
      for (let i = 0; i < this.birdCount; i++) {
        const ang = this.birdPhase[i] + this.clock.elapsedTime * this.birdSpeed[i];
        const r = this.birdRadius[i];
        const bx = this.birdCenter[i * 2] + Math.cos(ang) * r;
        const bz = this.birdCenter[i * 2 + 1] + Math.sin(ang) * r;
        const by = this.birdAlt[i] + Math.sin(ang * 2.0 + i) * 2.8;
        _partDummy.position.set(bx, by, bz);
        _partDummy.rotation.set(0, -ang + Math.PI, Math.sin(ang) * 0.18);
        const bs = 0.85 + (i % 3) * 0.28;
        _partDummy.scale.setScalar(bs);
        _partDummy.updateMatrix();
        this.birdMesh.setMatrixAt(i, _partDummy.matrix);
      }
      this.birdMesh.instanceMatrix.needsUpdate = true;
    }

    // Natural drifting wind breeze ribbons & sunlit motes across meadows around active camera/vehicle
    const camAnchor = this.cameraMode === 'orbit' ? this.controls.target : this.camera.position;
    const breezeMat = this.windBreezeMesh.material as THREE.MeshBasicMaterial;
    breezeMat.opacity = Math.min(0.45, 0.13 + (windStrength - 1) * 0.08);
    breezeMat.color.setHex(wType === 'sandstorm' ? 0xe5b878 : 0xf4f9ff);
    for (let i = 0; i < this.windBreezeCount; i++) {
      const ix = i * 3;
      this.breezePos[ix] += this.breezeSpeed[i] * windStrength * dt;
      this.breezePos[ix + 2] += Math.sin(this.clock.elapsedTime * 1.1 + i) * 1.8 * dt;
      if (this.breezePos[ix] > 58) {
        this.breezePos[ix] = -58;
        this.breezePos[ix + 1] = 0.8 + ((i * 19) % 14);
      }
      const wx = camAnchor.x + this.breezePos[ix];
      const wz = camAnchor.z + this.breezePos[ix + 2];
      const wy = sampleTerrainHeight(wx, wz) + this.breezePos[ix + 1];
      _partDummy.position.set(wx, wy, wz);
      _partDummy.rotation.set(0, 0.08 * Math.sin(this.clock.elapsedTime + i), 0);
      const streak = 0.75 + windStrength * 0.45 + (i % 3) * 0.3;
      _partDummy.scale.set(streak, 1, 1);
      _partDummy.updateMatrix();
      this.windBreezeMesh.setMatrixAt(i, _partDummy.matrix);
    }
    this.windBreezeMesh.instanceMatrix.needsUpdate = true;

    // Spin distant valley wind turbine rotors proportionally to wind strength
    if (this.worldHandles?.turbineRotors) {
      const spinRate = 0.75 * windStrength * dt;
      for (const rotor of this.worldHandles.turbineRotors) {
        rotor.rotation.z -= spinRate;
      }
    }

    // Wet rainwater puddle sheen in potholes during storm / hail
    if (this.worldHandles?.potholeMats) {
      const wetFactor = wType === 'storm' ? wInt : wType === 'hail' ? wInt * 0.85 : 0;
      for (let pm = 0; pm < this.worldHandles.potholeMats.length; pm++) {
        const mat = this.worldHandles.potholeMats[pm];
        mat.roughness = THREE.MathUtils.lerp(pm === 0 ? 0.88 : 0.94, 0.14, wetFactor);
        mat.metalness = THREE.MathUtils.lerp(pm === 0 ? 0.06 : 0.02, 0.62, wetFactor);
        mat.color.setHex(0xffffff).lerp(_partColor.setHex(0x88a8c4), wetFactor * 0.55);
      }
    }

    // Update ambient weather audio bed, city life/traffic/night lights & weather particles
    this.audio.updateWeather(wType, wInt);
    this.stepCityLife(dt, wType, wInt);
    this.stepWeatherParticles(dt, wType, wInt);

    // Animated sea waves, flowing river current & subtle pond/lake glint
    if (this.worldHandles?.waterTimeUniform) {
      this.worldHandles.waterTimeUniform.value = this.clock.elapsedTime;
    }
    const glint = Math.sin(this.clock.elapsedTime * 1.4) * 0.015;
    if (this.worldHandles?.waterMeshes && this.worldHandles.waterMeshes.length > 0) {
      this.worldHandles.waterMeshes.forEach((m, idx) => {
        m.position.y = (idx === 0 ? 0.05 : -0.35) + glint;
      });
    } else if (this.worldHandles?.waterMesh) {
      this.worldHandles.waterMesh.position.y = 0.05 + glint;
    }

    // 2. Market Fluctuations
    this.marketTimer += dt;
    if (this.marketTimer >= 22) {
      this.marketTimer = 0;
      this.fluctuateMarketPrices();
    }

    // 3. Crop Growth across Fields (drought slows growth; rain gently boosts it)
    const growthWeatherMult =
      wType === 'drought' ? 0.55 : wType === 'storm' ? 1.25 : wType === 'hail' ? 0.85 : 1.0;
    let anyFieldNeedsSync = false;
    this.fields.forEach((field) => {
      for (let i = 0; i < field.cells.length; i++) {
        const cell = field.cells[i];
        if (cell.soil === 'seeded' && cell.crop && cell.growth < 1) {
          const dur = CROPS[cell.crop].growDurationSec;
          cell.growth = Math.min(1, cell.growth + (dt * this.timeScale * growthWeatherMult) / dur);
          field.dirtyCrops = true;
          if (cell.growth >= 1) field.dirtyTexture = true;
          anyFieldNeedsSync = true;
        }
      }
    });

    // 4. Vehicle Controls, Collisions, Rules, Fuel & AI Workers
    if (this.seederHintCooldown > 0) this.seederHintCooldown -= dt;
    if (this.asphaltRuleCooldown > 0) this.asphaltRuleCooldown -= dt;
    if (this.fuelWarningCooldown > 0) this.fuelWarningCooldown -= dt;
    if (this.speedFineCooldown > 0) this.speedFineCooldown -= dt;

    for (const v of this.vehicles) {
      // Decay per-vehicle active crop cutting load smoothly
      const prevCropLoad = this.vehicleCropLoad.get(v.uid) || 0;
      this.vehicleCropLoad.set(v.uid, prevCropLoad * Math.exp(-3.5 * dt));

      if (v.aiActive) {
        this.stepAiWorker(v, dt);
      } else if (v.uid === this.activeVehicleUid) {
        this.stepPlayerVehicle(v, dt);
      } else {
        v.speed *= Math.exp(-1.8 * dt);
        if (Math.abs(v.speed) < 0.05) v.speed = 0;
      }

      this.integrateVehiclePhysics(v, dt);
      this.resolveVehicleCollisions(v);
      this.processFieldWork(v);
    }

    // 4b. Active Vehicle Traffic Rules & Dust/Chaff/Exhaust Particles
    const activeVeh = this.getActiveVehicle();
    if (activeVeh) {
      this.evaluateTrafficRules(activeVeh, dt);
    }
    this.stepParticles(dt);

    // 5. Harvester -> Tipper Unloading & Livestock Herds
    this.processHarvesterUnloading(dt);
    this.stepLivestock(dt);

    // 6. Sync Field Visuals & Real-Time Wind Sway (faster & stronger during disasters)
    this.weatherWindTime += dt * windStrength;
    this.sharedFieldAssets.windUniform.value = this.weatherWindTime;
    if (this.worldHandles?.foliageWindUniform) {
      this.worldHandles.foliageWindUniform.value = this.weatherWindTime;
    }
    this.cropSyncTimer += dt;
    if (this.cropSyncTimer >= 0.25 || !anyFieldNeedsSync) {
      this.cropSyncTimer = 0;
      this.fields.forEach((field) => {
        if (field.dirtyTexture || field.dirtyCrops) {
          this.fieldVisuals.get(field.config.id)?.sync(field);
        }
      });
    }

    // 7. Update Audio, Dashboard Texture & Shadow Target around Active Vehicle / Orbit Target
    const active = this.getActiveVehicle();
    const shadowX = this.cameraMode === 'orbit' ? this.controls.target.x : (active ? active.x : 0);
    const shadowZ = this.cameraMode === 'orbit' ? this.controls.target.z : (active ? active.z : 0);
    this.sunLight.target.position.set(shadowX, 0, shadowZ);
    this.sunLight.position.set(
      shadowX + sunX * 86,
      Math.max(28, sunY * 96),
      shadowZ + sunZ * 86,
    );
    if (active) {
      this.audio.updateEngine(Math.abs(active.speed) / active.maxSpeed, active.isWorking);

      this.dashRedrawTimer += dt;
      if (this.dashRedrawTimer >= (this.cameraMode === 'cockpit' ? 0.08 : 0.4)) {
        this.dashRedrawTimer = 0;
        const kmh = Math.round(Math.abs(active.speed) * 3.6);
        this.dashboardCanvas.redraw({
          mode: active.kind,
          rpm: active.rpm,
          speedKmh: kmh,
          gear: this.computeGearLabel(active.speed, kmh),
          fuelPct: Math.round(active.fuel),
          fourWheelDrive: active.fourWheelDrive,
          diffLock: active.diffLock,
          slipPct: Math.round(active.slipRatio * 100),
          ptoActive: active.isWorking,
          bunkerPct:
            active.capacity > 0 ? Math.round((active.fillLevel / active.capacity) * 100) : 0,
        });
      }
    }

    // 8. Periodic HUD & Auto-save
    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.25) {
      this.hudSyncTimer = 0;
      this.emitHudSnapshot();
    }

    this.saveTimer += dt;
    if (this.saveTimer >= 15.0) {
      this.saveTimer = 0;
      this.saveToLocalStorage();
    }
  }

  private computeGearLabel(speed: number, speedKmh: number): string {
    if (Math.abs(speed) < 0.2) return 'N';
    if (speed < -0.2) return 'R';
    if (speedKmh < 12) return '1';
    if (speedKmh < 24) return '2';
    if (speedKmh < 38) return '3';
    return '4';
  }

  private stepPlayerVehicle(v: VehicleEntity, dt: number): void {
    const fwd =
      (this.keys['KeyW'] || this.keys['ArrowUp'] ? 1 : 0) -
      (this.keys['KeyS'] || this.keys['ArrowDown'] ? 1 : 0) +
      this.virtualInput.throttle;
    const steer =
      (this.keys['KeyA'] || this.keys['ArrowLeft'] ? 1 : 0) -
      (this.keys['KeyD'] || this.keys['ArrowRight'] ? 1 : 0) +
      this.virtualInput.steer;

    const clampedFwd = THREE.MathUtils.clamp(fwd, -1, 1);
    const clampedSteer = THREE.MathUtils.clamp(steer, -1, 1);
    const throttleRatio = Math.abs(clampedFwd);

    // Distinguish true service braking vs reverse drive vs smooth rolling coast
    const isHydraulicBraking =
      (clampedFwd < -0.05 && v.speed > 0.35) || (clampedFwd > 0.05 && v.speed < -0.35);
    const isCoasting = throttleRatio < 0.05;

    this.activeThrottleVal =
      !isHydraulicBraking && throttleRatio > 0.05 ? throttleRatio : 0;
    this.activeBrakeVal = isHydraulicBraking ? 1 : 0;

    const surfaceInfo = querySurfaceAt(v.x, v.z);
    const terrain = sampleTerrainSlope(v.x, v.z);
    const rearImp = v.attachedImplementUid
      ? this.implements.find((i) => i.uid === v.attachedImplementUid)
      : null;
    const frontImp = v.frontImplementUid
      ? this.implements.find((i) => i.uid === v.frontImplementUid)
      : null;

    const cropCuttingLoad = this.vehicleCropLoad.get(v.uid) || 0;

    // Draft, Slope & Cargo Load Penalty (front + rear implements + crop cutting density)
    let loadFactor = surfaceInfo.rollingResistance * 2.5;
    if (rearImp) {
      loadFactor += rearImp.isLowered ? 0.38 : 0.08;
      if (rearImp.capacity > 0) {
        loadFactor += (rearImp.fillLevel / rearImp.capacity) * 0.28;
      }
    }
    if (frontImp) {
      loadFactor += frontImp.isLowered ? 0.26 : 0.05;
    }
    if (v.kind === 'harvester') {
      if (v.capacity > 0) loadFactor += (v.fillLevel / v.capacity) * 0.14;
      if (v.isWorking) loadFactor += 0.16 + cropCuttingLoad * 0.24;
    }

    const isSupercar = v.kind === 'supercar';
    const powerHp = SHOP_CATALOG.find((c) => c.id === v.catalogId)?.power || 110;
    const powerBonus = isSupercar ? 2.6 : Math.min(1.48, powerHp / 135);
    const effectiveLoad = isSupercar
      ? THREE.MathUtils.clamp(surfaceInfo.rollingResistance * 0.9, 0.02, 0.25)
      : THREE.MathUtils.clamp(loadFactor / powerBonus, 0.04, 0.82);

    // 4WD, Diff-Lock, Ballast, Surface & Weather Traction + Wheel Slip Physics
    const weatherGripMult =
      this.disaster.type === 'storm'
        ? THREE.MathUtils.lerp(1, 0.72, this.disaster.intensity)
        : this.disaster.type === 'hail'
          ? THREE.MathUtils.lerp(1, 0.78, this.disaster.intensity)
          : this.disaster.type === 'sandstorm'
            ? THREE.MathUtils.lerp(1, 0.86, this.disaster.intensity)
            : this.disaster.type === 'wind'
              ? THREE.MathUtils.lerp(1, 0.94, this.disaster.intensity)
              : 1.0;

    let traction =
      (surfaceInfo.surface === 'asphalt'
        ? isSupercar
          ? 1.45
          : 1.0
        : surfaceInfo.surface === 'dirt'
          ? isSupercar
            ? 0.92
            : 0.84
          : surfaceInfo.surface === 'grass'
            ? isSupercar
              ? 0.82
              : 0.76
            : 0.64) * weatherGripMult;
    if (v.kind === 'tractor') {
      if (v.fourWheelDrive && surfaceInfo.surface !== 'asphalt') traction += 0.2;
      if (v.diffLock) traction += 0.16;
      if (frontImp?.kind === 'weight') traction += 0.18;
    }

    const demandRatio = throttleRatio * 0.54 + effectiveLoad * 0.9;
    const targetSlip =
      !isHydraulicBraking && throttleRatio > 0.12 && demandRatio > traction
        ? THREE.MathUtils.clamp((demandRatio - traction) * 1.15, 0, 0.72)
        : 0;
    v.slipRatio = THREE.MathUtils.damp(v.slipRatio, targetSlip, 7, dt);

    const surfaceSpeedCap =
      surfaceInfo.surface === 'asphalt'
        ? 1.05
        : surfaceInfo.surface === 'dirt'
          ? isSupercar
            ? 0.78
            : 0.9
          : surfaceInfo.surface === 'grass'
            ? isSupercar
              ? 0.66
              : 0.8
            : isSupercar
              ? 0.58
              : 0.72;

    const limpCap = v.fuel <= 0.1 ? 3.2 : Infinity;
    const workCap = v.isWorking
      ? Math.min(v.maxSpeed, 7.6 - cropCuttingLoad * 1.35)
      : v.maxSpeed * surfaceSpeedCap * (1 - effectiveLoad * 0.28);
    const maxAllowed = Math.min(workCap, limpCap) * (1 - v.slipRatio * 0.42);

    // Longitudinal gravity along vehicle heading from terrain slope (suppressed on flat asphalt bridge deck)
    const onBridge =
      isInsideRoadCorridor(v.x, v.z, 2.5) &&
      v.z > -1300 &&
      v.z < 1160 &&
      Math.abs(v.x - sampleRiverCenterX(v.z)) < RIVER_HALF_WIDTH + 14;
    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    const slopeAlongHeading = onBridge ? 0 : terrain.slopeX * fwdX + terrain.slopeZ * fwdZ;
    const slopeAccel = -slopeAlongHeading * 5.6;

    const prevSpeed = v.speed;
    if (isHydraulicBraking) {
      // Progressive hydraulic / carbon-ceramic braking towards zero
      const brakeDecel = (isSupercar ? 22.0 : 7.2 + surfaceInfo.grip * 3.4) * dt;
      if (Math.abs(v.speed) <= brakeDecel) {
        v.speed = 0;
      } else {
        v.speed -= Math.sign(v.speed) * brakeDecel;
      }
    } else if (isCoasting) {
      // Natural rolling resistance + mild engine compression braking
      const coastDrag = (isSupercar ? 0.48 : 0.75) + surfaceInfo.rollingResistance * 14 + effectiveLoad * 1.3;
      v.speed = (v.speed + slopeAccel * dt) * Math.exp(-coastDrag * dt);
      if (Math.abs(v.speed) < 0.04 && Math.abs(slopeAccel) < 0.2) v.speed = 0;
    } else {
      const targetSpeed =
        clampedFwd * (clampedFwd < 0 ? maxAllowed * (isSupercar ? 0.42 : 0.55) : maxAllowed) + slopeAccel * 0.35;
      const accelRate = isSupercar
        ? Math.max(2.6, 3.8 * Math.min(1.4, traction))
        : Math.max(1.55, (4.1 - effectiveLoad * 2.45) * Math.min(1.25, traction));
      v.speed = THREE.MathUtils.damp(v.speed, targetSpeed, accelRate, dt);
    }

    // Speed-sensitive Ackermann steering + diff-lock understeer
    const diffSteerPenalty = v.diffLock ? 0.76 : 1.0;
    const ballastGripBonus = frontImp?.kind === 'weight' ? 1.12 : 1.0;
    const speedSteerTrim = isSupercar
      ? THREE.MathUtils.clamp(1.12 - Math.abs(v.speed) * 0.015, 0.38, 1.05)
      : THREE.MathUtils.clamp(1.06 - Math.abs(v.speed) * 0.018, 0.68, 1.0);
    const steerScale =
      Math.min(1.05, surfaceInfo.grip * ballastGripBonus) * diffSteerPenalty * speedSteerTrim;
    v.steerAngle = THREE.MathUtils.damp(
      v.steerAngle,
      clampedSteer * (isSupercar ? 0.6 : 0.54) * steerScale,
      isSupercar ? 12.0 : 8.5,
      dt,
    );

    // Suspension Pitch & Roll Physics (Dynamic Braking/Accel + Lateral G; Terrain slope added in integrate)
    const accelG = (v.speed - prevSpeed) / Math.max(0.016, dt);
    const hitchPullPitch = rearImp && rearImp.isLowered ? 0.014 : 0;
    const targetPitch = THREE.MathUtils.clamp(
      -accelG * 0.0095 + hitchPullPitch,
      -0.065,
      0.065,
    );
    const lateralG = v.speed * Math.sin(v.steerAngle) * 0.145;
    const targetRoll = THREE.MathUtils.clamp(-lateralG * 0.058, -0.072, 0.072);
    v.pitch = THREE.MathUtils.damp(v.pitch, targetPitch, 9.5, dt);
    v.roll = THREE.MathUtils.damp(v.roll, targetRoll, 9.5, dt);

    // Multi-gear RPM Torque Curve & Engine Load
    const kmh = Math.abs(v.speed) * 3.6;
    const gearBandRatio =
      kmh < 12 ? kmh / 12 : kmh < 24 ? (kmh - 12) / 12 : kmh < 38 ? (kmh - 24) / 14 : (kmh - 38) / 22;
    const targetRpm = THREE.MathUtils.clamp(
      820 +
        gearBandRatio * 740 +
        this.activeThrottleVal * 490 +
        effectiveLoad * 260 +
        cropCuttingLoad * 180 +
        v.slipRatio * 400,
      800,
      2200,
    );
    v.rpm = THREE.MathUtils.damp(v.rpm, targetRpm, 7, dt);

    this.activeEngineLoadPct = Math.round(
      THREE.MathUtils.clamp(
        12 +
          this.activeThrottleVal * 46 +
          effectiveLoad * 46 +
          cropCuttingLoad * 22 +
          v.slipRatio * 20,
        10,
        100,
      ),
    );

    // Road patch & pothole ("yama" / "chuqur") detection & physical suspension jolt
    if (this.potholeCooldown > 0) this.potholeCooldown -= dt;
    this.potholeBump = THREE.MathUtils.damp(this.potholeBump, 0, 10, dt);
    this.potholeRollKick = THREE.MathUtils.damp(this.potholeRollKick, 0, 8, dt);

    const defect =
      surfaceInfo.surface === 'asphalt' || surfaceInfo.surface === 'dirt'
        ? queryRoadDefectAt(v.x, v.z)
        : 'none';
    this.currentRoadDefect = defect;
    if (defect === 'pothole' && Math.abs(v.speed) > 1.5 && this.potholeCooldown <= 0) {
      this.potholeCooldown = 0.75;
      const impactScale = Math.min(1, Math.abs(v.speed) / 8);
      this.potholeBump = 0.11 * impactScale;
      this.potholeRollKick = (Math.random() > 0.5 ? 1 : -1) * 0.055 * impactScale;
      v.speed *= 0.88;
      this.audio.playPotholeThump();
      const baseH = sampleTerrainHeight(v.x, v.z);
      const isWet = this.disaster.type === 'storm' || this.disaster.type === 'hail';
      for (let s = 0; s < 4; s++) {
        this.emitParticle(
          v.x + (Math.random() - 0.5) * 1.4,
          baseH + 0.25,
          v.z + (Math.random() - 0.5) * 1.4,
          (Math.random() - 0.5) * 2.2,
          1.4 + Math.random() * 1.2,
          (Math.random() - 0.5) * 2.2,
          0.55,
          isWet ? 3 : 0,
        );
      }
    }

    const droughtFuelMult =
      this.disaster.type === 'drought' ? THREE.MathUtils.lerp(1, 1.22, this.disaster.intensity) : 1.0;
    const fuelBurn =
      (0.015 +
        this.activeThrottleVal * 0.09 +
        (v.isWorking ? 0.075 + cropCuttingLoad * 0.04 : 0) +
        (v.fourWheelDrive ? 0.012 : 0)) *
      droughtFuelMult *
      dt;
    v.fuel = Math.max(0, v.fuel - fuelBurn);
    if (v.fuel <= 0.1 && this.fuelWarningCooldown <= 0 && throttleRatio > 0.1) {
      this.fuelWarningCooldown = 10;
      this.pushToast("Yoqilg'i tugadi! Ferma shoxobchasiga boring", 'warning');
    }

    // Update Brake Lights
    const rig = this.vehicleRigs.get(v.uid);
    if (rig) {
      for (const bl of rig.brakeLights) {
        (bl.material as THREE.MeshStandardMaterial).emissiveIntensity =
          isHydraulicBraking || v.speed < -0.15 ? 2.0 : 0.25;
      }
    }
  }

  private getAiWorkProfile(
    v: VehicleEntity,
    field?: FieldRuntime,
  ): {
    mode: 'harvest' | 'cultivate' | 'seed';
    workWidth: number;
    toolOffset: number;
  } | null {
    if (v.kind === 'supercar') return null;
    if (v.kind === 'harvester') {
      return {
        mode: 'harvest',
        workWidth: Math.max(3.2, v.workWidth || 4.8),
        toolOffset: v.workWidth >= 13 ? 4.85 : v.workWidth >= 9 ? 3.85 : 3.1,
      };
    }

    const rearImp = v.attachedImplementUid
      ? this.implements.find((i) => i.uid === v.attachedImplementUid)
      : null;
    const frontImp = v.frontImplementUid
      ? this.implements.find((i) => i.uid === v.frontImplementUid)
      : null;

    const rearWork =
      rearImp && (rearImp.kind === 'cultivator' || rearImp.kind === 'seeder') ? rearImp : null;
    const frontWork =
      frontImp && (frontImp.kind === 'cultivator' || frontImp.kind === 'seeder') ? frontImp : null;

    if (!rearWork && !frontWork) return null;

    // If tractor has both front and rear working implements, pick whichever still has work on this field
    if (frontWork && rearWork && field) {
      const hasUncultivated = field.cells.some((c) => c.soil === 'harvested');
      if (frontWork.kind === 'cultivator' && hasUncultivated) {
        return { mode: 'cultivate', workWidth: frontWork.workWidth || 3.2, toolOffset: 2.4 };
      }
      if (rearWork.kind === 'cultivator' && hasUncultivated) {
        return { mode: 'cultivate', workWidth: rearWork.workWidth || 3.2, toolOffset: -2.8 };
      }
    }

    const chosen = rearWork || frontWork!;
    const isFront = chosen === frontWork;
    return {
      mode: chosen.kind === 'cultivator' ? 'cultivate' : 'seed',
      workWidth: chosen.workWidth || 3.2,
      toolOffset: isFront ? 2.4 : -2.8,
    };
  }

  private cellMatchesMode(
    cell: FieldCell,
    mode: 'harvest' | 'cultivate' | 'seed',
    harvester: VehicleEntity,
  ): boolean {
    if (mode === 'harvest') {
      if (cell.soil !== 'seeded' || !cell.crop || cell.growth < 0.98) return false;
      if (harvester.fillLevel > 0 && harvester.fillCrop && harvester.fillCrop !== cell.crop) {
        return false;
      }
      return true;
    }
    if (mode === 'cultivate') {
      return cell.soil === 'harvested';
    }
    return cell.soil === 'cultivated';
  }

  private stepAiWorker(v: VehicleEntity, dt: number): void {
    const field = v.aiTargetFieldId ? this.fields.get(v.aiTargetFieldId) : undefined;
    if (!field || !field.owned) {
      v.aiActive = false;
      v.speed = 0;
      return;
    }

    if (v.fuel <= 0.1) {
      v.aiActive = false;
      v.speed = 0;
      this.pushToast(`${v.nameUz}: Yoqilg'i tugadi! AI to'xtatildi`, 'warning');
      return;
    }

    if (v.kind === 'harvester' && v.fillLevel >= v.capacity - 1) {
      v.aiActive = false;
      v.speed = 0;
      this.pushToast(`${v.nameUz}: Bunker to'ldi! Tirkama bilan bo'shating`, 'warning');
      return;
    }

    const profile = this.getAiWorkProfile(v, field);
    if (!profile) {
      v.aiActive = false;
      v.speed = 0;
      return;
    }

    if (profile.mode === 'seed' && this.balance < CROPS[this.selectedSeed].seedCostPerCell) {
      v.aiActive = false;
      v.speed = 0;
      this.pushToast("Urug' sotib olish uchun mablag' yetarli emas!", 'warning');
      return;
    }

    // Keep implement lowered during work & lift combine header gracefully at headlands
    v.isWorking = v.kind === 'harvester' ? v.aiPhase !== 'turn' : true;
    for (const uid of [v.attachedImplementUid, v.frontImplementUid]) {
      if (!uid) continue;
      const imp = this.implements.find((i) => i.uid === uid);
      if (imp && (imp.kind === 'cultivator' || imp.kind === 'seeder')) {
        imp.isLowered = v.aiPhase !== 'turn';
      }
    }

    this.balance = Math.max(0, this.balance - dt * 1.2);

    const { cols, rows, centerX, centerZ, width, depth } = field.config;
    const axis: 'x' | 'z' = v.aiAxis ?? (width >= depth ? 'x' : 'z');
    const cellW = width / cols;
    const cellD = depth / rows;
    const startX = centerX - width / 2 + cellW / 2;
    const startZ = centerZ - depth / 2 + cellD / 2;

    const perpSpan = axis === 'x' ? depth : width;
    const perpMin = (axis === 'x' ? centerZ : centerX) - perpSpan * 0.5;
    const laneSpacing = Math.max(2.0, profile.workWidth * 0.84);
    const numLanes = Math.max(1, Math.round(perpSpan / laneSpacing));
    const laneWidth = perpSpan / numLanes;

    const getLaneBounds = (laneIdx: number): { minD: number; maxD: number; lanePerp: number } | null => {
      const lanePerp = perpMin + (laneIdx + 0.5) * laneWidth;
      const halfStrip = Math.max(laneWidth * 0.62, profile.workWidth * 0.5);
      let minD = Infinity;
      let maxD = -Infinity;

      for (let r = 0; r < rows; r++) {
        const cz = startZ + r * cellD;
        if (axis === 'x' && Math.abs(cz - lanePerp) > halfStrip) continue;
        for (let c = 0; c < cols; c++) {
          const cx = startX + c * cellW;
          if (axis === 'z' && Math.abs(cx - lanePerp) > halfStrip) continue;
          const cell = field.cells[r * cols + c];
          if (!this.cellMatchesMode(cell, profile.mode, v)) continue;
          const coordD = axis === 'x' ? cx : cz;
          if (coordD < minD) minD = coordD;
          if (coordD > maxD) maxD = coordD;
        }
      }
      return minD <= maxD ? { minD, maxD, lanePerp } : null;
    };

    const findNextActiveLane = (fromIdx: number): { idx: number; bounds: { minD: number; maxD: number; lanePerp: number } } | null => {
      for (let offset = 1; offset < numLanes; offset++) {
        for (const cand of [fromIdx + offset, fromIdx - offset]) {
          if (cand < 0 || cand >= numLanes) continue;
          const b = getLaneBounds(cand);
          if (b) return { idx: cand, bounds: b };
        }
      }
      return null;
    };

    let laneIdx = THREE.MathUtils.clamp(v.aiRowIndex, 0, numLanes - 1);
    let bounds = getLaneBounds(laneIdx);

    if (!bounds) {
      const next = findNextActiveLane(laneIdx);
      if (!next) {
        v.aiActive = false;
        v.speed = 0;
        v.steerAngle = 0;
        if (profile.mode === 'seed' && field.cells.some((c) => c.soil === 'harvested')) {
          this.pushToast(`${field.config.nameUz}: Avval kultivator bilan yerni shudgorlang!`, 'warning');
        } else {
          this.pushToast(`${v.nameUz}: ${field.config.nameUz}dagi ishni yakunladi!`, 'success');
        }
        return;
      }
      laneIdx = next.idx;
      bounds = next.bounds;
      const vehDrive = axis === 'x' ? v.x : v.z;
      v.aiRowIndex = laneIdx;
      v.aiDir = vehDrive <= (bounds.minD + bounds.maxD) * 0.5 ? 1 : -1;
      v.aiPhase = 'turn';
    }

    const vehDrive = axis === 'x' ? v.x : v.z;
    const vehPerp = axis === 'x' ? v.z : v.x;
    const laneHeading =
      axis === 'x' ? (v.aiDir === 1 ? Math.PI / 2 : -Math.PI / 2) : v.aiDir === 1 ? 0 : Math.PI;
    const fwdComp = axis === 'x' ? Math.sin(v.heading) : Math.cos(v.heading);
    const toolDrive = vehDrive + fwdComp * profile.toolOffset;

    if (v.aiPhase !== 'turn') {
      const passedEnd =
        (v.aiDir === 1 && toolDrive > bounds.maxD + 0.65) ||
        (v.aiDir === -1 && toolDrive < bounds.minD - 0.65);

      if (passedEnd) {
        const next = findNextActiveLane(laneIdx);
        if (!next) {
          v.aiActive = false;
          v.speed = 0;
          v.steerAngle = 0;
          this.pushToast(`${v.nameUz}: ${field.config.nameUz}dagi ishni yakunladi!`, 'success');
          return;
        }
        laneIdx = next.idx;
        bounds = next.bounds;
        v.aiRowIndex = laneIdx;
        v.aiDir = vehDrive <= (bounds.minD + bounds.maxD) * 0.5 ? 1 : -1;
        v.aiPhase = 'turn';
      }
    }

    // Check if aligned onto the lane so we can transition from 'turn' -> 'work'
    let laneErr = laneHeading - v.heading;
    while (laneErr > Math.PI) laneErr -= Math.PI * 2;
    while (laneErr < -Math.PI) laneErr += Math.PI * 2;

    const edgeStart = v.aiDir === 1 ? bounds.minD : bounds.maxD;
    const edgeEnd = v.aiDir === 1 ? bounds.maxD : bounds.minD;
    const entryDrive = edgeStart - v.aiDir * (profile.toolOffset + 0.9);
    const exitDrive = edgeEnd - v.aiDir * (profile.toolOffset - 1.1);

    if (v.aiPhase === 'turn') {
      const nearPerp = Math.abs(vehPerp - bounds.lanePerp) < 1.35;
      const pastOrAtEntry =
        v.aiDir === 1 ? vehDrive >= entryDrive - 1.5 : vehDrive <= entryDrive + 1.5;
      if (nearPerp && Math.abs(laneErr) < 0.45 && pastOrAtEntry) {
        v.aiPhase = 'work';
      }
    }

    let targetDrive: number;
    const targetPerp = bounds.lanePerp;
    if (v.aiPhase === 'turn') {
      targetDrive = entryDrive;
    } else {
      const lookahead = 5.8 * v.aiDir;
      targetDrive =
        v.aiDir === 1
          ? Math.min(exitDrive, vehDrive + lookahead)
          : Math.max(exitDrive, vehDrive + lookahead);
    }

    const targetX = axis === 'x' ? targetDrive : targetPerp;
    const targetZ = axis === 'x' ? targetPerp : targetDrive;

    const dx = targetX - v.x;
    const dz = targetZ - v.z;
    const distToTarget = Math.hypot(dx, dz);
    const desiredHeading = Math.atan2(dx, dz);
    let diff = desiredHeading - v.heading;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    // 3-point headland reverse turn if target is tightly beside/behind us (prevents circular orbiting!)
    let targetSpeed: number;
    let targetSteer: number;
    if ((Math.abs(diff) > 1.15 || (v.aiPhase === 'turn' && Math.abs(laneErr) > 1.25)) && distToTarget < 12.0) {
      targetSpeed = -3.8;
      const rotErr = v.aiPhase === 'turn' ? laneErr : diff;
      targetSteer = -Math.sign(rotErr || 1) * 0.56;
    } else {
      const steerGain = v.aiPhase === 'work' ? 1.85 : 1.55;
      targetSteer = THREE.MathUtils.clamp(diff * steerGain, -0.58, 0.58);
      const turnSlowdown = Math.abs(diff) > 0.75 ? 0.52 : Math.abs(diff) > 0.35 ? 0.78 : 1.0;
      const baseCruise = v.aiPhase === 'turn' ? 5.6 : 6.4;
      targetSpeed = Math.min(v.maxSpeed, baseCruise) * turnSlowdown;
    }

    v.steerAngle = THREE.MathUtils.damp(v.steerAngle, targetSteer, 8, dt);
    v.speed = THREE.MathUtils.damp(v.speed, targetSpeed, 5.5, dt);

    const speedRatio = Math.abs(v.speed) / Math.max(1, v.maxSpeed);
    v.rpm = THREE.MathUtils.damp(v.rpm, 1180 + speedRatio * 750, 6, dt);
    v.fuel = Math.max(0, v.fuel - (0.04 + speedRatio * 0.08) * dt);

    const rig = this.vehicleRigs.get(v.uid);
    if (rig) {
      for (const bl of rig.brakeLights) {
        (bl.material as THREE.MeshStandardMaterial).emissiveIntensity =
          v.speed < -0.15 ? 1.8 : 0.25;
      }
    }
  }

  /**
   * Solid bridge deck height resolver: prevents vehicles from dropping underwater
   * through road bridges spanning the meandering river channel.
   */
  private sampleDriveHeight(x: number, z: number): number {
    if (
      z > -1300 &&
      z < 1160 &&
      Math.abs(x - sampleRiverCenterX(z)) < RIVER_HALF_WIDTH + 14 &&
      isInsideRoadCorridor(x, z, 2.5)
    ) {
      return 0.045;
    }
    return sampleTerrainHeight(x, z);
  }

  private integrateVehiclePhysics(v: VehicleEntity, dt: number): void {
    const wheelbase = v.kind === 'harvester' ? 3.1 : v.kind === 'supercar' ? 2.82 : 2.6;
    const angularVel = (v.speed / wheelbase) * Math.sin(v.steerAngle);
    v.heading += angularVel * dt;

    v.x += Math.sin(v.heading) * v.speed * dt;
    v.z += Math.cos(v.heading) * v.speed * dt;

    // Gentle crosswind lateral push during wind / sandstorm / storm
    if (
      (this.disaster.type === 'wind' ||
        this.disaster.type === 'sandstorm' ||
        this.disaster.type === 'storm') &&
      this.disaster.intensity > 0.1 &&
      Math.abs(v.speed) > 0.8
    ) {
      const windPush =
        (this.disaster.type === 'wind' ? 0.65 : 0.42) *
        this.disaster.intensity *
        Math.sin(this.clock.elapsedTime * 1.4 + v.x * 0.03);
      v.x += windPush * dt;
    }

    v.x = THREE.MathUtils.clamp(v.x, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);
    v.z = THREE.MathUtils.clamp(v.z, -PLAYABLE_LIMIT, PLAYABLE_LIMIT);

    v.wheelSpin += (v.speed * dt * (1 + v.slipRatio * 1.6)) / (v.kind === 'supercar' ? 0.36 : 0.65);
    if (v.isWorking) {
      v.ptoSpin += dt * 18;
    }

    // 4-Wheel Ground Height & Terrain Slope Sampling (with solid river bridge deck support!)
    const fwdX = Math.sin(v.heading);
    const fwdZ = Math.cos(v.heading);
    const rightX = Math.cos(v.heading);
    const rightZ = -Math.sin(v.heading);

    const halfL = v.kind === 'supercar' ? 1.41 : 1.45;
    const halfW = v.kind === 'supercar' ? 0.94 : 0.95;
    const hFL = this.sampleDriveHeight(v.x + fwdX * halfL - rightX * halfW, v.z + fwdZ * halfL - rightZ * halfW);
    const hFR = this.sampleDriveHeight(v.x + fwdX * halfL + rightX * halfW, v.z + fwdZ * halfL + rightZ * halfW);
    const hRL = this.sampleDriveHeight(v.x - fwdX * halfL - rightX * halfW, v.z - fwdZ * halfL - rightZ * halfW);
    const hRR = this.sampleDriveHeight(v.x - fwdX * halfL + rightX * halfW, v.z - fwdZ * halfL + rightZ * halfW);
    const groundY = (hFL + hFR + hRL + hRR) * 0.25;
    const terrainPitch = Math.atan2((hRL + hRR) * 0.5 - (hFL + hFR) * 0.5, halfL * 2);
    const terrainRoll = Math.atan2((hFL + hRL) * 0.5 - (hFR + hRR) * 0.5, halfW * 2);

    const surf = querySurfaceAt(v.x, v.z);
    const axleWave =
      Math.abs(v.speed) > 0.2 && (surf.surface === 'field' || surf.surface === 'dirt' || surf.surface === 'grass')
        ? Math.sin(v.wheelSpin * 1.35) * 0.048
        : 0;
    const targetAxleTilt = THREE.MathUtils.clamp((hFL - hFR) * 0.35 + axleWave, -0.16, 0.16);
    v.frontAxleTilt = THREE.MathUtils.damp(v.frontAxleTilt, targetAxleTilt, 10, dt);

    const rearImp = v.attachedImplementUid
      ? this.implements.find((i) => i.uid === v.attachedImplementUid) || null
      : null;
    const frontImp = v.frontImplementUid
      ? this.implements.find((i) => i.uid === v.frontImplementUid) || null
      : null;

    v.rearHitchLift = THREE.MathUtils.damp(v.rearHitchLift, rearImp?.isLowered ? 0 : 1, 9, dt);
    v.frontHitchLift = THREE.MathUtils.damp(v.frontHitchLift, frontImp?.isLowered ? 0 : 1, 9, dt);

    // Gradual header/rotor spin-up & coast-down inertia
    const targetSpin = v.isWorking ? 1 : 0;
    const curSpin = THREE.MathUtils.damp(this.vehicleHeaderSpin.get(v.uid) || 0, targetSpin, v.isWorking ? 6 : 2.8, dt);
    this.vehicleHeaderSpin.set(v.uid, curSpin);

    // Update 3D Vehicle Rig
    const rig = this.vehicleRigs.get(v.uid);
    if (rig) {
      rig.root.position.set(v.x, groundY, v.z);
      rig.root.rotation.y = v.heading;

      const roughnessAmp =
        surf.surface === 'field' ? 0.026 : surf.surface === 'dirt' ? 0.02 : surf.surface === 'grass' ? 0.022 : 0.004;
      const speedNorm = Math.min(1, Math.abs(v.speed) / 4.5);
      const furrowBumpY =
        speedNorm *
        (Math.sin(v.wheelSpin * 2.1) * roughnessAmp + Math.cos(v.wheelSpin * 3.7) * roughnessAmp * 0.45);
      const engineVib =
        Math.sin(this.clock.elapsedTime * (26 + v.rpm * 0.014)) *
        (0.0022 + (v.isWorking && v.kind === 'harvester' ? 0.0032 : 0));

      const bumpActive = v.uid === this.activeVehicleUid ? this.potholeBump : 0;
      const rollKick = v.uid === this.activeVehicleUid ? this.potholeRollKick : 0;
      rig.chassisPivot.position.y = furrowBumpY + engineVib + bumpActive;
      rig.chassisPivot.rotation.x = v.pitch + terrainPitch + furrowBumpY * 0.35 + bumpActive * 0.45;
      rig.chassisPivot.rotation.z = v.roll + terrainRoll + rollKick;

      if (rig.frontAxlePivot) {
        rig.frontAxlePivot.rotation.z = v.frontAxleTilt;
      }

      for (const pivot of rig.frontWheelSteerPivots) {
        pivot.rotation.y = v.kind === 'harvester' ? -v.steerAngle * 0.7 : v.steerAngle;
      }
      for (const w of rig.wheels) {
        w.rotation.x = v.wheelSpin;
      }

      // Cab Interior Controls Animation (Steering Wheel, Pedals) & Dual Hydraulic Hitches / PTO
      if (rig.steeringWheelPivot) {
        rig.steeringWheelPivot.rotation.y = v.steerAngle * 2.4;
      }
      if (rig.throttlePedal && v.uid === this.activeVehicleUid) {
        rig.throttlePedal.rotation.x = 0.35 + this.activeThrottleVal * 0.28;
      }
      if (rig.brakePedal && v.uid === this.activeVehicleUid) {
        rig.brakePedal.rotation.x = 0.35 + this.activeBrakeVal * 0.26;
      }
      if (rig.rearHitchPivot) {
        rig.rearHitchPivot.rotation.x = (1 - v.rearHitchLift) * 0.24;
      }
      if (rig.frontHitchPivot) {
        rig.frontHitchPivot.rotation.x = -(1 - v.frontHitchLift) * 0.22;
      }
      if (rig.frontPtoMesh) rig.frontPtoMesh.rotation.z = v.ptoSpin;
      if (rig.rearPtoMesh) rig.rearPtoMesh.rotation.z = v.ptoSpin;
      if (rig.rearPtoCouplerMesh) {
        rig.rearPtoCouplerMesh.visible = Boolean(rearImp && rearImp.kind !== 'weight');
        rig.rearPtoCouplerMesh.rotation.z = v.ptoSpin;
      }
      if (rig.rearHoseGroup) {
        rig.rearHoseGroup.visible = Boolean(rearImp);
      }
      if (rig.frontHoseGroup) {
        rig.frontHoseGroup.visible = Boolean(frontImp);
      }

      if (rig.headerPivot) {
        const targetY = v.isWorking ? 0.34 : 0.78;
        const targetTilt = v.isWorking ? 0 : -0.14;
        rig.headerPivot.position.y = THREE.MathUtils.damp(
          rig.headerPivot.position.y,
          targetY,
          11,
          dt,
        );
        rig.headerPivot.rotation.x = THREE.MathUtils.damp(
          rig.headerPivot.rotation.x,
          targetTilt,
          11,
          dt,
        );
      }
      if (rig.reelMesh && curSpin > 0.02) {
        rig.reelMesh.rotation.x += dt * 4.8 * curSpin;
      }
      if (rig.intakeAugerMesh && curSpin > 0.02) {
        rig.intakeAugerMesh.rotation.x += dt * 7.8 * curSpin;
      }
      if (rig.chopperMeshes && curSpin > 0.02) {
        for (const disc of rig.chopperMeshes) {
          disc.rotation.y += dt * 12.5 * curSpin;
        }
      }
      if (rig.grainFillMesh) {
        const ratio = v.capacity > 0 ? v.fillLevel / v.capacity : 0;
        rig.grainFillMesh.visible = ratio > 0.02;
        if (rig.grainFillMesh.visible) {
          rig.grainFillMesh.scale.y = Math.max(0.14, ratio * 1.15);
          rig.grainFillMesh.position.y = 2.54 + ratio * 0.24;
          if (v.fillCrop) {
            (rig.grainFillMesh.material as THREE.MeshStandardMaterial).color.setHex(
              CROPS[v.fillCrop].ripeColorHex,
            );
          }
        }
      }
      if (rig.beaconMesh) {
        const mat = rig.beaconMesh.material as THREE.MeshStandardMaterial;
        mat.emissiveIntensity =
          v.aiActive || (v.kind === 'harvester' && v.isWorking)
            ? 0.9 + Math.sin(performance.now() * 0.012) * 0.7
            : 0.35;
      }
    }

    // Update Attached Rear Implement Kinematics (Jackknife-Clamped Articulated Towing + Terrain Slope)
    const tractorScale = v.kind === 'tractor' ? this.getTractorScale(v) : 1;
    if (rearImp) {
      const hitchX = v.x - Math.sin(v.heading) * (2.05 * tractorScale);
      const hitchZ = v.z - Math.cos(v.heading) * (2.05 * tractorScale);
      const drawbarLen = rearImp.kind === 'tipper' ? 2.55 : 1.75;

      const dx = hitchX - rearImp.x;
      const dz = hitchZ - rearImp.z;
      const targetImpHeading = Math.atan2(dx, dz);
      if (Math.hypot(dx, dz) > 0.22) {
        let hDiff = targetImpHeading - rearImp.heading;
        while (hDiff > Math.PI) hDiff -= Math.PI * 2;
        while (hDiff < -Math.PI) hDiff += Math.PI * 2;
        const speedFactor = THREE.MathUtils.clamp(Math.abs(v.speed) * 0.32 + 0.14, 0.14, 1);
        rearImp.heading += hDiff * speedFactor;
      }

      // Clamp maximum articulation angle (+/- 70 deg) so trailer never jackknifes into tractor cab
      let relAngle = rearImp.heading - v.heading;
      while (relAngle > Math.PI) relAngle -= Math.PI * 2;
      while (relAngle < -Math.PI) relAngle += Math.PI * 2;
      const maxJoint = 1.22;
      if (Math.abs(relAngle) > maxJoint) {
        rearImp.heading = v.heading + Math.sign(relAngle) * maxJoint;
      }

      rearImp.x = hitchX - Math.sin(rearImp.heading) * drawbarLen;
      rearImp.z = hitchZ - Math.cos(rearImp.heading) * drawbarLen;

      const impRig = this.implementRigs.get(rearImp.uid);
      if (impRig) {
        const impSlope = sampleTerrainSlope(rearImp.x, rearImp.z);
        impRig.root.position.set(rearImp.x, impSlope.height, rearImp.z);
        impRig.root.rotation.y = rearImp.heading;
        const impFwdX = Math.sin(rearImp.heading);
        const impFwdZ = Math.cos(rearImp.heading);
        const impRightX = Math.cos(rearImp.heading);
        const impRightZ = -Math.sin(rearImp.heading);
        impRig.root.rotation.x = -(impSlope.slopeX * impFwdX + impSlope.slopeZ * impFwdZ);
        impRig.root.rotation.z = impSlope.slopeX * impRightX + impSlope.slopeZ * impRightZ;

        const targetPivotY = rearImp.isLowered ? -0.16 : 0.14;
        impRig.workPivot.position.y = THREE.MathUtils.damp(
          impRig.workPivot.position.y,
          targetPivotY,
          10,
          dt,
        );
        if (Math.abs(v.speed) > 0.1) {
          for (const part of impRig.rollingParts) {
            part.rotation.x += (v.speed * dt) / 0.4;
          }
        }
        this.updateTipperVisualFill(rearImp, impRig);
      }
    }

    // Update Attached Front Implement Kinematics (Rigid Front 3-Point Mount)
    if (frontImp) {
      const frontDist = (frontImp.kind === 'weight' ? 2.38 : 2.95) * tractorScale;
      frontImp.x = v.x + Math.sin(v.heading) * frontDist;
      frontImp.z = v.z + Math.cos(v.heading) * frontDist;
      frontImp.heading = v.heading;

      const impRig = this.implementRigs.get(frontImp.uid);
      if (impRig) {
        const impSlope = sampleTerrainSlope(frontImp.x, frontImp.z);
        impRig.root.position.set(frontImp.x, impSlope.height, frontImp.z);
        impRig.root.rotation.y = frontImp.heading;
        impRig.root.rotation.x = -(impSlope.slopeX * fwdX + impSlope.slopeZ * fwdZ);
        impRig.root.rotation.z = impSlope.slopeX * rightX + impSlope.slopeZ * rightZ;

        const targetPivotY =
          frontImp.kind === 'weight' ? 0.12 : frontImp.isLowered ? -0.16 : 0.16;
        impRig.workPivot.position.y = THREE.MathUtils.damp(
          impRig.workPivot.position.y,
          targetPivotY,
          10,
          dt,
        );
        if (Math.abs(v.speed) > 0.1) {
          for (const part of impRig.rollingParts) {
            part.rotation.x += (v.speed * dt) / 0.4;
          }
        }
      }
    }

    // Also keep detached tipper grain visual & ground height updated
    for (const imp of this.implements) {
      if (!imp.attachedToVehicleUid && imp.kind === 'tipper') {
        const impRig = this.implementRigs.get(imp.uid);
        if (impRig) {
          impRig.root.position.y = sampleTerrainHeight(imp.x, imp.z);
          this.updateTipperVisualFill(imp, impRig);
        }
      }
    }
  }

  private resolveVehicleCollisions(v: VehicleEntity): void {
    const r =
      v.kind === 'harvester'
        ? v.workWidth >= 13
          ? 3.6
          : v.workWidth >= 9
            ? 2.9
            : 2.2
        : v.kind === 'supercar'
          ? 1.65
          : 1.75 * this.getTractorScale(v);

    // 1. Static Building Colliders (Circle vs AABB)
    for (const box of STATIC_COLLIDERS) {
      const closestX = THREE.MathUtils.clamp(v.x, box.minX, box.maxX);
      const closestZ = THREE.MathUtils.clamp(v.z, box.minZ, box.maxZ);
      const dx = v.x - closestX;
      const dz = v.z - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const overlap = r - dist;
        v.x += (dx / dist) * overlap;
        v.z += (dz / dist) * overlap;
        v.speed *= 0.45;
      }
    }

    // 2. Water Shoreline Buoyancy / Pushback (river, lakes, pond & sea outside solid bridges)
    const onBridge =
      v.z > -1300 &&
      v.z < 1160 &&
      Math.abs(v.x - sampleRiverCenterX(v.z)) < RIVER_HALF_WIDTH + 14 &&
      isInsideRoadCorridor(v.x, v.z, 2.5);
    if (!onBridge) {
      const depth = sampleTerrainHeight(v.x, v.z);
      if (depth < -0.42) {
        // Compute local terrain uphill gradient to push cleanly back onto dry shore
        const eps = 2.0;
        const gx = sampleTerrainHeight(v.x + eps, v.z) - sampleTerrainHeight(v.x - eps, v.z);
        const gz = sampleTerrainHeight(v.x, v.z + eps) - sampleTerrainHeight(v.x, v.z - eps);
        const gLen = Math.hypot(gx, gz) || 1;
        const push = Math.min(2.2, (-0.42 - depth) * 1.15);
        v.x += (gx / gLen) * push;
        v.z += (gz / gLen) * push;
        v.speed *= 0.72;
        if (Math.abs(v.speed) > 1.2) {
          this.emitParticle(
            v.x + (Math.random() - 0.5) * 1.4,
            0.08,
            v.z + (Math.random() - 0.5) * 1.4,
            (Math.random() - 0.5) * 2.2,
            2.2 + Math.random() * 1.8,
            (Math.random() - 0.5) * 2.2,
            0.55,
            2,
          );
        }
      }
    }

    // 3. Vehicle-to-Vehicle Collisions (Player Fleet)
    for (const other of this.vehicles) {
      if (other.uid === v.uid) continue;
      const rSelf =
        v.kind === 'harvester'
          ? v.workWidth >= 13
            ? 3.45
            : v.workWidth >= 9
              ? 2.8
              : 2.1
          : v.kind === 'supercar'
            ? 1.55
            : 1.7 * this.getTractorScale(v);
      const rOther =
        other.kind === 'harvester'
          ? other.workWidth >= 13
            ? 3.45
            : other.workWidth >= 9
              ? 2.8
              : 2.1
          : other.kind === 'supercar'
            ? 1.55
            : 1.7 * this.getTractorScale(other);
      const minDist = rSelf + rOther;
      const dx = v.x - other.x;
      const dz = v.z - other.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.001 && dist < minDist) {
        const push = (minDist - dist) * 0.5;
        v.x += (dx / dist) * push;
        v.z += (dz / dist) * push;
        other.x -= (dx / dist) * push;
        other.z -= (dz / dist) * push;
        v.speed *= 0.5;
      }
    }

    // 4. Collisions with Moving AI City Traffic Vehicles
    const agents = this.worldHandles?.city?.trafficAgents;
    if (agents) {
      for (const car of agents) {
        const minDist = r + 1.55;
        const dx = v.x - car.x;
        const dz = v.z - car.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.001 && dist < minDist) {
          const push = minDist - dist;
          v.x += (dx / dist) * push;
          v.z += (dz / dist) * push;
          v.speed *= 0.38;
        }
      }
    }
  }

  private evaluateTrafficRules(v: VehicleEntity, dt: number): void {
    const surf = querySurfaceAt(v.x, v.z);
    const speedKmh = Math.abs(v.speed) * 3.6;

    // 1. Road Speed Limit Enforcement (on asphalt & dirt roads)
    if ((surf.surface === 'asphalt' || surf.surface === 'dirt') && speedKmh > surf.speedLimitKmh + 3) {
      this.speedViolationTimer += dt;
      if (this.speedViolationTimer >= 2.8 && this.speedFineCooldown <= 0) {
        this.speedViolationTimer = 0;
        this.speedFineCooldown = 12;
        if (this.balance >= 50) {
          this.balance -= 50;
          this.pushToast(
            `Yo'l qoidasi buzildi: tezlik ${surf.speedLimitKmh} km/soat dan oshdi (-$50 jarima)`,
            'warning',
          );
        }
      }
    } else {
      this.speedViolationTimer = Math.max(0, this.speedViolationTimer - dt * 2);
    }

    // 2. Raised Implement Rule on Asphalt Roads
    if (surf.surface === 'asphalt' && v.isWorking && speedKmh > 6) {
      if (this.asphaltRuleCooldown <= 0) {
        this.asphaltRuleCooldown = 9;
        this.pushToast("Asfalt yo'lda agregatni ko'taring (Space)!", 'warning');
      }
    }
  }

  private emitParticle(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    life: number,
    kind: number,
  ): void {
    const idx = this.pCursor;
    this.pCursor = (this.pCursor + 1) % this.particleCount;
    this.pPos[idx * 3] = x;
    this.pPos[idx * 3 + 1] = y;
    this.pPos[idx * 3 + 2] = z;
    this.pVel[idx * 3] = vx;
    this.pVel[idx * 3 + 1] = vy;
    this.pVel[idx * 3 + 2] = vz;
    this.pLife[idx] = life;
    this.pKind[idx] = kind;
  }

  private stepCityLife(dt: number, wType: DisasterType, wInt: number): void {
    const city = this.worldHandles?.city;
    if (!city) return;

    // 1. Dynamic dusk/night/storm illumination factor
    let nightFactor = 0;
    if (this.timeOfDayHours >= 19.0 || this.timeOfDayHours <= 7.0) {
      nightFactor = 1;
    } else if (this.timeOfDayHours > 17.5) {
      nightFactor = (this.timeOfDayHours - 17.5) / 1.5;
    } else if (this.timeOfDayHours < 8.2) {
      nightFactor = (8.2 - this.timeOfDayHours) / 1.2;
    }
    if (wType === 'storm' || wType === 'hail' || wType === 'sandstorm') {
      nightFactor = Math.max(nightFactor, 0.78 * wInt);
    }

    city.glowMats.windowMat.emissiveIntensity = 0.08 + nightFactor * 1.45;
    city.glowMats.lampBulbMat.emissiveIntensity = 0.12 + nightFactor * 2.1;
    city.glowMats.domeAccentMat.emissiveIntensity = 0.06 + nightFactor * 1.25;
    city.glowMats.headlightMat.emissiveIntensity = 0.2 + nightFactor * 2.4;
    for (let i = 0; i < city.glowMats.signMats.length; i++) {
      city.glowMats.signMats[i].emissiveIntensity = 0.12 + nightFactor * 0.95;
    }

    // 2. Animated Park Fountain Spray
    if (city.fountainSpray) {
      const pulse = 0.88 + Math.sin(this.clock.elapsedTime * 6.5) * 0.18;
      city.fountainSpray.scale.set(0.95 + (1 - pulse) * 0.15, pulse, 0.95 + (1 - pulse) * 0.15);
      city.fountainSpray.rotation.y += dt * 1.4;
    }

    // 3. Moving AI City Traffic Agents (right-hand lane keeping & safe yielding)
    const agents = city.trafficAgents;
    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const wpA = a.waypoints[a.segIdx];
      const wpB = a.waypoints[(a.segIdx + 1) % a.waypoints.length];
      const dx = wpB[0] - wpA[0];
      const dz = wpB[1] - wpA[1];
      const segLen = Math.max(0.01, Math.hypot(dx, dz));
      const fwdX = dx / segLen;
      const fwdZ = dz / segLen;

      // Safe forward distance check against player vehicles and other AI traffic
      let blocked = false;
      for (let v = 0; v < this.vehicles.length; v++) {
        const veh = this.vehicles[v];
        const vx = veh.x - a.x;
        const vz = veh.z - a.z;
        const along = vx * fwdX + vz * fwdZ;
        const side = Math.abs(vx * -fwdZ + vz * fwdX);
        if (along > 0.5 && along < 9.5 && side < 3.4) {
          blocked = true;
          break;
        }
      }
      if (!blocked) {
        for (let j = 0; j < agents.length; j++) {
          if (i === j) continue;
          const other = agents[j];
          const ox = other.x - a.x;
          const oz = other.z - a.z;
          const along = ox * fwdX + oz * fwdZ;
          const side = Math.abs(ox * -fwdZ + oz * fwdX);
          if (along > 0.5 && along < 8.0 && side < 2.2) {
            blocked = true;
            break;
          }
        }
      }

      const targetSpeed = blocked ? 0 : a.maxSpeed * (wType === 'storm' || wType === 'sandstorm' ? 0.65 : 1);
      a.speed = THREE.MathUtils.damp(a.speed, targetSpeed, blocked ? 5.5 : 2.6, dt);

      const moveDist = a.speed * dt;
      a.t += moveDist / segLen;
      while (a.t >= 1) {
        a.t -= 1;
        a.segIdx = (a.segIdx + 1) % a.waypoints.length;
      }

      const nA = a.waypoints[a.segIdx];
      const nB = a.waypoints[(a.segIdx + 1) % a.waypoints.length];
      const ndx = nB[0] - nA[0];
      const ndz = nB[1] - nA[1];
      const nLen = Math.max(0.01, Math.hypot(ndx, ndz));
      const rightX = -ndz / nLen;
      const rightZ = ndx / nLen;

      a.x = THREE.MathUtils.lerp(nA[0], nB[0], a.t) + rightX * a.laneOffset;
      a.z = THREE.MathUtils.lerp(nA[1], nB[1], a.t) + rightZ * a.laneOffset;
      const targetHeading = Math.atan2(ndx, ndz);
      let dAng = targetHeading - a.heading;
      while (dAng > Math.PI) dAng -= Math.PI * 2;
      while (dAng < -Math.PI) dAng += Math.PI * 2;
      a.heading += dAng * Math.min(1, dt * 6.5);

      a.mesh.position.set(a.x, 0.06, a.z);
      a.mesh.rotation.y = a.heading;

      const spin = moveDist / 0.36;
      for (let w = 0; w < a.wheels.length; w++) {
        a.wheels[w].rotation.x += spin;
      }
    }
  }

  private stepWeatherParticles(dt: number, type: DisasterType, intensity: number): void {
    const show = (type === 'storm' || type === 'hail' || type === 'sandstorm' || type === 'wind') && intensity > 0.05;
    this.weatherMesh.visible = show;
    if (!show) return;

    const mat = this.weatherMesh.material as THREE.MeshBasicMaterial;
    const active = this.getActiveVehicle();
    const cx = active ? active.x : this.camera.position.x;
    const cz = active ? active.z : this.camera.position.z;

    let fallY = 0;
    let driftX = 0;
    let driftZ = 0;
    let scaleX = 0.06;
    let scaleY = 1.4;
    let rotZ = 0.14;
    if (type === 'storm') {
      mat.color.setHex(0xcbe5ff);
      mat.opacity = 0.56 * intensity;
      fallY = -36;
      driftX = 7.5;
      driftZ = 3.2;
      scaleX = 0.06;
      scaleY = 2.0;
      rotZ = 0.2;
    } else if (type === 'hail') {
      mat.color.setHex(0xf1f5f9);
      mat.opacity = 0.85 * intensity;
      fallY = -30;
      driftX = 9.0;
      driftZ = 3.5;
      scaleX = 0.18;
      scaleY = 0.22;
      rotZ = 0.25;
    } else if (type === 'sandstorm') {
      mat.color.setHex(0xd6a66a);
      mat.opacity = 0.52 * intensity;
      fallY = -3.8;
      driftX = 28;
      driftZ = 8;
      scaleX = 0.22;
      scaleY = 0.12;
      rotZ = 1.35;
    } else {
      // wind debris / leaves
      mat.color.setHex(0x8ba36b);
      mat.opacity = 0.62 * intensity;
      fallY = -2.6;
      driftX = 22;
      driftZ = 6;
      scaleX = 0.18;
      scaleY = 0.08;
      rotZ = 1.1;
    }

    const activeCount = Math.floor(
      this.weatherCount * (type === 'wind' ? 0.35 : type === 'sandstorm' ? 0.85 : 1.0) * Math.min(1, intensity),
    );
    for (let i = 0; i < this.weatherCount; i++) {
      if (i >= activeCount) {
        _partDummy.position.set(0, -60, 0);
        _partDummy.scale.setScalar(0);
        _partDummy.updateMatrix();
        this.weatherMesh.setMatrixAt(i, _partDummy.matrix);
        continue;
      }
      const sp = this.weatherVel[i];
      let ox = this.weatherPos[i * 3] + driftX * sp * dt;
      let oy = this.weatherPos[i * 3 + 1] + fallY * sp * dt;
      let oz = this.weatherPos[i * 3 + 2] + driftZ * sp * dt;

      if (ox > 42) ox -= 84;
      if (ox < -42) ox += 84;
      if (oz > 42) oz -= 84;
      if (oz < -42) oz += 84;
      if (oy < 0) oy += 34;

      this.weatherPos[i * 3] = ox;
      this.weatherPos[i * 3 + 1] = oy;
      this.weatherPos[i * 3 + 2] = oz;

      _partDummy.position.set(cx + ox, oy, cz + oz);
      _partDummy.rotation.set(0, type === 'wind' ? i * 0.4 + this.clock.elapsedTime * 3 : 0, rotZ);
      _partDummy.scale.set(scaleX, scaleY, scaleX);
      _partDummy.updateMatrix();
      this.weatherMesh.setMatrixAt(i, _partDummy.matrix);
    }
    this.weatherMesh.instanceMatrix.needsUpdate = true;
  }

  private stepParticles(dt: number): void {
    this.pEmitTimer += dt;
    if (this.pEmitTimer >= 0.065) {
      this.pEmitTimer = 0;
      for (const v of this.vehicles) {
        const speedAbs = Math.abs(v.speed);
        const surf = querySurfaceAt(v.x, v.z);
        const fwdX = Math.sin(v.heading);
        const fwdZ = Math.cos(v.heading);
        const rightX = Math.cos(v.heading);
        const rightZ = -Math.sin(v.heading);
        const baseH = sampleTerrainHeight(v.x, v.z);

        // 1. Header intake dust + Rear Chopper Straw/Chaff Plume when actively harvesting
        const isMasterpieceHarv = v.kind === 'harvester' && v.workWidth >= 13;
        const isGiantHarv = v.kind === 'harvester' && v.workWidth >= 9;
        if (v.kind === 'harvester' && v.isWorking && speedAbs > 0.35) {
          const cutLoad = this.vehicleCropLoad.get(v.uid) || 0;
          if (cutLoad > 0.05) {
            const hdrFwd = isMasterpieceHarv ? 4.85 : isGiantHarv ? 3.85 : 3.1;
            const rearChop = isMasterpieceHarv ? -4.75 : isGiantHarv ? -3.8 : -3.1;
            // Front cutter bar intake dust
            this.emitParticle(
              v.x + fwdX * hdrFwd + (Math.random() - 0.5) * v.workWidth * 0.75,
              baseH + 0.42,
              v.z + fwdZ * hdrFwd + (Math.random() - 0.5) * v.workWidth * 0.75,
              (Math.random() - 0.5) * 0.7,
              0.85 + Math.random() * 0.65,
              (Math.random() - 0.5) * 0.7,
              0.9,
              0,
            );
            // Twin rear chopper discs throwing golden chopped straw & chaff fan!
            for (const side of [-0.55, 0.55]) {
              this.emitParticle(
                v.x + fwdX * rearChop + rightX * side,
                baseH + (isMasterpieceHarv ? 1.2 : isGiantHarv ? 1.05 : 0.85),
                v.z + fwdZ * rearChop + rightZ * side,
                -fwdX * (2.6 + Math.random() * 1.4) + rightX * side * (1.8 + Math.random()),
                0.75 + Math.random() * 0.5,
                -fwdZ * (2.6 + Math.random() * 1.4) + rightZ * side * (1.8 + Math.random()),
                0.85,
                2,
              );
            }
          }
        }

        // 2. Soil dust behind wheels or lowered cultivator/seeder tines
        const tScale = v.kind === 'tractor' ? this.getTractorScale(v) : 1;
        if (
          speedAbs > 0.5 &&
          (v.isWorking ||
            v.slipRatio > 0.12 ||
            surf.surface === 'dirt' ||
            (surf.surface === 'field' && speedAbs > 2.2))
        ) {
          const rearOffset =
            v.kind === 'harvester'
              ? isMasterpieceHarv
                ? -3.7
                : isGiantHarv
                  ? -3.0
                  : -2.4
              : -2.2 * tScale;
          this.emitParticle(
            v.x + fwdX * rearOffset + (Math.random() - 0.5) * 1.8,
            baseH + 0.25,
            v.z + fwdZ * rearOffset + (Math.random() - 0.5) * 1.8,
            (Math.random() - 0.5) * 0.9,
            0.7 + Math.random() * 0.65,
            (Math.random() - 0.5) * 0.9,
            1.0,
            0,
          );
        }

        // 3. Diesel exhaust smoke (more frequent & darker under load!)
        const isHighLoad = v.uid === this.activeVehicleUid && this.activeEngineLoadPct > 55;
        if (v.rpm > 920 && (speedAbs > 0.7 || v.isWorking || isHighLoad)) {
          const stackSide = isMasterpieceHarv ? 1.15 : isGiantHarv ? 0.78 : 0.55;
          const stackBack = isMasterpieceHarv ? 3.15 : isGiantHarv ? 2.15 : 1.65;
          const tTier = v.tier ?? SHOP_CATALOG.find((c) => c.id === v.catalogId)?.tier ?? 1;
          const stackX =
            v.kind === 'harvester'
              ? v.x + rightX * stackSide - fwdX * stackBack
              : v.x + rightX * 0.78 * tScale + fwdX * 0.24 * tScale;
          const stackY =
            baseH +
            (v.kind === 'harvester'
              ? isMasterpieceHarv
                ? 5.25
                : isGiantHarv
                  ? 4.25
                  : 3.45
              : (2.62 + tTier * 0.04) * tScale);
          const stackZ =
            v.kind === 'harvester'
              ? v.z + rightZ * stackSide - fwdZ * stackBack
              : v.z + rightZ * 0.78 * tScale + fwdZ * 0.24 * tScale;
          this.emitParticle(
            stackX,
            stackY,
            stackZ,
            (Math.random() - 0.5) * 0.35 - fwdX * 0.4,
            1.35 + Math.random() * 0.55,
            (Math.random() - 0.5) * 0.35 - fwdZ * 0.4,
            isHighLoad ? 0.95 : 0.65,
            1,
          );
        }
      }
    }

    let anyUpdated = false;
    for (let i = 0; i < this.particleCount; i++) {
      if (this.pLife[i] <= 0) continue;
      anyUpdated = true;
      const kind = this.pKind[i];
      this.pLife[i] -= dt * (kind === 2 ? 1.55 : 1.25);
      if (this.pLife[i] <= 0) {
        _partDummy.position.set(0, -20, 0);
        _partDummy.scale.setScalar(0);
        _partDummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _partDummy.matrix);
        continue;
      }

      if (kind === 2 || kind === 3) {
        // Gravity pull for straw chaff & falling grain kernels
        this.pVel[i * 3 + 1] -= 3.6 * dt;
      }
      this.pPos[i * 3] += this.pVel[i * 3] * dt;
      this.pPos[i * 3 + 1] += this.pVel[i * 3 + 1] * dt;
      this.pPos[i * 3 + 2] += this.pVel[i * 3 + 2] * dt;

      const life = this.pLife[i];
      const scale =
        kind === 2
          ? 0.48 + (1 - life) * 0.38
          : kind === 3
            ? 0.36 * life
            : (1.35 - life * 0.7) * (kind === 1 ? 0.55 : 1.05);
      _partDummy.position.set(this.pPos[i * 3], this.pPos[i * 3 + 1], this.pPos[i * 3 + 2]);
      _partDummy.scale.setScalar(Math.max(0.05, scale));
      _partDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _partDummy.matrix);

      if (kind === 1) {
        _partColor.setHex(0x3f4752);
      } else if (kind === 2) {
        _partColor.setHex(0xdfc063);
      } else if (kind === 3) {
        _partColor.setHex(0xe8bc4c);
      } else {
        _partColor.setHex(0xb89f76);
      }
      this.particleMesh.setColorAt(i, _partColor);
    }

    if (anyUpdated) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) this.particleMesh.instanceColor.needsUpdate = true;
    }
  }

  private updateTipperVisualFill(imp: ImplementEntity, rig: ImplementRig): void {
    if (!rig.grainFillMesh) return;
    const ratio = imp.capacity > 0 ? imp.fillLevel / imp.capacity : 0;
    rig.grainFillMesh.visible = ratio > 0.01;
    if (rig.grainFillMesh.visible) {
      rig.grainFillMesh.scale.y = Math.max(0.16, ratio * 1.05);
      rig.grainFillMesh.position.y = 0.85 + ratio * 0.38;
      if (imp.fillCrop) {
        (rig.grainFillMesh.material as THREE.MeshStandardMaterial).color.setHex(
          CROPS[imp.fillCrop].ripeColorHex,
        );
      }
    }
  }

  private processFieldWork(v: VehicleEntity): void {
    if (Math.abs(v.speed) < 0.2) return;

    const tasks: Array<{
      mode: 'harvest' | 'cultivate' | 'seed';
      x: number;
      z: number;
      width: number;
      heading: number;
    }> = [];

    if (v.kind === 'harvester' && v.isWorking) {
      // Physical hydraulic header gate: only cuts crops once header has lowered near ground
      const rig = this.vehicleRigs.get(v.uid);
      const headerReady = !rig?.headerPivot || rig.headerPivot.position.y < 0.56;
      if (headerReady && v.fillLevel < v.capacity) {
        const cutFwd = v.workWidth >= 13 ? 4.85 : v.workWidth >= 9 ? 3.85 : 3.1;
        tasks.push({
          mode: 'harvest',
          x: v.x + Math.sin(v.heading) * cutFwd,
          z: v.z + Math.cos(v.heading) * cutFwd,
          width: v.workWidth,
          heading: v.heading,
        });
      }
    } else if (v.kind === 'tractor') {
      // Front implement executes first (e.g. front cultivator before rear seeder!)
      for (const uid of [v.frontImplementUid, v.attachedImplementUid]) {
        if (!uid) continue;
        const imp = this.implements.find((i) => i.uid === uid);
        if (imp && imp.isLowered && (imp.kind === 'cultivator' || imp.kind === 'seeder')) {
          const offsetSign = uid === v.frontImplementUid ? 0.35 : -0.35;
          tasks.push({
            mode: imp.kind === 'cultivator' ? 'cultivate' : 'seed',
            x: imp.x + Math.sin(imp.heading) * offsetSign,
            z: imp.z + Math.cos(imp.heading) * offsetSign,
            width: imp.workWidth,
            heading: imp.heading,
          });
        }
      }
    }

    if (tasks.length === 0) return;

    for (const task of tasks) {
      this.applyFieldWorkTask(v, task.mode, task.x, task.z, task.width, task.heading);
    }
  }

  private applyFieldWorkTask(
    v: VehicleEntity,
    workMode: 'harvest' | 'cultivate' | 'seed',
    workX: number,
    workZ: number,
    workWidth: number,
    heading: number,
  ): void {
    const halfW = workWidth * 0.5;
    const fwdX = Math.sin(heading);
    const fwdZ = Math.cos(heading);
    const rightX = Math.cos(heading);
    const rightZ = -Math.sin(heading);

    this.fields.forEach((field) => {
      if (!field.owned) return;
      const { centerX, centerZ, width, depth, cols, rows } = field.config;
      if (
        Math.abs(workX - centerX) > width / 2 + halfW + 1.2 ||
        Math.abs(workZ - centerZ) > depth / 2 + halfW + 1.2
      ) {
        return;
      }

      const cellW = width / cols;
      const cellD = depth / rows;
      const fieldLeft = centerX - width / 2;
      const fieldTop = centerZ - depth / 2;
      const startX = fieldLeft + cellW / 2;
      const startZ = fieldTop + cellD / 2;

      const reach = halfW + 1.25;
      const cMin = Math.max(0, Math.floor((workX - reach - fieldLeft) / cellW));
      const cMax = Math.min(cols - 1, Math.ceil((workX + reach - fieldLeft) / cellW));
      const rMin = Math.max(0, Math.floor((workZ - reach - fieldTop) / cellD));
      const rMax = Math.min(rows - 1, Math.ceil((workZ + reach - fieldTop) / cellD));

      let touched = false;
      for (let r = rMin; r <= rMax; r++) {
        const cz = startZ + r * cellD;
        for (let c = cMin; c <= cMax; c++) {
          const cx = startX + c * cellW;
          const dx = cx - workX;
          const dz = cz - workZ;
          const localFwd = dx * fwdX + dz * fwdZ;
          const localRight = dx * rightX + dz * rightZ;
          if (Math.abs(localRight) > halfW + cellW * 0.18 || Math.abs(localFwd) > 0.95) {
            continue;
          }

          const cell = field.cells[r * cols + c];
          if (workMode === 'cultivate') {
            if (cell.soil !== 'cultivated') {
              cell.soil = 'cultivated';
              cell.crop = null;
              cell.growth = 0;
              touched = true;
            }
          } else if (workMode === 'seed') {
            if (cell.soil === 'cultivated') {
              const def = CROPS[this.selectedSeed];
              if (this.balance >= def.seedCostPerCell) {
                this.balance -= def.seedCostPerCell;
                cell.soil = 'seeded';
                cell.crop = this.selectedSeed;
                cell.growth = 0.05;
                touched = true;
              }
            } else if (cell.soil === 'harvested' && this.seederHintCooldown <= 0) {
              this.seederHintCooldown = 8;
              this.pushToast("Avval kultivator bilan yerni shudgorlang!", 'warning');
            }
          } else if (workMode === 'harvest') {
            if (cell.soil === 'seeded' && cell.crop && cell.growth >= 0.98) {
              if (v.fillCrop && v.fillCrop !== cell.crop && v.fillLevel > 0) continue;
              const def = CROPS[cell.crop];
              const room = v.capacity - v.fillLevel;
              if (room <= 0) continue;
              v.fillCrop = cell.crop;
              v.fillLevel = Math.min(v.capacity, v.fillLevel + def.yieldLitersPerCell);
              cell.soil = 'harvested';
              cell.crop = null;
              cell.growth = 0;
              touched = true;
              const curLoad = this.vehicleCropLoad.get(v.uid) || 0;
              this.vehicleCropLoad.set(v.uid, Math.min(1, curLoad + 0.35));
            }
          }
        }
      }

      if (touched) {
        field.dirtyTexture = true;
        field.dirtyCrops = true;
      }
    });
  }

  private processHarvesterUnloading(dt: number): void {
    let anyUnloading = false;

    for (const h of this.vehicles) {
      if (h.kind !== 'harvester') continue;
      const rig = this.vehicleRigs.get(h.uid);
      if (!rig || !rig.augerPivot) continue;

      const isMasterpiece = h.workWidth >= 13;
      const isGiant = h.workWidth >= 9;
      let targetTipper: ImplementEntity | null = null;
      if (h.fillLevel > 0 && h.fillCrop) {
        const augerReach = isMasterpiece ? 7.4 : isGiant ? 5.2 : 3.8;
        const augerX = h.x - Math.cos(h.heading) * augerReach;
        const augerZ = h.z + Math.sin(h.heading) * augerReach;

        for (const imp of this.implements) {
          if (imp.kind !== 'tipper') continue;
          if (imp.fillCrop && imp.fillCrop !== h.fillCrop && imp.fillLevel > 0) continue;
          if (imp.fillLevel >= imp.capacity) continue;
          if (Math.hypot(imp.x - augerX, imp.z - augerZ) < (isMasterpiece ? 7.8 : isGiant ? 6.4 : 5.6)) {
            targetTipper = imp;
            break;
          }
        }
      }

      const targetAugerAngle = targetTipper ? Math.PI / 2 : 0;
      rig.augerPivot.rotation.y = THREE.MathUtils.damp(
        rig.augerPivot.rotation.y,
        targetAugerAngle,
        7,
        dt,
      );

      // Pour grain only once unloading auger turret has swung out into position
      if (targetTipper && h.fillCrop && Math.abs(rig.augerPivot.rotation.y) > 1.12) {
        const transfer = Math.min(h.fillLevel, targetTipper.capacity - targetTipper.fillLevel, 720 * dt);
        if (transfer > 0) {
          h.fillLevel -= transfer;
          targetTipper.fillCrop = h.fillCrop;
          targetTipper.fillLevel += transfer;
          if (h.fillLevel <= 0.1) {
            h.fillLevel = 0;
            h.fillCrop = null;
          }

          anyUnloading = true;
          const spoutReach = isMasterpiece ? 7.15 : isGiant ? 4.85 : 3.45;
          const spoutX = h.x - Math.cos(h.heading) * spoutReach;
          const spoutZ = h.z + Math.sin(h.heading) * spoutReach;
          const spoutH = sampleTerrainHeight(spoutX, spoutZ);
          const pulse = 0.9 + Math.sin(this.clock.elapsedTime * 22) * 0.14;
          this.unloadStreamMesh.visible = true;
          this.unloadStreamMesh.position.set(
            spoutX,
            spoutH + (isMasterpiece ? 2.85 : isGiant ? 2.3 : 1.85),
            spoutZ,
          );
          this.unloadStreamMesh.scale.set(pulse, 1, pulse);
          (this.unloadStreamMesh.material as THREE.MeshStandardMaterial).color.setHex(
            CROPS[targetTipper.fillCrop!].ripeColorHex,
          );

          if (Math.random() < 0.45) {
            this.emitParticle(
              targetTipper.x + (Math.random() - 0.5) * 0.8,
              sampleTerrainHeight(targetTipper.x, targetTipper.z) + 1.45,
              targetTipper.z + (Math.random() - 0.5) * 1.2,
              (Math.random() - 0.5) * 1.1,
              0.8 + Math.random() * 0.6,
              (Math.random() - 0.5) * 1.1,
              0.42,
              3,
            );
          }
        }
      }
    }

    if (!anyUnloading) {
      this.unloadStreamMesh.visible = false;
    }
  }

  private updateCamera(dt: number): void {
    const active = this.getActiveVehicle();
    if (!active) return;

    const vehGroundY = this.sampleDriveHeight(active.x, active.z);

    if (this.cameraMode === 'chase') {
      const tCam = active.kind === 'tractor' ? 0.7 + 0.3 * this.getTractorScale(active) : 1;
      const dist =
        active.kind === 'harvester'
          ? active.workWidth >= 13
            ? 25.0
            : active.workWidth >= 9
              ? 19.2
              : 14.5
          : active.kind === 'supercar'
            ? 9.4
            : 11.8 * tCam;
      const height =
        (active.kind === 'harvester'
          ? active.workWidth >= 13
            ? 12.6
            : active.workWidth >= 9
              ? 9.6
              : 7.6
          : active.kind === 'supercar'
            ? 3.6
            : 6.2 * tCam) + vehGroundY;
      _camGoalPos.set(
        active.x - Math.sin(active.heading) * dist,
        height,
        active.z - Math.cos(active.heading) * dist,
      );
      _camGoalLook.set(
        active.x + Math.sin(active.heading) * 4.5,
        vehGroundY + (active.kind === 'supercar' ? 0.85 : 1.5),
        active.z + Math.cos(active.heading) * 4.5,
      );

      const dampFactor = 1 - Math.exp((active.kind === 'supercar' ? -8.5 : -5.5) * dt);
      this.camera.position.lerp(_camGoalPos, dampFactor);
      _v3A.copy(this.controls.target).lerp(_camGoalLook, dampFactor);
      this.controls.target.copy(_v3A);
      this.camera.lookAt(this.controls.target);
    } else if (this.cameraMode === 'cockpit') {
      const rig = this.vehicleRigs.get(active.uid);
      if (rig?.cockpitCamAnchor) {
        rig.cockpitCamAnchor.getWorldPosition(_camGoalPos);
      } else {
        _camGoalPos.set(
          active.x + Math.sin(active.heading) * 1.65,
          vehGroundY + (active.kind === 'supercar' ? 1.06 : 2.82),
          active.z + Math.cos(active.heading) * 1.65,
        );
      }
      const lookHeading = active.heading + active.steerAngle * 0.2;
      const lookDrop = (active.kind === 'harvester' ? 1.82 : active.kind === 'supercar' ? 0.45 : 1.55) - active.pitch * 4.5;
      _camGoalLook.set(
        _camGoalPos.x + Math.sin(lookHeading) * 12,
        _camGoalPos.y - lookDrop,
        _camGoalPos.z + Math.cos(lookHeading) * 12,
      );

      this.camera.position.copy(_camGoalPos);
      this.controls.target.copy(_camGoalLook);
      this.camera.lookAt(_camGoalLook);
    } else {
      if (this.activeTransitioning) {
        _v3B.set(active.x, vehGroundY + 1.5, active.z);
        const k = 1 - Math.exp(-6 * dt);
        this.controls.target.lerp(_v3B, k);
        if (this.controls.target.distanceTo(_v3B) < 0.15) {
          this.activeTransitioning = false;
        }
      }
      this.controls.update();
    }
  }

  private snapChaseCamera(): void {
    const active = this.getActiveVehicle();
    if (!active) return;
    const vehGroundY = this.sampleDriveHeight(active.x, active.z);
    const tCam = active.kind === 'tractor' ? 0.7 + 0.3 * this.getTractorScale(active) : 1;
    const dist =
      active.kind === 'harvester'
        ? active.workWidth >= 13
          ? 25.0
          : active.workWidth >= 9
            ? 19.2
            : 14.5
        : active.kind === 'supercar'
          ? 9.4
          : 11.8 * tCam;
    const height =
      (active.kind === 'harvester'
        ? active.workWidth >= 13
          ? 12.6
          : active.workWidth >= 9
            ? 9.6
            : 7.6
        : active.kind === 'supercar'
          ? 3.6
          : 6.2 * tCam) + vehGroundY;
    this.camera.position.set(
      active.x - Math.sin(active.heading) * dist,
      height,
      active.z - Math.cos(active.heading) * dist,
    );
    this.controls.target.set(
      active.x + Math.sin(active.heading) * 4.5,
      vehGroundY + (active.kind === 'supercar' ? 0.85 : 1.5),
      active.z + Math.cos(active.heading) * 4.5,
    );
    this.camera.lookAt(this.controls.target);
  }

  // --- Helpers & Persistence ---

  private getTractorScale(v: VehicleEntity): number {
    if (v.kind !== 'tractor') return 1;
    const tier = v.tier ?? SHOP_CATALOG.find((c) => c.id === v.catalogId)?.tier ?? 1;
    return getTractorTierScale(tier);
  }

  private getActiveVehicle(): VehicleEntity | undefined {
    return this.vehicles.find((v) => v.uid === this.activeVehicleUid) || this.vehicles[0];
  }

  private findNearestFreeImplementWithSide(
    v: VehicleEntity,
  ): { imp: ImplementEntity; side: HitchSide } | null {
    const tScale = this.getTractorScale(v);
    const frontX = v.x + Math.sin(v.heading) * (2.15 * tScale);
    const frontZ = v.z + Math.cos(v.heading) * (2.15 * tScale);
    const rearX = v.x - Math.sin(v.heading) * (2.15 * tScale);
    const rearZ = v.z - Math.cos(v.heading) * (2.15 * tScale);

    let best: { imp: ImplementEntity; side: HitchSide } | null = null;
    let bestD = 7.4 + (tScale - 1) * 3.0;
    for (const imp of this.implements) {
      if (imp.attachedToVehicleUid) continue;
      const side: HitchSide = imp.mountSide === 'front' ? 'front' : 'rear';
      if (side === 'front' && v.frontImplementUid) continue;
      if (side === 'rear' && v.attachedImplementUid) continue;

      const anchorX = side === 'front' ? frontX : rearX;
      const anchorZ = side === 'front' ? frontZ : rearZ;
      const d = Math.hypot(imp.x - anchorX, imp.z - anchorZ);
      if (d < bestD) {
        bestD = d;
        best = { imp, side };
      }
    }
    return best;
  }

  private findBestOwnedFieldForMode(
    x: number,
    z: number,
    mode: 'harvest' | 'cultivate' | 'seed',
  ): FieldRuntime | null {
    let bestMatching: FieldRuntime | null = null;
    let bestMatchDist = 1600;
    let bestAny: FieldRuntime | null = null;
    let bestAnyDist = 1600;

    this.fields.forEach((f) => {
      if (!f.owned) return;
      const d = Math.hypot(f.config.centerX - x, f.config.centerZ - z);
      if (d < bestAnyDist) {
        bestAnyDist = d;
        bestAny = f;
      }
      const hasWork = f.cells.some(
        (c) =>
          (mode === 'harvest' && c.soil === 'seeded' && c.growth >= 0.98) ||
          (mode === 'cultivate' && c.soil === 'harvested') ||
          (mode === 'seed' && c.soil === 'cultivated'),
      );
      if (hasWork && d < bestMatchDist) {
        bestMatchDist = d;
        bestMatching = f;
      }
    });

    return bestMatching || bestAny;
  }

  private findSellPointAt(x: number, z: number) {
    return SELL_POINTS.find((sp) => Math.hypot(sp.x - x, sp.z - z) <= sp.triggerRadius) || null;
  }

  private isNearSilo(x: number, z: number): boolean {
    return Math.hypot(FARM_SILO_POS.x - x, FARM_SILO_POS.z + 4.5 - z) <= FARM_SILO_POS.radius;
  }

  private isNearFuelStation(x: number, z: number): boolean {
    return (
      Math.hypot(FUEL_STATION_POS.x + 2.5 - x, FUEL_STATION_POS.z - z) <=
      FUEL_STATION_POS.radius
    );
  }

  private pushToast(text: string, tone: ToastMessage['tone']): void {
    this.callbacks.onToast({
      id: ++this.toastCounter,
      text,
      tone,
    });
  }

  private emitHudSnapshot(): void {
    const active = this.getActiveVehicle();
    const attachedImp =
      active?.attachedImplementUid
        ? this.implements.find((i) => i.uid === active.attachedImplementUid) || null
        : null;
    const frontImp =
      active?.frontImplementUid
        ? this.implements.find((i) => i.uid === active.frontImplementUid) || null
        : null;
    const nearbyMatch =
      active && active.kind === 'tractor'
        ? this.findNearestFreeImplementWithSide(active)
        : null;

    const tipperCheckX = attachedImp ? attachedImp.x : active?.x ?? 0;
    const tipperCheckZ = attachedImp ? attachedImp.z : active?.z ?? 0;
    const sellPoint =
      attachedImp?.kind === 'tipper'
        ? this.findSellPointAt(tipperCheckX, tipperCheckZ) ||
          (active ? this.findSellPointAt(active.x, active.z) : null)
        : null;
    const nearSilo =
      attachedImp?.kind === 'tipper' &&
      (this.isNearSilo(tipperCheckX, tipperCheckZ) ||
        (active ? this.isNearSilo(active.x, active.z) : false));
    const nearFuel = active ? this.isNearFuelStation(active.x, active.z) : false;
    const nearCowFarm = Boolean(
      active &&
        Math.hypot(LIVESTOCK_COW_POS.x - active.x, LIVESTOCK_COW_POS.z - active.z) <=
          LIVESTOCK_COW_POS.radius,
    );
    const nearHorseFarm = Boolean(
      active &&
        Math.hypot(LIVESTOCK_HORSE_POS.x - active.x, LIVESTOCK_HORSE_POS.z - active.z) <=
          LIVESTOCK_HORSE_POS.radius,
    );

    const surf = active
      ? querySurfaceAt(active.x, active.z)
      : { surface: 'asphalt' as const, speedLimitKmh: 50, rollingResistance: 0.015, grip: 1 };
    const speedKmh = Math.round(Math.abs(active?.speed || 0) * 3.6);
    const speedViolation =
      (surf.surface === 'asphalt' || surf.surface === 'dirt') &&
      speedKmh > surf.speedLimitKmh + 2;
    const gearLabel = this.computeGearLabel(active?.speed || 0, speedKmh);

    const ownedCatalogCounts: Record<string, number> = {
      livestock_cow: this.livestock.cowsCount,
      livestock_horse: this.livestock.horsesCount,
    };
    for (const v of this.vehicles) {
      ownedCatalogCounts[v.catalogId] = (ownedCatalogCounts[v.catalogId] || 0) + 1;
    }
    for (const imp of this.implements) {
      ownedCatalogCounts[imp.catalogId] = (ownedCatalogCounts[imp.catalogId] || 0) + 1;
    }

    const fieldsSummary = FIELD_CONFIGS.map((cfg) => {
      const f = this.fields.get(cfg.id)!;
      let ready = 0;
      let cult = 0;
      let seeded = 0;
      const counts: Partial<Record<CropType, number>> = {};
      for (const c of f.cells) {
        if (c.soil === 'cultivated') cult++;
        if (c.soil === 'seeded') {
          seeded++;
          if (c.growth >= 0.98) ready++;
          if (c.crop) counts[c.crop] = (counts[c.crop] || 0) + 1;
        }
      }
      let dominantCrop: CropType | null = null;
      let maxCount = 0;
      (Object.keys(counts) as CropType[]).forEach((k) => {
        if ((counts[k] || 0) > maxCount) {
          maxCount = counts[k] || 0;
          dominantCrop = k;
        }
      });
      const total = f.cells.length || 1;
      return {
        id: cfg.id,
        nameUz: cfg.nameUz,
        owned: f.owned,
        price: cfg.price,
        centerX: cfg.centerX,
        centerZ: cfg.centerZ,
        width: cfg.width,
        depth: cfg.depth,
        dominantCrop,
        readyRatio: ready / total,
        cultivatedRatio: cult / total,
        seededRatio: seeded / total,
      };
    });

    this.callbacks.onHudUpdate({
      balance: Math.round(this.balance),
      dayNumber: this.dayNumber,
      timeOfDayHours: this.timeOfDayHours,
      timeScale: this.timeScale,
      cameraMode: this.cameraMode,
      activeVehicleUid: active?.uid || '',
      activeVehicleName: active?.nameUz || '',
      activeVehicleKind: active?.kind || 'tractor',
      speedKmh,
      fuelPct: Math.round(active?.fuel ?? 100),
      surface: surf.surface,
      speedLimitKmh: surf.speedLimitKmh,
      speedViolation,
      engineLoadPct: this.activeEngineLoadPct,
      gearLabel,
      rpm: Math.round(active?.rpm ?? 850),
      fourWheelDrive: active?.fourWheelDrive ?? true,
      diffLock: active?.diffLock ?? false,
      wheelSlipPct: Math.round((active?.slipRatio ?? 0) * 100),
      isWorking: active?.isWorking || false,
      aiActive: active?.aiActive || false,
      vehicleFillLevel: Math.round(active?.fillLevel || 0),
      vehicleCapacity: active?.capacity || 0,
      vehicleFillCrop: active?.fillCrop || null,
      attachedImplementName: attachedImp?.nameUz || null,
      attachedImplementKind: attachedImp?.kind || null,
      frontImplementName: frontImp?.nameUz || null,
      frontImplementKind: frontImp?.kind || null,
      attachedFillLevel: Math.round(attachedImp?.fillLevel || 0),
      attachedCapacity: attachedImp?.capacity || 0,
      attachedFillCrop: attachedImp?.fillCrop || null,
      selectedSeed: this.selectedSeed,
      nearbyImplementName: nearbyMatch?.imp.nameUz || null,
      nearbyHitchSide: nearbyMatch?.side || null,
      nearbyZoneLabel: sellPoint
        ? sellPoint.nameUz
        : nearSilo
          ? 'Ferma silosi'
          : nearFuel
            ? "Yoqilg'i shoxobchasi"
            : nearCowFarm
              ? 'Sut Fermasi (Sigirlar)'
              : nearHorseFarm
                ? 'Otxona (Otlar)'
                : null,
      canSellNow: Boolean(sellPoint && attachedImp && attachedImp.fillLevel > 0),
      canLoadFromSilo: Boolean(nearSilo && attachedImp?.kind === 'tipper'),
      canDumpToSilo: Boolean(nearSilo && attachedImp && attachedImp.fillLevel > 0),
      canRefuel: Boolean(nearFuel && active && active.fuel < 99),
      nearCowFarm,
      nearHorseFarm,
      livestock: {
        ...this.livestock,
        cowFeedPct: Math.round(this.livestock.cowFeedPct),
        milkLiters: Math.floor(this.livestock.milkLiters),
        horseFeedPct: Math.round(this.livestock.horseFeedPct),
        horseTrainingIncome: Math.floor(this.livestock.horseTrainingIncome),
      },
      siloInventory: { ...this.siloInventory },
      vehicles: this.vehicles.map((v) => ({
        uid: v.uid,
        nameUz: v.nameUz,
        kind: v.kind,
        aiActive: v.aiActive,
        x: v.x,
        z: v.z,
      })),
      fields: fieldsSummary,
      marketPrices: this.marketPrices.map((m) => ({ ...m })),
      ownedCatalogCounts,
      muted: this.audio.isMuted(),
      disaster: {
        ...this.disaster,
        remainingSec: Math.max(0, Math.round(this.disaster.remainingSec)),
      },
      roadDefect: this.currentRoadDefect,
    });
  }

  private stepLivestock(dt: number): void {
    const simScale = Math.max(1, this.timeScale) * 0.25;
    if (this.livestock.cowFeedPct > 0) {
      this.livestock.cowFeedPct = Math.max(0, this.livestock.cowFeedPct - 0.14 * dt * simScale);
    }
    if (this.livestock.horseFeedPct > 0) {
      this.livestock.horseFeedPct = Math.max(0, this.livestock.horseFeedPct - 0.12 * dt * simScale);
    }
    if (this.livestock.cowFeedPct > 5) {
      this.livestock.milkLiters = Math.min(
        this.livestock.maxCows * 350,
        this.livestock.milkLiters + this.livestock.cowsCount * 1.15 * dt * simScale,
      );
    }
    if (this.livestock.horseFeedPct > 5) {
      this.livestock.horseTrainingIncome = Math.min(
        50000,
        this.livestock.horseTrainingIncome + this.livestock.horsesCount * 2.4 * dt * simScale,
      );
    }

    const stepHerd = (
      herd: typeof this.cowRigs,
      bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
      maxSpeed: number,
      gaitFreq: number,
    ) => {
      for (const a of herd) {
        a.wanderTimer -= dt;
        if (a.wanderTimer <= 0) {
          a.wanderTimer = 3.0 + Math.random() * 5.0;
          a.grazing = Math.random() < 0.42;
          a.speed = a.grazing ? 0 : maxSpeed * (0.55 + Math.random() * 0.45);
          a.heading += (Math.random() - 0.5) * 1.8;
        }

        if (!a.grazing && a.speed > 0.05) {
          const nx = a.x + Math.sin(a.heading) * a.speed * dt;
          const nz = a.z + Math.cos(a.heading) * a.speed * dt;
          if (
            nx < bounds.minX + 1.8 ||
            nx > bounds.maxX - 1.8 ||
            nz < bounds.minZ + 2.2 ||
            nz > bounds.maxZ - 1.8
          ) {
            // Turn gently back toward center of paddock
            const cx = (bounds.minX + bounds.maxX) * 0.5;
            const cz = (bounds.minZ + bounds.maxZ) * 0.5;
            a.heading = Math.atan2(cx - a.x, cz - a.z) + (Math.random() - 0.5) * 0.5;
          } else {
            a.x = nx;
            a.z = nz;
          }
          a.phase += dt * gaitFreq * (a.speed / maxSpeed);
        } else {
          a.phase += dt * 1.6;
        }

        const gy = sampleTerrainHeight(a.x, a.z);
        a.rig.root.position.set(a.x, gy, a.z);
        a.rig.root.rotation.y = a.heading;

        // Articulated limb swing, grazing head dip, and tail swish
        const legSwing = !a.grazing && a.speed > 0.05 ? Math.sin(a.phase) * 0.42 : 0;
        if (a.rig.legPivots.length === 4) {
          a.rig.legPivots[0].rotation.x = legSwing;
          a.rig.legPivots[1].rotation.x = -legSwing;
          a.rig.legPivots[2].rotation.x = -legSwing * 0.9;
          a.rig.legPivots[3].rotation.x = legSwing * 0.9;
        }
        a.rig.bodyPivot.rotation.x = a.grazing ? 0.08 : Math.sin(a.phase * 2) * 0.025;
        a.rig.headPivot.rotation.x = a.grazing
          ? 0.58 + Math.sin(a.phase * 1.7) * 0.08
          : Math.sin(a.phase) * 0.06;
        a.rig.tailPivot.rotation.z = Math.sin(this.clock.elapsedTime * 2.8 + a.phase) * 0.22;
      }
    };

    stepHerd(this.cowRigs, LIVESTOCK_ZONES.cowPasture, 0.72, 4.4);
    stepHerd(this.horseRigs, LIVESTOCK_ZONES.horsePaddock, 2.25, 6.8);
  }

  private saveToLocalStorage(): void {
    try {
      const fieldsRecord = {} as GameSaveData['fields'];
      this.fields.forEach((f, id) => {
        fieldsRecord[id] = {
          owned: f.owned,
          cells: f.cells,
        };
      });
      const payload: GameSaveData = {
        version: 1,
        balance: this.balance,
        dayNumber: this.dayNumber,
        timeOfDayHours: this.timeOfDayHours,
        selectedSeed: this.selectedSeed,
        siloInventory: this.siloInventory,
        fields: fieldsRecord,
        vehicles: this.vehicles,
        implements: this.implements,
        activeVehicleUid: this.activeVehicleUid,
        livestock: this.livestock,
      };
      localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore storage quota errors
    }
  }

  private loadSaveData(): GameSaveData | null {
    try {
      const raw = localStorage.getItem(SAVE_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as GameSaveData;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.vehicles) && parsed.vehicles.length > 0) {
        return parsed;
      }
      return null;
    } catch {
      return null;
    }
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver?.disconnect();
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerUnlock);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);

    this.saveToLocalStorage();
    this.audio.dispose();
    this.controls.dispose();
    this.worldHandles?.dispose();
    this.fieldVisuals.forEach((v) => {
      this.scene.remove(v.soilMesh, v.stalkMesh);
      v.dispose();
    });
    this.fieldVisuals.clear();
    this.sharedFieldAssets.dispose();
    this.vehicleRigs.forEach((r) => {
      this.scene.remove(r.root);
      disposeObject3D(r.root, this.sharedEngineTextures);
    });
    this.vehicleRigs.clear();
    this.implementRigs.forEach((r) => {
      this.scene.remove(r.root);
      disposeObject3D(r.root, this.sharedEngineTextures);
    });
    this.implementRigs.clear();
    for (const c of this.cowRigs) {
      this.scene.remove(c.rig.root);
      disposeObject3D(c.rig.root, this.sharedEngineTextures);
    }
    this.cowRigs.length = 0;
    for (const h of this.horseRigs) {
      this.scene.remove(h.rig.root);
      disposeObject3D(h.rig.root, this.sharedEngineTextures);
    }
    this.horseRigs.length = 0;
    this.contactShadowTex.dispose();
    this.tireTreadTex.dispose();
    this.hazardTex.dispose();
    this.grilleTex.dispose();
    this.chevronTex.dispose();
    this.grainTex.dispose();
    this.extraTextures.forEach((t) => t.dispose());
    this.extraTextures.length = 0;
    this.dashboardCanvas.dispose();
    this.skyMesh.geometry.dispose();
    (this.skyMesh.material as THREE.Material).dispose();
    this.cloudMesh.geometry.dispose();
    (this.cloudMesh.material as THREE.Material).dispose();
    this.birdMesh.geometry.dispose();
    (this.birdMesh.material as THREE.Material).dispose();
    this.windBreezeMesh.geometry.dispose();
    (this.windBreezeMesh.material as THREE.Material).dispose();
    this.unloadStreamMesh.geometry.dispose();
    (this.unloadStreamMesh.material as THREE.Material).dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.weatherMesh.geometry.dispose();
    (this.weatherMesh.material as THREE.Material).dispose();
    if (this.scene.environment instanceof THREE.Texture) {
      this.scene.environment.dispose();
      this.scene.environment = null;
    }

    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}

function _cPartColorHelper(hex: number): THREE.Color {
  return _partColor.setHex(hex);
}
