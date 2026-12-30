/* 영일고 격투 게임 무기 (character3d.js 다음에 불러오기)
   CF.WEAPONS                          무기 목록. 이름마다 모델, 잡는 법, 동작이 들어 있음
   CF.act(무기, 동작, 시간, off)       그 순간의 자세. 없는 무기 이름이면 맨손 동작(CF.pose)
   CF.gear(THREE, 캐릭터, 무기)        캐릭터 손에 무기를 쥐여 줌 -> { update(자세), dispose() }
   CF.mix(자세A, 자세B, k)             동작이 바뀔 때 부드럽게 잇기
   CF.addWeapon(이름, 정의)            새 무기 추가. 아래 '삼선 슬리퍼'가 짧은 예시
   동작 이름: 준비 걷기 기본 기술1 기술2 필살기 막기 맞기 점프 서기
   동작마다 hit(맞는 순간, 초), move(앞으로 가는 거리 [초, 거리]), away(손에서 떠난 구간), view와 tall(화면에 담을 앞쪽 거리, 높이)이 있음 */
(function (g) {
'use strict';
const F = g.CF, K = F.kit, { Mesh, rgb, mul, clamp, lerp, rng, D, mat, mm, mp, rot, rel, euler, limb, sub, add, unit, cross, dot, G, BOX } = K;
const PI2 = Math.PI * 2, seg = (t, a, b) => clamp((t - a) / (b - a), 0, 1), ease = k => k * k * (3 - 2 * k), range = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/* ======================== 1. 모델 ========================
   무기 원점 = 오른손이 쥐는 곳, +y = 무기 끝 쪽, 단위는 캐릭터와 같음(키 4.9) */
const C = { 나무: rgb('#c58d4c'), 나무진한: rgb('#94612f'), 쇠: rgb('#6d7886'), 쇠밝은: rgb('#aab4c0'), 흰: [240, 241, 244], 검정: [38, 38, 46], 파랑: rgb('#2f62b8'), 물: [150, 208, 250], 물진한: [92, 160, 232] };
/* 두 점을 잇는 각진 막대 */
function bar(m, a, b, r, col, mt = 'plain', n = 4, r2 = r) {
  const u = unit(sub(b, a)), x = unit(cross(u, Math.abs(u[1]) > .9 ? [0, 0, 1] : [0, 1, 0])), y = cross(u, x), P = (c, q, k) => add(add(c, x, Math.cos((k + .5) * PI2 / n) * q), y, Math.sin((k + .5) * PI2 / n) * q);
  for (let k = 0; k < n; k++) { const c = mul(col, [1, .82, .9, 1.06][k % 4]); m.quad(P(a, r, k), P(a, r, k + 1), P(b, r2, k + 1), P(b, r2, k), c, mt).tri(a, P(a, r, k), P(a, r, k + 1), mul(col, .7), mt).tri(b, P(b, r2, k), P(b, r2, k + 1), col, mt); }
  return m;
}
/* 납작한 판: 테두리 점 [x, y] 목록을 z 두께로 */
function plate(m, pts, z0, z1, col, side = mul(col, .7), mt = 'plain') {
  const n = pts.length, c = [0, 1].map(i => pts.reduce((s, p) => s + p[i], 0) / n);
  for (let k = 0; k < n; k++) { const a = pts[k], b = pts[(k + 1) % n]; m.tri([...c, z1], [...a, z1], [...b, z1], col, mt).tri([...c, z0], [...b, z0], [...a, z0], mul(col, .86), mt).quad([...a, z0], [...b, z0], [...b, z1], [...a, z1], side, mt); }
  return m;
}
const moved = (m, f) => new Mesh().add(m, f);

function mop() {
  const m = new Mesh(), r = rng(4);
  bar(m, [0, -.55, 0], [0, 2.3, 0], .062, C.파랑, 'plain', 6); bar(m, [0, -.62, 0], [0, -.5, 0], .08, C.검정, 'plain', 6);
  m.box(0, 2.34, 0, .74, .2, .2, C.쇠밝은); m.box(0, 2.34, 0, .24, .28, .26, mul(C.파랑, .8));
  /* 걸레 가닥 두 겹 */
  for (const [z, n, len] of [[.09, 9, .82], [-.09, 9, .74], [0, 7, .9]]) for (let i = 0; i < n; i++) {
    const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, x = u * .32, x1 = u * .54, y1 = 2.42 + len - Math.abs(u) * .18 - r() * .1, w = .062, k = (i % 2 ? .82 : 1) * (.94 + r() * .1), c = mul([226, 224, 212], k), z1 = z * 2.4 + (r() - .5) * .08;
    m.quad([x - w, 2.42, z], [x + w, 2.42, z], [lerp(x, x1, .6) + w, lerp(2.42, y1, .6), z1 + .05], [lerp(x, x1, .6) - w, lerp(2.42, y1, .6), z1 + .05], c, 'cloth').quad([lerp(x, x1, .6) - w, lerp(2.42, y1, .6), z1 + .05], [lerp(x, x1, .6) + w, lerp(2.42, y1, .6), z1 + .05], [x1 + w * .7, y1, z1], [x1 - w * .7, y1, z1], mul(c, .84), 'cloth');
  }
  return m;
}
function ruler() {
  const m = new Mesh(), a = -.32, b = 1.5, w = .13, y = [244, 226, 130];
  plate(m, [[-w, a], [w, a], [w, b], [-w, b]], -.022, .022, y, mul(y, .72));
  /* 눈금: 앞뒤 양면 */
  for (const z of [-.026, .026]) for (let i = 0; i <= 15; i++) { const q = lerp(.3, b - .05, i / 15), l = i % 5 ? .07 : .15; m.quad([w, q - .012, z], [w - l, q - .012, z], [w - l, q + .012, z], [w, q + .012, z], C.검정); }
  for (const z of [-.027, .027]) m.quad([-w, a, z], [-w + .045, a, z], [-w + .045, b, z], [-w, b, z], [198, 60, 48]);
  return m;
}
/* 의자: 바닥 y=0, 등받이가 -z 쪽 */
function chairRaw() {
  const m = new Mesh(), w = .5, h = 1.02, top = 2.05;
  for (const s of [-1, 1]) { bar(m, [s * w, 0, .46], [s * w, h, .42], .05, C.쇠); bar(m, [s * w, 0, -.5], [s * w, h, -.42], .05, C.쇠); bar(m, [s * w, h, -.42], [s * w, top, -.52], .05, C.쇠); bar(m, [s * w, h - .06, .42], [s * w, h - .06, -.42], .042, C.쇠); bar(m, [s * w, .3, .45], [s * w, .3, -.47], .034, mul(C.쇠, .85)); for (const z of [.46, -.5]) m.box(s * w, .03, z, .14, .1, .14, C.검정); }
  bar(m, [-w, .3, -.47], [w, .3, -.47], .034, mul(C.쇠, .85));
  m.box(0, h + .03, .02, 1.12, .09, 1.02, C.나무, 'hair'); m.box(0, h - .03, .02, 1.06, .04, .96, C.나무진한);
  m.box(0, 1.84, -.47, 1.1, .4, .08, C.나무, 'hair'); m.box(0, 1.4, -.44, 1.0, .1, .06, C.나무진한);
  return m;
}
function deskRaw() {
  const m = new Mesh(), w = .78, d = .48, h = 1.62;
  for (const s of [-1, 1]) { for (const e of [-1, 1]) { bar(m, [s * w * .9, 0, e * d * .85], [s * w * .9, h, e * d * .85], .05, C.쇠); m.box(s * w * .9, .03, e * d * .85, .14, .1, .14, C.검정); } bar(m, [s * w * .9, .25, -d * .85], [s * w * .9, .25, d * .85], .036, C.쇠); }
  m.box(0, h + .04, 0, w * 2, .1, d * 2, C.나무, 'hair'); m.box(0, h - .2, -.02, w * 1.7, .3, d * 1.7, mul(C.쇠밝은, .9)); m.box(0, h - .19, d * .84, w * 1.5, .16, .02, C.검정);
  return m;
}
/* 등받이 기둥을 양손으로 잡고 다리가 앞(+y)으로 가게 뒤집음. 오른손이 원점, 왼손은 +x */
const CG = 1.78, CS = 1.14, chair = () => moved(chairRaw(), p => [p[0] * CS + .5, (CG - p[1]) * CS, (p[2] + .47) * CS]);
function racket() {
  const m = new Mesh(), n = 14, cy = 1.72, rx = .4, ry = .52, P = (k, e) => [Math.sin(k * PI2 / n) * (rx + e), cy + Math.cos(k * PI2 / n) * (ry + e)], z = .035;
  bar(m, [0, -.3, 0], [0, .34, 0], .078, C.검정, 'plain', 6); for (let i = 0; i < 4; i++) bar(m, [0, -.18 + i * .13, 0], [0, -.14 + i * .13, 0], .084, [86, 86, 98], 'plain', 6);
  bar(m, [0, .34, 0], [0, 1.24, 0], .034, C.쇠밝은); m.tri([-.12, 1.26, 0], [.12, 1.26, 0], [0, 1.08, 0], [214, 62, 48]);
  for (let k = 0; k < n; k++) { const a = P(k, 0), b = P(k + 1, 0), A = P(k, .055), B = P(k + 1, .055), c = k % 7 < 2 ? C.흰 : [214, 62, 48]; for (const s of [-1, 1]) m.quad([...a, s * z], [...b, s * z], [...B, s * z], [...A, s * z], s > 0 ? c : mul(c, .85)); m.quad([...A, -z], [...B, -z], [...B, z], [...A, z], mul(c, .8)).quad([...a, -z], [...b, -z], [...b, z], [...a, z], mul(c, .65)); }
  for (let i = -3; i <= 3; i++) { const x = i * .1, h = ry * Math.sqrt(1 - (x / rx) ** 2); m.quad([x - .011, cy - h, 0], [x + .011, cy - h, 0], [x + .011, cy + h, 0], [x - .011, cy + h, 0], C.흰); }
  for (let i = -4; i <= 4; i++) { const y = i * .105, h = rx * Math.sqrt(1 - (y / ry) ** 2); m.quad([-h, cy + y - .011, .004], [h, cy + y - .011, .004], [h, cy + y + .011, .004], [-h, cy + y + .011, .004], C.흰); }
  for (let k = 0; k < n; k++) m.tri([0, cy, 0], [...P(k, 0), 0], [...P(k + 1, 0), 0], [236, 240, 250], 'glass');
  return m;
}
function slipper() {
  const m = new Mesh(), sole = [[-.13, -.36], [.13, -.36], [.22, -.2], [.22, .2], [.28, .62], [.28, .94], [.17, 1.13], [-.1, 1.17], [-.24, 1.0], [-.27, .66], [-.21, .2], [-.22, -.2]], navy = [40, 46, 74];
  plate(m, sole, -.1, -.03, [232, 233, 238], [205, 207, 216]); plate(m, sole.map(p => [p[0] * .97, p[1] * .985]), -.03, .06, navy, mul(navy, .8), 'cloth');
  /* 발등 띠 + 하얀 줄 세 개 */
  const arch = [[-.29, .02], [-.27, .2], [-.14, .33], [.02, .36], [.17, .32], [.28, .19], [.3, .02]], y = [.5, .57, .63, .69, .75, .81, .87, .95];
  for (let j = 0; j < 7; j++) for (let k = 0; k < 6; k++) { const f = q => 1 - q * .1, a = arch[k], b = arch[k + 1], u = f(y[j] - .5), v = f(y[j + 1] - .5), c = j % 2 ? C.흰 : navy; m.quad([a[0], y[j], a[1] * u], [b[0], y[j], b[1] * u], [b[0], y[j + 1], b[1] * v], [a[0], y[j + 1], a[1] * v], mul(c, [.8, .92, 1.05, 1.05, .92, .8][k]), 'plain'); }
  return m;
}

/* 교과서: 책등(왼쪽)을 쥠. 앞표지 쪽 절반(bookLid)이 책등을 축으로 열림 */
const HX = -.24, BW = .98, B0 = -.27, B1 = 1.16, GREEN = rgb('#2f7d5b'), PAPER = [246, 243, 232];
const TITLE = ['....###........##...##....', '...#####....##########....', '.####.####....####..###...', '.###...###...##..##.###...', '.............######.##....', '###########...####..##....', '###########...............', '.....##......#########....', '.....##......#########....', '.....##.............##....', '.....##.............##....'];
function half(front) {
  const m = new Mesh(), s = front ? 1 : -1, x0 = front ? 0 : HX, z = v => v * s;
  m.box(x0 + BW / 2, (B0 + B1) / 2, z(.115), BW, B1 - B0, .03, GREEN, 'cloth'); m.box(x0 + BW / 2 - .02, (B0 + B1) / 2, z(.05), BW - .08, B1 - B0 - .07, .1, PAPER);
  m.box(x0 - .005, (B0 + B1) / 2, z(.06), .05, B1 - B0, .13, mul(GREEN, .75), 'cloth');
  /* 안쪽 글줄 */
  for (let i = 0; i < 9; i++) { const y = B1 - .2 - i * .13, w = i % 4 === 3 ? .4 : .7; m.quad([x0 + .12, y, z(-.002)], [x0 + .12 + w, y, z(-.002)], [x0 + .12 + w, y + .035, z(-.002)], [x0 + .12, y + .035, z(-.002)], [120, 122, 134]); }
  if (front) {
    const q = (a, b, c, d, col, e) => m.quad([a, b, .131 + e], [c, b, .131 + e], [c, d, .131 + e], [a, d, .131 + e], col); q(.08, .55, .94, 1.04, [250, 250, 246], 0); q(.08, -.17, .94, -.07, [255, 206, 74], 0);
    TITLE.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') { let e = i; while (row[e + 1] === '#') e++; q(.115 + i * .034, .98 - j * .034 - .034, .115 + (e + 1) * .034, .98 - j * .034, [30, 34, 44], .004); i = e; } });
    /* 표지 그림: 세모와 동그라미 */
    m.tri([.18, .02, .135], [.52, .02, .135], [.35, .36, .135], [255, 206, 74]); for (let k = 0; k < 8; k++) { const p = i => [.7 + Math.sin(i * PI2 / 8) * .16, .2 + Math.cos(i * PI2 / 8) * .16, .135]; m.tri([.7, .2, .135], p(k), p(k + 1), [250, 250, 246]); }
  }
  return m;
}

/* ---------- 효과 모델 ---------- */
const star = (n, R, r, col) => { const m = new Mesh(); for (let k = 0; k < n * 2; k++) { const q = i => { const a = i * Math.PI / n, d = i % 2 ? r : R; return [Math.sin(a) * d, Math.cos(a) * d, 0]; }; m.tri([0, 0, .07], q(k), q(k + 1), mul(col, k % 2 ? 1 : .88)).tri([0, 0, -.07], q(k), q(k + 1), mul(col, .8)); } return m; };
const PROPS = {
  셔틀콕: () => { const m = new Mesh(); m.loft([[-.02, .1, .1], [.1, .1, .1], [.17, .05, .05]], { n: 6, pow: 1, mat: 'plain', col: i => i ? [246, 240, 226] : [230, 220, 200] }); m.loft([[-.02, .085, .085], [-.1, .1, .1]], { n: 8, pow: 1, mat: 'plain', cap0: false, cap1: false, col: () => [206, 58, 46] }); m.loft([[-.1, .1, .1], [-.46, .27, .27]], { n: 8, pow: 1, mat: 'plain', cap0: false, cap1: false, col: (i, k) => k % 2 ? [250, 250, 252] : [204, 210, 224] }); return m; },
  웅덩이: () => { const m = new Mesh(), n = 14, R = range(n, k => 1 + Math.sin(k * 2.4) * .16), P = (k, q, y) => { k %= n; return [Math.sin(k * PI2 / n) * R[k] * q, y, Math.cos(k * PI2 / n) * R[k] * q * 1.15]; }; for (let k = 0; k < n; k++) { m.tri([0, .03, 0], P(k, .8, .03), P(k + 1, .8, .03), C.물, 'water').quad(P(k, .8, .03), P(k, 1, .03), P(k + 1, 1, .03), P(k + 1, .8, .03), C.흰, 'water'); } for (const [x, z, a] of [[-.3, .3, .5], [.35, -.2, .4], [.1, .62, .3]]) m.quad([x - a / 2, .05, z - .03], [x + a / 2, .05, z - .03], [x + a / 2 - .08, .05, z + .05], [x - a / 2 + .08, .05, z + .05], C.흰); return m; },
  물결: () => { const m = new Mesh(), n = 8; for (let i = 0; i < n; i++) { const X = q => lerp(-1.25, 1.25, q / n), H = q => .72 + (q % 2 ? .22 : 0) - Math.abs(q / n - .5) * .5, a = X(i), b = X(i + 1), p = H(i), q = H(i + 1);
    m.quad([a, 0, -.75], [b, 0, -.75], [b, q * .62, -.08], [a, p * .62, -.08], C.물진한, 'water').quad([a, p * .62, -.08], [b, q * .62, -.08], [b, q, .22], [a, p, .22], C.물, 'water').quad([a, p, .22], [b, q, .22], [b, q * .8, .42], [a, p * .8, .42], C.흰).quad([a, p * .8, .42], [b, q * .8, .42], [b, 0, .05], [a, 0, .05], mul(C.물진한, .9), 'water'); } return m; },
  물방울: () => { const m = new Mesh(); m.loft([[-.12, .04, .04], [-.02, .12, .12], [.18, .01, .01]], { n: 5, pow: 1, mat: 'plain', col: i => i ? C.흰 : C.물 }); return m; },
  책상: deskRaw, 의자: chairRaw, 슬리퍼: slipper,
  날아가는의자: () => moved(chair(), p => [p[0] - .5, p[1] - .7, p[2] - .4]), /* 쥔 방향 그대로, 가운데가 원점 */
  별: () => star(5, .3, .13, [255, 214, 64]), 번쩍: () => star(8, .6, .2, [255, 250, 226]),
  먼지: () => { const m = new Mesh(); m.loft([[-.2, .12, .12], [-.08, .24, .24], [.1, .22, .22], [.22, .08, .08]], { n: 6, pow: 1, mat: 'cloth', col: i => mul([226, 218, 202], [.84, 1, 1.05][i]) }); return m; },
  종이: () => { const m = new Mesh(), w = .3, h = .4; m.quad([-w, -h, 0], [w, -h, .06], [w, 0, 0], [-w, 0, -.05], PAPER).quad([-w, 0, -.05], [w, 0, 0], [w, h, .1], [-w, h, .04], [255, 253, 246]); for (let i = 0; i < 4; i++) for (const z of [-.03, .1]) m.quad([-.2, -.3 + i * .16, z], [.18, -.3 + i * .16, z], [.18, -.26 + i * .16, z], [-.2, -.26 + i * .16, z], [110, 112, 126]); return m; },
  /* 그래프 선 한 토막: z 방향 길이 1. 밝은 심에 검은 테두리 */
  선: () => new Mesh().box(0, 0, 0, .1, .26, 1, [34, 36, 52]).box(0, 0, 0, .16, .14, 1, [255, 226, 92]),
  점: () => { const m = new Mesh(); m.loft([[-.3, .1, .1], [-.16, .27, .27], [.16, .27, .27], [.3, .1, .1]], { n: 6, pow: 1, mat: 'plain', col: i => i === 1 ? [255, 250, 226] : [255, 226, 92] }); return m; },
  /* 축: z 방향으로 0에서 1까지, 끝에 화살촉. 촉은 따로라 늘려도 안 찌그러짐 */
  축: () => new Mesh().box(0, 0, .5, .09, .09, 1, [250, 250, 252]),
  촉: () => { const m = new Mesh(), q = [[0, .24], [.09, 0], [0, -.24], [-.09, 0]].map(([x, y]) => [x, y, 0]); for (let i = 0; i < 4; i++) m.tri(q[(i + 1) % 4], q[i], [0, 0, .5], [250, 250, 252]).tri(q[i], q[(i + 1) % 4], [0, 0, 0], [170, 176, 196]); return m; },
  눈금: () => new Mesh().box(0, 0, 0, .1, .34, .07, [250, 250, 252]),
  /* 칠판에 쓴 식 "y=sin x": 어느 쪽 옆에서 봐도 바로 읽힘 */
  식: () => { const m = new Mesh().box(0, 0, 0, .12, 1.36, 4.7, [176, 128, 78]).box(0, 0, 0, .17, 1.14, 4.48, [38, 78, 62]), G = ['.....|.....|#...#|#...#|.####|....#|.###.', '.....|.....|.###.|.....|.###.|.....|.....', '.....|.....|.####|#....|.###.|....#|####.', '..#..|.....|..#..|..#..|..#..|..#..|..#..', '.....|.....|####.|#...#|#...#|#...#|#...#', '.....|.....|#...#|.#.#.|..#..|.#.#.|#...#'], X = [0, 7, 14, 18, 23, 30], u = .115;
    for (const d of [1, -1]) G.forEach((g, i) => g.split('|').forEach((row, r) => [...row].forEach((c, k) => { if (c !== '#') return; const z = (X[i] + k - 17.5) * u, y = (3 - r) * u; const P = (p, q) => [d * .1, y - u / 2 + q, -d * (z + p)]; m.quad(P(0, 0), P(u, 0), P(u, u), P(0, u), [255, 252, 236]); }))); return m; },
  /* 자로 그은 줄: 끝이 뾰족하고 눈금이 붙음 */
  줄: () => { const m = new Mesh(), w = .055; m.quad([-w, -1, 0], [w, -1, 0], [w, 1, 0], [-w, 1, 0], [255, 252, 236]).tri([-w, 1, 0], [w, 1, 0], [0, 1.35, 0], [255, 252, 236]).tri([-w, -1, 0], [w, -1, 0], [0, -1.35, 0], [255, 252, 236]); for (let i = -4; i <= 4; i++) m.quad([w, i * .22 - .018, 0], [w + (i % 2 ? .09 : .17), i * .22 - .018, 0], [w + (i % 2 ? .09 : .17), i * .22 + .018, 0], [w, i * .22 + .018, 0], C.검정); return m; },
  /* 뒤돌기 화살표: 상대 둘레를 도는 고리 */
  회오리: () => { const m = new Mesh(), n = 20, q = (k, r, y) => { const a = k / n * 9; return [Math.sin(a) * r, y + (k / n - .5) * 1.5, Math.cos(a) * r]; }; for (let k = 0; k < n; k++) { const h = lerp(.04, .15, k / n); m.quad(q(k, .9, -h), q(k + 1, .9, -h), q(k + 1, .9, h), q(k, .9, h), k % 2 ? [255, 214, 64] : [255, 238, 160]); } m.tri(q(n, .9, -.34), q(n, .9, .34), q(n + 2.6, .9, 0), [255, 214, 64]); return m; },
};

/* ======================== 2. 자세 계산 ======================== */
const frame = (p, d, f) => { const y = unit(d); let z = add(f, y, -dot(f, y)); if (Math.hypot(...z) < 1e-3) z = add([0, 1, .01], y, -dot([0, 1, .01], y)); z = unit(z); const x = cross(y, z); return [x[0], y[0], z[0], p[0], x[1], y[1], z[1], p[1], x[2], y[2], z[2], p[2]]; };
const colY = m => [m[1], m[5], m[9]], back = (S, p) => { const q = [p[0] - S[3], p[1] - S[7], p[2] - S[11]]; return [0, 1, 2].map(c => S[c] * q[0] + S[4 + c] * q[1] + S[8 + c] * q[2]); }, turnBack = (S, d) => [0, 1, 2].map(c => S[c] * d[0] + S[4 + c] * d[1] + S[8 + c] * d[2]), turnOut = (S, d) => [0, 1, 2].map(r => dot([S[r * 4], S[r * 4 + 1], S[r * 4 + 2]], d));
const GP = [0, -.2, .02], REACH = 1.36;
const shoulder = (ps, S, s, off) => mp(S, add(add(F.BONES['ua' + s][1], [0, (ps.up || [0, 0])[s === 'L' ? 0 : 1], 0]), (off && off['ua' + s]) || [0, 0, 0]));
/* 손이 grip 자리에서 막대(방향 Z)를 쥐게 팔을 맞춤. 손목은 팔뚝 방향을 최대한 따라감 */
function arm(ps, S, s, grip, Z, pole, off) {
  const sh = shoulder(ps, S, s, off), U = unit(pole), v0 = sub(grip, sh), d0 = Math.hypot(...v0); Z = unit(Z);
  /* 어깨에 너무 붙으면 팔이 접혀 뒤집히니까 조금 밀어냄 */
  if (d0 < .95) grip = add(sh, unit(v0), .66 + .29 * (d0 / .95) ** 2);
  /* 팔이 팔꿈치 기준 방향과 나란해지면 팔꿈치가 휙 뒤집히니까, 등 뒤 바깥쪽 기준을 섞음 */
  { const u = unit(sub(grip, sh)), P = unit(pole), k = 1 - Math.hypot(...add(P, u, -dot(P, u))), B = turnOut(S, unit([s === 'L' ? .7 : -.7, .25, -1])); pole = add(P, add(B, u, -dot(B, u)), 1.6 * k * k); }
  let H, l = limb(sh, grip, pole, .62, .76, 1), fa = mm(l.M, rot([l.k, 0, 0])), Y = colY(fa);
  /* 팔뚝 방향을 어림잡고 두 번만 다듬음. 팔뚝과 무기가 한 줄이면(찌르기) 팔꿈치 쪽을 기준으로 삼아 손이 팽 돌지 않게 함 */
  for (let i = 0; i < 3; i++) {
    let y = add(Y, Z, -dot(Y, Z)); const w = 1 - Math.min(1, Math.hypot(...y)); y = add(y, add(U, Z, -dot(U, Z)), .15 + w * .9); if (Math.hypot(...y) < .02) { const q = turnOut(S, [0, 0, -1]); y = add(q, Z, -dot(q, Z)); } y = unit(y);
    /* 막대를 비스듬히 쥐어서 손목이 덜 꺾이게 (최대 38도) */
    const b = Math.atan2(dot(Y, Z), Math.max(.2, dot(Y, y))), a = clamp(b * .55, -38 * D, 38 * D), z = unit(add(Z.map(v => v * Math.cos(a)), y, -Math.sin(a))); y = unit(add(y.map(v => v * Math.cos(a)), Z, Math.sin(a)));
    const x = cross(y, z); H = [x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0]; l = limb(sh, sub(grip, mp(H, GP)), pole, .62, .56, 1); fa = mm(l.M, rot([l.k, 0, 0])); Y = unit(add(Y, colY(fa), .5));
  }
  ps['ua' + s] = euler(rel(S, l.M)); ps['fa' + s] = [l.k, 0, 0]; ps['hd' + s] = euler(rel(fa, H));
  const u = unit(sub(grip, sh)), el = add(sh, colY(l.M), -.62), w = add(el, colY(fa), -.56), got = add(w, mp(H, GP), 1);
  return { H, got, u, e: add(pole, u, -dot(pole, u)), miss: Math.hypot(...sub(got, grip)), bend: Math.acos(clamp(dot(colY(fa), colY(H)), -1, 1)) / D };
}
/* 몸 자세(ps)에 무기를 쥔 팔을 얹음. w, v = 오른손, 왼손 무기 틀 { p, d, f } */
function grab(W, ps, k, off, n = 0) {
  const S = F.solve({ ...ps, y: 0 }, off).W.spine, chk = [];
  const A = frame(k.wp, k.wd, k.wf), Y = colY(A), r = arm(ps, S, 'R', k.wp, W.rev ? Y.map(v => -v) : Y, k.er, off); ps.gripR = euler(rel(r.H, A)); chk.push(r);
  if (W.left) { const B = frame(k.vp, k.vd, k.vf), l = arm(ps, S, 'L', k.vp, colY(B), k.el, off); ps.gripL = euler(rel(l.H, B)); chk.push(l); }
  else if (W.lh && !(k.one && k.one[0] > .98)) {
    const u = k.one ? clamp(k.one[0], 0, 1) : 0, F0 = u ? F.solve({ ...ps, y: 0 }, off).W.gripL : null; /* 한 손 <-> 두 손 */
    A[3] = r.got[0]; A[7] = r.got[1]; A[11] = r.got[2]; const lh = k.lh ? [W.lh[0], k.lh[0], W.lh[2]] : W.lh; let q = mp(A, lh);
    /* 긴 자루는 왼손이 닿는 데까지 미끄러져 내려옴 */
    if (W.slide) { const sh = shoulder(ps, S, 'L', off), v = sub(r.got, sh), b = dot(v, Y), c = dot(v, v) - REACH * REACH, h = b * b - c; q = add(r.got, Y, clamp(h > 0 ? -b + Math.sqrt(h) : -b, Math.min(W.slide, lh[1]), lh[1])); }
    let Z = Y; if (u) { q = q.map((v, i) => lerp(v, F0[3 + 4 * i], u)); Z = unit(Y.map((v, i) => lerp(v, F0[2 + 4 * i], u))); }
    const l = arm(ps, S, 'L', q, Z, k.el, off); chk.push(l);
    /* 왼손이 못 닿으면 무기를 왼쪽으로 조금 당겨서 다시 */
    if (!u && l.miss > .015 && n < 8) return grab(W, ps, { ...k, wp: add(r.got, sub(l.got, q), .9) }, off, n + 1);
  }
  ps.chk = chk; return ps;
}
const KEYS = ['hips', 'spine', 'look', 'h', 'up', 'L', 'R', 'wl', 'wr', 'el', 'er', 'hl', 'hr', 'wp', 'wd', 'wf', 'vp', 'vd', 'vf', 'y', 'turn', 'one', 'lid', 'lh'];
const full = o => { const r = { y: 0, turn: 0, one: 0, lid: 0, ...o }; for (const k of KEYS) { if (r[k] === undefined) continue; if (!Array.isArray(r[k])) r[k] = [r[k]]; } for (const f of ['L', 'R']) r[f] = range(5, i => r[f][i] || 0); return r; };
/* 열쇠 자세들을 튀지 않는 곡선(단조 3차)으로 이음 */
function curve(keys) {
  const T = keys.map(k => k[0]), n = T.length, V = keys.map(k => k[1]), M = {};
  for (const j of KEYS) if (V[0][j]) M[j] = V[0][j].map((_, c) => { const d = range(n - 1, i => (V[i + 1][j][c] - V[i][j][c]) / (T[i + 1] - T[i])); return range(n, i => { if (!i || i === n - 1 || d[i - 1] * d[i] <= 0) return 0; const a = T[i] - T[i - 1], b = T[i + 1] - T[i]; return 3 * (a + b) / ((2 * b + a) / d[i - 1] + (b + 2 * a) / d[i]); }); });
  return t => { let i = 0; while (i < n - 2 && t > T[i + 1]) i++; const h = T[i + 1] - T[i], u = clamp((t - T[i]) / h, 0, 1), a = u * u * (3 - 2 * u), b = u * (1 - u) * (1 - u) * h, c = -u * u * (1 - u) * h, o = {}; for (const j in M) o[j] = V[i][j].map((v, q) => v + (V[i + 1][j][q] - v) * a + M[j][q][i] * b + M[j][q][i + 1] * c); return o; };
}
/* 팔꿈치 길 미리 다듬기: 1/60초마다 팔꿈치 방향을 구해 두고, 갑자기 뒤집히는 데는 천천히 돌아가게 고침 */
function elbows(W, at, len) {
  const N = Math.ceil(len * 60), T = { er: [], el: [] }, turnTo = (a, b, mx) => { const c = clamp(dot(a, b), -1, 1), g = Math.acos(c); if (g <= mx) return b; let q = add(b, a, -c); if (Math.hypot(...q) < 1e-3) q = cross(a, [.3, 1, .2]); return add(a.map(v => v * Math.cos(mx)), unit(q), Math.sin(mx)); };
  const raw = range(N + 1, i => grab(W, G(at(i / N * len)), at(i / N * len)).chk);
  for (const [k, c] of [['er', 0], ['el', 1]]) { const go = L => { let e = null; return L.map(q => { if (!q) return e; const w = Math.min(1, Math.hypot(...q.e)), d = unit(q.e); if (e) { const p = add(e, q.u, -dot(e, q.u)); e = Math.hypot(...p) < .05 ? d : turnTo(unit(p), d, .24 * w + .02); } else e = d; return e; }); };
    const L = raw.map(q => q[c]), f = go(L), b = go(L.slice().reverse()).reverse(); T[k] = f.map((v, i) => { if (!v || !b[i]) return null; const u = i / N, m = add(v.map(x => x * (1 - u)), b[i], u); return dot(v, b[i]) < -.3 || Math.hypot(...m) < .2 ? v : unit(m); }); }
  return t => { const k = at(t), x = clamp(t / len, 0, 1) * N, i = Math.min(N - 1, Math.floor(x)); for (const j of ['er', 'el']) { const a = T[j][i], b = T[j][i + 1]; if (a && b) k[j] = a.map((v, q) => lerp(v, b[q], x - i)); } return k; };
}
/* 몸 + 팔 + 제자리 돌기 + 뛰기 */
function whole(W, k, off) {
  const ps = grab(W, G(k), k, off), a = k.turn[0]; ps.y = k.y[0]; ps.lid = k.lid[0]; if (ps.y > .02) ps.air = 1;
  if (a) spin(ps, a); return ps;
}
function spin(ps, a) { const R = rot([0, a, 0]), p = mp(R, [ps.x || 0, 0, ps.z || 0]); ps.hips = euler(mm(R, rot(ps.hips))); ps.x = p[0]; ps.z = p[2]; return ps; }
/* 무기를 쥔 채로 character3d.js의 동작(걷기, 맞기, 점프)을 씀: 가슴에서 본 무기 위치를 지킴 */
function carry(W, body, off, hold = W.hold) {
  const ps = { ...body, gripR: 0, up: body.up || [0, 0, 0] }, S = F.solve({ ...ps, y: 0 }, off).W.spine, k = { el: W.base.el, er: W.base.er, one: W.base.one, lh: W.base.lh };
  for (const [p, d, f] of [['wp', 'wd', 'wf'], ['vp', 'vd', 'vf']]) if (hold[p]) { k[p] = mp(S, hold[p]); k[d] = turnOut(S, hold[d]); k[f] = turnOut(S, hold[f]); }
  return grab(W, ps, k, off);
}

const WEAPONS = {};
const NAMES = ['준비', '걷기', '기본', '기술1', '기술2', '필살기', '막기', '맞기', '점프', '서기'];
function addWeapon(name, w) {
  const W = WEAPONS[name] = { name, ...w }; W.base = full({ ...BOX, ...w.stance });
  const toHold = k => { const S = F.solve({ ...G(k), y: 0 }).W.spine, h = {}; for (const [p, d, f] of [['wp', 'wd', 'wf'], ['vp', 'vd', 'vf']]) if (k[p]) { h[p] = back(S, k[p]); h[d] = turnBack(S, k[d]); h[f] = turnBack(S, k[f]); } return h; };
  W.hold = toHold(W.base); if (w.guard) W.guardKey = full({ ...W.base, ...w.guard });
  for (const n in W.moves) { const m = W.moves[n]; let cur = W.base; const ks = m.keys.map(([t, o]) => { cur = o === 0 ? W.base : full({ ...cur, ...o }); return [t, cur]; }); m.len = ks[ks.length - 1][0]; m.at = elbows(W, curve(ks), m.len); }
  return W;
}
/* 숨쉬기: 맨손 준비 자세와 같은 박자, 무기는 조금 늦게 따라옴 */
function breathe(W, t) {
  const f = t * Math.PI, b0 = W.base, a = Math.sin(f), b = Math.sin(f - .7), c = Math.cos(2 * f), e = Math.sin(f - 1.1), q = (k, d) => b0[k].map((v, i) => v + (d[i] || 0)), k = { ...b0, hips: q('hips', [0, 2.5 * a, .8 * a]), spine: q('spine', [1.2 * c, 2.5 * b, -b]), look: q('look', [-.8 * c, 0, .8 * b]), h: q('h', [.012 * a, .018 * c, .02 + .05 * a]), up: q('up', [.012 * b, -.012 * b]), R: q('R', [0, 0, 0, 3 * a, 0]), wl: q('wl', [.015 * b, .03 * Math.cos(f - .4), .05 * b]) };
  for (const [p, d, s] of [['wp', 'wd', 1], ['vp', 'vd', -1]]) if (b0[p]) { k[p] = q(p, [.012 * b * s, .025 * Math.cos(f - .5) - .018 * c, .045 * b]); k[d] = q(d, [0, .035 * e * s, 0]); }
  return k;
}
function act(weapon, name, t, off) {
  const W = WEAPONS[weapon]; if (!W) return F.pose(name === '기본' ? '주먹' : name, t);
  const m = W.moves[name];
  if (m) { const q = Math.min(t, m.len), ps = whole(W, m.at(q), off); if (m.legs) m.legs(ps, q); ps.len = m.len; ps.done = t >= m.len; ps.move = slide(m, q); ps.fx = m.fx ? m.fx(q, ps.move) : []; ps.away = !!m.away && q >= m.away[0] && q < m.away[1]; ps.trail = trail(W, m, q, off); return ps; }
  if (name === '준비') return { ...whole(W, breathe(W, t % 2), off), len: 2, loop: true, done: false, fx: [], move: 0 };
  if (name === '막기' && W.guardKey) { const L = .9, q = Math.min(t, L), u = ease(q < .1 ? q / .1 : q > .7 ? 1 - (q - .7) / .2 : 1), k = {}; for (const j of KEYS) if (W.base[j]) k[j] = W.base[j].map((v, i) => lerp(v, W.guardKey[j][i], clamp(u, 0, 1))); return { ...whole(W, k, off), len: L, done: t >= L, fx: [], move: 0 }; }
  const p = F.pose(name, name === '걷기' ? t * (W.pace || 1) : t); let h = W.hold;
  /* 맞을 때는 무기가 아래로 처져서 얼굴을 안 가림 */
  if (name === '맞기') { const u = Math.sin(Math.min(1, t / p.len) * Math.PI), dn = q => add(q, [0, 1, .5], -.85 * u); h = { ...h, wp: add(h.wp, [-.28, -.35, .15], u), wd: dn(h.wd) }; if (h.vp) h = { ...h, vp: add(h.vp, [.2, -.3, .05], u), vd: dn(h.vd) }; }
  return { ...carry(W, p, off, h), fx: [], move: 0 };
}
const slide = (m, t) => { const a = m.move; if (!a) return 0; let i = 0; while (i < a.length - 2 && t > a[i + 1][0]) i++; return lerp(a[i][1], a[i + 1][1], ease(seg(t, a[i][0], a[i + 1][0]))); };
/* 휘두른 자국: 방금 지나온 무기 끝을 이은 띠. [[끝점, 안쪽점], ...] 목록 */
function trail(W, m, t, off) {
  const out = []; for (const [a, b, s = 'R'] of m.trail || []) { if (t <= a || t > b + .07) continue; const P = [], [y0, y1] = W.edge; for (let i = 0; i < 8; i++) { const q = t - i * .014; if (q < a) break; if (q > b) continue; const ps = whole(W, m.at(q), off), M = F.solve(ps, off).W['grip' + s]; P.push([mp(M, [0, y1, 0]), mp(M, [0, lerp(y0, y1, i / 8), 0])]); } if (P.length > 1) out.push(P); }
  return out;
}
/* 두 자세 사이. 관절 회전은 짧은 쪽으로 돌아감 */
function mix(a, b, k) {
  const o = { ...b }; for (const n of ['x', 'y', 'z', 'move', 'lid']) o[n] = lerp(a[n] || 0, b[n] || 0, k); if (a.up && b.up) o.up = b.up.map((v, i) => lerp(a.up[i], v, k));
  const Q = r => { const [x, y, z] = r.map(v => v * D / 2), c1 = Math.cos(x), c2 = Math.cos(y), c3 = Math.cos(z), s1 = Math.sin(x), s2 = Math.sin(y), s3 = Math.sin(z); return [s1 * c2 * c3 + c1 * s2 * s3, c1 * s2 * c3 - s1 * c2 * s3, c1 * c2 * s3 + s1 * s2 * c3, c1 * c2 * c3 - s1 * s2 * s3]; };
  for (const j in F.BONES) if (a[j] && b[j]) { const p = Q(a[j]), q = Q(b[j]), s = p.reduce((v, x, i) => v + x * q[i], 0) < 0 ? -1 : 1; let r = p.map((v, i) => lerp(v, q[i] * s, k)); const l = Math.hypot(...r); r = r.map(v => v / l); const [x, y, z, w] = r; o[j] = euler([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y), 0, 0, 0, 2 * (y * z - w * x), 0, 0, 0, 1 - 2 * (x * x + y * y), 0]); }
  return o;
}

/* ======================== 3. three.js 연결 ======================== */
function gear(THREE, ch, weapon) {
  const W = WEAPONS[weapon], fxRoot = new THREE.Group(); ch.root.add(fxRoot);
  if (!W) return { root: fxRoot, update() { fxRoot.visible = false; }, dispose() { ch.root.remove(fxRoot); } };
  const mk = F.maker(THREE), R = mk.put(new THREE.Group(), W.model()); ch.joints.gripR.add(R); let L = null, lid = null; if (W.lid) { lid = mk.put(new THREE.Group(), W.lid()); lid.position.x = W.hinge; R.add(lid); } if (W.left) { L = mk.put(new THREE.Group(), W.left()); ch.joints.gripL.add(L); }
  const src = {}, pool = {}, tg = new THREE.BufferGeometry(), N = 2 * 7 * 6, tp = new Float32Array(N * 3); tg.setAttribute('position', new THREE.BufferAttribute(tp, 3));
  const tm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: K.OPA.trail, side: THREE.DoubleSide, depthWrite: false }), tr = new THREE.Mesh(tg, tm); tr.frustumCulled = false; fxRoot.add(tr); mk.own.push(tg, tm);
  const take = (n, i) => { const p = pool[n] ||= []; if (!p[i]) { src[n] ||= mk.put(new THREE.Group(), PROPS[n]()); p[i] = src[n].clone(); fxRoot.add(p[i]); } return p[i]; };
  return { root: fxRoot, model: R, update(ps) {
    fxRoot.visible = true; R.visible = !ps.away; if (L) L.visible = !ps.away; if (lid) lid.rotation.y = -(ps.lid || 0) * D; const n = {};
    for (const e of ps.fx || []) { const o = take(e.m, n[e.m] = (n[e.m] ?? -1) + 1); o.visible = true; o.position.set(...e.p); o.rotation.set(...(e.r || [0, 0, 0]).map(v => v * D)); Array.isArray(e.s) ? o.scale.set(...e.s) : o.scale.setScalar(e.s ?? 1); }
    for (const k in pool) for (let i = (n[k] ?? -1) + 1; i < pool[k].length; i++) pool[k][i].visible = false;
    let c = 0; for (const P of (ps.trail || []).slice(0, 2)) for (let i = 0; i < P.length - 1; i++) for (const v of [P[i][0], P[i][1], P[i + 1][1], P[i][0], P[i + 1][1], P[i + 1][0]]) { tp.set(v, c); c += 3; }
    tr.visible = c > 0; tg.setDrawRange(0, c / 3); tg.attributes.position.needsUpdate = true;
  }, dispose() { ch.joints.gripR.remove(R); if (L) ch.joints.gripL.remove(L); ch.root.remove(fxRoot); mk.dispose(); } };
}

