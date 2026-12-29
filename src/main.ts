import * as THREE from 'three';
import './style.css';
import { createTextureLibrary } from './engine/textures';
import { buildWorld, CATACOMB_Y } from './world/worldBuilder';
import { createPinkyRig } from './entities/pinkyRig';
import { createPlayerRig } from './entities/playerRig';
import { OTSCameraController } from './engine/otsCamera';
import { PinkyAI } from './game/pinkyAI';
import { StoryState } from './game/storyState';
import { HorrorAudioEngine } from './audio/horrorAudio';
import { GameUI } from './ui/gameUI';
import type { HideoutSpot, ZoneId } from './world/collision';

// ============================================================================
// SCENE & RENDERER SETUP
// ============================================================================
const viewport = document.getElementById('viewport')!;
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
viewport.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const townFogColor = new THREE.Color(0x0b0f1c);
const catacombFogColor = new THREE.Color(0x0e080d);
scene.background = townFogColor.clone();
scene.fog = new THREE.FogExp2(townFogColor.getHex(), 0.036);

// Atmospheric Moonlight & Ambient Fill (Adjusted dynamically per zone)
const hemiLight = new THREE.HemisphereLight(0x4c689c, 0x161018, 0.52);
scene.add(hemiLight);

const moonLight = new THREE.DirectionalLight(0x7ca2e8, 0.72);
moonLight.position.set(-22, 34, -18);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.near = 2;
moonLight.shadow.camera.far = 95;
moonLight.shadow.camera.left = -38;
moonLight.shadow.camera.right = 38;
moonLight.shadow.camera.top = 38;
moonLight.shadow.camera.bottom = -38;
moonLight.shadow.bias = -0.0005;
scene.add(moonLight);

// Build Procedural PBR Textures, World, Player Rig, Pinky Rig
const textures = createTextureLibrary();
const world = buildWorld(scene, textures);
const playerRig = createPlayerRig(scene);
const pinkyRig = createPinkyRig(textures);
scene.add(playerRig.root);
scene.add(pinkyRig.root);

const camera = new THREE.PerspectiveCamera(58, window.innerWidth / window.innerHeight, 0.1, 130);
const otsCam = new OTSCameraController();
const audio = new HorrorAudioEngine();
const ui = new GameUI();

// ============================================================================
// RUNTIME GAME STATE
// ============================================================================
let story = new StoryState();
let pinkyAI = new PinkyAI();

let gameStarted = false;
let gamePaused = false;
let gameOver = false;
let mouseSensitivity = 1.0;
let masterVolume = 0.72;

let playerZone: ZoneId = 'town';
let playerX = 0;
let playerZ = -5.5;
let playerYaw = Math.PI; // Facing north toward Barnaby's Toys
let playerSpeed = 0;
let stamina = 1.0;
let battery = 1.0;
let breath = 1.0;
let flashlightOn = true;
let crouching = false;
let aiming = false;
let activeHideout: HideoutSpot | null = null;
let pointerLocked = false;
let draggingLook = false;
let lastDragX = 0;
let lastDragY = 0;

const keys = new Set<string>();

function zoneFloorY(zone: ZoneId): number {
  return zone === 'catacombs' ? CATACOMB_Y : 0;
}

function setZone(zone: ZoneId, spawnX: number, spawnZ: number, faceYaw: number): void {
  playerZone = zone;
  playerX = spawnX;
  playerZ = spawnZ;
  playerYaw = faceYaw;
  otsCam.yaw = faceYaw;
  activeHideout = null;
  playerRig.root.visible = true;

  if (zone === 'catacombs') {
    scene.background = catacombFogColor.clone();
    (scene.fog as THREE.FogExp2).color.copy(catacombFogColor);
    (scene.fog as THREE.FogExp2).density = 0.044;
    hemiLight.intensity = 0.34;
    moonLight.intensity = 0.05;
  } else {
    scene.background = townFogColor.clone();
    (scene.fog as THREE.FogExp2).color.copy(townFogColor);
    (scene.fog as THREE.FogExp2).density = story.townPowerCut ? 0.052 : 0.034;
    hemiLight.intensity = story.townPowerCut ? 0.24 : 0.52;
    moonLight.intensity = story.townPowerCut ? 0.35 : 0.72;
  }
}

