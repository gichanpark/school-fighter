/* 영일고 폴리곤 캐릭터 파츠 (엔진 없이 순수 데이터 + three.js 연결)
   CF.build(look)      -> { seg: 메시 목록 }  관절 이름마다 폴리곤 목록
   CF.pose(name, t)    -> 관절 각도
   CF.toThree(THREE, look) -> { root, joints, apply(pose), dispose() }
   키는 5, 발바닥이 y=0, 정면이 +z.
   무기 자리는 joints.gripR(오른손), joints.gripL(왼손). 무기 모델과 무기 동작은 weapons3d.js 에 있음. */
(function (g) {
'use strict';
const D = Math.PI / 180, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k;
const rgb = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mul = (c, k) => c.map(v => clamp(Math.round(v * k), 0, 255));
const mixc = (a, b, k) => a.map((v, i) => Math.round(lerp(v, b[i], k)));
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* ---------- 픽셀 텍스처 (밝기 배율, 32x32) ---------- */
const T = 32, TEX = {};
function mkTex(name, fn) { const a = new Float32Array(T * T * 3); for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) { let v = fn(x, y); if (!Array.isArray(v)) v = [v, v, v]; a.set(v, (y * T + x) * 3); } TEX[name] = a; }
{ let r = rng(7); mkTex('skin', () => 0.975 + r() * 0.05);
  r = rng(11); const n = Array.from({ length: 64 }, () => r()); mkTex('cloth', (x, y) => 0.95 + n[(y >> 2) * 8 + (x >> 2)] * 0.045 + r() * 0.05);
  r = rng(5); const st = Array.from({ length: T }, () => r()); mkTex('hair', (x, y) => 0.84 + st[x] * 0.24 + r() * 0.08);
  mkTex('plain', () => 1);
  mkTex('plaid', (x, y) => { const a = x % 8 < 4, b = y % 8 < 4, l = x % 8 === 6 || y % 8 === 6; return l ? 0.55 : a && b ? 0.22 : a || b ? 0.62 : 1; }); }

/* ---------- 메시 ---------- */
class Mesh {
  constructor() { this.t = []; }
  tri(a, b, c, col, mat = 'plain', uv) { this.t.push({ p: [a, b, c], c: col, m: mat, uv: uv || autoUV(a, b, c) }); return this; }
  quad(a, b, c, d, col, mat, uv) { if (uv) { this.tri(a, b, c, col, mat, [uv[0], uv[1], uv[2]]); this.tri(a, c, d, col, mat, [uv[0], uv[2], uv[3]]); } else { this.tri(a, b, c, col, mat); this.tri(a, c, d, col, mat); } return this; }
  add(m, f) { for (const t of m.t) this.t.push(f ? { ...t, p: t.p.map(f) } : t); return this; }
  /* 고리 쌓기: [y, 반폭x, 반폭z, 중심x, 중심z] */
  loft(rings, o = {}) {
    const n = o.n || 8, p = o.pow || 0.75, ph = (o.phase ?? 0.5) * 2 * Math.PI / n, col = o.col, mat = o.mat || 'cloth';
    const P = rings.map(r => Array.from({ length: n }, (_, i) => { const a = i * 2 * Math.PI / n + ph, s = Math.sin(a), c = Math.cos(a);
      return [(r[3] || 0) + r[1] * Math.sign(s) * Math.abs(s) ** p, r[0], (r[4] || 0) + r[2] * Math.sign(c) * Math.abs(c) ** p]; }));
    const C = (i, k) => typeof col === 'function' ? col(i, k, n) : col;
    for (let i = 0; i < P.length - 1; i++) for (let k = 0; k < n; k++) { const q = (k + 1) % n, c = C(i, k); if (!c) continue; const cc = Array.isArray(c) ? c : c.c, mm = Array.isArray(c) ? mat : c.m;
      const up = rings[i + 1][0] > rings[i][0]; up ? this.quad(P[i][k], P[i][q], P[i + 1][q], P[i + 1][k], cc, mm) : this.quad(P[i][q], P[i][k], P[i + 1][k], P[i + 1][q], cc, mm); }
    const cap = (R, r, c) => { const m = [r[3] || 0, r[0], r[4] || 0]; for (let k = 0; k < n; k++) this.tri(m, R[k], R[(k + 1) % n], c, mat); };
    if (o.cap0 !== false) cap(P[0], rings[0], mul(baseCol(C(0, 0)), 0.8)); if (o.cap1 !== false) cap(P[P.length - 1], rings[rings.length - 1], baseCol(C(rings.length - 2, 0)));
    return this;
  }
  box(cx, cy, cz, sx, sy, sz, col, mat = 'plain', tw = 1, td = 1) {
    const x = sx / 2, y = sy / 2, z = sz / 2, v = (a, b, c) => [cx + a * x * (b > 0 ? tw : 1), cy + b * y, cz + c * z * (b > 0 ? td : 1)];
    const A = v(-1, -1, 1), B = v(1, -1, 1), C = v(1, 1, 1), E = v(-1, 1, 1), F = v(-1, -1, -1), G = v(1, -1, -1), H = v(1, 1, -1), I = v(-1, 1, -1);
    return this.quad(A, B, C, E, col, mat).quad(B, G, H, C, col, mat).quad(G, F, I, H, col, mat).quad(F, A, E, I, col, mat).quad(E, C, H, I, col, mat).quad(F, G, B, A, col, mat);
  }
}
const baseCol = c => Array.isArray(c) ? c : c.c;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function autoUV(a, b, c) { const n = cross(sub(b, a), sub(c, a)).map(Math.abs), k = 26 / T; const f = n[0] >= n[1] && n[0] >= n[2] ? p => [p[2] * k, p[1] * k] : n[1] >= n[2] ? p => [p[0] * k, p[2] * k] : p => [p[0] * k, p[1] * k]; return [f(a), f(b), f(c)]; }

/* ---------- 머리통 ---------- */
/*        높이  폭    앞    뒤    기울기 */
const SK = [[0, .17, .36, .06, .24], [.1, .275, .415, .22, .17], [.25, .365, .43, .35, .08], [.42, .405, .43, .42, .02], [.58, .415, .43, .45, 0], [.74, .41, .42, .465, 0], [.86, .36, .37, .42, 0], [.94, .265, .275, .325, 0], [1, .11, .11, .14, 0]];
const FACE = { // 턱·볼 폭 배율 [턱끝, 턱, 볼 아래, 볼], 길이
  기본: [1, 1, 1, 1, 0], 둥근: [1.35, 1.2, 1.1, 1.03, .03], 갸름한: [1, .92, .92, .95, 0], 각진: [1.6, 1.24, 1.05, 1, 0], 뾰족한: [.75, .82, .91, .99, 0], 긴: [1.2, .99, .94, .94, -.04] };
function skull(face) {
  const f = FACE[face] || FACE.기본, tb = SK.map((r, i) => { const q = r.slice(); if (i < 4) q[1] *= f[i]; if (i >= 4) q[1] *= 1 + (f[3] - 1) * .4; if (i < 3) q.push(f[4] * (1 - i / 3)); else q.push(0); return q; });
  return (th, t, o = 0) => { let i = 0; while (i < tb.length - 2 && t > tb[i + 1][0]) i++; const a = tb[i], b = tb[i + 1], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1), v = j => lerp(a[j], b[j], k);
    const s = Math.sin(th * D), c = Math.cos(th * D), p = .82, rx = v(1), rz = c >= 0 ? v(2) : v(3), top = clamp((t - .7) / .3, 0, 1);
    return [(rx + o) * Math.sign(s) * Math.abs(s) ** p, t + v(4) * (1 - c) / 2 + v(5) + (.075 + o * 1.05) * top * (2 - top), (rz + o) * Math.sign(c) * Math.abs(c) ** p]; };
}
const FW = 48, FH = 54;
const faceUV = p => [clamp((p[0] + .45) / .9, .01, .99), clamp(p[1], .005, .995)];
function headMesh(L) {
  const m = new Mesh(), S = skull(L.face), skin = rgb(SKINS[L.skin] || SKINS.보통), A = [0, 21, 46, 78, 112, 148, 180, 212, 248, 282, 314, 339], R = [0, .1, .25, .42, .58, .74, .87, .96, 1];
  const P = R.map(t => A.map(a => S(a, t)));
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < A.length; k++) { const q = (k + 1) % A.length, a = P[i][k], b = P[i][q], c = P[i + 1][q], d = P[i + 1][k];
    const front = (k <= 2 || k >= 9); if (front) m.quad(a, b, c, d, [255, 255, 255], 'face', [a, b, c, d].map(faceUV)); else m.quad(a, b, c, d, skin, 'skin'); }
  const cr = [0, 1.085, -.01]; for (let k = 0; k < A.length; k++) m.tri(P[R.length - 1][k], P[R.length - 1][(k + 1) % A.length], cr, skin, 'skin');
  const u = [0, .1, .18]; for (let k = 0; k < A.length; k++) m.tri(u, P[0][(k + 1) % A.length], P[0][k], mul(skin, .72), 'skin');
  const z = S(0, .4)[2], nT = [0, .47, z - .005], nL = [-.06, .325, z - .01], nR = [.06, .325, z - .01], nt = [0, .35, z + .062];
  m.tri(nT, nL, nt, mul(skin, 1.02), 'skin').tri(nT, nt, nR, mul(skin, .97), 'skin').tri(nL, nR, nt, mul(skin, .66), 'skin');
  for (const s of [-1, 1]) { const x = S(90, .47)[0], e = (dy, dz, o) => [s * (x - .02 + o), .47 + dy, dz], o = [e(-.12, .03, .03), e(-.02, .06, .05), e(.09, .04, .09), e(.12, -.05, .1), e(.02, -.11, .1), e(-.11, -.05, .04)], i = o.map(p => [s * (x - .04), p[1], p[2] + .02]), c = e(.01, -.02, .045);
    for (let k = 0; k < 6; k++) { const q = (k + 1) % 6; m.tri(c, o[k], o[q], mul(skin, k < 2 ? .8 : .7), 'skin'); m.quad(o[k], i[k], i[q], o[q], mul(skin, .92), 'skin'); }
    for (let k = 0; k < 6; k++) { const q = (k + 1) % 6, f = p => lerpP(p, c, .28); m.quad(o[k], f(o[k]), f(o[q]), o[q], mul(skin, 1), 'skin'); } }
  return m;
}
const lerpP = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/* ---------- 얼굴 도트 ---------- */
const EYES = {
  기본: ['..KKKKKKK..', '.KKKKKKKKK.', 'KKWIIIIIWKK', '.WWIHHIIWW.', '.WWIHIIIWW.', '.WWIIIIIWW.', '..WWIIIWW..', '...sssss...'],
  큰눈: ['..KKKKKKK..', '.KKKKKKKKK.', 'KKWIIIIIWKK', '.WWIHHIIWW.', '.WWIHHIIWW.', '.WWIIIIIWW.', '.WWIIIIIWW.', '..WWIIIWW..', '...sssss...'],
  가는눈: ['..KKKKKKK..', 'KKKKKKKKKKK', '.WWIHIIWWK.', '..WIIIIWW..', '...sssss...'],
  날카로운: ['.........KK', '....KKKKKK.', 'KKKKKKKKKK.', 'KWWIHHIWWK.', '.WWIIIIWW..', '..sIIIIs...'],
  졸린: ['..sssssss..', 'KKKKKKKKKKK', '.KWIIIIWWK.', '..WIIIIWW..', '...sssss...'],
  처진: ['.KKKKK.....', 'KKKKKKKKK..', '.WWIHHIWKK.', '.WWIHIIWWKK', '.WWIIIIWW..', '..sssssss..'],
  웃는눈: ['...KKKKK...', '.KKKKKKKKK.', 'KKK.....KKK'],
  감은눈: ['KK.......KK', '.KKKKKKKKK.', '...KKKKK...', '....s.s....'] };
