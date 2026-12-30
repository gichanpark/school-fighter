/* ============================================================
   계정과 캐릭터 저장(Supabase). 규칙은 데이터베이스에서 막음(supabase/ 폴더의 sql). 여기는 부르기만 함.
   아래 키는 공개용(publishable)이라 게임에 들어가도 됨. 비밀 키는 어디에도 넣지 말 것
   ============================================================ */
(function (g) {
'use strict';
const URL = 'https://ubnfeuwzudjjcpzpicwg.supabase.co', KEY = 'sb_publishable_4Q1YrrbbiPTvsNW7tNlGfA_coCgFIyw';
/* 서버가 대답을 안 하면 12초 뒤에 놓음(안 그러면 로딩이 끝없이 돎) */
const quick = (u, o = {}) => { const c = new AbortController(), t = setTimeout(() => c.abort(), 12000); if (o.signal) o.signal.aborted ? c.abort() : o.signal.addEventListener('abort', () => c.abort()); return fetch(u, { ...o, signal: c.signal }).finally(() => clearTimeout(t)); };
const SAY = { username: '아이디는 영어 소문자, 숫자, _로 3~16글자야', password: '비밀번호는 6글자부터야', taken: '이미 있는 아이디야', busy: '지금 여기서 가입이 너무 많아. 조금 있다 다시 해 줘', login: '아이디나 비밀번호가 틀렸어', net: '서버에 연결을 못 했어. 인터넷을 봐 줘', server: '서버에서 문제가 났어. 다시 해 줘', locked: '캐릭터는 한 번 정하면 못 바꿔', has: '이 계정엔 이미 캐릭터가 있어', name: '이름은 한글, 영어, 숫자로 1~6글자야', no_coins: '코인이 모자라', already: '이미 가진 거야', not_owned: '안 가진 거야', banned: '정지된 계정이야', op_banned: '상대가 정지된 계정이야', not_admin: '관리자만 할 수 있어', not_owner: '주인 관리자만 할 수 있어', no_user: '없는 회원이야', bad_item: '없는 장비야', bad_amount: '코인은 0부터 100000까지야', bad_input: '적은 걸 다시 봐 줘', empty: '코인, 장비, 메시지 중에 하나는 넣어 줘', protected: '관리자는 정지하거나 지울 수 없어', last_item: '무기 하나, 옷 하나는 남겨야 해', no_mail: '없거나 기간이 끝난 우편이야', got_already: '이미 받은 우편이야', no_character: '캐릭터부터 만들어 줘' };
const KEYS = /^(no_coins|already|not_owned|banned|op_banned|not_admin|not_owner|no_user|bad_item|bad_amount|bad_input|empty|protected|last_item|no_mail|got_already|no_character)$/;
const bad = (k, detail) => Object.assign(new Error(SAY[k] || SAY.server), { code: k, detail });
/* 고칠 수 없는 모습(look, 그중 옷 색만 바꿀 수 있음)과 바꿀 수 있는 옷(wear)은 칸이 따로임 */
const split = l => { const { wear, ...look } = l; return { look, wear }; }, join = r => r && { name: r.name, look: { ...r.look, wear: r.wear }, weapon: r.weapon };
function fail(e) { const m = String(e?.message || ''); if (e?.name === 'AuthRetryableFetchError' || e?.name === 'AbortError' || /fetch|network|load failed|abort/i.test(m)) return bad('net', m); const k = m.match(KEYS)?.[1]; if (k) return bad(k, m); if (/look_locked/.test(m) || e?.code === '42501') return bad('locked', m); if (e?.code === '23505') return bad('has', m); if (e?.code === '23514') return bad('name', m); return bad('server', m); }

class Account {
  constructor() { this.sb = g.supabase.createClient(URL, KEY, { auth: { storageKey: 'yi-fighter-auth', persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }, global: { fetch: quick } }); this.busy = Promise.resolve(); }
  /* 전에 로그인했으면 그대로 이어서 */
  async resume() { const { data } = await this.sb.auth.getSession(); return this.#in(data?.session?.user); }
  #in(u) { this.uid = u?.id || null; this.username = u?.app_metadata?.username || ''; return !!u; }
  /* 가입 함수가 살아 있는지만 봄(빈 가입이라 계정은 안 생김) */
  static async check() { const r = await quick(URL + '/functions/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: '{}' }); return (await r.json()).error; }
  async signup(username, password) {
    username = username.trim().toLowerCase(); if (!/^[a-z0-9_]{3,16}$/.test(username)) throw bad('username'); if (password.length < 6) throw bad('password');
    let r; try { r = await quick(URL + '/functions/v1/signup', { method: 'POST', headers: { apikey: KEY, 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) }); } catch (e) { throw bad('net', e.message); }
    if (!r.ok) { const j = await r.json().catch(() => ({})); throw bad(j.error || 'server', r.status); } return this.login(username, password);
  }
  async login(username, password) { const { data, error } = await this.sb.auth.signInWithPassword({ email: username.trim().toLowerCase() + '@school-fighter.invalid', password }); if (error) throw /invalid_credentials|Invalid login/i.test((error.code || '') + error.message) || error.status === 400 ? bad('login', error.message) : fail(error); this.#in(data.user); }
  async logout() { await this.sb.auth.signOut({ scope: 'local' }).catch(() => {}); this.#in(null); }
  /* 내 캐릭터와 코인, 가진 것, 값. 캐릭터가 아직 없으면 null */
  async character() { const [c, w, o, k] = await Promise.all([this.sb.from('characters').select('name,look,wear,weapon').maybeSingle(), this.sb.from('wallets').select('coins').maybeSingle(), this.sb.from('owned').select('kind,name'), this.sb.from('catalog').select('kind,name,price').not('price', 'is', null)]); for (const r of [c, w, o, k]) if (r.error) throw fail(r.error); if (!c.data) return null; const own = { weapon: [], wear: [] }, price = { weapon: {}, wear: {} }; for (const x of o.data) own[x.kind]?.push(x.name); for (const x of k.data) if (price[x.kind]) price[x.kind][x.name] = x.price; return { ...join(c.data), coins: w.data?.coins || 0, own, price }; }
  async create(name, look, weapon) { const s = split(look), { data, error } = await this.sb.from('characters').insert({ name, look: s.look, wear: s.wear, weapon }).select('name,look,wear,weapon').single(); if (error) throw fail(error); return this.character(); }
  /* 가진 무기(weapon)나 옷(wear)으로 바꾸기. 빨리 여러 번 바꿔도 차례대로 저장 */
  equip(kind, name) { return this.busy = this.busy.catch(() => {}).then(async () => { const { data, error } = await this.sb.from('characters').update({ [kind]: name }).eq('user_id', this.uid).select('weapon'); if (error) throw fail(error); if (!data?.length) throw bad('server', 'no row'); }); }
  /* 옷 색만 바꾸기. 다른 꾸미기까지 바꿔 보내면 서버가 막음 */
  paint(look) { return this.busy = this.busy.catch(() => {}).then(async () => { const { data, error } = await this.sb.from('characters').update({ look: split(look).look }).eq('user_id', this.uid).select('weapon'); if (error) throw fail(error); if (!data?.length) throw bad('server', 'no row'); }); }
  /* 사기. 값과 잔액은 서버가 확인하고, 남은 코인을 돌려줌 */
  async buy(kind, name) { const { data, error } = await this.sb.rpc('buy', { p_kind: kind, p_name: name }); if (error) throw fail(error); return data; }
  /* 싸움 열기(방장)와 결과 보내기(둘 다). 둘이 보낸 결과가 같을 때만 서버가 코인을 줌 */
  async open(op) { const { data, error } = await this.sb.rpc('open_match', { p_op: op }); if (error) throw fail(error); return data; }
  async report(id, winner) { const { data, error } = await this.sb.rpc('report_match', { p_id: id, p_winner: winner }); if (error) throw fail(error); return data; }
  /* 혼자 연습: 시작할 때 열고, 이겼을 때만 알림. 금액은 서버가 정함 */
  soloOpen() { return this.rpc('solo_open'); }
  soloWin(id) { return this.rpc('solo_win', { p_id: id }); }
  /* 우편함, 관리자 메뉴가 부르는 서버 함수. 누가 부를 수 있는지는 서버가 정함 */
  async rpc(name, args) { const { data, error } = await this.sb.rpc(name, args); if (error) throw fail(error); return data; }
  /* 방이 어디서 막혔는지를 서버 요청 기록에 한 줄 남김(번호와 걸린 시간만. 없는 이름을 찾는 요청이라 저장되는 건 없음) */
  trace(t) { this.sb.from('catalog').select('kind').eq('name', 'diag ' + String(t).slice(0, 400)).limit(1).then(() => {}, () => {}); }
  /* 서울 길(supabase/functions/lane) 주소와 로그인 표. 로그인 표는 주소에 안 넣고 붙은 뒤에 보냄 */
  async lane() { const { data } = await this.sb.auth.getSession(), t = data?.session?.access_token; return t ? { url: Account.LANE, t } : null; }
  /* 상점에 있는 장비 목록 */
  async items() { const { data, error } = await this.sb.from('catalog').select('kind,name').not('price', 'is', null).order('kind').order('name'); if (error) throw fail(error); return data; }
  /* 싸울 상대의 캐릭터. 상대 기기 말이 아니라 저장된 모습을 믿음 */
  async fighter(uid) { const { data, error } = await this.sb.rpc('get_fighter', { p_user: uid }); if (error) throw fail(error); return join(data?.[0]); }
}
Account.LANE = URL.replace('https', 'wss') + '/functions/v1/lane?forceFunctionRegion=ap-northeast-2';
g.Account = Account;
})(window);
