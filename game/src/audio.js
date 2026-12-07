// Procedural Web Audio: referee whistle, pass and power-shot kicks, post ring,
// net swish, crowd bed and goal roar. No sample files.

export class Audio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.master = null;
    this.crowdGain = null;
  }

  // Must run from a user gesture.
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.7;
    const comp = ctx.createDynamicsCompressor();
    this.master.connect(comp).connect(ctx.destination);
    this.noise = this.makeNoise(2);
    this.startCrowd();
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.7, this.ctx.currentTime, 0.05);
    return this.muted;
  }

  makeNoise(seconds) {
    const ctx = this.ctx;
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let s = 12345;
    for (let i = 0; i < d.length; i++) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      d[i] = (s / 0x7fffffff) * 2 - 1;
    }
    return buf;
  }

  env(gainNode, t, attack, peak, decay) {
    const g = gainNode.gain;
    g.setValueAtTime(0.0001, t);
    g.exponentialRampToValueAtTime(peak, t + attack);
    g.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  }

  noiseBurst({ type = 'bandpass', freq = 1000, q = 1, peak = 0.3, attack = 0.005, decay = 0.2, delay = 0, sweep = null }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(freq, t);
    if (sweep) f.frequency.exponentialRampToValueAtTime(sweep, t + attack + decay);
    f.Q.value = q;
    const g = ctx.createGain();
    this.env(g, t, attack, peak, decay);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random() * 1.5);
    src.stop(t + attack + decay + 0.05);
  }

  tone({ type = 'sine', freq = 440, to = null, peak = 0.2, attack = 0.005, decay = 0.2, delay = 0 }) {
    const ctx = this.ctx;
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (to) o.frequency.exponentialRampToValueAtTime(to, t + attack + decay);
    const g = ctx.createGain();
    this.env(g, t, attack, peak, decay);
    o.connect(g).connect(this.master);
    o.start(t);
    o.stop(t + attack + decay + 0.05);
  }

  whistle(blasts = 1, long = false) {
    const ctx = this.ctx;
    for (let i = 0; i < blasts; i++) {
      const dur = long && i === blasts - 1 ? 0.9 : 0.28;
      const t = ctx.currentTime + i * 0.42;
      const o = ctx.createOscillator();
      o.frequency.value = 2900;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 38;
      const lg = ctx.createGain();
      lg.gain.value = 140;
      lfo.connect(lg).connect(o.frequency);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.16, t + 0.02);
      g.gain.setValueAtTime(0.16, t + dur - 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(this.master);
      o.start(t); lfo.start(t);
      o.stop(t + dur + 0.02); lfo.stop(t + dur + 0.02);
    }
  }

  kick(power) {
    this.tone({ type: 'sine', freq: 150 + power * 60, to: 45, peak: 0.35 + power * 0.4, decay: 0.12 + power * 0.1 });
    this.noiseBurst({ type: 'lowpass', freq: 900 + power * 1800, peak: 0.25 + power * 0.3, decay: 0.05 + power * 0.06 });
    if (power > 0.6) this.noiseBurst({ type: 'bandpass', freq: 600, sweep: 2400, q: 2, peak: 0.12, attack: 0.02, decay: 0.35, delay: 0.03 });
  }

  post(power) {
    for (const [f, a] of [[1180, 0.22], [2650, 0.12], [3870, 0.08], [5300, 0.05]]) {
      this.tone({ type: 'sine', freq: f, peak: a * Math.min(1.5, power / 8), decay: 0.9 });
    }
    this.tone({ type: 'triangle', freq: 220, to: 120, peak: 0.25, decay: 0.15 });
  }

  net(power) {
    this.noiseBurst({ type: 'highpass', freq: 1800, peak: Math.min(0.35, 0.05 + power * 0.02), attack: 0.01, decay: 0.45, sweep: 5000 });
  }

  cheer(big = true) {
    const peak = big ? 0.5 : 0.18;
    this.noiseBurst({ type: 'bandpass', freq: 700, q: 0.6, peak, attack: 0.25, decay: big ? 3.6 : 1.4, sweep: 1100 });
    this.noiseBurst({ type: 'bandpass', freq: 1500, q: 1.2, peak: peak * 0.6, attack: 0.3, decay: big ? 3 : 1.1, delay: 0.1 });
    if (big) {
      for (let i = 0; i < 6; i++) this.noiseBurst({ type: 'bandpass', freq: 400 + i * 90, q: 3, peak: 0.12, attack: 0.08, decay: 0.35, delay: 0.5 + i * 0.45 });
    }
  }

  // Rising bell arpeggio for sweet-spot strikes, pass chains and ON FIRE.
  chime(freqs, peak) {
    freqs.forEach((f, i) => this.tone({ type: 'triangle', freq: f, peak, attack: 0.005, decay: 0.35, delay: i * 0.06 }));
  }

  groan() {
    this.noiseBurst({ type: 'bandpass', freq: 520, q: 1, peak: 0.25, attack: 0.15, decay: 1.2, sweep: 260 });
  }

  startCrowd() {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 520;
    f.Q.value = 0.5;
    this.crowdGain = ctx.createGain();
    this.crowdGain.gain.value = 0.05;
    src.connect(f).connect(this.crowdGain).connect(this.master);
    src.start();
  }

  setExcitement(x) {
    if (this.crowdGain) this.crowdGain.gain.setTargetAtTime(0.04 + x * 0.12, this.ctx.currentTime, 0.3);
  }

  // Maps match events to sounds.
  play(ev) {
    if (!this.ctx || this.muted) return;
    switch (ev.type) {
      case 'whistle': this.whistle(ev.kind === 'full' ? 3 : ev.kind === 'half' ? 2 : 1, ev.kind !== 'start'); break;
      case 'pass': case 'through': this.kick(ev.lofted ? 0.35 : 0.18); break;
      case 'shot':
        this.kick(0.5 + ev.power * 0.5);
        if (ev.sweet) this.chime([880, 1320, 1760], 0.07);
        break;
      case 'chain': this.chime([660 + ev.n * 60, 990 + ev.n * 60], 0.05); break;
      case 'recovery': this.tone({ type: 'square', freq: 330, to: 660, peak: 0.05, decay: 0.1 }); break;
      case 'fire': this.chime([523, 659, 784, 1047], 0.06); this.cheer(false); break;
      case 'clutch': this.whistle(1); this.tone({ type: 'sawtooth', freq: 110, to: 220, peak: 0.06, attack: 0.3, decay: 0.8 }); break;
      case 'post': this.post(ev.power); this.groan(); break;
      case 'net': this.net(ev.power); break;
      case 'goal': this.cheer(true); break;
      case 'save': this.cheer(false); this.kick(0.2); break;
      case 'tackle': this.kick(0.12); break;
      case 'out': this.whistle(1); break;
      case 'press': this.tone({ type: 'square', freq: 660, to: 990, peak: 0.05, decay: 0.12 }); break;
      case 'tactic': this.tone({ type: 'triangle', freq: 520, to: 780, peak: 0.08, decay: 0.15 }); break;
      default: break;
    }
  }
}
