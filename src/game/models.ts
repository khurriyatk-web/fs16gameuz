import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ImplementKind } from '../types/game';

export interface VehicleRig {
  root: THREE.Group;
  chassisPivot: THREE.Group;
  frontAxlePivot?: THREE.Group;
  frontWheelSteerPivots: THREE.Group[];
  wheels: THREE.Object3D[];
  brakeLights: THREE.Mesh[];
  steeringWheelPivot?: THREE.Group;
  throttlePedal?: THREE.Mesh;
  brakePedal?: THREE.Mesh;
  frontHitchPivot?: THREE.Group;
  rearHitchPivot?: THREE.Group;
  frontPtoMesh?: THREE.Object3D;
  rearPtoMesh?: THREE.Object3D;
  rearPtoCouplerMesh?: THREE.Mesh;
  rearHoseGroup?: THREE.Group;
  frontHoseGroup?: THREE.Group;
  cockpitCamAnchor?: THREE.Object3D;
  dashboardScreen?: THREE.Mesh;
  headerPivot?: THREE.Group;
  reelMesh?: THREE.Object3D;
  intakeAugerMesh?: THREE.Object3D;
  chopperMeshes?: THREE.Object3D[];
  augerPivot?: THREE.Group;
  grainFillMesh?: THREE.Mesh;
  beaconMesh?: THREE.Mesh;
}

export interface ImplementRig {
  root: THREE.Group;
  workPivot: THREE.Group;
  rollingParts: THREE.Object3D[];
  grainFillMesh?: THREE.Mesh;
}

function makeWheel(
  radius: number,
  width: number,
  rimColor: number,
  tireMat: THREE.Material,
): THREE.Group {
  const grp = new THREE.Group();
  const tireBodyRadius = radius * 0.965;
  const tireGeo = new THREE.CylinderGeometry(tireBodyRadius, tireBodyRadius, width, 28);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  grp.add(tire);

  // Physical 3D chevron agricultural tread lugs + shoulder bevel merged into one draw call
  const lugCount = radius > 0.65 ? 18 : 14;
  const lugGeos: THREE.BufferGeometry[] = [];
  const lugMat = new THREE.MeshStandardMaterial({
    color: 0x171a1f,
    roughness: 0.92,
    metalness: 0.04,
  });
  const lugLen = width * 0.44;
  const lugHeight = radius * 0.048;
  const lugThick = Math.max(0.045, radius * 0.095);
  for (let i = 0; i < lugCount; i++) {
    const baseAng = (i / lugCount) * Math.PI * 2;
    for (const side of [-1, 1]) {
      const ang = baseAng + (side > 0 ? 0.14 : 0);
      const lg = new THREE.BoxGeometry(lugLen, lugHeight, lugThick);
      lg.rotateY(side * 0.46);
      lg.rotateX(-ang);
      lg.translate(
        side * width * 0.24,
        Math.cos(ang) * (tireBodyRadius + lugHeight * 0.35),
        Math.sin(ang) * (tireBodyRadius + lugHeight * 0.35),
      );
      lugGeos.push(lg);
    }
  }
  const shoulderGeo = new THREE.CylinderGeometry(radius * 0.89, radius * 0.89, width + 0.025, 22);
  shoulderGeo.rotateZ(Math.PI / 2);
  lugGeos.push(shoulderGeo);

  const mergedLugs = mergeGeometries(lugGeos);
  for (const g of lugGeos) g.dispose();
  if (mergedLugs) {
    const lugMesh = new THREE.Mesh(mergedLugs, lugMat);
    lugMesh.castShadow = true;
    grp.add(lugMesh);
  }

  // Deep-dish heavy agricultural wheel rim + center grease cap (merged)
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.3,
    metalness: 0.52,
  });
  const rimGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.04, 20);
  rimGeo.rotateZ(Math.PI / 2);
  const capGeo = new THREE.CylinderGeometry(radius * 0.12, radius * 0.14, width + 0.15, 12);
  capGeo.rotateZ(Math.PI / 2);
  const mergedRim = mergeGeometries([rimGeo, capGeo]);
  rimGeo.dispose();
  capGeo.dispose();
  if (mergedRim) {
    grp.add(new THREE.Mesh(mergedRim, rimMat));
  }

  // Outer rim bead lips + planetary hub + 10 lug bolts (merged)
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.35,
    metalness: 0.8,
  });
  const hubParts: THREE.BufferGeometry[] = [];
  for (const sx of [-width * 0.5, width * 0.5]) {
    const bead = new THREE.TorusGeometry(radius * 0.56, 0.025, 6, 20);
    bead.rotateY(Math.PI / 2);
    bead.translate(sx, 0, 0);
    hubParts.push(bead);
  }
  const hubGeo = new THREE.CylinderGeometry(radius * 0.25, radius * 0.27, width + 0.11, 16);
  hubGeo.rotateZ(Math.PI / 2);
  hubParts.push(hubGeo);

  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const boltGeo = new THREE.CylinderGeometry(0.024, 0.024, width + 0.125, 6);
    boltGeo.rotateZ(Math.PI / 2);
    boltGeo.translate(0, Math.cos(a) * radius * 0.39, Math.sin(a) * radius * 0.39);
    hubParts.push(boltGeo);
  }
  const mergedHub = mergeGeometries(hubParts);
  for (const g of hubParts) g.dispose();
  if (mergedHub) {
    grp.add(new THREE.Mesh(mergedHub, hubMat));
  }

  return grp;
}

function addContactShadow(
  parent: THREE.Group,
  width: number,
  length: number,
  shadowTex: THREE.Texture,
): void {
  const geo = new THREE.PlaneGeometry(width, length);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.55,
  });
  const shadow = new THREE.Mesh(geo, mat);
  shadow.position.y = 0.026;
  parent.add(shadow);
}

export const TRACTOR_TIER_SCALES = [1.0, 1.07, 1.14, 1.22, 1.3, 1.39, 1.48] as const;

export function getTractorTierScale(tier = 1): number {
  const idx = Math.max(0, Math.min(TRACTOR_TIER_SCALES.length - 1, Math.round(tier) - 1));
  return TRACTOR_TIER_SCALES[idx];
}

