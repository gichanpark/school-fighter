/* ============================================================
   그리기. 상태(sim.js)를 받아 3D로 보여 주기만 하고 규칙에는 손대지 않음.
   정해진 도트 수로 작은 그림을 그린 뒤 화면에 맞게 고르게 키움. 화면이 달라도 캐릭터 도트는 같고, 넓은 화면은 배경만 더 보임
   ============================================================ */
(function (g) {
'use strict';
const F = g.CF, S = g.SIM, B = g.BAL, ST = S.ST, D = Math.PI / 180;
const DOTS = { make: [344, 344], fight: [640, 480] };           /* 도트 '보통': 꾸미기 화면 344 x 344, 싸움 화면 640 x 480 */
const FOV = 28, HK = 2 * Math.tan(FOV / 2 * D);                 /* 거리 1에서 보이는 높이 */
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
const vis = { YAW: 1.25 };

let R, RT, post, pscene, scene, cam, mode = 'make', cv, dark, rooms = {}, fr = null;

function tex(w, h, fn, rx, ry) { const a = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) a.set([...fn(x, y).map(v => clamp(v, 0, 255)), 255], (y * w + x) * 4); const t = new THREE.DataTexture(a, w, h, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.NearestFilter; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.needsUpdate = true; return t; }
function lights(s) { s.add(new THREE.AmbientLight(0xffffff, .76)); const d = new THREE.DirectionalLight(0xffffff, .4); d.position.set(-2, 4, 4); s.add(d); }
const flat = (w, h, o) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial(o));

/* 교실 배경 */
function classroom() {
  const G = new THREE.Group(), n = []; let q = 9; for (let i = 0; i < 4096; i++) { q = (q * 1664525 + 1013904223) >>> 0; n.push(q / 4294967296); }
  const plank = tex(64, 64, (x, y) => { const r = y >> 3, j = (x + (r % 2) * 32) % 64, k = (y % 8 === 0 || j === 0) ? .74 : .92 + n[r * 9 + (j >> 5)] * .1 + n[(y * 64 + x) % 4096] * .05; return [222 * k, 150 * k, 84 * k]; }, 10, 8);
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(60, 48, 1, 24), new THREE.MeshBasicMaterial({ map: plank })); fl.rotation.x = -Math.PI / 2; G.add(fl);
  const wall = tex(16, 64, (x, y) => { const k = .97 + n[y * 16 + x] * .05; return y < 20 ? [92 * k, 148 * k, 128 * k] : y < 22 ? [70, 112, 98] : [236 * k, 232 * k, 212 * k]; }, 30, 1);
  const w = flat(60, 13, { map: wall }); w.position.set(0, 6.5, -9); G.add(w);
  const box = (x, y, z, a, b, c, col) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), new THREE.MeshLambertMaterial({ color: col })); m.position.set(x, y, z); G.add(m); return m; };
  /* 칠판: 분필 글씨 자국 */
  const board = tex(128, 40, (x, y) => { const k = .92 + n[(y * 131 + x * 7) % 4096] * .14, line = Math.abs(y - (20 + 9 * Math.sin((x - 70) / 8))) < .8 && x > 66 && x < 120 || (x === 66 && y > 6 && y < 34) || (y === 20 && x > 62 && x < 122) || ([30, 25, 14].includes(y) && x > 8 && x < 8 + [38, 26, 32][[30, 25, 14].indexOf(y)] && (x * 7 + y) % 5 > 1); return line ? [232, 236, 226] : [38 * k, 84 * k, 66 * k]; }, 1, 1);
  const bd = flat(10.4, 3.6, { map: board }); bd.position.set(0, 5.3, -8.9); G.add(bd);
  for (const [x, y, a, b] of [[0, 7.2, 10.9, .22], [0, 3.4, 10.9, .22], [-5.33, 5.3, .22, 4], [5.33, 5.3, .22, 4]]) box(x, y, -8.85, a, b, .2, 0xa8733c); box(0, 3.25, -8.6, 10.6, .12, .45, 0x8c5f30);
  /* 창문 */
  const sky = tex(8, 32, (x, y) => y < 9 ? [118, 168, 96] : [130 + y * 2.2, 188 + y * 1.4, 240], 1, 1);
  for (const x of [-15.5, -10.2, 10.2, 15.5]) { const p = flat(4, 4, { map: sky }); p.position.set(x, 5.7, -8.92); G.add(p); for (const [dx, dy, a, b] of [[0, 2, 4.3, .24], [0, -2, 4.3, .24], [-2.05, 0, .22, 4.2], [2.05, 0, .22, 4.2], [0, 0, .16, 4]]) box(x + dx, 5.7 + dy, -8.85, a, b, .2, 0xf4f1e6); }
  /* 시계 */
  const cl = new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .16, 12), new THREE.MeshLambertMaterial({ color: 0x2b3558 })); cl.rotation.x = Math.PI / 2; cl.position.set(0, 8.25, -8.8); G.add(cl); const cf = new THREE.Mesh(new THREE.CircleGeometry(.5, 12), new THREE.MeshBasicMaterial({ color: 0xffffff })); cf.position.set(0, 8.25, -8.7); G.add(cf); box(0, 8.4, -8.68, .07, .34, .02, 0x22222e); box(.12, 8.25, -8.68, .26, .07, .02, 0x22222e);
  /* 뒤로 밀어 둔 책상과 의자 */
  const mk = F.maker(THREE), put = (k, x, z, ry, y = 0, rz = 0) => { const o = mk.put(new THREE.Group(), F.PROPS[k]()); o.position.set(x, y, z); o.rotation.set(0, ry, rz); G.add(o); };
  for (let i = 0; i < 9; i++) { const x = -14 + i * 3.5; put('책상', x, -6.6 - (i % 2) * .4, (i % 3 - 1) * .12); if (i % 3 !== 1) put('의자', x + .1, -6.6 - (i % 2) * .4, .2 * (i % 2), 1.71, 0); else put('의자', x + 1.6, -6.2, -.5); }
  /* 벽 끝: 여기서부터 못 감 */
  for (const s of [-1, 1]) { const m = flat(.3, 7, { color: 0xf4f1e6 }); m.rotation.x = -Math.PI / 2; m.position.set(s * (B.RULE.stage + 1.1), .012, .3); G.add(m); }
  for (const z of [-3.2, 3.6]) { const m = flat(B.RULE.stage * 2 + 2.5, .16, { color: 0xf4f1e6 }); m.rotation.x = -Math.PI / 2; m.position.set(0, .01, z); G.add(m); }
  return G;
}
/* 꾸미기 화면 배경 */
function studio() {
  const G = new THREE.Group(), fl = flat(60, 48, { color: 0x7fa58f }); fl.rotation.x = -Math.PI / 2; G.add(fl); const w = flat(80, 26, { color: 0x2653ae }); w.position.set(0, 13, -9.2); G.add(w);
  /* 뒤 배경은 Gemini로 그린 학교 옥상(lib/ui/lobby.png?v=b0187bd1). 그림의 바닥 위쪽만 써서 3D 바닥에 이어 붙임 */
  const CUT = 180 / 252, HT = 9.5; new THREE.TextureLoader().load(g.asset ? g.asset('lib/ui/lobby.png?v=b0187bd1') : 'lib/ui/lobby.png?v=b0187bd1', t => { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.repeat.set(1, CUT); t.offset.set(0, 1 - CUT); const p = new THREE.Mesh(new THREE.PlaneGeometry(HT / CUT * 448 / 252, HT), new THREE.MeshBasicMaterial({ map: t })); p.position.set(0, HT / 2, -9); G.add(p); });
  const c = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.45, .3, 12), new THREE.MeshLambertMaterial({ color: 0xffc931 })); c.position.y = -.151; G.add(c); return G;
}

