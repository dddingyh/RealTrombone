import test from 'node:test';
import assert from 'node:assert/strict';
import { upFromEuler, pitchAngle, OneEuro, wrap } from '../js/tilt.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ≉ ${b}`);

// 独立参照：按 W3C 规范构造 R = Rz(α)·Rx(β)·Ry(γ)，第三行即世界「上」在设备系的分量
const mul = (A, B) => A.map((r) => B[0].map((_, j) => r.reduce((s, x, k) => s + x * B[k][j], 0)));
function R(al, be, ga) {
  const [a, b, g] = [al, be, ga].map((d) => (d * Math.PI) / 180), { cos: c, sin: s } = Math;
  return mul(mul([[c(a), -s(a), 0], [s(a), c(a), 0], [0, 0, 1]], [[1, 0, 0], [0, c(b), -s(b)], [0, s(b), c(b)]]), [[c(g), 0, s(g)], [0, 1, 0], [-s(g), 0, c(g)]]);
}
test('重力向量与 W3C 旋转矩阵一致', () => {
  for (const [a, b, g] of [[0, 0, 0], [30, 45, 20], [200, -70, -80], [10, 170, 60]]) upFromEuler(b, g).forEach((v, i) => near(v, R(a, b, g)[2][i]));
});
test('竖屏：俯仰角等于 beta', () => { for (const b of [0, 30, 60, 90, 120]) near(pitchAngle(upFromEuler(b, 0), 0), b); });
test('横屏两个方向：立起屏幕时角度都从 0 增到 90 以上，且无跳变', () => {
  // 横屏 90°（机顶朝左）时屏幕上方 = 设备 +x；270° 时 = 设备 -x
  for (const [ang, sx] of [[90, 1], [270, -1]]) for (let th = 0; th <= 130; th += 5) {
    const t = (th * Math.PI) / 180;
    near(pitchAngle([sx * Math.sin(t), 0, Math.cos(t)], ang), th);
  }
});
test('左右歪手机不影响俯仰角', () => {
  const t = Math.PI / 4;
  for (const roll of [-0.5, 0, 0.5]) near(pitchAngle([Math.sin(roll), Math.cos(roll) * Math.sin(t), Math.cos(roll) * Math.cos(t)], 0), 45);
});
test('侧立退化时返回 null', () => assert.equal(pitchAngle([1, 0, 0], 0), null));
test('wrap', () => { near(wrap(190), -170); near(wrap(-190), 170); near(wrap(720), 0); });
test('滤波：静止时压住手抖，快速动作延迟小于 40ms', () => {
  const f = new OneEuro(); let mx = 0;
  for (let i = 0; i < 300; i++) { const y = f.next(45 + 0.5 * Math.sin(i * 2 * Math.PI * 9 / 60), 1 / 60); if (i > 60) mx = Math.max(mx, Math.abs(y - 45)); }
  assert.ok(mx < 0.25, `残余抖动 ${mx}`);
  const g = new OneEuro(); let y; const v = 80; // 80°/s 匀速
  for (let i = 0; i <= 60; i++) y = g.next((v * i) / 60, 1 / 60);
  assert.ok((v - y) / v < 0.04, `延迟 ${((v - y) / v * 1000).toFixed(0)}ms`);
});