export function createTractorGroup(
  colorHex: number,
  accentHex: number,
  shadowTex: THREE.Texture,
  tireTreadTex?: THREE.Texture,
  dashboardTex?: THREE.Texture,
  tier = 1,
  grilleTex?: THREE.Texture,
): VehicleRig {
  const clampedTier = Math.max(1, Math.min(7, Math.round(tier)));
  const tScale = getTractorTierScale(clampedTier);

  const root = new THREE.Group();
  addContactShadow(
    root,
    3.3 * tScale * (clampedTier >= 3 ? 1.2 : 1.0),
    4.9 * tScale,
    shadowTex,
  );

  const chassisPivot = new THREE.Group();
  chassisPivot.scale.setScalar(tScale);
  root.add(chassisPivot);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: Math.max(0.14, 0.28 - clampedTier * 0.02),
    metalness: Math.min(0.68, 0.34 + clampedTier * 0.05),
  });
  const trimMetalMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: clampedTier >= 5 ? 0.18 : 0.28,
    metalness: clampedTier >= 4 ? 0.88 : 0.62,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.12,
    metalness: 0.94,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: clampedTier >= 6 ? 0x12171e : 0x1a2027,
    roughness: clampedTier >= 5 ? 0.42 : 0.62,
    metalness: clampedTier >= 5 ? 0.82 : 0.72,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9bd2f5,
    roughness: 0.06,
    metalness: 0.06,
    transparent: true,
    opacity: 0.21,
    depthWrite: false,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: clampedTier >= 6 ? colorHex : accentHex,
    roughness: clampedTier >= 5 ? 0.24 : 0.42,
    metalness: clampedTier >= 5 ? 0.56 : 0.15,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tireTreadTex || null,
    bumpMap: tireTreadTex || null,
    bumpScale: 0.044,
    roughness: 0.88,
    metalness: 0.05,
  });
  if (!tireTreadTex) tireMat.color.setHex(0x1c1f24);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xa6b6c9,
    roughness: 0.22,
    metalness: 0.88,
  });
  const hoseMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.82,
    metalness: 0.12,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: grilleTex ? 0xffffff : 0x1f2732,
    map: grilleTex || null,
    roughness: 0.48,
    metalness: 0.64,
  });

  // 1. Heavy Modular Chassis Frame, Engine Block & Machined Saddle Fuel Tanks
  const chassis = new THREE.Mesh(
    new THREE.BoxGeometry(clampedTier >= 5 ? 1.24 : 1.12, 0.48, 3.55),
    chassisMat,
  );
  chassis.position.set(0, 0.72, 0.05);
  chassis.castShadow = true;
  chassisPivot.add(chassis);

  const engineSump = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.38, 1.48), chassisMat);
  engineSump.position.set(0, 0.62, 0.88);
  chassisPivot.add(engineSump);

  if (clampedTier >= 2) {
    for (const sx of [-0.66, 0.66]) {
      const saddleTank = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.38, 1.02), chassisMat);
      saddleTank.position.set(sx, 0.72, -0.02);
      saddleTank.castShadow = true;
      chassisPivot.add(saddleTank);

      for (const sz of [-0.36, 0.32]) {
        const strap = new THREE.Mesh(
          new THREE.BoxGeometry(0.3, 0.4, 0.05),
          clampedTier >= 6 ? trimMetalMat : chromeMat,
        );
        strap.position.set(sx, 0.72, sz);
        chassisPivot.add(strap);
      }
    }
    const fuelCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
    );
    fuelCap.position.set(-0.68, 0.94, 0.25);
    chassisPivot.add(fuelCap);
  }

  // 2. Oscillating Front Axle Pivot (in world root space, aligned with tScale!)
  const frontTrackY = clampedTier >= 6 ? 0.58 * tScale : 0.5 * tScale;
  const frontAxleZ = (clampedTier >= 6 ? 1.28 : 1.22) * tScale;
  const frontAxlePivot = new THREE.Group();
  frontAxlePivot.position.set(0, frontTrackY, frontAxleZ);
  root.add(frontAxlePivot);

  const frontAxleWidth = (clampedTier >= 5 ? 1.88 : 1.62) * tScale;
  const frontAxle = new THREE.Mesh(
    new THREE.BoxGeometry(frontAxleWidth, 0.19 * tScale, 0.25 * tScale),
    chassisMat,
  );
  frontAxlePivot.add(frontAxle);

  const frontDiffHousing = new THREE.Mesh(
    new THREE.SphereGeometry(0.2 * tScale, 12, 10),
    clampedTier >= 5 ? trimMetalMat : chassisMat,
  );
  frontAxlePivot.add(frontDiffHousing);

  // 3. Sculpted Beveled Engine Hood + Luxury Crafted Metal Trim, Louver Fins & Heavy Bullbar
  const hoodHalfW = clampedTier >= 5 ? 0.58 : 0.52;
  const hoodShape = new THREE.Shape();
  hoodShape.moveTo(-hoodHalfW, 0);
  hoodShape.lineTo(hoodHalfW, 0);
  hoodShape.lineTo(hoodHalfW - 0.07, 0.78);
  hoodShape.lineTo(-(hoodHalfW - 0.07), 0.78);
  hoodShape.closePath();
  const hoodGeo = new THREE.ExtrudeGeometry(hoodShape, {
    depth: clampedTier >= 5 ? 1.78 : 1.64,
    bevelEnabled: true,
    bevelThickness: 0.06,
    bevelSize: 0.055,
    bevelSegments: 2,
  });
  const hood = new THREE.Mesh(hoodGeo, bodyMat);
  hood.position.set(0, 0.94, 0.14);
  hood.castShadow = true;
  hood.receiveShadow = true;
  chassisPivot.add(hood);

  const hoodFrontZ = clampedTier >= 5 ? 1.98 : 1.84;

  // Center Brushed-Metal Hood Spine & Side Luxury Trim Rails
  if (clampedTier >= 2) {
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.11, 0.045, clampedTier >= 5 ? 1.72 : 1.56),
      clampedTier >= 6 ? trimMetalMat : chromeMat,
    );
    spine.position.set(0, 1.74, 1.02);
    chassisPivot.add(spine);

    for (const sx of [-(hoodHalfW + 0.025), hoodHalfW + 0.025]) {
      const sideTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, 0.075, clampedTier >= 5 ? 1.68 : 1.54),
        trimMetalMat,
      );
      sideTrim.position.set(sx, 1.52, 1.02);
      chassisPivot.add(sideTrim);
    }
  }

  // Sculpted Machined Side Louvers & Metallic Engine Vent Grilles
  const louverGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-(hoodHalfW + 0.01), hoodHalfW + 0.01]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.36, 0.86), grilleMat);
    vent.position.set(sx, 1.32, 0.98);
    chassisPivot.add(vent);

    if (clampedTier >= 3) {
      const finCount = clampedTier >= 6 ? 5 : 3;
      for (let f = 0; f < finCount; f++) {
        const fin = new THREE.BoxGeometry(0.07, 0.032, 0.72);
        fin.translate(sx, 1.18 + f * 0.07, 0.98);
        louverGeos.push(fin);
      }
    }
  }
  if (louverGeos.length > 0) {
    const mergedLouvers = mergeGeometries(louverGeos);
    for (const g of louverGeos) g.dispose();
    if (mergedLouvers) {
      chassisPivot.add(new THREE.Mesh(mergedLouvers, clampedTier >= 5 ? trimMetalMat : chromeMat));
    }
  }

  // Front Radiator Grille + Beveled Metallic Surround Bezel + Crest Emblem
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.58, 0.12), grilleMat);
  grille.position.set(0, 1.28, hoodFrontZ - 0.03);
  chassisPivot.add(grille);

  if (clampedTier >= 2) {
    const bezelTop = new THREE.Mesh(
      new THREE.BoxGeometry(1.02, 0.07, 0.14),
      clampedTier >= 5 ? trimMetalMat : chromeMat,
    );
    bezelTop.position.set(0, 1.6, hoodFrontZ);
    chassisPivot.add(bezelTop);

    for (const sx of [-0.48, 0.48]) {
      const bezelSide = new THREE.Mesh(
        new THREE.BoxGeometry(0.065, 0.62, 0.14),
        clampedTier >= 5 ? trimMetalMat : chromeMat,
      );
      bezelSide.position.set(sx, 1.3, hoodFrontZ);
      chassisPivot.add(bezelSide);
    }

    const hoodBadge = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.07, 0.05, 6),
      clampedTier >= 5 ? trimMetalMat : chromeMat,
    );
    hoodBadge.rotation.x = Math.PI / 2;
    hoodBadge.position.set(0, 1.56, hoodFrontZ + 0.05);
    chassisPivot.add(hoodBadge);
  }

  // Front Cast-Steel Bumper / Armored Bullbar Brush-Guard (Tiers 3–7)
  if (clampedTier >= 3) {
    const bumperBlock = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.22), chassisMat);
    bumperBlock.position.set(0, 0.88, hoodFrontZ + 0.06);
    chassisPivot.add(bumperBlock);

    if (clampedTier >= 6) {
      // Heavy Armored Bullbar with Chrome/Gold Upright Bars & Tow Shackles
      const bullbarTop = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 1.32, 10),
        clampedTier === 7 ? trimMetalMat : chromeMat,
      );
      bullbarTop.rotation.z = Math.PI / 2;
      bullbarTop.position.set(0, 1.24, hoodFrontZ + 0.18);
      chassisPivot.add(bullbarTop);

      for (const bx of [-0.46, -0.18, 0.18, 0.46]) {
        const barPost = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, 0.44, 0.06),
          chassisMat,
        );
        barPost.position.set(bx, 1.04, hoodFrontZ + 0.16);
        barPost.rotation.x = -0.15;
        chassisPivot.add(barPost);
      }
      for (const tx of [-0.36, 0.36]) {
        const towHook = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.022, 6, 12), trimMetalMat);
        towHook.position.set(tx, 0.82, hoodFrontZ + 0.2);
        chassisPivot.add(towHook);
      }
    }
  }

  // 4. Front 3-Point Hydraulic Hitch & Splined Front PTO
  const frontHitchPivot = new THREE.Group();
  frontHitchPivot.position.set(0, 0.62, hoodFrontZ - 0.02);
  for (const sx of [-0.28, 0.28]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, 0.55), steelMat);
    arm.position.set(sx, 0, 0.24);
    frontHitchPivot.add(arm);
  }
  const frontCross = new THREE.Mesh(
    new THREE.BoxGeometry(0.66, 0.1, 0.1),
    clampedTier === 7 ? trimMetalMat : steelMat,
  );
  frontCross.position.set(0, 0, 0.48);
  frontHitchPivot.add(frontCross);
  chassisPivot.add(frontHitchPivot);

  const frontPtoMesh = new THREE.Group();
  frontPtoMesh.position.set(0, 0.68, hoodFrontZ + 0.04);
  const fPtoStub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.24, 6), steelMat);
  fPtoStub.rotation.x = Math.PI / 2;
  frontPtoMesh.add(fPtoStub);
  chassisPivot.add(frontPtoMesh);

  // 5. Cab Module: Interior Console, Live Dashboard, Animated Steering Wheel, Pedals, Seat, Boarding Steps
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.08, 1.38), chassisMat);
  cabFloor.position.set(0, 1.2, -0.58);
  chassisPivot.add(cabFloor);

  // Boarding Ladder Steps & Handrails (both sides, chrome/gold trim on higher tiers)
  const stepMat = clampedTier >= 5 ? trimMetalMat : steelMat;
  for (const sx of [-0.78, 0.78]) {
    const stepHeights = clampedTier >= 4 ? [0.54, 0.78, 1.02] : [0.68, 0.94];
    for (const sy of stepHeights) {
      const step = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.44), stepMat);
      step.position.set(sx, sy, -0.2);
      chassisPivot.add(step);
    }
    const rail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 1.15, 8),
      clampedTier >= 4 ? chromeMat : chassisMat,
    );
    rail.position.set(sx + Math.sign(sx) * 0.06, 1.56, 0.05);
    chassisPivot.add(rail);
  }

  // Cab Seat with Armrests
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x262626, roughness: 0.85 });
  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.16, 0.46), seatMat);
  seatBase.position.set(0, 1.44, -0.78);
  chassisPivot.add(seatBase);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.64, 0.14), seatMat);
  seatBack.position.set(0, 1.76, -0.96);
  seatBack.rotation.x = -0.1;
  chassisPivot.add(seatBack);

  // Steering Column + Animated Steering Wheel Pivot
  const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.48, 0.34), chassisMat);
  dashBase.position.set(0, 1.48, -0.02);
  chassisPivot.add(dashBase);

  const dashScreenMat = new THREE.MeshBasicMaterial({
    map: dashboardTex || null,
    color: dashboardTex ? 0xffffff : 0x0f172a,
  });
  const dashboardScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.29), dashScreenMat);
  dashboardScreen.position.set(0, 1.63, -0.205);
  dashboardScreen.rotation.y = Math.PI;
  dashboardScreen.rotation.x = 0.25;
  chassisPivot.add(dashboardScreen);

  const steerColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.46, 8), chassisMat);
  steerColumn.position.set(0, 1.65, -0.16);
  steerColumn.rotation.x = -0.45;
  chassisPivot.add(steerColumn);

  const steeringWheelPivot = new THREE.Group();
  steeringWheelPivot.position.set(0, 1.81, -0.26);
  steeringWheelPivot.rotation.x = -0.45;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.026, 8, 18), chassisMat);
  wheelRim.rotation.x = Math.PI / 2;
  steeringWheelPivot.add(wheelRim);
  const spoke = new THREE.Mesh(
    new THREE.BoxGeometry(0.34, 0.02, 0.03),
    clampedTier >= 6 ? trimMetalMat : steelMat,
  );
  steeringWheelPivot.add(spoke);
  chassisPivot.add(steeringWheelPivot);

  // Throttle & Brake Pedals
  const throttlePedal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.16), steelMat);
  throttlePedal.position.set(-0.18, 1.28, -0.12);
  throttlePedal.rotation.x = 0.35;
  chassisPivot.add(throttlePedal);

  const brakePedal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.16), steelMat);
  brakePedal.position.set(0.06, 1.29, -0.12);
  brakePedal.rotation.x = 0.35;
  chassisPivot.add(brakePedal);

  // Cockpit 1st-Person Camera Anchor (Driver eye height inside cab)
  const cockpitCamAnchor = new THREE.Object3D();
  cockpitCamAnchor.position.set(0, 2.08, -0.68);
  chassisPivot.add(cockpitCamAnchor);

  // Cab Perimeter Glass Panes
  const frontGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.12), glassMat);
  frontGlass.position.set(0, 1.84, 0.1);
  frontGlass.renderOrder = 6;
  chassisPivot.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 1.12), glassMat);
  rearGlass.position.set(0, 1.84, -1.25);
  rearGlass.rotation.y = Math.PI;
  rearGlass.renderOrder = 6;
  chassisPivot.add(rearGlass);

  for (const sx of [-0.71, 0.71]) {
    const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.12), glassMat);
    sideGlass.position.set(sx, 1.84, -0.58);
    sideGlass.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    sideGlass.renderOrder = 6;
    chassisPivot.add(sideGlass);
  }

  // Cab Pillars, Side Mirrors & Executive Contoured Roof
  for (const sx of [-0.7, 0.7]) {
    for (const sz of [0.08, -1.24]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1.18, 0.085), chassisMat);
      pillar.position.set(sx, 1.82, sz);
      chassisPivot.add(pillar);
    }
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.04, 0.04),
      clampedTier >= 5 ? chromeMat : chassisMat,
    );
    arm.position.set(sx + Math.sign(sx) * 0.2, 2.1, 0.08);
    chassisPivot.add(arm);
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.3, 0.15), chassisMat);
    mirror.position.set(sx + Math.sign(sx) * 0.37, 2.06, 0.08);
    chassisPivot.add(mirror);
  }

  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.16, 1.56), roofMat);
  roof.position.set(0, 2.46, -0.58);
  roof.castShadow = true;
  chassisPivot.add(roof);

  if (clampedTier >= 4) {
    // Luxury Metallic Roof Visor Crown & RTK StarFire GPS Dome
    const visorCrown = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.065, 0.22),
      clampedTier >= 6 ? trimMetalMat : chromeMat,
    );
    visorCrown.position.set(0, 2.52, 0.14);
    chassisPivot.add(visorCrown);

    const gpsDome = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 12), trimMetalMat);
    gpsDome.position.set(0, 2.58, -0.05);
    chassisPivot.add(gpsDome);

    for (const hx of [-0.46, 0.46]) {
      const airHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.015, 0.34, 8), chromeMat);
      airHorn.rotation.x = Math.PI / 2;
      airHorn.position.set(hx, 2.58, -0.24);
      chassisPivot.add(airHorn);
    }
  }

  // 6. Sculpted Exhaust Stacks (Single -> Perforated Heat Shield -> Dual Twin Megaphone Stacks on Tiers 5-7)
  const exhaustSides = clampedTier >= 5 ? [-1, 1] : [1];
  for (const es of exhaustSides) {
    const exhaustCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(es * 0.58, 1.15, 0.45),
      new THREE.Vector3(es * 0.72, 1.78, 0.42),
      new THREE.Vector3(es * 0.74, 2.48 + clampedTier * 0.03, 0.35),
      new THREE.Vector3(es * 0.82, 2.62 + clampedTier * 0.04, 0.22),
    ]);
    const stackR = clampedTier >= 6 ? 0.075 : clampedTier >= 3 ? 0.064 : 0.055;
    const exhaust = new THREE.Mesh(
      new THREE.TubeGeometry(exhaustCurve, 12, stackR, 10, false),
      chromeMat,
    );
    exhaust.castShadow = true;
    chassisPivot.add(exhaust);

    if (clampedTier >= 3) {
      const heatShield = new THREE.Mesh(
        new THREE.CylinderGeometry(stackR + 0.034, stackR + 0.034, 0.68, 12),
        clampedTier === 7 ? trimMetalMat : grilleMat,
      );
      heatShield.position.set(es * 0.72, 1.88, 0.41);
      chassisPivot.add(heatShield);
    }
  }

  // 7. Headlights, Tiered LED Roof Matrix, Flared Metallic Fenders & Roof Beacons
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.95,
    roughness: 0.18,
  });
  for (const sx of [-0.34, 0.34]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 12), lightMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx, 1.32, hoodFrontZ + 0.02);
    chassisPivot.add(hl);
  }

  const roofLightsXs =
    clampedTier >= 7
      ? [-0.66, -0.44, -0.22, 0, 0.22, 0.44, 0.66]
      : clampedTier >= 5
        ? [-0.58, -0.34, -0.11, 0.11, 0.34, 0.58]
        : clampedTier >= 3
          ? [-0.52, -0.2, 0.2, 0.52]
          : [-0.48, 0.48];
  const podGeos: THREE.BufferGeometry[] = [];
  for (const lx of roofLightsXs) {
    const lg = new THREE.BoxGeometry(0.15, 0.07, 0.06);
    lg.translate(lx, 2.46, 0.22);
    podGeos.push(lg);
  }
  const mergedRoofLeds = mergeGeometries(podGeos);
  for (const g of podGeos) g.dispose();
  if (mergedRoofLeds) chassisPivot.add(new THREE.Mesh(mergedRoofLeds, lightMat));

  const brakeLights: THREE.Mesh[] = [];
  const fenderW = clampedTier >= 5 ? 0.68 : clampedTier >= 3 ? 0.62 : 0.48;
  const fenderX = clampedTier >= 5 ? 0.98 : clampedTier >= 3 ? 0.95 : 0.9;
  for (const sx of [-fenderX, fenderX]) {
    const fender = new THREE.Mesh(new THREE.BoxGeometry(fenderW, 0.14, 1.56), bodyMat);
    fender.position.set(sx, 1.5, -0.82);
    fender.castShadow = true;
    chassisPivot.add(fender);

    if (clampedTier >= 4) {
      const fenderTrim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 1.58), trimMetalMat);
      fenderTrim.position.set(sx + Math.sign(sx) * (fenderW * 0.5 + 0.02), 1.5, -0.82);
      chassisPivot.add(fenderTrim);
    }

    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.25,
      roughness: 0.25,
    });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.08), tailMat);
    tail.position.set(sx, 1.48, -1.62);
    chassisPivot.add(tail);
    brakeLights.push(tail);
  }

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.55,
    roughness: 0.2,
  });
  const beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 12), beaconMat);
  beaconMesh.position.set(clampedTier >= 6 ? -0.58 : 0, 2.62, -0.58);
  chassisPivot.add(beaconMesh);

  if (clampedTier >= 6) {
    const beaconRight = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.16, 12), beaconMat);
    beaconRight.position.set(0.58, 2.62, -0.58);
    chassisPivot.add(beaconRight);
    if (clampedTier === 7) {
      const beaconCenter = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.2, 12), beaconMat);
      beaconCenter.position.set(0, 2.64, -0.58);
      chassisPivot.add(beaconCenter);
    }
  }

  // 8. Rear 3-Point Hydraulic Hitch, Lift Cylinders, PTO Shaft & Hydraulic Hoses
  const rearHitchPivot = new THREE.Group();
  rearHitchPivot.position.set(0, 0.64, -1.62);
  for (const sx of [-0.28, 0.28]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.66), steelMat);
    arm.position.set(sx, -0.04, -0.26);
    rearHitchPivot.add(arm);

    const liftCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.5, 8), chassisMat);
    liftCyl.position.set(sx * 0.9, 0.24, -0.1);
    liftCyl.rotation.x = 0.55;
    rearHitchPivot.add(liftCyl);
  }
  const hitchCross = new THREE.Mesh(
    new THREE.BoxGeometry(0.68, 0.12, 0.12),
    clampedTier === 7 ? trimMetalMat : steelMat,
  );
  hitchCross.position.set(0, -0.06, -0.56);
  rearHitchPivot.add(hitchCross);
  chassisPivot.add(rearHitchPivot);

  const rearPtoMesh = new THREE.Group();
  rearPtoMesh.position.set(0, 0.68, -1.66);
  const rPtoStub = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.26, 6), steelMat);
  rPtoStub.rotation.x = Math.PI / 2;
  rearPtoMesh.add(rPtoStub);
  chassisPivot.add(rearPtoMesh);

  const rearPtoCouplerMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 0.95, 6),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45, metalness: 0.35 }),
  );
  rearPtoCouplerMesh.rotation.x = Math.PI / 2;
  rearPtoCouplerMesh.position.set(0, 0.66, -2.18);
  rearPtoCouplerMesh.visible = false;
  chassisPivot.add(rearPtoCouplerMesh);

  const rearHoseGroup = new THREE.Group();
  for (const sx of [-0.14, 0.14]) {
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.95, -1.58),
      new THREE.Vector3(sx * 1.4, 0.72, -1.96),
      new THREE.Vector3(sx * 0.9, 0.62, -2.35),
    ]);
    rearHoseGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 8, 0.022, 6, false), hoseMat));
  }
  rearHoseGroup.visible = false;
  chassisPivot.add(rearHoseGroup);

  const frontHoseGroup = new THREE.Group();
  for (const sx of [-0.14, 0.14]) {
    const hoseCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx, 0.9, 1.78),
      new THREE.Vector3(sx * 1.3, 0.72, 2.08),
      new THREE.Vector3(sx * 0.8, 0.64, 2.32),
    ]);
    frontHoseGroup.add(new THREE.Mesh(new THREE.TubeGeometry(hoseCurve, 8, 0.02, 6, false), hoseMat));
  }
  frontHoseGroup.visible = false;
  chassisPivot.add(frontHoseGroup);

  // 9. Tiered Undercarriage: Tires -> Dual Rear Tires (3-4) -> Half-Track (5) -> Full 4x Quad-Trac Crawlers (6-7)
  const wheels: THREE.Object3D[] = [];
  const frontWheelSteerPivots: THREE.Group[] = [];

  let buildTrackPod: ((podScale: number) => THREE.Group) | null = null;
  if (clampedTier >= 5) {
    const trackBeltShape = new THREE.Shape();
    trackBeltShape.moveTo(-1.02, 0.02);
    trackBeltShape.lineTo(1.02, 0.02);
    trackBeltShape.quadraticCurveTo(1.36, 0.06, 1.32, 0.4);
    trackBeltShape.lineTo(0.42, 1.38);
    trackBeltShape.quadraticCurveTo(0, 1.54, -0.42, 1.38);
    trackBeltShape.lineTo(-1.32, 0.4);
    trackBeltShape.quadraticCurveTo(-1.36, 0.06, -1.02, 0.02);
    trackBeltShape.closePath();

    const beltHole = new THREE.Path();
    beltHole.moveTo(-0.94, 0.13);
    beltHole.lineTo(0.94, 0.13);
    beltHole.lineTo(1.16, 0.4);
    beltHole.lineTo(0.29, 1.26);
    beltHole.lineTo(-0.29, 1.26);
    beltHole.lineTo(-1.16, 0.4);
    beltHole.closePath();
    trackBeltShape.holes.push(beltHole);

    const trackBeltGeo = new THREE.ExtrudeGeometry(trackBeltShape, {
      depth: 0.68,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    trackBeltGeo.translate(0, 0, -0.34);
    trackBeltGeo.rotateY(Math.PI / 2);

    const podAccent = clampedTier === 7 ? accentHex : clampedTier === 6 ? 0xf59e0b : accentHex;
    buildTrackPod = (podScale: number): THREE.Group => {
      const trackPod = new THREE.Group();
      trackPod.scale.setScalar(podScale);

      const belt = new THREE.Mesh(trackBeltGeo, tireMat);
      belt.castShadow = true;
      belt.receiveShadow = true;
      trackPod.add(belt);

      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.32, 1.9), chassisMat);
      beam.position.set(0, 0.48, 0);
      trackPod.add(beam);

      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(0.36, 0.72, 0.44),
        clampedTier === 7 ? trimMetalMat : bodyMat,
      );
      strut.position.set(0, 0.84, 0);
      trackPod.add(strut);

      const sprocket = makeWheel(0.39, 0.5, podAccent, chassisMat);
      sprocket.position.set(0, 1.12, 0);
      trackPod.add(sprocket);
      wheels.push(sprocket);

      for (const iz of [-0.94, 0.94]) {
        const idler = makeWheel(0.31, 0.48, podAccent, chassisMat);
        idler.position.set(0, 0.39, iz);
        trackPod.add(idler);
        wheels.push(idler);
      }
      for (const bz of [-0.42, 0, 0.42]) {
        const bogie = makeWheel(0.2, 0.46, podAccent, chassisMat);
        bogie.position.set(0, 0.26, bz);
        trackPod.add(bogie);
        wheels.push(bogie);
      }
      return trackPod;
    };
  }

  // Front Axle Mounts
  const frontMountX = (clampedTier >= 6 ? 1.02 : clampedTier >= 4 ? 0.9 : 0.84) * tScale;
  for (const sx of [-frontMountX, frontMountX]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0, 0);
    if (clampedTier >= 6 && buildTrackPod) {
      const fPod = buildTrackPod(0.68 * tScale);
      fPod.position.set(0, -frontTrackY, 0);
      pivot.add(fPod);
    } else {
      const frontW = (clampedTier >= 4 ? 0.44 : 0.36) * tScale;
      const w = makeWheel(0.5 * tScale, frontW, accentHex, tireMat);
      pivot.add(w);
      wheels.push(w);
    }
    frontAxlePivot.add(pivot);
    frontWheelSteerPivots.push(pivot);
  }

  // Rear Axle Mounts (Single -> Dual Rear -> Rear Tracks -> Giant Rear Tracks)
  const rearZ = -0.88 * tScale;
  if (clampedTier >= 5 && buildTrackPod) {
    const rearPodScale = (clampedTier === 7 ? 0.92 : clampedTier === 6 ? 0.86 : 0.78) * tScale;
    const rearTrackX = (clampedTier >= 6 ? 1.12 : 1.06) * tScale;
    for (const sx of [-rearTrackX, rearTrackX]) {
      const rPod = buildTrackPod(rearPodScale);
      rPod.position.set(sx, 0, rearZ);
      root.add(rPod);
    }
  } else {
    const rearRadius = 0.76 * tScale;
    const rearWidth = 0.5 * tScale;
    for (const sx of [-0.94 * tScale, 0.94 * tScale]) {
      const w = makeWheel(rearRadius, rearWidth, accentHex, tireMat);
      w.position.set(sx, rearRadius, rearZ);
      root.add(w);
      wheels.push(w);

      if (clampedTier >= 3) {
        // Dual Outer Rear Tires + Chrome Spacer Drum
        const outerX = sx + Math.sign(sx) * (0.58 * tScale);
        const wOuter = makeWheel(rearRadius, rearWidth * 0.92, accentHex, tireMat);
        wOuter.position.set(outerX, rearRadius, rearZ);
        root.add(wOuter);
        wheels.push(wOuter);

        const spacer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24 * tScale, 0.24 * tScale, 0.22 * tScale, 14),
          chromeMat,
        );
        spacer.rotation.z = Math.PI / 2;
        spacer.position.set((sx + outerX) * 0.5, rearRadius, rearZ);
        root.add(spacer);
      }
    }
  }

  return {
    root,
    chassisPivot,
    frontAxlePivot,
    frontWheelSteerPivots,
    wheels,
    brakeLights,
    steeringWheelPivot,
    throttlePedal,
    brakePedal,
    frontHitchPivot,
    rearHitchPivot,
    frontPtoMesh,
    rearPtoMesh,
    rearPtoCouplerMesh,
    rearHoseGroup,
    frontHoseGroup,
    cockpitCamAnchor,
    dashboardScreen,
    beaconMesh,
  };
}

