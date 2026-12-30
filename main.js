/* ============================================================
   화면 흐름과 조작: 로그인 -> 꾸미기(한 번만) -> 무기와 옷 고르기, 사기 -> 방 -> 싸움 -> 결과와 코인
   ============================================================ */
{
const Fit = window.Fit || { at: e => [e.clientX, e.clientY], done() {}, leave() {}, get w() { return innerWidth; } }; /* 폰 가로 화면은 fit.js */
const $ = i => document.getElementById(i), F = window.CF, B = window.BAL, S = window.SIM, V = window.VIEW, Z = window.SetUI, M = window.Menus, Loading = M.Loading, K = S.KEY, ST = S.ST;
const VERSION = 24, STEP = 1000 / 60;
const WC = { 기본: '', 하양: '#eef0f5', 검정: '#3a3f4e', 빨강: '#b83a30', 초록: '#2f7a4d', 노랑: '#e0ae34', 하늘: '#6f9fd8' };
const DEF = { hair: '단정한', face: '기본', eyes: '기본', brows: '일자', mouth: '다문', glasses: '없음', acc: '없음', skin: '보통', hairColor: '검정', wear: '교복', wearColor: '', build: '보통', headSize: '보통' };
const GEAR = Object.keys(B.MOVES), LATER = { weapon: B.LATER, wear: B.LATER_WEAR } /* 시작 코인으로는 못 사는 상점 무기와 옷 */, WEARS = Object.keys(B.WEAR);
const TABS = [['무기', []], ['옷', [['wear', '옷 (능력이 달라)', 'body'], ['wearColor', '옷 색 (공짜, 언제든 바꿔도 돼)', 'sw'], ['build', '체형', 't'], ['headSize', '머리 크기', 't']]], ['머리', [['hair', '머리 모양', 'head'], ['hairColor', '머리 색', 'sw']]], ['얼굴', [['eyes', '눈', 'face'], ['brows', '눈썹', 'face'], ['mouth', '입', 'face'], ['face', '얼굴형', 'bald'], ['skin', '피부색', 'sw']]], ['소품', [['glasses', '안경', 'head'], ['acc', '소품', 'head']]], ['배경', []]];
const MAPS = window.STAGES, MAPTAB = TABS.length - 1; /* 싸움 배경(stages.js). 보이는 것만 다름 */
const listOf = k => k === 'wear' ? WEARS : F.LIST[k];
const store = { get(k) { for (const s of ['sessionStorage', 'localStorage']) try { const v = window[s].getItem(k); if (v) return v; } catch {} return null; }, set(k, v) { for (const s of ['sessionStorage', 'localStorage']) try { window[s].setItem(k, v); } catch {} } };
/* 저장된 값이나 상대가 보낸 값은 목록에 있는 것만 받음 */
const validLook = l => { const o = { ...DEF }; for (const k in F.LIST) if (listOf(k).includes(l?.[k])) o[k] = l[k]; o.wearColor = /^#[0-9a-f]{6}$/.test(l?.wearColor || '') ? l.wearColor : ''; return o; };
const validName = n => String(n || '').replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 6);
const validKit = k => { const look = validLook(k?.look); return { uid: k?.uid || '', look, weapon: GEAR.includes(k?.weapon) ? k.weapon : GEAR[0], wear: look.wear, name: validName(k?.name) }; };

/* 비공개 Claude 페이지는 바깥 서버 연결이 막혀 있어서 로그인 없이 혼자 연습만 됨 */
const GUEST = /claude/.test(location.hostname);
let look = { ...DEF }, gun = GEAR[0], myName = '', tab = 0, maker, screen = 'make', acct = null, char = null; /* char = 저장된 내 캐릭터. 없으면 아직 만드는 중 */
const readDraft = () => { try { const d = JSON.parse(store.get('yi-proto')); if (d) { look = validLook(d.look); if (!GUEST && LATER.wear.includes(look.wear)) look.wear = DEF.wear; if (GEAR.includes(d.gun) && (GUEST || !LATER.weapon.includes(d.gun))) gun = d.gun; } } catch {} }; readDraft();
const keep = () => { if (!char) store.set('yi-proto', JSON.stringify({ look, gun })); };
const gear = k => k.weapon + '|' + (k.wear || k.look?.wear) + '|' + (k.look?.wearColor || ''), has = (kind, v) => !char || char.own[kind].includes(v);
const myKit = () => validKit({ look, weapon: gun, name: myName, uid: acct?.uid });
const btn = (txt, on, fn) => { const b = document.createElement('button'); b.type = 'button'; b.append(txt); b.setAttribute('aria-pressed', on); b.onclick = fn; return b; };
const say = t => { $('msg').textContent = t; clearTimeout(say.t); say.t = setTimeout(() => $('msg').textContent = '', 3500); };

/* ---------- 꾸미기 ---------- */
function acts() { const W = F.WEAPONS[gun], o = $('acts'); o.textContent = ''; for (const [a, n, k] of [['기본', W.skills.기본, '공격'], ['기술1', W.skills.기술1, '기술'], ['기술2', W.skills.기술2, '방향+기술'], ['필살기', W.skills.필살기, '필살기']]) { const b = btn('', maker?.anim === a, () => maker.play(a)), s = document.createElement('small'); s.textContent = k; b.append(s, n); o.append(b); } if (screen === 'make') V.size(o.offsetHeight + 14); }
function opts() {
  const o = $('opts'), y = o.scrollTop; o.textContent = ''; const add = (t, c = 'grid') => { const h = document.createElement('h2'), d = document.createElement('div'); h.textContent = t; d.className = c; o.append(h, d); return d; };
  if (tab === MAPTAB) mapList(add);
  if (tab < 2) o.append(setBox());
  if (!tab) { const d = add('무기 고르기', 'grid w'); for (const w of GEAR) { const b = btn(w, w === gun, () => take('weapon', w)), s = document.createElement('small'), i = new Image(); s.textContent = F.WEAPONS[w].desc; i.alt = ''; i.src = V.thumb(look, 'gun', w); b.append(s, setLine(Z.wearFor(w), Z.wearFor(w), look.wear === Z.wearFor(w))); b.prepend(i); tag(b, 'weapon', w); d.append(b); } }
  for (const [k, name, kind] of TABS[tab][1].filter(x => !char || x[0] === 'wear' || x[0] === 'wearColor')) { const d = add(name, k === 'wear' ? 'grid w' : 'grid'); for (const v of k === 'wearColor' ? Object.keys(WC) : listOf(k)) {
    const val = k === 'wearColor' ? WC[v] : v, l = { ...look, [k]: val }, b = btn(v, look[k] === val, () => { if (k === 'wear') return take('wear', v); if (k === 'wearColor') return paint(val); look = { ...look, [k]: val }; maker.set(look, gun); keep(); opts(); });
    if (k === 'wear') { const W = B.WEAR[v], s = document.createElement('small'); s.textContent = `체력 ${W.hp} · 빠르기 ${Math.round(W.speed * 100)} · 방어: ${W.guard}`; const s2 = document.createElement('small'); s2.textContent = W.desc; b.append(s, s2, setLine(v, Z.all[v].gun.join(', '), Z.all[v].gun.includes(gun))); tag(b, 'wear', v); }
    if (kind === 't') b.className = 't'; else if (kind === 'sw') { b.className = 't'; const s = document.createElement('span'); s.className = 'sw'; s.style.background = k === 'hairColor' ? F.HAIRC[v] : k === 'skin' ? F.SKINS[v] : val || 'linear-gradient(90deg,#f1f3f7 33%,#2b3558 33% 66%,#a2a8b4 66%)'; b.prepend(s); }
    else { const i = new Image(); i.alt = ''; i.src = V.thumb(kind === 'face' ? { ...l, hair: '올린짧은', glasses: '없음', acc: '없음', wear: '티셔츠' } : kind === 'bald' ? { ...l, hair: '올린짧은', glasses: '없음', acc: '없음' } : l, kind === 'bald' ? 'face' : kind); b.prepend(i); } d.append(b); } }
  o.scrollTop = y;
}
/* 싸움 배경: 무작위거나 하나를 고름. 친구랑 할 땐 방장이 고른 것(무작위도 방장 쪽에서 뽑음)이 두 화면에 똑같이 나옴 */
let mapPick = MAPS.LIST.includes(store.get('yi-map')) ? store.get('yi-map') : '무작위', mapLast = '';
const nextMap = () => { const l = MAPS.LIST.filter(n => n !== mapLast); return mapLast = mapPick === '무작위' ? l[Math.random() * l.length | 0] : mapPick; };
function mapList(add) {
  const p = document.createElement('p'); p.className = 'mapN'; p.textContent = room && !room.host ? '지금은 방장이 고른 배경에서 싸워.' : '배경만 달라지고 싸움은 똑같아. 친구랑 붙을 땐 방을 만든 사람이 고른 배경이 나와.'; const d = add('싸울 배경 고르기', 'grid w map'); d.before(p);
  for (const n of ['무작위', ...MAPS.LIST]) { const b = btn(n, n === mapPick, () => { mapPick = n; store.set('yi-map', n); opts(); }); if (n === '무작위') b.prepend(document.createElement('i')); /* 물음표 */ else { const i = new Image(); i.alt = ''; i.src = V.stageThumb(n); b.prepend(i); } d.append(b); }
}
/* 세트: 지금 입은 옷과 든 무기가 짝인지, 짝이면 무슨 효과인지 */
function setLine(wear, txt, on) { const s = document.createElement('small'); s.className = 'zs' + (on ? ' on' : ''); s.append(Z.img(wear), (on ? '✓ 세트: ' : '세트: ') + txt); return s; }
function setBox() { const z = Z.of(gun, look.wear), a = Z.all[look.wear], d = document.createElement('div'), t = document.createElement('div'), b = document.createElement('b'), p = document.createElement('span'); d.className = 'zb' + (z ? ' on' : ''); b.textContent = z ? `세트 효과 켜짐: ${z.name}` : '지금은 세트가 아니야'; const [g0, g1] = a.gun; p.textContent = z ? z.desc : `${look.wear}에 ${g0}${josa(g0.at(-1), '이나', '나')} ${g1}${josa(g1.at(-1), '을', '를')} 같이 쓰면 ${a.name} 세트. ${a.desc}`; t.append(b, p); d.append(Z.img(look.wear), t); return d; }
const josa = (c, a, b) => { const n = c.charCodeAt(0) - 44032; return n >= 0 && n < 11172 && n % 28 ? a : b; };
/* 옷 색: 고르는 순간 바뀌고 저장도 됨. 저장이 안 되면 되돌림 */
function paint(v) { const old = look.wearColor, c = char; if (v === old) return; const put = x => { look = { ...look, wearColor: x }; maker.set(look, gun); keep(); opts(); }; put(v); if (!c) return; acct.paint(look).then(() => { c.look = { ...c.look, wearColor: v }; if (room) hello(); }).catch(e => { console.warn('옷 색 저장 실패', e.detail); if (char === c && look.wearColor === v) put(c.look.wearColor || ''); say('색을 저장 못 했어. ' + e.message); }); }
/* 아직 안 산 것에는 값을 적음(회색 그림 + 글자) */
const later = (kind, v) => !char && !GUEST && LATER[kind].includes(v);
function tag(b, kind, v) { if (later(kind, v)) { b.classList.add('lock'); const t = document.createElement('small'); t.className = 'tag'; t.textContent = '코인 모아서'; b.append(t); return; } if (has(kind, v)) return; b.classList.add('lock'); const t = document.createElement('small'); t.className = 'tag'; t.textContent = char.price[kind][v] + '코인'; b.append(t); }
/* 무기와 옷: 가진 것끼리는 언제든 바꾸고, 없는 건 사기 창을 띄움. 저장이 안 되면 되돌림 */
function wearIt(kind, v) { if (kind === 'weapon') { gun = v; maker.take(v); } else { look = { ...look, wear: v }; maker.set(look, gun); } keep(); acts(); opts(); }
function take(kind, v) {
  const old = kind === 'weapon' ? gun : look.wear; if (v === old) return maker.play('준비'); if (later(kind, v)) return say('그건 캐릭터를 정한 뒤에 코인을 모아서 살 수 있어'); if (!has(kind, v)) return askBuy(kind, v); wearIt(kind, v); if (!char) return; const c = char;
  acct.equip(kind, v).then(() => { if (room) hello(); }).catch(e => { console.warn('장비 저장 실패', e.detail); if (char === c && (kind === 'weapon' ? gun : look.wear) === v) wearIt(kind, old); say('저장을 못 했어. ' + e.message); });
}
let want = null;
function askBuy(kind, v) { want = [kind, v]; const p = char.price[kind][v], more = p - char.coins; $('buyT').textContent = v; $('buyI').src = kind === 'weapon' ? V.thumb(look, 'gun', v) : V.thumb({ ...look, wear: v }, 'body'); $('buyD').textContent = kind === 'weapon' ? F.WEAPONS[v].desc + ' · ' + Object.values(F.WEAPONS[v].skills).join(', ') : `체력 ${B.WEAR[v].hp} · 빠르기 ${Math.round(B.WEAR[v].speed * 100)} · 방어: ${B.WEAR[v].guard}`; { const w = kind === 'wear' ? v : Z.wearFor(v), z = Z.all[w]; $('buyZ').textContent = ''; $('buyZ').append(Z.img(w), `세트 ${z.name}: ${kind === 'wear' ? z.gun.join(', ') : w}. ${z.desc}`); } $('buyP').textContent = more > 0 ? `${p}코인이야. 지금 ${char.coins}코인이라 ${more}코인 모자라.` : `${p}코인이야. 사면 ${char.coins - p}코인 남고, 계속 네 거야.`; $('buyYes').disabled = more > 0; $('buyM').textContent = ''; $('buy').hidden = false; }
$('buyNo').onclick = () => $('buy').hidden = true;
$('buyYes').onclick = async () => { const [kind, v] = want, c = char; $('buyYes').disabled = true; $('buyM').textContent = '사는 중'; try { const left = await acct.buy(kind, v); if (char !== c) return; c.coins = left; c.own[kind].push(v); $('buy').hidden = true; goButtons(); take(kind, v); say(v + ' 샀어!'); } catch (e) { console.warn('사기 실패', e.code, e.detail); $('buyM').textContent = e.message; $('buyYes').disabled = false; } };
function tabs() { $('tabs').textContent = ''; if (char && tab > 1 && tab !== MAPTAB) tab = 0; $('note').hidden = GUEST; $('note').textContent = char ? '친구랑 붙거나 혼자 연습에서 이기면 코인을 벌어서 무기랑 옷을 더 살 수 있어. 산 거랑 옷 색은 언제든 바꿔도 돼.' : '무기, 옷, 옷 색은 나중에 바꿀 수 있는데, 나머지는 한 번 정하면 못 바꿔. 정하기 전에 연습해 봐도 돼.'; TABS.forEach(([n], i) => { if (char && i > 1 && i !== MAPTAB) return; const b = btn(n, false, () => { tab = i; tabs(); $('opts').scrollTop = 0; opts(); }); b.removeAttribute('aria-pressed'); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === tab); $('tabs').append(b); }); }
function goButtons() { const r = room; $('solo').textContent = r ? '방에서 나가기' : '혼자 연습'; $('online').textContent = r ? '다 골랐어, 붙자' : char || GUEST ? '친구랑 붙기' : '이 캐릭터로 정하기'; $('rand').hidden = !!char; $('out').hidden = !acct?.uid || !!r; $('whoami').textContent = char ? `${char.name} · ${char.coins}코인` : ''; $('change').textContent = char ? '장비 바꾸기' : '캐릭터 바꾸기'; M.buttons(); if (r) for (const b of ['mail', 'news', 'admin']) $(b).hidden = true; }

