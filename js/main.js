import { SONGS } from './songs.js';
import { buildChart, Judge, LEVELS, gradeOf, pitchAt, BREATH } from './chart.js';
import { midiName } from './theory.js';
import { Audio } from './synth.js';
import { Tilt } from './tilt.js';
import { Stage } from './stage.js';
import { View } from './view.js';

const $ = (id) => document.getElementById(id);
const store = {
  get(k, d) { try { return JSON.parse(localStorage.getItem('tilt-trombone:' + k)) ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('tilt-trombone:' + k, JSON.stringify(v)); } catch { /* 隐私模式 */ } },
};
const isTouch = matchMedia('(pointer: coarse)').matches;
const cfg = { mode: isTouch ? 'tilt' : 'mouse', level: 'easy', range: 44, invert: false, labels: 'num', music: 75, offset: 0, song: 'ode', ...store.get('cfg', {}) };
if (!isTouch && cfg.mode === 'tilt') cfg.mode = 'mouse';

const stage = new Stage($('stage')), view = new View($('track')), tilt = new Tilt();
tilt.prepare();
let audio = null;

const G = {
  screen: 'menu', song: SONGS.find((s) => s.id === cfg.song) ?? SONGS[0], chart: null, judge: null,
  t: -1, clock: 0, norm: 0.5, pitch: 58, blow: false, attack: -9, attackId: 0, breath: 1, gasp: 0, mood: 0.5, demo: false, playing: false, pressed: new Set(), pointer: 0.5,
};

// ───────────── 界面 ─────────────
function show(name) {
  G.screen = document.body.dataset.screen = name;
  stage.layout(name === 'menu' || name === 'result' ? 'menu' : 'play');
}
let toastTimer;
function toast(msg, ms = 4200) { $('toast').textContent = msg; $('toast').classList.add('on'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('on'), ms); }
const save = () => store.set('cfg', cfg);

