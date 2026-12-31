// 曲目：旋律谱面 + 伴奏编曲。旋律均为公有领域作品（作曲者/来源见 credit），编曲与原创曲为本项目自写。
import { parseLine, parseChords, noteToMidi, voicing, nearest } from './theory.js';

/** 编曲工具：band 函数通过它把事件写进伴奏 */
export class Band {
  constructor(meter) { this.meter = meter; this.ev = []; }
  hit(inst, beat, vel = 0.7, pan = 0) { this.ev.push({ inst, beat, vel, pan }); }
  note(inst, beat, dur, midi, vel = 0.6, pan = 0) { this.ev.push({ inst, beat, dur, midi, vel, pan }); }
  line(inst, start, str, { tr = 0, vel = 0.6, pan = 0, meter = this.meter } = {}) {
    const r = parseLine(str, { tr, meter, start, label: `伴奏 ${inst}@${start}` });
    r.notes.forEach((n) => this.note(inst, n.beat, n.dur, n.p0, vel, pan));
    return start + r.beats;
  }
  /** 鼓点字符画：每个字符 1/res 拍，x=重 o=轻 .=空 */
  drums(start, bars, map, res = 2) {
    for (const [inst, pat] of Object.entries(map)) {
      const p = pat.replace(/[\s|]/g, '');
      for (let i = 0; i < bars * this.meter * res; i++) {
        const c = p[i % p.length];
        if (c !== '.') this.hit(inst, start + i / res, c === 'x' ? 0.85 : 0.42, inst === 'hat' || inst === 'ride' ? 0.25 : 0);
      }
    }
  }
  /** 蹦-恰 伴奏：低音在 on 拍走根音/五音，和弦在 off 拍 */
  oompah(chords, { bass = 'tuba', comp = 'piano', on = [0, 2], off = [1, 3], lo = 55, len = 0.4, vel = 0.4, bassLo = 34 }) {
    for (const { beat, dur, chord } of chords) {
      const root = bassLo + ((chord.root - bassLo) % 12 + 12) % 12;
      const fifth = nearest(chord.tones[2], root - 3);
      let k = 0;
      for (let b = 0; b < dur - 1e-6; b++) {
        const inBar = (beat + b) % this.meter;
        if (on.includes(inBar)) this.note(bass, beat + b, 0.8, k++ % 2 ? fifth : root, 0.75);
        if (off.includes(inBar)) voicing(chord, lo).forEach((m) => this.note(comp, beat + b, len, m, vel, -0.3));
      }
    }
  }
  pad(inst, chords, lo, vel = 0.3, pan = 0.2) {
    for (const { beat, dur, chord } of chords) voicing(chord, lo).forEach((m) => this.note(inst, beat, dur * 0.98, m, vel, pan));
  }
  /** 沿和弦音跑动的助奏 */
  arp(inst, chords, lo, { step = 0.5, vel = 0.3, pan = 0.4, shape = [0, 1, 2, 3, 2, 1] } = {}) {
    for (const { beat, dur, chord } of chords) {
      const v = voicing(chord, lo), all = [...v, ...v.map((x) => x + 12)];
      for (let i = 0; i * step < dur - 1e-6; i++) this.note(inst, beat + i * step, step * 0.8, all[shape[i % shape.length]], vel, pan);
    }
  }
  /** 全体齐奏的和弦重音 */
  tutti(beat, chord, dur = 0.5, vel = 0.8) {
    const [c] = parseChords(chord, { meter: 4 });
    voicing(c.chord, 58).forEach((m) => { this.note('brass', beat, dur, m, vel * 0.7, 0.3); this.note('piano', beat, dur, m, vel * 0.6, -0.3); });
    this.note('tuba', beat, dur, 34 + ((c.chord.root - 34) % 12 + 12) % 12, vel);
    this.hit('kick', beat, vel); this.hit('crash', beat, vel * 0.7);
  }
}
const rest = (bars, meter) => Array(bars).fill(`r:${meter}`).join('|') + '|';