function show(s) { Fit.done(); if (s === 'auth' || s === 'sure') Fit.leave(); screen = s; document.body.dataset.screen = s === 'fight' ? 'fight' : 'make'; $('room').hidden = s !== 'room'; $('auth').hidden = s !== 'auth'; $('sure').hidden = s !== 'sure'; $('buy').hidden = true; $('hud').hidden = s !== 'fight'; maker.show(s !== 'fight'); V.setMode(s === 'fight' ? 'fight' : 'make'); if (s !== 'fight') { acts(); goButtons(); } window.Music.play(s === 'fight' ? 'fight' : 'lobby'); if (s === 'make' && char && !room && Date.now() - seenAt > 20000) look2(); }
/* 우편, 공지, 정지, 회수를 서버에 물어봄. 싸우는 중이나 방에 있을 땐 안 함 */
let seenAt = 0; const look2 = () => { seenAt = Date.now(); return M.refresh(); };
/* 우편을 받거나 회수당한 뒤 코인과 장비를 다시 불러옴 */
async function sync() { await acct.busy.catch(() => {}); const c = await acct.character(); if (!c || !char) return; if (c.weapon !== gun || c.look.wear !== look.wear) return setChar(c); char.coins = c.coins; char.own = c.own; goButtons(); if (screen === 'make') opts(); }

