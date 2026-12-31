// 谱面层：2D canvas，盖在 3D 舞台上面。
import { degree, midiName } from './theory.js';
import { THEMES } from './stage.js';

const FONT = '"Tilt Display", "PingFang SC", "Noto Sans SC", "Microsoft YaHei", sans-serif';
const INK = '#10242c';
const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10];
const JCOL = { perfect: '#ffe14d', nice: '#8ff0c4', ok: '#ffffff', bad: '#ffb27a', miss: '#ff8a80' };

function poly(g, x, y, r, n, rot = 0) {
  g.beginPath();
  for (let i = 0; i < n; i++) g.lineTo(x + r * Math.cos(rot + (i * 2 * Math.PI) / n), y + r * Math.sin(rot + (i * 2 * Math.PI) / n));
  g.closePath();
}
/** 双色切面宝石 */
function gem(g, x, y, r, light, dark, n = 6) {
  g.fillStyle = INK; poly(g, x, y, r + 3, n); g.fill();
  g.fillStyle = dark; poly(g, x, y, r, n); g.fill();
  g.fillStyle = light; g.beginPath();
  g.moveTo(x - r, y);
  for (let i = 1; i < n / 2; i++) g.lineTo(x + r * Math.cos(Math.PI + (i * 2 * Math.PI) / n), y + r * Math.sin(Math.PI + (i * 2 * Math.PI) / n));
  g.lineTo(x + r, y); g.lineTo(x, y + r * 0.25); g.closePath(); g.fill();
}