// ───────────────────────── 欢乐颂 ─────────────────────────
const odeA = 'E4:1 E4:1 F4:1 G4:1 | G4:1 F4:1 E4:1 D4:1 | C4:1 C4:1 D4:1 E4:1 |';
const odeV1 = `${odeA} E4:1.5 D4:.5 D4:2 | ${odeA} D4:1.5 C4:.5 C4:2 |
  D4:1 D4:1 E4:1 C4:1 | D4:1 E4:.5_ F4:.5_ E4:1 C4:1 | D4:1 E4:.5_ F4:.5_ E4:1 D4:1 | C4:1 D4:1 G3:1 E4:1_ |
  ${odeA} D4:1.5 C4:.5 C4:2 |`;
const odeS = 'E4:1 E4:1_ F4:1_ G4:1 | G4:1_ F4:1_ E4:1_ D4:1 | C4:1 C4:1_ D4:1_ E4:1 |';
const odeV2 = `${odeS} E4:1.5_ D4:.5_ D4:1 r:1 | ${odeS} D4:1.5_ C4:.5_ C4:1 r:1 |
  D4:1 D4:1_ E4:1_ C4:1 | D4:1_ E4:.5_ F4:.5_ E4:1_ C4:1 | D4:1_ E4:.5_ F4:.5_ E4:1_ D4:1 | C4:1 D4:1 G3>E4:2_ |
  ${odeS} D4:1.5_ C4:.5_ C4:2 |`;
const odeC = `C | G | C | C G | C | G | C | G7 C | G C | G C | G E7 | Am D7 G G | C | G | C | G7 C`;
const ode = {
  id: 'ode', title: '欢乐颂', credit: '贝多芬 · 1824', note: '军乐队版，中途升调变滑稽波尔卡', stars: 1,
  meter: 4, tempo: [[0, 112], [68, 112], [76, 132]], tonic: 10, theme: 'dawn',
  melody: [
    { n: rest(2, 4) }, { n: odeV1, tr: -2 }, { n: rest(2, 4) }, { n: odeV2 },
    { n: 'G3:1 G3:1 G3>C4:1 r:1 | C4:3 r:1' },
  ],
  band(b) {
    const c1 = parseChords(odeC, { meter: 4, start: 8, tr: -2 }), c2 = parseChords(odeC, { meter: 4, start: 80 });
    // 引子：小军鼓 + 小号号角
    b.drums(0, 2, { snare: 'x.ooxoxo x.ooxxxx', kick: 'x...x...' });
    b.line('brass', 0, 'F4:1 F4:.5 F4:.5 Bb4:1 D5:1 | C5:1 A4:1 F4:2', { vel: 0.5 });
    b.line('tuba', 0, 'Bb2:2 F2:2 | F2:2 F2:2', { vel: 0.7 });
    b.oompah(c1, { comp: 'accordion', vel: 0.3 });
    b.drums(8, 16, { kick: 'x...o...', snare: '..o...oo', hat: 'o.o.o.o.' });
    b.arp('glock', c1.slice(8, 20), 77, { step: 1, vel: 0.22, shape: [2, 1, 0, 1] });
    b.pad('strings', c1.slice(18), 58, 0.22);
    // 转调过门
    b.line('brass', 72, 'G4:.5 A4:.5 B4:.5 C5:.5 D5:1 D5:1 | F5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1', { vel: 0.5 });
    b.line('tuba', 72, 'G2:1 D2:1 G2:1 D2:1 | G2:1 A2:1 B2:1 G2:1', { vel: 0.7 });
    b.drums(72, 2, { snare: 'x.x.x.x.xxxxxxxx', kick: 'x...x...' });
    // 波尔卡
    b.oompah(c2, { comp: 'accordion', off: [], vel: 0.3 });
    for (const { beat, dur, chord } of c2) for (let i = 0; i < dur; i++) voicing(chord, 57).forEach((m) => b.note('accordion', beat + i + 0.5, 0.25, m, 0.38, -0.3));
    b.drums(80, 16, { kick: 'x.x.x.x.', snare: '.o.o.o.x', hat: '.x.x.x.x', tamb: '.o.o.o.o' });
    b.arp('clarinet', c2, 67, { vel: 0.26 });
    b.line('brass', 112, 'r:3 G4:1 | r:3 G4:1 | r:3 B4:1 | r:2 B4:.5 C5:.5 D5:1', { vel: 0.5, pan: 0.3 });
    b.hit('crash', 80, 0.6); b.hit('crash', 128, 0.6);
    for (const x of [144, 145, 146]) b.tutti(x, 'G7', 0.4, 0.75);
    b.tutti(148, 'C', 2.8, 0.95);
    b.line('timp', 148, 'C3:.5 G2:.5 C3:.5 G2:.5 C3:2', { vel: 0.6 });
  },
};