/* ---------- 소리 ---------- */
const wake = () => { F.sound.load(window.asset('lib/sfx.mp3')); window.Music.wake(); };
for (const e of ['pointerdown', 'touchend', 'keydown']) addEventListener(e, wake, { capture: true, passive: true });
/* 창이 꺼지면 소리도 끊기(다른 앱, 최근 앱 화면, 화면 끄기). 최근 앱 화면에서는 hidden이 안 올 수 있어서 blur도 봄 */
const rest = v => { F.sound.rest(v); window.Music.rest(v); };
document.addEventListener('visibilitychange', () => rest(document.hidden)); for (const e of ['blur', 'pagehide']) addEventListener(e, () => rest(true)); document.addEventListener('freeze', () => rest(true)); for (const e of ['focus', 'pageshow']) addEventListener(e, () => { if (!document.hidden) rest(false); });
const sndText = () => $('snd').textContent = F.sound.on ? '소리 켜짐' : '소리 꺼짐'; F.sound.on = store.get('yi-sound') !== 'off'; window.Music.on = F.sound.on; sndText();
$('snd').onclick = () => { F.sound.on = !F.sound.on; store.set('yi-sound', F.sound.on ? 'on' : 'off'); sndText(); window.Music.on = F.sound.on; };

/* ---------- 조작 ---------- */
const held = {}; let tapped = 0, stick = 0;
const sample = () => { let v = tapped | stick; tapped = 0; for (const k in held) if (held[k]) v |= K[k]; return v; };
const press = (k, on) => { if (on && !held[k]) tapped |= K[k]; held[k] = on; };
const KB = { ArrowLeft: 'L', KeyA: 'L', ArrowRight: 'R', KeyD: 'R', ArrowUp: 'U', KeyW: 'U', Space: 'U', ArrowDown: 'D', KeyS: 'D', KeyJ: 'A', KeyZ: 'A', KeyK: 'S', KeyX: 'S', KeyL: 'G', KeyC: 'G', KeyI: 'X', KeyV: 'X' };
addEventListener('keydown', e => { const k = KB[e.code]; if (screen !== 'fight' || !k || e.repeat && k) { if (screen === 'fight' && k) e.preventDefault(); return; } e.preventDefault(); document.body.classList.add('kb'); press(k, true); });
addEventListener('keyup', e => { const k = KB[e.code]; if (k) press(k, false); });
const letGo = () => { for (const k in held) held[k] = false; stick = 0; sp = null; knob(0, 0); document.querySelectorAll('.btns button').forEach(b => b.classList.remove('on')); }; addEventListener('blur', letGo); Fit.changed = () => { if (screen === 'fight') letGo(); }; /* 화면이 돌아가면 누르던 자리가 안 맞음 */
let sp = null; const knob = (x, y) => $('stick').firstElementChild.style.transform = `translate(${x}px,${y}px)`;
/* 화면 왼쪽 절반 어디를 눌러도 그 자리가 스틱이 됨 */
$('hud').addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') document.body.classList.remove('kb'); if (e.target.closest('button,#end') || Fit.at(e)[0] > Fit.w * .5 || sp) return; e.preventDefault(); const [x, y] = Fit.at(e); sp = { id: e.pointerId, x, y }; });
addEventListener('pointermove', e => { if (!sp || e.pointerId !== sp.id) return; const [px, py] = Fit.at(e); let x = px - sp.x, y = py - sp.y; const d = Math.hypot(x, y), M = 52; if (d > M * 1.5) { sp.x += x * (1 - M * 1.5 / d); sp.y += y * (1 - M * 1.5 / d); x = px - sp.x; y = py - sp.y; } stick = (x < -15 ? K.L : 0) | (x > 15 ? K.R : 0) | (y < -30 && -y > Math.abs(x) * .7 ? K.U : 0) | (y > 28 && y > Math.abs(x) * .7 ? K.D : 0); const k = Math.min(1, M / Math.max(1, Math.hypot(x, y))); knob(x * k, y * k); });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (sp && e.pointerId === sp.id) { sp = null; stick = 0; knob(0, 0); } });
document.querySelectorAll('.btns button').forEach(b => { const k = b.dataset.k, dn = e => { e.preventDefault(); try { b.setPointerCapture(e.pointerId); } catch {} press(k, true); b.classList.add('on'); navigator.vibrate?.(8); }, up = () => { press(k, false); b.classList.remove('on'); }; b.addEventListener('pointerdown', dn); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, up); });
for (const n of ['contextmenu', 'dblclick', 'gesturestart']) addEventListener(n, e => { if (screen === 'fight') e.preventDefault(); }); $('hud').addEventListener('touchmove', e => { if (!e.target.closest?.('#end')) e.preventDefault(); }, { passive: false }); /* 문서 전체에 달면 모든 메뉴의 스크롤이 이 코드를 기다리느라 끊김 */