const BROWS = { 일자: ['BBBBBBBBBBB', 'BBBBBBBBBB.'], 얇은: ['.BBBBBBBBB.'], 짙은: ['.BBBBBBBBBB', 'BBBBBBBBBBB', 'BBBBBBBBB..'], 올라간: ['.......BBBB', '...BBBBBBB.', 'BBBBBBB....'], 처진: ['BBBB.......', 'BBBBBBBB...', '....BBBBBBB'], 둥근: ['...BBBBB...', 'BBBBBBBBBBB', 'BB.......BB'] };
const MOUTHS = { 다문: ['MMMMMMMM', '..ssss..'], 미소: ['M........M', '.MMMMMMMM.', '...ssss...'], 씩: ['MMMMMMMMMM', 'MTTTTTTTTM', '.MTTTTTTM.', '..MMMMMM..'], 활짝: ['MMMMMMMMMM', 'MTTTTTTTTM', '.MRRRRRRM.', '..MRRRRM..', '...MMMM...'], 벌린: ['.MMMMM.', 'MTTTTTM', 'MRRRRRM', '.MMMMM.'], 삐죽: ['..MMMM', 'MMM...', '..sss.'], 작은: ['.MMMM.', '..ss..'] };
const SKINS = { 밝은: '#f3cda9', 보통: '#efbf98', 그을린: '#cf9870', 짙은: '#a06c47' };
const HAIRC = { 검정: '#26242a', 흑갈: '#3b2a24', 갈색: '#6b4428', 회색: '#8b8f9a', 금발: '#d8ae58', 빨강: '#a8342c', 파랑: '#2d4f94' };
function faceTexture(L) {
  const a = new Uint8ClampedArray(FW * FH * 4), skin = rgb(SKINS[L.skin] || SKINS.보통), hair = mul(rgb(HAIRC[L.hairColor] || HAIRC.검정), .85), r = rng(3);
  const put = (x, y, c) => { if (x < 0 || y < 0 || x >= FW || y >= FH) return; a.set([c[0], c[1], c[2], 255], (y * FW + x) * 4); };
  for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { let k = .985 + r() * .03; const cx = Math.abs(x - 23.5); if (y > 33 && y < 40 && cx > 10 && cx < 17) k *= (x + y) % 2 ? .965 : .985; if (y > 47) k *= .93; put(x, y, mul(skin, k)); if (y > 32 && y < 38 && cx > 11 && cx < 16) put(x, y, mixc(mul(skin, k), [226, 128, 104], .16)); }
  const pal = { K: [30, 24, 28], W: [246, 244, 240], I: [58, 40, 34], H: [255, 255, 255], s: mul(skin, .8), B: hair, M: mul(mixc(skin, [120, 44, 40], .6), .8), T: [250, 248, 244], R: [176, 74, 70] };
  const draw = (art, x, y, flip) => art.forEach((row, j) => [...row].forEach((ch, i) => { if (ch !== '.') put(x + (flip ? row.length - 1 - i : i), y + j, pal[ch]); }));
  const ey = 27, E = EYES[L.eyes] || EYES.기본, B = BROWS[L.brows] || BROWS.일자, M = MOUTHS[L.mouth] || MOUTHS.다문, e0 = ey - (E.length >> 1), b0 = Math.min(e0 - 2, 22) - B.length;
  draw(B, 28, b0); draw(B, 9, b0, true); draw(E, 28, e0); draw(E, 9, e0, true);
  draw(M, 24 - (M[0].length >> 1), 42 - (M.length > 3 ? 1 : 0));
  return { w: FW, h: FH, data: a };
}

