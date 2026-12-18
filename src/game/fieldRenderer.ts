import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCropFoliageTexture, FieldSoilTexture } from './textures';
import { FieldRuntime } from '../types/game';

const _dummy = new THREE.Object3D();
const _color = new THREE.Color();
const _youngGreen = new THREE.Color(0x63a64b);
const _midOlive = new THREE.Color(0xcfd46a);
const _ripeNeutral = new THREE.Color(0xfff5db);

function buildBotanicalCardGeometry(width: number, height: number, tilt = 0.16): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 3; i++) {
    const p = new THREE.PlaneGeometry(width, height);
    p.translate(0, height * 0.48, 0);
    p.rotateX(tilt);
    p.rotateY((i / 3) * Math.PI);
    parts.push(p);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  return merged || new THREE.PlaneGeometry(width, height);
}

export class SharedFieldAssets {
  public readonly windUniform = { value: 0 };
  public readonly headlandMat: THREE.MeshStandardMaterial;
  public readonly grainCardGeo: THREE.BufferGeometry;
  public readonly cornCardGeo: THREE.BufferGeometry;
  public readonly rootCardGeo: THREE.BufferGeometry;
  public readonly stubbleCardGeo: THREE.BufferGeometry;

  public readonly wheatMat: THREE.MeshStandardMaterial;
  public readonly canolaMat: THREE.MeshStandardMaterial;
  public readonly cornMat: THREE.MeshStandardMaterial;
  public readonly rootMat: THREE.MeshStandardMaterial;
  public readonly stubbleMat: THREE.MeshStandardMaterial;

  private readonly textures: THREE.Texture[];

