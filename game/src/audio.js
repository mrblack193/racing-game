// Synthesised sound: a two-oscillator engine that follows speed and
// throttle, filtered-noise tyre skid, countdown beeps and finish
// chimes. Everything is generated — the game ships no audio files.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineSub = null;
    this.engineGain = null;
    this.skidGain = null;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    const ctx = this.ctx;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'square';
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 900;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(engineFilter);
    this.engineSub.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(ctx.destination);
    this.engineOsc.start();
    this.engineSub.start();

    const noiseLength = ctx.sampleRate * 1.2;
    const noiseBuffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
    const skidSource = ctx.createBufferSource();
    skidSource.buffer = noiseBuffer;
    skidSource.loop = true;
    const skidFilter = ctx.createBiquadFilter();
    skidFilter.type = 'bandpass';
    skidFilter.frequency.value = 1400;
    skidFilter.Q.value = 1.4;
    this.skidGain = ctx.createGain();
    this.skidGain.gain.value = 0;
    skidSource.connect(skidFilter);
    skidFilter.connect(this.skidGain);
    this.skidGain.connect(ctx.destination);
    skidSource.start();
    this.noiseBuffer = noiseBuffer;
  }

  updateEngine(speedRatio, throttle, drifting, running) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 55 + speedRatio * 190 + throttle * 22;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(rpm * 0.5 + 3, t, 0.05);
    const gain = this.muted || !running ? 0 : 0.028 + throttle * 0.02;
    this.engineGain.gain.setTargetAtTime(gain, t, 0.08);
    const skid = this.muted || !running ? 0 : (drifting ? 0.05 : 0);
    this.skidGain.gain.setTargetAtTime(skid, t, 0.05);
  }

  beep(freq, seconds, gainValue = 0.08) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(gainValue, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  // Nitro: a rising whoosh as the boost bites, a chirp on pad pickup.
  boostWhoosh() {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.1;
    filter.frequency.setValueAtTime(500, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(2600, ctx.currentTime + 0.35);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.09, ctx.currentTime + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.45);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    source.stop(ctx.currentTime + 0.5);
  }

  padChime() { this.beep(1180, 0.12, 0.07); }

  countdownBeep() { this.beep(440, 0.16); }
  goBeep() { this.beep(880, 0.4, 0.11); }
  lapChime() { this.beep(660, 0.14); setTimeout(() => this.beep(990, 0.2), 90); }

  finishJingle() {
    [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.beep(f, 0.32, 0.09), i * 130));
  }

  scrape() {
    if (!this.ctx || this.muted || !this.noiseBuffer) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 2400;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.18);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start();
    source.stop(ctx.currentTime + 0.2);
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }
}
