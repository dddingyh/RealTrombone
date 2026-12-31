// 全部声音都是现场合成的：伴奏乐器、鼓、长号、音效。没有任何采样文件。
import { midiToFreq } from './theory.js';
import { Band } from './songs.js';

const noiseCache = new WeakMap();
function noise(ctx) {
  if (!noiseCache.has(ctx)) {
    const b = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    noiseCache.set(ctx, b);
  }
  return noiseCache.get(ctx);
}
const osc = (ctx, type, f, t0, t1, out, det = 0) => {
  const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det;
  o.connect(out); o.start(t0); o.stop(t1); return o;
};
const filt = (ctx, type, f, Q, out) => {
  const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = Q; n.connect(out); return n;
};
const amp = (ctx, out) => { const g = ctx.createGain(); g.gain.value = 0; g.connect(out); return g; };
/** 起音-保持-释放 包络，返回音源该停的时刻 */
function env(g, t, dur, peak, a, r, sus = 0.8) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  const e = Math.max(t + dur, t + a + 0.01);
  g.gain.linearRampToValueAtTime(peak * sus, e);
  g.gain.linearRampToValueAtTime(0, e + r);
  return e + r + 0.02;
}
function pluck(g, t, peak, decay) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0008, t + decay);
  g.gain.linearRampToValueAtTime(0, t + decay + 0.02);
  return t + decay + 0.03;
}
function burst(ctx, out, t, type, f, Q, peak, decay) {
  const g = amp(ctx, out), s = ctx.createBufferSource();
  s.buffer = noise(ctx); s.connect(filt(ctx, type, f, Q, g));
  s.start(t, Math.random()); s.stop(pluck(g, t, peak, decay));
}