// ───────────────────────── 圣者进行曲 ─────────────────────────
const saintsC = 'F | F | F | F | F | F | F | C7 | F | F | F7 | Bb | Bb | F | F C7 | F';
const saints = {
  id: 'saints', title: '圣者进行曲', credit: '美国传统民歌', note: '新奥尔良铜管乐队，第二遍全是滑音', stars: 2,
  meter: 4, tempo: [[0, 176]], swing: 0.63, tonic: 5, theme: 'dusk',
  melody: [
    { n: rest(4, 4) },
    { n: `r:1 F3:1 A3:1 Bb3:1 | C4:3 r:1 | r:1 F3:1 A3:1 Bb3:1 | C4:3 r:1 |
      r:1 F3:1 A3:1 Bb3:1 | C4:2 A3:2 | F3:2 A3:2 | G3:3 r:1 |
      r:1 A3:1 A3:1 G3:1 | F3:3 F3:1 | A3:2 C4:1 C4:1 | C4:1_ Bb3:2 r:1 |
      r:2 A3:1 Bb3:1 | C4:2 A3:2 | F3:2 G3:2 | F3:3 r:1 |` },
    { n: `r:1 F3:1_ A3:1_ Bb3:1 | C4:2 C4>F3:1 r:1 | r:1 F3:1_ A3:1_ Bb3:1 | C4:1 r:1 F3>C4:1 r:1 |
      r:1 F3:1_ A3:1_ Bb3:1 | C4:2_ A3:2 | F3:1 C3>F3:1 A3:2 | G3:1_ D4:1_ G3:1 r:1 |
      r:1 A3:1 A3:1 G3:1 | F3:2_ C3:1_ F3:1 | A3:1 A3:1 C4:1 C4:1 | D4:1_ C4:1_ Bb3:1 r:1 |
      r:1 F3:1_ A3:1_ Bb3:1 | C4:2 A3:2 | F3:2 G3:1_ A3:1 | F3:2 r:2 |` },
    { n: 'C3>C4:3 r:1 | F3>F4:3 r:1 | F3:1 r:3' },
  ],
  band(b) {
    const c1 = parseChords(saintsC, { meter: 4, start: 16 }), c2 = parseChords(saintsC, { meter: 4, start: 80 });
    b.drums(0, 4, { kick: 'x..ox...', snare: '..x.o.xo' });
    b.line('brass', 8, 'C4:1 F4:1 A4:1 C5:1 | D5:.5 C5:.5 A4:1 G4:1 C4:1', { vel: 0.5 });
    b.line('tuba', 8, 'F2:2 C2:2 | F2:1 E2:1 D2:1 C2:1', { vel: 0.75 });
    b.oompah(c1, { comp: 'banjo', off: [1, 3], lo: 57, vel: 0.5 });
    b.drums(16, 16, { kick: 'x...x...', hat: 'x.xox.xo', snare: '..o...x.' });
    // 呼应：旋律长音处小号插话
    for (const s of [20, 28]) b.line('brass', s, 'r:1 A4:.5 C5:.5 D5:.5 C5:.5 A4:1', { vel: 0.42, pan: 0.35 });
    b.line('clarinet', 44, 'r:1 E5:.5 G5:.5 Bb5:.5 G5:.5 E5:1', { vel: 0.35, pan: 0.4 });
    b.line('brass', 60, 'r:1 D5:.5 F5:.5 D5:.5 Bb4:.5 r:1', { vel: 0.42, pan: 0.35 });
    b.line('clarinet', 76, 'r:1 C5:.5 D5:.5 E5:.5 F5:.5 G5:1', { vel: 0.35, pan: 0.4 });
    b.oompah(c2, { comp: 'banjo', off: [0, 1, 2, 3], lo: 57, vel: 0.42 });
    b.arp('clarinet', c2, 69, { vel: 0.24, shape: [0, 1, 2, 3, 4, 3, 2, 1] });
    b.line('brass', 80, `F4:3 r:1 | r:2 A4:1 A4:1 | A4:3 r:1 | r:2 C5:.5 A4:1.5 | A4:3 r:1 | r:2 F4:1 F4:1 | F4:2 E4:2 | E4:2 G4:1 Bb4:1 |
      A4:3 r:1 | r:2 A4:1 A4:1 | Eb4:2 Eb4:2 | D4:2 F4:1 D4:1 | Db4:3 r:1 | r:2 C4:1 C4:1 | C4:2 E4:2 | F4:2 r:2`, { vel: 0.34, pan: 0.3 });
    b.drums(80, 16, { kick: 'x...x...', ride: 'x.xox.xo', snare: '..xo..xx', hat: '..x...x.' });
    b.hit('crash', 80, 0.7);
    b.tutti(144, 'C7', 2.8, 0.7); b.drums(144, 1, { snare: 'oooooxxx' });
    b.tutti(148, 'F', 2.8, 0.7); b.drums(148, 1, { snare: 'ooooxxxx' });
    b.tutti(152, 'F', 0.6, 1);
  },
};