function resetFullGame(): void {
  story = new StoryState();
  pinkyAI = new PinkyAI();
  pinkyAI.placeAtAltar();

  stamina = 1.0;
  battery = 1.0;
  breath = 1.0;
  flashlightOn = true;
  crouching = false;
  aiming = false;
  gameOver = false;
  gamePaused = false;

  // Reset world dynamic states
  world.setTownPower(true);
  world.setCatacombFloodlight(false);
  world.setBrazierLit('brazier_1', true);
  world.setBrazierLit('brazier_2', true);
  world.setBrazierLit('brazier_3', true);
  for (const id of ['barnabys_ledger', 'holloway_locket', 'music_box_relic', 'iron_shears_relic']) {
    const v = world.interactableVisuals.get(id);
    if (v) v.mesh.visible = true;
  }

  setZone('town', 0, -5.5, Math.PI);
  ui.showWhisper('"Come downstairs, best friend... our pinky promise is waiting."', 5500);
  audio.playPagerBeep();
}

function retryCurrentActCheckpoint(): void {
  gameOver = false;
  gamePaused = false;
  stamina = 1.0;
  battery = Math.max(0.65, battery);
  breath = 1.0;
  activeHideout = null;
  playerRig.root.visible = true;

  if (story.act === 4 && story.floodlightRerouted) {
    setZone('catacombs', 0, 9.5, Math.PI);
    pinkyAI.deployToZone('catacombs', 0, -13.5, 'patrol');
  } else {
    setZone('town', 0, -8.5, Math.PI);
    if (story.act >= 2 || story.act1Choice === 'defy') {
      pinkyAI.deployToZone('town', 13, 12, 'patrol');
    } else {
      pinkyAI.placeAtAltar();
    }
  }
  ui.showWhisper('"Try again, best friend. You cannot outrun the ribbon."', 4200);
}

// ============================================================================
// DIALOGUE & INTERACTION ORCHESTRATION
// ============================================================================
function releasePointerForUI(): void {
  if (document.pointerLockElement) {
    document.exitPointerLock();
  }
}

