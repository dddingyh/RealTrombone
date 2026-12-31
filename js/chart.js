// 谱面 + 判定。纯逻辑，可在 Node 里测试。
import { parseLine, makeClock } from './theory.js';

const smooth = (x) => x * x * (3 - 2 * x);

/** 把歌曲数据编译成可玩的谱面：每个 note 是一口气，pts 是 (时间, 音高) 折线 */
export function buildChart(song) {
  const clock = makeClock(song.tempo, song.swing);
  const raw = [];
  let beat = 0;
  song.melody.forEach(({ n, tr = 0 }, i) => {
    const r = parseLine(n, { tr, meter: song.meter, start: beat, label: `${song.id} 段落${i + 1}` });
    raw.push(...r.notes);
    beat += r.beats;
  });
  const notes = [];
  let cur = null;
  const slide = (b0, b1, p0, p1) => {
    for (let k = 1; k <= 10; k++) cur.pts.push([clock(b0 + ((b1 - b0) * k) / 10), p0 + (p1 - p0) * smooth(k / 10)]);
  };
  raw.forEach((n, i) => {
    const end = n.beat + n.dur, next = raw[i + 1];
    if (!cur) cur = { pts: [[clock(n.beat), n.p0]], heads: [], beat: n.beat };
    cur.heads.push([clock(n.beat), n.p0]);
    let hold = end;
    const join = n.tie && next && Math.abs(next.beat - end) < 1e-6;
    if (n.tie && !join) throw new Error(`${song.id}: 第 ${n.beat} 拍的连音线后面没有音`);
    if (join && next.p0 !== n.p1) hold = end - Math.min(0.5, n.dur * 0.4);
    if (n.p1 !== n.p0) slide(n.beat, hold, n.p0, n.p1);
    else cur.pts.push([clock(hold), n.p0]);
    if (hold !== end) slide(hold, end, n.p1, next.p0);
    if (!join) { notes.push(cur); cur = null; }
  });
  notes.forEach((n, i) => {
    n.t0 = n.pts[0][0];
    n.t1 = n.pts.at(-1)[0];
    const next = notes[i + 1];
    // 紧挨着的两个音之间留出换舌的空隙
    if (next && next.pts[0][0] - n.t1 < 0.09) {
      const cut = n.t1 - Math.min(0.1, (n.t1 - n.t0) * 0.2), p = pitchAt(n, cut);
      n.pts = n.pts.filter((q) => q[0] < cut);
      n.pts.push([cut, p]);
      n.t1 = cut;
    }
  });
  const ps = notes.flatMap((n) => n.pts.map((p) => p[1]));
  const lo = Math.min(...ps), hi = Math.max(...ps);
  const pad = Math.max(1.5, (15 - (hi - lo)) / 2);
  const bars = [];
  for (let b = 0; b <= beat; b += song.meter) bars.push(clock(b));
  return { notes, clock, beats: beat, bars, lo: lo - pad, hi: hi + pad, minPitch: lo, maxPitch: hi, end: clock(beat) };
}

export function pitchAt(note, t) {
  const P = note.pts;
  if (t <= P[0][0]) return P[0][1];
  for (let i = 1; i < P.length; i++) if (t <= P[i][0]) {
    const [a, pa] = P[i - 1], [b, pb] = P[i];
    return b === a ? pb : pa + ((pb - pa) * (t - a)) / (b - a);
  }
  return P.at(-1)[1];
}

// full: 偏差在此以内得满分；zero: 偏差超过此值不得分（单位：半音）；assist: 吸附力度
export const LEVELS = {
  easy: { name: '轻松', full: 0.9, zero: 2.6, assist: 0.6 },
  normal: { name: '标准', full: 0.6, zero: 1.9, assist: 0.35 },
  pro: { name: '大师', full: 0.3, zero: 1.2, assist: 0 },
};
export const JUDGE = [
  { min: 0.88, name: '完美', key: 'perfect' },
  { min: 0.68, name: '漂亮', key: 'nice' },
  { min: 0.42, name: '凑合', key: 'ok' },
  { min: 0.15, name: '跑调', key: 'bad' },
  { min: 0, name: '漏了', key: 'miss' },
];
export const GRADES = [[0.92, 'S'], [0.82, 'A'], [0.7, 'B'], [0.55, 'C'], [0.35, 'D'], [0, 'F']];
export const gradeOf = (acc) => GRADES.find(([m]) => acc >= m)[1];

const EDGE = 0.07; // 起音、收音各放宽这么多秒
const EARLY = 0.2; // 起音最多可以提前这么多秒

export class Judge {
  constructor(chart, level) {
    this.chart = chart; this.level = level;
    this.i = 0; this.acc = 0; this.weight = 0; this.score = 0; this.combo = 0; this.maxCombo = 0;
    this.counts = { perfect: 0, nice: 0, ok: 0, bad: 0, miss: 0 };
    this.total = chart.notes.reduce((s, n) => s + n.t1 - n.t0, 0);
    this.#open();
  }
  #open() { this.got = 0; this.quality = 0; }
  get current() { return this.chart.notes[this.i]; }
  /** 辅助吸附用：此刻（或马上要到来）的目标音高 */
  target(t) {
    const n = this.current;
    return n && t > n.t0 - 0.15 ? pitchAt(n, t) : null;
  }
  assist(t, pitch) {
    const g = this.target(t), k = this.level.assist;
    if (g === null || !k) return pitch;
    const d = g - pitch;
    return pitch + d * k * Math.max(0, 1 - Math.abs(d) / this.level.zero);
  }
  /** 推进到时刻 t。attack 是最近一次起音的时刻。返回这一帧里结算的音 */
  update(t, dt, pitch, blowing, attack) {
    const done = [];
    let n = this.current;
    this.quality = 0;
    if (n && t >= n.t0 && t < n.t1 && blowing) {
      const { full, zero } = this.level;
      const off = Math.abs(pitch - pitchAt(n, t));
      const q = Math.min(1, Math.max(0, (zero - off) / (zero - full)));
      this.quality = q;
      // 必须为这个音重新起音，一口气糊过去只算一半
      this.got += q * dt * (attack >= n.t0 - EARLY ? 1 : 0.5);
    }
    while ((n = this.current) && t >= n.t1) {
      const len = n.t1 - n.t0;
      const need = Math.max(len * 0.78, len - EDGE * 2);
      const pct = Math.min(1, this.got / need);
      const j = JUDGE.find((x) => pct >= x.min);
      this.counts[j.key]++;
      this.combo = pct >= 0.42 ? this.combo + 1 : 0;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.acc += pct * len;
      this.weight += len;
      this.score += Math.round(pct * len * 1000 * (1 + Math.min(this.combo, 20) * 0.05));
      done.push({ note: n, pct, judge: j, combo: this.combo });
      this.i++;
      this.#open();
    }
    return done;
  }
  get accuracy() { return this.weight ? this.acc / this.weight : 0; }
}

export const BREATH = 5; // 一口气最多吹几秒
