/* 혼자 연습할 때 상대. 상태를 보고 입력만 만들어 줌. level 0 = 가만히 있음, 1 = 싸움 */
(function (g) {
'use strict';
const { KEY: K, ST } = g.SIM;
g.makeBot = (me, level = 1) => { let seed = 12345, hold = 0, keep = 0; const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;
  return s => { if (!level || s.ph !== 1) return 0; const p = s.p[me], q = s.p[1 - me], d = Math.abs(q.x - p.x), fw = q.x > p.x ? K.R : K.L, bk = fw === K.R ? K.L : K.R;
    if ((p.st === ST.맞음 || p.st === ST.어질) && g.SIM.canGuard(s, me) && rnd() < .06) { keep = 2; return hold = K.G; } if (keep-- > 0) return hold; keep = 5 + rnd() * 9 | 0; hold = 0; const r = rnd();
    if (q.st === ST.공격 && d < 4.5 && r < .28) hold = K.G; else if (p.g >= 100 && d < 4.5 && r < .5) hold = K.X; else if (d > 5.5) hold = r < .75 ? fw : r < .85 ? K.S : r < .93 ? fw | K.U : 0; else if (d > 3) hold = r < .4 ? fw : r < .55 ? K.S : r < .7 ? fw | K.S : r < .8 ? fw | K.A : r < .88 ? bk : 0; else hold = r < .34 ? K.A : r < .46 ? K.S : r < .58 ? fw | K.S : r < .76 ? bk : r < .82 ? bk | K.U : 0;
    if (p.rl && hold & (K.A | K.S)) hold = d < 5 ? r < .5 ? bk : K.G : 0; /* 장전하는 동안은 물러나거나 막음 */
    if (hold & (K.A | K.S | K.G | K.X)) keep = 3; return hold; }; };
})(typeof globalThis !== 'undefined' ? globalThis : window);
