// 低多边形 3D 舞台：布景、长号手、观众。全部由代码生成几何体。
import * as T from '../vendor/three.module.min.js';

export const THEMES = {
  dawn: { sky: ['#2f7f9e', '#ffd9a0'], sun: '#fff3c9', ground: '#5b8f5a', hills: ['#3c7a72', '#5a9c84', '#e88d67'], coat: '#b8322a', hat: 'wig', note: ['#ffd23f', '#ee4b2b'], prop: 'trees' },
  dusk: { sky: ['#123c4a', '#f2894f'], sun: '#ffe08a', ground: '#3a3f4b', hills: ['#1f4a55', '#7d4a4a', '#c0603f'], coat: '#f4efe2', hat: 'boater', note: ['#ffe27a', '#ff6f59'], prop: 'houses' },
  snow: { sky: ['#0e2038', '#5f8fb0'], sun: '#f4f7ff', ground: '#dfeaf2', hills: ['#b9d0e0', '#89abc4', '#4d7492'], coat: '#1f6b52', hat: 'beanie', note: ['#ffffff', '#ff5d6c'], prop: 'firs', fall: '#ffffff' },
  river: { sky: ['#4aa3cf', '#e9f3e4'], sun: '#ffffff', ground: '#7fb069', hills: ['#6d9dc5', '#4f86a8', '#8fbf9f'], coat: '#22305c', hat: 'tophat', note: ['#fff1b8', '#ff7a59'], prop: 'castle', water: '#2f78b7' },
  banana: { sky: ['#ff8552', '#ffe066'], sun: '#fffbe0', ground: '#e8b23a', hills: ['#f2694b', '#d9483b', '#2a9d8f'], coat: '#0f8b8d', hat: 'banana', note: ['#fffdf0', '#d7263d'], prop: 'palms' },
  cave: { sky: ['#0d1a1e', '#2d5a4c'], sun: '#ffb347', ground: '#2c3a3a', hills: ['#1d2f33', '#27433f', '#16262b'], coat: '#6b3e26', hat: 'horns', note: ['#c8ff6b', '#ff7b25'], prop: 'crystals', fall: '#ffb347' },
};

const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...o });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, typeof m === 'string' ? mat(m) : m); o.position.set(x, y, z); return o; };
const cone = (r, h, s = 5) => new T.ConeGeometry(r, h, s);
const cyl = (a, b, h, s = 6) => new T.CylinderGeometry(a, b, h, s);
const box = (x, y, z) => new T.BoxGeometry(x, y, z);
const ico = (r, d = 0) => new T.IcosahedronGeometry(r, d);
const V = (x, y, z) => new T.Vector3(x, y, z);
/** 固定种子随机数，布景每次一致 */
const rng = (s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
/** 顶点随机扰动，做出不规则切面 */
function rough(g, k, r) {
  const p = g.attributes.position, seen = new Map();
  for (let i = 0; i < p.count; i++) {
    const key = [p.getX(i), p.getY(i), p.getZ(i)].map((v) => v.toFixed(3)).join();
    if (!seen.has(key)) seen.set(key, [(r() - 0.5) * k, (r() - 0.5) * k, (r() - 0.5) * k]);
    const d = seen.get(key); p.setXYZ(i, p.getX(i) + d[0], p.getY(i) + d[1], p.getZ(i) + d[2]);
  }
  g.computeVertexNormals(); return g;
}
const tube = (pts, r, m) => new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'catmullrom', 0.2), pts.length * 5, r, 6), m);
/** 让一根单位长圆柱连接 a、b 两点 */
const UP = V(0, 1, 0), tmp = V(0, 0, 0);
function limb(o, a, b) {
  tmp.subVectors(b, a); const l = tmp.length();
  o.position.copy(a).addScaledVector(tmp, 0.5); o.scale.set(1, l, 1);
  o.quaternion.setFromUnitVectors(UP, tmp.divideScalar(l || 1));
}