Object.assign(F, { WEAPONS, PROPS, act, mix, gear, addWeapon, MOTIONS: NAMES, tools: { seg, ease, range, whole, chairFace: (x, d) => cross(x, d) } });

/* ======================== 4. 처음 무기 여섯 개 ========================
   keys: [초, 바뀌는 값]. 안 적은 값은 바로 앞 자세를 그대로 이어받고, 0이면 준비 자세로 돌아감
   wp 쥔 자리, wd 무기 끝이 향하는 쪽, wf 무기 앞면이 향하는 쪽 (vp vd vf = 왼손 무기)
   +z가 상대 쪽, y는 위, 캐릭터 오른쪽이 -x (게임 화면에서 보이는 쪽) */
const fly = (t, a, b, p, q) => { const k = seg(t, a, b); return p.map((v, i) => lerp(v, q[i], k)); };
/* 터지는 조각들 */
const burst = (t, t0, p, n, R, m = '별', s = 1, len = .4) => t < t0 || t > t0 + len ? [] : range(n, i => { const k = (t - t0) / len, a = i * 2.4, e = (i % 3 - 1) * .6; return { m, p: [p[0] + Math.sin(a) * R * k * .8, Math.max(.1, p[1] + (Math.cos(a) + .35) * R * k - k * k * .7), p[2] + (Math.sin(a * 1.7) * .8 + e * .3) * R * k], r: [0, -70, i * 50 + k * 300], s: s * (1 - k * k) + .01 }; });
const dust = (t, t0, z, n = 7, R = 1.2) => t < t0 || t > t0 + .45 ? [] : range(n, i => { const k = (t - t0) / .45, a = i * PI2 / n + .4; return { m: '먼지', p: [Math.sin(a) * (.3 + R * k), .15 + k * .35, z + Math.cos(a) * (.3 + R * k)], r: [0, i * 60, 0], s: (.5 + k) * (1 - k) * 1.5 + .01 }; });
const flash = (t, t0, p, s = 1) => t < t0 || t > t0 + .14 ? [] : [{ m: '번쩍', p, r: [0, -72, (t - t0) * 400], s: s * (1.2 - (t - t0) / .14 * .9) }];

/* ---- 대걸레: 길고 느림. 두 손 ---- */
const mopRun = (ps, t) => { const a = .52, b = 1.5; if (t < a || t > b) return; const f = (t - a) * 2.6, u = Math.min(seg(t, a, a + .12), 1 - seg(t, b - .12, b)), q = legs(f, .85); for (const j of q.j) ps[j] = ps[j].map((v, i) => lerp(v, q.ps[j][i], u)); };
const legs = (f, L) => { const foot = q => { q = ((q % 1) + 1) % 1; return q < .5 ? [lerp(L * .8, -L, q / .5), seg(q, .3, .5) * 42, 0] : [lerp(-L, L * .8, (q - .5) / .5), 40 * (1 - seg(q, .5, .8)), Math.sin((q - .5) / .5 * Math.PI) * .42]; }, l = foot(f), r = foot(f + .5); return { ps: G({ ...BOX, hips: [18, -16, 0], spine: [16, 0, 0], h: [0, .5, .12], L: [.24, l[0], -3, l[1], l[2]], R: [-.26, r[0], -8, r[1], r[2]] }), j: ['thL', 'shL', 'ftL', 'thR', 'shR', 'ftR'] }; };
addWeapon('대걸레', {
  desc: '길고 느림', skills: { 기본: '찌르고 내려치기', 기술1: '물바닥', 기술2: '회전 밀치기', 필살기: '복도 물청소' }, model: mop, lh: [0, .85, 0], slide: .4, edge: [1.4, 3.1], pace: .82,
  stance: { hips: [3, -46, 0], spine: [8, -8, -2], h: [0, .32, 0], L: [.3, .62, -6, 0], R: [-.36, -.7, -48, 16], wp: [-.55, 2.32, -.02], wd: [.14, .42, 1], wf: [1, 0, 0], el: [.5, -1, -.1], er: [-.8, -.4, -.7] },
  guard: { hips: [2, -40, 0], spine: [12, -4, 0], look: [12, -13, 0], h: [-.02, .42, -.12], wp: [-.38, 2.35, .55], wd: [.12, 1, .1], el: [.6, -.7, 0], er: [-.8, -.8, 0] },
  moves: {
    기본: { hit: [.2, .62], trail: [[.5, .66]], keys: [[0, 0], [.1, { hips: [0, -60, 0], spine: [4, -10, 0], h: [-.02, .36, -.2], wp: [-.66, 2.4, -.42], wd: [.14, .1, 1], er: [-.7, -.3, -.9] }], [.2, { hips: [10, -20, 0], spine: [16, 10, 0], look: [-8, -6, 0], h: [.02, .44, .4], R: [-.36, -.66, -20, 42], wp: [-.45, 2.78, .85], wd: [.06, .06, 1], er: [-.9, -.3, -.3] }], [.28, { wp: [-.45, 2.76, .8] }], [.46, { hips: [-3, -54, 0], spine: [-6, -12, 0], look: [2, -13, 0], h: [-.02, .24, -.1], R: [-.36, -.7, -44, 22], wp: [-.55, 3.0, .4], wd: [.1, 1, -.3], el: [.7, -.3, 0], er: [-.9, -.5, 0] }], [.61, { hips: [10, -22, 0], spine: [20, 8, 0], look: [-8, -8, 0], h: [.02, .5, .3], R: [-.36, -.66, -26, 38], wp: [-.52, 2.35, .45], wd: [.12, -.3, 1], el: [.6, -.6, -.2], er: [-.8, -.2, -.5] }], [.72, { wd: [.1, -.36, 1] }], [1.04, 0]], fx: t => [...flash(t, .2, [0, 3.0, 4.0], 1.1), ...burst(t, .2, [0, 3.0, 4.0], 6, 1, '물방울', 1), ...burst(t, .62, [0, 1.6, 3.1], 5, .9, '물방울', 1), ...flash(t, .62, [0, 1.6, 3.1], .9)] },
    기술1: { hit: [.66], keys: [[0, 0], [.18, { h: [-.02, .24, -.14], hips: [-1, -52, 0], wp: [-.45, 2.75, 0], wd: [.1, .75, .8] }], [.34, { hips: [14, -30, 0], spine: [20, 0, 0], look: [-4, -10, 0], h: [0, .55, .2], wp: [-.6, 2.32, .15], wd: [.16, -.6, .82], el: [.6, -.5, -.2], er: [-.8, -.2, -.6] }], [.5, { hips: [14, -22, 0], wp: [-.56, 2.32, .22], wd: [.4, -.62, .8] }], [.66, { hips: [16, -38, 0], h: [0, .57, .26], wp: [-.62, 2.32, .28], wd: [-.12, -.62, .84] }], [.82, { hips: [16, -26, 0], wp: [-.58, 2.32, .3], wd: [.24, -.6, .88] }], [1.12, 0]],
      fx: t => { const s = ease(seg(t, .36, .85)); return s <= 0 ? [] : [{ m: '웅덩이', p: [0, 0, 2.5], s: [.25 + s * .95, 1, .25 + s * .95] }, ...burst(t, .36, [.2, .2, 2.1], 5, .8, '물방울', .8), ...burst(t, .62, [-.2, .2, 2.4], 5, .8, '물방울', .8)]; } },
    기술2: { hit: [.34, .62], trail: [[.24, .74]], keys: [[0, 0], [.2, { hips: [4, -72, 0], spine: [8, -20, 0], h: [.02, .46, 0], wp: [-.55, 2.4, -.1], wd: [-.6, .02, .9] }], [.3, { turn: 40, hips: [4, -40, 0], spine: [8, 0, 0], L: [.12, .18, -6, 0], R: [-.42, -.42, -40, 20, .2], wp: [-.36, 2.5, .4], wd: [.12, 0, 1] }], [.5, { turn: 220, R: [-.5, -.3, -40, 20, .42], h: [.06, .36, .06] }], [.68, { turn: 345, R: [-.42, -.5, -40, 16, .1], h: [0, .46, .06] }], [.78, { turn: 360, L: [.3, .62, -6, 0], R: [-.36, -.7, -48, 20], hips: [6, -30, 0], h: [0, .46, .1] }], [1.06, { turn: 360, hips: [3, -46, 0], spine: [8, -8, -2], h: [0, .32, 0], R: [-.36, -.7, -48, 16], wp: [-.55, 2.32, -.02], wd: [.14, .42, 1] }]], fx: t => t < .26 || t > .8 ? [] : range(6, i => { const a = (t - .3) * 9.4 - i * .3, r = 3 + i * .1; return { m: '물방울', p: [Math.sin(a) * r, 2.4 + Math.sin(i * 2) * .3, Math.cos(a) * r], s: 1 - i * .12 }; }) },
    필살기: { view: 7.4, hit: [.46, .8, 1.1, 1.66], move: [[.5, 0], [1.5, 2.6], [1.9, 2.6]], trail: [[.32, .46], [1.54, 1.72]], legs: mopRun, keys: [[0, 0], [.28, { hips: [-4, -58, 0], spine: [-10, -12, 0], look: [-6, -13, 0], h: [-.02, .2, -.18], wp: [-.55, 3.05, .4], wd: [.1, 1, -.4], el: [.7, -.3, 0], er: [-.9, -.5, 0] }], [.46, { hips: [18, -16, 0], spine: [16, 0, 0], look: [-14, -6, 0], h: [0, .5, .12], R: [-.34, -.7, -22, 36], wp: [-.56, 2.32, .34], wd: [.16, -.58, .88], el: [.6, -.5, -.2], er: [-.8, -.2, -.6] }], [.7, { wp: [-.56, 2.28, .36], hips: [18, -20, 0] }], [.95, { wp: [-.52, 2.34, .38], hips: [18, -12, 0] }], [1.2, { wp: [-.56, 2.28, .36], hips: [18, -20, 0] }], [1.5, { wp: [-.55, 2.24, .28], wd: [.16, -.6, .88] }], [1.68, { hips: [-2, -14, 0], spine: [2, 10, 0], h: [0, .26, .26], wp: [-.3, 2.75, .62], wd: [.06, .8, 1] }], [1.8, { wd: [.06, .9, 1] }], [2.15, 0]],
      fx: t => { const o = [], u = seg(t, .44, .6), out = seg(t, 1.6, 1.95); if (t > .44 && t < 1.95) { const z = 3 + out * 2.4, s = u * (1 - out * out * .95) * (1.1 + Math.sin(t * 26) * .05); o.push({ m: '물결', p: [0, 0, z], s: [s * 1.05, s * (1.3 + out * .8), s * 1.15] }); for (let i = 0; i < 3; i++) o.push({ m: '웅덩이', p: [(i - 1) * .25, 0, 2.2 - i * 1.15], s: [.75 * u * (1 - out) + .01, 1, .85 * u * (1 - out) + .01] }); for (let i = 0; i < 9; i++) { const q = (t * 2.3 + i * .37) % 1; o.push({ m: '물방울', p: [Math.sin(i * 2.1) * 1.1, .4 + Math.sin(q * Math.PI) * (1 + (i % 3) * .35), z + .4 - q * 1.7], s: 1.1 * (1 - q) * (1 - out) + .01 }); } } return [...o, ...burst(t, 1.66, [0, 1.6, 3.6], 10, 1.9, '물방울', 1.5, .5)]; } },
  } });

