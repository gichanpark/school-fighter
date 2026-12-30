/* ============================================================
   방(로비). 방은 여기서 열리고, 포톤이 안 돼도 열림. 길 셋을 같이 쓰고, 하나라도 되면 됨
   - S 방 서버: Supabase 실시간(서울). 로그인이 되는 곳이면 거의 됨. 제일 먼저 붙음
   - P 포톤: 같은 코드로 뒤에서 따로 붙음. 붙으면 싸움 신호는 이쪽으로 감
   - H 우편함: S가 안 붙을 때만. 로그인이나 상점과 똑같은 보통 요청(room_sync)으로 주고받음. 느리지만 막히기 어려움
   direct.js(패드끼리 바로)는 이 위에 얹힘. 어느 길로 오든 신호 번호로 한 번만 넘김
   S는 무료 한도가 1초에 100개라서, 빠른 길이 없을 때만 GAP마다 모아서 보내고, 빠른 길이 있으면 못 간 것만 채움
   ============================================================ */
(function (g) {
'use strict';
const GAP = 70 /* 모아서 보내는 간격 */, GAP_H = 120, BEAT = 1000, SILENT = 10000 /* 이만큼 조용하면 나간 것으로 봄 */, WAIT_UP = 20000, KNOCK = 12000 /* 방장 찾는 시간 */, LATE_H = 2500 /* S가 이만큼 안 붙으면 우편함도 엶 */;
const now = () => performance.now(), sec = t => ((now() - t) / 1000).toFixed(1) + '초', nap = ms => new Promise(r => setTimeout(r, ms)), rid = () => Math.random().toString(36).slice(2, 10), bad = (code, message, o) => Object.assign(new Error(message), { code, ...o });
const pack = l => { let n = 0; for (const f of l) n += 2 + f.length; const o = new Uint8Array(n); let i = 0; for (const f of l) { o[i] = f.length >> 8; o[i + 1] = f.length & 255; o.set(f, i + 2); i += 2 + f.length; } let s = ''; for (let k = 0; k < n; k += 8192) s += String.fromCharCode(...o.subarray(k, k + 8192)); return btoa(s); };
const unpack = s => { const b = Uint8Array.from(atob(s), c => c.charCodeAt(0)), l = []; for (let i = 0; i + 2 <= b.length;) { const n = b[i] << 8 | b[i + 1]; l.push(b.slice(i + 2, i + 2 + n)); i += 2 + n; } return l; }, num = f => new DataView(f.buffer, f.byteOffset, f.byteLength).getUint32(0);

class LobbyTransport {
  static warm() { g.PhotonTransport?.warm?.(); }
  /* h.sb = supabase 연결, h.rpc = 서버 함수 부르기, h.rx() = 다음에 받을 신호 번호, h.easy() = 패드끼리 바로 되고 있는지 */
  static async open(h) { const t = new LobbyTransport(); t.h = h; t.live = true; t.key = rid(); t.ep = 1; t.log = []; t.up = { S: false, P: false, H: false }; t.seen = { S: -1e9, P: -1e9, H: -1e9 }; t.gone = new Set(); t.no = new Set(); /* 꽉 차서 돌려보낸 사람 */ t.clear(); return t; }
  clear() { this.out = []; this.say = []; this.sq = 0; this.rq = 0; this.hold = new Map(); this.dirty = false; this.sent = -1e9; }
  note(name, t, ok, more = '') { this.log.push(`${name} ${ok ? '○' : '✕'} ${sec(t)}${more ? ' ' + more : ''}`); }

  /* ---------- 길 셋 ---------- */
  startS() {
    const sb = this.h.sb; if (!sb?.channel) return; const t0 = now(), code = this.code; let first = true;
    /* 방금 닫은 같은 방 줄이 덜 닫혔으면 기다림. 안 그러면 옛 줄이 다시 나와서 안 붙음 */
    const old = sb.getChannels?.().find(c => c.topic === 'realtime:yi-room-' + code); if (old) { try { Promise.resolve(sb.removeChannel(old)).catch(() => {}); } catch {} this.retryS = setTimeout(() => { if (this.live && !this.ch && this.code === code) this.startS(); }, 200); return; }
    try { const ch = this.ch = sb.channel('yi-room-' + code, { config: { broadcast: { self: false, ack: false } } }); ch.on('broadcast', { event: 'p' }, m => { if (this.ch === ch) this.recv(m.payload, 'S'); }).subscribe((st, e) => { if (this.ch !== ch || !this.live) return; const ok = st === 'SUBSCRIBED'; if (first || ok !== this.up.S) this.note('방 서버', t0, ok, ok ? '' : st); first = false; this.up.S = ok; if (ok) this.poke(); }); } catch (e) { this.note('방 서버', t0, false, e?.name); }
    /* 끊기거나 늦으면 supabase가 알아서 다시 붙음 */
  }
  stopS() { clearTimeout(this.retryS); const ch = this.ch; this.ch = null; this.up.S = false; if (ch) try { Promise.resolve(this.h.sb.removeChannel(ch)).catch(() => {}); } catch {} }
  /* 우편함: 한 번에 하나씩 묻고, 보낼 것도 같이 부침 */
  startH() {
    if (this.box || !this.h.rpc) return; const box = this.box = { out: [], after: -1 }, t0 = now(); let first = true;
    const go = async () => { if (this.box !== box || !this.live) return; const o = box.out.splice(0, 6), t = now(); try { const r = await this.h.rpc('room_sync', { p_code: +this.code, p_key: this.key, p_after: box.after, p_out: o }); if (this.box !== box) return; box.after = r.n; if (!this.up.H) { this.up.H = true; if (first) this.note('우편함', t0, true); first = false; this.poke(); } for (const p of r.got) this.recv(p, 'H'); } catch (e) { if (this.box !== box) return; if (first || this.up.H) this.note('우편함', t0, false, e?.code); first = false; this.up.H = false; }
      /* 방장은 S가 돼도 가끔 우편함을 봄(친구만 S가 막혔을 수 있음) */
      const only = !this.fresh('S') && !this.fresh('P'), every = this.peer ? only ? this.fight() ? GAP_H : 500 : 5000 : this.host ? 1500 : 700; box.t = setTimeout(go, Math.max(20, every - (now() - t))); };
    go();
  }
  stopH() { clearTimeout(this.box?.t); this.box = null; this.up.H = false; }
  async startP(n = 0) {
    const PT = g.PhotonTransport, id = this.pid = {}; if (!PT || this.h.noPhoton) return; const t0 = now(), mine = () => this.live && this.pid === id; let p;
    try {
      p = await PT.open({ code: this.code, joined() {}, left: () => { if (mine()) this.seen.P = -1e9; }, message: m => { if (mine()) this.recv(m, 'P'); }, bytes: b => { if (mine() && this.peer) { this.seen.P = this.peer.last = now(); this.take(b); } }, closed: () => { if (!mine()) return; this.up.P = false; this.seen.P = -1e9; this.ph = null; p.close(); if (n < 3) this.retryP = setTimeout(() => { if (mine()) this.startP(n + 1); }, 2500); } });
      if (!mine()) return p.close(); await (this.host ? p.create(this.code) : p.join(this.code)); if (!mine()) return p.close(); this.ph = p; this.up.P = true; this.note('포톤', t0, true, p.place + (p.port || '')); this.poke();
    } catch (e) { p?.close(); if (!mine()) return; this.perr = e; this.note('포톤', t0, false, e.no || e.code); this.h.trace?.('photon ' + (e.no || e.code) + ' ' + (e.log || '')); /* 친구가 방장보다 먼저 붙으면 방이 아직 없음 */ if (n < 3) this.retryP = setTimeout(() => { if (mine()) this.startP(n + 1); }, e.code === 'roomNotFound' ? 2500 : 8000); }
  }
  stopP() { clearTimeout(this.retryP); this.pid = null; this.up.P = false; const p = this.ph; this.ph = null; p?.close(); }

  /* ---------- 보내기 ---------- */
  fight() { return this.out.length > 0 || now() - (this.lastF || -1e9) < 3000; }
  raw(o, L) { const p = { k: this.key, e: this.ep, h: this.host ? 1 : 0, ...o }; if (L === 'S') { if (this.up.S) this.ch.send({ type: 'broadcast', event: 'p', payload: p }).catch?.(() => {}); } else if (L === 'P') this.ph?.message(p); else if (this.box) this.box.out.push(p); }
  all(o) { if (this.up.S) this.raw(o, 'S'); if (this.up.P) this.raw(o, 'P'); if (this.up.H && (!this.fresh('S') || this.fresh('H') || !this.peer)) this.raw(o, 'H'); }
  fresh(L) { return this.up[L] && now() - this.seen[L] < 3500; }
  poke() { this.sent = -1e9; this.tick(); }
  tick() {
    if (!this.live || !this.code) return; const t = now(), gap = t - (this.lastTick || t); this.lastTick = t; if (gap > 3000 && this.peer) this.peer.last = Math.max(this.peer.last, t - 5000); /* 내가 멈춰 있었던 것 */
    if (!this.peer) { if (!this.host && t - this.sent > 500) { this.sent = t; this.all({ y: 'n' }); } return; }
    if (t - this.peer.last > SILENT) return this.lose();
    const L = this.fresh('S') ? 'S' : this.fresh('P') ? 'P' : this.fresh('H') ? 'H' : null, P = this.fresh('P'), easy = !!this.h.easy?.(), G = L === 'H' ? GAP_H : GAP, since = t - this.sent; if (this.up.P && t - (this.lastP || -1e9) > BEAT) { this.lastP = t; this.raw({ y: 'd', t: this.peer.k, te: this.peer.e, a: this.h.rx?.() || 0, ma: this.rq }, 'P'); } /* 포톤이 살아 있는지 */
    /* 못 간 신호: 아직 안 보냈거나, 보냈는데 받았다는 말이 늦는 것 */
    const need = since < G ? [] : this.out.filter(x => t - (x.at || x.born) > (x.at ? x.via === 'P' ? 1200 : L === 'H' ? 900 : 450 : easy ? 250 : -1)), say = this.say.filter(x => t - x.at > (L === 'H' ? 1500 : 700) && !(L === 'H' && x.o?.k === 'rtc'));
    if (!need.length && !say.length && !(this.dirty && since > (P || easy ? 400 : G * 2)) && since < BEAT) return;
    const p = { y: 'd', t: this.peer.k, te: this.peer.e, a: this.h.rx?.() || 0, ma: this.rq }; if (say.length) { p.m = say.map(x => [x.n, x.o]); for (const x of say) x.at = t; } if (need.length) { /* 받았다는 말이 아직 없는 앞 신호도 같이 실음(하나를 잃어도 안 멈추게) */ const l = this.out.slice(0, L === 'P' ? 0 : 60); for (const x of need) if (l.length < 200 && !l.includes(x)) l.push(x); p.f = pack(l.map(x => x.f)); for (const x of l) { x.at = t; x.via = L; } }
    this.sent = t; this.dirty = false; if (L) this.raw(p, L); else this.all(p);
  }

  /* ---------- 받기 ---------- */
  recv(p, L) {
    if (!this.live || !p || typeof p !== 'object' || typeof p.k !== 'string' || p.k === this.key || this.gone.has(p.k) /* 나간 사람이 보낸 게 늦게 옴 */) return; if (p.y === 'x' && !p.t) return void this.gone.add(p.k); const mine = p.t === this.key;
    if (!!p.h === !!this.host) { if (this.host && this.asking) this.clash = true; return; } if (p.y === 'w' || p.t && !mine) { if (p.y === 'w' && this.host && !this.asking) this.raw({ y: 'h' }, L); return; }
    if (p.y === 'z') { if (mine && !this.peer) this.full = true; return; }
    if (this.no.has(p.k)) return void (p.y === 'n' && this.raw({ y: 'z', t: p.k }, L));
    if (!this.peer) { if (this.host ? p.y === 'n' || mine : mine) { this.seen[L] = now(); this.pair(p); } else return; }
    if (p.k !== this.peer.k) { if (this.host && p.y === 'n') { this.no.add(p.k); this.raw({ y: 'z', t: p.k }, L); } return; }
    if (p.e < this.peer.e) return; if (p.e > this.peer.e) { this.clear(); this.h.left?.(); if (!this.live) return; this.pair(p); }
    this.peer.last = this.seen[L] = now(); if (p.y === 'x') { this.gone.add(p.k); this.h.bye?.(); return this.lose(); } if (p.y === 'n') return this.poke(); if (p.y !== 'd' || p.te !== this.ep) return;
    if (typeof p.a === 'number' && this.out.length) this.out = this.out.filter(x => x.n >= p.a); if (typeof p.ma === 'number') this.say = this.say.filter(x => x.n >= p.ma);
    if (p.f) for (const f of unpack(p.f)) this.take(f); if (p.u) this.h.message?.(p.u);
    if (Array.isArray(p.m)) { for (const [n, o] of p.m) if (n >= this.rq && this.hold.size < 200) this.hold.set(n, o); this.dirty = true; this.sent = Math.min(this.sent, now() - 401); while (this.hold.has(this.rq)) { const o = this.hold.get(this.rq); this.hold.delete(this.rq++); this.h.message?.(o); if (!this.live) return; } }
  }
  take(f) { if (f.length < 5) return; this.dirty = true; this.lastF = now(); this.h.bytes?.(f); }
  pair(p) { this.peer = { k: p.k, e: p.e, last: now() }; this.clear(); this.h.joined?.(2); this.met?.(); this.poke(); }
  lose() { this.peer = null; this.ep++; this.clear(); for (const L in this.seen) this.seen[L] = -1e9; this.h.left?.(); }

  /* ---------- 밖에서 부르는 것 ---------- */
  bytes(f) { if (!this.peer) return false; const x = { n: num(f), f, born: now(), at: 0 }; this.lastF = now(); if (this.out.length < 3000) this.out.push(x); if (this.fresh('P') && this.ph?.bytes(f) !== false) { x.at = now(); x.via = 'P'; } else if (!this.h.easy?.()) this.tick(); return true; }
  message(o) { if (!this.peer) return true; if (o?.k === 'hi') { const p = { y: 'd', t: this.peer.k, te: this.peer.e, a: this.h.rx?.() || 0, ma: this.rq, u: o }, L = this.fresh('S') ? 'S' : this.fresh('P') ? 'P' : this.fresh('H') ? 'H' : null; if (L) this.raw(p, L); else this.all(p); this.sent = now(); return true; } this.say.push({ n: this.sq++, o, at: -1e9 }); this.tick(); return true; }
  async begin_(step) {
    this.live = true; clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 30); this.h.step?.(step); const t0 = now(); this.startS(); if (this.host) this.startH(); else this.lateH = setTimeout(() => { if (this.live && !(this.up.S && this.peer)) this.startH(); }, this.h.sb?.channel ? LATE_H : 0); this.watchS = setInterval(() => { if (this.up.S && !(this.peer && !this.fresh('S') && !this.fresh('P'))) return this.downAt = 0; if (!this.box && now() - (this.downAt ||= now()) > LATE_H) this.startH(); }, 1000);
    while (!this.up.S && !this.up.P && !this.up.H) { if (this.h.signal?.aborted) throw bad('stop', '그만뒀어'); if (now() - t0 > WAIT_UP) throw bad('T', '방 서버도 게임 서버도 대답을 안 해. 인터넷을 봐 줘', { no: '7-T', log: this.log.join(' / ') }); await nap(40); }
  }
  async create() {
    this.host = true; for (let k = 0; ; k++) {
      /* 3으로 나눈 나머지 1 = 도쿄(photon.src.js의 regions 순서). 포톤도 같은 코드로 만듦 */
      this.code = String(1000 + (Math.random() * 2999 | 0) * 3); this.asking = true; this.clash = false; if (!k) { await this.begin_('방 여는 중'); } else { this.stopS(); this.stopH(); this.startS(); this.startH(); await nap(600); }
      this.all({ y: 'w', h: 0 }); await nap(this.up.S ? 250 : 0); this.asking = false; if (!this.clash || k > 3) break;
    }
    if (this.h.signal?.aborted) throw bad('stop', '그만뒀어'); this.startP(); this.done(); return this.code;
  }
  async join(code) {
    this.host = false; this.code = String(code); const t0 = now(), met = new Promise(r => this.met = r); const early = setTimeout(() => this.startP(), 0); await this.begin_('방 찾는 중'); let on = true; met.then(() => on = false); const t1 = now();
    while (on) { if (this.h.signal?.aborted) throw bad('stop', '그만뒀어'); if (this.full) throw bad('roomFull', '그 방은 이미 두 명이야'); if (now() - t1 > KNOCK) throw bad('roomNotFound', '그 코드로 열린 방이 없어', { log: this.log.join(' / ') }); await nap(40); }
    this.note('방장 만남', t0, true); this.done();
  }
  done() { this.h.trace?.('room ' + (this.host ? 'host ' : 'guest ') + this.log.join(' ')); setTimeout(() => { if (this.live) this.h.trace?.(`after8 ${this.host ? 'host' : 'guest'} S${+this.up.S} P${+this.up.P} H${+this.up.H} peer${+!!this.peer} direct${+!!this.h.easy?.()} ${this.perr && !this.up.P ? this.perr.no || this.perr.code : ''}`); }, 8000); }
  get others() { return this.peer ? 1 : 0; } get place() { return this.fresh('P') ? this.ph?.place : this.fresh('S') || !this.fresh('H') ? '서울' : '서울(느린 길)'; } get road() { return this.fresh('P') ? 'P' : this.fresh('S') ? 'S' : 'H'; } get rtt() { return this.ph?.rtt || 0; } get port() { return this.ph?.port; } get regions() { return this.ph?.regions; } get fast() { return this.ph?.fast; }
  begin(dt) { this.ph?.begin(dt); } end() { this.ph?.end(); }
  async again() { this.poke(); return this.code; }
  close() { if (!this.live) return; if (this.peer) this.all({ y: 'x', t: this.peer.k, te: this.peer.e }); else if (!this.host) this.all({ y: 'x' }); this.live = false; clearInterval(this.timer); clearInterval(this.watchS); clearTimeout(this.lateH); this.stopP(); const box = this.box; if (box?.out.length && this.up.H) this.h.rpc('room_sync', { p_code: +this.code, p_key: this.key, p_after: box.after, p_out: box.out }).catch(() => {}); this.stopH(); setTimeout(() => this.stopS(), 400); }
}
g.LobbyTransport = LobbyTransport;
})(typeof globalThis !== 'undefined' ? globalThis : window);