const HATS = {
  wig(g) { const m = mat('#f3efe6'); for (const [x, y, z, r] of [[-0.12, 0.45, 0, 0.42], [-0.42, 0.2, 0.25, 0.28], [-0.42, 0.2, -0.25, 0.28], [-0.5, -0.15, 0.27, 0.22], [-0.5, -0.15, -0.27, 0.22], [0.16, 0.5, 0.18, 0.24], [0.16, 0.5, -0.18, 0.24]]) g.add(mesh(ico(r), m, x, y, z)); },
  boater(g) { g.add(mesh(cyl(0.7, 0.7, 0.07, 9), '#f5dc9a', -0.05, 0.46), mesh(cyl(0.42, 0.42, 0.3, 9), '#f5dc9a', -0.05, 0.62), mesh(cyl(0.435, 0.435, 0.11, 9), '#c0392b', -0.05, 0.55)); },
  tophat(g) { g.add(mesh(cyl(0.66, 0.66, 0.06, 8), '#1b1b26', -0.05, 0.46), mesh(cyl(0.46, 0.38, 0.72, 8), '#1b1b26', -0.05, 0.82), mesh(cyl(0.4, 0.4, 0.12, 8), '#c9a227', -0.05, 0.56)); const s = mat('#3a2a20'); for (const z of [0.13, -0.13]) { const c = mesh(cone(0.08, 0.34, 4), s, 0.5, -0.12, z * 1.5); c.rotation.x = z > 0 ? 1.4 : -1.4; g.add(c); } },
  beanie(g) { g.add(mesh(new T.SphereGeometry(0.57, 7, 4, 0, 6.3, 0, 1.5), '#d63c4a', -0.05, 0.14), mesh(cyl(0.6, 0.6, 0.17, 9), '#ffffff', -0.05, 0.22), mesh(ico(0.17), '#ffffff', -0.05, 0.8)); },
  banana(g) { const m = mat('#ffd92e'); for (const a of [0, 1.25, 2.5, 3.75, 5]) { const p = tube([[0, 0.62, 0], [0.3, 0.6, 0], [0.55, 0.35, 0], [0.62, 0.05, 0]], 0.1, m); p.rotation.y = a; g.add(p); } g.add(mesh(cyl(0.06, 0.12, 0.35, 5), '#8a6a1f', 0, 0.76)); },
  horns(g) { const m = mat('#efe3c2'); for (const s of [1, -1]) { const h = mesh(cone(0.14, 0.6, 5), m, -0.02, 0.5, 0.36 * s); h.rotation.x = 0.5 * s; g.add(h); } const c = mesh(cyl(0.4, 0.5, 0.2, 6), '#e0a526', -0.05, 0.46); g.add(c); for (let i = 0; i < 6; i++) g.add(mesh(cone(0.09, 0.24, 4), '#e0a526', -0.05 + Math.cos(i * 1.047) * 0.36, 0.64, Math.sin(i * 1.047) * 0.36)); },
};

