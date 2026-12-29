/* ============================================================
   화면 흐름과 조작: 로그인 -> 꾸미기(한 번만) -> 무기 고르기 -> 방 -> 싸움 -> 결과
   ============================================================ */
{
const $ = i => document.getElementById(i), F = window.CF, B = window.BAL, S = window.SIM, V = window.VIEW, K = S.KEY, ST = S.ST;
const VERSION = 4, STEP = 1000 / 60;
const WC = { 기본: '', 하양: '#eef0f5', 검정: '#3a3f4e', 빨강: '#b83a30', 초록: '#2f7a4d', 노랑: '#e0ae34', 하늘: '#6f9fd8' };
const DEF = { hair: '단정한', face: '기본', eyes: '기본', brows: '일자', mouth: '다문', glasses: '없음', acc: '없음', skin: '보통', hairColor: '검정', wear: '교복', wearColor: '', build: '보통', headSize: '보통' };
const GEAR = Object.keys(B.MOVES), WEARS = Object.keys(B.WEAR);
const TABS = [['무기', []], ['옷', [['wear', '옷 (능력이 달라)', 'body'], ['wearColor', '옷 색', 'sw'], ['build', '체형', 't'], ['headSize', '머리 크기', 't']]], ['머리', [['hair', '머리 모양', 'head'], ['hairColor', '머리 색', 'sw']]], ['얼굴', [['eyes', '눈', 'face'], ['brows', '눈썹', 'face'], ['mouth', '입', 'face'], ['face', '얼굴형', 'bald'], ['skin', '피부색', 'sw']]], ['소품', [['glasses', '안경', 'head'], ['acc', '소품', 'head']]]];
const listOf = k => k === 'wear' ? WEARS : F.LIST[k];
const store = { get(k) { for (const s of ['sessionStorage', 'localStorage']) try { const v = window[s].getItem(k); if (v) return v; } catch {} return null; }, set(k, v) { for (const s of ['sessionStorage', 'localStorage']) try { window[s].setItem(k, v); } catch {} } };
/* 저장된 값이나 상대가 보낸 값은 목록에 있는 것만 받음 */
const validLook = l => { const o = { ...DEF }; for (const k in F.LIST) if (listOf(k).includes(l?.[k])) o[k] = l[k]; o.wearColor = /^#[0-9a-f]{6}$/.test(l?.wearColor || '') ? l.wearColor : ''; return o; };
const validName = n => String(n || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 6);
const validKit = k => { const look = validLook(k?.look); return { uid: k?.uid || '', look, weapon: GEAR.includes(k?.weapon) ? k.weapon : GEAR[0], wear: look.wear, name: validName(k?.name) }; };

/* 비공개 Claude 페이지는 바깥 서버 연결이 막혀 있어서 로그인 없이 혼자 연습만 됨 */
const GUEST = /claude/.test(location.hostname);
let look = { ...DEF }, gun = GEAR[0], myName = '', tab = 0, maker, screen = 'make', acct = null, char = null; /* char = 저장된 내 캐릭터. 없으면 아직 만드는 중 */
const readDraft = () => { try { const d = JSON.parse(store.get('yi-proto')); if (d) { look = validLook(d.look); if (GEAR.includes(d.gun)) gun = d.gun; } } catch {} }; readDraft();
const keep = () => { if (!char) store.set('yi-proto', JSON.stringify({ look, gun })); };
const myKit = () => validKit({ look, weapon: gun, name: myName, uid: acct?.uid });
const btn = (txt, on, fn) => { const b = document.createElement('button'); b.type = 'button'; b.append(txt); b.setAttribute('aria-pressed', on); b.onclick = fn; return b; };
const say = t => { $('msg').textContent = t; clearTimeout(say.t); say.t = setTimeout(() => $('msg').textContent = '', 3500); };

/* ---------- 꾸미기 ---------- */
function acts() { const W = F.WEAPONS[gun], o = $('acts'); o.textContent = ''; for (const [a, n, k] of [['기본', W.skills.기본, '공격'], ['기술1', W.skills.기술1, '기술'], ['기술2', W.skills.기술2, '방향+기술'], ['필살기', W.skills.필살기, '필살기']]) { const b = btn('', maker?.anim === a, () => maker.play(a)), s = document.createElement('small'); s.textContent = k; b.append(s, n); o.append(b); } if (screen === 'make') V.size(o.offsetHeight + 14); }
function opts() {
  const o = $('opts'), y = o.scrollTop; o.textContent = ''; const add = (t, c = 'grid') => { const h = document.createElement('h2'), d = document.createElement('div'); h.textContent = t; d.className = c; o.append(h, d); return d; };
  if (!tab) { const d = add('무기 고르기', 'grid w'); for (const w of GEAR) { const b = btn(w, w === gun, () => takeGun(w)), s = document.createElement('small'), i = new Image(); s.textContent = F.WEAPONS[w].desc; i.alt = ''; i.src = V.thumb(look, 'gun', w); b.append(s); b.prepend(i); d.append(b); } }
  for (const [k, name, kind] of TABS[tab][1]) { const d = add(name, k === 'wear' ? 'grid w' : 'grid'); for (const v of k === 'wearColor' ? Object.keys(WC) : listOf(k)) {
    const val = k === 'wearColor' ? WC[v] : v, l = { ...look, [k]: val }, b = btn(v, look[k] === val, () => { look = { ...look, [k]: val }; maker.set(look, gun); keep(); opts(); });
    if (k === 'wear') { const W = B.WEAR[v], s = document.createElement('small'); s.textContent = `체력 ${W.hp} · 빠르기 ${Math.round(W.speed * 100)} · 방어: ${W.guard}`; const s2 = document.createElement('small'); s2.textContent = W.desc; b.append(s, s2); }
    if (kind === 't') b.className = 't'; else if (kind === 'sw') { b.className = 't'; const s = document.createElement('span'); s.className = 'sw'; s.style.background = k === 'hairColor' ? F.HAIRC[v] : k === 'skin' ? F.SKINS[v] : val || 'linear-gradient(90deg,#f1f3f7 33%,#2b3558 33% 66%,#a2a8b4 66%)'; b.prepend(s); }
    else { const i = new Image(); i.alt = ''; i.src = V.thumb(kind === 'face' ? { ...l, hair: '올린짧은', glasses: '없음', acc: '없음', wear: '티셔츠' } : kind === 'bald' ? { ...l, hair: '올린짧은', glasses: '없음', acc: '없음' } : l, kind === 'bald' ? 'face' : kind); b.prepend(i); } d.append(b); } }
  o.scrollTop = y;
}
/* 무기만은 언제든 바꿀 수 있음. 저장이 안 되면 되돌림 */
function takeGun(w) { const old = gun; if (w === gun) return maker.play('준비'); gun = w; maker.take(w); keep(); acts(); opts(); if (char) { char.weapon = w; acct.setWeapon(w).catch(e => { console.warn('무기 저장 실패', e.detail); if (gun === w && char) { gun = char.weapon = old; maker.take(old); acts(); opts(); } say('무기를 저장 못 했어. ' + e.message); }); } }
function tabs() { $('tabs').textContent = ''; if (char) tab = 0; $('tabs').hidden = !!char; $('note').hidden = GUEST; $('note').textContent = char ? '바꿀 수 있는 건 무기뿐이야. 언제든 바꿔도 돼.' : '한 번 정하면 못 바꾸니까 천천히 골라. 정하기 전에 연습해 봐도 돼.'; TABS.forEach(([n], i) => { const b = btn(n, false, () => { tab = i; tabs(); $('opts').scrollTop = 0; opts(); }); b.removeAttribute('aria-pressed'); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === tab); $('tabs').append(b); }); }
function goButtons() { const r = room; $('solo').textContent = r ? '방에서 나가기' : '혼자 연습'; $('online').textContent = r ? '다 골랐어, 붙자' : char || GUEST ? '친구랑 붙기' : '이 캐릭터로 정하기'; $('rand').hidden = !!char; $('out').hidden = !acct?.uid || !!r; $('whoami').textContent = char ? char.name : ''; $('change').textContent = char ? '무기 바꾸기' : '캐릭터 바꾸기'; }

function show(s) { screen = s; document.body.dataset.screen = s === 'fight' ? 'fight' : 'make'; $('room').hidden = s !== 'room'; $('auth').hidden = s !== 'auth'; $('sure').hidden = s !== 'sure'; $('hud').hidden = s !== 'fight'; maker.show(s !== 'fight'); V.setMode(s === 'fight' ? 'fight' : 'make'); if (s !== 'fight') { acts(); goButtons(); } window.Music.play(s === 'fight' ? 'fight' : 'lobby'); }

/* ---------- 소리 ---------- */
const wake = () => { F.sound.load(window.asset('lib/sfx.mp3')); window.Music.wake(); };
for (const e of ['pointerdown', 'touchend', 'keydown']) addEventListener(e, wake, true);
const sndText = () => $('snd').textContent = F.sound.on ? '소리 켜짐' : '소리 꺼짐'; F.sound.on = store.get('yi-sound') !== 'off'; window.Music.on = F.sound.on; sndText();
$('snd').onclick = () => { F.sound.on = !F.sound.on; store.set('yi-sound', F.sound.on ? 'on' : 'off'); sndText(); window.Music.on = F.sound.on; };

/* ---------- 조작 ---------- */
const held = {}; let tapped = 0, stick = 0;
const sample = () => { let v = tapped | stick; tapped = 0; for (const k in held) if (held[k]) v |= K[k]; return v; };
const press = (k, on) => { if (on && !held[k]) tapped |= K[k]; held[k] = on; };
const KB = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', Space: 'U', ArrowDown: 'D', KeyS: 'D', KeyJ: 'A', KeyZ: 'A', KeyK: 'S', KeyX: 'S', KeyL: 'G', KeyC: 'G', KeyI: 'X', KeyV: 'X' };
addEventListener('keydown', e => { const k = KB[e.code]; if (screen !== 'fight' || !k || e.repeat && k) { if (screen === 'fight' && k) e.preventDefault(); return; } e.preventDefault(); document.body.classList.add('kb'); press(k, true); });
addEventListener('keyup', e => { const k = KB[e.code]; if (k) press(k, false); });
const letGo = () => { for (const k in held) held[k] = false; stick = 0; sp = null; knob(0, 0); document.querySelectorAll('.btns button').forEach(b => b.classList.remove('on')); }; addEventListener('blur', letGo);
let sp = null; const knob = (x, y) => $('stick').firstElementChild.style.transform = `translate(${x}px,${y}px)`;
/* 화면 왼쪽 절반 어디를 눌러도 그 자리가 스틱이 됨 */
$('hud').addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') document.body.classList.remove('kb'); if (e.target.closest('button,#end') || e.clientX > innerWidth * .5 || sp) return; e.preventDefault(); sp = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => { if (!sp || e.pointerId !== sp.id) return; let x = e.clientX - sp.x, y = e.clientY - sp.y; const d = Math.hypot(x, y), M = 52; if (d > M * 1.5) { sp.x += x * (1 - M * 1.5 / d); sp.y += y * (1 - M * 1.5 / d); x = e.clientX - sp.x; y = e.clientY - sp.y; } stick = (x < -15 ? K.L : 0) | (x > 15 ? K.R : 0) | (y < -30 && -y > Math.abs(x) * .7 ? K.U : 0) | (y > 28 && y > Math.abs(x) * .7 ? K.D : 0); const k = Math.min(1, M / Math.max(1, Math.hypot(x, y))); knob(x * k, y * k); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (sp && e.pointerId === sp.id) { sp = null; stick = 0; knob(0, 0); } });
document.querySelectorAll('.btns button').forEach(b => { const k = b.dataset.k, dn = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} press(k, true); b.classList.add('on'); navigator.vibrate?.(8); }, up = () => { press(k, false); b.classList.remove('on'); }; b.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up); });
for (const n of ['contextmenu', 'dblclick', 'gesturestart']) addEventListener(n, e => { if (screen === 'fight') e.preventDefault(); }); document.addEventListener('touchmove', e => { if (screen === 'fight') e.preventDefault(); }, { passive: false });

