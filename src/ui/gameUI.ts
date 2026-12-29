import type { EndingType, StoryState } from '../game/storyState';
import type { ZoneId } from '../world/collision';
import pinkyArtUrl from '../assets/pinky.png';

export interface DialogueChoice {
  label: string;
  sublabel?: string;
  tone: 'obey' | 'defy' | 'neutral';
  onSelect: () => void;
}

export interface DialogueModalConfig {
  speaker: string;
  headline: string;
  body: string;
  portrait: 'pinky' | 'object';
  objectEmoji?: string;
  choices: DialogueChoice[];
}

export interface HudUpdateState {
  zone: ZoneId;
  stamina: number;
  battery: number;
  breath: number;
  hiding: boolean;
  crouching: boolean;
  aiming: boolean;
  hunted: boolean;
  terrorLevel: number;
  compassDeg: number;
  objectiveDistance: number;
  promptMain: string | null;
  promptSub: string | null;
  pointerLocked: boolean;
}

export interface SettingsCallbacks {
  onSensitivityChange: (val: number) => void;
  onVolumeChange: (val: number) => void;
  onToggleMute: () => void;
  onResume: () => void;
  onRestart: () => void;
}

export class GameUI {
  private readonly hudRoot: HTMLElement;
  private readonly dialogueRoot: HTMLElement;
  private readonly modalRoot: HTMLElement;
  private readonly terrorLayer: HTMLElement;
  private readonly jumpscareRoot: HTMLElement;

  // Cached HUD elements for zero-jank 60fps updates
  private elZone!: HTMLElement;
  private elObjTitle!: HTMLElement;
  private elObjDetail!: HTMLElement;
  private elCompassArrow!: HTMLElement;
  private elCompassDist!: HTMLElement;
  private elIcuBpm!: HTMLElement;
  private elStatCorrupt!: HTMLElement;
  private elStatResolve!: HTMLElement;
  private elStatRelics!: HTMLElement;
  private elStealthBadge!: HTMLElement;
  private elStaminaBar!: HTMLElement;
  private elBatteryBar!: HTMLElement;
  private elBreathRow!: HTMLElement;
  private elBreathBar!: HTMLElement;
  private elPromptWrap!: HTMLElement;
  private elPromptMain!: HTMLElement;
  private elPromptSub!: HTMLElement;
  private elWhisper!: HTMLElement;
  private elReticle!: HTMLElement;

  private whisperTimeout: number | null = null;
  private hudMounted = false;

  constructor() {
    this.hudRoot = document.getElementById('hud-root')!;
    this.dialogueRoot = document.getElementById('dialogue-root')!;
    this.modalRoot = document.getElementById('modal-root')!;
    this.terrorLayer = document.getElementById('terror-pulse-layer')!;
    this.jumpscareRoot = document.getElementById('jumpscare-root')!;
  }

  showTitleScreen(onStart: () => void): void {
    this.hudRoot.innerHTML = '';
    this.hudMounted = false;
    this.modalRoot.innerHTML = `
      <div class="title-screen">
        <div class="title-inner">
          <div class="studio-badge">Kraken Games Studio · 3D Survival Horror RPG</div>
          <h1 class="title-logo">PINKY <span>PROMISE</span></h1>
          <p class="title-tagline">
            "One tiny hook to keep your sister breathing. Now be a good best friend and do your favors... or I'll come collect."
          </p>
          <button id="btn-start-game" class="primary-btn" type="button">
            Begin The Pact
          </button>
          <div class="title-controls-grid">
            <div><strong>WASD</strong> Move Survivor</div>
            <div><strong>Mouse</strong> Over-Shoulder Look</div>
            <div><strong>Hold RMB</strong> Focus Flashlight (Stuns Pinky)</div>
            <div><strong>F</strong> Toggle Flashlight</div>
            <div><strong>Shift / C</strong> Sprint / Stealth Crouch</div>
            <div><strong>E</strong> Interact / Hide in Wardrobe</div>
            <div><strong>Space</strong> Hold Breath While Hiding</div>
            <div><strong>Tab / J / ESC</strong> Journal &amp; Pause</div>
          </div>
        </div>
      </div>
    `;
    document.getElementById('btn-start-game')?.addEventListener('click', () => {
      this.modalRoot.innerHTML = '';
      this.mountHud();
      onStart();
    });
  }

