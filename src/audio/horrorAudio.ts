import type { ZoneId } from '../world/collision';

/**
 * Procedural Web Audio survival-horror synthesizer:
 * - Atmospheric night wind / subterranean drone
 * - Proximity-driven heartbeat thump
 * - Creepy detuned Promise Pal music-box melody when Pinky is near
 * - Dissonant violin chase sting, footsteps, pager beep, flashlight click, jumpscare
 */
export class HorrorAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneGain: GainNode | null = null;
  private droneFilter: BiquadFilterNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;

  private muted = false;
  private masterVolume = 0.72;
  private heartbeatTimer = 0;
  private musicBoxTimer = 0;
  private musicBoxNoteIndex = 0;
  private footstepTimer = 0;
  private initialized = false;

  // Haunting minor lullaby intervals (Hz)
  private readonly musicBoxNotes = [
    523.25, // C5
    622.25, // Eb5
    783.99, // G5
    739.99, // F#5 (tritone dread)
    622.25, // Eb5
    587.33, // D5
    493.88, // B4
    523.25, // C5
  ];

  unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : this.masterVolume;
    this.masterGain.connect(this.ctx.destination);

    // Ambient sub-bass horror drone
    this.droneFilter = this.ctx.createBiquadFilter();
    this.droneFilter.type = 'lowpass';
    this.droneFilter.frequency.value = 140;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.14;

    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'sawtooth';
    this.droneOsc1.frequency.value = 41.2; // Low E1

    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'triangle';
    this.droneOsc2.frequency.value = 43.8; // Unsettling slow beating dissonance

    this.droneOsc1.connect(this.droneFilter);
    this.droneOsc2.connect(this.droneFilter);
    this.droneFilter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    this.droneOsc1.start();
    this.droneOsc2.start();
    this.initialized = true;
  }

  setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  setVolume(vol: number): void {
    this.masterVolume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx && !this.muted) {
      this.masterGain.gain.setTargetAtTime(this.masterVolume, this.ctx.currentTime, 0.05);
    }
  }

  update(
    dt: number,
    zone: ZoneId,
    terrorLevel: number,
    isMoving: boolean,
    isSprinting: boolean,
    isCrouching: boolean
  ): void {
    if (!this.ctx || !this.masterGain || !this.droneFilter || !this.droneGain || this.muted) return;
    const now = this.ctx.currentTime;

    // Shift ambient drone tone for Catacombs vs Town + Terror intensity
    const targetCutoff = (zone === 'catacombs' ? 190 : 120) + terrorLevel * 220;
    const targetDroneVol = 0.12 + terrorLevel * 0.14;
    this.droneFilter.frequency.setTargetAtTime(targetCutoff, now, 0.25);
    this.droneGain.gain.setTargetAtTime(targetDroneVol, now, 0.25);

    // Heartbeat thump accelerates with terrorLevel (0..1)
    if (terrorLevel > 0.12) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.playHeartbeat(0.18 + terrorLevel * 0.45);
        this.heartbeatTimer = Math.max(0.36, 1.15 - terrorLevel * 0.78);
      }
    }

    // Creepy detuned Promise Pal music box plays when Pinky is stalking near you
    if (terrorLevel > 0.2) {
      this.musicBoxTimer -= dt;
      if (this.musicBoxTimer <= 0) {
        const freq = this.musicBoxNotes[this.musicBoxNoteIndex % this.musicBoxNotes.length];
        this.musicBoxNoteIndex++;
        this.playMusicBoxNote(freq, 0.04 + terrorLevel * 0.08);
        this.musicBoxTimer = Math.max(0.28, 0.62 - terrorLevel * 0.24);
      }
    }

    // Footstep foley
    if (isMoving) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.playFootstep(zone, isSprinting, isCrouching);
        this.footstepTimer = isSprinting ? 0.31 : isCrouching ? 0.64 : 0.46;
      }
    } else {
      this.footstepTimer = 0.08;
    }
  }

  private playHeartbeat(volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const thump = (offset: number, peak: number) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(64, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.13);
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(peak, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    };
    thump(0, volume);
    thump(0.16, volume * 0.72);
  }

  private playMusicBoxNote(freq: number, volume: number): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const oscDetune = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    oscDetune.type = 'triangle';
    // Unsettling slight flat pitch wobble
    osc.frequency.setValueAtTime(freq, now);
    oscDetune.frequency.setValueAtTime(freq * 0.994, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.85);
    osc.connect(gain);
    oscDetune.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    oscDetune.start(now);
    osc.stop(now + 0.9);
    oscDetune.stop(now + 0.9);
  }

  private playFootstep(zone: ZoneId, sprinting: boolean, crouching: boolean): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const bufSize = Math.floor(this.ctx.sampleRate * 0.075);
    const buf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.3));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = zone === 'catacombs' ? 680 : 420;
    filter.Q.value = 1.4;
    const gain = this.ctx.createGain();
    gain.gain.value = crouching ? 0.04 : sprinting ? 0.2 : 0.11;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
  }

  playFlashlightClick(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1400, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.03);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  playChaseSting(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const f of [311.13, 329.63, 622.25, 659.25]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 1.04, now + 0.65);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.085, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.05);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.1);
    }
  }

  playJumpscare(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Shrieking dissonant chord + harsh noise burst
    for (const f of [185, 277, 554, 783, 1175]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.62, now + 0.9);
      gain.gain.setValueAtTime(0.14, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 1.0);
    }
  }

  playInteractChime(dark = false): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = dark ? [220, 207.65] : [440, 587.33];
    notes.forEach((f, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = f;
      gain.gain.setValueAtTime(0.001, now + idx * 0.12);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.12 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.5);
    });
  }

  playPagerBeep(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = 1120;
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }
}
