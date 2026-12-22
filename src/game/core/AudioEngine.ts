import type { AudioSettings } from '../types';
import { EventBus } from './EventBus';

/** Procedural Web Audio API synthesizer for mobile-safe foley & dusk ambience */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;
  private effectsGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private noiseBuffer: AudioBuffer | null = null;
  private windStarted = false;
  private settings: AudioSettings = {
    muted: false,
    masterVolume: 0.75,
    effectsVolume: 0.85,
    ambienceVolume: 0.5,
    musicVolume: 0.45,
  };

  getSettings(): AudioSettings {
    return { ...this.settings };
  }

  applySettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    this.updateGains();
    EventBus.emit('audio:change', this.getSettings());
  }

  toggleMute(): boolean {
    this.settings.muted = !this.settings.muted;
    this.updateGains();
    EventBus.emit('audio:change', this.getSettings());
    return this.settings.muted;
  }

  unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.ambienceGain = this.ctx.createGain();
      this.effectsGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();

      this.ambienceGain.connect(this.masterGain);
      this.effectsGain.connect(this.masterGain);
      this.musicGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
      this.updateGains();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }

    if (!this.windStarted && this.ctx && this.ambienceGain && this.noiseBuffer) {
      this.startAmbience();
    }
  }

  private updateGains(): void {
    if (!this.ctx || !this.masterGain || !this.ambienceGain || !this.effectsGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const master = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(master, now, 0.04);
    this.ambienceGain.gain.setTargetAtTime(this.settings.ambienceVolume * 0.22, now, 0.08);
    this.effectsGain.gain.setTargetAtTime(this.settings.effectsVolume, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.musicVolume * 0.2, now, 0.08);
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const sampleRate = ctx.sampleRate;
    const length = sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Soft pink-ish noise
      data[i] = (last + 0.04 * white) / 1.04;
      last = data[i];
      data[i] *= 2.4;
    }
    return buffer;
  }

  private startAmbience(): void {
    if (!this.ctx || !this.ambienceGain || !this.noiseBuffer) return;
    this.windStarted = true;

    // Distant wind sweeping through abandoned buildings
    const wind = this.ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 260;
    filter.Q.value = 0.85;

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.08;
    lfoGain.gain.value = 110;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);

    // Subtle low urban dread drone
    const drone = this.ctx.createOscillator();
    drone.type = 'triangle';
    drone.frequency.value = 54;
    const droneGain = this.ctx.createGain();
    droneGain.gain.value = 0.14;

    const droneFilter = this.ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 120;

    wind.connect(filter);
    filter.connect(this.ambienceGain);
    drone.connect(droneFilter);
    droneFilter.connect(droneGain);
    droneGain.connect(this.ambienceGain);

    wind.start();
    lfo.start();
    drone.start();

    // Subtle dark minor ambient pulse loop routed to musicGain
    if (this.musicTimer === null && this.musicGain) {
      const progression = [110, 110, 87.31, 98.0, 82.41, 87.31, 98.0, 73.42];
      const playPadStep = () => {
        if (!this.ctx || !this.musicGain || this.ctx.state !== 'running' || this.settings.muted) {
          return;
        }
        const t = this.ctx.currentTime;
        const root = progression[this.musicStep % progression.length];
        this.musicStep += 1;

        const osc = this.ctx.createOscillator();
        const sub = this.ctx.createOscillator();
        osc.type = 'sawtooth';
        sub.type = 'triangle';
        osc.frequency.setValueAtTime(root, t);
        sub.frequency.setValueAtTime(root * 0.5, t);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(220, t);
        lp.frequency.linearRampToValueAtTime(420, t + 1.1);
        lp.frequency.exponentialRampToValueAtTime(160, t + 2.8);

        const env = this.ctx.createGain();
        env.gain.setValueAtTime(0.0001, t);
        env.gain.linearRampToValueAtTime(0.32, t + 0.55);
        env.gain.exponentialRampToValueAtTime(0.0001, t + 2.95);

        osc.connect(lp);
        sub.connect(lp);
        lp.connect(env);
        env.connect(this.musicGain);

        osc.start(t);
        sub.start(t);
        osc.stop(t + 3.05);
        sub.stop(t + 3.05);
      };
      playPadStep();
      this.musicTimer = window.setInterval(playPadStep, 2600);
    }
  }

  playFootstep(sprinting: boolean, onAsphalt = true): void {
    if (!this.ctx || !this.effectsGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const baseFreq = onAsphalt ? 620 : 880;
    filter.frequency.value = baseFreq + (Math.random() - 0.5) * 180;
    filter.Q.value = 1.4;

    const gain = this.ctx.createGain();
    const peak = sprinting ? 0.16 : 0.095;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + (sprinting ? 0.09 : 0.075));

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.effectsGain);

    const offset = Math.random() * 1.5;
    src.start(now, offset, 0.11);
  }

  playUiTap(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.055);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);

    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playGunshot(pitchJitter = 0.08): void {
    if (!this.ctx || !this.effectsGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const jitter = 1 + (Math.random() - 0.5) * pitchJitter;

    // 1. Sharp supersonic crack (high-mid filtered noise burst)
    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(1650 * jitter, now);
    crackFilter.frequency.exponentialRampToValueAtTime(420, now + 0.11);
    crackFilter.Q.value = 0.85;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime(0.42, now + 0.003);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.effectsGain);
    crack.start(now, Math.random() * 1.1, 0.14);

    // 2. Low barrel thump
    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(195 * jitter, now);
    body.frequency.exponentialRampToValueAtTime(48, now + 0.09);
    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(0.32, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    body.connect(bodyGain);
    bodyGain.connect(this.effectsGain);
    body.start(now);
    body.stop(now + 0.11);

    // 3. Delayed subtle brass casing clink
    const clinkTime = now + 0.24 + Math.random() * 0.12;
    const clink = this.ctx.createOscillator();
    clink.type = 'sine';
    clink.frequency.setValueAtTime(4200 + Math.random() * 900, clinkTime);
    const clinkGain = this.ctx.createGain();
    clinkGain.gain.setValueAtTime(0.025, clinkTime);
    clinkGain.gain.exponentialRampToValueAtTime(0.0001, clinkTime + 0.045);
    clink.connect(clinkGain);
    clinkGain.connect(this.effectsGain);
    clink.start(clinkTime);
    clink.stop(clinkTime + 0.05);
  }

  playImpact(material: 'concrete' | 'metal' | 'wood'): void {
    if (!this.ctx || !this.effectsGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (material === 'metal') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      const base = 1800 + Math.random() * 750;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.52, now + 0.11);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
      osc.connect(gain);
      gain.connect(this.effectsGain);
      osc.start(now);
      osc.stop(now + 0.125);
    } else {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = material === 'wood' ? 520 + Math.random() * 140 : 1050 + Math.random() * 250;
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.effectsGain);
      src.start(now, Math.random() * 1.4, 0.075);
    }
  }

  playHitMarker(isCrit: boolean): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isCrit ? 1280 : 880, now);
    osc.frequency.exponentialRampToValueAtTime(isCrit ? 1850 : 640, now + 0.055);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isCrit ? 0.12 : 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  playDryFire(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.025);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playReloadStart(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(160, now + 0.06);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  playReloadFinish(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Two crisp metallic slide-rack clicks
    [0, 0.09].forEach((delay, idx) => {
      const t = now + delay;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(idx === 0 ? 640 : 880, t);
      osc.frequency.exponentialRampToValueAtTime(idx === 0 ? 290 : 410, t + 0.045);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.1, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.055);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.06);
    });
  }

  playZombieGroan(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    const base = 78 + Math.random() * 34;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.linearRampToValueAtTime(base * 0.72, now + 0.36);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(360 + Math.random() * 140, now);
    filter.Q.value = 2.4;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.065, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.44);
  }

  playFleshHit(isCrit: boolean): void {
    if (!this.ctx || !this.effectsGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = isCrit ? 900 : 520;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(isCrit ? 0.16 : 0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.effectsGain);
    src.start(now, Math.random() * 1.2, 0.09);
  }

  playExplosion(): void {
    if (!this.ctx || !this.effectsGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(680, now);
    filter.frequency.exponentialRampToValueAtTime(75, now + 0.58);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.55, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.effectsGain);
    src.start(now, 0, 0.68);

    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(115, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.42);
    const subGain = this.ctx.createGain();
    subGain.gain.setValueAtTime(0.45, now);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    sub.connect(subGain);
    subGain.connect(this.effectsGain);
    sub.start(now);
    sub.stop(now + 0.48);
  }

  playPlayerHurt(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.16);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.28, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  playWeaponFire(profile: string): void {
    if (!this.ctx || !this.effectsGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;

    const now = this.ctx.currentTime;
    const jitter = 1 + (Math.random() - 0.5) * 0.08;

    if (profile === 'flame') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620 + Math.random() * 200, now);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.effectsGain);
      src.start(now, Math.random() * 1.1, 0.12);
      return;
    }

    if (profile === 'tesla') {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1450 * jitter, now);
      osc.frequency.exponentialRampToValueAtTime(240, now + 0.14);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.effectsGain);
      osc.start(now);
      osc.stop(now + 0.16);

      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2400;
      const cGain = this.ctx.createGain();
      cGain.gain.setValueAtTime(0.14, now);
      cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);
      crack.connect(hp);
      hp.connect(cGain);
      cGain.connect(this.effectsGain);
      crack.start(now, Math.random() * 1.2, 0.09);
      return;
    }

    // Ballistic profiles
    let crackFreq = 1650;
    let crackPeak = 0.4;
    let crackDur = 0.13;
    let bodyFreq = 190;
    let bodyPeak = 0.3;

    switch (profile) {
      case 'heavy_pistol':
        crackFreq = 1280;
        crackPeak = 0.46;
        crackDur = 0.16;
        bodyFreq = 148;
        bodyPeak = 0.38;
        break;
      case 'revolver':
        crackFreq = 1120;
        crackPeak = 0.52;
        crackDur = 0.21;
        bodyFreq = 128;
        bodyPeak = 0.42;
        break;
      case 'shotgun':
        crackFreq = 860;
        crackPeak = 0.58;
        crackDur = 0.28;
        bodyFreq = 105;
        bodyPeak = 0.48;
        break;
      case 'smg':
        crackFreq = 2100;
        crackPeak = 0.28;
        crackDur = 0.08;
        bodyFreq = 240;
        bodyPeak = 0.2;
        break;
      case 'rifle':
        crackFreq = 1480;
        crackPeak = 0.38;
        crackDur = 0.13;
        bodyFreq = 168;
        bodyPeak = 0.28;
        break;
      case 'sniper':
        crackFreq = 1150;
        crackPeak = 0.58;
        crackDur = 0.32;
        bodyFreq = 110;
        bodyPeak = 0.52;
        break;
      case 'minigun':
        crackFreq = 1750;
        crackPeak = 0.26;
        crackDur = 0.075;
        bodyFreq = 185;
        bodyPeak = 0.22;
        break;
      default:
        break;
    }

    const crack = this.ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const crackFilter = this.ctx.createBiquadFilter();
    crackFilter.type = 'bandpass';
    crackFilter.frequency.setValueAtTime(crackFreq * jitter, now);
    crackFilter.frequency.exponentialRampToValueAtTime(Math.max(180, crackFreq * 0.25), now + crackDur);
    crackFilter.Q.value = profile === 'shotgun' || profile === 'sniper' ? 0.55 : 0.85;
    const crackGain = this.ctx.createGain();
    crackGain.gain.setValueAtTime(0.001, now);
    crackGain.gain.linearRampToValueAtTime(crackPeak, now + 0.003);
    crackGain.gain.exponentialRampToValueAtTime(0.0001, now + crackDur);
    crack.connect(crackFilter);
    crackFilter.connect(crackGain);
    crackGain.connect(this.effectsGain);
    crack.start(now, Math.random() * 1.1, crackDur + 0.01);

    const body = this.ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(bodyFreq * jitter, now);
    body.frequency.exponentialRampToValueAtTime(42, now + Math.min(0.18, crackDur));
    const bodyGain = this.ctx.createGain();
    bodyGain.gain.setValueAtTime(bodyPeak, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.19, crackDur));
    body.connect(bodyGain);
    bodyGain.connect(this.effectsGain);
    body.start(now);
    body.stop(now + Math.min(0.2, crackDur + 0.01));
  }

  playThrowGrenade(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(480, now + 0.1);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playPlantMine(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [0, 0.08].forEach((d, idx) => {
      const t = now + d;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 780 : 1120, t);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.08, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.055);
    });
  }

  private lastXpChimeMs = 0;

  playXpPickup(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastXpChimeMs < 55) return;
    this.lastXpChimeMs = nowMs;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    const base = 760 + Math.random() * 240;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.42, now + 0.09);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);

    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  playLevelUp(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      const t = now + idx * 0.075;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  playUpgradeSelect(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 783.99].forEach((freq, idx) => {
      const t = now + idx * 0.055;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.11, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  private lastLootMs = 0;

  playLootPickup(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    if (nowMs - this.lastLootMs < 55) return;
    this.lastLootMs = nowMs;

    const now = this.ctx.currentTime;
    [660, 990].forEach((freq, idx) => {
      const t = now + idx * 0.04;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.085, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.1);
    });
  }

  playContainerOpen(): void {
    if (!this.ctx || !this.effectsGain || !this.noiseBuffer || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Wooden/metal latch pop
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.09);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.effectsGain);
    osc.start(now);
    osc.stop(now + 0.13);

    // Subtle hinge creak burst
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 920;
    bp.Q.value = 1.8;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.09, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    src.connect(bp);
    bp.connect(ng);
    ng.connect(this.effectsGain);
    src.start(now, Math.random() * 1.1, 0.12);
  }

  playMedkitUse(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [392, 493.88, 587.33];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.06;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.095, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  playQuestComplete(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      const t = now + idx * 0.06;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  playEventAlert(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [0, 0.19].forEach((delay) => {
      const t = now + delay;
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(420, t);
      osc.frequency.linearRampToValueAtTime(560, t + 0.14);
      const filter = this.ctx!.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 680;
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  playExtractionSuccess(): void {
    if (!this.ctx || !this.effectsGain || this.settings.muted) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
    chord.forEach((f, idx) => {
      const t = now + idx * 0.085;
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      const gain = this.ctx!.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14, t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);
      osc.connect(gain);
      gain.connect(this.effectsGain!);
      osc.start(t);
      osc.stop(t + 0.6);
    });
  }

  destroy(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
      this.ambienceGain = null;
      this.effectsGain = null;
      this.musicGain = null;
      this.windStarted = false;
    }
  }
}

export const audioEngine = new AudioEngine();
