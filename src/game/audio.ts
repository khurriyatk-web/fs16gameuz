import { DisasterType } from '../types/game';

export class FarmAudioEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private weatherSource: AudioBufferSourceNode | null = null;
  private weatherFilter: BiquadFilterNode | null = null;
  private weatherGain: GainNode | null = null;
  private weatherBuffer: AudioBuffer | null = null;
  private muted = false;
  private initialized = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.engineGain && this.ctx) {
      this.engineGain.gain.setTargetAtTime(
        muted ? 0 : 0.035,
        this.ctx.currentTime,
        0.08,
      );
    }
    if (this.weatherGain && this.ctx && muted) {
      this.weatherGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 46;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'triangle';
      this.engineSubOsc.frequency.value = 23;

      this.engineFilter = this.ctx.createBiquadFilter();
      this.engineFilter.type = 'lowpass';
      this.engineFilter.frequency.value = 180;
      this.engineFilter.Q.value = 1.8;

      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = this.muted ? 0 : 0.03;

      this.engineOsc.connect(this.engineFilter);
      this.engineSubOsc.connect(this.engineFilter);
      this.engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.ctx.destination);

      this.engineOsc.start();
      this.engineSubOsc.start();

      // Continuous procedural white-noise buffer for rain/wind/sandstorm/hail ambience
      const sampleRate = this.ctx.sampleRate;
      const len = sampleRate * 2;
      this.weatherBuffer = this.ctx.createBuffer(1, len, sampleRate);
      const data = this.weatherBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.weatherSource = this.ctx.createBufferSource();
      this.weatherSource.buffer = this.weatherBuffer;
      this.weatherSource.loop = true;

      this.weatherFilter = this.ctx.createBiquadFilter();
      this.weatherFilter.type = 'bandpass';
      this.weatherFilter.frequency.value = 600;
      this.weatherFilter.Q.value = 0.7;

      this.weatherGain = this.ctx.createGain();
      this.weatherGain.gain.value = 0;

      this.weatherSource.connect(this.weatherFilter);
      this.weatherFilter.connect(this.weatherGain);
      this.weatherGain.connect(this.ctx.destination);
      this.weatherSource.start();

      this.initialized = true;
    } catch {
      // Ignore audio errors if blocked
    }
  }

  public updateEngine(speedRatio: number, isWorking: boolean): void {
    if (!this.initialized || !this.ctx || !this.engineOsc || !this.engineSubOsc || !this.engineGain || !this.engineFilter) {
      return;
    }
    if (this.muted) {
      this.engineGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
      return;
    }
    const clamped = Math.min(1, Math.max(0, speedRatio));
    const baseFreq = 42 + clamped * 56 + (isWorking ? 12 : 0);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, this.ctx.currentTime, 0.09);
    this.engineSubOsc.frequency.setTargetAtTime(baseFreq * 0.5, this.ctx.currentTime, 0.09);
    this.engineFilter.frequency.setTargetAtTime(
      140 + clamped * 260 + (isWorking ? 90 : 0),
      this.ctx.currentTime,
      0.1,
    );
    this.engineGain.gain.setTargetAtTime(
      0.025 + clamped * 0.032 + (isWorking ? 0.012 : 0),
      this.ctx.currentTime,
      0.1,
    );
  }

  public playClick(pitch = 520): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch, now);
    osc.frequency.exponentialRampToValueAtTime(pitch * 0.65, now + 0.07);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playHydraulic(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.linearRampToValueAtTime(110, now + 0.16);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playCashChime(): void {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const freqs = [660, 880, 1175];
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.075, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  public updateWeather(type: DisasterType, intensity: number): void {
    if (!this.initialized || !this.ctx || !this.weatherFilter || !this.weatherGain) return;
    const now = this.ctx.currentTime;
    if (this.muted || type === 'clear' || type === 'drought' || intensity <= 0.01) {
      this.weatherGain.gain.setTargetAtTime(0, now, 0.25);
      return;
    }
    const clamped = Math.min(1, Math.max(0, intensity));
    if (type === 'storm') {
      this.weatherFilter.type = 'bandpass';
      this.weatherFilter.frequency.setTargetAtTime(1150, now, 0.25);
      this.weatherFilter.Q.setTargetAtTime(0.45, now, 0.25);
      this.weatherGain.gain.setTargetAtTime(0.085 * clamped, now, 0.25);
    } else if (type === 'hail') {
      this.weatherFilter.type = 'highpass';
      this.weatherFilter.frequency.setTargetAtTime(1600, now, 0.25);
      this.weatherFilter.Q.setTargetAtTime(0.8, now, 0.25);
      this.weatherGain.gain.setTargetAtTime(0.075 * clamped, now, 0.25);
    } else if (type === 'sandstorm') {
      this.weatherFilter.type = 'lowpass';
      this.weatherFilter.frequency.setTargetAtTime(420, now, 0.25);
      this.weatherFilter.Q.setTargetAtTime(1.4, now, 0.25);
      this.weatherGain.gain.setTargetAtTime(0.095 * clamped, now, 0.25);
    } else {
      // wind
      this.weatherFilter.type = 'bandpass';
      this.weatherFilter.frequency.setTargetAtTime(340, now, 0.3);
      this.weatherFilter.Q.setTargetAtTime(1.8, now, 0.3);
      this.weatherGain.gain.setTargetAtTime(0.07 * clamped, now, 0.3);
    }
  }

  public playThunder(): void {
    if (this.muted || !this.ctx || !this.weatherBuffer) return;
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.weatherBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(140, now);
      filter.frequency.exponentialRampToValueAtTime(48, now + 1.9);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.28, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 2.2);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      src.start(now);
      src.stop(now + 2.25);
    } catch {
      // ignore
    }
  }

  public playPotholeThump(): void {
    if (this.muted || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(98, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.13);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.16);
    } catch {
      // ignore
    }
  }

  public dispose(): void {
    try {
      this.engineOsc?.stop();
      this.engineSubOsc?.stop();
      this.weatherSource?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.weatherSource = null;
    this.weatherBuffer = null;
    this.initialized = false;
  }
}
