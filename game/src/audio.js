// Gamelan-funk music and synthesized sound effects, all WebAudio.
// Metallophone plucks on a pelog-like scale ride a funk bass line and a
// kendang-style drum pattern; engine, drift, items and boosts are layered
// oscillators and filtered noise. No audio files, no network.

export class KartAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.musicTimer = null;
    this.step = 0;
    this.nextNoteTime = 0;
  }

  ensureStarted() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.9;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = 0.34;
    this.musicGain.connect(this.master);
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.8;
    this.sfxGain.connect(this.master);
    this.startEngine();
    this.startMusic();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.9;
  }

  startEngine() {
    const ctx = this.ctx;
    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    this.engineSub = ctx.createOscillator();
    this.engineSub.type = 'square';
    this.engineSub.frequency.value = 28;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 700;
    this.engineFilter = filter;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(filter);
    this.engineSub.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.sfxGain);
    this.engineOsc.start();
    this.engineSub.start();
    // Drift / wind noise, gain driven by the race each frame.
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 1400;
    band.Q.value = 0.8;
    this.driftGain = ctx.createGain();
    this.driftGain.gain.value = 0;
    noise.connect(band);
    band.connect(this.driftGain);
    this.driftGain.connect(this.sfxGain);
    noise.start();
  }

  updateEngine(speedRatio, drifting, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const rpm = 55 + speedRatio * 165;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.05);
    this.engineSub.frequency.setTargetAtTime(rpm / 2, t, 0.05);
    this.engineFilter.frequency.setTargetAtTime(500 + speedRatio * 1800, t, 0.08);
    this.engineGain.gain.setTargetAtTime(racing ? 0.045 + speedRatio * 0.05 : 0, t, 0.1);
    this.driftGain.gain.setTargetAtTime(drifting ? 0.12 : 0, t, 0.06);
  }

  pluck(freq, time, gain, decay = 0.5) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq;
    const overtone = ctx.createOscillator();
    overtone.type = 'sine';
    overtone.frequency.value = freq * 2.76; // bronze-bar shimmer
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + decay);
    const og = ctx.createGain();
    og.gain.value = 0.25;
    osc.connect(g);
    overtone.connect(og);
    og.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    overtone.start(time);
    osc.stop(time + decay + 0.05);
    overtone.stop(time + decay + 0.05);
  }

  bassNote(freq, time) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.24);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.3);
  }

  drum(time, deep) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(deep ? 150 : 320, time);
    osc.frequency.exponentialRampToValueAtTime(deep ? 55 : 140, time + 0.12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(deep ? 0.7 : 0.3, time);
    g.gain.exponentialRampToValueAtTime(0.0001, time + 0.16);
    osc.connect(g);
    g.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + 0.2);
  }

  startMusic() {
    // Pelog-flavoured scale over a two-bar funk loop, 132 BPM sixteenths.
    const scale = [293.66, 311.13, 370.0, 415.3, 466.16, 587.33, 622.25, 739.99];
    const melody = [4, -1, 5, 4, 2, -1, 4, -1, 5, -1, 7, 5, 4, 2, 1, -1,
                    4, -1, 5, 4, 2, -1, 1, 2, 4, -1, 2, 1, 0, -1, 1, -1];
    const bassLine = [73.42, -1, 73.42, 87.31, -1, 73.42, -1, 98.0,
                      73.42, -1, 73.42, 87.31, 110.0, -1, 98.0, 87.31];
    const stepDur = 60 / 132 / 4;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicTimer = setInterval(() => {
      if (!this.ctx) return;
      while (this.nextNoteTime < this.ctx.currentTime + 0.25) {
        const s = this.step % 32;
        const t = this.nextNoteTime;
        if (melody[s] >= 0) this.pluck(scale[melody[s]], t, 0.32, 0.55);
        if (s % 2 === 0 && bassLine[s / 2] > 0) this.bassNote(bassLine[s / 2], t);
        if (s % 8 === 0 || s % 8 === 3 || s % 8 === 6) this.drum(t, s % 8 === 0);
        if (s % 4 === 2) this.pluck(scale[7] * 2, t, 0.06, 0.18); // kethuk tick
        this.step++;
        this.nextNoteTime += stepDur;
      }
    }, 90);
  }

  blip(freqFrom, freqTo, dur, type = 'square', gain = 0.16) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  noiseBurst(dur, freq, gain = 0.2) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  countBeep(final) { this.blip(final ? 880 : 440, final ? 880 : 440, final ? 0.45 : 0.18, 'square', 0.18); }
  itemPickup() { [660, 880, 1320].forEach((f, i) => setTimeout(() => this.blip(f, f, 0.12, 'triangle', 0.18), i * 70)); }
  boost() { this.noiseBurst(0.5, 900, 0.22); this.blip(300, 1200, 0.45, 'sawtooth', 0.08); }
  rocketLaunch() { this.noiseBurst(0.7, 600, 0.25); this.blip(200, 900, 0.6, 'sawtooth', 0.1); }
  hit() { this.noiseBurst(0.3, 300, 0.3); this.blip(220, 60, 0.35, 'square', 0.2); }
  bump() { this.noiseBurst(0.12, 500, 0.18); }
  splash() { this.noiseBurst(0.45, 1100, 0.2); }
  shieldUp() { this.blip(520, 1040, 0.3, 'sine', 0.18); }
  slipstream() { this.noiseBurst(0.6, 1800, 0.14); }
  finishFanfare() {
    [587.33, 739.99, 880, 1174.66].forEach((f, i) =>
      setTimeout(() => this.pluck(f, this.ctx.currentTime, 0.4, 0.9), i * 160));
  }
}