function setup(canvas) {
  cv = canvas; R = new THREE.WebGLRenderer({ canvas, antialias: false }); R.setClearColor(0x3f63c9); scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(FOV, 1, .1, 120); lights(scene);
  RT = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: RT.texture }, n: { value: new THREE.Vector2() }, o: { value: new THREE.Vector2() }, s: { value: 1 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: 'precision highp float;uniform sampler2D t;uniform vec2 n,o;uniform float s;void main(){vec2 p=(gl_FragCoord.xy-o)/s,f=fract(p);float k=max(s,1.);p=floor(p)+clamp(f*k,0.,.5)+clamp((f-1.)*k+.5,0.,.5);gl_FragColor=vec4(texture2D(t,p/n).rgb,1.);}' });
  pscene = new THREE.Scene(); const pq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); pq.frustumCulled = false; pscene.add(pq);
  rooms.make = studio(); rooms.fight = classroom(); scene.add(rooms.make, rooms.fight);
  dark = flat(90, 50, { color: 0x14122a, transparent: true, opacity: 0, depthWrite: false }); dark.position.set(0, 8, -2.4); scene.add(dark); setMode('make');
}
function setMode(m) { mode = m; rooms.make.visible = m === 'make'; rooms.fight.visible = m === 'fight'; dark.visible = m === 'fight'; size(); }
/* 틀: 정해진 도트 수(가로 N, 세로 M)가 화면 안에 다 들어가게. 남는 곳은 배경을 더 그림. b = 아래에서 버튼이 가리는 높이 */
function frame(W, H, b, N, M) { const s = Math.min(W / N, (H - b) / M), side = Math.max(0, Math.ceil((W / s - N) / 2 - 1e-6)), rest = (H - b) / s - M, dn0 = mode === 'make' ? 0 : rest * .5, dn = Math.ceil(b / s + dn0 - 1e-6), up = Math.max(0, Math.ceil((H / s) - M - (b / s + dn0) - 1e-6)); return { s, side, up, w: N + 2 * side, h: M + up + dn, ox: (W - (N + 2 * side) * s) / 2, oy: b + dn0 * s - dn * s }; }
let bottom = 0;
function size(b) {
  if (b !== undefined) bottom = b; if (!R) return; const r0 = cv.parentElement.getBoundingClientRect(), r = g.Fit?.turn ? { width: r0.height, height: r0.width } : r0 /* 폰을 세로로 들면 화면을 돌려 그려서 가로세로가 바뀌어 나옴 */, q = Math.min(3, g.devicePixelRatio || 1), W = Math.max(1, Math.round(r.width * q)), H = Math.max(1, Math.round(r.height * q)), [N, M] = DOTS[mode];
  const f = fr = frame(W, H, mode === 'make' ? Math.min(bottom * q, H * .5) : 0, N, M); R.setPixelRatio(1); R.setSize(W, H, false); RT.setSize(f.w, f.h); cam.aspect = N / M; cam.setViewOffset(N, M, -f.side, -f.up, f.w, f.h); const u = post.uniforms; u.n.value.set(f.w, f.h); u.o.value.set(f.ox, f.oy); u.s.value = f.s; fr.q = q; fr.H = H;
}
function draw() { R.setRenderTarget(RT); R.render(scene, cam); R.setRenderTarget(null); R.render(pscene, cam); }
/* 3D 위치 -> 화면 css 좌표 */
const v3 = new (g.THREE?.Vector3 || Object)();
function toScreen(x, y, z = 0) { v3.set(x, y, z).project(cam); return [((v3.x + 1) / 2 * fr.w * fr.s + fr.ox) / fr.q, (fr.H - ((v3.y + 1) / 2 * fr.h * fr.s + fr.oy)) / fr.q]; }

/* ---------- 캐릭터 한 명 ---------- */
/* 구를 때 몸을 웅크린 자세 */
const tuck = p => ({ ...p, y: 0, hips: [8, -12, 0], spine: [58, 0, 0], head: [34, 0, 0], thL: [-122, 0, 5], shL: [132, 0, 0], ftL: [-10, 0, 0], thR: [-118, 0, -5], shR: [134, 0, 0], ftR: [-10, 0, 0] });
/* 실험복 회복: 한 손을 입으로 가져가 마심 / 유도복 메치기: 허리를 돌려 넘김 */
const sip = (p, u) => ({ ...p, spine: p.spine.map((v, i) => lerp(v, [-8, 10, 0][i], u)), head: p.head.map((v, i) => lerp(v, [-26, 0, 0][i], u)), uaL: p.uaL.map((v, i) => lerp(v, [-96, 0, 20][i], u)), faL: p.faL.map((v, i) => lerp(v, [-118, 0, 0][i], u)) });
const heave = (p, u) => ({ ...p, spine: p.spine.map((v, i) => lerp(v, [52, -40, 0][i], u)), hips: p.hips.map((v, i) => lerp(v, [16, 30, 0][i], u)), uaR: p.uaR.map((v, i) => lerp(v, [-140, 0, -20][i], u)), uaL: p.uaL.map((v, i) => lerp(v, [-130, 0, 30][i], u)), faR: p.faR.map((v, i) => lerp(v, [-20, 0, 0][i], u)), faL: p.faL.map((v, i) => lerp(v, [-20, 0, 0][i], u)) });
/* 버스트: 온몸을 활짝 펴서 터뜨림 */
const boom = (p, u) => ({ ...p, spine: p.spine.map((v, i) => lerp(v, [-24, 0, 0][i], u)), head: p.head.map((v, i) => lerp(v, [-22, 0, 0][i], u)), uaL: p.uaL.map((v, i) => lerp(v, [-20, 0, 105][i], u)), uaR: p.uaR.map((v, i) => lerp(v, [-20, 0, -105][i], u)), faL: p.faL.map((v, i) => lerp(v, [-12, 0, 0][i], u)), faR: p.faR.map((v, i) => lerp(v, [-12, 0, 0][i], u)) });
class Body {
  constructor(look, weapon) { this.look = look; this.weapon = weapon; this.ch = F.toThree(THREE, look); this.arm = F.gear(THREE, this.ch, weapon); this.out = new THREE.Group(); this.piv = new THREE.Group(); this.out.add(this.piv); this.piv.add(this.ch.root); this.sh = new THREE.Mesh(new THREE.CircleGeometry(1.15, 10), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .28, depthWrite: false })); this.sh.rotation.x = -Math.PI / 2; this.key = ''; this.mix = 1; this.walk = 0; this.yaw = vis.YAW; this.spin = 0; scene.add(this.out, this.sh); this.mats = new Set(); this.ch.root.traverse(o => { if (o.material?.emissive) this.mats.add(o.material); }); }
  glow(k) { if (k === this.gl) return; this.gl = k; this.mats.forEach(m => m.emissive.setScalar(k)); }
  arm2(w) { this.arm.dispose(); this.weapon = w; this.arm = F.gear(THREE, this.ch, w); }
  pose(name, t, key, blend = .1, dt = 0, fix) { if (key !== this.key) { this.key = key; this.from = this.cur; this.mix = 0; this.mixT = blend; } let p = F.act(this.weapon, name, t, this.ch.off, this.k); if (fix) p = fix(p); if (this.live && p.fx) p.fx = p.fx.filter(e => !e.demo); /* 남는 물건은 싸움에서 따로 그림 */ this.mix = Math.min(1, this.mix + dt / this.mixT); if (this.from && this.mix < 1) p = F.mix(this.from, p, ease(this.mix)); else this.from = null; this.cur = p; this.ch.apply(p); this.arm.update(p); return p; }
  dispose() { this.arm.dispose(); this.ch.dispose(); scene.remove(this.out, this.sh); this.sh.geometry.dispose(); this.sh.material.dispose(); }
}