export class View {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.reset(); }
  reset() { this.trail = []; this.pops = []; this.sparks = []; }
  resize(w, h) {
    const d = Math.min(2, devicePixelRatio || 1);
    this.c.width = w * d; this.c.height = h * d; this.g.setTransform(d, 0, 0, d, 0, 0);
    this.w = w; this.h = h; const wide = w > h;
    this.top = h * (wide ? 0.2 : 0.17); this.bot = h * (wide ? 0.78 : 0.62);
    this.cx = w * (wide ? 0.25 : 0.24); this.pps = (w - this.cx) / (wide ? 2.7 : 1.9);
    this.k = Math.min(1.25, Math.max(0.8, Math.min(w, h) / 420));
  }
  y(p) { return this.bot - ((p - this.lo) / (this.hi - this.lo)) * (this.bot - this.top); }
  /** 屏幕纵坐标 → 0..1 的音高位置（触摸/鼠标用） */
  norm(y) { return Math.min(1, Math.max(0, (this.bot - y) / (this.bot - this.top))); }

  judge(d) {
    this.pops.push({ text: d.judge.name + (d.combo >= 5 ? `  ×${d.combo}` : ''), col: JCOL[d.judge.key], big: d.judge.key === 'perfect', t: 0 });
    if (this.pops.length > 3) this.pops.shift();
  }

  draw(s, dt) {
    const { g, w, h, cx, pps, k } = this, { chart, song, now } = s;
    this.lo = s.lo; this.hi = s.hi;
    g.clearRect(0, 0, w, h);
    const [A, B] = THEMES[song.theme].note, X = (t) => cx + (t - now) * pps;
    // 谱线：调内各音，主音加粗
    const scale = song.minor ? MINOR : MAJOR;
    g.font = `${12 * k}px ${FONT}`; g.textAlign = 'left'; g.textBaseline = 'middle';
    for (let p = Math.ceil(this.lo); p <= this.hi; p++) {
      const d = (((p - song.tonic) % 12) + 12) % 12; if (!scale.includes(d)) continue;
      const y = this.y(p);
      g.fillStyle = d === 0 ? 'rgba(255,255,255,.55)' : 'rgba(255,255,255,.2)';
      g.fillRect(0, y - (d === 0 ? 1 : 0.5), w, d === 0 ? 2 : 1);
    }
    if (chart) {
      for (const b of chart.bars) { const x = X(b); if (x > -5 && x < w + 5) { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(x - 0.75, this.top - 8, 1.5, this.bot - this.top + 16); } }
      this.#countdown(s, X);
    }
    // 判定线
    g.fillStyle = 'rgba(16,36,44,.35)'; g.fillRect(cx - 2.5, this.top - 14, 5, this.bot - this.top + 28);
    g.fillStyle = 'rgba(255,255,255,.8)'; g.fillRect(cx - 1, this.top - 14, 2, this.bot - this.top + 28);
    if (chart) this.#notes(s, X, A, B);
    this.#trail(s, X, dt);
    this.#cursor(s, B);
    this.#pops(dt);
  }

  #notes(s, X, A, B) {
    const { g, w, k, cx } = this, th = 17 * k;
    g.lineJoin = 'bevel'; g.lineCap = 'butt';
    for (let i = s.chart.notes.length - 1; i >= 0; i--) {
      const n = s.chart.notes[i], x0 = X(n.t0), x1 = X(n.t1);
      if (x1 < -40 || x0 > w + 40) continue;
      const past = s.now > n.t1; g.globalAlpha = past ? 0.35 : 1;
      const path = (dy) => { g.beginPath(); n.pts.forEach(([t, p], j) => (j ? g.lineTo(X(t), this.y(p) + dy) : g.moveTo(X(t), this.y(p) + dy))); };
      const live = !past && s.now >= n.t0 && s.quality > 0.05;
      if (live) { path(0); g.strokeStyle = `rgba(255,255,255,${0.3 + 0.5 * s.quality})`; g.lineWidth = th + 16; g.stroke(); }
      path(0); g.strokeStyle = INK; g.lineWidth = th + 6; g.stroke();
      const gr = g.createLinearGradient(x0, 0, Math.max(x0 + 1, x1), 0); gr.addColorStop(0, A); gr.addColorStop(1, B);
      path(0); g.strokeStyle = gr; g.lineWidth = th; g.stroke();
      path(-th * 0.27); g.strokeStyle = 'rgba(255,255,255,.38)'; g.lineWidth = th * 0.42; g.stroke();
      const e = n.pts.at(-1); gem(g, X(e[0]), this.y(e[1]), th * 0.62, '#ffffff', B, 4);
      n.heads.forEach(([t, p], j) => {
        const r = th * (j ? 0.72 : 0.95), x = X(t), y = this.y(p);
        gem(g, x, y, r, j ? '#ffffff' : A, j ? A : B);
        if (s.labels !== 'none') {
          const t2 = s.labels === 'name' ? midiName(p) : degree(p, s.song.tonic + (s.song.minor ? 3 : 0)); // 小调按首调 la=6 记
          g.font = `${(j ? 11 : 14) * k}px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 4; g.lineJoin = 'round';
          g.strokeStyle = INK; g.strokeText(t2, x, y - r - 9 * k); g.fillStyle = '#fff'; g.fillText(t2, x, y - r - 9 * k); g.lineJoin = 'bevel';
        }
      });
      g.globalAlpha = 1;
    }
  }
  #countdown(s, X) {
    // 第一个音之前、或长休止之后，用 3-2-1 提示进入
    const n = s.chart.notes[s.noteIndex]; if (!n) return;
    const prev = s.chart.notes[s.noteIndex - 1]; const from = prev ? prev.t1 : -1;
    if (n.t0 - from < 2.6) return;
    const beats = []; for (let b = 1; b <= 3; b++) beats.push(s.chart.clock(Math.max(0, n.beat - b)));
    const c = beats.findIndex((t) => s.now >= t) ; if (c < 0 || s.now >= n.t0) return;
    const { g, k } = this, f = 1 - Math.min(1, (s.now - beats[c]) * 3);
    g.font = `${(64 + 26 * f) * k}px ${FONT}`; g.textAlign = 'center'; g.lineWidth = 10; g.lineJoin = 'round'; g.strokeStyle = INK; g.fillStyle = '#ffe14d';
    g.strokeText(c + 1, this.w / 2, this.top + (this.bot - this.top) * 0.45); g.fillText(c + 1, this.w / 2, this.top + (this.bot - this.top) * 0.45);
  }
  #trail(s, X) {
    const { g, k } = this, T = this.trail, clock = s.clock;
    if (s.blow) T.push({ t: clock, p: s.pitch, q: s.quality, b: s.attackId }); 
    while (T.length && T[0].t < clock - 1.6) T.shift();
    g.lineCap = 'round';
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i]; if (a.b !== b.b || b.t - a.t > 0.2) continue;
      const age = (clock - b.t) / 1.6;
      g.strokeStyle = b.q > 0.6 ? `rgba(255,225,77,${0.9 - age})` : `rgba(255,255,255,${Math.max(0, 0.7 - age)})`; g.lineWidth = 5 * k * (1 - age * 0.6);
      g.beginPath(); g.moveTo(this.cx + (a.t - clock) * this.pps, this.y(a.p)); g.lineTo(this.cx + (b.t - clock) * this.pps, this.y(b.p)); g.stroke();
    }
    g.lineCap = 'butt';
  }
  #cursor(s, B) {
    const { g, cx, k } = this, y = this.y(s.pitch), on = s.blow, r = (on ? 17 : 13) * k + (on ? Math.sin(s.clock * 40) : 0);
    if (s.quality > 0.5 && this.sparks.length < 40) this.sparks.push({ x: cx, y, vx: 60 + Math.random() * 180, vy: (Math.random() - 0.5) * 260, t: 0, r: 3 + Math.random() * 5 });
    this.sparks = this.sparks.filter((p) => (p.t += 1 / 60) < 0.5);
    for (const p of this.sparks) { g.fillStyle = `rgba(255,236,150,${1 - p.t * 2})`; poly(g, cx + p.vx * p.t, p.y + p.vy * p.t + 200 * p.t * p.t, p.r, 3, p.t * 9 + p.r); g.fill(); }
    // 箭头形光标，越界时提示
    g.fillStyle = INK; poly(g, cx, y, r + 5, 8, Math.PI / 8); g.fill();
    g.fillStyle = s.out ? '#8a979c' : '#fff8e7'; poly(g, cx, y, r + 1.5, 8, Math.PI / 8); g.fill();
    gem(g, cx, y, r * 0.55, on ? '#ffe14d' : '#c9d6da', on ? B : '#8fa3aa');
    if (s.edge) {
      g.font = `${13 * k}px ${FONT}`; g.textAlign = 'left'; g.fillStyle = '#fff'; g.strokeStyle = INK; g.lineWidth = 4; g.lineJoin = 'round';
      const t = s.edge > 0 ? '到顶了' : '到底了'; g.strokeText(t, cx + 28 * k, y); g.fillText(t, cx + 28 * k, y);
    }
  }
  #pops(dt) {
    const { g, k } = this; this.pops = this.pops.filter((p) => (p.t += dt) < 0.8);
    this.pops.forEach((p, i) => {
      const e = Math.min(1, p.t * 9), size = (p.big ? 30 : 25) * k * (0.6 + 0.4 * e + (e < 1 ? 0.25 * e : 0));
      g.globalAlpha = Math.min(1, (0.8 - p.t) * 4) * (i === this.pops.length - 1 ? 1 : 0.25);
      g.font = `${size}px ${FONT}`; g.textAlign = 'left'; g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = INK; g.fillStyle = p.col;
      const x = this.cx + 14, y = this.top - 24 * k - p.t * 10; g.strokeText(p.text, x, y); g.fillText(p.text, x, y); g.globalAlpha = 1;
    });
  }
}