const INST = {
  tuba(c, o, t, d, f, v) {
    const g = amp(c, o), e = env(g, t, d, v * 0.5, 0.02, 0.07, 0.6), l = filt(c, 'lowpass', f * 5, 1.2, g);
    l.frequency.setValueAtTime(f * 8, t); l.frequency.exponentialRampToValueAtTime(f * 3.5, t + 0.16);
    osc(c, 'sawtooth', f, t, e, l); osc(c, 'triangle', f, t, e, g);
  },
  bass(c, o, t, d, f, v) {
    const g = amp(c, o), e = pluck(g, t, v * 0.75, Math.max(0.25, d * 1.1)), l = filt(c, 'lowpass', 900, 2, g);
    l.frequency.setValueAtTime(1500, t); l.frequency.exponentialRampToValueAtTime(260, t + 0.22);
    osc(c, 'sawtooth', f, t, e, l); osc(c, 'triangle', f, t, e, g);
  },
  banjo(c, o, t, d, f, v) {
    const g = amp(c, o), e = pluck(g, t, v * 0.26, 0.24), b = filt(c, 'peaking', 1900, 1, g); b.gain.value = 9;
    const h = filt(c, 'highpass', 300, 0.5, b);
    osc(c, 'sawtooth', f, t, e, h, -5); osc(c, 'square', f, t, e, h, 6);
  },
  piano(c, o, t, d, f, v) {
    const g = amp(c, o), e = pluck(g, t, v * 0.36, 0.35 + d * 1.1), l = filt(c, 'lowpass', 3000, 0.6, g);
    l.frequency.setValueAtTime(2200 + v * 3500, t); l.frequency.exponentialRampToValueAtTime(700, t + 0.5);
    osc(c, 'triangle', f, t, e, l, -3); osc(c, 'sawtooth', f, t, e, l, 3);
  },
  accordion(c, o, t, d, f, v) {
    const g = amp(c, o), e = env(g, t, d, v * 0.16, 0.02, 0.05, 0.9), l = filt(c, 'lowpass', 2600, 0.7, g);
    osc(c, 'sawtooth', f, t, e, l, -9); osc(c, 'square', f, t, e, l, 9);
  },
  strings(c, o, t, d, f, v) {
    const g = amp(c, o), a = Math.min(0.14, d * 0.3), e = env(g, t, d, v * 0.15, a, 0.16, 0.9), l = filt(c, 'lowpass', 2300, 0.5, g);
    osc(c, 'sawtooth', f, t, e, l, -8); osc(c, 'sawtooth', f, t, e, l, 7);
  },
  pizz(c, o, t, d, f, v) {
    const g = amp(c, o), e = pluck(g, t, v * 0.55, 0.22 + 25 / f), l = filt(c, 'lowpass', f * 6, 1, g);
    l.frequency.setValueAtTime(f * 9, t); l.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.12);
    osc(c, 'sawtooth', f, t, e, l); osc(c, 'triangle', f, t, e, g);
  },
  brass(c, o, t, d, f, v) {
    const g = amp(c, o), e = env(g, t, d * 0.88, v * 0.24, 0.025, 0.06, 0.75), l = filt(c, 'lowpass', f * 3, 1.5, g);
    l.frequency.setValueAtTime(f * 1.5, t); l.frequency.linearRampToValueAtTime(Math.min(9000, f * 7), t + 0.05);
    l.frequency.linearRampToValueAtTime(f * 4, t + 0.05 + d * 0.8);
    osc(c, 'sawtooth', f, t, e, l, -4); osc(c, 'sawtooth', f, t, e, l, 5);
  },
  clarinet(c, o, t, d, f, v) {
    const g = amp(c, o), e = env(g, t, d * 0.95, v * 0.2, 0.02, 0.04, 0.85), l = filt(c, 'lowpass', f * 4.5, 0.6, g);
    osc(c, 'square', f, t, e, l);
  },
  flute(c, o, t, d, f, v) {
    const g = amp(c, o), e = env(g, t, d * 0.95, v * 0.32, 0.04, 0.08, 0.85);
    osc(c, 'sine', f, t, e, g); osc(c, 'triangle', f * 2, t, e, filt(c, 'lowpass', f * 2, 0.5, g));
    burst(c, o, t, 'bandpass', f * 2, 2, v * 0.05, 0.09);
  },
  glock(c, o, t, d, f, v) {
    for (const [r, k, dec] of [[1, 0.3, 1.1], [2.76, 0.12, 0.4], [5.4, 0.05, 0.15]]) { const g = amp(c, o); osc(c, 'sine', f * r, t, pluck(g, t, v * k, dec), g); }
  },
  timp(c, o, t, d, f, v) {
    const g = amp(c, o), e = pluck(g, t, v * 0.8, 0.5), s = osc(c, 'sine', f * 1.15, t, e, g);
    s.frequency.exponentialRampToValueAtTime(f, t + 0.05); osc(c, 'triangle', f * 1.5, t, e, filt(c, 'lowpass', 400, 0.5, g));
    burst(c, o, t, 'lowpass', 500, 0.5, v * 0.3, 0.05);
  },
};
const DRUM = {
  kick(c, o, t, v) {
    const g = amp(c, o), s = osc(c, 'sine', 150, t, pluck(g, t, v * 0.95, 0.24), g);
    s.frequency.setValueAtTime(170, t); s.frequency.exponentialRampToValueAtTime(48, t + 0.09);
    burst(c, o, t, 'lowpass', 1800, 0.5, v * 0.25, 0.02);
  },
  snare(c, o, t, v) {
    burst(c, o, t, 'highpass', 1500, 0.6, v * 0.38, 0.14);
    const g = amp(c, o); osc(c, 'triangle', 205, t, pluck(g, t, v * 0.32, 0.09), g);
  },
  hat: (c, o, t, v) => burst(c, o, t, 'highpass', 7500, 0.8, v * 0.2, 0.05),
  ride(c, o, t, v) { burst(c, o, t, 'bandpass', 8200, 1.4, v * 0.2, 0.22); const g = amp(c, o); osc(c, 'square', 3170, t, pluck(g, t, v * 0.012, 0.18), g); },
  crash: (c, o, t, v) => { burst(c, o, t, 'highpass', 4200, 0.4, v * 0.32, 1.3); burst(c, o, t, 'bandpass', 2600, 0.8, v * 0.12, 0.6); },
  brush: (c, o, t, v) => burst(c, o, t, 'bandpass', 3800, 0.5, v * 0.22, 0.17),
  tamb: (c, o, t, v) => burst(c, o, t, 'bandpass', 9000, 2.5, v * 0.26, 0.1),
  wood(c, o, t, v) { const g = amp(c, o); osc(c, 'sine', 950, t, pluck(g, t, v * 0.4, 0.07), g); osc(c, 'triangle', 1480, t, t + 0.05, g); },
  clap: (c, o, t, v) => [0, 0.011, 0.024].forEach((d, i) => burst(c, o, t + d, 'bandpass', 1500, 1.2, v * 0.4, i === 2 ? 0.13 : 0.015)),
  timp0: (c, o, t, v) => INST.timp(c, o, t, 0.4, midiToFreq(47), v * 0.6),
};