/* ---------- 싸움 화면 ---------- */
/* 타격감. 규칙(피해, 멈칫하는 시간)은 sim.js 그대로이고 여기는 보이는 것과 들리는 것만.
   세기 1 = 약함, 2 = 셈, 3 = 아주 셈(피해 13부터, 또는 쓰러뜨린 한 방). 배열은 [안 씀, 1, 2, 3]. 연달아 맞으면(QUICK초 안) 작게만 나와서 안 어지러움 */
const QUICK = .13, FEEL = { shake: [0, .04, .15, .3], kick: [0, .05, .13, .26], zoom: [0, 0, .025, .06], squash: [0, .06, .12, .19], jit: [0, .05, .09, .15], stars: [0, 2, 4, 7], chips: [0, 3, 6, 9], burst: [0, .55, .8, 1.15], stay: [0, .1, .14, .19], buzz: [0, 0, 14, 32], hurtBuzz: [0, 0, 28, 60] };
const calm = () => g.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches ? .3 : 1;
const tierOf = p => p.hp <= 0 || p.dm >= 13 ? 3 : p.dm >= 7 ? 2 : 1;
/* 무기마다 튀는 조각 [모양, 크기, 떨어지는 빠르기] */
const CHIP = { 대걸레: ['물방울', 1.1, 26], '30cm 자': ['눈금', .8, 14], 의자: ['나무조각', 1, 30], '배드민턴 채': ['깃털', 1, 7], '삼선 슬리퍼': ['먼지', .8, 6], 교과서: ['종이', .55, 9], 급식판: ['건더기', 1.1, 28], '실험 플라스크': ['유리', 1, 26], 농구공: ['먼지', .9, 6], 리코더: ['음표', .5, 5], 우산: ['물방울', 1.1, 26], 책가방: ['종이', .6, 9], 분필: ['알갱이', .9, 24], 빗자루: ['지푸라기', 1.2, 10], '일렉 베이스 이도류': ['현조각', .9, 16], ...Object.fromEntries([0, 1, 2, 3].map(i => ['우유' + i, ['우유방울' + i, 1.2, 26]])) };
{ const { Mesh } = F.kit, pt = (a, r, z) => [Math.cos(a) * r, Math.sin(a) * r, z];
  /* 앞(+x)으로 길게 뻗은 삐죽한 충격 모양: 검은 테두리 + 노랑 + 하양 */
  const jag = (m, n, R, r, z, col) => { const q = i => { const a = i * Math.PI / n, long = 1 + .55 * Math.max(0, Math.cos(a)) + (i % 4 === 0 ? .18 : 0); return pt(a, (i % 2 ? r : R) * (i % 2 ? 1 : long), z); }; for (let i = 0; i < n * 2; i++) m.tri([0, 0, z], q(i), q(i + 1), col); return m; };
  Object.assign(F.PROPS, {
    타격: () => { const m = new Mesh(); jag(m, 7, 1.12, .5, 0, [34, 26, 44]); jag(m, 7, .92, .4, .05, [255, 201, 49]); return jag(m, 7, .56, .26, .1, [255, 255, 246]); },
    타격고리: () => { const m = new Mesh(), n = 12; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832; m.quad(pt(a, .86, 0), pt(b, .86, 0), pt(b, 1.02, 0), pt(a, 1.02, 0), [34, 26, 44]).quad(pt(a, .9, .04), pt(b, .9, .04), pt(b, .98, .04), pt(a, .98, .04), [255, 255, 246]); } return m; },
    /* 버스트: 사방으로 고르게 뾰족한 큰 별 */
    터짐: () => { const m = new Mesh(), star = (R, r, z, c) => { const q = i => pt(i * Math.PI / 12, i % 2 ? r : i % 4 ? R * .8 : R, z); for (let i = 0; i < 24; i++) m.tri([0, 0, z], q(i), q(i + 1), c); }; star(1.12, .62, 0, [34, 26, 44]); star(1, .54, .05, [255, 201, 49]); star(.68, .4, .1, [255, 255, 246]); return m; },
    /* 막았을 때: 때린 쪽으로 볼록한 벽 */
    막힘: () => { const m = new Mesh(); for (const [r, w, z, c] of [[1, .3, 0, [34, 26, 44]], [1.05, .18, .05, [214, 226, 246]]]) for (let i = -3; i < 3; i++) { const a = i * .3, b = (i + 1) * .3; m.quad(pt(a, r, z), pt(b, r, z), pt(b, r + w, z), pt(a, r + w, z), c); } return m; },
    나무조각: () => new Mesh().box(0, 0, 0, .34, .12, .1, [196, 142, 82]).box(.05, .05, 0, .2, .1, .08, [150, 100, 54]),
    깃털: () => { const m = new Mesh(); return m.quad([-.09, -.24, 0], [.09, -.24, 0], [.14, .2, .04], [-.14, .2, .04], [250, 250, 252]).quad([-.02, -.32, .02], [.02, -.32, .02], [.02, .2, .06], [-.02, .2, .06], [150, 156, 176]); },
  }); }
