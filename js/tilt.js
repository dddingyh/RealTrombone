// 手机俯仰角 → 音高。
//
// 不直接用 beta/gamma：横屏时 gamma 只有 ±90° 且会突跳，欧拉角还会互相串扰。
// 做法是把姿态还原成「重力方向在屏幕坐标系里的分量」，再求绕屏幕水平轴的转角：
//   0° = 屏幕平放朝上，90° = 屏幕竖直。横屏竖屏同一公式，且只依赖重力，不会漂移。
const RAD = Math.PI / 180;

/** 由 deviceorientation 的 beta/gamma 求「上」方向在设备坐标系中的单位向量 */
export function upFromEuler(beta, gamma) {
  const b = beta * RAD, g = gamma * RAD;
  return [-Math.cos(b) * Math.sin(g), Math.sin(b), Math.cos(b) * Math.cos(g)];
}
/** 俯仰角（度）。手机几乎侧立（水平轴与重力平行）时无定义，返回 null */
export function pitchAngle([x, y, z], screenAngle) {
  const a = screenAngle * RAD;
  const v = x * Math.sin(a) + y * Math.cos(a); // 屏幕「上」轴上的分量
  return Math.hypot(v, z) < 0.25 ? null : Math.atan2(v, z) / RAD;
}
export const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;

/** One Euro 滤波：手稳时滤掉抖动，动得快时几乎不延迟 */
export class OneEuro {
  constructor(minCut = 2.2, beta = 0.12) { this.minCut = minCut; this.beta = beta; this.reset(); }
  reset() { this.x = null; this.v = 0; }
  next(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    dt = Math.min(0.1, Math.max(0.001, dt));
    const k = (fc) => 1 / (1 + 1 / (2 * Math.PI * fc * dt));
    this.v += ((x - this.x) / dt - this.v) * k(1.5);
    this.x += (x - this.x) * k(this.minCut + this.beta * Math.abs(this.v));
    return this.x;
  }
}

const screenAngle = () => (screen.orientation?.angle ?? ((window.orientation ?? 0) + 360) % 360);
const isIOS = () => /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export class Tilt {
  constructor() { this.angle = null; this.neutral = null; this.filter = new OneEuro(); this.lastEvt = 0; this.src = null; }
  /** 作为 claude.ai Artifact 运行时，外层页面另有一道 motion 授权。提前查好状态，
   *  这样 iOS 的 requestPermission 能紧跟在用户手势之后调用。普通网页里直接跳过。 */
  async prepare() {
    try {
      this.host = (await window.claude?.use?.('permissions')) || null;
      this.hostState = this.host?.state ? await this.host.state('motion') : null;
    } catch { this.host = null; }
  }
  static supported() { return 'DeviceOrientationEvent' in window || 'DeviceMotionEvent' in window; }

  /** 必须在用户手势里调用。返回 'ok' | 'denied' | 'silent' | 'unsupported' | 'retry' */
  async enable() {
    if (this.live) return 'ok';
    if (!Tilt.supported()) return 'unsupported';
    let asked = false;
    if (this.host) {
      if (this.hostState === 'unavailable') return 'silent';
      if (this.hostState !== 'granted') {
        asked = true;
        try { await this.host.request(['motion']); this.hostState = 'granted'; } catch { return 'denied'; }
      }
    }
    const E = [window.DeviceOrientationEvent, window.DeviceMotionEvent].find((x) => x?.requestPermission);
    if (E) {
      try { if ((await E.requestPermission()) === 'denied') return 'denied'; } // 新版 Chromium 可能回 'prompt'，以实际有无数据为准
      catch { return asked ? 'retry' : 'denied'; } // 弹过一次外层授权后手势已失效，需要再点一次
    }
    this.#listen();
    for (let i = 0; i < 15 && !this.live; i++) await new Promise((r) => setTimeout(r, 100));
    return this.live ? 'ok' : 'silent';
  }
  get live() { return performance.now() - this.lastEvt < 1000 && this.angle !== null; }

  #listen() {
    if (this.bound) return;
    this.bound = true;
    window.addEventListener('deviceorientation', (e) => {
      if (e.beta === null || e.gamma === null) return;
      this.src = 'orientation';
      this.#feed(upFromEuler(e.beta, e.gamma));
    });
    // 少数机型没有 deviceorientation，退而用加速度计里的重力
    window.addEventListener('devicemotion', (e) => {
      if (this.src === 'orientation') return;
      const g = e.accelerationIncludingGravity;
      if (!g || g.x === null) return;
      const s = (isIOS() ? -1 : 1) / (Math.hypot(g.x, g.y, g.z) || 1);
      this.#feed([g.x * s, g.y * s, g.z * s]);
    });
    const turned = () => { this.filter.reset(); this.onturn?.(); };
    screen.orientation?.addEventListener?.('change', turned);
    window.addEventListener('orientationchange', turned);
  }
  #feed(up) {
    const a = pitchAngle(up, screenAngle());
    if (a === null) return;
    const now = performance.now(), dt = (now - this.lastEvt) / 1000;
    this.lastEvt = now;
    // 在上一个值附近展开，避免 ±180° 处跳变
    const prev = this.filter.x;
    this.angle = this.filter.next(prev === null ? a : prev + wrap(a - prev), dt);
    if (this.neutral === null) this.neutral = this.angle;
  }
  calibrate() { if (this.angle !== null) this.neutral = this.angle; }
  /** 0..1，0.5 为校准姿势；range 是覆盖整个音域所需的角度 */
  value(range, invert) {
    if (this.angle === null) return 0.5;
    const d = wrap(this.angle - this.neutral) * (invert ? -1 : 1);
    return Math.min(1, Math.max(0, 0.5 + d / range));
  }
}