/* ---- 30cm 자 두 자루: 짧고 빠름. 한 손에 하나씩 ---- */
const X1 = [1, 0, 0];
const slashes = range(10, i => ({ t: .32 + i * .09, a: [62, -58, 20, -84, 48, -30, 78, -12, 34, -66][i], p: [[0, 2.6, 2.3], [0, 2.9, 2.5], [.1, 3.3, 2.3], [-.1, 2.3, 2.5], [0, 3.0, 2.2], [.1, 2.5, 2.7], [-.1, 3.2, 2.7], [0, 2.8, 2.4], [.1, 2.2, 2.3], [0, 3.0, 2.6]][i] }));
/* 오른손은 역수(날이 새끼손가락 쪽), 왼손은 바로 쥠 */
const LOW = { wp: [-.5, 2.75, .85], wd: [-.12, -.72, -.62], vp: [.36, 2.4, 1.72], vd: [-.12, .5, 1] };
const pullR = { hips: [8, -62, 0], spine: [16, -16, 0], wp: [-.8, 2.35, .05], wd: [-.1, -.5, -.85] }, hookR = { hips: [10, -6, 0], spine: [18, 20, 0], look: [-10, -8, 0], wp: [-.2, 3.0, 1.42], wd: [.1, -.62, .75] };
const upR = { hips: [2, -40, 0], spine: [4, -4, 0], wp: [-.42, 4.0, .55], wd: [0, -.35, .9] }, pickR = { hips: [14, -10, 0], spine: [24, 16, 0], look: [-14, -8, 0], wp: [-.25, 2.75, 1.4], wd: [.05, -.72, .72] };
const stabL = { hips: [8, -66, 0], spine: [18, -20, 0], vp: [.02, 2.85, 1.72], vd: [-.05, .02, 1] }, coilL = { vp: [.62, 2.25, 1.05], vd: [0, .15, 1] };
addWeapon('30cm 자', {
  desc: '짧고 빠름, 한쪽은 역수', skills: { 기본: '찌르고 역수 베기', 기술1: '5연타', 기술2: '뒤로 파고들기', 필살기: '10번 긋고 터뜨리기' }, model: ruler, left: ruler, rev: true, edge: [.5, 1.5], pace: 1.25,
  stance: { hips: [8, -50, 0], spine: [20, -10, -3], look: [-10, -12, -1], h: [0, .56, .04], L: [.32, .66, -6, 0], R: [-.38, -.74, -46, 28], ...LOW, wf: X1, vf: X1, el: [.8, -.9, -.1], er: [-1, -.2, .1] },
  guard: { spine: [24, 0, 0], look: [6, -13, 0], h: [-.02, .6, -.1], wp: [-.34, 3.0, .95], wd: [.35, -1, -.1], vp: [.1, 2.75, 1.05], vd: [-.75, 1, .1], vf: [0, .1, 1] },
  moves: {
    기본: { hit: [.1, .25], trail: [[.17, .28, 'R']], keys: [[0, 0], [.05, { ...coilL }], [.1, { ...stabL, h: [0, .56, .26], R: [-.36, -.7, -34, 38] }], [.16, { ...pullR }], [.25, { ...hookR, vp: [.55, 2.4, .8], vd: [0, .5, 1], h: [0, .54, .28] }], [.33, {}], [.54, 0]], fx: t => [...flash(t, .1, [0, 2.9, 3.1], .7), ...flash(t, .25, [0, 2.3, 2.4], .8)] },
    기술1: { hit: [.1, .22, .34, .46, .68], trail: [[.15, .25, 'R'], [.28, .37, 'L'], [.4, .5, 'R'], [.6, .72, 'R'], [.6, .72, 'L']], move: [[0, 0], [.7, .8], [1.02, .8]], keys: [[0, 0], [.05, { ...coilL }], [.1, { ...stabL, h: [0, .56, .22], R: [-.36, -.7, -34, 38] }], [.15, { ...pullR }], [.22, { ...hookR, vp: [.6, 2.1, .85], vd: [0, -.5, .9] }], [.34, { hips: [6, -60, 0], spine: [10, -16, 0], vp: [.05, 3.2, 1.55], vd: [-.05, .75, .8], wp: [-.6, 3.7, .3], wd: [0, -.6, .6] }], [.46, { ...pickR, vp: [.6, 2.6, .7], vd: [.1, .4, 1] }], [.58, { hips: [-2, -36, 0], spine: [-4, -4, 0], look: [-2, -10, 0], h: [0, .34, .06], wp: [-.75, 3.5, .5], wd: [-.7, -.5, -.3], vp: [.8, 3.4, .75], vd: [.5, .9, -.1] }], [.68, { hips: [14, -22, 0], spine: [26, 0, 0], look: [-14, -8, 0], h: [0, .66, .34], wp: [.05, 2.75, 1.4], wd: [.75, -.55, .35], vp: [-.12, 2.45, 1.45], vd: [-.75, -.3, .6] }], [.8, {}], [1.06, 0]], fx: t => [.1, .22, .34, .46, .68].flatMap((q, i) => flash(t, q, [0, [2.9, 2.3, 3.7, 2.0, 2.5][i], [3.1, 2.4, 2.6, 2.3, 2.3][i]], i === 4 ? 1.5 : .7)) },
    기술2: { view: 5.6, hit: [.5], trail: [[.42, .53, 'R']], move: [[.12, 0], [.32, 3.4], [.95, 3.4]], back: true, keys: [[0, 0], [.13, { hips: [18, -34, 0], spine: [30, -6, 0], look: [-32, -10, 0], h: [0, .95, -.12], wp: [-.45, 2.05, .75], wd: [-.15, -.15, -1], vp: [.5, 1.85, .5], vd: [.3, .1, -1], er: [-1, .1, 0], el: [1, .2, -.3] }], [.24, { hips: [26, -12, 0], spine: [32, 0, 0], h: [0, .86, .24], L: [.26, .76, -4, 0], R: [-.3, -.86, -14, 54] }], [.34, { turn: 110, hips: [8, -46, 0], spine: [12, -16, 0], look: [-8, 10, 0], h: [0, .62, 0], L: [.32, .5, -6, 0], R: [-.36, -.6, -46, 20], wp: [-.55, 3.4, .45], wd: [0, -.5, .5], vp: [.55, 2.5, .8], vd: [.4, .4, .5] }], [.42, { turn: 180, ...upR, look: [2, -10, 0], h: [0, .4, .04] }], [.51, { turn: 180, ...pickR, h: [0, .66, .3], vp: [.55, 2.6, .75], vd: [.1, .4, 1] }], [.64, {}], [.92, { ...{ turn: 180, hips: [8, -50, 0], spine: [20, -10, -3], look: [-10, -12, -1], h: [0, .56, .04], R: [-.38, -.74, -46, 28], L: [.32, .66, -6, 0], ...LOW, er: [-1, -.2, .1], el: [.8, -.9, -.1] } }]], fx: (t, mv) => [...dust(t, .14, -.4 - mv, 6, .9), ...flash(t, .5, [0, 2.1, -2.3], 1.2)] },
    필살기: { view: 6.4, hit: [...slashes.map(s => s.t), 1.95], move: [[1.24, 0], [1.38, 4.3], [2.5, 4.3]], trail: slashes.map((s, i) => [s.t - .05, s.t + .03, i % 2 ? 'L' : 'R']), keys: [[0, 0], [.22, { ...pullR, h: [-.02, .78, -.16], look: [-14, -6, 0], vp: [.45, 2.0, .7], vd: [0, .1, 1] }],
      ...slashes.map((s, i) => [s.t, i % 2 ? { hips: [8, -62, 0], spine: [16, -18, 0], h: [0, .58, .24], vp: [.04, i % 4 > 1 ? 3.2 : 2.6, 1.6], vd: [-.1, i % 4 > 1 ? .7 : -.3, 1], wp: i % 4 > 1 ? [-.75, 2.3, .15] : [-.5, 3.9, .5], wd: i % 4 > 1 ? [-.1, -.5, -.85] : [0, -.4, .8] } : { ...(i % 4 ? pickR : hookR), h: [0, .58, .24], R: [-.36, -.7, -26, 38], vp: [.6, i % 4 ? 3.1 : 2.1, .75], vd: [0, i % 4 ? 1 : -.4, .7] }]),
      /* 상대를 지나쳐서 등지고 멈춤 */
      [1.22, { hips: [16, -30, 0], spine: [28, -4, 0], look: [-28, -8, 0], h: [0, .86, -.1], wp: [-.7, 2.1, .2], wd: [-.1, -.2, -1], vp: [.6, 2.0, .7], vd: [.2, .1, -1], el: [1, .1, -.2] }], [1.4, { hips: [16, -14, 0], spine: [22, 6, 0], look: [-14, -6, 0], h: [0, .98, .22], L: [.32, .86, -4, 0], R: [-.34, -.86, -20, 52], wp: [-.4, 2.6, 1.15], wd: [-.45, -.3, -.8], vp: [.75, 1.95, .1], vd: [.35, -.1, -1] }], [1.86, { look: [6, -8, 0], h: [0, 1.0, .22] }], [1.95, { look: [14, -8, 0], wp: [-.36, 2.45, 1.05], wd: [-.3, -.8, -.5] }], [2.2, {}], [2.55, 0]],
      fx: (t, mv) => { const o = [], z = v => v - mv; for (const s of slashes) if (t > s.t && t < 2.05) { const g = ease(seg(t, s.t, s.t + .05)), b = seg(t, 1.93, 2.05), w = t > 1.5 ? 1 + Math.sin(t * 60) * .12 : 1; o.push({ m: '줄', p: [s.p[0], s.p[1], z(s.p[2])], r: [s.a, 90, 0], s: [(1 - b) * w * (1 + b * 4) + .01, g * (1 + b * .5), 1] }); } return [...o, ...dust(t, 1.25, z(-.3), 6, .9), ...flash(t, 1.95, [0, 2.8, z(2.45)], 3.4), ...burst(t, 1.95, [0, 2.7, z(2.45)], 16, 2.3, '별', 1.3, .55)]; } },
  } });

/* ---- 의자: 세고 느림. 등받이를 두 손으로 ---- */
const cf = (x, d) => cross(x, d);
const pile = [['책상', 0, 0], ['의자', 1.7, 0], ['책상', 3.6, 4], ['의자', 5.3, -6]];
addWeapon('의자', {
  desc: '세고 느림, 두 손', skills: { 기본: '들이밀기', 기술1: '내려찍어 기절', 기술2: '던지기', 필살기: '책걸상 탑 무너뜨리기' }, model: chair, lh: [1, 0, 0], edge: [.4, 1.6], pace: .75,
  stance: { hips: [2, -34, 0], spine: [6, -2, 0], look: [6, -16, 0], h: [0, .36, 0], L: [.36, .6, -6, 0], R: [-.42, -.62, -44, 16], wp: [-.52, 2.35, .68], wd: [-.25, .45, 1], wf: cf([.93, 0, .3], [-.25, .45, 1]), el: [.8, -1, -.2], er: [-.9, -1, -.1] },
  guard: { hips: [4, -24, 0], spine: [16, 0, 0], look: [16, -12, 0], h: [0, .5, -.14], wp: [-.48, 2.5, .62], wd: [0, .15, 1], wf: cf(X1, [0, .15, 1]) },
  moves: {
    기본: { hit: [.34], keys: [[0, 0], [.2, { hips: [-2, -30, 0], spine: [-4, -6, 0], h: [0, .4, -.24], wp: [-.55, 2.35, .15], wd: [-.1, .3, 1], wf: cf([.95, 0, .2], [-.1, .3, 1]) }], [.34, { hips: [12, -8, 0], spine: [16, 6, 0], look: [-10, 0, 0], h: [0, .46, .4], R: [-.4, -.6, -14, 42], wp: [-.5, 2.7, 1.2], wd: [0, .02, 1], wf: cf(X1, [0, .02, 1]) }], [.48, { wp: [-.5, 2.68, 1.16] }], [.82, 0]], fx: t => flash(t, .34, [0, 2.4, 3.0], 1.2) },
    기술1: { hit: [.52], keys: [[0, 0], [.16, { hips: [8, -26, 0], spine: [12, 0, 0], h: [0, .62, 0], wp: [-.5, 2.2, .5], wd: [0, .5, 1], wf: cf(X1, [0, .5, 1]) }], [.36, { y: .75, hips: [-6, -10, 0], spine: [-10, 0, 0], look: [6, -4, 0], h: [0, .1, 0], L: [.3, .3, -4, 26, .3], R: [-.32, -.4, -14, 46, .3], wp: [-.5, 4.15, .5], wd: [0, .75, -.66], wf: cf(X1, [0, .75, -.66]), el: [1, -.2, .4], er: [-1, -.2, .4] }], [.52, { y: 0, hips: [18, -6, 0], spine: [30, 0, 0], look: [-18, 0, 0], h: [0, .78, .16], L: [.38, .6, 4, 0], R: [-.42, -.5, -16, 40], wp: [-.5, 2.2, 1.3], wd: [0, -.56, .85], wf: cf(X1, [0, -.52, .85]) }], [.72, {}], [1.12, 0]],
      fx: t => [...dust(t, .52, 2.5, 9, 1.5), ...flash(t, .52, [0, .9, 2.8], 1.6), ...(t > .56 && t < 1.1 ? range(4, i => { const a = t * 7 + i * PI2 / 4; return { m: '별', p: [Math.sin(a) * .7, 4.6 + Math.sin(a * 2) * .06, 2.9 + Math.cos(a) * .7], r: [0, -72, t * 200], s: .9 * Math.min(1, (t - .56) * 12, (1.1 - t) * 9) + .01 }; }) : [])] },
    기술2: { view: 7.6, hit: [.62], away: [.42, 1.12], keys: [[0, 0], [.26, { hips: [-4, -62, 0], spine: [-8, -16, 0], look: [4, 10, 0], h: [-.04, .34, -.26], wp: [-.92, 2.95, .2], wd: [-.5, .85, -.2], wf: cf([.72, .3, .6], [-.5, .85, -.2]), el: [.8, -.2, .5], er: [-1, -.4, 0] }], [.42, { hips: [14, 4, 0], spine: [24, 8, 0], look: [-14, 0, 0], h: [0, .46, .4], R: [-.4, -.6, -10, 48], wp: [-.5, 2.95, 1.2], wd: [0, .1, 1], wf: cf(X1, [0, .1, 1]) }], [.54, { wp: [-.5, 2.6, 1.15], wd: [0, -.2, 1], wf: cf(X1, [0, -.2, 1]) }], [.86, { hips: [-4, -24, 0], spine: [-6, 0, 0], look: [-14, -10, 0], h: [0, .3, 0], R: [-.42, -.62, -44, 16], wp: [-.5, 3.75, .7], wd: [0, .5, 1], wf: cf(X1, [0, .5, 1]) }], [1.12, {}], [1.24, { hips: [6, -30, 0], spine: [12, 0, 0], h: [0, .6, 0], look: [6, -14, 0], wp: [-.5, 2.35, .55], wd: [-.2, .6, .9], wf: cf([.92, 0, .3], [-.2, .6, .9]) }], [1.5, 0]],
      fx: t => { const o = []; if (t >= .42 && t < 1.05) { const u = t - .42, y = 2.55 + u * 1.5 - u * u * 6.5; o.push({ m: '날아가는의자', p: [0, Math.max(.65, y), 1.9 + u * 10], r: [90 + u * 760, 0, 0], s: 1 }); } if (t >= .84 && t < 1.12) { const u = seg(t, .84, 1.12); o.push({ m: '날아가는의자', p: [0, lerp(8.4, 3.7, u * u), 1.5], r: [63 - (1 - u) * 260, 0, 0], s: 1 }); } return o; } },
    필살기: { view: 8, tall: 7.8, hit: [1.5, 1.62, 1.74], keys: [[0, 0], [.2, { hips: [-6, -14, 0], spine: [-10, 0, 0], look: [-14, -6, 0], h: [0, .16, 0], wp: [-.5, 4.1, .5], wd: [0, 1, -.1], wf: cf(X1, [0, 1, -.1]), el: [1, -.2, .4], er: [-1, -.2, .4] }], [.32, { hips: [2, -14, 0], look: [-16, -6, 0], h: [0, .34, 0], wp: [-.5, 3.9, .5] }], [.8, {}], [.96, { hips: [-4, -58, 0], spine: [-6, -14, 0], look: [-2, 6, 0], h: [-.04, .36, -.26], wp: [-.88, 2.6, .25], wd: [-.45, .8, .15], wf: cf([.75, .3, .55], [-.45, .8, .15]) }], [1.14, { hips: [14, 0, 0], spine: [20, 6, 0], look: [-24, 0, 0], h: [0, .48, .42], R: [-.4, -.6, -10, 46], wp: [-.5, 2.75, 1.2], wd: [0, .1, 1], wf: cf(X1, [0, .1, 1]) }], [1.3, {}], [1.75, { hips: [2, -30, 0], spine: [2, 0, 0], look: [-6, -14, 0], h: [0, .3, -.1], R: [-.42, -.62, -44, 16], wp: [-.5, 2.45, .5], wd: [-.2, .8, .7], wf: cf([.9, 0, .35], [-.2, .8, .7]) }], [2.1, {}], [2.4, 0]],
      fx: t => { const o = []; pile.forEach(([m, y, w], i) => { const a = .24 + i * .13, d = seg(t, a, a + .13); if (t < a) return; const f = Math.max(0, t - 1.16 - i * .02), th = Math.min(92, f * f * 330), c = Math.cos(th * D), s = Math.sin(th * D), h = y + lerp(6, 0, d * d), z0 = 3.0, land = seg(t, 1.72, 1.95), gone = seg(t, 2.15, 2.38); /* 앞 모서리를 축으로 통째로 넘어감, 위쪽일수록 더 나감 */
        const py = Math.max(m === '책상' ? .5 : .52, h * c + .5 * s), pz = z0 + .5 + h * s * (1 + i * .03) - .5 * c; o.push({ m, p: [(i % 2 ? .12 : -.08) * land, lerp(py, m === '책상' ? .48 : .5, land), pz + land * .1], r: [th + land * (i % 2 ? 14 : -4), w + land * (i - 1.5) * 16, 0], s: 1 - gone * .98 }); if (t < a + .4) o.push(...dust(t, a + .13, z0, 4, .6).map(e => ({ ...e, p: [e.p[0], e.p[1] + y, e.p[2]] }))); });
        return [...o, ...flash(t, 1.14, [0, 2.6, 2.9], 1.1), ...dust(t, 1.68, 4.6, 9, 1.8), ...dust(t, 1.74, 7, 9, 1.8), ...flash(t, 1.7, [0, 1, 5.6], 2.6)]; } },
  } });

/* ---- 배드민턴 채: 멀리서 ---- */
const cock = (p, d, s = 1) => ({ m: '셔틀콕', p, r: [Math.atan2(d[2], d[1]) / D, 0, -Math.asin(clamp(d[0] / Math.hypot(...d), -1, 1)) / D], s: s * 1.15 });
const rain = range(14, i => ({ t: .95 + (i * 5 % 14) * .055, x: Math.sin(i * 2.3) * .8, z: 1.9 + (i * 3 % 14) * .36 }));
const TRI = [.24, .44, .64];
addWeapon('배드민턴 채', {
  desc: '멀리서 침, 멀수록 약함', skills: { 기본: '치기', 기술1: '스매시', 기술2: '3연 발사', 필살기: '셔틀콕 비' }, model: racket, edge: [1.2, 2.25], pace: 1.05,
  stance: { hips: [2, -48, 0], spine: [6, -8, -2], h: [0, .3, 0], L: [.3, .56, -6, 0], R: [-.36, -.64, -48, 20], wp: [-.68, 2.8, .6], wd: [-.1, .85, .6], wf: [-.9, -.2, .3], er: [-.9, -.9, 0], wl: [.45, 2.95, 1.2], el: [.7, -1, -.1], hl: [0, 14, 6] },
  guard: { hips: [4, -34, 0], spine: [14, 0, 0], look: [12, -12, 0], h: [0, .42, -.1], wp: [-.2, 2.45, .8], wd: [.12, 1, .12], wf: [0, -.1, 1], wl: [.35, 3.0, .85] },
  moves: {
    기본: { view: 6, hit: [.24], trail: [[.14, .28]], keys: [[0, 0], [.12, { hips: [0, -62, 0], spine: [2, -14, 0], h: [-.02, .32, -.12], wp: [-.75, 3.2, -.1], wd: [-.3, .7, -.7], wf: [0, .7, .7], wl: [.45, 3.1, 1.25] }], [.24, { hips: [6, -12, 0], spine: [12, 16, 0], look: [-2, -6, 0], h: [.02, .34, .22], R: [-.34, -.62, -22, 38], wp: [-.36, 3.4, 1.2], wd: [.05, .45, 1], wf: [0, -1, .5], wl: [.45, 2.6, .55] }], [.33, { wp: [-.15, 2.85, 1.25], wd: [.2, -.35, 1], wf: [0, -1, -.3] }], [.62, 0]], fx: t => t < .06 ? [] : t < .24 ? [cock([0, 4.4 - (t - .06) * 2.4, 2.75 + (.24 - t) * .3], [0, -1, 0])] : [cock([0, 3.95 - (t - .24) * .8, 2.8 + (t - .24) * 17.4], [0, -.06, 1]), ...flash(t, .24, [-.1, 4.0, 2.75], .7)] },
    기술1: { view: 8, hit: [.5], trail: [[.38, .56]], keys: [[0, 0], [.16, { hips: [6, -52, 0], spine: [12, -8, 0], look: [-8, -10, 0], h: [0, .66, 0], wp: [-.66, 2.7, .1], wl: [.45, 3.0, 1.1] }], [.36, { y: 1.15, hips: [-8, -60, 0], spine: [-12, -14, 0], look: [-14, 10, 0], h: [0, .06, 0], L: [.28, .3, -4, 24, .5], R: [-.3, -.7, -30, 60, .55], wp: [-.72, 3.75, -.15], wd: [-.1, .35, -.95], wf: [0, .95, .35], er: [-1, .2, .1], wl: [.5, 4.1, .85], el: [1, -.3, .3] }], [.5, { y: 1.1, hips: [6, -14, 0], spine: [14, 14, 0], look: [6, -4, 0], L: [.28, .34, -4, 26, .4], R: [-.3, -.4, -20, 50, .3], wp: [-.4, 4.2, .72], wd: [.05, .8, .85], wf: [0, -.85, .8], wl: [.5, 2.9, .5], el: [.8, -.8, -.4] }], [.6, { y: .75, hips: [14, -4, 0], spine: [24, 20, 0], wp: [-.2, 2.9, 1.25], wd: [.2, -.7, .8], wf: [0, -.8, -.7] }], [.74, { y: 0, h: [0, .66, .1], L: [.32, .56, -4, 0], R: [-.36, -.56, -26, 36], look: [-4, -8, 0], wp: [-.12, 2.45, 1.2], wd: [.3, -.9, .4], wf: [0, -.4, -.9] }], [1.08, 0]], fx: t => t < .1 ? [] : t < .5 ? [cock([0, lerp(3.4, 6.85, Math.sin(seg(t, .1, .5) * 1.7) / .99), 2.0], [0, t < .4 ? 1 : -1, .1], 1)] : [cock([0, Math.max(.3, 6.6 - (t - .5) * 17), 2.4 + Math.min(.37, t - .5) * 17.7], t < .87 ? [0, -.75, .66] : [0, -1, .2], 1.25), ...flash(t, .5, [-.1, 6.5, 2.3], 1.1), ...dust(t, .87, 8.95, 5, .6), ...(t < .8 ? range(3, i => ({ m: '줄', p: [0, 6.6 - (t - .5) * 17 + 1 + i * .3, 2.4 + (t - .5) * 17.7 - .9 + (i - 1) * .25], r: [139, 0, 0], s: [.5, .45, 1] })) : [])] },
    기술2: { view: 7, hit: TRI, trail: TRI.map(q => [q - .09, q + .03]), keys: [[0, 0], [.13, { hips: [2, -54, 0], spine: [6, -12, 0], h: [0, .38, -.04], wp: [-.78, 3.15, .05], wd: [-.25, .75, -.55], wf: [0, .6, .75], wl: [.4, 3.0, 1.2] }], ...TRI.flatMap((q, i) => [[q, { hips: [6, -14, 0], spine: [12, 14, 0], look: [-2, -6, 0], h: [.02, .4, .22], R: [-.34, -.62, -24, 36], wp: [-.36, 3.35 - i * .1, 1.22], wd: [.05, .5 - i * .14, 1], wf: [0, -1, .5 - i * .1], wl: [.45, 2.6, .6] }], [q + .05, { wp: [-.26, 3.05 - i * .1, 1.24], wd: [.12, .05 - i * .12, 1], wf: [0, -1, .05] }], ...(i < 2 ? [[q + .14, { hips: [3, -38, 0], spine: [8, -2, 0], h: [0, .39, .1], wp: [-.74, 3.2, .3], wd: [-.2, .8, -.35], wf: [0, .45, .8], wl: [.42, 2.95, 1.15] }]] : [])]), [1.12, 0]],
      /* 왼손이 하나씩 띄우고, 위·가운데·아래로 갈라져 날아감 */
      fx: t => TRI.flatMap((q, i) => { const y0 = 4.0 - i * .2; if (t < q - .13 || t > q + .5) return []; if (t < q) { const k = seg(t, q - .13, q); return [cock([lerp(.35, 0, k), lerp(3.1, y0, Math.sin(k * 1.57)), lerp(1.5, 2.75, k)], [0, 1, .3], .9)]; } const u = t - q, vy = [1.6, -.9, -3.4][i]; return [cock([0, y0 + vy * u, 2.8 + u * 17.5], [0, vy / 17.5, 1], 1.25), ...flash(t, q, [-.1, y0, 2.75], .8)]; }) },
    필살기: { view: 7.6, hit: rain.map(r => r.t + .3).sort((a, b) => a - b), trail: [[.24, .38], [1.02, 1.16]], keys: [[0, 0], [.22, { hips: [8, -56, 0], spine: [14, -10, 0], look: [0, -4, 0], h: [0, .6, -.06], wp: [-.72, 2.0, .3], wd: [-.1, -.6, .8], wf: [0, .8, .6], er: [-1, -.1, -.3], wl: [.45, 2.7, 1.1] }], [.36, { hips: [-6, -20, 0], spine: [-10, 8, 0], look: [-22, -6, 0], h: [0, .08, .04], R: [-.34, -.62, -30, 34], wp: [-.4, 4.0, .8], wd: [0, 1, .1], wf: [0, -.1, 1], er: [-1, -.4, .2], wl: [.55, 2.7, .6] }], [.56, { look: [-26, -6, 0], h: [0, .14, 0], wp: [-.44, 4.1, .62], wd: [0, 1, 0] }], [.94, { wp: [-.44, 4.14, .6] }], [1.12, { hips: [12, -14, 0], spine: [20, 12, 0], look: [-10, -6, 0], h: [0, .46, .26], wp: [-.3, 2.95, 1.42], wd: [.05, -.05, 1], wf: [0, -1, 0], wl: [.5, 2.6, .45] }], [1.75, { wp: [-.3, 2.9, 1.4] }], [2.15, 0]], fx: t => { const o = [...flash(t, .34, [0, 5.6, 1.6], .9)]; if (t > .16 && t < .34) o.push(cock([0, 5.4 - (.34 - t) * 9, 1.6], [0, 1, 0])); if (t >= .34 && t < .75) o.push(cock([0, 5.6 + (t - .34) * 16, 1.6], [0, 1, 0])); for (const r of rain) { const u = t - r.t; if (u < 0) continue; if (u < .3) o.push(cock([r.x, 9 - u * 29, r.z + 1 - (.3 - u) * 1.2], [0, -1, .15], 1.25)); else { const v = u - .3; if (v < .45) o.push({ m: '셔틀콕', p: [r.x, .3 + Math.sin(Math.min(1, v / .3) * Math.PI) * .5, r.z + 1 + v * .8], r: [180 + v * 400, 0, 30], s: 1.4 * (1 - seg(v, .3, .45)) + .01 }, ...dust(t, r.t + .3, r.z + 1, 3, .4).map(e => ({ ...e, p: [e.p[0] + r.x, e.p[1], e.p[2]], s: e.s * .7 }))); } } return o; } },
  } });

/* ---- 삼선 슬리퍼: 입문용 ---- */
addWeapon('삼선 슬리퍼', {
  desc: '입문용', skills: { 기본: '철썩', 기술1: '부메랑', 기술2: '회오리 승천', 필살기: '거대 슬리퍼' }, model: slipper, edge: [.2, 1.15], pace: 1.05,
  stance: { wp: [-.66, 2.72, .68], wd: [-.15, .85, .55], wf: [-1, 0, -.25], er: [-.8, -1, .1], h: [0, .29, .02] },
  guard: { hips: [6, -34, 0], spine: [18, 2, 0], look: [16, -12, 0], h: [-.02, .39, -.1], wl: [.3, 3.2, .85], wp: [-.18, 2.75, .8], wd: [.15, 1, .05], wf: [0, .05, -1], hl: [0, 10, 0] },
  moves: {
    기본: { hit: [.19], trail: [[.1, .22]], keys: [[0, 0], [.1, { hips: [0, -58, 0], spine: [2, -12, 0], h: [-.02, .28, -.1], wp: [-.88, 3.4, .05], wd: [-.2, .85, -.6], wf: [0, -.6, -.85], er: [-1, -.4, .2] }], [.19, { hips: [8, -8, 0], spine: [14, 20, 0], look: [-2, -4, 0], h: [.02, .34, .24], R: [-.33, -.62, -18, 40], wp: [-.22, 3.2, 1.42], wd: [.05, .12, 1], wf: [0, 1, -.12], wl: [.42, 3.0, .7] }], [.27, { wp: [-.12, 2.75, 1.28], wd: [.15, -.5, .9], wf: [0, .9, .5] }], [.5, 0]], fx: t => [...flash(t, .19, [-.1, 3.25, 2.6], .9), ...burst(t, .19, [-.1, 3.25, 2.6], 4, .8, '별', .6, .25)] },
    기술1: { view: 6.6, hit: [.4, .72], away: [.24, .94], trail: [[.14, .24]], keys: [[0, 0], [.14, { hips: [2, -70, 0], spine: [4, -20, 0], look: [0, 14, 0], h: [-.04, .38, -.16], wp: [-.95, 2.75, -.35], wd: [-.6, .2, -.6], wf: [0, 1, .2], er: [-.6, -.3, -.9], wl: [.45, 3.0, 1.2] }], [.25, { hips: [8, 6, 0], spine: [12, 24, 0], look: [-4, -8, 0], h: [.02, .4, .26], R: [-.33, -.62, -14, 42], wp: [-.1, 2.95, 1.42], wd: [.5, .05, .9], wl: [.55, 2.7, .45] }], [.36, { wp: [.05, 2.9, 1.3], wd: [.9, 0, .5] }], [.7, { hips: [2, -30, 0], spine: [6, 4, 0], h: [0, .32, .04], R: [-.34, -.62, -44, 20], wp: [-.4, 3.15, .95], wd: [-.1, 1, .3], wf: [0, .3, -1], wl: [.4, 3.1, 1.0] }], [.94, { wp: [-.4, 3.2, .98] }], [1.02, { hips: [0, -48, 0], h: [0, .32, -.12], wp: [-.6, 3.05, .3], wd: [-.1, 1, -.3], wf: [0, -.3, -1] }], [1.24, 0]], fx: t => { if (t < .24 || t >= .94) return flash(t, .94, [-.35, 3.6, 1.0], .5); const a = seg(t, .24, .94) * Math.PI; return [{ m: '슬리퍼', p: [Math.sin(a * 2) * .7, 3.0 + Math.sin(a) * .3, 1.7 + Math.sin(a) * 4.2], r: [-90, 0, t * 1500], s: 1.15 }, ...range(3, i => { const b = Math.max(0, a - .14 * (i + 1)); return { m: '줄', p: [Math.sin(b * 2) * .7, 3.0 + Math.sin(b) * .3, 1.7 + Math.sin(b) * 4.2], r: [90, 0, 0], s: [.4, .22, 1] }; })]; } },
    /* 낮게 숙였다가 두 바퀴 돌며 솟아오르는 올려치기 */
    기술2: { tall: 9, hit: [.28, .42, .56], up: true, trail: [[.22, .66]], keys: [[0, 0], [.18, { hips: [12, -62, 0], spine: [22, -20, 0], look: [-20, 10, 0], h: [0, .98, -.04], wp: [-.75, 1.75, .3], wd: [-.3, -.55, -.6], wf: [-.9, 0, .5], er: [-.8, .3, -.5], wl: [.35, 2.55, 1.1] }], [.28, { turn: -30, y: .25, hips: [4, -20, 0], spine: [6, 10, 0], look: [-14, -4, 0], h: [0, .3, .12], L: [.3, .4, -6, 20, .1], R: [-.32, -.5, -20, 44, .1], wp: [-.3, 2.7, 1.3], wd: [0, .5, 1], wf: [0, -.9, .5], er: [-.9, -.5, 0], wl: [.6, 2.7, .3], el: [.8, -.5, -.4] }], [.42, { turn: -250, y: 1.5, hips: [-4, -10, 0], spine: [-8, 6, 0], look: [-22, 0, 0], h: [0, .06, .05], L: [.24, .25, -4, 34, .75], R: [-.26, -.35, -8, 60, .1], wp: [-.45, 4.0, .75], wd: [0, 1, .25], wf: [0, -.25, 1] }], [.58, { turn: -540, y: 2.25, wp: [-.4, 4.25, .35], wd: [0, 1, 0], wf: [0, 0, 1] }], [.72, { turn: -700, y: 1.7, L: [.28, .3, -4, 24, .4], R: [-.3, -.5, -20, 50, .3] }], [.88, { turn: -720, y: 0, hips: [12, -40, 0], spine: [20, -6, 0], look: [-14, -10, 0], h: [0, .9, .04], L: [.36, .62, -4, 0], R: [-.38, -.7, -40, 40], wp: [-.85, 3.1, -.1], wd: [-.5, .7, -.6], wf: [-.8, 0, .4], er: [-1, -.3, -.2], wl: [.35, 2.0, 1.05], el: [.9, -.4, 0] }], [1.0, {}], [1.24, { turn: -720, hips: [3, -40, 0], spine: [9, -6, -3], look: [5, -13, -1], h: [0, .29, .02], L: [.3, .5, -6, 0], R: [-.34, -.62, -44, 20], wp: [-.66, 2.72, .68], wd: [-.15, .85, .55], wf: [-1, 0, -.25], er: [-.8, -1, .1], wl: [.4, 3.2, 1.14], el: [.55, -1, -.1] }]],
      fx: t => { const o = [], g = ease(seg(t, .24, .5)), out = 1 - ease(seg(t, .74, .96)), k = g * out; if (k > .01) { for (const [y, s, v] of [[.75, .95, 1500], [2.0, 1.25, 1250], [3.5, 1.6, 1000]]) { const q = clamp(g * 1.6 - y * .16, 0, 1) * out; if (q > .01) o.push({ m: '회오리', p: [0, y, .25], r: [0, -t * v, 0], s: [s * q, .95 * q, s * q] }); } for (let i = 0; i < 4; i++) { const a = -t * 17 + i * PI2 / 4, h = 1.2 + ((t * 3 + i * .25) % 1) * 4.2; o.push({ m: '슬리퍼', p: [Math.sin(a) * 1.5 * k, h, .25 + Math.cos(a) * 1.5 * k], r: [0, a / D + 90, -60], s: .72 * k }); } }
        return [...o, ...dust(t, .2, 0, 10, 1.7), ...flash(t, .28, [0, 3.0, 2.0], 1.1), ...flash(t, .42, [0, 5.0, 1.6], 1.2), ...flash(t, .56, [0, 7.0, .8], 1.8), ...burst(t, .56, [0, 6.8, .8], 10, 1.7, '별', 1, .45), ...dust(t, .88, .1, 8, 1.2)]; } },
    필살기: { view: 6.6, hit: [.92], trail: [[.76, .92]], keys: [[0, 0], [.22, { hips: [6, -46, 0], spine: [12, -6, 0], h: [0, .56, -.04], wp: [-.6, 2.4, .5], wd: [0, .9, .4], wf: [0, .4, -.9] }], [.4, { hips: [-6, -30, 0], spine: [-10, 0, 0], look: [-18, -8, 0], h: [0, .06, 0], R: [-.34, -.62, -40, 28], wp: [-.55, 4.1, .35], wd: [0, 1, -.1], wf: [0, -.1, -1], er: [-1, -.3, .3], wl: [.5, 3.6, .8] }], [.74, { hips: [-10, -40, 0], spine: [-14, -4, 0], h: [0, .1, -.12], wp: [-.6, 4.05, .1], wd: [0, .85, -.5], wf: [0, -.5, -.85] }], [.92, { hips: [16, -4, 0], spine: [28, 12, 0], look: [-20, -4, 0], h: [0, .66, .3], L: [.34, .62, -2, 0], R: [-.36, -.6, -16, 44], wp: [-.28, 2.2, 1.5], wd: [0, -.3, 1], wf: [0, 1, .3], wl: [.6, 2.3, .3] }], [1.3, {}], [1.72, 0]],
      fx: t => { if (t < .3) return []; const g = ease(seg(t, .3, .62)), k = seg(t, .76, .92), a = lerp(-28, 90, k * k), out = seg(t, 1.4, 1.65), s = (g * 3.7) * (1 - out) + .01, b = t > .92 ? Math.sin(Math.min(1, (t - .92) * 7) * Math.PI) * .22 : 0; /* 캐릭터 머리 위 손잡이를 축으로 넘어감 */ return [{ m: '슬리퍼', p: [0, lerp(5.5, .42, k * k) + b, lerp(.4, 1.9, k * k)], r: [a, 180, 0], s }, ...dust(t, .92, 3.6, 12, 2.6), ...dust(t, .96, 4.6, 9, 2), ...flash(t, .92, [0, 1.2, 4], 3)]; } },
  } });