// ───────────────────────── 山魔王的宫殿 ─────────────────────────
const kA = `B2:.5_ C#3:.5_ D3:.5_ E3:.5 F#3:.5_ D3:.5_ F#3:1 | F3:.5_ C#3:.5_ F3:1 E3:.5_ C3:.5_ E3:1 |
  B2:.5_ C#3:.5_ D3:.5_ E3:.5 F#3:.5_ D3:.5_ F#3:.5_ B3:.5 | A3:.5_ F#3:.5_ D3:.5_ F#3:.5 A3:1 r:1 |`;
const kB = `F#3:.5_ G#3:.5_ A#3:.5_ B3:.5 C#4:.5_ A#3:.5_ C#4:1 | D4:.5_ A#3:.5_ D4:1 C#4:.5_ A#3:.5_ C#4:1 |
  F#3:.5_ G#3:.5_ A#3:.5_ B3:.5 C#4:.5_ A#3:.5_ C#4:1 | D4:.5_ A#3:.5_ D4:1 C#4:1 r:1 |`;
const king = {
  id: 'king', title: '山魔王的宫殿', credit: '格里格 · 1875', note: '越来越快，快到手腕抽筋', stars: 5,
  meter: 4, tempo: [[0, 84], [40, 88], [104, 146], [124, 146]], tonic: 11, minor: true, theme: 'cave',
  melody: [
    { n: rest(2, 4) }, { n: kA + kA + kB + kB + kA + kA },
    { n: `B3:1 r:1 B3:1 r:1 | B2:.5_ C#3:.5_ D3:.5_ E3:.5 F#3:1 r:1 | B3:1 r:1 B3:1 r:1 | B2>B3:3 r:1 | B2:2 r:2` },
  ],
  band(b) {
    const cA = 'Bm Bm | C# C | Bm Bm | D D', cB = 'F# F# | F#aug F# | F# F# | F#aug F#';
    b.line('pizz', 0, 'B2:1 F#2:1 B2:1 F#2:1 | B2:1 F#2:1 B2:1 F#2:1', { vel: 0.6 });
    [cA, cA, cB, cB, cA, cA].forEach((cs, i) => {
      const s = 8 + i * 16, ch = parseChords(cs, { meter: 4, start: s });
      b.oompah(ch, { bass: i < 2 ? 'pizz' : 'tuba', comp: 'pizz', off: [], bassLo: 35 });
      for (const { beat, dur, chord } of ch) for (let k = 0; k < dur; k++) {
        // 低音 正拍，拨弦 反拍；越往后配器越厚
        voicing(chord, 57).forEach((m) => {
          b.note('pizz', beat + k + 0.5, 0.3, m, 0.34 + i * 0.03, -0.3);
          if (i >= 4) b.note('brass', beat + k + 0.5, 0.2, m, 0.2 + (i - 4) * 0.12, 0.3);
        });
      }
      if (i >= 1) b.drums(s, 4, { wood: i < 3 ? '.o.o.o.o' : '.x.x.x.x' });
      if (i >= 2) b.drums(s, 4, { kick: 'x...x...' });
      if (i >= 3) b.drums(s, 4, { hat: 'oooooooo', tamb: '..o...o.' });
      if (i >= 4) b.drums(s, 4, { snare: '..x...x.', timp0: 'x...x...' });
      if (i >= 5) b.drums(s, 4, { kick: '..x...x.', snare: 'o..oo.oo' });
      if (i >= 2) b.pad('strings', ch, 59, 0.12 + i * 0.03);
      if (i === 3 || i === 5) b.arp('clarinet', ch, 71, { vel: 0.24 });
      if (i >= 2) b.hit('crash', s, 0.3 + i * 0.09);
    });
    for (const x of [104, 106, 112, 114]) b.tutti(x, 'Bm', 0.5, 0.95);
    b.line('strings', 108, 'B3:.5 C#4:.5 D4:.5 E4:.5 F#4:1 r:1', { vel: 0.5 });
    b.drums(108, 1, { snare: 'ooooxxx.' });
    b.drums(116, 1, { snare: 'oooooooo ooooxxxx', timp0: 'xxxxxxxx xxxxxxxx' }, 4);
    b.tutti(116, 'F#7', 3, 0.5); b.tutti(120, 'Bm', 1.6, 1);
  },
};

