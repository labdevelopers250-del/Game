import * as THREE from 'three';
import { HatId, PAINT_DEFS } from './types';
import { ProceduralTextures } from './textures';

export interface TruckRig {
  root: THREE.Group;
  bodyGroup: THREE.Group; // leans during turns/braking
  bladePivot: THREE.Group; // rotates with Q/E
  bladeMeshGroup: THREE.Group; // scales X with blade width upgrade
  wheelMeshes: THREE.Mesh[];
  frontWheelPivots: THREE.Group[];
  bodyPaintMaterials: THREE.MeshStandardMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  brakeLightMaterial: THREE.MeshStandardMaterial;
  headlightBulbMaterial: THREE.MeshStandardMaterial;
  headlightBeamLeft: THREE.Mesh;
  headlightBeamRight: THREE.Mesh;
  roofLightBar: THREE.Group;
  roofBeaconLeft: THREE.Mesh;
  roofBeaconRight: THREE.Mesh;
  spotLight: THREE.SpotLight;
  spotTarget: THREE.Object3D;
  hatAnchor: THREE.Group;
  chainMeshes: THREE.Mesh[];
  currentHat: HatId;
  setPaint: (paintId: string) => void;
  setHat: (hatId: HatId) => void;
  applyUpgrades: (bladeTier: number, tiresTier: number, headlightTier: number) => void;
  getBladeWorldWidth: (bladeTier: number) => number;
}

export function getBladeWidthForTier(tier: number): number {
  return [3.8, 4.6, 5.5, 6.4][Math.max(0, Math.min(3, tier - 1))];
}

function createHatMesh(hatId: HatId): THREE.Group {
  const g = new THREE.Group();
  if (hatId === 'none') return g;

  if (hatId === 'beanie') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.55, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0x1e6091, roughness: 0.92, metalness: 0 }),
    );
    dome.position.y = 0.05;
    dome.castShadow = true;
    const cuff = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.14, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff3e0, roughness: 0.95, metalness: 0 }),
    );
    cuff.rotation.x = Math.PI / 2;
    cuff.position.y = 0.06;
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.95, metalness: 0 }),
    );
    pom.position.y = 0.66;
    g.add(dome, cuff, pom);
  } else if (hatId === 'santa') {
    const trim = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.15, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xfaf7f2, roughness: 0.96, metalness: 0 }),
    );
    trim.rotation.x = Math.PI / 2;
    trim.position.y = 0.06;
    const cone = new THREE.Mesh(
      new THREE.ConeGeometry(0.54, 1.05, 14),
      new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.85, metalness: 0 }),
    );
    cone.position.set(0, 0.52, -0.08);
    cone.rotation.x = -0.35;
    cone.castShadow = true;
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.17, 10, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.98, metalness: 0 }),
    );
    pom.position.set(0, 0.96, -0.28);
    g.add(trim, cone, pom);
  } else if (hatId === 'antlers') {
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x5c341d, roughness: 0.78 }),
    );
    band.position.y = 0.07;
    const hornMat = new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.72 });
    for (const side of [-1, 1]) {
      const main = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.09, 0.88, 7), hornMat);
      main.position.set(side * 0.55, 0.44, 0);
      main.rotation.z = side * -0.42;
      main.castShadow = true;
      const tine1 = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.45, 6), hornMat);
      tine1.position.set(side * 0.62, 0.56, 0.12);
      tine1.rotation.set(0.45, 0, side * -0.15);
      const tine2 = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.048, 0.36, 6), hornMat);
      tine2.position.set(side * 0.78, 0.78, -0.04);
      tine2.rotation.z = side * 0.25;
      g.add(main, tine1, tine2);
    }
    const redNose = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, emissive: 0x991b1b, emissiveIntensity: 0.9, roughness: 0.25 }),
    );
    redNose.position.set(0, -0.58, 2.25);
    g.add(band, redNose);
  } else if (hatId === 'tophat') {
    const brim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.68, 0.7, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.65, metalness: 0.1 }),
    );
    brim.position.y = 0.04;
    const crown = new THREE.Mesh(
      new THREE.CylinderGeometry(0.48, 0.44, 0.78, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e2430, roughness: 0.58, metalness: 0.12 }),
    );
    crown.position.y = 0.46;
    crown.castShadow = true;
    const ribbon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.465, 0.46, 0.15, 16),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.75 }),
    );
    ribbon.position.y = 0.18;
    g.add(brim, crown, ribbon);
  } else if (hatId === 'viking') {
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.56, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0x8b95a5, roughness: 0.3, metalness: 0.85 }),
    );
    dome.castShadow = true;
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.08, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xd4a34a, roughness: 0.35, metalness: 0.78 }),
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.04;
    const ivory = new THREE.MeshStandardMaterial({ color: 0xf4eee1, roughness: 0.48, metalness: 0.05 });
    for (const side of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.68, 8), ivory);
      horn.position.set(side * 0.64, 0.36, 0);
      horn.rotation.z = side * -1.05;
      horn.castShadow = true;
      g.add(horn);
    }
    g.add(dome, rim);
  }

  return g;
}