/* ---------- 싸움 ---------- */
let G = null; /* { play, fight, bot, me, kits, online, acc } */
function startFight({ kits, me, online = false, no = 1, bot = null, match = null, map = '' }) {
  map = MAPS.valid(map); stopFight(); letGo(); tapped = 0; Loading.show(`싸움 준비! 오늘은 ${map}`, kits.map((k, i) => ({ img: V.thumb(k.look, 'gun', k.weapon), name: k.name || (i === me ? '나' : online ? '상대' : '연습 상대'), set: Z.of(k.weapon, k.wear), icon: Z.icon(k.wear) }))); const kit = kits.map(k => ({ weapon: k.weapon, wear: k.wear })); const play = new Netplay({ kit, me, no, send: b => online ? room?.net.bytes(b) : true });
  V.setStage(map); G = { play, me, kits, online, match, bot, map, acc: 0, fight: new V.Fight(kits, me), lag: [1, 1], done: false, still: 0 }; $('end').hidden = true; $('call').textContent = ''; $('nums').textContent = ''; $('wait').hidden = true; show('fight'); $('endM').textContent = '';
  if (!online && char && acct) G.solo = soloStart();
  if (online && room) { room.net.score?.(); const l = room.early; room.early = []; for (const b of l) if (b[1] === play.no) play.recv(b); }
  kits.forEach((k, i) => { const e = $('b' + i); e.classList.toggle('mine', i === me); e.querySelector('.nm').textContent = nameOf(i); }); const w = F.WEAPONS[kits[me].weapon].skills; { const z = Z.of(kits[me].weapon, kits[me].wear); $('zin').textContent = ''; $('zin').hidden = !z; if (z) $('zin').append(Z.img(kits[me].wear), `${z.name} 세트: ${z.desc}`); } kits.forEach((k, i) => { const e = $('b' + i).querySelector('.zt'), z = Z.of(k.weapon, k.wear); e.textContent = ''; e.hidden = !z; if (z) e.append(Z.img(k.wear), document.createElement('span')); const am = $('ammos').children[i], mag = B.MAG[k.weapon]; am.textContent = ''; am.hidden = !mag; if (mag) for (const t of ['b', 'i']) { const x = document.createElement(t), m = new Image(); m.alt = ''; x.append(m, document.createElement('span')); if (t === 'b') x.append(document.createElement('u')); am.append(x); } }); $('kA').firstElementChild.textContent = '공격'; $('kA').lastElementChild.textContent = ''; $('kA').classList.remove('off'); $('kG').firstElementChild.textContent = B.WEAR[kits[me].wear].guard; G.skill = [w.기술1, w.기술2]; hudCache = {}; try { navigator.wakeLock?.request('screen').then(l => G ? G.lock = l : l.release()).catch(() => {}); } catch {} Loading.hide(1200); /* 시작 신호(2.2초) 전에 걷힘. 뒤에서는 그대로 돌아감 */
}
const nameOf = i => G.kits[i].name || (G.online ? (i === G.me ? '나' : '상대') : i === G.me ? '나' : '연습 상대');
function stopFight() { if (!G) return; G.fight.dispose(); G.lock?.release?.().catch?.(() => {}); G = null; }
let hudCache = {}; const put = (id, v, fn) => { if (hudCache[id] !== v) { hudCache[id] = v; fn(v); } };
function hud(s, out, dt) {
  put('top', Fit.w + 'x' + Fit.h, () => { const b = document.querySelector('.bars'); G.top = b.offsetTop + b.offsetHeight + 4 || 0; }); /* 머리 위 글자와 숫자가 위쪽 체력칸을 덮지 않게 */
  for (let i = 0; i < 2; i++) { const p = s.p[i], max = B.WEAR[s.kit[i].wear].hp, e = $('b' + i), r = p.hp / max; G.lag[i] = Math.max(r, G.lag[i] - dt * (p.combo ? .05 : .7)); if (r > G.lag[i] - .001) G.lag[i] = r;
    put('hp' + i, r, v => { e.querySelector('.v').style.transform = `scaleX(${v})`; e.querySelector('.hp em').textContent = Math.ceil(p.hp); e.classList.toggle('low', v < .25); }); put('lg' + i, Math.round(G.lag[i] * 500), v => e.querySelector('.lag').style.transform = `scaleX(${v / 500})`);
    put('ga' + i, Math.floor(p.g), v => { e.querySelector('.ga i').style.transform = `scaleX(${v / 100})`; e.querySelector('.ga').classList.toggle('max', v >= 100); e.querySelector('.ga em').textContent = v >= 100 ? '필살기!' : ''; }); put('wn' + i, p.win, v => e.querySelector('.pips').textContent = Array.from({ length: B.RULE.roundsToWin }, (_, k) => k < v ? '●' : '○').join(''));
    const zn = Z.now(p, s.kit[i].wear, s.kit[i].weapon); if (zn) put('zt' + i, zn.name + zn.more + zn.on, () => { const z = e.querySelector('.zt'); z.lastElementChild.textContent = zn.name + zn.more; z.classList.toggle('on', zn.on); });
    const m = $('marks').children[i], [x, y0] = out.mark[i], tell = i === G.me && p.combo > 1 && S.canBurst(s, i), y = Math.max(y0, G.top + (i !== G.me ? 20 : tell && !Fit.phone ? 86 : 42)); /* 넓은 글자는 가운데 위 딜레이 표시 밑으로 */ m.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-100%)`; put('mk' + i, tell ? 2 : i === G.me ? 1 : 0, v => { m.classList.toggle('mine', v > 0); m.textContent = v > 1 ? '방어로 버스트!\n▼' : v ? '나\n▼' : nameOf(i); });
    put('bu' + i, Math.ceil(p.ce / 60), v => { const b = e.querySelector('.bu'); b.classList.toggle('no', v > 0); b.lastElementChild.textContent = v > 0 ? v + '초' : '버스트'; }); }
  for (let i = 0; i < 2; i++) { /* 다음 우유와 다다음 우유. 캐릭터 등 뒤 옆에 붙어 다니고, 화면 밖으로는 안 나감 */
    const p = s.p[i], g = B.MAG[s.kit[i].weapon], e = $('ammos').children[i]; if (!g || !out.ammo[i]) continue; const [x, y, side, u] = out.ammo[i], load = p.rl > 0, em = Math.max(13, Math.min(24, u * .23)), W = em * 6.4, left = Math.max(4, Math.min(Fit.w - W - 4, side < 0 ? x - W : x));
    put('amz' + i, em.toFixed(1), v => e.style.fontSize = v + 'px'); e.style.width = 'max-content'; e.style.transform = side < 0 ? `translate(${(left + W).toFixed(1)}px,${Math.max(G.top + 4, y - em * 2).toFixed(1)}px) translateX(-100%)` : `translate(${left.toFixed(1)}px,${Math.max(G.top + 4, y - em * 2).toFixed(1)}px)`; put('ams' + i, side < 0, v => e.classList.toggle('l', v));
    put('amk' + i, load ? 'load' : p.mi, () => { const [b, n] = e.children, nm = k => g.names[k].replace('우유', '') + (k ? '' : '우유'); e.classList.toggle('load', load); b.children[1].textContent = load ? '장전' : nm(p.mi); n.hidden = load; if (load) return; b.firstChild.src = Z.milk(p.mi); const k = p.mi + 1; n.firstChild.hidden = k >= g.n; if (k < g.n) n.firstChild.src = Z.milk(k); n.lastChild.textContent = k < g.n ? nm(k) : '장전'; });
    if (load) e.style.setProperty('--f', (1 - p.rl / S.fr(g.load)).toFixed(2)); }
  for (const h of out.hits) { const n = document.createElement('span'); n.className = 'num n' + h.n + (h.kind === 12 ? ' zet' : ''); if (h.n > 1 && h.kind !== 8 && h.dm !== '') { const e = $('b' + h.i); e.classList.remove('hit'); void e.offsetWidth; e.classList.add('hit'); } n.textContent = h.kind === 4 ? `반격! ${h.dm}` : h.kind === 2 ? `버팀 ${h.dm}` : h.kind === 3 ? `어질! ${h.dm}` : h.kind === 6 ? `미끌! ${h.dm}` : h.kind === 7 ? `거품 ${h.dm}` : h.kind === 8 ? '막았다!' : h.kind === 9 ? `메치기! ${h.dm}` : h.kind === 10 ? `되튕김! ${h.dm}` : h.kind === 11 ? `회복 +${h.dm}` : h.kind === 12 ? h.dm : h.kind === 13 ? h.dm || '버스트!' : !h.dm ? '안 아파!' : h.combo > 1 ? `${h.dm} (${h.combo}연속)` : h.dm; n.style.transform = `translate(${h.sx.toFixed(0)}px,${Math.max(h.kind === 12 ? 150 : 0, G.top + 60, h.sy).toFixed(0)}px) translate(-50%,-60%)`; $('nums').append(n); setTimeout(() => n.remove(), h.kind === 12 ? 1100 : 760); }
  const p = s.p[G.me], ult = s.fz > 0 ? 1 - s.fw : -1, pt = s.pt / 60; put('rd', s.round, v => { $('rnd').textContent = v + '판'; if (s.p.every(p => p.win === B.RULE.roundsToWin - 1)) window.Music.play('final'); }); put('zi', s.round > 1 || s.ph !== 0 && (s.ph !== 1 || s.f > 200), v => { if (v) $('zin').hidden = true; }); let c = '';
  if (s.ph === 0) c = pt < B.RULE.readyTime - .55 ? `${s.round}판` : '시작!'; else if (ult >= 0) c = F.WEAPONS[s.kit[ult].weapon].skills.필살기; else if (s.ph === 2) c = s.last === 2 ? '둘 다 쓰러짐' : pt < 1 ? 'K.O.' : `${nameOf(s.last)} 승`; put('cl', c, v => $('call').textContent = v);
  /* 버튼: 이름, 남은 시간(숫자) */
  const dir = (sample.last & (K.L | K.R | K.D | K.U)) ? 1 : 0; put('sk', dir, v => $('kS').firstElementChild.textContent = G.skill[v]); const cd = (id, f, ready) => put(id, f > 0 ? (f / 60).toFixed(1) : ready, v => { const e = $(id); e.lastElementChild.textContent = v; e.classList.toggle('off', f > 0); }); { const g = B.MAG[s.kit[G.me].weapon]; if (g) cd('kA', p.rl, `${Math.max(0, g.n - p.mi)}개 남음`); } cd('kS', Math.max(p.rl, dir ? p.c2 : p.c1), dir ? '방향+기술' : '기술'); { const st = p.st, esc = S.canBurst(s, G.me), hurt = st === ST.맞음 || st === ST.어질; put('kgn', hurt, v => $('kG').firstElementChild.textContent = v ? '버스트' : B.WEAR[s.kit[G.me].wear].guard); cd('kG', hurt ? p.ce : p.cg, esc ? '지금!' : hurt ? '준비' : '방어'); put('kgr', esc, v => $('kG').classList.toggle('ready', v)); } put('kx', Math.floor(p.g), v => { $('kX').lastElementChild.textContent = v >= 100 ? '지금!' : v + '%'; $('kX').classList.toggle('off', v < 100); $('kX').classList.toggle('ready', v >= 100); });
  if (G.online) { const t = G.play.stat, a = Math.round(t.rtt); put('pg', a + ':' + (performance.now() / 500 | 0), () => $('ping').textContent = a ? `딜레이 ${a}ms ${grade(a)} · ${room?.net.direct ? '패드끼리 바로' : (room?.net.place || '포톤') + ' 서버 거쳐서'}` : '딜레이 재는 중'); } else put('pg', 'solo', () => $('ping').textContent = '혼자 연습 (딜레이 없음)');
}
/* 이번 싸움의 신호가 어느 길로 왔는지 */
const road = () => { const n = room?.net, p = Math.round((n?.share || 0) * 100), at = (n?.place || '포톤') + ' 서버 거쳐서'; return '연결: ' + (p > 95 ? '패드끼리 바로' : p < 5 ? at : `패드끼리 바로 ${p}%, 나머지는 ${at}`); };
const grade = a => a <= 80 ? '◎ 좋음' : a <= 150 ? '○ 할 만함' : '△ 느림';
function finish(s) {
  G.done = true; const win = s.over === G.me; $('endT').textContent = win ? '이겼다!' : '졌다'; const m = G.play.summary(); if (G.online) acct?.trace?.(`v${VERSION} end ${G.me ? 'guest' : 'host'} ${m.mid}/${m.worst}/${m.max}ms stall${Math.round(m.stallMs)} direct${Math.round((room?.net.share || 0) * 100)} ${room?.net.base?.road || ''} ${room?.net.base?.rts || ''}`); $('endN').textContent = `${s.p[0].win} 대 ${s.p[1].win}` + (G.online ? `\n${road()}\n상대까지 왕복 딜레이: 보통 ${m.mid}ms, 느릴 때 ${m.worst}ms, 최고 ${m.max}ms\n멈춰서 기다린 시간: ${(m.stallMs / 1000).toFixed(1)}초 (${m.stalls}번)` + (m.desync ? `\n화면이 어긋나서 다시 맞춘 횟수: ${m.desync}` : '') : ''); $('again').disabled = false; $('again').textContent = '다시 하기'; $('end').hidden = false;
  $('endC').hidden = !G.online && !G.solo; if (G.online) settle(G.match, G.kits[s.over].uid); else if (G.solo) { if (win) soloSettle(G.solo); else $('endC').textContent = '혼자 연습은 이겨야 코인을 받아'; }
}
/* 결과를 서버에 보내고, 상대 결과도 오면 코인을 받음. 화면을 나가도 끝까지 해 봄 */
const WHY = { same: '오늘 이 상대를 이미 2번 이겨서 코인은 없어', lose_max: '져서 받는 코인은 하루 3판까지야', differ: '둘이 보낸 결과가 달라서 코인이 없어', short: '너무 빨리 끝난 판이라 코인이 없어', old: '너무 오래된 판이라 코인이 없어' };
async function settle(id, winner) {
  const c = char, g = G, put = t => { if (G === g) $('endC').textContent = t; }; if (!id) return put('서버에 못 닿아서 이번 판은 코인이 없어'); put('코인 세는 중');
  for (let i = 0; i < 12; i++) { try { const r = await acct.report(id, winner); if (r.state === 'done') { if (char === c && c) { c.coins = r.coins; goButtons(); } return put(r.got ? `+${r.got}코인! 지금 ${r.coins}코인` : WHY[r.why] || '이번 판은 코인이 없어'); } } catch (e) { console.warn('결과 보내기 실패', e.code, e.detail); if (e.code !== 'net') return put('이번 판은 코인을 못 받았어'); } await new Promise(r => setTimeout(r, 1000 + i * 250)); }
  put('상대가 결과를 안 보내서 이번 판은 코인이 없어');
}
/* 혼자 연습 코인: 시작을 서버에 먼저 알리고, 이기면 한 번 받음(금액은 서버가 정함). 서버가 안 돼도 연습은 그대로 됨. 앞 판 코인을 다 받은 뒤에 다음 판을 열게 줄을 세움 */
let soloLine = Promise.resolve(); const soon = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(Object.assign(new Error('늦음'), { code: 'net' })), 6000))]);
const soloStart = () => { const a = acct, u = a.uid; return soloLine = soloLine.then(() => a.uid === u ? soon(a.soloOpen()) : null).then(id => ({ a, u, id }), e => { console.warn('연습을 서버에 못 엶', e.code, e.detail); return { bad: e.code }; }); };
function soloSettle(run) {
  const g = G, put = t => { if (G === g) $('endC').textContent = t; }; put('코인 세는 중');
  soloLine = run.then(async ({ a, u, id, bad }) => {
    if (!id) return put(bad === 'net' ? '서버에 못 닿아서 이번 판은 코인이 없어' : '이번 판은 코인을 못 받았어');
    for (let i = 0; i < 3 && a.uid === u; i++) {
      try { const r = await soon(a.soloWin(id)); if (char && a.uid === u) { char.coins = r.coins; goButtons(); } return put(r.got ? `+${r.got}코인! 지금 ${r.coins}코인` : WHY[r.why] || '이번 판은 코인이 없어'); }
      catch (e) { console.warn('연습 코인 받기 실패', e.code, e.detail); if (e.code !== 'net') break; } await new Promise(r => setTimeout(r, 1000 + i * 500));
    }
    put('이번 판은 코인을 못 받았어');
  });
}
/* 쓰러뜨린 한 방은 화면만 잠깐 느리게 보여 주고, 그 뒤 조금 빨리 돌려서 따라잡음. 싸움 계산과 상대에게 보내는 신호는 그대로 감.
   지난 상태는 되감기용 기록(play.ring)에서 꺼냄. 싸움이 끝나는 판은 더 길게 */
function scene(P, a) {
  const s = P.state, now = [P.prev, s, a, 1]; if (s.ph !== 2) return now; const HS = 16, end = s.p.some(p => p.win >= B.RULE.roundsToWin), N = end ? 44 : 24, r = end ? .3 : .45, d = HS - s.hs + s.pt - 1 + a; if (d <= HS) return now;
  const v = d < HS + N ? HS + (d - HS) * r : HS + N * r + (d - HS - N) * 1.5, lag = d - v; if (lag <= .01) return now; const at = s.f - 1 + a - lag, f = Math.floor(at), x = P.ring[f % P.ring.length], y = f + 1 === s.f ? s : P.ring[(f + 1) % P.ring.length]; return x?.f === f && y?.f === f + 1 ? [x, y, at - f, d < HS + N ? r : 1] : now;
}
let last = 0;
function loop(now) {
  requestAnimationFrame(loop); const dt = Math.min(.1, Math.max(0, (now - last) / 1000)); last = now; const net = room?.net; if (net && room.code && (!G || G.done) && now - (room.hiAt || 0) > 1000) { room.hiAt = now; hello(); if (!room.op && room.since && now - room.since > 12000) { room.since = 0; tell(net.others ? '상대는 들어왔는데 신호가 안 와. 둘 다 나갔다가 다시 들어와 줘. (번호 6-T)' : '방장이 아직 안 보여. 게임 화면으로 돌아오라고 말해 줘'); } } if (net) try { net.begin(dt); } catch (e) { console.warn(e); }
  if (screen === 'fight' && G) {
    const P = G.play; G.acc = Math.min(G.acc + dt * 1000 * P.speed, STEP * 6); let ok = true;
    while (G.acc >= STEP) { const v = sample(); sample.last = v; const inp = G.auto ? G.auto(P.state) : v; if (!G.online) { const f = P.F + B.RULE.inputDelay, b = G.bot ? G.bot(P.state) : 0; P.inp[1 - G.me][f] = b; P.opLast = f; } if (!P.advance(inp)) { tapped |= v & 240; G.acc = 0; ok = false; break; } G.acc -= STEP; }
    if (G.online) { P.ping(); G.still = ok ? 0 : G.still + dt; put('wt', G.still > .35, v => $('wait').hidden = !v); if (performance.now() - P.stat.lastIn > 9000 && !G.done) { over('상대한테서 신호가 끊겼어'); } }
    if (G) { const s = P.state, [v0, v1, a, pace] = scene(P, clamp01(G.acc / STEP)), out = G.fight.update(v0, v1, a, dt, pace); hud(v1, out, dt); if (s.ph === 3 && !G.done && s.pt > B.RULE.maxRollback + 2) finish(s); }
  } else if (!Fit.moving?.()) maker.update(dt);
  if (net && room) try { net.end(); } catch (e) { console.warn(e); }
}
const clamp01 = v => v < 0 ? 0 : v > 1 ? 1 : v;

/* ---------- 방 ---------- */
let room = null; /* { net, code, host, op, ready, no } */
/* 새 버전이 올라왔으면 저절로 새로 받음. 폰은 옛 화면을 몇 시간이고 그대로 띄워 두는데, 버전이 다르면 서로 방을 못 찾음. version.txt는 build_site.sh가 만듦. 같은 버전으로 한 번만 함(계속 도는 것 막기) */
async function fresh(why) {
  if (GUEST || !/^https?:$/.test(location.protocol)) return true; const c = new AbortController(), t = setTimeout(() => c.abort(), 2500);
  try { const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store', signal: c.signal }), n = r.ok ? parseInt(await r.text(), 10) : 0; if (!(n > VERSION) || G && !G.done || sessionStorage.getItem('yi-ver') === String(n)) return true; sessionStorage.setItem('yi-ver', n); if (why) sessionStorage.setItem('yi-say', '새 버전으로 바꿨어. 다시 눌러 줘'); acct?.trace?.(`v${VERSION} update ${n}`); (window.RELOAD || (u => location.replace(u)))(location.pathname + '?v=' + n); return false; } catch { return true; } finally { clearTimeout(t); }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && !room && screen === 'make') fresh(); });
/* 방에 들어온 뒤 싸움이 시작될 때까지 지금 무엇을 기다리는지. 12초 넘게 걸리면 번호(S1~S4)도 보여 주고 서버 요청 기록에 남김 */
const stageOf = r => { const o = r.op; return !r.net?.others ? [0, r.host ? `친구가 들어오길 기다리는 중. 친구 화면 위에도 v${VERSION}라고 떠야 해. 안 뜨면 새로고침하라고 해 줘` : '방장을 기다리는 중'] : !o ? [1, '친구랑 연결됐어. 인사하는 중'] : !o.kit ? [2, '친구 캐릭터 불러오는 중'] : !r.ready ? [0, '준비를 누르면 시작해'] : !o.ready ? [3, '친구가 준비되길 기다리는 중'] : [4, '싸움 시작하는 중']; };
setInterval(() => {
  const r = room, on = !!r?.code && !(G && !G.done), e = $('roomStage'); if (!on || r.back) { e.textContent = ''; if (r) r.st = null; return; } const [n, t] = stageOf(r), now = performance.now(); if (r.st !== n) { r.st = n; r.stAt = now; r.stSaid = false; } const s = (now - r.stAt) / 1000 | 0, stuck = n && s >= 12; e.textContent = n ? `${t} · ${s}초${stuck ? `. 안 넘어가면 둘 다 새로고침해 줘 (번호 S${n})` : ''}` : t; if (stuck && !r.stSaid) { r.stSaid = true; acct.trace?.(`v${VERSION} stuck S${n} ${r.host ? 'host' : 'guest'} ${r.net.base?.road || ''}`); }
}, 500);
/* 싸움이 진짜로 시작됐는지, 상대 신호가 오는지 한 번 남김 */
const began = g => { const w = g.me ? 'guest' : 'host'; acct.trace?.(`v${VERSION} start ${w}`); setTimeout(() => { if (G === g) acct.trace?.(`v${VERSION} fight6 ${w} F${g.play.F} op${g.play.opLast} ${Math.round(g.play.stat.rtt)}ms ${room?.net.direct ? 'direct' : room?.net.base?.road || ''} ${room?.net.base?.rts || ''}`); }, 6000); };
const roomMsg = t => { $('roomMsg').textContent = t; $('roomLog').textContent = ''; $('room').classList.remove('bad'); }, nap = ms => new Promise(r => setTimeout(r, ms));
/* 방이 안 열린 까닭. 번호와 지나온 길을 화면에 남겨서 사진만 봐도 어디서 막혔는지 알 수 있게(기기 주소나 계정은 안 적음) */
function roomFail(e) { console.warn('방 열기 실패', e.no || e.code, e.detail); if (e.code === 'stop') return roomMsg('그만뒀어'); if (['roomNotFound', 'roomFull', 'roomClosed'].includes(e.code)) return roomMsg(e.message + (e.code === 'roomNotFound' ? '. 코드를 다시 보고, 둘 다 게임을 새로고침한 다음 해 봐' : '')); roomMsg(`${e.message}. 다시 눌러 보고, 또 그러면 이 화면을 찍어서 보내 줘. (번호 ${e.no || e.code || '?'})`); $('roomLog').textContent = `v${VERSION} · ${new Date().toTimeString().slice(0, 5)} · ${e.log || e.detail || ''}`; $('room').classList.add('bad'); $('room').scrollTop = 0; } const Transport = () => window.DuoTransport || window.TRANSPORT || window.PhotonTransport;
function roomScreen() { $('roomPick').hidden = !!room?.code; $('roomWait').hidden = !(room?.code && room.host && !room.op); $('codeBig').textContent = room?.code || ''; for (const b of ['mkRoom', 'joinRoom']) $(b).disabled = false; show('room'); if (!GUEST) Transport()?.warm?.(); }
function dropRoom() { const r = room; room = null; r?.net?.close(); goButtons(); }
function over(why) { Loading.hide(0); stopFight(); dropRoom(); roomScreen(); roomMsg(why); }
async function openRoom(host, code) {
  if (GUEST) return roomMsg('이 페이지에서는 포톤 연결이 막혀 있어. 여기선 혼자 연습만 돼.');
  const cut = new AbortController(); for (const b of ['mkRoom', 'joinRoom']) $(b).disabled = true; roomMsg(''); Loading.show(host ? '방 만드는 중' : '방에 들어가는 중', null, () => cut.abort()); const r = { host, op: null, ready: true, no: 0, early: [] }, fight = () => G && !G.done;
  try {
    /* 바꾸던 장비가 저장될 때까지. 오래 걸리면 그냥 감(상대한테 알릴 때 다시 기다림) */
    Loading.step('새 버전인지 보는 중'); if (!await fresh(true)) return; if (cut.signal.aborted) throw Object.assign(new Error('그만뒀어'), { code: 'stop' });
    Loading.step('장비 저장 기다리는 중'); await Promise.race([acct.busy.catch(() => {}), nap(6000), new Promise(x => cut.signal.addEventListener('abort', x))]); if (cut.signal.aborted) throw Object.assign(new Error('그만뒀어'), { code: 'stop' });
    r.net = await Transport().open({ code, sb: acct.sb, rpc: (n, a) => acct.rpc(n, a), lane: () => acct.lane?.(), trace: t => acct.trace?.(`v${VERSION} ${t}`), step: t => Loading.step(t), signal: cut.signal,
      joined: () => { if (room !== r) return; r.bye = false; r.since = performance.now(); hello(); }, bye: () => { r.bye = true; }, closed: m => { if (room === r) lost(r, m); }, message: m => { if (room === r) onMessage(m); },
      left: () => { if (room !== r) return; if (fight() || G && r.bye || !host && r.bye) return over('상대가 나갔어'); r.op = null; r.since = 0; if (host && !G) { roomScreen(); roomMsg('친구가 나갔어. 방은 그대로 있어.'); } else gone(r); },
      bytes: b => { if (room !== r) return; if (G?.online && b[1] === G.play.no) G.play.recv(b); else if (((b[1] - r.no) & 255) - 1 < 8 && b[1] !== (r.no & 255) && r.early.length < 900) r.early.push(b); /* 직접 온 신호는 '시작' 말보다 먼저 올 수 있어서, 다음 싸움 것이면 들고 있음 */ } });
    if (screen !== 'room') { r.net.close(); return; } room = r; r.code = host ? await r.net.create() : (await r.net.join(code), code); if (room !== r) { r.net.close(); return; } if (!host) r.since = performance.now(); roomMsg(host ? '' : '들어왔어. 상대를 기다리는 중'); roomScreen(); hello();
  } catch (e) { if (room === r) room = null; r.net?.close(); if (e.code !== 'stop') acct.trace?.(`v${VERSION} fail ${host ? 'host' : 'guest'} ${e.no || e.code} ${e.log || ''}`); if (screen === 'room') { roomScreen(); roomFail(e); } }
  finally { if (!fight()) Loading.hide(); }
}
/* 방 이야기를 지금 보이는 화면에 띄움 */
const tell = t => { if (screen === 'room') roomMsg(t); else if (G?.done) $('endM').textContent = t; else say(t); };
/* 상대가 말없이 끊김(다른 앱에 갔거나 화면이 꺼짐): 돌아올 때까지 1분 기다림 */
async function gone(r) { tell('상대가 잠깐 끊겼어. 돌아오면 이어져'); const n = r.wait = (r.wait || 0) + 1; await nap(60000); if (room === r && r.wait === n && !r.op && !r.back) over('상대가 안 돌아왔어'); }
/* 내가 끊김: 싸우는 중이 아니면 같은 코드로 돌아감. 화면이 꺼져 있으면 켜질 때까지 기다렸다가 */
async function lost(r, m) {
  if (!r.code || !r.net.again || G && !G.done) return over(m); if (r.back) return; r.back = true; r.op = null; r.early = []; r.since = 0; tell('연결이 끊겨서 같은 방으로 돌아가는 중'); let e;
  for (let i = 0; i < 3; i++) {
    if (document.hidden) await new Promise(x => { const f = () => { if (!document.hidden) { document.removeEventListener('visibilitychange', f); x(); } }; document.addEventListener('visibilitychange', f); }); if (room !== r) return;
    try { await r.net.again(r.code, r.host); if (room !== r) return; r.back = false; r.since = r.host ? 0 : performance.now(); tell(r.host ? `다시 이어졌어. 방 코드는 그대로 ${r.code}` : '다시 이어졌어. 상대를 기다리는 중'); return hello(); } catch (x) { e = x; if (room !== r) return; if (['roomNotFound', 'roomFull'].includes(x.code)) break; await nap(1500); if (room !== r) return; }
  }
  over(''); roomFail(e);
}
/* 싸우는 중이 아니면 1초마다 다시 보냄(하나 놓쳐도 이어지게). 서로 계정 번호와 장비만 알려 주고, 진짜 모습과 장비는 각자 서버에서 불러옴.
   see = 내가 서버에서 본 상대 장비. 서로 본 장비가 맞을 때만 준비된 것으로 침 */
const hello = async () => { const r = room; if (!r?.code || r.back) return; await acct.busy.catch(() => {}); if (room !== r) return; const k = myKit(); r.net.message({ k: 'hi', v: VERSION, uid: acct.uid, gear: gear(k), see: r.op?.kit ? gear(r.op.kit) : '', ready: !!r.ready && !!r.op?.kit, no: r.no }); };
async function loadOp(r, o) {
  if (o.loading) return; o.loading = true; o.kit = null; const live = () => room === r && r.op === o;
  try { for (let i = 0; i < 4; i++) { const c = await acct.fighter(o.uid); if (!live()) return; if (!c) return over('상대가 아직 캐릭터를 안 만들었어'); const k = validKit({ ...c, uid: o.uid }); if (gear(k) === o.gear) { o.kit = k; break; } await new Promise(x => setTimeout(x, 500)); if (!live()) return; } if (!o.kit) return over('상대 장비가 서버에 저장된 거랑 달라'); }
  catch (e) { if (live()) over('상대 캐릭터를 못 불러왔어. ' + e.message); return; } finally { o.loading = false; }
  hello(); tryStart();
}
function onMessage(m) {
  if (!m || typeof m !== 'object') return; const r = room;
  if (m.k === 'hi') {
    if (m.v !== VERSION) { over(m.v > VERSION ? '이 화면이 옛 버전이야. 새로고침해 줘' : '친구 화면이 옛 버전이야. 친구한테 새로고침하라고 해 줘'); return void fresh(true); } if (typeof m.uid !== 'string' || !/^[0-9a-f-]{36}$/.test(m.uid) || typeof m.gear !== 'string') return; if (m.uid === acct.uid) return over('같은 계정끼리는 못 붙어. 다른 계정으로 들어와 줘');
    if (r.op && r.op.uid !== m.uid) r.op = null; const fresh = !r.op, o = r.op ||= { uid: m.uid, kit: null, ready: false }; o.gear = m.gear; if (fresh) hello(); if (!(G && !G.done) && (!o.kit || gear(o.kit) !== m.gear)) loadOp(r, o);
    o.ready = !!m.ready && (m.no | 0) === r.no && m.see === gear(myKit()); const nm = o.kit?.name || '상대'; if (G?.done) $('endM').textContent = o.ready ? `${nm}: 다시 하재` : ''; else if (screen === 'make' && r.was !== o.ready) say(o.ready ? '상대는 준비됐어' : '상대도 장비를 고르는 중'); r.was = o.ready; tryStart();
  } else if (m.k === 'go' && !r.host && !(G && !G.done)) { if (!r.op?.kit || !Array.isArray(m.gear) || m.gear[0] !== gear(r.op.kit) || m.gear[1] !== gear(myKit())) return over('시작하는 사이에 장비가 바뀌었어. 방에 다시 들어가 줘'); r.op.ready = false; r.no = m.no | 0; r.ready = false; startFight({ kits: [{ ...r.op.kit }, myKit()], me: 1, online: true, no: r.no, match: /^[0-9a-f-]{36}$/.test(m.id) ? m.id : null, map: m.map }); began(G); }
}
/* 방장이 서버에 싸움을 열고 시작을 알림 */
async function tryStart() {
  const r = room, ok = () => room === r && r?.host && r.ready && r.op?.ready && r.op.kit && !(G && !G.done); if (!ok() || r.opening) return; const o = r.op, g0 = gear(myKit()), g1 = gear(o.kit); r.opening = true; let id = null; try { id = await acct.open(o.uid); } catch (e) { console.warn('싸움을 서버에 못 엶', e.code, e.detail); if (/banned/.test(e.code) && room === r) return over(e.message); } r.opening = false;
  if (!ok() || r.op !== o || gear(myKit()) !== g0 || gear(o.kit) !== g1) return hello(); r.no++; const kits = [myKit(), { ...o.kit }]; r.ready = false; o.ready = false; const map = nextMap(); r.net.message({ k: 'go', no: r.no, id, gear: [g0, g1], map }); startFight({ kits, me: 0, online: true, no: r.no, match: id, map }); began(G);
}

$('solo').onclick = () => { if (room) { dropRoom(); say('방에서 나왔어'); return; } const r = () => Math.random(), pick = a => a[r() * a.length | 0], l = {}; for (const k in F.LIST) l[k] = pick(listOf(k)); l.hairColor = '검정'; l.headSize = '보통'; startFight({ kits: [myKit(), validKit({ look: l, weapon: pick(GEAR), name: '' })], me: 0, bot: makeBot(1, 1), map: nextMap() }); };
$('online').onclick = () => { if (room) { room.ready = true; hello(); if (!room.op?.ready) say('준비 완료! 상대를 기다리는 중'); tryStart(); return; } if (!char && !GUEST) return askSure(); fresh(true); roomMsg(''); roomScreen(); };
$('roomBack').onclick = () => { dropRoom(); show('make'); }; $('mkRoom').onclick = () => openRoom(true); $('joinRoom').onclick = () => { const c = $('code').value.replace(/\D/g, ''); if (c.length !== 4) return roomMsg('코드 네 자리를 넣어 줘'); openRoom(false, c); };
$('code').oninput = () => $('code').value = $('code').value.replace(/\D/g, '').slice(0, 4); $('code').onkeydown = e => { if (e.key === 'Enter') $('joinRoom').click(); };
/* 폰에서는 방 코드를 화면 숫자판으로 넣음(키보드가 뜨면 화면을 가려서) */
if (Fit.phone) { $('code').readOnly = true; for (const k of ['1', '2', '3', '4', '5', '지움', '6', '7', '8', '9', '0', '전부']) { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn'; b.textContent = k; b.onclick = () => { const c = $('code'); c.value = k === '지움' ? c.value.slice(0, -1) : k === '전부' ? '' : (c.value + k).slice(0, 4); }; $('keypad').append(b); } }
$('again').onclick = () => { if (!G) return; if (!G.online) { const { kits } = G; startFight({ kits, me: 0, bot: makeBot(1, 1), map: nextMap() }); return; } room.ready = true; $('again').disabled = true; $('again').textContent = '상대 기다리는 중'; hello(); tryStart(); };
$('change').onclick = () => { stopFight(); show('make'); if (room) { room.ready = false; hello(); say(`방 ${room.code}에 그대로 있어`); } };
$('leave').onclick = () => { stopFight(); dropRoom(); show('make'); };
let q = 0; $('quit').onclick = () => { if (performance.now() - q > 2500) { q = performance.now(); $('quit').textContent = '한 번 더 누르면 나감'; setTimeout(() => $('quit').textContent = '나가기', 2500); return; } q = 0; $('quit').textContent = '나가기'; $('leave').onclick(); };
$('rand').onclick = () => { const l = {}; for (const k in F.LIST) { const a = listOf(k).filter(v => k !== 'wear' || !later('wear', v)); l[k] = a[Math.random() * a.length | 0]; } if (Math.random() < .6) l.acc = '없음'; if (Math.random() < .7) l.hairColor = '검정'; l.headSize = '보통'; const w = Object.values(WC); l.wearColor = w[Math.random() * w.length | 0]; look = validLook(l); maker.set(look, gun); keep(); opts(); };

/* ---------- 정하기: 한 번뿐이라 못 바꾼다고 확실히 알림 ---------- */
function askSure() { $('sureI').src = V.thumb(look, 'body'); $('sureL').textContent = `${look.hair} 머리 · ${look.wear}(${B.WEAR[look.wear].guard}) · ${look.build} 체형 · 무기 ${gun}${Z.of(gun, look.wear) ? ` · ${Z.of(gun, look.wear).name} 세트` : ''}. 시작 코인 1000으로 무기(600)랑 옷(400)을 사는 거야.`; $('sureC').checked = false; $('sureYes').disabled = true; $('sureM').textContent = ''; show('sure'); }
$('sureC').onchange = () => $('sureYes').disabled = !$('sureC').checked; $('sureNo').onclick = () => show('make');
$('sureYes').onclick = async () => { const n = $('name').value.trim(); if (!/^[가-힣a-zA-Z0-9]{1,6}$/.test(n)) return $('sureM').textContent = '이름은 한글, 영어, 숫자로 1~6글자야'; $('sureYes').disabled = true; $('sureM').textContent = ''; Loading.show('캐릭터 저장하는 중'); try { setChar(await acct.create(n, look, gun)); show('make'); say('정했어! 이제 친구랑 붙어 봐'); } catch (e) { console.warn('캐릭터 저장 실패', e.detail); $('sureM').textContent = e.message; if (e.code === 'has') await enter().catch(() => {}); else $('sureYes').disabled = !$('sureC').checked; } Loading.hide(); };
function setChar(c) { char = c && { ...c, look: validLook(c.look) }; if (char) { look = char.look; gun = GEAR.includes(char.weapon) ? char.weapon : GEAR[0]; myName = char.name; } else { myName = ''; readDraft(); } maker.set(look, gun); maker.play('준비'); tab = 0; tabs(); opts(); }

/* ---------- 로그인 ---------- */
let joining = false; const authMode = up => { joining = up; $('tabIn').setAttribute('aria-selected', !up); $('tabUp').setAttribute('aria-selected', up); $('authT').textContent = up ? '계정 만들기' : '로그인'; $('authGo').textContent = up ? '만들고 시작하기' : '로그인'; $('pw2L').hidden = $('authN').hidden = !up; $('pw').autocomplete = up ? 'new-password' : 'current-password'; $('authM').textContent = ''; };
$('tabIn').onclick = () => authMode(false); $('tabUp').onclick = () => authMode(true);
$('authF').onsubmit = async e => { e.preventDefault(); const u = $('uid').value, p = $('pw').value; if (joining && p !== $('pw2').value) return $('authM').textContent = '비밀번호 두 개가 서로 달라'; $('authGo').disabled = true; $('authM').textContent = ''; Loading.show(joining ? '계정 만드는 중' : '로그인하는 중'); try { await (joining ? acct.signup(u, p) : acct.login(u, p)); $('pw').value = $('pw2').value = ''; await enter(); } catch (x) { console.warn('로그인/가입 실패', x.code, x.detail); $('authM').textContent = x.message; } $('authGo').disabled = false; Loading.hide(); };
const logout = $('out').onclick = async () => { await acct.busy.catch(() => {}); await acct.logout(); M.clear(); setChar(null); authMode(false); show('auth'); };
/* 로그인한 뒤: 캐릭터가 있으면 무기 고르기로, 없으면 만들기로 */
async function enter() { setChar(await acct.character()); seenAt = Date.now(); show('make'); if (char) Transport()?.warm?.(); await look2(); }
async function begin() { if (GUEST) return Loading.hide(), show('make'); $('roomTitle').textContent = `친구랑 붙기 v${VERSION}`; fresh(); try { const t = sessionStorage.getItem('yi-say'); if (t) { sessionStorage.removeItem('yi-say'); setTimeout(() => say(t), 1200); } } catch {} acct = new (window.BACKEND || window.Account)(); M.setup(acct, { say, sync, logout: () => logout(), ready: () => !!char, owns: (k, n) => !!char && has(k, n), leave() { if (screen !== 'make') { stopFight(); dropRoom(); show('make'); } } }); authMode(false); show('auth'); $('authM').textContent = ''; Loading.show('불러오는 중'); try { if (await acct.resume()) return await enter(); } catch (e) { $('authM').textContent = e.message; } finally { Loading.hide(); } }

/* ---------- 시작 ---------- */
let ok = true; try { V.setup($('cv')); } catch (e) { console.error(e); Fit.sorry?.('이 기기에서 3D 화면을 못 켰어', e.message); ok = false; }
if (ok) {
  maker = new V.Maker(); maker.set(look, gun); maker.h = acts; if (matchMedia?.('(hover:hover) and (pointer:fine)').matches) document.body.classList.add('kb'); tabs(); opts(); show('make'); begin(); const ro = new ResizeObserver(() => screen === 'fight' ? V.size() : V.size($('acts').offsetHeight + 14)); ro.observe($('stage'));
  let drag = null; $('cv').addEventListener('pointerdown', e => { if (screen !== 'fight') { drag = [Fit.at(e)[0], maker.yaw]; maker.goal = null; } }); addEventListener('pointermove', e => { if (drag) maker.yaw = drag[1] + (Fit.at(e)[0] - drag[0]) * .011; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => drag = null);
  requestAnimationFrame(t => { last = t; loop(t); });
}
window.__game = { get state() { return G?.play.state; }, get play() { return G?.play; }, get kits() { return G?.kits; }, get map() { return G?.map; }, get screen() { return screen; }, get room() { return room; }, auto(f) { if (G) G.auto = f; }, startFight, myKit, get char() { return char; } };
}