// ───────────────────────── 蓝色多瑙河 ─────────────────────────
const dTail = `E3:1_ G3:1_ B3:1 | B3:2_ B3:1_ | B3:1 G#3:1_ A3:1 | F#4:3_ | F#4:1_ D4:1 F#3:1 | F#3:2_ E3:1 | B3:2_ A3:1 |`;
const danube = {
  id: 'danube', title: '蓝色多瑙河', credit: '小约翰·施特劳斯 · 1867', note: '圆舞曲，第二遍连应答也归你', stars: 3,
  meter: 3, tempo: [[0, 140], [9, 140], [15, 168], [204, 172], [210, 110]], tonic: 2, theme: 'river',
  melody: [
    { n: rest(3, 3) + 'r:2 D3:1 |' },
    { n: `D3:1_ F#3:1_ A3:1 | A3:2 r:1 | r:3 | r:2 D3:1 | D3:1_ F#3:1_ A3:1 | A3:2 r:1 | r:3 | r:2 C#3:1 |
      C#3:1_ E3:1_ B3:1 | B3:2 r:1 | r:3 | r:2 C#3:1 | C#3:1_ E3:1_ B3:1 | B3:2 r:1 | r:3 | r:2 D3:1 |
      D3:1_ F#3:1_ A3:1 | D4:2 r:1 | r:3 | r:2 D3:1 | D3:1_ F#3:1_ A3:1 | D4:2 r:1 | r:3 | r:2 E3:1 |
      ${dTail} D3:2 D3:1 |` },
    { n: `D3:1_ F#3:1_ A3:1 | A3:1 r:1 A3:1 | A3:1 r:1 F#3:1 | F#3:1 r:1 D3:1 | D3:1_ F#3:1_ A3:1 | A3:1 r:1 A3:1 | A3:1 r:1 G3:1 | G3:1 r:1 C#3:1 |
      C#3:1_ E3:1_ B3:1 | B3:1 r:1 B3:1 | B3:1 r:1 G3:1 | G3:1 r:1 C#3:1 | C#3:1_ E3:1_ B3:1 | B3:1 r:1 B3:1 | B3:1 r:1 F#3:1 | F#3:1 r:1 D3:1 |
      D3:1_ F#3:1_ A3:1 | D4:1 r:1 D4:1 | D4:1 r:1 A3:1 | A3:1 r:1 D3:1 | D3:1_ F#3:1_ A3:1 | D4:1 r:1 D4:1 | D4:1 r:1 B3:1 | B3:1 r:1 E3:1 |
      ${dTail} D3:2 r:1 |` },
    { n: 'D3>D4:3_ | D4:3 | D3:1 r:2' },
  ],
  band(b) {
    const cs = `D | D | D | D | D | D | A7 | A7 | A7 | A7 | A7 | A7 | A7 | A7 | D | D |
      D | D | D | D | D | D | G | G | Em | Em | A7 | D | D | A7 | A7 | D`;
    const reply = [[5, 'A5', 'A5', 'F#5'], [17, 'A5', 'A5', 'G5'], [29, 'B5', 'B5', 'G5'], [41, 'B5', 'B5', 'F#5'], [53, 'D6', 'D6', 'A5'], [65, 'D6', 'D6', 'B5']];
    b.pad('strings', parseChords('D | D | A7 | A7', { meter: 3 }), 57, 0.28);
    b.line('flute', 0, 'A5:1 F#5:1 D5:1 | A5:3 | G5:1 E5:1 C#5:1 | A4:2 r:1', { vel: 0.4 });
    b.line('timp', 9, 'A2:1 A2:.5 A2:.5 A2:1', { vel: 0.5 });
    [12, 108].forEach((s, pass) => {
      const ch = parseChords(cs, { meter: 3, start: s });
      b.oompah(ch, { bass: pass ? 'tuba' : 'pizz', comp: 'pizz', on: [0], off: [1, 2], lo: 57, vel: 0.42 });
      if (pass) b.oompah(ch, { bass: 'pizz', comp: 'accordion', on: [], off: [1, 2], lo: 62, vel: 0.2 });
      for (const [at, x, , y] of reply) {
        const f = (m, t) => { b.note('flute', s + t, 0.6, m, 0.42, 0.4); b.note('glock', s + t, 0.5, m, 0.24, 0.4); if (pass) b.note('strings', s + t, 0.6, m - 12, 0.3, 0.3); };
        const X = noteToMidi(x), Y = noteToMidi(y);
        f(X, at); f(X, at + 1); f(Y, at + 3); f(Y, at + 4);
      }
      b.pad('strings', ch.slice(24), 59, pass ? 0.28 : 0.2);
      if (pass) { b.pad('strings', ch.slice(0, 24), 57, 0.13); b.arp('clarinet', ch.slice(24), 71, { vel: 0.22 }); }
      b.drums(s, 32, pass ? { kick: 'x.....', brush: '..x.x.', tamb: '..o.o.' } : { brush: '..o.o.' });
      b.hit('crash', s + 81, pass ? 0.6 : 0.3);
    });
    b.line('timp', 204, 'D3:.5 D3:.5 D3:.5 D3:.5 D3:.5 D3:.5 | D3:.5 D3:.5 D3:.5 D3:.5 D3:.5 D3:.5', { vel: 0.5 });
    b.pad('strings', parseChords('D | D', { meter: 3, start: 204 }), 57, 0.4);
    b.tutti(210, 'D', 1.6, 0.95);
  },
};