/* ---------- 싸움 ---------- */
let G = null; /* { play, fight, bot, me, kits, online, acc } */
function startFight({ kits, me, online = false, no = 1, bot = null }) {
  stopFight(); letGo(); tapped = 0; const kit = kits.map(k => ({ weapon: k.weapon, wear: k.wear })); const play = new Netplay({ kit, me, no, send: b => online ? room?.net.bytes(b) : true });
  G = { play, me, kits, online, bot, acc: 0, fight: new V.Fight(kits, me), lag: [1, 1], done: false, still: 0 }; $('end').hidden = true; $('call').textContent = ''; $('nums').textContent = ''; $('wait').hidden = true; show('fight'); $('endM').textContent = '';
  kits.forEach((k, i) => { const e = $('b' + i); e.classList.toggle('mine', i === me); e.querySelector('.nm').textContent = nameOf(i); }); const w = F.WEAPONS[kits[me].weapon].skills; $('kA').firstElementChild.textContent = '공격'; $('kG').firstElementChild.textContent = B.WEAR[kits[me].wear].guard; G.skill = [w.기술1, w.기술2]; hudCache = {}; try { navigator.wakeLock?.request('screen').then(l => G ? G.lock = l : l.release()).catch(() => {}); } catch {}
}
const nameOf = i => G.kits[i].name || (G.online ? (i === G.me ? '나' : '상대') : i === G.me ? '나' : '연습 상대');
function stopFight() { if (!G) return; G.fight.dispose(); G.lock?.release?.().catch?.(() => {}); G = null; }
let hudCache = {}; const put = (id, v, fn) => { if (hudCache[id] !== v) { hudCache[id] = v; fn(v); } };
function hud(s, out, dt) {
  for (let i = 0; i < 2; i++) { const p = s.p[i], max = B.WEAR[s.kit[i].wear].hp, e = $('b' + i), r = p.hp / max; G.lag[i] = Math.max(r, G.lag[i] - dt * (p.combo ? .05 : .7)); if (r > G.lag[i] - .001) G.lag[i] = r;
    put('hp' + i, r, v => { e.querySelector('.v').style.transform = `scaleX(${v})`; e.querySelector('.hp em').textContent = Math.ceil(p.hp); e.classList.toggle('low', v < .25); }); put('lg' + i, Math.round(G.lag[i] * 500), v => e.querySelector('.lag').style.transform = `scaleX(${v / 500})`);
    put('ga' + i, Math.floor(p.g), v => { e.querySelector('.ga i').style.transform = `scaleX(${v / 100})`; e.querySelector('.ga').classList.toggle('full', v >= 100); e.querySelector('.ga em').textContent = v >= 100 ? '필살기!' : ''; }); put('wn' + i, p.win, v => e.querySelector('.pips').textContent = Array.from({ length: B.RULE.roundsToWin }, (_, k) => k < v ? '●' : '○').join(''));
    const m = $('marks').children[i], [x, y] = out.mark[i]; m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; put('mk' + i, i === G.me, v => { m.classList.toggle('mine', v); m.textContent = v ? '나\n▼' : nameOf(i); }); }
  for (const h of out.hits) { const n = document.createElement('span'); n.className = 'num' + (h.big ? ' big' : ''); n.textContent = h.kind === 4 ? `반격! ${h.dm}` : h.kind === 2 ? `버팀 ${h.dm}` : h.kind === 3 ? `어질! ${h.dm}` : h.combo > 1 ? `${h.dm} (${h.combo}연속)` : h.dm; n.style.transform = `translate(${h.sx.toFixed(0)}px,${h.sy.toFixed(0)}px) translate(-50%,-60%)`; $('nums').append(n); setTimeout(() => n.remove(), 760); }
  const p = s.p[G.me], ult = s.fz > 0 ? 1 - s.fw : -1, pt = s.pt / 60; put('rd', s.round, v => { $('rnd').textContent = v + '판'; if (s.p.every(p => p.win === B.RULE.roundsToWin - 1)) window.Music.play('final'); }); let c = '';
  if (s.ph === 0) c = pt < B.RULE.readyTime - .55 ? `${s.round}판` : '시작!'; else if (ult >= 0) c = F.WEAPONS[s.kit[ult].weapon].skills.필살기; else if (s.ph === 2) c = s.last === 2 ? '둘 다 쓰러짐' : pt < 1 ? 'K.O.' : `${nameOf(s.last)} 승`; put('cl', c, v => $('call').textContent = v);
  /* 버튼: 이름, 남은 시간(숫자) */
  const dir = (sample.last & (K.L | K.R | K.D | K.U)) ? 1 : 0; put('sk', dir, v => $('kS').firstElementChild.textContent = G.skill[v]); const cd = (id, f, ready) => put(id, f > 0 ? (f / 60).toFixed(1) : ready, v => { const e = $(id); e.lastElementChild.textContent = v; e.classList.toggle('off', f > 0); }); cd('kS', dir ? p.c2 : p.c1, dir ? '방향+기술' : '기술'); { const st = p.st, esc = S.escape(s, G.me), hurt = st === ST.맞음 || st === ST.어질 || st === ST.넘어짐; cd('kG', hurt ? (esc ? 0 : p.ce) : p.cg, esc ? '지금!' : '방어'); put('kgr', esc, v => $('kG').classList.toggle('ready', v)); } put('kx', Math.floor(p.g), v => { $('kX').lastElementChild.textContent = v >= 100 ? '지금!' : v + '%'; $('kX').classList.toggle('off', v < 100); $('kX').classList.toggle('ready', v >= 100); });
  if (G.online) { const t = G.play.stat, a = Math.round(t.rtt); put('pg', a + ':' + (performance.now() / 500 | 0), () => $('ping').textContent = a ? `딜레이 ${a}ms ${grade(a)} · ${room?.net.place || '포톤'} 서버 ${room?.net.rtt || '-'}ms` : '딜레이 재는 중'); } else put('pg', 'solo', () => $('ping').textContent = '혼자 연습 (딜레이 없음)');
}
const grade = a => a <= 80 ? '◎ 좋음' : a <= 150 ? '○ 할 만함' : '△ 느림';
function finish(s) {
  G.done = true; const win = s.over === G.me; $('endT').textContent = win ? '이겼다!' : '졌다'; const m = G.play.summary(); $('endN').textContent = `${s.p[0].win} 대 ${s.p[1].win}` + (G.online ? `\n상대까지 왕복 딜레이: 보통 ${m.mid}ms, 느릴 때 ${m.worst}ms, 최고 ${m.max}ms\n멈춰서 기다린 시간: ${(m.stallMs / 1000).toFixed(1)}초 (${m.stalls}번)` + (m.desync ? `\n화면이 어긋나서 다시 맞춘 횟수: ${m.desync}` : '') : ''); $('again').disabled = false; $('again').textContent = '다시 하기'; $('end').hidden = false;
}
let last = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; const net = room?.net; if (net && room.code && (!G || G.done) && now - (room.hiAt || 0) > 1000) { room.hiAt = now; hello(); } if (net) try { net.begin(dt); } catch (e) { console.warn(e); }
  if (screen === 'fight' && G) {
    const P = G.play; G.acc = Math.min(G.acc + dt * 1000 * P.speed, STEP * 6); let ok = true;
    while (G.acc >= STEP) { const v = sample(); sample.last = v; const inp = G.auto ? G.auto(P.state) : v; if (!G.online) { const f = P.F + B.RULE.inputDelay, b = G.bot ? G.bot(P.state) : 0; P.inp[1 - G.me][f] = b; P.opLast = f; } if (!P.advance(inp)) { tapped |= v & 240; G.acc = 0; ok = false; break; } G.acc -= STEP; }
    if (G.online) { P.ping(); G.still = ok ? 0 : G.still + dt; put('wt', G.still > .35, v => $('wait').hidden = !v); if (performance.now() - P.stat.lastIn > 9000 && !G.done) { over('상대한테서 신호가 끊겼어'); } }
    if (G) { const s = P.state, out = G.fight.update(P.prev, s, clamp01(G.acc / STEP), dt); hud(s, out, dt); if (s.ph === 3 && !G.done && s.pt > B.RULE.maxRollback + 2) finish(s); }
  } else maker.update(dt);
  if (net && room) try { net.end(); } catch (e) { console.warn(e); }
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

