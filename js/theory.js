// 乐理工具：音名解析、谱面 DSL、速度曲线、和弦。纯函数，无浏览器依赖，可在 Node 里测试。
const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function noteToMidi(name) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(name);
  if (!m) throw new Error(`无法识别的音名: ${name}`);
  return STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
}
export const midiToFreq = (m) => 440 * 2 ** ((m - 69) / 12);

const NAMES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const midiName = (m) => NAMES[((Math.round(m) % 12) + 12) % 12] + (Math.floor(Math.round(m) / 12) - 1);

const DEG = ['1', '♯1', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
export const degree = (m, tonic) => DEG[(((Math.round(m) - tonic) % 12) + 12) % 12];

/**
 * 谱面 DSL（时值单位：拍）
 *   C4:1        一个音，吹 1 拍
 *   C4:1_       连音线：不断气，在本音末尾滑到下一个音
 *   C4>G4:2     滑音：在 2 拍内从 C4 滑到 G4
 *   r:1         休止
 *   |           小节线（每小节拍数会被校验）
 * 返回 [{beat, dur, p0, p1, tie}]，以及总拍数。
 */
export function parseLine(str, { tr = 0, meter = 0, start = 0, label = '' } = {}) {
  const out = [];
  let beat = start;
  str.trim().split('|').forEach((bar, i, all) => {
    const from = beat;
    for (const tok of bar.trim().split(/\s+/).filter(Boolean)) {
      const m = /^(r|[A-G][#b]?\d)(?:>([A-G][#b]?\d))?:([\d.]+)(_?)$/.exec(tok);
      if (!m) throw new Error(`${label} 第 ${i + 1} 小节有非法记号: ${tok}`);
      const dur = Number(m[3]);
      if (m[1] !== 'r') {
        const p0 = noteToMidi(m[1]) + tr;
        out.push({ beat, dur, p0, p1: m[2] ? noteToMidi(m[2]) + tr : p0, tie: !!m[4] });
      }
      beat += dur;
    }
    const got = beat - from;
    if (meter && !(got === 0 && i === all.length - 1) && Math.abs(got - meter) > 1e-6)
      throw new Error(`${label} 第 ${i + 1} 小节是 ${got} 拍，应为 ${meter} 拍: "${bar.trim()}"`);
  });
  return { notes: out, beats: beat - start };
}

const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], dim: [0, 3, 6, 9], aug: [0, 4, 8] };
export function parseChord(s, tr = 0) {
  const m = /^([A-G][#b]?)(m7|m|7|dim|aug|)$/.exec(s);
  if (!m) throw new Error(`无法识别的和弦: ${s}`);
  const root = (noteToMidi(m[1] + '4') + tr + 120) % 12;
  return { name: s, root, tones: QUAL[m[2]].map((x) => (root + x) % 12) };
}
/** 'C | G7 C | ...' → [{beat, dur, chord}]，一小节内的多个和弦平分时值 */
export function parseChords(str, { meter, start = 0, tr = 0 }) {
  return str.split('|').map((s) => s.trim()).filter(Boolean).flatMap((bar, i) => {
    const cs = bar.split(/\s+/);
    return cs.map((c, k) => ({
      beat: start + i * meter + (k * meter) / cs.length, dur: meter / cs.length, chord: parseChord(c, tr),
    }));
  });
}
/** 把和弦音放进 [lo, lo+12) 的密集排列 */
export const voicing = (chord, lo) => chord.tones.map((pc) => lo + ((((pc - lo) % 12) + 12) % 12)).sort((a, b) => a - b);
/** 最靠近 near 的某个音级 */
export const nearest = (pc, near) => near + ((((pc - near) % 12) + 18) % 12) - 6;

/** 速度曲线：[[拍, bpm], ...]，相邻点之间 bpm 线性变化；另支持 swing（反拍八分音符的位置，0.5 = 平均） */
export function makeClock(tempo, swing = 0.5) {
  const seg = [];
  let t = 0;
  tempo.forEach(([b, v], i) => {
    const [b1, v1] = tempo[i + 1] ?? [Infinity, v];
    seg.push({ b, v, t, k: b1 === Infinity || b1 === b ? 0 : (v1 - v) / (b1 - b) });
    if (b1 !== Infinity) t += span(v, seg.at(-1).k, b1 - b);
  });
  function span(v, k, d) { return Math.abs(k) < 1e-9 ? (60 * d) / v : (60 / k) * Math.log((v + k * d) / v); }
  return (beat) => {
    const f = Math.floor(beat), x = beat - f;
    const w = f + (x < 0.5 ? x * 2 * swing : swing + (x - 0.5) * 2 * (1 - swing));
    let s = seg[0];
    for (const q of seg) if (q.b <= w) s = q;
    return s.t + span(s.v, s.k, w - s.b);
  };
}