class Fight {
  constructor(kits, me, h = {}) { this.kits = kits; this.me = me; this.h = h; this.b = kits.map(k => new Body(k.look, k.weapon)); this.seq = [0, 0]; this.con = [0, 0]; this.act = [null, null]; this.cam = [0, 18.4]; this.shake = 0; this.time = 0; this.fx = []; this.mk = F.maker(THREE); this.src = {}; this.rings = [0, 1].map(i => this.ring(i)); this.b.forEach(b => b.live = 1); this.seen = {}; this.sq = [0, 1].map(() => ({ t: 9, T: 0, last: -9, lit: -9 })); this.kick = 0; this.zoom = 0; this.buzzed = -9; this.calm = calm(); this.ze = [0, 0]; this.pr = [0, 0]; this.bu = [false, false]; this.hl = [0, 0]; this.hid = [false, false]; this.mask = [0, 0]; this.slots = kits.flatMap(k => Object.values(B.MOVES[k.weapon]).some(m => m.put) ? [0, 1] : [null, null]).concat(kits.map(k => B.GUARD[B.WEAR[k.wear || k.look.wear]?.guard]?.bounce ? 0 : null)).map(v => { if (v === null) return null; const g = F.stage(THREE); scene.add(g.root); return { g, e: 0, t: 0 }; }); }
  prop(n) { const o = (this.src[n] ||= this.mk.put(new THREE.Group(), F.PROPS[n]())).clone(); scene.add(o); return o; }
  /* 방어 기술 표시. 반격은 마름모, 버티기는 팔각형, 되튕기기는 육각형 두 겹, 메치기는 세모 (색이 아니라 모양으로 구분). 회복은 떠오르는 더하기, 숨기는 연기와 함께 사라짐 */
  ring() { const o = {}; for (const [k, n, c] of [['반격', 4, 0xffffff], ['버티기', 8, 0xffe27a], ['되튕기기', 6, 0xffffff], ['메치기', 3, 0xffffff]]) { const m = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.55, n), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .9, side: THREE.DoubleSide, depthWrite: false })); if (k === '되튕기기') { const q = new THREE.Mesh(new THREE.RingGeometry(1.7, 1.85, 6), m.material); q.rotation.z = Math.PI / 6; m.add(q); m.inner = q; } m.visible = false; scene.add(m); o[k] = m; } return o; }
  /* 차례로 바뀌는 무기(우유): 지금 동작이 쓰는 것, 던진 것이 맞은 시간, 장전이 얼마나 됐는지를 그림 쪽에 알려 줌 */
  ammo(b, p, q, w, fresh, tt) {
    const g = B.MAG[w], k = b.k ||= { land: [] }; if (fresh || p.st !== ST.공격) k.land = []; k.i = p.mi; k.a = p.mk; k.b = p.mk2; k.fill = p.rl > 0 ? 1 - p.rl / S.fr(g.load) : undefined;
    if (p.st === ST.공격 && (p.con || q.st === ST.방어 && q.con)) B.MOVES[w][S.MV[p.mv]].hits.forEach((h, j) => { if (h.mi !== undefined && p.mask & (1 << j)) k.land[h.sl] ??= tt; });
  }
  /* 버스트가 터지는 순간. 큰 별 + 퍼지는 고리 셋 + 튀는 별 */
  boom(x, y, pan) { this.add('터짐', { L: .3, x, y, z: -1.2, s: 3.1, pop: 1 }); for (const [L, w] of [[.3, 3.6], [.42, 4.6], [.55, 5.4]]) this.add('타격고리', { L, x, y, z: -1.4, s: 1, grow: w }); for (let j = 0; j < 10; j++) { const a = j / 10 * 6.283; this.add('별', { L: .5, x, y, vx: Math.cos(a) * 12, vy: Math.sin(a) * 12, s: 1.1 }); } this.shake = Math.max(this.shake, .3 * this.calm); this.zoom = Math.max(this.zoom, .05 * this.calm); this.buzz(50); F.sound.play('펑', 1, .8, pan); F.sound.play('쾅', .9, 1.1, pan); F.sound.play('쿵2', .8, .8, pan); }
  puff(x, y) { for (let i = 0; i < 9; i++) { const o = this.prop('먼지'), a = i / 9 * 6.283; this.fx.push({ o, t: 0, L: .42, x: x + Math.cos(a) * .4, y: y + Math.sin(a) * .9, vx: Math.cos(a) * 3.2, vy: Math.sin(a) * 3.4, s: 2.6 }); } }
  /* 되감기 때문에 같은 일이 다시 계산돼도 효과와 소리는 한 번만. k 종류, v 몇 번째인지, f 프레임 */
  once(k, v, f, sig = '') { const m = this.seen[k] ||= {}, o = m[v]; if (o && Math.abs(f - o[0]) < 24 && o[1] === sig) return false; m[v] = [f, sig]; return true; }
  add(n, e) { if (this.fx.length < 80) this.fx.push({ o: this.prop(n), t: 0, vx: 0, vy: 0, ...e }); }
  /* 맞은 순간: i 맞은 사람, (x, y) 닿은 자리, d 밀리는 쪽, n 세기 */
  impact(i, x, y, d, n, w, ground) {
    const q = this.sq[i], quick = this.time - q.last < QUICK, C = this.calm; q.last = this.time; q.t = 0; q.T = quick ? 1 : n; q.d = d;
    const stars = quick ? 1 : FEEL.stars[n]; for (let j = 0; j < stars; j++) { const a = j / stars * 6.283 + this.time * 3, v = 5 + n * 1.8; this.add('별', { L: .2 + n * .08, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: .55 + n * .2 }); }
    this.add('타격', { L: FEEL.stay[n], x, y, s: FEEL.burst[quick ? 1 : n], flip: d, rot: ((this.hitN = (this.hitN | 0) + 1) % 3 - 1) * .35, pop: 1 });
    const [m, s, fall] = CHIP[w] || CHIP.교과서; for (let j = 0; j < (quick ? 1 : FEEL.chips[n]); j++) { const u = (j * 7 % 10) / 10, k = (j * 3 % 7) / 7; this.add(m, { L: .4 + k * .25 + n * .06, x, y, z: 1.1 + u * .5, vx: d * (2 + u * (3 + n * 2.4)) * (j % 4 === 3 ? -.6 : 1), vy: 2 + k * (4 + n * 1.6), g: fall, s: s * (1 + n * .1), spin: 6 + u * 10 }); }
    if (quick) return; this.shake = Math.max(this.shake, FEEL.shake[n] * C); this.kick = d * FEEL.kick[n] * C; this.zoom = Math.max(this.zoom, FEEL.zoom[n] * C);
    if (n > 1 && this.time - q.lit > .45) q.lit = this.time; /* 몸이 잠깐 밝아짐. 자주는 안 함 */
    if (n > 2) { this.add('타격고리', { L: .24, x, y, z: -1.6, s: 1, grow: 2.3 }); if (ground) for (let j = 0; j < 6; j++) { const e = j % 2 ? 1 : -1; this.add('먼지', { L: .38 + j * .03, x: x + e * .4, y: .25, vx: e * (3 + j * .9), vy: .8, s: 1.5 }); } }
    this.buzz(FEEL[i === this.me ? 'hurtBuzz' : 'buzz'][n]);
  }
  buzz(ms) { if (!ms || this.calm < 1 || this.time - this.buzzed < .15) return; this.buzzed = this.time; try { g.navigator?.vibrate?.(ms); } catch {} }
  /* 막힘: 벽 모양과 때린 쪽으로 되튀는 별 둘. 화면은 거의 안 흔들림 */
  blocked(x, y, d) { this.add('막힘', { L: .2, x: x - d * .5, y, s: 1.15, flip: -d, pop: 1 }); for (const e of [1, -1]) this.add('별', { L: .22, x: x - d * .9, y, vx: -d * 7, vy: e * 4, s: .6 }); this.shake = Math.max(this.shake, .04 * this.calm); }
  /* 소리 밑에 까는 묵직한 한 겹. 전부 원래 있던 녹음을 낮게 튼 것 */
  thud(n, ko, pan) { const P = (...a) => F.sound.play(...a, pan); if (n === 1) P('툭', .4, .75); else if (n === 2) { P('퍽', .55, .72); P('쿵', .4, .95); } else { P('퍽', .7, .62); P('쿵2', .9, .72); } if (ko) P('쾅', .8, .72); }
  spark(x, y, big) { for (let i = 0; i < (big ? 9 : 5); i++) { const o = this.prop('별'), a = i / (big ? 9 : 5) * 6.283 + this.time * 3; this.fx.push({ o, t: 0, L: big ? .42 : .28, x, y, vx: Math.cos(a) * (big ? 9 : 6), vy: Math.sin(a) * (big ? 9 : 6), s: big ? 1.1 : .75 }); } const f = this.prop('번쩍'); this.fx.push({ o: f, t: 0, L: big ? .16 : .1, x, y, vx: 0, vy: 0, s: big ? 2.6 : 1.6, still: 1 }); }
  /* 바닥이나 공중에 남은 물건. 상대가 놓은 바닥 것 위에는 느낌표가 뜸 */
  things(prev, s, a) {
    this.slots.forEach((v, j) => {
      if (!v) return; const o = s.o[j], q = prev.o[j], K = S.KIND[o.k]; if (!K) { v.g.root.visible = false; v.e = 0; v.t = 0; return; }
      const O = B.OBJ[K], same = q.k === o.k && o.t >= q.t && o.t - q.t < 3, x = same ? lerp(q.x, o.x, a) : o.x, y = same ? lerp(q.y, o.y, a) : o.y, t = (same ? lerp(q.t, o.t, a) : o.t) / 60, R = v.g.root; R.visible = true; R.position.set(x, y, 0); R.rotation.y = (o.vx < 0 || (!o.vx && o.d < 0) ? -1 : 1) * Math.PI / 2;
      v.g.draw(F.OBJ[K](t, { life: O.life, bad: O.slot === 0 || K === '연기' ? S.OWN(j) !== this.me : false, fuse: O.fuse, r: O.r, boom: O.fuse && t >= O.fuse ? t - O.fuse : undefined, v: 1 }));
      if (o.m && (!v.t || o.t < v.t)) { this.spark(x, y + .6, false); this.objSound(K, 'ev', x); } if (o.t < v.t - 20) v.e = 0; v.t = o.t; if (o.e > v.e) { v.e = o.e; this.objSound(K, 'ev', x); if (O.fuse) this.shake = Math.max(this.shake, .4); }
    });
  }
  objSound(K, when, x) { for (const [n, vol, rate] of F.OBJSOUND[K]?.[when] || []) F.sound.play(n, vol, rate, clamp(x / 14, -.6, .6)); }
  /* prev, s = 지난 상태와 지금 상태, a = 그 사이 위치(0~1), dt = 지난 화면과의 시간 */
  update(prev, s, a, dt, pace = 1) {
    this.time += dt; const T = this.time, out = { mark: [], hits: [], ammo: [] };
    for (let i = 0; i < 2; i++) {
      const p = s.p[i], q = prev.p[i], b = this.b[i], w = b.weapon, same = q.st === p.st && p.t >= q.t && p.t - q.t < 3, tt = (same ? lerp(q.t, p.t, a) : p.t) / 60, jump = Math.abs(p.x - q.x) > 1.5, x = jump ? p.x : lerp(q.x, p.x, a), y = lerp(q.y, p.y, a), wear = B.WEAR[s.kit[i].wear], L = p.len / 60;
      let hid = false, tilt = 0, py = 0, lift = 0, far = false, name = '준비', t = T, key = p.st + ':' + p.mv, fix = null, blend = .1, snd = null; for (const k in this.rings[i]) this.rings[i][k].visible = false;
      if (B.MAG[w]) this.ammo(b, p, s.p[1 - i], w, q.st !== p.st || p.t < q.t, tt);
      if (p.st === ST.준비 && p.rl > 0) { name = '장전'; key = 'load'; t = (1 - p.rl / S.fr(B.MAG[w].load)) * F.WEAPONS[w].moves.장전.len; } else if (p.st === ST.준비) key = 'idle'; else if (p.st === ST.걷기) { name = '걷기'; this.b[i].walk += dt * (p.vx * p.dir > 0 ? 1 : -1) * wear.speed * 1.35; t = ((b.walk % 84) + 84) % 84; key = 'walk'; }
      else if (p.st === ST.점프) { name = '점프'; t = .14 + clamp(tt / .74, 0, 1) * .6; fix = z => ({ ...z, y: 0 }); }
      else if (p.st === ST.공격) { name = S.MV[p.mv]; t = tt; key = 'atk' + p.mv + ':' + (p.t < q.t || q.st !== p.st ? this.act[i] = (this.act[i] | 0) + 1 : this.act[i]); blend = .06; far = (F.WEAPONS[w].moves[name].view || 0) > 4.5; }
      else if (p.st === ST.방어) { name = '막기'; const G = B.GUARD[wear.guard], on = tt >= G.on[0] && tt < G.on[1]; t = Math.min(tt, .1) + Math.max(0, tt - (L - .2)); blend = .05; if (G.dist) { fix = tuck; if (tt < G.on[1] + .05) { tilt = p.gx * p.dir * 360 * clamp(tt / (G.on[1] + .05), 0, 1); py = 1.25; } } else if (G.warp) { hid = on; if (on !== !!this.hid[i]) this.puff(x, 2.4); } else if (G.heal) { fix = z => sip(z, clamp(tt / .16, 0, 1) - clamp((tt - G.at) / .2, 0, 1)); } else if (on || p.con) { if (G.toss && p.con) fix = z => heave(z, Math.sin(clamp((tt - .05) / (L - .05), 0, 1) * Math.PI)); const r = this.rings[i][wear.guard]; if (r.inner) r.inner.rotation.z = -T * 6; r.visible = true; r.position.set(x, 2.5, 1.2); r.rotation.z = wear.guard === '반격' ? T * 5 : T * 1.2; r.scale.setScalar(p.con ? 1.25 : 1); } }
      else if (p.st === ST.버스트) { const u = clamp(tt / .05, 0, 1) - clamp((tt - (L - .16)) / .16, 0, 1); fix = z => boom(z, u); key = 'burst'; blend = .03; lift = .35 * u; }
      else if (p.st === ST.맞음 || p.st === ST.어질) { name = '맞기'; const e = Math.max(.1, L - .2); t = tt < e ? Math.min(tt + .03, .15) : .15 + clamp((tt - e) / .2, 0, 1) * .35; key = 'hurt' + p.seq; blend = .04; if (p.y > .05) { tilt = -clamp(28 + p.y * 14, 0, 70); py = 2; } if (p.st === ST.어질) { t = .16; tilt = Math.sin(T * 7) * 7; } }
      else if (p.st === ST.넘어짐 || p.st === ST.끝) { name = '맞기'; t = .15; key = 'down'; const up = p.st === ST.넘어짐 ? clamp((tt - (L - .22)) / .22, 0, 1) : 0, dn = p.st === ST.끝 ? clamp(tt / .3, 0, 1) : 1; tilt = -88 * dn * (1 - ease(up)); lift = .5 * dn * (1 - up); py = 0; }
      else if (p.st === ST.이김) { name = '점프'; t = (tt * 1.15) % .98; key = 'win'; }
      const ps = b.pose(name, t, key, blend, dt, fix); const want = p.dir * (far ? 1.43 : vis.YAW); b.yaw += (want - b.yaw) * (1 - Math.exp(-dt * 22)); b.out.position.set(x, y + lift, i === this.me ? .02 : 0); { const v = this.sq[i]; v.t += dt * pace; const L = .2 + v.T * .03, u = v.t / L, z = u < 1 ? FEEL.squash[v.T] * this.calm * Math.cos(u * 7) * (1 - u) : 0; b.piv.scale.set(1 + z * .6, 1 - z, 1 + z * .6); if (s.hs > 0 && v.t < .4) b.out.position.x += Math.sin(T * 95) * FEEL.jit[v.T] * this.calm; const lit = this.time - v.lit; b.glow(lit < .08 ? .28 * this.calm : 0); } b.piv.position.y = py; b.ch.root.position.y = -py;
      /* 넘어지거나 구를 때는 옆으로 보면서 돌게 */
      this.hid[i] = hid; const flatYaw = Math.abs(tilt) > 1 ? p.dir * Math.PI / 2 : b.yaw; b.out.rotation.y = flatYaw; b.piv.rotation.x = tilt * D; b.ch.root.rotation.y = b.yaw - flatYaw; b.out.visible = !hid && !(p.inv > 0 && p.st !== ST.공격 && p.st !== ST.방어 && p.st !== ST.버스트 && (T * 20 | 0) % 3 === 0);
      b.sh.visible = !hid; b.sh.position.set(x, .02, 0); b.sh.scale.setScalar(1 / (1 + y * .25)); this.sounds(s, i, name, p, dt, t); out.mark.push([x, y + (p.st === ST.넘어짐 || p.st === ST.끝 ? 1.9 : py === 1.25 ? 3.6 : 5.45)]); if (B.MAG[w]) { out.ammo[i] = [x - p.dir * 1.35, y + 3.2, -p.dir]; this.reload(i, p, s.f, x); }
      if (p.seq !== this.seq[i]) { if (p.seq > this.seq[i] && this.once('seq' + i, p.seq, s.f, p.dk + ':' + p.dm)) { const ko = p.hp <= 0, n = tierOf(p), o = s.p[1 - i], d = x === o.x ? -p.dir : x > o.x ? 1 : -1, pan = clamp(x / 14, -.6, .6), quick = this.time - this.sq[i].last < QUICK; if (p.dk === 2 && !ko) this.blocked(x, y + 2.9, d); else if (p.dk !== 7) { this.impact(i, x - d * .45, y + 2.9, p.vx ? Math.sign(p.vx) : d, n, p.dk === 4 || p.dk === 9 || p.dk === 10 || p.dk === 13 ? '삼선 슬리퍼' : this.b[1 - i].k ? '우유' + Math.max(0, this.b[1 - i].k[this.b[1 - i].k.land[1] === undefined ? 'a' : 'b']) : this.b[1 - i].weapon, y < .6); if (!quick || ko) this.thud(n, ko, pan); } out.hits.push({ i, x, y: y + 5, dm: p.dm, kind: p.dk, n: p.dk === 2 || p.dk === 7 ? 0 : n, combo: p.combo }); this.pitch = 1 + Math.min(6, Math.max(0, p.combo - 1)) * .025; this.hitSound(s, 1 - i, p.dk); } this.seq[i] = p.seq; }
      { const bu = p.st === ST.버스트; if (bu !== !!this.bu[i]) { this.bu[i] = bu; if (bu && this.once('bu' + i, 1, s.f)) { this.boom(x, y + 2.7, clamp(x / 14, -.6, .6)); out.hits.push({ i, x, y: y + 6.6, dm: '', kind: 13, n: 3, combo: 0 }); } } }
      if (p.pr !== this.pr[i]) { this.pr[i] = p.pr; if (p.pr && this.once('pr' + i, 1, s.f)) { this.spark(x + p.dir * 1.5, y + 3, true); this.shake = Math.max(this.shake, .16); out.hits.push({ i, x, y: y + 5, dm: '', kind: 8, n: 2, combo: 0 }); F.sound.play('깡', 1, 1.3, clamp(x / 14, -.6, .6)); } }
      if (p.ze !== this.ze[i]) { const z = B.setOf(w, s.kit[i].wear); if (z && p.ze > this.ze[i] && this.once('ze' + i, p.ze, s.f)) { out.hits.push({ i, x, y: y + 6.3, dm: z.say + (z.heal ? ` +${z.heal}` : ''), kind: 12, n: 0, combo: 0 }); for (let j = 0; j < 4; j++) this.add(z.heal ? '더하기' : '별', { L: .6, x: x + (j - 1.5) * .6, y: y + 3.6 + (j % 2) * .7, vy: 2.6, s: z.heal ? .9 : .5, up: 1 }); F.sound.play('번쩍', .35, 1.35, clamp(x / 14, -.6, .6)); } this.ze[i] = p.ze; }
      if (p.hl > this.hl[i] && this.once('hl' + i, p.hl, s.f)) { out.hits.push({ i, x, y: y + 5, dm: Math.round((p.hl - this.hl[i]) * 10) / 10, kind: 11, n: 1, combo: 0 }); for (let j = 0; j < 6; j++) this.fx.push({ o: this.prop('더하기'), t: 0, L: .8, x: x + ((j % 3) - 1) * .8, y: y + 1.4 + (j % 2) * 1.2, vx: 0, vy: 3 + j * .3, s: 1.1, up: 1 }); F.sound.play('꿀꺽', 1, 1, clamp(x / 14, -.6, .6)); } this.hl[i] = p.hl;
      if (p.st === ST.어질) this.stars(i, x); else if (this.dz?.[i]) this.dz[i].forEach(o => o.visible = false);
    }
    this.things(prev, s, a);
    this.fx = this.fx.filter(e => { e.t += dt * pace; if (e.t >= e.L) { scene.remove(e.o); return false; } const k = e.t / e.L; const ey = e.y + e.vy * e.t - (e.g || 0) * e.t * e.t / 2; e.o.position.set(e.x + e.vx * e.t, e.g ? Math.max(.12, ey) : ey, e.z || 1.3); e.o.rotation.set(e.spin ? e.t * e.spin * .7 : 0, 0, e.pop ? e.rot || 0 : e.still || e.up || e.grow ? 0 : e.t * (e.spin || 8)); const es = e.s * (e.grow ? lerp(.5, e.grow, 1 - (1 - k) ** 2) : e.pop ? (k < .35 ? lerp(.7, 1.12, k / .35) : lerp(1.12, .25, (k - .35) / .65)) : e.still ? 1 + k : 1 - k * .8); e.o.scale.set(es * (e.flip || 1), es, es); return true; });
    /* 카메라: 둘 사이를 따라가고, 멀어지거나 큰 기술이면 물러남 */
    const x0 = lerp(prev.p[0].x, s.p[0].x, a), x1 = lerp(prev.p[1].x, s.p[1].x, a), ult = s.p.find(p => p.st === ST.공격 && p.mv === 3), tall = ult ? F.WEAPONS[this.kits[s.p.indexOf(ult)].weapon].moves.필살기.tall || 0 : 0, hi = Math.max(0, Math.max(s.p[0].y, s.p[1].y) - 1.6);
    const low = s.p.some(p => p.st === ST.넘어짐 || p.st === ST.끝 || p.y > .4 && p.st === ST.맞음) ? 4 : 0, h = Math.max(9.2 + hi * .7, (Math.abs(x1 - x0) + 4.4 + low) * .75, tall ? (tall + 1.6) / .8 : 0), half = h * 4 / 3 / 2, lim = Math.max(0, B.RULE.stage + 2.6 + low * .7 - half), cx = clamp((x0 + x1) / 2, -lim, lim), k = 1 - Math.exp(-dt * 9); this.cam[0] += (cx - this.cam[0]) * k; this.cam[1] += (h / HK - this.cam[1]) * k; this.shake *= Math.exp(-dt * 12); const sx = Math.sin(T * 71) * this.shake, sy = Math.cos(T * 83) * this.shake, H = this.cam[1] * HK, cy = H * .27; this.kick *= Math.exp(-dt * 13); this.zoom *= Math.exp(-dt * 7); const kx = sx + this.kick; cam.position.set(this.cam[0] + kx, cy + 1 + sy, this.cam[1] * (1 - this.zoom)); cam.lookAt(this.cam[0] + kx, cy + sy, 0);
    dark.material.opacity += ((s.fz > 0 ? .62 : 0) - dark.material.opacity) * (1 - Math.exp(-dt * 14)); draw(); out.mark = out.mark.map(m => toScreen(m[0], m[1])); { const u = Math.abs(toScreen(0, 1)[1] - toScreen(0, 0)[1]); out.ammo = out.ammo.map(m => [...toScreen(m[0], m[1]), m[2], u]); } for (const e of out.hits) [e.sx, e.sy] = toScreen(e.x, e.y); return out;
  }
  /* 장전 시작과 끝 소리 */
  reload(i, p, f, x) { const r = p.rl > 0, was = (this.rl ||= [false, false])[i]; if (r === was) return; this.rl[i] = r; if (!this.once('rl' + i + r, 1, f)) return; const pan = clamp(x / 14, -.6, .6); if (r) { F.sound.play('덜컹', .6, 1.1, pan); F.sound.play('달그락', .8, 1, pan); } else if (p.st !== ST.공격) F.sound.play('걸쇠', .9, 1.2, pan); }
  stars(i, x) { this.dz ||= []; const L = this.dz[i] ||= [0, 1, 2, 3].map(() => { const o = this.prop('별'); this.own = [...(this.own || []), o]; return o; }); L.forEach((o, k) => { const a = this.time * 5 + k * 1.571; o.visible = true; o.position.set(x + Math.cos(a) * 1.1, 5.2 + Math.sin(a * 2) * .1, Math.sin(a) * .8 + .3); o.scale.setScalar(.6); }); }
  /* 휘두르는 소리는 동작 시간대로, 맞는 소리는 진짜 맞았을 때 */
  sounds(s, i, name, p, dt, t) { const n = this.b[i], pan = clamp(p.x / 14, -.6, .6), k = n.key; if (n.sk !== k) { n.sk = k; n.st = -1; } if (name === '걷기') { n.wt = (n.wt || 0) + dt; F.sound.act(n.weapon, '걷기', n.wt - dt, n.wt, { pan }); return; } if (name === '준비' || name === '맞기' || name === '장전') return; if (t > n.st) { F.sound.act(n.weapon, name, n.st, t, { hit: false, pan, k: n.k }); n.st = t; } }
  hitSound(s, a, kind) { if (kind === 9) { const n = clamp(s.p[1 - a].x / 14, -.6, .6); F.sound.play('휙3', .9, .8, n); F.sound.play('쿵', 1, 1, n); F.sound.play('퍽', 1, .85, n); return; } if (kind === 13) return void F.sound.play('퍽', 1, .8, clamp(s.p[1 - a].x / 14, -.6, .6)); if (kind >= 5) { const k = kind === 10 ? '되돌림' : kind === 6 ? '국' : kind === 7 ? '거품' : Object.values(B.MOVES[this.b[a].weapon]).map(m => m.put?.k).find(k => k && B.OBJ[k].slot); return this.objSound(k, 'hit', s.p[1 - a].x); } const p = s.p[a], w = this.b[a].weapon, pan = clamp(p.x / 14, -.6, .6); if (kind === 4) { F.sound.play('팡', 1, .8, pan); F.sound.play('퍽', 1, .9, pan); return; } if (kind === 2) { F.sound.play('툭', .9, .8, pan); for (const e of F.SOUNDS[this.b[1 - a].weapon].막기 || []) if (e[1] !== '옷') F.sound.play(e[1], e[2], e[3] * 1.1, pan); return; } /* 막은 쪽 무기 소리 */ const L = (F.SOUNDS[w][S.MV[p.mv]] || []).filter(e => e[4] === 1 && (e[5] === undefined || e[5] === (e[6] ? p.mk2 : p.mk))), t = p.t / 60; if (!L.length) return; const n = L.reduce((x, y) => Math.abs(y[0] - t) < Math.abs(x[0] - t) ? y : x)[0]; for (const e of L) if (Math.abs(e[0] - n) < .035) F.sound.play(e[1], e[2], e[3] * (this.pitch || 1), pan); }
  dispose() { this.slots.forEach(v => { if (v) { scene.remove(v.g.root); v.g.dispose(); } }); this.b.forEach(b => b.dispose()); this.fx.forEach(e => scene.remove(e.o)); (this.own || []).forEach(o => scene.remove(o)); for (const r of this.rings) for (const k in r) { scene.remove(r[k]); r[k].geometry.dispose(); r[k].material.dispose(); } this.mk.dispose(); dark.material.opacity = 0; }
}