/* ---- 교과서: 무난함. lid = 책이 벌어진 각도, one = 1이면 한 손, 0이면 두 손 ---- */
const jaw = q => { const x = [0, -Math.sin(q * D), Math.cos(q * D)]; return { wd: X1, wf: cross(x, X1) }; }; /* 책등을 두 손으로 잡고 앞으로 벌림. q = 아래쪽이 내려간 각도 */
/* 사인 그래프: 앞(z)이 x축. 물결치며 뻗어 나가다가 마지막에 진폭이 확 커짐 */
const SIN = { hit: [.72, .9, 1.08, 1.46], y: 2.75, z0: 1.5, end: 7.6, k: PI2 / 2.5 };
const sinA = t => lerp(1.0, 2.5, ease(seg(t, 1.36, 1.46))) * (1 - .25 * seg(t, 1.5, 1.9)), sinY = (z, t) => SIN.y + sinA(t) * Math.min(1, (z - SIN.z0) / .9) * Math.sin(SIN.k * (z - 3.7) - (Math.min(t, 1.46) - 1.46) * Math.PI / .18 + Math.PI / 2);
const sinTip = t => lerp(SIN.z0, SIN.end, .42 * seg(t, .5, .72) + .58 * seg(t, .72, 1.1));
addWeapon('교과서', {
  desc: '무난함', skills: { 기본: '모서리 찍기', 기술1: '책장 날리기', 기술2: '탁 덮기', 필살기: '사인 그래프' }, model: () => half(false), lid: () => half(true), hinge: HX, lh: [0, .92, 0], edge: [.3, 1.16],
  stance: { wp: [-.66, 2.55, .72], wd: [-.08, .95, .3], wf: [-1, 0, -.15], er: [-.8, -1, .1], h: [0, .29, .02], one: 1 },
  guard: { hips: [6, -34, 0], spine: [18, 2, 0], look: [14, -12, 0], h: [-.02, .39, -.1], wl: [.4, 2.75, .95], wp: [-.4, 2.6, .95], wd: [.08, 1, -.05], wf: [-.25, 0, 1], hl: [0, 10, 0] },
  moves: {
    기본: { hit: [.2], trail: [[.11, .23]], keys: [[0, 0], [.11, { hips: [0, -60, 0], spine: [0, -12, 0], h: [-.02, .26, -.12], wp: [-.9, 3.35, .1], wd: [-.2, .85, -.6], wf: [-1, -.2, .1], er: [-1, -.4, .2] }], [.2, { hips: [8, -8, 0], spine: [16, 18, 0], look: [-4, -4, 0], h: [.02, .38, .26], R: [-.33, -.62, -18, 40], wp: [-.32, 3.15, 1.38], wd: [.05, .12, 1], wf: [-1, .05, .05], wl: [.45, 2.9, .65] }], [.29, { wp: [-.25, 2.75, 1.3], wd: [.08, -.35, 1] }], [.54, 0]], fx: t => [...flash(t, .2, [0, 3.0, 2.6], 1), ...burst(t, .2, [0, 3.0, 2.6], 4, .8, '별', .6, .25)] },
    기술1: { view: 6.8, hit: [.42, .54, .66], keys: [[0, 0], [.2, { hips: [2, -52, 0], spine: [4, -12, 0], h: [-.02, .36, -.14], wp: [-.42, 2.7, .62], wd: [0, 1, .05], wf: [-.55, 0, .85], wl: [.2, 3.0, .7], hl: [0, 0, 0], lid: 20 }], [.32, { lid: 140 }], [.42, { hips: [8, -14, 0], spine: [12, 12, 0], look: [-2, -6, 0], h: [0, .38, .24], R: [-.34, -.62, -24, 36], wp: [-.45, 2.8, 1.15], wd: [0, 1, .3], wf: [-.45, -.25, .9], wl: [.35, 3.1, 1.5], lid: 150 }], [.48, { wl: [.45, 3.15, 1.1] }], [.54, { wl: [.3, 3.1, 1.52] }], [.6, { wl: [.45, 3.15, 1.1] }], [.66, { wl: [.3, 3.1, 1.52], lid: 155 }], [.8, { lid: 90, hips: [2, -36, 0], spine: [8, 0, 0], h: [0, .32, .06] }], [1.05, 0]],
      fx: t => range(9, i => { const a = .38 + (i / 3 | 0) * .12 + (i % 3) * .025, u = t - a; if (u < 0 || u > .62) return null; const v = 9.5 - (i % 3) * .8; return { m: '종이', p: [Math.sin(i * 2.1 + u * 9) * .3, 3.25 + (i % 3 - 1) * .5 + Math.sin(u * 14 + i) * .18 - u * u * 1.4, 1.8 + u * v], r: [u * 700 + i * 40, 60 + i * 30, u * 300], s: .85 * Math.min(1, u * 14) * (1 - seg(u, .48, .62)) + .01 }; }).filter(Boolean) },
    기술2: { hit: [.42], keys: [[0, 0], [.22, { one: 0, hips: [-2, -26, 0], spine: [-2, -4, 0], h: [0, .34, -.2], wp: [-.46, 3.0, .75], ...jaw(28), lid: 70, el: [.9, -.6, 0], er: [-.9, -.6, 0] }], [.34, { hips: [10, -8, 0], spine: [16, 4, 0], look: [-8, -2, 0], h: [0, .44, .36], R: [-.38, -.62, -16, 42], wp: [-.46, 3.05, 1.45], ...jaw(38), lid: 88 }], [.42, { ...jaw(0), lid: 2, h: [0, .46, .4] }], [.6, { wp: [-.46, 3.0, 1.4] }], [.9, 0]], fx: t => [...flash(t, .42, [0, 3.1, 2.7], 1.7), ...burst(t, .42, [0, 3.2, 2.6], 7, 1.2, '별', .9, .35), ...dust(t, .42, 2.3, 6, .8).map(e => ({ ...e, p: [e.p[0], e.p[1] + 2.8, e.p[2]], s: e.s * .7 }))] },
    필살기: { view: 8.9, tall: 7, hit: SIN.hit, trail: [[1.34, 1.48]], keys: [[0, 0], [.18, { one: .5, hips: [6, -34, 0], spine: [14, 0, 0], h: [0, .56, 0], wp: [-.48, 2.7, .8], wd: [.6, .6, .3], wf: [-.5, .6, -.2], lid: 10 }], [.36, { one: 0, hips: [-6, -16, 0], spine: [-10, 0, 0], look: [-20, -6, 0], h: [0, .08, .02], wp: [-.46, 4.2, .6], ...jaw(12), lid: 150, el: [1, -.3, .3], er: [-1, -.3, .3] }], [.7, { wp: [-.46, 4.15, .55], lid: 165 }], [.88, { wp: [-.46, 4.25, .6], lid: 150 }], [1.06, { wp: [-.46, 4.15, .55], lid: 165 }], [1.24, { hips: [-8, -26, 0], spine: [-12, -2, 0], wp: [-.55, 4.15, .35], wd: [.7, .5, -.3], lid: 60 }], [1.33, { one: 1, wp: [-.62, 3.95, .3], wd: [0, .9, -.5], wf: [-1, 0, .1], lid: 8 }], [1.46, { hips: [14, -4, 0], spine: [24, 14, 0], look: [-20, -4, 0], h: [0, .62, .3], R: [-.36, -.62, -16, 44], wp: [-.3, 2.6, 1.42], wd: [.05, -.2, 1], wl: [.6, 2.5, .3], lid: 0 }], [1.8, {}], [2.15, 0]],
      fx: t => { const o = [], g = ease(seg(t, .3, .52)), out = 1 - ease(seg(t, 1.78, 2.0)), tip = sinTip(t), N = 30; if (g * out < .01) return o;
        const L = (SIN.end + .5 - SIN.z0) * g; o.push({ m: '축', p: [0, SIN.y, SIN.z0], r: [0, 0, 0], s: [out, out, L] }, { m: '촉', p: [0, SIN.y, SIN.z0 + L], r: [0, 0, 0], s: out }, { m: '축', p: [0, SIN.y - 1.5 * g, SIN.z0], r: [-90, 0, 0], s: [out, out, 3.2 * g] }, { m: '촉', p: [0, SIN.y + 1.7 * g, SIN.z0], r: [-90, 0, 0], s: out });
        for (let i = 1; i < 5; i++) { const z = SIN.z0 + i * 1.25; if (z < SIN.z0 + L) o.push({ m: '눈금', p: [0, SIN.y, z], r: [0, 0, 0], s: out }); }
        const f = seg(t, .4, .52); if (f > 0) o.push({ m: '식', p: [0, 6.25, 4.4], r: [0, 0, 0], s: out * ease(f) * (1 + .25 * Math.max(0, 1 - Math.abs(t - 1.5) / .1)) + .01 });
        const w = 1 + .7 * seg(t, 1.38, 1.46); for (let i = 0; i < N; i++) { const a = lerp(SIN.z0, SIN.end, i / N), b = Math.min(tip, lerp(SIN.z0, SIN.end, (i + 1) / N)); if (b - a < .01) break; const y0 = sinY(a, t), y1 = sinY(b, t), d = b - a, h = y1 - y0; o.push({ m: '선', p: [0, (y0 + y1) / 2, (a + b) / 2], r: [-Math.atan2(h, d) / D, 0, 0], s: [w * out + .01, w * out + .01, Math.hypot(d, h) + .08] }); }
        if (t > .5) o.push({ m: '점', p: [0, sinY(tip, t), tip], r: [t * 500, 0, 0], s: 1.1 * out + .01 });
        for (const q of SIN.hit) { const k = q > 1.4 ? 2 : 1, y = k > 1 ? 4.6 : sinY(3.7, q); o.push(...flash(t, q, [0, y, 3.7], 1.1 * k), ...burst(t, q, [0, y, 3.7], 5 * k, 1.1 * k, '별', .7 * k ** .5, .32)); }
        return [...o, ...dust(t, 1.46, 3.7, 8, 1.5)]; } },
  } });


/* ======================== 5. 상점 무기 네 개 ========================
   급식판(되받아치기), 실험 플라스크(함정), 농구공(튕기기), 리코더(소리)
   바닥에 남거나 혼자 날아다니는 것은 OBJ로 그림. 싸움에서는 규칙(sim.js)이 알려 주는 자리에, 꾸미기 화면에서는 동작 안(demo: 1)에서 보여 줌
   색만으로 구분하지 않게 모양과 움직임을 다르게 함: 국 = 납작하고 물결 + 김, 거품 = 볼록한 방울이 부풂, 연기 폭탄 = 줄어드는 고리 + 깜빡이는 심지 */
const ST0 = rgb('#c9d1da'), ST1 = rgb('#a9b5c1'), ST2 = rgb('#7b8896'), ORANGE = rgb('#dd7a2e'), IVORY = rgb('#f3e6c4'), LIQ = rgb('#5fd0c0');
const arcs = (m, r, w, a0, a1, n, col, zig = 0, x = .07) => { /* zy 평면의 호. 옆에서 바로 보임. zig = 삐쭉한 정도 */
  const P = (i, e) => { const a = lerp(a0, a1, i / n) * D, q = r + e + (zig ? (i % 2 ? zig : -zig) : 0); return [Math.sin(a) * q, Math.cos(a) * q]; };
  for (let i = 0; i < n; i++) { const [y0, z0] = P(i, -w), [y1, z1] = P(i + 1, -w), [y2, z2] = P(i + 1, w), [y3, z3] = P(i, w); for (const s of [-1, 1]) m.quad([s * x, y0, z0], [s * x, y1, z1], [s * x, y2, z2], [s * x, y3, z3], col); m.quad([-x, y3, z3], [x, y3, z3], [x, y2, z2], [-x, y2, z2], mul(col, .8)); }
  return m;
};
function trayRaw() { /* 가운데가 원점, 앞(+z)이 음식 담는 쪽 */
  const m = new Mesh(), W = .8, H = .56, c = .14, pts = [[-W + c, -H], [W - c, -H], [W, -H + c], [W, H - c], [W - c, H], [-W + c, H], [-W, H - c], [-W, -H + c]];
  plate(m, pts, -.05, .02, ST0, ST2); plate(m, pts.map(p => [p[0] * .93, p[1] * .9]), .021, .03, ST1, ST2);
  /* 테두리와 칸 다섯 개 */
  const rim = (x0, y0, x1, y1) => m.quad([x0, y0, .075], [x1, y0, .075], [x1, y1, .075], [x0, y1, .075], ST0).quad([x0, y0, .02], [x1, y0, .02], [x1, y0, .075], [x0, y0, .075], ST2).quad([x0, y1, .02], [x1, y1, .02], [x1, y1, .075], [x0, y1, .075], [236, 241, 246]);
  rim(-.76, -.52, .76, -.46); rim(-.76, .46, .76, .52); rim(-.76, -.52, -.7, .52); rim(.7, -.52, .76, .52); rim(-.7, .04, .7, .1); rim(-.27, .1, -.21, .46); rim(.21, .1, .27, .46); rim(-.03, -.46, .03, .04);
  /* 담긴 것: 밥, 국, 반찬 셋 */
  m.add(rice(new Mesh(), 0, 0, 0, .92), p => [p[0] - .37, p[2] * .7 - .22, p[1] + .04]); m.loft([[0, .29, .2], [.06, .29, .2]], { n: 8, pow: 1, mat: 'plain', col: () => [222, 122, 58] }); { const q = m.t.splice(-(8 * 2 + 16)); m.add({ t: q }, p => [p[0] + .37, p[2] * .85 - .21, p[1] + .04]); }
  m.box(-.48, .28, .08, .3, .22, .1, [206, 58, 46], 'cloth'); m.box(0, .28, .08, .28, .2, .1, [92, 150, 70], 'cloth'); m.box(.48, .28, .08, .3, .2, .09, [255, 206, 74]);
  /* 뒤쪽: 칸이 튀어나온 자국 */
  for (const [x, y, w, h] of [[-.48, .28, .36, .3], [0, .28, .36, .3], [.48, .28, .36, .3], [-.36, -.21, .56, .4], [.36, -.21, .56, .4]]) m.box(x, y, -.08, w, h, .07, ST1);
  return m;
}
const TX0 = .72, tray = () => moved(trayRaw(), p => [p[0] + TX0, p[1], p[2]]);
function rice(m, x, y, z, s) { m.loft([[y, .3 * s, .3 * s, x, z], [y + .16 * s, .26 * s, .26 * s, x, z], [y + .26 * s, .1 * s, .1 * s, x, z]], { n: 7, pow: 1, mat: 'cloth', col: () => [250, 249, 242] }); return m; }
function flaskRaw(col = LIQ, k = 1) { /* 잡는 목이 원점, 바닥이 아래 */
  const m = new Mesh(), o = { n: 8, pow: 1, mat: 'plain' };
  m.loft([[-.98, .44, .44], [-.9, .47, .47], [-.5, .27, .27]], { ...o, col: i => mul(col, i ? 1 : .82) }); m.loft([[-.5, .27, .27], [-.47, .25, .25]], { ...o, col: () => [226, 250, 246] });
  m.loft([[-1.02, .47, .47], [-.92, .52, .52], [-.26, .16, .16], [.2, .15, .15]], { ...o, mat: 'glass', cap1: false, col: () => [236, 248, 252] }); m.loft([[.18, .2, .2], [.27, .2, .2]], { ...o, cap0: false, cap1: false, col: () => [240, 250, 252] }); m.loft([[-1.04, .48, .48], [-1.0, .48, .48]], { ...o, col: () => [206, 228, 236] });
  /* 눈금과 라벨 */
  for (let i = 0; i < 3; i++) m.box(0, -.8 + i * .14, .43 - i * .07, .16, .025, .04, [250, 252, 252]); for (const [x, y, z] of [[.1, -.7, .37], [-.14, -.6, .3], [.02, -.42, .12]]) m.box(x, y, z, .07 * k, .07 * k, .07 * k, [240, 255, 250]);
  return m;
}
const flask = () => flaskRaw();
function ballRaw(R = .56) {
  const m = new Mesh(), L = [-1, -.8, -.4, 0, .4, .8, 1].map(y => [y * R, Math.max(.12, Math.sqrt(1 - y * y)) * R, Math.max(.12, Math.sqrt(1 - y * y)) * R]), ink = [52, 34, 30]; m.loft(L, { n: 10, pow: 1, mat: 'cloth', col: (i, k) => mul(ORANGE, 1 + (i % 2 ? .05 : -.03)) });
  /* 줄: 큰 동그라미 두 개 + 옆 곡선 두 개 */
  const ring = (f, n = 12) => { for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map(j => { const t = j / n * PI2; return [f(Math.cos(t), Math.sin(t), .045), f(Math.cos(t), Math.sin(t), -.045)]; }), p = q => { const l = Math.hypot(...q); return q.map(v => v / l * R * 1.03); }; m.quad(p(a[0]), p(b[0]), p(b[1]), p(a[1]), ink); } };
  ring((c, s, w) => [w, c, s]); ring((c, s, w) => [c, w, s]); for (const e of [-1, 1]) ring((c, s, w) => [e * (.62 + .12 * (c * c - s * s)) + w, c * .75, s * .75]); return m;
}
const BX = .56, ball = () => moved(ballRaw(), p => [p[0] + BX, p[1], p[2]]);
function recorder() { /* 아래쪽을 쥠. +y가 입 대는 쪽 */
  const m = new Mesh(), o = { n: 6, pow: 1, mat: 'plain' }, br = [120, 74, 46];
  m.loft([[-.62, .11, .11], [-.52, .13, .13], [-.46, .085, .085], [.62, .1, .1]], { ...o, col: i => i < 2 ? br : IVORY }); m.loft([[.6, .13, .13], [.74, .13, .13]], { ...o, col: () => br }); m.loft([[.74, .1, .1], [1.05, .11, .11]], { ...o, col: () => IVORY }); m.loft([[1.05, .11, .11], [1.3, .07, .045, 0, -.03]], { ...o, col: () => br });
  m.box(0, .92, .1, .12, .1, .04, [40, 30, 28]); for (let i = 0; i < 6; i++) m.box(0, -.34 + i * .16, .09, .07, .07, .04, [40, 30, 28]); return m;
}
Object.assign(PROPS, {
  식판: trayRaw, 플라스크: () => moved(flaskRaw(), p => [p[0], p[1] + .5, p[2]]), 플라스크2: () => moved(flaskRaw(rgb('#e0567a')), p => [p[0], p[1] + .5, p[2]]), 농구공: () => ballRaw(.62), 리코더들: recorder,
  국물: () => { const m = new Mesh(), n = 14, R = range(n, k => 1 + Math.sin(k * 2.4) * .13), P = (k, q, y) => { k %= n; return [Math.sin(k * PI2 / n) * R[k] * q, y, Math.cos(k * PI2 / n) * R[k] * q]; }, c = [214, 122, 58]; for (let k = 0; k < n; k++) m.tri([0, .05, 0], P(k, .8, .05), P(k + 1, .8, .05), c).quad(P(k, .8, .05), P(k, 1, .02), P(k + 1, 1, .02), P(k + 1, .8, .05), [255, 214, 150]); return m; },
  국고리: () => { const m = new Mesh(), n = 12, P = (k, r) => [Math.sin(k * PI2 / n) * r, 0, Math.cos(k * PI2 / n) * r]; for (let k = 0; k < n; k++) m.quad(P(k, .9), P(k + 1, .9), P(k + 1, 1), P(k, 1), [255, 240, 206]); return m; },
  건더기: () => new Mesh().box(0, 0, 0, .3, .2, .3, [250, 246, 232]).box(0, .11, 0, .2, .04, .2, [92, 150, 70]),
  김: () => { const m = new Mesh(); for (let i = 0; i < 4; i++) { const f = q => [0, q * .22, Math.sin(q * 1.6) * .12]; const a = f(i), b = f(i + 1); m.quad([0, a[1], a[2] - .05], [0, a[1], a[2] + .05], [0, b[1], b[2] + .05], [0, b[1], b[2] - .05], [250, 250, 252]); } return m; },
  방울: () => { const m = new Mesh(); m.loft([[-.9, .3, .3], [-.4, .92, .92], [.4, .92, .92], [.9, .3, .3]], { n: 8, pow: 1, mat: 'plain', col: (i, k) => i === 2 && k % 4 === 1 ? [255, 255, 255] : i === 0 ? [150, 214, 214] : [206, 244, 242] }); m.box(.3, .45, .72, .3, .3, .2, [255, 255, 255]); return m; },
  연기: () => { const m = new Mesh(); m.loft([[-.85, .4, .4], [-.3, .98, .98], [.35, .9, .9], [.85, .35, .35]], { n: 7, pow: 1, mat: 'cloth', col: i => [[112, 108, 128], [150, 146, 166], [190, 188, 204]][i] }); return m; },
  불꽃: () => { const m = new Mesh(); m.loft([[-1, .3, .3], [-.45, .95, .95], [.45, .95, .95], [1, .3, .3]], { n: 7, pow: 1, mat: 'plain', col: (i, k) => (i + k) % 2 ? [255, 196, 64] : [255, 236, 150] }); return m; },
  바닥고리: () => { const m = new Mesh(), n = 16, P = (k, r) => [Math.sin(k * PI2 / n) * r, .04, Math.cos(k * PI2 / n) * r]; for (let k = 0; k < n; k++) if (k % 2 === 0) m.quad(P(k, .9), P(k + 1, .9), P(k + 1, 1), P(k, 1), [255, 255, 255]); else m.quad(P(k, .93), P(k + 1, .93), P(k + 1, .97), P(k, .97), [40, 36, 52]); return m; },
  유리: () => { const m = new Mesh(); m.tri([-.16, -.1, 0], [.14, -.14, .03], [.03, .2, 0], [226, 248, 252]).tri([-.1, -.1, .05], [.1, -.02, -.05], [.0, .12, .05], [170, 220, 230]); return m; },
  /* 느낌표: 내가 밟으면 안 되는 바닥 위에 뜸 */
  조심: () => { const m = new Mesh(); m.loft([[.0, .09, .09], [.12, .13, .13], [.24, .09, .09]], { n: 5, pow: 1, mat: 'plain', col: () => [255, 255, 255] }); m.loft([[.38, .08, .08], [1.0, .17, .17]], { n: 5, pow: 1, mat: 'plain', col: () => [255, 255, 255] }); return new Mesh().add(m, p => [p[0] * 1.5, p[1] * 1.14 - .07, p[2] * 1.5 - .06]).t.reduce((q, t) => (q.t.push({ ...t, c: [40, 34, 52] }), q), new Mesh()).add(m); },
  소리결: () => arcs(new Mesh(), 1, .07, -52, 52, 8, [255, 252, 236]), 삑결: () => arcs(new Mesh(), 1, .06, -180, 180, 28, [255, 252, 236], .09), 소리벽: () => arcs(arcs(new Mesh(), 1, .05, -38, 38, 8, [255, 252, 236]), 1, .085, -38, 38, 8, [44, 38, 60], 0, .04),
  음표: () => { const m = new Mesh(), ink = [40, 34, 56], W = [255, 252, 236]; const n = (z, y) => { m.add(new Mesh().loft([[-.2, .16, .3], [.2, .16, .3]], { n: 7, pow: 1, mat: 'plain', col: () => ink }), p => [p[0], p[1] * .9 + y, p[2] + z]); m.box(0, y + .55, z + .24, .1, 1.15, .1, ink); }; n(-.42, 0); n(.42, .14); m.quad([.05, 1.0, -.22], [.05, 1.14, .7], [.05, 1.4, .7], [.05, 1.24, -.22], ink).quad([-.05, 1.0, -.22], [-.05, 1.14, .7], [-.05, 1.4, .7], [-.05, 1.24, -.22], ink); return new Mesh().add(m, p => [p[0] * .6, p[1] * 1.1 - .05, p[2] * 1.16]).t.reduce((q, t) => (q.t.push({ ...t, c: W }), q), new Mesh()).add(m, p => [p[0] * 1.1, p[1], p[2]]); },
  /* 급식 카트: 가운데 바닥이 원점, 앞이 +z */
  카트: () => { const m = new Mesh(), w = .72, d = 1.15; for (const s of [-1, 1]) for (const e of [-1, 1]) { bar(m, [s * w, .28, e * d], [s * w, 2.2, e * d], .05, ST2); m.add(new Mesh().loft([[-.06, .2, .2], [.06, .2, .2]], { n: 8, pow: 1, mat: 'plain', col: () => [44, 44, 52] }), p => [p[1] + s * w, p[0] + .2, p[2] + e * d * .86]); }
    for (const y of [.5, 1.25, 2.0]) { m.box(0, y, 0, w * 2 + .12, .07, d * 2 + .1, ST0); for (const s of [-1, 1]) m.box(s * w, y + .1, 0, .05, .14, d * 2, ST1); } bar(m, [-w, 2.45, -d - .22], [w, 2.45, -d - .22], .06, [60, 90, 150]); for (const s of [-1, 1]) bar(m, [s * w, 2.0, -d], [s * w, 2.45, -d - .22], .05, ST2);
    /* 식판 더미, 국통, 밥 */
    for (let i = 0; i < 5; i++) m.box(0, .6 + i * .11, .1, 1.2, .06, 1.7, i % 2 ? ST1 : ST0); for (let i = 0; i < 4; i++) m.box(0, 1.36 + i * .11, -.3, 1.2, .06, 1.2, i % 2 ? ST0 : ST1); m.box(0, 1.5, .75, 1.1, .4, .5, [92, 150, 70], 'cloth');
    const pot = (z, r, h, c) => { m.loft([[2.05, r * .94, r * .94, 0, z], [2.05 + h, r, r, 0, z]], { n: 10, pow: 1, mat: 'plain', cap1: false, col: (i, k) => k % 3 ? ST1 : ST0 }); m.loft([[2.02 + h, r * .92, r * .92, 0, z], [2.03 + h, r * .9, r * .9, 0, z]], { n: 10, pow: 1, mat: 'plain', col: () => c }); }; pot(.55, .56, .72, [222, 110, 60]); pot(-.55, .5, .5, [250, 249, 242]); rice(m, 0, 2.5, -.55, 1.5); return m; },
  골대: () => { const m = new Mesh(), n = 10, P = (k, r, y) => [Math.sin(k * PI2 / n) * r, y, Math.cos(k * PI2 / n) * r]; m.box(0, .9, -1.5, 2.6, 1.9, .1, [250, 250, 252]).box(0, .75, -1.44, 1.1, .8, .02, [214, 62, 48]).box(0, .75, -1.42, .9, .6, .02, [250, 250, 252]); for (let k = 0; k < n; k++) { bar(m, P(k, 1.0, 0), P(k + 1, 1.0, 0), .06, [222, 84, 40]); bar(m, P(k, 1.0, 0), P(k + 1, .72, -.9), .025, C.흰); bar(m, P(k + 1, 1.0, 0), P(k, .72, -.9), .025, C.흰); } bar(m, [0, 0, -1.4], [0, 0, -1], .08, [222, 84, 40]); return m; },
});