  mountHud(): void {
    if (this.hudMounted) return;
    this.hudMounted = true;
    this.hudRoot.innerHTML = `
      <div class="hud-top">
        <div class="hud-card objective-card">
          <div class="zone-eyebrow">
            <span id="hud-zone">HOLLOWBROOK · MIDNIGHT</span>
          </div>
          <h2 class="objective-title" id="hud-obj-title">ACT 0 · ANSWER THE SUMMONS</h2>
          <p class="objective-detail" id="hud-obj-detail"></p>
          <div class="compass-strip">
            <span class="compass-arrow" id="hud-compass-arrow">▲</span>
            <span id="hud-compass-dist">0m to objective</span>
          </div>
        </div>

        <div class="hud-card pact-card">
          <div class="icu-row">
            <span class="icu-label">Maya ICU Pulse</span>
            <span class="icu-bpm" id="hud-icu-bpm">84 BPM</span>
          </div>
          <svg class="ecg-svg" viewBox="0 0 220 28" preserveAspectRatio="none">
            <polyline
              fill="none"
              stroke="#5fe0ff"
              stroke-width="2"
              points="0,16 38,16 48,16 56,5 64,25 74,10 82,16 132,16 140,6 148,24 157,12 165,16 220,16"
            />
          </svg>
          <div class="pact-stats-row">
            <span class="stat-corrupt" id="hud-corrupt">OBEY: 0</span>
            <span class="stat-resolve" id="hud-resolve">DEFY: 0</span>
            <span class="stat-relics" id="hud-relics">RELICS: 0/3</span>
          </div>
        </div>
      </div>

      <div class="reticle" id="hud-reticle"></div>

      <div class="hud-bottom">
        <div class="hud-card vitals-card">
          <div class="stealth-badge" id="hud-stealth">EXPOSED</div>
          <div class="meter-row">
            <div class="meter-header"><span>STAMINA</span><span>SHIFT</span></div>
            <div class="meter-track"><div class="meter-fill meter-stamina" id="hud-stamina" style="width:100%"></div></div>
          </div>
          <div class="meter-row">
            <div class="meter-header"><span>FLASHLIGHT</span><span>F / RMB</span></div>
            <div class="meter-track"><div class="meter-fill meter-battery" id="hud-battery" style="width:100%"></div></div>
          </div>
          <div class="meter-row" id="hud-breath-row" style="display:none">
            <div class="meter-header"><span>HOLD BREATH</span><span>SPACE</span></div>
            <div class="meter-track"><div class="meter-fill meter-breath" id="hud-breath" style="width:100%"></div></div>
          </div>
        </div>

        <div class="hud-center-bottom">
          <div class="whisper-banner" id="hud-whisper"></div>
          <div class="interact-prompt" id="hud-prompt" style="display:none">
            <span class="keycap">E</span>
            <div>
              <div class="prompt-text-main" id="hud-prompt-main">Interact</div>
              <div class="prompt-text-sub" id="hud-prompt-sub"></div>
            </div>
          </div>
        </div>

        <div class="controls-mini" style="pointer-events:auto">
          <div>[Click] Lock Mouse · [RMB] Focus Beam</div>
          <div>[F] Torch · [C] Crouch · [E] Use / Hide</div>
          <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:6px">
            <button id="hud-btn-journal" class="secondary-btn" style="padding:4px 9px;font-size:10px" type="button">Journal [J / TAB]</button>
            <button id="hud-btn-pause" class="secondary-btn" style="padding:4px 9px;font-size:10px" type="button">Pause [ESC]</button>
          </div>
        </div>
      </div>
    `;

    this.elZone = document.getElementById('hud-zone')!;
    this.elObjTitle = document.getElementById('hud-obj-title')!;
    this.elObjDetail = document.getElementById('hud-obj-detail')!;
    this.elCompassArrow = document.getElementById('hud-compass-arrow')!;
    this.elCompassDist = document.getElementById('hud-compass-dist')!;
    this.elIcuBpm = document.getElementById('hud-icu-bpm')!;
    this.elStatCorrupt = document.getElementById('hud-corrupt')!;
    this.elStatResolve = document.getElementById('hud-resolve')!;
    this.elStatRelics = document.getElementById('hud-relics')!;
    this.elStealthBadge = document.getElementById('hud-stealth')!;
    this.elStaminaBar = document.getElementById('hud-stamina')!;
    this.elBatteryBar = document.getElementById('hud-battery')!;
    this.elBreathRow = document.getElementById('hud-breath-row')!;
    this.elBreathBar = document.getElementById('hud-breath')!;
    this.elPromptWrap = document.getElementById('hud-prompt')!;
    this.elPromptMain = document.getElementById('hud-prompt-main')!;
    this.elPromptSub = document.getElementById('hud-prompt-sub')!;
    this.elWhisper = document.getElementById('hud-whisper')!;
    this.elReticle = document.getElementById('hud-reticle')!;
  }

