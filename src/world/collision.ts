export type ZoneId = 'town' | 'catacombs';

export interface ColliderBox {
  id: string;
  zone: ZoneId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Whether this collider blocks Pinky's vision / flashlight raycasts. Defaults to true. */
  blocksSight?: boolean;
  /** Optional height for 3D camera ray collision (relative to zone floor). */
  height?: number;
}

export interface HideoutSpot {
  id: string;
  zone: ZoneId;
  label: string;
  x: number;
  z: number;
  exitX: number;
  exitZ: number;
  facingYaw: number;
}

export interface Vec2 {
  x: number;
  z: number;
}

/**
 * Pure deterministic collision & line-of-sight manager shared by Player movement,
 * Third-Person Over-the-Shoulder camera spring-arm, and Pinky Promise AI.
 */
export class CollisionWorld {
  private readonly boxes: ColliderBox[] = [];
  private readonly hideouts: HideoutSpot[] = [];

  addBox(box: ColliderBox): void {
    this.boxes.push({
      blocksSight: true,
      height: 4.5,
      ...box,
    });
  }

  addHideout(spot: HideoutSpot): void {
    this.hideouts.push(spot);
  }

  getHideouts(zone: ZoneId): HideoutSpot[] {
    return this.hideouts.filter((h) => h.zone === zone);
  }

  getBoxes(zone: ZoneId): ColliderBox[] {
    return this.boxes.filter((b) => b.zone === zone);
  }

  /**
   * Resolves circle-vs-AABB collisions iteratively so sliding along walls feels
   * smooth and never snags on corners.
   */
  resolveCircle(zone: ZoneId, x: number, z: number, radius: number): Vec2 {
    let rx = x;
    let rz = z;

    // Zone world outer bounds
    const bound = zone === 'town' ? 37.5 : 15.2;
    const minZBound = zone === 'town' ? -37.5 : -20.8;
    const maxZBound = zone === 'town' ? 37.5 : 13.8;
    rx = Math.max(-bound, Math.min(bound, rx));
    rz = Math.max(minZBound, Math.min(maxZBound, rz));

    for (let iter = 0; iter < 3; iter++) {
      for (const box of this.boxes) {
        if (box.zone !== zone) continue;
        const closestX = Math.max(box.minX, Math.min(rx, box.maxX));
        const closestZ = Math.max(box.minZ, Math.min(rz, box.maxZ));
        const dx = rx - closestX;
        const dz = rz - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-8) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            rx += (dx / dist) * push;
            rz += (dz / dist) * push;
          } else {
            // Center is inside the box; push out along shortest axis
            const penLeft = Math.abs(rx - box.minX);
            const penRight = Math.abs(box.maxX - rx);
            const penTop = Math.abs(rz - box.minZ);
            const penBottom = Math.abs(box.maxZ - rz);
            const m = Math.min(penLeft, penRight, penTop, penBottom);
            if (m === penLeft) rx = box.minX - radius;
            else if (m === penRight) rx = box.maxX + radius;
            else if (m === penTop) rz = box.minZ - radius;
            else rz = box.maxZ + radius;
          }
        }
      }
    }

    return { x: rx, z: rz };
  }

  /**
   * 2D slab raycast against sight-blocking boxes in a zone.
   * Returns normalized hit fraction t in [0, 1] or 1 if unobstructed.
   */
  raycast2D(zone: ZoneId, ax: number, az: number, bx: number, bz: number): number {
    const dx = bx - ax;
    const dz = bz - az;
    let closestT = 1;

    for (const box of this.boxes) {
      if (box.zone !== zone || box.blocksSight === false) continue;
      const t = segmentIntersectsAABB(ax, az, dx, dz, box);
      if (t !== null && t < closestT) {
        closestT = t;
      }
    }
    return closestT;
  }

  hasLineOfSight(zone: ZoneId, ax: number, az: number, bx: number, bz: number): boolean {
    return this.raycast2D(zone, ax, az, bx, bz) >= 0.995;
  }
}

function segmentIntersectsAABB(
  ox: number,
  oz: number,
  dx: number,
  dz: number,
  box: ColliderBox
): number | null {
  let tmin = 0;
  let tmax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (ox < box.minX || ox > box.maxX) return null;
  } else {
    let t1 = (box.minX - ox) / dx;
    let t2 = (box.maxX - ox) / dx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dz) < 1e-8) {
    if (oz < box.minZ || oz > box.maxZ) return null;
  } else {
    let t1 = (box.minZ - oz) / dz;
    let t2 = (box.maxZ - oz) / dz;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= 1 ? tmin : null;
}