export function createHarvesterGroup(
  colorHex: number,
  accentHex: number,
  workWidth: number,
  shadowTex: THREE.Texture,
  tireTreadTex?: THREE.Texture,
  dashboardTex?: THREE.Texture,
  hazardTex?: THREE.Texture,
  grilleTex?: THREE.Texture,
  liveryMap?: THREE.Texture,
  liveryBump?: THREE.Texture,
  chevronTex?: THREE.Texture,
  grainTex?: THREE.Texture,
): VehicleRig {
  const isMasterpiece = workWidth >= 13.0;
  const isGiant = workWidth >= 9.0;
  const cScale = isMasterpiece ? 1.48 : isGiant ? 1.24 : 1.0;
  const hdrW = isGiant ? workWidth / cScale : workWidth;

  const root = new THREE.Group();
  addContactShadow(
    root,
    isMasterpiece ? 9.2 : isGiant ? 6.4 : 4.9,
    isMasterpiece ? 12.2 : isGiant ? 9.6 : 7.2,
    shadowTex,
  );

  const chassisPivot = new THREE.Group();
  if (isGiant) {
    chassisPivot.scale.setScalar(cScale);
  }
  root.add(chassisPivot);

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: isMasterpiece ? 0.18 : 0.23,
    metalness: isMasterpiece ? 0.52 : 0.38,
  });
  const liveryMat = new THREE.MeshStandardMaterial({
    color: liveryMap ? 0xffffff : colorHex,
    map: liveryMap || null,
    bumpMap: liveryBump || null,
    bumpScale: 0.024,
    roughness: isMasterpiece ? 0.22 : 0.26,
    metalness: isMasterpiece ? 0.44 : 0.32,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: isMasterpiece ? 0.22 : 0.32,
    metalness: isMasterpiece ? 0.84 : 0.28,
  });
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x161c23,
    roughness: 0.62,
    metalness: 0.72,
  });
  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.78,
    metalness: 0.16,
  });
  const interiorLinerMat = new THREE.MeshStandardMaterial({
    color: 0x626b75,
    roughness: 0.85,
    metalness: 0.06,
  });
  const cabMatFloor = new THREE.MeshStandardMaterial({
    color: 0x14181e,
    roughness: 0.94,
    metalness: 0.05,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xa4d8f8,
    roughness: 0.05,
    metalness: 0.08,
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
  });
  const mirrorGlassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.06,
    metalness: 0.94,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tireTreadTex || null,
    bumpMap: tireTreadTex || null,
    bumpScale: 0.048,
    roughness: 0.88,
    metalness: 0.05,
  });
  if (!tireTreadTex) tireMat.color.setHex(0x1a1d21);

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xa6b6c9,
    roughness: 0.22,
    metalness: 0.88,
  });
  const hoseMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.84,
    metalness: 0.1,
  });
  const grilleMat = new THREE.MeshStandardMaterial({
    color: grilleTex ? 0xffffff : 0x27303c,
    map: grilleTex || null,
    roughness: 0.55,
    metalness: 0.55,
  });
  const hazardMat = new THREE.MeshStandardMaterial({
    color: hazardTex ? 0xffffff : 0xf59e0b,
    map: hazardTex || null,
    roughness: 0.4,
    metalness: 0.15,
  });
  const chevronMat = new THREE.MeshStandardMaterial({
    color: chevronTex ? 0xffffff : 0xef4444,
    map: chevronTex || null,
    roughness: 0.36,
    metalness: 0.12,
  });

  // 1. Sculpted Combine Hull, Curved Wheel-Arch Fenders, Multi-Bay Side Pods, Tanks & Belt Drives
  const hullShape = new THREE.Shape();
  hullShape.moveTo(-3.24, 1.12);
  hullShape.lineTo(-1.55, 0.86);
  hullShape.lineTo(1.76, 0.86);
  hullShape.lineTo(2.08, 1.14);
  hullShape.lineTo(2.08, 1.62);
  hullShape.lineTo(1.56, 2.04);
  hullShape.lineTo(1.04, 2.04);
  hullShape.lineTo(0.84, 2.58);
  hullShape.lineTo(-1.32, 2.58);
  hullShape.lineTo(-1.66, 2.38);
  hullShape.lineTo(-2.86, 2.24);
  hullShape.lineTo(-3.32, 1.84);
  hullShape.lineTo(-3.32, 1.28);
  hullShape.closePath();

  const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
    depth: 1.76,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 2,
  });
  hullGeo.translate(0, 0, -0.88);
  hullGeo.rotateY(-Math.PI / 2);
  const hullMesh = new THREE.Mesh(hullGeo, bodyMat);
  hullMesh.castShadow = true;
  hullMesh.receiveShadow = true;
  chassisPivot.add(hullMesh);

  // Heavy Under-Chassis Frame Rail, Threshing Concave Drum Housing & Planetary Drive Axle
  const underFrame = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.38, 5.05), chassisMat);
  underFrame.position.set(0, 0.82, -0.35);
  chassisPivot.add(underFrame);

  const concaveDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 1.66, 16), darkTrimMat);
  concaveDrum.rotation.z = Math.PI / 2;
  concaveDrum.position.set(0, 1.02, 0.46);
  chassisPivot.add(concaveDrum);

  const frontDriveAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 2.58, 14), chassisMat);
  frontDriveAxle.rotation.z = Math.PI / 2;
  frontDriveAxle.position.set(0, 0.84, 1.15);
  chassisPivot.add(frontDriveAxle);

  for (const sx of [-1.02, 1.02]) {
    const finalDrivePod = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.3, 0.28, 14), darkTrimMat);
    finalDrivePod.rotation.z = Math.PI / 2;
    finalDrivePod.position.set(sx, 0.84, 1.15);
    chassisPivot.add(finalDrivePod);
  }

  // Right-side (-X) Stepped Diesel + Blue DEF Tanks & Left-side (+X) Hydraulic Oil Tank w/ Sight Glass
  const fuelTank = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.48, 1.12), darkTrimMat);
  fuelTank.position.set(-1.04, 1.08, -0.74);
  fuelTank.castShadow = true;
  chassisPivot.add(fuelTank);
  const defTank = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.4, 0.34), darkTrimMat);
  defTank.position.set(-1.02, 1.06, -1.52);
  chassisPivot.add(defTank);
  const fuelCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 }),
  );
  fuelCap.position.set(-1.14, 1.34, -0.42);
  chassisPivot.add(fuelCap);
  const defCap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.07, 10),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 }),
  );
  defCap.position.set(-1.1, 1.28, -1.52);
  chassisPivot.add(defCap);

  const hydTank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.46, 0.96), chassisMat);
  hydTank.position.set(1.04, 1.1, -0.74);
  chassisPivot.add(hydTank);
  const sightGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.03, 0.22, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.2 }),
  );
  sightGlass.position.set(1.255, 1.12, -0.58);
  chassisPivot.add(sightGlass);

  // Exposed Threshing Drive Pulley Sheaves, Idler Tensioner & V-Belt Loop (Merged per material)
  const pulleyGeos: THREE.BufferGeometry[] = [];
  const beltGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    for (const [py, pz, pr] of [
      [1.18, 0.14, 0.21],
      [1.24, -1.62, 0.25],
      [1.06, -2.14, 0.16],
      [1.36, -0.82, 0.11],
    ]) {
      const pGeo = new THREE.CylinderGeometry(pr, pr, 0.09, 14);
      pGeo.rotateZ(Math.PI / 2);
      pGeo.translate(sx * 1.04, py, pz);
      pulleyGeos.push(pGeo);

      const hubB = new THREE.CylinderGeometry(pr * 0.35, pr * 0.35, 0.13, 10);
      hubB.rotateZ(Math.PI / 2);
      hubB.translate(sx * 1.05, py, pz);
      pulleyGeos.push(hubB);
    }
    const vBelt = new THREE.BoxGeometry(0.05, 0.18, 1.92);
    vBelt.translate(sx * 1.06, 1.18, -0.84);
    beltGeos.push(vBelt);
  }
  const mergedPulleys = mergeGeometries(pulleyGeos);
  for (const g of pulleyGeos) g.dispose();
  if (mergedPulleys) chassisPivot.add(new THREE.Mesh(mergedPulleys, steelMat));

  const mergedBelts = mergeGeometries(beltGeos);
  for (const g of beltGeos) g.dispose();
  if (mergedBelts) chassisPivot.add(new THREE.Mesh(mergedBelts, hoseMat));

  // Sculpted Curved Front Wheel-Arch Fenders (Extruded Arc) + Sculpted Multi-Bay Gull-Wing Pods
  const archShape = new THREE.Shape();
  const rIn = 0.94;
  const rOut = 1.02;
  const arcPts = 14;
  const startA = -0.35;
  const endA = Math.PI * 0.72;
  for (let i = 0; i <= arcPts; i++) {
    const a = THREE.MathUtils.lerp(startA, endA, i / arcPts);
    const px = Math.cos(a) * rOut;
    const py = Math.sin(a) * rOut;
    if (i === 0) archShape.moveTo(px, py);
    else archShape.lineTo(px, py);
  }
  for (let i = arcPts; i >= 0; i--) {
    const a = THREE.MathUtils.lerp(startA, endA, i / arcPts);
    archShape.lineTo(Math.cos(a) * rIn, Math.sin(a) * rIn);
  }
  archShape.closePath();
  const archFenderGeo = new THREE.ExtrudeGeometry(archShape, {
    depth: 0.7,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 2,
  });
  archFenderGeo.translate(0, 0, -0.35);
  archFenderGeo.rotateY(-Math.PI / 2);

  // Tapered Side Cowling Profile
  const podShape = new THREE.Shape();
  podShape.moveTo(0, 0);
  podShape.lineTo(0.28, 0.04);
  podShape.lineTo(0.38, 0.24);
  podShape.lineTo(0.36, 0.7);
  podShape.lineTo(0.24, 0.92);
  podShape.lineTo(0, 0.96);
  podShape.closePath();

  const podGeo = new THREE.ExtrudeGeometry(podShape, {
    depth: 3.16,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.035,
    bevelSegments: 2,
  });
  podGeo.translate(0, 0, -1.58);

  const trimLatchGeos: THREE.BufferGeometry[] = [];
  const accentRibGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1, 1]) {
    const sidePod = new THREE.Mesh(podGeo, bodyMat);
    sidePod.position.set(sx * 0.9, 1.38, -1.28);
    if (sx < 0) sidePod.scale.x = -1;
    sidePod.castShadow = true;
    sidePod.receiveShadow = true;
    chassisPivot.add(sidePod);

    // Sweeping curved lower body shoulder & rear tail skirt molding
    const rearCowlCheek = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.56, 0.72), accentMat);
    rearCowlCheek.position.set(sx * 1.19, 1.72, -2.96);
    rearCowlCheek.rotation.y = sx * 0.24;
    chassisPivot.add(rearCowlCheek);

    const doorPlate = new THREE.Mesh(new THREE.PlaneGeometry(3.08, 0.78), liveryMat);
    doorPlate.position.set(sx * 1.3, 1.84, -1.28);
    doorPlate.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    chassisPivot.add(doorPlate);

    // Raised 3D door seam ribs & recessed latches
    for (const lz of [-2.42, -1.62, -0.82, -0.04]) {
      const latch = new THREE.BoxGeometry(0.045, 0.09, 0.14);
      latch.translate(sx * 1.304, 1.54, lz);
      trimLatchGeos.push(latch);
    }
    for (const sz of [-2.02, -1.22, -0.44]) {
      const seam = new THREE.BoxGeometry(0.035, 0.76, 0.035);
      seam.translate(sx * 1.298, 1.84, sz);
      trimLatchGeos.push(seam);
    }
    const lowerRubRail = new THREE.BoxGeometry(0.06, 0.07, 3.12);
    lowerRubRail.translate(sx * 1.28, 1.41, -1.28);
    accentRibGeos.push(lowerRubRail);

    const ventPanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.52, 1.14), grilleMat);
    ventPanel.position.set(sx * 1.29, 1.86, -2.18);
    chassisPivot.add(ventPanel);

    // Smooth curved wheel-arch fender + hanging rubber mudflap + side amber marker
    const archMesh = new THREE.Mesh(archFenderGeo, chassisMat);
    archMesh.position.set(sx * 1.28, 0.84, 1.15);
    archMesh.castShadow = true;
    chassisPivot.add(archMesh);

    const mudFlap = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.36, 0.045), hoseMat);
    mudFlap.position.set(sx * 1.28, 1.38, 0.52);
    chassisPivot.add(mudFlap);
  }

  // Upper Engine Deck Louver Scoops, Rotary Cooling Screen Drum, Cyclone Filters, DPF Muffler & Exhaust
  const engineDeckGrille = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 1.38), grilleMat);
  engineDeckGrille.position.set(0, 2.34, -2.12);
  chassisPivot.add(engineDeckGrille);

  for (const sx of [-0.56, 0.56]) {
    const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.86), bodyMat);
    scoop.position.set(sx, 2.42, -2.02);
    scoop.rotation.x = 0.08;
    chassisPivot.add(scoop);
  }

  const chopperMeshes: THREE.Object3D[] = [];
  const rotaryHousing = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 0.24, 22), chassisMat);
  rotaryHousing.rotation.z = Math.PI / 2;
  rotaryHousing.position.set(-1.27, 1.84, -2.18);
  chassisPivot.add(rotaryHousing);

  const rotaryDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 22), grilleMat);
  rotaryDrum.rotation.z = Math.PI / 2;
  rotaryDrum.position.set(-1.28, 1.84, -2.18);
  chassisPivot.add(rotaryDrum);

  const fanGroup = new THREE.Group();
  fanGroup.position.set(-1.42, 1.84, -2.18);
  for (let b = 0; b < 5; b++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.08), steelMat);
    const ang = (b / 5) * Math.PI * 2;
    blade.position.set(0, Math.cos(ang) * 0.2, Math.sin(ang) * 0.2);
    blade.rotation.x = ang;
    fanGroup.add(blade);
  }
  chassisPivot.add(fanGroup);

  if (isMasterpiece) {
    // Symmetric Twin Rotary Cooling Screen Drum on +X side as well
    const rotaryHousingR = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.54, 0.24, 22), chassisMat);
    rotaryHousingR.rotation.z = Math.PI / 2;
    rotaryHousingR.position.set(1.27, 1.84, -2.18);
    chassisPivot.add(rotaryHousingR);

    const rotaryDrumR = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.26, 22), grilleMat);
    rotaryDrumR.rotation.z = Math.PI / 2;
    rotaryDrumR.position.set(1.28, 1.84, -2.18);
    chassisPivot.add(rotaryDrumR);

    const fanGroupR = new THREE.Group();
    fanGroupR.position.set(1.42, 1.84, -2.18);
    for (let b = 0; b < 5; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.38, 0.08), accentMat);
      const ang = (b / 5) * Math.PI * 2;
      blade.position.set(0, Math.cos(ang) * 0.2, Math.sin(ang) * 0.2);
      blade.rotation.x = ang;
      fanGroupR.add(blade);
    }
    chassisPivot.add(fanGroupR);
  }

  const airIntake = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.52, 14), chassisMat);
  airIntake.position.set(-0.66, 2.52, -2.46);
  chassisPivot.add(airIntake);
  const preCleanerCap = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.15, 14), darkTrimMat);
  preCleanerCap.position.set(-0.66, 2.8, -2.46);
  chassisPivot.add(preCleanerCap);

  const dpfCanister = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.72, 14), darkTrimMat);
  dpfCanister.rotation.x = Math.PI / 2;
  dpfCanister.position.set(0.68, 2.42, -1.85);
  chassisPivot.add(dpfCanister);

  const exhaustCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.74, 2.38, -2.04),
    new THREE.Vector3(0.84, 2.72, -2.18),
    new THREE.Vector3(0.84, isMasterpiece ? 3.38 : 3.16, -2.35),
    new THREE.Vector3(0.92, isMasterpiece ? 3.55 : 3.3, -2.56),
  ]);
  const exhaust = new THREE.Mesh(
    new THREE.TubeGeometry(exhaustCurve, 14, isMasterpiece ? 0.092 : 0.075, 10, false),
    steelMat,
  );
  exhaust.castShadow = true;
  chassisPivot.add(exhaust);

  const exhaustShield = new THREE.Mesh(
    new THREE.CylinderGeometry(isMasterpiece ? 0.135 : 0.115, isMasterpiece ? 0.135 : 0.115, 0.68, 12),
    isMasterpiece ? accentMat : grilleMat,
  );
  exhaustShield.position.set(0.84, 2.76, -2.21);
  exhaustShield.rotation.x = -0.3;
  chassisPivot.add(exhaustShield);

  // Contoured Chrome Exhaust Rain Flap Cap
  const rainFlap = new THREE.Mesh(
    new THREE.CylinderGeometry(isMasterpiece ? 0.105 : 0.088, isMasterpiece ? 0.105 : 0.088, 0.025, 12),
    steelMat,
  );
  rainFlap.position.set(0.94, isMasterpiece ? 3.63 : 3.37, -2.59);
  rainFlap.rotation.x = 0.42;
  chassisPivot.add(rainFlap);

  if (isGiant) {
    const exhaustCurveR = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.74, 2.38, -2.04),
      new THREE.Vector3(-0.84, 2.72, -2.18),
      new THREE.Vector3(-0.84, isMasterpiece ? 3.38 : 3.16, -2.35),
      new THREE.Vector3(-0.92, isMasterpiece ? 3.55 : 3.3, -2.56),
    ]);
    const exhaustR = new THREE.Mesh(
      new THREE.TubeGeometry(exhaustCurveR, 14, isMasterpiece ? 0.092 : 0.075, 10, false),
      steelMat,
    );
    exhaustR.castShadow = true;
    chassisPivot.add(exhaustR);
    const shieldR = new THREE.Mesh(
      new THREE.CylinderGeometry(isMasterpiece ? 0.135 : 0.115, isMasterpiece ? 0.135 : 0.115, 0.68, 12),
      isMasterpiece ? accentMat : grilleMat,
    );
    shieldR.position.set(-0.84, 2.76, -2.21);
    shieldR.rotation.x = -0.3;
    chassisPivot.add(shieldR);
  }

  // Merged Ladders, Anti-Slip Catwalk, Double Handrails & Fire Extinguisher
  const ladderSteelGeos: THREE.BufferGeometry[] = [];
  for (const lx of [-0.18, 0.18]) {
    const rRail = new THREE.CylinderGeometry(0.018, 0.018, 1.48, 6);
    rRail.translate(-1.12 + lx, 1.56, -3.32);
    ladderSteelGeos.push(rRail);
  }
  for (let i = 0; i < 6; i++) {
    const rStep = new THREE.BoxGeometry(0.36, 0.025, 0.045);
    rStep.translate(-1.12, 0.96 + i * 0.24, -3.32);
    ladderSteelGeos.push(rStep);
  }

  const catwalk = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.06, 1.36), grilleMat);
  catwalk.position.set(1.18, 1.98, 1.66);
  chassisPivot.add(catwalk);

  const ladderGroup = new THREE.Group();
  ladderGroup.position.set(1.4, 1.38, 1.02);
  ladderGroup.rotation.z = -0.14;
  for (const lz of [-0.22, 0.22]) {
    const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.38, 8), steelMat);
    rail.position.set(0, 0, lz);
    ladderGroup.add(rail);
  }
  const yellowStepMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });
  for (let i = 0; i < 5; i++) {
    const rung = new THREE.Mesh(
      new THREE.BoxGeometry(0.075, 0.032, 0.44),
      i === 0 ? yellowStepMat : steelMat,
    );
    rung.position.set(0, -0.52 + i * 0.26, 0);
    ladderGroup.add(rung);
  }
  chassisPivot.add(ladderGroup);

  for (const hz of [1.08, 1.66, 2.24]) {
    const post = new THREE.CylinderGeometry(0.02, 0.02, 0.88, 6);
    post.translate(1.4, 2.42, hz);
    ladderSteelGeos.push(post);
  }
  const topRail = new THREE.CylinderGeometry(0.022, 0.022, 1.22, 6);
  topRail.rotateX(Math.PI / 2);
  topRail.translate(1.4, 2.86, 1.66);
  ladderSteelGeos.push(topRail);

  const midRail = new THREE.CylinderGeometry(0.016, 0.016, 1.22, 6);
  midRail.rotateX(Math.PI / 2);
  midRail.translate(1.4, 2.46, 1.66);
  ladderSteelGeos.push(midRail);

  const mergedLadderSteel = mergeGeometries(ladderSteelGeos);
  for (const g of ladderSteelGeos) g.dispose();
  if (mergedLadderSteel) chassisPivot.add(new THREE.Mesh(mergedLadderSteel, steelMat));

  const mergedLatches = mergeGeometries(trimLatchGeos);
  for (const g of trimLatchGeos) g.dispose();
  if (mergedLatches) chassisPivot.add(new THREE.Mesh(mergedLatches, darkTrimMat));

  const mergedAccentRibs = mergeGeometries(accentRibGeos);
  for (const g of accentRibGeos) g.dispose();
  if (mergedAccentRibs) chassisPivot.add(new THREE.Mesh(mergedAccentRibs, accentMat));

  const extinguisherMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.3, metalness: 0.25 });
  const extinguisher = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.36, 10), extinguisherMat);
  extinguisher.position.set(1.36, 2.26, 2.15);
  chassisPivot.add(extinguisher);

  // 2. High-Volume Grain Bunker w/ Inspection Window, Corner Gussets & Lathe Golden Grain Mound
  const hopperBackWall = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.56, 0.08), accentMat);
  hopperBackWall.position.set(0, 2.78, -1.24);
  hopperBackWall.rotation.x = -0.22;
  chassisPivot.add(hopperBackWall);

  // Front grain tank wall with twin steel frame + inspection window
  const hopperFrontFrame = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.16, 0.08), accentMat);
  hopperFrontFrame.position.set(0, 2.6, 0.8);
  hopperFrontFrame.rotation.x = 0.22;
  chassisPivot.add(hopperFrontFrame);
  const hopperFrontTop = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.14, 0.08), accentMat);
  hopperFrontTop.position.set(0, 2.98, 0.88);
  hopperFrontTop.rotation.x = 0.22;
  chassisPivot.add(hopperFrontTop);
  const hopperWindow = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.24, 0.03), glassMat);
  hopperWindow.position.set(0, 2.79, 0.84);
  hopperWindow.rotation.x = 0.22;
  chassisPivot.add(hopperWindow);

  const hopperRibGeos: THREE.BufferGeometry[] = [];
  for (const sx of [-1.06, 1.06]) {
    const sideFlap = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 2.1), accentMat);
    sideFlap.position.set(sx, 2.78, -0.2);
    sideFlap.rotation.z = sx > 0 ? -0.22 : 0.22;
    chassisPivot.add(sideFlap);

    const rimBar = new THREE.BoxGeometry(0.09, 0.055, 2.14);
    rimBar.translate(sx * 1.08, 3.04, -0.2);
    hopperRibGeos.push(rimBar);

    for (const sz of [-1.14, -0.52, 0.12, 0.72]) {
      const rib = new THREE.BoxGeometry(0.05, 0.5, 0.055);
      rib.rotateZ(sx > 0 ? -0.22 : 0.22);
      rib.translate(sx * 1.09, 2.78, sz);
      hopperRibGeos.push(rib);
    }
  }
  const mergedHopperRibs = mergeGeometries(hopperRibGeos);
  for (const g of hopperRibGeos) g.dispose();
  if (mergedHopperRibs) chassisPivot.add(new THREE.Mesh(mergedHopperRibs, darkTrimMat));

  // Glowing Illuminated Side Grain-Tank Sight Glasses (Visible from exterior)
  const tankSightMat = new THREE.MeshStandardMaterial({
    color: 0xfde047,
    emissive: 0xd97706,
    emissiveIntensity: 0.45,
    roughness: 0.18,
  });
  for (const sx of [-1.09, 1.09]) {
    const sgFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.16), darkTrimMat);
    sgFrame.position.set(sx, 2.76, 0.34);
    sgFrame.rotation.z = sx > 0 ? -0.22 : 0.22;
    chassisPivot.add(sgFrame);
    const sgGlass = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.34, 0.1), tankSightMat);
    sgGlass.position.set(sx, 2.76, 0.34);
    sgGlass.rotation.z = sx > 0 ? -0.22 : 0.22;
    chassisPivot.add(sgGlass);
  }

  if (isGiant) {
    // Giant / Masterpiece Flagship Folding Grain Tank Extensions + Overflow Mesh & Corner Struts
    const extBack = new THREE.Mesh(new THREE.BoxGeometry(2.34, isMasterpiece ? 0.64 : 0.48, 0.07), bodyMat);
    extBack.position.set(0, isMasterpiece ? 3.32 : 3.24, -1.38);
    extBack.rotation.x = -0.26;
    chassisPivot.add(extBack);
    const extFront = new THREE.Mesh(new THREE.BoxGeometry(2.34, isMasterpiece ? 0.56 : 0.42, 0.06), grilleMat);
    extFront.position.set(0, isMasterpiece ? 3.32 : 3.26, 0.98);
    extFront.rotation.x = 0.24;
    chassisPivot.add(extFront);
    for (const sx of [-1.18, 1.18]) {
      const extSide = new THREE.Mesh(new THREE.BoxGeometry(0.07, isMasterpiece ? 0.64 : 0.48, 2.34), bodyMat);
      extSide.position.set(sx, isMasterpiece ? 3.32 : 3.24, -0.2);
      extSide.rotation.z = sx > 0 ? -0.24 : 0.24;
      chassisPivot.add(extSide);
      const extCap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 2.38), accentMat);
      extCap.position.set(sx * 1.07, isMasterpiece ? 3.62 : 3.48, -0.2);
      chassisPivot.add(extCap);
    }
    if (isMasterpiece) {
      // Masterpiece Top Gilded Cross-Auger Arch & Twin Hydraulic Lid Struts
      const archCross = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.09, 0.16), accentMat);
      archCross.position.set(0, 3.64, -0.2);
      chassisPivot.add(archCross);
      const backGoldRail = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.07, 0.08), accentMat);
      backGoldRail.position.set(0, 3.63, -1.46);
      chassisPivot.add(backGoldRail);
    }
  }

  // Clean-Grain Elevator Housing on Right Side (-X)
  const grainElevator = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.54, 0.3), darkTrimMat);
  grainElevator.position.set(-0.98, 1.98, 0.38);
  grainElevator.rotation.z = 0.08;
  chassisPivot.add(grainElevator);

  const tankCavity = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.22, 1.88), chassisMat);
  tankCavity.position.set(0, 2.48, -0.2);
  chassisPivot.add(tankCavity);

  const tankFillTube = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 1.68, 10), steelMat);
  tankFillTube.rotation.z = Math.PI / 2;
  tankFillTube.position.set(0, 2.94, -0.2);
  chassisPivot.add(tankFillTube);
  const fillHood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.22, 12), accentMat);
  fillHood.position.set(0, 3.02, -0.2);
  chassisPivot.add(fillHood);

  const grainMat = new THREE.MeshStandardMaterial({
    color: grainTex ? 0xffffff : 0xe4b64e,
    map: grainTex || null,
    bumpMap: grainTex || null,
    bumpScale: 0.04,
    roughness: 0.85,
    metalness: 0.02,
  });
  const grainMoundProfile = [
    new THREE.Vector2(0, 0.62),
    new THREE.Vector2(0.28, 0.56),
    new THREE.Vector2(0.62, 0.38),
    new THREE.Vector2(0.92, 0.14),
    new THREE.Vector2(1.02, 0),
  ];
  const grainMoundGeo = new THREE.LatheGeometry(grainMoundProfile, 16);
  grainMoundGeo.scale(1.05, 1, 1.05);
  const grainFillMesh = new THREE.Mesh(grainMoundGeo, grainMat);
  grainFillMesh.position.set(0, 2.52, -0.2);
  grainFillMesh.visible = false;
  chassisPivot.add(grainFillMesh);

  // 3. Panoramic Wraparound Harvest Cab (Curved Windshield, Swept A-Pillars, Contoured Visor Roof & Pro Cockpit)
  const cabFloor = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.12, 1.6), chassisMat);
  cabFloor.position.set(0, 2.04, 1.72);
  chassisPivot.add(cabFloor);

  const floorMat = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.03, 1.44), cabMatFloor);
  floorMat.position.set(0, 2.11, 1.74);
  chassisPivot.add(floorMat);

  // Curved Sculpted Lower Nose Cowl matching the wraparound windshield arc
  const cabCowlGeo = new THREE.CylinderGeometry(1.46, 1.48, 0.36, 18, 1, true, -0.62, 1.24);
  const cabCowl = new THREE.Mesh(cabCowlGeo, bodyMat);
  cabCowl.position.set(0, 2.0, 1.04);
  chassisPivot.add(cabCowl);

  const cabCowlCapGeo = new THREE.CylinderGeometry(1.46, 1.46, 0.06, 18, 1, false, -0.58, 1.16);
  const cabCowlCap = new THREE.Mesh(cabCowlCapGeo, darkTrimMat);
  cabCowlCap.position.set(0, 2.16, 1.04);
  chassisPivot.add(cabCowlCap);

  const interiorRearTrim = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.38, 0.1), interiorLinerMat);
  interiorRearTrim.position.set(0, 2.28, 1.04);
  chassisPivot.add(interiorRearTrim);

  // Air-Suspension Operator Seat (Bellows + Bolstered Cushion + Lumbar Backrest + Headrest)
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x20252c, roughness: 0.84 });
  const seatBolsterMat = new THREE.MeshStandardMaterial({ color: 0x333c48, roughness: 0.78 });
  const bellows = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.24, 12), hoseMat);
  bellows.position.set(0, 2.22, 1.5);
  chassisPivot.add(bellows);

  const seatBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.48), seatMat);
  seatBase.position.set(0, 2.38, 1.52);
  chassisPivot.add(seatBase);
  for (const sx of [-0.24, 0.24]) {
    const thighBolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.16, 0.46), seatBolsterMat);
    thighBolster.position.set(sx, 2.41, 1.52);
    chassisPivot.add(thighBolster);
  }
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.64, 0.14), seatMat);
  seatBack.position.set(0, 2.74, 1.3);
  seatBack.rotation.x = -0.1;
  chassisPivot.add(seatBack);
  for (const sx of [-0.23, 0.23]) {
    const sideBolster = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.16), seatBolsterMat);
    sideBolster.position.set(sx, 2.74, 1.33);
    sideBolster.rotation.x = -0.1;
    chassisPivot.add(sideBolster);
  }
  const headRest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.19, 0.11), seatBolsterMat);
  headRest.position.set(0, 3.13, 1.27);
  chassisPivot.add(headRest);

  // Left-side (+X) Folding Instructor/Buddy Seat + Cup Holder & Coffee Thermos
  const buddySeat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08, 0.34), seatBolsterMat);
  buddySeat.position.set(0.56, 2.36, 1.46);
  chassisPivot.add(buddySeat);
  const buddyBack = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.38, 0.08), seatMat);
  buddyBack.position.set(0.56, 2.58, 1.28);
  chassisPivot.add(buddyBack);

  const cupHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.09, 10), darkTrimMat);
  cupHolder.position.set(0.58, 2.52, 1.98);
  chassisPivot.add(cupHolder);
  const thermos = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.22, 10), steelMat);
  thermos.position.set(0.58, 2.6, 1.98);
  chassisPivot.add(thermos);

  // Right-hand (-X) CommandARM Ergonomic Console & CMOTION Hydrostat Multifunction Joystick
  const armrestBase = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.78), darkTrimMat);
  armrestBase.position.set(-0.42, 2.56, 1.72);
  chassisPivot.add(armrestBase);

  const armrestPad = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.42), seatBolsterMat);
  armrestPad.position.set(-0.42, 2.66, 1.58);
  chassisPivot.add(armrestPad);

  const switchPanel = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.08, 0.34), chassisMat);
  switchPanel.position.set(-0.43, 2.67, 1.94);
  switchPanel.rotation.x = 0.24;
  chassisPivot.add(switchPanel);

  for (let i = 0; i < 4; i++) {
    const btnCol = i === 0 ? 0x22c55e : i === 1 ? 0x38bdf8 : i === 2 ? 0xf59e0b : 0xef4444;
    const sw = new THREE.Mesh(
      new THREE.BoxGeometry(0.036, 0.024, 0.036),
      new THREE.MeshStandardMaterial({ color: btnCol, emissive: btnCol, emissiveIntensity: 0.7 }),
    );
    sw.position.set(-0.36 - (i % 2) * 0.08, 2.71, 1.84 + Math.floor(i / 2) * 0.08);
    chassisPivot.add(sw);
  }

  const joystickShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.18, 10), chassisMat);
  joystickShaft.position.set(-0.43, 2.76, 2.02);
  joystickShaft.rotation.x = 0.26;
  chassisPivot.add(joystickShaft);

  const joystickGrip = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.095, 0.11), darkTrimMat);
  joystickGrip.position.set(-0.43, 2.84, 2.05);
  joystickGrip.rotation.x = 0.2;
  chassisPivot.add(joystickGrip);

  const thumbBtn = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xf59e0b, emissiveIntensity: 0.6 }),
  );
  thumbBtn.position.set(-0.41, 2.89, 2.03);
  chassisPivot.add(thumbBtn);

  // Primary Live CEBIS Harvest Terminal Monitor (512x256 texture)
  const monitorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.29, 0.045), darkTrimMat);
  monitorHousing.position.set(-0.48, 2.78, 2.2);
  monitorHousing.rotation.y = Math.PI - 0.42;
  monitorHousing.rotation.x = 0.12;
  chassisPivot.add(monitorHousing);

  const dashScreenMat = new THREE.MeshBasicMaterial({
    map: dashboardTex || null,
    color: dashboardTex ? 0xffffff : 0x0f172a,
  });
  const dashboardScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.24), dashScreenMat);
  dashboardScreen.position.set(-0.47, 2.78, 2.18);
  dashboardScreen.rotation.y = Math.PI - 0.42;
  dashboardScreen.rotation.x = 0.12;
  chassisPivot.add(dashboardScreen);

  // Right A-Pillar Multi-Segment Yield & Grain Loss Telemetry Pod
  const aPillarPod = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.36, 0.04), chassisMat);
  aPillarPod.position.set(-0.74, 2.9, 2.28);
  aPillarPod.rotation.y = Math.PI - 0.36;
  chassisPivot.add(aPillarPod);
  for (let b = 0; b < 3; b++) {
    const segCol = b === 0 ? 0x22c55e : b === 1 ? 0xf59e0b : 0x22d3ee;
    const ledBar = new THREE.Mesh(
      new THREE.PlaneGeometry(0.068, 0.075),
      new THREE.MeshBasicMaterial({ color: segCol }),
    );
    ledBar.position.set(-0.73, 2.79 + b * 0.1, 2.265);
    ledBar.rotation.y = Math.PI - 0.36;
    chassisPivot.add(ledBar);
  }

  // Front Sculpted Steering Pedestal + AC Louver Vents + Center Cluster + 3-Spoke Steering Wheel
  const dashPod = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.38, 0.32), darkTrimMat);
  dashPod.position.set(0, 2.46, 2.24);
  chassisPivot.add(dashPod);

  for (const vx of [-0.26, -0.18, 0.18, 0.26]) {
    const vent = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.02, 10), chassisMat);
    vent.rotation.x = Math.PI / 2;
    vent.position.set(vx, 2.6, 2.08);
    chassisPivot.add(vent);
  }

  const miniCluster = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.14), dashScreenMat);
  miniCluster.position.set(0, 2.66, 2.13);
  miniCluster.rotation.y = Math.PI;
  miniCluster.rotation.x = 0.35;
  chassisPivot.add(miniCluster);

  const steerColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.064, 0.5, 10), chassisMat);
  steerColumn.position.set(0, 2.6, 2.08);
  steerColumn.rotation.x = -0.48;
  chassisPivot.add(steerColumn);

  const turnStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.18, 6), chassisMat);
  turnStalk.rotation.z = Math.PI / 2;
  turnStalk.position.set(0.11, 2.71, 2.01);
  chassisPivot.add(turnStalk);

  const steeringWheelPivot = new THREE.Group();
  steeringWheelPivot.position.set(0, 2.78, 1.96);
  steeringWheelPivot.rotation.x = -0.48;
  const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.024, 10, 22), chassisMat);
  wheelRim.rotation.x = Math.PI / 2;
  steeringWheelPivot.add(wheelRim);
  for (const ang of [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3]) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.16), steelMat);
    spoke.position.set(Math.sin(ang) * 0.08, 0, Math.cos(ang) * 0.08);
    spoke.rotation.y = ang;
    steeringWheelPivot.add(spoke);
  }
  const wheelCenterCap = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.035, 12), accentMat);
  steeringWheelPivot.add(wheelCenterCap);
  const spinnerKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.05, 8), darkTrimMat);
  spinnerKnob.position.set(-0.145, 0.03, 0.08);
  steeringWheelPivot.add(spinnerKnob);
  chassisPivot.add(steeringWheelPivot);

  const throttlePedal = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 0.16), steelMat);
  throttlePedal.position.set(-0.18, 2.15, 2.16);
  throttlePedal.rotation.x = 0.35;
  chassisPivot.add(throttlePedal);

  const brakePedal = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.04, 0.16), steelMat);
  brakePedal.position.set(0.06, 2.16, 2.16);
  brakePedal.rotation.x = 0.35;
  chassisPivot.add(brakePedal);

  // Overhead Cab Headliner Console
  const headliner = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.08, 1.48), interiorLinerMat);
  headliner.position.set(0, 3.34, 1.74);
  chassisPivot.add(headliner);

  const overheadPod = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 0.24), darkTrimMat);
  overheadPod.position.set(0, 3.28, 2.28);
  overheadPod.rotation.x = -0.25;
  chassisPivot.add(overheadPod);

  const radioFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.2, 0.06),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8 }),
  );
  radioFace.position.set(-0.28, 3.26, 2.16);
  radioFace.rotation.y = Math.PI;
  radioFace.rotation.x = -0.25;
  chassisPivot.add(radioFace);

  const domeLamp = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.025, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde68a, emissiveIntensity: 0.7 }),
  );
  domeLamp.position.set(0, 3.29, 1.88);
  chassisPivot.add(domeLamp);

  const sunVisor = new THREE.Mesh(
    new THREE.BoxGeometry(1.42, 0.1, 0.02),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, transparent: true, opacity: 0.78 }),
  );
  sunVisor.position.set(0, 3.24, 2.38);
  sunVisor.rotation.x = 0.25;
  chassisPivot.add(sunVisor);

  const innerMirror = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.065, 0.025), darkTrimMat);
  innerMirror.position.set(0.18, 3.19, 2.28);
  chassisPivot.add(innerMirror);
  const innerMirrorFace = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.052), mirrorGlassMat);
  innerMirrorFace.position.set(0.18, 3.19, 2.266);
  innerMirrorFace.rotation.y = Math.PI;
  chassisPivot.add(innerMirrorFace);

  const cockpitCamAnchor = new THREE.Object3D();
  cockpitCamAnchor.position.set(0, 3.02, 1.54);
  chassisPivot.add(cockpitCamAnchor);

  // Curved Panoramic Wraparound Windshield + Sloped Trapezoidal Side Glazing
  const frontGlassGeo = new THREE.CylinderGeometry(1.44, 1.44, 1.24, 18, 1, true, -0.58, 1.16);
  const frontGlass = new THREE.Mesh(frontGlassGeo, glassMat);
  frontGlass.position.set(0, 2.72, 1.04);
  frontGlass.rotation.x = 0.08;
  frontGlass.renderOrder = 6;
  chassisPivot.add(frontGlass);

  const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 1.06), glassMat);
  rearGlass.position.set(0, 2.74, 1.01);
  rearGlass.rotation.y = Math.PI;
  rearGlass.renderOrder = 6;
  chassisPivot.add(rearGlass);

  const sideWinShape = new THREE.Shape();
  sideWinShape.moveTo(-0.62, -0.58);
  sideWinShape.lineTo(0.62, -0.58);
  sideWinShape.lineTo(0.68, 0.58);
  sideWinShape.lineTo(-0.6, 0.58);
  sideWinShape.closePath();
  const sideWinGeo = new THREE.ShapeGeometry(sideWinShape);

  for (const sx of [-0.81, 0.81]) {
    const sideGlass = new THREE.Mesh(sideWinGeo, glassMat);
    sideGlass.position.set(sx, 2.72, 1.66);
    sideGlass.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2;
    sideGlass.renderOrder = 6;
    chassisPivot.add(sideGlass);
  }

  // Swept Curved Corner A-Pillars (TubeGeometry), Slanted Rear Pillars, Door Frame & Dual Mirrors
  for (const sx of [-1, 1]) {
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.8, 2.1, 2.2),
      new THREE.Vector3(sx * 0.81, 2.72, 2.24),
      new THREE.Vector3(sx * 0.79, 3.36, 2.29),
    ]);
    const frontPillar = new THREE.Mesh(
      new THREE.TubeGeometry(aPillarCurve, 10, 0.052, 8, false),
      chassisMat,
    );
    chassisPivot.add(frontPillar);

    const rearPillar = new THREE.Mesh(new THREE.BoxGeometry(0.095, 1.24, 0.1), chassisMat);
    rearPillar.position.set(sx * 0.8, 2.7, 1.02);
    chassisPivot.add(rearPillar);

    const grabHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.42, 6), steelMat);
    grabHandle.position.set(sx * 0.72, 2.74, 2.22);
    chassisPivot.add(grabHandle);

    const mirrorArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.036, 0.036), chassisMat);
    mirrorArm.position.set(sx * 1.04, 3.06, 2.32);
    chassisPivot.add(mirrorArm);

    const mirrorLowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.03, 0.03), chassisMat);
    mirrorLowerArm.position.set(sx * 1.04, 2.76, 2.36);
    chassisPivot.add(mirrorLowerArm);

    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.4, 0.18), darkTrimMat);
    mirrorHead.position.set(sx * 1.26, 2.92, 2.34);
    chassisPivot.add(mirrorHead);

    const mirrorReflector = new THREE.Mesh(new THREE.PlaneGeometry(0.15, 0.36), mirrorGlassMat);
    mirrorReflector.position.set(sx * 1.26, 2.92, 2.248);
    mirrorReflector.rotation.y = Math.PI;
    chassisPivot.add(mirrorReflector);
  }

  // Left (+X) Cab Door Handle Latch
  const cabDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.16), darkTrimMat);
  cabDoorHandle.position.set(0.83, 2.52, 1.44);
  chassisPivot.add(cabDoorHandle);

  // Curved Pantograph Wiper Arm + Blade hugging panoramic glass
  const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.74, 0.03), chassisMat);
  wiperArm.position.set(0.16, 2.54, 2.53);
  wiperArm.rotation.z = 0.36;
  chassisPivot.add(wiperArm);
  const wiperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.56, 0.024), hoseMat);
  wiperBlade.position.set(0.02, 2.78, 2.55);
  wiperBlade.rotation.z = 0.18;
  chassisPivot.add(wiperBlade);

  // Aerodynamic Contoured Cab Roof with Protruding Curved Brow Visor
  const roofShape = new THREE.Shape();
  roofShape.moveTo(-0.92, -0.86);
  roofShape.lineTo(0.92, -0.86);
  roofShape.lineTo(0.9, 0.84);
  roofShape.quadraticCurveTo(0, 1.14, -0.9, 0.84);
  roofShape.closePath();
  const cabRoofGeo = new THREE.ExtrudeGeometry(roofShape, {
    depth: 0.16,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  cabRoofGeo.rotateX(Math.PI / 2);
  const cabRoof = new THREE.Mesh(cabRoofGeo, accentMat);
  cabRoof.position.set(0, 3.49, 1.78);
  cabRoof.castShadow = true;
  chassisPivot.add(cabRoof);

  // Roof HVAC Unit, RTK StarFire GPS Receiver, CB Antenna, Recessed Roof Light Bar & Beacons
  const hvacCondenser = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.11, 0.44), grilleMat);
  hvacCondenser.position.set(0, 3.57, 1.24);
  chassisPivot.add(hvacCondenser);

  const gpsDome = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.14, 14), accentMat);
  gpsDome.position.set(0, 3.57, 2.38);
  chassisPivot.add(gpsDome);
  const gpsCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), bodyMat);
  gpsCap.position.set(0, 3.64, 2.38);
  chassisPivot.add(gpsCap);

  const cbAntenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.014, 0.72, 6), steelMat);
  cbAntenna.position.set(0.74, 3.86, 1.16);
  cbAntenna.rotation.x = -0.14;
  chassisPivot.add(cbAntenna);

  const workLightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe4a0,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const podGeos: THREE.BufferGeometry[] = [];
  const ledGeos: THREE.BufferGeometry[] = [];
  for (const lx of [-0.66, -0.34, 0, 0.34, 0.66]) {
    const zCurve = lx === 0 ? 2.77 : Math.abs(lx) < 0.4 ? 2.74 : 2.66;
    const p = new THREE.BoxGeometry(0.17, 0.085, 0.08);
    p.translate(lx, 3.4, zCurve);
    podGeos.push(p);
    const l = new THREE.BoxGeometry(0.14, 0.06, 0.02);
    l.translate(lx, 3.4, zCurve + 0.045);
    ledGeos.push(l);
  }
  for (const lx of [-0.5, 0.5]) {
    const hl = new THREE.CylinderGeometry(0.088, 0.088, 0.08, 12);
    hl.rotateX(Math.PI / 2);
    hl.translate(lx, 1.66, 2.09);
    ledGeos.push(hl);
  }
  const mergedPods = mergeGeometries(podGeos);
  for (const g of podGeos) g.dispose();
  if (mergedPods) chassisPivot.add(new THREE.Mesh(mergedPods, darkTrimMat));

  const mergedLeds = mergeGeometries(ledGeos);
  for (const g of ledGeos) g.dispose();
  if (mergedLeds) chassisPivot.add(new THREE.Mesh(mergedLeds, workLightMat));

  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xd97706,
    emissiveIntensity: 0.65,
    roughness: 0.2,
  });
  const beaconMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 12), beaconMat);
  beaconMesh.position.set(-0.66, 3.59, 1.98);
  chassisPivot.add(beaconMesh);

  const beaconRight = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.18, 12), beaconMat);
  beaconRight.position.set(0.66, 3.59, 1.98);
  chassisPivot.add(beaconRight);

  // Full-Width Amber Strobe Roof Beacon Bar + Twin Whip RTK Antennas
  const strobeBarHousing = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.08, 0.16), darkTrimMat);
  strobeBarHousing.position.set(0, 3.57, 2.04);
  chassisPivot.add(strobeBarHousing);
  const strobeBarLens = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.055, 0.14), beaconMat);
  strobeBarLens.position.set(0, 3.62, 2.04);
  chassisPivot.add(strobeBarLens);

  for (const ax of [-0.78, 0.78]) {
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.015, 0.96, 6), steelMat);
    whip.position.set(ax, 3.96, 1.24);
    whip.rotation.x = -0.18;
    chassisPivot.add(whip);
    const whipTip = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), beaconMat);
    whipTip.position.set(ax, 4.42, 1.15);
    chassisPivot.add(whipTip);
  }

  if (isMasterpiece) {
    // Executive Crown Crest, Twin Chrome Air Horns, Secondary RTK Dome & Center Amber Strobe
    const centerBeacon = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.115, 0.22, 12), beaconMat);
    centerBeacon.position.set(0, 3.62, 1.94);
    chassisPivot.add(centerBeacon);

    const rtkRight = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.12, 12), accentMat);
    rtkRight.position.set(0.42, 3.57, 2.36);
    chassisPivot.add(rtkRight);

    const crownCrest = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.08, 0.12), accentMat);
    crownCrest.position.set(0, 3.55, 2.62);
    chassisPivot.add(crownCrest);

    for (const hx of [-0.52, 0.52]) {
      const airHorn = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.018, 0.42, 10), steelMat);
      airHorn.rotation.x = Math.PI / 2;
      airHorn.position.set(hx, 3.6, 2.15);
      chassisPivot.add(airHorn);
    }
  }

  // 4. Sculpted Curved Rear Straw Chopper Hood, Spinning Finned Spreaders, Chevron Boards, SMV Emblem & Tail Lights
  const chopperShape = new THREE.Shape();
  chopperShape.moveTo(0.45, 0.36);
  chopperShape.lineTo(-0.36, 0.36);
  chopperShape.quadraticCurveTo(-0.62, 0.16, -0.58, -0.26);
  chopperShape.lineTo(-0.38, -0.28);
  chopperShape.quadraticCurveTo(-0.36, 0.12, 0.45, 0.14);
  chopperShape.closePath();
  const chopperHoodGeo = new THREE.ExtrudeGeometry(chopperShape, {
    depth: 1.82,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  chopperHoodGeo.translate(0, 0, -0.91);
  chopperHoodGeo.rotateY(-Math.PI / 2);
  const chopperHood = new THREE.Mesh(chopperHoodGeo, chassisMat);
  chopperHood.position.set(0, 1.04, -2.96);
  chopperHood.castShadow = true;
  chassisPivot.add(chopperHood);

  for (const vx of [-0.56, -0.18, 0.18, 0.56]) {
    const hoodVane = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.15, 0.54), accentMat);
    hoodVane.position.set(vx, 0.9, -3.18);
    hoodVane.rotation.y = vx * 0.28;
    chassisPivot.add(hoodVane);
  }

  const rearRadiator = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.68, 0.1), grilleMat);
  rearRadiator.position.set(0, 1.66, -3.32);
  chassisPivot.add(rearRadiator);

  // Horizontal Sculpted Radiator Cooling Louver Slats & Side Bumper Guards
  for (let lv = 0; lv < 5; lv++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.03, 0.06), darkTrimMat);
    slat.position.set(0, 1.44 + lv * 0.11, -3.38);
    slat.rotation.x = 0.28;
    chassisPivot.add(slat);
  }
  for (const bx of [-0.82, 0.82]) {
    const rearGuard = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 6), steelMat);
    rearGuard.position.set(bx, 1.66, -3.41);
    chassisPivot.add(rearGuard);
  }

  for (const sx of [-0.46, 0.46]) {
    const discGroup = new THREE.Group();
    discGroup.position.set(sx, 0.8, -2.92);
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16), steelMat);
    discGroup.add(plate);
    for (let v = 0; v < 4; v++) {
      const vane = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.08, 0.03), accentMat);
      const ang = (v / 4) * Math.PI * 2;
      vane.position.set(Math.cos(ang) * 0.18, 0.05, Math.sin(ang) * 0.18);
      vane.rotation.y = -ang + 0.35;
      discGroup.add(vane);
    }
    chassisPivot.add(discGroup);
    chopperMeshes.push(discGroup);
  }

  for (const sx of [-1.04, 1.04]) {
    const chevronSign = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.38, 0.05), chevronMat);
    chevronSign.position.set(sx, 1.48, -3.34);
    chassisPivot.add(chevronSign);
  }

  // Slow-Moving Vehicle (SMV) triangle on rear deck
  const smvMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.25 });
  const smvTri = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.03, 3), smvMat);
  smvTri.rotation.x = Math.PI / 2;
  smvTri.position.set(0, 1.68, -3.38);
  chassisPivot.add(smvTri);

  const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.18, 0.14), hazardMat);
  rearBumper.position.set(0, 1.18, -3.38);
  chassisPivot.add(rearBumper);

  const brakeLights: THREE.Mesh[] = [];
  for (const sx of [-0.74, 0.74]) {
    const tailMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.28,
      roughness: 0.25,
    });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.13, 0.08), tailMat);
    tail.position.set(sx, 1.46, -3.36);
    chassisPivot.add(tail);
    brakeLights.push(tail);
  }

  // 5. Swinging Unloading Auger Turret, Swing Cylinder, Collar Rings, Under-Tube Truss & Rubber Chute
  // Note: augerPivot (-1.14, 2.42, -0.18) with tip at z_local = -2.4 aligns directly with spoutX = h.x - 3.4
  const augerCradle = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.34), darkTrimMat);
  augerCradle.position.set(-1.14, 2.52, -2.18);
  chassisPivot.add(augerCradle);

  const augerPivot = new THREE.Group();
  augerPivot.position.set(-1.14, 2.42, -0.18);

  const augerReachZ = isMasterpiece ? -3.85 : isGiant ? -3.12 : -2.4;
  const turretBase = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.27, 0.36, 14), chassisMat);
  turretBase.position.set(0, -0.06, 0);
  augerPivot.add(turretBase);

  const augerCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.02, 0),
    new THREE.Vector3(0, isMasterpiece ? 0.34 : 0.28, augerReachZ * 0.35),
    new THREE.Vector3(0, isMasterpiece ? 0.44 : 0.36, augerReachZ * 0.9),
    new THREE.Vector3(0, 0.16, augerReachZ),
  ]);
  const tubeRadius = isMasterpiece ? 0.185 : isGiant ? 0.165 : 0.14;
  const augerMesh = new THREE.Mesh(new THREE.TubeGeometry(augerCurve, 22, tubeRadius, 14, false), bodyMat);
  augerMesh.castShadow = true;
  augerPivot.add(augerMesh);

  for (const cz of [augerReachZ * 0.27, augerReachZ * 0.54, augerReachZ * 0.8]) {
    const collar = new THREE.Mesh(
      new THREE.CylinderGeometry(tubeRadius + 0.018, tubeRadius + 0.018, 0.08, 12),
      isMasterpiece ? accentMat : chassisMat,
    );
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, isMasterpiece ? 0.4 : 0.33, cz);
    augerPivot.add(collar);
  }

  const augerHydCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.72, 8), steelMat);
  augerHydCyl.rotation.x = Math.PI / 2 - 0.18;
  augerHydCyl.position.set(0.12, 0.16, -0.52);
  augerPivot.add(augerHydCyl);

  const augerTruss = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.065, isMasterpiece ? 3.15 : isGiant ? 2.42 : 1.82),
    chassisMat,
  );
  augerTruss.position.set(0, 0.18, augerReachZ * 0.49);
  augerTruss.rotation.x = 0.08;
  augerPivot.add(augerTruss);

  const augerStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.06, 0.06, isMasterpiece ? 2.68 : isGiant ? 2.05 : 1.55),
    accentMat,
  );
  augerStripe.position.set(-tubeRadius, isMasterpiece ? 0.4 : 0.33, augerReachZ * 0.6);
  augerPivot.add(augerStripe);

  const dischargeBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.2, 0.46, 12), darkTrimMat);
  dischargeBoot.position.set(0, -0.05, augerReachZ - 0.02);
  dischargeBoot.rotation.x = 0.18;
  augerPivot.add(dischargeBoot);

  const augerLight = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.075, 0.08), workLightMat);
  augerLight.position.set(0, 0.22, augerReachZ + 0.15);
  augerPivot.add(augerLight);

  chassisPivot.add(augerPivot);

  // 6. Pro Cutter Header (Tapered Feeder House, Wobble-Box Drive, C-Profile Trough, Lathe Torpedo Dividers, Serrated Sickle, Fingered Helical Auger, Cam-Track Reel)
  const headerPivot = new THREE.Group();
  headerPivot.position.set(0, 0.56, 2.72);

  // Tapered Extruded Feeder House Throat
  const feederProfile = new THREE.Shape();
  feederProfile.moveTo(-1.02, 0.4);
  feederProfile.lineTo(0.16, 0.08);
  feederProfile.lineTo(0.16, 0.64);
  feederProfile.lineTo(-0.96, 1.12);
  feederProfile.closePath();
  const feederGeo = new THREE.ExtrudeGeometry(feederProfile, {
    depth: 1.44,
    bevelEnabled: true,
    bevelThickness: 0.02,
    bevelSize: 0.02,
    bevelSegments: 1,
  });
  feederGeo.translate(0, 0, -0.72);
  feederGeo.rotateY(-Math.PI / 2);
  const feederHouse = new THREE.Mesh(feederGeo, chassisMat);
  feederHouse.castShadow = true;
  headerPivot.add(feederHouse);

  const feederHood = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.07, 1.18), accentMat);
  feederHood.position.set(0, 0.88, -0.38);
  feederHood.rotation.x = 0.4;
  headerPivot.add(feederHood);

  const feederDriveCase = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.48, 0.86), darkTrimMat);
  feederDriveCase.position.set(0.8, 0.48, -0.42);
  feederDriveCase.rotation.x = 0.28;
  headerPivot.add(feederDriveCase);

  for (const sx of [-0.54, 0.54]) {
    const cylBarrel = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.56, 8), chassisMat);
    cylBarrel.position.set(sx, 0.22, -0.56);
    cylBarrel.rotation.x = 0.65;
    headerPivot.add(cylBarrel);

    const cylRod = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.56, 8), steelMat);
    cylRod.position.set(sx, 0.08, -0.32);
    cylRod.rotation.x = 0.65;
    headerPivot.add(cylRod);

    const hose = new THREE.CatmullRomCurve3([
      new THREE.Vector3(sx * 0.45, 0.68, -0.92),
      new THREE.Vector3(sx * 0.68, 0.48, -0.42),
      new THREE.Vector3(sx * 0.82, 0.34, 0.02),
    ]);
    headerPivot.add(new THREE.Mesh(new THREE.TubeGeometry(hose, 8, 0.024, 6, false), hoseMat));
  }

  // Sculpted C-Profile Extruded Header Trough Pan
  const troughProfile = new THREE.Shape();
  troughProfile.moveTo(0.86, -0.11);
  troughProfile.lineTo(-0.04, -0.11);
  troughProfile.lineTo(-0.14, 0.05);
  troughProfile.lineTo(-0.1, 0.52);
  troughProfile.lineTo(0.04, 0.64);
  troughProfile.lineTo(0.14, 0.62);
  troughProfile.lineTo(0.03, 0.48);
  troughProfile.lineTo(-0.02, 0.06);
  troughProfile.lineTo(0.06, -0.02);
  troughProfile.lineTo(0.86, -0.02);
  troughProfile.closePath();

  const troughGeo = new THREE.ExtrudeGeometry(troughProfile, {
    depth: hdrW,
    bevelEnabled: false,
  });
  troughGeo.translate(0, 0, -hdrW * 0.5);
  troughGeo.rotateY(Math.PI / 2);
  const troughPan = new THREE.Mesh(troughGeo, bodyMat);
  troughPan.castShadow = true;
  troughPan.receiveShadow = true;
  headerPivot.add(troughPan);

  const troughFloorStrip = new THREE.Mesh(new THREE.BoxGeometry(hdrW - 0.16, 0.03, 0.72), steelMat);
  troughFloorStrip.position.set(0, -0.01, 0.46);
  troughFloorStrip.receiveShadow = true;
  headerPivot.add(troughFloorStrip);

  const topScreen = new THREE.Mesh(new THREE.BoxGeometry(hdrW - 0.2, 0.18, 0.06), grilleMat);
  topScreen.position.set(0, 0.71, 0.04);
  topScreen.rotation.x = 0.24;
  headerPivot.add(topScreen);

  if (isMasterpiece) {
    // Tri-Section Articulated Draper Belts + Wing Folding Hydraulic Joints + Wing Contour Gauge Wheels
    const slatGeos: THREE.BufferGeometry[] = [];
    const slatCount = 24;
    for (let s = 0; s < slatCount; s++) {
      const sx = -hdrW * 0.47 + (s / (slatCount - 1)) * (hdrW * 0.94);
      const slat = new THREE.BoxGeometry(0.06, 0.025, 0.68);
      slat.translate(sx, 0.015, 0.46);
      slatGeos.push(slat);
    }
    const mergedSlats = mergeGeometries(slatGeos);
    for (const g of slatGeos) g.dispose();
    if (mergedSlats) headerPivot.add(new THREE.Mesh(mergedSlats, hoseMat));

    for (const wx of [-hdrW * 0.27, hdrW * 0.27]) {
      const wingHinge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.64, 0.24), accentMat);
      wingHinge.position.set(wx, 0.28, -0.02);
      headerPivot.add(wingHinge);

      const wingRam = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.78, 8), steelMat);
      wingRam.rotation.z = Math.PI / 2;
      wingRam.position.set(wx + Math.sign(wx) * 0.28, 0.62, -0.06);
      headerPivot.add(wingRam);
    }

    for (const gx of [-hdrW * 0.42, hdrW * 0.42]) {
      const gaugeArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.26, 0.14), chassisMat);
      gaugeArm.position.set(gx, -0.06, 0.14);
      headerPivot.add(gaugeArm);
      const gaugeWheel = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), tireMat);
      gaugeWheel.rotation.z = Math.PI / 2;
      gaugeWheel.position.set(gx, -0.14, 0.1);
      headerPivot.add(gaugeWheel);
    }
  }

  // Side Wobble-Box Sickle Knife Drive Housing & Pulley (+ symmetric right drive on Masterpiece)
  const wobbleSides = isMasterpiece ? [-1, 1] : [1];
  for (const ws of wobbleSides) {
    const wobbleBox = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.34, 0.36), chassisMat);
    wobbleBox.position.set(ws * (hdrW * 0.5 + 0.14), 0.08, 0.56);
    headerPivot.add(wobbleBox);
    const wobblePulley = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.08, 14), steelMat);
    wobblePulley.rotation.z = Math.PI / 2;
    wobblePulley.position.set(ws * (hdrW * 0.5 + 0.26), 0.22, 0.42);
    headerPivot.add(wobblePulley);
  }

  // Sculpted LatheGeometry Torpedo Crop Dividers
  const torpedoProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.06, 0.14),
    new THREE.Vector2(0.115, 0.34),
    new THREE.Vector2(0.145, 0.58),
    new THREE.Vector2(0.155, 0.92),
    new THREE.Vector2(0.13, 1.06),
  ];
  const torpedoGeo = new THREE.LatheGeometry(torpedoProfile, 12);
  torpedoGeo.rotateX(-Math.PI / 2);

  for (const sx of [-hdrW / 2, hdrW / 2]) {
    const endWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.68, 1.04), accentMat);
    endWall.position.set(sx, 0.23, 0.42);
    endWall.castShadow = true;
    headerPivot.add(endWall);

    const endChevron = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.24, 0.28), chevronMat);
    endChevron.position.set(sx, 0.28, 0.78);
    headerPivot.add(endChevron);

    const endHazard = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.18, 0.46), hazardMat);
    endHazard.position.set(sx, 0.22, 0.34);
    headerPivot.add(endHazard);

    const torpedoDivider = new THREE.Mesh(torpedoGeo, bodyMat);
    torpedoDivider.position.set(sx, -0.02, 1.88);
    torpedoDivider.castShadow = true;
    headerPivot.add(torpedoDivider);

    const guideRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.78, 6), steelMat);
    guideRod.rotation.x = Math.PI / 2 + 0.22;
    guideRod.position.set(sx, 0.2, 1.24);
    headerPivot.add(guideRod);

    const skidBar = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.05, 0.84), steelMat);
    skidBar.position.set(sx, -0.14, 1.12);
    headerPivot.add(skidBar);
  }

  // Serrated Sickle Cutter Bar + Merged Knife Guard Teeth + Auto-Contour Feelers
  const cutterBar = new THREE.Mesh(new THREE.BoxGeometry(hdrW + 0.08, 0.06, 0.24), steelMat);
  cutterBar.position.set(0, -0.1, 0.92);
  headerPivot.add(cutterBar);

  const toothCount = Math.max(18, Math.round(hdrW * 3.8));
  const toothGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < toothCount; i++) {
    const tx = -hdrW * 0.48 + (i / (toothCount - 1)) * (hdrW * 0.96);
    const tg = new THREE.ConeGeometry(0.055, 0.22, 4);
    tg.rotateX(Math.PI / 2);
    tg.rotateZ(Math.PI / 4);
    tg.scale(1, 0.35, 1);
    tg.translate(tx, -0.1, 1.1);
    toothGeos.push(tg);
  }
  const mergedTeethGeo = mergeGeometries(toothGeos);
  for (const g of toothGeos) g.dispose();
  if (mergedTeethGeo) {
    headerPivot.add(new THREE.Mesh(mergedTeethGeo, steelMat));
  }

  // Helical Spiral-Flighted Intake Auger + Center Retractable Feed Fingers
  const intakeAugerGroup = new THREE.Group();
  intakeAugerGroup.position.set(0, 0.22, 0.3);
  const augerDrum = new THREE.Mesh(
    new THREE.CylinderGeometry(0.18, 0.18, hdrW - 0.28, 16),
    darkTrimMat,
  );
  augerDrum.rotation.z = Math.PI / 2;
  intakeAugerGroup.add(augerDrum);

  const halfSpan = (hdrW - 0.45) * 0.5;
  for (const sideSign of [-1, 1]) {
    const spiralPts: THREE.Vector3[] = [];
    const turns = 4.5;
    const steps = 40;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = sideSign * THREE.MathUtils.lerp(halfSpan, 0.26, t);
      const ang = t * turns * Math.PI * 2 * sideSign;
      spiralPts.push(new THREE.Vector3(x, Math.cos(ang) * 0.245, Math.sin(ang) * 0.245));
    }
    const flightGeo = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(spiralPts),
      40,
      0.045,
      8,
      false,
    );
    intakeAugerGroup.add(new THREE.Mesh(flightGeo, steelMat));
  }

  for (let f = 0; f < 6; f++) {
    const fx = -0.35 + (f / 5) * 0.7;
    const ang = (f / 6) * Math.PI * 2;
    const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.28, 6), steelMat);
    finger.position.set(fx, Math.cos(ang) * 0.22, Math.sin(ang) * 0.22);
    finger.rotation.x = ang;
    intakeAugerGroup.add(finger);
  }
  headerPivot.add(intakeAugerGroup);

  // Reel Hydraulic Support Arms + Lift Pistons (plus center / wing supports for Giant & Masterpiece Headers)
  const reelArmPositions = isMasterpiece
    ? [-hdrW * 0.49, -hdrW * 0.24, 0, hdrW * 0.24, hdrW * 0.49]
    : isGiant
      ? [-hdrW * 0.49, 0, hdrW * 0.49]
      : [-hdrW * 0.49, hdrW * 0.49];
  for (const sx of reelArmPositions) {
    const reelArm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.1, 0.96), bodyMat);
    reelArm.position.set(sx, 0.58, 0.44);
    reelArm.rotation.x = -0.22;
    headerPivot.add(reelArm);

    const reelCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 8), chassisMat);
    reelCyl.position.set(sx, 0.42, 0.36);
    reelCyl.rotation.x = 0.72;
    headerPivot.add(reelCyl);

    const reelPiston = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.36, 8), steelMat);
    reelPiston.position.set(sx, 0.54, 0.56);
    reelPiston.rotation.x = 0.72;
    headerPivot.add(reelPiston);
  }

  // Pro Spoked 6-Bar Pick-Up Reel with Circular End-Rings & Merged Wire Tines
  const reelGroup = new THREE.Group();
  reelGroup.position.set(0, 0.66, 0.78);
  const reelAxis = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, hdrW - 0.14, 12),
    steelMat,
  );
  reelAxis.rotation.z = Math.PI / 2;
  reelGroup.add(reelAxis);

  const spokeGeos: THREE.BufferGeometry[] = [];
  const ringXs = isMasterpiece
    ? [-(hdrW - 0.36) * 0.48, -(hdrW - 0.36) * 0.24, 0, (hdrW - 0.36) * 0.24, (hdrW - 0.36) * 0.48]
    : [-(hdrW - 0.36) * 0.48, 0, (hdrW - 0.36) * 0.48];
  for (const hx of ringXs) {
    if (hx !== 0 || isGiant) {
      const endRing = new THREE.TorusGeometry(0.34, 0.022, 6, 20);
      endRing.rotateY(Math.PI / 2);
      endRing.translate(hx, 0, 0);
      spokeGeos.push(endRing);
    }
    for (let i = 0; i < 6; i++) {
      const angle = (i / 6) * Math.PI * 2;
      const spoke = new THREE.BoxGeometry(0.032, 0.34, 0.032);
      spoke.rotateX(-angle);
      spoke.translate(hx, Math.cos(angle) * 0.17, Math.sin(angle) * 0.17);
      spokeGeos.push(spoke);
    }
  }
  const mergedSpokes = mergeGeometries(spokeGeos);
  for (const g of spokeGeos) g.dispose();
  if (mergedSpokes) {
    reelGroup.add(new THREE.Mesh(mergedSpokes, accentMat));
  }

  const barGeos: THREE.BufferGeometry[] = [];
  const tineGeos: THREE.BufferGeometry[] = [];
  const tinePerBar = Math.max(10, Math.round(hdrW * 2.2));
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2;
    const by = Math.cos(angle) * 0.34;
    const bz = Math.sin(angle) * 0.34;
    const bar = new THREE.BoxGeometry(hdrW - 0.24, 0.048, 0.048);
    bar.translate(0, by, bz);
    barGeos.push(bar);

    for (let t = 0; t < tinePerBar; t++) {
      const tx = -hdrW * 0.44 + (t / (tinePerBar - 1)) * (hdrW * 0.88);
      const tg = new THREE.CylinderGeometry(0.01, 0.01, 0.18, 4);
      tg.rotateX(-angle - 0.28);
      tg.translate(tx, by + Math.cos(angle) * 0.078, bz + Math.sin(angle) * 0.078);
      tineGeos.push(tg);
    }
  }
  const mergedBarsGeo = mergeGeometries(barGeos);
  for (const g of barGeos) g.dispose();
  if (mergedBarsGeo) {
    reelGroup.add(new THREE.Mesh(mergedBarsGeo, bodyMat));
  }
  const mergedTinesGeo = mergeGeometries(tineGeos);
  for (const g of tineGeos) g.dispose();
  if (mergedTinesGeo) {
    reelGroup.add(new THREE.Mesh(mergedTinesGeo, steelMat));
  }

  headerPivot.add(reelGroup);
  chassisPivot.add(headerPivot);

  // 7. Heavy Front Drive Wheels (or 3D Triangular Terra-Trac Crawler Tracks on Giant Combine) + Rear Steering Axle
  const wheels: THREE.Object3D[] = [];
  const frontWheelSteerPivots: THREE.Group[] = [];

  if (isGiant) {
    // 3D Triangular Terra-Trac Crawler Track Assemblies (scaled up for Masterpiece + Rear Steerable Crawlers!)
    const trackBeltShape = new THREE.Shape();
    trackBeltShape.moveTo(-1.12, 0.02);
    trackBeltShape.lineTo(1.12, 0.02);
    trackBeltShape.quadraticCurveTo(1.48, 0.06, 1.44, 0.42);
    trackBeltShape.lineTo(0.46, 1.48);
    trackBeltShape.quadraticCurveTo(0, 1.66, -0.46, 1.48);
    trackBeltShape.lineTo(-1.44, 0.42);
    trackBeltShape.quadraticCurveTo(-1.48, 0.06, -1.12, 0.02);
    trackBeltShape.closePath();

    const beltHole = new THREE.Path();
    beltHole.moveTo(-1.04, 0.14);
    beltHole.lineTo(1.04, 0.14);
    beltHole.lineTo(1.26, 0.42);
    beltHole.lineTo(0.32, 1.36);
    beltHole.lineTo(-0.32, 1.36);
    beltHole.lineTo(-1.26, 0.42);
    beltHole.closePath();
    trackBeltShape.holes.push(beltHole);

    const trackBeltGeo = new THREE.ExtrudeGeometry(trackBeltShape, {
      depth: 0.72,
      bevelEnabled: true,
      bevelThickness: 0.02,
      bevelSize: 0.02,
      bevelSegments: 1,
    });
    trackBeltGeo.translate(0, 0, -0.36);
    trackBeltGeo.rotateY(Math.PI / 2);

    const buildTrackPod = (scaleVal: number): THREE.Group => {
      const trackPod = new THREE.Group();
      trackPod.scale.setScalar(scaleVal);

      const belt = new THREE.Mesh(trackBeltGeo, tireMat);
      belt.castShadow = true;
      belt.receiveShadow = true;
      trackPod.add(belt);

      // Heavy Track Beam Carriage
      const beam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 2.05), chassisMat);
      beam.position.set(0, 0.52, 0);
      trackPod.add(beam);
      const strut = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.75, 0.48), bodyMat);
      strut.position.set(0, 0.88, 0);
      trackPod.add(strut);

      // Upper Drive Sprocket Wheel
      const sprocket = makeWheel(0.42, 0.54, accentHex, chassisMat);
      sprocket.position.set(0, 1.18, 0);
      trackPod.add(sprocket);
      wheels.push(sprocket);

      // Front & Rear Tensioner Idlers
      for (const iz of [-1.02, 1.02]) {
        const idler = makeWheel(0.34, 0.52, accentHex, chassisMat);
        idler.position.set(0, 0.42, iz);
        trackPod.add(idler);
        wheels.push(idler);
      }

      // 3 Mid Bogie Road Rollers
      for (const bz of [-0.46, 0, 0.46]) {
        const bogie = makeWheel(0.22, 0.5, accentHex, darkTrimMat);
        bogie.position.set(0, 0.28, bz);
        trackPod.add(bogie);
        wheels.push(bogie);
      }
      return trackPod;
    };

    const frontTrackX = isMasterpiece ? 1.88 : 1.58;
    const frontTrackZ = isMasterpiece ? 1.72 : 1.42;
    const frontTrackScale = isMasterpiece ? 1.24 : 1.0;
    for (const sx of [-frontTrackX, frontTrackX]) {
      const pod = buildTrackPod(frontTrackScale);
      pod.position.set(sx, 0, frontTrackZ);
      root.add(pod);
    }

    const frontAxlePivot = new THREE.Group();
    frontAxlePivot.position.set(0, isMasterpiece ? 0.66 : 0.68, isMasterpiece ? -2.92 : -2.42);
    root.add(frontAxlePivot);

    const rearAxleBeam = new THREE.Mesh(
      new THREE.BoxGeometry(isMasterpiece ? 2.94 : 2.48, 0.19 * cScale, 0.26 * cScale),
      chassisMat,
    );
    frontAxlePivot.add(rearAxleBeam);
    const rearTieRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.035, 0.035, isMasterpiece ? 2.98 : 2.52, 8),
      steelMat,
    );
    rearTieRod.rotation.z = Math.PI / 2;
    rearTieRod.position.set(0, -0.05, -0.16);
    frontAxlePivot.add(rearTieRod);

    for (const sx of [-0.62 * cScale, 0.62 * cScale]) {
      const steerRam = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.58 * cScale, 8), steelMat);
      steerRam.rotation.z = Math.PI / 2;
      steerRam.position.set(sx, -0.06, 0.14);
      frontAxlePivot.add(steerRam);
    }

    for (const sx of isMasterpiece ? [-1.62, 1.62] : [-1.36, 1.36]) {
      const pivot = new THREE.Group();
      pivot.position.set(sx, 0, 0);
      if (isMasterpiece) {
        // Steerable Rear Terra-Trac Mini-Crawlers (True 4-Track Quad-Trac Masterpiece!)
        const rearPod = buildTrackPod(0.72);
        rearPod.position.set(0, -0.66, 0);
        pivot.add(rearPod);
      } else {
        const w = makeWheel(0.68, 0.5, accentHex, tireMat);
        pivot.add(w);
        wheels.push(w);
      }
      frontAxlePivot.add(pivot);
      frontWheelSteerPivots.push(pivot);
    }

    return {
      root,
      chassisPivot,
      frontAxlePivot,
      frontWheelSteerPivots,
      wheels,
      brakeLights,
      steeringWheelPivot,
      throttlePedal,
      brakePedal,
      cockpitCamAnchor,
      dashboardScreen,
      headerPivot,
      reelMesh: reelGroup,
      intakeAugerMesh: intakeAugerGroup,
      chopperMeshes,
      augerPivot,
      grainFillMesh,
      beaconMesh,
    };
  } else {
    for (const sx of [-1.28, 1.28]) {
      const w = makeWheel(0.84, 0.62, accentHex, tireMat);
      w.position.set(sx, 0.84, 1.15);
      root.add(w);
      wheels.push(w);
    }
  }

  const frontAxlePivot = new THREE.Group();
  frontAxlePivot.position.set(0, 0.54, -1.94);
  root.add(frontAxlePivot);

  const rearAxleBeam = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.19 * cScale, 0.26 * cScale), chassisMat);
  frontAxlePivot.add(rearAxleBeam);
  const rearTieRod = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.04, 8), steelMat);
  rearTieRod.rotation.z = Math.PI / 2;
  rearTieRod.position.set(0, -0.05, -0.16);
  frontAxlePivot.add(rearTieRod);

  for (const sx of [-0.62 * cScale, 0.62 * cScale]) {
    const steerRam = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.58 * cScale, 8), steelMat);
    steerRam.rotation.z = Math.PI / 2;
    steerRam.position.set(sx, -0.06, 0.14);
    frontAxlePivot.add(steerRam);
  }

  for (const sx of [-1.08, 1.08]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0, 0);
    const w = makeWheel(0.55, 0.4, accentHex, tireMat);
    pivot.add(w);
    frontAxlePivot.add(pivot);
    frontWheelSteerPivots.push(pivot);
    wheels.push(w);
  }

  return {
    root,
    chassisPivot,
    frontAxlePivot,
    frontWheelSteerPivots,
    wheels,
    brakeLights,
    steeringWheelPivot,
    throttlePedal,
    brakePedal,
    cockpitCamAnchor,
    dashboardScreen,
    headerPivot,
    reelMesh: reelGroup,
    intakeAugerMesh: intakeAugerGroup,
    chopperMeshes,
    augerPivot,
    grainFillMesh,
    beaconMesh,
  };
}

