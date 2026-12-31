import test from 'node:test';
import assert from 'node:assert/strict';
import { SONGS, Band } from '../js/songs.js';
import { buildChart, Judge, LEVELS, pitchAt, BREATH, gradeOf } from '../js/chart.js';
import { makeClock, parseLine, noteToMidi } from '../js/theory.js';

/** 模拟一名演奏者跑完整首歌 */
function simulate(chart, level, { err = () => 0, hold = false, blow = true } = {}) {
  const j = new Judge(chart, level), dt = 1 / 60;
  let attack = -9, wasOn = false;
  for (let t = 0; t < chart.end + 1; t += dt) {
    const n = chart.notes.find((x) => t >= x.t0 && t < x.t1);
    const on = blow && (hold || !!n);
    if (on && !wasOn) attack = t;
    wasOn = on;
    j.update(t, dt, j.assist(t, (n ? pitchAt(n, t) : 60) + err(t)), on, attack);
  }
  return j;
}

for (const song of SONGS) test(`曲目 ${song.title}`, () => {
  const c = buildChart(song); // 小节拍数不对会在这里抛错
  const b = new Band(song.meter); song.band(b);
  assert.ok(b.ev.length > 200);
  for (const e of b.ev) assert.ok(e.beat >= 0 && e.beat < c.beats && (e.midi === undefined || (e.midi > 25 && e.midi < 100)), JSON.stringify(e));
  assert.ok(c.maxPitch - c.minPitch <= 17, `音域 ${c.maxPitch - c.minPitch}`);
  c.notes.forEach((n, i) => {
    assert.ok(n.t1 - n.t0 > 0.12, `音太短 @${n.beat}`);
    assert.ok(n.t1 - n.t0 < BREATH, `一口气太长 ${n.t1 - n.t0}s @${n.beat}`);
    n.pts.forEach((p, k) => k && assert.ok(p[0] >= n.pts[k - 1][0]));
    if (i) assert.ok(n.t0 > c.notes[i - 1].t1);
  });
  assert.ok(simulate(c, LEVELS.pro).accuracy > 0.98, '完美演奏应接近满分');
  assert.equal(simulate(c, LEVELS.pro, { blow: false }).accuracy, 0);
  const lazy = simulate(c, LEVELS.normal, { hold: true });
  assert.ok(lazy.accuracy < 0.7, `一口气糊到底不该拿高分 ${lazy.accuracy}`);
  const off = simulate(c, LEVELS.normal, { err: () => 3 });
  assert.equal(gradeOf(off.accuracy), 'F', '一直跑调 3 个半音应得 F');
  console.log(`  ${song.title}: ${c.end.toFixed(0)}s, ${c.notes.length} 音, 音域 ${c.maxPitch - c.minPitch} 半音, 伴奏事件 ${b.ev.length}`);
});

test('变速时钟单调且与数值积分一致', () => {
  const f = makeClock([[0, 80], [10, 80], [20, 160]]);
  assert.ok(Math.abs(f(10) - 7.5) < 1e-9);
  let s = 7.5; for (let i = 0; i < 1e5; i++) s += (60 / (80 + 8 * ((i + 0.5) / 1e4))) * 1e-4;
  assert.ok(Math.abs(f(20) - s) < 1e-4);
  const g = makeClock([[0, 60], [4, 60], [4, 120]]);
  assert.ok(Math.abs(g(6) - 5) < 1e-9);
});
test('DSL 会拒绝拍数错误的小节', () => assert.throws(() => parseLine('C4:1 | C4:4', { meter: 4 })));
test('音名', () => { assert.equal(noteToMidi('A4'), 69); assert.equal(noteToMidi('Bb3'), 58); });
