/* ============================================================
   연결 두 길을 하나로 묶는 부분. 싸움 신호를 포톤으로 보내면서, 같은 와이파이에서 두 기기가 바로 이어지면
   그 길로도 똑같이 보내고 먼저 온 걸 씀. 직접 연결이 막히거나 싸움 중에 끊겨도 포톤 쪽 신호가 늘 있어서 멈추지 않음.
   - 신호마다 번호를 붙여서, 어느 길로 오든 보낸 순서대로 한 번씩만 넘김(net.js는 순서가 맞다고 침)
   - 연결 정보(기기 주소)는 방에 있는 상대에게만 보내고, 저장하거나 화면과 기록에 남기지 않음. 바깥 STUN, TURN 서버는 안 씀
   ============================================================ */
(function (g) {
'use strict';
const HOLD = 2000 /* 순서를 기다리며 들고 있는 신호 수 */, OPEN_MS = 9000, TRIES = 3;

class DuoTransport {
  static async open(h) {
    const d = new DuoTransport(); d.h = h; d.live = true; d.host = false; d.tries = 0; d.fresh(); d.score();
    d.base = await (g.TRANSPORT || g.LobbyTransport || g.PhotonTransport).open({ ...h, rx: () => d.rx, easy: () => performance.now() - d.lastWin < 600,
      joined: n => { d.drop(); d.tries = 0; d.fresh(); d.met = false; h.joined?.(n); },
      left: () => { d.drop(); d.fresh(); h.left?.(); },
      closed: (m, c) => { d.drop(); h.closed?.(m, c); },
      message: m => { if (d.host && !d.met) { d.met = true; d.offer(); } /* 상대가 말을 했으면 듣고도 있음 */ if (m?.k === 'rtc') d.signal(m).catch(e => { console.warn('직접 연결 준비 실패', e?.name); d.fail(); }); else h.message?.(m); },
      bytes: b => d.take(b, 0) });
    return d;
  }
  /* 번호를 처음부터 */
  fresh() { this.tx = 0; this.rx = 0; this.held = new Map(); this.tail = []; }
  /* 어느 길이 먼저 왔는지 세기(싸움마다 새로) */
  score() { this.won = [0, 0]; this.lastWin = -1e9; }
  bytes(b) {
    const f = new Uint8Array(4 + b.length); new DataView(f.buffer).setUint32(0, this.tx); f.set(b, 4);
    if (this.base.bytes(f) === false) return false; this.tx++;
    /* 바로 가는 길은 가끔 잃어버려서, 바로 앞 신호 세 개를 같이 실어 보냄 */
    const c = this.ch; if (c?.readyState === 'open' && c.bufferedAmount < 65536) { const l = [...this.tail, f], p = new Uint8Array(l.reduce((n, x) => n + 2 + x.length, 0)); let i = 0; for (const x of l) { p[i] = x.length >> 8; p[i + 1] = x.length & 255; p.set(x, i + 2); i += 2 + x.length; } try { c.send(p); } catch {} } if (f.length < 200) { this.tail.push(f); if (this.tail.length > 3) this.tail.shift(); } return true;
  }
  take(f, road) {
    if (!this.live || f.length < 5) return; const n = new DataView(f.buffer, f.byteOffset, f.byteLength).getUint32(0); if (n < this.rx || this.held.has(n) || this.held.size >= HOLD && n !== this.rx) return;
    this.won[road]++; if (road) this.lastWin = performance.now(); this.held.set(n, f.slice(4));
    while (this.held.has(this.rx)) { const b = this.held.get(this.rx); this.held.delete(this.rx++); this.h.bytes?.(b); }
  }

  /* ---------- 직접 연결(WebRTC). 방장이 말을 걸고 들어온 쪽이 대답함 ---------- */
  peer() {
    this.drop(); this.my = []; this.op = []; const pc = this.pc = new RTCPeerConnection({ iceServers: [] }), mine = () => this.live && this.pc === pc;
    pc.onicecandidate = e => { if (mine() && e.candidate) this.my.push(this.kind(e.candidate)), this.base.message({ k: 'rtc', id: this.id, c: e.candidate.toJSON ? e.candidate.toJSON() : e.candidate }); };
    pc.onconnectionstatechange = () => { if (mine() && pc.connectionState === 'failed') this.fail(); }; this.wait = setTimeout(() => { if (mine() && this.ch?.readyState !== 'open') this.fail(); }, OPEN_MS); this.early = []; return pc;
  }
  use(ch, pc) { ch.binaryType = 'arraybuffer'; this.ch = ch; ch.onmessage = e => { if (this.pc !== pc || !(e.data instanceof ArrayBuffer)) return; const b = new Uint8Array(e.data); for (let i = 0; i + 2 <= b.length;) { const n = b[i] << 8 | b[i + 1]; this.take(b.subarray(i + 2, i + 2 + n), 1); i += 2 + n; } }; ch.onopen = () => { if (this.pc === pc) { clearTimeout(this.wait); this.tries = 0; } }; ch.onclose = () => { if (this.live && this.pc === pc) this.fail(); }; }
  async offer() {
    if (!this.live || typeof RTCPeerConnection === 'undefined') return; this.tries++; const pc = this.peer(); this.id = Math.random() * 1e9 | 0;
    try { this.use(pc.createDataChannel('g', { ordered: false, maxRetransmits: 0 }), pc); await pc.setLocalDescription(await pc.createOffer()); if (this.pc === pc) this.base.message({ k: 'rtc', id: this.id, s: { type: 'offer', sdp: pc.localDescription.sdp } }); } catch (e) { console.warn('직접 연결 준비 실패', e?.name); if (this.pc === pc) this.fail(); }
  }
  async signal(m) {
    if (!this.live || typeof RTCPeerConnection === 'undefined') return;
    if (m.s?.type === 'offer' && !this.host) { const pc = this.peer(); this.id = m.id; pc.ondatachannel = e => { if (this.pc === pc) this.use(e.channel, pc); }; await pc.setRemoteDescription(m.s); await this.flush(pc); await pc.setLocalDescription(await pc.createAnswer()); if (this.pc === pc) this.base.message({ k: 'rtc', id: m.id, s: { type: 'answer', sdp: pc.localDescription.sdp } }); return; }
    const pc = this.pc; if (!pc || m.id !== this.id) return; if (m.c) this.op.push(this.kind(m.c));
    if (m.s?.type === 'answer' && this.host) { await pc.setRemoteDescription(m.s); await this.flush(pc); } else if (m.c) { if (pc.remoteDescription) await pc.addIceCandidate(m.c).catch(() => {}); else this.early.push(m.c); }
  }
  async flush(pc) { const l = this.early; this.early = []; for (const c of l) if (this.pc === pc) await pc.addIceCandidate(c).catch(() => {}); }
  /* 안 되거나 끊기면 닫고, 방장이 몇 번 다시 해 봄. 그동안은 포톤으로 감 */
  fail() { this.why(); this.drop(); if (this.live && this.host && this.tries < TRIES) this.redo = setTimeout(() => { if (this.live && this.others) this.offer(); }, 2500); }
  /* 왜 안 됐는지 기록: 주소는 안 적고 종류만(가린 주소 m, 그냥 주소 i, 바깥 주소 x)과 상태만 */
  why() { const c = l => ['m', 'i', 'x'].map(k => k + l.filter(x => x === k).length).join(''); const { pc } = this; if (pc) this.h.trace?.(`direct ${this.host ? 'host' : 'guest'} try${this.tries} my ${c(this.my)} op ${c(this.op)} ice ${pc.iceConnectionState} ${pc.connectionState} sig ${pc.signalingState}`); }
  kind(c) { const s = String(c?.candidate || '').split(' '); return !s[4] ? '-' : s[4].endsWith('.local') ? 'm' : s[7] === 'host' ? 'i' : 'x'; }
  drop() { clearTimeout(this.wait); clearTimeout(this.redo); const { pc, ch } = this; this.pc = this.ch = null; this.id = 0; this.lastWin = -1e9; if (ch) ch.onopen = ch.onclose = ch.onmessage = null; try { ch?.close(); } catch {} try { pc?.close(); } catch {} }

  /* 미리 받아 두기 */
  static warm() { (g.TRANSPORT || g.LobbyTransport || g.PhotonTransport)?.warm?.(); }
  /* 끊긴 뒤 같은 코드로 돌아가기. 상대 쪽도 새 사람이 들어온 것으로 보고 번호를 처음부터 셈 */
  again(code, host, h) { this.drop(); this.tries = 0; this.fresh(); this.met = false; return this.base.again(code, host, h); }

  /* 지금 상대 신호가 직접 오고 있는지 */
  get direct() { return performance.now() - this.lastWin < 1500; }
  get share() { const [a, b] = this.won; return a + b ? b / (a + b) : 0; }
  async create() { this.host = true; return this.base.create(); }
  async join(c) { this.host = false; return this.base.join(c); }
  message(o) { return this.base.message(o); }
  get others() { return this.base.others ?? 1; } get place() { return this.base.place; } get rtt() { return this.base.rtt; } get regions() { return this.base.regions; } get port() { return this.base.port; } get fast() { return this.base.fast; }
  begin(dt) { this.base.begin(dt); } end() { this.base.end(); }
  close() { this.live = false; this.drop(); this.base?.close(); }
}
g.DuoTransport = DuoTransport;
})(typeof globalThis !== 'undefined' ? globalThis : window);