/**
 * High-detail aerodynamic V12 GT Supercar with sculpted wedge body,
 * forged carbon aero kit, glass cockpit, engine bay V12 valve covers,
 * swan-neck rear GT wing, LED lightbar, quad exhausts & multi-spoke wheels.
 */
export function createSupercarGroup(
  colorHex: number,
  accentHex: number,
  shadowTex: THREE.Texture,
  tireTreadTex?: THREE.Texture,
  dashboardTex?: THREE.Texture,
): VehicleRig {
  const root = new THREE.Group();
  addContactShadow(root, 2.55, 5.2, shadowTex);

  const chassisPivot = new THREE.Group();
  root.add(chassisPivot);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: colorHex,
    metalness: 0.72,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x161a20,
    metalness: 0.35,
    roughness: 0.38,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    metalness: 0.88,
    roughness: 0.18,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0xd4dbe5,
    metalness: 0.92,
    roughness: 0.2,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xe11d48,
    metalness: 0.4,
    roughness: 0.28,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0f1f30,
    metalness: 0.18,
    roughness: 0.05,
    transparent: true,
    opacity: 0.62,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    map: tireTreadTex || null,
    roughness: 0.86,
    metalness: 0.06,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xe0f2fe,
    emissiveIntensity: 1.6,
    roughness: 0.1,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xdc2626,
    emissiveIntensity: 1.15,
    roughness: 0.12,
  });
  const interiorMat = new THREE.MeshStandardMaterial({
    color: 0x1e2228,
    roughness: 0.82,
    metalness: 0.08,
  });

  // 1. Sculpted Wedge Supercar Side Profile (Extruded with crisp bevel)
  const bodyShape = new THREE.Shape();
  bodyShape.moveTo(-2.32, 0.2);
  bodyShape.lineTo(2.26, 0.18);
  bodyShape.quadraticCurveTo(2.48, 0.26, 2.38, 0.46);
  bodyShape.lineTo(1.52, 0.72);
  bodyShape.lineTo(0.86, 0.84);
  bodyShape.lineTo(0.18, 1.14);
  bodyShape.lineTo(-0.78, 1.12);
  bodyShape.lineTo(-1.82, 0.92);
  bodyShape.lineTo(-2.38, 0.78);
  bodyShape.lineTo(-2.42, 0.34);
  bodyShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.12,
    bevelSize: 0.06,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -0.86);
  bodyGeo.rotateY(-Math.PI / 2);
  const bodyMesh = new THREE.Mesh(bodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  chassisPivot.add(bodyMesh);

  // Muscular Wide Fender Flares & Sculpted Hood Power Bulge
  const fenderGeo = new THREE.CylinderGeometry(0.46, 0.48, 0.36, 18, 1, false, 0, Math.PI);
  fenderGeo.rotateZ(Math.PI / 2);
  for (const sx of [-0.94, 0.94]) {
    for (const sz of [1.46, -1.36]) {
      const flare = new THREE.Mesh(fenderGeo, paintMat);
      flare.scale.set(1.0, 0.78, sz > 0 ? 1.24 : 1.38);
      flare.position.set(sx, 0.34, sz);
      flare.castShadow = true;
      chassisPivot.add(flare);
    }
    // Deep Side Air Intake Duct + Carbon Skirt Blade
    const sideSkirt = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.07, 2.38), carbonMat);
    sideSkirt.position.set(sx * 1.07, 0.19, 0.05);
    chassisPivot.add(sideSkirt);

    const intakeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.78), carbonMat);
    intakeBlade.position.set(sx * 1.05, 0.56, -0.46);
    chassisPivot.add(intakeBlade);

    const aeroFin = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.88), accentMat);
    aeroFin.position.set(sx * 1.11, 0.24, -0.15);
    chassisPivot.add(aeroFin);
  }

  // Front Carbon Splitter, Aggressive Canards & Recessed Grille Ducts
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.05, 0.54), carbonMat);
  splitter.position.set(0, 0.16, 2.28);
  splitter.castShadow = true;
  chassisPivot.add(splitter);

  const frontDuct = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.18, 0.08), carbonMat);
  frontDuct.position.set(0, 0.29, 2.42);
  chassisPivot.add(frontDuct);

  // Racing Hood Stripe (Gold accent)
  const stripeFront = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.02, 1.48), accentMat);
  stripeFront.position.set(0, 0.71, 1.56);
  stripeFront.rotation.x = 0.19;
  chassisPivot.add(stripeFront);

  // Razor-sharp Dual LED Headlight Blades
  for (const sx of [-0.66, 0.66]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.24), headlightMat);
    hl.position.set(sx, 0.58, 2.15);
    hl.rotation.y = sx > 0 ? -0.34 : 0.34;
    hl.rotation.x = 0.24;
    chassisPivot.add(hl);
  }

  // Teardrop Tinted Glass Canopy & Interior Cockpit Details
  const canopyGeo = new THREE.SphereGeometry(0.84, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.48);
  canopyGeo.scale(0.95, 0.56, 1.62);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, 0.88, -0.02);
  chassisPivot.add(canopy);

  const seatGeo = new THREE.BoxGeometry(0.42, 0.48, 0.44);
  for (const sx of [-0.34, 0.34]) {
    const seat = new THREE.Mesh(seatGeo, interiorMat);
    seat.position.set(sx, 0.68, -0.06);
    seat.rotation.x = -0.22;
    chassisPivot.add(seat);
  }
  const dashScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.32, 0.14),
    new THREE.MeshBasicMaterial({
      map: dashboardTex || null,
      color: dashboardTex ? 0xffffff : 0x38bdf8,
    }),
  );
  dashScreen.position.set(0, 0.79, 0.42);
  dashScreen.rotation.y = Math.PI;
  dashScreen.rotation.x = 0.3;
  chassisPivot.add(dashScreen);

  const steeringWheelPivot = new THREE.Group();
  steeringWheelPivot.position.set(0.34, 0.78, 0.36);
  steeringWheelPivot.rotation.x = -0.28;
  const swRim = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 18), carbonMat);
  swRim.rotation.x = Math.PI / 2;
  steeringWheelPivot.add(swRim);
  chassisPivot.add(steeringWheelPivot);

  const cockpitCamAnchor = new THREE.Object3D();
  cockpitCamAnchor.position.set(0, 1.06, 0.14);
  chassisPivot.add(cockpitCamAnchor);

  // Rear Glass Engine Deck revealing V12 Twin-Bank Valve Covers!
  const engineDeck = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.12), glassMat);
  engineDeck.rotation.x = -Math.PI / 2 - 0.16;
  engineDeck.position.set(0, 1.04, -1.36);
  chassisPivot.add(engineDeck);

  for (const sx of [-0.24, 0.24]) {
    const bank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.14, 0.84), accentMat);
    bank.position.set(sx, 0.9, -1.34);
    bank.rotation.x = 0.16;
    chassisPivot.add(bank);
  }
  const intakePlenum = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.82), carbonMat);
  intakePlenum.position.set(0, 0.94, -1.34);
  intakePlenum.rotation.x = 0.16;
  chassisPivot.add(intakePlenum);

  // Sculpted Swan-Neck Carbon GT Rear Wing Spoiler
  for (const sx of [-0.48, 0.48]) {
    const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.28), carbonMat);
    pylon.position.set(sx, 1.02, -2.02);
    pylon.rotation.x = -0.18;
    chassisPivot.add(pylon);
  }
  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.055, 0.36), carbonMat);
  wingBlade.position.set(0, 1.24, -2.14);
  wingBlade.rotation.x = 0.12;
  wingBlade.castShadow = true;
  chassisPivot.add(wingBlade);

  for (const sx of [-1.07, 1.07]) {
    const endPlate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.26, 0.48), paintMat);
    endPlate.position.set(sx, 1.23, -2.14);
    chassisPivot.add(endPlate);
  }

  // Aggressive Rear Carbon Diffuser, Quad Titanium Exhausts & Full-Width LED Lightbar
  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.28, 0.3), carbonMat);
  diffuser.position.set(0, 0.28, -2.32);
  chassisPivot.add(diffuser);
  for (const fx of [-0.72, -0.36, 0, 0.36, 0.72]) {
    const fin = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.24, 0.38), carbonMat);
    fin.position.set(fx, 0.25, -2.38);
    chassisPivot.add(fin);
  }

  for (const ex of [-0.46, -0.32, 0.32, 0.46]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.22, 12), alloyMat);
    pipe.rotation.x = Math.PI / 2;
    pipe.position.set(ex, 0.4, -2.44);
    chassisPivot.add(pipe);
  }

  const rearLightbar = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.07, 0.08), taillightMat);
  rearLightbar.position.set(0, 0.68, -2.4);
  chassisPivot.add(rearLightbar);
  const brakeLights: THREE.Mesh[] = [rearLightbar];

  // Low-Profile Forged Multi-Spoke Wheels with Red Brake Calipers
  const makeSportWheel = (radius: number, width: number): THREE.Group => {
    const g = new THREE.Group();
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
    tireGeo.rotateZ(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    tire.castShadow = true;
    g.add(tire);

    const rimGeo = new THREE.CylinderGeometry(radius * 0.76, radius * 0.76, width + 0.03, 18);
    rimGeo.rotateZ(Math.PI / 2);
    g.add(new THREE.Mesh(rimGeo, carbonMat));

    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.16, radius * 0.18, width + 0.08, 12),
      accentMat,
    );
    hub.rotation.z = Math.PI / 2;
    g.add(hub);

    // 7 Forged Alloy Spokes
    for (let s = 0; s < 7; s++) {
      const ang = (s / 7) * Math.PI * 2;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.05, radius * 0.64, 0.045),
        alloyMat,
      );
      spoke.position.set(0, Math.cos(ang) * radius * 0.36, Math.sin(ang) * radius * 0.36);
      spoke.rotation.x = ang;
      g.add(spoke);
    }

    // Brake disc & red caliper ring
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.55, 0.16, 0.11), caliperMat);
    caliper.position.set(0, 0.05, radius * 0.44);
    g.add(caliper);
    return g;
  };

  const wheels: THREE.Object3D[] = [];
  const frontWheelSteerPivots: THREE.Group[] = [];

  for (const sx of [-0.94, 0.94]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx, 0.35, 1.46);
    const fw = makeSportWheel(0.35, 0.28);
    pivot.add(fw);
    root.add(pivot);
    frontWheelSteerPivots.push(pivot);
    wheels.push(fw);

    const rw = makeSportWheel(0.37, 0.34);
    rw.position.set(sx, 0.37, -1.36);
    root.add(rw);
    wheels.push(rw);
  }

  return {
    root,
    chassisPivot,
    frontWheelSteerPivots,
    wheels,
    brakeLights,
    steeringWheelPivot,
    cockpitCamAnchor,
    dashboardScreen: dashScreen,
  };
}