class Player {
  constructor() {
    const root = this.root = new T.Group();
    this.coat = mat('#b8322a'); this.skin = mat('#f2b48c'); const brass = mat('#f0b429', { metalness: 0.55, roughness: 0.32, emissive: '#5a3500', emissiveIntensity: 0.5 });
    const dark = mat('#1d2430'), white = mat('#ffffff');
    this.body = new T.Group(); root.add(this.body);
    this.body.add(mesh(cyl(0.45, 0.85, 1.7, 7), this.coat, 0, 0.55), mesh(cyl(0.88, 0.8, 0.9, 7), dark, 0, -0.65));
    const shirt = mesh(cyl(0.2, 0.42, 1.3, 4), white, 0.36, 0.62, 0.12); shirt.rotation.z = 0.24; this.body.add(shirt);
    for (const s of [1, -1]) { const b = mesh(cone(0.13, 0.24, 4), '#e63946', 0.47, 1.24, 0.12 + 0.13 * s); b.rotation.x = -s * 1.57; this.body.add(b); }
    for (const y of [0.75, 0.4]) this.body.add(mesh(ico(0.06), brass, 0.72 - y * 0.18, y, 0.14));
    // 头
    this.head = new T.Group(); this.head.position.set(0.12, 1.85, 0); root.add(this.head);
    const skull = mesh(ico(0.58, 1), this.skin); skull.scale.set(0.95, 1.05, 0.9); this.head.add(skull);
    const nose = mesh(cone(0.12, 0.32, 4), '#e8916b', 0.62, 0.04, 0); nose.rotation.z = -1.35; this.head.add(nose);
    this.eyes = []; this.brows = [];
    for (const s of [1, -1]) {
      const e = new T.Group(); e.position.set(0.46, 0.18, 0.22 * s); e.add(mesh(ico(0.13, 1), white), mesh(ico(0.07, 1), dark, 0.09, 0, 0.02)); this.head.add(e); this.eyes.push(e);
      const b = mesh(box(0.09, 0.055, 0.24), '#5b3a21', 0.52, 0.38, 0.22 * s); this.head.add(b); this.brows.push(b);
      this.head.add(mesh(ico(0.13), this.skin, -0.05, 0, 0.53 * s));
    }
    this.cheekMat = mat('#f2a07c');
    this.cheeks = [1, -1].map((s) => { const c = mesh(ico(0.2, 1), this.cheekMat, 0.38, -0.17, 0.24 * s); this.head.add(c); return c; });
    this.hat = new T.Group(); this.head.add(this.hat);
    // 长号：原点在吹嘴，+x 向前
    const h = this.horn = new T.Group(); h.position.set(0.72, -0.22, 0); this.head.add(h);
    const mp = mesh(cone(0.11, 0.22, 7), brass, 0.02); mp.rotation.z = 1.57; h.add(mp);
    const Z = 0.0, gap = -0.36;
    h.add(tube([[0, 0, Z], [1.9, 0, Z]], 0.035, mat('#dfe6ea', { metalness: 0.5, roughness: 0.3 })), tube([[0.25, gap, Z], [1.9, gap, Z]], 0.035, mat('#dfe6ea', { metalness: 0.5, roughness: 0.3 })));
    h.add(tube([[0.25, gap, Z], [-0.2, gap, 0.12], [-0.95, gap + 0.02, 0.42], [-1.25, gap + 0.2, 0.46], [-1.22, 0.3, 0.46], [-0.9, 0.42, 0.44], [0.1, 0.4, 0.38], [0.9, 0.4, 0.34]], 0.055, brass));
    const bellPts = [[0.055, 0], [0.075, 0.25], [0.11, 0.5], [0.18, 0.72], [0.32, 0.88], [0.56, 0.98], [0.53, 0.985], [0.28, 0.86], [0.1, 0.6]].map(([r, y]) => new T.Vector2(r, y));
    this.bell = mesh(new T.LatheGeometry(bellPts, 9), brass, 0.85, 0.4, 0.34); brass.side = T.DoubleSide; this.bell.rotation.z = -Math.PI / 2; h.add(this.bell);
    const brace = mesh(cyl(0.03, 0.03, 0.8, 5), brass, 0.3, 0.02, 0.2); brace.rotation.x = 0.42; h.add(brace);
    const s = this.slide = new T.Group(); h.add(s);
    s.add(tube([[0.45, 0, Z], [2.0, 0, Z], [2.2, -0.05, Z], [2.28, gap / 2, Z], [2.2, gap + 0.05, Z], [2.0, gap, Z], [0.45, gap, Z]], 0.055, brass), mesh(cyl(0.035, 0.035, 0.36, 5), brass, 0.55, gap / 2, Z), mesh(ico(0.07), brass, 2.32, gap / 2, Z));
    // 手臂
    this.arms = [0, 1].map(() => [mesh(cyl(0.13, 0.16, 1, 6), this.coat), mesh(cyl(0.1, 0.13, 1, 6), this.coat), mesh(ico(0.16), this.skin)]);
    root.add(...this.arms.flat());
    this.k = { slide: 0.5, tilt: 0, puff: 0, blink: 2 };
  }
  dress(th) { this.coat.color.set(th.coat); this.hat.clear(); HATS[th.hat](this.hat); }
  update(dt, t, s) {
    const k = this.k, ease = (a, b, r) => a + (b - a) * (1 - Math.exp(-dt * r));
    k.slide = ease(k.slide, 1 - s.pitch, 22); k.tilt = ease(k.tilt, (s.pitch - 0.45) * 0.8, 12); k.puff = ease(k.puff, s.blow ? 1 : 0, 18);
    const beat = Math.exp(-((s.beat % 1 + 1) % 1) * 4), shake = s.blow ? Math.sin(t * 48) * 0.012 : 0;
    this.root.rotation.z = -k.tilt * 0.15; this.body.scale.y = 1 + 0.03 * beat; this.root.position.y = this.baseY + 0.05 * beat;
    this.head.rotation.z = k.tilt; this.head.position.x = 0.12 + shake;
    this.slide.position.x = k.slide * 1.15;
    const p = k.puff * (1 + shake * 6);
    this.cheeks.forEach((c) => c.scale.setScalar(0.85 + p * 0.75));
    this.cheekMat.color.set('#f2a07c').lerp(new T.Color('#f0402c'), k.puff * (0.35 + 0.65 * (1 - s.breath)));
    this.bell.scale.set(1 + p * 0.07, 1, 1 + p * 0.07);
    k.blink -= dt; if (k.blink < 0) k.blink = 1.5 + Math.random() * 3;
    const shut = s.gasp ? 0.25 : k.blink < 0.12 ? 0.1 : 1;
    this.eyes.forEach((e) => e.scale.set(1, shut * (1 + k.puff * 0.25), 1));
    this.brows.forEach((b, i) => { b.position.y = 0.36 + k.puff * 0.09 + (s.mood < 0.4 ? -0.04 : 0); b.rotation.x = (i ? 1 : -1) * (s.mood < 0.4 ? -0.4 : 0.25); });
    // 手的位置从长号局部坐标换算到 root 空间
    this.root.updateMatrixWorld(true);
    const loc = (x, y, z) => this.root.worldToLocal(this.horn.localToWorld(V(x, y, z)));
    const right = loc(0.55 + k.slide * 1.15, -0.2, 0.06), left = loc(0.3, -0.12, 0.14);
    [[V(0.1, 1.1, -0.5), right, V(0.1, -0.75, -0.35)], [V(0.1, 1.1, 0.5), left, V(0, -0.6, 0.35)]].forEach(([a, b, bend], i) => {
      const mid = a.clone().lerp(b, 0.5).addScaledVector(bend, Math.max(0.12, 0.62 - a.distanceTo(b) * 0.24));
      const [u, f, hand] = this.arms[i]; limb(u, a, mid); limb(f, mid, b); hand.position.copy(b);
    });
  }
}