/* ---------- 방 ---------- */
let room = null; /* { net, code, host, op, ready, no } */
const roomMsg = t => $('roomMsg').textContent = t; const Transport = () => window.TRANSPORT || window.PhotonTransport;
function roomScreen() { $('roomPick').hidden = !!room?.code; $('roomWait').hidden = !(room?.code && room.host && !room.op); $('codeBig').textContent = room?.code || ''; for (const b of ['mkRoom', 'joinRoom']) $(b).disabled = false; show('room'); }
function dropRoom() { const r = room; room = null; r?.net?.close(); goButtons(); }
function over(why) { stopFight(); dropRoom(); roomScreen(); roomMsg(why); }
async function openRoom(host, code) {
  if (GUEST) return roomMsg('이 페이지에서는 포톤 연결이 막혀 있어. 여기선 혼자 연습만 돼.');
  await acct.busy.catch(() => {}); for (const b of ['mkRoom', 'joinRoom']) $(b).disabled = true; roomMsg('싸움 서버에 연결하는 중'); const r = { host, op: null, ready: true, no: 0 }; let mine = true; const live = () => mine && (room === r || !r.net);
  try {
    r.net = await Transport().open({ joined: () => { if (room === r) hello(); }, left: () => { if (room === r) { if (G?.done || !G) { r.op = null; } if (host && !G) { roomScreen(); roomMsg('친구가 나갔어. 방은 그대로 있어.'); } else over('상대가 나갔어'); } }, closed: m => { if (room === r) over(m); }, message: m => { if (room === r) onMessage(m); }, bytes: b => { if (room === r && G?.online) G.play.recv(b); } });
    if (screen !== 'room') { r.net.close(); return; } room = r; r.code = host ? await r.net.create() : (await r.net.join(code), code); if (room !== r) { r.net.close(); return; } roomMsg(host ? '' : '들어왔어. 상대를 기다리는 중'); roomScreen(); hello();
  } catch (e) { console.warn('방 열기 실패', e.code, e.detail); mine = false; if (room === r) room = null; r.net?.close(); if (screen === 'room') { roomScreen(); roomMsg(`${e.message}. 다시 눌러 봐. (${e.code || '오류'})`); } }
}
/* 싸우는 중이 아니면 1초마다 다시 보냄(하나 놓쳐도 이어지게). 서로 계정 번호만 알려 주고, 모습과 이름은 각자 서버에서 불러옴. 상대를 다 불러온 뒤에만 준비됐다고 함 */
const hello = async () => { const r = room; if (!r?.code) return; await acct.busy.catch(() => {}); if (room === r) r.net.message({ k: 'hi', v: VERSION, uid: acct.uid, weapon: gun, ready: !!r.ready && !!r.op?.kit, no: r.no }); };
async function onMessage(m) {
  if (!m || typeof m !== 'object') return; const r = room;
  if (m.k === 'hi') {
    if (m.v !== VERSION) return over('둘이 게임 버전이 달라. 둘 다 새로고침해 줘'); if (typeof m.uid !== 'string' || !/^[0-9a-f-]{36}$/.test(m.uid)) return; if (m.uid === acct.uid) return over('같은 계정끼리는 못 붙어. 다른 계정으로 들어와 줘');
    if (r.op && r.op.uid !== m.uid) r.op = null; if (!r.op) { const o = r.op = { uid: m.uid, kit: null, ready: false }; hello(); acct.fighter(m.uid).then(c => { if (room !== r || r.op !== o) return; if (!c) return over('상대가 아직 캐릭터를 안 만들었어'); o.kit = validKit({ ...c, uid: m.uid, weapon: GEAR.includes(o.weapon) ? o.weapon : c.weapon }); hello(); tryStart(); }).catch(e => { if (room === r) over('상대 캐릭터를 못 불러왔어. ' + e.message); }); }
    const o = r.op; if (GEAR.includes(m.weapon)) { o.weapon = m.weapon; if (o.kit) o.kit.weapon = m.weapon; } o.ready = !!m.ready && (m.no | 0) === r.no; const nm = o.kit?.name || '상대'; if (G?.done) $('endM').textContent = o.ready ? `${nm}: 다시 하재` : `${nm}: 무기 바꾸는 중`; else if (screen === 'make') say(o.ready ? '상대는 준비됐어' : '상대도 무기를 고르는 중'); tryStart();
  } else if (m.k === 'go' && !r.host && r.op?.kit && Array.isArray(m.guns) && m.guns.every(w => GEAR.includes(w))) { r.op.ready = false; r.no = m.no | 0; r.ready = false; startFight({ kits: [{ ...r.op.kit, weapon: m.guns[0] }, { ...myKit(), weapon: m.guns[1] }], me: 1, online: true, no: r.no }); }
}
function tryStart() { const r = room; if (!r?.host || !r.ready || !r.op?.ready || !r.op.kit || (G && !G.done)) return; r.no++; const kits = [myKit(), { ...r.op.kit }]; r.ready = false; r.op.ready = false; r.net.message({ k: 'go', no: r.no, guns: kits.map(k => k.weapon) }); startFight({ kits, me: 0, online: true, no: r.no }); }