/* ---------- 머리카락 ---------- */
/* 앞머리 가닥: [뿌리각, 뿌리높이, 끝각, 끝높이, 폭, 두께, 뭉툭?] */
const fr = (list, o = {}) => list.map(l => ({ a: l[0], t0: l[1], b: l[2], t1: l[3], w: l[4], k: l[5] ?? .05, blunt: l[6] ?? 0, ...o }));
const row = (from, to, n, f) => Array.from({ length: n }, (_, i) => f(lerp(from, to, n > 1 ? i / (n - 1) : 0), i));
const HAIR = {
  바가지:   { front: .8, side: .5, back: .22, vol: .085, locks: fr(row(-58, 58, 7, (a, i) => [a * .9, .9, a, .635 - (i % 2) * .008, 21, .035, 1])) },
  긴일자:   { front: .8, side: .44, back: .18, vol: .08, locks: fr(row(-56, 56, 9, (a, i) => [a * .8, .92, a * 1.02, .585 + [0, .03, .005, .025, 0, .03, .01, .025, 0][i], 14, .045, i % 2])) },
  둥근짧은: { front: .82, side: .56, back: .28, vol: .07, locks: fr([[-40, .92, -58, .68, 26], [-18, .93, -34, .7, 24], [4, .94, -8, .73, 24], [24, .93, 20, .75, 22], [44, .91, 46, .73, 24]]) },
  삐죽:     { front: .82, side: .56, back: .24, vol: .06, locks: fr(row(-54, 54, 8, (a, i) => [a * .85, .92, a + (i % 2 ? 5 : -4), i % 2 ? .7 : .635, 15, .05])) },
  투블럭:   { front: .84, side: .5, back: .3, vol: .09, fade: 1, locks: fr([...row(-56, 56, 7, (a, i) => [a * .8, .95, a - 5, .675 + (i % 3) * .02, 19, .06]), ...row(80, 280, 8, (a, i) => [a, .93, a, .68 - (i % 2) * .02, 34, .05, 1])]) },
  올린짧은: { front: .86, side: .62, back: .3, vol: .035, locks: [], spikes: row(-60, 60, 7, a => [a, .87, .11]).concat(row(-140, 140, 7, a => [a, .95, .08])) },
  시스루:   { front: .84, side: .46, back: .2, vol: .085, locks: fr([[-44, .92, -56, .5, 14, .04], [-30, .93, -34, .56, 6, .03], [-17, .94, -15, .53, 5, .03], [-6, .94, -9, .58, 5, .03], [7, .94, 6, .52, 5, .03], [19, .94, 20, .57, 6, .03], [31, .93, 33, .54, 5, .03], [45, .92, 57, .5, 14, .04], [-70, .85, -72, .42, 18, .05], [70, .85, 72, .42, 18, .05]]) },
  부스스:   { front: .82, side: .48, back: .18, vol: .1, locks: fr([[-50, .92, -64, .6, 20, .07], [-32, .94, -20, .62, 18, .07], [-12, .95, -26, .66, 18, .07], [6, .95, 18, .6, 18, .07], [26, .94, 10, .67, 17, .07], [40, .92, 58, .58, 20, .07], [-75, .84, -88, .45, 22, .07], [75, .84, 90, .45, 22, .07]]), spikes: [[-84, .8, .06], [-40, .9, .05], [30, .9, .05], [96, .78, .06], [150, .7, .06], [-140, .72, .06]] },
  한쪽덮은: { front: .84, side: .36, back: .16, vol: .1, locks: fr([[-28, .95, -62, .62, 20, .06], [-12, .96, -46, .72, 16, .05], [-6, .97, 22, .5, 24, .07], [8, .97, 40, .42, 24, .08], [22, .96, 56, .34, 24, .08], [42, .93, 70, .28, 24, .07], [-70, .84, -76, .36, 24, .06], [150, .6, 150, .1, 30, .05], [-150, .6, -150, .1, 30, .05], [180, .6, 180, .06, 30, .05]]) },
  층진:     { front: .82, side: .44, back: .12, vol: .1, locks: fr([[-46, .92, -60, .56, 20, .07], [-26, .94, -36, .64, 18, .07], [-6, .95, -12, .58, 18, .08], [12, .95, 14, .66, 16, .07], [30, .94, 34, .57, 18, .07], [48, .92, 62, .54, 20, .07], [-78, .82, -90, .38, 24, .08], [78, .82, 90, .38, 24, .08], [120, .74, 126, .24, 28, .07], [-120, .74, -126, .24, 28, .07], [160, .7, 160, .12, 28, .07], [-160, .7, -160, .12, 28, .07]]), spikes: [[-96, .7, .07], [96, .7, .07], [150, .66, .07], [-150, .66, .07], [180, .82, .05]] },
  웨이브:   { front: .84, side: .46, back: .16, vol: .13, locks: fr([[-8, .98, -34, .7, 24, .1], [-26, .95, -58, .58, 24, .1], [2, .98, 8, .62, 20, .09], [14, .97, 34, .64, 22, .1], [34, .94, 60, .56, 24, .1], [-78, .82, -84, .42, 24, .08], [78, .82, 84, .42, 24, .08]]), lumps: [[-100, .8, .12], [100, .8, .12], [-50, .92, .12], [50, .92, .12], [150, .7, .13], [-150, .7, .13], [180, .5, .12]] },
  눈가린직모: { front: .82, side: .38, back: .16, vol: .12, locks: fr([...row(-54, 54, 8, (a, i) => [a * .7, .95, a * 1.05, .49 + (i % 2) * .025, 17, .06, i % 2]), [-78, .84, -80, .36, 26, .07, 1], [78, .84, 80, .36, 26, .07, 1], ...row(110, 250, 5, (a, i) => [a, .7, a, .12 + (i % 2) * .03, 32, .06, 1])]) },
  가르마:   { front: .86, side: .5, back: .2, vol: .09, locks: fr([[-4, .97, -36, .72, 20, .07], [-16, .95, -58, .57, 24, .07], [4, .97, 36, .72, 20, .07], [16, .95, 58, .57, 24, .07], [-72, .85, -80, .46, 22, .05], [72, .85, 80, .46, 22, .05]]) },
  곱슬버섯: { front: .73, side: .5, back: .24, vol: .1, locks: [], lumps: [...row(-60, 60, 8, (a, i) => [a, .71 + (i % 2) * .04, .1]), ...row(-80, 280, 14, (a, i) => [a, .84 + (i % 2) * .03, .12]), ...row(0, 324, 10, a => [a, .94, .12]), ...row(75, 285, 8, (a, i) => [a, .58 + (i % 2) * .05, .11]), ...row(120, 240, 5, a => [a, .4, .1])] },
  큰버섯:   { front: .8, side: .36, back: .1, vol: .16, locks: fr([...row(-60, 60, 7, (a, i) => [a * .75, .95, a * 1.05 + (i % 2 ? 4 : -4), .57 + (i % 2) * .03, 22, .08]), [-84, .82, -86, .34, 28, .09], [84, .82, 86, .34, 28, .09], ...row(118, 242, 5, (a, i) => [a, .7, a, .14 + (i % 2) * .05, 32, .08])]) },
  옆넘김:   { front: .82, side: .5, back: .2, vol: .09, locks: fr([[34, .95, 6, .64, 24, .07], [18, .96, -16, .61, 24, .07], [2, .96, -36, .6, 24, .07], [-22, .94, -58, .56, 24, .07], [44, .93, 56, .66, 22, .06], [74, .84, 80, .48, 20, .05], [-76, .84, -82, .46, 20, .05]]) },
  덮은둥근: { front: .8, side: .52, back: .3, vol: .12, locks: fr(row(-60, 60, 8, (a, i) => [a * .85, .94, a, .655 + [.02, 0, .015, 0, .01, .02, 0, .02][i], 18, .05, 1])) },
  단정한:   { front: .84, side: .58, back: .3, vol: .055, locks: fr([[-46, .92, -56, .66, 20], [-26, .93, -30, .71, 18], [-8, .94, -8, .69, 16], [10, .94, 14, .72, 16], [28, .93, 34, .69, 18], [46, .92, 57, .66, 20]]) },
  이마보임: { front: .85, side: .56, back: .26, vol: .075, locks: fr([[14, .97, -22, .76, 26, .06], [-10, .96, -50, .7, 28, .06], [30, .95, 40, .78, 22, .05], [48, .92, 60, .68, 22, .05]]) },
};
function hairMesh(L) {
  const h = HAIR[L.hair]; const m = new Mesh(); if (!h) return m;
  const S0 = skull(L.face), S = (a, t, o) => { const q = Math.abs(((a + 180) % 360 + 360) % 360 - 180); if (t >= .3 || q < 60) return S0(a, t, o); const p = S0(a, .3, o); p[1] += t - .3; return p; }, base = rgb(HAIRC[L.hairColor] || HAIRC.검정), r = rng(L.hair.length * 31 + L.hair.charCodeAt(0)), sh = k => mul(base, k * (.9 + r() * .2)), hi = mixc(base, [150, 146, 160], .16);
  const N = 18, hem = a => { a = Math.abs(((a + 180) % 360 + 360) % 360 - 180); const K = [[0, h.front], [52, h.front - .02], [66, lerp(h.front, h.side, .5)], [80, h.side], [92, h.side + .1], [112, h.side + .06], [130, lerp(h.side, h.back, .55)], [180, h.back]]; let i = 0; while (i < K.length - 2 && a > K[i + 1][0]) i++; return lerp(K[i][1], K[i + 1][1], clamp((a - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1)); };
  const rows = [0, .22, .48, .72, .9, 1], vf = [.45, .85, 1, 1, .95, .9];
  const P = rows.map((q, j) => Array.from({ length: N }, (_, k) => { const a = k * 360 / N + 10, t = lerp(hem(a), 1, q); return S(a, t, .012 + h.vol * vf[j] * (h.fade && t < .7 && Math.abs(a > 180 ? a - 360 : a) > 62 ? .12 : 1)); }));
  for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < N; k++) { const q = (k + 1) % N; let c = sh(j === 3 ? 1.25 : j === 0 ? .82 : 1); if (j === 3 && (k + 1) % 3) c = mul(hi, .95 + r() * .15); if (h.fade && j < 1 && k >= 3 && k <= 14) c = mixc(sh(1), rgb(SKINS[L.skin] || SKINS.보통), .3); m.quad(P[j][k], P[j][q], P[j + 1][q], P[j + 1][k], c, 'hair'); }
  { const J = rows.length - 1, c = [0, P[J][0][1] + .012, -.01]; for (let k = 0; k < N; k++) m.tri(P[J][k], P[J][(k + 1) % N], c, sh(1.1), 'hair'); }
  for (let k = 0; k < N; k++) { const q = (k + 1) % N, a = k * 360 / N + 10, b = a + 360 / N; m.quad(S(a, hem(a), -.01), S(b, hem(b), -.01), P[0][q], P[0][k], mul(base, .55), 'hair'); }
  for (const l of h.locks || []) { const v = h.vol, w = l.w, mt = lerp(l.t0, l.t1, .5), ma = lerp(l.a, l.b, .55), o0 = v * .95, o1 = v * .75 + .02, o2 = Math.max(.03, v * .45);
    const A = S(l.a - w * .5, l.t0, o0), B = S(l.a + w * .5, l.t0, o0), C = S(ma - w * .52, mt, o1), E = S(ma + w * .52, mt, o1), R = S(l.a, l.t0, o0 + .01), G = S(ma, mt, o1 + l.k);
    m.quad(R, A, C, G, sh(1.12), 'hair').quad(B, R, G, E, sh(.92), 'hair');
    if (l.blunt) { const X = S(l.b - w * .42, l.t1, o2), Y = S(l.b + w * .42, l.t1, o2), Z = S(l.b, l.t1 - .008, o2 + l.k * .6); m.quad(G, C, X, Z, sh(1.02), 'hair').quad(E, G, Z, Y, sh(.84), 'hair').tri(X, Y, Z, sh(.5), 'hair'); }
    else { const X = S(l.b, l.t1, o2); m.tri(G, C, X, sh(1.02), 'hair').tri(E, G, X, sh(.82), 'hair').tri(C, E, X, sh(.5), 'hair'); } }
  for (const [a, t, s] of h.spikes || []) { const o = h.vol * .8, A = S(a - 11, t - .03, o), B = S(a + 11, t - .03, o), C = S(a, Math.min(1, t + .08), o), X = S(a + 6, Math.min(1, t + .05), o + s); X[1] += s * .3; m.tri(A, B, X, sh(1.1), 'hair').tri(B, C, X, sh(.9), 'hair').tri(C, A, X, sh(1), 'hair'); }
  for (const [a, t, s] of h.lumps || []) { const c = S(a, t, h.vol * .7), u = s, V = [[u, 0, 0], [0, 0, u], [-u, 0, 0], [0, 0, -u]].map(d => { const q = r() * .6 + .2, x = d[0] * Math.cos(q) - d[2] * Math.sin(q), z = d[0] * Math.sin(q) + d[2] * Math.cos(q); return [c[0] + x, c[1] + (r() - .5) * .04, c[2] + z]; }), U = [c[0], c[1] + u * .85, c[2]], W = [c[0], c[1] - u * .85, c[2]];
    for (let k = 0; k < 4; k++) { const q = (k + 1) % 4; m.tri(V[k], V[q], U, sh(1.15), 'hair').tri(V[q], V[k], W, sh(.8), 'hair'); } }
  return m;
}

