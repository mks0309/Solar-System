// Procedural Web Audio API deep-space ambient synthesizer and tactile UI chimes.

class SpaceAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private lfoOsc: OscillatorNode | null = null;
  private droneOscs: OscillatorNode[] = [];
  private isEnabled = false;

  private initContext(): void {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    // Warm low-pass filter for cosmic drone
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 210;
    filter.Q.value = 1.4;
    filter.connect(master);

    // Slow breathing LFO modulating filter cutoff
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 0.055;
    lfoGain.gain.value = 65;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start();

    // Layered deep-space harmonic drone oscillators
    const voices: Array<{ freq: number; type: OscillatorType; gain: number }> = [
      { freq: 55.0, type: 'sine', gain: 0.24 },      // A1 fundamental
      { freq: 82.41, type: 'triangle', gain: 0.1 },  // E2 fifth
      { freq: 110.35, type: 'sine', gain: 0.09 },    // Detuned A2
      { freq: 164.81, type: 'sine', gain: 0.045 },   // E3 warm overtone
      { freq: 329.63, type: 'sine', gain: 0.015 },   // Ethereal shimmer
    ];

    const oscs: OscillatorNode[] = [];
    for (const v of voices) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = v.type;
      osc.frequency.value = v.freq;
      g.gain.value = v.gain;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      oscs.push(osc);
    }

    this.ctx = ctx;
    this.masterGain = master;
    this.lfoOsc = lfo;
    this.droneOscs = oscs;
  }

  public setEnabled(enabled: boolean): void {
    this.isEnabled = enabled;
    if (enabled) {
      this.initContext();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.ctx && this.masterGain) {
        const now = this.ctx.currentTime;
        this.masterGain.gain.cancelScheduledValues(now);
        this.masterGain.gain.setTargetAtTime(0.28, now, 0.8);
      }
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.35);
    }
  }

  public playSelectChime(pitchMultiplier = 1.0): void {
    if (!this.isEnabled || !this.ctx || !this.masterGain) return;
    if (this.ctx.state === 'suspended') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(528 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(792 * pitchMultiplier, now + 0.14);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.36);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playToggleTick(): void {
    if (!this.isEnabled || !this.ctx) return;
    if (this.ctx.state === 'suspended') return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.exponentialRampToValueAtTime(440, now + 0.055);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.045, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.07);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public dispose(): void {
    try {
      this.lfoOsc?.stop();
      this.droneOscs.forEach((o) => o.stop());
      void this.ctx?.close();
    } catch {
      // Ignore already-stopped audio nodes
    }
    this.ctx = null;
    this.masterGain = null;
    this.lfoOsc = null;
    this.droneOscs = [];
    this.isEnabled = false;
  }
}

export const spaceAudio = new SpaceAudioEngine();