/* ---------- 꾸미기 화면 ---------- */
class Maker {
  constructor() { this.yaw = vis.YAW; this.goal = null; this.anim = '준비'; this.t = 0; this.cam = null; }
  set(look, weapon) { const o = this.b; this.b = new Body(look, weapon); if (o) { this.b.cur = o.cur; this.b.key = o.key; o.dispose(); } }
  take(w) { this.b.arm2(w); this.mi = 0; this.play('준비'); }
  /* 우유는 꾸미기 화면에서도 차례로 나가고, 다 던지면 장전함 */
  load(a) { const g = B.MAG[this.b.weapon]; if (!g) return this.b.k = undefined; if (a === '필살기') this.mi = 0; this.b.k = { i: a === '장전' ? 4 : this.mi | 0, a: this.mi | 0, b: (this.mi | 0) + 1 < g.n ? (this.mi | 0) + 1 : -1, land: [] }; }
  play(a) { if (a !== '준비' && a !== '장전' && this.mi >= 4) this.mi = 0; this.anim = a; this.t = 0; this.load(a); this.n = (this.n | 0) + 1; this.h?.(); }
  update(dt) {
    const b = this.b, W = F.WEAPONS[b.weapon], m = W.moves[this.anim], was = this.t || -1; this.t += dt; F.sound.act(b.weapon, this.anim, was, this.t, { k: b.k }); { const u = B.MAG[b.weapon] && B.MOVES[b.weapon][this.anim]?.use; if (u && was < u[0] && this.t >= u[0]) b.k.i = this.mi = Math.min(4, (this.mi | 0) + u[1]); if (this.anim === '장전') b.k.fill = Math.min(1, this.t / m.len); }
    const p = b.pose(this.anim, this.t, this.anim + (this.n | 0), .13, dt); if (p.done && this.t > p.len + .12) { if (this.anim === '장전') this.mi = 0; this.play(this.mi >= 4 ? '장전' : '준비'); }
    if (this.goal !== null) { this.yaw += (this.goal - this.yaw) * .18; if (Math.abs(this.goal - this.yaw) < .004) this.goal = null; } b.out.rotation.y = this.yaw; const mv = p.move || 0; b.out.position.set(Math.sin(this.yaw) * mv, 0, Math.cos(this.yaw) * mv); b.sh.position.set(b.out.position.x, .02, b.out.position.z);
    const v = m?.view || 3.7, side = Math.abs(Math.sin(this.yaw)), w = lerp(4.6, v + 2, side), d = Math.max(12.6, w / HK, (m?.tall || 0) / (HK * .92)), x = Math.sin(this.yaw) * (v - 1.5) / 2; this.cam ||= [x, d]; const k = this.anim === '준비' ? .08 : .2; this.cam[0] += (x - this.cam[0]) * k; this.cam[1] += (d - this.cam[1]) * k; const y = this.cam[1] * .2493 * .9; cam.position.set(this.cam[0], y + .85, this.cam[1]); cam.lookAt(this.cam[0], y, 0); draw();
  }
  show(on) { this.b.out.visible = this.b.sh.visible = on; }
}

