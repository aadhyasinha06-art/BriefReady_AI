/**
 * BRIEFREADY — GENESIS PROTOCOL
 * Optional procedural Web Audio soundscape engine.
 *
 * - Strictly OFF by default. Never autoplays.
 * - Zero external audio assets required; synthesized cleanly in real time.
 * - Safe no-op if Web Audio API is unavailable.
 */

class GenesisAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.droneFilter = null;
    this.enabled = false;
    this.oscillators = [];
  }

  _ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.0001;
    master.connect(ctx.destination);

    // Sub-bass cinematic ambience
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 180;
    filter.Q.value = 2.4;

    const droneGain = ctx.createGain();
    droneGain.gain.value = 0.0001;
    filter.connect(droneGain);
    droneGain.connect(master);

    const freqs = [55, 82.41, 110.2];
    const oscs = freqs.map((freq, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'sawtooth';
      osc.frequency.value = freq;
      osc.detune.value = (idx - 1) * 7;

      const g = ctx.createGain();
      g.gain.value = idx === 0 ? 0.34 : 0.06;
      osc.connect(g);
      g.connect(filter);
      osc.start();
      return osc;
    });

    this.ctx = ctx;
    this.master = master;
    this.droneGain = droneGain;
    this.droneFilter = filter;
    this.oscillators = oscs;
    return ctx;
  }

  async toggle(nextEnabled) {
    const target = typeof nextEnabled === 'boolean' ? nextEnabled : !this.enabled;
    this.enabled = target;

    if (!target) {
      if (this.ctx && this.master) {
        const now = this.ctx.currentTime;
        this.master.gain.cancelScheduledValues(now);
        this.master.gain.setTargetAtTime(0.0001, now, 0.14);
      }
      return false;
    }

    const ctx = this._ensureContext();
    if (!ctx) {
      this.enabled = false;
      return false;
    }

    if (ctx.state === 'suspended') {
      await ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(0.32, now, 0.25);
    this.droneGain.gain.setTargetAtTime(0.45, now, 0.5);
    return true;
  }

  playPhaseCue(phaseKey) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    if (phaseKey === 'firstContact') {
      this._sweepFilter(420, 1.1);
      this._playPulse(164.81, 0.35, 0.09, 'sine');
    } else if (phaseKey === 'awakening') {
      this._sweepFilter(760, 0.9);
      this._playImpact(120, 38, 0.85, 0.28);
    } else if (phaseKey === 'intelligence') {
      this._sweepFilter(1150, 0.7);
      this._playPulse(329.63, 0.5, 0.08, 'triangle');
      this._playPulse(493.88, 0.65, 0.05, 'sine', 0.12);
    } else if (phaseKey === 'genesis') {
      this._sweepFilter(1650, 0.8);
      this._playWhoosh(1.0);
    } else if (phaseKey === 'brandReveal') {
      this._sweepFilter(900, 1.4);
      this._playImpact(96, 32, 1.4, 0.36);
      // Shimmering open-fifth chord
      this._playPulse(220, 2.2, 0.09, 'sine', 0.06);
      this._playPulse(329.63, 2.4, 0.07, 'triangle', 0.12);
      this._playPulse(440, 2.5, 0.06, 'sine', 0.18);
      this._playPulse(659.25, 2.6, 0.04, 'sine', 0.24);
    } else if (phaseKey === 'transformation') {
      this._sweepFilter(2400, 0.65);
      this._playWhoosh(0.85);
      this.master.gain.setTargetAtTime(0.0001, now + 0.65, 0.22);
    }
  }

  _sweepFilter(targetFreq, duration) {
    if (!this.droneFilter || !this.ctx) return;
    const now = this.ctx.currentTime;
    this.droneFilter.frequency.cancelScheduledValues(now);
    this.droneFilter.frequency.setTargetAtTime(targetFreq, now, duration * 0.35);
  }

  _playPulse(freq, dur, vol, type = 'sine', delay = 0) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  _playImpact(startFreq, endFreq, dur, vol) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(startFreq, t);
    osc.frequency.exponentialRampToValueAtTime(endFreq, t + dur * 0.65);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.025);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  _playWhoosh(dur) {
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufferSize) * Math.PI);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 1.6;
    filter.frequency.setValueAtTime(220, t);
    filter.frequency.exponentialRampToValueAtTime(2600, t + dur * 0.6);
    filter.frequency.exponentialRampToValueAtTime(480, t + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.16, t + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.05);
  }

  dispose() {
    this.enabled = false;
    try {
      this.oscillators.forEach((o) => o.stop());
      this.oscillators = [];
      if (this.ctx) {
        this.ctx.close().catch(() => {});
        this.ctx = null;
      }
    } catch {
      // Safe cleanup
    }
  }
}

export const genesisAudio = new GenesisAudioEngine();
