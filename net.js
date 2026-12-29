/* ============================================================
   두 기기의 싸움을 맞추는 부분(되감기 방식). 어떤 연결을 쓰는지는 모름: send(바이트)와 recv(바이트)만 있으면 됨.
   서로 버튼 입력만 주고받고, 각자 똑같은 규칙(sim.js)으로 계산함. 상대 입력이 아직 안 왔으면 방금 전 입력을 계속
   누르고 있다고 치고 먼저 보여 준 뒤, 진짜 입력이 다르면 그 프레임으로 되감아 다시 계산함.
   혹시 결과가 어긋나면(1초마다 비교) 방장 쪽 상태로 맞춤.
   ============================================================ */
(function (g) {
'use strict';
const { RULE: R } = g.BAL, S = g.SIM, RING = 180, CHECK = 60;
const T = { INPUT: 1, HASH: 2, STATE: 3, PING: 4, PONG: 5 };
const enc = new TextEncoder(), dec = new TextDecoder();

class Netplay {
  /* me = 0(방장) 또는 1, no = 몇 번째 싸움인지(지난 싸움의 늦은 메시지를 버리려고) */
  constructor({ kit, me, no = 1, send, now = () => performance.now() }) {
    this.me = me; this.op = 1 - me; this.no = no & 255; this.send = send; this.now = now; this.state = S.create(kit); this.prev = S.clone(this.state);
    this.F = 0; this.inp = [[], []]; for (let i = 0; i < R.inputDelay; i++) { this.inp[0][i] = 0; this.inp[1][i] = 0; }
    this.used = []; this.opLast = R.inputDelay - 1; this.sent = R.inputDelay; this.ring = new Array(RING); this.bad = Infinity; this.lead = 0; this.speed = 1; this.quiet = 0; this.next = CHECK; this.mine = new Map(); this.theirs = new Map(); this.keep = null; this.fix = null;
    this.stat = { rtt: 0, rtts: [], stall: 0, stalls: 0, back: 0, backMax: 0, backs: 0, desync: 0, out: 0, in: 0, lastIn: now() }; this.pings = new Map(); this.pid = 0; this.lastPing = -1e9;
  }
  pack(type, n) { const b = new Uint8Array(2 + n), v = new DataView(b.buffer); b[0] = type; b[1] = this.no; return [b, v]; }
  out(b) { this.stat.out++; return this.send(b) !== false; }

  /* 한 프레임 앞으로. 상대가 너무 늦으면 false(기다림) */
  advance(input) {
    this.rewind();
    if (this.F - this.opLast > R.maxRollback) { if (!this.waiting) this.stat.stalls++; this.waiting = true; this.stat.stall++; this.flush(true); return false; }
    this.waiting = false; this.inp[this.me][this.F + R.inputDelay] = input & 255; this.prev = this.state; this.sim(); this.flush(); this.check(); return true;
  }
  guess(f) { const a = this.inp[this.op]; if (f <= this.opLast) return a[f]; /* 버튼은 다시 안 누른다고 치고 방향만 이어감 */ return a[this.opLast] & 15; }
  sim() { const f = this.F, a = []; this.ring[f % RING] = this.state; a[this.me] = this.inp[this.me][f] | 0; a[this.op] = this.used[f] = this.guess(f); this.state = S.step(S.clone(this.state), a[0], a[1]); this.F++; }
  rewind() {
    if (this.bad >= this.F) { this.bad = Infinity; return; }
    const to = this.F, n = to - this.bad; this.stat.back = n; this.stat.backs++; this.stat.backMax = Math.max(this.stat.backMax, n);
    this.F = this.bad; this.state = this.ring[this.F % RING]; this.bad = Infinity; while (this.F < to) { this.prev = this.state; this.sim(); }
  }
  flush(force) {
    const a = this.inp[this.me], n = a.length - this.sent; let changed = false; for (let i = this.sent; i < a.length; i++) if (a[i] !== a[i - 1]) changed = true;
    if (!force && !changed && ++this.quiet < 2) return; if (force && !n && ++this.quiet < 10) return; this.quiet = 0;
    const c = Math.min(n, 120), [b, v] = this.pack(T.INPUT, 10 + c); v.setUint32(2, this.sent); b[6] = c; v.setUint32(7, this.F); v.setInt8(11, Math.max(-127, Math.min(127, Math.round(this.gap || 0)))); for (let i = 0; i < c; i++) b[12 + i] = a[this.sent + i];
    if (this.out(b)) this.sent += c;
  }
  check() {
    const ok = Math.min(this.F, this.opLast + 1); while (this.next <= ok && this.bad > this.next && this.next < this.F) { const f = this.next, s = this.ring[f % RING], h = S.hash(s); this.keep = [f, s]; this.mine.set(f, h); const [b, v] = this.pack(T.HASH, 8); v.setUint32(2, f); v.setUint32(6, h); this.out(b); this.next += CHECK; this.compare(f); }
  }
  compare(f) {
    if (!this.mine.has(f) || !this.theirs.has(f)) return; const same = this.mine.get(f) === this.theirs.get(f); this.mine.delete(f); this.theirs.delete(f); if (same) return;
    if (this.fix && f <= this.fix) return; this.stat.desync++; this.fix = f + CHECK; if (this.me === 0) this.sendState();
  }
  sendState() { if (!this.keep) return; const [f, s] = this.keep, j = enc.encode(JSON.stringify(s)), [b, v] = this.pack(T.STATE, 4 + j.length); v.setUint32(2, f); b.set(j, 6); this.out(b); this.fix = this.next; }
  ping() { const t = this.now(); if (t - this.lastPing < 400) return; this.lastPing = t; const id = this.pid = (this.pid + 1) & 65535; this.pings.set(id, t); if (this.pings.size > 40) this.pings.delete(this.pings.keys().next().value); const [b, v] = this.pack(T.PING, 2); v.setUint16(2, id); this.out(b); }

  recv(b) {
    if (b[1] !== this.no) return; const v = new DataView(b.buffer, b.byteOffset, b.byteLength); this.stat.in++; this.stat.lastIn = this.now();
    if (b[0] === T.INPUT) {
      const s = v.getUint32(2), n = b[6], of = v.getUint32(7), a = this.inp[this.op]; for (let i = 0; i < n; i++) { const f = s + i; if (f !== this.opLast + 1) continue; a[f] = b[12 + i]; this.opLast = f; if (f < this.F && this.used[f] !== a[f]) this.bad = Math.min(this.bad, f); }
      /* 누가 앞서 가는지: 내가 본 차이와 상대가 본 차이의 절반. 앞선 쪽이 조금 천천히 감 */
      this.gap = this.F - of; this.lead += ((this.gap - v.getInt8(11)) / 2 - this.lead) * .08; this.speed = this.lead > .6 ? Math.max(.92, 1 - (this.lead - .4) * .025) : 1;
      if (this.bad === Infinity) this.check();
    } else if (b[0] === T.HASH) { this.theirs.set(v.getUint32(2), v.getUint32(6)); this.compare(v.getUint32(2)); } else if (b[0] === T.STATE && this.me === 1) {
      const f = v.getUint32(2), s = JSON.parse(dec.decode(b.subarray(6))); if (f >= this.F || this.F - f >= RING - 2) return; const to = this.F; this.F = f; this.state = s; this.bad = Infinity; while (this.F < to) { this.prev = this.state; this.sim(); } this.mine.clear(); this.fix = this.next;
    } else if (b[0] === T.PING) { const c = b.slice(); c[0] = T.PONG; this.out(c); } else if (b[0] === T.PONG) { const id = v.getUint16(2), t = this.pings.get(id); if (t === undefined) return; this.pings.delete(id); const r = this.now() - t; this.stat.rtts.push(r); const l = this.stat.rtts.slice(-7).sort((x, y) => x - y); this.stat.rtt = l[l.length >> 1]; }
  }
  /* 끝난 뒤 보여 줄 요약 */
  summary() { const a = this.stat.rtts.slice().sort((x, y) => x - y), q = k => a.length ? Math.round(a[Math.min(a.length - 1, a.length * k | 0)]) : 0; return { mid: q(.5), worst: q(.95), max: q(1), n: a.length, stallMs: Math.round(this.stat.stall * 1000 / 60), stalls: this.stat.stalls, back: this.stat.backMax, desync: this.stat.desync }; }
}
g.Netplay = Netplay;
})(typeof globalThis !== 'undefined' ? globalThis : window);