/* ---------- 안경·소품 ---------- */
const GLASS = { // 렌즈 꼭짓점 모양, 반폭, 반높이, 테 두께(위, 아래), 색, 높이
  얇은둥근테: { s: 'round', w: .155, h: .14, a: .014, b: .014, c: '#3a3d48', y: .525 }, 은둥근테: { s: 'round', w: .15, h: .125, a: .013, b: .013, c: '#c9ced8', y: .5 },
  반테: { s: 'soft', w: .16, h: .11, a: .036, b: .008, c: '#1e1c22', y: .53, c2: '#a7adba' }, 큰사각은테: { s: 'soft', w: .185, h: .155, a: .022, b: .02, c: '#2c2e38', y: .52, c2: '#c4cad6' },
  검은뿔테: { s: 'soft', w: .175, h: .14, a: .036, b: .03, c: '#17151a', y: .525 }, 낮은사각테: { s: 'rect', w: .165, h: .085, a: .022, b: .018, c: '#26262e', y: .53 }, 금속얇은테: { s: 'soft', w: .15, h: .105, a: .012, b: .01, c: '#8a909e', y: .53 } };
function glassMesh(L) {
  const m = new Mesh(), g0 = GLASS[L.glasses]; if (!g0) return m; const S = skull(L.face), z0 = S(0, .5)[2] + .075, c1 = rgb(g0.c), c2 = rgb(g0.c2 || g0.c), y0 = g0.y, cx = .195;
  const sh = { round: [[1, .4], [.4, 1], [-.4, 1], [-1, .4], [-1, -.4], [-.4, -1], [.4, -1], [1, -.4]], soft: [[1, .55], [.72, 1], [-.72, 1], [-1, .6], [-.88, -.55], [-.5, -1], [.5, -1], [.92, -.5]], rect: [[1, .7], [.85, 1], [-.85, 1], [-1, .7], [-.95, -.7], [-.75, -1], [.75, -1], [.95, -.7]] }[g0.s];
  for (const s of [-1, 1]) { const Q = (k, e) => { const p = sh[(k + 8) % 8], x = s * cx + s * p[0] * (g0.w + e); return [x, y0 + p[1] * (g0.h + e), z0 - Math.max(0, Math.abs(x) - .12) * .32]; };
    for (let k = 0; k < 8; k++) { const up = k <= 2 || k === 7, th = (k === 0 || k === 1 || k === 2) ? g0.a : g0.b, col = (k <= 2) ? c1 : c2, a = Q(k, 0), b = Q(k + 1, 0), A = Q(k, th), B = Q(k + 1, th), f = p => [p[0], p[1], p[2] - .03];
      m.quad(a, b, B, A, col).quad(A, B, f(B), f(A), mul(col, .8)).quad(b, a, f(a), f(b), mul(col, .7)); }
    const ctr = [s * cx, y0, z0 - .03]; for (let k = 0; k < 8; k++) m.tri(ctr, Q(k, 0), Q(k + 1, 0), [205, 226, 240], 'glass');
    const o = Q(0, g0.a), t = Math.max(.02, g0.a), ex = S(90, .5)[0] + .03, e = [s * ex, .52, -.03]; m.quad([o[0], o[1], o[2]], e, [e[0], e[1] - t, e[2]], [o[0], o[1] - t, o[2]], c1).quad(o, [o[0] - s * .02, o[1], o[2]], [e[0] - s * .02, e[1], e[2]], e, c1); }
  const b = .018; m.box(0, y0 + g0.h * .35, z0, (cx - g0.w) * 2, b + g0.a * .4, .025, c2);
  return m;
}
function accMesh(L) {
  const m = new Mesh(), S = skull(L.face);
  if (L.acc === '무선이어폰') for (const s of [-1, 1]) { const x = S(90, .47)[0] + .055; m.box(s * x, .475, .015, .06, .07, .07, [246, 247, 250]).box(s * x, .39, .035, .035, .13, .035, [232, 235, 240]); }
  if (L.acc === '머리띠') { const a = Array.from({ length: 16 }, (_, k) => k * 22.5), o = (HAIR[L.hair]?.vol || 0) + .05; for (let k = 0; k < 16; k++) m.quad(S(a[k], .7, o), S(a[k] + 22.5, .7, o), S(a[k] + 22.5, .79, o), S(a[k], .79, o), k % 2 ? [214, 60, 48] : [198, 50, 42], 'cloth'); for (const d of [-.09, .06]) m.quad([d, .74, -.6 - o * .5], [d + .1, .72, -.6 - o * .5], [d * 2.4 + .08, .3, -.78], [d * 2.4, .34, -.78], [198, 50, 42], 'cloth'); }
  if (L.acc === '볼밴드') { const s = -1, p = S(-46, .33, .012); m.box(p[0], p[1], p[2], .17, .055, .02, [238, 214, 180]); m.t.forEach(t => t.p = t.p.map(v => { const x = v[0] - p[0], z = v[2] - p[2], c = Math.cos(-46 * D), q = Math.sin(-46 * D); return [p[0] + x * c + z * q, v[1], p[2] - x * q + z * c]; })); }
  return m;
}

/* ---------- 몸·옷 ---------- */
const WEAR = {
  티셔츠: { col: '#f1f3f7', pants: '#454957', long: 0 }, 교복: { col: '#2b3558', pants: '#4b4f5d', long: 0 }, 체육복: { col: '#274a9c', pants: '#274a9c', long: 1 },
  후드티: { col: '#a2a8b4', pants: '#424654', long: 1 }, 롱패딩: { col: '#33363f', pants: '#4b5162', long: 1 },
  '급식 앞치마': { col: '#3f8462', pants: '#4a4e5c', long: 0 }, '과학 실험복': { col: '#f3f5f8', pants: '#3b4050', long: 1 }, 유도복: { col: '#eeede6', pants: '#eeede6', long: 1 } };
