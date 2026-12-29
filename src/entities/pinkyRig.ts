import * as THREE from 'three';
import type { TextureLibrary } from '../engine/textures';

export type PinkyAnimState = 'altar' | 'patrol' | 'investigate' | 'chase' | 'stunned';

export interface PinkyRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  rightArmPivot: THREE.Group;
  pinkySegments: THREE.Group[];
  leftWingPivot: THREE.Group;
  rightWingPivot: THREE.Group;
  eyeGlowLight: THREE.PointLight;
  updateAnimation: (time: number, dt: number, speed: number, state: PinkyAnimState) => void;
}

/**
 * Builds the articulated 3D horror mascot rig for "Pinky" Promise, faithfully
 * capturing the cotton-candy plush fur, Cheshire needle-tooth grin, horns,
 * pastel bat wings, burgundy Victorian coat, "PROMISE PAL" hangtag, and
 * the unmistakable 2.3-meter ribbon-tied snaking right pinky finger.
 */
export function createPinkyRig(textures: TextureLibrary): PinkyRig {
  const root = new THREE.Group();
  root.name = 'PinkyPromise';

  const matFur = new THREE.MeshStandardMaterial({
    map: textures.pinkyFur.map,
    bumpMap: textures.pinkyFur.bumpMap,
    bumpScale: 0.12,
    roughness: 0.92,
    metalness: 0.02,
  });

  const matInnerEar = new THREE.MeshStandardMaterial({
    color: 0xd98aa8,
    roughness: 0.82,
  });

  const matHorn = new THREE.MeshStandardMaterial({
    color: 0x3b2c26,
    roughness: 0.72,
    metalness: 0.08,
  });

  const matVelvet = new THREE.MeshStandardMaterial({
    map: textures.velvet.map,
    bumpMap: textures.velvet.bumpMap,
    bumpScale: 0.08,
    roughness: 0.82,
    metalness: 0.08,
  });

  const matLace = new THREE.MeshStandardMaterial({
    map: textures.lace.map,
    bumpMap: textures.lace.bumpMap,
    bumpScale: 0.06,
    roughness: 0.86,
  });

  const matWingMembrane = new THREE.MeshStandardMaterial({
    color: 0xcfa4c8,
    roughness: 0.76,
    side: THREE.DoubleSide,
  });

  const matRibbon = new THREE.MeshStandardMaterial({
    color: 0xc4122e,
    emissive: 0x450410,
    emissiveIntensity: 0.55,
    roughness: 0.42,
    side: THREE.DoubleSide,
  });

  const matClaw = new THREE.MeshStandardMaterial({
    color: 0xdfd3be,
    roughness: 0.35,
    metalness: 0.1,
  });

  const matGold = new THREE.MeshStandardMaterial({
    color: 0xb88b3a,
    roughness: 0.35,
    metalness: 0.82,
  });

  // -------------------------------------------------------------------------
  // PELVIS & FURRY LEGS
  // -------------------------------------------------------------------------
  const bodyPivot = new THREE.Group();
  bodyPivot.position.y = 1.25;
  root.add(bodyPivot);

  const pelvis = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), matFur);
  pelvis.scale.set(1.05, 0.85, 0.9);
  pelvis.castShadow = true;
  bodyPivot.add(pelvis);

  const makeLeg = (side: -1 | 1): THREE.Group => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.28, -0.1, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 6, 10), matFur);
    thigh.position.y = -0.34;
    thigh.castShadow = true;

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.52, 6, 10), matFur);
    shin.position.set(0, -0.84, -0.04);
    shin.castShadow = true;

    const foot = new THREE.Mesh(new THREE.SphereGeometry(0.19, 10, 8), matFur);
    foot.scale.set(0.95, 0.55, 1.35);
    foot.position.set(0, -1.12, 0.12);

    // Foot claws
    for (let c = -1; c <= 1; c++) {
      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.16, 6), matClaw);
      claw.rotation.x = Math.PI * 0.45;
      claw.position.set(c * 0.08, -1.15, 0.34);
      hip.add(claw);
    }

    hip.add(thigh, shin, foot);
    return hip;
  };

  const leftLegPivot = makeLeg(-1);
  const rightLegPivot = makeLeg(1);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // -------------------------------------------------------------------------
  // TORSO — VICTORIAN BURGUNDY VELVET TAILCOAT & LACE RUFFLE
  // -------------------------------------------------------------------------
  const torsoGroup = new THREE.Group();
  torsoGroup.position.y = 0.2;
  bodyPivot.add(torsoGroup);

  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.33, 0.92, 12), matVelvet);
  chest.position.y = 0.46;
  chest.scale.set(1.12, 1, 0.82);
  chest.castShadow = true;
  torsoGroup.add(chest);

  // Coat tails flaring behind
  const coatTailL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 0.08), matVelvet);
  coatTailL.position.set(-0.2, -0.18, -0.28);
  coatTailL.rotation.x = 0.18;
  const coatTailR = coatTailL.clone();
  coatTailR.position.x = 0.2;
  torsoGroup.add(coatTailL, coatTailR);

  // Frilly yellowed lace neck ruffle
  const ruffle = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.13, 8, 18), matLace);
  ruffle.rotation.x = Math.PI / 2;
  ruffle.position.set(0, 0.94, 0.05);
  torsoGroup.add(ruffle);

  // Hanging "PROMISE PAL" Tag + Gold Medallion on chest
  const tagMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.42),
    new THREE.MeshStandardMaterial({
      map: textures.promisePalTag,
      roughness: 0.78,
      side: THREE.DoubleSide,
    })
  );
  tagMesh.position.set(0.08, 0.62, 0.38);
  tagMesh.rotation.z = -0.14;
  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), matGold);
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(-0.04, 0.48, 0.37);
  torsoGroup.add(tagMesh, medallion);

  // -------------------------------------------------------------------------
  // PASTEL BAT WINGS (Left & Right)
  // -------------------------------------------------------------------------
  const makeWing = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.36, 0.85, -0.24);

    const wingShape = new THREE.Shape();
    wingShape.moveTo(0, 0);
    wingShape.quadraticCurveTo(side * 0.55, 0.62, side * 1.15, 0.58);
    wingShape.quadraticCurveTo(side * 0.95, 0.05, side * 0.82, -0.35);
    wingShape.quadraticCurveTo(side * 0.48, -0.15, side * 0.35, -0.45);
    wingShape.quadraticCurveTo(side * 0.16, -0.18, 0, -0.32);
    wingShape.closePath();

    const membrane = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), matWingMembrane);
    membrane.castShadow = true;

    const topBone = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 1.22, 6), matFur);
    topBone.rotation.z = side * -1.12;
    topBone.position.set(side * 0.55, 0.28, 0.02);

    pivot.add(membrane, topBone);
    pivot.rotation.y = side * -0.42;
    return pivot;
  };

  const leftWingPivot = makeWing(-1);
  const rightWingPivot = makeWing(1);
  torsoGroup.add(leftWingPivot, rightWingPivot);

  // -------------------------------------------------------------------------
  // HEAD — CAT EARS, CURVED HORNS, WIDE UNSETTLING EYES, CHESHIRE NEEDLE TEETH
  // -------------------------------------------------------------------------
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.22, 0.14);
  torsoGroup.add(headGroup);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.46, 18, 16), matFur);
  cranium.scale.set(1.16, 0.96, 1.0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Fluffy cheek tufts
  for (const s of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.34, 7), matFur);
    cheek.rotation.z = s * -1.35;
    cheek.position.set(s * 0.48, -0.08, 0.05);
    headGroup.add(cheek);
  }

  // Pointed Cat Ears
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.52, 8), matFur);
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.34, 6), matInnerEar);
    inner.position.set(0, -0.02, 0.07);
    ear.add(outer, inner);
    ear.position.set(s * 0.38, 0.46, -0.02);
    ear.rotation.z = s * -0.42;
    ear.rotation.x = 0.12;
    headGroup.add(ear);
  }

  // Curved Dark Ribbed Demon Horns
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.44, 8), matHorn);
    horn.position.set(s * 0.17, 0.52, 0.06);
    horn.rotation.z = s * -0.22;
    horn.rotation.x = 0.25;
    headGroup.add(horn);
  }

  // Wide Unsettling Eyes (catch flashlight + eerie faint crimson pupil glow)
  const matSclera = new THREE.MeshStandardMaterial({
    color: 0xf7eef2,
    emissive: 0x3b1220,
    emissiveIntensity: 0.45,
    roughness: 0.14,
  });
  const matIris = new THREE.MeshStandardMaterial({
    color: 0x992448,
    emissive: 0xd42255,
    emissiveIntensity: 1.15,
    roughness: 0.1,
  });
  const matPupil = new THREE.MeshBasicMaterial({ color: 0x090408 });

  for (const s of [-1, 1]) {
    const eye = new THREE.Group();
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.12, 12, 12), matSclera);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.078, 10, 10), matIris);
    iris.position.z = 0.062;
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 10), matPupil);
    pupil.position.z = 0.098;
    eye.add(sclera, iris, pupil);
    eye.position.set(s * 0.2, 0.12, 0.37);
    headGroup.add(eye);
  }

  // Subtle eerie eye glow point light so you spot Pinky staring in the dark!
  const eyeGlowLight = new THREE.PointLight(0xff427a, 1.4, 5.5, 1.8);
  eyeGlowLight.position.set(0, 0.12, 0.56);
  headGroup.add(eyeGlowLight);

  // Small Pink Cat Nose
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.08, 4), matInnerEar);
  nose.rotation.x = Math.PI;
  nose.position.set(0, -0.02, 0.47);
  headGroup.add(nose);

  // Giant Gaping Cheshire Smile with Needle Teeth
  const mouthCavity = new THREE.Mesh(
    new THREE.SphereGeometry(0.32, 14, 10, 0, Math.PI, Math.PI * 0.38, Math.PI * 0.46),
    new THREE.MeshBasicMaterial({ color: 0x1a0308, side: THREE.DoubleSide })
  );
  mouthCavity.position.set(0, -0.1, 0.2);
  mouthCavity.scale.set(1.22, 0.88, 1.0);
  headGroup.add(mouthCavity);

  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xf5efe0,
    emissive: 0x261d14,
    emissiveIntensity: 0.25,
    roughness: 0.25,
  });
  const toothCount = 11;
  for (let i = 0; i < toothCount; i++) {
    const t = (i / (toothCount - 1)) * 2 - 1; // -1..1
    const angle = t * 0.92;
    const tx = Math.sin(angle) * 0.36;
    const tz = Math.cos(angle) * 0.31 + 0.18;
    const arcY = Math.pow(t, 2) * 0.14;

    // Upper needle tooth
    const topTooth = new THREE.Mesh(new THREE.ConeGeometry(0.024, 0.11, 5), toothMat);
    topTooth.rotation.x = Math.PI;
    topTooth.position.set(tx, -0.12 + arcY, tz);
    headGroup.add(topTooth);

    // Lower needle tooth
    const botTooth = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.095, 5), toothMat);
    botTooth.position.set(tx * 0.94, -0.25 + arcY * 0.72, tz - 0.02);
    headGroup.add(botTooth);
  }

  // -------------------------------------------------------------------------
  // LEFT ARM (Normal Claws & Lace Cuff)
  // -------------------------------------------------------------------------
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.5, 0.78, 0);
  const leftSleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.55, 6, 8), matVelvet);
  leftSleeve.position.y = -0.32;
  const leftCuff = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.045, 6, 12), matLace);
  leftCuff.rotation.x = Math.PI / 2;
  leftCuff.position.y = -0.62;
  const leftHand = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), matFur);
  leftHand.position.y = -0.78;
  leftArmPivot.add(leftSleeve, leftCuff, leftHand);
  torsoGroup.add(leftArmPivot);

  // -------------------------------------------------------------------------
  // RIGHT ARM + OVERSIZED HAND + UNMISTAKABLE 2.3M LONG SNAKING PINKY FINGER!
  // -------------------------------------------------------------------------
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.52, 0.78, 0.04);
  torsoGroup.add(rightArmPivot);

  const rightUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.5, 6, 8), matVelvet);
  rightUpper.position.set(0.06, -0.26, 0.14);
  rightUpper.rotation.x = -0.52;
  rightArmPivot.add(rightUpper);

  const rightCuff = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 6, 14), matLace);
  rightCuff.position.set(0.12, -0.48, 0.36);
  rightCuff.rotation.x = 0.8;
  rightArmPivot.add(rightCuff);

  // Oversized Right Hand (Fist curled except the giant extended pinky!)
  const rightHandGroup = new THREE.Group();
  rightHandGroup.position.set(0.15, -0.55, 0.52);
  rightArmPivot.add(rightHandGroup);

  const palm = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), matFur);
  palm.scale.set(1.05, 0.92, 1.15);
  palm.castShadow = true;
  rightHandGroup.add(palm);

  // Curled thumb & 3 regular fingers
  for (let f = 0; f < 3; f++) {
    const finger = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.18, 5, 8), matFur);
    finger.position.set(-0.12 + f * 0.09, -0.06, 0.22);
    finger.rotation.x = 1.25;
    rightHandGroup.add(finger);
  }
  const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 5, 8), matFur);
  thumb.position.set(-0.2, 0.08, 0.14);
  thumb.rotation.z = 0.7;
  rightHandGroup.add(thumb);

  // =========================================================================
  // THE SIGNATURE UNMISTAKABLY LONG RIGHT PINKY FINGER (7 Articulated Bones!)
  // =========================================================================
  const pinkySegments: THREE.Group[] = [];
  let parentJoint: THREE.Object3D = rightHandGroup;
  const segCount = 7;
  const segLen = 0.33; // 7 * 0.33 = ~2.31 meters of snaking plush pinky horror!

  for (let i = 0; i < segCount; i++) {
    const joint = new THREE.Group();
    if (i === 0) {
      joint.position.set(0.18, -0.02, 0.16);
    } else {
      joint.position.set(0, 0, segLen);
    }

    const radius = 0.092 - i * 0.0055;
    const segMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(radius, segLen * 0.85, 6, 10),
      matFur
    );
    segMesh.rotation.x = Math.PI / 2;
    segMesh.position.z = segLen * 0.5;
    segMesh.castShadow = true;
    joint.add(segMesh);

    // Bright Crimson Silk Bow Ribbon tied around segment 4 (exact match to pinky.png!)
    if (i === 4) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(radius + 0.022, 0.028, 8, 16), matRibbon);
      band.position.z = segLen * 0.45;
      joint.add(band);

      const bowL = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), matRibbon);
      bowL.rotation.z = Math.PI * 0.42;
      bowL.position.set(-0.12, 0.09, segLen * 0.45);
      const bowR = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 6), matRibbon);
      bowR.rotation.z = -Math.PI * 0.42;
      bowR.position.set(0.12, 0.09, segLen * 0.45);

      const tailL = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.32), matRibbon);
      tailL.position.set(-0.07, -0.14, segLen * 0.45);
      tailL.rotation.z = 0.24;
      const tailR = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.32), matRibbon);
      tailR.position.set(0.07, -0.14, segLen * 0.45);
      tailR.rotation.z = -0.24;

      joint.add(bowL, bowR, tailL, tailR);
    }

    // Curved Gleaming Ivory Claw at the tip of the final pinky segment!
    if (i === segCount - 1) {
      const clawTip = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.24, 7), matClaw);
      clawTip.rotation.x = Math.PI * 0.42;
      clawTip.position.set(0, 0.03, segLen + 0.07);
      joint.add(clawTip);
    }

    parentJoint.add(joint);
    pinkySegments.push(joint);
    parentJoint = joint;
  }

  // Slight scale up so Pinky looms tall (~2.7m) over the player in OTS view
  root.scale.setScalar(1.06);

  let walkPhase = 0;

  const updateAnimation = (
    time: number,
    dt: number,
    speed: number,
    state: PinkyAnimState
  ) => {
    const strideRate = state === 'chase' ? 2.4 : 1.5;
    walkPhase += dt * speed * strideRate;
    const strideAmp = Math.min(1, speed / 3.4);

    // Legs & heavy mascot bob
    leftLegPivot.rotation.x = Math.sin(walkPhase) * 0.65 * strideAmp;
    rightLegPivot.rotation.x = -Math.sin(walkPhase) * 0.65 * strideAmp;
    bodyPivot.position.y = 1.25 + Math.abs(Math.cos(walkPhase)) * 0.09 * strideAmp;

    // Creepy hunched torso lean
    const targetLean = state === 'chase' ? 0.34 : state === 'stunned' ? -0.28 : 0.14;
    torsoGroup.rotation.x += (targetLean - torsoGroup.rotation.x) * Math.min(1, dt * 8);
    torsoGroup.rotation.z = Math.sin(walkPhase) * 0.08 * strideAmp;

    // Uncanny tilted head twitch
    const headTilt =
      state === 'stunned'
        ? Math.sin(time * 26) * 0.35
        : Math.sin(time * 1.4) * 0.16 + (state === 'chase' ? Math.sin(time * 9) * 0.12 : 0);
    headGroup.rotation.z = headTilt;
    headGroup.rotation.y = Math.sin(time * 0.9) * 0.18;

    // Wings twitch & flare dramatically during chases
    const wingFlare = state === 'chase' ? 0.45 : state === 'stunned' ? -0.25 : 0.08;
    const wingFlutter = Math.sin(time * (state === 'chase' ? 14 : 3.2)) * 0.14;
    leftWingPivot.rotation.y = 0.42 + wingFlare + wingFlutter;
    rightWingPivot.rotation.y = -(0.42 + wingFlare + wingFlutter);

    // Left arm swing
    leftArmPivot.rotation.x = -Math.sin(walkPhase) * 0.5 * strideAmp - (state === 'stunned' ? 1.5 : 0);

    // Right arm & UNMISTAKABLE SNAKING LONG PINKY FINGER choreography!
    if (state === 'altar') {
      // Offering the pinky promise invitingly!
      rightArmPivot.rotation.x = -0.58 + Math.sin(time * 1.8) * 0.08;
      rightArmPivot.rotation.y = -0.25;
      pinkySegments.forEach((seg, idx) => {
        const wave = Math.sin(time * 2.5 - idx * 0.55);
        seg.rotation.y = (idx < 3 ? -0.14 : 0.22) + wave * 0.09;
        seg.rotation.x = (idx > 4 ? -0.35 : 0.06) + Math.cos(time * 2.1 - idx * 0.4) * 0.06;
      });
    } else if (state === 'chase') {
      // Whipping forward like a terrifying grasping lash!
      rightArmPivot.rotation.x = -1.1 + Math.sin(time * 8) * 0.18;
      rightArmPivot.rotation.y = Math.sin(time * 6) * 0.22;
      pinkySegments.forEach((seg, idx) => {
        seg.rotation.y = Math.sin(time * 10 - idx * 0.65) * 0.22;
        seg.rotation.x = -0.05 + Math.cos(time * 9 - idx * 0.5) * 0.14;
      });
    } else if (state === 'stunned') {
      // Recoiling from bright light
      rightArmPivot.rotation.x = -1.65;
      rightArmPivot.rotation.y = 0.45;
      pinkySegments.forEach((seg, idx) => {
        seg.rotation.y = Math.sin(time * 18 + idx) * 0.35;
        seg.rotation.x = 0.28;
      });
    } else {
      // Patrol / Investigate: pinky snakes low and creeps forward
      rightArmPivot.rotation.x = -0.35 + Math.sin(walkPhase) * 0.2 * strideAmp;
      rightArmPivot.rotation.y = -0.12;
      pinkySegments.forEach((seg, idx) => {
        seg.rotation.y = Math.sin(time * 3.1 - idx * 0.55) * 0.2;
        seg.rotation.x = (idx < 3 ? 0.18 : -0.22) + Math.cos(time * 2.6 - idx * 0.5) * 0.08;
      });
    }

    // Eye gleam intensifies when chasing
    eyeGlowLight.intensity = state === 'chase' ? 3.2 : state === 'investigate' ? 2.1 : 1.1;
  };

  return {
    root,
    headGroup,
    rightArmPivot,
    pinkySegments,
    leftWingPivot,
    rightWingPivot,
    eyeGlowLight,
    updateAnimation,
  };
}