/* 남는 것들의 그림. t = 생긴 뒤 시간, o = { life 남는 시간, bad 밟으면 안 되는 사람이 보는 중, boom 터진 뒤 시간, v 속도 }. 앞이 +z, 바닥이 y=0(공과 음표는 가운데가 원점) */
const warn = (o, t, y) => o.bad ? [{ m: '조심', p: [0, y + Math.abs(Math.sin(t * 5)) * .25, 0], s: .8 }] : [];
const OBJ = {
  국: (t, o) => { const s = ease(seg(t, 0, .16)) * (1 - ease(seg(t, o.life - .3, o.life))) * 1.15 + .001; return [{ m: '국물', p: [0, 0, 0], s: [s, 1, s] }, ...range(2, i => { const k = (t * .8 + i * .5) % 1; return { m: '국고리', p: [0, .07, 0], s: [s * k * .8, 1, s * k * .8] }; }), ...[[.35, .3], [-.4, -.1], [.1, -.5]].map(([x, z], i) => ({ m: '건더기', p: [x * s, .08 + Math.sin(t * 3 + i) * .03, z * s], r: [0, i * 50 + t * 20, 0], s: Math.min(1, s) * .9 })), ...range(3, i => { const k = (t * .7 + i * .33) % 1; return { m: '김', p: [0, .2 + k * .9, (i - 1) * .55 * s], r: [0, 0, 0], s: Math.min(1, s) * (1 - k) + .01 }; }), ...warn(o, t, 1.5)]; },
  거품: (t, o) => { const out = 1 - ease(seg(t, o.life - .35, o.life)); return [...range(11, i => { const a = i * 2.4, r = .2 + (i % 6) * .24, g = ease(seg(t, i * .03, i * .03 + .2)), b = .34 + (i * 7 % 5) * .07 + Math.sin(t * 4 + i * 1.7) * .06; return { m: '방울', p: [Math.sin(a) * r * .8, b * .75 + (i < 4 ? .32 : 0), Math.cos(a) * r], s: b * g * out + .001 }; }), ...range(4, i => { const k = (t * .6 + i * .25) % 1; return { m: '방울', p: [Math.sin(i * 2) * .5, .6 + k * 1.3, Math.cos(i * 2.6) * 1.1], s: .15 * (1 - k) * out + .001 }; }), ...warn(o, t, 1.75)]; },
  연기: (t, o) => { const b = o.boom; if (b === undefined) { const k = clamp(t / o.fuse, 0, 1), bl = Math.sin(t * (10 + k * 50)) > 0 ? 1.18 : .95; return [{ m: '플라스크', p: [0, .55, 0], r: [90, 0, t * 90], s: .8 * bl }, { m: '바닥고리', p: [0, 0, 0], r: [0, t * 120, 0], s: [lerp(o.r, .5, k), 1, lerp(o.r, .5, k)] }, { m: '바닥고리', p: [0, .01, 0], s: [o.r, 1, o.r] }, ...range(6, i => { const q = (t * 1.3 + i / 6) % 1; return { m: '연기', p: [Math.sin(i * 2.1) * (.3 + k * .7), .5 + q * 1.9, Math.cos(i * 2.7) * (.3 + k * .8)], r: [0, i * 60 + t * 60, 0], s: (.24 + .34 * k) * Math.sin(q * Math.PI) + .01 }; }), ...warn(o, t, 2.8)]; }
    const k = clamp(b / .45, 0, 1); return [...range(8, i => { const a = i * 2.4, r = (.4 + (i % 3) * .45) * Math.sqrt(k) * o.r * .62; return { m: k < .4 ? '불꽃' : '연기', p: [Math.sin(a) * r * .7, 1.3 + (i % 4) * .75 * k + k, Math.cos(a) * r], r: [0, i * 70, k * 60], s: (k < .4 ? 1.1 : 1.0) * (1 - k * k) + .01 }; }), { m: '번쩍', p: [0, 1.8, 0], r: [0, -72, b * 300], s: b < .16 ? 4.2 * (1 - b / .2) : .001 }, { m: '바닥고리', p: [0, .02, 0], s: [o.r * (.3 + .8 * Math.sqrt(k)), 1, o.r * (.3 + .8 * Math.sqrt(k))] }, ...range(8, i => { const a = i * PI2 / 8; return { m: '별', p: [Math.sin(a) * k * 1.4, 1.8 + Math.cos(a) * k * 2.4, Math.cos(a * 1.4) * k * 2.4], r: [0, -70, b * 700], s: 1.2 * (1 - k) + .01 }; })]; },
  공: (t, o) => [{ m: '농구공', p: [0, 0, 0], r: [t * 620, 0, 20], s: 1 }, ...range(3, i => ({ m: '줄', p: [0, .32 - i * .32, -(o.v || 1) * (.9 + (i % 2) * .2)], r: [90, 0, 0], s: [.55, .34, 1] }))],
  음표: (t, o) => [...range(3, i => ({ m: '음표', p: [0, (i - 1) * .1 + Math.sin(t * 6 + i * 2) * .42 - .4 + (i === 1 ? .7 : 0), (1 - i) * .75], r: [0, 0, 0], s: .64 * ease(seg(t, 0, .12)) * (1 - ease(seg(t, o.life - .15, o.life))) + .01 })), ...range(2, i => { const k = (t * 1.6 + i * .5) % 1; return { m: '소리결', p: [0, 0, .2 + k * .6], s: [1, .9 + k * .6, .9 + k * .6].map(v => v * (1 - k * .5)) }; })],
};
const demo = L => L.map(e => ({ ...e, demo: 1 })), at = (L, x, y, z) => L.map(e => ({ ...e, p: [e.p[0] + x, e.p[1] + y, e.p[2] + z] }));
const shards = (t, t0, p) => t < t0 || t > t0 + .4 ? [] : range(8, i => { const k = (t - t0) / .4, a = i * 2.4; return { m: '유리', p: [p[0] + Math.sin(a) * k * .8, Math.max(.08, p[1] + Math.cos(a) * k * 1.1 + k - k * k * 1.8), p[2] + Math.sin(a * 1.6) * k * 1.3], r: [i * 70 + k * 500, i * 40, k * 400], s: 1.25 * (1 - k * k) + .01 }; });
const UP = [0, 1, 0];

/* ---- 급식판: 막고 되받아침. 두 손 ---- */
const cartRun = (ps, t) => { const a = .62, b = 1.42; if (t < a || t > b) return; const f = (t - a) * 3.1, u = Math.min(seg(t, a, a + .1), 1 - seg(t, b - .1, b)), q = legs(f, .95); for (const j of q.j) ps[j] = ps[j].map((v, i) => lerp(v, q.ps[j][i], u)); };
const CARTZ = 2.55;
addWeapon('급식판', {
  desc: '막고 되받아침', skills: { 기본: '판으로 밀치기', 기술1: '막고 되받아치기', 기술2: '국 쏟기', 필살기: '급식 카트 돌진' }, model: tray, lh: [TX0 * 2, 0, 0], edge: [-.5, .5], pace: .95,
  stance: { hips: [3, -34, 0], spine: [8, -2, 0], look: [4, -16, 0], h: [0, .34, 0], L: [.34, .58, -6, 0], R: [-.4, -.62, -44, 18], wp: [-.72, 2.45, .72], wd: [0, 1, .22], wf: [-.2, -.2, .97], el: [.8, -1, -.2], er: [-.9, -1, -.1] },
  guard: { hips: [4, -22, 0], spine: [16, 0, 0], look: [14, -12, 0], h: [0, .46, -.1], wp: [-.72, 2.95, .85], wd: [0, 1, .05], wf: [-.05, 0, 1] },
  moves: {
    기본: { hit: [.24], keys: [[0, 0], [.13, { hips: [-2, -40, 0], spine: [0, -6, 0], h: [0, .38, -.2], wp: [-.72, 2.6, .5], wd: [0, 1, .1], wf: [-.2, 0, 1] }], [.24, { hips: [12, -10, 0], spine: [16, 6, 0], look: [-8, 0, 0], h: [0, .44, .42], R: [-.38, -.6, -16, 42], wp: [-.72, 2.85, 1.55], wd: [0, 1, .12], wf: [0, 0, 1] }], [.34, { wp: [-.72, 2.8, 1.48] }], [.6, 0]], fx: t => [...flash(t, .24, [0, 2.9, 2.5], 1.2), ...(t < .24 || t > .42 ? [] : [{ m: '소리결', p: [0, 2.9, 1.5 + (t - .24) * 4], s: [1, 1, .6] }])] },
    /* 앞 절반은 막는 자세. 진짜로 막으면 게임이 바로 뒤 절반(.56초)으로 넘김 */
    기술1: { hit: [.68], trail: [[.6, .72]], keys: [[0, 0], [.07, { hips: [6, -20, 0], spine: [16, 0, 0], look: [10, -10, 0], h: [0, .5, -.06], wp: [-.72, 3.0, 1.0], wd: [0, 1, .02], wf: [0, 0, 1] }], [.46, { wp: [-.72, 3.02, 1.04] }], [.57, { hips: [-2, -62, 0], spine: [-4, -16, 0], look: [0, 10, 0], h: [-.02, .4, -.2], wp: [-1.0, 3.2, .1], wd: [-.25, 1, 0], wf: [-.75, .1, .6] }], [.68, { hips: [12, 8, 0], spine: [18, 18, 0], look: [-8, -10, 0], h: [0, .42, .42], R: [-.38, -.58, -8, 46], wp: [-.55, 3.05, 1.5], wd: [0, 1, .1], wf: [.45, 0, .9] }], [.78, { wp: [-.45, 2.9, 1.4], wf: [.6, 0, .8] }], [1.08, 0]],
      fx: t => [...(t > .05 && t < .5 ? range(2, i => { const k = ((t - .05) * 2.6 + i * .5) % 1; return { m: '방패', p: [0, 3.05, 1.35 + k * .25], s: 1 + k * .28 }; }) : []), ...flash(t, .68, [.1, 3.1, 2.6], 1.9), ...burst(t, .68, [.1, 3.0, 2.6], 7, 1.2, '별', .9, .35)] },
    기술2: { view: 5.4, hit: [], keys: [[0, 0], [.2, { hips: [0, -52, 0], spine: [2, -12, 0], h: [-.02, .44, -.16], wp: [-.86, 2.5, .6], wd: [0, .5, -.8], wf: [-.15, .85, .5] }], [.38, { hips: [12, -10, 0], spine: [18, 6, 0], look: [-4, -4, 0], h: [0, .46, .34], R: [-.38, -.6, -18, 40], wp: [-.72, 2.75, 1.4], wd: [0, .95, .3], wf: [0, -.3, .95] }], [.52, { wp: [-.72, 2.5, 1.45], wd: [0, .85, -.5], wf: [0, .5, .85] }], [.74, { wp: [-.72, 2.5, 1.3] }], [1.0, 0]],
      fx: t => { const u = seg(t, .3, .5), o = []; if (t > .3 && t < .56) for (let i = 0; i < 9; i++) { const k = clamp(u * 1.25 - i * .035, 0, 1); if (k > 0 && k < 1) o.push({ m: i % 3 ? '국방울' : '건더기', p: [Math.sin(i * 2.3) * .35, lerp(2.9, .15, k * k) + Math.sin(k * Math.PI) * .5, lerp(1.7, 3.2, k) + (i % 4 - 1.5) * .15], r: [i * 60 + t * 300, 0, 0], s: 1.1 }); } return [...o, ...burst(t, .5, [0, .2, 3.2], 8, 1, '국방울', 1), ...(t > .5 ? demo(at(OBJ.국(t - .5, { life: .62 }), 0, 0, 3.2)) : [])]; } },
    필살기: { view: 8.2, away: [.46, 1.98], hit: [.72, .94, 1.16, 1.52], move: [[.62, 0], [1.42, 4.2], [2.1, 4.2]], legs: cartRun, keys: [[0, 0], [.2, { hips: [-6, -22, 0], spine: [-8, 0, 0], look: [-10, -6, 0], h: [0, .14, 0], wp: [-.72, 4.2, .5], wd: [0, 1, 0], wf: [0, 0, 1], el: [1, -.2, .4], er: [-1, -.2, .4] }], [.46, { hips: [4, -10, 0], spine: [8, 0, 0], look: [-6, -4, 0], h: [0, .3, -.1], wp: [-.6, 2.5, 1.0], wd: [.05, 1, .1], el: [.8, -.8, -.2], er: [-.8, -.8, -.2] }], [.62, { hips: [16, -8, 0], spine: [18, 0, 0], look: [-20, -2, 0], h: [0, .44, .1], wp: [-.6, 2.5, 1.12] }], [1.42, { wp: [-.6, 2.5, 1.12] }], [1.54, { hips: [22, -4, 0], spine: [26, 0, 0], look: [-26, 0, 0], h: [0, .5, .36], L: [.3, .7, -4, 0], R: [-.34, -.7, -14, 46], wp: [-.6, 2.6, 1.5], wd: [0, 1, .3] }], [1.86, {}], [2.3, 0]],
      fx: t => { const o = [], inn = ease(seg(t, .26, .5)), th = seg(t, 1.5, 1.72), z = lerp(-5, CARTZ, inn) + th * .5, roll = t > .62 && t < 1.5 ? Math.sin(t * 50) * .05 : 0, gone = 1 - seg(t, 1.98, 2.2); if (t > .24) o.push({ m: '카트', p: [0, roll + 1.2 * Math.sin(th * 52 * D), z + 1.2 * (1 - Math.cos(th * 52 * D))], r: [th * 52, 0, 0], s: gone + .001 }); if (t > .34 && t < .5) o.push({ m: '식판', p: [0, lerp(3.4, 3.1, seg(t, .34, .5)), lerp(1.2, 2, seg(t, .34, .5))], r: [-90, 0, 0], s: 1 });
        if (t > .62 && t < 1.46) for (let i = 0; i < 4; i++) { const k = (t * 5 + i * .25) % 1; o.push({ m: '줄', p: [((i % 2) - .5) * 1.4, .7 + (i * 7 % 4) * .7, z - 1.6 - k * 1.6], r: [90, 0, 0], s: [.6, .5 * (1 - k) + .01, 1] }); }
        if (t > 1.5 && t < 2.1) for (let i = 0; i < 16; i++) { const k = (t - 1.5) / .6, a = i * 2.4; o.push({ m: ['국방울', '건더기', '식판', '밥알'][i % 4], p: [Math.sin(a) * 1.7 * k, Math.max(.12, 2.6 + (2.6 + (i % 3)) * k - 6.4 * k * k), z + .8 + (Math.cos(a) * .8 + 1.4) * 1.5 * k], r: [k * 500 + i * 50, i * 40, k * 300], s: (i % 4 === 2 ? .62 : 1.5) * (1 - k * k * k) + .01 }); }
        return [...o, ...dust(t, .5, 1.6, 6, 1), ...dust(t, .9, .6, 5, .8), ...flash(t, 1.52, [0, 2.2, 4.2], 3.2), ...dust(t, 1.56, 4.6, 12, 2.4), ...burst(t, 1.52, [0, 2.4, 4.2], 12, 2.2, '별', 1.3, .5)]; } },
  } });
Object.assign(PROPS, {
  방패: () => { const m = new Mesh(), W = 1.05, H = .8, t = .07; for (const [x, y, w, h] of [[0, H, W * 2 + t, t], [0, -H, W * 2 + t, t], [W, 0, t, H * 2], [-W, 0, t, H * 2]]) m.box(x, y, 0, w, h, .05, [255, 252, 236]); return m; },
  국방울: () => { const m = new Mesh(); m.loft([[-.12, .05, .05], [-.02, .14, .14], [.18, .01, .01]], { n: 5, pow: 1, mat: 'plain', col: i => i ? [255, 214, 150] : [222, 122, 58] }); return m; },
  밥알: () => rice(new Mesh(), 0, -.1, 0, .6),
});

/* ---- 실험 플라스크: 바닥 함정과 시한 연기. 한 손 ---- */
const thrown = (t, a, b, p, q, h, m = '플라스크') => { if (t < a || t > b) return []; const k = (t - a) / (b - a); return [{ m, p: [lerp(p[0], q[0], k), lerp(p[1], q[1], k) + h * 4 * k * (1 - k), lerp(p[2], q[2], k)], r: [k * 540, 0, 0], s: 1 }]; };
const windF = { hips: [0, -64, 0], spine: [0, -14, 0], look: [0, 12, 0], h: [-.02, .34, -.18], wp: [-1.05, 3.55, .05], wd: [.6, .55, -.55], er: [-1, -.3, .2], wl: [.45, 3.1, 1.2] }, tossF = { hips: [12, -4, 0], spine: [18, 20, 0], look: [-6, -6, 0], h: [.02, .4, .32], R: [-.33, -.62, -16, 44], wp: [-.25, 3.5, 1.4], wd: [0, .5, 1], er: [-.9, -.4, 0], wl: [.5, 2.6, .5] };
const drawF = { hips: [2, -36, 0], spine: [8, 0, 0], look: [4, -8, 0], h: [0, .34, 0], R: [-.36, -.62, -44, 20], wp: [-.72, 2.1, .1], wd: [0, .9, .3], wl: [.4, 3.0, 1.1] };
addWeapon('실험 플라스크', {
  desc: '바닥에 함정 깔기', skills: { 기본: '플라스크 던지기', 기술1: '거품 깔기', 기술2: '연기 폭탄', 필살기: '약품 대폭발' }, model: flask, edge: [-1, .2], pace: 1,
  stance: { hips: [2, -44, 0], spine: [6, -8, -2], h: [0, .3, 0], L: [.3, .56, -6, 0], R: [-.36, -.62, -46, 20], wp: [-.66, 3.1, .82], wd: [-.05, .85, -.55], wf: [0, .5, .85], er: [-.8, -1, .1], wl: [.42, 2.9, 1.15], el: [.7, -1, -.1] },
  guard: { hips: [6, -34, 0], spine: [18, 2, 0], look: [16, -12, 0], h: [-.02, .39, -.1], wl: [.3, 3.2, .85], wp: [-.3, 3.3, .85], wd: [0, 1, -.1], hl: [0, 10, 0] },
  moves: {
    기본: { view: 6, away: [.24, .56], hit: [.42], keys: [[0, 0], [.13, windF], [.24, tossF], [.34, { wp: [-.15, 2.7, 1.3], wd: [.1, -.2, 1] }], [.56, drawF], [.76, 0]], fx: t => [...thrown(t, .24, .46, [-.2, 3.6, 1.7], [0, 1.6, 5.0], .35), ...shards(t, .46, [0, 1.6, 5.0]), ...flash(t, .46, [0, 1.6, 5.0], 1), ...burst(t, .46, [0, 1.6, 5.0], 7, 1, '방울', .2, .3)] },
    기술1: { view: 5.8, away: [.3, .82], hit: [], keys: [[0, 0], [.18, { ...windF, wp: [-1.1, 2.6, .1], wd: [.6, .55, -.5] }], [.3, { ...tossF, h: [.02, .56, .34], spine: [26, 18, 0], look: [-2, -6, 0], wp: [-.3, 2.5, 1.45], wd: [0, .2, 1] }], [.44, { wp: [-.2, 2.3, 1.3] }], [.8, drawF], [1.02, 0]], fx: t => [...thrown(t, .3, .44, [-.2, 2.4, 1.8], [0, .3, 3.2], .1), ...shards(t, .44, [0, .3, 3.2]), ...burst(t, .44, [0, .5, 3.2], 9, 1.5, '방울', .24, .4), ...(t > .44 ? demo(at(OBJ.거품(t - .44, { life: .72 }), 0, 0, 3.2)) : [])] },
    기술2: { view: 7.2, tall: 6, away: [.36, .84], hit: [], keys: [[0, 0], [.12, { hips: [2, -40, 0], h: [0, .32, 0], wp: [-.4, 3.5, 1.0], wd: [.2, 1, 0], wl: [.2, 3.0, 1.0] }], [.17, { wp: [-.4, 3.25, 1.0] }], [.22, { wp: [-.4, 3.55, 1.0] }], [.28, { ...windF, wp: [-1.05, 3.4, .05] }], [.37, tossF], [.48, { wp: [-.15, 2.7, 1.3], wd: [.1, -.2, 1] }], [.82, drawF], [1.04, 0], [1.75, 0]], fx: t => [...thrown(t, .37, .55, [-.2, 3.5, 1.7], [0, .5, 4.6], .7), ...(t > .1 && t < .37 ? range(3, i => { const k = (t * 4 + i * .33) % 1; return { m: '연기', p: [-.4, 3.9 + k * .9, 1.0 + (i - 1) * .15], s: .2 * (1 - k) + .01 }; }) : []), ...dust(t, .55, 4.6, 6, .8), ...(t > .55 ? demo(at(OBJ.연기(t - .55, t > 1.25 ? { r: 2.5, boom: t - 1.25 } : { r: 2.5, fuse: .7 }), 0, 0, 4.6)) : [])] },
    필살기: { view: 8.8, tall: 9, away: [.96, 2.02], hit: [1.24, 1.42, 1.66], keys: [[0, 0], [.2, { hips: [0, -20, 0], spine: [0, 0, 0], look: [-4, -8, 0], h: [0, .24, 0], wp: [-.55, 3.3, 1.05], wd: [.55, .8, 0], wf: [0, 0, 1], wl: [.5, 3.3, 1.05], er: [-1, -.6, 0], el: [1, -.6, 0] }], [.34, { wp: [-.42, 3.7, 1.05], wd: [.95, .1, 0], wl: [.45, 3.0, 1.05] }], [.46, { wp: [-.45, 3.2, 1.05], wd: [.2, 1, 0] }], [.52, { wp: [-.45, 3.5, 1.05] }], [.58, { wp: [-.45, 3.15, 1.05] }], [.64, { wp: [-.45, 3.55, 1.05] }], [.7, { wp: [-.45, 3.2, 1.05] }], [.84, { ...windF, h: [-.02, .5, -.24] }], [.96, { ...tossF, wp: [-.25, 3.8, 1.35] }], [1.12, { hips: [-6, -46, 0], spine: [-4, -8, 0], look: [0, 0, 0], h: [0, .5, -.3], R: [-.42, -.7, -44, 14], wp: [-.4, 3.5, .7], wd: [0, .6, .3], wl: [.35, 3.7, .75], el: [.9, -.5, 0] }], [1.75, {}], [2.02, drawF], [2.3, 0]],
      fx: t => { const o = [], P = [0, .5, 4.6], glow = seg(t, .4, .8); if (t < .84 && t > .08) o.push({ m: '플라스크2', p: [.5, 3.0 + (t > .34 ? .05 : 0), 1.25], r: [0, 0, lerp(0, 60, seg(t, .22, .34)) * (1 - seg(t, .4, .5))], s: .9 * (1 - seg(t, .72, .84)) + .01 }); if (t > .4 && t < .96) for (let i = 0; i < 5; i++) { const k = (t * 3 + i * .2) % 1; o.push({ m: i % 2 ? '별' : '방울', p: [-.3 + Math.sin(i * 2) * .3, 3.7 + k * 1.3, 1.1 + Math.cos(i * 2) * .3], r: [0, -70, k * 200], s: (i % 2 ? .7 : .2) * glow * (1 - k) + .01 }); }
        o.push(...thrown(t, .96, 1.2, [-.2, 3.9, 1.7], P, 1.1, '플라스크2')); const boom = (t0, R, L) => { if (t < t0 || t > t0 + L) return; const k = (t - t0) / L, q = 1 - (1 - k) ** 3; for (let i = 0; i < 10; i++) { const a = i * 2.4, r = R * q * (.35 + (i % 3) * .3); o.push({ m: k < .35 ? '불꽃' : i % 2 ? '연기' : '불꽃', p: [Math.sin(a) * r * .5, .7 + (i % 4) * R * .3 * q + R * .16, P[2] + Math.cos(a) * r], r: [0, i * 70, k * 80], s: R * .42 * (1 - k ** 3) + .01 }); } o.push({ m: '바닥고리', p: [0, .03, P[2]], s: [R * 1.25 * q, 1, R * 1.25 * q] }); };
        boom(1.22, 1.5, .4); boom(1.4, 2.4, .46); boom(1.64, 4.1, .6); if (t > 1.7 && t < 2.25) { const k = seg(t, 1.7, 2.25); for (let i = 0; i < 7; i++) { const a = i * PI2 / 7; o.push({ m: '연기', p: [Math.sin(a) * 1.1 * (1 + k), 5.4 + k * 1.6 + (i % 2) * .4, P[2] + Math.cos(a) * 1.5 * (1 + k)], r: [0, i * 50, 0], s: 1.25 * (1 - k * k) + .01 }); } }
        return [...o, ...shards(t, 1.2, P), ...flash(t, 1.24, P, 2), ...flash(t, 1.42, [0, 2, 4.6], 3), ...flash(t, 1.66, [0, 2.6, 4.6], 6), ...burst(t, 1.66, [0, 2.8, 4.6], 14, 3, '별', 1.6, .55), ...dust(t, 1.68, 4.6, 14, 3.6)]; } },
  } });

