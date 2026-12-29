/* ============================================================
   싸움 규칙. 화면과 네트워크를 전혀 모르고, 상태 + 두 사람 입력 -> 다음 상태(1/60초)만 계산함.
   두 기기에서 똑같은 결과가 나와야 해서 더하기, 곱하기 같은 기본 계산만 씀(Math.sin, Math.random 금지).
   SIM.create([{weapon, wear}, {weapon, wear}]) / SIM.step(상태, 입력0, 입력1) / SIM.clone / SIM.hash
   ============================================================ */
(function (g) {
'use strict';
const { RULE: R, WEAR, GUARD, ESCAPE, MOVES } = g.BAL, FPS = 60, DT = 1 / FPS;
const KEY = { L: 1, R: 2, U: 4, D: 8, A: 16, S: 32, G: 64, X: 128 };
const ST = { 준비: 0, 걷기: 1, 점프: 2, 공격: 3, 방어: 4, 맞음: 5, 넘어짐: 6, 어질: 7, 끝: 8, 이김: 9 };
const MV = ['기본', '기술1', '기술2', '필살기'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, fr = s => Math.round(s * FPS);
const FIELDS = ['x', 'y', 'vx', 'vy', 'dir', 'hp', 'g', 'st', 't', 'len', 'mv', 'mask', 'con', 'sc', 'ms', 'inv', 'c1', 'c2', 'cg', 'combo', 'buf', 'bt', 'jb', 'pi', 'dn', 'air', 'win', 'seq', 'dm', 'dk', 'gx', 'ce'];
const TOP = ['f', 'ph', 'pt', 'round', 'hs', 'fz', 'fw', 'last', 'over'];

/* 동작이 앞으로 가는 거리. weapons3d.js의 slide와 같은 식 */
function slide(track, t) {
  if (!track) return 0; let i = 0; while (i < track.length - 2 && t > track[i + 1][0]) i++;
  const [a, b] = [track[i], track[i + 1]], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * (k * k * (3 - 2 * k));
}
const TRACK = (w, m) => g.SIM_TRACKS?.[w]?.[m];

function fighter(i) { const o = {}; for (const k of FIELDS) o[k] = 0; o.dir = i ? -1 : 1; o.x = (i ? 1 : -1) * R.startGap; o.sc = 1; o.ms = 1; return o; }
function create(kit) {
  const s = { kit: kit.map(k => ({ weapon: MOVES[k.weapon] ? k.weapon : '교과서', wear: WEAR[k.wear] ? k.wear : '교복' })), p: [fighter(0), fighter(1)] };
  for (const k of TOP) s[k] = 0; s.round = 1; s.last = -1; s.over = -1; s.p.forEach((p, i) => p.hp = WEAR[s.kit[i].wear].hp); return s;
}
const clone = s => ({ ...s, p: [{ ...s.p[0] }, { ...s.p[1] }] });
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
function hash(s) { let h = 2166136261; const put = v => { f64[0] = v + 0; for (const x of u32) h = Math.imul(h ^ x, 16777619); }; for (const k of TOP) put(s[k]); for (const p of s.p) for (const k of FIELDS) put(p[k]); return h >>> 0; }

const free = p => p.st === ST.준비 || p.st === ST.걷기;
function set(p, st, len = 0) { p.st = st; p.t = 0; p.len = len; }
function reset(s) {
  s.p = s.p.map((o, i) => { const n = fighter(i); n.hp = WEAR[s.kit[i].wear].hp; n.g = o.g; n.win = o.win; n.seq = o.seq; n.pi = o.pi; return n; });
  s.ph = 0; s.pt = 0; s.round++; s.hs = 0; s.fz = 0; s.last = -1;
}

/* 맞는 도중에 방어를 쓸 수 있는지 */
function escape(s, i) { const p = s.p[i], q = s.p[1 - i]; return p.st === ST.맞음 && !p.air && !p.ce && p.t >= fr(ESCAPE.wait) && !(q.st === ST.공격 && q.mv === 3 && q.con); }
function guard(s, i, dirKey) { const p = s.p[i], G = GUARD[WEAR[s.kit[i].wear].guard]; set(p, ST.방어, fr(G.len)); p.cg = fr(G.cool); p.con = 0; p.buf = 0; p.bt = 0; p.gx = dirKey || -p.dir; p.vx = 0; }

function begin(s, i, mv) {
  const p = s.p[i], q = s.p[1 - i], w = s.kit[i].weapon, m = MOVES[w][MV[mv]], d = (q.x - p.x) * (q.x > p.x ? 1 : -1);
  if (!p.air && q.x !== p.x) p.dir = q.x > p.x ? 1 : -1;
  set(p, ST.공격, fr(m.end)); p.mv = mv; p.mask = 0; p.con = 0; p.sc = 1; p.ms = 1; p.buf = 0; p.bt = 0;
  if (m.chase) { const tr = TRACK(w, MV[mv]), k = (d + m.chase[0]) / tr[tr.length - 1][1]; if (k <= m.chase[1]) p.ms = k; }
  if (mv === 1) p.c1 = fr(m.cool); if (mv === 2) p.c2 = fr(m.cool);
  if (mv === 3) { p.g = 0; s.fz = fr(m.freeze); s.fw = 1 - i; p.inv = Math.max(p.inv, s.fz + 4); }
}

/* 맞음 처리. a = 때린 쪽 번호 */
function strike(s, a, h) {
  const p = s.p[a], v = s.p[1 - a], safe = v.inv > 0 || v.st === ST.넘어짐 || v.st === ST.끝 || (v.dn && v.combo > R.comboDown && !p.con); if (safe) return 0;
  let cut = 1, armor = false;
  if (v.st === ST.방어) {
    const G = GUARD[WEAR[s.kit[1 - a].wear].guard], on = v.t >= fr(G.on[0]) && v.t < fr(G.on[1]);
    if (on && G.dist) return 0;
    if (on && G.dmg) { /* 반격 */
      v.con = 1; v.inv = Math.max(v.inv, 22); v.g = Math.min(R.gaugeMax, v.g + 10); s.hs = Math.max(s.hs, 9);
      const d = (v.x - p.x) * p.dir; if (d < 4.6 && p.inv <= 0) { v.dir = p.x > v.x ? 1 : -1; const esc = v.ce > fr(ESCAPE.cool - G.len); land(s, 1 - a, { dmg: G.dmg, stun: esc ? .3 : G.stun, kx: G.kx, ky: esc ? 0 : G.ky }, esc ? G.dmg * ESCAPE.hit : G.dmg, 4); } return 2;
    }
    if (on && G.cut) { cut = G.cut; armor = true; }
  }
  if (!p.con) { let k = 1; for (let i = 0; i < v.combo; i++) k *= R.comboCut; p.sc = Math.max(R.comboMin, k); v.combo++; }
  if (h.far) { const [n, f, m] = h.far, d = Math.abs(v.x - p.x); cut *= d <= n ? 1 : d >= f ? m : 1 - (1 - m) * (d - n) / (f - n); }
  p.con = 1; land(s, a, h, h.dmg * p.sc * cut, armor ? 2 : h.dizzy ? 3 : 1, armor); return 1;
}
function land(s, a, h, dmg, kind, armor) {
  const p = s.p[a], v = s.p[1 - a]; dmg = Math.min(v.hp, Math.round(dmg * 10) / 10);
  v.hp = Math.round((v.hp - dmg) * 10) / 10; v.seq++; v.dm = dmg; v.dk = kind;
  if (!(p.st === ST.공격 && p.mv === 3)) p.g = Math.min(R.gaugeMax, p.g + dmg * R.gaugeHit); v.g = Math.min(R.gaugeMax, v.g + dmg * R.gaugeHurt);
  s.hs = Math.max(s.hs, dmg >= 14 ? 11 : dmg >= 8 ? 7 : 4);
  if (v.hp <= 0) { set(v, ST.끝); v.vx = p.dir * (h.kx < 0 ? -7 : 7); v.vy = 10; v.air = 1; s.hs = 16; return; }
  if (armor) return;
  const dir = p.dir, air = v.y > 0 || v.air;
  v.vx = dir * h.kx; let up = h.ky || 0; if (air && up < 5) up = 5; if (v.combo >= R.comboDown && up < 7) up = 7; if (up) { v.vy = up; v.air = 1; }
  if (v.x < p.x) v.dir = 1; else if (v.x > p.x) v.dir = -1;
  const dn = h.down || air || v.combo >= R.comboDown ? 1 : 0;
  set(v, h.dizzy && !air ? ST.어질 : ST.맞음, fr(h.stun)); v.dn = dn; if (v.buf !== 5) { v.buf = 0; v.bt = 0; } /* 맞기 직전에 누른 방어는 살려 둠 */
}

/* 이번 프레임에 맞는지. 시간이 겹치고 범위가 닿으면 한 번만 맞음 */
function reach(s, a) {
  const p = s.p[a], v = s.p[1 - a]; if (p.st !== ST.공격) return -1;
  const m = MOVES[s.kit[a].weapon][MV[p.mv]], t = p.t * DT, tr = TRACK(s.kit[a].weapon, MV[p.mv]);
  for (let i = 0; i < m.hits.length; i++) {
    const h = m.hits[i]; if (p.mask & (1 << i) || t < h.t || t >= h.t + h.d || (h.once && p.con)) continue;
    let x0, x1, y0, y1; if (h.fly) { const k = (t - h.t) / h.d, c = h.fly[0] + (h.fly[1] - h.fly[0]) * k, y = h.fy[0] + (h.fy[1] - h.fy[0]) * k; x0 = c - h.fly[2]; x1 = c + h.fly[2]; y0 = y - h.fy[2]; y1 = y + h.fy[2]; } else { [x0, x1] = h.x; [y0, y1] = h.y; }
    const d = (v.x - p.x) * p.dir, dy = v.y - p.y; if (d + R.body < x0 || d - R.body > x1 || dy + R.tall < y0 || dy > y1) continue;
    return i;
  }
  return -1;
}

function control(s, i, inp) {
  const p = s.p[i], q = s.p[1 - i], W = WEAR[s.kit[i].wear], w = s.kit[i].weapon, edge = inp & ~p.pi; p.pi = inp;
  const dirKey = (inp & KEY.R ? 1 : 0) - (inp & KEY.L ? 1 : 0);
  if (edge & KEY.X) { p.buf = 4; p.bt = fr(R.buffer); } else if (edge & KEY.S) { p.buf = inp & (KEY.L | KEY.R | KEY.D | KEY.U) ? 3 : 2; p.bt = fr(R.buffer); } else if (edge & KEY.G) { p.buf = 5; p.bt = fr(R.buffer); } else if (edge & KEY.A) { p.buf = 1; p.bt = fr(R.buffer); }
  if (edge & KEY.U && p.buf !== 3) p.jb = fr(R.buffer);
  if (s.hs > 0) return;
  if (p.buf === 5 && p.bt > 0 && escape(s, i)) { if (q.x !== p.x) p.dir = q.x > p.x ? 1 : -1; guard(s, i, dirKey); p.ce = fr(ESCAPE.cool); p.dn = 0; return; }
  const ground = !p.air;
  if (free(p) || (p.st === ST.공격 && p.con && p.mv === 0 && ground && p.t >= fr(MOVES[w].기본.chain ?? 9))) {
    const chain = p.st === ST.공격;
    if (!chain && q.x !== p.x) p.dir = q.x > p.x ? 1 : -1;
    if (p.bt > 0) {
      if (p.buf === 4 && p.g >= R.gaugeMax) return begin(s, i, 3);
      if (p.buf === 3 && !p.c2) return begin(s, i, 2);
      if (p.buf === 2 && !p.c1) return begin(s, i, 1);
      if (p.buf === 1 && !chain) { begin(s, i, 0); if (dirKey === p.dir) p.vx = p.dir * R.stepIn; else p.vx = 0; return; }
      if (p.buf === 5 && !p.cg && !chain) return guard(s, i, dirKey);
    }
    if (chain) return;
    if (p.jb > 0) { p.jb = 0; set(p, ST.점프); p.air = 1; p.vy = R.jump; p.vx = dirKey * R.airWalk * W.speed; return; }
    if (dirKey) { if (p.st !== ST.걷기) set(p, ST.걷기); p.vx = dirKey * (dirKey === p.dir ? R.walk : R.back) * W.speed; } else { if (p.st !== ST.준비) set(p, ST.준비); p.vx = 0; }
  } else if (p.st === ST.점프) {
    if (p.bt > 0 && p.buf === 1) { const vx = p.vx, d = q.x > p.x ? 1 : -1; p.dir = d; begin(s, i, 0); p.vx = vx; return; }
    p.vx += (dirKey * R.airWalk * W.speed - p.vx) * .08;
  }
}

function move(s, i) {
  const p = s.p[i], w = s.kit[i].weapon, W = WEAR[s.kit[i].wear]; p.t++;
  for (const k of ['inv', 'c1', 'c2', 'cg', 'ce', 'bt', 'jb']) if (p[k] > 0) p[k]--;
  if (p.st === ST.공격) {
    const m = MOVES[w][MV[p.mv]], tr = TRACK(w, MV[p.mv]);
    if (tr) p.x += (slide(tr, p.t * DT) - slide(tr, (p.t - 1) * DT)) * p.ms * p.dir;
    if (!p.air && p.t > fr(R.stepTime)) p.vx = 0;
    if (p.t >= p.len && !p.air) set(p, ST.준비);
  } else if (p.st === ST.방어) {
    const G = GUARD[W.guard]; if (G.dist) { const n = fr(G.on[1]); p.vx = p.t <= n ? p.gx * G.dist / n * FPS : 0; } if (p.t >= p.len) { set(p, ST.준비); p.vx = 0; p.combo = 0; }
  } else if (p.st === ST.맞음 || p.st === ST.어질) {
    if (!p.air) p.vx *= .87; if (p.t >= p.len && !p.air) { if (p.dn) set(p, ST.넘어짐, fr(R.downTime)); else { set(p, ST.준비); p.combo = 0; } p.dn = 0; p.vx = 0; }
  } else if (p.st === ST.넘어짐) { p.vx = 0; if (p.t >= p.len) { set(p, ST.준비); p.inv = fr(R.wakeSafe); p.combo = 0; } } else if (p.st === ST.끝 && !p.air) p.vx *= .85;
  if (p.air) { p.vy -= R.gravity * DT; p.y += p.vy * DT; if (p.y <= 0 && p.vy < 0) { p.y = 0; p.vy = 0; p.air = 0; if (p.st === ST.점프) { set(p, ST.준비); p.vx = 0; } else if (p.st === ST.공격 && p.mv === 0) { set(p, ST.준비); p.vx = 0; } } }
  p.x += p.vx * DT;
}
function space(s) {
  const [a, b] = s.p, S = R.stage, pass = [0, 1].some(i => s.p[i].st === ST.공격 && MOVES[s.kit[i].weapon][MV[s.p[i].mv]].chase) || s.p.some(p => p.st === ST.넘어짐 || p.st === ST.끝), roll = s.p.some((p, i) => p.st === ST.방어 && WEAR[s.kit[i].wear].guard === '구르기');
  const wall = () => { a.x = clamp(a.x, -S, S); b.x = clamp(b.x, -S, S); }; wall();
  const gap = b.x - a.x, w = Math.abs(gap), sg = gap === 0 ? 1 : gap > 0 ? 1 : -1;
  if (w > R.maxGap) { const e = (w - R.maxGap) / 2 * sg; a.x += e; b.x -= e; }
  if (!pass && !roll && w < R.body * 2 && Math.abs(a.y - b.y) < 3) { const e = Math.min((R.body * 2 - w) / 2, .14); a.x -= e * sg; b.x += e * sg; wall(); }
}

function step(s, i0, i1) {
  s.f++; const inp = [i0 | 0, i1 | 0];
  if (s.ph === 0) { s.p.forEach((p, i) => { p.pi = inp[i]; p.t++; }); if (++s.pt >= fr(R.readyTime)) { s.ph = 1; s.pt = 0; } return s; }
  if (s.ph === 3) { s.pt++; s.p.forEach(p => p.t++); return s; }
  if (s.ph === 1) for (let i = 0; i < 2; i++) if (s.fz > 0 && s.fw === i) { const p = s.p[i], pi = p.pi; p.pi = inp[i]; if (inp[i] & ~pi & KEY.G) { p.buf = 5; p.bt = fr(R.buffer); } } else control(s, i, inp[i]);
  if (s.hs > 0) { s.hs--; return s; }
  for (let i = 0; i < 2; i++) if (!(s.fz > 0 && s.fw === i)) move(s, i);
  if (s.fz > 0) s.fz--;
  space(s);
  if (s.ph === 1) {
    /* 동시에 때리면 둘 다 맞음 */
    const hit = [reach(s, 0), reach(s, 1)], snap = s.p.map(p => [p.st, p.mv]);
    for (let a = 0; a < 2; a++) if (hit[a] >= 0) { const p = s.p[a], h = MOVES[s.kit[a].weapon][MV[snap[a][1]]].hits[hit[a]]; p.mask |= 1 << hit[a]; const con = p.con; strike(s, a, h); if (hit[1 - a] >= 0 && s.p[a].st !== ST.공격) p.con = con; }
    const dead = s.p.map(p => p.hp <= 0);
    if (dead[0] || dead[1]) { s.ph = 2; s.pt = 0; s.last = dead[0] && dead[1] ? 2 : dead[0] ? 1 : 0; if (s.last < 2) s.p[s.last].win++; }
  } else if (s.ph === 2) {
    s.pt++; if (s.last < 2) { const p = s.p[s.last]; if (free(p) || (p.st === ST.점프 && !p.air)) set(p, ST.이김); if (free(p)) p.vx = 0; }
    if (s.pt >= fr(R.roundEnd)) { const w = s.p.findIndex(p => p.win >= R.roundsToWin); if (w >= 0) { s.over = w; s.ph = 3; s.pt = 0; } else reset(s); }
  }
  return s;
}
g.SIM = { escape, create, step, clone, hash, KEY, ST, MV, FPS, slide, TRACK, fr };
})(typeof globalThis !== 'undefined' ? globalThis : window);