function openPinkyAltarDialogue(): void {
  releasePointerForUI();

  // ACT 0 -> ACT 1
  if (story.act === 0) {
    ui.showDialogue({
      speaker: '"Pinky" Promise · Promise Pal',
      headline: 'A Deal Sealed In Crimson Silk',
      body: `"You came! Look at Maya's pager—still ticking, tick-tock, thanks to me! Now it's your turn for Favor Number One. Kind old Mrs. Holloway up the western road clutches her dead husband's Silver Locket every night. Go take it from her porch and bring it to my altar. So easy!"`,
      portrait: 'pinky',
      choices: [
        {
          label: 'Accept Favor I — Head to Hollowbrook',
          sublabel: "Visit Mrs. Holloway's Cottage (West) — or search Barnaby's counter upstairs for clues.",
          tone: 'neutral',
          onSelect: () => {
            story.act = 1;
            audio.playInteractChime(true);
            ui.showWhisper('"Bring me the silver locket, best friend! Or Maya’s little clock slows down..."');
          },
        },
      ],
    });
    return;
  }

  // ACT 1 COMPLETION -> ACT 2
  if (story.act === 1) {
    if (story.act1Choice === 'none') {
      ui.showDialogue({
        speaker: '"Pinky" Promise',
        headline: 'Empty Hands?',
        body: `"My long pinky is twitching, best friend! Mrs. Holloway's Bakery is west of the town fountain. Bring me her Silver Locket before I lose my patience."`,
        portrait: 'pinky',
        choices: [{ label: 'Back away quietly', tone: 'neutral', onSelect: () => {} }],
      });
      return;
    }

    const deceived = story.act1Choice === 'defy';
    ui.showDialogue({
      speaker: '"Pinky" Promise',
      headline: deceived ? 'Wait... This Smells Like Tin!' : 'Delicious Little Heartbreak',
      body: deceived
        ? `Pinky sniffs the decoy locket, his needle-toothed grin twisting sharply. "Cheap painted tin from Barnaby's shelf?! Oh, you naughty friend... Fine. I'll come upstairs and watch you myself for Favor Two! Go to St. Jude's Chapel east of town and SNUFF ALL THREE SANCTUARY BRAZIERS so the ward dies."`
        : `Pinky cradles Mrs. Holloway's silver locket against his burgundy coat and giggles. "Hear her crying from all the way down here? Maya's pulse just got stronger! Now for Favor Two: walk east to St. Jude's Chapel and snuff the three Sanctuary Braziers. Don't worry—I'll be strolling the streets to keep you company."`,
      portrait: 'pinky',
      choices: [
        {
          label: 'Begin Favor II — Snuff the Sanctuary',
          sublabel: 'Pinky is now stalking the streets of Hollowbrook! Use stealth, hideouts, or focused light.',
          tone: deceived ? 'defy' : 'obey',
          onSelect: () => {
            story.act = 2;
            story.removeItem('silver_locket');
            story.removeItem('fake_locket');
            pinkyAI.deployToZone('town', 14, -4, 'patrol');
            audio.playChaseSting();
            ui.showWhisper('"I’ll see you in the fog, best friend! Hee-hee!"', 5200);
          },
        },
      ],
    });
    return;
  }

  // ACT 2 COMPLETION -> ACT 3
  if (story.act === 2) {
    if (story.braziersSnuffed.size < 3) {
      ui.showDialogue({
        speaker: '"Pinky" Promise',
        headline: 'The Chapel Still Burns',
        body: `"You still have ${3 - story.braziersSnuffed.size} Sanctuary Brazier(s) burning at St. Jude's Chapel to the east! Snuff them out!"`,
        portrait: 'pinky',
        choices: [{ label: 'Return to Hollowbrook', tone: 'neutral', onSelect: () => {} }],
      });
      return;
    }

    ui.showDialogue({
      speaker: '"Pinky" Promise',
      headline: 'Favor III · Cut The Power, Lock The Doors',
      body: `"The ward is broken and my wings feel SO wide tonight! One final favor, best friend, and Maya lives forever. Go south to Hollowbrook Clinic Alley and pull the Main Town Fuse Box so the whole town goes black. Let me feast on Hollowbrook—or I tug the red string right now."`,
      portrait: 'pinky',
      choices: [
        {
          label: 'Head South to Hollowbrook Clinic Alley',
          sublabel: 'Tip: Check the Police Kiosk nearby for Barnaby’s Cold-Iron Shears if you plan to defy Pinky.',
          tone: 'neutral',
          onSelect: () => {
            story.act = 3;
            pinkyAI.deployToZone('town', -8, 14, 'patrol');
            audio.playInteractChime(true);
            ui.showWhisper('"South toward Maya’s clinic window... pull the breaker!"');
          },
        },
      ],
    });
    return;
  }

  // ACT 4 FINALE RECKONING!
  if (story.act === 4) {
    const canCut = story.canSeverPact();
    const blinded = story.catacombFloodlightOn;

    if (canCut && (blinded || story.resolve >= 2)) {
      ui.showDialogue({
        speaker: 'The Pact Altar',
        headline: blinded ? 'Pinky Screeches Beneath The Floodlights!' : 'A Chance To Cut The Ribbon',
        body: blinded
          ? `Blinding halogen glare pours over the "PROMISE PAL" banner. Pinky covers his wide crimson eyes with his velvet sleeves, his long pinky thrashing wildly! You raise Barnaby's Cold-Iron Shears to the knotted crimson thread on the altar.`
          : `The crimson ribbon hums taut between your right pinky and Pinky's altar. With the Severance Relics in your pack, you can sever the pact right now—or submit to Pinky's dark bargain.`,
        portrait: 'pinky',
        choices: [
          {
            label: 'SEVER THE CRIMSON RIBBON',
            sublabel: 'True Defiance Ending — Break Pinky’s curse and free Maya!',
            tone: 'defy',
            onSelect: () => {
              story.ending = 'snipped_thread';
              gameOver = true;
              audio.playInteractChime(false);
              ui.showEnding('snipped_thread', story, retryCurrentActCheckpoint, resetFullGame);
            },
          },
          {
            label: 'Kneel & Accept Pinky’s Final Bargain',
            sublabel: 'Dark Pact Ending — Save Maya at the cost of your own humanity.',
            tone: 'obey',
            onSelect: () => {
              story.ending = 'dark_pact';
              gameOver = true;
              audio.playChaseSting();
              ui.showEnding('dark_pact', story, retryCurrentActCheckpoint, resetFullGame);
            },
          },
        ],
      });
    } else {
      ui.showDialogue({
        speaker: '"Pinky" Promise',
        headline: 'A Promise Kept Forever',
        body: `Pinky leans over the velvet altar, his 2-meter ribbon-tied pinky uncurling gently around your wrist. "You did every wicked thing I asked, best friend. Maya wakes up tomorrow morning! And you? You stay down here with me... forever and ever."`,
        portrait: 'pinky',
        choices: [
          {
            label: 'Accept the Dark Pact',
            sublabel: 'Dark Ending — "The New Promise Pal"',
            tone: 'obey',
            onSelect: () => {
              story.ending = 'dark_pact';
              gameOver = true;
              audio.playChaseSting();
              ui.showEnding('dark_pact', story, retryCurrentActCheckpoint, resetFullGame);
            },
          },
        ],
      });
    }
  }
}

