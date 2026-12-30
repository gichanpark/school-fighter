/* ============================================================
   싸움 규칙. 화면과 네트워크를 전혀 모르고, 상태 + 두 사람 입력 -> 다음 상태(1/60초)만 계산함.
   두 기기에서 똑같은 결과가 나와야 해서 더하기, 곱하기 같은 기본 계산만 씀(Math.sin, Math.random 금지).
   SIM.create([{weapon, wear}, {weapon, wear}]) / SIM.step(상태, 입력0, 입력1) / SIM.clone / SIM.hash
   ============================================================ */
(function (g) {
'use strict';
const { RULE: R, WEAR, GUARD, BURST, MOVES, MAG, OBJ, setOf } = g.BAL, FPS = 60, DT = 1 / FPS;
const KEY = { L: 1, R: 2, U: 4, D: 8, A: 16, S: 32, G: 64, X: 128 };
const ST = { 준비: 0, 걷기: 1, 점프: 2, 공격: 3, 방어: 4, 맞음: 5, 넘어짐: 6, 어질: 7, 끝: 8, 이김: 9, 버스트: 10 };
const MV = ['기본', '기술1', '기술2', '필살기'];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, fr = s => Math.round(s * FPS);
const FIELDS = ['x', 'y', 'vx', 'vy', 'dir', 'hp', 'g', 'st', 't', 'len', 'mv', 'mask', 'con', 'sc', 'ms', 'inv', 'c1', 'c2', 'cg', 'combo', 'buf', 'bt', 'jb', 'pi', 'dn', 'air', 'win', 'seq', 'dm', 'dk', 'gx', 'ce', 'pr', 'hl', 'cr', 'zt', 'zn', 'ze', 'mi', 'mk', 'mk2', 'rl', 'hn', 'ht', 'bh', 'bu'];
/* 차례로 바뀌는 무기(balance.js의 MAG): mi 다음에 쓸 것(n이면 빈 것), mk mk2 지금 동작이 쓰는 첫째와 둘째(없으면 -1), rl 장전이 끝날 때까지 */
/* hn 이어서 맞은 동작 수(풀려나도 이어짐), ht 마지막으로 맞은 뒤 시간. RULE.pushMax를 넘으면 안 밀리고 안 굳음 */
/* 버스트: ce 다시 쓰기까지, bh 맞기 시작한 뒤 시간, bu 눌렀는지 */
/* 세트 효과: zt 남은 시간, zn 이번 판에 쓴 양, ze 효과가 나온 횟수(화면용). 짝과 숫자는 balance.js의 SETS. kit에 noset이 있으면 끔(승률 재기용) */
const NONE = {}, zet = (s, i) => { const k = s.kit[i]; return !k.noset && setOf(k.weapon, k.wear) || NONE; };
/* 남는 물건 칸: 0~3은 사람마다 2개(바닥, 나머지), 4와 5는 사람마다 되튕긴 것. k 종류(0 없음), t 생긴 뒤 시간, d 앞쪽 방향, n 맞힌 횟수나 벽에 튕긴 횟수, hc 다시 맞을 때까지, e 일이 생긴 횟수(소리용), w 벽에 튕긴 횟수, m 되튕긴 것의 피해 */
const KIND = ['', ...Object.keys(OBJ)], OF = ['k', 't', 'x', 'y', 'vx', 'vy', 'd', 'n', 'hc', 'e', 'w', 'm'];
const blank = () => { const o = {}; for (const k of OF) o[k] = 0; return o; };
const OWN = j => j < 4 ? j >> 1 : j - 4; /* 물건 칸의 주인 */
const TOP = ['f', 'ph', 'pt', 'round', 'hs', 'fz', 'fw', 'last', 'over'];

/* 동작이 앞으로 가는 거리. weapons3d.js의 slide와 같은 식 */
function slide(track, t) {
  if (!track) return 0; let i = 0; while (i < track.length - 2 && t > track[i + 1][0]) i++;
  const [a, b] = [track[i], track[i + 1]], k = clamp((t - a[0]) / (b[0] - a[0]), 0, 1); return a[1] + (b[1] - a[1]) * (k * k * (3 - 2 * k));
}
const TRACK = (w, m) => g.SIM_TRACKS?.[w]?.[m];

function fighter(i) { const o = {}; for (const k of FIELDS) o[k] = 0; o.dir = i ? -1 : 1; o.x = (i ? 1 : -1) * R.startGap; o.sc = 1; o.ms = 1; return o; }
function create(kit) {
  const s = { kit: kit.map(k => ({ weapon: MOVES[k.weapon] ? k.weapon : '교과서', wear: WEAR[k.wear] ? k.wear : '교복', ...(k.noset ? { noset: 1 } : {}) })), p: [fighter(0), fighter(1)], o: Array.from({ length: 6 }, blank) };
  for (const k of TOP) s[k] = 0; s.round = 1; s.last = -1; s.over = -1; s.p.forEach((p, i) => { p.hp = WEAR[s.kit[i].wear].hp; p.g = zet(s, i).gauge || 0; }); return s;
}
const clone = s => ({ ...s, p: [{ ...s.p[0] }, { ...s.p[1] }], o: s.o.map(o => ({ ...o })) });
const f64 = new Float64Array(1), u32 = new Uint32Array(f64.buffer);
function hash(s) { let h = 2166136261; const put = v => { f64[0] = v + 0; for (const x of u32) h = Math.imul(h ^ x, 16777619); }; for (const k of TOP) put(s[k]); for (const p of s.p) for (const k of FIELDS) put(p[k]); for (const o of s.o) { put(o.k); if (o.k) for (const k of OF) put(o[k]); } return h >>> 0; }

const free = p => p.st === ST.준비 || p.st === ST.걷기;
function set(p, st, len = 0) { p.st = st; p.t = 0; p.len = len; }
function reset(s) {
  s.p = s.p.map((o, i) => { const n = fighter(i); n.hp = WEAR[s.kit[i].wear].hp; n.g = Math.min(R.gaugeMax, o.g + (zet(s, i).gauge || 0)); n.win = o.win; n.seq = o.seq; n.ze = o.ze; n.pi = o.pi; return n; });
  s.o = s.o.map(blank); s.ph = 0; s.pt = 0; s.round++; s.hs = 0; s.fz = 0; s.last = -1;
}

/* 버스트를 쓸 수 있는지 */
const hurt = p => p.st === ST.맞음 || p.st === ST.어질;
function canBurst(s, i) { const p = s.p[i], q = s.p[1 - i]; return s.ph === 1 && hurt(p) && !p.ce && p.bh >= fr(BURST.wait) && !(q.st === ST.공격 && q.mv === 3 && q.con); }
function burst(s, i) { const p = s.p[i], q = s.p[1 - i]; if (q.x !== p.x) p.dir = q.x > p.x ? 1 : -1; set(p, ST.버스트, fr(BURST.len)); p.ce = fr(BURST.cool); p.inv = Math.max(p.inv, fr(BURST.safe)); p.con = 0; p.buf = 0; p.bt = 0; p.dn = 0; p.vx = 0; p.vy = 0; p.combo = 0; p.hn = R.pushMax; p.ht = 0; }
/* 터지는 순간: 가까운 상대를 날림. 세 대 제한과 상관없음 */
function blast(s, i) {
  const p = s.p[i], q = s.p[1 - i]; if (p.st !== ST.버스트 || p.t !== fr(BURST.at) || Math.abs(q.x - p.x) > BURST.r || Math.abs(q.y - p.y) > BURST.up || q.inv > 0 || q.st === ST.넘어짐 || q.st === ST.끝) return;
  if (q.st === ST.방어) { const G = GUARD[WEAR[s.kit[1 - i].wear].guard]; if (q.t >= fr(G.on[0]) && q.t < fr(G.on[1])) return; }
  land(s, i, BURST, Math.min(BURST.dmg, q.hp - 1), 13); p.hn = q.hn = R.pushMax; p.ht = q.ht = 0; s.hs = Math.max(s.hs, 10);
}
function guard(s, i, dirKey) { const p = s.p[i], G = GUARD[WEAR[s.kit[i].wear].guard]; set(p, ST.방어, fr(G.len)); p.cg = fr(G.cool); p.con = 0; p.buf = 0; p.bt = 0; p.gx = dirKey || -p.dir; p.vx = 0; }

function begin(s, i, mv) {
  const p = s.p[i], q = s.p[1 - i], w = s.kit[i].weapon, m = MOVES[w][MV[mv]], d = (q.x - p.x) * (q.x > p.x ? 1 : -1);
  if (!p.air && q.x !== p.x) p.dir = q.x > p.x ? 1 : -1;
  set(p, ST.공격, fr(m.end)); p.mv = mv; p.mask = 0; p.con = 0; p.pr = 0; p.sc = 1; p.ms = 1; p.buf = 0; p.bt = 0;
  const g = MAG[w]; if (g) { if (mv === 3) { p.mi = 0; p.rl = 0; } p.mk = p.mi; p.mk2 = p.mi + 1 < g.n ? p.mi + 1 : -1; }
  if (m.chase) { const tr = TRACK(w, MV[mv]), k = (d + m.chase[0]) / tr[tr.length - 1][1]; if (k <= m.chase[1]) p.ms = k; }
  if (mv === 1 || mv === 2) p[mv === 1 ? 'c1' : 'c2'] = fr(m.cool * (zet(s, i).cool || 1));
  if (mv === 3) { p.g = 0; s.fz = fr(m.freeze); s.fw = 1 - i; p.inv = Math.max(p.inv, s.fz + 4); }
}

function bounce(s, i, dmg) { const p = s.p[i], o = s.o[4 + i] = blank(), d = s.p[1 - i].x >= p.x ? 1 : -1; o.k = KIND.indexOf('되돌림'); o.d = d; o.x = p.x + d * 1.2; o.y = OBJ.되돌림.y; o.vx = d * OBJ.되돌림.v; o.m = Math.round(dmg * 10) / 10; p.con = 1; p.dir = d; p.g = Math.min(R.gaugeMax, p.g + 5); s.hs = Math.max(s.hs, 5); }

/* 맞음 처리. a = 때린 쪽 번호. o = 몸이 아니라 남긴 물건으로 맞힌 것이면 그 물건, od = 밀리는 방향 */
function strike(s, a, h, o, od) {
  const p = s.p[a], v = s.p[1 - a], safe = v.inv > 0 || v.st === ST.넘어짐 || v.st === ST.끝 || (v.dn && v.combo > R.comboDown && (o || !p.con)); if (safe) return 0;
  let cut = WEAR[s.kit[a].wear].pow || 1, armor = false;
  const pa = v.st === ST.공격 && MOVES[s.kit[1 - a].weapon][MV[v.mv]].parry;
  if (pa && !v.pr && v.t >= fr(pa.on[0]) && v.t < fr(pa.on[1])) { v.pr = 1; v.t = fr(pa.go); v.inv = Math.max(v.inv, 20); v.g = Math.min(R.gaugeMax, v.g + 10); s.hs = Math.max(s.hs, 9); if (p.x !== v.x) v.dir = p.x > v.x ? 1 : -1; return 2; }
  /* 우산처럼 펴서 막으며 나가는 동작: 앞에서 오는 것만 줄여 받고 안 밀림 */
  const sh = v.st === ST.공격 && MOVES[s.kit[1 - a].weapon][MV[v.mv]].shield;
  if (sh && v.t >= fr(sh.on[0]) && v.t < fr(sh.on[1]) && (sh.all || ((o ? o.x : p.x) - v.x) * v.dir > 0)) { cut *= sh.cut; armor = true; }
  if (v.st === ST.방어) {
    const G = GUARD[WEAR[s.kit[1 - a].wear].guard], on = v.t >= fr(G.on[0]) && v.t < fr(G.on[1]);
    if (on && (G.dist || G.warp)) return 0;
    if (on && G.bounce && (o ? !OBJ[KIND[o.k]].fuse && OBJ[KIND[o.k]].slot : h.fly)) { bounce(s, 1 - a, h.dmg * G.bounce); if (o) o.k = 0; return 2; } /* 되튕기기 */
    if (on && G.toss) { /* 메치기: 붙잡아 등 뒤로 넘김. 멀면 막기만 함 */
      v.con = 1; v.inv = Math.max(v.inv, 22); v.g = Math.min(R.gaugeMax, v.g + 10); s.hs = Math.max(s.hs, 9);
      if (Math.abs(v.x - p.x) < G.reach && p.y < 1.6 && p.inv <= 0) { if (p.x !== v.x) v.dir = p.x > v.x ? 1 : -1; land(s, 1 - a, { stun: .7, kx: -9, ky: 12, down: 1 }, G.toss, 9); } return 2;
    }
    if (on && G.dmg) { /* 반격 */
      v.con = 1; v.inv = Math.max(v.inv, 22); v.g = Math.min(R.gaugeMax, v.g + 10); s.hs = Math.max(s.hs, 9);
      const d = (v.x - p.x) * p.dir; if (d < 4.6 && p.inv <= 0) { v.dir = p.x > v.x ? 1 : -1; land(s, 1 - a, G, G.dmg, 4); } return 2;
    }
    if (on && G.cut) { cut *= G.cut; armor = true; }
  }
  /* 세 대까지만 밀리고 굳음. 한 동작이 여러 번 때리는 것은 한 대로 침 */
  if (o || !p.con) v.hn++; v.ht = 0; if (v.hn > R.pushMax && !(!o && (p.mv === 3 || h.pr === 1))) { if (v.st === ST.공격 && !armor) h = { ...h, stun: Math.min(h.stun, R.flinch), light: 1 }; else armor = true; }
  if (o) { let k = 1; for (let i = 0; i < v.combo; i++) k *= R.comboCut; v.combo++; land(s, a, h, h.dmg * Math.max(R.comboMin, k) * cut, armor ? 2 : o.m ? 10 : 5, armor, od); if (!o.m) snack(s, a); return 1; }
  const once = !p.con; if (once) { let k = 1; for (let i = 0; i < v.combo; i++) k *= R.comboCut; p.sc = Math.max(R.comboMin, k); v.combo++; }
  if (h.far) { /* 멀수록 약함. 뒤에 값이 더 있으면 굳는 시간과 밀림도 줄고, 절반 넘게 멀면 안 넘어짐 */
    const [n, f, m, st, kx] = h.far, d = Math.abs(v.x - p.x), q = Math.max(0, Math.min(1, (d - n) / (f - n))); cut *= 1 - (1 - m) * q;
    if (st && q > 0 && !h.light) h = { ...h, stun: h.stun * (1 - (1 - st) * q), kx: h.kx * (1 - (1 - kx) * q), ky: q > .5 ? 0 : h.ky, down: q > .5 ? 0 : h.down };
  }
  p.con = 1; land(s, a, h, h.dmg * p.sc * cut, armor ? 2 : h.dizzy && !h.light ? 3 : 1, armor); if (once && (p.mv === 1 || p.mv === 2)) snack(s, a); return 1;
}
/* 기술로 맞히면 체력을 조금 채움(기술 한 번에 한 번) */
function snack(s, a) { const p = s.p[a], z = zet(s, a); if (!z.heal || p.hp <= 0) return; const h = Math.min(z.heal, z.most - p.zn, WEAR[s.kit[a].wear].hp - p.hp); if (h > 0) { p.zn = Math.round((p.zn + h) * 10) / 10; p.hp = Math.round((p.hp + h) * 10) / 10; p.ze++; } }
function land(s, a, h, dmg, kind, armor, dir = s.p[a].dir) {
  const p = s.p[a], v = s.p[1 - a], z = zet(s, a), y = zet(s, 1 - a);
  if (z.low && p.hp <= WEAR[s.kit[a].wear].hp * z.at) dmg *= z.low;
  if (z.add && p.zt > 0) { dmg += z.add; p.zt = 0; p.ze++; }
  if (z.warm) { if (p.zn >= z.warm) dmg *= z.hard; else if (++p.zn === z.warm) p.ze++; }
  if (y.first !== undefined && !v.zn) { dmg *= y.first; v.zn = 1; v.ze++; }
  dmg = Math.min(v.hp, Math.round(dmg * 10) / 10);
  p.hn = 0; p.ht = 0; v.hp = Math.round((v.hp - dmg) * 10) / 10; v.seq++; v.dm = dmg; v.dk = kind;
  if (!(p.st === ST.공격 && p.mv === 3)) p.g = Math.min(R.gaugeMax, p.g + dmg * R.gaugeHit); v.g = Math.min(R.gaugeMax, v.g + dmg * R.gaugeHurt);
  s.hs = Math.max(s.hs, dmg >= 14 ? 11 : dmg >= 8 ? 7 : 4);
  if (y.low && !v.zn && v.hp > 0 && v.hp <= WEAR[s.kit[1 - a].wear].hp * y.at) { v.zn = 1; v.ze++; }
  if (v.hp <= 0) { set(v, ST.끝); v.vx = dir * (h.kx < 0 ? -7 : 7); v.vy = 10; v.air = 1; s.hs = 16; return; }
  if (armor) return;
  if (h.light) { v.vx = 0; set(v, ST.맞음, fr(h.stun)); v.dn = 0; v.buf = 0; v.bt = 0; return; } /* 공격만 끊김 */
  const air = v.y > 0 || v.air;
  v.vx = dir * h.kx; let up = h.ky || 0; if (air && up < 5) up = 5; if (v.combo >= R.comboDown && up < 7) up = 7; if (up) { v.vy = up; v.air = 1; }
  if (v.x < p.x) v.dir = 1; else if (v.x > p.x) v.dir = -1;
  const dn = h.down || air || v.combo >= R.comboDown ? 1 : 0;
  set(v, h.dizzy && !air ? ST.어질 : ST.맞음, fr(h.stun)); v.dn = dn; v.buf = 0; v.bt = 0;
}

/* 이번 프레임에 맞는지. 시간이 겹치고 범위가 닿으면 한 번만 맞음 */
function reach(s, a) {
  const p = s.p[a], v = s.p[1 - a]; if (p.st !== ST.공격) return -1;
  const m = MOVES[s.kit[a].weapon][MV[p.mv]], t = p.t * DT, tr = TRACK(s.kit[a].weapon, MV[p.mv]);
  for (let i = 0; i < m.hits.length; i++) {
    const h = m.hits[i]; if (p.mask & (1 << i) || t < h.t || t >= h.t + h.d || (h.once && p.con) || (h.pr !== undefined && h.pr !== p.pr) || (h.mi !== undefined && h.mi !== (h.sl ? p.mk2 : p.mk))) continue;
    let x0, x1, y0, y1; if (h.fly) { const k = (t - h.t) / h.d, c = h.fly[0] + (h.fly[1] - h.fly[0]) * k, y = h.fy[0] + (h.fy[1] - h.fy[0]) * k; x0 = c - h.fly[2]; x1 = c + h.fly[2]; y0 = y - h.fy[2]; y1 = y + h.fy[2]; } else { [x0, x1] = h.x; [y0, y1] = h.y; }
    const d = (v.x - p.x) * p.dir, dy = v.y - p.y; if (d + R.body < x0 || d - R.body > x1 || dy + R.tall < y0 || dy > y1) continue;
    return i;
  }
  return -1;
}

/* 남는 물건 */
const feet = p => !p.air && p.inv <= 0 && (free(p) || (p.st === ST.공격 && p.mv !== 3));
const stuck = (s, i) => { const o = s.o[(1 - i) * 2], p = s.p[i]; return KIND[o.k] === '거품' && !p.air && Math.abs(p.x - o.x) < OBJ.거품.r + .1; };
function put(s, i, m) { const p = s.p[i], B = OBJ[m.k], o = s.o[i * 2 + B.slot] = blank(); o.k = KIND.indexOf(m.k); o.d = p.dir; o.x = p.x + p.dir * m.x; if (!m.vx) o.x = clamp(o.x, -R.stage, R.stage); o.y = m.y || 0; o.vx = (m.vx || 0) * p.dir; o.vy = m.vy || 0; }
function things(s) {
  for (let j = 0; j < 6; j++) {
    const o = s.o[j]; if (!o.k) continue; const a = OWN(j), p = s.p[a], v = s.p[1 - a], K = KIND[o.k], B = OBJ[K], on = s.ph === 1; o.t++; if (o.hc > 0) o.hc--;
    if (o.t >= fr(B.life)) { o.k = 0; continue; }
    const near = Math.abs(v.x - o.x) < B.r + .1;
    if (K === '국') { if (on && near && o.t > 6 && feet(v)) { v.combo++; v.ht = 0; land(s, a, { stun: .3, kx: 3, ky: 6, down: 1 }, B.dmg, 6, ++v.hn > R.pushMax, v.dir); o.k = 0; } }
    else if (K === '거품') { if (on && near && !v.air && v.inv <= 0 && !o.hc && v.st !== ST.넘어짐 && v.st !== ST.방어 && v.st !== ST.끝) { o.hc = fr(B.every); const d = Math.min(B.dmg, v.hp - 1); if (d > 0) { v.hp = Math.round((v.hp - d) * 10) / 10; v.seq++; v.dm = Math.round(d * 10) / 10; v.dk = 7; } } }
    else if (K === '연기') { if (o.t === fr(B.fuse)) o.e++; if (on && o.t >= fr(B.fuse) && o.t < fr(B.fuse) + 6 && !o.n) { const h = B.hit; if (Math.abs(v.x - o.x) < B.r + R.body * .6 && v.y < h.y[1]) { if (strike(s, a, h, o, v.x >= o.x ? 1 : -1)) o.n = 1; } } }
    else {
      o.x += o.vx * DT;
      if (K === '공') { o.vy -= B.g * DT; o.y += o.vy * DT; if (o.y < B.r) { o.y = B.r; o.vy = B.up; o.e++; } if (Math.abs(o.x) > B.wall) { o.x = o.x > 0 ? B.wall : -B.wall; o.vx = -o.vx; o.w++; o.e++; o.hc = 0; if (o.w > 2) { o.k = 0; continue; } } if (o.w && free(p) && Math.abs(o.x - p.x) < .9) { o.k = 0; continue; } }
      const h = o.m ? { ...B.hit, dmg: o.m } : B.hit, y0 = h.y ? h.y[0] : o.y - B.r, y1 = h.y ? h.y[1] : o.y + B.r;
      if (on && !o.hc && o.n < (B.max || 1) && Math.abs(v.x - o.x) < B.r + R.body && v.y + R.tall > y0 && v.y < y1 && strike(s, a, h, o, o.vx > 0 ? 1 : -1)) { o.n++; o.hc = fr(B.again || 0); if (K !== '공') o.k = 0; }
    }
  }
}

function control(s, i, inp) {
  const p = s.p[i], q = s.p[1 - i], slow = stuck(s, i) ? OBJ.거품.slow : 1, z = zet(s, i), sp = WEAR[s.kit[i].wear].speed * slow * (z.warm && p.zn >= z.warm ? z.fast : 1), w = s.kit[i].weapon, edge = inp & ~p.pi; p.pi = inp;
  const dirKey = (inp & KEY.R ? 1 : 0) - (inp & KEY.L ? 1 : 0);
  if (edge & KEY.X) { p.buf = 4; p.bt = fr(R.buffer); } else if (edge & KEY.S) { p.buf = inp & (KEY.L | KEY.R | KEY.D | KEY.U) ? 3 : 2; p.bt = fr(R.buffer); } else if (edge & KEY.G) { p.buf = 5; p.bt = fr(R.buffer); } else if (edge & KEY.A) { p.buf = 1; p.bt = fr(R.buffer); }
  if (edge & KEY.U && p.buf !== 3) p.jb = fr(R.buffer);
  if (edge & KEY.G && canBurst(s, i)) p.bu = 1; /* 멈칫하는 동안 누른 것도 기억함 */
  if (s.hs > 0) return;
  if (p.bu) { p.bu = 0; if (canBurst(s, i)) return burst(s, i); }
  const ground = !p.air;
  if (free(p) || (p.st === ST.공격 && p.con && p.mv === 0 && ground && p.t >= fr(MOVES[w].기본.chain ?? 9))) {
    const chain = p.st === ST.공격, dry = p.rl > 0; /* dry = 장전하는 중 */
    if (!chain && q.x !== p.x) p.dir = q.x > p.x ? 1 : -1;
    if (p.bt > 0) {
      if (p.buf === 4 && p.g >= R.gaugeMax) return begin(s, i, 3);
      if (p.buf === 3 && !p.c2 && !dry) return begin(s, i, 2);
      if (p.buf === 2 && !p.c1 && !dry) return begin(s, i, 1);
      if (p.buf === 1 && !chain && !dry) { begin(s, i, 0); if (dirKey === p.dir) p.vx = p.dir * R.stepIn * slow; else p.vx = 0; return; }
      if (p.buf === 5 && !p.cg && !chain) return guard(s, i, dirKey);
    }
    if (chain) return;
    if (p.jb > 0) { p.jb = 0; set(p, ST.점프); p.air = 1; p.vy = R.jump; p.vx = dirKey * R.airWalk * sp; return; }
    if (dirKey) { if (p.st !== ST.걷기) set(p, ST.걷기); p.vx = dirKey * (dirKey === p.dir ? R.walk : R.back) * sp; } else { if (p.st !== ST.준비) set(p, ST.준비); p.vx = 0; }
  } else if (p.st === ST.점프) {
    if (p.bt > 0 && p.buf === 1 && !p.rl) { const vx = p.vx, d = q.x > p.x ? 1 : -1; p.dir = d; begin(s, i, 0); p.vx = vx; return; }
    p.vx += (dirKey * R.airWalk * sp - p.vx) * .08;
  }
}

function move(s, i) {
  const p = s.p[i], w = s.kit[i].weapon, W = WEAR[s.kit[i].wear]; p.t++;
  for (const k of ['inv', 'c1', 'c2', 'cg', 'ce', 'bt', 'jb', 'zt']) if (p[k] > 0) p[k]--;
  if (p.rl > 0 && --p.rl === 0) p.mi = 0;
  p.bh = hurt(p) ? p.bh + 1 : 0;
  if (p.hn && ++p.ht >= fr(R.pushReset)) p.hn = 0;
  if (p.st === ST.공격) {
    const m = MOVES[w][MV[p.mv]], tr = TRACK(w, MV[p.mv]);
    if (tr) p.x += (slide(tr, p.t * DT) - slide(tr, (p.t - 1) * DT)) * p.ms * p.dir;
    if (m.use && p.t === fr(m.use[0])) { const g = MAG[w]; p.mi = Math.min(g.n, p.mi + m.use[1]); if (p.mi >= g.n) p.rl = fr(g.load); }
    if (m.put && p.t === fr(m.put.t) && s.ph === 1) put(s, i, m.put);
    if (!p.air && p.t > fr(R.stepTime)) p.vx = 0;
    if (p.t >= p.len && !p.air) set(p, ST.준비);
  } else if (p.st === ST.방어) {
    const G = GUARD[W.guard]; if (G.dist) { const n = fr(G.on[1]); p.vx = p.t <= n ? p.gx * G.dist / n * FPS : 0; }
    if (G.warp && p.t === fr(G.on[1])) { /* 숨기: 가까우면 상대 뒤, 멀거나 뒤가 벽이면 앞 */
      const q = s.p[1 - i], d = q.x > p.x || (q.x === p.x && p.dir > 0) ? 1 : -1, b = q.x + d * G.warp; p.x = Math.abs(q.x - p.x) > G.near ? p.x + d * 3 : Math.abs(b) > R.stage ? q.x - d * G.warp : b; if (p.x !== q.x) p.dir = q.x > p.x ? 1 : -1; const z = zet(s, i); if (z.add) p.zt = fr(z.time);
    }
    if (G.heal && p.t === fr(G.at) && s.ph === 1) { const h = Math.min(G.heal, G.most - p.hl, W.hp - p.hp); if (h > 0) { p.hl += h; p.hp = Math.round((p.hp + h) * 10) / 10; p.hl = Math.round(p.hl * 10) / 10; } } /* 회복: 한 판에 채울 수 있는 양이 정해져 있음 */
    if (p.t >= p.len) { set(p, ST.준비); p.vx = 0; p.combo = 0; }
  } else if (p.st === ST.버스트) { if (p.t >= p.len && !p.air) set(p, ST.준비); }
  else if (hurt(p)) {
    if (!p.air) p.vx *= .87; if (p.t >= p.len && !p.air) { if (p.dn) set(p, ST.넘어짐, fr(R.downTime)); else set(p, ST.준비); p.dn = 0; p.vx = 0; } /* 이어 맞은 수는 바로 안 지움(아래) */
  } else if (p.st === ST.넘어짐) { p.vx = 0; if (p.t >= p.len) { set(p, ST.준비); p.inv = fr(R.wakeSafe); p.combo = 0; } } else if (p.st === ST.끝 && !p.air) p.vx *= .85;
  if (p.combo && p.st !== ST.맞음 && p.st !== ST.어질 && p.st !== ST.넘어짐) { if (++p.cr >= fr(R.comboLink)) { p.combo = 0; p.cr = 0; } } else p.cr = 0; /* 풀려나자마자 또 맞으면 이어 맞은 것으로 침. 벽에 몰고 점프 공격만 되풀이하는 것 막기 */
  if (p.air) { p.vy -= R.gravity * DT; p.y += p.vy * DT; if (p.y <= 0 && p.vy < 0) { p.y = 0; p.vy = 0; p.air = 0; if (p.st === ST.점프) { set(p, ST.준비); p.vx = 0; } else if (p.st === ST.공격 && p.mv === 0) { set(p, ST.준비); p.vx = 0; } } }
  p.x += p.vx * DT;
}
function space(s) {
  const [a, b] = s.p, S = R.stage, pass = [0, 1].some(i => s.p[i].st === ST.공격 && MOVES[s.kit[i].weapon][MV[s.p[i].mv]].chase) || s.p.some(p => p.st === ST.넘어짐 || p.st === ST.끝 || (p.dk === 9 && p.air && p.st === ST.맞음)), roll = s.p.some((p, i) => p.st === ST.방어 && WEAR[s.kit[i].wear].guard === '구르기');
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
  blast(s, 0); blast(s, 1);
  if (s.fz > 0) s.fz--; else things(s);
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
g.SIM = { KIND, OWN, stuck, canBurst, create, step, clone, hash, KEY, ST, MV, FPS, slide, TRACK, fr };
})(typeof globalThis !== 'undefined' ? globalThis : window);
