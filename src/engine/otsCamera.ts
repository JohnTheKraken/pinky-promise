import * as THREE from 'three';
import type { CollisionWorld, ZoneId } from '../world/collision';

export interface OTSCameraState {
  yaw: number;
  pitch: number;
  currentFov: number;
  bobPhase: number;
}

/**
 * Resident Evil-style Over-the-Shoulder Third-Person Horror Camera.
 * - Right-shoulder offset with smooth RMB Aim/Focus zoom
 * - Collision spring-arm so walls never clip the viewport
 * - Subtle terror camera shake when Pinky chases
 */
export class OTSCameraController {
  yaw = Math.PI; // Facing north toward Barnaby's Toys on spawn
  pitch = -0.08;
  private currentDistance = 2.7;
  private currentShoulder = 0.62;
  private currentFov = 58;
  private bobPhase = 0;

  rotate(deltaX: number, deltaY: number, sensitivity: number): void {
    this.yaw -= deltaX * 0.0022 * sensitivity;
    this.pitch = Math.max(-0.55, Math.min(0.65, this.pitch - deltaY * 0.0018 * sensitivity));
  }

  getForwardXZ(): { x: number; z: number } {
    return {
      x: Math.sin(this.yaw),
      z: Math.cos(this.yaw),
    };
  }

  getRightXZ(): { x: number; z: number } {
    return {
      x: -Math.cos(this.yaw),
      z: Math.sin(this.yaw),
    };
  }

  update(
    camera: THREE.PerspectiveCamera,
    dt: number,
    time: number,
    zone: ZoneId,
    playerX: number,
    playerY: number,
    playerZ: number,
    crouching: boolean,
    aiming: boolean,
    hiding: boolean,
    speed: number,
    terrorLevel: number,
    collision: CollisionWorld
  ): void {
    const targetDist = hiding ? 0.2 : aiming ? 1.55 : 2.65;
    const targetShoulder = hiding ? 0 : aiming ? 0.52 : 0.62;
    const targetFov = aiming ? 44 : 58;

    this.currentDistance += (targetDist - this.currentDistance) * Math.min(1, dt * 10);
    this.currentShoulder += (targetShoulder - this.currentShoulder) * Math.min(1, dt * 10);
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 10);

    if (Math.abs(camera.fov - this.currentFov) > 0.05) {
      camera.fov = this.currentFov;
      camera.updateProjectionMatrix();
    }

    const eyeHeight = crouching ? 1.18 : 1.58;
    const fwd = this.getForwardXZ();
    const right = this.getRightXZ();

    // Anchor pivot near player's shoulder
    const pivotX = playerX + right.x * this.currentShoulder;
    const pivotY = playerY + eyeHeight;
    const pivotZ = playerZ + right.z * this.currentShoulder;

    // Desired camera position behind & slightly above shoulder
    const horizDist = Math.cos(this.pitch) * this.currentDistance;
    const vertOff = -Math.sin(this.pitch) * this.currentDistance;

    const desiredX = pivotX - fwd.x * horizDist;
    const desiredZ = pivotZ - fwd.z * horizDist;
    const desiredY = Math.max(playerY + 0.45, Math.min(playerY + 5.8, pivotY + vertOff + 0.14));

    // Spring-arm wall raycast so camera never clips behind buildings/catacomb stone
    const hitT = collision.raycast2D(zone, playerX, playerZ, desiredX, desiredZ);
    const safeT = Math.max(0.18, hitT - 0.12);
    const camX = playerX + (desiredX - playerX) * safeT;
    const camZ = playerZ + (desiredZ - playerZ) * safeT;

    // Walking bob + terror micro-tremor
    this.bobPhase += dt * speed * 2.4;
    const bobAmp = hiding ? 0 : Math.min(1, speed / 4.2) * (aiming ? 0.015 : 0.032);
    const shakeAmp = terrorLevel > 0.5 ? (terrorLevel - 0.5) * 0.045 : 0;

    camera.position.set(
      camX + Math.sin(time * 38) * shakeAmp,
      desiredY + Math.sin(this.bobPhase * 2) * bobAmp + Math.cos(time * 43) * shakeAmp,
      camZ
    );

    // Look point far ahead along camera yaw/pitch
    const lookDist = 14;
    const lookX = pivotX + fwd.x * Math.cos(this.pitch) * lookDist;
    const lookY = pivotY + Math.sin(this.pitch) * lookDist;
    const lookZ = pivotZ + fwd.z * Math.cos(this.pitch) * lookDist;
    camera.lookAt(lookX, lookY, lookZ);
  }
}
