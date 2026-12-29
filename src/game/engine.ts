import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AudioSettings,
  FloatingPopup,
  GameScreen,
  HAT_DEFS,
  HatId,
  HudSnapshot,
  LevelDef,
  LevelResult,
  PAINT_DEFS,
  SaveData,
  UPGRADE_DEFS,
  UpgradeKey,
} from './types';
import { LEVELS } from './levels';
import { createDefaultSave, loadSave, writeSave } from './storage';
import { WinterAudio } from './audio';
import { createProceduralTextures, ProceduralTextures } from './textures';
import {
  BuildingBuildResult,
  createBuildingModel,
  createSnowman,
  createStreetLamp,
  createTruckRig,
  getBladeWidthForTier,
  TruckRig,
} from './models';
import {
  BUILDINGS,
  buildColliders,
  ColliderBox,
  FENCES,
  generateTreePlacements,
  isInsidePond,
  LAMPS,
  PLAZA_CENTER,
  POND,
  SNOWMEN_POS,
  SPAWN_POINT,
  STREETS,
  WORLD_HALF_X,
  WORLD_HALF_Z,
} from './townLayout';
import { SnowGrid } from './snowGrid';

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  kind: 'snow' | 'spark' | 'smoke' | 'boost';
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSaveUpdate: (save: SaveData) => void;
  onPopup: (popup: FloatingPopup) => void;
}

export class SnowboundEngine {
  private readonly container: HTMLElement;
  private readonly callbacks: EngineCallbacks;
  private readonly isSoftwareGl: boolean;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly textures: ProceduralTextures;
  private readonly audio: WinterAudio;
  private readonly snowGrid: SnowGrid;
  private readonly truck: TruckRig;

  // Lighting rig
  private readonly sunLight: THREE.DirectionalLight;
  private readonly hemiLight: THREE.HemisphereLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly fog: THREE.FogExp2;
  private readonly windowMats: THREE.MeshStandardMaterial[] = [];
  private readonly lampBulbMats: THREE.MeshStandardMaterial[] = [];
  private readonly lampHaloMats: THREE.MeshBasicMaterial[] = [];
  private readonly chimneyWorldPositions: THREE.Vector3[] = [];
  private readonly colliders: ColliderBox[];

  // Particles & falling snow
  private readonly maxParticles = 320;
  private readonly particles: Particle[] = [];
  private readonly particlePoints: THREE.Points;
  private readonly particlePositions: Float32Array;
  private readonly particleColors: Float32Array;

  private readonly snowFlakeCount = 900;
  private readonly fallingSnow: THREE.Points;
  private readonly fallingSnowPos: Float32Array;
  private readonly fallingSnowVel: Float32Array;

  // Save & state
  private save: SaveData;
  private screen: GameScreen = GameScreen.TITLE;
  private previousScreenBeforeShop: GameScreen = GameScreen.TITLE;
  private currentLevel: LevelDef = LEVELS[0];
  private levelResult: LevelResult | null = null;

  // Truck physics state
  private truckX = SPAWN_POINT.x;
  private truckZ = SPAWN_POINT.z;
  private truckYaw = SPAWN_POINT.rotY;
  private velX = 0;
  private velZ = 0;
  private angularVel = 0;
  private steerVisual = 0;
  private bladeAngle = 0; // radians (-0.56..0.56)
  private wheelSpin = 0;
  private boostAmount = 1; // 0..1
  private isDrifting = false;
  private driftIntensity = 0;
  private lastPlowAmount = 0;
  private hitstopTimer = 0;
  private shakeIntensity = 0;
  private beaconTimer = 0;
  private hornCooldown = 0;

  // Level scoring & combo state
  private timeLeft = LEVELS[0].timeLimit;
  private runCoins = 0;
  private snowCoinsAccum = 0;
  private snowCoinsEarned = 0;
  private comboCoinsEarned = 0;
  private streetCoinsEarned = 0;
  private comboMultiplier = 1;
  private comboPoints = 0;
  private comboTimer = 0; // seconds remaining
  private readonly comboMaxTime = 2.9;
  private comboSnowAccum = 0;
  private bestCombo = 1;
  private snowfallTimer = 0;
  private smokeTimer = 0;
  private popupSeq = 1;

  // Camera smoothing
  private camTargetX = 0;
  private camTargetZ = 0;
  private camZoom = 22;
  private camOrbitAngle = Math.PI * 0.25;
  private timeOfDay = 0.68;

  // Input state
  private keys = new Set<string>();
  private touchInput = {
    throttle: 0,
    steer: 0,
    handbrake: false,
    boost: false,
    bladeLeft: false,
    bladeRight: false,
  };
  private keyDownHandler: (e: KeyboardEvent) => void;
  private keyUpHandler: (e: KeyboardEvent) => void;
  private blurHandler: () => void;
  private resizeHandler: () => void;
  private contextLostHandler: (e: Event) => void;
  private contextRestoredHandler: () => void;

  // Loop
  private frameId = 0;
  private lastTime = 0;
  private hudTimer = 0;
  private disposed = false;

  // Minimap ref
  private minimapCanvasRef: HTMLCanvasElement | null = null;

  // Pre-allocated scratch vectors (zero GC in loop)
  private readonly _v3 = new THREE.Vector3();
  private readonly _projV3 = new THREE.Vector3();
  private readonly _colorDaySky = new THREE.Color('#8ec5e8');
  private readonly _colorDawnSky = new THREE.Color('#e3a787');
  private readonly _colorDuskSky = new THREE.Color('#47527c');
  private readonly _colorNightSky = new THREE.Color('#131e36');
  private readonly _colorWork = new THREE.Color();
  private readonly _colorGroundDay = new THREE.Color('#c8d9eb');
  private readonly _colorGroundNight = new THREE.Color('#1b2a47');
  private readonly _colorSunDay = new THREE.Color('#fff2d6');
  private readonly _colorSunDusk = new THREE.Color('#ffaa6b');
  private readonly _colorMoon = new THREE.Color('#9fc4ff');

