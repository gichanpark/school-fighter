/* ============================================================
   로딩창, 우편함, 공지, 정지 안내, 관리자 메뉴.
   관리자 메뉴는 화면일 뿐이고, 진짜로 막는 건 데이터베이스(supabase/4_admin.sql의 need_admin)임
   ============================================================ */
(function (g) {
'use strict';
const $ = i => document.getElementById(i), esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const when = t => t ? new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-';
const left = t => { const h = (new Date(t) - Date.now()) / 36e5; return h >= 48 ? Math.ceil(h / 24) + '일' : h >= 1 ? Math.ceil(h) + '시간' : Math.max(1, Math.ceil(h * 60)) + '분'; };
const gifts = (c, items) => [c ? c + '코인' : '', ...(items || []).map(i => i.name)].filter(Boolean).join(', ');

/* ---------- 로딩창: 진짜로 기다리는 동안만. 보이기만 하고 뒤에서 하는 일은 안 멈춤 ---------- */
const TIPS = ['어울리는 옷이랑 무기를 같이 쓰면 세트 효과가 붙어', '삼선 슬리퍼는 후드티랑 세트야', '급식판이랑 대걸레는 급식 앞치마랑 세트야', '옷 색은 언제든 공짜로 바꿀 수 있어', '맞는 중에 방어를 누르면 버스트! 상대를 날려 버려', '버스트는 쓰고 나면 20초 기다려야 해. 새 판엔 다시 차', '이어서 세 대 맞으면 그다음부턴 안 밀리고 안 굳어. 그때 파고들어', '배드민턴 채는 가까울수록 세', '대걸레는 길고, 30cm 자는 빨라', '급식판은 맞기 직전에 기술을 쓰면 되받아쳐', '느낌표가 뜬 바닥은 뛰어넘어', '농구공은 벽에 튕겨서 돌아와', '리코더 삑사리는 뒤에 있어도 맞아', '우산은 펴고 있을 때 앞에서 오는 게 덜 아파', '책가방은 느리니까 상대가 헛쳤을 때 휘둘러', '분필은 멀수록 약해', '빗자루는 타고 돌진해서 거리를 좁혀', '후드티는 방어하면 상대 뒤에 나타나', '급식 앞치마는 날아오는 걸 되튕겨', '실험복 회복은 한 판에 네 번까지야', '유도복은 가까이서 막아야 메쳐', '필살기 게이지는 때리거나 맞으면 차', '스틱을 위로 올리면 점프야', '방향이랑 기술을 같이 누르면 다른 기술이 나가', '산 무기랑 옷은 언제든 바꿔도 돼', '같은 상대는 하루에 2번 이길 때까지만 코인을 줘', '혼자 연습에서 이겨도 코인을 줘.'];
/* 기다린 시간을 보여 줌. 그만둘 수 없는 로딩이 너무 길면 새로고침 버튼을 줌 */
function slow() { if (!Loading.on) return; const s = (Date.now() - from) / 1000 | 0, long = !stop && $('loadVs').hidden && s >= 20; $('loadS').textContent = [what || (s >= 8 ? '인터넷이 느린가 봐. 기다리는 중' : ''), s >= 2 ? s + '초' : ''].filter(Boolean).join(' · '); if (long) { $('loadX').textContent = '새로고침'; $('loadX').hidden = false; } }
$('loadX').onclick = () => { if (stop) { $('loadX').hidden = true; stop(); } else location.reload(); };
const setCap = k => k.set ? `<p class="zc"><img src="${k.icon}" alt="">${esc(k.set.name)} 세트<br>${esc(k.set.desc)}</p>` : '';
let from = 0, turn = 0, stop = null, what = '', tick = 0, tip = Math.random() * TIPS.length | 0;
const Loading = {
  on: false,
  /* halt = 그만하기를 눌렀을 때 할 일(없으면 버튼이 안 보임) */
  show(text, vs, halt) { g.Fit?.done(); turn++; stop = halt || null; what = ''; $('loadX').hidden = !stop; $('loadX').textContent = '그만하기'; clearInterval(tick); tick = setInterval(slow, 500); $('loadS').textContent = ''; if (!this.on) { from = Date.now(); $('loadTip').textContent = TIPS[tip++ % TIPS.length]; } this.on = true; $('loadT').textContent = text; $('loadVs').hidden = !vs; if (vs) { const [a, b] = vs; $('loadVs').innerHTML = `<figure><img src="${a.img}" alt=""><figcaption>${esc(a.name)}</figcaption>${setCap(a)}</figure><b>VS</b><figure class="r"><img src="${b.img}" alt=""><figcaption>${esc(b.name)}</figcaption>${setCap(b)}</figure>`; } $('load').hidden = false; },
  /* 지금 무엇을 기다리는지 */
  step(t) { what = t; slow(); },
  /* 너무 빨리 끝나면 번쩍이니까 조금은 보여 줌 */
  hide(min = 600) { clearInterval(tick); stop = null; $('loadX').hidden = true; const my = turn, rest = min - (Date.now() - from); this.on = false; if (rest <= 0) $('load').hidden = true; else setTimeout(() => { if (my === turn) $('load').hidden = true; }, rest); }
};

/* ---------- 창 하나 ---------- */
function win(html, wide, lock) { const w = $('win'); w.hidden = false; w.dataset.lock = lock ? 1 : ''; $('winC').className = 'card' + (wide ? ' wide' : ''); $('winC').innerHTML = html; $('winC').scrollTop = 0; $('winC').querySelectorAll('[data-close]').forEach(b => b.onclick = close); }
function close() { if (!$('win').dataset.lock) $('win').hidden = true; }
const foot = (extra = '') => `<div class="mrow">${extra}<button class="btn" data-close>닫기</button></div>`;
/* 되돌리기 어려운 건 두 번 눌러야 함 */
function twice(b, ask, run) { b.onclick = () => { if (b.dataset.ok) { delete b.dataset.ok; b.textContent = b.dataset.t; return run(b); } b.dataset.t = b.textContent; b.dataset.ok = 1; b.textContent = ask; setTimeout(() => { if (b.dataset.ok) { delete b.dataset.ok; b.textContent = b.dataset.t; } }, 4000); }; }

/* ---------- 회원이 보는 것: 우편, 공지, 회수 안내, 정지 ---------- */
let acct, app, st = null;
const Menus = {
  Loading, win, close, get state() { return st; },
  setup(a, o) { acct = a; app = o; $('mail').onclick = mailbox; $('news').onclick = () => notices(); $('admin').onclick = () => panel(); $('win').addEventListener('click', e => { if (e.target.id === 'win') close(); }); },
  clear() { st = null; $('win').dataset.lock = ''; $('win').hidden = true; buttons(); },
  async refresh() { const me = acct.uid; if (!me) return; let s; try { s = await acct.rpc('my_state'); } catch (e) { console.warn('내 상태를 못 불러옴', e.code, e.detail); return; } if (acct.uid !== me) return; const was = st; st = s; buttons(); if (s.ban) return banned(); if (was?.ban) { $('win').dataset.lock = ''; close(); } if (s.takes.length) { await app.sync(); taken(s.takes); } },
};
const seenKey = 'yi-news'; const unread = () => { const top = st?.notices[0]?.id || 0; let v = 0; try { v = +localStorage.getItem(seenKey) || 0; } catch {} return top > v; };
function buttons() { const n = st?.mails.length || 0; $('mail').hidden = !st || !app?.ready(); $('mail').textContent = n ? `우편 ${n}통` : '우편'; $('mail').classList.toggle('new', !!n); $('news').hidden = !st?.notices.length; $('news').textContent = unread() ? '공지 (새 글)' : '공지'; $('news').classList.toggle('new', unread()); $('admin').hidden = !st?.admin; }
Menus.buttons = buttons;
function mailbox() {
  const L = st?.mails || []; win(`<h2>우편함</h2>${L.length ? L.map((m, i) => `<div class="box"><b>${esc(gifts(m.coins, m.items) || '편지')}</b><p class="pre">${esc(m.msg)}</p><div class="arow"><small>${when(m.at)}${m.until ? ` · ${left(m.until)} 남음` : ''}</small><button class="btn red" data-i="${i}">${m.coins || m.items.length ? '받기' : '읽었어'}</button><small role="status"></small></div></div>`).join('') : '<p>온 우편이 없어.</p>'}${foot()}`);
  $('winC').querySelectorAll('[data-i]').forEach(b => b.onclick = async () => { const m = L[b.dataset.i], had = (m.items || []).filter(i => app.owns(i.kind, i.name)).map(i => i.name); b.disabled = true; b.nextElementSibling.textContent = '받는 중'; try { await acct.rpc('claim_mail', { p_id: m.id }); await app.sync(); st.mails = st.mails.filter(x => x.id !== m.id); buttons(); mailbox(); if (m.coins || m.items.length) app.say(had.length ? `받았어! ${had.join(', ')}은 이미 있던 거야` : '받았어! ' + gifts(m.coins, m.items)); } catch (e) { b.disabled = false; b.nextElementSibling.textContent = e.message; } });
}
function notices() { const L = st?.notices || []; win(`<h2>공지</h2>${L.map(n => `<div class="box"><b>${esc(n.title)}</b><small> ${when(n.at)}</small><p class="pre">${esc(n.body)}</p></div>`).join('') || '<p>공지가 없어.</p>'}${foot()}`); try { localStorage.setItem(seenKey, L[0]?.id || 0); } catch {} buttons(); }
function taken(L) { win(`<h2>관리자 회수 안내</h2>${L.map(t => `<div class="box"><b>${esc(gifts(t.coins, t.items) || '없음')}</b><p class="pre">${t.msg ? '사유: ' + esc(t.msg) : ''}</p><small>${when(t.at)}</small></div>`).join('')}<p>쓰던 걸 거둬 갔으면 남은 걸로 바꿔 놨어.</p>${foot()}`); st.takes = []; acct.rpc('see_takes').catch(() => {}); }
function banned() { const b = st.ban; app.leave(); win(`<h2>정지된 계정이야</h2><div class="box"><b>${b.until ? `풀릴 때까지 ${left(b.until)} 남았어` : '영구 정지'}</b><p class="pre">${b.msg ? '관리자의 말: ' + esc(b.msg) : ''}</p></div><div class="mrow"><button class="btn" id="banOut">로그아웃</button></div>`, false, true); $('banOut').onclick = () => app.logout(); }

/* ---------- 관리자 메뉴 ---------- */
const WHY = { short: '너무 빨리 끝남', old: '너무 오래됨', differ: '결과가 서로 다름' };
const KIND = { weapon: '무기', wear: '옷' };
let users = [], cat = [];
const sel = (id, opts, v) => `<select id="${id}">${opts.map(([a, b]) => `<option value="${esc(a)}"${a === v ? ' selected' : ''}>${esc(b)}</option>`).join('')}</select>`;
const card = (t, sub, body) => `<div class="box"><b>${t}</b>${sub ? ` <small>${sub}</small>` : ''}${body}</div>`;
const picks = (cls, own) => `<div class="picks">${(own || cat).map(i => `<label><input type="checkbox" class="${cls}" value="${esc(i.kind + '|' + i.name)}"> ${esc(i.name)} <small>${KIND[i.kind]}</small></label>`).join('')}</div>`;
const picked = cls => [...document.querySelectorAll('.' + cls + ':checked')].map(i => { const [kind, name] = i.value.split('|'); return { kind, name }; });
const num = id => Math.max(0, parseInt($(id).value) || 0);
async function panel(target) {
  g.Fit?.leave(); /* 폰 전체 화면에선 키보드가 글칸을 가릴 수 있음 */
  win('<h2>관리자 메뉴</h2><p>불러오는 중</p>', true); try { [users, cat] = await Promise.all([acct.rpc('admin_list'), acct.items()]); } catch (e) { return win(`<h2>관리자 메뉴</h2><p>${esc(e.message)}</p>${foot()}`); }
  const me = users.find(u => u.id === acct.uid) || {}, all = [['*', `전체 회원 (${users.length}명)`], ...users.map(u => [u.id, u.u])];
  const rows = users.map(u => `<tr><td><input type="checkbox" class="ck" value="${u.id}" aria-label="${esc(u.u)} 고르기" ${u.admin ? 'disabled' : ''}></td><td><button class="lnk" data-a="info" data-u="${u.id}">${esc(u.u)}</button>${u.name ? ` (${esc(u.name)})` : ''}${u.admin ? ' <i class="adm">관리자</i>' : ''}${u.ban ? ` <i class="bn">⛔ 정지 ${u.ban.until ? left(u.ban.until) + ' 남음' : '영구'}</i>` : ''}</td><td>${u.coins ?? 0}</td><td>${u.name ? esc(u.weapon) + '<br>' + esc(u.wear) : '아직 안 만듦'}</td><td>${u.win}승 ${u.lose}패</td><td class="ops"><button data-a="mail" data-u="${u.id}">우편</button><button data-a="games" data-u="${u.id}">대전</button><button data-a="take" data-u="${u.id}" class="dg">⚠ 몰수</button>${u.admin ? '' : u.ban ? `<button data-a="unban" data-u="${u.id}">정지 해제</button>` : `<button data-a="ban" data-u="${u.id}" class="dg">⚠ 정지</button>`}${me.owner && !u.owner ? `<button data-a="role" data-u="${u.id}">${u.admin ? '관리자 해제' : '관리자 지정'}</button>` + (u.admin ? '' : `<button data-a="del" data-u="${u.id}" class="dg">⚠ 삭제</button>`) : ''}</td></tr>`).join('');
  win(`<h2>관리자 메뉴 · 회원 ${users.length}명</h2>
  ${card('무기·옷 사용률', '(둘이 끝까지 싸운 판 기준, 혼자 연습 제외)', `<div class="arow">${sel('usD', [['1', '최근 1일'], ['7', '최근 7일'], ['30', '최근 30일'], ['3650', '전체']], '7')}<button class="btn" id="usGo">보기</button><small id="usR" role="status"></small></div><div id="usT" class="tw"></div>`)}
  ${card('코인·장비 지급', '(우편으로 가고, 받기를 눌러야 들어감)', `<div class="arow"><label>받는 사람 ${sel('gvTo', [['', '골라 줘'], ...all], target || '')}</label><label>코인 <input id="gvC" type="number" min="0" max="100000" value="0"></label><label>받을 수 있는 기간 <input id="gvD" type="number" min="0" max="365" value="7"> 일 (0이면 계속)</label></div>${picks('gvI')}<div class="arow"><input id="gvM" maxlength="200" placeholder="메시지. 예) 점검 보상이야!" aria-label="메시지"><button class="btn red" id="gvGo">보내기</button><small id="gvR" role="status"></small></div>`)}
  ${card('보낸 우편', '(멈추면 아직 안 받은 사람은 못 받아. 이미 받은 건 그대로)', '<div class="arow"><button class="btn" id="snGo">불러오기</button></div><div id="snT" class="tw"></div>')}
  ${card('공지', '', `<div class="arow"><input id="ntT" maxlength="40" placeholder="제목" aria-label="공지 제목"></div><textarea id="ntB" maxlength="1000" rows="3" placeholder="내용" aria-label="공지 내용"></textarea><div class="arow"><button class="btn red" id="ntGo">올리기</button><small id="ntR" role="status"></small></div><div id="ntL">${(st?.notices || []).map(n => `<div class="arow"><span>${esc(n.title)} <small>${when(n.at)}</small></span><button class="btn dg" data-nd="${n.id}">⚠ 삭제</button></div>`).join('')}</div>`)}
  ${card('대전 내역', '(최근 것부터 50판씩)', `<div class="arow"><label>누구 ${sel('gmU', all, '*')}</label><button class="btn" id="gmGo">불러오기</button><small id="gmR" role="status"></small></div><div id="gmT" class="tw"></div><div class="arow"><button class="btn" id="gmMore" hidden>더 보기</button></div>`)}
  ${card('의심 기록', '(최근 7일. 결과가 서로 다른 판, 하루에 같은 상대를 5번 이상 이긴 것)', '<div class="arow"><button class="btn" id="flGo">불러오기</button></div><div id="flT"></div>')}
  ${card('관리 기록', '(관리자가 한 일)', '<div class="arow"><button class="btn" id="lgGo">불러오기</button></div><div id="lgT"></div>')}
  <div class="arow"><label><input type="checkbox" id="ckAll"> 전체 선택</label><button class="btn dg" id="ckBan" disabled>⚠ 선택 정지</button><button class="btn" id="ckUn" disabled>선택 정지 해제</button><small id="ckN"></small></div>
  <div class="tw"><table><tr><th></th><th>아이디</th><th>코인</th><th>장비</th><th>전적</th><th>관리</th></tr>${rows}</table></div><small id="pnR" role="status"></small>${foot()}`, true);
  const busy = async (b, out, run) => { b.disabled = true; out.textContent = '하는 중'; try { out.textContent = await run() || ''; } catch (e) { console.warn('관리자 메뉴', e.code, e.detail); out.textContent = e.message; } b.disabled = false; };
  $('usGo').onclick = () => busy($('usGo'), $('usR'), async () => { const q = await acct.rpc('admin_usage', { p_days: +$('usD').value }); $('usT').innerHTML = `<table><tr><th>장비</th><th>종류</th><th>쓴 횟수</th><th>사용률</th><th>유저</th><th>승률</th></tr>${q.rows.sort((a, b) => a.kind.localeCompare(b.kind) || b.n - a.n).map(x => `<tr><td>${esc(x.name)}</td><td>${KIND[x.kind]}</td><td>${x.n}</td><td>${q.total ? (x.n / q.total / 2 * 100).toFixed(1) + '%' : '-'}</td><td>${x.users}</td><td>${x.n ? Math.round(x.wins / x.n * 100) + '%' : '-'}</td></tr>`).join('')}</table>`; return `모두 ${q.total}판`; });
  const send = () => busy($('gvGo'), $('gvR'), async () => { const to = $('gvTo').value, n = await acct.rpc('admin_mail', { p_target: to === '*' ? null : to, p_all: to === '*', p_coins: num('gvC'), p_items: picked('gvI'), p_msg: $('gvM').value, p_days: num('gvD') }); $('gvC').value = 0; $('gvM').value = ''; document.querySelectorAll('.gvI').forEach(i => i.checked = false); Menus.refresh(); return `${n}명에게 보냈어`; });
  $('gvGo').onclick = () => { const b = $('gvGo'), to = $('gvTo').value; if (!to) return $('gvR').textContent = '받는 사람을 골라 줘'; if (to === '*' && !b.dataset.ok) { b.dataset.ok = 1; b.textContent = `전체 ${users.length}명에게? 한 번 더`; setTimeout(() => { delete b.dataset.ok; b.textContent = '보내기'; }, 4000); return; } delete b.dataset.ok; b.textContent = '보내기'; send(); };
  $('gvTo').onchange = () => { delete $('gvGo').dataset.ok; $('gvGo').textContent = '보내기'; };
  $('snGo').onclick = async () => { const o = $('snT'); o.textContent = '불러오는 중'; try { const L = await acct.rpc('admin_sent'); o.innerHTML = L.length ? `<table><tr><th>보낸 때</th><th>받는 사람</th><th>내용</th><th>받음</th><th></th></tr>${L.map(m => { const end = m.until && new Date(m.until) <= Date.now(); return `<tr><td>${when(m.at)}</td><td>${esc(m.to || '전체')}</td><td>${esc(gifts(m.coins, m.items))}<br>${esc(m.msg)}</td><td>${m.got}명</td><td>${end ? '끝남' : `<button class="btn dg" data-ms="${m.id}">⚠ 멈추기</button>`}</td></tr>`; }).join('')}</table>` : '보낸 우편이 없어'; o.querySelectorAll('[data-ms]').forEach(b => twice(b, '정말? 한 번 더', async () => { try { await acct.rpc('admin_mail_stop', { p_id: +b.dataset.ms }); $('snGo').onclick(); Menus.refresh(); } catch (e) { b.textContent = e.message; } })); } catch (e) { o.textContent = e.message; } };
  $('ntGo').onclick = () => busy($('ntGo'), $('ntR'), async () => { await acct.rpc('admin_notice', { p_title: $('ntT').value, p_body: $('ntB').value }); await Menus.refresh(); panel(); });
  $('ntL').querySelectorAll('[data-nd]').forEach(b => twice(b, '정말? 한 번 더', async () => { try { await acct.rpc('admin_notice_del', { p_id: +b.dataset.nd }); await Menus.refresh(); b.parentElement.remove(); } catch (e) { b.textContent = e.message; } }));
  let last = null; const gear = (a, b) => a ? `${esc(a)}, ${esc(b)}` : '기록 없음';
  const games = more => busy(more ? $('gmMore') : $('gmGo'), $('gmR'), async () => {
    const who = $('gmU').value, L = await acct.rpc('admin_matches', { p_user: who === '*' ? null : who, p_before: more ? last : null }); if (!more) $('gmT').innerHTML = '<table><tr><th>시간</th><th>방장</th><th>들어온 사람</th><th>결과</th><th>코인</th></tr></table>';
    const T = $('gmT').querySelector('table'); T.insertAdjacentHTML('beforeend', L.map(m => { const side = k => `${m.win === k ? '🏆 <b>' + esc(m[k]) + '</b> 승' : esc(m[k]) + (m.win ? ' 패' : '')}<br><small>${gear(m[k + 'w'], m[k + 'c'])}</small>`, pay = !m.done ? '-' : WHY[m.why] ? '없음: ' + WHY[m.why] : `이긴 쪽 ${m.wcoins || '없음(같은 상대 3번째부터)'}<br>진 쪽 ${m.lcoins || '없음(하루 3판 넘음)'}`; return `<tr><td>${when(m.at)}</td><td>${side('a')}</td><td>${side('b')}</td><td>${m.win ? '끝남' : m.done ? '승부 없음' : m.sent ? '한쪽만 결과 보냄' : '안 끝남'}</td><td>${pay}</td></tr>`; }).join(''));
    last = L.at(-1)?.at; $('gmMore').hidden = L.length < 50; return L.length || more ? `${T.rows.length - 1}판` : '아직 대전이 없어'; });
  $('gmGo').onclick = () => games(false); $('gmMore').onclick = () => games(true);
  $('flGo').onclick = async () => { const o = $('flT'); o.textContent = '불러오는 중'; try { const q = await acct.rpc('admin_flags'); o.innerHTML = [...q.farm.map(f => `<div>⚠ ${esc(f.day)} ${esc(f.w)}, 같은 상대 ${esc(f.l)}에게 ${f.n}번 이김</div>`), ...q.differ.map(f => `<div>⚠ ${when(f.at)} ${esc(f.a)}, ${esc(f.b)} 결과가 서로 다름</div>`)].join('') || '의심되는 게 없어'; } catch (e) { o.textContent = e.message; } };
  const ACT = { mail: '우편 보냄', mail_stop: '우편 멈춤', take: '몰수', ban: '정지', unban: '정지 해제', admin: '관리자 지정', unadmin: '관리자 해제', delete: '회원 삭제', notice: '공지 올림', notice_del: '공지 삭제' };
  $('lgGo').onclick = async () => { const o = $('lgT'); o.textContent = '불러오는 중'; try { const L = await acct.rpc('admin_logs'); o.innerHTML = L.map(x => `<div>${when(x.at)} ${esc(x.who)}: ${ACT[x.act] || esc(x.act)} ${esc(x.target === '*' ? '전체' : x.target)} ${esc(gifts(x.detail?.coins, x.detail?.items))}</div>`).join('') || '아직 없어'; } catch (e) { o.textContent = e.message; } };
  const cks = () => [...document.querySelectorAll('.ck:checked')].map(i => i.value), up = () => { const n = cks().length; $('ckN').textContent = n ? n + '명 골랐어' : ''; $('ckBan').disabled = $('ckUn').disabled = !n; }; document.querySelectorAll('.ck').forEach(i => i.onchange = up); $('ckAll').onchange = () => { document.querySelectorAll('.ck:not(:disabled)').forEach(i => i.checked = $('ckAll').checked); up(); };
  $('ckBan').onclick = () => banForm(cks()); const act = async (name, args) => { $('pnR').textContent = '하는 중'; try { await acct.rpc(name, args); panel(); } catch (e) { $('pnR').textContent = e.message; } }; twice($('ckUn'), '정말? 한 번 더', () => act('admin_unban', { p_users: cks() }));
  $('winC').querySelectorAll('[data-a]').forEach(b => { const u = users.find(x => x.id === b.dataset.u), a = b.dataset.a;
    if (a === 'mail') b.onclick = () => { $('gvTo').value = u.id; $('gvTo').onchange(); $('gvC').scrollIntoView?.({ block: 'center' }); $('gvC').focus(); }; else if (a === 'games') b.onclick = () => { $('gmU').value = u.id; $('gmU').scrollIntoView?.({ block: 'start' }); games(false); }; else if (a === 'take') b.onclick = () => takeForm(u); else if (a === 'ban') b.onclick = () => banForm([u.id]); else if (a === 'info') b.onclick = () => info(u);
    else if (a === 'unban') twice(b, '정말? 한 번 더', () => act('admin_unban', { p_users: [u.id] })); else if (a === 'role') twice(b, '정말? 한 번 더', () => act('admin_role', { p_user: u.id, p_on: !u.admin })); else if (a === 'del') twice(b, '되살릴 수 없어! 한 번 더', () => act('admin_delete', { p_user: u.id })); });
}
function takeForm(u) {
  win(`<h2>몰수 · ${esc(u.u)}</h2><div class="box"><div class="arow"><label>코인 (지금 ${u.coins ?? 0}) <input id="tkC" type="number" min="0" value="0"></label><label><input type="checkbox" id="tkA"> 전부</label></div>${u.own.length ? picks('tkI', u.own) : '<p>가진 장비가 없어.</p>'}<div class="arow"><input id="tkM" maxlength="200" placeholder="사유. 회원한테 보여" aria-label="사유"></div><div class="arow"><button class="btn dg" id="tkGo">⚠ 몰수하기</button><button class="btn" id="back">돌아가기</button><small id="tkR" role="status"></small></div></div><small>무기 하나, 옷 하나는 남겨야 해. 쓰던 걸 거두면 남은 걸로 바뀌어. 회원은 다음에 들어올 때 안내를 봐.</small>`, true);
  $('back').onclick = () => panel(); twice($('tkGo'), '정말 몰수해? 한 번 더', async b => { b.disabled = true; $('tkR').textContent = '하는 중'; try { await acct.rpc('admin_take', { p_user: u.id, p_coins: $('tkA').checked ? -1 : num('tkC'), p_items: picked('tkI'), p_msg: $('tkM').value }); if (u.id === acct.uid) Menus.refresh(); else panel(); } catch (e) { b.disabled = false; $('tkR').textContent = e.message; } });
}
function banForm(ids) {
  win(`<h2>정지 · ${ids.map(i => esc(users.find(u => u.id === i)?.u)).join(', ')}</h2><div class="box"><div class="arow"><label>기간 ${sel('bnH', [['1', '1시간'], ['24', '1일'], ['168', '7일'], ['720', '30일'], ['0', '영구']], '24')}</label><input id="bnM" maxlength="200" placeholder="회원한테 보여 줄 말" aria-label="회원한테 보여 줄 말"></div><div class="arow"><button class="btn dg" id="bnGo">⚠ 정지하기</button><button class="btn" id="back">돌아가기</button><small id="bnR" role="status"></small></div></div><small>정지되면 싸우기, 사기, 장비 바꾸기, 우편 받기를 못 해.</small>`, true);
  $('back').onclick = () => panel(); twice($('bnGo'), '정말 정지해? 한 번 더', async b => { b.disabled = true; try { await acct.rpc('admin_ban', { p_users: ids, p_hours: +$('bnH').value, p_msg: $('bnM').value }); panel(); } catch (e) { b.disabled = false; $('bnR').textContent = e.message; } });
}
async function info(u) {
  win(`<h2>회원 정보 · ${esc(u.u)}</h2><p>불러오는 중</p>`, true); let r; try { r = await acct.rpc('admin_user', { p_user: u.id }); } catch (e) { win(`<h2>회원 정보</h2><p>${esc(e.message)}</p>${foot()}`, true); return; }
  const list = (L, f) => L.map(x => `<div>${f(x)}</div>`).join('') || '없음';
  win(`<h2>회원 정보 · ${esc(u.u)}${u.name ? ` (${esc(u.name)})` : ''}</h2>${card('기본', '', `<div>가입 ${when(u.at)} · 마지막 로그인 ${when(r.last)}<br>${u.coins ?? 0}코인 · ${u.win}승 ${u.lose}패${u.name ? `<br>지금 ${esc(u.weapon)}, ${esc(u.wear)}` : ''}</div>`)}${card('가진 장비', '', `<div>${u.own.map(i => esc(i.name)).join(', ') || '없음'}</div>`)}${card('대전 내역', '(최근 20판)', list(r.games, x => `${when(x.at)} ${esc(x.op)} 상대로 ${x.win === null ? '승부 없음' : x.win ? '🏆 이김' : '짐'} · ${x.got ? x.got + '코인' : '코인 없음'}${WHY[x.why] ? ` (${WHY[x.why]})` : ''}`))}${card('받은 우편', '(최근 20통)', list(r.mails, x => `${when(x.at)} ${esc(gifts(x.coins, x.items) || '편지')} ${esc(x.msg)}`))}${card('몰수', '(최근 20번)', list(r.takes, x => `${when(x.at)} ${esc(gifts(x.coins, x.items))} ${esc(x.msg)}`))}<div class="mrow"><button class="btn" id="back">돌아가기</button></div>`, true); $('back').onclick = () => panel(u.id);
}
g.Menus = Menus;
})(window);