export function createImplementGroup(
  kind: ImplementKind,
  colorHex: number,
  accentHex: number,
  workWidth: number,
  shadowTex: THREE.Texture,
  grainTex?: THREE.Texture,
): ImplementRig {
  const root = new THREE.Group();
  const rollingParts: THREE.Object3D[] = [];

  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.35,
    metalness: 0.3,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    roughness: 0.45,
    metalness: 0.25,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.32,
    metalness: 0.8,
  });
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x1c1f24,
    roughness: 0.88,
    metalness: 0.05,
  });

  const drawbar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 1.35), steelMat);
  drawbar.position.set(0, 0.54, 0.85);
  root.add(drawbar);

  const workPivot = new THREE.Group();
  root.add(workPivot);

  if (kind === 'cultivator') {
    addContactShadow(root, workWidth + 0.6, 2.6, shadowTex);

    // 3-point headstock A-frame
    for (const sx of [-0.36, 0.36]) {
      const mast = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.68, 0.08), steelMat);
      mast.position.set(sx * 0.65, 0.88, 0.36);
      mast.rotation.z = sx > 0 ? 0.38 : -0.38;
      workPivot.add(mast);
    }

    const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(workWidth, 0.18, 0.24), bodyMat);
    mainBeam.position.set(0, 0.56, -0.15);
    mainBeam.castShadow = true;
    workPivot.add(mainBeam);

    const secondBeam = new THREE.Mesh(new THREE.BoxGeometry(workWidth * 0.94, 0.14, 0.2), bodyMat);
    secondBeam.position.set(0, 0.56, -0.75);
    secondBeam.castShadow = true;
    workPivot.add(secondBeam);

    // Merged heavy spring tines + sweep shares (1 draw call)
    const tineCount = Math.max(7, Math.round(workWidth * 2));
    const tineGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < tineCount; i++) {
      const tx = -workWidth * 0.46 + (i / (tineCount - 1)) * (workWidth * 0.92);
      const tz = i % 2 === 0 ? -0.15 : -0.75;
      const shank = new THREE.BoxGeometry(0.065, 0.48, 0.09);
      shank.rotateX(0.24);
      shank.translate(tx, 0.33, tz);
      tineGeos.push(shank);
      const share = new THREE.ConeGeometry(0.09, 0.16, 4);
      share.rotateX(-Math.PI / 2 + 0.15);
      share.translate(tx, 0.11, tz + 0.07);
      tineGeos.push(share);
    }
    const mergedTines = mergeGeometries(tineGeos);
    for (const g of tineGeos) g.dispose();
    if (mergedTines) {
      const tineMesh = new THREE.Mesh(mergedTines, steelMat);
      tineMesh.castShadow = true;
      workPivot.add(tineMesh);
    }

    // Rear crumbling cage roller with spiral rings
    const roller = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, workWidth * 0.96, 10),
      accentMat,
    );
    roller.rotation.z = Math.PI / 2;
    roller.position.set(0, 0.26, -1.25);
    roller.castShadow = true;
    workPivot.add(roller);
    rollingParts.push(roller);

    return { root, workPivot, rollingParts };
  }

  if (kind === 'seeder') {
    addContactShadow(root, workWidth + 0.6, 2.8, shadowTex);

    const frame = new THREE.Mesh(new THREE.BoxGeometry(workWidth, 0.16, 0.85), steelMat);
    frame.position.set(0, 0.52, -0.25);
    frame.castShadow = true;
    workPivot.add(frame);

    const hopper = new THREE.Mesh(new THREE.BoxGeometry(workWidth * 0.78, 0.68, 0.92), bodyMat);
    hopper.position.set(0, 0.96, -0.25);
    hopper.castShadow = true;
    workPivot.add(hopper);

    const hopperLid = new THREE.Mesh(new THREE.BoxGeometry(workWidth * 0.8, 0.1, 0.96), accentMat);
    hopperLid.position.set(0, 1.34, -0.25);
    workPivot.add(hopperLid);

    const discCount = Math.max(8, Math.round(workWidth * 2.2));
    for (let i = 0; i < discCount; i++) {
      const dx = -workWidth * 0.45 + (i / (discCount - 1)) * (workWidth * 0.9);
      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.04, 12), steelMat);
      disc.rotation.z = Math.PI / 2;
      disc.position.set(dx, 0.22, -0.65);
      workPivot.add(disc);
      rollingParts.push(disc);
    }

    for (const sx of [-workWidth * 0.46, workWidth * 0.46]) {
      const w = makeWheel(0.36, 0.22, accentHex, tireMat);
      w.position.set(sx, 0.36, -0.2);
      root.add(w);
      rollingParts.push(w);
    }

    return { root, workPivot, rollingParts };
  }

  if (kind === 'weight') {
    addContactShadow(root, 1.6, 1.4, shadowTex);
    drawbar.visible = false;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.56, 0.54), bodyMat);
    frame.position.set(0, 0.48, 0);
    frame.castShadow = true;
    workPivot.add(frame);

    const plateGeos: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 6; i++) {
      const pg = new THREE.BoxGeometry(0.13, 0.64, 0.62);
      pg.translate(-0.42 + i * 0.168, 0.48, 0.04);
      plateGeos.push(pg);
    }
    const mergedPlates = mergeGeometries(plateGeos);
    for (const g of plateGeos) g.dispose();
    if (mergedPlates) {
      const platesMesh = new THREE.Mesh(mergedPlates, bodyMat);
      platesMesh.castShadow = true;
      workPivot.add(platesMesh);
    }

    const hazardBar = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.12, 0.12), accentMat);
    hazardBar.position.set(0, 0.82, 0.24);
    workPivot.add(hazardBar);

    return { root, workPivot, rollingParts };
  }

  addContactShadow(root, 2.9, 5.2, shadowTex);

  const bedChassis = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 3.6), steelMat);
  bedChassis.position.set(0, 0.58, -0.75);
  bedChassis.castShadow = true;
  root.add(bedChassis);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.14, 3.7), bodyMat);
  floor.position.set(0, 0.74, -0.75);
  floor.castShadow = true;
  root.add(floor);

  const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 3.7), accentMat);
  leftWall.position.set(-0.98, 1.32, -0.75);
  leftWall.castShadow = true;
  root.add(leftWall);

  const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.05, 3.7), accentMat);
  rightWall.position.set(0.98, 1.32, -0.75);
  rightWall.castShadow = true;
  root.add(rightWall);

  const frontWall = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.05, 0.12), accentMat);
  frontWall.position.set(0, 1.32, 1.05);
  frontWall.castShadow = true;
  root.add(frontWall);

  const rearGate = new THREE.Mesh(new THREE.BoxGeometry(2.05, 1.02, 0.12), bodyMat);
  rearGate.position.set(0, 1.31, -2.55);
  rearGate.castShadow = true;
  root.add(rearGate);

  // Sculpted crowned grain heap (LatheGeometry stretched to fit trailer bed)
  const grainMat = new THREE.MeshStandardMaterial({
    color: 0xe3b34c,
    map: grainTex || null,
    roughness: 0.88,
    metalness: 0.02,
  });
  const heapProfile = [
    new THREE.Vector2(0, 0.56),
    new THREE.Vector2(0.32, 0.52),
    new THREE.Vector2(0.68, 0.34),
    new THREE.Vector2(0.92, 0.05),
    new THREE.Vector2(0.96, -0.45),
    new THREE.Vector2(0, -0.45),
  ];
  const heapGeo = new THREE.LatheGeometry(heapProfile, 16);
  heapGeo.scale(0.96, 1.0, 1.76);
  const grainFillMesh = new THREE.Mesh(heapGeo, grainMat);
  grainFillMesh.position.set(0, 1.15, -0.75);
  grainFillMesh.visible = false;
  root.add(grainFillMesh);

  for (const sx of [-1.05, 1.05]) {
    for (const sz of [-0.25, -1.35]) {
      const w = makeWheel(0.46, 0.34, 0xd1d5db, tireMat);
      w.position.set(sx, 0.46, sz);
      root.add(w);
      rollingParts.push(w);
    }
  }

  return { root, workPivot, rollingParts, grainFillMesh };
}