function triggerInteractable(id: string): void {
  audio.unlock();

  if (id === 'cellar_hatch') {
    audio.playInteractChime(true);
    setZone('catacombs', 0, 9.8, Math.PI);
    if (story.act === 4 && story.floodlightRerouted && !story.catacombFloodlightOn) {
      pinkyAI.deployToZone('catacombs', 0, -12.5, 'patrol');
      ui.showWhisper('"YOU REROUTED THE LIGHTS?! GET OVER HERE, BEST FRIEND!"', 5500);
      audio.playChaseSting();
    } else {
      pinkyAI.placeAtAltar();
    }
    return;
  }

  if (id === 'catacomb_exit') {
    audio.playInteractChime(false);
    setZone('town', 0, -19.2, 0);
    if (story.act >= 2 && pinkyAI.zone === 'catacombs') {
      pinkyAI.deployToZone('town', 11, 8, 'patrol');
    }
    return;
  }

  if (id === 'pact_altar') {
    openPinkyAltarDialogue();
    return;
  }

  if (id === 'barnabys_ledger') {
    story.collectLedger();
    const vis = world.interactableVisuals.get('barnabys_ledger');
    if (vis) vis.mesh.visible = false;
    audio.playInteractChime(false);
    releasePointerForUI();
    ui.showDialogue({
      speaker: "Barnaby's Counter",
      headline: 'Found: Severance Ledger & Tarnished Toy Locket',
      body: `Old Barnaby left frantic ink notes inside the register: "Pinky Promise feeds on compliance. Gather the 3 Severance Relics—this Ledger, the Broken Music Box at St. Jude's Chapel, and my Cold-Iron Shears at the Police Kiosk—then flood the cellar with white light and snip the red ribbon!" You also pocket a fake tin locket.`,
      portrait: 'object',
      objectEmoji: '📖',
      choices: [{ label: 'Pocket Ledger & Fake Locket', tone: 'defy', onSelect: () => {} }],
    });
    return;
  }

  if (id === 'holloway_locket') {
    releasePointerForUI();
    ui.showDialogue({
      speaker: "Mrs. Holloway's Porch",
      headline: 'Favor I · A Harmless Little Borrow',
      body: `Through the lace curtain, elderly Mrs. Holloway sleeps beside a faded wedding photo. On the porch table rests her cherished Silver Locket—the one anchor keeping her grief at bay. Your crimson pinky ribbon pulses impatiently.`,
      portrait: 'object',
      objectEmoji: '📿',
      choices: [
        {
          label: "Steal Mrs. Holloway's Real Silver Locket",
          sublabel: 'OBEY · Stabilizes Maya (+14 BPM), unlocks Velvet Tread (-18% detection), +1 Corruption.',
          tone: 'obey',
          onSelect: () => {
            story.completeAct1Holloway(true);
            const vis = world.interactableVisuals.get('holloway_locket');
            if (vis) vis.mesh.visible = false;
            audio.playInteractChime(true);
            ui.showWhisper('"Good friend! Bring her treasure down to my altar..."');
          },
        },
        {
          label: story.hasFakeLocket
            ? "Swap with Barnaby's Fake Tin Locket"
            : 'Take a Broken Trinket Instead & Spare Her Heirloom',
          sublabel: 'DEFY · Spares Mrs. Holloway, +1 Resolve, but Pinky grows suspicious and begins stalking Hollowbrook!',
          tone: 'defy',
          onSelect: () => {
            story.completeAct1Holloway(false);
            const vis = world.interactableVisuals.get('holloway_locket');
            if (vis) vis.mesh.visible = false;
            pinkyAI.deployToZone('town', -4, -9, 'patrol');
            audio.playChaseSting();
            ui.showWhisper('"Wait... why did the red thread twitch?! I’m coming up to check on you..."', 5200);
          },
        },
      ],
    });
    return;
  }

  if (id === 'music_box_relic') {
    story.collectMusicBox();
    const vis = world.interactableVisuals.get('music_box_relic');
    if (vis) vis.mesh.visible = false;
    audio.playInteractChime(false);
    ui.showWhisper('Acquired Severance Relic (2/3): Broken Promise Music Box! (Check TAB Journal)');
    return;
  }

  if (id === 'iron_shears_relic') {
    story.collectIronShears();
    const vis = world.interactableVisuals.get('iron_shears_relic');
    if (vis) vis.mesh.visible = false;
    audio.playInteractChime(false);
    ui.showWhisper("Acquired Severance Relic (3/3): Barnaby's Cold-Iron Shears! You can cut the Ribbon!");
    return;
  }

  if (id === 'brazier_1' || id === 'brazier_2' || id === 'brazier_3') {
    if (story.braziersSnuffed.size < 2) {
      story.snuffBrazier(id, false);
      world.setBrazierLit(id, false);
      audio.playInteractChime(true);
      ui.showWhisper(`Sanctuary Brazier snuffed (${story.braziersSnuffed.size}/3). The churchyard grows darker...`);
      return;
    }

    // Final 3rd brazier -> Moral Choice!
    releasePointerForUI();
    ui.showDialogue({
      speaker: "St. Jude's Final Brazier",
      headline: 'Favor II · Snuff the Sanctuary',
      body: `Only this last flame holds the chapel's ward together. Snuffing it completely will let Pinky roam Hollowbrook unchecked—or you can bury a living ember beneath the ash to secretly preserve the ward.`,
      portrait: 'object',
      objectEmoji: '🔥',
      choices: [
        {
          label: 'Extinguish the Final Brazier Completely',
          sublabel: 'OBEY · Stabilizes Maya (+12 BPM), unlocks Borrowed Breath (+45% stamina regen), +1 Corruption.',
          tone: 'obey',
          onSelect: () => {
            story.snuffBrazier(id, false);
            world.setBrazierLit(id, false);
            audio.playInteractChime(true);
            ui.showWhisper('"All dark! Return to my Catacombs for your final favor, best friend!"');
          },
        },
        {
          label: 'Smother the Surface, Hide a Living Ward Ember',
          sublabel: 'DEFY · +1 Resolve, preserves Hollowbrook’s last spark, but enrages Pinky nearby!',
          tone: 'defy',
          onSelect: () => {
            story.snuffBrazier(id, true);
            world.setBrazierLit(id, false);
            pinkyAI.deployToZone('town', 11, -2, 'investigate');
            pinkyAI.triggerChase(playerX, playerZ);
            audio.playChaseSting();
            ui.showWhisper('"TRICKING ME AGAIN?! RUN BACK TO MY ALTAR!"', 5000);
          },
        },
      ],
    });
    return;
  }

  if (id === 'town_fuse_box') {
    releasePointerForUI();
    ui.showDialogue({
      speaker: 'Hollowbrook Main Breaker Box',
      headline: 'Favor III · Cut The Power, Lock The Doors',
      body: `The heavy steel switches hum beneath Maya's glowing blue ICU window. Cutting the grid plunges Hollowbrook into total blackout for Pinky's hunt. Or—following Barnaby's Ledger—you can reroute high-voltage power straight into the Catacomb Floodlights beneath the toy shop.`,
      portrait: 'object',
      objectEmoji: '⚡',
      choices: [
        {
          label: "Cut Hollowbrook's Power Grid",
          sublabel: 'OBEY · Plunges town into pitch blackout, +1 Corruption, leads toward Dark Pact.',
          tone: 'obey',
          onSelect: () => {
            story.completeAct3Power(true);
            world.setTownPower(false);
            (scene.fog as THREE.FogExp2).density = 0.052;
            hemiLight.intensity = 0.24;
            audio.playChaseSting();
            ui.showWhisper('"LIGHTS OUT! Come downstairs to the Catacombs to collect your prize, best friend..."', 5500);
          },
        },
        {
          label: 'Reroute Power to the Catacomb Floodlights',
          sublabel: 'DEFY · +1 Resolve, arms Catacomb Floodlight Breaker to blind Pinky and sever the Red Thread!',
          tone: 'defy',
          onSelect: () => {
            story.completeAct3Power(false);
            pinkyAI.deployToZone('town', -2, 11, 'chase');
            pinkyAI.triggerChase(playerX, playerZ);
            audio.playChaseSting();
            ui.showWhisper('"NO! MY EYES! GET BACK TO THE TOY SHOP CELLAR!"', 5500);
          },
        },
      ],
    });
    return;
  }

  if (id === 'catacomb_floodlight') {
    story.catacombFloodlightOn = true;
    world.setCatacombFloodlight(true);
    pinkyAI.triggerStun(8.5);
    audio.playInteractChime(false);
    ui.showWhisper('HALOGEN FLOODLIGHTS ENGAGED! Pinky is blinded—rush the Pact Altar and sever the Ribbon!', 5500);
  }
}

