import { describe, expect, it } from 'vitest';
import { CollisionWorld } from '../../world/collision';
import { PinkyAI } from '../pinkyAI';
import { StoryState } from '../storyState';

describe('CollisionWorld', () => {
  it('resolves circle collisions smoothly outside solid AABB blocks', () => {
    const world = new CollisionWorld();
    world.addBox({
      id: 'wall',
      zone: 'town',
      minX: -2,
      maxX: 2,
      minZ: -2,
      maxZ: 2,
    });

    const resolved = world.resolveCircle('town', 1.9, 0, 0.5);
    expect(resolved.x).toBeGreaterThanOrEqual(2.49);
    expect(resolved.z).toBeCloseTo(0, 4);
  });

  it('blocks line of sight when a solid wall sits between Pinky and player', () => {
    const world = new CollisionWorld();
    world.addBox({
      id: 'pillar',
      zone: 'catacombs',
      minX: -1,
      maxX: 1,
      minZ: -1,
      maxZ: 1,
      blocksSight: true,
    });

    expect(world.hasLineOfSight('catacombs', -5, 0, 5, 0)).toBe(false);
    expect(world.hasLineOfSight('catacombs', -5, 3, 5, 3)).toBe(true);
  });
});

describe('StoryState RPG progression & moral choices', () => {
  it('tracks Severance Relics, alignment, boons, and defiance severance eligibility', () => {
    const story = new StoryState();
    expect(story.act).toBe(0);
    expect(story.relicsFound).toBe(0);
    expect(story.canSeverPact()).toBe(false);

    story.collectLedger();
    expect(story.relicsFound).toBe(1);
    expect(story.hasFakeLocket).toBe(true);

    story.act = 1;
    story.completeAct1Holloway(true);
    expect(story.corruption).toBe(1);
    expect(story.stealthBonus).toBeCloseTo(0.18, 2);

    story.act = 2;
    story.collectMusicBox();
    expect(story.snuffBrazier('brazier_1', false).allDone).toBe(false);
    expect(story.snuffBrazier('brazier_2', false).allDone).toBe(false);
    expect(story.snuffBrazier('brazier_3', true).allDone).toBe(true);
    expect(story.resolve).toBe(1);

    story.act = 3;
    story.collectIronShears();
    story.completeAct3Power(false);
    expect(story.act).toBe(4);
    expect(story.floodlightRerouted).toBe(true);
    expect(story.relicsFound).toBe(3);
    expect(story.canSeverPact()).toBe(true);
  });

  it('guides Act 0 player to Pinky Promise altar once inside the Catacombs', () => {
    const story = new StoryState();
    const townObj = story.getActiveObjective('town');
    expect(townObj.zone).toBe('town');
    const catObj = story.getActiveObjective('catacombs');
    expect(catObj.zone).toBe('catacombs');
    expect(catObj.z).toBeCloseTo(-15.5, 1);
  });

  it('plunges Hollowbrook into blackout when player obeys Favor III', () => {
    const story = new StoryState();
    story.act = 3;
    story.completeAct3Power(true);
    expect(story.townPowerCut).toBe(true);
    expect(story.floodlightRerouted).toBe(false);
    expect(story.corruption).toBe(1);
    expect(story.act).toBe(4);
  });
});

describe('PinkyAI stealth & stun behavior', () => {
  it('spots an exposed player in front with flashlight on and enters chase', () => {
    const world = new CollisionWorld();
    const ai = new PinkyAI();
    ai.deployToZone('town', 0, 0, 'patrol');

    const res = ai.update(0.1, world, {
      playerZone: 'town',
      playerX: 0,
      playerZ: 8,
      playerHidden: false,
      playerCrouching: false,
      playerSprinting: false,
      flashlightOn: true,
      flashlightFocused: false,
      playerFacingX: 0,
      playerFacingZ: -1,
      stealthBonus: 0,
      aggressionLevel: 1,
      catacombFloodlit: false,
    });

    expect(ai.state).toBe('chase');
    expect(res.spottedPlayerJustNow).toBe(true);
    expect(res.terrorLevel).toBeGreaterThan(0.5);
  });

  it('cannot see a player hidden safely inside a wardrobe when unseen', () => {
    const world = new CollisionWorld();
    const ai = new PinkyAI();
    ai.deployToZone('town', 0, 0, 'patrol');

    const res = ai.update(0.1, world, {
      playerZone: 'town',
      playerX: 0,
      playerZ: 6,
      playerHidden: true,
      playerCrouching: false,
      playerSprinting: false,
      flashlightOn: false,
      flashlightFocused: false,
      playerFacingX: 0,
      playerFacingZ: -1,
      stealthBonus: 0,
      aggressionLevel: 1,
      catacombFloodlit: false,
    });

    expect(ai.state).toBe('patrol');
    expect(res.caughtPlayer).toBe(false);
  });

  it('stuns Pinky when a focused RMB flashlight beam is held directly on him', () => {
    const world = new CollisionWorld();
    const ai = new PinkyAI();
    ai.deployToZone('catacombs', 0, 0, 'chase');

    let stunned = false;
    for (let i = 0; i < 20; i++) {
      const res = ai.update(0.1, world, {
        playerZone: 'catacombs',
        playerX: 0,
        playerZ: 7,
        playerHidden: false,
        playerCrouching: false,
        playerSprinting: false,
        flashlightOn: true,
        flashlightFocused: true,
        playerFacingX: 0,
        playerFacingZ: -1,
        stealthBonus: 0,
        aggressionLevel: 1,
        catacombFloodlit: false,
      });
      if (res.stunnedJustNow) {
        stunned = true;
        break;
      }
    }

    expect(stunned).toBe(true);
    expect(ai.state).toBe('stunned');
  });
});