// ───────────────────────── 友谊地久天长 ─────────────────────────
const auldChorus = `C4:1.5 A3:.5 A3:1_ F3:1 | G3:1.5 F3:.5 G3:1 D4:1 | C4:1.5 A3:.5 A3:1_ C4:1 | D4:3 D4:1 |
  C4:1.5 A3:.5 A3:1_ F3:1 | G3:1.5 F3:.5 G3:1_ A3:1 | F3:1.5 D3:.5 D3:1 C3:1 |`;
const auld = {
  id: 'auld', title: '友谊地久天长', credit: '苏格兰民歌 · 1799', note: '前半深情，零点一过全场蹦迪', stars: 2,
  meter: 4, tempo: [[0, 92], [76, 92], [76, 138]], tonic: 5, theme: 'snow',
  melody: [
    { n: 'r:4 | r:4 | r:3 C3:1 |' },
    { n: `F3:1.5 F3:.5 F3:1_ A3:1 | G3:1.5 F3:.5 G3:1_ A3:1 | F3:1.5 F3:.5 A3:1_ C4:1 | D4:3 D4:1 |
      C4:1.5 A3:.5 A3:1_ F3:1 | G3:1.5 F3:.5 G3:1_ A3:1 | F3:1.5 D3:.5 D3:1 C3:1 | F3:3 D4:1 |` },
    { n: auldChorus + 'F3:3 r:1 |' }, { n: 'r:4 | r:3 D4:1 |' }, { n: auldChorus + 'F3:2 C3>C4:2 |' },
    { n: 'C4:1 A3:1 F3:1 r:1 | C3>F3:2 r:2' },
  ],
  band(b) {
    const v = 'F | C7 | F F7 | Bb | F | C7 | Bb C7 | F';
    const c1 = parseChords(v, { meter: 4, start: 12 }), c2 = parseChords(v, { meter: 4, start: 44 }), c3 = parseChords(v, { meter: 4, start: 84 });
    b.pad('strings', parseChords('F | Bb | C7', { meter: 4 }), 57, 0.3);
    b.line('glock', 0, 'C6:1 A5:1 F5:1 A5:1 | D6:1 Bb5:1 F5:2 | E5:1 G5:1 Bb5:2', { vel: 0.35 });
    b.arp('piano', c1, 53, { vel: 0.36, pan: -0.25, shape: [0, 2, 3, 4, 3, 2, 1, 2] });
    b.pad('strings', c1, 57, 0.2);
    c1.concat(c2).forEach(({ beat, dur, chord }) => b.note('bass', beat, dur * 0.9, 34 + ((chord.root - 34) % 12 + 12) % 12, 0.6));
    b.arp('piano', c2, 53, { vel: 0.4, pan: -0.25, shape: [0, 2, 3, 4, 3, 2, 1, 2] });
    b.pad('strings', c2, 60, 0.3); b.drums(44, 8, { brush: '..o...o.', kick: 'o...o...' });
    b.line('flute', 44, 'F5:2 r:2 | E5:2 r:2 | F5:2 Eb5:2 | D5:2 F5:2 | F5:2 C5:2 | Bb4:2 C5:2 | D5:2 E5:2 | F5:3 r:1', { vel: 0.26, pan: 0.4 });
    // 零点倒数：钟声 → 派对
    for (const x of [76, 77, 78]) { b.note('glock', x, 1, 77, 0.6); b.hit('wood', x, 0.8); }
    b.drums(76, 1, { snare: 'oooooooo ooooxxxx' }, 4); b.drums(80, 1, { snare: 'x.x.xxxx', kick: 'x...x...' });
    b.line('brass', 80, 'F4:.5 A4:.5 C5:1 Bb4:.5 G4:.5 E4:1', { vel: 0.5 });
    b.hit('crash', 80, 0.8); b.hit('crash', 84, 0.8);
    b.oompah(c3, { comp: 'accordion', off: [], lo: 57 });
    for (const { beat, dur, chord } of c3) for (let i = 0; i < dur; i++) voicing(chord, 57).forEach((m) => b.note('accordion', beat + i + 0.5, 0.25, m, 0.34, -0.3));
    b.drums(84, 8, { kick: 'x.x.x.x.', hat: '.x.x.x.x', clap: '..x...x.', tamb: 'oooooooo' });
    b.arp('clarinet', c3, 69, { vel: 0.24 });
    b.line('brass', 84, 'r:2 C5:.5 C5:.5 r:1 | r:2 Bb4:.5 Bb4:.5 r:1 | r:2 C5:.5 C5:.5 r:1 | r:1 D5:.5 F5:.5 D5:1 r:1 | r:2 C5:.5 C5:.5 r:1 | r:2 Bb4:.5 Bb4:.5 r:1 | r:4 | r:1 A4:.5 C5:.5 F5:1 r:1', { vel: 0.42, pan: 0.35 });
    for (const [x, c] of [[116, 'F'], [117, 'C7'], [118, 'F']]) b.tutti(x, c, 0.4, 0.8);
    b.tutti(120, 'F', 2.4, 1);
  },
};

