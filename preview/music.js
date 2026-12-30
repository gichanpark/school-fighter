/* 음악. 같은 줄(set)에 있는 곡은 동시에 돌리다가 다음 마디 첫 박에 음량만 바꿈(박자가 안 어긋남).
   loop = 반복 시작과 끝(초), bpm = 빠르기. 곡을 바꾸려면 lib/의 파일과 여기 숫자만 바꾸면 됨 */
window.MUSIC = {
  lobby: { set: 'lobby', file: 'lib/lobby-fight.mp3', loop: [.25, 60.25], volume: .32 },
  fight: { set: 'battle', file: 'lib/round-fight.mp3', loop: [.25, 48.25], bpm: 160, volume: .3 },
  final: { set: 'battle', file: 'lib/round-fight-final.mp3', loop: [.25, 48.25], bpm: 160, volume: .3 }, /* 1대1이 된 마지막 판 */
};
window.Music = (() => {
  const FADE = .25, GAP = .3; /* 다른 줄로 넘어갈 때: 앞 곡을 이만큼 줄이고, 다 줄어든 뒤에 다음 곡이 시작함(안 겹침) */
  let ac = null, out = null, now = null, want = null, on = true, quiet = 0; const bufs = {};
  const load = k => bufs[k] ||= fetch(window.asset(MUSIC[k].file)).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(b => new Promise((ok, no) => ac.decodeAudioData(b, ok, no))).catch(e => { delete bufs[k]; throw e; });
  const names = set => Object.keys(MUSIC).filter(k => MUSIC[k].set === set);
  const master = () => { if (out) out.gain.setTargetAtTime(on ? 1 : 0, ac.currentTime, .05); };
  function swap(k) { if (now.k === k) return; const t = ac.currentTime, bar = 240 / (MUSIC[k].bpm || 240), at = now.t0 + Math.ceil((t + .06 - now.t0) / bar) * bar; for (const n in now.parts) { const g = now.parts[n].gain.gain; g.cancelScheduledValues(t); g.setTargetAtTime(n === k ? MUSIC[n].volume : 0, at - .02, .008); } now.k = k; }
  function stop() { if (!now) return; const t = ac.currentTime; for (const n in now.parts) { const p = now.parts[n], g = p.gain.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + FADE); p.src.stop(t + FADE + .02); } quiet = t + GAP; now = null; }
  async function play(k) {
    want = k; if (!ac) return; const set = MUSIC[k].set; if (now?.set === set) return swap(k); stop();
    try { const list = names(set), got = await Promise.all(list.map(load)); if (!want || MUSIC[want].set !== set || now) return; const t0 = Math.max(ac.currentTime + .05, quiet), parts = {}; list.forEach((n, i) => { const M = MUSIC[n], src = ac.createBufferSource(), gain = ac.createGain(); Object.assign(src, { buffer: got[i], loop: true, loopStart: M.loop[0], loopEnd: M.loop[1] }); gain.gain.value = n === want ? M.volume : 0; src.connect(gain).connect(out); src.start(t0, M.loop[0]); parts[n] = { src, gain }; }); now = { set, k: want, t0, parts }; if (set === 'lobby') names('battle').forEach(n => load(n).catch(() => {})); } catch (e) { console.warn('음악을 못 틂', k, e); }
  }
  /* 브라우저는 첫 터치 전엔 소리를 막아서, 터치할 때마다 깨움 */
  return { play, get now() { return now; }, set on(v) { on = v; master(); }, wake() { if (!ac) { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; ac = new A(); out = ac.createGain(); out.gain.value = on ? 1 : 0; out.connect(ac.destination); if (want) play(want); } if (ac.state !== 'running') ac.resume().catch(() => {}); }, rest(v) { if (ac) (v ? ac.suspend() : ac.resume()).catch(() => {}); } }; /* rest = 창이 가려지면 멈추고 돌아오면 이어서 */
})();