const C_METAL = [186, 196, 206];
const HEADS = { 작게: .82, 보통: .9, 크게: 1.08 };
const BUILD = { 보통: 1, 마른: .9, 듬직한: 1.14 };
function bodyMeshes(L) {
  const w = WEAR[L.wear] || WEAR.티셔츠, skin = rgb(SKINS[L.skin] || SKINS.보통), col = rgb(L.wearColor || w.col), pan = rgb(w.pants === w.col && L.wearColor ? L.wearColor : w.pants), B = BUILD[L.build] || 1, G = {};
  const puff = L.wear === '롱패딩', apron = L.wear === '급식 앞치마', lab = L.wear === '과학 실험복', judo = L.wear === '유도복', base = apron ? [233, 236, 242] : col, r = rng(21), v = (c, k = 1) => mul(c, k * (.95 + r() * .1)), white = [238, 240, 244], X = x => x * B;
  /* 몸통: 원점 = 허리 */
  let m = G.spine = new Mesh();
  const pf = puff ? .07 : 0;
  if (puff) { const R = []; for (let i = 0; i <= 4; i++) { const y = -.08 + i * .33, a = X([.5, .52, .57, .6, .56][i]), z = X([.35, .36, .38, .38, .34][i]); R.push([y, a, z]); if (i < 4) R.push([y + .24, a + .035, z + .03]); } R.push([1.42, X(.44), X(.29)], [1.56, X(.24), X(.21)]); m.loft(R, { n: 10, col: (i, k) => v(col, i % 2 ? .72 : 1.08) }); }
  else m.loft([[.06, X(.53), X(.38)], [.24, X(.505), X(.352)], [.55, X(.49), X(.335)], [.95, X(.56), X(.365), 0, .01], [1.24, X(.6), X(.35)], [1.41, X(.5), X(.28)], [1.55, X(.23), X(.21)]], { n: 10, col: () => v(base) });
  m.loft([[1.38, .19, .18, 0, -.01], [1.6, .175, .175, 0, .01], [1.8, .175, .185, 0, .03]], { n: 6, col: (i, k) => v(skin, i ? .74 : .86), mat: 'skin' });
  const zf = y => X(.3) + .02;
  if (L.wear === '교복') { const pl = [226, 229, 236];
    m.quad([-.06, .6, X(.355)], [.06, .6, X(.355)], [.06, 1.36, X(.375)], [-.06, 1.36, X(.375)], pl, 'plaid');
    m.loft([[1.36, X(.43), X(.365), 0, .02], [1.6, .235, .225, 0, -.01]], { n: 12, phase: .5, mat: 'plaid', cap0: false, cap1: false, col: (i, k) => k === 0 || k === 11 ? null : pl });
    for (const s of [-1, 1]) { const a = [s * .06, 1.52, X(.25)], b = [s * .235, 1.36, X(.4)], c = [s * .1, 1.2, X(.405)], d = [s * .2, 1.6, .17]; m.tri(a, c, b, pl, 'plaid').tri(a, b, d, pl, 'plaid'); }
    m.loft([[1.4, .2, .22], [1.56, .185, .195]], { n: 8, col: () => [44, 47, 60], cap0: false, cap1: false });
    for (const y of [.75, .95, 1.15]) m.box(0, y, X(.372), .04, .04, .02, [40, 44, 58]); }
  if (L.wear === '티셔츠') m.loft([[1.43, .275, .25], [1.56, .225, .21]], { n: 10, col: () => v(col, .84), cap0: false, cap1: false });
  if (L.wear === '체육복' || puff) { m.loft([[1.42, .3, .28], [1.66, .265, .255]], { n: 10, col: (i, k) => v(col, puff ? 1.15 : .85), cap0: false, cap1: false }); m.quad([-.02, puff ? -.06 : .07, X(.385) + pf], [.02, puff ? -.06 : .07, X(.385) + pf], [.02, .95, X(.385) + pf], [-.02, .95, X(.385) + pf], white).quad([-.02, .95, X(.385) + pf], [.02, .95, X(.385) + pf], [.02, 1.6, .285], [-.02, 1.6, .285], white); }
  if (L.wear === '후드티') { m.loft([[1.34, .34, .3, 0, -.01], [1.54, .38, .33, 0, -.05], [1.64, .3, .27, 0, -.07]], { n: 10, col: (i, k) => v(col, i ? .78 : .95), cap0: false, cap1: false }); m.loft([[1.02, .2, .06, 0, -.38], [1.34, .32, .15, 0, -.38], [1.6, .28, .11, 0, -.33]], { n: 8, col: () => v(col, .9) });
    m.quad([-.32 * B, .13, X(.385)], [.32 * B, .13, X(.385)], [.21 * B, .5, X(.375)], [-.21 * B, .44, X(.375)], mul(col, .86), 'cloth'); for (const s of [-1, 1]) m.box(s * .09, 1.16, X(.395), .025, .34, .02, white); }
  if (apron) { /* 앞치마: 가슴판, 목끈, 허리끈과 뒤 매듭, 큰 주머니 */
    const dk = mul(col, .7), F = y => X(y > 1.2 ? .372 : .385) + .015, P = [[.06, .5], [.42, .47], [.62, .34], [1.2, .27]]; for (let i = 0; i < 3; i++) for (let k = 0; k < 4; k++) { const f = (y, w, q) => { const u = lerp(-1, 1, q / 4); return [u * w * B, y, F(y) - Math.abs(u) ** 2.4 * (i < 1 ? .17 : .06)]; }; m.quad(f(P[i][0], P[i][1], k), f(P[i][0], P[i][1], k + 1), f(P[i + 1][0], P[i + 1][1], k + 1), f(P[i + 1][0], P[i + 1][1], k), v(col), 'cloth'); }
    m.box(0, 1.19, F(1.2) + .0, .56 * B, .06, .03, white); for (const s of [-1, 1]) m.quad([s * .27 * B, 1.17, F(1.2) - .02], [s * .21 * B, 1.17, F(1.2) - .02], [s * .16, 1.55, .2], [s * .22, 1.54, .16], dk);
    m.loft([[.4, X(.515), X(.36)], [.49, X(.512), X(.356)]], { n: 10, col: () => dk, cap0: false, cap1: false }); for (const s of [-1, 1]) { m.box(s * .13, .46, -X(.38), .2, .14, .05, dk); m.box(s * .06, .24, -X(.39), .07, .34, .03, dk); } m.box(0, .46, -X(.4), .08, .1, .06, col);
    m.loft([[1.43, .275, .25], [1.56, .225, .21]], { n: 10, col: () => [206, 211, 222], cap0: false, cap1: false }); m.box(.1 * B, .86, F(.9) + .02, .06, .3, .03, C_METAL); m.loft([[1.0, .07, .03, .1 * B, F(.9) + .03], [1.1, .06, .03, .1 * B, F(.9) + .03]], { n: 6, col: () => C_METAL, mat: 'plain' }); }
  if (lab) { /* 실험복: 깃, 단추, 윗주머니에 펜 두 자루 */
    m.quad([-.05, .1, X(.39)], [.05, .1, X(.39)], [.05, 1.0, X(.375)], [-.05, 1.0, X(.375)], [70, 92, 138]).tri([-.15, 1.46, X(.3)], [.0, .92, X(.385)], [.15, 1.46, X(.3)], [70, 92, 138]);
    for (const s of [-1, 1]) m.tri([s * .15, 1.5, .27], [s * .02, .92, X(.4)], [s * .33, 1.2, X(.4)], mul(col, .86), 'cloth').tri([s * .15, 1.5, .27], [s * .33, 1.2, X(.4)], [s * .28, 1.52, .2], mul(col, .92), 'cloth'); m.loft([[1.42, .3, .27], [1.6, .235, .225]], { n: 10, col: (i, k) => k === 0 || k === 9 ? null : v(col, .9), cap0: false, cap1: false });
    m.box(.29 * B, .98, X(.385), .24, .22, .03, mul(col, .84)); m.box(.24 * B, 1.12, X(.39), .04, .18, .03, [44, 48, 62]); m.box(.33 * B, 1.12, X(.39), .04, .18, .03, [198, 60, 48]); for (const y of [.3, .55, .8]) m.box(.1, y, X(.39), .05, .05, .02, [70, 76, 92]); }
  if (judo) { /* 유도복: 엇갈린 깃, 검은 띠와 매듭 */
    m.tri([-.14, 1.5, X(.29)], [0, 1.0, X(.385)], [.14, 1.5, X(.29)], skin, 'skin'); for (const [s, z] of [[-1, .0], [1, .02]]) m.quad([s * .13, 1.55, .25 + z], [s * .27, 1.5, .26 + z], [-s * .2, .52, X(.375) + z], [-s * .34, .52, X(.352) + z], mul(col, s < 0 ? .86 : .93), 'cloth'); m.loft([[1.42, .28, .26], [1.58, .235, .225]], { n: 10, col: (i, k) => k === 0 || k === 9 ? null : v(col, .88), cap0: false, cap1: false });
    const bk = [36, 34, 42]; m.loft([[.38, X(.525), X(.375)], [.52, X(.52), X(.37)]], { n: 10, col: () => bk, cap0: false, cap1: false, mat: 'plain' }); m.box(0, .45, X(.4), .2, .17, .09, bk); for (const s of [-1, 1]) m.quad([s * .03, .42, X(.42)], [s * .13, .4, X(.42)], [s * .24, .02, X(.44)], [s * .12, .0, X(.44)], bk).quad([s * .13, .06, X(.443)], [s * .235, .08, X(.443)], [s * .245, .03, X(.443)], [s * .13, .01, X(.443)], white); }
  /* 골반: 원점 = 골반 */
  m = G.hips = new Mesh(); m.loft([[-.26, X(.3), X(.24)], [-.08, X(.455), X(.315)], [.12, X(.465), X(.32)], [.21, X(.34), X(.24)]], { n: 10, col: i => v(pan, i === 2 ? .8 : .95) });
  if (puff) m.loft([[-.4, X(.56), X(.42)], [-.34, X(.58), X(.45)], [-.3, X(.54), X(.41)], [-.04, X(.57), X(.43)], [.1, X(.5), X(.36)]], { n: 10, col: (i) => v(col, i === 1 ? .72 : 1.02) });
  /* 자락: 앞이 트인 실험복, 앞치마 아래, 유도복 웃옷 */
  if (lab) m.loft([[-.62, X(.6), X(.47)], [-.2, X(.545), X(.41)], [.14, X(.5), X(.36)]], { n: 12, col: (i, k) => k === 0 || k === 11 ? null : v(col, i ? 1 : .92), cap0: false, cap1: false });
  if (judo) m.loft([[-.36, X(.56), X(.44)], [.12, X(.5), X(.36)]], { n: 12, col: (i, k) => v(col, .95), cap0: false, cap1: false });
  if (apron) for (const [y0, y1, w0, w1] of [[-.24, .14, .52, .49], [-.62, -.24, .54, .52]]) for (let k = 0; k < 4; k++) { const f = (y, w, q) => { const u = lerp(-1, 1, q / 4); return [u * w * B, y, X(.43) + (y < -.3 ? .06 : 0) - Math.abs(u) ** 2.4 * .17]; }; m.quad(f(y0, w0, k), f(y0, w0, k + 1), f(y1, w1, k + 1), f(y1, w1, k), v(col, y0 < -.5 ? .94 : 1), 'cloth').quad(f(y0, w0, k + 1), f(y0, w0, k), f(y1, w1, k), f(y1, w1, k + 1), mul(col, .7), 'cloth'); }
  if (apron) m.box(0, -.12, X(.445), .5 * B, .04, .03, white);
  /* 팔 */
  for (const [S, s] of [['L', 1], ['R', -1]]) {
    const U = .62, F = .56; m = G['ua' + S] = new Mesh(); const sl = w.long;
    if (puff) m.loft([[.17, .13, .16, -s * .1], [.05, .24, .25, -s * .01], [-.18, .25, .25], [-.24, .21, .21], [-.44, .235, .235], [-.5, .2, .2], [-U - .04, .2, .2]], { n: 8, col: i => v(col, i === 2 || i === 4 ? .72 : 1.05) });
    else { m.loft([[.16, .1, .15, -s * .1], [.06, .205, .22, -s * .015], [-.3, .21, .22], ...(sl ? [[-U, .175, .18], [-U - .13, .09, .095]] : [[-.42, .225, .235]])], { n: 8, col: i => v(base, i === 2 && !sl ? .93 : 1) }); if (!sl) m.loft([[-.3, .16, .165], [-U, .15, .155], [-U - .115, .08, .085]], { n: 8, col: () => v(skin, .95), mat: 'skin' }); }
    if (L.wear === '체육복') for (const d of [-.055, .03]) m.quad([s * .216, .03, d], [s * .216, .03, d + .04], [s * .19, -U, d + .04], [s * .19, -U, d], white);
    m = G['fa' + S] = new Mesh();
    if (puff) m.loft([[.06, .19, .19], [-.1, .225, .225], [-.2, .2, .2], [-.36, .215, .215], [-F, .15, .15]], { n: 8, col: i => v(col, i === 1 ? .74 : 1.04) });
    else if (sl) { m.loft([[.13, .09, .095], [0, .178, .183], [-.2, .195, .2], [-F + .06, .17, .175]], { n: 8, col: () => v(col, .98) }).loft([[-F + .07, .155, .16], [-F - .03, .145, .15]], { n: 8, col: () => v(col, .76) }); if (L.wear === '체육복') for (const d of [-.055, .03]) m.quad([s * .192, .03, d], [s * .192, .03, d + .04], [s * .178, -F + .06, d + .04], [s * .178, -F + .06, d], white); }
    else m.loft([[.115, .08, .085], [0, .153, .158], [-.18, .175, .18], [-F, .125, .13]], { n: 8, col: i => v(skin, i ? .97 : 1), mat: 'skin' });
    /* 주먹: 원점 = 손목 */
    m = G['hd' + S] = new Mesh(); m.loft([[.02, .1, .11], [-.08, .145, .165, 0, .01], [-.3, .15, .17, 0, .02], [-.36, .115, .13, 0, .02]], { n: 8, pow: .5, col: i => v(skin, i === 2 ? .84 : 1.03), mat: 'skin' });
    for (const z of [-.06, .02, .1]) m.quad([-.07, -.363, z], [.07, -.363, z], [.07, -.363, z + .02], [-.07, -.363, z + .02], mul(skin, .6)); for (const z of [-.055, .02, .095]) m.quad([-s * .152, -.29, z], [-s * .152, -.29, z + .02], [-s * .15, -.12, z + .02], [-s * .15, -.12, z], mul(skin, .68));
    m.box(-s * .09, -.17, .17, .1, .17, .09, mul(skin, .93), 'skin'); m.t.forEach(t => t.p = t.p.map(q => [q[0] * 1.2, q[1] * 1.12, q[2] * 1.2])); }
  /* 다리 */
  for (const [S, s] of [['L', 1], ['R', -1]]) {
    m = G['th' + S] = new Mesh(); m.loft([[.12, X(.22), X(.24)], [-.1, X(.26), X(.28)], [-.45, X(.255), X(.275)], [-.94, .205, .225], [-1.02, .18, .2]], { n: 8, col: i => v(pan, i === 3 ? .82 : 1) });
    if (puff) m.loft([[.02, X(.3), X(.32)], [-.2, X(.315), X(.335)], [-.27, X(.28), X(.3)], [-.5, X(.31), X(.33)], [-.6, X(.25), X(.27)]], { n: 8, col: i => v(col, i === 1 ? .72 : 1.02) });
    m = G['sh' + S] = new Mesh(); m.loft([[.08, .18, .2], [-.05, .225, .24, 0, .01], [-.38, .23, .245, 0, -.02], [-.72, .2, .215], [-.8, .16, .175]], { n: 8, col: i => v(pan, i === 0 ? 1.12 : i === 3 ? .75 : .98) });
    if (L.wear === '체육복') { for (const d of [-.05, .035]) { G['th' + S].quad([s * X(.27), 0, d], [s * X(.27), 0, d + .04], [s * .213, -.9, d + .04], [s * .213, -.9, d], white); m.quad([s * .236, -.05, d], [s * .236, -.05, d + .04], [s * .208, -.67, d + .04], [s * .208, -.67, d], white); } }
    const so = judo ? skin : [240, 242, 246], sole = judo ? mul(skin, .78) : [176, 181, 192]; m = G['ft' + S] = new Mesh();
    m.loft([[.12, .1, .11, 0, -.02], [-.03, .1, .11, 0, -.02]], { n: 6, col: () => v(skin, .8), mat: 'skin' });
    m.loft([[-.27, .165, .33, 0, .13], [-.2, .175, .345, 0, .13]], { n: 8, pow: .55, col: () => sole, mat: 'plain' });
    m.loft([[-.2, .165, .335, 0, .13], [-.1, .155, .29, 0, .1], [.0, .135, .17, 0, .0], [.05, .125, .14, 0, -.03]], { n: 8, pow: .6, col: (i, k) => v(so, i === 2 ? .9 : 1) });
    if (!judo) for (let i = 0; i < 3; i++) m.quad([-.07, -.075 + i * .035, .3 - i * .065], [.07, -.075 + i * .035, .3 - i * .065], [.07, -.055 + i * .035, .27 - i * .065], [-.07, -.055 + i * .035, .27 - i * .065], [150, 156, 170]);
    m.quad([s * .172, -.17, .02], [s * .172, -.17, .2], [s * .158, -.07, .1], [s * .158, -.07, 0], judo ? mul(skin, .9) : rgb('#4a5164')); m.t.forEach(t => t.p = t.p.map(q => [q[0] * 1.22, q[1] * 1.1, q[2] * 1.16])); }
  return G;
}