export function createTruckRig(textures: ProceduralTextures): TruckRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // Soft contact shadow directly underneath truck
  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(3.8, 6.2),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.06;
  root.add(shadowPlane);

  const paintMat = new THREE.MeshStandardMaterial({
    color: 0xc84b31,
    roughness: 0.38,
    metalness: 0.18,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xf5b041,
    roughness: 0.42,
    metalness: 0.25,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x262f3d,
    roughness: 0.55,
    metalness: 0.72,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e24,
    roughness: 0.92,
    metalness: 0.02,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0xcad2dd,
    roughness: 0.28,
    metalness: 0.85,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x9ec5e5,
    roughness: 0.12,
    metalness: 0.1,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    emissive: 0x3b2a14,
    emissiveIntensity: 0.35, // cozy faint cabin dash glow
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.woodSiding,
    roughness: 0.86,
    metalness: 0.02,
  });
  const chainMat = new THREE.MeshStandardMaterial({
    color: 0xd9e1ec,
    roughness: 0.32,
    metalness: 0.9,
  });

  const bodyPaintMaterials = [paintMat];
  const accentMaterials = [accentMat];

  // Chassis frame
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.32, 4.1), darkMetal);
  chassis.position.set(0, 0.58, -0.05);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // Hood (sculpted cozy pickup silhouette)
  const hood = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.72, 1.38), paintMat);
  hood.position.set(0, 1.04, 1.24);
  hood.castShadow = true;
  hood.receiveShadow = true;
  bodyGroup.add(hood);

  // Accent hood stripe
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 1.28), accentMat);
  stripe.position.set(0, 1.41, 1.24);
  bodyGroup.add(stripe);

  // Chrome grille
  const grille = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.44, 0.12), rimMat);
  grille.position.set(0, 1.02, 1.94);
  bodyGroup.add(grille);

  // Front bumper
  const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.28, 0.28), darkMetal);
  frontBumper.position.set(0, 0.68, 1.98);
  frontBumper.castShadow = true;
  bodyGroup.add(frontBumper);

  // Cab body
  const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.8, 1.45), paintMat);
  cabLower.position.set(0, 1.08, 0.08);
  cabLower.castShadow = true;
  cabLower.receiveShadow = true;
  bodyGroup.add(cabLower);

  // Cab greenhouse / roof
  const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.72, 1.24), paintMat);
  cabUpper.position.set(0, 1.78, -0.02);
  cabUpper.castShadow = true;
  bodyGroup.add(cabUpper);

  // Windshield (sloped)
  const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.56, 0.12), glassMat);
  windshield.position.set(0, 1.76, 0.62);
  windshield.rotation.x = -0.22;
  bodyGroup.add(windshield);

  // Side windows
  const sideWinGeo = new THREE.BoxGeometry(1.82, 0.48, 0.86);
  const sideWin = new THREE.Mesh(sideWinGeo, glassMat);
  sideWin.position.set(0, 1.78, -0.02);
  bodyGroup.add(sideWin);

  // Rear flatbed walls
  const bedFloor = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.18, 1.72), darkMetal);
  bedFloor.position.set(0, 0.82, -1.42);
  bedFloor.castShadow = true;
  bedFloor.receiveShadow = true;
  bodyGroup.add(bedFloor);

  for (const side of [-1, 1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.58, 1.68), paintMat);
    rail.position.set(side * 0.93, 1.18, -1.42);
    rail.castShadow = true;
    bodyGroup.add(rail);
  }
  const tailgate = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.58, 0.16), paintMat);
  tailgate.position.set(0, 1.18, -2.22);
  tailgate.castShadow = true;
  bodyGroup.add(tailgate);

  // Cozy salt/sand spreader crate in the bed
  const saltBox = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.66, 1.18), woodMat);
  saltBox.position.set(0, 1.24, -1.36);
  saltBox.castShadow = true;
  bodyGroup.add(saltBox);
  const saltHeap = new THREE.Mesh(
    new THREE.SphereGeometry(0.62, 10, 8),
    new THREE.MeshStandardMaterial({ color: 0xecf3fb, roughness: 0.94 }),
  );
  saltHeap.scale.set(1.05, 0.36, 0.88);
  saltHeap.position.set(0, 1.56, -1.36);
  bodyGroup.add(saltHeap);

  // Exhaust stack pipe
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 1.38, 8), rimMat);
  exhaust.position.set(0.92, 1.65, -0.78);
  exhaust.castShadow = true;
  bodyGroup.add(exhaust);

  // Headlights + emissive bulbs + volumetric cones
  const headlightBulbMaterial = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffd27a,
    emissiveIntensity: 2.0,
    roughness: 0.15,
  });
  for (const side of [-1, 1]) {
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.14, 12), headlightBulbMaterial);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(side * 0.68, 1.04, 1.94);
    bodyGroup.add(hl);
  }

  const beamGeo = new THREE.ConeGeometry(1.45, 7.2, 14, 1, true);
  beamGeo.translate(0, -3.6, 0);
  beamGeo.rotateX(-Math.PI / 2);
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xffe4a8,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
  const headlightBeamLeft = new THREE.Mesh(beamGeo, beamMat);
  headlightBeamLeft.position.set(-0.68, 1.02, 2.0);
  const headlightBeamRight = new THREE.Mesh(beamGeo, beamMat);
  headlightBeamRight.position.set(0.68, 1.02, 2.0);
  bodyGroup.add(headlightBeamLeft, headlightBeamRight);

  // Real SpotLight for lighting snow & roads ahead at dusk/night
  const spotLight = new THREE.SpotLight(0xffe0a3, 14, 34, Math.PI * 0.24, 0.62, 1.4);
  spotLight.position.set(0, 1.5, 2.0);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, 0, 14);
  bodyGroup.add(spotLight, spotTarget);
  spotLight.target = spotTarget;

  // Brake / tail lights
  const brakeLightMaterial = new THREE.MeshStandardMaterial({
    color: 0x991b1b,
    emissive: 0xef4444,
    emissiveIntensity: 0.5,
    roughness: 0.3,
  });
  for (const side of [-1, 1]) {
    const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), brakeLightMaterial);
    tl.position.set(side * 0.72, 1.02, -2.31);
    bodyGroup.add(tl);
  }

  // Roof light bar (visible stronger on higher headlight tiers)
  const roofLightBar = new THREE.Group();
  roofLightBar.position.set(0, 2.18, 0.32);
  const barFrame = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.1, 0.18), darkMetal);
  roofLightBar.add(barFrame);
  for (let i = 0; i < 4; i++) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.12, 10), headlightBulbMaterial);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(-0.48 + i * 0.32, 0.08, 0.08);
    roofLightBar.add(lamp);
  }
  roofLightBar.visible = false;
  bodyGroup.add(roofLightBar);

  // Dual amber roof beacons
  const beaconMatL = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.6,
    roughness: 0.25,
  });
  const beaconMatR = beaconMatL.clone();
  const roofBeaconLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 10), beaconMatL);
  roofBeaconLeft.position.set(-0.62, 2.22, -0.34);
  const roofBeaconRight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.18, 10), beaconMatR);
  roofBeaconRight.position.set(0.62, 2.22, -0.34);
  bodyGroup.add(roofBeaconLeft, roofBeaconRight);

  // Hat anchor on top of cab
  const hatAnchor = new THREE.Group();
  hatAnchor.position.set(0, 2.14, -0.02);
  bodyGroup.add(hatAnchor);

  // 4 chunky winter wheels
  const wheelMeshes: THREE.Mesh[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const chainMeshes: THREE.Mesh[] = [];
  const tireGeo = new THREE.CylinderGeometry(0.52, 0.52, 0.44, 16);
  tireGeo.rotateZ(Math.PI / 2);
  const hubGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.47, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const chainGeo = new THREE.TorusGeometry(0.51, 0.045, 6, 12);
  chainGeo.rotateY(Math.PI / 2);

  const wheelPositions: [number, number, number, boolean][] = [
    [-1.04, 0.52, 1.18, true],
    [1.04, 0.52, 1.18, true],
    [-1.04, 0.52, -1.24, false],
    [1.04, 0.52, -1.24, false],
  ];

  wheelPositions.forEach(([x, y, z, isFront]) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);
    const tire = new THREE.Mesh(tireGeo, rubberMat);
    tire.castShadow = true;
    const hub = new THREE.Mesh(hubGeo, rimMat);
    tire.add(hub);
    const chain = new THREE.Mesh(chainGeo, chainMat);
    chain.visible = false;
    tire.add(chain);
    chainMeshes.push(chain);
    pivot.add(tire);
    root.add(pivot);
    wheelMeshes.push(tire);
    if (isFront) frontWheelPivots.push(pivot);
  });

  // Hydraulic A-frame & angling Snowplow Blade
  const bladePivot = new THREE.Group();
  bladePivot.position.set(0, 0.55, 2.24);
  root.add(bladePivot);

  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.72), darkMetal);
  armL.position.set(-0.56, 0.04, 0.24);
  armL.rotation.y = 0.26;
  const armR = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.72), darkMetal);
  armR.position.set(0.56, 0.04, 0.24);
  armR.rotation.y = -0.26;
  bladePivot.add(armL, armR);

  const bladeMeshGroup = new THREE.Group();
  bladeMeshGroup.position.set(0, 0, 0.62);
  bladePivot.add(bladeMeshGroup);

  // Curved steel moldboard extruded horizontally (unit width = 1.0 scaled by tier width)
  const bladeProfile = new THREE.Shape();
  bladeProfile.moveTo(-0.18, -0.44);
  bladeProfile.quadraticCurveTo(0.28, -0.05, 0.08, 0.56);
  bladeProfile.lineTo(-0.08, 0.56);
  bladeProfile.quadraticCurveTo(0.08, -0.02, -0.3, -0.44);
  bladeProfile.closePath();

  const moldGeo = new THREE.ExtrudeGeometry(bladeProfile, {
    depth: 1.0,
    bevelEnabled: false,
    curveSegments: 8,
  });
  moldGeo.center();
  moldGeo.rotateY(Math.PI / 2);

  const moldboardMat = new THREE.MeshStandardMaterial({
    color: 0xe69f1f,
    roughness: 0.34,
    metalness: 0.52,
  });
  const moldboard = new THREE.Mesh(moldGeo, moldboardMat);
  moldboard.position.set(0, 0.08, 0.04);
  moldboard.castShadow = true;
  moldboard.receiveShadow = true;
  bladeMeshGroup.add(moldboard);

  // Top black rubber snow deflector
  const deflector = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.12, 0.14), rubberMat);
  deflector.position.set(0, 0.61, 0.02);
  bladeMeshGroup.add(deflector);

  // Bottom steel scrape lip
  const scrapeLip = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.14, 0.12), rimMat);
  scrapeLip.position.set(0, -0.38, 0.18);
  bladeMeshGroup.add(scrapeLip);

  // Side wing end-plates
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.88, 0.42), darkMetal);
    wing.position.set(side * 0.51, 0.05, 0.12);
    bladeMeshGroup.add(wing);
    // Amber end marker poles (very helpful visual guide while plowing!)
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.72, 6),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xd97706, emissiveIntensity: 0.6 }),
    );
    pole.position.set(side * 0.49, 0.86, 0.04);
    bladeMeshGroup.add(pole);
  }

  let currentHat: HatId = 'none';

  const rig: TruckRig = {
    root,
    bodyGroup,
    bladePivot,
    bladeMeshGroup,
    wheelMeshes,
    frontWheelPivots,
    bodyPaintMaterials,
    accentMaterials,
    brakeLightMaterial,
    headlightBulbMaterial,
    headlightBeamLeft,
    headlightBeamRight,
    roofLightBar,
    roofBeaconLeft,
    roofBeaconRight,
    spotLight,
    spotTarget,
    hatAnchor,
    chainMeshes,
    currentHat,
    setPaint(paintId: string) {
      const def = PAINT_DEFS.find((p) => p.id === paintId) || PAINT_DEFS[0];
      paintMat.color.set(def.hex);
      accentMat.color.set(def.accentHex);
    },
    setHat(hatId: HatId) {
      if (rig.currentHat === hatId) return;
      rig.currentHat = hatId;
      while (hatAnchor.children.length > 0) {
        hatAnchor.remove(hatAnchor.children[0]);
      }
      hatAnchor.add(createHatMesh(hatId));
    },
    applyUpgrades(bladeTier: number, tiresTier: number, headlightTier: number) {
      const w = getBladeWidthForTier(bladeTier);
      bladeMeshGroup.scale.set(w, 1, 1);

      chainMeshes.forEach((m) => {
        m.visible = tiresTier >= 3;
      });

      roofLightBar.visible = headlightTier >= 3;
      const beamScale = 0.85 + (headlightTier - 1) * 0.32;
      headlightBeamLeft.scale.set(beamScale * 0.85, beamScale, beamScale);
      headlightBeamRight.scale.set(beamScale * 0.85, beamScale, beamScale);
      spotLight.distance = 26 + headlightTier * 11;
      spotLight.angle = Math.PI * (0.2 + headlightTier * 0.035);
      beamMat.opacity = 0.09 + headlightTier * 0.035;
    },
    getBladeWorldWidth(bladeTier: number) {
      return getBladeWidthForTier(bladeTier);
    },
  };

  rig.applyUpgrades(1, 1, 1);
  return rig;
}