export class Stage {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(1.75, devicePixelRatio || 1));
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(40, 1, 0.1, 120);
    this.hemi = new T.HemisphereLight('#ffffff', '#445566', 1.7); this.sunL = new T.DirectionalLight('#ffffff', 2.4); this.sunL.position.set(4, 7, 8);
    this.scene.add(this.hemi, this.sunL);
    this.player = new Player(); this.scene.add(this.player.root);
    this.set = new T.Group(); this.scene.add(this.set);
    this.#crowd(); this.#confetti(); this.excite = 0.5; this.t = 0; this.place = 'play';
  }
  #crowd() {
    const n = this.n = 34, r = rng(77), pal = ['#e4572e', '#17bebb', '#ffc914', '#f7f3e3', '#76b041', '#ef8bb0', '#3d5a80'];
    const m = mat('#ffffff');
    this.crowd = new T.InstancedMesh(new T.DodecahedronGeometry(0.42), m, n); this.ears = new T.InstancedMesh(cone(0.13, 0.36, 4), m, n * 2);
    this.fans = [...Array(n)].map((_, i) => {
      const row = i % 2, c = new T.Color(pal[r() * pal.length | 0]).multiplyScalar(row ? 0.8 : 0.6);
      this.crowd.setColorAt(i, c); this.ears.setColorAt(i * 2, c); this.ears.setColorAt(i * 2 + 1, c);
      return { x: ((i + r() * 0.5) / n - 0.5) * 16, z: row ? 2.3 : 3.3, y: row ? -1.75 : -1.7, ph: r() * 0.25, s: 0.85 + r() * 0.35, ear: r() };
    });
    this.crowd.frustumCulled = this.ears.frustumCulled = false;
    this.scene.add(this.crowd, this.ears);
  }
  #confetti() {
    const n = 140; this.conf = new T.InstancedMesh(new T.TetrahedronGeometry(0.11), mat('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.15 }), n);
    this.bits = [...Array(n)].map(() => ({ life: 0, p: V(0, -50, 0), v: V(0, 0, 0), r: Math.random() * 6 })); this.nextBit = 0; this.conf.frustumCulled = false;
    this.bits.forEach((_, i) => this.conf.setColorAt(i, new T.Color('#fff'))); this.scene.add(this.conf);
  }
  setTheme(name) {
    if (this.theme === name) return;
    this.theme = name; const th = THEMES[name], r = rng(name.length * 991 + name.charCodeAt(0)), S = this.set;
    S.traverse((o) => { o.geometry?.dispose(); o.material?.dispose?.(); }); S.clear(); this.anim = [];
    const c = document.createElement('canvas'); c.width = 4; c.height = 256; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, th.sky[0]); gr.addColorStop(0.72, th.sky[1]); gr.addColorStop(1, th.sky[1]); g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
    this.scene.background?.dispose?.(); this.scene.background = new T.CanvasTexture(c); this.scene.background.colorSpace = T.SRGBColorSpace;
    this.scene.fog = new T.Fog(th.sky[1], 14, 62);
    const night = name === 'cave' || name === 'snow';
    this.hemi.intensity = night ? 1.5 : 1.9; this.hemi.color.set(night ? '#cfe4ff' : '#fff6e6'); this.hemi.groundColor.set(th.ground);
    this.sunL.color.set(name === 'cave' ? '#ffd9a0' : '#fff4dd'); this.sunL.intensity = night ? 1.9 : 2.5;
    const add = (o) => { S.add(o); return o; };
    const sun = add(mesh(ico(3.4, 1), new T.MeshBasicMaterial({ color: th.sun, fog: false }), 13, 10, -46)); this.anim.push((t, b) => { sun.rotation.z = t * 0.1; sun.scale.setScalar(1 + 0.05 * b); });
    if (name === 'cave') sun.position.set(12, 3, -30), sun.scale.setScalar(0.6);
    // 地面
    const gg = rough(new T.PlaneGeometry(90, 50, 26, 14), 0.45, r); const ground = add(new T.Mesh(gg, mat(th.ground))); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -2, -20);
    add(mesh(cyl(3.4, 3.9, 0.5, 9), name === 'cave' ? '#4a5553' : '#8a5a3c', 0, -1.75, -0.2)).scale.x = 3.4; // 舞台
    // 三层山
    th.hills.forEach((col, L) => { for (let i = 0; i < 9; i++) {
      const h = (9 - L * 2.2) * (0.6 + r() * 0.7), z = -40 + L * 8;
      const m = mesh(rough(cone(h * (0.75 + r() * 0.4), h, 5 + (r() * 3 | 0)), 0.5, r), col, (i - 4) * (9.5 - L * 1.2) + r() * 5, h / 2 - 2.3, z); m.rotation.y = r() * 6; add(m);
      if (name === 'snow' || (name === 'river' && L === 0)) add(mesh(cone(h * 0.27, h * 0.33, 5), '#ffffff', m.position.x, h - 2.3 - h * 0.1, z));
    } });
    if (name === 'cave') for (let i = 0; i < 24; i++) { const h = 2 + r() * 4.5, k = add(mesh(rough(cone(0.5 + r(), h, 5), 0.25, r), th.hills[i % 3], (r() - 0.5) * 36, 9.5 - h / 2, -8 - r() * 16)); k.rotation.x = Math.PI; }
    this.#props(th, r, add);
    if (th.fall) {
      const n = 90, im = new T.InstancedMesh(new T.OctahedronGeometry(0.07), new T.MeshBasicMaterial({ color: th.fall }), n), o = new T.Object3D(); im.frustumCulled = false; add(im);
      const P = [...Array(n)].map(() => [(r() - 0.5) * 26, r() * 12, -r() * 16, 0.5 + r()]), dir = name === 'cave' ? 1 : -1;
      this.anim.push((t) => { P.forEach((p, i) => { o.position.set(p[0] + Math.sin(t * p[3] + i) * 0.5, ((p[1] + dir * t * p[3] * 0.8) % 12 + 12) % 12 - 2, p[2]); o.rotation.set(t * p[3], t, 0); o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.instanceMatrix.needsUpdate = true; });
    }
    this.player.dress(th);
    for (const b of this.bits) b.life = 0;
    this.pal = [...th.note, th.coat, '#ffffff'].map((x) => new T.Color(x));
  }
  #props(th, r, add) {
    const sway = (o, k = 0.05, sy = 0.07) => { const p = r() * 0.4, y = o.scale.y; this.anim.push((t, b) => { o.rotation.z = Math.sin(t * 1.4 + p * 9) * k; o.scale.y = y * (1 + sy * b); }); };
    const spot = (i, n, near = -6, far = -17) => [((i + 0.2 + r() * 0.6) / n - 0.5) * 32, near + (far - near) * r()];
    const tree = (x, z, leaf, trunk, fir) => { const g = new T.Group(); g.position.set(x, -2, z); g.scale.setScalar(0.8 + r() * 0.8); g.add(mesh(cyl(0.13, 0.2, 1, 5), trunk, 0, 0.5));
      if (fir) [0, 1, 2].forEach((k) => g.add(mesh(cone(1.05 - k * 0.27, 1.2, 6), k === 2 ? '#ffffff' : leaf, 0, 1.4 + k * 0.72))); else g.add(mesh(rough(ico(0.95), 0.3, r), leaf, 0, 1.8), mesh(rough(ico(0.6), 0.2, r), leaf, 0.6, 1.4, 0.3)); add(g); sway(g); };
    const P = {
      trees: () => { for (let i = 0; i < 16; i++) { const [x, z] = spot(i, 16); tree(x, z, ['#d96c3f', '#3f8f63', '#e0a030', '#2f7a5c'][i % 4], '#6b4630'); } },
      firs: () => { for (let i = 0; i < 18; i++) { const [x, z] = spot(i, 18); tree(x, z, ['#1f5a4a', '#2c6f58'][i % 2], '#5a3d2a', true); } },
      houses: () => { for (let i = 0; i < 13; i++) {
        const [x] = spot(i, 13), z = -9 - r() * 5, w = 1.7 + r() * 0.9, h = 2.4 + r() * 2.8, g = new T.Group(); g.position.set(x, -2, z); g.add(mesh(box(w, h, 1.8), ['#e07a5f', '#81b29a', '#f2cc8f', '#6d6875', '#3d8f9b'][i % 5], 0, h / 2));
        const roof = mesh(cone(w * 0.85, 0.9, 4), '#3b2f3a', 0, h + 0.45); roof.rotation.y = Math.PI / 4; g.add(roof);
        const lit = new T.MeshBasicMaterial({ color: '#ffe9a0' }); for (let a = 0; a < 2; a++) for (let b = 0.8; b < h - 0.4; b += 1) if (r() > 0.25) g.add(mesh(box(0.34, 0.5, 0.05), lit, (a - 0.5) * w * 0.5, b, 0.93));
        g.add(mesh(box(w * 1.1, 0.09, 0.4), '#2b2b38', 0, 1.45, 1)); add(g); sway(g, 0.012, 0.05); } },
      castle: () => {
        const w = add(new T.Mesh(rough(new T.PlaneGeometry(70, 9, 30, 5), 0.5, r), mat(th.water, { roughness: 0.25, metalness: 0.2 }))); w.rotation.x = -Math.PI / 2; w.position.set(0, -1.35, -9);
        this.anim.push((t) => { w.position.x = Math.sin(t * 0.5) * 1.2; w.position.y = -1.35 + Math.sin(t) * 0.05; });
        const g = new T.Group(); g.position.set(7, -1.8, -19); for (const [x, h, R] of [[-2.4, 4, 0.7], [0, 6, 0.95], [2.2, 4.6, 0.75], [4, 3.4, 0.6]]) g.add(mesh(cyl(R, R * 1.1, h, 7), '#f6efe0', x, h / 2), mesh(cone(R * 1.45, 1.7, 7), '#3f6fa8', x, h + 0.85)); g.add(mesh(box(6.6, 2.4, 1.2), '#eadfc8', 0.8, 1.2)); add(g);
        for (let i = 0; i < 9; i++) { const [x] = spot(i, 9); tree(x, -15 - r() * 2, ['#4f9d69', '#3b8258'][i % 2], '#6b4630'); }
        for (let i = 0; i < 3; i++) { const b = new T.Group(); b.add(mesh(cone(0.55, 1.5, 4), '#ffffff', 0, 0.95), mesh(cyl(0.7, 0.4, 0.35, 5), '#c8553d', 0, 0.1)); add(b); this.anim.push((t) => { b.position.set(((t * 0.5 + i * 9) % 30) - 15, -1.15 + Math.sin(t * 1.5 + i) * 0.06, -8.5 - i); b.rotation.z = Math.sin(t * 1.3 + i) * 0.09; }); } },
      palms: () => { for (let i = 0; i < 10; i++) { const [x, z] = spot(i, 10, -5, -13), g = new T.Group(), h = 2.6 + r() * 1.8; g.position.set(x, -2, z); g.add(tube([[0, 0, 0], [0.12, h * 0.5, 0], [0.4, h, 0]], 0.14, mat('#9a5b34')));
        for (let k = 0; k < 6; k++) { const f = mesh(cone(0.32, 1.7, 3), ['#1f9e89', '#2cb67d'][k % 2]), w = new T.Group(); f.position.set(0.75, -0.18, 0); f.rotation.z = -1.95; f.scale.z = 0.35; w.add(f); w.position.set(0.4, h, 0); w.rotation.y = k * 1.05; g.add(w); }
        const bn = tube([[0, 0, 0], [0.18, -0.25, 0], [0.12, -0.55, 0]], 0.09, mat('#ffd92e')); bn.position.set(0.45, h - 0.1, 0.2); g.add(bn); add(g); sway(g, 0.07); } },
      crystals: () => { for (let i = 0; i < 20; i++) { const [x, z] = spot(i, 20, -5, -16), col = ['#6be3c4', '#ff8a3d', '#b7f26b'][i % 3], h = 0.6 + r() * 1.5, m = mat(col, { emissive: col, emissiveIntensity: 0.45 }), g = new T.Group(); g.position.set(x, -1.8, z);
        for (let k = 0; k < 3; k++) { const o = mesh(new T.OctahedronGeometry(0.4), m, (k - 1) * 0.4, h * 0.3, r() * 0.3); o.scale.set(0.8, h * (k === 1 ? 1.7 : 1), 0.8); o.rotation.z = (1 - k) * 0.35; g.add(o); } add(g); this.anim.push((t, b) => { m.emissiveIntensity = 0.3 + 0.7 * b; }); } },
    };
    P[th.prop]();
  }
  resize(w, h) {
    this.r.setSize(w, h, false); this.cam.aspect = w / h;
    this.cam.position.set(0, 1.6, 11); this.cam.lookAt(0, 1.35, 0); this.cam.updateProjectionMatrix();
    this.halfW = 11 * Math.tan((20 * Math.PI) / 180) * this.cam.aspect; this.layout(this.place);
  }
  /** place: 'menu' 时人物是主角；'play' 时退到左下角给谱面让位 */
  layout(place) {
    this.place = place; const wide = this.cam.aspect > 1.05, W = this.halfW, p = this.player.root, menu = place === 'menu';
    const s = menu ? (wide ? Math.min(1.45, W / 4.6) : Math.min(1.15, W / 1.95)) : wide ? Math.min(0.95, W / 6.5) : Math.min(0.72, W / 2.8);
    p.scale.setScalar(s); p.rotation.y = -0.38;
    p.position.set(menu ? (wide ? -W * 0.62 : -W * 0.42) : -W * (wide ? 0.74 : 0.6), 0, 0.4);
    this.player.baseY = menu ? (wide ? -0.35 : 1.45) : -0.75 + s * 0.35;
  }
  /** 从长号喇叭口喷出彩纸 */
  burst(n = 10) {
    const o = this.player.bell.localToWorld(V(0, 1, 0));
    for (let i = 0; i < n; i++) { const k = this.nextBit++ % this.bits.length, b = this.bits[k]; b.life = 1.1 + Math.random() * 0.5; b.p.copy(o); b.v.set(2 + Math.random() * 4, 1.5 + Math.random() * 4, (Math.random() - 0.3) * 3); this.conf.setColorAt(k, this.pal[k % this.pal.length]); }
    this.conf.instanceColor.needsUpdate = true;
  }
  render(dt, s) {
    this.t += dt; const beat = Math.exp(-((s.beat % 1 + 1) % 1) * 5);
    this.excite += (s.mood - this.excite) * Math.min(1, dt * 1.5);
    this.anim?.forEach((f) => f(this.t, beat));
    this.player.update(dt, this.t, s);
    const o = this.o ??= new T.Object3D();
    this.fans.forEach((f, i) => {
      const j = Math.abs(Math.sin((s.beat + f.ph) * Math.PI)) * (0.08 + this.excite * 0.42), lean = Math.sin((s.beat * 0.5 + f.ph) * Math.PI * 2) * 0.22 * this.excite;
      const x = f.x, y = f.y + j, S = f.s;
      o.position.set(x, y, f.z); o.rotation.set(0, i, lean); o.scale.setScalar(S); o.updateMatrix(); this.crowd.setMatrixAt(i, o.matrix);
      for (const e of [0, 1]) { o.position.set(x + (e - 0.5) * 0.42 * S - lean * 0.4, y + 0.44 * S, f.z); o.rotation.set(0, 0, lean - (e - 0.5) * 0.7); o.scale.set(S, S * (0.6 + f.ear), S); o.updateMatrix(); this.ears.setMatrixAt(i * 2 + e, o.matrix); }
    });
    this.crowd.instanceMatrix.needsUpdate = this.ears.instanceMatrix.needsUpdate = true;
    this.bits.forEach((b, i) => { b.life -= dt; b.v.y -= dt * 7; b.v.multiplyScalar(1 - dt * 0.8); b.p.addScaledVector(b.v, dt); o.position.copy(b.p); o.rotation.set(b.r + this.t * 6, this.t * 4 + i, 0); o.scale.setScalar(b.life > 0 ? Math.min(1.3, b.life * 2) : 0); o.updateMatrix(); this.conf.setMatrixAt(i, o.matrix); });
    this.conf.instanceMatrix.needsUpdate = true;
    this.r.render(this.scene, this.cam);
  }
}