/* ---- 농구공: 벽에 튕김. 두 손으로 들고 한 손으로도 씀 ---- */
const hold2 = { wp: [-BX, 2.6, 1.1], wd: UP, wf: [0, 0, 1] };
const pour = range(12, i => ({ t: .92 + i * .06, x: Math.sin(i * 2.3) * .9, z: 1.8 + (i * 5 % 12) * .5 }));
addWeapon('농구공', {
  desc: '벽에 튕겨 뒤에서도 맞힘', skills: { 기본: '드리블 치기', 기술1: '벽 튕기기', 기술2: '덩크', 필살기: '농구공 쏟아지기' }, model: ball, lh: [BX * 2, 0, 0], edge: [-.5, .5], pace: 1.15,
  stance: { hips: [6, -40, 0], spine: [12, -4, 0], look: [-2, -14, 0], h: [0, .42, 0], L: [.34, .58, -6, 0], R: [-.38, -.62, -44, 20], wp: [-.68, 2.4, 1.0], wd: UP, wf: [-.2, 0, 1], el: [.9, -.8, -.3], er: [-1, -.8, -.2], wl: [.5, 2.9, 1.0] },
  guard: { hips: [4, -24, 0], spine: [16, 0, 0], look: [14, -12, 0], h: [0, .46, -.1], wp: [-BX, 3.1, 1.15], wd: UP, wf: [0, 0, 1] },
  moves: {
    기본: { hit: [.24], away: [.12, .42], keys: [[0, 0], [.12, { one: 1, hips: [14, -30, 0], spine: [22, 6, 0], look: [-10, -10, 0], h: [0, .5, .2], wp: [-.5, 2.1, 1.35], wd: [.4, .2, 1], wf: [0, 1, 0], wl: [.55, 2.9, .9] }], [.26, { hips: [12, -14, 0], spine: [18, 12, 0], R: [-.36, -.6, -22, 38], wp: [-.45, 1.9, 1.3] }], [.42, { one: .4, hips: [6, -30, 0], spine: [12, 0, 0], h: [0, .42, .1], wp: [-.65, 2.5, 1.0], wd: UP, wf: [-.1, 0, 1] }], [.6, 0]], fx: t => { if (t < .12 || t >= .42) return []; const k = t - .12, Z = [[0, 0, 2.1, 1.7], [.07, 0, .6, 2.4], [.15, 0, 2.7, 3.3], [.3, 0, 2.55, 1.35]]; let i = 0; while (i < 2 && k > Z[i + 1][0]) i++; const u = seg(k, Z[i][0], Z[i + 1][0]), q = c => lerp(Z[i][c], Z[i + 1][c], u); return [{ m: '농구공', p: [0, q(2), q(3)], r: [t * 1400, 0, 20], s: .95 }, ...dust(t, .19, 2.4, 5, .6), ...flash(t, .26, [0, 2.7, 3.5], .9)]; } },
    기술1: { view: 7.6, away: [.26, .86], hit: [], keys: [[0, 0], [.14, { hips: [-2, -40, 0], spine: [-2, -6, 0], h: [0, .42, -.22], wp: [-BX, 3.0, .75], wd: UP, wf: [0, 0, 1] }], [.26, { hips: [14, -10, 0], spine: [18, 4, 0], look: [-10, -2, 0], h: [0, .46, .4], R: [-.38, -.6, -14, 44], wp: [-BX, 3.05, 1.55] }], [.4, { wp: [-BX, 2.95, 1.5] }], [.66, { hips: [-2, -26, 0], spine: [-4, 0, 0], look: [-14, -10, 0], h: [0, .32, 0], R: [-.38, -.62, -44, 18], wp: [-BX, 3.5, .85] }], [.86, { h: [0, .44, 0], look: [0, -12, 0], wp: [-BX, 3.1, .85] }], [1.1, 0], [1.3, 0]], fx: t => { const o = [...flash(t, .26, [0, 3, 2.5], .8)]; if (t > .26) { const u = t - .26, B = bounce(u); if (u < .92) o.push(...demo(at(OBJ.공(u, { v: B[2] }), 0, B[0], B[1]))); } if (t > .62 && t < .86) o.push({ m: '농구공', p: [0, lerp(8, 3.1, seg(t, .62, .86) ** 2), .85], r: [t * 500, 0, 0], s: .9 }); return o; } },
    기술2: { view: 5.4, tall: 7, hit: [.56], move: [[.16, 0], [.54, 2.3], [1, 2.3]], keys: [[0, 0], [.16, { hips: [12, -30, 0], spine: [16, 0, 0], look: [-14, -8, 0], h: [0, .72, 0], wp: [-BX, 2.1, .85] }], [.38, { y: 1.75, one: .3, hips: [-10, -30, 0], spine: [-14, -6, 0], look: [6, -4, 0], h: [0, .06, 0], L: [.28, .5, -4, 20, .75], R: [-.3, -.5, -20, 66, .5], wp: [-BX, 4.75, .35], wd: [0, .9, -.4], wf: [0, .4, .9], el: [1, 0, .4], er: [-1, 0, .4], wl: [.6, 3.6, .8] }], [.48, { y: 1.7, wp: [-BX, 4.7, .75] }], [.56, { y: 1.1, one: 0, hips: [14, -10, 0], spine: [26, 6, 0], look: [-4, 0, 0], L: [.28, .4, -4, 24, .5], R: [-.3, -.5, -20, 60, .4], wp: [-BX, 3.0, 1.5], wd: [0, .5, 1], wf: [0, -1, .5] }], [.7, { y: 0, h: [0, .76, .12], L: [.36, .56, -4, 0], R: [-.4, -.5, -26, 36], wp: [-BX, 2.0, 1.25], wd: UP, wf: [0, 0, 1] }], [.84, {}], [1.1, 0]], fx: (t, mv) => [...dust(t, .18, -mv, 7, 1), ...flash(t, .56, [0, 3.2, 2.0], 1.9), ...burst(t, .56, [0, 3.0, 2.0], 8, 1.5, '별', 1, .4), ...dust(t, .7, .8, 9, 1.7)] },
    필살기: { view: 8.4, tall: 9.6, away: [.34, 1.96], hit: [...pour.map(p => p.t + .3), 1.88], keys: [[0, 0], [.2, { hips: [8, -34, 0], spine: [12, 0, 0], look: [-8, -8, 0], h: [0, .6, 0], wp: [-BX, 2.2, .9] }], [.34, { hips: [-8, -14, 0], spine: [-10, 0, 0], look: [-24, -4, 0], h: [0, .1, .04], wp: [-BX, 4.5, .7], el: [1, -.2, .4], er: [-1, -.2, .4] }], [.7, { h: [0, .2, 0], wp: [-BX, 4.35, .6] }], [.86, { one: 1, hips: [-4, -40, 0], spine: [-6, -10, 0], wp: [-.8, 4.4, .2], wd: [-.2, 1, 0], wl: [.5, 2.8, .7] }], [1.0, { hips: [10, -6, 0], spine: [16, 16, 0], look: [-8, -6, 0], h: [0, .42, .3], R: [-.36, -.62, -18, 42], wp: [-.3, 3.1, 1.5], wd: [0, .1, 1], wf: [0, 1, 0], wl: [.55, 2.6, .5] }], [1.72, {}], [1.96, { one: .2, hips: [4, -30, 0], spine: [8, 0, 0], h: [0, .4, 0], wp: [-BX, 3.2, .9], wd: UP, wf: [0, 0, 1] }], [2.25, 0]],
      fx: t => { const o = [], out = 1 - seg(t, 1.7, 1.95), z0 = 4.4, y0 = 8.2; if (t > .34 && t < .74) { const k = seg(t, .34, .74); o.push({ m: '농구공', p: [0, lerp(4.6, y0 + .3, k) + Math.sin(k * Math.PI) * 1.6, lerp(.9, z0, k)], r: [t * 700, 0, 0], s: 1 }); } if (t > .24) o.push({ m: '골대', p: [0, y0 - .4 + (1 - ease(seg(t, .24, .4))) * 4, z0], r: [0, 180, 0], s: 1.15 * out + .001 });
        for (const b of pour) { const u = t - b.t; if (u < 0 || u > .85) continue; let y, z; if (u < .3) { const k = u / .3; y = lerp(y0 - 1.4, .62, k * k); z = lerp(z0, b.z, k); } else { const v = u - .3; y = .62 + Math.abs(Math.sin(v * 7.5)) * 2.2 * (1 - v); z = b.z + v * (b.z > z0 ? 3 : -1.5); } o.push({ m: '농구공', p: [b.x, y, z], r: [u * 800, 0, b.x * 60], s: 1 - seg(u, .7, .85) * .98 }, ...dust(t, b.t + .3, 0, 3, .4).map(e => ({ ...e, p: [e.p[0] + b.x, e.p[1], e.p[2] + b.z], s: e.s * .8 }))); }
        if (t > 1.62 && t < 2.12) { const k = seg(t, 1.62, 1.88); o.push({ m: '농구공', p: [0, t < 1.88 ? lerp(9.5, 1.5, k * k) : 1.5 + Math.sin(seg(t, 1.88, 2.12) * Math.PI) * 1.6, z0], r: [t * 500, 0, 0], s: 2.5 * (1 - seg(t, 2.02, 2.12)) + .01 }); }
        return [...o, ...flash(t, .74, [0, y0, z0], 1.6), ...flash(t, 1.88, [0, 1.4, z0], 4.2), ...dust(t, 1.88, z0, 14, 3.4), ...burst(t, 1.88, [0, 1.8, z0], 12, 2.6, '별', 1.4, .5)]; } },
  } });

/* ---- 리코더: 소리로 어질하게. 불 때는 두 손, 휘두를 때는 한 손 ---- */
const PLAY = { one: 0, wp: [-.12, 3.05, 1.22], wd: [.06, .74, -.66], wf: [0, .66, .74], er: [-1, -.6, 0], el: [1, -.6, 0] };
const band = range(15, i => ({ x: ((i * 2) % 5 - 2) * .5, y: 1.7 + (i / 5 | 0) * 1.75 + (i % 2) * .35, z: -.9 - (i % 5) * 1.05 + (i / 5 | 0) * .5 }));
const BEAT = [.66, .82, .98, 1.14, 1.3, 1.62];
addWeapon('리코더', {
  desc: '소리로 어질하게 만듦', skills: { 기본: '휘두르기', 기술1: '삑사리', 기술2: '음표 날리기', 필살기: '전교생 리코더 합주' }, model: recorder, lh: [0, .5, 0], edge: [.4, 1.3], pace: 1.1,
  stance: { one: 1, hips: [2, -46, 0], spine: [6, -8, -2], h: [0, .3, 0], L: [.3, .56, -6, 0], R: [-.36, -.64, -48, 20], wp: [-.62, 2.7, .78], wd: [.02, .9, .5], wf: [0, -.5, .9], er: [-.8, -1, .1], wl: [.42, 2.95, 1.15], el: [.7, -1, -.1] },
  guard: { one: 0, hips: [6, -34, 0], spine: [18, 2, 0], look: [16, -12, 0], h: [-.02, .39, -.1], wp: [-.45, 3.1, .95], wd: [1, .35, 0], wf: [0, 0, 1] },
  moves: {
    기본: { hit: [.17], trail: [[.09, .2]], keys: [[0, 0], [.09, { hips: [0, -60, 0], spine: [2, -14, 0], h: [-.02, .28, -.1], wp: [-.85, 3.4, .1], wd: [-.2, .85, -.6], er: [-1, -.4, .2] }], [.17, { hips: [8, -8, 0], spine: [14, 20, 0], look: [-2, -4, 0], h: [.02, .34, .26], R: [-.33, -.62, -18, 40], wp: [-.22, 3.15, 1.42], wd: [.05, .1, 1], wl: [.42, 3.0, .7] }], [.25, { wp: [-.12, 2.7, 1.3], wd: [.15, -.55, .9] }], [.46, 0]], fx: t => [...flash(t, .17, [-.1, 3.2, 2.7], .9), ...burst(t, .17, [-.1, 3.2, 2.7], 4, .8, '별', .6, .25)] },
    기술1: { view: 4.6, tall: 6.6, hit: [.44], keys: [[0, 0], [.16, { ...PLAY, hips: [-4, -34, 0], spine: [-6, -4, 0], look: [-4, -6, 0], h: [0, .24, -.1] }], [.34, { spine: [-10, -4, 0], h: [0, .2, -.16] }], [.44, { hips: [10, -20, 0], spine: [16, 2, 0], look: [-4, 0, 0], h: [0, .4, .22], wp: [-.12, 2.95, 1.42] }], [.5, { wp: [-.08, 3.0, 1.42] }], [.56, { wp: [-.16, 2.95, 1.42] }], [.62, { wp: [-.08, 3.0, 1.42] }], [.76, { wp: [-.12, 3.0, 1.36] }], [1.05, 0]], fx: t => { const o = []; for (let i = 0; i < 3; i++) { const u = t - .4 - i * .09; if (u > 0 && u < .34) { const k = u / .34, r = .5 + 3.1 * Math.sqrt(k); o.push({ m: '삑결', p: [0, 2.6, .9], r: [i * 9, 0, 0], s: [1.5 * (1 - k) + .05, r, r] }); } } return [...o, ...flash(t, .42, [0, 2.6, 2.0], 1.4), ...burst(t, .44, [0, 2.8, 1.6], 8, 2.6, '별', .8, .4)]; } },
    기술2: { view: 7, hit: [], keys: [[0, 0], [.16, { ...PLAY, hips: [-2, -40, 0], spine: [-2, -6, 0], look: [0, -4, 0], h: [0, .28, -.08] }], [.32, { hips: [8, -28, 0], spine: [10, 0, 0], look: [0, 0, 0], h: [0, .36, .14], wp: [-.12, 3.2, 1.3], wd: [.06, .6, -.8] }], [.46, { wp: [-.12, 3.0, 1.25], wd: [.06, .74, -.66] }], [.58, { wp: [-.12, 3.2, 1.3], wd: [.06, .6, -.8] }], [.74, { wp: [-.12, 3.05, 1.24] }], [1.0, 0], [1.5, 0]], fx: t => [...flash(t, .32, [0, 2.6, 2.3], .8), ...(t > .32 ? demo(at(OBJ.음표(t - .32, { life: 1.1 }), 0, 1.1, 2.4 + (t - .32) * 6.5)) : [])] },
    필살기: { view: 9.4, tall: 7.4, hit: [...BEAT], keys: [[0, 0], [.18, { hips: [-6, -20, 0], spine: [-8, 0, 0], look: [-14, -6, 0], h: [0, .1, 0], wp: [-.5, 4.3, .6], wd: [.1, 1, 0] }], [.4, { ...PLAY, hips: [-2, -34, 0], spine: [-4, -4, 0], look: [-2, -4, 0], h: [0, .26, -.06] }], ...BEAT.flatMap((q, i) => [[q - .06, { h: [0, .22, -.08], spine: [-6, -4, 0], wp: [-.12, 3.12, 1.2] }], [q, i === 5 ? { hips: [12, -14, 0], spine: [18, 4, 0], look: [-6, 0, 0], h: [0, .5, .26], wp: [-.12, 2.9, 1.45] } : { h: [0, .36, .08], spine: [8, 0, 0], wp: [-.12, 2.95, 1.32] }]]), [1.86, {}], [2.2, 0]],
      fx: t => { const o = [], out = 1 - ease(seg(t, 1.86, 2.1)); band.forEach((b, i) => { const g = ease(seg(t, .14 + i * .025, .3 + i * .025)); if (g <= 0) return; const q = BEAT.reduce((s, x) => t >= x - .06 && t < x + .1 ? 1 : s, 0); o.push({ m: '리코더들', p: [b.x, b.y - (1 - g) * 2.5 + (q ? .16 : 0), b.z + (q ? .15 : 0)], r: [-52, 0, 0], s: 1.05 * g * out + .001 }); });
        BEAT.forEach((q, i) => { const u = t - q + .1, last = i === 5, L = last ? .4 : .3; if (u < 0 || u > L) return; const k = u / L, e = 1 - (1 - k) ** 2; for (let j = 0; j < (last ? 3 : 1); j++) { const z = lerp(-2, last ? 5.4 : 4.6, e) - j * .7; o.push({ m: '소리벽', p: [0, 2.7, z - 1.4], s: [1.6, 4.2, 4.4].map(v => v * (last ? 1.15 : .8) * (1 - k ** 4) + .01) }); } o.push({ m: '음표', p: [0, 1.4 + (i * 3 % 5) * .9 + k * .6, 1.6 + e * 6], s: (last ? 1.5 : .95) * (1 - k ** 3) + .01 }); });
        return [...o, ...BEAT.flatMap((q, i) => flash(t, q, [0, 2 + (i * 3 % 5) * .6, 4], i === 5 ? 4 : 1.1)), ...burst(t, 1.62, [0, 2.8, 4.2], 14, 2.8, '별', 1.5, .5), ...dust(t, 1.62, 4, 10, 2.6)]; } },
  } });
/* 꾸미기 화면에서 보여 줄 공 길: [높이, 앞 거리, 방향]. 싸움에서는 sim.js가 계산함 */
function bounce(u) { let y = 3, vy = 3, T = u; const G = 30; while (true) { const h = (vy + Math.sqrt(vy * vy + 2 * G * (y - .62))) / G; if (T < h) { y = y + vy * T - G * T * T / 2; break; } T -= h; y = .62; vy = 11; } const z = 2.4 + u * 11, W = 7.4; return [y, z > W ? W - (z - W) * .85 : z, z > W ? -1 : 1]; }

/* 싸움 화면에 남는 것들을 그리는 틀: stage.draw([{ m, p, r, s }, ...]). 자리는 틀(root) 안 좌표 */
function stage(THREE) { const mk = F.maker(THREE), root = new THREE.Group(), src = {}, pool = {}; return { root, draw(list) { const n = {}; for (const e of list) { const i = n[e.m] = (n[e.m] ?? -1) + 1, p = pool[e.m] ||= []; if (!p[i]) { src[e.m] ||= mk.put(new THREE.Group(), PROPS[e.m]()); p[i] = src[e.m].clone(); root.add(p[i]); } const o = p[i]; o.visible = true; o.position.set(...e.p); o.rotation.set(...(e.r || [0, 0, 0]).map(v => v * D)); Array.isArray(e.s) ? o.scale.set(...e.s) : o.scale.setScalar(e.s ?? 1); } for (const k in pool) for (let i = (n[k] ?? -1) + 1; i < pool[k].length; i++) pool[k][i].visible = false; }, dispose() { mk.dispose(); } }; }
Object.assign(F, { OBJ, stage });
/* ======================== 6. 상점 무기 네 개 더 ========================
   우산(막으며 밀기), 책가방(느리고 센 한 방), 분필(연달아 던지기), 빗자루(타고 돌진) */
const CLOTH = rgb('#2c4a86'), CREAM = [244, 238, 222], WOOD = rgb('#a56a38'), STRAW = rgb('#d9ac4e'), BAG = rgb('#8c4a33'), BAG2 = rgb('#5e2f22');
/* 우산: 접은 것은 손에 쥔 모델. 편 것과 거꾸로 든 것은 효과로 그려서 손 자리에 맞춤(away 동안) */
const umbHook = m => { const P = [[0, -.12, 0], [0, -.52, 0], [0, -.72, .12], [0, -.76, .3], [0, -.62, .46], [0, -.48, .48]]; for (let i = 0; i < 5; i++) bar(m, P[i], P[i + 1], .075, i ? WOOD : mul(WOOD, .85), 'plain', 6); return m; };
function umbFold() { const m = umbHook(new Mesh()), o = { n: 6, pow: 1, mat: 'cloth' }; bar(m, [0, -.12, 0], [0, .6, 0], .045, C.쇠밝은); m.loft([[.5, .1, .1], [.62, .2, .2], [1.15, .17, .17], [1.95, .06, .06]], { ...o, col: (i, k) => k % 2 ? CLOTH : CREAM }); m.loft([[.78, .205, .205], [.9, .2, .2]], { ...o, cap0: false, cap1: false, col: () => [40, 36, 48] }); bar(m, [0, 1.9, 0], [0, 2.3, 0], .04, C.쇠밝은); return m; }
function umbOpen() { const m = umbHook(new Mesh()), n = 8, P = (k, r, y) => [Math.sin((k + .5) * PI2 / n) * r, y, Math.cos((k + .5) * PI2 / n) * r], R = [[.05, 2.12], [.7, 1.98], [1.2, 1.68], [1.5, 1.28]]; bar(m, [0, -.12, 0], [0, 2.32, 0], .045, C.쇠밝은);
  for (let k = 0; k < n; k++) { const c = k % 2 ? CLOTH : CREAM; for (let i = 0; i < 3; i++) m.quad(P(k, R[i][0], R[i][1]), P(k, R[i + 1][0], R[i + 1][1]), P(k + 1, R[i + 1][0], R[i + 1][1]), P(k + 1, R[i][0], R[i][1]), mul(c, [1.05, 1, .9][i]), 'cloth').quad(P(k, R[i][0], R[i][1] - .03), P(k + 1, R[i][0], R[i][1] - .03), P(k + 1, R[i + 1][0], R[i + 1][1] - .03), P(k, R[i + 1][0], R[i + 1][1] - .03), mul(c, .62), 'cloth'); bar(m, [0, 1.35, 0], P(k, 1.1, 1.7), .02, C.쇠); } return m; }
const held = (w, n) => t => { const m = WEAPONS[w].moves[n], k = m.at(Math.min(t, m.len)); return { p: [k.wp[0], k.wp[1] + k.y[0], k.wp[2]], r: [Math.atan2(k.wd[2], k.wd[1]) / D, 0, 0] }; };
const inHand = (n, m, t, s = 1, spin = 0) => { const h = held('우산', n)(t); return [{ m, p: h.p, r: [h.r[0], spin, 0], s }]; };
/* 책가방: 손잡이를 쥐고 몸통이 +y로 늘어짐 */
function bagRaw() {
  const m = new Mesh(); for (const s of [-1, 1]) bar(m, [s * .16, .3, 0], [s * .1, -.02, 0], .05, BAG2); bar(m, [-.12, 0, 0], [.12, 0, 0], .06, BAG2);
  m.loft([[.26, .46, .22], [.42, .6, .3], [1.5, .64, .34], [1.74, .56, .28]], { n: 8, pow: .55, mat: 'cloth', col: i => mul(BAG, [1.05, 1, .82][i]) });
  m.box(0, 1.2, .38, .86, .66, .2, mul(BAG, 1.14), 'cloth'); m.box(0, .92, .46, .9, .1, .12, BAG2); m.box(0, .62, .34, 1.02, .07, .08, CREAM); m.box(.1, 1.0, .5, .1, .16, .04, C.쇠밝은);
  for (const s of [-1, 1]) { bar(m, [s * .34, .4, -.3], [s * .4, .95, -.46], .07, BAG2); bar(m, [s * .4, .95, -.46], [s * .34, 1.55, -.32], .07, BAG2); m.box(s * .62, 1.3, 0, .12, .5, .36, mul(BAG, .8), 'cloth'); }
  bar(m, [-.5, .6, .4], [-.56, .86, .46], .02, C.쇠밝은); m.add(star(5, .16, .07, [255, 214, 64]), p => [p[0] - .56, p[1] + .98, p[2] + .48]); return m;
}
const book = (col, w = .8, h = 1.1, d = .24) => () => { const m = new Mesh(); m.box(0, 0, d / 2, w, h, .04, col).box(0, 0, -d / 2, w, h, .04, mul(col, .85)).box(-w / 2, 0, 0, .05, h, d, mul(col, .7)).box(.02, 0, 0, w - .08, h - .08, d - .03, PAPER).box(0, h * .22, d / 2 + .03, w * .6, h * .2, .02, CREAM); return m; };
/* 분필과 칠판지우개 */
const chalk = () => { const m = new Mesh(); bar(m, [0, -.16, 0], [0, .42, 0], .085, [252, 252, 248], 'plain', 6); bar(m, [0, -.18, 0], [0, .06, 0], .092, CLOTH, 'plain', 6); return m; };
const eraser = () => new Mesh().box(0, .02, .0, .62, .34, .2, [70, 78, 92], 'cloth').box(0, .02, .14, .6, .32, .12, [228, 222, 206], 'cloth').box(0, .02, -.12, .5, .24, .06, WOOD);
function broomRaw() { const m = new Mesh(), r = rng(8); bar(m, [0, -.62, 0], [0, 1.72, 0], .07, WOOD, 'plain', 6); bar(m, [0, -.66, 0], [0, -.52, 0], .09, [198, 60, 48], 'plain', 6);
  m.loft([[1.62, .12, .1], [1.78, .24, .14], [1.98, .3, .15]], { n: 8, pow: .8, mat: 'cloth', col: i => i ? [198, 60, 48] : mul(WOOD, .8) }); m.loft([[1.94, .3, .14], [2.4, .52, .17], [2.86, .76, .15]], { n: 10, pow: .7, mat: 'hair', col: (i, k) => mul(STRAW, (k % 2 ? .82 : 1.04) * (i ? 1.02 : .9)) });
  for (let i = 0; i < 11; i++) { const u = i / 10 * 2 - 1, x = u * .74, l = .16 + r() * .2; m.quad([x - .06, 2.84, .05], [x + .06, 2.84, .05], [x * 1.08 + .03, 2.84 + l, 0], [x * 1.08 - .03, 2.84 + l, 0], mul(STRAW, i % 2 ? .78 : 1.05)); } for (const y of [2.12, 2.3]) m.loft([[y, .37 + (y - 2.12) * .5, .175], [y + .05, .39 + (y - 2.12) * .5, .175]], { n: 10, pow: .7, mat: 'plain', cap0: false, cap1: false, col: () => CREAM }); return m; }
Object.assign(PROPS, {
  우산펼침: umbOpen, 우산거꾸로: () => moved(umbFold(), p => [p[0], 1.5 - p[1], -p[2]]), 가방: () => moved(bagRaw(), p => [p[0], p[1] - 1.0, p[2]]), 빗자루들: () => moved(broomRaw(), p => [p[0], p[1] - 1.2, p[2]]),
  책1: book(GREEN), 책2: book(CLOTH, .9, 1.2, .34), 책3: book([176, 60, 52], .7, .95, .14), 필통: () => new Mesh().box(0, 0, 0, .34, .95, .3, [92, 96, 116], 'cloth').box(0, 0, .16, .06, .85, .03, CREAM),
  분필조각: () => moved(chalk(), p => [p[0] * 1.35, (p[1] - .12) * 1.25, p[2] * 1.35]), 지우개: () => moved(eraser(), p => p.map(v => v * 1.35)),
  /* 분필 가루: 뭉게구름에 네모난 알갱이 */
  가루: () => { const m = new Mesh(); m.loft([[-.8, .4, .4], [-.3, .96, .96], [.35, .9, .9], [.82, .35, .35]], { n: 7, pow: 1, mat: 'cloth', col: i => [[206, 204, 200], [240, 238, 232], [255, 255, 252]][i] }); return m; }, 알갱이: () => new Mesh().box(0, 0, 0, .2, .2, .2, [255, 255, 252]),
  지푸라기: () => { const m = new Mesh(); m.quad([-.03, -.28, 0], [.03, -.28, 0], [.05, .28, .04], [-.01, .28, .04], STRAW); return m; },
  /* 내려찍은 땅의 금: 삐쭉한 줄 다섯 갈래 */
  금: () => { const m = new Mesh(); for (let i = 0; i < 6; i++) { const a = i * PI2 / 6 + .3; let q = [0, .04, 0]; for (let j = 1; j <= 3; j++) { const b = a + (j % 2 ? .22 : -.22), n = [Math.sin(b) * j * .34, .04, Math.cos(b) * j * .34], w = .07 * (1.2 - j * .3), s = [Math.cos(b) * w, 0, -Math.sin(b) * w]; m.quad(add(q, s, 1), add(q, s, -1), add(n, s, -.7), add(n, s, .7), [44, 34, 40]); q = n; } } return m; },
});
const bits = (t, t0, p, n, R, m, s = 1, L = .45, up = 1) => t < t0 || t > t0 + L ? [] : range(n, i => { const k = (t - t0) / L, a = i * 2.4; return { m, p: [p[0] + Math.sin(a) * R * k * .7, Math.max(.1, p[1] + (Math.cos(a * 1.3) * .5 + .7) * R * k * up - k * k * 1.2), p[2] + Math.cos(a) * R * k], r: [i * 50 + k * 300, i * 40, k * 250], s: s * (1 - k * k) + .01 }; });
const puffs = (t, t0, p, n, R, s, L, m = '가루') => t < t0 || t > t0 + L ? [] : range(n, i => { const k = (t - t0) / L, q = 1 - (1 - k) ** 2, a = i * 2.4, r = R * q * (.3 + (i % 3) * .35); return { m, p: [p[0] + Math.sin(a) * r * .6, Math.max(.25, p[1] + (i % 4 - 1.5) * R * .28 * q + k * .5), p[2] + Math.cos(a) * r], r: [0, i * 60, k * 50], s: s * (.5 + q * .7) * (1 - k ** 3) + .01 }; });
const speed = (t, a, b, z, n = 4) => t < a || t > b ? [] : range(n, i => { const k = (t * 5 + i / n) % 1; return { m: '줄', p: [((i % 2) - .5) * 1.1, .8 + (i * 7 % 4) * .75, z - 1.2 - k * 1.8], r: [90, 0, 0], s: [.55, .5 * (1 - k) + .01, 1] }; });
const runLegs = (a, b, w, L) => (ps, t) => { if (t < a || t > b) return; const u = Math.min(seg(t, a, a + .08), 1 - seg(t, b - .08, b)), q = legs((t - a) * w, L); for (const j of q.j) ps[j] = ps[j].map((v, i) => lerp(v, q.ps[j][i], u)); };