export type BuildingKind = 'cabin_a' | 'cabin_b' | 'aframe' | 'cafe' | 'store' | 'church' | 'depot';

export interface BuildingBuildResult {
  group: THREE.Group;
  chimneyPos?: THREE.Vector3;
  windowMaterials: THREE.MeshStandardMaterial[];
}

export function createBuildingModel(
  kind: BuildingKind,
  textures: ProceduralTextures,
  tintHex: string,
  roofHex = '#3c4a5c',
): BuildingBuildResult {
  const group = new THREE.Group();
  const windowMaterials: THREE.MeshStandardMaterial[] = [];

  const wallMat = new THREE.MeshStandardMaterial({
    color: tintHex,
    map: kind === 'church' || kind === 'cafe' ? null : textures.woodSiding,
    roughness: 0.84,
    metalness: 0.02,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: '#efe7da',
    roughness: 0.72,
    metalness: 0.04,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    color: roofHex,
    roughness: 0.7,
    metalness: 0.1,
  });
  const snowCapMat = new THREE.MeshStandardMaterial({
    color: 0xeef4fb,
    roughness: 0.92,
    metalness: 0.0,
  });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stoneWall,
    roughness: 0.9,
    metalness: 0.02,
  });
  const winMat = new THREE.MeshStandardMaterial({
    color: 0xffd584,
    emissive: 0xffaa3b,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  windowMaterials.push(winMat);
  const doorMat = new THREE.MeshStandardMaterial({
    color: '#5a3220',
    roughness: 0.78,
  });

  const addWindow = (x: number, y: number, z: number, w: number, h: number, ry = 0) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.18, h + 0.18, 0.16), trimMat);
    const pane = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.2), winMat);
    frame.position.set(x, y, z);
    frame.rotation.y = ry;
    pane.position.set(x, y, z);
    pane.rotation.y = ry;
    group.add(frame, pane);
  };

  let chimneyPos: THREE.Vector3 | undefined;

  if (kind === 'cabin_a' || kind === 'cabin_b') {
    const w = kind === 'cabin_a' ? 6.4 : 5.4;
    const d = kind === 'cabin_a' ? 5.2 : 6.0;
    const h = 3.2;

    const base = new THREE.Mesh(new THREE.BoxGeometry(w + 0.3, 0.5, d + 0.3), stoneMat);
    base.position.y = 0.25;
    base.receiveShadow = true;
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wallMat);
    body.position.y = 0.5 + h / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(base, body);

    // Pitched roof prism via ExtrudeGeometry
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-w / 2 - 0.65, 0);
    roofShape.lineTo(0, 2.55);
    roofShape.lineTo(w / 2 + 0.65, 0);
    roofShape.closePath();
    const roofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 1.0, bevelEnabled: false });
    roofGeo.translate(0, 0, -(d + 1.0) / 2);
    const roof = new THREE.Mesh(roofGeo, roofMat);
    roof.position.y = 0.5 + h - 0.1;
    roof.castShadow = true;
    group.add(roof);

    // Snow blanket on roof
    const snowRoofGeo = new THREE.ExtrudeGeometry(roofShape, { depth: d + 0.86, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 2 });
    snowRoofGeo.translate(0, 0, -(d + 0.86) / 2);
    const snowRoof = new THREE.Mesh(snowRoofGeo, snowCapMat);
    snowRoof.scale.set(0.98, 0.9, 1);
    snowRoof.position.y = 0.5 + h + 0.22;
    snowRoof.receiveShadow = true;
    group.add(snowRoof);

    // Stone chimney
    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 3.4, 0.95), stoneMat);
    chimney.position.set(w * 0.26, 4.7, -d * 0.18);
    chimney.castShadow = true;
    group.add(chimney);
    chimneyPos = new THREE.Vector3(w * 0.26, 6.5, -d * 0.18);

    // Door & glowing windows
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.0, 0.22), doorMat);
    door.position.set(-w * 0.18, 1.5, d / 2 + 0.02);
    group.add(door);
    addWindow(w * 0.22, 2.1, d / 2 + 0.02, 1.15, 1.05);
    addWindow(-w * 0.22, 2.1, -d / 2 - 0.02, 1.15, 1.05);
    addWindow(w * 0.22, 2.1, -d / 2 - 0.02, 1.15, 1.05);
    addWindow(w / 2 + 0.02, 2.1, 0, 1.25, 1.05, Math.PI / 2);
    addWindow(-w / 2 - 0.02, 2.1, 0, 1.25, 1.05, Math.PI / 2);

    // Small front porch overhang
    const porch = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.24, 1.3), snowCapMat);
    porch.position.set(-w * 0.18, 2.85, d / 2 + 0.55);
    group.add(porch);
  } else if (kind === 'aframe') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(6.0, 0.55, 6.6), stoneMat);
    base.position.y = 0.27;
    group.add(base);

    const tri = new THREE.Shape();
    tri.moveTo(-3.1, 0);
    tri.lineTo(0, 6.2);
    tri.lineTo(3.1, 0);
    tri.closePath();
    const aGeo = new THREE.ExtrudeGeometry(tri, { depth: 6.2, bevelEnabled: false });
    aGeo.translate(0, 0, -3.1);
    const body = new THREE.Mesh(aGeo, roofMat);
    body.position.y = 0.45;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const snowA = new THREE.Mesh(aGeo, snowCapMat);
    snowA.scale.set(1.03, 0.94, 0.96);
    snowA.position.y = 0.8;
    group.add(snowA);

    // Front gable glass wall glow
    const glass = new THREE.Mesh(new THREE.BoxGeometry(2.9, 2.5, 0.22), winMat);
    glass.position.set(0, 2.1, 3.05);
    group.add(glass);
    const frameBeam = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.2, 0.3), trimMat);
    frameBeam.position.set(0, 2.3, 3.12);
    group.add(frameBeam);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.85, 2.8, 0.85), stoneMat);
    chimney.position.set(1.25, 4.9, -1.3);
    chimney.castShadow = true;
    group.add(chimney);
    chimneyPos = new THREE.Vector3(1.25, 6.4, -1.3);
  } else if (kind === 'cafe') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.5, 6.6), stoneMat);
    base.position.y = 0.25;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.2, 4.2, 6.2), wallMat);
    body.position.y = 2.6;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(base, body);

    // Warm pitched roof with snow
    const roofShape = new THREE.Shape();
    roofShape.moveTo(-4.7, 0);
    roofShape.lineTo(0, 2.2);
    roofShape.lineTo(4.7, 0);
    roofShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 7.0, bevelEnabled: false });
    rGeo.translate(0, 0, -3.5);
    const roof = new THREE.Mesh(rGeo, roofMat);
    roof.position.y = 4.65;
    roof.castShadow = true;
    const snowRoof = new THREE.Mesh(rGeo, snowCapMat);
    snowRoof.scale.set(0.99, 0.9, 0.98);
    snowRoof.position.y = 4.92;
    group.add(roof, snowRoof);

    // Cozy café awning (alternating red & cream stripes)
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(
        new THREE.BoxGeometry(1.15, 0.14, 1.55),
        new THREE.MeshStandardMaterial({ color: i % 2 === 0 ? 0xb9382c : 0xf6eedf, roughness: 0.78 }),
      );
      seg.position.set(-2.88 + i * 1.15, 2.95, 3.65);
      seg.rotation.x = 0.38;
      group.add(seg);
    }

    // Large glowing bay windows
    addWindow(-2.2, 1.85, 3.12, 2.1, 1.4);
    addWindow(2.2, 1.85, 3.12, 2.1, 1.4);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.15, 0.22), doorMat);
    door.position.set(0, 1.55, 3.1);
    group.add(door);

    // Roof café sign board
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(4.4, 0.85, 0.25),
      new THREE.MeshStandardMaterial({ color: 0x2b1d14, emissive: 0x4b2e16, emissiveIntensity: 0.4, roughness: 0.6 }),
    );
    sign.position.set(0, 4.15, 3.22);
    group.add(sign);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(1.05, 3.2, 1.05), stoneMat);
    chimney.position.set(-2.8, 6.2, -1.5);
    group.add(chimney);
    chimneyPos = new THREE.Vector3(-2.8, 7.9, -1.5);
  } else if (kind === 'store') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.5, 6.4), stoneMat);
    base.position.y = 0.25;
    const body = new THREE.Mesh(new THREE.BoxGeometry(8.6, 4.4, 6.0), wallMat);
    body.position.y = 2.7;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(base, body);

    // Classic western/alpine false-front parapet
    const parapet = new THREE.Mesh(new THREE.BoxGeometry(8.8, 1.2, 0.5), trimMat);
    parapet.position.set(0, 5.2, 2.95);
    const snowCap = new THREE.Mesh(new THREE.BoxGeometry(9.1, 0.35, 6.6), snowCapMat);
    snowCap.position.set(0, 4.95, 0);
    group.add(parapet, snowCap);

    // Front porch overhang
    const overhang = new THREE.Mesh(new THREE.BoxGeometry(8.6, 0.24, 1.65), roofMat);
    overhang.position.set(0, 3.1, 3.6);
    overhang.rotation.x = 0.2;
    group.add(overhang);

    addWindow(-2.5, 1.85, 3.04, 2.0, 1.35);
    addWindow(2.5, 1.85, 3.04, 2.0, 1.35);
    addWindow(0, 4.0, 3.04, 1.3, 0.9);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.15, 0.22), doorMat);
    door.position.set(0, 1.55, 3.04);
    group.add(door);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.6, 0.95), stoneMat);
    chimney.position.set(3.2, 6.0, -1.8);
    group.add(chimney);
    chimneyPos = new THREE.Vector3(3.2, 7.4, -1.8);
  } else if (kind === 'church') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.6, 11.4), stoneMat);
    base.position.y = 0.3;
    const nave = new THREE.Mesh(new THREE.BoxGeometry(6.6, 4.8, 10.6), wallMat);
    nave.position.y = 3.0;
    nave.castShadow = true;
    nave.receiveShadow = true;
    group.add(base, nave);

    const roofShape = new THREE.Shape();
    roofShape.moveTo(-3.9, 0);
    roofShape.lineTo(0, 3.2);
    roofShape.lineTo(3.9, 0);
    roofShape.closePath();
    const rGeo = new THREE.ExtrudeGeometry(roofShape, { depth: 11.4, bevelEnabled: false });
    rGeo.translate(0, 0, -5.7);
    const roof = new THREE.Mesh(rGeo, roofMat);
    roof.position.y = 5.3;
    roof.castShadow = true;
    const snowRoof = new THREE.Mesh(rGeo, snowCapMat);
    snowRoof.scale.set(0.98, 0.9, 0.98);
    snowRoof.position.y = 5.65;
    group.add(roof, snowRoof);

    // Tall steeple tower
    const tower = new THREE.Mesh(new THREE.BoxGeometry(3.0, 5.2, 3.0), wallMat);
    tower.position.set(0, 7.2, 3.2);
    tower.castShadow = true;
    const spire = new THREE.Mesh(new THREE.ConeGeometry(2.05, 5.4, 4), roofMat);
    spire.position.set(0, 12.4, 3.2);
    spire.rotation.y = Math.PI / 4;
    spire.castShadow = true;
    const finial = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.35, 0.18), trimMat);
    finial.position.set(0, 15.6, 3.2);
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.16, 0.16), trimMat);
    crossBar.position.set(0, 15.85, 3.2);
    group.add(tower, spire, finial, crossBar);

    // Warm arched windows along sides
    for (const z of [-2.8, 0, 2.8]) {
      addWindow(3.32, 3.0, z, 1.05, 1.9, Math.PI / 2);
      addWindow(-3.32, 3.0, z, 1.05, 1.9, Math.PI / 2);
    }
    addWindow(0, 7.6, 4.72, 1.0, 1.4);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.4, 0.24), doorMat);
    door.position.set(0, 1.75, 5.32);
    group.add(door);
  } else if (kind === 'depot') {
    const base = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.45, 7.2), stoneMat);
    base.position.y = 0.22;
    const body = new THREE.Mesh(new THREE.BoxGeometry(9.6, 4.2, 6.8), wallMat);
    body.position.y = 2.55;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(base, body);

    const roof = new THREE.Mesh(new THREE.BoxGeometry(10.4, 0.5, 7.6), roofMat);
    roof.position.y = 4.85;
    const snowTop = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.35, 7.3), snowCapMat);
    snowTop.position.y = 5.22;
    group.add(roof, snowTop);

    // Double garage bay doors
    for (const x of [-2.3, 2.3]) {
      const bay = new THREE.Mesh(
        new THREE.BoxGeometry(3.2, 2.9, 0.2),
        new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.65, metalness: 0.3 }),
      );
      bay.position.set(x, 1.9, 3.42);
      group.add(bay);
      addWindow(x, 2.8, 3.46, 2.2, 0.55);
    }

    const clock = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 0.65, 0.2, 16),
      new THREE.MeshStandardMaterial({ color: 0xfff5d8, emissive: 0xffd178, emissiveIntensity: 0.8 }),
    );
    clock.rotation.x = Math.PI / 2;
    clock.position.set(0, 4.05, 3.46);
    group.add(clock);

    const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.5, 0.95), stoneMat);
    chimney.position.set(-3.8, 6.1, -2.0);
    group.add(chimney);
    chimneyPos = new THREE.Vector3(-3.8, 7.4, -2.0);
  }

  return { group, chimneyPos, windowMaterials };
}

