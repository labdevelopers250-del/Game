import { AudioSettings } from './types';

export class WinterAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  private scrapeFilter: BiquadFilterNode | null = null;
  private scrapeGain: GainNode | null = null;

  private driftFilter: BiquadFilterNode | null = null;
  private driftGain: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private unlocked = false;

  private settings: AudioSettings;

  // Gentle winter waltz melody in F major (MIDI note numbers, 0 = rest)
  private readonly melody = [
    72, 0, 69, 0, 65, 0, 69, 0,
    70, 0, 72, 0, 74, 0, 0, 0,
    76, 0, 74, 0, 72, 0, 67, 0,
    69, 0, 0, 0, 65, 0, 0, 0,
    77, 0, 76, 0, 74, 0, 72, 0,
    70, 0, 69, 0, 67, 0, 0, 0,
    69, 0, 72, 0, 74, 0, 76, 0,
    72, 0, 0, 0, 0, 0, 0, 0,
  ];

  private readonly bass = [
    53, 0, 0, 0, 57, 0, 0, 0,
    58, 0, 0, 0, 55, 0, 0, 0,
    52, 0, 0, 0, 55, 0, 0, 0,
    53, 0, 0, 0, 53, 0, 0, 0,
    50, 0, 0, 0, 53, 0, 0, 0,
    58, 0, 0, 0, 55, 0, 0, 0,
    57, 0, 0, 0, 52, 0, 0, 0,
    53, 0, 0, 0, 48, 0, 0, 0,
  ];

  constructor(initialSettings: AudioSettings) {
    this.settings = { ...initialSettings };
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
    } catch {
      return;
    }

    this.unlocked = true;

    this.masterGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.musicGain = this.ctx.createGain();

    this.sfxGain.connect(this.masterGain);
    this.musicGain.connect(this.masterGain);
    this.masterGain.connect(this.ctx.destination);

    this.applySettings();

    // Create reusable white noise buffer (2s)
    const sampleRate = this.ctx.sampleRate;
    const len = sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // Continuous engine loop
    this.engineOsc = this.ctx.createOscillator();
    this.engineSubOsc = this.ctx.createOscillator();
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineGain = this.ctx.createGain();

    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 54;
    this.engineSubOsc.type = 'triangle';
    this.engineSubOsc.frequency.value = 27;

    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 220;
    this.engineFilter.Q.value = 1.6;

    this.engineGain.gain.value = 0;

    this.engineOsc.connect(this.engineFilter);
    this.engineSubOsc.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);

    this.engineOsc.start();
    this.engineSubOsc.start();

    // Continuous plow scrape noise loop
    const scrapeSrc = this.ctx.createBufferSource();
    scrapeSrc.buffer = this.noiseBuffer;
    scrapeSrc.loop = true;
    this.scrapeFilter = this.ctx.createBiquadFilter();
    this.scrapeFilter.type = 'bandpass';
    this.scrapeFilter.frequency.value = 620;
    this.scrapeFilter.Q.value = 1.2;
    this.scrapeGain = this.ctx.createGain();
    this.scrapeGain.gain.value = 0;
    scrapeSrc.connect(this.scrapeFilter);
    this.scrapeFilter.connect(this.scrapeGain);
    this.scrapeGain.connect(this.sfxGain);
    scrapeSrc.start();

    // Continuous drift snow whoosh loop
    const driftSrc = this.ctx.createBufferSource();
    driftSrc.buffer = this.noiseBuffer;
    driftSrc.loop = true;
    this.driftFilter = this.ctx.createBiquadFilter();
    this.driftFilter.type = 'bandpass';
    this.driftFilter.frequency.value = 1400;
    this.driftFilter.Q.value = 0.8;
    this.driftGain = this.ctx.createGain();
    this.driftGain.gain.value = 0;
    driftSrc.connect(this.driftFilter);
    this.driftFilter.connect(this.driftGain);
    this.driftGain.connect(this.sfxGain);
    driftSrc.start();

    this.startMusicLoop();
  }

  public setSettings(settings: AudioSettings): void {
    this.settings = { ...settings };
    this.applySettings();
  }

  private applySettings(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.musicGain) return;
    const now = this.ctx.currentTime;
    const masterVal = this.settings.muted ? 0 : this.settings.master;
    this.masterGain.gain.setTargetAtTime(masterVal, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfx, now, 0.04);
    this.musicGain.gain.setTargetAtTime(this.settings.music * 0.42, now, 0.08);
  }

  public updateContinuous(
    active: boolean,
    speedNorm: number,
    boosting: boolean,
    plowingAmount: number,
    driftAmount: number,
  ): void {
    if (!this.ctx || !this.engineGain || !this.engineOsc || !this.engineSubOsc || !this.engineFilter || !this.scrapeGain || !this.scrapeFilter || !this.driftGain || !this.driftFilter) {
      return;
    }

    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.12);
      this.scrapeGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const s = Math.max(0, Math.min(1.6, speedNorm));
    const baseFreq = 46 + s * 68 + (boosting ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.05);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, now, 0.05);
    this.engineFilter.frequency.setTargetAtTime(190 + s * 420 + (boosting ? 280 : 0), now, 0.06);
    this.engineGain.gain.setTargetAtTime(0.055 + s * 0.05 + (boosting ? 0.03 : 0), now, 0.06);

    const scrape = Math.min(1, plowingAmount) * Math.min(1, s * 1.4);
    this.scrapeFilter.frequency.setTargetAtTime(420 + scrape * 720, now, 0.05);
    this.scrapeGain.gain.setTargetAtTime(scrape * 0.16, now, 0.05);

    const drift = Math.min(1, driftAmount);
    this.driftFilter.frequency.setTargetAtTime(950 + drift * 1100, now, 0.06);
    this.driftGain.gain.setTargetAtTime(drift * 0.14, now, 0.05);
  }

  public playComboChime(multiplier: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const scale = [60, 62, 65, 67, 69, 72, 74, 77, 79];
    const idx = Math.max(0, Math.min(scale.length - 1, multiplier - 1));
    const freq = midiToFreq(scale[idx]);
    this.playBell(freq, 0.14, 0.36);
    if (multiplier >= 4) {
      this.playBell(freq * 1.5, 0.08, 0.42, 0.045);
    }
  }

  public playBankChord(multiplier: number): void {
    if (!this.ctx || !this.sfxGain) return;
    const root = multiplier >= 6 ? 65 : 60;
    const notes = [root, root + 4, root + 7, root + 12];
    notes.forEach((n, i) => {
      this.playBell(midiToFreq(n), 0.12, 0.55, i * 0.045);
    });
  }

  public playCoin(): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playBell(midiToFreq(79), 0.09, 0.2, 0);
    this.playBell(midiToFreq(86), 0.1, 0.3, 0.055);
  }

  public playStreetCleared(): void {
    if (!this.ctx || !this.sfxGain) return;
    [65, 69, 72, 77].forEach((n, i) => {
      this.playBell(midiToFreq(n), 0.14, 0.48, i * 0.075);
    });
  }

  public playCrash(intensity = 0.7): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const vol = Math.max(0.2, Math.min(1, intensity));

    // Low bonk thud
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.18);
    g.gain.setValueAtTime(0.35 * vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);

    // Snow crunch burst
    const nSrc = this.ctx.createBufferSource();
    nSrc.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.value = 950;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.2 * vol, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    nSrc.connect(filt);
    filt.connect(ng);
    ng.connect(this.sfxGain);
    nSrc.start(now);
    nSrc.stop(now + 0.16);
  }

  public playHorn(): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freqs = [293.66, 369.99]; // Warm vintage dual-tone truck horn (D4 + F#4)
    freqs.forEach((f) => {
      const osc = this.ctx!.createOscillator();
      const filt = this.ctx!.createBiquadFilter();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(1150, now);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.11, now + 0.03);
      g.gain.setValueAtTime(0.11, now + 0.22);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.35);
    });
  }

  public playPurchase(): void {
    if (!this.ctx || !this.sfxGain) return;
    this.playBell(midiToFreq(72), 0.13, 0.25, 0);
    this.playBell(midiToFreq(76), 0.13, 0.28, 0.06);
    this.playBell(midiToFreq(84), 0.16, 0.45, 0.12);
  }

  public playLevelWin(): void {
    if (!this.ctx || !this.sfxGain) return;
    [65, 69, 72, 74, 77, 81].forEach((n, i) => {
      this.playBell(midiToFreq(n), 0.16, 0.72, i * 0.09);
    });
  }

  private playBell(freq: number, volume: number, duration: number, delay = 0): void {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(volume, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private startMusicLoop(): void {
    if (this.musicTimer !== null) return;
    // Soft winter celesta/music-box loop (280ms per eighth step)
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.settings.muted || this.ctx.state !== 'running') return;
      const mNote = this.melody[this.musicStep % this.melody.length];
      const bNote = this.bass[this.musicStep % this.bass.length];
      const now = this.ctx.currentTime;

      if (mNote > 0) {
        const osc = this.ctx.createOscillator();
        const overtone = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = 'sine';
        overtone.type = 'triangle';
        const f = midiToFreq(mNote);
        osc.frequency.setValueAtTime(f, now);
        overtone.frequency.setValueAtTime(f * 2, now);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.11, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
        osc.connect(g);
        const og = this.ctx.createGain();
        og.gain.value = 0.22;
        overtone.connect(og);
        og.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        overtone.start(now);
        osc.stop(now + 1.0);
        overtone.stop(now + 1.0);
      }

      if (bNote > 0) {
        const osc = this.ctx.createOscillator();
        const filt = this.ctx.createBiquadFilter();
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(midiToFreq(bNote), now);
        filt.type = 'lowpass';
        filt.frequency.value = 420;
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.12, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0001, now + 1.65);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 1.7);
      }

      this.musicStep++;
    }, 290);
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}