$('solo').onclick = () => { if (room) { dropRoom(); say('방에서 나왔어'); return; } const r = () => Math.random(), pick = a => a[r() * a.length | 0], l = {}; for (const k in F.LIST) l[k] = pick(listOf(k)); l.hairColor = '검정'; l.headSize = '보통'; startFight({ kits: [myKit(), validKit({ look: l, weapon: pick(GEAR), name: '' })], me: 0, bot: makeBot(1, 1) }); };
$('online').onclick = () => { if (room) { room.ready = true; hello(); if (!room.op?.ready) say('준비 완료! 상대를 기다리는 중'); tryStart(); return; } if (!char && !GUEST) return askSure(); roomMsg(''); roomScreen(); };
$('roomBack').onclick = () => { dropRoom(); show('make'); }; $('mkRoom').onclick = () => openRoom(true); $('joinRoom').onclick = () => { const c = $('code').value.replace(/\D/g, ''); if (c.length !== 4) return roomMsg('코드 네 자리를 넣어 줘'); openRoom(false, c); };
$('code').oninput = () => $('code').value = $('code').value.replace(/\D/g, '').slice(0, 4); $('code').onkeydown = e => { if (e.key === 'Enter') $('joinRoom').click(); };
$('again').onclick = () => { if (!G) return; if (!G.online) { const { kits } = G; startFight({ kits, me: 0, bot: makeBot(1, 1) }); return; } room.ready = true; $('again').disabled = true; $('again').textContent = '상대 기다리는 중'; hello(); tryStart(); };
$('change').onclick = () => { stopFight(); show('make'); if (room) { room.ready = false; hello(); say(`방 ${room.code}에 그대로 있어`); } };
$('leave').onclick = () => { stopFight(); dropRoom(); show('make'); };
let q = 0; $('quit').onclick = () => { if (performance.now() - q > 2500) { q = performance.now(); $('quit').textContent = '한 번 더 누르면 나감'; setTimeout(() => $('quit').textContent = '나가기', 2500); return; } q = 0; $('quit').textContent = '나가기'; $('leave').onclick(); };
$('rand').onclick = () => { const l = {}; for (const k in F.LIST) { const a = listOf(k); l[k] = a[Math.random() * a.length | 0]; } if (Math.random() < .6) l.acc = '없음'; if (Math.random() < .7) l.hairColor = '검정'; l.headSize = '보통'; const w = Object.values(WC); l.wearColor = w[Math.random() * w.length | 0]; look = validLook(l); maker.set(look, gun); keep(); opts(); };