/* ---- 우산: 펴면 방패. 한 손 ---- */
const lunge = { hips: [12, -4, 0], spine: [16, 18, 0], look: [-6, -6, 0], h: [.02, .46, .46], R: [-.33, -.62, -14, 46] };
addWeapon('우산', {
  desc: '펴서 막으면서 밀기', skills: { 기본: '찌르기', 기술1: '펴서 밀기', 기술2: '손잡이로 당기기', 필살기: '날아올라 내려찍기' }, model: umbFold, edge: [.8, 2.3], pace: 1,
  stance: { hips: [2, -48, 0], spine: [6, -8, -2], h: [0, .3, 0], L: [.3, .58, -6, 0], R: [-.36, -.64, -48, 20], wp: [-.62, 2.5, .72], wd: [0, .62, .8], wf: [0, .8, -.62], er: [-.9, -.9, 0], wl: [.42, 2.95, 1.15], el: [.7, -1, -.1] },
  guard: { hips: [6, -34, 0], spine: [18, 2, 0], look: [16, -12, 0], h: [-.02, .39, -.1], wp: [-.5, 2.7, .95], wd: [.55, 1, .1], wf: [0, 0, 1] },
  moves: {
    기본: { hit: [.24], keys: [[0, 0], [.13, { hips: [0, -62, 0], spine: [2, -14, 0], h: [-.02, .36, -.2], wp: [-.82, 2.7, .05], wd: [.06, .08, 1], wf: [0, 1, 0], er: [-.8, -.2, -.9] }], [.24, { ...lunge, wp: [-.18, 2.95, 1.62], wd: [0, .02, 1], er: [-.9, -.6, 0], wl: [.5, 2.7, .6] }], [.34, { wp: [-.2, 2.92, 1.55] }], [.64, 0]], fx: t => [...flash(t, .24, [-.1, 3.0, 4.0], 1.1), ...bits(t, .24, [-.1, 3, 3.9], 5, .9, '물방울', .9, .3), ...(t > .16 && t < .32 ? range(2, i => ({ m: '줄', p: [-.2 + i * .3, 2.8 + i * .4, 2.2], r: [90, 0, 0], s: [.5, .6 * (1 - Math.abs(t - .24) * 12) + .01, 1] })) : [])] },
    기술1: { view: 5.6, hit: [.34, .62], away: [.08, .9], move: [[.14, 0], [.66, 2.6], [1.02, 2.6]], legs: runLegs(.16, .62, 3, .75), keys: [[0, 0], [.1, { hips: [8, -16, 0], spine: [16, 4, 0], look: [-4, -6, 0], h: [0, .46, .06], wp: [-.18, 2.55, .95], wd: [0, .12, 1], wf: [0, 1, -.12], wl: [.3, 2.45, 1.2], el: [.8, -.8, 0] }], [.5, { wp: [-.18, 2.5, 1.0] }], [.62, { hips: [14, -4, 0], spine: [20, 8, 0], h: [0, .5, .4], L: [.32, .72, -4, 0], R: [-.34, -.72, -14, 46], wp: [-.14, 2.6, 1.5], wd: [0, .08, 1], wl: [.3, 2.5, 1.65] }], [.76, { wp: [-.14, 2.6, 1.4] }], [1.02, 0]],
      fx: t => { const o = [], s = ease(seg(t, .08, .18)) * (1 - ease(seg(t, .82, .9))); if (t >= .08 && t < .9) o.push(...inHand('기술1', '우산펼침', t, [s * 1.0 + .02, 1, s * 1.0 + .02], t * 160)); if (t > .6 && t < .84) { const k = seg(t, .6, .84); o.push({ m: '소리결', p: [0, 2.7, 2.7 + k * 1.2], s: [1, 1.7 + k * .5, .8] }); } return [...o, ...flash(t, .16, [0, 2.7, 2.9], 1.3), ...flash(t, .34, [0, 2.7, 3.2], .9), ...flash(t, .62, [0, 2.7, 3.7], 1.7), ...bits(t, .16, [0, 2.8, 2.8], 8, 1.3, '물방울', 1, .35), ...bits(t, .62, [0, 2.7, 3.4], 8, 1.5, '물방울', 1.1, .35), ...dust(t, .62, .6, 6, 1)]; } },
    기술2: { view: 5.6, hit: [.45], away: [.1, .76], keys: [[0, 0], [.1, { hips: [0, -50, 0], wp: [-.7, 2.9, .4], wd: [0, .5, .85], wf: [0, .85, -.5] }], [.24, { hips: [0, -66, 0], spine: [2, -16, 0], h: [-.02, .38, -.22], wp: [-.85, 3.0, -.1], wd: [0, .25, 1], wf: [0, 1, -.25], er: [-.9, -.2, -.6] }], [.44, { ...lunge, wp: [-.15, 3.05, 1.72], wd: [0, .0, 1], wf: [0, 1, 0], er: [-.9, -.6, 0], wl: [.5, 2.7, .6] }], [.52, { wp: [-.15, 2.95, 1.66], wd: [0, -.1, 1] }], [.68, { hips: [-6, -60, 0], spine: [-8, -14, 0], look: [4, 4, 0], h: [-.02, .44, -.34], R: [-.4, -.74, -46, 8], wp: [-.8, 2.6, .1], wd: [0, .05, 1], er: [-.9, -.2, -.6] }], [.76, {}], [.96, 0]],
      fx: t => [...(t >= .1 && t < .76 ? inHand('기술2', '우산거꾸로', t) : []), ...flash(t, .45, [-.1, 3, 3.9], 1.1), ...(t > .5 && t < .78 ? range(3, i => { const k = ((t - .5) * 4 + i * .33) % 1; return { m: '줄', p: [(i - 1) * .35, 2.5 + i * .35, lerp(3.8, 1.8, k)], r: [90, 0, 0], s: [.5, .45 * (1 - k) + .01, 1] }; }) : []), ...dust(t, .66, 1.4, 6, .9)] },
    필살기: { view: 6.8, tall: 9.4, hit: [.78, 1.56], away: [.2, 1.36], move: [[.8, 0], [1.5, 1.6], [2.3, 1.6]], trail: [[1.42, 1.6]], keys: [[0, 0], [.2, { hips: [-4, -20, 0], spine: [-6, 0, 0], look: [-14, -6, 0], h: [0, .14, 0], wp: [-.36, 3.7, .7], wd: [0, 1, .12], wf: [0, -.1, 1], er: [-1, -.3, .2], wl: [.2, 3.55, .8], el: [1, -.3, .3] }], [.5, { wp: [-.36, 3.8, .7] }], [.68, { hips: [10, -20, 0], spine: [18, 0, 0], look: [-20, -6, 0], h: [0, .74, 0], wp: [-.36, 2.9, .8] }], [.82, { y: .8, hips: [-6, -14, 0], spine: [-6, 0, 0], look: [-8, 0, 0], h: [0, .06, 0], L: [.26, .3, -4, 30, .2], R: [-.28, -.3, -14, 50, .1], wp: [-.32, 4.1, .5], wd: [0, 1, .04] }], [1.06, { y: 2.9, L: [.26, .5, -4, 20, .6], R: [-.28, -.3, -14, 50, .4] }], [1.3, { y: 3.2, hips: [4, -14, 0], look: [16, 0, 0], wp: [-.32, 4.1, .55] }], [1.4, { y: 3.1, hips: [10, -10, 0], spine: [14, 0, 0], look: [10, 0, 0], h: [0, .2, 0], wp: [-.25, 3.9, .7], wd: [0, .1, 1], wf: [0, 1, 0], wl: [.1, 3.8, .75], er: [-1, -.2, .3], el: [1, -.2, .3] }], [1.56, { y: 0, hips: [16, -8, 0], spine: [28, 0, 0], look: [-10, 0, 0], h: [0, .86, .1], L: [.42, .6, 4, 0], R: [-.46, -.5, -16, 40], wp: [-.2, 2.35, 1.35], wd: [0, -.95, .3], wf: [0, .3, .95], wl: [.12, 2.5, 1.35] }], [1.96, {}], [2.36, 0]],
      fx: (t, mv) => { const o = []; if (t >= .2 && t < 1.36) { const s = ease(seg(t, .2, .32)) * (1 - ease(seg(t, 1.28, 1.36))) * (t > .7 ? 1.12 : 1); o.push(...inHand('필살기', '우산펼침', t, [s + .02, 1, s + .02], t < .7 ? t * 60 : t * 900)); }
        if (t > .74 && t < 1.34) for (let i = 0; i < 12; i++) { const a = i * PI2 / 12 + t * 9, k = (t * 2.4 + i * .19) % 1, y = held('우산', '필살기')(t).p[1]; o.push({ m: '물방울', p: [Math.sin(a) * (1.5 + k * 1.6), y + 1.2 - k * k * 2.4, .5 + Math.cos(a) * (1.5 + k * 1.6)], s: 1.3 * (1 - k) + .01 }); }
        if (t > 1.54 && t < 1.98) { const k = seg(t, 1.54, 1.98), q = 1 - (1 - k) ** 2; o.push({ m: '바닥고리', p: [0, .03, 1.9], s: [.8 + q * 3, 1, .8 + q * 3] }, { m: '금', p: [0, 0, 1.9], s: [2.6 * Math.min(1, k * 6), 1, 2.6 * Math.min(1, k * 6)].map(v => v * (1 - k ** 4) + .01) }); }
        return [...o, ...flash(t, .78, [0, 3.2, 1.8], 2), ...dust(t, .78, .2, 9, 1.6), ...flash(t, 1.56, [0, .9, 1.9], 3.6), ...bits(t, 1.56, [0, .4, 1.9], 16, 3, '물방울', 1.7, .5, 1.6), ...burst(t, 1.56, [0, 1, 1.9], 10, 2.4, '별', 1.3, .5), ...dust(t, 1.57, 1.9, 12, 2.6)]; } },
  } });

/* ---- 책가방: 느리지만 한 방. 손잡이를 쥐고 휘두름 ---- */
const lib = range(15, i => ({ t: .8 + i * .055, x: Math.sin(i * 2.3) * 1.0, z: 1.8 + (i * 5 % 15) * .36, m: ['책1', '책2', '책3', '필통', '책1'][i % 5] }));
const hang = { wp: [-.78, 2.15, .42], wd: [-.12, -1, .12], wf: [-.3, .1, 1] };
addWeapon('책가방', {
  desc: '느리지만 한 방이 셈', skills: { 기본: '크게 휘두르기', 기술1: '가방 던지기', 기술2: '내려찍기', 필살기: '책 쏟아붓기' }, model: bagRaw, lh: [.2, -.02, 0], edge: [.5, 1.75], pace: .8,
  stance: { one: 1, hips: [2, -46, 0], spine: [6, -6, -2], h: [0, .32, 0], L: [.34, .58, -6, 0], R: [-.42, -.64, -46, 16], ...hang, er: [-1, -.5, -.3], wl: [.42, 2.95, 1.15], el: [.7, -1, -.1] },
  guard: { one: 0, hips: [4, -24, 0], spine: [16, 0, 0], look: [14, -12, 0], h: [0, .46, -.1], wp: [-.12, 3.75, .95], wd: [0, -1, .08], wf: [0, .08, 1], er: [-1, -.2, .2], el: [1, -.2, .2] },
  moves: {
    기본: { hit: [.34], trail: [[.2, .42]], keys: [[0, 0], [.16, { hips: [0, -72, 0], spine: [0, -20, 0], look: [0, 16, 0], h: [-.04, .4, -.24], wp: [-1.12, 2.7, -.35], wd: [-.75, -.1, -.75], wf: [-.6, 0, .6], er: [-1, -.3, -.4] }], [.24, { wp: [-1.15, 3.0, .2], wd: [-.95, .05, -.2] }], [.34, { hips: [12, 4, 0], spine: [16, 24, 0], look: [-4, -10, 0], h: [.02, .44, .42], R: [-.36, -.62, -10, 46], wp: [-.3, 3.05, 1.5], wd: [-.05, .02, 1], wf: [1, 0, 0], er: [-1, -.4, 0], wl: [.6, 2.7, .3] }], [.46, { hips: [12, 20, 0], spine: [14, 30, 0], look: [-4, -30, 0], wp: [.35, 2.75, 1.3], wd: [.85, -.25, .55], wf: [.5, 0, -.8] }], [.76, 0]], fx: t => [...flash(t, .34, [-.1, 3.0, 3.0], 1.8), ...burst(t, .34, [-.1, 3, 3], 6, 1.2, '별', .9, .35), ...bits(t, .36, [0, 2.9, 2.8], 3, 1.2, '종이', .8, .5)] },
    기술1: { view: 8, hit: [.68], away: [.42, 1.02], keys: [[0, 0], [.14, { hips: [0, -66, 0], spine: [2, -16, 0], h: [-.02, .36, -.16], wp: [-1.05, 2.5, -.2], wd: [-.5, -.5, -.8], wf: [-.6, 0, .6], er: [-1, -.3, -.3] }], [.27, { hips: [-4, -76, 0], spine: [-6, -22, 0], look: [0, 20, 0], wp: [-1.05, 3.5, -.2], wd: [-.4, .8, -.6] }], [.42, { hips: [14, 6, 0], spine: [22, 24, 0], look: [-8, -10, 0], h: [0, .46, .42], R: [-.36, -.62, -10, 48], wp: [-.2, 3.2, 1.5], wd: [0, .2, 1], wf: [1, 0, 0], er: [-1, -.4, 0], wl: [.6, 2.7, .3] }], [.56, { wp: [-.1, 2.6, 1.35], wd: [0, -.5, .9] }], [.88, { hips: [-2, -40, 0], spine: [-4, -4, 0], look: [-14, 0, 0], h: [0, .3, 0], R: [-.42, -.64, -46, 16], wp: [-.7, 3.9, .7], wd: [-.1, 1, .1], wf: [0, 0, 1], wl: [.42, 2.95, 1.0] }], [1.02, { h: [0, .42, 0], wp: [-.7, 3.6, .7] }], [1.26, 0]],
      fx: t => { const o = []; if (t >= .42 && t < .96) { const u = seg(t, .42, .92), y = lerp(3, 1.2, u) + Math.sin(u * Math.PI) * .5; o.push({ m: '가방', p: [0, y, lerp(2, 8, u)], r: [90 + u * 620, 0, 0], s: 1.15 * (1 - seg(t, .92, .96) * .9) }, ...range(3, i => ({ m: '줄', p: [(i - 1) * .4, y + (i - 1) * .35, lerp(2, 8, u) - 1.5 - i * .2], r: [90, 0, 0], s: [.6, .5, 1] }))); } if (t >= .8 && t < 1.02) { const u = seg(t, .8, 1.02); o.push({ m: '가방', p: [-.7, lerp(9, 4.5, u * u), .8], r: [0, 0, (1 - u) * 300], s: 1 }); } return [...o, ...dust(t, .92, 8, 7, 1.1), ...bits(t, .7, [0, 2, 5.6], 5, 1.6, '종이', .9, .5)]; } },
    기술2: { view: 5.2, tall: 6.8, hit: [.52], trail: [[.38, .56]], keys: [[0, 0], [.15, { one: 0, hips: [8, -30, 0], spine: [14, 0, 0], h: [0, .66, 0], wp: [-.3, 2.3, .8], wd: [0, -.8, .5], wf: [0, .5, .8], er: [-1, -.4, 0], el: [1, -.4, 0] }], [.34, { y: .95, hips: [-8, -12, 0], spine: [-14, 0, 0], look: [8, -4, 0], h: [0, .1, 0], L: [.3, .3, -4, 26, .35], R: [-.32, -.4, -14, 48, .35], wp: [-.2, 4.35, .35], wd: [0, .8, -.6], wf: [0, .6, .8], er: [-1, -.1, .4], el: [1, -.1, .4] }], [.52, { y: 0, hips: [18, -6, 0], spine: [32, 0, 0], look: [-18, 0, 0], h: [0, .8, .16], L: [.4, .62, 4, 0], R: [-.44, -.5, -16, 40], wp: [-.2, 2.15, 1.45], wd: [0, -.72, .7], wf: [0, .7, .72] }], [.72, {}], [1.02, 0]],
      fx: t => { const o = []; if (t > .5 && t < .86) { const k = seg(t, .5, .86), q = 1 - (1 - k) ** 2; o.push({ m: '바닥고리', p: [0, .03, 1.8], s: [.6 + q * 3, 1, .6 + q * 3] }, { m: '금', p: [0, 0, 2.4], s: [2.2 * (1 - k ** 4) + .01, 1, 2.2 * (1 - k ** 4) + .01] }); } return [...o, ...flash(t, .52, [0, .9, 2.5], 2.3), ...dust(t, .52, 2.2, 12, 2.4), ...burst(t, .52, [0, .9, 2.5], 7, 1.6, '별', 1, .4)]; } },
    필살기: { view: 8, tall: 9.8, hit: [1.0, 1.14, 1.28, 1.42, 1.56, 1.82], away: [.48, 2.0], keys: [[0, 0], [.2, { one: 0, hips: [8, -30, 0], spine: [14, 0, 0], look: [-6, -6, 0], h: [0, .6, 0], wp: [-.25, 2.4, .85], wd: [0, -.9, .3], wf: [0, .3, .9], er: [-1, -.4, 0], el: [1, -.4, 0] }], [.44, { hips: [-8, -14, 0], spine: [-12, 0, 0], look: [-26, -4, 0], h: [0, .08, .04], wp: [-.2, 4.5, .7], wd: [0, 1, .2], wf: [0, -.2, 1], er: [-1, -.1, .4], el: [1, -.1, .4] }], [.8, { h: [0, .2, 0], wp: [-.2, 4.35, .6] }], [.96, { hips: [6, -10, 0], spine: [10, 4, 0], look: [-14, 0, 0], h: [0, .36, .2], wp: [-.2, 3.6, 1.3], wd: [0, .3, 1] }], [1.62, { hips: [-4, -10, 0], spine: [-6, 0, 0], look: [-20, 0, 0], h: [0, .16, 0], wp: [-.2, 4.4, .7], wd: [0, 1, 0] }], [1.8, { hips: [14, -8, 0], spine: [24, 0, 0], look: [-14, 0, 0], h: [0, .56, .3], wp: [-.2, 2.6, 1.4], wd: [0, 0, 1] }], [2.0, {}], [2.36, 0]],
      fx: t => { const o = [], Z = 4.2; if (t >= .48 && t < 1.66) { const k = seg(t, .48, .78), sh = t > .8 ? Math.sin(t * 60) * .12 : 0; o.push({ m: '가방', p: [sh, lerp(5.6, 8.6, ease(k)), lerp(.9, Z, k)], r: [lerp(0, 0, k), t * 60, 180 * 0], s: 1 + k * .7 }); }
        for (const b of lib) { const u = t - b.t; if (u < 0 || u > .85) continue; if (u < .26) { const k = u / .26; o.push({ m: b.m, p: [b.x * k, lerp(7.4, .3, k * k), lerp(Z, b.z, k)], r: [u * 900 + b.z * 90, b.x * 80, u * 300], s: 1.05 }); } else { const v = u - .26; o.push({ m: b.m, p: [b.x, .16 + Math.sin(Math.min(1, v / .22) * Math.PI) * .5, b.z + v], r: [80 + Math.min(1, v / .22) * 190, b.x * 80, 0], s: 1.05 * (1 - seg(u, .7, .85)) + .01 }, ...dust(t, b.t + .26, 0, 3, .4).map(e => ({ ...e, p: [e.p[0] + b.x, e.p[1], e.p[2] + b.z], s: e.s * .8 }))); } }
        if (t > 1.6 && t < 2.2) { const k = seg(t, 1.6, 1.82); o.push({ m: '가방', p: [0, t < 1.82 ? lerp(10.5, 1.9, k * k) : 1.9, Z], r: [0, 25, (1 - k) * 40], s: 2.5 * (1 - seg(t, 2.05, 2.2)) + .01 }); } if (t > 1.8 && t < 2.2) { const k = seg(t, 1.8, 2.2), q = 1 - (1 - k) ** 2; o.push({ m: '바닥고리', p: [0, .03, Z], s: [1 + q * 3.6, 1, 1 + q * 3.6] }, { m: '금', p: [0, 0, Z], s: [3.4 * (1 - k ** 4) + .01, 1, 3.4 * (1 - k ** 4) + .01] }); }
        return [...o, ...flash(t, .8, [0, 7.4, Z], 1.8), ...flash(t, 1.82, [0, 1.4, Z], 4.4), ...dust(t, 1.82, Z, 14, 3.4), ...burst(t, 1.82, [0, 1.8, Z], 12, 2.8, '별', 1.4, .5), ...bits(t, 1.82, [0, 1.4, Z], 9, 3, '종이', 1.1, .5, 1.5)]; } },
  } });

/* ---- 분필: 튕겨 던지기. 왼손에는 칠판지우개 ---- */
const FL = [.2, .31, .42, .53, .64], FLY = [3.6, 2.4, 3.2, 2, 2.8];
const dart = (t, t0, y0, y1, z1, L) => { const u = t - t0; if (u < 0 || u > L + .22) return []; if (u > L) return [...bits(t, t0 + L, [0, y1, z1], 4, .5, '알갱이', .5, .2)]; const k = u / L, y = lerp(y0, y1, k), z = lerp(1.7, z1, k); return [{ m: '분필조각', p: [0, y, z], r: [90 + u * 1500, 0, 0], s: 1 }, { m: '줄', p: [0, y, z - .75], r: [90 + Math.atan2(y0 - y1, z1 - 1.7) / D, 0, 0], s: [.5, .42, 1] }, ...range(2, i => ({ m: '알갱이', p: [0, y + Math.sin(u * 40 + i * 2) * .12, z - .7 - i * .5], r: [u * 600, 0, 0], s: .5 - i * .15 }))]; };
const cockR = { wp: [-.62, 3.6, .5], wd: [-.1, .7, -.6], er: [-1, -.4, .2] }, flick = { hips: [6, -18, 0], spine: [12, 14, 0], look: [-2, -6, 0], h: [.02, .34, .2], R: [-.34, -.62, -24, 36], wp: [-.18, 3.45, 1.6], wd: [0, .1, 1], er: [-.9, -.5, 0] };
const air5 = range(5, i => ({ t: [.86, 1.02, 1.18, 1.34, 1.5][i], y: [3.4, 2.2, 4.4, 2.8, 5.2][i], z: [2.6, 4, 5.2, 6.6, 4.4][i] }));
addWeapon('분필', {
  desc: '멀리서 연달아 던지기', skills: { 기본: '분필 튕기기', 기술1: '분필 연발', 기술2: '지우개 털기', 필살기: '분필 가루 폭발' }, model: chalk, left: eraser, edge: [0, .4], pace: 1.15,
  stance: { hips: [2, -46, 0], spine: [7, -8, -2], h: [0, .3, 0], L: [.3, .56, -6, 0], R: [-.36, -.62, -46, 20], wp: [-.46, 3.1, .92], wd: [.1, .75, .6], wf: [0, -.6, .75], er: [-.8, -1, .1], vp: [.42, 2.9, 1.25], vd: [0, 1, .1], vf: [0, -.1, 1], el: [.7, -1, -.1] },
  guard: { hips: [6, -34, 0], spine: [18, 2, 0], look: [16, -12, 0], h: [-.02, .39, -.1], wp: [-.32, 3.3, .9], vp: [.2, 3.2, 1.05], vd: [0, 1, 0], vf: [0, 0, 1] },
  moves: {
    기본: { view: 6, hit: [.34], keys: [[0, 0], [.08, { hips: [0, -56, 0], spine: [3, -12, 0], h: [-.02, .32, -.1], ...cockR }], [.16, { ...flick }], [.24, { wp: [-.12, 3.1, 1.52], wd: [.05, -.4, 1] }], [.46, 0]], fx: t => [...dart(t, .16, 3.5, 3.1, 7.2, .26), ...flash(t, .16, [-.1, 3.5, 1.9], .5)] },
    기술1: { view: 6.6, hit: FL.map(q => q + .16), keys: [[0, 0], [.12, { hips: [0, -58, 0], spine: [3, -12, 0], h: [-.02, .38, -.12], ...cockR }], ...FL.flatMap((q, i) => [[q, { ...flick, h: [.02, .42, .22], wp: [-.18, 3.5 - (i % 2) * .25, 1.6], wd: [0, .2 - (i % 2) * .4, 1] }], ...(i < 4 ? [[q + .055, { hips: [4, -34, 0], spine: [9, 2, 0], wp: [-.45, 3.55, .95], wd: [0, .7, .2] }]] : [])]), [.74, { wp: [-.12, 3.0, 1.5], wd: [.05, -.4, 1] }], [1.06, 0]], fx: t => FL.flatMap((q, i) => dart(t, q, 3.5, FLY[i], 7.8, .28)) },
    기술2: { view: 4.8, hit: [.32], keys: [[0, 0], [.16, { hips: [-2, -36, 0], spine: [-4, 0, 0], h: [0, .3, -.12], wp: [-1.1, 3.2, .9], wd: [0, 1, .1], wf: [1, 0, 0], er: [-1, -.4, -.3], vp: [1.0, 3.2, .95], vd: [0, 1, .1], vf: [-1, 0, 0], el: [1, -.4, -.3] }], [.28, { hips: [10, -16, 0], spine: [16, 2, 0], look: [-2, -4, 0], h: [0, .44, .3], R: [-.36, -.62, -20, 40], wp: [-.16, 3.05, 1.6], vp: [.16, 3.05, 1.6] }], [.36, { wp: [-.42, 3.1, 1.5], vp: [.42, 3.1, 1.5] }], [.43, { wp: [-.16, 3.05, 1.6], vp: [.16, 3.05, 1.6] }], [.56, {}], [.84, 0]], fx: t => [...puffs(t, .28, [0, 2.9, 2.1], 8, 1.7, .72, .4), ...puffs(t, .43, [0, 3.0, 2.3], 6, 1.5, .55, .34), ...bits(t, .28, [0, 3, 2], 10, 2.4, '알갱이', .8, .45), ...flash(t, .29, [0, 3.0, 2.0], 1.5)] },
    필살기: { view: 8.4, tall: 8.4, hit: [.9, 1.06, 1.22, 1.38, 1.7], keys: [[0, 0], [.2, { hips: [6, -36, 0], spine: [12, 0, 0], h: [0, .56, 0], wp: [-.5, 2.5, .9], vp: [.4, 2.4, 1.0], vd: [0, .4, 1], vf: [0, 1, -.4] }], [.36, { hips: [-6, -16, 0], spine: [-10, 0, 0], look: [-22, -4, 0], h: [0, .1, 0], vp: [.4, 4.4, .9], vd: [0, 1, .1], vf: [0, 0, 1], el: [1, -.2, .4], wp: [-.6, 3.0, .9] }], [.7, { h: [0, .22, 0], ...cockR, wp: [-.75, 3.9, .3], vp: [.45, 3.2, 1.2], el: [.7, -1, -.1] }], ...air5.flatMap((q, i) => [[q.t - .03, { ...flick, h: [.02, .4, .22], wp: [-.18, 3.3 + (q.y - 3) * .22, 1.58], wd: [0, (q.y - 3) * .3, 1] }], [q.t + .06, { hips: [4, -34, 0], spine: [9, 2, 0], wp: [-.5, 3.6, .8], wd: [0, .7, .1] }]]), [1.7, { hips: [-6, -40, 0], spine: [-6, -8, 0], look: [0, 0, 0], h: [0, .5, -.24], R: [-.42, -.7, -44, 14], wp: [-.4, 3.5, .8], wd: [0, .8, .4], vp: [.3, 3.6, .85] }], [2.0, {}], [2.3, 0]],
      fx: t => { const o = []; air5.forEach((q, i) => { const a = .3 + i * .05, k = ease(seg(t, a, a + .3)); if (t > a && t < q.t) o.push({ m: '지우개', p: [Math.sin(k * 3) * .3, lerp(4.4, q.y, k) + Math.sin(k * Math.PI) * 1.6 + Math.sin(t * 9 + i) * .08, lerp(1.0, q.z, k)], r: [t * 260 + i * 70, 0, t * 120], s: 1 }); const u = seg(t, q.t - .1, q.t); if (u > 0 && u < 1) o.push({ m: '분필조각', p: [0, lerp(3.5, q.y, u), lerp(1.7, q.z, u)], r: [90 + t * 1500, 0, 0], s: 1 }); o.push(...puffs(t, q.t, [0, q.y, q.z], 6, 1.4, .8, .55), ...flash(t, q.t, [0, q.y, q.z], 1.3), ...bits(t, q.t, [0, q.y, q.z], 5, 1.8, '알갱이', .8, .4)); });
        if (t > 1.56 && t < 1.7) { const k = seg(t, 1.56, 1.7); o.push({ m: '바닥고리', p: [0, .03, 4.6], s: [lerp(4.2, .6, k), 1, lerp(4.2, .6, k)] }); } if (t > 1.68 && t < 2.05) { const q = 1 - (1 - seg(t, 1.68, 2.05)) ** 2; o.push({ m: '바닥고리', p: [0, .03, 4.6], s: [1 + q * 3.8, 1, 1 + q * 3.8] }); }
        return [...o, ...puffs(t, 1.68, [0, 2.6, 4.6], 13, 3.8, 1.45, .55), ...bits(t, 1.68, [0, 2.4, 4.6], 18, 4.4, '알갱이', 1.4, .55, 1.3), ...flash(t, 1.69, [0, 2.6, 4.6], 5.4), ...dust(t, 1.7, 4.6, 12, 3.4)]; } },
  } });