// ============================================================================
// INPUT HANDLING
// ============================================================================
function togglePauseMenu(): void {
  if (!gameStarted || gameOver) return;
  if (ui.isOverlayOpen()) {
    ui.closeModal();
    ui.closeDialogue();
    gamePaused = false;
  } else {
    gamePaused = true;
    releasePointerForUI();
    ui.showPauseMenu(mouseSensitivity, masterVolume, audio.isMuted(), {
      onSensitivityChange: (v) => (mouseSensitivity = v),
      onVolumeChange: (v) => {
        masterVolume = v;
        audio.setVolume(v);
      },
      onToggleMute: () => audio.setMuted(!audio.isMuted()),
      onResume: () => (gamePaused = false),
      onRestart: () => resetFullGame(),
    });
  }
}

function toggleJournalDrawer(): void {
  if (!gameStarted || gameOver) return;
  if (ui.isOverlayOpen()) {
    ui.closeModal();
    gamePaused = false;
  } else {
    gamePaused = true;
    releasePointerForUI();
    ui.showJournal(story, () => (gamePaused = false));
  }
}

document.addEventListener(
  'keydown',
  (e) => {
    const code = e.code;
    const key = e.key.toLowerCase();

    if ((code === 'Escape' || key === 'escape') && gameStarted && !gameOver) {
      e.preventDefault();
      if (!e.repeat) togglePauseMenu();
      return;
    }

    if (
      (code === 'Tab' || key === 'tab' || code === 'KeyJ' || key === 'j' || code === 'KeyI' || key === 'i') &&
      gameStarted &&
      !gameOver
    ) {
      e.preventDefault();
      if (!e.repeat) toggleJournalDrawer();
      return;
    }

    if (!gameStarted || gamePaused || gameOver || ui.isOverlayOpen()) return;

    keys.add(code);

    if (!e.repeat) {
      if (code === 'KeyF' || key === 'f') {
        flashlightOn = !flashlightOn;
        audio.playFlashlightClick();
      } else if (code === 'KeyC' || key === 'c' || code === 'ControlLeft') {
        if (!activeHideout) crouching = !crouching;
      } else if (code === 'KeyE' || key === 'e') {
        handleUseKey();
      }
    }
  },
  true
);