/* ---------- 정하기: 한 번뿐이라 못 바꾼다고 확실히 알림 ---------- */
function askSure() { $('sureI').src = V.thumb(look, 'body'); $('sureL').textContent = `${look.hair} 머리 · ${look.wear}(${B.WEAR[look.wear].guard}) · ${look.build} 체형 · 지금 무기 ${gun}`; $('sureC').checked = false; $('sureYes').disabled = true; $('sureM').textContent = ''; show('sure'); }
$('sureC').onchange = () => $('sureYes').disabled = !$('sureC').checked; $('sureNo').onclick = () => show('make');
$('sureYes').onclick = async () => { const n = $('name').value.trim(); if (!/^[가-힣a-zA-Z0-9]{1,6}$/.test(n)) return $('sureM').textContent = '이름은 한글, 영어, 숫자로 1~6글자야'; $('sureYes').disabled = true; $('sureM').textContent = '저장하는 중'; try { setChar(await acct.create(n, look, gun)); show('make'); say('정했어! 이제 무기만 바꿀 수 있어'); } catch (e) { console.warn('캐릭터 저장 실패', e.detail); $('sureM').textContent = e.message; if (e.code === 'has') enter(); else $('sureYes').disabled = !$('sureC').checked; } };
function setChar(c) { char = c && { ...c, look: validLook(c.look) }; if (char) { look = char.look; gun = GEAR.includes(char.weapon) ? char.weapon : GEAR[0]; myName = char.name; } else { myName = ''; readDraft(); } maker.set(look, gun); maker.play('준비'); tab = 0; tabs(); opts(); }