/* ---------- 관절 ---------- */
const BONES = { // 부모, 위치
  hips: [null, [0, 2.18, 0]], spine: ['hips', [0, .1, 0]], head: ['spine', [0, 1.63, .02]],
  uaL: ['spine', [.66, 1.22, 0]], faL: ['uaL', [0, -.62, 0]], hdL: ['faL', [0, -.56, 0]], gripL: ['hdL', [0, -.2, .02]], uaR: ['spine', [-.66, 1.22, 0]], faR: ['uaR', [0, -.62, 0]], hdR: ['faR', [0, -.56, 0]], gripR: ['hdR', [0, -.2, .02]],
  thL: ['hips', [.28, -.05, 0]], shL: ['thL', [0, -.96, 0]], ftL: ['shL', [0, -.86, 0]], thR: ['hips', [-.28, -.05, 0]], shR: ['thR', [0, -.96, 0]], ftR: ['shR', [0, -.86, 0]] };
function build(L) {
  const s = bodyMeshes(L), B = BUILD[L.build] || 1, H = HEADS[L.headSize] || HEADS.보통, put = p => [p[0] * H, (p[1] - .05) * H, p[2] * H + .02]; s.head = new Mesh().add(headMesh(L), put);
  /* 몸을 더 두툼하게: [가로, 앞뒤] 배율 */
  const FAT = { spine: [1.1, 1.06], hips: [1.13, 1.09], ua: [1.12, 1.12], fa: [1.15, 1.15], hd: [1.1, 1.1], th: [1.13, 1.13], sh: [1.17, 1.17], ft: [1.1, 1.08] };
  for (const k in s) { const f = FAT[k] || FAT[k.slice(0, 2)]; if (f && k !== 'head') for (const t of s[k].t) t.p = t.p.map(q => [q[0] * f[0], q[1], q[2] * f[1]]); }
  for (const f of [hairMesh, glassMesh, accMesh]) s.head.add(f(L), put);
  const off = { uaL: [(B - 1) * .5, 0, 0], uaR: [-(B - 1) * .5, 0, 0] };
  let tris = 0; for (const k in s) tris += s[k].t.length; return { seg: s, off, tris, face: faceTexture(L) };
}