  bindHudButtons(onJournal: () => void, onPause: () => void): void {
    document.getElementById('hud-btn-journal')?.addEventListener('click', (e) => {
      e.stopPropagation();
      onJournal();
    });
    document.getElementById('hud-btn-pause')?.addEventListener('click', (e) => {
      e.stopPropagation();
      onPause();
    });
  }

  updateHud(story: StoryState, state: HudUpdateState): void {
    if (!this.hudMounted) return;
    const obj = story.getActiveObjective(state.zone);

    this.elZone.textContent =
      state.zone === 'catacombs'
        ? 'PROMISE PAL CATACOMBS · SUBTERRANEAN'
        : story.townPowerCut
          ? 'HOLLOWBROOK · BLACKOUT'
          : 'HOLLOWBROOK · CURSED TOWN';
    this.elObjTitle.textContent = obj.title;
    this.elObjDetail.textContent = obj.detail;

    if (obj.zone !== state.zone) {
      this.elCompassDist.textContent =
        obj.zone === 'catacombs'
          ? "Objective below in Barnaby's Cellar"
          : 'Objective above in Hollowbrook';
    } else {
      this.elCompassDist.textContent = `${Math.round(state.objectiveDistance)}m to objective`;
    }
    this.elCompassArrow.style.transform = `rotate(${Math.round(state.compassDeg)}deg)`;

    this.elIcuBpm.textContent = `${Math.max(42, Math.round(story.mayaPulse))} BPM`;
    this.elStatCorrupt.textContent = `OBEY: ${story.corruption}`;
    this.elStatResolve.textContent = `DEFY: ${story.resolve}`;
    this.elStatRelics.textContent = `RELICS: ${story.relicsFound}/3`;

    this.elStaminaBar.style.width = `${Math.round(state.stamina * 100)}%`;
    this.elBatteryBar.style.width = `${Math.round(state.battery * 100)}%`;
    this.elBreathRow.style.display = state.hiding ? 'block' : 'none';
    this.elBreathBar.style.width = `${Math.round(state.breath * 100)}%`;

    this.elStealthBadge.className = 'stealth-badge';
    if (state.hunted) {
      this.elStealthBadge.classList.add('hunted');
      this.elStealthBadge.textContent = 'PINKY IS HUNTING YOU';
    } else if (state.hiding) {
      this.elStealthBadge.classList.add('hidden');
      this.elStealthBadge.textContent = 'HIDDEN IN SHADOWS';
    } else if (state.crouching) {
      this.elStealthBadge.classList.add('crouch');
      this.elStealthBadge.textContent = 'STEALTH CROUCH';
    } else {
      this.elStealthBadge.textContent = 'STANDING · VISIBLE';
    }

    this.elReticle.classList.toggle('aiming', state.aiming);

    if (state.promptMain) {
      this.elPromptWrap.style.display = 'flex';
      this.elPromptMain.textContent = state.promptMain;
      this.elPromptSub.textContent = state.promptSub ?? '';
    } else {
      this.elPromptWrap.style.display = 'none';
    }

    // Crimson terror edge vignette pulse
    this.terrorLayer.style.opacity = state.terrorLevel > 0.15 ? `${Math.min(0.95, state.terrorLevel)}` : '0';
  }

  showWhisper(text: string, durationMs = 4600): void {
    if (!this.hudMounted) return;
    this.elWhisper.textContent = text;
    this.elWhisper.classList.add('visible');
    if (this.whisperTimeout !== null) window.clearTimeout(this.whisperTimeout);
    this.whisperTimeout = window.setTimeout(() => {
      this.elWhisper.classList.remove('visible');
    }, durationMs);
  }

