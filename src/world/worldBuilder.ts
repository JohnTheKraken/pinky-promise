import * as THREE from 'three';
import type { TextureLibrary } from '../engine/textures';
import { CollisionWorld, type ZoneId } from './collision';

export const CATACOMB_Y = -24;

export interface FlickerLight {
  light: THREE.PointLight;
  baseIntensity: number;
  speed: number;
  phase: number;
  category: 'candle' | 'streetlight' | 'neon' | 'clinic' | 'brazier' | 'catacomb_flood';
  enabled: boolean;
  brazierId?: string;
}

export interface WorldInteractableVisual {
  id: string;
  mesh: THREE.Object3D;
  glowLight?: THREE.PointLight;
}

export interface BuiltWorld {
  townGroup: THREE.Group;
  catacombGroup: THREE.Group;
  collision: CollisionWorld;
  flickerLights: FlickerLight[];
  interactableVisuals: Map<string, WorldInteractableVisual>;
  brazierFlames: Map<string, THREE.Object3D>;
  catacombFloodlights: THREE.SpotLight[];
  ambientParticles: THREE.Points;
  ribbonTrailObjects: THREE.Object3D[];
  setTownPower: (on: boolean) => void;
  setBrazierLit: (id: string, lit: boolean) => void;
  setCatacombFloodlight: (on: boolean) => void;
  update: (time: number, dt: number, activeZone: ZoneId, flashlightFocused: boolean) => void;
}

