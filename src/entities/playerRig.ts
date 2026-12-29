import * as THREE from 'three';

export interface PlayerRig {
  root: THREE.Group;
  flashlight: THREE.SpotLight;
  flashlightTarget: THREE.Object3D;
  beamCone: THREE.Mesh;
  ribbonGlow: THREE.PointLight;
  updateAnimation: (
    time: number,
    dt: number,
    speed: number,
    crouching: boolean,
    aiming: boolean,
    flashlightOn: boolean,
    aimPitch: number
  ) => void;
}

/**
 * Builds the third-person survivor protagonist rig with aimable tactical flashlight,
 * crouching/sprinting stride animation, and the cursed crimson ribbon knotted around
 * the protagonist's right pinky finger.
 */
export function createPlayerRig(scene: THREE.Scene): PlayerRig {
  const root = new THREE.Group();
  root.name = 'PlayerSurvivor';

  const matJacket = new THREE.MeshStandardMaterial({
    color: 0x262d36,
    roughness: 0.85,
  });
  const matPants = new THREE.MeshStandardMaterial({
    color: 0x1a1e26,
    roughness: 0.9,
  });
  const matSkin = new THREE.MeshStandardMaterial({
    color: 0xcfa48a,
    roughness: 0.65,
  });
  const matHair = new THREE.MeshStandardMaterial({
    color: 0x1e1815,
    roughness: 0.88,
  });
  const matPack = new THREE.MeshStandardMaterial({
    color: 0x3b2c20,
    roughness: 0.88,
  });
  const matBoot = new THREE.MeshStandardMaterial({
    color: 0x121010,
    roughness: 0.72,
  });
  const matRibbon = new THREE.MeshStandardMaterial({
    color: 0xe61c42,
    emissive: 0xff1f4b,
    emissiveIntensity: 1.2,
    roughness: 0.35,
  });

  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 0.92;
  root.add(bodyPivot);

  // Legs
  const makeLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.14, 0, 0);
    const leg = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.56, 5, 8), matPants);
    leg.position.y = -0.36;
    leg.castShadow = true;
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 0.24), matBoot);
    boot.position.set(0, -0.74, 0.04);
    hip.add(leg, boot);
    return hip;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  bodyPivot.add(leftLeg, rightLeg);

  // Torso + Parka + Backpack
  const torso = new THREE.Group();
  bodyPivot.add(torso);

  const jacket = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.64, 10), matJacket);
  jacket.position.y = 0.32;
  jacket.scale.set(1.1, 1, 0.76);
  jacket.castShadow = true;
  torso.add(jacket);

  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.055, 6, 12), matJacket);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 0.64, 0);
  torso.add(collar);

  const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.42, 0.18), matPack);
  backpack.position.set(0, 0.36, -0.2);
  backpack.castShadow = true;
  torso.add(backpack);

  // Head
  const head = new THREE.Group();
  head.position.set(0, 0.8, 0.02);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 12), matSkin);
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
    matHair
  );
  hairCap.position.y = 0.02;
  head.add(skull, hairCap);
  torso.add(head);

  // Left Arm (Holds Tactical Flashlight!)
  const leftArm = new THREE.Group();
  leftArm.position.set(-0.26, 0.56, 0.02);
  const lSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.4, 5, 8), matJacket);
  lSleeve.position.set(0, -0.22, 0.12);
  lSleeve.rotation.x = -0.65;
  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), matSkin);
  lHand.position.set(0, -0.36, 0.32);

  const torchMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.026, 0.22, 8),
    new THREE.MeshStandardMaterial({ color: 0x20252d, metalness: 0.8, roughness: 0.3 })
  );
  torchMesh.rotation.x = Math.PI / 2;
  torchMesh.position.set(0, -0.36, 0.42);

  // Subtle warm lens glow on flashlight front (no hard geometric cone disc artifact)
  const beamCone = new THREE.Mesh(
    new THREE.SphereGeometry(0.036, 10, 10),
    new THREE.MeshBasicMaterial({
      color: 0xfff3d6,
    })
  );
  beamCone.position.set(0, -0.36, 0.53);

  leftArm.add(lSleeve, lHand, torchMesh, beamCone);
  torso.add(leftArm);

  // Right Arm (Wearing the Cursed Glowing Red Ribbon on Right Pinky!)
  const rightArm = new THREE.Group();
  rightArm.position.set(0.26, 0.56, 0.02);
  const rSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.4, 5, 8), matJacket);
  rSleeve.position.y = -0.24;
  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 8), matSkin);
  rHand.position.set(0, -0.48, 0.05);

  const pinkyRibbon = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 6, 12), matRibbon);
  pinkyRibbon.position.set(0.04, -0.5, 0.08);
  const ribbonGlow = new THREE.PointLight(0xff2a55, 0.9, 2.4, 2);
  ribbonGlow.position.set(0.06, -0.5, 0.12);
  rightArm.add(rSleeve, rHand, pinkyRibbon, ribbonGlow);
  torso.add(rightArm);

  // Realistic Survival-Horror Tactical Flashlight SpotLight
  const flashlight = new THREE.SpotLight(0xfff1d6, 46, 38, Math.PI / 4.8, 0.72, 1.25);
  flashlight.castShadow = true;
  flashlight.shadow.mapSize.set(1024, 1024);
  flashlight.shadow.bias = -0.0005;

  const flashlightTarget = new THREE.Object3D();
  scene.add(flashlight);
  scene.add(flashlightTarget);
  flashlight.target = flashlightTarget;

  let walkPhase = 0;

  const updateAnimation = (
    time: number,
    dt: number,
    speed: number,
    crouching: boolean,
    aiming: boolean,
    flashlightOn: boolean,
    aimPitch: number
  ) => {
    walkPhase += dt * speed * (crouching ? 2.1 : 2.5);
    const amp = Math.min(1, speed / 4.2);

    leftLeg.rotation.x = Math.sin(walkPhase) * 0.62 * amp;
    rightLeg.rotation.x = -Math.sin(walkPhase) * 0.62 * amp;

    // Smooth crouch drop
    const targetBodyY = crouching ? 0.68 : 0.92 + Math.abs(Math.cos(walkPhase)) * 0.04 * amp;
    bodyPivot.position.y += (targetBodyY - bodyPivot.position.y) * Math.min(1, dt * 12);
    torso.rotation.x += ((crouching ? 0.28 : 0.04) - torso.rotation.x) * Math.min(1, dt * 10);

    // Arm swing & flashlight aim
    rightArm.rotation.x = Math.sin(walkPhase) * 0.48 * amp;
    const targetArmPitch = aiming ? -0.45 - aimPitch * 0.7 : -0.18 - aimPitch * 0.45;
    leftArm.rotation.x += (targetArmPitch - leftArm.rotation.x) * Math.min(1, dt * 14);

    // Pulse red pinky ribbon subtly
    ribbonGlow.intensity = 0.75 + Math.sin(time * 3.4) * 0.25;

    // Sync flashlight world transform from player's shoulder/hand
    const worldPos = new THREE.Vector3();
    torchMesh.getWorldPosition(worldPos);
    flashlight.position.copy(worldPos);

    const forward = new THREE.Vector3(0, 0, 1);
    forward.applyAxisAngle(new THREE.Vector3(1, 0, 0), -aimPitch);
    forward.applyAxisAngle(new THREE.Vector3(0, 1, 0), root.rotation.y);
    flashlightTarget.position.copy(worldPos).addScaledVector(forward, 12);

    beamCone.visible = flashlightOn;
    if (flashlightOn) {
      flashlight.intensity = aiming ? 58 : 30;
      flashlight.angle = aiming ? Math.PI / 8.8 : Math.PI / 5.2;
      flashlight.distance = aiming ? 44 : 32;
    } else {
      flashlight.intensity = 0;
    }
  };

  return {
    root,
    flashlight,
    flashlightTarget,
    beamCone,
    ribbonGlow,
    updateAnimation,
  };
}