/* ---------- 로그인 ---------- */
let joining = false; const authMode = up => { joining = up; $('tabIn').setAttribute('aria-selected', !up); $('tabUp').setAttribute('aria-selected', up); $('authT').textContent = up ? '계정 만들기' : '로그인'; $('authGo').textContent = up ? '만들고 시작하기' : '로그인'; $('pw2L').hidden = $('authN').hidden = !up; $('pw').autocomplete = up ? 'new-password' : 'current-password'; $('authM').textContent = ''; };
$('tabIn').onclick = () => authMode(false); $('tabUp').onclick = () => authMode(true);
$('authF').onsubmit = async e => { e.preventDefault(); const u = $('uid').value, p = $('pw').value; if (joining && p !== $('pw2').value) return $('authM').textContent = '비밀번호 두 개가 서로 달라'; $('authGo').disabled = true; $('authM').textContent = joining ? '만드는 중' : '들어가는 중'; try { await (joining ? acct.signup(u, p) : acct.login(u, p)); $('pw').value = $('pw2').value = ''; await enter(); } catch (x) { console.warn('로그인/가입 실패', x.code, x.detail); $('authM').textContent = x.message; } $('authGo').disabled = false; };
$('out').onclick = async () => { await acct.busy.catch(() => {}); await acct.logout(); setChar(null); authMode(false); show('auth'); };
/* 로그인한 뒤: 캐릭터가 있으면 무기 고르기로, 없으면 만들기로 */
async function enter() { setChar(await acct.character()); show('make'); }
async function begin() { if (GUEST) return show('make'); acct = new (window.BACKEND || window.Account)(); authMode(false); show('auth'); $('authM').textContent = '서버에 연결하는 중'; try { if (await acct.resume()) return await enter(); $('authM').textContent = ''; } catch (e) { $('authM').textContent = e.message; } }

/* ---------- 시작 ---------- */
let ok = true; try { V.setup($('cv')); } catch (e) { console.error(e); $('err').hidden = false; $('err').append(` (${e.message})`); ok = false; }
if (ok) {
  maker = new V.Maker(); maker.set(look, gun); maker.h = acts; if (matchMedia?.('(hover:hover) and (pointer:fine)').matches) document.body.classList.add('kb'); tabs(); opts(); show('make'); begin(); const ro = new ResizeObserver(() => screen === 'fight' ? V.size() : V.size($('acts').offsetHeight + 14)); ro.observe($('stage'));
  let drag = null; $('cv').addEventListener('pointerdown', e => { if (screen !== 'fight') { drag = [e.clientX, maker.yaw]; maker.goal = null; } }); addEventListener('pointermove', e => { if (drag) maker.yaw = drag[1] + (e.clientX - drag[0]) * .011; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => drag = null);
  requestAnimationFrame(t => { last = t; loop(t); });
}
window.__game = { get state() { return G?.play.state; }, get play() { return G?.play; }, get screen() { return screen; }, get room() { return room; }, auto(f) { if (G) G.auto = f; }, startFight, myKit, get char() { return char; } };
}