// ───────────────────────── 香蕉皮布吉（原创） ─────────────────────────
const blues = 'F7 | F7 | F7 | F7 | Bb7 | Bb7 | F7 | D7 | Gm7 | C7 | F7 | C7';
const banana = {
  id: 'banana', title: '香蕉皮布吉', credit: '本作原创', note: '十二小节布鲁斯，每步都踩在香蕉皮上', stars: 4,
  meter: 4, tempo: [[0, 134]], swing: 0.62, tonic: 5, theme: 'banana',
  melody: [
    { n: rest(3, 4) + 'r:2 F3>C3:1 r:1 |' },
    { n: `C3>F3:1 F3:.5 r:.5 Ab3:.5_ A3:.5_ C4:1 | D4:.5 C4:.5 r:1 C4>F3:1.5 r:.5 | C3>F3:1 F3:.5 r:.5 Ab3:.5_ A3:.5_ C4:1 | Eb4:2_ C4:1 r:1 |
      F3>Bb3:1 Bb3:.5 r:.5 Db4:.5_ D4:.5_ F4:1 | D4:.5 Bb3:.5 r:1 Ab3>D3:1.5 r:.5 | C3>F3:1 F3:.5 r:.5 Ab3:.5_ A3:.5_ C4:1 | A3:1 F#3>A3:1 D4:1 r:1 |
      G3:.5_ Bb3:.5_ D4:1 Bb3:.5_ G3:.5_ E3:1 | C3>C4:3 r:1 | F3:.5 F3:.5 A3:.5_ C4:.5_ F4:1 C4:1 | F3:1 r:1 C4>C3:1.5 r:.5 |` },
    { n: `F3>F4:2_ F3:1 r:1 | r:1 C4:.5 C4:.5 A3>C4:1 r:1 | F3>F4:2_ F3:1 r:1 | r:1 Eb4:.5 D4:.5_ C4:1 r:1 |
      Bb3>F4:2_ Bb3:1 r:1 | r:1 D4:.5 D4:.5 Bb3>D4:1 r:1 | A3:.5_ C4:.5_ A3:.5_ F3:.5 C3>F3:1 r:1 | F#3:.5_ A3:.5_ C4:.5_ D4:.5 D4>D3:1 r:1 |
      G3:1 Bb3:1 D4:1_ E4:1 | E4:.5_ D4:.5_ C4:.5_ Bb3:.5 G3>C3:1 r:1 | F3:.5 r:.5 F3:.5 r:.5 A3:.5_ C4:.5_ F4:1 | C3>F4:3 r:1 |` },
    { n: 'F4>F3:2 r:2 | F3:1 r:3' },
  ],
  band(b) {
    const walk = (chords) => {
      for (const { beat, chord } of chords) {
        const r = 36 + ((chord.root - 36) % 12 + 12) % 12, [, t, f, s = 0] = chord.tones.map((x) => ((x - chord.root) % 12 + 12) % 12);
        const third = r + t;
        [r, third, r + f, s ? r + s : r + 12].forEach((m, i) => { b.note('bass', beat + i, 0.85, m, 0.8); b.note('bass', beat + i + 0.5, 0.35, m, 0.45); });
      }
    };
    const c0 = parseChords('F7 | F7 | F7 | C7', { meter: 4 }), c1 = parseChords(blues, { meter: 4, start: 16 }), c2 = parseChords(blues, { meter: 4, start: 64 });
    walk(c0); walk(c1); walk(c2.slice(8));
    const comp = (cs, vel) => cs.forEach(({ beat, chord }) => voicing(chord, 56).forEach((m) => { b.note('piano', beat + 0.5, 0.4, m, vel, -0.3); b.note('piano', beat + 2.5, 0.4, m, vel, -0.3); b.note('piano', beat + 3, 0.6, m, vel * 0.8, -0.3); }));
    comp(c0.slice(2), 0.4); comp(c1, 0.42); comp(c2.slice(8), 0.5);
    b.drums(0, 2, { hat: '..x...x.' });
    b.drums(8, 2, { kick: 'x...x...', ride: 'x.xox.xo', snare: '..x...x.' });
    b.drums(16, 12, { kick: 'x..ox...', ride: 'x.xox.xo', snare: '..x...x.', hat: '..x...x.' });
    b.line('brass', 32, 'r:4 | r:2 D5:.5 r:.5 D5:1 | r:4 | r:3 C5:1 | r:4 | r:3 Bb4:1', { vel: 0.45, pan: 0.35 });
    b.hit('crash', 16, 0.6);
    // 停顿段：乐队只打重音，把舞台让给警报器一样的滑音
    c2.slice(0, 8).forEach(({ beat, chord }, i) => {
      if (i % 2 === 0 && i < 6) { b.tutti(beat, chord.name, 0.4, 0.8); b.drums(beat, 1, { hat: '..x...x.' }); }
      else { walk([{ beat, chord }]); comp([{ beat, chord }], 0.45); b.drums(beat, 1, { kick: 'x...x...', ride: 'x.xox.xo', snare: '..x...xx' }); }
    });
    b.drums(96, 4, { kick: 'x.x.x.x.', ride: 'x.xox.xo', snare: '..x...x.', clap: '..x...x.' });
    b.arp('clarinet', c2.slice(8), 70, { vel: 0.26 });
    b.hit('crash', 96, 0.7);
    b.tutti(112, 'C7', 1.8, 0.6); b.drums(112, 1, { snare: 'ooooxx..' });
    b.tutti(116, 'F7', 0.6, 1);
  },
};

export const SONGS = [ode, saints, auld, danube, banana, king];
