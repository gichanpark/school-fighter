/* 세트 효과를 화면에 보여 주는 부분: 도트 그림, 이름, 설명. 짝과 숫자는 balance.js의 SETS */
(function (g) {
'use strict';
const { SETS, setOf, wearFor } = g.BAL;
const INK = { k: '#1c1b33', w: '#ffffff', y: '#ffc931', r: '#e03a24', b: '#6db7ff', g: '#3f9a5c', n: '#a8733c', s: '#b9c2d0' };
/* 12 x 12 도트. 색을 못 가려도 모양으로 알게 그림 */
const ART = {
  교복: ['............', '............', '.kkkk..kkkk.', 'kwwwwkkwwwwk', 'kwsswkkwsswk', 'kwwwwkkwwwwk', 'kwsswkkwsswk', 'kwwwwkkwwwwk', 'kwsswkkwsswk', 'kwwwwkkwwwwk', '.kkkkkkkkkk.', '.....kk.....'], /* 펼친 책 */
  체육복: ['....kkkk....', '..kkyykykk..', '.kyyyykyyyk.', '.kkyyykyykk.', 'kyykyykykyyk', 'kyyykykykyyk', 'kkkkkkkkkkkk', 'kyyykykykyyk', '.kykyykyykk.', '.kkyyykyyyk.', '..kkyykykk..', '....kkkk....'], /* 공 */
  롱패딩: ['.....ww.....', '...w.ww.w...', '.w..wwww..w.', '..w..ww..w..', '.w.w.ww.w.w.', 'wwwwwwwwwwww', 'wwwwwwwwwwww', '.w.w.ww.w.w.', '..w..ww..w..', '.w..wwww..w.', '...w.ww.w...', '.....ww.....'], /* 눈송이 */
  후드티: ['.....kk.....', '....kyyk....', '...kyyyyk...', '..kywyyyyk..', '..kywyyyyk..', '..kywyyyyk..', '..kyyyyyyk..', '.kyyyyyyyyk.', 'kyyyyyyyyyyk', 'kkkkkkkkkkkk', '....krrk....', '.....kk.....'], /* 종 */
  '급식 앞치마': ['...w..w..w..', '..w..w..w...', '...w..w..w..', '............', '..wwwwwwww..', '.wwwwwwwwww.', 'kkkkkkkkkkkk', 'krrrrrrrrrrk', 'krrrrrrrrrrk', '.krrrrrrrrk.', '..kkkkkkkk..', '...kkkkkk...'], /* 김 나는 밥그릇 */
  '과학 실험복': ['...kkkkkk...', '....kwwk....', '....kwwk....', '....kwwk....', '...kwwwwk...', '...kwwwwk...', '..kbbbbbbk..', '..kbbwbbbk..', '.kbbbbbwbbk.', '.kbwbbbbbbk.', 'kbbbbbwbbbbk', 'kkkkkkkkkkkk'], /* 플라스크 */
  유도복: ['............', '............', 'kkkkkkkkkkkk', 'kwwwkkkkwwwk', 'kwwwkwwkwwwk', 'kkkkkwwkkkkk', '....kkkk....', '...kwkkwk...', '..kwwkkwwk..', '..kwk..kwk..', '.kwwk..kwwk.', '.kkk....kkk.'], /* 묶은 띠 */
};
/* 우유 네 가지(12 x 14). 윤곽이 다 다름: 지붕갑, 빨대 꽂은 네모갑, 둥근 병, 숟가락 꽂은 컵 */
Object.assign(INK, { c: '#7a4526', d: '#c98a52', p: '#f59db4', e: '#fff0cf' });
const MILK = [
  ['............', '..kkkkkkkk..', '..kbbbbbbk..', '..kwwwwwwk..', '.kwwwwwwwwk.', 'kwwwwwwwwwwk', 'kkkkkkkkkkkk', 'kkkkwwwwwwwk', 'kkkwwwwwkkkk', 'kwwwwwwkkkkk', 'kwwkkwwwwkkk', 'kbbbbbbbbbbk', 'kbbbbbbbbbbk', 'kkkkkkkkkkkk'],
  ['......krrrk.', '......krkkk.', '......kwk...', '..kkkkkwkkk.', '..kddddddddk', '..kcccccccck', '..kcddcddcck', '..kcddcddcck', '..kcccccccck', '..kcddcddcck', '..kcddcddcck', '..kcccccccck', '..kddddddddk', '..kkkkkkkkkk'],
  ['...kkkkkk...', '...kwswsk...', '...kwswsk...', '...kkkkkk...', '....kppk....', '...kppppk...', '..kppppppk..', '.kppggggppk.', '.kpprrrrppk.', '.kpprwrrppk.', '.kpppwrpppk.', '.kppppppppk.', '..kppppppk..', '...kkkkkk...'],
  ['.........kkk', '.........knk', '........knk.', '...kkkkkknk.', '..kwwwwwwwk.', '.kwwwwwwwwwk', 'kkkkkkkkkkkk', '.keeeeeeeek.', '.kbeebbeebk.', '.kebbeebbek.', '..keeeeeek..', '..keeeeeek..', '..keeeeeek..', '...kkkkkk...']];
const milk = i => src['m' + i] ||= 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 14 16" shape-rendering="crispEdges">${[1, 0].map(o => MILK[i].map((r, y) => [...r].map((c, x) => c === '.' ? '' : o ? `<path fill="#fff" d="M${x - 1} ${y - 1}h3v3h-3z"/>` : `<path fill="${INK[c]}" d="M${x} ${y}h1v1h-1z"/>`).join('')).join('')).join('')}</svg>`);
const src = {};
function icon(wear) { if (!ART[wear]) return ''; return src[wear] ||= 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 14 14" shape-rendering="crispEdges"><path fill="#2747a8" d="M-1-1h14v14H-1z"/>${ART[wear].map((r, y) => [...r].map((c, x) => c === '.' ? '' : `<path fill="${INK[c]}" d="M${x} ${y}h1v1h-1z"/>`).join('')).join('')}</svg>`); }
const img = wear => { const i = new Image(); i.alt = ''; i.className = 'zi'; i.src = icon(wear); return i; };
/* 싸우는 중 이름 옆에 적는 지금 상태 */
function now(p, wear, weapon) { const z = setOf(weapon, wear); if (!z) return null; const max = g.BAL.WEAR[wear].hp; return { name: z.name, on: z.warm ? p.zn >= z.warm : z.low ? p.hp <= max * z.at : z.add ? p.zt > 0 : z.heal ? p.zn < z.most : z.first !== undefined ? !p.zn : true, more: z.warm && p.zn < z.warm ? ` ${p.zn}/${z.warm}` : z.heal ? ` ${Math.round((z.most - p.zn) / z.heal)}번` : '' }; }
g.SetUI = { milk, icon, img, now, of: setOf, wearFor, all: SETS };
})(typeof globalThis !== 'undefined' ? globalThis : window);