export function buildWorld(scene: THREE.Scene, textures: TextureLibrary): BuiltWorld {
  const collision = new CollisionWorld();
  const flickerLights: FlickerLight[] = [];
  const interactableVisuals = new Map<string, WorldInteractableVisual>();
  const brazierFlames = new Map<string, THREE.Object3D>();
  const catacombFloodlights: THREE.SpotLight[] = [];
  const ribbonTrailObjects: THREE.Object3D[] = [];

  const townGroup = new THREE.Group();
  townGroup.name = 'HollowbrookTown';
  const catacombGroup = new THREE.Group();
  catacombGroup.name = 'PromisePalCatacombs';
  catacombGroup.position.y = CATACOMB_Y;

  scene.add(townGroup);
  scene.add(catacombGroup);

  // Shared realistic PBR materials
  const matAsphalt = new THREE.MeshStandardMaterial({
    map: textures.asphalt.map,
    bumpMap: textures.asphalt.bumpMap,
    bumpScale: 0.08,
    roughnessMap: textures.asphalt.roughnessMap,
    roughness: 0.78,
    metalness: 0.08,
  });

  const matStone = new THREE.MeshStandardMaterial({
    map: textures.stone.map,
    bumpMap: textures.stone.bumpMap,
    bumpScale: 0.14,
    roughnessMap: textures.stone.roughnessMap,
    roughness: 0.88,
    metalness: 0.05,
  });

  const matBrick = new THREE.MeshStandardMaterial({
    map: textures.brick.map,
    bumpMap: textures.brick.bumpMap,
    bumpScale: 0.11,
    roughness: 0.9,
    metalness: 0.04,
  });

  const matWood = new THREE.MeshStandardMaterial({
    map: textures.wood.map,
    bumpMap: textures.wood.bumpMap,
    bumpScale: 0.09,
    roughness: 0.84,
    metalness: 0.05,
  });

  const matDarkIron = new THREE.MeshStandardMaterial({
    color: 0x1a1d24,
    roughness: 0.45,
    metalness: 0.78,
  });

  const matRoof = new THREE.MeshStandardMaterial({
    color: 0x1b1920,
    roughness: 0.92,
    metalness: 0.1,
  });

  const matCrimsonRibbon = new THREE.MeshStandardMaterial({
    color: 0xc91e3c,
    emissive: 0x4a0514,
    emissiveIntensity: 0.45,
    roughness: 0.55,
  });

  const matWarmWindow = new THREE.MeshStandardMaterial({
    color: 0xffd28c,
    emissive: 0xff9b3d,
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });

  const matBlueWindow = new THREE.MeshStandardMaterial({
    color: 0x8be4ff,
    emissive: 0x2cb7e8,
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });

  const matBone = new THREE.MeshStandardMaterial({
    color: 0xc9bfa8,
    roughness: 0.72,
  });

  // Helper to add a box building block + collision
  const addSolidBlock = (
    parent: THREE.Group,
    zone: ZoneId,
    id: string,
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    blocksSight = true
  ): THREE.Mesh => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(cx, cy, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    collision.addBox({
      id,
      zone,
      minX: cx - w * 0.5,
      maxX: cx + w * 0.5,
      minZ: cz - d * 0.5,
      maxZ: cz + d * 0.5,
      blocksSight,
      height: h,
    });
    return mesh;
  };

  // =========================================================================
  // ZONE A: HOLLOWBROOK AT NIGHT (y = 0)
  // =========================================================================
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(92, 92), matAsphalt);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  townGroup.add(ground);

  // Raised Town Square Stone Plaza
  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(8.5, 9.2, 0.14, 24), matStone);
  plaza.position.set(0, 0.07, 2);
  plaza.receiveShadow = true;
  townGroup.add(plaza);

  // Town Square Cursed Fountain / Obelisk
  const fountainBase = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.7, 0.9, 12), matStone);
  fountainBase.position.set(0, 0.45, 2);
  fountainBase.castShadow = true;
  fountainBase.receiveShadow = true;
  townGroup.add(fountainBase);

  const obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.65, 3.6, 6), matStone);
  obelisk.position.set(0, 2.3, 2);
  obelisk.castShadow = true;
  townGroup.add(obelisk);

  // Red ribbon wrapped around the central obelisk
  const obeliskRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.54, 0.07, 8, 24), matCrimsonRibbon);
  obeliskRibbon.rotation.x = Math.PI / 2;
  obeliskRibbon.position.set(0, 2.0, 2);
  townGroup.add(obeliskRibbon);
  ribbonTrailObjects.push(obeliskRibbon);

  collision.addBox({
    id: 'town_fountain',
    zone: 'town',
    minX: -2.4,
    maxX: 2.4,
    minZ: -0.4,
    maxZ: 4.4,
    blocksSight: true,
    height: 3.5,
  });

  // Sidewalks leading to key landmarks
  const addWalkway = (x: number, z: number, w: number, d: number) => {
    const walk = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d), matStone);
    walk.position.set(x, 0.04, z);
    walk.receiveShadow = true;
    townGroup.add(walk);
  };
  addWalkway(0, -7, 5.2, 12); // To Barnaby's Toys
  addWalkway(-12, 3, 14, 3.6); // To Holloway's Cottage
  addWalkway(12, -1, 14, 3.6); // To St. Jude's Chapel
  addWalkway(0, 14, 5.2, 13); // To Clinic & Watchtower

  // -------------------------------------------------------------------------
  // 1. BARNABY'S CURIOS & TOYS (Enterable interior, North: x=-6..6, z=-25..-13)
  // -------------------------------------------------------------------------
  const toyFloor = new THREE.Mesh(new THREE.BoxGeometry(12, 0.14, 12), matWood);
  toyFloor.position.set(0, 0.07, -19);
  toyFloor.receiveShadow = true;
  townGroup.add(toyFloor);

  // Back, left, right walls, and front facade with wide open doorway (x: -1.7..1.7)
  addSolidBlock(townGroup, 'town', 'toy_back', 0, 2.7, -25, 12.6, 5.4, 0.6, matBrick);
  addSolidBlock(townGroup, 'town', 'toy_left', -6, 2.7, -19, 0.6, 5.4, 12, matBrick);
  addSolidBlock(townGroup, 'town', 'toy_right', 6, 2.7, -19, 0.6, 5.4, 12, matBrick);
  addSolidBlock(townGroup, 'town', 'toy_front_l', -3.9, 2.7, -13, 4.2, 5.4, 0.6, matBrick);
  addSolidBlock(townGroup, 'town', 'toy_front_r', 3.9, 2.7, -13, 4.2, 5.4, 0.6, matBrick);

  // Door lintel & sloped roof
  const toyLintel = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.8, 0.65), matWood);
  toyLintel.position.set(0, 4.5, -13);
  townGroup.add(toyLintel);

  const toyCeiling = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.45, 13.2), matRoof);
  toyCeiling.position.set(0, 5.55, -19);
  toyCeiling.castShadow = true;
  townGroup.add(toyCeiling);

  // Storefront Sign: BARNABY'S TOYS
  const toySignMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 2.1),
    new THREE.MeshStandardMaterial({
      map: textures.toyShopSign,
      emissiveMap: textures.toyShopSign,
      emissive: 0xff8ec4,
      emissiveIntensity: 0.72,
      roughness: 0.35,
    })
  );
  toySignMesh.position.set(0, 4.55, -12.62);
  townGroup.add(toySignMesh);

  const neonLight = new THREE.PointLight(0xff5ea6, 4.5, 15, 1.7);
  neonLight.position.set(0, 4.3, -11.4);
  townGroup.add(neonLight);
  flickerLights.push({
    light: neonLight,
    baseIntensity: 4.5,
    speed: 13.5,
    phase: 0.4,
    category: 'neon',
    enabled: true,
  });

  // Interior dim warm pendant light
  const toyInteriorLight = new THREE.PointLight(0xffb46b, 3.6, 14, 1.5);
  toyInteriorLight.position.set(0, 4.2, -18.5);
  townGroup.add(toyInteriorLight);
  flickerLights.push({
    light: toyInteriorLight,
    baseIntensity: 3.6,
    speed: 5.2,
    phase: 1.9,
    category: 'candle',
    enabled: true,
  });

  // Toy shelves + creepy plushies inside shop
  addSolidBlock(townGroup, 'town', 'toy_shelf_l', -4.7, 1.3, -18.5, 1.2, 2.6, 5.5, matWood, false);
  addSolidBlock(townGroup, 'town', 'toy_shelf_r', 4.7, 1.3, -18.5, 1.2, 2.6, 5.5, matWood, false);
  // Front counter holding Barnaby's Ledger
  addSolidBlock(townGroup, 'town', 'toy_counter', -2.6, 0.58, -16.2, 2.6, 1.15, 1.0, matWood, false);

  // Creepy toy props on shelves
  const plushColors = [0xe89fc8, 0x92c4e8, 0xd9a86c, 0xc2789a];
  for (let i = 0; i < 6; i++) {
    const side = i < 3 ? -4.4 : 4.4;
    const zPos = -16.8 - (i % 3) * 1.7;
    const doll = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshStandardMaterial({ color: plushColors[i % plushColors.length], roughness: 0.9 })
    );
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 10, 10),
      new THREE.MeshStandardMaterial({ color: plushColors[i % plushColors.length], roughness: 0.9 })
    );
    head.position.y = 0.32;
    doll.add(body, head);
    doll.position.set(side, 2.75, zPos);
    townGroup.add(doll);
  }

  // Barnaby's Ledger interactable prop (Severance Relic #1 + Fake Locket kit)
  const ledgerGroup = new THREE.Group();
  const ledgerMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.08, 0.32),
    new THREE.MeshStandardMaterial({ color: 0x5c1a24, roughness: 0.7 })
  );
  ledgerGroup.add(ledgerMesh);
  ledgerGroup.position.set(-2.6, 1.22, -16.2);
  const ledgerGlow = new THREE.PointLight(0xffcf70, 1.5, 4);
  ledgerGlow.position.set(0, 0.4, 0);
  ledgerGroup.add(ledgerGlow);
  townGroup.add(ledgerGroup);
  interactableVisuals.set('barnabys_ledger', {
    id: 'barnabys_ledger',
    mesh: ledgerGroup,
    glowLight: ledgerGlow,
  });

  // Cellar Trapdoor at back of Toy Shop (Entrance to Pinky's Catacombs)
  const hatchGroup = new THREE.Group();
  const hatchFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.16, 2.4), matDarkIron);
  const hatchDoor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 2.0), matWood);
  hatchDoor.position.set(0, 0.06, 0);
  const hatchRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.04, 8, 16), matCrimsonRibbon);
  hatchRing.rotation.x = Math.PI / 2;
  hatchRing.position.set(0, 0.2, 0.55);
  hatchGroup.add(hatchFrame, hatchDoor, hatchRing);
  hatchGroup.position.set(0, 0.14, -22.2);
  const hatchLight = new THREE.PointLight(0xff426e, 3.8, 7.5, 1.6);
  hatchLight.position.set(0, 0.75, 0);
  hatchGroup.add(hatchLight);
  townGroup.add(hatchGroup);
  flickerLights.push({
    light: hatchLight,
    baseIntensity: 3.8,
    speed: 3.4,
    phase: 0.2,
    category: 'candle',
    enabled: true,
  });
  interactableVisuals.set('cellar_hatch', {
    id: 'cellar_hatch',
    mesh: hatchGroup,
    glowLight: hatchLight,
  });

  // -------------------------------------------------------------------------
  // 2. MRS. HOLLOWAY'S BAKERY & COTTAGE (West: x=-25, z=3) — ACT I FAVOR
  // -------------------------------------------------------------------------
  addSolidBlock(townGroup, 'town', 'holloway_house', -26.5, 2.9, 3, 9.5, 5.8, 10.5, matWood);
  const cottageRoof = new THREE.Mesh(new THREE.ConeGeometry(7.8, 3.2, 4), matRoof);
  cottageRoof.rotation.y = Math.PI / 4;
  cottageRoof.position.set(-26.5, 7.4, 3);
  cottageRoof.castShadow = true;
  townGroup.add(cottageRoof);

  // Warm windows on Holloway's Cottage
  for (const wz of [0.2, 5.8]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.8), matWarmWindow);
    win.rotation.y = Math.PI / 2;
    win.position.set(-21.7, 2.5, wz);
    townGroup.add(win);
  }
  const cottageSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.4, 1.3),
    new THREE.MeshStandardMaterial({ map: textures.cottageSign, roughness: 0.6 })
  );
  cottageSign.rotation.y = Math.PI / 2;
  cottageSign.position.set(-21.7, 4.7, 3);
  townGroup.add(cottageSign);

  const porchLight = new THREE.PointLight(0xffb45c, 4.2, 13, 1.6);
  porchLight.position.set(-20.4, 3.4, 3);
  townGroup.add(porchLight);
  flickerLights.push({
    light: porchLight,
    baseIntensity: 4.2,
    speed: 2.3,
    phase: 2.7,
    category: 'streetlight',
    enabled: true,
  });

  // Porch deck + table with Mrs. Holloway's Silver Locket
  const porchDeck = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.25, 7.6), matWood);
  porchDeck.position.set(-20.3, 0.12, 3);
  porchDeck.receiveShadow = true;
  townGroup.add(porchDeck);

  const locketStand = new THREE.Group();
  const porchTable = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.4, 0.9, 10), matWood);
  porchTable.position.y = 0.45;
  const locketMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 1),
    new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      emissive: 0x7799cc,
      emissiveIntensity: 0.6,
      metalness: 0.9,
      roughness: 0.18,
    })
  );
  locketMesh.position.y = 1.06;
  const locketGlow = new THREE.PointLight(0xaad4ff, 2.0, 4.5);
  locketGlow.position.y = 1.25;
  locketStand.add(porchTable, locketMesh, locketGlow);
  locketStand.position.set(-20.0, 0.24, 3.0);
  townGroup.add(locketStand);
  interactableVisuals.set('holloway_locket', {
    id: 'holloway_locket',
    mesh: locketStand,
    glowLight: locketGlow,
  });

  // -------------------------------------------------------------------------
  // 3. ST. JUDE'S CHAPEL & GRAVEYARD (East: x=26, z=-3) — ACT II FAVOR
  // -------------------------------------------------------------------------
  addSolidBlock(townGroup, 'town', 'chapel_main', 27.5, 4.2, -3, 10.5, 8.4, 12.0, matStone);
  const steeple = new THREE.Mesh(new THREE.ConeGeometry(3.2, 6.5, 4), matRoof);
  steeple.rotation.y = Math.PI / 4;
  steeple.position.set(27.5, 11.4, -3);
  townGroup.add(steeple);

  // Glowing Stained Glass Window
  const glassMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(2.8, 4.6),
    new THREE.MeshStandardMaterial({
      map: textures.stainedGlass,
      emissiveMap: textures.stainedGlass,
      emissive: 0xff8c6e,
      emissiveIntensity: 0.9,
    })
  );
  glassMesh.rotation.y = -Math.PI / 2;
  glassMesh.position.set(22.2, 4.2, -3);
  townGroup.add(glassMesh);

  const chapelSign = new THREE.Mesh(
    new THREE.PlaneGeometry(4.8, 1.4),
    new THREE.MeshStandardMaterial({ map: textures.chapelSign, roughness: 0.7 })
  );
  chapelSign.rotation.y = -Math.PI / 2;
  chapelSign.position.set(22.2, 7.2, -3);
  townGroup.add(chapelSign);

  // Tombstones in Graveyard
  const tombCoords: Array<[number, number]> = [
    [16.5, -9.5],
    [19.5, -10.5],
    [15.8, -6.2],
    [18.8, 3.8],
    [15.2, 4.6],
  ];
  tombCoords.forEach(([tx, tz], idx) => {
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.28), matStone);
    stone.position.set(tx, 0.72, tz);
    stone.rotation.y = (idx % 2 === 0 ? 1 : -1) * 0.12;
    stone.castShadow = true;
    townGroup.add(stone);
    collision.addBox({
      id: `tomb_${idx}`,
      zone: 'town',
      minX: tx - 0.55,
      maxX: tx + 0.55,
      minZ: tz - 0.35,
      maxZ: tz + 0.35,
      blocksSight: false,
      height: 1.5,
    });
  });

  // 3 Sanctuary Braziers (Act II)
  const brazierDefs: Array<{ id: string; x: number; z: number }> = [
    { id: 'brazier_1', x: 18.0, z: -8.0 },
    { id: 'brazier_2', x: 19.6, z: -3.0 },
    { id: 'brazier_3', x: 18.0, z: 2.0 },
  ];
  for (const b of brazierDefs) {
    const bGroup = new THREE.Group();
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.58, 1.15, 8), matDarkIron);
    ped.position.y = 0.58;
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.36, 0.35, 8), matDarkIron);
    bowl.position.y = 1.25;
    const flame = new THREE.Mesh(
      new THREE.ConeGeometry(0.32, 0.72, 7),
      new THREE.MeshBasicMaterial({ color: 0xff9f38 })
    );
    flame.position.y = 1.72;
    const bLight = new THREE.PointLight(0xff8c2b, 5.2, 13, 1.5);
    bLight.position.y = 2.0;
    bGroup.add(ped, bowl, flame, bLight);
    bGroup.position.set(b.x, 0, b.z);
    townGroup.add(bGroup);

    brazierFlames.set(b.id, flame);
    flickerLights.push({
      light: bLight,
      baseIntensity: 5.2,
      speed: 8.5,
      phase: b.z * 0.7,
      category: 'brazier',
      enabled: true,
      brazierId: b.id,
    });
    interactableVisuals.set(b.id, { id: b.id, mesh: bGroup, glowLight: bLight });
  }

  // Hidden Broken Music Box Relic (Severance Relic #2) near south chapel side
  const musicBoxGroup = new THREE.Group();
  const mbBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.28, 0.32),
    new THREE.MeshStandardMaterial({
      color: 0x7a4258,
      emissive: 0x441226,
      emissiveIntensity: 0.55,
      roughness: 0.4,
      metalness: 0.4,
    })
  );
  mbBody.position.y = 0.52;
  const mbBench = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.38, 0.6), matStone);
  mbBench.position.y = 0.19;
  const mbLight = new THREE.PointLight(0xff78b8, 2.2, 4.5);
  mbLight.position.y = 0.9;
  musicBoxGroup.add(mbBench, mbBody, mbLight);
  musicBoxGroup.position.set(22.5, 0, 5.4);
  townGroup.add(musicBoxGroup);
  interactableVisuals.set('music_box_relic', {
    id: 'music_box_relic',
    mesh: musicBoxGroup,
    glowLight: mbLight,
  });

  // -------------------------------------------------------------------------
  // 4. HOLLOWBROOK CLINIC (Maya's ICU) & WATCHTOWER ALLEY (South: z=26) — ACT III
  // -------------------------------------------------------------------------
  addSolidBlock(townGroup, 'town', 'clinic_main', 2, 3.6, 28, 16, 7.2, 9.0, matBrick);
  const clinicSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.8, 1.8),
    new THREE.MeshStandardMaterial({
      map: textures.clinicSign,
      emissiveMap: textures.clinicSign,
      emissive: 0x4dcfff,
      emissiveIntensity: 0.6,
    })
  );
  clinicSign.rotation.y = Math.PI;
  clinicSign.position.set(2, 5.6, 23.45);
  townGroup.add(clinicSign);

  // Maya's Glowing Cold-Blue ICU Window
  const mayaWindow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.8), matBlueWindow);
  mayaWindow.rotation.y = Math.PI;
  mayaWindow.position.set(2, 3.5, 23.45);
  townGroup.add(mayaWindow);

  const clinicBeacon = new THREE.PointLight(0x36c7ff, 5.5, 18, 1.5);
  clinicBeacon.position.set(2, 4.4, 21.8);
  townGroup.add(clinicBeacon);
  flickerLights.push({
    light: clinicBeacon,
    baseIntensity: 5.5,
    speed: 2.2,
    phase: 0,
    category: 'clinic',
    enabled: true,
  });

  // Town Main Fuse Box (Act III: Cut Town Power OR Reroute to Catacomb Floodlights)
  const fuseGroup = new THREE.Group();
  const fuseBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 0.55), matDarkIron);
  fuseBox.position.y = 1.25;
  const fuseLed = new THREE.Mesh(
    new THREE.SphereGeometry(0.1, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0xffd24d })
  );
  fuseLed.position.set(0, 1.75, -0.3);
  const fuseLight = new THREE.PointLight(0xffca42, 2.6, 6);
  fuseLight.position.set(0, 1.8, -0.7);
  fuseGroup.add(fuseBox, fuseLed, fuseLight);
  fuseGroup.position.set(-7.6, 0, 22.8);
  townGroup.add(fuseGroup);
  interactableVisuals.set('town_fuse_box', {
    id: 'town_fuse_box',
    mesh: fuseGroup,
    glowLight: fuseLight,
  });

  // Clinic Generator Door (Act III optional dark lock)
  const genGroup = new THREE.Group();
  const genBox = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.8, 0.7), matDarkIron);
  genBox.position.y = 0.9;
  const genLight = new THREE.PointLight(0xff4f5e, 2.4, 5.5);
  genLight.position.set(0, 1.5, -0.8);
  genGroup.add(genBox, genLight);
  genGroup.position.set(9.2, 0, 22.8);
  townGroup.add(genGroup);
  interactableVisuals.set('clinic_generator', {
    id: 'clinic_generator',
    mesh: genGroup,
    glowLight: genLight,
  });

  // Police Kiosk holding Barnaby's Iron Shears (Severance Relic #3)
  addSolidBlock(townGroup, 'town', 'police_kiosk', -15.5, 1.9, 19.5, 3.6, 3.8, 3.4, matBrick);
  const shearsGroup = new THREE.Group();
  const crate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), matWood);
  crate.position.y = 0.35;
  const shearBlade1 = new THREE.Mesh(
    new THREE.BoxGeometry(0.55, 0.05, 0.08),
    new THREE.MeshStandardMaterial({ color: 0xd0d8e0, metalness: 0.9, roughness: 0.2 })
  );
  shearBlade1.position.set(0, 0.76, 0);
  shearBlade1.rotation.y = 0.35;
  const shearBlade2 = shearBlade1.clone();
  shearBlade2.rotation.y = -0.35;
  const shearsGlow = new THREE.PointLight(0xff5277, 2.4, 5);
  shearsGlow.position.y = 1.1;
  shearsGroup.add(crate, shearBlade1, shearBlade2, shearsGlow);
  shearsGroup.position.set(-12.6, 0, 19.4);
  townGroup.add(shearsGroup);
  interactableVisuals.set('iron_shears_relic', {
    id: 'iron_shears_relic',
    mesh: shearsGroup,
    glowLight: shearsGlow,
  });

  // -------------------------------------------------------------------------
  // 5. STREETLAMPS, HIDEOUTS, TREES & PERIMETER WALLS (TOWN)
  // -------------------------------------------------------------------------
  const lampCoords: Array<[number, number]> = [
    [-6.5, -9.5],
    [6.5, -9.5],
    [-13.5, 0.5],
    [13.5, -2.5],
    [-6.5, 13.5],
    [6.5, 13.5],
  ];
  lampCoords.forEach(([lx, lz], idx) => {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 5.8, 8), matDarkIron);
    pole.position.set(lx, 2.9, lz);
    pole.castShadow = true;
    const head = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffd28c })
    );
    head.position.set(lx, 5.85, lz);
    townGroup.add(pole, head);

    const lampLight = new THREE.PointLight(0xffb866, 6.2, 18, 1.55);
    lampLight.position.set(lx, 5.5, lz);
    townGroup.add(lampLight);

    flickerLights.push({
      light: lampLight,
      baseIntensity: 6.2,
      speed: 3.5 + idx * 1.3,
      phase: idx * 1.7,
      category: 'streetlight',
      enabled: true,
    });

    collision.addBox({
      id: `lamp_${idx}`,
      zone: 'town',
      minX: lx - 0.3,
      maxX: lx + 0.3,
      minZ: lz - 0.3,
      maxZ: lz + 0.3,
      blocksSight: false,
      height: 5.8,
    });
  });

  // Hideout Wardrobes / Dumpsters / Confessional in Town
  const addHideoutProp = (
    parent: THREE.Group,
    zone: ZoneId,
    id: string,
    label: string,
    x: number,
    z: number,
    exitX: number,
    exitZ: number,
    facingYaw: number,
    style: 'wardrobe' | 'dumpster' | 'confessional' | 'alcove'
  ) => {
    const group = new THREE.Group();
    const color =
      style === 'dumpster' ? 0x1d3328 : style === 'alcove' ? 0x2a1f24 : 0x3b2619;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 2.35, 1.25),
      new THREE.MeshStandardMaterial({ color, roughness: 0.85 })
    );
    body.position.y = 1.18;
    body.castShadow = true;
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.55, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0xe2c788,
        emissive: 0x5c471f,
        emissiveIntensity: 0.7,
      })
    );
    marker.position.set(0.35, 1.2, 0.65);
    group.add(body, marker);
    group.position.set(x, 0, z);
    group.rotation.y = facingYaw;
    parent.add(group);

    collision.addBox({
      id: `hide_${id}`,
      zone,
      minX: x - 0.8,
      maxX: x + 0.8,
      minZ: z - 0.7,
      maxZ: z + 0.7,
      blocksSight: true,
      height: 2.35,
    });

    collision.addHideout({ id, zone, label, x, z, exitX, exitZ, facingYaw });
  };

  addHideoutProp(
    townGroup,
    'town',
    'hide_shed',
    'Garden Shed Wardrobe',
    -15.5,
    10.0,
    -13.6,
    10.0,
    Math.PI / 2,
    'wardrobe'
  );
  addHideoutProp(
    townGroup,
    'town',
    'hide_confessional',
    'Chapel Confessional Booth',
    14.5,
    8.5,
    12.7,
    8.5,
    -Math.PI / 2,
    'confessional'
  );
  addHideoutProp(
    townGroup,
    'town',
    'hide_dumpster',
    'Clinic Alley Dumpster',
    -5.0,
    19.8,
    -5.0,
    17.8,
    Math.PI,
    'dumpster'
  );
  addHideoutProp(
    townGroup,
    'town',
    'hide_toy_wardrobe',
    'Toy Shop Back Locker',
    4.2,
    -23.2,
    2.4,
    -23.2,
    -Math.PI / 2,
    'wardrobe'
  );

  // Dead Gnarled Horror Trees around Hollowbrook
  const treeCoords: Array<[number, number]> = [
    [-16, -15],
    [-25, -14],
    [-30, -7],
    [16, -16],
    [26, -16],
    [28, 13],
    [-27, 17],
    [19, 21],
    [-21, 25],
    [13, -24],
    [-14, -26],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x1b1514, roughness: 0.96 });
  for (const [tx, tz] of treeCoords) {
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.48, 6.2, 7), trunkMat);
    trunk.position.y = 3.1;
    trunk.castShadow = true;
    tree.add(trunk);

    for (let b = 0; b < 4; b++) {
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.14, 2.8, 5), trunkMat);
      const ang = (b / 4) * Math.PI * 2 + tx * 0.2;
      branch.position.set(Math.cos(ang) * 0.9, 4.8 + (b % 2) * 0.6, Math.sin(ang) * 0.9);
      branch.rotation.z = Math.cos(ang) * 0.72;
      branch.rotation.x = Math.sin(ang) * 0.72;
      tree.add(branch);
    }
    tree.position.set(tx, 0, tz);
    townGroup.add(tree);

    collision.addBox({
      id: `tree_${tx}_${tz}`,
      zone: 'town',
      minX: tx - 0.55,
      maxX: tx + 0.55,
      minZ: tz - 0.55,
      maxZ: tz + 0.55,
      blocksSight: false,
      height: 6,
    });
  }

  // Low Perimeter Stone Wall framing the cursed town
  const addFenceWall = (x: number, z: number, w: number, d: number, id: string) => {
    addSolidBlock(townGroup, 'town', id, x, 1.35, z, w, 2.7, d, matStone, false);
  };
  addFenceWall(0, -38, 76, 1.0, 'perim_n');
  addFenceWall(0, 38, 76, 1.0, 'perim_s');
  addFenceWall(-38, 0, 1.0, 76, 'perim_w');
  addFenceWall(38, 0, 1.0, 76, 'perim_e');

  // =========================================================================
  // ZONE B: PINKY'S "PROMISE PAL" CATACOMBS (y = -24, matches pinky.png!)
  // =========================================================================
  const cFloor = new THREE.Mesh(new THREE.PlaneGeometry(36, 40), matStone);
  cFloor.rotation.x = -Math.PI / 2;
  cFloor.receiveShadow = true;
  catacombGroup.add(cFloor);

  // Vaulted stone ceiling
  const cCeil = new THREE.Mesh(new THREE.PlaneGeometry(36, 40), matStone);
  cCeil.rotation.x = Math.PI / 2;
  cCeil.position.y = 7.4;
  catacombGroup.add(cCeil);

  // Catacomb perimeter stone walls
  addSolidBlock(catacombGroup, 'catacombs', 'cat_w', -16, 3.7, -3.5, 1.2, 7.4, 37, matStone);
  addSolidBlock(catacombGroup, 'catacombs', 'cat_e', 16, 3.7, -3.5, 1.2, 7.4, 37, matStone);
  addSolidBlock(catacombGroup, 'catacombs', 'cat_n', 0, 3.7, -21.5, 33, 7.4, 1.2, matStone);
  addSolidBlock(catacombGroup, 'catacombs', 'cat_s', 0, 3.7, 14.5, 33, 7.4, 1.2, matStone);

  // Gothic Vaulted Arches & Stone Columns creating stealth sightlines
  const pillarCoords: Array<[number, number]> = [
    [-7.5, 4.5],
    [7.5, 4.5],
    [-7.5, -3.5],
    [7.5, -3.5],
    [-7.5, -11.5],
    [7.5, -11.5],
  ];
  pillarCoords.forEach(([px, pz], idx) => {
    addSolidBlock(catacombGroup, 'catacombs', `cat_pillar_${idx}`, px, 3.7, pz, 1.8, 7.4, 1.8, matStone);
  });

  // Overhead Gothic Stone Arch Ribs
  for (const az of [4.5, -3.5, -11.5]) {
    const arch = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.52, 8, 22, Math.PI), matStone);
    arch.position.set(0, 5.2, az);
    catacombGroup.add(arch);
  }

  // ICONIC "PROMISE PAL" BANNER hanging across the main catacomb arch (just like pinky.png!)
  const bannerMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(7.2, 1.9),
    new THREE.MeshStandardMaterial({
      map: textures.promisePalBanner,
      roughness: 0.85,
      side: THREE.DoubleSide,
    })
  );
  bannerMesh.position.set(0, 5.45, -3.1);
  catacombGroup.add(bannerMesh);

  // Colorful Bunting Ribbons & Warm String Lights draped across the catacombs
  const ribbonColors = [0xd43b5a, 0x6ba6cf, 0xe2b75b, 0x9b68ad, 0xd87ca8];
  for (let i = 0; i < 16; i++) {
    const t = i / 15;
    const rx = -11 + t * 22;
    const sag = Math.sin(t * Math.PI) * 1.1;
    const ribbon = new THREE.Mesh(
      new THREE.PlaneGeometry(0.18, 0.95),
      new THREE.MeshStandardMaterial({
        color: ribbonColors[i % ribbonColors.length],
        roughness: 0.65,
        side: THREE.DoubleSide,
      })
    );
    ribbon.position.set(rx, 5.7 - sag, -3.15 + (i % 2) * 0.25);
    ribbon.rotation.z = Math.sin(i) * 0.18;
    catacombGroup.add(ribbon);

    if (i % 2 === 0) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd78c })
      );
      bulb.position.set(rx, 6.05 - sag, -3.1);
      catacombGroup.add(bulb);
    }
  }

  // Melting Wax Candles on Stone Ledges + Warm Dancing Candlelights
  const candleSpots: Array<[number, number, number]> = [
    [-14.6, 1.2, 4.5],
    [14.6, 1.2, 4.5],
    [-14.6, 1.2, -3.5],
    [14.6, 1.2, -3.5],
    [-14.6, 1.2, -11.5],
    [14.6, 1.2, -11.5],
    [-3.8, 0.2, -14.8],
    [3.8, 0.2, -14.8],
    [-4.2, 0.2, 10.6],
    [4.2, 0.2, 10.6],
  ];
  const waxMat = new THREE.MeshStandardMaterial({ color: 0xebd9b7, roughness: 0.62 });
  candleSpots.forEach(([cx, cy, cz], idx) => {
    const cluster = new THREE.Group();
    for (let c = 0; c < 3; c++) {
      const h = 0.24 + c * 0.11;
      const candle = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.06, h, 8), waxMat);
      candle.position.set((c - 1) * 0.15, h * 0.5, (c % 2) * 0.11);
      const flame = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xffd275 })
      );
      flame.scale.set(0.75, 1.85, 0.75);
      flame.position.set((c - 1) * 0.15, h + 0.065, (c % 2) * 0.11);
      cluster.add(candle, flame);
    }
    cluster.position.set(cx, cy, cz);
    catacombGroup.add(cluster);

    const cLight = new THREE.PointLight(0xff9a44, 5.2, 16, 1.5);
    cLight.position.set(cx, cy + 0.85, cz);
    catacombGroup.add(cLight);
    flickerLights.push({
      light: cLight,
      baseIntensity: 5.2,
      speed: 6.2 + idx * 0.9,
      phase: idx * 1.3,
      category: 'candle',
      enabled: true,
    });
  });

  // Dramatic warm hanging lantern illuminating the PROMISE PAL banner & aisle
  const bannerLanternLight = new THREE.PointLight(0xffb86b, 9.5, 18, 1.35);
  bannerLanternLight.position.set(0, 4.9, -1.2);
  catacombGroup.add(bannerLanternLight);
  flickerLights.push({
    light: bannerLanternLight,
    baseIntensity: 9.5,
    speed: 3.8,
    phase: 0.5,
    category: 'candle',
    enabled: true,
  });

  // Warm front rim light on Pinky Promise at the Pact Altar
  const altarFrontLight = new THREE.PointLight(0xffa4be, 11.5, 16, 1.35);
  altarFrontLight.position.set(0, 3.2, -11.8);
  catacombGroup.add(altarFrontLight);
  flickerLights.push({
    light: altarFrontLight,
    baseIntensity: 11.5,
    speed: 4.1,
    phase: 1.4,
    category: 'candle',
    enabled: true,
  });

  // Hanging Dreamcatchers, Yarn Balls & Scattered Bones/Skulls (matching pinky.png!)
  for (let i = 0; i < 6; i++) {
    const side = i % 2 === 0 ? -14.8 : 14.8;
    const z = 7 - i * 4.2;
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.04, 8, 18), matWood);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(side, 3.2, z);
    catacombGroup.add(hoop);
  }
  for (let i = 0; i < 14; i++) {
    const bx = ((i * 7) % 24) - 12;
    const bz = -16 + ((i * 5) % 24);
    const bone = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.55, 6), matBone);
    bone.rotation.z = Math.PI / 2;
    bone.rotation.y = i * 1.1;
    bone.position.set(bx, 0.05, bz);
    catacombGroup.add(bone);
    if (i % 3 === 0) {
      const skull = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), matBone);
      skull.scale.set(0.9, 1.0, 1.15);
      skull.position.set(bx + 0.35, 0.16, bz + 0.2);
      catacombGroup.add(skull);
    }
  }

  // Pinky's Velvet Pact Altar (North end of Catacombs: x=0, z=-15.5)
  const altarGroup = new THREE.Group();
  const dais = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 4.1, 0.35, 16), matStone);
  dais.position.y = 0.18;
  const altarTable = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 1.15, 1.3),
    new THREE.MeshStandardMaterial({
      map: textures.velvet.map,
      bumpMap: textures.velvet.bumpMap,
      bumpScale: 0.06,
      roughness: 0.8,
    })
  );
  altarTable.position.y = 0.92;
  const pactSigil = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.7, 24),
    new THREE.MeshBasicMaterial({
      color: 0xe62958,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.78,
    })
  );
  pactSigil.rotation.x = -Math.PI / 2;
  pactSigil.position.y = 0.38;
  const altarGlow = new THREE.PointLight(0xff3868, 4.8, 12, 1.5);
  altarGlow.position.set(0, 2.2, 0.4);
  altarGroup.add(dais, altarTable, pactSigil, altarGlow);
  altarGroup.position.set(0, 0, -15.5);
  catacombGroup.add(altarGroup);
  flickerLights.push({
    light: altarGlow,
    baseIntensity: 4.8,
    speed: 3.1,
    phase: 0.9,
    category: 'candle',
    enabled: true,
  });
  interactableVisuals.set('pact_altar', {
    id: 'pact_altar',
    mesh: altarGroup,
    glowLight: altarGlow,
  });

  // Catacomb Floodlight Breaker (Used in Finale if power was rerouted!)
  const floodSwitchGroup = new THREE.Group();
  const fPost = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.5, 0.5), matDarkIron);
  fPost.position.y = 0.75;
  const fLamp = new THREE.Mesh(
    new THREE.SphereGeometry(0.14, 8, 8),
    new THREE.MeshBasicMaterial({ color: 0x6ce0ff })
  );
  fLamp.position.set(0, 1.55, 0);
  const fGlow = new THREE.PointLight(0x6ce0ff, 2.2, 6);
  fGlow.position.set(0, 1.7, 0);
  floodSwitchGroup.add(fPost, fLamp, fGlow);
  floodSwitchGroup.position.set(-10.5, 0, -4.0);
  catacombGroup.add(floodSwitchGroup);
  interactableVisuals.set('catacomb_floodlight', {
    id: 'catacomb_floodlight',
    mesh: floodSwitchGroup,
    glowLight: fGlow,
  });

  // Overhead Halogens aimed at the Pact Altar (off until triggered in Finale)
  for (const sx of [-5.5, 5.5]) {
    const spot = new THREE.SpotLight(0xdff7ff, 0, 34, Math.PI / 3.2, 0.35, 1.2);
    spot.position.set(sx, 6.8, -8);
    spot.target.position.set(0, 1, -15.5);
    catacombGroup.add(spot, spot.target);
    catacombFloodlights.push(spot);
  }

  // Return Cellar Ladder / Stairs back up to Barnaby's Toys (South end of Catacombs)
  const returnStairs = new THREE.Group();
  const stairFrame = new THREE.Mesh(new THREE.BoxGeometry(2.8, 3.6, 1.2), matWood);
  stairFrame.position.y = 1.8;
  const stairLight = new THREE.PointLight(0xffb478, 3.5, 8);
  stairLight.position.set(0, 2.6, -1.0);
  returnStairs.add(stairFrame, stairLight);
  returnStairs.position.set(0, 0, 13.0);
  catacombGroup.add(returnStairs);
  interactableVisuals.set('catacomb_exit', {
    id: 'catacomb_exit',
    mesh: returnStairs,
    glowLight: stairLight,
  });

  // Two Crypt Alcove Hideouts in Catacombs
  addHideoutProp(
    catacombGroup,
    'catacombs',
    'hide_cat_west',
    'Shadowed Crypt Alcove',
    -14.2,
    1.2,
    -12.2,
    1.2,
    Math.PI / 2,
    'alcove'
  );
  addHideoutProp(
    catacombGroup,
    'catacombs',
    'hide_cat_east',
    'Curtained Bone Niche',
    14.2,
    -7.5,
    12.2,
    -7.5,
    -Math.PI / 2,
    'alcove'
  );

  // =========================================================================
  // DRIFTING HORROR ATMOSPHERE PARTICLES (Ash / Mist Motes)
  // =========================================================================
  const particleCount = 420;
  const pPositions = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPositions[i * 3] = (Math.random() - 0.5) * 68;
    pPositions[i * 3 + 1] = Math.random() * 11;
    pPositions[i * 3 + 2] = (Math.random() - 0.5) * 68;
  }
  const pGeom = new THREE.BufferGeometry();
  pGeom.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0xd8c6d4,
    size: 0.11,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const ambientParticles = new THREE.Points(pGeom, pMat);
  scene.add(ambientParticles);

  const setTownPower = (on: boolean) => {
    for (const fl of flickerLights) {
      if (fl.category === 'streetlight' || fl.category === 'neon') {
        fl.enabled = on;
        if (!on) fl.light.intensity = 0;
      }
    }
  };

  const setBrazierLit = (id: string, lit: boolean) => {
    const flame = brazierFlames.get(id);
    if (flame) flame.visible = lit;
    for (const fl of flickerLights) {
      if (fl.brazierId === id) {
        fl.enabled = lit;
        if (!lit) fl.light.intensity = 0;
      }
    }
  };

  const setCatacombFloodlight = (on: boolean) => {
    for (const spot of catacombFloodlights) {
      spot.intensity = on ? 65 : 0;
    }
  };

  const update = (time: number, dt: number, activeZone: ZoneId, flashlightFocused: boolean) => {
    // Flicker candles, braziers, neon sign, clinic beacon
    for (const fl of flickerLights) {
      if (!fl.enabled) {
        fl.light.intensity = 0;
        continue;
      }
      if (fl.category === 'candle' || fl.category === 'brazier') {
        const wave =
          Math.sin(time * fl.speed + fl.phase) * 0.14 +
          Math.sin(time * fl.speed * 2.3 + fl.phase * 1.7) * 0.08;
        fl.light.intensity = fl.baseIntensity * (1 + wave);
      } else if (fl.category === 'neon') {
        const glitch = Math.sin(time * 19 + fl.phase) > 0.92 ? 0.35 : 1;
        fl.light.intensity = fl.baseIntensity * glitch;
      } else if (fl.category === 'clinic') {
        fl.light.intensity = fl.baseIntensity * (0.65 + 0.35 * Math.sin(time * 2.6));
      } else {
        fl.light.intensity = fl.baseIntensity * (0.94 + 0.06 * Math.sin(time * fl.speed + fl.phase));
      }
    }

    // Pulse brazier flames subtly
    brazierFlames.forEach((flame, id) => {
      if (!flame.visible) return;
      const offset = id.charCodeAt(id.length - 1);
      flame.scale.set(
        1 + Math.sin(time * 11 + offset) * 0.08,
        1 + Math.cos(time * 14 + offset) * 0.14,
        1 + Math.sin(time * 10 + offset) * 0.08
      );
    });

    // Subtle emissive highlight on pact ribbons when focusing flashlight (RMB)
    matCrimsonRibbon.emissiveIntensity = flashlightFocused ? 1.65 : 0.48;

    // Move drifting ash/mist particles with active zone elevation
    const baseY = activeZone === 'catacombs' ? CATACOMB_Y : 0;
    ambientParticles.position.y = baseY;
    const posAttr = ambientParticles.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i++) {
      let y = posAttr.getY(i) - dt * 0.24;
      const x = posAttr.getX(i) + Math.sin(time * 0.5 + i) * dt * 0.12;
      if (y < 0.2) y = activeZone === 'catacombs' ? 6.8 : 10.5;
      posAttr.setXY(i, x, y);
    }
    posAttr.needsUpdate = true;
  };

  return {
    townGroup,
    catacombGroup,
    collision,
    flickerLights,
    interactableVisuals,
    brazierFlames,
    catacombFloodlights,
    ambientParticles,
    ribbonTrailObjects,
    setTownPower,
    setBrazierLit,
    setCatacombFloodlight,
    update,
  };
}
