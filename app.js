/* 서일고 자습알리미 · 학부모 앱 (PWA) v1.7.0
 * 이 휴대폰에 저장하는 것: 자녀별 {기기ID, 기기키, 학년-반-번호, 부를 이름}. 이름·전화번호는 다루지 않음.
 */
(function () {
  'use strict';
  var VERSION = '1.7.2';
  var C = self.JASEUP_CONFIG || {};
  var STORE_KEY = 'jaseup_parent_v1';
  var $ = function (id) { return document.getElementById(id); };

  /* ───── 저장 ───── */
  function loadStore() { try { var s = JSON.parse(localStorage.getItem(STORE_KEY)); if (s && Array.isArray(s.children)) return s; } catch (e) {} return { children: [] }; }
  var store = loadStore();
  function saveStore() { try { localStorage.setItem(STORE_KEY, JSON.stringify(store)); } catch (e) {} }

  /* ───── 기기·브라우저 판별 ───── */
  var ua = navigator.userAgent || '';
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var isAndroid = /Android/i.test(ua);
  var standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var isKakao = /KAKAOTALK/i.test(ua);
  var inApp = isKakao || /NAVER\(inapp|Instagram|FBAN|FBAV|FB_IAB|Line\/|DaumApps|BAND\/|everytimeApp|; wv\)/i.test(ua);
  var iosVer = (function () { var m = /OS (\d+)_(\d+)/.exec(ua); return m ? [Number(m[1]), Number(m[2])] : null; })();
  var iosOld = isIOS && iosVer && (iosVer[0] < 16 || (iosVer[0] === 16 && iosVer[1] < 4));
  var devType = isIOS ? 'iOS' : isAndroid ? 'Android' : 'PC';

  /* ───── 화면 ───── */
  function show(id) { document.querySelectorAll('.screen').forEach(function (s) { s.hidden = s.id !== id; }); window.scrollTo(0, 0); }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  var toastT = null;
  function toast(msg, bad) { var t = $('toast'); t.textContent = msg; t.className = 'toast show' + (bad ? ' bad' : ''); clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast'; }, 3500); }
  function fmtMin(m) { m = Number(m) || 0; var h = Math.floor(m / 60), r = m % 60; return h ? h + '시간 ' + (r ? r + '분' : '') : r + '분'; }
  function dayLabel(d) { var x = new Date(d + 'T00:00:00+09:00'); return (x.getMonth() + 1) + '/' + x.getDate() + ' (' + '일월화수목금토'.charAt(x.getDay()) + ')'; }
  // 앱을 보고 있을 때 온 알림: 화면 위에 배너
  var bannerT = null;
  function banner(title, body) {
    var b = $('inBanner'); b.querySelector('b').textContent = title; b.querySelector('span').textContent = body;
    b.classList.add('show'); clearTimeout(bannerT); bannerT = setTimeout(function () { b.classList.remove('show'); }, 6000);
    if (navigator.vibrate) try { navigator.vibrate([200, 100, 200]); } catch (e) {}
  }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };

  /* ───── 학교 서버(Apps Script) 호출 ───── */
  // text/plain 으로 보내면 브라우저가 사전 요청(CORS preflight)을 하지 않아 Apps Script와 바로 통신됨
  function api(body) {
    return fetch(C.apiUrl, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow', cache: 'no-store' })
      .catch(function () { throw new Error('인터넷 연결을 확인해 주세요.'); })
      .then(function (res) { return res.json().catch(function () { throw new Error('학교 서버 응답을 읽지 못했습니다. 잠시 후 다시 시도해 주세요.'); }); })
      .then(function (j) { if (!j.ok) { var e = new Error(j.error || '오류가 났습니다.'); e.server = true; throw e; } return j; });
  }

  /* ───── 알림(FCM) ───── */
  var swReg = null, messaging = null;
  function initPush() {
    if (!('serviceWorker' in navigator) || !('Notification' in window) || typeof firebase === 'undefined') return Promise.resolve(false);
    return navigator.serviceWorker.register('sw.js').then(function (reg) {
      swReg = reg;
      if (!firebase.apps.length) firebase.initializeApp(C.firebase);
      return Promise.resolve(firebase.messaging.isSupported());
    }).then(function (ok) {
      if (!ok) return false;
      messaging = firebase.messaging();
      // 앱을 보고 있을 때 온 알림: 시스템 알림으로도 띄우고 화면을 새로 고침
      messaging.onMessage(function (p) {
        var n = p.notification || {};
        banner(n.title || C.appName || '자습알리미', n.body || '새 알림');
        if (swReg && Notification.permission === 'granted') swReg.showNotification(n.title || C.appName || '자습알리미', { body: n.body || '', icon: 'icons/icon-192.png', badge: 'icons/badge-72.png', tag: 'jaseup-fg-' + Date.now(), renotify: true, vibrate: [200, 100, 200, 100, 300], data: { url: './' } }).catch(function () {});
        refreshAll(true);
      });
      return true;
    }).catch(function (e) { console.error(e); return false; });
  }
  var pushReady = null;

  // 아이폰은 서비스워커가 막 켜진 직후 토큰 발급이 실패하는 일이 있어 몇 번 다시 시도
  function getFcmToken() {
    return pushReady.then(function (ok) {
      if (!ok) throw new Error('이 브라우저는 알림을 지원하지 않습니다.');
      return navigator.serviceWorker.ready;
    }).then(function () {
      var tries = 0;
      function attempt() {
        return messaging.getToken({ vapidKey: C.vapidKey, serviceWorkerRegistration: swReg }).then(function (t) {
          if (!t) throw new Error('알림 토큰을 받지 못했습니다.');
          return t;
        }).catch(function (e) {
          if (++tries >= 3) { console.error(e); throw new Error('알림 등록에 실패했습니다. 앱을 완전히 닫았다가 다시 열어 주세요.'); }
          return sleep(1500 * tries).then(attempt);
        });
      }
      return attempt();
    });
  }

  /* ───── 시작 ───── */
  function configMissing() {
    var f = C.firebase || {}, miss = [];
    if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(C.apiUrl || '')) miss.push('apiUrl');
    if (!C.vapidKey || C.vapidKey.length < 60) miss.push('vapidKey');
    ['apiKey', 'projectId', 'messagingSenderId', 'appId'].forEach(function (k) { if (!f[k]) miss.push('firebase.' + k); });
    return miss;
  }

  function start() {
    $('appName').textContent = C.appName || '자습알리미';
    document.title = (C.appName || '자습알리미') + ' · 학부모';
    $('foot').textContent = '학부모 앱 v' + VERSION;
    var q = /[?&]code=([A-Za-z0-9-]{8,9})/.exec(location.search);
    if (q) $('code').value = fmtCode(q[1]);

    var miss = configMissing();
    if (miss.length) { $('configMissing').textContent = '비어 있는 값: ' + miss.join(', '); show('s-config'); return; }
    if (inApp) return showInApp();
    if (isIOS && (!standalone || iosOld)) {
      if (iosOld) { $('iosOld').hidden = false; $('iosVer').textContent = iosVer.join('.'); }
      show('s-install'); return;
    }
    pushReady = initPush();
    pushReady.then(function (ok) {
      if (!ok) { show('s-unsupported'); return; }
      if (!store.children.length) { show('s-add'); $('cancelAdd').hidden = true; return; }
      renderHome(); refreshAll();
    });
  }

  function showInApp() {
    var url = location.href;
    if (isKakao) {
      $('inappText').textContent = '카카오톡 안에서 열린 화면에서는 알림을 받을 수 없습니다.';
      $('openExternal').onclick = function () { location.href = 'kakaotalk://web/openExternal?url=' + encodeURIComponent(url); };
    } else if (isAndroid) {
      $('openExternal').onclick = function () { location.href = 'intent://' + url.replace(/^https?:\/\//, '') + '#Intent;scheme=https;package=com.android.chrome;end'; };
    } else {
      $('openExternal').hidden = true;
    }
    $('inappHint').textContent = isIOS ? '버튼이 안 되면 오른쪽 아래(또는 위) ··· 메뉴에서 “Safari로 열기”를 누르세요.' : '버튼이 안 되면 주소를 복사해 Chrome에 붙여 넣으세요.';
    $('copyUrl').onclick = function () { copy(url); };
    show('s-inapp');
  }
  function copy(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(function () { toast('주소를 복사했습니다'); })
      .catch(function () { prompt('아래 주소를 길게 눌러 복사하세요', text); });
  }

  /* ───── 등록 ───── */
  function fmtCode(v) { v = String(v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); return v.length > 4 ? v.slice(0, 4) + '-' + v.slice(4) : v; }
  $('code').addEventListener('input', function () { var c = this.selectionStart === this.value.length; this.value = fmtCode(this.value); if (c) this.setSelectionRange(this.value.length, this.value.length); });
  $('goAdd').addEventListener('click', function () { $('addErr').textContent = ''; $('cancelAdd').hidden = !store.children.length; show('s-add'); $('code').focus(); });
  $('cancelAdd').addEventListener('click', function () { renderHome(); });

  $('addForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = $('code').value.replace(/-/g, ''), nick = $('nick').value.trim().slice(0, 12), btn = $('addBtn'), err = $('addErr');
    err.textContent = '';
    if (!/^[A-Z0-9]{8}$/.test(code)) { err.textContent = '등록코드 8자리를 확인해 주세요.'; return; }
    // 아이폰은 '버튼을 누른 바로 그 순간'에 권한을 물어야 하므로 다른 작업보다 먼저 요청
    var permP = Notification.permission === 'granted' ? Promise.resolve('granted') : Notification.requestPermission();
    btn.disabled = true; btn.textContent = '등록 중…';
    Promise.resolve(permP).then(function (perm) {
      if (perm !== 'granted') throw new Error(permHelp());
      return getFcmToken();
    }).then(function (token) {
      store.token = token;
      return api({ a: 'register', code: code, fcm: token, type: devType });
    }).then(function (r) {
      store.children = store.children.filter(function (c) { return c.device !== r.device; });
      store.children.push({ device: r.device, key: r.key, label: r.label, nick: nick });
      saveStore();
      $('code').value = ''; $('nick').value = '';
      toast(r.message);
      renderHome(); refreshAll(true);
    }).catch(function (e2) {
      err.textContent = e2.message;
    }).then(function () { btn.disabled = false; btn.textContent = '알림 허용하고 등록'; });
  });

  function permHelp() {
    if (isIOS) return '알림이 허용되지 않았습니다. 아이폰 설정 › 알림 › 자습알리미 에서 ‘알림 허용’을 켠 뒤 다시 눌러 주세요.';
    if (isAndroid) return '알림이 차단되어 있습니다. 주소창 왼쪽 아이콘(또는 앱 정보) › 권한 › 알림을 ‘허용’으로 바꾼 뒤 다시 눌러 주세요.';
    return '브라우저에서 이 사이트의 알림을 허용한 뒤 다시 눌러 주세요.';
  }

  /* ───── 홈 (자녀 현황) ───── */
  var status = {};   // device → 서버 응답 또는 {error}
  function renderHome() {
    show('s-home');
    var perm = ('Notification' in window) ? Notification.permission : 'denied';
    $('permBad').hidden = perm === 'granted';
    $('bannerTipAndroid').hidden = !isAndroid; $('bannerTipIOS').hidden = !isIOS;
    $('permBad').textContent = perm === 'granted' ? '' : '⚠️ ' + permHelp().replace(' 다시 눌러 주세요.', ' 앱을 다시 열어 주세요.');
    var box = $('kids');
    if (!store.children.length) { box.innerHTML = '<div class="card empty"><div class="big-ic">🔔</div>등록된 자녀가 없습니다.<br>담임 선생님께 받은 등록코드로 등록해 주세요.</div>'; return; }
    box.innerHTML = store.children.map(function (c) {
      var s = status[c.device], name = c.nick || (c.label ? c.label + ' 학생' : '우리 아이');
      var head = '<div class="kid-h"><div><h3>' + esc(name) + '</h3>' + (c.nick && c.label ? '<div class="lab">' + esc(c.label) + '</div>' : '') + '</div>';
      if (!s) return '<div class="card">' + head + '<span class="state st-미입실">확인 중</span></div><div class="muted small" style="margin-top:10px">불러오는 중…</div></div>';
      if (s.error) return '<div class="card">' + head + '</div><div class="note bad dev-bad">' + esc(s.error) + '</div>' + btns(c, s) + '</div>';
      var t = s.today || {};
      var bad = s.state !== 'on' ? '<div class="note bad dev-bad">' + esc({ off: '이 휴대폰의 알림이 꺼져 있습니다.', blocked: '학교에서 이 휴대폰의 알림 연결을 끊었습니다. 새 등록코드로 다시 등록해 주세요.', expired: '알림 연결이 만료되었습니다. 앱을 닫았다가 다시 열어 주세요.' }[s.state] || '알림이 꺼져 있습니다.') + '</div>' : '';
      var off = s.notify && !s.notify.enabled ? '<div class="note">학교에서 아직 알림 발송을 시작하지 않았습니다. 시작되면 입실·퇴실 때 알림이 옵니다.</div>' : '';
      var hist = (s.history || []).map(function (h) {
        var ss = h.sessions.map(function (x) { return esc(x.in) + '–' + esc(x.out || (x.status === '미퇴실' ? '미퇴실' : '')); }).join(', ');
        return '<tr><td>' + esc(dayLabel(h.day)) + '</td><td class="muted">' + ss + '</td><td>' + fmtMin(h.minutes) + '</td></tr>';
      }).join('');
      return '<div class="card">' + head + '<span class="state st-' + esc(t.state) + '">' + esc(t.state === '입실' ? '자습 중' : t.state) + '</span></div>' +
        '<div class="today"><div><b>' + esc(t.inAt || '–') + '</b><span>입실</span></div><div><b>' + esc(t.outAt || '–') + '</b><span>퇴실</span></div><div><b>' + (t.minutes ? fmtMin(t.minutes) : '–') + '</b><span>오늘 자습</span></div></div>' +
        bad + off +
        '<details class="hist"><summary>최근 ' + s.total.range + '일 · ' + s.total.days + '일 출석 · 합계 ' + fmtMin(s.total.minutes) + '</summary>' +
        (hist ? '<table>' + hist + '</table>' : '<div class="muted small">기록이 없습니다</div>') + '</details>' + btns(c, s) + '</div>';
    }).join('');
  }
  function btns(c, s) {
    var on = s && s.state === 'on';
    return '<div class="row-btns">' + (on ? '<button class="btn sm" data-test="' + esc(c.device) + '" type="button">테스트 알림</button>' : '') +
      '<button class="btn sm danger" data-off="' + esc(c.device) + '" type="button">' + (on ? '이 휴대폰 알림 끄기' : '목록에서 지우기') + '</button></div>';
  }
  function child(id) { return store.children.filter(function (c) { return c.device === id; })[0]; }

  $('kids').addEventListener('click', function (e) {
    var t = e.target.closest('[data-test]'), o = e.target.closest('[data-off]');
    if (t) {
      var c = child(t.getAttribute('data-test')); t.disabled = true;
      toast('10초 뒤에 테스트 알림이 옵니다. 지금 홈 화면으로 나가서 배너로 뜨는지 확인하세요.');
      api({ a: 'test', device: c.device, key: c.key, delay: true }).catch(function (er) { toast(er.message, true); }).then(function () { t.disabled = false; });
    }
    if (o) {
      var c2 = child(o.getAttribute('data-off')), s = status[c2.device], name = c2.nick || c2.label || '이 자녀';
      if (!confirm(name + ' 알림을 이 휴대폰에서 끌까요?\n다시 받으려면 새 등록코드가 필요합니다.')) return;
      o.disabled = true;
      var done = function () { store.children = store.children.filter(function (x) { return x.device !== c2.device; }); delete status[c2.device]; saveStore(); renderHome(); };
      if (s && s.state === 'on') api({ a: 'unregister', device: c2.device, key: c2.key }).then(function (r) { toast(r.message); done(); }).catch(function (er) { if (er.server) done(); else { toast(er.message, true); o.disabled = false; } });
      else done();
    }
  });

  // 앱을 열 때마다: 토큰 확인(바뀌었으면 서버에 알림) + 자녀 현황
  var lastRefresh = 0, refreshing = false;
  function refreshAll(force) {
    if (refreshing || (!force && Date.now() - lastRefresh < 20000) || !store.children.length) return;
    refreshing = true; lastRefresh = Date.now();
    var tokenP = ('Notification' in window && Notification.permission === 'granted') ? getFcmToken().catch(function () { return ''; }) : Promise.resolve('');
    tokenP.then(function (token) {
      if (token) { store.token = token; saveStore(); }
      return Promise.all(store.children.map(function (c) {
        return api({ a: 'status', device: c.device, key: c.key, fcm: token || undefined, type: devType })
          .then(function (r) { status[c.device] = r; if (r.label && r.label !== c.label) { c.label = r.label; saveStore(); } })
          .catch(function (e) { status[c.device] = { error: e.message }; });
      }));
    }).then(function () { refreshing = false; if (!$('s-home').hidden) renderHome(); });
  }
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && !$('s-home').hidden) refreshAll(); });

  // 안드로이드: 홈 화면 설치 버튼 (필수는 아님)
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; $('installBtn').hidden = false; });
  $('installBtn').addEventListener('click', function () { if (!installEvt) return; installEvt.prompt(); installEvt.userChoice.then(function () { installEvt = null; $('installBtn').hidden = true; }); });

  start();
})();