export interface AnimalRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headPivot: THREE.Group;
  legPivots: THREE.Group[]; // [FL, FR, RL, RR]
  tailPivot: THREE.Group;
}

export function createCowGroup(variant: number, shadowTex?: THREE.Texture): AnimalRig {
  const root = new THREE.Group();
  const isSimmental = variant % 3 === 2;

  const coatColor = isSimmental ? 0xa65a2a : 0xf5f5f4;
  const patchColor = isSimmental ? 0xf8fafc : 0x1e293b;

  const coatMat = new THREE.MeshStandardMaterial({ color: coatColor, roughness: 0.85 });
  const patchMat = new THREE.MeshStandardMaterial({ color: patchColor, roughness: 0.85 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.9 });
  const snoutMat = new THREE.MeshStandardMaterial({ color: 0xf4b6c2, roughness: 0.68 });
  const hornMat = new THREE.MeshStandardMaterial({ color: 0xe7d8b9, roughness: 0.5 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  if (shadowTex) {
    const shGeo = new THREE.PlaneGeometry(1.55, 2.35);
    shGeo.rotateX(-Math.PI / 2);
    const sh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      }),
    );
    sh.position.y = 0.025;
    root.add(sh);
  }

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 0.94, 0);
  root.add(bodyPivot);

  // Torso barrel + chest + hindquarters
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.96, 8, 12), coatMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.95, 1.0, 1.06);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Coat patches
  const patchPositions: Array<[number, number, number, number, number, number]> = [
    [0.26, 0.14, 0.15, 0.22, 0.24, 0.42],
    [-0.25, 0.08, -0.24, 0.2, 0.26, 0.38],
    [0.18, 0.22, -0.45, 0.24, 0.2, 0.3],
    [0.0, 0.36, 0.22, 0.26, 0.12, 0.32],
  ];
  for (let i = 0; i < patchPositions.length; i++) {
    const [px, py, pz, sx, sy, sz] = patchPositions[(i + variant) % patchPositions.length];
    const p = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), patchMat);
    p.position.set(px, py, pz);
    p.scale.set(sx, sy, sz);
    bodyPivot.add(p);
  }

  // Pink dairy udder
  const udder = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), snoutMat);
  udder.position.set(0, -0.36, -0.34);
  udder.scale.set(1.05, 0.85, 1.15);
  bodyPivot.add(udder);

  // Head & Neck Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.14, 0.68);
  bodyPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.32, 0.48, 10), coatMat);
  neck.rotation.x = Math.PI * 0.32;
  neck.position.set(0, 0.06, 0.16);
  neck.castShadow = true;
  headPivot.add(neck);

  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 0.42), isSimmental ? coatMat : patchMat);
  skull.position.set(0, 0.12, 0.42);
  skull.castShadow = true;
  headPivot.add(skull);

  const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.31, 0.43), patchMat);
  blaze.position.set(0, 0.13, 0.43);
  if (!isSimmental) {
    // White forehead stripe on black head
    headPivot.add(blaze);
  }

  const muzzle = new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.2, 0.22), snoutMat);
  muzzle.position.set(0, 0.04, 0.66);
  muzzle.castShadow = true;
  headPivot.add(muzzle);

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.08, 0.11), patchMat);
    ear.position.set(side * 0.25, 0.22, 0.34);
    ear.rotation.z = side * -0.25;
    headPivot.add(ear);

    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.2, 8), hornMat);
    horn.position.set(side * 0.16, 0.33, 0.33);
    horn.rotation.z = side * -0.55;
    horn.rotation.x = 0.25;
    headPivot.add(horn);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 6), eyeMat);
    eye.position.set(side * 0.175, 0.19, 0.5);
    headPivot.add(eye);
  }

  // Tail Pivot
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.22, -0.82);
  bodyPivot.add(tailPivot);

  const tailCord = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.024, 0.62, 6), coatMat);
  tailCord.position.set(0, -0.3, -0.04);
  tailCord.rotation.x = 0.12;
  tailPivot.add(tailCord);

  const tailTuft = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.16, 7), patchMat);
  tailTuft.position.set(0, -0.62, -0.08);
  tailTuft.rotation.x = Math.PI;
  tailPivot.add(tailTuft);

  // 4 Articulated Legs [FL, FR, RL, RR]
  const legPivots: THREE.Group[] = [];
  const legCoords: Array<[number, number]> = [
    [-0.22, 0.45],
    [0.22, 0.45],
    [-0.23, -0.46],
    [0.23, -0.46],
  ];
  for (let li = 0; li < legCoords.length; li++) {
    const [lx, lz] = legCoords[li];
    const lp = new THREE.Group();
    lp.position.set(lx, -0.2, lz);
    bodyPivot.add(lp);

    const legMat = li === 0 && !isSimmental ? patchMat : coatMat;
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.072, 0.42, 8), legMat);
    upper.position.y = -0.21;
    upper.castShadow = true;
    lp.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.32, 8), coatMat);
    lower.position.y = -0.52;
    lower.castShadow = true;
    lp.add(lower);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.075, 0.09, 8), hoofMat);
    hoof.position.y = -0.7;
    lp.add(hoof);

    legPivots.push(lp);
  }

  return { root, bodyPivot, headPivot, legPivots, tailPivot };
}

