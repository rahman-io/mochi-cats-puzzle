/**
 * Cozy procedural Web Audio synthesizer for Mochi Cats 3D.
 * Delivers tactile ceramic clicks, bouncy kalimba cat drops, soft purr chords,
 * gentle wooden bumps on conflicts, and shimmering music-box victory chimes.
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  public enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private bindCleanup(osc: OscillatorNode, gain: GainNode): void {
    osc.onended = () => {
      osc.disconnect();
      gain.disconnect();
    };
  }

  /** Soft bouncy ceramic drop + warm sparkling chime when placing a cat */
  public playCatPlace(comboIndex = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Soft mochi thump (pitch drops gently)
    const thumpOsc = ctx.createOscillator();
    const thumpGain = ctx.createGain();
    thumpOsc.type = 'sine';
    thumpOsc.frequency.setValueAtTime(240, now);
    thumpOsc.frequency.exponentialRampToValueAtTime(105, now + 0.11);
    thumpGain.gain.setValueAtTime(0.001, now);
    thumpGain.gain.linearRampToValueAtTime(0.16, now + 0.012);
    thumpGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    thumpOsc.connect(thumpGain).connect(ctx.destination);
    this.bindCleanup(thumpOsc, thumpGain);
    thumpOsc.start(now);
    thumpOsc.stop(now + 0.16);

    // 2. Cute rising bubble pop
    const popOsc = ctx.createOscillator();
    const popGain = ctx.createGain();
    popOsc.type = 'triangle';
    const baseNote = [523.25, 587.33, 659.25, 783.99, 880, 1046.5][comboIndex % 6];
    popOsc.frequency.setValueAtTime(baseNote * 0.72, now + 0.02);
    popOsc.frequency.exponentialRampToValueAtTime(baseNote, now + 0.085);
    popGain.gain.setValueAtTime(0.001, now + 0.02);
    popGain.gain.linearRampToValueAtTime(0.11, now + 0.04);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    popOsc.connect(popGain).connect(ctx.destination);
    this.bindCleanup(popOsc, popGain);
    popOsc.start(now + 0.02);
    popOsc.stop(now + 0.36);

    // 3. Soft shimmering music-box fifth sparkle
    const chimeOsc = ctx.createOscillator();
    const chimeGain = ctx.createGain();
    chimeOsc.type = 'sine';
    chimeOsc.frequency.setValueAtTime(baseNote * 1.5, now + 0.065);
    chimeGain.gain.setValueAtTime(0.001, now + 0.065);
    chimeGain.gain.linearRampToValueAtTime(0.055, now + 0.09);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
    chimeOsc.connect(chimeGain).connect(ctx.destination);
    this.bindCleanup(chimeOsc, chimeGain);
    chimeOsc.start(now + 0.065);
    chimeOsc.stop(now + 0.5);
  }

  /** Cozy soft ceramic tick for placing an X mark */
  public playMarkX(subtle = false): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    const startFreq = subtle ? 460 : 390;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(startFreq * 0.58, now + 0.06);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(subtle ? 0.032 : 0.075, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    osc.connect(gain).connect(ctx.destination);
    this.bindCleanup(osc, gain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** Gentle soft lift pop when removing a cat or X */
  public playRemove(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(gain).connect(ctx.destination);
    this.bindCleanup(osc, gain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  /** Tiny adorable happy chirpy purr-trill when petting a cat */
  public playPet(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [659.25, 783.99, 987.77];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.04, t + 0.08);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.045, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain).connect(ctx.destination);
      this.bindCleanup(osc, gain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  /** Gentle warm wooden knock when two cats conflict */
  public playConflict(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.09].forEach((offset, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + offset;
      osc.frequency.setValueAtTime(i === 0 ? 195 : 155, t);
      osc.frequency.exponentialRampToValueAtTime(105, t + 0.085);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.09, t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      osc.connect(gain).connect(ctx.destination);
      this.bindCleanup(osc, gain);
      osc.start(t);
      osc.stop(t + 0.12);
    });
  }

  /** Soft glowing bell ding when showing a hint */
  public playHint(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(1174.66, now + 0.12);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.07, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
    osc.connect(gain).connect(ctx.destination);
    this.bindCleanup(osc, gain);
    osc.start(now);
    osc.stop(now + 0.56);
  }

  /** Joyful music-box celebration chord arpeggio on level solve */
  public playVictory(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const chord = [523.25, 659.25, 783.99, 987.77, 1046.5, 1318.51, 1567.98];
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.085 - i * 0.006, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(gain).connect(ctx.destination);
      this.bindCleanup(osc, gain);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  public dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