  constructor(container: HTMLElement, callbacks: EngineCallbacks) {
    this.container = container;
    this.callbacks = callbacks;
    this.save = loadSave();
    this.audio = new WinterAudio(this.save.audio);
    this.colliders = buildColliders();

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2('#243352', 0.0046);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color('#243352');

    // Environment map via RoomEnvironment + PMREMGenerator (always enabled)
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Orthographic isometric camera
    const aspect = w / h;
    this.camera = new THREE.OrthographicCamera(
      -this.camZoom * aspect,
      this.camZoom * aspect,
      this.camZoom,
      -this.camZoom,
      0.5,
      360,
    );
    this.updateCameraTransform(true);

    this.textures = createProceduralTextures(this.renderer.capabilities.getMaxAnisotropy());

    // 3-point cozy lighting rig
    this.hemiLight = new THREE.HemisphereLight('#8cb6e8', '#2a3752', 0.72);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight('#ffb978', 1.6);
    this.sunLight.position.set(42, 58, 28);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    const d = 52;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 160;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.fillLight = new THREE.DirectionalLight('#7ea8e8', 0.48);
    this.fillLight.position.set(-40, 26, -32);
    this.scene.add(this.fillLight);

    // Build terrain, roads, pond, buildings, trees, mountains
    this.buildWorld();

    // Build grid-based 3D snow clearing system
    this.snowGrid = new SnowGrid();
    this.scene.add(this.snowGrid.mesh);

    // Build hero snowplow truck
    this.truck = createTruckRig(this.textures);
    this.scene.add(this.truck.root);
    this.syncTruckCosmeticsAndUpgrades();
    this.resetTruckPosition();

    // Build particle system (spray / sparks / smoke / boost)
    this.particlePositions = new Float32Array(this.maxParticles * 3);
    this.particleColors = new Float32Array(this.maxParticles * 3);
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
    pGeo.setAttribute('color', new THREE.BufferAttribute(this.particleColors, 3));
    const pMat = new THREE.PointsMaterial({
      size: 0.95,
      map: this.textures.softPuff,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.particlePoints = new THREE.Points(pGeo, pMat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);

    // Build falling snow system
    this.fallingSnowPos = new Float32Array(this.snowFlakeCount * 3);
    this.fallingSnowVel = new Float32Array(this.snowFlakeCount * 3);
    for (let i = 0; i < this.snowFlakeCount; i++) {
      this.fallingSnowPos[i * 3] = (Math.random() - 0.5) * 110;
      this.fallingSnowPos[i * 3 + 1] = Math.random() * 44;
      this.fallingSnowPos[i * 3 + 2] = (Math.random() - 0.5) * 110;
      this.fallingSnowVel[i * 3] = -0.8 - Math.random() * 1.4;
      this.fallingSnowVel[i * 3 + 1] = -3.6 - Math.random() * 2.8;
      this.fallingSnowVel[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }
    const sfGeo = new THREE.BufferGeometry();
    sfGeo.setAttribute('position', new THREE.BufferAttribute(this.fallingSnowPos, 3));
    const sfMat = new THREE.PointsMaterial({
      size: 0.62,
      map: this.textures.snowflake,
      color: 0xffffff,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.fallingSnow = new THREE.Points(sfGeo, sfMat);
    this.fallingSnow.frustumCulled = false;
    this.scene.add(this.fallingSnow);

    this.applyLightingForTime(this.timeOfDay);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Input listeners
    this.keyDownHandler = (e: KeyboardEvent) => {
      this.audio.unlock();
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        e.preventDefault();
      }
      const wasDown = this.keys.has(code);
      this.keys.add(code);

      if (!wasDown) {
        this.handleEdgeKey(code);
      }
    };
    this.keyUpHandler = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };
    this.blurHandler = () => {
      this.keys.clear();
    };
    this.resizeHandler = () => this.onResize();
    this.contextLostHandler = (e: Event) => {
      e.preventDefault();
      this.cancelFrame();
    };
    this.contextRestoredHandler = () => {
      this.lastTime = performance.now();
      this.scheduleNextTick();
    };

    window.addEventListener('keydown', this.keyDownHandler);
    window.addEventListener('keyup', this.keyUpHandler);
    window.addEventListener('blur', this.blurHandler);
    window.addEventListener('resize', this.resizeHandler);
    this.renderer.domElement.addEventListener('webglcontextlost', this.contextLostHandler);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.contextRestoredHandler);

    // Emit initial state & save
    this.callbacks.onSaveUpdate({ ...this.save });
    this.emitHud();

    this.lastTime = performance.now();
    this.scheduleNextTick();
  }

  private handleEdgeKey(code: string): void {
    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }
    if (code === 'KeyH' && this.screen === GameScreen.PLAYING) {
      if (this.hornCooldown <= 0) {
        this.audio.playHorn();
        this.hornCooldown = 0.55;
        this.spawnPopup('HONK!', undefined, 'amber');
      }
      return;
    }
    if (code === 'KeyR' && this.screen === GameScreen.PLAYING) {
      this.resetTruckPosition();
      this.spawnPopup('Truck Reset', undefined, 'ice');
      return;
    }
    if (code === 'Escape') {
      if (this.screen === GameScreen.PLAYING) {
        this.setScreen(GameScreen.PAUSED);
      } else if (this.screen === GameScreen.PAUSED) {
        this.setScreen(GameScreen.PLAYING);
      } else if (this.screen === GameScreen.SHOP) {
        this.closeShop();
      }
      return;
    }
    if ((code === 'Enter' || code === 'Space') && this.screen === GameScreen.TITLE) {
      this.startLevel(Math.min(this.save.unlockedLevel, LEVELS.length));
    }
  }

  private buildWorld(): void {
    // 1. Extensive surrounding valley ground (fades smoothly into fog — no rectangular floating edge!)
    const groundGeo = new THREE.PlaneGeometry(460, 460);
    const groundMat = new THREE.MeshStandardMaterial({
      color: 0xe2ecf7,
      map: this.textures.snowGround,
      roughness: 0.94,
      metalness: 0.0,
    });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    ground.receiveShadow = true;
    this.scene.add(ground);

    // 2. Wet asphalt road network sitting at y = 0.04
    const asphaltMat = new THREE.MeshStandardMaterial({
      color: 0x3b4454,
      map: this.textures.asphalt,
      roughness: 0.62,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const dashMat = new THREE.MeshBasicMaterial({
      color: 0xf4c453,
      transparent: true,
      opacity: 0.72,
    });

    for (const s of STREETS) {
      const dx = s.x2 - s.x1;
      const dz = s.z2 - s.z1;
      const len = Math.hypot(dx, dz) + s.width;
      const roadGeo = new THREE.PlaneGeometry(Math.abs(dz) < 0.01 ? len : s.width, Math.abs(dz) < 0.01 ? s.width : len);
      const road = new THREE.Mesh(roadGeo, asphaltMat);
      road.rotation.x = -Math.PI / 2;
      road.position.set((s.x1 + s.x2) / 2, 0.04, (s.z1 + s.z2) / 2);
      road.receiveShadow = true;
      this.scene.add(road);

      // Subtle dashed centerline on cleared asphalt
      const count = Math.floor((len - 10) / 5.5);
      const horiz = Math.abs(dz) < 0.01;
      for (let i = 0; i < count; i++) {
        const offset = -len / 2 + 6 + i * 5.5;
        const dash = new THREE.Mesh(
          new THREE.PlaneGeometry(horiz ? 2.4 : 0.24, horiz ? 0.24 : 2.4),
          dashMat,
        );
        dash.rotation.x = -Math.PI / 2;
        dash.position.set(
          (s.x1 + s.x2) / 2 + (horiz ? offset : 0),
          0.048,
          (s.z1 + s.z2) / 2 + (horiz ? 0 : offset),
        );
        this.scene.add(dash);
      }
    }

    // Central Town Square circular plaza
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(PLAZA_CENTER.radius, 36), asphaltMat);
    plaza.rotation.x = -Math.PI / 2;
    plaza.position.set(PLAZA_CENTER.x, 0.042, PLAZA_CENTER.z);
    plaza.receiveShadow = true;
    this.scene.add(plaza);

    // Subtle cobblestone / painted compass ring inside town square
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(4.2, 4.55, 32),
      new THREE.MeshBasicMaterial({ color: 0xdfe7f2, transparent: true, opacity: 0.48 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.05, 0);
    this.scene.add(ring);

    // 3. Frozen Pond with crystalline ice, snow bank rim & wooden pier
    const pondGeo = new THREE.CircleGeometry(1, 32);
    pondGeo.scale(POND.rx, POND.rz, 1);
    const pondMat = new THREE.MeshPhysicalMaterial({
      map: this.textures.icePond,
      color: 0xaad8ee,
      roughness: 0.14,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.1,
    });
    const pondMesh = new THREE.Mesh(pondGeo, pondMat);
    pondMesh.rotation.x = -Math.PI / 2;
    pondMesh.position.set(POND.x, 0.06, POND.z);
    pondMesh.receiveShadow = true;
    this.scene.add(pondMesh);

    // Wooden dock jutting onto pond
    const dockWood = new THREE.MeshStandardMaterial({ map: this.textures.woodSiding, roughness: 0.88 });
    const dockDeck = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.22, 4.2), dockWood);
    dockDeck.position.set(POND.x - 1.2, 0.26, POND.z + POND.rz - 0.6);
    dockDeck.castShadow = true;
    dockDeck.receiveShadow = true;
    this.scene.add(dockDeck);
    for (const px of [-2.2, -0.2]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.9, 8), dockWood);
      post.position.set(POND.x + px, 0.52, POND.z + POND.rz - 2.4);
      this.scene.add(post);
    }

