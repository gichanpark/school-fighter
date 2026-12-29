/* 음악 자리. file에 파일을 적으면 그때부터 나옴. loopStart, loopEnd는 이어 붙는 자리(초)
   fight = 싸우는 중, final = 이긴 판 수가 같은 마지막 판(없으면 fight가 계속 나옴) */
window.MUSIC = {
  lobby: { file: 'lib/lobby-fight.mp3', loopStart: .25, loopEnd: 60.25, volume: .32 },
  fight: { file: null, loopStart: 0, loopEnd: 0, volume: .3 },
  final: { file: null, loopStart: 0, loopEnd: 0, volume: .3 },
};
/* 한 번에 하나만 나오고, 바꾸면 부드럽게 넘어감 */
window.Music = (() => {
  let ac = null, now = null, want = null, on = true; const bufs = {}, load = k => bufs[k] ||= fetch(window.asset(MUSIC[k].file)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(e => { delete bufs[k]; throw e; });
  const fade = () => { if (now) now.gain.gain.setTargetAtTime(on && now.k === want ? MUSIC[now.k].volume : 0, ac.currentTime, .15); };
  async function play(k) { if (k === 'final' && !MUSIC.final.file) k = 'fight'; if (want === k && now?.k === k) return fade(); want = k; if (!ac) return; fade(); if (!MUSIC[k]?.file) return;
    try { const buf = await load(k); if (want !== k || now?.k === k) return fade(); const old = now, M = MUSIC[k], src = ac.createBufferSource(), gain = ac.createGain(); Object.assign(src, { buffer: buf, loop: true, loopStart: M.loopStart, loopEnd: M.loopEnd || buf.duration }); gain.gain.value = 0; src.connect(gain).connect(ac.destination); src.start(); now = { k, src, gain }; if (old) { old.gain.gain.setTargetAtTime(0, ac.currentTime, .12); old.src.stop(ac.currentTime + .8); } fade(); } catch (e) { console.warn('음악을 못 틂', k, e); } }
  /* 브라우저는 첫 터치 전엔 소리를 막아서, 터치할 때마다 깨움 */
  return { play, set on(v) { on = v; if (ac) fade(); }, wake() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); const k = want; want = null; if (k) play(k); } if (ac.state === 'suspended') ac.resume().catch(() => {}); } };
})();