window.addEventListener('keyup', (e) => {
  keys.delete(e.code);
});

renderer.domElement.addEventListener('mousedown', (e) => {
  if (!gameStarted || gamePaused || gameOver || ui.isOverlayOpen()) return;
  audio.unlock();
  if (e.button === 2) {
    aiming = true;
    return;
  }
  if (e.button === 0) {
    if (!pointerLocked && renderer.domElement.requestPointerLock) {
      try {
        renderer.domElement.requestPointerLock();
      } catch {
        // Fallback to drag-look below
      }
    }
    draggingLook = true;
    lastDragX = e.clientX;
    lastDragY = e.clientY;
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 2) aiming = false;
  if (e.button === 0) draggingLook = false;
});

window.addEventListener('contextmenu', (e) => {
  if (gameStarted) e.preventDefault();
});

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
});

window.addEventListener('mousemove', (e) => {
  if (!gameStarted || gamePaused || gameOver || ui.isOverlayOpen()) return;
  if (pointerLocked) {
    otsCam.rotate(e.movementX, e.movementY, mouseSensitivity);
  } else if (draggingLook) {
    otsCam.rotate(e.clientX - lastDragX, e.clientY - lastDragY, mouseSensitivity * 1.4);
    lastDragX = e.clientX;
    lastDragY = e.clientY;
  }
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function findNearestPrompt(): {
  kind: 'interactable' | 'hideout';
  id: string;
  label: string;
  sublabel?: string;
  hideout?: HideoutSpot;
} | null {
  if (activeHideout) {
    return {
      kind: 'hideout',
      id: activeHideout.id,
      label: `Exit ${activeHideout.label}`,
      sublabel: 'Hold [SPACE] to quiet breathing',
      hideout: activeHideout,
    };
  }

  let bestDist = Infinity;
  let best: ReturnType<typeof findNearestPrompt> = null;

  for (const item of story.getInteractables(playerZone)) {
    const d = Math.hypot(item.x - playerX, item.z - playerZ);
    if (d <= item.radius && d < bestDist) {
      bestDist = d;
      best = { kind: 'interactable', id: item.id, label: item.label, sublabel: item.sublabel };
    }
  }

  for (const h of world.collision.getHideouts(playerZone)) {
    const d = Math.hypot(h.x - playerX, h.z - playerZ);
    if (d <= 2.35 && d < bestDist) {
      bestDist = d;
      best = {
        kind: 'hideout',
        id: h.id,
        label: `Hide inside ${h.label}`,
        sublabel: 'Stealth Hideout',
        hideout: h,
      };
    }
  }

  return best;
}

function handleUseKey(): void {
  const nearest = findNearestPrompt();
  if (!nearest) return;

  if (nearest.kind === 'hideout' && nearest.hideout) {
    if (activeHideout) {
      playerX = activeHideout.exitX;
      playerZ = activeHideout.exitZ;
      activeHideout = null;
      playerRig.root.visible = true;
      audio.playInteractChime(false);
    } else {
      activeHideout = nearest.hideout;
      playerX = activeHideout.x;
      playerZ = activeHideout.z;
      playerYaw = activeHideout.facingYaw;
      otsCam.yaw = activeHideout.facingYaw;
      flashlightOn = false;
      aiming = false;
      playerRig.root.visible = false;
      audio.playFlashlightClick();
    }
    return;
  }

  triggerInteractable(nearest.id);
}

// ============================================================================
// MAIN GAME LOOP
// ============================================================================
const clock = new THREE.Clock();

function tick(): void {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, clock.getDelta());
  const elapsed = clock.elapsedTime;

  // Title screen atmospheric orbit preview of Barnaby's Toys & Hollowbrook
  if (!gameStarted) {
    world.update(elapsed, dt, 'town', false);
    camera.position.set(Math.sin(elapsed * 0.14) * 11, 4.2, -3 + Math.cos(elapsed * 0.14) * 7);
    camera.lookAt(0, 2.2, -16);
    renderer.render(scene, camera);
    return;
  }

  if (gamePaused || gameOver || ui.isOverlayOpen()) {
    renderer.render(scene, camera);
    return;
  }

  // Optional keyboard camera yaw (ArrowLeft / ArrowRight)
  if (keys.has('ArrowLeft')) otsCam.rotate(-14 * dt * 60, 0, mouseSensitivity);
  if (keys.has('ArrowRight')) otsCam.rotate(14 * dt * 60, 0, mouseSensitivity);

  // Player Movement (Resident Evil OTS camera-relative WASD)
  const fwd = otsCam.getForwardXZ();
  const right = otsCam.getRightXZ();
  let moveX = 0;
  let moveZ = 0;

  if (!activeHideout) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) {
      moveX += fwd.x;
      moveZ += fwd.z;
    }
    if (keys.has('KeyS') || keys.has('ArrowDown')) {
      moveX -= fwd.x;
      moveZ -= fwd.z;
    }
    if (keys.has('KeyD')) {
      moveX += right.x;
      moveZ += right.z;
    }
    if (keys.has('KeyA')) {
      moveX -= right.x;
      moveZ -= right.z;
    }
  }

  const isMoving = Math.hypot(moveX, moveZ) > 0.01;
  const wantsSprint = (keys.has('ShiftLeft') || keys.has('ShiftRight')) && !crouching && !aiming && stamina > 0.08;
  const isSprinting = isMoving && wantsSprint;

  if (isSprinting) {
    stamina = Math.max(0, stamina - dt * 0.28);
  } else {
    stamina = Math.min(1, stamina + dt * 0.18 * story.staminaRegenMultiplier);
  }

  // Flashlight battery drain & gentle recharge when off
  const effectivelyFocused = aiming && flashlightOn && battery > 0.02;
  if (flashlightOn) {
    battery = Math.max(0, battery - dt * (effectivelyFocused ? 0.055 : 0.008));
    if (battery <= 0.001) {
      flashlightOn = false;
      audio.playFlashlightClick();
    }
  } else {
    battery = Math.min(1, battery + dt * 0.065);
  }

  // Breath-hold while hiding
  const holdingBreath = activeHideout !== null && keys.has('Space');
  if (holdingBreath) {
    breath = Math.max(0, breath - dt * 0.18);
  } else {
    breath = Math.min(1, breath + dt * 0.22);
  }

  const targetSpeed = isSprinting ? 5.6 : crouching ? 2.1 : aiming ? 2.5 : 3.7;
  if (isMoving) {
    const len = Math.hypot(moveX, moveZ);
    moveX /= len;
    moveZ /= len;

    const resolved = world.collision.resolveCircle(
      playerZone,
      playerX + moveX * targetSpeed * dt,
      playerZ + moveZ * targetSpeed * dt,
      0.42
    );
    playerX = resolved.x;
    playerZ = resolved.z;
    playerSpeed = targetSpeed;

    // Face camera forward while aiming, or smoothly face movement direction
    const targetYaw = aiming ? otsCam.yaw : Math.atan2(moveX, moveZ);
    let diff = targetYaw - playerYaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    playerYaw += diff * Math.min(1, dt * 11);
  } else {
    playerSpeed = 0;
    if (aiming) {
      let diff = otsCam.yaw - playerYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      playerYaw += diff * Math.min(1, dt * 12);
    }
  }

  // Subtle Maya pulse tension drift when Pinky is actively hunting
  if (story.act >= 1 && story.act <= 3) {
    story.mayaPulse = Math.max(46, story.mayaPulse - dt * 0.18);
  }

  // Update Pinky AI
  const aiResult = pinkyAI.update(dt, world.collision, {
    playerZone,
    playerX,
    playerZ,
    playerHidden: activeHideout !== null && breath > 0.04,
    playerCrouching: crouching,
    playerSprinting: isSprinting,
    flashlightOn,
    flashlightFocused: effectivelyFocused,
    playerFacingX: fwd.x,
    playerFacingZ: fwd.z,
    stealthBonus: story.stealthBonus,
    aggressionLevel: story.aggressionLevel,
    catacombFloodlit: story.catacombFloodlightOn,
  });

  if (aiResult.spottedPlayerJustNow) {
    audio.playChaseSting();
    ui.showWhisper('"THERE YOU ARE, BEST FRIEND!!"', 2600);
  }
  if (aiResult.stunnedJustNow) {
    audio.playInteractChime(false);
    ui.showWhisper('Pinky shrieks and recoils from your focused flashlight beam!', 2800);
  }

  if (aiResult.caughtPlayer) {
    gameOver = true;
    releasePointerForUI();
    audio.playJumpscare();
    ui.triggerJumpscare(() => {
      ui.showEnding('broken_promise', story, retryCurrentActCheckpoint, resetFullGame);
    });
    return;
  }

  // Sync 3D Rig Transforms & Animations
  const floorY = zoneFloorY(playerZone);
  playerRig.root.position.set(playerX, floorY, playerZ);
  playerRig.root.rotation.y = playerYaw;
  playerRig.updateAnimation(
    elapsed,
    dt,
    playerSpeed,
    crouching,
    aiming,
    flashlightOn && !activeHideout,
    otsCam.pitch
  );

  pinkyRig.root.visible = pinkyAI.zone === playerZone;
  if (pinkyRig.root.visible) {
    pinkyRig.root.position.set(pinkyAI.x, zoneFloorY(pinkyAI.zone), pinkyAI.z);
    pinkyRig.root.rotation.y = pinkyAI.yaw;
    pinkyRig.updateAnimation(elapsed, dt, pinkyAI.speed, pinkyAI.state);
  }

  // Update Over-the-Shoulder Camera
  otsCam.update(
    camera,
    dt,
    elapsed,
    playerZone,
    playerX,
    floorY,
    playerZ,
    crouching,
    aiming,
    activeHideout !== null,
    playerSpeed,
    aiResult.terrorLevel,
    world.collision
  );

  // Update World Lights & Particles + Horror Audio
  world.update(elapsed, dt, playerZone, effectivelyFocused);
  audio.update(dt, playerZone, aiResult.terrorLevel, isMoving, isSprinting, crouching);

  // Objective compass bearing relative to camera facing
  const obj = story.getActiveObjective(playerZone);
  const targetX = obj.zone === playerZone ? obj.x : playerZone === 'town' ? 0 : 0;
  const targetZ = obj.zone === playerZone ? obj.z : playerZone === 'town' ? -22.2 : 13.0;
  const objDist = Math.hypot(targetX - playerX, targetZ - playerZ);
  const worldBearing = Math.atan2(targetX - playerX, targetZ - playerZ);
  const relativeAngle = otsCam.yaw - worldBearing;
  const compassDeg = (relativeAngle * 180) / Math.PI;

  const prompt = findNearestPrompt();
  ui.updateHud(story, {
    zone: playerZone,
    stamina,
    battery,
    breath,
    hiding: activeHideout !== null,
    crouching,
    aiming: effectivelyFocused,
    hunted: pinkyAI.zone === playerZone && pinkyAI.state === 'chase',
    terrorLevel: aiResult.terrorLevel,
    compassDeg,
    objectiveDistance: objDist,
    promptMain: prompt?.label ?? null,
    promptSub: prompt?.sublabel ?? null,
    pointerLocked,
  });

  renderer.render(scene, camera);
}

// ============================================================================
// BOOTSTRAP TITLE SCREEN
// ============================================================================
ui.showTitleScreen(() => {
  audio.unlock();
  ui.bindHudButtons(toggleJournalDrawer, togglePauseMenu);
  gameStarted = true;
  resetFullGame();
});

tick();