function songCards() {
  $('songs').replaceChildren(...SONGS.map((s) => {
    const el = document.createElement('div'); el.className = 'song'; el.role = 'option'; el.tabIndex = 0; el.dataset.id = s.id;
    const best = store.get('best', {})[s.id];
    el.innerHTML = `<h2><span></span><span class="pips" aria-label="难度 ${s.stars}/5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= s.stars ? 'on' : ''}"></i>`).join('')}</span></h2><small></small><div class="more"><p></p><button class="btn">开演</button></div>`;
    el.querySelector('h2 span').textContent = s.title;
    el.querySelector('small').textContent = s.credit + (best ? `　最佳 ${best.grade} · ${Math.round(best.acc * 100)}%` : '');
    el.querySelector('p').textContent = s.note;
    el.onclick = () => (G.song === s ? null : pick(s, true));
    el.onkeydown = (e) => { if (e.target === el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(s, true); } };
    el.querySelector('button').onclick = (e) => { e.stopPropagation(); start(s); };
    return el;
  }));
  pick(G.song, false);
}
function pick(s, sound) {
  G.song = s; cfg.song = s.id; save(); stage.setTheme(s.theme);
  document.querySelectorAll('.song').forEach((e) => { const on = e.dataset.id === s.id; e.setAttribute('aria-selected', on); if (on) e.scrollIntoView({ block: 'nearest', behavior: sound ? 'smooth' : 'auto' }); });
  if (sound) { wake(); preview(s); }
}
/** 选曲时用长号吹开头几个音 */
function preview(s) {
  const c = buildChart(s), base = c.notes[0].t0;
  audio.riff(c.notes.slice(0, 7).filter((n) => n.t0 - base < 2.4).map((n) => [0.1 + n.t0 - base, n.pts[0][1], n.pts.at(-1)[1], n.t1 - n.t0]));
}

function wake() {
  if (!audio) { audio = new Audio(); applyVolume(); }
  if (audio.ctx.state !== 'running') audio.ctx.resume();
}
const applyVolume = () => audio?.setVolumes({ music: cfg.music / 100 });

async function ensureControl() {
  if (cfg.mode !== 'tilt' || tilt.live) return true;
  const r = await tilt.enable();
  if (r === 'ok') return true;
  if (r === 'retry') { toast('授权完成，请再点一次'); return false; }
  cfg.mode = 'touch'; // 本次先降级，不写入存档，下次仍会尝试体感
  toast(r === 'denied' ? '没有拿到动作传感器权限，先用触摸模式：手指上下滑动控制音高。要用体感，请刷新页面后点“允许”'
    : '这里收不到陀螺仪数据，先用触摸模式。要用体感，请在手机的 Safari 或 Chrome 里打开本页（App 内置浏览器通常不支持）', 7000);
  return true;
}
function hint() {
  return { tilt: '握成舒服的姿势再点开始，当前角度就是音域正中。上缘抬起变高，放平变低。按住屏幕吹气，松开换气。可以先按着屏幕试吹',
    touch: '手指按住屏幕就吹，上下滑动控制音高，松开换气',
    mouse: '鼠标上下移动控制音高，按住左键或空格吹气，松开换气' }[cfg.mode];
}

async function start(song) {
  wake(); audio.cancelRiff(); audio.ui(); immersive();
  if (!(await ensureControl())) return;
  G.song = song; G.chart = buildChart(song); G.judge = null; G.playing = false; resetBody();
  view.reset(); show('ready');
  $('readyTitle').textContent = song.title; $('readyHint').textContent = hint();
  const go = $('btnGo'), demo = $('btnDemo'); go.disabled = demo.disabled = true; go.textContent = '乐队就位中';
  await new Promise((r) => setTimeout(r, 60)); // 让界面先画出来
  try { G.buffer = await audio.band(song, G.chart, (p) => { go.textContent = `乐队就位 ${Math.round(p * 100)}%`; }); } catch (e) { console.error(e); G.buffer = null; toast('伴奏合成失败，将只有长号声'); }
  go.disabled = demo.disabled = false; go.textContent = '开始';
}
function resetBody() { G.breath = 1; G.gasp = 0; G.mood = 0.5; G.attack = -9; G.t = -1; G.pressed.clear(); setBlow(false); }
function begin(demo) {
  wake(); audio.stop(); audio.cancelRiff(); if (cfg.mode === 'tilt' && !demo) tilt.calibrate();
  resetBody(); view.reset(); G.demo = demo; G.judge = new Judge(G.chart, demo ? LEVELS.pro : LEVELS[cfg.level]);
  G.startAt = audio.ctx.currentTime + 0.9; if (G.buffer) audio.play(G.buffer, G.startAt);
  G.raw = null; G.playing = true; show('play'); hud(true);
}
function pauseGame() {
  if (G.screen !== 'play') return;
  setBlow(false); G.pressed.clear(); G.playing = false; audio.ctx.suspend();
  $('pauseHint').textContent = cfg.mode === 'tilt' ? '继续时会把当时的手机角度重新设为中心' : ''; show('pause');
}
async function resumeGame() {
  if (cfg.mode === 'tilt') tilt.calibrate();
  applyVolume(); show('play'); await audio.ctx.resume(); G.raw = null; G.playing = true;
}
function toMenu() { G.playing = false; G.judge = null; setBlow(false); G.pressed.clear(); audio?.stop(); audio?.cancelRiff(); audio?.ctx.resume(); songCards(); show('menu'); }

function finish() {
  G.playing = false; setBlow(false); audio.stop();
  const j = G.judge, grade = gradeOf(j.accuracy);
  G.mood = j.accuracy;
  if (G.demo) { toMenu(); toast('示范结束，轮到你了'); return; }
  const best = store.get('best', {}), old = best[G.song.id];
  const record = !old || j.score > old.score;
  if (record) { best[G.song.id] = { score: j.score, acc: j.accuracy, grade }; store.set('best', best); }
  $('grade').textContent = grade; $('resTitle').textContent = G.song.title;
  $('resLine').textContent = { S: '全场起立，指挥当场退休', A: '观众想看你再吹一遍', B: '台下有人开始打拍子了', C: '勇气可嘉，邻居也听见了', D: '前排观众往后挪了两排', F: '长号没有错，错的另有其人' }[grade] + (record && old ? '　新纪录！' : '');
  $('resStats').innerHTML = [['得分', j.score], ['准确度', Math.round(j.accuracy * 100) + '%'], ['最高连击', j.maxCombo], ['完美', j.counts.perfect], ['漂亮', j.counts.nice], ['凑合', j.counts.ok], ['跑调', j.counts.bad], ['漏了', j.counts.miss]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  show('result');
  if (j.accuracy >= 0.7) { audio.fanfare(); setTimeout(() => stage.burst(60), 900); } else if (j.accuracy < 0.55) audio.sad();
  audio.crowd(Math.max(0.05, j.accuracy));
}

/** 尽力进入全屏、锁横屏、保持亮屏；任何一步不支持都无所谓 */
async function immersive() {
  if (!isTouch) return;
  try { navigator.wakeLock?.request('screen').catch(() => {}); } catch { /* 忽略 */ }
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); await screen.orientation?.lock?.('landscape'); } catch { /* 忽略 */ }
}

// ───────────── 输入 ─────────────
const canBlow = () => ['play', 'ready', 'practice'].includes(G.screen);
function press(id) {
  if (!canBlow() || (G.demo && G.screen === 'play')) return;
  wake(); G.pressed.add(id);
  if (G.gasp > 0) return;
  setBlow(true);
}
function lift(id) { if (G.pressed.delete(id) && !G.pressed.size) setBlow(false); }
function setBlow(on) {
  if (on) { G.blow = true; G.attack = G.t; G.attackId++; audio.horn.pitch(currentPitch(), 0.004); audio.horn.attack(); }
  else if (G.blow) { G.blow = false; audio?.horn.release(); }
}
const track = $('track');
track.addEventListener('pointerdown', (e) => {
  e.preventDefault(); try { track.setPointerCapture(e.pointerId); } catch { /* 指针已失效 */ }
  if (cfg.mode !== 'tilt') { G.pointer = view.norm(e.clientY); if (cfg.mode === 'touch') G.lead = e.pointerId; }
  if (cfg.mode === 'touch') G.norm = G.pointer; // 触摸：落指即到位
  press(e.pointerId);
});
track.addEventListener('pointermove', (e) => { if (cfg.mode === 'mouse' || (cfg.mode === 'touch' && e.pointerId === G.lead)) G.pointer = view.norm(e.clientY); });
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) track.addEventListener(ev, (e) => lift(e.pointerId));
addEventListener('mousemove', (e) => { if (cfg.mode === 'mouse') G.pointer = view.norm(e.clientY); });
addEventListener('keydown', (e) => {
  if ($('settings').open) return;
  if (['Space', 'KeyZ', 'KeyX'].includes(e.code) && canBlow()) { e.preventDefault(); if (!e.repeat) press(e.code); }
  if (e.code === 'Escape') G.screen === 'play' ? pauseGame() : null;
});
addEventListener('keyup', (e) => lift(e.code));
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('blur', () => { G.pressed.clear(); setBlow(false); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pauseGame(); audio?.horn.release(); } });

const span = () => (G.screen === 'practice' || !G.chart ? [51, 68] : [G.chart.lo, G.chart.hi]);
function currentPitch() {
  const [lo, hi] = span(); const p = lo + (hi - lo) * G.norm;
  return G.judge && G.screen === 'play' ? G.judge.assist(G.t, p) : p;
}

// ───────────── 主循环 ─────────────
function hud(force) {
  const j = G.judge; if (!j) return;
  if (force || G.shown !== j.score) { $('score').textContent = j.score.toLocaleString('en-US'); G.shown = j.score; $('combo').textContent = G.demo ? '示范演奏' : j.combo >= 3 ? `${j.combo} 连` : ''; }
}
/** 平滑过的音频时钟：以 AudioContext 为准，用帧间隔插值，避免 currentTime 的台阶感 */
function songTime(dt) {
  const now = audio.ctx.currentTime;
  if (G.raw === null) G.raw = now; else { G.raw += dt; const e = now - G.raw; G.raw += Math.abs(e) > 0.06 ? e : e * 0.08; }
  return G.raw - G.startAt - audio.latency - cfg.offset / 1000;
}
let last = performance.now();
function frame(ms) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, Math.max(0.001, (ms - last) / 1000)); last = ms; G.clock += dt;
  if (G.playing) G.t = songTime(dt);
  const [lo, hi] = span(); let edge = 0;
  if (G.demo && G.screen === 'play') autoplay(dt, lo, hi);
  else {
    const goal = cfg.mode === 'tilt' ? tilt.value(cfg.range, cfg.invert) : G.pointer;
    G.norm = cfg.mode === 'tilt' ? goal : G.norm + (goal - G.norm) * (1 - Math.exp(-dt * 45));
    if (cfg.mode === 'tilt') edge = goal >= 1 ? 1 : goal <= 0 ? -1 : 0;
  }
  G.pitch = currentPitch();
  if (G.blow) audio.horn.pitch(G.pitch);
  // 气息
  if (G.blow && G.screen !== 'practice') { G.breath -= dt / BREATH; if (G.breath <= 0) { G.breath = 0; G.gasp = 1.1; setBlow(false); audio.gasp(); } }
  else G.breath = Math.min(1, G.breath + dt / 0.9);
  if (G.gasp > 0) { G.gasp -= dt; if (G.gasp <= 0 && G.pressed.size) setBlow(true); }
  let quality = 0;
  if (G.playing) {
    const j = G.judge;
    for (const d of j.update(G.t, dt, G.pitch, G.blow, G.attack)) {
      view.judge(d); G.mood += ((d.pct > 0.42 ? 1 : 0) - G.mood) * 0.22;
      if (d.judge.key === 'perfect') stage.burst(4 + Math.min(10, d.combo)); if (d.pct >= 0.68 && !G.demo) audio.pop(d.combo);
    }
    quality = j.quality; hud();
    $('breath').firstElementChild.style.transform = `scaleX(${G.breath.toFixed(3)})`; $('breath').classList.toggle('low', G.breath < 0.3 || G.gasp > 0);
    $('progress').firstElementChild.style.transform = `scaleX(${Math.min(1, Math.max(0, G.t / G.chart.end)).toFixed(4)})`;
    if (G.t > G.chart.end + 0.6) finish();
  }
  if (G.screen === 'practice') tuner();
  const beat = G.playing || G.screen === 'pause' ? beatAt(G.t) : G.clock * 1.6;
  const menu = G.screen === 'menu' || G.screen === 'result', riff = audio?.horn.on;
  stage.render(dt, { pitch: menu ? (riff ? Math.min(1, Math.max(0, (69 + 12 * Math.log2(audio.horn.f / 440) - 48) / 20)) : 0.5 + 0.2 * Math.sin(G.clock * 0.9)) : G.norm, blow: menu ? !!riff : G.blow, breath: G.breath, gasp: G.gasp > 0, mood: G.mood, beat });
  if (!menu) view.draw({ chart: G.screen === 'play' || G.screen === 'pause' ? G.chart : null, song: G.screen === 'practice' ? { theme: G.song.theme, tonic: 0 } : G.song, now: G.t, clock: G.clock, lo, hi, pitch: G.pitch, blow: G.blow, quality, attackId: G.attackId, labels: cfg.labels, noteIndex: G.judge?.i ?? 0, edge, out: G.gasp > 0 }, dt);
}
/** 时间 → 拍（只给动画用） */
function beatAt(t) {
  const c = G.chart; if (t <= 0) return t * 2; const B = c.bars; let i = 0; while (i < B.length - 2 && B[i + 1] <= t) i++;
  return (i + (t - B[i]) / (B[i + 1] - B[i])) * G.song.meter;
}
function autoplay(dt, lo, hi) {
  const n = G.judge.current; if (!n) return setBlow(false);
  const goal = (pitchAt(n, G.t) - lo) / (hi - lo);
  G.norm = G.t >= n.t0 - 0.03 ? goal : G.norm + (goal - G.norm) * (1 - Math.exp(-dt * 16));
  const on = G.t >= n.t0 - 0.01 && G.t < n.t1 - 0.02;
  if (on && !G.blow) setBlow(true); else if (!on && G.blow) setBlow(false);
}
function tuner() {
  const p = G.pitch, n = Math.round(p), c = Math.round((p - n) * 100);
  $('tuner').textContent = midiName(n); $('cents').textContent = `${c >= 0 ? '+' : '−'}${Math.abs(c)} 音分`;
}

// ───────────── 设置 ─────────────
function radios(box, key, opts, done) {
  $(box).append(...opts.map(([v, label]) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="${key}" id="${key}-${v}" value="${v}"><span>${label}</span>`; l.firstChild.onchange = () => { cfg[key] = v; save(); done?.(); }; return l; }));
}
radios('optMode', 'mode', isTouch ? [['tilt', '体感俯仰'], ['touch', '触摸滑动']] : [['mouse', '鼠标'], ['touch', '触摸滑动']], async () => { wake(); await ensureControl(); $('readyHint').textContent = hint(); syncSettings(); });
radios('optLevel', 'level', Object.entries(LEVELS).map(([k, v]) => [k, v.name]), () => { if (G.judge && !G.demo) G.judge.level = LEVELS[cfg.level]; });
radios('optLabels', 'labels', [['num', '简谱'], ['name', '音名'], ['none', '不显示']]);
for (const [id, key, f] of [['optRange', 'range', (v) => v + '°'], ['optMusic', 'music', (v) => v + '%'], ['optOffset', 'offset', (v) => v + ' ms']])
  $(id).oninput = () => { cfg[key] = Number($(id).value); $(id.replace('opt', 'out')).textContent = f(cfg[key]); save(); applyVolume(); };