/* ---- 빗자루: 타고 돌진. 두 손. 대걸레와 달리 솔이 부채꼴이고, 평소에는 솔을 아래로 두고 쓺 ---- */
const RIDE = { hips: [26, -8, 0], spine: [30, 0, 0], look: [-46, -2, 0], h: [0, .5, 0], L: [.24, -.1, 0, 30, .55], R: [-.26, -.5, -8, 50, .5], wp: [-.1, 1.62, 1.62], wd: [.03, -.02, -1], wf: [0, 1, .03], lh: .46, er: [-1, .1, 0], el: [1, .1, 0] };
const fleet = range(11, i => ({ t: .62 + i * .075, x: ((i * 2) % 5 - 2) * .5, y: 1.0 + (i * 3 % 5) * .85 }));
addWeapon('빗자루', {
  desc: '빠름, 타고 돌진', skills: { 기본: '빠르게 쓸기', 기술1: '타고 돌진', 기술2: '쓸어 올리기', 필살기: '빗자루 떼 돌진' }, model: () => moved(broomRaw(), p => [p[0], p[1] + .18, p[2]]), lh: [0, .8, 0], slide: .4, shaft: [-.44, 1.7], edge: [2.05, 3.15], pace: 1.2,
  stance: { hips: [6, -38, 0], spine: [14, 2, 0], look: [-4, -14, 0], h: [0, .42, 0], L: [.32, .6, -6, 0], R: [-.38, -.66, -44, 20], wp: [-.46, 2.86, .9], wd: [.14, -.82, .54], wf: [0, .6, .84], lh: .8, el: [.8, -.6, -.1], er: [-.9, -.5, -.3] },
  guard: { hips: [2, -40, 0], spine: [12, -4, 0], look: [12, -13, 0], h: [-.02, .42, -.12], wp: [-.42, 2.4, .84], wd: [.24, 1, .12], wf: [0, 0, 1], el: [.6, -.7, 0], er: [-.8, -.8, 0] },
  moves: {
    기본: { hit: [.15, .3], trail: [[.08, .18], [.23, .34]], keys: [[0, 0], [.07, { hips: [8, -56, 0], h: [0, .46, .02], wp: [-.62, 2.74, .92], wd: [-.36, -.74, .6] }], [.16, { hips: [12, -14, 0], spine: [18, 10, 0], h: [0, .5, .28], R: [-.36, -.64, -24, 38], wp: [-.48, 2.66, 1.3], wd: [.42, -.62, .8] }], [.22, { wd: [.62, -.58, .78] }], [.31, { hips: [12, -34, 0], spine: [18, -4, 0], wp: [-.52, 2.64, 1.24], wd: [-.2, -.48, 1] }], [.36, { wd: [-.26, -.6, .86] }], [.56, 0]], fx: t => [...dust(t, .13, 2.7, 5, .8), ...bits(t, .15, [.2, .5, 2.9], 5, 1.1, '지푸라기', 1, .3), ...dust(t, .28, 2.9, 5, .8), ...flash(t, .31, [0, 1.3, 3.1], 1), ...bits(t, .3, [-.2, .5, 3], 5, 1.1, '지푸라기', 1, .3)] },
    기술1: { view: 6.8, hit: [.5], move: [[.24, 0], [.74, 5.4], [1.05, 5.7]], keys: [[0, 0], [.08, { hips: [8, -34, 0], spine: [16, 0, 0], h: [0, .5, -.05], wp: [-.55, 2.75, 1.1], wd: [-.95, -.62, -.05], wf: [0, .8, -.4], lh: .7 }], [.16, { hips: [10, -30, 0], spine: [18, 0, 0], h: [0, .6, -.1], y: .12, wp: [-.3, 2.35, 1.3], wd: [.05, -.62, -.78], wf: [0, .6, -.75], lh: .6 }], [.28, { y: .45, ...RIDE }], [.5, { y: .75 }], [.7, { y: .45 }], [.77, { y: .24, hips: [14, -24, 0], spine: [18, 0, 0], look: [-20, -6, 0], wp: [-.5, 2.5, 1.2], wd: [-.95, -.36, -.1], wf: [0, .8, -.4], lh: .6 }], [.86, { y: 0, hips: [6, -34, 0], spine: [10, 0, 0], look: [-6, -10, 0], h: [0, .6, -.1], L: [.34, .7, -4, 0], R: [-.4, -.6, -30, 24], wp: [-.5, 2.95, .85], wd: [.14, -.86, .5], wf: [0, .5, .86], lh: .8, er: [-.9, -.5, -.4], el: [.8, -.6, -.1] }], [1.06, 0]],
      fx: (t, mv) => [...speed(t, .26, .78, 0, 5), ...dust(t, .24, -mv, 8, 1.2), ...dust(t, .44, 2 - mv, 6, 1), ...bits(t, .3, [0, 2, -2.2], 6, 1.2, '지푸라기', 1.1, .4), ...bits(t, .5, [0, 2, -2.2], 6, 1.2, '지푸라기', 1.1, .4), ...(t > .3 && t < .78 ? [{ m: '소리결', p: [0, 2.6, 1.2], s: [1.4, 1.3, 1] }] : []), ...dust(t, .82, .6, 7, 1.2)] },
    기술2: { view: 4.8, tall: 6.8, hit: [.34], trail: [[.24, .42]], keys: [[0, 0], [.18, { hips: [16, -50, 0], spine: [24, -8, 0], look: [-12, -8, 0], h: [0, .74, .04], wp: [-.66, 2.45, .98], wd: [.1, -.7, .62] }], [.34, { hips: [2, -10, 0], spine: [6, 6, 0], look: [-14, -4, 0], h: [0, .34, .3], R: [-.36, -.64, -20, 42], wp: [-.5, 2.5, 1.1], wd: [.05, .22, 1], wf: [0, 1, -.25] }], [.44, { hips: [-8, -8, 0], spine: [-8, 6, 0], h: [0, .2, .2], wp: [-.42, 2.85, .82], wd: [.06, .95, .42], wf: [0, .5, -.95] }], [.58, {}], [.88, 0]],
      fx: t => { const o = []; if (t > .28 && t < .72) { const k = seg(t, .28, .72); for (let i = 0; i < 3; i++) o.push({ m: '회오리', p: [0, .8 + i * 1.3 + k * 1.6, 2.7], r: [0, t * 900 + i * 90, 0], s: (.75 + i * .22) * Math.sin(Math.min(1, k * 1.25) * Math.PI) + .01 }); } return [...o, ...flash(t, .34, [0, 1.8, 3.0], 1.5), ...dust(t, .3, 2.6, 9, 1.5), ...bits(t, .32, [0, .6, 2.7], 10, 2, '지푸라기', 1.2, .5, 2)]; } },
    필살기: { view: 8.6, tall: 7, hit: [.9, 1.04, 1.18, 1.32, 1.46, 1.78], keys: [[0, 0], [.22, { hips: [-6, -20, 0], spine: [-10, 0, 0], look: [-18, -6, 0], h: [0, .1, 0], wp: [-.42, 3.3, .75], wd: [.1, 1, .1], wf: [0, -.1, 1], er: [-1, -.3, .2], el: [1, -.4, .2] }], [.5, { h: [0, .2, 0], wp: [-.42, 3.22, .7] }], [.68, { hips: [14, -10, 0], spine: [20, 4, 0], look: [-12, -4, 0], h: [0, .48, .36], R: [-.36, -.66, -14, 46], wp: [-.52, 2.62, 1.3], wd: [.06, .05, 1], wf: [0, 1, 0], er: [-.9, -.4, -.3], el: [.8, -.5, 0] }], [1.42, {}], [1.58, { hips: [4, -66, 0], spine: [6, -18, 0], look: [-4, 12, 0], h: [0, .5, -.1], wp: [-.66, 2.62, .92], wd: [-.2, -.2, .95] }], [1.78, { hips: [12, 10, 0], spine: [18, 22, 0], look: [-6, -20, 0], h: [0, .5, .3], wp: [-.42, 2.55, 1.46], wd: [.2, -.34, 1] }], [1.96, { wd: [.42, -.32, .9] }], [2.36, 0]],
      fx: t => { const o = []; fleet.forEach((b, i) => { const u = seg(t, b.t, b.t + .42); if (u <= 0 || u >= 1) return; const z = lerp(-7, 10.5, u); o.push({ m: '빗자루들', p: [b.x, b.y + Math.sin(u * 9 + i) * .12, z], r: [-90, 0, 0], s: 1.15 }, { m: '줄', p: [b.x, b.y, z - 3.2], r: [90, 0, 0], s: [.7, .8, 1] }); });
        if (t > 1.5 && t < 2.2) { const k = ease(seg(t, 1.6, 1.86)), g = ease(seg(t, 1.5, 1.6)) * (1 - seg(t, 2.05, 2.2)); /* 큰 빗자루가 바닥을 한 번에 쓺 */ o.push({ m: '빗자루들', p: [lerp(-1, .6, k), 3.6 - Math.sin(k * Math.PI) * .5, lerp(1.6, 5.2, k)], r: [180 - lerp(35, -35, k), 0, 0], s: 2.3 * g + .01 }); for (let i = 0; i < 7; i++) if (k > 0 && k < 1) o.push({ m: '먼지', p: [Math.sin(i * 2.4) * .9, .4 + (i % 3) * .5, lerp(1.2, 6.4, k) - i * .3], r: [0, i * 60, 0], s: 2 * Math.sin(k * Math.PI) + .01 }); }
        return [...o, ...[.9, 1.04, 1.18, 1.32, 1.46].flatMap((q, i) => [...flash(t, q, [0, 1.6 + (i * 3 % 5) * .7, 3.6 + (i % 2)], 1.2), ...bits(t, q, [0, 2.2, 3.8], 3, 1.4, '지푸라기', 1.2, .35)]), ...dust(t, .7, .6, 9, 1.6), ...flash(t, 1.78, [0, 1.6, 4.2], 3.8), ...dust(t, 1.76, 4.4, 14, 3.4), ...burst(t, 1.78, [0, 2, 4.2], 12, 2.8, '별', 1.4, .5), ...bits(t, 1.78, [0, 1, 4.2], 14, 3.4, '지푸라기', 1.6, .55, 1.6)]; } },
  } });
/* ======================== 7. 일렉 베이스 이도류 ========================
   양손에 한 대씩. 무겁고 느리지만 한 방이 묵직함. 넥(목)을 쥐고 몸통으로 침. 모양은 새로 지은 것, 줄은 4개
   오른손 것은 뿔이 뾰족하고 어두운 몸통, 왼손 것은 뿔이 둥글고 밝은 몸통이라 색을 못 가려도 구분됨 */
const TEAL = [36, 92, 104], INK = [34, 30, 46], NECK = rgb('#b98247'), STRING = [236, 238, 244];
function bassRaw(kind) {
  const m = new Mesh(), a = !kind, col = a ? TEAL : CREAM, pg = a ? CREAM : INK, z = .11;
  const P = a ? [[-.15, 1.16], [-.3, .98], [-.58, .78], [-.52, 1.16], [-.4, 1.42], [-.56, 1.74], [-.46, 2.06], [-.1, 2.2], [.3, 2.14], [.54, 1.86], [.42, 1.5], [.54, 1.22], [.5, 1.0], [.26, 1.08], [.14, 1.2]]
    : [[-.15, 1.2], [-.28, 1.0], [-.46, .98], [-.56, 1.14], [-.46, 1.4], [-.4, 1.54], [-.56, 1.8], [-.48, 2.08], [-.2, 2.2], [.16, 2.22], [.46, 2.08], [.56, 1.8], [.42, 1.54], [.5, 1.32], [.42, 1.14], [.26, 1.12], [.14, 1.22]];
  plate(m, P, -z, z, col, mul(col, .72)); plate(m, P.map(([x, y]) => [x * 1.05, 1.6 + (y - 1.6) * 1.04]), -z * .45, z * .45, INK); /* 테두리 */
  plate(m, [[-.3, 1.36], [-.02, 1.3], [.3, 1.34], [.33, 1.62], [.42, 1.86], [.24, 2.02], [.06, 1.8], [-.3, 1.72]], z, z + .025, pg);
  m.box(0, .44, .03, .17, 1.9, .13, NECK, 'hair').box(0, .44, .115, .16, 1.86, .05, mul(WOOD, .55)); for (let i = 0; i < 8; i++) m.box(0, 1.22 - i * .2 * (1 + i * .012), .145, .16, .022, .015, C.쇠밝은); for (const y of [.92, .52, .12]) m.box(0, y, .145, .06, .06, .012, CREAM);
  plate(m, [[-.09, -.46], [-.2, -.56], [-.2, -.9], [-.06, -1.02], [.2, -.96], [.2, -.54], [.09, -.46]], -.03, .07, mul(col, a ? 1.1 : .95));
  for (const s of [-1, 1]) for (const y of [-.62, -.84]) { bar(m, [s * .16, y, .02], [s * .32, y, .02], .03, C.쇠밝은); m.box(s * .34, y, .02, .07, .13, .08, C.쇠밝은); }
  m.box(0, 1.34, .15, .32, .13, .06, INK).box(0, 1.62, .15, .32, .13, .06, INK).box(0, 1.96, .15, .34, .1, .07, C.쇠밝은); for (const y of [1.76, 1.9]) m.box(.3, y, .16, .09, .09, .07, C.쇠밝은);
  for (let i = 0; i < 4; i++) { const x = (i - 1.5) / 1.5, q = [[x * .055, -.6], [x * .06, 1.1], [x * .12, 1.96]], w = .013; for (let j = 0; j < 2; j++) { const [p, r] = [q[j], q[j + 1]]; m.quad([p[0] - w, p[1], .195], [p[0] + w, p[1], .195], [r[0] + w, r[1], .205], [r[0] - w, r[1], .205], STRING); } }
  return m;
}
/* 앰프: 큰 스피커 네 개짜리 통. 앞면이 +z */
function ampRaw() {
  const m = new Mesh().box(0, .75, 0, 1.7, 1.5, .8, INK, 'cloth').box(0, .72, .4, 1.54, 1.32, .06, [92, 88, 104], 'cloth').box(0, 1.74, -.02, 1.6, .46, .7, INK).box(0, 1.74, .34, 1.5, .34, .05, CREAM);
  for (const x of [-.37, .37]) for (const y of [.42, 1.04]) { const r = (R, z, c) => { for (let i = 0; i < 8; i++) { const q = k => [x + Math.sin(k * PI2 / 8) * R, y + Math.cos(k * PI2 / 8) * R, z]; m.tri([x, y, z + .001], q(i + 1), q(i), c); } }; r(.31, .435, [30, 28, 38]); r(.25, .44, [66, 62, 78]); r(.1, .445, CREAM); }
  for (let i = 0; i < 5; i++) m.box(-.5 + i * .22, 1.74, .38, .1, .1, .05, INK); m.box(.58, 1.74, .38, .14, .16, .05, [255, 214, 64]); return m;
}
Object.assign(PROPS, {
  베이스: () => bassRaw(0), 앰프: ampRaw,
  /* 떨리는 줄: z로 길이 1. 높이를 +1과 -1로 오가면 줄이 떨리는 것처럼 보임 */
  떨림: () => { const m = new Mesh(), n = 14, h = k => Math.sin(k / n * Math.PI * 3) * Math.sin(k / n * Math.PI), P = (k, d, x = 0) => [x, h(k) * .5 + d, k / n]; for (let k = 0; k < n; k++) for (const x of [-.03, .03]) m.quad(P(k, -.05, x), P(k + 1, -.05, x), P(k + 1, .05, x), P(k, .05, x), [255, 246, 214]).quad(P(k, -.1, x * .5), P(k + 1, -.1, x * .5), P(k + 1, .1, x * .5), P(k, .1, x * .5), INK); return m; },
  /* 바닥을 타고 가는 저음: 둥글게 솟은 물결 턱. 옆에서 보면 앞으로 쏠린 물결 모양 */
  저음결: () => { const m = new Mesh(), n = 6, L = [[-.95, 0], [-.55, .16], [-.15, .42], [.2, .62], [.42, .56], [.4, .34], [.3, 0]], P = (k, i, f = 1) => { const u = (k / n - .5) * 2; return [u * .95, L[i][1] * f * (1 - u * u * .3) + .01, L[i][0] * f + .02 * (1 - f) - u * u * .3]; };
    for (let k = 0; k < n; k++) for (let i = 0; i < 6; i++) m.quad(P(k, i), P(k, i + 1), P(k + 1, i + 1), P(k + 1, i), i === 3 || i === 1 ? [92, 84, 118] : [240, 236, 250]);
    for (const [k, o] of [[0, -.01], [n, .01]]) for (let i = 1; i < 6; i++) { const c = P(k, 0), e = q => [q[0] + o, q[1], q[2]]; m.tri(c, P(k, i), P(k, i + 1), INK); const f = q => { const v = P(k, q); return [v[0] + o, v[1] * .74 + .01, v[2] * .78 - .08]; }; m.tri(f(0), f(i), f(i + 1), [214, 206, 232]); } return m; },
  현조각: () => { const m = new Mesh(); m.quad([-.03, -.34, 0], [.03, -.34, 0], [.03, 0, .14], [-.03, 0, .14], STRING).quad([-.03, 0, .14], [.03, 0, .14], [.03, .34, -.04], [-.03, .34, -.04], STRING); return m; },
});
/* 떨리는 네 줄이 앞으로 뻗음 */
const twang = (t, a, b, z0, z1, y, h = .5) => { if (t < a || t > b) return []; const k = seg(t, a, b), g = 1 - (1 - k) ** 2, o = 1 - k ** 3; return range(4, i => ({ m: '떨림', p: [0, y + (i - 1.5) * h, z0], s: [1, Math.cos(t * 95 + i * 1.7) * (1.1 - i * .12) * o + .02, Math.max(.05, (z1 - z0) * g)] })); };
/* 쥐는 자리를 헤드 바로 밑으로 */
const grip = k => moved(bassRaw(k), p => [p[0], p[1] + .3, p[2]]);
const HIT4 = [.86, 1.06, 1.26, 1.46];
addWeapon('일렉 베이스 이도류', {
  desc: '양손에 한 대씩, 무겁고 셈', skills: { 기본: '번갈아 내려치기', 기술1: '저음 파동', 기술2: '슬랩 띄우기', 필살기: '앰프 솔로' }, model: () => grip(0), left: () => grip(1), edge: [1.25, 2.5], pace: .8,
  /* 사용자가 고른 자세: 두 대 다 헤드 바로 밑을 쥐고 몸통을 상대 쪽으로 겨눔. 막을 땐 가슴 앞에서 X자 */
  stance: { hips: [4, -30, 0], spine: [8, 0, 0], look: [-4, -14, 0], h: [0, .42, 0], L: [.42, .58, -4, 0], R: [-.48, -.64, -44, 20], wp: [-.98, 2.22, .55], wd: [-.1, .2, 1], wf: [-1, 0, 0], vp: [.95, 2.28, .95], vd: [.14, .52, 1], vf: [-1, 0, 0], el: [1, -.5, -.4], er: [-1, -.4, -.4] },
  guard: { hips: [2, -20, 0], spine: [10, 0, 0], look: [4, -8, 0], h: [0, .5, -.12], wp: [-.82, 2.02, .9], wd: [1, .42, .22], wf: [0, 0, 1], vp: [.95, 1.95, 1.25], vd: [-1, .42, .22], vf: [0, 0, 1], el: [1, -.6, -.3], er: [-1, -.6, -.3] },
  moves: {
    기본: { hit: [.27, .56], trail: [[.17, .31, 'R'], [.46, .6, 'L']], keys: [[0, 0], [.14, { hips: [-2, -54, 0], spine: [-6, -10, 0], h: [0, .34, -.14], wp: [-.72, 3.75, .3], wd: [-.12, .9, -.5], wf: [-1, 0, .1], vp: [1.0, 2.2, .7], vd: [.1, .1, 1], er: [-1, -.7, 0], el: [1, -.7, -.1] }], [.27, { hips: [12, -10, 0], spine: [20, 12, 0], look: [-8, -8, 0], h: [0, .52, .32], R: [-.42, -.62, -22, 40], wp: [-.8, 2.72, 1.3], wd: [.22, -.12, 1], wf: [-1, 0, .08], vp: [.92, 2.55, .4], vd: [.06, .85, -.45] }], [.34, { wp: [-.8, 2.56, 1.25], wd: [.24, -.34, 1] }], [.45, { hips: [2, 6, 0], spine: [2, 16, 0], h: [0, .4, .22], vp: [.78, 3.6, .45], vd: [.2, .9, -.4], vf: [-1, 0, -.2], wp: [-.92, 2.3, .7], wd: [.02, -.25, 1] }], [.56, { hips: [14, -30, 0], spine: [22, -14, 0], look: [-8, 4, 0], h: [0, .56, .36], vp: [.8, 2.7, 1.34], vd: [-.22, -.12, 1], vf: [-1, 0, -.08], wp: [-.92, 2.2, .2], wd: [-.4, -.3, .7] }], [.64, { vp: [.8, 2.54, 1.3], vd: [-.24, -.36, 1] }], [.94, 0]],
      fx: t => [...flash(t, .27, [0, 2.7, 3.3], 1.1), ...bits(t, .27, [0, 2.7, 3.2], 4, 1.2, '현조각', 1, .3), ...flash(t, .56, [0, 2.6, 3.4], 1.5), ...bits(t, .56, [0, 2.5, 3.3], 6, 1.5, '현조각', 1.1, .35)] },
    /* 두 대를 나란히 바닥에 내리꽂아 저음을 앞으로 흘려보냄 */
    기술1: { view: 7.4, hit: [.5], trail: [[.36, .52, 'R'], [.36, .52, 'L']], keys: [[0, 0], [.22, { hips: [-6, -14, 0], spine: [-12, 0, 0], look: [-4, -6, 0], h: [0, .2, -.1], wp: [-.5, 3.95, .55], wd: [-.12, 1, -.3], wf: [-1, 0, .1], vp: [.5, 3.95, .6], vd: [.12, 1, -.3], vf: [-1, 0, -.1], er: [-1, -.3, .2], el: [1, -.3, .2] }], [.36, { h: [0, .14, -.06], wp: [-.5, 4.0, .5] }], [.5, { hips: [18, -6, 0], spine: [24, 0, 0], look: [-28, -2, 0], h: [0, .82, .24], L: [.44, .62, 2, 0], R: [-.48, -.6, -18, 44], wp: [-.78, 2.42, 1.5], wd: [.24, -1, .4], vp: [.78, 2.42, 1.55], vd: [-.24, -1, .4] }], [.58, { h: [0, .78, .22] }], [.84, { h: [0, .8, .22] }], [1.2, 0]],
      fx: t => { const o = [...twang(t, .5, .92, 2.0, 8.4, 1.15, .3), ...dust(t, .5, 2.5, 9, 1.4), ...flash(t, .5, [0, .7, 2.7], 1.6)]; for (let i = 0; i < 3; i++) { const k = seg(t, .5 + i * .07, .94 + i * .07); if (k > 0 && k < 1) { const s = (1.15 - i * .25) * Math.min(1, k * 8, (1 - k) * 6); o.push({ m: '저음결', p: [0, 0, lerp(2.2, 8.2, k)], s: [s, s * 1.25, s] }); } } return o; } },
    /* 낮게 긁어 올려 띄움. 엄지로 줄을 튕기듯 짧게 두 번: 왼쪽으로 걸고 오른쪽으로 올려침 */
    기술2: { view: 5.4, tall: 7.4, hit: [.24, .42], trail: [[.16, .28, 'L'], [.33, .48, 'R']], keys: [[0, 0], [.14, { hips: [18, -22, 0], spine: [26, 10, 0], look: [-20, -10, 0], h: [0, .8, .04], wp: [-.86, 2.2, .1], wd: [-.3, -.45, -.8], wf: [-1, 0, .3], vp: [.85, 1.98, .6], vd: [.06, -.5, .75], er: [-1, -.1, -.4], el: [1, -.5, -.2] }], [.24, { hips: [14, -44, 0], spine: [20, -14, 0], h: [0, .7, .2], vp: [.8, 2.15, 1.36], vd: [-.24, -.05, 1], vf: [0, 1, .05] }], [.32, { wp: [-.84, 2.15, .4], wd: [-.2, -.62, .55], vp: [.45, 2.5, 1.2], vd: [.2, .5, 1] }], [.42, { hips: [0, -8, 0], spine: [2, 14, 0], look: [-16, -8, 0], h: [0, .28, .26], R: [-.42, -.62, -18, 48], wp: [-.8, 2.86, 1.34], wd: [.2, .42, 1], wf: [0, 1, -.42], vp: [.92, 2.5, .6], vd: [.2, .5, .7], vf: [-1, 0, 0], er: [-1, -.4, .1] }], [.52, { hips: [-8, -2, 0], spine: [-10, 14, 0], look: [-20, -6, 0], h: [0, .1, .16], wp: [-.42, 3.85, .85], wd: [.02, 1, .1], wf: [0, .1, -1] }], [.62, {}], [.78, { hips: [0, -16, 0], spine: [4, 6, 0], h: [0, .32, .1], wp: [-1.02, 2.85, .75], wd: [.02, .15, 1], wf: [-1, 0, 0] }], [1.0, 0]],
      fx: t => { const o = [...flash(t, .24, [0, 1.6, 3.2], .9), ...flash(t, .42, [0, 2.6, 3.4], 1.7), ...dust(t, .4, 2.8, 8, 1.3), ...bits(t, .42, [0, 2.4, 3.0], 9, 2.4, '현조각', 1.2, .5, 1.8)]; if (t > .42 && t < .82) { const k = seg(t, .42, .82), s = 1 - k ** 3; for (let i = 0; i < 4; i++) o.push({ m: '떨림', p: [(i - 1.5) * .3, 1, 2.9], r: [-90, 0, 0], s: [1, Math.cos(t * 95 + i * 1.7) * 1.1 * s + .02, .4 + 5.2 * (1 - (1 - k) ** 2)] }); } return o; } },
    /* 앰프 네 대가 뒤에 쌓이고, 베이스를 번갈아 울리다가 두 대를 부딪쳐 끝냄 */
    필살기: { view: 9, tall: 7.6, hit: [...HIT4, 1.86], keys: [[0, 0], [.2, { hips: [-8, -24, 0], spine: [-12, 0, 0], look: [-14, -8, 0], h: [0, .14, -.06], wp: [-.8, 4.0, .45], wd: [-.5, 1, 0], vp: [.8, 4.0, .5], vd: [.5, 1, 0], vf: [-1, 0, 0], er: [-1, -.3, .2], el: [1, -.3, .2] }], [.62, { h: [0, .2, -.06] }],
      ...HIT4.flatMap((q, i) => [[q, i % 2 ? { hips: [8, -46, 0], spine: [12, -14, 0], look: [2, 6, 0], h: [0, .5, .16], vp: [.82, 2.86, 1.34], vd: [-.22, .1, 1], wp: [-.86, 3.1, .3], wd: [-.4, .9, -.2] } : { hips: [8, 6, 0], spine: [12, 14, 0], look: [2, -12, 0], h: [0, .5, .16], wp: [-.82, 2.86, 1.34], wd: [.22, .1, 1], vp: [.86, 3.1, .3], vd: [.4, .9, -.2] }], ...(i < 3 ? [[q + .1, { h: [0, .38, .06], spine: [4, 0, 0], look: [12, -6, 0] }]] : [])]),
      [1.68, { hips: [-10, -12, 0], spine: [-14, 0, 0], look: [-10, -6, 0], h: [0, .1, -.1], R: [-.46, -.66, -30, 30], wp: [-1.05, 3.7, .35], wd: [-1, .6, -.1], vp: [1.05, 3.7, .4], vd: [1, .6, -.1] }], [1.86, { hips: [14, -8, 0], spine: [22, 0, 0], look: [-14, -4, 0], h: [0, .62, .32], wp: [-.8, 2.75, 1.42], wd: [.46, .3, 1], vp: [.8, 2.75, 1.46], vd: [-.46, .3, 1] }], [2.1, {}], [2.5, 0]],
      fx: t => { const o = [], out = 1 - ease(seg(t, 2.14, 2.36)), beat = [...HIT4, 1.86].reduce((s, q) => t >= q && t < q + .12 ? 1 - (t - q) / .12 : s, 0);
        [[-1.0, 0], [1.0, 0], [-1.0, 2.0], [1.0, 2.0]].forEach(([x, y], i) => { const a = .22 + i * .08, k = seg(t, a, a + .14); if (k <= 0) return; o.push({ m: '앰프', p: [x, lerp(y + 6, y, k * k), -2.1], s: [1.08, 1.08 + beat * .1, 1.08 + beat * .16].map(v => v * out + .001) }); });
        HIT4.forEach((q, i) => { o.push(...twang(t, q, q + .3, 1.6, 8.6, 1.4 + (i * 2 % 3) * .9, .42)); const k = seg(t, q, q + .3); if (k > 0 && k < 1) { const s = 1.5 * Math.min(1, k * 6, (1 - k) * 4); o.push({ m: '저음결', p: [0, 0, lerp(.6, 7.6, k)], s: [s, s * 1.4, s] }); } o.push(...flash(t, q, [0, 1.6 + (i * 2 % 3) * .9, 3.8 + i % 2], 1.3)); });
        for (let i = 0; i < 4; i++) { const k = seg(t, 1.86 + i * .05, 2.3 + i * .05); if (k > 0 && k < 1) { const s = (2.5 - i * .35) * Math.min(1, k * 7, (1 - k) * 4); o.push({ m: '저음결', p: [0, 0, lerp(1, 9.4, k)], s: [s, s * 1.5, s] }); } }
        return [...o, ...twang(t, 1.86, 2.3, 1.8, 9.6, 2.6, .8), ...flash(t, 1.86, [0, 2.7, 3.4], 5), ...dust(t, .44, -2.1, 10, 1.8), ...dust(t, 1.88, 3.4, 13, 3.2), ...burst(t, 1.86, [0, 2.8, 3.8], 12, 2.8, '별', 1.4, .5), ...bits(t, 1.86, [0, 2.6, 3.6], 14, 3.6, '현조각', 1.5, .55, 1.5)]; } },
  } });
/* 옷의 방어 기술이 쓰는 그림 */
Object.assign(PROPS, { 더하기: () => new Mesh().box(0, 0, 0, .16, .5, .1, [255, 255, 255]).box(0, 0, 0, .5, .16, .1, [255, 255, 255]).box(0, 0, -.06, .24, .6, .06, [40, 110, 70]).box(0, 0, -.06, .6, .24, .06, [40, 110, 70]), 시험관: () => { const m = new Mesh(), o = { n: 6, pow: 1, mat: 'plain' }; m.loft([[-.3, .06, .06], [-.22, .11, .11], [.12, .11, .11]], { ...o, col: () => LIQ }); m.loft([[.12, .11, .11], [.34, .11, .11]], { ...o, col: () => [236, 248, 252] }); return m; } });
/* 급식 앞치마가 되튕긴 것: 뾰족한 별이 뱅글 돌며 돌아감 */
OBJ.되돌림 = (t, o) => [{ m: '번쩍', p: [0, 0, 0], r: [0, 90, t * 900], s: 1.15 }, { m: '별', p: [0, 0, .1], r: [0, 90, -t * 700], s: 1.6 }, ...range(3, i => ({ m: '줄', p: [0, (1 - i) * .3, -1 - (i % 2) * .3], r: [90, 0, 0], s: [.6, .5, 1] })), ...range(2, i => { const k = (t * 3 + i * .5) % 1; return { m: '소리결', p: [0, 0, .1 + k * .4], s: [1, .5 + k * .5, .5 + k * .5].map(v => v * (1 - k * .5)) }; })];
})(typeof globalThis !== 'undefined' ? globalThis : window);