  constructor(maxAniso: number) {
    this.headlandMat = new THREE.MeshStandardMaterial({
      color: 0x62573c,
      roughness: 0.96,
      metalness: 0.01,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.grainCardGeo = buildBotanicalCardGeometry(1.02, 1.12, 0.16);
    this.cornCardGeo = buildBotanicalCardGeometry(1.05, 1.62, 0.1);
    this.rootCardGeo = buildBotanicalCardGeometry(0.94, 0.68, 0.2);
    this.stubbleCardGeo = buildBotanicalCardGeometry(0.86, 0.26, 0.12);

    const wheatTex = createCropFoliageTexture('wheat', maxAniso);
    const canolaTex = createCropFoliageTexture('canola', maxAniso);
    const cornTex = createCropFoliageTexture('corn', maxAniso);
    const rootTex = createCropFoliageTexture('root', maxAniso);
    const stubbleTex = createCropFoliageTexture('stubble', maxAniso);
    this.textures = [wheatTex, canolaTex, cornTex, rootTex, stubbleTex];

    this.wheatMat = this.makeFoliageMaterial(wheatTex, true);
    this.canolaMat = this.makeFoliageMaterial(canolaTex, true);
    this.cornMat = this.makeFoliageMaterial(cornTex, true);
    this.rootMat = this.makeFoliageMaterial(rootTex, true);
    this.stubbleMat = this.makeFoliageMaterial(stubbleTex, false);
  }

  private makeFoliageMaterial(
    mapTex: THREE.Texture,
    windSway: boolean,
  ): THREE.MeshStandardMaterial {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: mapTex,
      alphaTest: 0.36,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.02,
    });
    if (windSway) {
      const windUniform = this.windUniform;
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uWindTime = windUniform;
        shader.vertexShader = 'uniform float uWindTime;\n' + shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          float swayH = max(0.0, position.y - 0.05);
          float phase = 0.0;
          #ifdef USE_INSTANCING
            phase = instanceMatrix[3][0] * 0.42 + instanceMatrix[3][2] * 0.34;
          #else
            phase = position.x * 0.42 + position.z * 0.34;
          #endif
          float gust = sin(uWindTime * 2.1 + phase) * 0.58 + cos(uWindTime * 3.4 + phase * 1.7) * 0.24;
          transformed.x += gust * swayH * 0.11;
          transformed.z += cos(uWindTime * 1.6 + phase) * swayH * 0.07;
          `,
        );
      };
    }
    return mat;
  }

  public dispose(): void {
    this.headlandMat.dispose();
    this.grainCardGeo.dispose();
    this.cornCardGeo.dispose();
    this.rootCardGeo.dispose();
    this.stubbleCardGeo.dispose();
    this.wheatMat.dispose();
    this.canolaMat.dispose();
    this.cornMat.dispose();
    this.rootMat.dispose();
    this.stubbleMat.dispose();
    this.textures.forEach((t) => t.dispose());
  }
}

interface DynamicLayer {
  geo: THREE.BufferGeometry;
  mat: THREE.MeshStandardMaterial;
  mesh: THREE.InstancedMesh | null;
  capacity: number;
}

export class FieldVisualNode {
  public readonly fieldId: string;
  public readonly soilTexture: FieldSoilTexture;
  public readonly soilMesh: THREE.Mesh;
  public readonly stalkMesh: THREE.Group;

  private readonly headlandMesh: THREE.Mesh;
  private readonly shared: SharedFieldAssets;
  private readonly wheatLayer: DynamicLayer;
  private readonly canolaLayer: DynamicLayer;
  private readonly cornLayer: DynamicLayer;
  private readonly rootLayer: DynamicLayer;
  private readonly stubbleLayer: DynamicLayer;

  constructor(field: FieldRuntime, scene: THREE.Scene, shared: SharedFieldAssets) {
    this.fieldId = field.config.id;
    this.shared = shared;
    const { centerX, centerZ, width, depth, cols, rows } = field.config;

    // 1. Dynamic Soil Surface Mesh (Albedo + Furrow Bump Relief)
    this.soilTexture = new FieldSoilTexture(cols, rows, 4);
    this.soilTexture.redraw(field);

    const soilGeo = new THREE.PlaneGeometry(width, depth);
    soilGeo.rotateX(-Math.PI / 2);
    const soilMat = new THREE.MeshStandardMaterial({
      map: this.soilTexture.texture,
      bumpMap: this.soilTexture.bumpTexture,
      bumpScale: 0.16,
      roughness: 0.94,
      metalness: 0.02,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.soilMesh = new THREE.Mesh(soilGeo, soilMat);
    this.soilMesh.position.set(centerX, 0.032, centerZ);
    this.soilMesh.receiveShadow = true;
    scene.add(this.soilMesh);

    // 2. Headland Earth Border + Lazy-Allocated Alpha-Cutout InstancedMeshes
    this.stalkMesh = new THREE.Group();

    const headlandGeo = new THREE.PlaneGeometry(width + 2.8, depth + 2.8);
    headlandGeo.rotateX(-Math.PI / 2);
    this.headlandMesh = new THREE.Mesh(headlandGeo, shared.headlandMat);
    this.headlandMesh.position.set(centerX, 0.022, centerZ);
    this.headlandMesh.receiveShadow = true;
    this.stalkMesh.add(this.headlandMesh);

    this.wheatLayer = { geo: shared.grainCardGeo, mat: shared.wheatMat, mesh: null, capacity: 0 };
    this.canolaLayer = { geo: shared.grainCardGeo, mat: shared.canolaMat, mesh: null, capacity: 0 };
    this.cornLayer = { geo: shared.cornCardGeo, mat: shared.cornMat, mesh: null, capacity: 0 };
    this.rootLayer = { geo: shared.rootCardGeo, mat: shared.rootMat, mesh: null, capacity: 0 };
    this.stubbleLayer = { geo: shared.stubbleCardGeo, mat: shared.stubbleMat, mesh: null, capacity: 0 };

    scene.add(this.stalkMesh);
    this.syncCrops(field);
  }

  private ensureLayerCapacity(layer: DynamicLayer, needed: number, maxCap: number): THREE.InstancedMesh | null {
    if (needed <= 0) {
      if (layer.mesh) {
        this.stalkMesh.remove(layer.mesh);
        layer.mesh.dispose();
        layer.mesh = null;
        layer.capacity = 0;
      }
      return null;
    }

    if (layer.mesh && needed <= layer.capacity) {
      return layer.mesh;
    }

    // Grow in 512-instance blocks up to field cell count (prevents reallocating every cell)
    const nextCap = Math.min(maxCap, Math.ceil(needed / 512) * 512);
    if (layer.mesh) {
      this.stalkMesh.remove(layer.mesh);
      layer.mesh.dispose();
    }

    const mesh = new THREE.InstancedMesh(layer.geo, layer.mat, nextCap);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;

    // Ensure instanceColor buffer exists so setColorAt works immediately
    _color.setHex(0xffffff);
    mesh.setColorAt(0, _color);

    layer.mesh = mesh;
    layer.capacity = nextCap;
    this.stalkMesh.add(mesh);
    return mesh;
  }

  public setWindTime(elapsedSec: number): void {
    this.shared.windUniform.value = elapsedSec;
  }

  public sync(field: FieldRuntime): void {
    if (field.dirtyTexture) {
      this.soilTexture.redraw(field);
    }
    if (field.dirtyCrops) {
      this.syncCrops(field);
    }
  }

  private syncCrops(field: FieldRuntime): void {
    const { centerX, centerZ, width, depth, cols, rows } = field.config;
    const totalCells = cols * rows;

    // Pass 1: count exact needed instances so empty layers allocate 0 bytes
    let needWheat = 0;
    let needCanola = 0;
    let needCorn = 0;
    let needRoot = 0;
    let needStubble = 0;

    for (let i = 0; i < field.cells.length; i++) {
      const cell = field.cells[i];
      if (cell.soil === 'seeded' && cell.crop !== null) {
        if (cell.crop === 'wheat') needWheat++;
        else if (cell.crop === 'canola') needCanola++;
        else if (cell.crop === 'corn') needCorn++;
        else needRoot++;
      } else if (cell.soil === 'harvested') {
        needStubble++;
      }
    }

    const wheatMesh = this.ensureLayerCapacity(this.wheatLayer, needWheat, totalCells);
    const canolaMesh = this.ensureLayerCapacity(this.canolaLayer, needCanola, totalCells);
    const cornMesh = this.ensureLayerCapacity(this.cornLayer, needCorn, totalCells);
    const rootMesh = this.ensureLayerCapacity(this.rootLayer, needRoot, totalCells);
    const stubbleMesh = this.ensureLayerCapacity(this.stubbleLayer, needStubble, totalCells);

    const cellW = width / cols;
    const cellD = depth / rows;
    const spreadXZ = Math.max(1.0, Math.min(4.2, Math.max(cellW, cellD) * 0.92));
    const spreadY = 1.0 + (spreadXZ - 1.0) * 0.12;
    const startX = centerX - width / 2 + cellW / 2;
    const startZ = centerZ - depth / 2 + cellD / 2;

    let wheatIdx = 0;
    let canolaIdx = 0;
    let cornIdx = 0;
    let rootIdx = 0;
    let stubbleIdx = 0;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const cell = field.cells[r * cols + c];
        const isSeeded = cell.soil === 'seeded' && cell.crop !== null;
        const isStubble = cell.soil === 'harvested';
        if (!isSeeded && !isStubble) continue;

        const baseX = startX + c * cellW;
        const baseZ = startZ + r * cellD;
        const crop = cell.crop;
        const g = Math.max(0.08, cell.growth);

        if (g < 0.5) {
          _color.copy(_youngGreen).lerp(_midOlive, g / 0.5);
        } else {
          _color.copy(_midOlive).lerp(_ripeNeutral, (g - 0.5) / 0.5);
        }

        const jx = (((r * 13 + c * 7) % 10) - 5) * 0.032;
        const jz = (((r * 11 + c * 17) % 10) - 5) * 0.032;

        if (isSeeded && crop === 'wheat' && wheatMesh) {
          const hScale = (0.22 + g * 0.96) * spreadY;
          const jit = 0.9 + (((r * 7 + c * 13) % 20) / 100);
          _dummy.position.set(baseX + jx * cellW, 0.03, baseZ + jz * cellD);
          _dummy.rotation.set(0, r * 5 + c * 3, 0);
          _dummy.scale.set(1.02 * jit * spreadXZ, hScale * jit, 1.02 * jit * spreadXZ);
          _dummy.updateMatrix();
          wheatMesh.setMatrixAt(wheatIdx, _dummy.matrix);
          wheatMesh.setColorAt(wheatIdx, _color);
          wheatIdx++;
        } else if (isSeeded && crop === 'canola' && canolaMesh) {
          const hScale = (0.22 + g * 0.92) * spreadY;
          const jit = 0.9 + (((r * 13 + c * 7) % 20) / 100);
          _dummy.position.set(baseX + jx * cellW, 0.03, baseZ + jz * cellD);
          _dummy.rotation.set(0, (r + c * 3) * 0.95, 0);
          _dummy.scale.set(1.04 * jit * spreadXZ, hScale * jit, 1.04 * jit * spreadXZ);
          _dummy.updateMatrix();
          canolaMesh.setMatrixAt(canolaIdx, _dummy.matrix);
          canolaMesh.setColorAt(canolaIdx, _color);
          canolaIdx++;
        } else if (isSeeded && crop === 'corn' && cornMesh) {
          const hScale = (0.22 + g * 0.96) * spreadY;
          const wScale = (0.8 + g * 0.34) * spreadXZ;
          const jit = 0.92 + (((r * 7 + c * 11) % 16) / 100);
          _dummy.position.set(baseX + jx * cellW * 0.6, 0.03, baseZ + jz * cellD * 0.6);
          _dummy.rotation.set(0, (r + c) * 0.85, 0);
          _dummy.scale.set(wScale * jit, hScale * jit, wScale * jit);
          _dummy.updateMatrix();
          cornMesh.setMatrixAt(cornIdx, _dummy.matrix);
          cornMesh.setColorAt(cornIdx, _color);
          cornIdx++;
        } else if (isSeeded && (crop === 'beet' || crop === 'potato') && rootMesh) {
          const hScale = (0.26 + g * 0.86) * spreadY;
          const wScale = (0.86 + g * 0.36) * spreadXZ;
          const rootTint = _color.setHex(crop === 'beet' ? 0xeefae6 : 0xffffff);
          const jit = 0.9 + (((r * 19 + c * 5) % 18) / 100);
          _dummy.position.set(baseX + jx * cellW * 0.6, 0.03, baseZ + jz * cellD * 0.6);
          _dummy.rotation.set(0, (r * 2 + c) * 0.9, 0);
          _dummy.scale.set(wScale * jit, hScale * jit, wScale * jit);
          _dummy.updateMatrix();
          rootMesh.setMatrixAt(rootIdx, _dummy.matrix);
          rootMesh.setColorAt(rootIdx, rootTint);
          rootIdx++;
        } else if (isStubble && stubbleMesh) {
          const jit = 0.88 + (((r * 11 + c * 17) % 22) / 100);
          _dummy.position.set(baseX + jx * cellW, 0.03, baseZ + jz * cellD);
          _dummy.rotation.set(0, (r * 3 + c * 5) * 0.8, 0);
          _dummy.scale.set(jit * spreadXZ, jit, jit * spreadXZ);
          _dummy.updateMatrix();
          stubbleMesh.setMatrixAt(stubbleIdx, _dummy.matrix);
          stubbleMesh.setColorAt(stubbleIdx, _ripeNeutral);
          stubbleIdx++;
        }
      }
    }

    const finalize = (mesh: THREE.InstancedMesh | null, count: number) => {
      if (!mesh) return;
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
    };

    finalize(wheatMesh, wheatIdx);
    finalize(canolaMesh, canolaIdx);
    finalize(cornMesh, cornIdx);
    finalize(rootMesh, rootIdx);
    finalize(stubbleMesh, stubbleIdx);

    field.dirtyCrops = false;
  }

  public dispose(): void {
    this.soilMesh.geometry.dispose();
    (this.soilMesh.material as THREE.Material).dispose();
    this.soilTexture.dispose();
    this.headlandMesh.geometry.dispose();

    for (const layer of [
      this.wheatLayer,
      this.canolaLayer,
      this.cornLayer,
      this.rootLayer,
      this.stubbleLayer,
    ]) {
      if (layer.mesh) {
        layer.mesh.dispose();
        layer.mesh = null;
      }
    }
  }
}