export function createHorseGroup(variant: number, shadowTex?: THREE.Texture): AnimalRig {
  const root = new THREE.Group();
  const coatPalette = [
    { body: 0x7c3f1c, mane: 0x1c1917 }, // Bay (To'riq)
    { body: 0xd4a359, mane: 0xfef3c7 }, // Palomino (Saman)
    { body: 0xcbd5e1, mane: 0x334155 }, // Dapple Gray (Kulrang)
    { body: 0x262322, mane: 0x0f172a }, // Black (Qorabayir)
    { body: 0x9a3412, mane: 0x451a03 }, // Chestnut (Jiyron)
  ];
  const palette = coatPalette[variant % coatPalette.length];

  const coatMat = new THREE.MeshStandardMaterial({ color: palette.body, roughness: 0.72 });
  const maneMat = new THREE.MeshStandardMaterial({ color: palette.mane, roughness: 0.92 });
  const hoofMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.85 });
  const blazeMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.8 });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2 });

  if (shadowTex) {
    const shGeo = new THREE.PlaneGeometry(1.45, 2.55);
    shGeo.rotateX(-Math.PI / 2);
    const sh = new THREE.Mesh(
      shGeo,
      new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        opacity: 0.52,
        depthWrite: false,
      }),
    );
    sh.position.y = 0.025;
    root.add(sh);
  }

  const bodyPivot = new THREE.Group();
  bodyPivot.position.set(0, 1.12, 0);
  root.add(bodyPivot);

  // Sleek athletic barrel torso
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.05, 8, 12), coatMat);
  torso.rotation.x = Math.PI / 2;
  torso.scale.set(0.88, 1.0, 1.08);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Muscular chest & croup
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), coatMat);
  chest.position.set(0, 0.03, 0.5);
  chest.scale.set(0.86, 1.02, 0.95);
  bodyPivot.add(chest);

  const croup = new THREE.Mesh(new THREE.SphereGeometry(0.36, 10, 8), coatMat);
  croup.position.set(0, 0.04, -0.5);
  croup.scale.set(0.88, 1.02, 0.95);
  bodyPivot.add(croup);

  // Arched Neck + Head Pivot (rotates cleanly when grazing!)
  const headPivot = new THREE.Group();
  headPivot.position.set(0, 0.16, 0.58);
  bodyPivot.add(headPivot);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 0.78, 10), coatMat);
  neck.position.set(0, 0.34, 0.22);
  neck.rotation.x = 0.48;
  neck.castShadow = true;
  headPivot.add(neck);

  // Flowing neck mane
  const mane = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.74, 0.15), maneMat);
  mane.position.set(0, 0.4, 0.11);
  mane.rotation.x = 0.48;
  headPivot.add(mane);

  // Sculpted Horse Skull & Muzzle
  const skull = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.26, 0.36), coatMat);
  skull.position.set(0, 0.64, 0.46);
  skull.rotation.x = 0.38;
  skull.castShadow = true;
  headPivot.add(skull);

  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.115, 0.32, 10), coatMat);
  muzzle.position.set(0, 0.51, 0.67);
  muzzle.rotation.x = Math.PI * 0.62;
  muzzle.castShadow = true;
  headPivot.add(muzzle);

  if (variant % 2 === 0) {
    const blaze = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.12, 0.34), blazeMat);
    blaze.position.set(0, 0.65, 0.53);
    blaze.rotation.x = 0.38;
    headPivot.add(blaze);
  }

  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.16, 6), coatMat);
    ear.position.set(side * 0.085, 0.82, 0.39);
    ear.rotation.z = side * -0.15;
    ear.rotation.x = 0.2;
    headPivot.add(ear);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), eyeMat);
    eye.position.set(side * 0.12, 0.68, 0.5);
    headPivot.add(eye);
  }

  // Flowing Horse Tail
  const tailPivot = new THREE.Group();
  tailPivot.position.set(0, 0.2, -0.82);
  bodyPivot.add(tailPivot);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.88, 8), maneMat);
  tail.position.set(0, -0.4, -0.12);
  tail.rotation.x = Math.PI - 0.28;
  tail.castShadow = true;
  tailPivot.add(tail);

  // 4 Slim Athletic Legs [FL, FR, RL, RR]
  const legPivots: THREE.Group[] = [];
  const legCoords: Array<[number, number]> = [
    [-0.19, 0.52],
    [0.19, 0.52],
    [-0.2, -0.54],
    [0.2, -0.54],
  ];
  for (const [lx, lz] of legCoords) {
    const lp = new THREE.Group();
    lp.position.set(lx, -0.14, lz);
    bodyPivot.add(lp);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.058, 0.48, 8), coatMat);
    upper.position.y = -0.24;
    upper.castShadow = true;
    lp.add(upper);

    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.044, 0.44, 8), coatMat);
    lower.position.y = -0.68;
    lower.castShadow = true;
    lp.add(lower);

    const hoof = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 0.08, 8), hoofMat);
    hoof.position.y = -0.94;
    lp.add(hoof);

    legPivots.push(lp);
  }

  return { root, bodyPivot, headPivot, legPivots, tailPivot };
}

export function disposeObject3D(
  root: THREE.Object3D,
  preserveTextures?: Set<THREE.Texture>,
): void {
  const seenGeos = new Set<THREE.BufferGeometry>();
  const seenMats = new Set<THREE.Material>();
  const mapKeys = [
    'map',
    'bumpMap',
    'normalMap',
    'roughnessMap',
    'metalnessMap',
    'aoMap',
    'emissiveMap',
    'alphaMap',
  ] as const;

  root.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.geometry && !seenGeos.has(mesh.geometry)) {
      seenGeos.add(mesh.geometry);
      mesh.geometry.dispose();
    }
    if (mesh.material) {
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      for (const m of mats) {
        if (seenMats.has(m)) continue;
        seenMats.add(m);
        const std = m as unknown as Record<string, unknown>;
        for (const key of mapKeys) {
          const tex = std[key];
          if (tex instanceof THREE.Texture && !preserveTextures?.has(tex)) {
            tex.dispose();
          }
        }
        m.dispose();
      }
    }
  });
}
