import type { CollisionWorld, Vec2, ZoneId } from '../world/collision';
import type { PinkyAnimState } from '../entities/pinkyRig';

export interface PinkyPerceptionInput {
  playerZone: ZoneId;
  playerX: number;
  playerZ: number;
  playerHidden: boolean;
  playerCrouching: boolean;
  playerSprinting: boolean;
  flashlightOn: boolean;
  flashlightFocused: boolean;
  playerFacingX: number;
  playerFacingZ: number;
  stealthBonus: number; // 0..0.35 from RPG traits
  aggressionLevel: number; // 0..3 escalates across acts & defiance
  catacombFloodlit: boolean;
}

export interface PinkyStepResult {
  caughtPlayer: boolean;
  spottedPlayerJustNow: boolean;
  terrorLevel: number; // 0..1 proximity/chase dread
  distanceToPlayer: number;
  stunnedJustNow: boolean;
}

const TOWN_WAYPOINTS: Vec2[] = [
  { x: 0, z: -6 },
  { x: -13, z: 3 },
  { x: -10, z: 16 },
  { x: 0, z: 17 },
  { x: 12, z: 13 },
  { x: 14, z: -3 },
  { x: 9, z: -11 },
];

const CATACOMB_WAYPOINTS: Vec2[] = [
  { x: 0, z: -12 },
  { x: -11, z: -8 },
  { x: -11, z: 3 },
  { x: 0, z: 7 },
  { x: 11, z: 3 },
  { x: 11, z: -8 },
];

/**
 * Pure, testable AI state machine for "Pinky" Promise.
 * Handles stalking patrols, sound investigation, stealth line-of-sight,
 * focused-flashlight stunning, and relentless pursuit.
 */
export class PinkyAI {
  zone: ZoneId = 'catacombs';
  x = 0;
  z = -15.2;
  yaw = 0;
  state: PinkyAnimState = 'altar';
  speed = 0;

  private waypointIndex = 0;
  private investigateTarget: Vec2 | null = null;
  private stateTimer = 0;
  private flashlightBurn = 0;
  private sawPlayerEnterHideout = false;
  private lastKnownPlayer: Vec2 | null = null;

  placeAtAltar(): void {
    this.zone = 'catacombs';
    this.x = 0;
    this.z = -14.8;
    this.yaw = 0;
    this.state = 'altar';
    this.speed = 0;
    this.investigateTarget = null;
    this.sawPlayerEnterHideout = false;
  }

  deployToZone(zone: ZoneId, x: number, z: number, startState: PinkyAnimState = 'patrol'): void {
    this.zone = zone;
    this.x = x;
    this.z = z;
    this.state = startState;
    this.waypointIndex = 0;
    this.investigateTarget = null;
    this.stateTimer = 0;
    this.sawPlayerEnterHideout = false;
  }

  triggerStun(duration = 3.2): void {
    this.state = 'stunned';
    this.stateTimer = duration;
    this.flashlightBurn = 0;
  }

  triggerChase(px: number, pz: number): void {
    this.state = 'chase';
    this.lastKnownPlayer = { x: px, z: pz };
    this.stateTimer = 7.0;
  }