  showDialogue(config: DialogueModalConfig): void {
    const portraitHtml =
      config.portrait === 'pinky'
        ? `<div class="dialogue-portrait"></div>`
        : `<div class="dialogue-portrait object-scene">${config.objectEmoji ?? '🕯️'}</div>`;

    const choicesHtml = config.choices
      .map(
        (c, idx) => `
          <button class="choice-btn ${c.tone}" data-choice-idx="${idx}" type="button">
            <span class="choice-tag ${c.tone}">${c.tone === 'obey' ? 'OBEY PINKY' : c.tone === 'defy' ? 'DEFY PACT' : 'ACTION'}</span>
            <strong>${c.label}</strong>
            ${c.sublabel ? `<span class="choice-sub">${c.sublabel}</span>` : ''}
          </button>
        `
      )
      .join('');

    this.dialogueRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="dialogue-box">
          ${portraitHtml}
          <div class="dialogue-content">
            <div>
              <div class="speaker-name">${config.speaker}</div>
              <h2 class="dialogue-headline">${config.headline}</h2>
              <p class="dialogue-body">${config.body}</p>
            </div>
            <div class="choice-list">${choicesHtml}</div>
          </div>
        </div>
      </div>
    `;

    this.dialogueRoot.querySelectorAll<HTMLButtonElement>('[data-choice-idx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.choiceIdx);
        this.closeDialogue();
        config.choices[idx]?.onSelect();
      });
    });
  }

  closeDialogue(): void {
    this.dialogueRoot.innerHTML = '';
  }

  isOverlayOpen(): boolean {
    return this.dialogueRoot.innerHTML.trim().length > 0 || this.modalRoot.innerHTML.trim().length > 0;
  }

  showJournal(story: StoryState, onClose: () => void): void {
    const itemsHtml = story.inventory
      .map(
        (item) => `
          <div class="item-card ${item.category === 'relic' ? 'relic' : ''}">
            <div class="item-name">${item.name}</div>
            <div class="item-desc">${item.description}</div>
          </div>
        `
      )
      .join('');

    const boonsHtml =
      story.boons.length > 0
        ? story.boons
            .map(
              (b) => `
                <div class="item-card relic">
                  <div class="item-name">${b.name}</div>
                  <div class="item-desc">${b.description}</div>
                </div>
              `
            )
            .join('')
        : `<div class="item-desc">No Pact Boons unlocked yet. Complete favors or uncover relics to gain traits.</div>`;

    const notesHtml = story.notes
      .map(
        (n) => `
          <div class="item-card">
            <div class="item-name">${n.title}</div>
            <div class="item-desc">${n.body}</div>
          </div>
        `
      )
      .join('');

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="rpg-drawer">
          <div class="drawer-header">
            <h2 class="drawer-title">SURVIVOR JOURNAL &amp; PACT LEDGER</h2>
            <button id="btn-close-journal" class="secondary-btn" type="button">Close [TAB]</button>
          </div>
          <div class="drawer-grid">
            <div class="drawer-section">
              <h3>Inventory &amp; Severance Relics (${story.relicsFound}/3)</h3>
              ${itemsHtml}
              <h3 style="margin-top:16px">RPG Traits &amp; Boons</h3>
              ${boonsHtml}
            </div>
            <div class="drawer-section">
              <h3>Field Notes &amp; Pact Lore</h3>
              ${notesHtml}
            </div>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-close-journal')?.addEventListener('click', () => {
      this.modalRoot.innerHTML = '';
      onClose();
    });
  }

  showPauseMenu(
    sensitivity: number,
    volume: number,
    muted: boolean,
    cb: SettingsCallbacks
  ): void {
    this.modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="rpg-drawer" style="max-width:520px">
          <div class="drawer-header">
            <h2 class="drawer-title">PAUSED · HOLLOWBROOK</h2>
            <button id="btn-resume" class="primary-btn" style="padding:9px 18px;font-size:12px" type="button">Resume</button>
          </div>
          <div class="item-card">
            <div class="item-name">Mouse Look Sensitivity (<span id="sens-val">${sensitivity.toFixed(1)}</span>)</div>
            <input id="input-sens" type="range" min="0.4" max="2.4" step="0.1" value="${sensitivity}" style="width:100%;margin-top:8px" />
          </div>
          <div class="item-card">
            <div class="item-name">Audio Volume (<span id="vol-val">${Math.round(volume * 100)}%</span>)</div>
            <input id="input-vol" type="range" min="0" max="1" step="0.05" value="${volume}" style="width:100%;margin-top:8px" />
          </div>
          <div style="display:flex;gap:10px;margin-top:16px;justify-content:space-between">
            <button id="btn-mute" class="secondary-btn" type="button">${muted ? 'Unmute Audio' : 'Mute Audio'}</button>
            <button id="btn-restart" class="secondary-btn" type="button">Restart New Pact</button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-resume')?.addEventListener('click', () => {
      this.modalRoot.innerHTML = '';
      cb.onResume();
    });
    document.getElementById('input-sens')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      document.getElementById('sens-val')!.textContent = val.toFixed(1);
      cb.onSensitivityChange(val);
    });
    document.getElementById('input-vol')?.addEventListener('input', (e) => {
      const val = Number((e.target as HTMLInputElement).value);
      document.getElementById('vol-val')!.textContent = `${Math.round(val * 100)}%`;
      cb.onVolumeChange(val);
    });
    document.getElementById('btn-mute')?.addEventListener('click', (e) => {
      cb.onToggleMute();
      const btn = e.target as HTMLButtonElement;
      btn.textContent = btn.textContent === 'Mute Audio' ? 'Unmute Audio' : 'Mute Audio';
    });
    document.getElementById('btn-restart')?.addEventListener('click', () => {
      this.modalRoot.innerHTML = '';
      cb.onRestart();
    });
  }

  closeModal(): void {
    this.modalRoot.innerHTML = '';
  }

  triggerJumpscare(onComplete: () => void): void {
    this.jumpscareRoot.innerHTML = `<img src="${pinkyArtUrl}" alt="Pinky Promise grabs you!" />`;
    this.jumpscareRoot.classList.add('active');
    window.setTimeout(() => {
      this.jumpscareRoot.classList.remove('active');
      this.jumpscareRoot.innerHTML = '';
      onComplete();
    }, 1150);
  }

  showEnding(
    ending: EndingType,
    story: StoryState,
    onRetryCheckpoint: () => void,
    onNewGame: () => void
  ): void {
    const config: Record<
      Exclude<EndingType, 'none'>,
      { eyebrow: string; title: string; summary: string; retryable: boolean }
    > = {
      snipped_thread: {
        eyebrow: 'TRUE ENDING · DEFIANCE',
        title: 'SNIPPED THREAD',
        summary:
          "Under blinding halogen light, Pinky Promise shrieks and recoils as Barnaby's Cold-Iron Shears slice cleanly through the crimson ribbon. The PROMISE PAL banner bursts into pale ash. Above Hollowbrook, morning mist breaks over the clinic—and Maya opens her eyes on her own.",
        retryable: false,
      },
      dark_pact: {
        eyebrow: 'DARK ENDING · FULL COMPLIANCE',
        title: 'THE NEW PROMISE PAL',
        summary:
          "You did every cruel favor without flinching. Maya's hospital monitor steadies into a strong, peaceful rhythm. Pinky applauds softly, his impossibly long pinky curling around your wrist. Look down at your right hand—your own pinky is stretching, sprouting pastel fur, tied neatly with a crimson bow.",
        retryable: false,
      },
      broken_promise: {
        eyebrow: 'CAUGHT BY PINKY PROMISE',
        title: 'A BROKEN PROMISE',
        summary:
          'A two-meter ribbon-tied pinky hooks your collar from the fog and yanks you back into the candlelit dark. "You tried to run, best friend! Nobody breaks a Pinky Promise..."',
        retryable: true,
      },
    };

    const meta = config[ending === 'none' ? 'broken_promise' : ending];

    this.modalRoot.innerHTML = `
      <div class="modal-backdrop">
        <div class="ending-card">
          <div class="ending-eyebrow">${meta.eyebrow}</div>
          <h2 class="ending-title">${meta.title}</h2>
          <p class="ending-summary">${meta.summary}</p>
          <div class="ending-stats">
            <span>OBEYED: ${story.corruption}</span>
            <span>DEFIED: ${story.resolve}</span>
            <span>SEVERANCE RELICS: ${story.relicsFound}/3</span>
          </div>
          <div style="display:flex;gap:12px;justify-content:center">
            ${
              meta.retryable
                ? `<button id="btn-retry-cp" class="primary-btn" type="button">Retry Current Act</button>`
                : ''
            }
            <button id="btn-new-pact" class="${meta.retryable ? 'secondary-btn' : 'primary-btn'}" type="button">
              Play Again
            </button>
          </div>
        </div>
      </div>
    `;

    document.getElementById('btn-retry-cp')?.addEventListener('click', () => {
      this.modalRoot.innerHTML = '';
      onRetryCheckpoint();
    });
    document.getElementById('btn-new-pact')?.addEventListener('click', () => {
      this.modalRoot.innerHTML = '';
      onNewGame();
    });
  }
}