$('optInvert').onchange = (e) => { cfg.invert = e.target.checked; save(); };
function syncSettings() {
  for (const k of ['mode', 'level', 'labels']) { const e = $(`${k}-${cfg[k]}`); if (e) e.checked = true; }
  $('optRange').value = cfg.range; $('optMusic').value = cfg.music; $('optOffset').value = cfg.offset; $('optInvert').checked = cfg.invert;
  $('outRange').textContent = cfg.range + '°'; $('outMusic').textContent = cfg.music + '%'; $('outOffset').textContent = cfg.offset + ' ms';
}
const openSettings = () => { syncSettings(); $('settings').showModal(); };

$('btnSettings').onclick = openSettings; document.querySelectorAll('[data-settings]').forEach((b) => (b.onclick = openSettings));
document.querySelectorAll('[data-back]').forEach((b) => (b.onclick = toMenu));
$('btnGo').onclick = () => begin(false); $('btnDemo').onclick = () => begin(true); $('btnAgain').onclick = () => { wake(); begin(false); };
$('btnPause').onclick = pauseGame; $('btnResume').onclick = resumeGame; $('btnRetry').onclick = async () => { await audio.ctx.resume(); begin(G.demo); };
$('btnPractice').onclick = async () => { wake(); audio.cancelRiff(); immersive(); if (!(await ensureControl())) return; tilt.calibrate(); resetBody(); view.reset(); G.judge = null; show('practice'); toast(hint(), 5000); };
$('btnCal').onclick = () => { tilt.calibrate(); audio.ui(); };
$('tagline').textContent = { tilt: '抬手机变高音，放平变低音，按住屏幕就吹', touch: '手指上下滑动变音高，按住就吹', mouse: '鼠标上下变音高，按住左键或空格就吹' }[cfg.mode];

function resize() { const w = innerWidth, h = innerHeight; stage.resize(w, h); view.resize(w, h); }
addEventListener('resize', resize); resize();
songCards(); show('menu'); requestAnimationFrame(frame);
window.game = { G, cfg, tilt, view, stage, get audio() { return audio; } }; // 调试用