/* 고르기 칸에 들어가는 작은 그림 */
let TR, ts, tc; const cache = new Map();
function thumb(l, kind, w) {
  const k = kind + (w || '') + JSON.stringify(l); if (cache.has(k)) return cache.get(k);
  if (!TR) { TR = new THREE.WebGLRenderer({ canvas: document.createElement('canvas'), antialias: false, alpha: true, preserveDrawingBuffer: true }); TR.setSize(96, 96, false); ts = new THREE.Scene(); lights(ts); tc = new THREE.PerspectiveCamera(20, 1, .1, 60); }
  const c = F.toThree(THREE, l), a = kind === 'gun' && F.gear(THREE, c, w), p = a ? F.act(w, '준비', 0, c.off) : F.pose(kind === 'body' ? '준비' : '서기', 0); c.apply(p); if (a) a.update(p); c.root.rotation.y = kind === 'face' ? 0 : kind === 'body' || a ? 1.25 : .5; ts.add(c.root); const y = c.joints.hips.position.y + 2.18;
  if (a) { tc.position.set(.75, 2.7, 16.5); tc.lookAt(.75, 2.55, 0); } else if (kind === 'body') { tc.position.set(0, 2.6, 15.5); tc.lookAt(0, 2.4, 0); } else if (kind === 'face') { tc.position.set(0, y - .08, 3); tc.lookAt(0, y - .08, 0); } else { tc.position.set(0, y + .12, 4.1); tc.lookAt(0, y + .05, 0); }
  TR.render(ts, tc); const u = TR.domElement.toDataURL(); ts.remove(c.root); if (a) a.dispose(); c.dispose(); cache.set(k, u); if (cache.size > 400) cache.delete(cache.keys().next().value); return u;
}
g.VIEW = { setup, setMode, size, Fight, Maker, thumb, get info() { return { calls: R.info.render.calls, tris: R.info.render.triangles, geo: R.info.memory.geometries, dots: [RT.width, RT.height], mode, scene, cam, frame: fr }; } };
})(typeof globalThis !== 'undefined' ? globalThis : window);