export function createStreetLamp(textures: ProceduralTextures): {
  group: THREE.Group;
  bulbMat: THREE.MeshStandardMaterial;
  haloMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();
  const postMat = new THREE.MeshStandardMaterial({ color: 0x26303e, roughness: 0.5, metalness: 0.72 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 4.4, 8), postMat);
  pole.position.y = 2.2;
  pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.12, 0.12), postMat);
  arm.position.set(0.42, 4.3, 0);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.28, 6), postMat);
  cap.position.set(0.76, 4.22, 0);
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffedc2,
    emissive: 0xffb84d,
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), bulbMat);
  bulb.position.set(0.76, 3.98, 0);

  const haloMat = new THREE.MeshBasicMaterial({
    map: textures.lightHalo,
    transparent: true,
    depthWrite: false,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
  });
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), haloMat);
  halo.rotation.x = -Math.PI / 2;
  halo.position.set(0.76, 0.12, 0);

  group.add(pole, arm, cap, bulb, halo);
  return { group, bulbMat, haloMat };
}

export function createSnowman(): THREE.Group {
  const g = new THREE.Group();
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf1f5fa, roughness: 0.94 });
  const bottom = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), snowMat);
  bottom.position.y = 0.45;
  bottom.castShadow = true;
  const mid = new THREE.Mesh(new THREE.SphereGeometry(0.4, 10, 8), snowMat);
  mid.position.y = 1.1;
  mid.castShadow = true;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), snowMat);
  head.position.y = 1.62;
  head.castShadow = true;
  const scarf = new THREE.Mesh(
    new THREE.TorusGeometry(0.28, 0.075, 6, 12),
    new THREE.MeshStandardMaterial({ color: 0xc83e32, roughness: 0.85 }),
  );
  scarf.rotation.x = Math.PI / 2;
  scarf.position.y = 1.38;
  const nose = new THREE.Mesh(
    new THREE.ConeGeometry(0.06, 0.28, 6),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.6 }),
  );
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, 1.62, 0.34);
  g.add(bottom, mid, head, scarf, nose);
  return g;
}
