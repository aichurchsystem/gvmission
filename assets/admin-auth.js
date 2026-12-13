/* ==========================================================================
   관리자 로그인 — Firebase 인증(이메일·비밀번호)

   · 2026-12-14 보안 정리: 예전에는 화면 코드에 비밀번호 해시를 넣고 비교했고,
     저장은 '익명 로그인' 토큰으로 해서 누구나 익명 가입만 하면 히어로 설정을
     덮어쓸 수 있었습니다. 이제는 관리자 Firebase 계정으로 실제 로그인해 받은
     idToken 으로만 저장합니다. (Firestore 규칙이 그 계정의 UID 만 허용)
   · 비밀번호는 코드에 없습니다. 로그인은 Firebase 인증 서버가 확인합니다.
   · 로그인 상태는 이 브라우저(localStorage)에만 남고, 토큰이 만료되면
     refreshToken 으로 조용히 갱신합니다. '나가기'를 누르면 지웁니다.
   ========================================================================== */
(function () {
  'use strict';

  var API_KEY = 'AIzaSyCajDdfxobtdGQUJDuqMWBQhnorlJe1D_U';
  var SIGNIN = 'https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=' + API_KEY;
  var REFRESH = 'https://securetoken.googleapis.com/v1/token?key=' + API_KEY;
  var LS = 'gvm_admin_auth_v2';

  function read() {
    try { return JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { return null; }
  }
  function write(s) {
    try { localStorage.setItem(LS, JSON.stringify(s)); } catch (e) {}
  }
  function clear() {
    try { localStorage.removeItem(LS); } catch (e) {}
  }

  function jfetch(url, opt) {
    return fetch(url, opt).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) {
          var code = (j && j.error && j.error.message) || ('HTTP ' + r.status);
          var e = new Error(code);
          e.code = code; e.status = r.status; e.body = j;
          throw e;
        }
        return j;
      });
    });
  }

  /* 서버 오류 코드를 화면에 보일 우리말로 */
  var TEXT = {
    'INVALID_LOGIN_CREDENTIALS': '이메일 또는 비밀번호가 맞지 않습니다.',
    'EMAIL_NOT_FOUND': '이메일 또는 비밀번호가 맞지 않습니다.',
    'INVALID_PASSWORD': '이메일 또는 비밀번호가 맞지 않습니다.',
    'INVALID_EMAIL': '이메일 주소 형식을 확인해 주세요.',
    'MISSING_PASSWORD': '비밀번호를 입력해 주세요.',
    'USER_DISABLED': '이 계정은 사용 중지되어 있습니다.',
    'TOO_MANY_ATTEMPTS_TRY_LATER': '시도가 너무 많습니다. 잠시 뒤에 다시 해 주세요.',
    'PASSWORD_LOGIN_DISABLED': '이 프로젝트에서 이메일·비밀번호 로그인이 꺼져 있습니다.',
    'OPERATION_NOT_ALLOWED': '이 프로젝트에서 이메일·비밀번호 로그인이 꺼져 있습니다.',
    'TOKEN_EXPIRED': '로그인이 만료되었습니다. 다시 로그인해 주세요.',
    'USER_NOT_FOUND': '로그인이 만료되었습니다. 다시 로그인해 주세요.',
    'INVALID_REFRESH_TOKEN': '로그인이 만료되었습니다. 다시 로그인해 주세요.'
  };
  function message(e) {
    if (!e) return '알 수 없는 오류가 발생했습니다.';
    if (e.code && TEXT[e.code]) return TEXT[e.code];
    if (e.name === 'TypeError') return '인터넷 연결을 확인해 주세요.';
    return e.message || '알 수 없는 오류가 발생했습니다.';
  }

  function signedIn() {
    var s = read();
    return !!(s && s.refreshToken);
  }
  function user() {
    var s = read();
    return (s && s.uid) ? { uid: s.uid, email: s.email || '' } : null;
  }

  function renew(s) {
    return jfetch(REFRESH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(s.refreshToken)
    }).then(function (j) {
      var next = {
        idToken: j.id_token,
        refreshToken: j.refresh_token || s.refreshToken,
        exp: Date.now() + (Number(j.expires_in) || 3600) * 1000,
        uid: j.user_id || s.uid,
        email: s.email || ''
      };
      write(next);
      return next.idToken;
    }).catch(function (e) {
      clear();                       // 갱신도 안 되면 로그인부터 다시
      var n = new Error(message(e)); n.code = e.code || 'not-signed-in';
      throw n;
    });
  }

  /* 저장에 쓸 토큰 — 로그인하지 않았으면 거부한다(익명 가입으로 대체하지 않음) */
  function token() {
    var s = read();
    if (!s || !s.refreshToken) {
      var n = new Error('관리자로 로그인해야 저장할 수 있습니다.'); n.code = 'not-signed-in';
      return Promise.reject(n);
    }
    if (s.idToken && s.exp > Date.now() + 120000) return Promise.resolve(s.idToken);
    return renew(s);
  }

  function signIn(email, pw) {
    return jfetch(SIGNIN, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: String(email || '').trim(), password: String(pw || ''), returnSecureToken: true })
    }).then(function (j) {
      var s = {
        idToken: j.idToken,
        refreshToken: j.refreshToken,
        exp: Date.now() + (Number(j.expiresIn) || 3600) * 1000,
        uid: j.localId,
        email: j.email || String(email || '').trim()
      };
      write(s);
      return { uid: s.uid, email: s.email };
    }).catch(function (e) {
      var n = new Error(message(e)); n.code = e.code || ''; n.status = e.status || 0;
      throw n;
    });
  }

  function signOut() { clear(); }

  window.GVAdminAuth = {
    signIn: signIn,
    signOut: signOut,
    token: token,
    signedIn: signedIn,
    user: user,
    message: message
  };
})();