/* ---------- 동작 (관절 각도, 도) ---------- */
const mat = (r, p) => { const [x, y, z] = r.map(v => v * D), a = Math.cos(x), b = Math.sin(x), c = Math.cos(y), d = Math.sin(y), e = Math.cos(z), f = Math.sin(z); return [c * e, -c * f, d, p[0], a * f + b * e * d, a * e - b * f * d, -b * c, p[1], b * f - a * e * d, b * e + a * f * d, a * c, p[2]]; };
const mm = (A, B) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o.push(A[r * 4] * B[c] + A[r * 4 + 1] * B[4 + c] + A[r * 4 + 2] * B[8 + c] + (c === 3 ? A[r * 4 + 3] : 0)); return o; };
const mp = (M, p) => [0, 1, 2].map(r => M[r * 4] * p[0] + M[r * 4 + 1] * p[1] + M[r * 4 + 2] * p[2] + M[r * 4 + 3]);
/* 손발 위치로 자세 잡기 (역운동학). 좌표는 발밑 기준, +z가 상대 쪽
   h:[좌우, 낮춘 높이, 앞뒤] 골반 / L,R:[x, z, 발끝 방향, 뒤꿈치 각도, 든 높이] 발 / wl,wr 손목 / el,er 팔꿈치가 향할 쪽 / look:[고개 숙임, 방향, 기울기] */
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k), unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const O = [0, 0, 0], rot = r => mat(r, O), rel = (A, B) => mm([A[0], A[4], A[8], 0, A[1], A[5], A[9], 0, A[2], A[6], A[10], 0], B), euler = m => [Math.atan2(-m[6], m[10]) / D, Math.asin(clamp(m[2], -1, 1)) / D, Math.atan2(-m[1], m[0]) / D];
function limb(from, to, pole, a, b, arm) {
  const v = sub(to, from), d = clamp(Math.hypot(...v), .3, (a + b) * .999), u = unit(v), e = unit(add(pole, u, -dot(pole, u))), al = Math.acos(clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1)), k = 180 - Math.acos(clamp((a * a + b * b - d * d) / (2 * a * b), -1, 1)) / D;
  const t = add(u.map(q => q * Math.cos(al)), e, Math.sin(al)), Y = t.map(q => -q), X = unit(cross(arm ? e.map(q => -q) : e, u)), Z = cross(X, Y);
  return { M: [X[0], Y[0], Z[0], 0, X[1], Y[1], Z[1], 0, X[2], Y[2], Z[2], 0], k: arm ? -k : k };
}
function G(o) {
  const ps = { hips: o.hips, spine: o.spine, y: 0, x: o.h[0], z: o.h[2], up: [...(o.up || [0, 0]), 0], hdL: o.hl || [0, 0, 0], hdR: o.hr || [0, 0, 0] };
  const H = mat(o.hips, [o.h[0], BONES.hips[1][1] - o.h[1], o.h[2]]), S = mm(H, mat(o.spine, BONES.spine[1]));
  ps.head = euler(rel(S, rot(o.look)));
  for (const [s, f] of [['L', o.L], ['R', o.R]]) {
    const W = rot([0, f[2], 0]), F = mm(W, rot([f[3] || 0, 0, 0])), toe = add([f[0], .297 + (f[4] || 0), f[1]], mp(W, [0, -.297, .58])), ank = add(toe, mp(F, [0, -.297, .58]), -1);
    const l = limb(mp(H, BONES['th' + s][1]), ank, mp(rot([0, f[2] * .75 + (s === 'L' ? 7 : -2), 0]), [0, .1, 1]), .96, .86);
    ps['th' + s] = euler(rel(H, l.M)); ps['sh' + s] = [l.k, 0, 0]; ps['ft' + s] = euler(rel(mm(l.M, rot([l.k, 0, 0])), F));
  }
  for (const [s, w, e, i] of [['L', o.wl, o.el, 0], ['R', o.wr, o.er, 1]]) {
    const l = limb(mp(S, add(BONES['ua' + s][1], [0, ps.up[i], 0])), w, e, .62, .56, 1);
    ps['ua' + s] = euler(rel(S, l.M)); ps['fa' + s] = [l.k, 0, 0];
  }
  return ps;
}
/* 복싱 준비 자세: 앞발·뒷발은 바닥에 고정, 골반이 앞뒤로 실리고 어깨와 손이 조금 늦게 따라옴 */
const BOX = { hips: [3, -40, 0], spine: [9, -6, -3], look: [5, -13, -1], h: [0, .27, .02], up: [.07, .05], L: [.3, .5, -6, 0], R: [-.34, -.62, -44, 20], wl: [.4, 3.2, 1.14], el: [.55, -1, -.1], wr: [-.36, 3.17, .68], er: [-.75, -1, .25], hl: [0, 14, 6], hr: [0, -12, -8] };
const guard = (f = 0, o = {}) => { const a = Math.sin(f), b = Math.sin(f - .7), c = Math.cos(2 * f); return G({ ...BOX, hips: [3, -40 + 2.5 * a, .8 * a], spine: [9 + 1.2 * c, -6 + 2.5 * b, -3 - b], look: [5 - .8 * c, -13, -1 + .8 * b], h: [.012 * a, .27 + .018 * c, .02 + .055 * a], up: [.07 + .012 * b, .05 - .012 * b], R: [-.34, -.62, -44, 20 + 4 * a], wl: [.4 + .015 * b, 3.2 + .03 * Math.cos(f - .4) - .018 * c, 1.14 + .06 * b], wr: [-.36 + .012 * b, 3.17 + .022 * Math.sin(2 * f - .9), .68 + .05 * a], ...o }); };
const ST = guard();
/* 걷기·치기처럼 발이 앞뒤로 움직이는 동작의 바탕 */
const MV = { ...ST, hips: [0, -32, 0], thL: [-26, 0, 7], shL: [26, 0, 0], ftL: [0, 8, 0], thR: [14, 0, -9], shR: [22, 0, 0], ftR: [-30, -10, 0], head: [-4, 34, 0] };
const P = o => ({ ...MV, ...o }), Q = o => ({ ...ST, ...o });
const NEU = P({ up: [0, 0, 0], x: 0, hdL: [0, 0, 0], hdR: [0, 0, 0],  hips: [0, 0, 0], spine: [0, 0, 0], head: [0, 0, 0], uaL: [2, 0, 9], faL: [-12, 0, 0], uaR: [2, 0, -9], faR: [-12, 0, 0], thL: [0, 0, 3], shL: [0, 0, 0], ftL: [0, 8, 0], thR: [0, 0, -3], shR: [0, 0, 0], ftR: [0, -8, 0] });
const ANIM = {
  서기: { loop: 1, k: [[0, NEU], [.8, { ...NEU, spine: [2, 0, 0], uaL: [3, 0, 12], uaR: [3, 0, -12] }], [1.6, NEU]] },
  준비: { loop: 1, lin: 1, k: Array.from({ length: 17 }, (_, i) => [i * .125, guard(i / 16 * 2 * Math.PI)]) },
  걷기: { loop: 1, lin: 1, k: Array.from({ length: 17 }, (_, i) => { const f = i / 16, foot = q => { q = (q + 1) % 1; return q < .55 ? [lerp(.62, -.62, q / .55), clamp((q - .32) / .23, 0, 1) * 34, 0] : [lerp(-.62, .62, (q - .55) / .45), 34 * (1 - (q - .55) / .3) * (q < .85 ? 1 : 0), Math.sin((q - .55) / .45 * Math.PI) * .24]; }, l = foot(f), r = foot(f + .5), w = Math.cos(f * 2 * Math.PI), b = Math.cos(f * 4 * Math.PI);
    return [f * .84, G({ ...BOX, hips: [4, -24 - 9 * w, 0], spine: [9, -8 + 8 * w, -2], h: [.02 * Math.sin(f * 2 * Math.PI), .2 + .035 * b, .04], L: [.23, l[0], -3, l[1], l[2]], R: [-.25, r[0], -12, r[1], r[2]], wl: [.4, 3.24 - .03 * b, 1.14 - .06 * w], wr: [-.36, 3.22 - .03 * b, .7 + .05 * w] })]; }) },
  주먹: { k: [[0, ST], [.09, G({ ...BOX, hips: [4, -56, 0], spine: [10, -14, 2], h: [-.04, .31, -.08], R: [-.34, -.62, -48, 12], wl: [.34, 3.4, .92], wr: [-.32, 3.24, .3] })],
    ...[[.17, 0], [.27, .02]].map(([t, q]) => [t, G({ ...BOX, hips: [6, 14, 0], spine: [12, 26 - q * 60, -3], look: [4, -8, -5], h: [.02, .31, .24], up: [.02, .12], R: [-.32, -.6, -12, 44], wl: [.36, 3.36, .72], wr: [.02, 3.46, 2.1 - q], er: [-1, -.35, 0], hr: [0, -70, 0] })]), [.42, guard(.6)], [.56, ST]] },
  발차기: { k: [[0, ST], [.12, P({ hips: [0, 10, 0], spine: [-4, -10, 0], head: [0, 8, 0], thR: [-78, 0, -4], shR: [98, 0, 0], ftR: [-10, 0, 0], thL: [2, 0, 5], shL: [10, 0, 0], ftL: [-10, 14, 0] })], [.2, P({ hips: [-20, 16, 0], spine: [-10, -16, 0], head: [22, 0, 0], thR: [-88, 0, 0], shR: [6, 0, 0], ftR: [-6, 0, 0], thL: [14, 0, 5], shL: [12, 0, 0], ftL: [-6, 18, 0], uaL: [-20, 0, 44], uaR: [24, 0, -40], faR: [-60, 0, 0], z: .1 })], [.36, P({ hips: [-20, 16, 0], spine: [-10, -16, 0], head: [22, 0, 0], thR: [-86, 0, 0], shR: [10, 0, 0], ftR: [-6, 0, 0], thL: [14, 0, 5], shL: [12, 0, 0], ftL: [-6, 18, 0], uaL: [-20, 0, 44], uaR: [24, 0, -40], faR: [-60, 0, 0], z: .1 })], [.48, P({ hips: [0, 0, 0], thR: [-60, 0, -4], shR: [90, 0, 0], thL: [2, 0, 5], shL: [10, 0, 0], ftL: [-10, 14, 0] })], [.68, ST]] },
  막기: { k: [[0, ST], ...[.1, .7].map((t, i) => [t, G({ ...BOX, hips: [6, -34, 0], spine: [19, 2, 0], look: [18, -12, 0], h: [-.02, .39, -.1], up: [.12, .12], wl: [.24, 3.32 + i * .02, .8], wr: [-.27, 3.34 + i * .02, .76], el: [.1, -1, .35], er: [-.2, -1, .2], hl: [0, 10, 0], hr: [0, -10, 0] })]), [.9, ST]] },
  맞기: { k: [[0, ST], [.07, G({ ...BOX, hips: [-4, -50, 0], spine: [-17, -18, 6], look: [-24, -40, 12], h: [-.04, .22, -.3], L: [.3, .5, -6, -8], R: [-.34, -.62, -44, 4], up: [0, 0], wl: [.42, 2.75, .72], wr: [-.75, 2.8, .05], el: [.8, -.6, -.4], er: [-.6, -.6, -.6] })], [.24, G({ ...BOX, hips: [-2, -47, 0], spine: [-10, -13, 4], look: [-10, -30, 8], h: [-.04, .26, -.26], R: [-.34, -.62, -44, 6], up: [0, 0], wl: [.32, 2.95, .8], wr: [-.55, 2.95, .2], el: [.6, -.8, -.3], er: [-.6, -.8, -.4] })], [.5, ST]] },
  점프: { k: [[0, ST], [.12, P({ spine: [20, -8, 0], thL: [-56, 0, 8], shL: [84, 0, 0], ftL: [-28, 8, 0], thR: [-24, 0, -9], shR: [84, 0, 0], ftR: [-58, -10, 0] })], [.24, P({ air: 1, y: .8, spine: [-2, -8, 0], uaL: [-120, 0, 24], faL: [-40, 0, 0], uaR: [-110, 0, -24], faR: [-40, 0, 0], thL: [-10, 0, 6], shL: [20, 0, 0], ftL: [24, 0, 0], thR: [14, 0, -6], shR: [24, 0, 0], ftR: [24, 0, 0] })], [.44, P({ air: 1, y: 1.35, uaL: [-80, 0, 34], uaR: [-70, 0, -34], thL: [-64, 0, 8], shL: [88, 0, 0], ftL: [16, 0, 0], thR: [-30, 0, -8], shR: [70, 0, 0], ftR: [16, 0, 0] })], [.66, P({ air: 1, y: .35, uaL: [-50, 0, 40], uaR: [-40, 0, -40], thL: [-20, 0, 6], shL: [30, 0, 0], ftL: [6, 0, 0], thR: [4, 0, -6], shR: [30, 0, 0], ftR: [6, 0, 0] })], [.76, P({ spine: [20, -8, 0], thL: [-52, 0, 8], shL: [78, 0, 0], ftL: [-26, 8, 0], thR: [-20, 0, -9], shR: [78, 0, 0], ftR: [-56, -10, 0] })], [.98, ST]] },
};
function pose(name, t) { const A = ANIM[name] || ANIM.준비, K = A.k, len = K[K.length - 1][0]; t = A.loop ? t % len : Math.min(t, len); let i = 0; while (i < K.length - 2 && t > K[i + 1][0]) i++; let k = clamp((t - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1); if (!A.lin) k = k * k * (3 - 2 * k); const a = K[i][1], b = K[i + 1][1], o = { air: lerp(a.air || 0, b.air || 0, k), y: lerp(a.y, b.y, k), z: lerp(a.z || 0, b.z || 0, k), x: lerp(a.x || 0, b.x || 0, k), len, loop: !!A.loop, done: !A.loop && t >= len }; for (const j in a) if (Array.isArray(a[j])) o[j] = a[j].map((v, q) => lerp(v, b[j][q], k)); return o; }
/* 발이 바닥에 닿게 골반 높이 계산. 회전 순서는 three.js 기본(XYZ)과 같음 */
function solve(ps, off = {}) { const W = {}; for (const j in BONES) { const [pa, q0] = BONES[j], o = off[j], q = o ? q0.map((v, i) => v + o[i]) : q0.slice(); if (ps.up && j[0] === 'u') q[1] += ps.up[j === 'uaL' ? 0 : 1]; const m = mat(ps[j] || [0, 0, 0], q); W[j] = pa ? mm(W[pa], m) : m; } let lo = 9; for (const f of ['ftL', 'ftR']) for (const x of [-.18, .18]) for (const z of [-.25, .58]) lo = Math.min(lo, mp(W[f], [x, -.297, z])[1]); const dy = -lo + (ps.y || 0); for (const j in W) { W[j][7] += dy; W[j][11] += ps.z || 0; W[j][3] += ps.x || 0; } return { W, hipY: BONES.hips[1][1] + dy }; }

/* 두 발이 같이 바닥을 딛게 뒷무릎을 미리 맞춤 (발바닥 기울기는 그대로) */
const low = (W, f) => { let l = 9; for (const x of [-.18, .18]) for (const z of [-.25, .58]) l = Math.min(l, mp(W[f], [x, -.297, z])[1]); return l; };
function level(p) { const k0 = p.shR[0], f0 = p.ftR[0], q = v => ({ ...p, shR: [v, p.shR[1], p.shR[2]], ftR: [f0 - (v - k0), p.ftR[1], p.ftR[2]] }), gap = v => { const { W } = solve(q(v)); return low(W, 'ftR') - low(W, 'ftL'); }; let a = 0, b = 115; if (gap(a) > 0) return q(a); for (let i = 0; i < 18; i++) { const m = (a + b) / 2; gap(m) > 0 ? b = m : a = m; } return q((a + b) / 2); }
for (const n of ['발차기', '점프']) ANIM[n].k.forEach((f, i, K) => { if (f[1].air || f[1] === ST || (n === '발차기' && i && i < K.length - 1)) return; f[1] = level(f[1]); });
/* ---------- three.js 연결 ---------- */
let TX = null;
const nt = (THREE, w, h, data, rep) => { const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; return t; };
/* 비치는 재질의 진하기 */
const OPA = { glass: .22, water: .66, trail: .5 };
/* 폴리곤 목록(Mesh)을 three.js 메시로 바꿔 주는 도구. 캐릭터, 무기, 효과가 같이 씀 */
function maker(THREE, faceTex) {
  if (!TX) { TX = {}; for (const k in TEX) { const d = new Uint8Array(T * T * 4); for (let i = 0; i < T * T; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = clamp(TEX[k][i * 3 + c] * 200, 0, 255); d[i * 4 + 3] = 255; } TX[k] = nt(THREE, T, T, d, 1); } }
  const own = [], M = {}, mt = k => M[k] || (own.push(M[k] = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, map: k === 'face' ? faceTex : TX[k] || TX.plain, transparent: !!OPA[k], opacity: OPA[k] || 1, depthWrite: !OPA[k] })), M[k]);
  return { own, dispose() { own.forEach(o => o.dispose()); }, put(group, mesh) {
    const by = {}; for (const t of mesh?.t || []) (by[t.m] ||= []).push(t);
    for (const k in by) { const n = by[k].length, p = new Float32Array(n * 9), c = new Float32Array(n * 9), u = new Float32Array(n * 6), s = k === 'face' ? 1 : 1.275; by[k].forEach((t, i) => { for (let v = 0; v < 3; v++) { p.set(t.p[v], i * 9 + v * 3); c.set(t.c.map(x => x / 255 * s), i * 9 + v * 3); u.set(t.uv[v], i * 6 + v * 2); } });
      const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(p, 3)); G.setAttribute('color', new THREE.BufferAttribute(c, 3)); G.setAttribute('uv', new THREE.BufferAttribute(u, 2)); G.computeVertexNormals(); own.push(G); group.add(new THREE.Mesh(G, mt(k))); }
    return group; } };
}
function toThree(THREE, L) {
  const b = build(L), f = b.face, fl = new Uint8Array(f.w * f.h * 4); for (let y = 0; y < f.h; y++) fl.set(f.data.subarray(y * f.w * 4, (y + 1) * f.w * 4), (f.h - 1 - y) * f.w * 4);
  const ft = nt(THREE, f.w, f.h, fl), mk = maker(THREE, ft), root = new THREE.Group(), joints = {}; mk.own.push(ft);
  for (const j in BONES) { const [pa, q] = BONES[j], g = joints[j] = new THREE.Group(), o = b.off[j] || [0, 0, 0]; g.position.set(q[0] + o[0], q[1] + o[1], q[2] + o[2]); (pa ? joints[pa] : root).add(g); mk.put(g, b.seg[j]); }
  const apply = ps => { for (const j in joints) { const r = ps[j]; if (r) joints[j].rotation.set(r[0] * D, r[1] * D, r[2] * D); } joints.hips.position.y = solve(ps, b.off).hipY; joints.hips.position.z = ps.z || 0; joints.hips.position.x = ps.x || 0; if (ps.up) { joints.uaL.position.y = BONES.uaL[1][1] + ps.up[0]; joints.uaR.position.y = BONES.uaR[1][1] + ps.up[1]; } };
  apply(pose('준비', 0)); return { root, joints, apply, off: b.off, tris: b.tris, dispose: mk.dispose };
}
/* weapons3d.js 가 가져다 쓰는 계산 도구 */
const kit = { Mesh, rgb, mul, clamp, lerp, rng, D, mat, mm, mp, rot, rel, euler, limb, sub, add, unit, cross, dot, G, BOX, OPA };
g.CF = { build, pose, solve, toThree, maker, kit, faceTexture, mp, TEX, T, BONES, ANIM: Object.keys(ANIM), LIST: { hair: Object.keys(HAIR), hairColor: Object.keys(HAIRC), face: Object.keys(FACE), eyes: Object.keys(EYES), brows: Object.keys(BROWS), mouth: Object.keys(MOUTHS), glasses: ['없음', ...Object.keys(GLASS)], acc: ['없음', '무선이어폰', '머리띠', '볼밴드'], skin: Object.keys(SKINS), wear: Object.keys(WEAR), build: Object.keys(BUILD), headSize: Object.keys(HEADS) }, HAIRC, SKINS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