  update(
    dt: number,
    collision: CollisionWorld,
    input: PinkyPerceptionInput
  ): PinkyStepResult {
    // If Pinky is in a different zone than the player, keep quiet
    if (this.zone !== input.playerZone) {
      this.speed = 0;
      return {
        caughtPlayer: false,
        spottedPlayerJustNow: false,
        terrorLevel: 0,
        distanceToPlayer: 999,
        stunnedJustNow: false,
      };
    }

    const dx = input.playerX - this.x;
    const dz = input.playerZ - this.z;
    const dist = Math.hypot(dx, dz);

    // Waiting at Pact Altar (non-hostile dialogue stance)
    if (this.state === 'altar') {
      this.speed = 0;
      this.yaw = Math.atan2(dx, dz);
      const altarTerror = Math.max(0, 1 - dist / 16) * 0.32;
      return {
        caughtPlayer: false,
        spottedPlayerJustNow: false,
        terrorLevel: altarTerror,
        distanceToPlayer: dist,
        stunnedJustNow: false,
      };
    }

    // Check if stunned (blinded by focused beam or Catacomb floodlights)
    if (this.state === 'stunned') {
      this.speed = 0;
      this.stateTimer -= dt;
      if (this.stateTimer <= 0) {
        this.state = 'investigate';
        this.investigateTarget = this.lastKnownPlayer ?? { x: input.playerX, z: input.playerZ };
        this.stateTimer = 4.5;
      }
      return {
        caughtPlayer: false,
        spottedPlayerJustNow: false,
        terrorLevel: Math.max(0.15, 1 - dist / 20) * 0.55,
        distanceToPlayer: dist,
        stunnedJustNow: false,
      };
    }

    // Line of sight check
    const hasLOS =
      dist < 26 && collision.hasLineOfSight(this.zone, this.x, this.z, input.playerX, input.playerZ);

    // Focused RMB flashlight burn can briefly stun Pinky!
    let stunnedJustNow = false;
    if (input.flashlightOn && input.flashlightFocused && hasLOS && dist < 13 && !input.playerHidden) {
      const toPinkyX = -dx / Math.max(0.001, dist);
      const toPinkyZ = -dz / Math.max(0.001, dist);
      const align = toPinkyX * input.playerFacingX + toPinkyZ * input.playerFacingZ;
      if (align > 0.86) {
        this.flashlightBurn += dt * (input.catacombFloodlit ? 2.1 : 1.0);
        if (this.flashlightBurn >= 1.35) {
          this.triggerStun(input.catacombFloodlit ? 4.8 : 2.6);
          stunnedJustNow = true;
          return {
            caughtPlayer: false,
            spottedPlayerJustNow: false,
            terrorLevel: 0.4,
            distanceToPlayer: dist,
            stunnedJustNow: true,
          };
        }
      }
    } else {
      this.flashlightBurn = Math.max(0, this.flashlightBurn - dt * 0.6);
    }

    // Sight & Hearing ranges tuned by crouch, flashlight, and RPG stealth trait
    const stealthMul = Math.max(0.55, 1 - input.stealthBonus);
    const baseSight = (input.flashlightOn ? 18.5 : 10.5) * (input.playerCrouching ? 0.68 : 1.0) * stealthMul;
    const sightRange = baseSight + input.aggressionLevel * 1.6;
    const hearRange = (input.playerSprinting ? 15.5 : input.playerCrouching ? 2.2 : 6.2) * stealthMul;

    if (!input.playerHidden) {
      this.sawPlayerEnterHideout = false;
    }

    const canSeePlayer =
      hasLOS &&
      dist <= sightRange &&
      (!input.playerHidden || this.sawPlayerEnterHideout);
    const canHearPlayer = !input.playerHidden && dist <= hearRange && (input.playerSprinting || dist < 3.0);

    let spottedPlayerJustNow = false;
    if (canSeePlayer) {
      if (this.state !== 'chase') {
        spottedPlayerJustNow = true;
      }
      this.state = 'chase';
      this.lastKnownPlayer = { x: input.playerX, z: input.playerZ };
      this.stateTimer = 5.5 + input.aggressionLevel * 0.8;
      if (input.playerHidden) {
        this.sawPlayerEnterHideout = true;
      }
    } else if (canHearPlayer && this.state !== 'chase') {
      this.state = 'investigate';
      this.investigateTarget = { x: input.playerX, z: input.playerZ };
      this.stateTimer = 6.0;
    }

    // If player slips into a hideout while Pinky is actively seeing them from close range
    if (input.playerHidden && this.state === 'chase' && hasLOS && dist < 8.5) {
      this.sawPlayerEnterHideout = true;
    }

    // Steering & target selection
    let target: Vec2 | null = null;
    const basePatrolSpeed = 2.35 + input.aggressionLevel * 0.22;
    const baseChaseSpeed = 4.45 + input.aggressionLevel * 0.34 - (input.catacombFloodlit ? 0.9 : 0);

    if (this.state === 'chase') {
      if (canSeePlayer) {
        target = { x: input.playerX, z: input.playerZ };
      } else {
        target = this.lastKnownPlayer;
        this.stateTimer -= dt;
        if (this.stateTimer <= 0 || !target) {
          this.state = 'investigate';
          this.investigateTarget = this.lastKnownPlayer;
          this.stateTimer = 4.0;
        }
      }
      this.speed = baseChaseSpeed;
    } else if (this.state === 'investigate') {
      target = this.investigateTarget;
      this.speed = basePatrolSpeed * 1.18;
      this.stateTimer -= dt;
      if (!target || Math.hypot(target.x - this.x, target.z - this.z) < 1.2 || this.stateTimer <= 0) {
        this.state = 'patrol';
        this.investigateTarget = null;
      }
    } else {
      const wps = this.zone === 'town' ? TOWN_WAYPOINTS : CATACOMB_WAYPOINTS;
      target = wps[this.waypointIndex % wps.length];
      if (Math.hypot(target.x - this.x, target.z - this.z) < 1.4) {
        this.waypointIndex = (this.waypointIndex + 1) % wps.length;
        target = wps[this.waypointIndex];
      }
      this.speed = basePatrolSpeed;
    }

    // Move smoothly toward target with simple obstacle avoidance
    if (target && this.speed > 0.01) {
      const tx = target.x - this.x;
      const tz = target.z - this.z;
      const tDist = Math.hypot(tx, tz);
      if (tDist > 0.15) {
        const dirX = tx / tDist;
        const dirZ = tz / tDist;
        const desiredYaw = Math.atan2(dirX, dirZ);
        let diff = desiredYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, dt * 7.5);

        const nextX = this.x + dirX * this.speed * dt;
        const nextZ = this.z + dirZ * this.speed * dt;
        const resolved = collision.resolveCircle(this.zone, nextX, nextZ, 0.58);

        // If stuck on a corner, nudge perpendicular
        const moved = Math.hypot(resolved.x - this.x, resolved.z - this.z);
        if (moved < this.speed * dt * 0.25) {
          const slide = collision.resolveCircle(
            this.zone,
            this.x - dirZ * this.speed * dt * 0.85,
            this.z + dirX * this.speed * dt * 0.85,
            0.58
          );
          this.x = slide.x;
          this.z = slide.z;
        } else {
          this.x = resolved.x;
          this.z = resolved.z;
        }
      }
    }

    // Grab check (Pinky's long right pinky reaches ~1.7m!)
    const caughtPlayer =
      this.state === 'chase' &&
      dist < 1.72 &&
      (!input.playerHidden || this.sawPlayerEnterHideout);

    const proximityTerror = Math.max(0, 1 - dist / 24);
    const terrorLevel = Math.min(
      1,
      this.state === 'chase' ? Math.max(0.65, proximityTerror * 1.15) : proximityTerror * 0.72
    );

    return {
      caughtPlayer,
      spottedPlayerJustNow,
      terrorLevel,
      distanceToPlayer: dist,
      stunnedJustNow,
    };
  }
}