/** 小音乐厅混响（合成的指数衰减噪声） */
function room(ctx, out, wet) {
  const len = ctx.sampleRate * 1.3 | 0, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch); let lp = 0;
    for (let i = 0; i < len; i++) { lp += ((Math.random() * 2 - 1) - lp) * 0.45; d[i] = lp * (1 - i / len) ** 3.2; }
  }
  const c = ctx.createConvolver(); c.buffer = b;
  const g = ctx.createGain(); g.gain.value = wet; c.connect(g).connect(out); return c;
}

/**
 * 把一首歌的伴奏离线渲染成 AudioBuffer。
 * 离线上下文每个节点都会全程参与计算，整首歌一次挂上去会慢到不可用；
 * 所以按 2 秒切片分别渲染、叠加，最后统一过一遍混响和压缩。
 */
export async function renderBand(song, chart, sampleRate, onProgress) {
  const band = new Band(song.meter); song.band(band);
  const SLICE = 2, TAIL = 1.7, total = Math.ceil((chart.end + 1.8) * sampleRate);
  const slices = [];
  for (const e of band.ev) {
    const t = chart.clock(e.beat), d = e.midi === undefined ? 0 : chart.clock(e.beat + e.dur) - t, k = Math.floor(t / SLICE);
    (slices[k] ??= { ev: [], end: 0 }).ev.push([e, t - k * SLICE, d]);
    slices[k].end = Math.max(slices[k].end, t - k * SLICE + d + TAIL);
  }
  const dry = new AudioBuffer({ numberOfChannels: 2, length: total, sampleRate });
  const mix = [dry.getChannelData(0), dry.getChannelData(1)];
  let next = 0, done = 0;
  const worker = async () => {
    while (next < slices.length) {
      const k = next++, s = slices[k]; if (!s) continue;
      const ctx = new OfflineAudioContext(2, Math.ceil(s.end * sampleRate), sampleRate), pans = new Map();
      const at = (p) => {
        if (!pans.has(p)) { const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(ctx.destination); pans.set(p, n); }
        return pans.get(p);
      };
      for (const [e, t, d] of s.ev) e.midi === undefined ? DRUM[e.inst](ctx, at(e.pan), t, e.vel) : INST[e.inst](ctx, at(e.pan), t, d, midiToFreq(e.midi), e.vel);
      const out = await ctx.startRendering(), off = Math.round(k * SLICE * sampleRate);
      for (const ch of [0, 1]) { const a = out.getChannelData(ch), m = mix[ch], n = Math.min(a.length, total - off); for (let i = 0; i < n; i++) m[off + i] += a[i]; }
      onProgress?.(++done / slices.length);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  const ctx = new OfflineAudioContext(2, total, sampleRate), comp = ctx.createDynamicsCompressor(), bus = ctx.createGain(), src = ctx.createBufferSource();
  comp.threshold.value = -16; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.16; comp.connect(ctx.destination);
  bus.gain.value = 0.62; bus.connect(comp); bus.connect(room(ctx, comp, 0.35));
  src.buffer = dry; src.connect(bus); src.start();
  return ctx.startRendering();
}

/** 实时长号：常驻振荡器 + 随力度变亮的滤波器，音高完全连续 */
export class Trombone {
  constructor(ctx, out) {
    this.ctx = ctx;
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    this.out = g(0, out);
    const hp = filt(ctx, 'highpass', 70, 0.5, this.out);
    const f2 = filt(ctx, 'peaking', 1250, 1.1, hp); f2.gain.value = 4;
    const f1 = filt(ctx, 'peaking', 560, 1.2, f2); f1.gain.value = 6;
    this.lp2 = filt(ctx, 'lowpass', 600, 0.6, f1);
    this.lp1 = filt(ctx, 'lowpass', 600, 1.1, this.lp2);
    // 铜管的基频偏弱，2~5 次谐波最强
    const amps = [0, 0.62, 1, 0.92, 0.8, 0.62, 0.5, 0.38, 0.3, 0.23, 0.18, 0.14, 0.11, 0.085, 0.065, 0.05, 0.04, 0.03, 0.022, 0.016];
    const wave = ctx.createPeriodicWave(new Float32Array(amps.length), Float32Array.from(amps));
    const pre = g(0.6, this.lp1);
    this.oscs = [-3, 4].map((d) => { const o = ctx.createOscillator(); o.setPeriodicWave(wave); o.detune.value = d; o.connect(pre); o.start(); return o; });
    this.breath = g(0, filt(ctx, 'bandpass', 1700, 0.8, this.out));
    const n = ctx.createBufferSource(); n.buffer = noise(ctx); n.loop = true; n.connect(this.breath); n.start();
    const lfo = ctx.createOscillator(); lfo.frequency.value = 5.3; lfo.start();
    this.vib = ctx.createGain(); this.vib.gain.value = 0; lfo.connect(this.vib);
    this.scoop = ctx.createConstantSource(); this.scoop.offset.value = 0; this.scoop.start();
    this.oscs.forEach((o) => { this.vib.connect(o.detune); this.scoop.connect(o.detune); });
    this.on = false; this.pitch(58, 0);
  }
  pitch(midi, tau = 0.014) {
    const t = this.ctx.currentTime, f = midiToFreq(midi);
    this.f = f;
    this.oscs.forEach((o) => tau ? o.frequency.setTargetAtTime(f, t, tau) : o.frequency.setValueAtTime(f, t));
    if (this.on && t > this.t0 + 0.12) for (const l of [this.lp1, this.lp2]) l.frequency.setTargetAtTime(this.#bright(6.5), t, 0.04);
  }
  #bright(k) { return Math.min(7000, this.f * k + 500); }
  attack(vel = 1) {
    const t = this.ctx.currentTime, G = this.out.gain;
    const re = this.on;
    this.on = true; this.t0 = t;
    G.cancelScheduledValues(t);
    if (re) G.setTargetAtTime(0.03, t, 0.006); // 再次吐音：先断一下
    const s = t + (re ? 0.02 : 0);
    G.setTargetAtTime(0.5 * vel, s, 0.011); G.setTargetAtTime(0.4 * vel, s + 0.09, 0.08);
    for (const l of [this.lp1, this.lp2]) {
      l.frequency.cancelScheduledValues(t); l.frequency.setValueAtTime(this.#bright(1.6), s);
      l.frequency.setTargetAtTime(this.#bright(10), s, 0.016); l.frequency.setTargetAtTime(this.#bright(6.5), s + 0.07, 0.07);
    }
    const S = this.scoop.offset; S.cancelScheduledValues(t); S.setValueAtTime(-70, s); S.setTargetAtTime(0, s, 0.022);
    const V = this.vib.gain; V.cancelScheduledValues(t); V.setValueAtTime(0, s); V.setTargetAtTime(14, s + 0.4, 0.3);
    const B = this.breath.gain; B.cancelScheduledValues(t); B.setValueAtTime(0.16, s); B.setTargetAtTime(0.012, s + 0.02, 0.03);
  }
  release() {
    if (!this.on) return;
    this.on = false;
    const t = this.ctx.currentTime;
    this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(0, t, 0.028);
    this.breath.gain.cancelScheduledValues(t); this.breath.gain.setTargetAtTime(0, t, 0.03);
    for (const l of [this.lp1, this.lp2]) { l.frequency.cancelScheduledValues(t); l.frequency.setTargetAtTime(this.#bright(1.5), t, 0.03); }
  }
}

export class Audio {
  constructor() {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { /* 旧系统 */ }
    const ctx = this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -7; lim.ratio.value = 12; lim.attack.value = 0.002; lim.release.value = 0.12;
    lim.connect(ctx.destination);
    const bus = (v) => { const g = ctx.createGain(); g.gain.value = v; g.connect(lim); return g; };
    this.music = bus(0.75); this.fx = bus(0.7); this.lead = bus(0.85);
    this.lead.connect(room(ctx, lim, 0.16));
    this.horn = new Trombone(ctx, this.lead);
    this.cache = new Map();
  }
  get latency() { return Math.min(0.35, this.ctx.outputLatency || this.ctx.baseLatency || 0); }
  async band(song, chart, onProgress) {
    if (!this.cache.has(song.id)) {
      this.cache.clear(); // 只留一首，手机内存有限
      this.cache.set(song.id, await renderBand(song, chart, this.ctx.sampleRate, onProgress));
    }
    return this.cache.get(song.id);
  }
  play(buffer, when) {
    this.stop();
    const s = this.src = this.ctx.createBufferSource(); s.buffer = buffer; s.connect(this.music); s.start(when); return s;
  }
  stop() { if (this.src) { try { this.src.stop(); } catch { /* 未启动 */ } this.src = null; } }
  setVolumes({ music = 0.75, lead = 0.85 }) { this.music.gain.value = music; this.lead.gain.value = lead; }

  // ── 音效 ──
  tick(high) { const t = this.ctx.currentTime; DRUM.wood(this.ctx, this.fx, t, high ? 1 : 0.65); }
  ui() { const c = this.ctx, t = c.currentTime; INST.glock(c, this.fx, t, 0.1, 988, 0.5); INST.pizz(c, this.fx, t, 0.1, 494, 0.4); }
  pop(combo) { const f = midiToFreq(77 + [0, 2, 4, 7, 9][combo % 5] + (combo >= 10 ? 12 : 0)); INST.glock(this.ctx, this.fx, this.ctx.currentTime, 0.1, f, 0.16); }
  gasp() {
    const c = this.ctx, t = c.currentTime, g = amp(c, this.fx), s = c.createBufferSource(), b = filt(c, 'bandpass', 900, 2.2, g);
    s.buffer = noise(c); s.loop = true; s.connect(b);
    b.frequency.setValueAtTime(700, t); b.frequency.exponentialRampToValueAtTime(2600, t + 0.45);
    g.gain.linearRampToValueAtTime(0.7, t + 0.3); g.gain.linearRampToValueAtTime(0, t + 0.5);
    s.start(t); s.stop(t + 0.55);
  }
  /** 掌声：上百个随机小拍手，happy 时加欢呼 */
  crowd(level) {
    const c = this.ctx, t = c.currentTime, n = 20 + level * 130 | 0, len = 1 + level * 2.2;
    for (let i = 0; i < n; i++) {
      const x = Math.random() ** 1.3;
      burst(c, this.fx, t + x * len, 'bandpass', 900 + Math.random() * 1500, 1.2, 0.16 * (1 - x * 0.6), 0.03);
    }
    if (level > 0.6) for (let i = 0; i < 7; i++) {
      const g = amp(c, this.fx), f = 280 + Math.random() * 320, s = t + Math.random() * 0.4, e = env(g, s, 0.7, 0.05, 0.12, 0.6, 0.7);
      const v = filt(c, 'bandpass', 1000, 1.5, g), o = osc(c, 'sawtooth', f, s, e, v);
      o.frequency.linearRampToValueAtTime(f * 1.5, s + 0.35); o.frequency.linearRampToValueAtTime(f * 1.1, e);
    }
  }
  /** 用长号自己吹一小段：[[延迟秒, 起始音, 结束音, 时长], ...] */
  riff(list) {
    this.cancelRiff();
    this.timers = list.flatMap(([at, p0, p1, d]) => [
      setTimeout(() => {
        this.horn.pitch(p0, 0); this.horn.attack(0.8);
        if (p1 !== p0) for (let k = 1; k <= 12; k++) this.timers.push(setTimeout(() => this.horn.pitch(p0 + ((p1 - p0) * k) / 12, 0.02), (d * 1000 * k) / 13));
      }, at * 1000),
      setTimeout(() => this.horn.release(), (at + d) * 1000),
    ]);
  }
  cancelRiff() { (this.timers || []).forEach(clearTimeout); this.timers = []; this.horn.release(); }
  sad() { this.riff([[0, 58, 58, 0.32], [0.4, 57, 57, 0.32], [0.8, 56, 56, 0.32], [1.2, 55, 53, 1.3]]); }
  fanfare() { this.riff([[0, 53, 53, 0.13], [0.17, 58, 58, 0.13], [0.34, 62, 62, 0.13], [0.51, 65, 65, 0.3], [0.9, 62, 62, 0.13], [1.07, 53, 65, 0.9]]); }
}
