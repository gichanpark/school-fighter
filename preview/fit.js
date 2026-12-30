/* ============================================================
   폰에서 언제나 가로 화면으로. 맨 먼저 불려서 화면이 그려지기 전에 크기를 정함.
   - 폰(손가락으로 누르는 기기, 짧은 쪽 600 미만)만 바꿈. 태블릿과 PC는 예전 그대로
   - 세로로 들었으면 body를 통째로 90도 돌림(html에 turn). 폰을 진짜로 돌리면 turn이 풀려서 두 번 안 돌아감
   - 안드로이드는 버튼을 누를 때 전체 화면 + 진짜 가로 고정. 되면 turn도 저절로 풀림. 아이폰은 이 기능이 없어서 돌려 그리기만
   - 키보드로 글을 쓰는 동안만 똑바로(세로) 보임. 키보드는 못 돌리기 때문
   - @media 대신 쓰는 이름: tall(세로로 긺) w760 w700 w520(이 폭까지) h480(이 높이까지). 돌린 뒤의 크기로 정함
   오래된 브라우저에서도 이 파일은 읽혀야 해서 옛 문법으로만 씀
   ============================================================ */
(function () {
  var d = document.documentElement, st = d.style, vv = window.visualViewport, typing = false, up = false, baseW = 0, baseH = 0, kbSeen = false, was = '';
  var F = window.Fit = { turn: false, phone: false, w: 0, h: 0, top: 0 };
  function isPhone() { if (window.FORCE_PHONE !== undefined) return window.FORCE_PHONE; var touch = navigator.maxTouchPoints > 0 || 'ontouchstart' in window; return touch && !!window.matchMedia && matchMedia('(any-pointer:coarse)').matches && Math.min(screen.width, screen.height) < 600; }
  function text(e) { return !!e && !e.readOnly && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(checkbox|radio|button|submit)$/.test(e.type))); }
  function fit() {
    var iw = window.innerWidth, ih = window.innerHeight, p = F.phone = isPhone(), w = iw, h = ih, top = 0;
    /* 글 쓰는 중엔 키보드 때문에 높이가 줄어서 가로로 착각할 수 있음. 폭이 바뀔 때만 다시 정함 */
    if (!typing || Math.abs(iw - baseW) > 40) { up = ih > iw; if (typing) { baseH = 0; kbSeen = false; } baseW = iw; }
    F.turn = p && up && !typing;
    if (F.turn) { w = ih; h = iw; } else if (p && typing && vv && vv.scale < 1.05) { w = vv.width; h = vv.height; top = vv.offsetTop; }
    if (p && typing && vv && baseH) { if (vv.height < baseH - 120) kbSeen = true; else if (kbSeen && vv.height > baseH - 60) { kbSeen = false; F.done(); } } /* 키보드만 내렸을 때도 가로로 돌아감 */
    F.w = w; F.h = h; F.top = top;
    var c = { phone: p, turn: F.turn, typing: p && typing, tall: h >= w, w760: w <= 760, w700: w <= 700, w520: w <= 520, h480: h <= 480 };
    for (var k in c) d.classList[c[k] ? 'add' : 'remove'](k);
    if (p) { st.setProperty('--w', w + 'px'); st.setProperty('--h', h + 'px'); st.setProperty('--vw', w / 100 + 'px'); st.setProperty('--vh', h / 100 + 'px'); st.setProperty('--top', top + 'px'); st.setProperty('--iw', iw + 'px'); }
    else ['--w', '--h', '--vw', '--vh', '--top', '--iw'].forEach(function (n) { st.removeProperty(n); });
    var now = [F.turn, w, h].join(); if (now !== was) { was = now; if (F.changed) F.changed(); }
  }
  /* 손가락 자리 -> 돌린 화면 안의 자리 */
  F.at = function (e) { return F.turn ? [e.clientY, window.innerWidth - e.clientX] : [e.clientX, e.clientY - F.top]; };
  F.done = function () { if (F.phone && text(document.activeElement)) document.activeElement.blur(); };
  function show() { var e = document.activeElement; if (typing && text(e) && e.scrollIntoView) e.scrollIntoView({ block: 'center' }); }
  document.addEventListener('focusin', function (e) { if (!F.phone || !text(e.target)) return; if (!typing) { kbSeen = false; baseH = vv ? vv.height : 0; } typing = true; setTimeout(function () { if (!text(document.activeElement)) return; fit(); show(); }, 50); setTimeout(show, 500); });
  document.addEventListener('focusout', function () { if (typing) setTimeout(function () { if (text(document.activeElement)) return; typing = false; window.scrollTo(0, 0); fit(); }, 300); }); /* 바로 돌리면 누르려던 버튼이 도망감 */
  /* 안드로이드: 전체 화면으로 바꾸고 진짜 가로로 잠금. 글 쓰는 화면에서는 안 함(전체 화면에선 키보드가 글칸을 가릴 수 있음) */
  function full() { return document.fullscreenElement || document.webkitFullscreenElement; }
  F.leave = function () { if (F.phone && full()) try { var r = document.exitFullscreen(); if (r && r.catch) r.catch(function () {}); } catch (e) {} };
  function enter() { var o = screen.orientation; if (!F.phone || full() || !d.requestFullscreen || !o || !o.lock) return; try { d.requestFullscreen({ navigationUI: 'hide' }).then(function () { return o.lock('landscape'); }).catch(function () {}); } catch (e) {} }
  document.addEventListener('click', function (e) { var t = e.target.closest && e.target.closest('button'); if (t && !typing && !t.closest('#auth,#sure,.wide')) enter(); });
  ['resize', 'orientationchange', 'pageshow'].forEach(function (n) { window.addEventListener(n, function () { fit(); setTimeout(fit, 350); }); });
  document.addEventListener('fullscreenchange', function () { setTimeout(fit, 100); });
  if (vv) { vv.addEventListener('resize', function () { if (typing) { fit(); show(); } }); vv.addEventListener('scroll', function () { if (typing) fit(); }); }
  fit();

  /* ---------- 안 되는 기기: 까닭과 할 일을 알려 줌 ---------- */
  var old = false; try { new Function('class A{#x=1;static{}};var o={};o.a||=1;return o?.a??2'); } catch (e) { old = e instanceof SyntaxError; }
  var app = /KAKAOTALK|Instagram|FBAN|FBAV|NAVER\(inapp|Line\//i.test(navigator.userAgent), first = '';
  window.addEventListener('error', function (e) { if (!first && e.message) first = String(e.message).slice(0, 120); });
  F.sorry = function (why, detail) {
    var s = document.getElementById('sorry'), l = document.getElementById('load'), todo = []; if (!s) return; if (l) l.hidden = true;
    if (app) todo.push('다른 앱 안에서 열려 있어. 메뉴에서 "다른 브라우저로 열기"를 누르거나, 주소를 복사해서 크롬이나 사파리에 붙여 넣어 줘.');
    todo.push(old ? '크롬이나 사파리를 최신으로 업데이트해 줘. 아이폰은 iOS 16.4부터 돼.' : '새로고침해 보고, 그래도 안 되면 크롬이나 사파리로 열어 줘.');
    if (!old) todo.push('다른 탭이랑 앱을 닫고, 절전 모드를 꺼 봐.');
    todo.push('그래도 안 되면 이 화면을 찍어서 보여 줘.');
    s.querySelector('h2').textContent = why; var ol = s.querySelector('ol'); ol.textContent = ''; todo.forEach(function (t) { var li = document.createElement('li'); li.textContent = t; ol.appendChild(li); });
    s.querySelector('small').textContent = (detail || first || '') + ' · ' + navigator.userAgent; s.hidden = false;
  };
  window.addEventListener('load', function () { if (!window.__game) F.sorry(old ? '이 브라우저는 너무 오래돼서 게임이 안 돌아가' : '게임을 못 불러왔어'); });
})();