    // 4. Mountain Town Buildings
    for (const bp of BUILDINGS) {
      const res: BuildingBuildResult = createBuildingModel(bp.kind, this.textures, bp.tintHex, bp.roofHex);
      res.group.position.set(bp.x, 0, bp.z);
      res.group.rotation.y = bp.rotY;
      this.scene.add(res.group);
      this.windowMats.push(...res.windowMaterials);

      if (res.chimneyPos) {
        const worldPos = res.chimneyPos.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), bp.rotY);
        worldPos.x += bp.x;
        worldPos.z += bp.z;
        this.chimneyWorldPositions.push(worldPos);
      }
    }

    // 5. Street lamps with warm glowing lantern bulbs & ground pools
    for (const lp of LAMPS) {
      const { group, bulbMat, haloMat } = createStreetLamp(this.textures);
      group.position.set(lp.x, 0, lp.z);
      group.rotation.y = lp.rotY;
      this.scene.add(group);
      this.lampBulbMats.push(bulbMat);
      this.lampHaloMats.push(haloMat);
    }

    // 6. Split-rail wooden fences
    const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6f4a2e, roughness: 0.9 });
    for (const f of FENCES) {
      const fg = new THREE.Group();
      const postCount = Math.max(2, Math.round(f.length / 2.2) + 1);
      for (let i = 0; i < postCount; i++) {
        const t = (i / (postCount - 1) - 0.5) * f.length;
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.15, 0.22), fenceMat);
        post.position.set(t, 0.57, 0);
        post.castShadow = true;
        fg.add(post);
      }
      const rail1 = new THREE.Mesh(new THREE.BoxGeometry(f.length + 0.1, 0.14, 0.12), fenceMat);
      rail1.position.y = 0.86;
      const rail2 = new THREE.Mesh(new THREE.BoxGeometry(f.length + 0.1, 0.14, 0.12), fenceMat);
      rail2.position.y = 0.44;
      fg.add(rail1, rail2);
      fg.position.set(f.x, 0, f.z);
      fg.rotation.y = f.rotY;
      this.scene.add(fg);
    }

    // 7. Snowmen accents
    for (const [sx, sz, ry] of SNOWMEN_POS) {
      const sm = createSnowman();
      sm.position.set(sx, 0, sz);
      sm.rotation.y = ry;
      this.scene.add(sm);
    }

    // 8. Instanced Snow-Laden Pine Trees (high FPS!)
    const trees = generateTreePlacements();
    const count = trees.length;
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.34, 1.6, 6);
    trunkGeo.translate(0, 0.8, 0);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.92 });
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
    trunkInst.castShadow = true;

    const tier1Geo = new THREE.ConeGeometry(2.15, 3.0, 7);
    tier1Geo.translate(0, 2.55, 0);
    const tier2Geo = new THREE.ConeGeometry(1.65, 2.7, 7);
    tier2Geo.translate(0, 4.15, 0);
    const tier3Geo = new THREE.ConeGeometry(1.1, 2.25, 7);
    tier3Geo.translate(0, 5.5, 0);
    const capGeo = new THREE.ConeGeometry(1.06, 1.15, 7);
    capGeo.translate(0, 6.1, 0);

    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.88,
      flatShading: true,
    });
    const snowCapMat = new THREE.MeshStandardMaterial({
      color: 0xeef5fc,
      roughness: 0.94,
      flatShading: true,
    });

    const t1Inst = new THREE.InstancedMesh(tier1Geo, foliageMat, count);
    const t2Inst = new THREE.InstancedMesh(tier2Geo, foliageMat, count);
    const t3Inst = new THREE.InstancedMesh(tier3Geo, foliageMat, count);
    const capInst = new THREE.InstancedMesh(capGeo, snowCapMat, count);
    t1Inst.castShadow = true;
    t2Inst.castShadow = true;
    t3Inst.castShadow = true;
    t1Inst.receiveShadow = true;
    t2Inst.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const tintColor = new THREE.Color();
    const pinePalette = ['#234f3d', '#2b5d47', '#1f4437', '#326652', '#264d42'];

    trees.forEach((tr, i) => {
      dummy.position.set(tr.x, 0, tr.z);
      dummy.rotation.set(0, tr.rotY, 0);
      dummy.scale.setScalar(tr.scale);
      dummy.updateMatrix();
      trunkInst.setMatrixAt(i, dummy.matrix);
      t1Inst.setMatrixAt(i, dummy.matrix);
      t2Inst.setMatrixAt(i, dummy.matrix);
      t3Inst.setMatrixAt(i, dummy.matrix);
      capInst.setMatrixAt(i, dummy.matrix);

      tintColor.set(pinePalette[i % pinePalette.length]);
      t1Inst.setColorAt(i, tintColor);
      t2Inst.setColorAt(i, tintColor);
      t3Inst.setColorAt(i, tintColor);
    });

    trunkInst.computeBoundingSphere();
    t1Inst.computeBoundingSphere();
    t2Inst.computeBoundingSphere();
    t3Inst.computeBoundingSphere();
    capInst.computeBoundingSphere();
    this.scene.add(trunkInst, t1Inst, t2Inst, t3Inst, capInst);

    // 9. Surrounding Snow-Capped Mountain Ring (natural alpine valley backdrop!)
    const rockMat = new THREE.MeshStandardMaterial({ color: 0x4b586e, roughness: 0.9, flatShading: true });
    const peakSnowMat = new THREE.MeshStandardMaterial({ color: 0xe6eff9, roughness: 0.92, flatShading: true });
    const peakCount = 28;
    for (let i = 0; i < peakCount; i++) {
      const a = (i / peakCount) * Math.PI * 2;
      const dist = 104 + (i % 3) * 18 + Math.sin(i * 4.1) * 10;
      const px = Math.cos(a) * dist * 1.15;
      const pz = Math.sin(a) * dist * 0.95;
      const rad = 18 + (i % 4) * 7;
      const h = 32 + (i % 5) * 12;

      const mtn = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 7), rockMat);
      mtn.position.set(px, h * 0.44, pz);
      mtn.rotation.y = i * 1.1;
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.56, h * 0.56, 7), peakSnowMat);
      snowCap.position.set(px, h * 0.72, pz);
      snowCap.rotation.y = i * 1.1;
      this.scene.add(mtn, snowCap);
    }

    // 10. Instanced snow boulders scattered near tree lines
    const rockGeo = new THREE.DodecahedronGeometry(1, 0);
    const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, 36);
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2 + 0.13;
      const dist = 42 + (i % 5) * 7;
      dummy.position.set(Math.cos(a) * dist * 1.1, 0.35, Math.sin(a) * dist * 0.92);
      dummy.rotation.set(i * 0.4, i * 0.9, 0);
      dummy.scale.set(1.1 + (i % 3) * 0.5, 0.65 + (i % 2) * 0.3, 1.0 + (i % 3) * 0.4);
      dummy.updateMatrix();
      rockInst.setMatrixAt(i, dummy.matrix);
    }
    rockInst.computeBoundingSphere();
    this.scene.add(rockInst);
  }

  private applyLightingForTime(t: number): void {
    // t in [0, 1): 0.25 morning, 0.5 noon, 0.72 dusk, 0.88-0.1 night
    const sunAngle = (t - 0.22) * Math.PI * 2;
    const elevation = Math.sin(sunAngle); // -1..1

    const dayFactor = THREE.MathUtils.clamp((elevation + 0.18) / 0.8, 0, 1);
    const duskFactor = Math.exp(-Math.pow((elevation - 0.08) / 0.24, 2));
    const nightFactor = 1 - THREE.MathUtils.clamp((elevation + 0.25) / 0.5, 0, 1);

    // Sky & fog color seamlessly matched
    this._colorWork.copy(this._colorNightSky).lerp(this._colorDaySky, dayFactor);
    this._colorWork.lerp(this._colorDuskSky, duskFactor * 0.55);
    this._colorWork.lerp(this._colorDawnSky, duskFactor * (t < 0.5 ? 0.52 : 0.28));

    (this.scene.background as THREE.Color).copy(this._colorWork);
    this.fog.color.copy(this._colorWork);

    // Sun/Moon directional light
    const lightDist = 66;
    const dirX = Math.cos(sunAngle) * lightDist;
    const dirY = Math.max(24, Math.abs(elevation) * lightDist + 16);
    const dirZ = 34;
    this.sunLight.position.set(this.camTargetX + dirX, dirY, this.camTargetZ + dirZ);
    this.sunLight.target.position.set(this.camTargetX, 0, this.camTargetZ);

    if (nightFactor > 0.5) {
      this.sunLight.color.copy(this._colorMoon);
      this.sunLight.intensity = 0.72;
    } else {
      this.sunLight.color.copy(this._colorSunDay).lerp(this._colorSunDusk, duskFactor * 0.78);
      this.sunLight.intensity = THREE.MathUtils.lerp(1.15, 2.0, dayFactor);
    }

    // Hemisphere fill
    this.hemiLight.color.copy(this._colorWork).lerp(new THREE.Color('#dbeeff'), dayFactor * 0.65);
    this.hemiLight.groundColor.copy(this._colorGroundNight).lerp(this._colorGroundDay, dayFactor * 0.7);
    this.hemiLight.intensity = THREE.MathUtils.lerp(0.5, 0.95, dayFactor);

    this.fillLight.intensity = THREE.MathUtils.lerp(0.32, 0.56, dayFactor);

    // Warm window glow, street lamp pools & truck headlights shine brighter in evening/night!
    const lampStrength = THREE.MathUtils.clamp(0.45 + nightFactor * 1.15 + duskFactor * 0.5, 0.3, 1.8);
    this.windowMats.forEach((m) => {
      m.emissiveIntensity = 0.55 + lampStrength * 1.25;
    });
    this.lampBulbMats.forEach((m) => {
      m.emissiveIntensity = 0.8 + lampStrength * 1.6;
    });
    this.lampHaloMats.forEach((m) => {
      m.opacity = THREE.MathUtils.clamp(0.18 + nightFactor * 0.58 + duskFactor * 0.35, 0.14, 0.76);
    });

    const hlTier = this.save.upgrades.headlights;
    this.truck.spotLight.intensity = (8 + hlTier * 7) * THREE.MathUtils.clamp(0.35 + nightFactor * 1.3 + duskFactor * 0.7, 0.35, 1.75);
  }

  private getTimeOfDayLabel(t: number): string {
    if (t >= 0.18 && t < 0.36) return 'Morning';
    if (t >= 0.36 && t < 0.62) return 'Afternoon';
    if (t >= 0.62 && t < 0.8) return 'Dusk';
    return 'Evening';
  }

  private syncTruckCosmeticsAndUpgrades(): void {
    this.truck.setPaint(this.save.equippedPaint);
    this.truck.setHat(this.save.equippedHat);
    this.truck.applyUpgrades(
      this.save.upgrades.blade,
      this.save.upgrades.tires,
      this.save.upgrades.headlights,
    );
  }

  public startLevel(levelId: number): void {
    this.audio.unlock();
    const def = LEVELS.find((l) => l.id === levelId) || LEVELS[0];
    this.currentLevel = def;
    this.levelResult = null;
    this.timeLeft = def.timeLimit;
    this.timeOfDay = def.startTimeOfDay;
    this.runCoins = 0;
    this.snowCoinsAccum = 0;
    this.snowCoinsEarned = 0;
    this.comboCoinsEarned = 0;
    this.streetCoinsEarned = 0;
    this.comboMultiplier = 1;
    this.comboPoints = 0;
    this.comboTimer = 0;
    this.comboSnowAccum = 0;
    this.bestCombo = 1;
    this.boostAmount = 1;
    this.bladeAngle = 0;

    this.snowGrid.reset(def.snowDepth);
    this.resetTruckPosition();
    this.particles.length = 0;

    this.setScreen(GameScreen.PLAYING);
    this.applyLightingForTime(this.timeOfDay);
    this.emitHud();
  }

  public restartLevel(): void {
    this.startLevel(this.currentLevel.id);
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    this.keys.clear();
    this.clearTouchInput();
    if (screen !== GameScreen.PLAYING) {
      this.audio.updateContinuous(false, 0, false, 0, 0);
    }
    this.emitHud();
  }

  public setTouchInput(partial: Partial<typeof this.touchInput>): void {
    this.audio.unlock();
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public clearTouchInput(): void {
    this.touchInput = {
      throttle: 0,
      steer: 0,
      handbrake: false,
      boost: false,
      bladeLeft: false,
      bladeRight: false,
    };
  }

  public triggerHorn(): void {
    this.audio.unlock();
    if (this.screen === GameScreen.PLAYING && this.hornCooldown <= 0) {
      this.audio.playHorn();
      this.hornCooldown = 0.55;
      this.spawnPopup('HONK!', undefined, 'amber');
    }
  }

  public openShop(): void {
    this.audio.unlock();
    if (this.screen === GameScreen.SHOP) return;
    this.previousScreenBeforeShop = this.screen;
    this.screen = GameScreen.SHOP;
    this.audio.updateContinuous(false, 0, false, 0, 0);
    this.emitHud();
  }

  public closeShop(): void {
    this.screen = this.previousScreenBeforeShop;
    this.emitHud();
  }

  public resetTruckPosition(): void {
    this.truckX = SPAWN_POINT.x;
    this.truckZ = SPAWN_POINT.z;
    this.truckYaw = SPAWN_POINT.rotY;
    this.velX = 0;
    this.velZ = 0;
    this.angularVel = 0;
    this.steerVisual = 0;
    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = this.truckYaw;
    this.truck.bodyGroup.rotation.set(0, 0, 0);
  }

  public setMinimapCanvas(canvas: HTMLCanvasElement | null): void {
    this.minimapCanvasRef = canvas;
  }

  public toggleMute(): void {
    this.audio.unlock();
    this.save.audio.muted = !this.save.audio.muted;
    this.audio.setSettings(this.save.audio);
    writeSave(this.save);
    this.callbacks.onSaveUpdate({ ...this.save });
  }

  public updateAudioSettings(partial: Partial<AudioSettings>): void {
    this.audio.unlock();
    this.save.audio = { ...this.save.audio, ...partial };
    this.audio.setSettings(this.save.audio);
    writeSave(this.save);
    this.callbacks.onSaveUpdate({ ...this.save });
  }

  public toggleDayCycle(): void {
    this.save.dayCycleEnabled = !this.save.dayCycleEnabled;
    writeSave(this.save);
    this.callbacks.onSaveUpdate({ ...this.save });
  }

  public cycleTimeOfDay(): void {
    this.timeOfDay = (this.timeOfDay + 0.25) % 1;
    this.applyLightingForTime(this.timeOfDay);
    this.emitHud();
  }

  public buyUpgrade(key: UpgradeKey): boolean {
    this.audio.unlock();
    const def = UPGRADE_DEFS.find((u) => u.key === key);
    if (!def) return false;
    const tier = this.save.upgrades[key];
    if (tier >= def.maxTier) return false;
    const cost = def.costs[tier - 1];
    if (this.save.coins < cost) return false;

    this.save.coins -= cost;
    this.save.upgrades[key] = tier + 1;
    writeSave(this.save);
    this.syncTruckCosmeticsAndUpgrades();
    this.applyLightingForTime(this.timeOfDay);
    this.audio.playPurchase();
    this.spawnBurst(this.truckX, 1.8, this.truckZ, 18, 'spark');
    this.callbacks.onSaveUpdate({ ...this.save });
    this.emitHud();
    return true;
  }

  public selectOrBuyPaint(paintId: string): boolean {
    this.audio.unlock();
    const def = PAINT_DEFS.find((p) => p.id === paintId);
    if (!def) return false;
    if (!this.save.ownedPaints.includes(paintId)) {
      if (this.save.coins < def.cost) return false;
      this.save.coins -= def.cost;
      this.save.ownedPaints.push(paintId);
      this.audio.playPurchase();
      this.spawnBurst(this.truckX, 1.5, this.truckZ, 16, 'spark');
    }
    this.save.equippedPaint = paintId;
    writeSave(this.save);
    this.syncTruckCosmeticsAndUpgrades();
    this.callbacks.onSaveUpdate({ ...this.save });
    return true;
  }

  public selectOrBuyHat(hatId: HatId): boolean {
    this.audio.unlock();
    const def = HAT_DEFS.find((h) => h.id === hatId);
    if (!def) return false;
    if (!this.save.ownedHats.includes(hatId)) {
      if (this.save.coins < def.cost) return false;
      this.save.coins -= def.cost;
      this.save.ownedHats.push(hatId);
      this.audio.playPurchase();
      this.spawnBurst(this.truckX, 2.5, this.truckZ, 16, 'spark');
    }
    this.save.equippedHat = hatId;
    writeSave(this.save);
    this.syncTruckCosmeticsAndUpgrades();
    this.callbacks.onSaveUpdate({ ...this.save });
    return true;
  }

  public resetProgress(): void {
    this.save = createDefaultSave();
    writeSave(this.save);
    this.audio.setSettings(this.save.audio);
    this.syncTruckCosmeticsAndUpgrades();
    this.callbacks.onSaveUpdate({ ...this.save });
    this.startLevel(1);
  }

  // Main simulation tick
  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.drawMinimap();

    this.scheduleNextTick();
  };

  private scheduleNextTick(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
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

  private cancelFrame(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  private update(dt: number): void {
    this.beaconTimer += dt;
    this.hornCooldown = Math.max(0, this.hornCooldown - dt);

    // Subtle alternating amber roof beacons
    const blinkL = Math.sin(this.beaconTimer * 7.5) > 0 ? 2.6 : 0.45;
    const blinkR = Math.sin(this.beaconTimer * 7.5 + Math.PI) > 0 ? 2.6 : 0.45;
    (this.truck.roofBeaconLeft.material as THREE.MeshStandardMaterial).emissiveIntensity = blinkL;
    (this.truck.roofBeaconRight.material as THREE.MeshStandardMaterial).emissiveIntensity = blinkR;

    // Gentle falling snow & chimney smoke always alive
    this.updateFallingSnow(dt);
    this.updateChimneySmoke(dt);
    this.updateParticles(dt);

    // Camera shake decay
    this.shakeIntensity = Math.max(0, this.shakeIntensity - dt * 3.8);

    // Hitstop freeze frame for juicy crash impacts
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCameraTransform(false, dt);
      return;
    }

    if (this.screen === GameScreen.TITLE) {
      this.camOrbitAngle += dt * 0.085;
      if (this.save.dayCycleEnabled) {
        this.timeOfDay = (this.timeOfDay + dt * 0.004) % 1;
        this.applyLightingForTime(this.timeOfDay);
      }
      this.updateCameraTransform(false, dt);
      return;
    }

    if (this.screen === GameScreen.SHOP) {
      this.camOrbitAngle += dt * 0.25;
      this.updateCameraTransform(false, dt);
      return;
    }

    if (this.screen !== GameScreen.PLAYING) {
      this.updateCameraTransform(false, dt);
      return;
    }

    // Active day-to-night cycle during gameplay
    if (this.save.dayCycleEnabled) {
      this.timeOfDay = (this.timeOfDay + dt * this.currentLevel.daySpeed) % 1;
      this.applyLightingForTime(this.timeOfDay);
    }

    // Level timer
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.finishLevel(false);
      return;
    }

    // Active snowfall slowly re-covers roads in later levels
    if (this.currentLevel.snowfallRate > 0) {
      this.snowfallTimer += dt;
      if (this.snowfallTimer >= 0.35) {
        this.snowGrid.applySnowfall(this.currentLevel.snowfallRate, this.snowfallTimer);
        this.snowfallTimer = 0;
      }
    }

    // Drive physics, blade angling, plowing & combos
    this.updateDriving(dt);
    this.updateCombo(dt);

    // Check victory condition (town cleared >= goal% AND required streets cleared)
    const townPct = this.snowGrid.getTownPercentCleared();
    if (townPct >= this.currentLevel.townGoalPercent) {
      const streets = this.snowGrid.getStreetProgress(this.currentLevel.streetGoals);
      const allGoalsMet = streets.every((s) => s.goalPercent === 0 || s.percent >= s.goalPercent);
      if (allGoalsMet) {
        this.finishLevel(true);
        return;
      }
    }

    this.updateCameraTransform(false, dt);

    // Throttled HUD snapshots (~12 Hz)
    this.hudTimer += dt;
    if (this.hudTimer >= 0.08) {
      this.hudTimer = 0;
      this.emitHud();
    }
  }

  private updateDriving(dt: number): void {
    const engineTier = this.save.upgrades.engine;
    const tiresTier = this.save.upgrades.tires;
    const boostTier = this.save.upgrades.boost;
    const bladeTier = this.save.upgrades.blade;

    const kbThrottle =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kbSteer =
      (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);

    const throttle = Math.abs(this.touchInput.throttle) > 0.01 ? this.touchInput.throttle : kbThrottle;
    const steerInput = Math.abs(this.touchInput.steer) > 0.01 ? this.touchInput.steer : kbSteer;
    const handbrake = this.keys.has('Space') || this.touchInput.handbrake;
    const boostHeld =
      (this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || this.touchInput.boost) &&
      this.boostAmount > 0.04;

    // Blade angle Q / E (keyboard or touch)
    const bladeInput =
      (this.keys.has('KeyQ') || this.touchInput.bladeLeft ? 1 : 0) -
      (this.keys.has('KeyE') || this.touchInput.bladeRight ? 1 : 0);
    if (bladeInput !== 0) {
      this.bladeAngle = THREE.MathUtils.clamp(this.bladeAngle + bladeInput * 1.45 * dt, -0.56, 0.56);
    }

    // Boost tank consumption/recharge
    const boostDuration = [2.6, 3.6, 4.8, 6.2][boostTier - 1];
    if (boostHeld && throttle >= 0) {
      this.boostAmount = Math.max(0, this.boostAmount - dt / boostDuration);
    } else {
      const recharge = 0.14 + (boostTier - 1) * 0.035;
      this.boostAmount = Math.min(1, this.boostAmount + dt * recharge);
    }

    // Local forward & right basis vectors
    const fwdX = Math.sin(this.truckYaw);
    const fwdZ = Math.cos(this.truckYaw);
    const rightX = Math.cos(this.truckYaw);
    const rightZ = -Math.sin(this.truckYaw);

    let forwardSpeed = this.velX * fwdX + this.velZ * fwdZ;
    let lateralSpeed = this.velX * rightX + this.velZ * rightZ;

    const maxSpeed = (16.5 + (engineTier - 1) * 2.4) * (boostHeld && throttle >= 0 ? 1.42 : 1.0);
    const accel = (21 + (engineTier - 1) * 4.2) * (boostHeld && throttle >= 0 ? 1.65 : 1.0);

    if (throttle > 0) {
      forwardSpeed += accel * dt;
    } else if (throttle < 0) {
      if (forwardSpeed > 1.5) {
        forwardSpeed -= accel * 1.6 * dt;
      } else {
        forwardSpeed -= accel * 0.68 * dt;
      }
    } else {
      // Natural drag
      forwardSpeed *= Math.exp(-2.2 * dt);
    }

    if (handbrake) {
      forwardSpeed *= Math.exp(-1.1 * dt);
    }

    // Extra snow resistance when blade is chewing heavy drifts
    const snowDrag = Math.min(0.28, this.lastPlowAmount * 0.055);
    forwardSpeed *= 1 - snowDrag * dt * 2.2;
    forwardSpeed = THREE.MathUtils.clamp(forwardSpeed, -maxSpeed * 0.45, maxSpeed);

    // Steering response
    const speedFactor = THREE.MathUtils.clamp(Math.abs(forwardSpeed) / 6.0, 0, 1);
    const turnDir = forwardSpeed >= -0.3 ? 1 : -1;
    const baseTurnRate = (2.35 + (tiresTier - 1) * 0.16) * (handbrake ? 1.45 : 1.0);
    const targetAngVel = steerInput * baseTurnRate * speedFactor * turnDir;
    this.angularVel = THREE.MathUtils.damp(this.angularVel, targetAngVel, 10, dt);
    this.truckYaw += this.angularVel * dt;

    // Lateral grip (handbrake drops grip for satisfying controllable drift slides!)
    const gripNormal = 5.4 + (tiresTier - 1) * 1.25;
    const gripDrift = 1.65 + (tiresTier - 1) * 0.25;
    const lateralGrip = handbrake ? gripDrift : gripNormal;
    lateralSpeed *= Math.exp(-lateralGrip * dt);

    // Recombine velocity with updated heading
    const newFwdX = Math.sin(this.truckYaw);
    const newFwdZ = Math.cos(this.truckYaw);
    const newRightX = Math.cos(this.truckYaw);
    const newRightZ = -Math.sin(this.truckYaw);

    this.velX = newFwdX * forwardSpeed + newRightX * lateralSpeed;
    this.velZ = newFwdZ * forwardSpeed + newRightZ * lateralSpeed;

    // Detect drift state
    const slipSpeed = Math.abs(lateralSpeed);
    const speed = Math.hypot(this.velX, this.velZ);
    this.isDrifting = speed > 5.2 && (slipSpeed > 2.3 || (handbrake && Math.abs(steerInput) > 0.1));
    this.driftIntensity = this.isDrifting ? Math.min(1, slipSpeed / 6.5) : 0;

    // Integrate position
    this.truckX += this.velX * dt;
    this.truckZ += this.velZ * dt;

    // World perimeter bounds
    const maxW = WORLD_HALF_X - 2.6;
    const maxD = WORLD_HALF_Z - 2.6;
    if (this.truckX < -maxW || this.truckX > maxW) {
      this.truckX = THREE.MathUtils.clamp(this.truckX, -maxW, maxW);
      this.velX *= -0.35;
    }
    if (this.truckZ < -maxD || this.truckZ > maxD) {
      this.truckZ = THREE.MathUtils.clamp(this.truckZ, -maxD, maxD);
      this.velZ *= -0.35;
    }

    // Building & Frozen Pond collision resolution
    this.resolveCollisions(dt);

    // Plow snow clearing along the exact angled blade segment!
    const bladeHalfW = getBladeWidthForTier(bladeTier) / 2;
    const bladeCenterDist = 2.86;
    const bladeCenterX = this.truckX + newFwdX * bladeCenterDist;
    const bladeCenterZ = this.truckZ + newFwdZ * bladeCenterDist;

    const totalBladeYaw = this.truckYaw + this.bladeAngle;
    const bRightX = Math.cos(totalBladeYaw);
    const bRightZ = -Math.sin(totalBladeYaw);

    const ax = bladeCenterX - bRightX * bladeHalfW;
    const az = bladeCenterZ - bRightZ * bladeHalfW;
    const bx = bladeCenterX + bRightX * bladeHalfW;
    const bz = bladeCenterZ + bRightZ * bladeHalfW;

    // Push direction determined by blade angle (casts snow out to angled trailing side!)
    const castSide = this.bladeAngle >= 0 ? -1 : 1;
    const pushDirX = bRightX * castSide * 0.8 + newFwdX * 0.4;
    const pushDirZ = bRightZ * castSide * 0.8 + newFwdZ * 0.4;

    let plowAmount = 0;
    if (speed > 0.8) {
      const res = this.snowGrid.plowBlade(
        ax, az, bx, bz,
        pushDirX, pushDirZ,
        this.currentLevel.streetGoals,
      );
      plowAmount = res.clearedAmount;

      if (plowAmount > 0.05) {
        // Coins for raw snow cleared
        this.snowCoinsAccum += plowAmount * 0.72;
        if (this.snowCoinsAccum >= 1) {
          const gained = Math.floor(this.snowCoinsAccum);
          this.snowCoinsAccum -= gained;
          this.snowCoinsEarned += gained;
          this.runCoins += gained;
        }

        // Feed drift combo multiplier!
        if (this.isDrifting) {
          this.addComboSnow(plowAmount);
        } else if (this.comboMultiplier > 1) {
          // Keep combo alive slightly while still actively clearing snow
          this.comboTimer = Math.min(this.comboMaxTime, this.comboTimer + dt * 0.9);
        }

        // Snow spray particles from blade edge
        const sprayCount = Math.min(5, Math.ceil(plowAmount * 0.8));
        for (let i = 0; i < sprayCount; i++) {
          const t = Math.random();
          const px = ax + (bx - ax) * t;
          const pz = az + (bz - az) * t;
          this.spawnParticle(
            px, 0.35, pz,
            pushDirX * (3.5 + Math.random() * 4.5) + (Math.random() - 0.5) * 2.5,
            2.4 + Math.random() * 3.8,
            pushDirZ * (3.5 + Math.random() * 4.5) + (Math.random() - 0.5) * 2.5,
            0.35 + Math.random() * 0.3,
            0.65 + Math.random() * 0.45,
            this.isDrifting && Math.random() > 0.55 ? 'spark' : 'snow',
          );
        }
      }

      // Bonus for completing any street!
      for (const streetName of res.newlyClearedStreets) {
        const bonus = 100;
        this.streetCoinsEarned += bonus;
        this.runCoins += bonus;
        this.audio.playStreetCleared();
        this.spawnPopup(`${streetName} Cleared!`, `+${bonus} coins`, 'green');
      }
    }
    this.lastPlowAmount = plowAmount;

    // Drift snow rooster tails behind rear tires
    if (this.isDrifting && Math.random() < 0.78) {
      for (const side of [-0.95, 0.95]) {
        const wx = this.truckX - newFwdX * 1.3 + newRightX * side;
        const wz = this.truckZ - newFwdZ * 1.3 + newRightZ * side;
        this.spawnParticle(
          wx, 0.28, wz,
          -this.velX * 0.25 + (Math.random() - 0.5) * 2.5,
          1.4 + Math.random() * 1.6,
          -this.velZ * 0.25 + (Math.random() - 0.5) * 2.5,
          0.38,
          0.75,
          'snow',
        );
      }
    }

    // Boost exhaust blast particles
    if (boostHeld && throttle >= 0 && Math.random() < 0.9) {
      const ex = this.truckX - newFwdX * 2.1 + newRightX * 0.9;
      const ez = this.truckZ - newFwdZ * 2.1 + newRightZ * 0.9;
      this.spawnParticle(
        ex, 2.35, ez,
        (Math.random() - 0.5) * 1.2,
        2.6 + Math.random() * 1.6,
        (Math.random() - 0.5) * 1.2,
        0.32,
        0.58,
        'boost',
      );
    }

    // Sync truck 3D visual rig
    this.truck.root.position.set(this.truckX, 0, this.truckZ);
    this.truck.root.rotation.y = this.truckYaw;
    this.truck.bladePivot.rotation.y = this.bladeAngle;

    this.steerVisual = THREE.MathUtils.damp(this.steerVisual, steerInput * 0.42, 12, dt);
    this.truck.frontWheelPivots.forEach((p) => {
      p.rotation.y = this.steerVisual;
    });

    this.wheelSpin += (forwardSpeed / 0.52) * dt;
    this.truck.wheelMeshes.forEach((m) => {
      m.rotation.x = this.wheelSpin;
    });

    // Dynamic body roll & squat for juicy tactile truck weight
    const targetRoll = THREE.MathUtils.clamp(-lateralSpeed * 0.025 + steerInput * 0.04, -0.14, 0.14);
    const targetPitch = THREE.MathUtils.clamp((throttle < 0 ? 0.06 : 0) - (boostHeld ? 0.05 : 0), -0.08, 0.08);
    this.truck.bodyGroup.rotation.z = THREE.MathUtils.damp(this.truck.bodyGroup.rotation.z, targetRoll, 9, dt);
    this.truck.bodyGroup.rotation.x = THREE.MathUtils.damp(this.truck.bodyGroup.rotation.x, targetPitch, 9, dt);

    // Brake lights
    this.truck.brakeLightMaterial.emissiveIntensity = throttle < 0 || handbrake ? 2.4 : 0.45;

    // Update continuous Web Audio engine, plow scrape & drift whoosh
    this.audio.updateContinuous(
      true,
      speed / 20,
      boostHeld && throttle >= 0,
      Math.min(1, plowAmount / 3.5),
      this.driftIntensity,
    );
  }

  private resolveCollisions(_dt: number): void {
    const r = 1.65;
    let crashedSpeed = 0;

    for (const c of this.colliders) {
      const closestX = THREE.MathUtils.clamp(this.truckX, c.x - c.halfW, c.x + c.halfW);
      const closestZ = THREE.MathUtils.clamp(this.truckZ, c.z - c.halfD, c.z + c.halfD);
      const dx = this.truckX - closestX;
      const dz = this.truckZ - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        const nx = dx / dist;
        const nz = dz / dist;
        const push = r - dist;
        this.truckX += nx * push;
        this.truckZ += nz * push;

        const vn = this.velX * nx + this.velZ * nz;
        if (vn < 0) {
          crashedSpeed = Math.max(crashedSpeed, -vn);
          this.velX -= (1 + 0.35) * vn * nx;
          this.velZ -= (1 + 0.35) * vn * nz;
        }
      }
    }

    // Frozen pond gentle snowbank guardrail
    if (isInsidePond(this.truckX, this.truckZ, -0.4)) {
      const px = (this.truckX - POND.x) / POND.rx;
      const pz = (this.truckZ - POND.z) / POND.rz;
      const mag = Math.hypot(px, pz) || 1;
      this.truckX = POND.x + (px / mag) * (POND.rx + 0.6);
      this.truckZ = POND.z + (pz / mag) * (POND.rz + 0.6);
      const vn = (this.velX * px + this.velZ * pz) / mag;
      if (vn < 0) {
        this.velX -= 1.25 * vn * (px / mag);
        this.velZ -= 1.25 * vn * (pz / mag);
      }
      crashedSpeed = Math.max(crashedSpeed, 6);
    }

    if (crashedSpeed > 5.8) {
      this.hitstopTimer = 0.04;
      this.shakeIntensity = Math.min(0.85, crashedSpeed * 0.06);
      this.audio.playCrash(crashedSpeed / 16);
      this.spawnBurst(this.truckX, 1.1, this.truckZ, 16, 'snow');

      if (this.comboMultiplier > 1 || this.comboPoints > 25) {
        this.spawnPopup('Combo Broken!', undefined, 'red');
        this.comboMultiplier = 1;
        this.comboPoints = 0;
        this.comboTimer = 0;
        this.comboSnowAccum = 0;
      }
    }
  }

  private addComboSnow(amount: number): void {
    this.comboSnowAccum += amount;
    this.comboPoints += Math.round(amount * 8 * this.comboMultiplier);
    this.comboTimer = this.comboMaxTime;

    const threshold = 4.6 + this.comboMultiplier * 1.4;
    if (this.comboSnowAccum >= threshold && this.comboMultiplier < 8) {
      this.comboSnowAccum -= threshold;
      this.comboMultiplier += 1;
      if (this.comboMultiplier > this.bestCombo) {
        this.bestCombo = this.comboMultiplier;
      }
      this.audio.playComboChime(this.comboMultiplier);
      this.spawnPopup(`x${this.comboMultiplier} Drift Combo!`, `+${this.comboPoints} pts`, 'amber');
      this.spawnBurst(this.truckX, 1.6, this.truckZ, 10, 'spark');
    }
  }

  private updateCombo(dt: number): void {
    if (this.comboTimer <= 0) return;
    this.comboTimer -= dt;
    if (this.comboTimer <= 0) {
      this.comboTimer = 0;
      if (this.comboMultiplier >= 2 && this.comboPoints >= 30) {
        const bonusCoins = Math.round(this.comboPoints * 0.22);
        this.comboCoinsEarned += bonusCoins;
        this.runCoins += bonusCoins;
        this.audio.playBankChord(this.comboMultiplier);
        this.spawnPopup(`BANKED x${this.comboMultiplier}!`, `+${bonusCoins} coins`, 'amber');
      }
      this.comboMultiplier = 1;
      this.comboPoints = 0;
      this.comboSnowAccum = 0;
    }
  }

  private finishLevel(won: boolean): void {
    // Bank any remaining active combo on win!
    if (won && this.comboMultiplier >= 2 && this.comboPoints >= 20) {
      const banked = Math.round(this.comboPoints * 0.22);
      this.comboCoinsEarned += banked;
      this.runCoins += banked;
    }

    const townPct = Math.round(this.snowGrid.getTownPercentCleared());
    let stars = 0;
    let levelBonus = 0;

    if (won) {
      stars = 1;
      if (townPct >= this.currentLevel.star2Percent || this.timeLeft >= this.currentLevel.star2TimeLeft) {
        stars = 2;
      }
      if (townPct >= this.currentLevel.star3Percent && this.timeLeft >= this.currentLevel.star3TimeLeft) {
        stars = 3;
      }
      levelBonus = this.currentLevel.completionReward + stars * 40 + Math.round(this.timeLeft * 1.2);
      this.audio.playLevelWin();

      const prev = this.save.records[this.currentLevel.id];
      this.save.records[this.currentLevel.id] = {
        completed: true,
        bestStars: Math.max(prev?.bestStars ?? 0, stars),
        bestPercent: Math.max(prev?.bestPercent ?? 0, townPct),
        bestTimeLeft: Math.max(prev?.bestTimeLeft ?? 0, Math.round(this.timeLeft)),
      };
      this.save.unlockedLevel = Math.max(
        this.save.unlockedLevel,
        Math.min(LEVELS.length, this.currentLevel.id + 1),
      );
    }

    const totalEarned = this.runCoins + levelBonus;
    this.save.coins += totalEarned;
    writeSave(this.save);
    this.callbacks.onSaveUpdate({ ...this.save });

    this.levelResult = {
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      won,
      stars,
      percentCleared: townPct,
      goalPercent: this.currentLevel.townGoalPercent,
      timeLeft: Math.round(this.timeLeft),
      bestCombo: this.bestCombo,
      snowCoins: this.snowCoinsEarned,
      comboCoins: this.comboCoinsEarned,
      streetCoins: this.streetCoinsEarned,
      levelBonus,
      totalEarned,
    };

    this.screen = won ? GameScreen.LEVEL_COMPLETE : GameScreen.TIME_UP;
    this.audio.updateContinuous(false, 0, false, 0, 0);
    this.emitHud();
  }

  private updateCameraTransform(snap: boolean, dt = 0.016): void {
    const aspect = Math.max(0.5, this.container.clientWidth / Math.max(1, this.container.clientHeight));
    let targetX = this.truckX;
    let targetZ = this.truckZ;
    let targetZoom = 21.5;
    let orbit = Math.PI * 0.25;

    if (this.screen === GameScreen.TITLE) {
      targetX = 0;
      targetZ = 0;
      targetZoom = 31;
      orbit = this.camOrbitAngle;
    } else if (this.screen === GameScreen.SHOP) {
      targetX = this.truckX;
      targetZ = this.truckZ;
      targetZoom = 6.8;
      orbit = this.camOrbitAngle;
    } else {
      // Lead slightly ahead of truck velocity for crisp visibility!
      targetX += this.velX * 0.28;
      targetZ += this.velZ * 0.28;
      targetZoom = 21.5 + Math.min(3.5, Math.hypot(this.velX, this.velZ) * 0.14);
    }

    if (snap) {
      this.camTargetX = targetX;
      this.camTargetZ = targetZ;
      this.camZoom = targetZoom;
    } else {
      this.camTargetX = THREE.MathUtils.damp(this.camTargetX, targetX, 6.2, dt);
      this.camTargetZ = THREE.MathUtils.damp(this.camTargetZ, targetZ, 6.2, dt);
      this.camZoom = THREE.MathUtils.damp(this.camZoom, targetZoom, 5.2, dt);
    }

    const shakeX = (Math.random() - 0.5) * this.shakeIntensity * 1.4;
    const shakeY = (Math.random() - 0.5) * this.shakeIntensity * 1.4;

    const dist = 68;
    const elev = 48;
    this.camera.position.set(
      this.camTargetX + Math.cos(orbit) * dist + shakeX,
      elev + shakeY,
      this.camTargetZ + Math.sin(orbit) * dist,
    );
    this.camera.lookAt(this.camTargetX + shakeX * 0.4, 0.8, this.camTargetZ);

    this.camera.left = -this.camZoom * aspect;
    this.camera.right = this.camZoom * aspect;
    this.camera.top = this.camZoom;
    this.camera.bottom = -this.camZoom;
    this.camera.updateProjectionMatrix();
  }

  private spawnParticle(
    x: number, y: number, z: number,
    vx: number, vy: number, vz: number,
    maxLife: number, size: number, kind: Particle['kind'],
  ): void {
    if (this.particles.length >= this.maxParticles) {
      this.particles.shift();
    }
    this.particles.push({ x, y, z, vx, vy, vz, life: maxLife, maxLife, size, kind });
  }

  private spawnBurst(x: number, y: number, z: number, count: number, kind: Particle['kind']): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.5 + Math.random() * 5.5;
      this.spawnParticle(
        x, y, z,
        Math.cos(a) * spd,
        2.5 + Math.random() * 4.5,
        Math.sin(a) * spd,
        0.5 + Math.random() * 0.35,
        0.85,
        kind,
      );
    }
  }

  private updateParticles(dt: number): void {
    let write = 0;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) continue;

      if (p.kind === 'smoke') {
        p.x += (p.vx + 0.45) * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
      } else {
        p.vy -= 11.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.y < 0.1) {
          p.y = 0.1;
          p.vy *= -0.2;
          p.vx *= 0.6;
          p.vz *= 0.6;
        }
      }

      this.particles[write++] = p;
    }
    this.particles.length = write;

    for (let i = 0; i < this.maxParticles; i++) {
      const pIdx = i * 3;
      if (i < this.particles.length) {
        const p = this.particles[i];
        this.particlePositions[pIdx] = p.x;
        this.particlePositions[pIdx + 1] = p.y;
        this.particlePositions[pIdx + 2] = p.z;
        const lifeT = p.life / p.maxLife;
        if (p.kind === 'spark') {
          this.particleColors[pIdx] = 1.0;
          this.particleColors[pIdx + 1] = 0.78 * lifeT + 0.22;
          this.particleColors[pIdx + 2] = 0.28;
        } else if (p.kind === 'boost') {
          this.particleColors[pIdx] = 1.0;
          this.particleColors[pIdx + 1] = 0.56;
          this.particleColors[pIdx + 2] = 0.2;
        } else if (p.kind === 'smoke') {
          const s = 0.72 + (1 - lifeT) * 0.2;
          this.particleColors[pIdx] = s;
          this.particleColors[pIdx + 1] = s;
          this.particleColors[pIdx + 2] = s + 0.04;
        } else {
          this.particleColors[pIdx] = 0.94;
          this.particleColors[pIdx + 1] = 0.97;
          this.particleColors[pIdx + 2] = 1.0;
        }
      } else {
        this.particlePositions[pIdx + 1] = -999;
      }
    }

    this.particlePoints.geometry.attributes.position.needsUpdate = true;
    this.particlePoints.geometry.attributes.color.needsUpdate = true;
  }

  private updateFallingSnow(dt: number): void {
    const intensity = this.screen === GameScreen.PLAYING ? this.currentLevel.snowParticles : 0.9;
    const mat = this.fallingSnow.material as THREE.PointsMaterial;
    mat.opacity = Math.min(0.95, 0.42 + intensity * 0.24);
    const speedScale = 0.75 + intensity * 0.35;

    for (let i = 0; i < this.snowFlakeCount; i++) {
      const idx = i * 3;
      this.fallingSnowPos[idx] += this.fallingSnowVel[idx] * speedScale * dt;
      this.fallingSnowPos[idx + 1] += this.fallingSnowVel[idx + 1] * speedScale * dt;
      this.fallingSnowPos[idx + 2] += this.fallingSnowVel[idx + 2] * speedScale * dt;

      if (this.fallingSnowPos[idx + 1] < 0) {
        this.fallingSnowPos[idx + 1] = 42;
        this.fallingSnowPos[idx] = this.camTargetX + (Math.random() - 0.5) * 96;
        this.fallingSnowPos[idx + 2] = this.camTargetZ + (Math.random() - 0.5) * 96;
      }
      if (this.fallingSnowPos[idx] < this.camTargetX - 55) this.fallingSnowPos[idx] += 110;
      if (this.fallingSnowPos[idx] > this.camTargetX + 55) this.fallingSnowPos[idx] -= 110;
      if (this.fallingSnowPos[idx + 2] < this.camTargetZ - 55) this.fallingSnowPos[idx + 2] += 110;
      if (this.fallingSnowPos[idx + 2] > this.camTargetZ + 55) this.fallingSnowPos[idx + 2] -= 110;
    }
    this.fallingSnow.geometry.attributes.position.needsUpdate = true;
  }

  private updateChimneySmoke(dt: number): void {
    this.smokeTimer += dt;
    if (this.smokeTimer < 0.28) return;
    this.smokeTimer = 0;
    const count = this.chimneyWorldPositions.length;
    if (count === 0) return;
    // Emit gently from 3 random chimneys each tick
    for (let i = 0; i < 3; i++) {
      const cp = this.chimneyWorldPositions[Math.floor(Math.random() * count)];
      this.spawnParticle(
        cp.x, cp.y, cp.z,
        (Math.random() - 0.5) * 0.4,
        1.25 + Math.random() * 0.55,
        (Math.random() - 0.5) * 0.4,
        2.1 + Math.random() * 0.9,
        1.1,
        'smoke',
      );
    }
  }

  private spawnPopup(text: string, subtext: string | undefined, tone: FloatingPopup['tone']): void {
    this._projV3.set(this.truckX, 3.2, this.truckZ);
    this._projV3.project(this.camera);
    const screenX = THREE.MathUtils.clamp((this._projV3.x * 0.5 + 0.5) * 100, 18, 82);
    const screenY = THREE.MathUtils.clamp((-this._projV3.y * 0.5 + 0.5) * 100 - 8, 16, 72);
    this.callbacks.onPopup({
      id: this.popupSeq++,
      text,
      subtext,
      tone,
      screenX,
      screenY,
    });
  }

  private drawMinimap(): void {
    const canvas = this.minimapCanvasRef;
    if (!canvas || this.screen !== GameScreen.PLAYING) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Cozy alpine background
    ctx.fillStyle = '#192438';
    ctx.fillRect(0, 0, w, h);

    // Draw live snow-cleared road layer
    ctx.drawImage(this.snowGrid.minimapCanvas, 0, 0, w, h);

    // Draw frozen pond
    const pPos = this.snowGrid.worldToMinimap(POND.x, POND.z);
    ctx.fillStyle = '#6db1d6';
    ctx.beginPath();
    ctx.ellipse(pPos.u * w, pPos.v * h, (POND.rx / 84) * w, (POND.rz / 70) * h, 0, 0, Math.PI * 2);
    ctx.fill();

    // Draw buildings
    ctx.fillStyle = '#475569';
    for (const b of BUILDINGS) {
      const bp = this.snowGrid.worldToMinimap(b.x, b.z);
      const bw = Math.max(3, (b.halfW * 2 / 84) * w);
      const bh = Math.max(3, (b.halfD * 2 / 70) * h);
      ctx.fillRect(bp.u * w - bw / 2, bp.v * h - bh / 2, bw, bh);
    }

    // Draw truck directional marker + plow bar
    const tp = this.snowGrid.worldToMinimap(this.truckX, this.truckZ);
    ctx.save();
    ctx.translate(tp.u * w, tp.v * h);
    ctx.rotate(-this.truckYaw + Math.PI);
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(4.2, 4.5);
    ctx.lineTo(-4.2, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-5, -6);
    ctx.lineTo(5, -6);
    ctx.stroke();
    ctx.restore();
  }

  private emitHud(): void {
    const speedKmh = Math.round(Math.hypot(this.velX, this.velZ) * 3.1);
    const snapshot: HudSnapshot = {
      screen: this.screen,
      levelId: this.currentLevel.id,
      levelName: this.currentLevel.name,
      levelSubtitle: this.currentLevel.subtitle,
      goalPercent: this.currentLevel.townGoalPercent,
      townPercent: Math.round(this.snowGrid.getTownPercentCleared()),
      streets: this.snowGrid.getStreetProgress(this.currentLevel.streetGoals),
      timeLeft: this.timeLeft,
      timeLimit: this.currentLevel.timeLimit,
      coins: this.save.coins + this.runCoins,
      runCoins: this.runCoins,
      comboMultiplier: this.comboMultiplier,
      comboPoints: this.comboPoints,
      comboTimer: this.comboTimer / this.comboMaxTime,
      bestCombo: this.bestCombo,
      isDrifting: this.isDrifting,
      speedKmh,
      boost: this.boostAmount,
      bladeAngleDeg: Math.round(THREE.MathUtils.radToDeg(this.bladeAngle)),
      timeOfDayLabel: this.getTimeOfDayLabel(this.timeOfDay),
      timeOfDay: this.timeOfDay,
      snowfallActive: this.currentLevel.snowfallRate > 0,
      levelResult: this.levelResult,
      lastError: null,
    };
    this.callbacks.onHudUpdate(snapshot);
  }

  private onResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.renderer.setSize(w, h);
    this.updateCameraTransform(true);
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelFrame();
    window.removeEventListener('keydown', this.keyDownHandler);
    window.removeEventListener('keyup', this.keyUpHandler);
    window.removeEventListener('blur', this.blurHandler);
    window.removeEventListener('resize', this.resizeHandler);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.contextLostHandler);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.contextRestoredHandler);
    this.audio.dispose();
    this.snowGrid.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
    this._v3.set(0, 0, 0);
  }
}
