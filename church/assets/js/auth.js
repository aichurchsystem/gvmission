/* 글로벌비전교회 홈페이지 — 회원·관리자 인증 공통 모듈 (Firebase Auth + Firestore)
 *
 * 직분 판정은 이 파일 한 곳에서만 합니다. 아래 ROLES·ADMIN_ROLES를 바꾸면
 * 화면(관리자 영역 표시·글쓰기 버튼)과 안내 문구가 함께 바뀝니다.
 * (Firestore 규칙의 관리자 목록도 firestore.rules의 isAdmin()과 함께 바꿔야 합니다.)
 *
 * ※ 권한의 실제 경계는 Firestore 보안 규칙입니다. 이 파일의 isAdminRole은 화면에서
 *    버튼을 보이거나 숨기는 용도이고, 규칙을 어긴 요청은 서버에서 거부됩니다.
 */
(function () {
  'use strict';

  var ROLES = ['목사', '전도사', '강도사', '간사', '장로', '권사', '집사', '성도'];
  var ADMIN_ROLES = ['목사', '전도사', '강도사', '간사'];   // 관리자: 글쓰기·수정·삭제·게시판 관리
  function isAdminRole(role) { return ADMIN_ROLES.indexOf(role) !== -1; }

  var COL_USERS = 'churchSiteUsers';
  var COL_NEWS = 'churchSiteNews';
  var COL_BULLETIN = 'churchSiteBulletin';
  var COL_BULLETIN_ARCHIVE = 'churchSiteBulletinArchive';
  var PATH_STORAGE_BULLETIN = 'churchSite/bulletins';

  var ok = false, auth = null, db = null, storage = null;
  try {
    if (window.firebase && window.FIREBASE_CONFIG) {
      if (!firebase.apps.length) firebase.initializeApp(window.FIREBASE_CONFIG);
      auth = firebase.auth();
      db = firebase.firestore();
      if (firebase.storage) storage = firebase.storage();
      ok = true;
    }
  } catch (e) { ok = false; }

  function loadProfile(user) {
    if (!user) return Promise.resolve(null);
    if (!db) return Promise.resolve({ uid: user.uid, email: user.email, name: '', phone: '', role: '' });
    return db.collection(COL_USERS).doc(user.uid).get().then(function (snap) {
      var d = snap.exists ? (snap.data() || {}) : {};
      d.uid = user.uid;
      d.email = d.email || user.email || '';
      return d;
    }).catch(function () {
      return { uid: user.uid, email: user.email || '', name: '', phone: '', role: '' };
    });
  }

  function current() {
    return new Promise(function (resolve) {
      if (!ok) { resolve(null); return; }
      var un = auth.onAuthStateChanged(function (user) {
        un();
        if (!user) { resolve(null); return; }
        loadProfile(user).then(function (profile) {
          resolve({ user: user, profile: profile, isAdmin: isAdminRole(profile.role) });
        });
      }, function () { resolve(null); });
    });
  }

  function signup(d) {
    if (!ok) return Promise.reject(new Error('Firebase 설정을 불러오지 못했습니다.'));
    return auth.createUserWithEmailAndPassword(d.email, d.password).then(function (cred) {
      var u = cred.user;
      var rec = {
        name: d.name, phone: d.phone, email: d.email, role: d.role,
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      return db.collection(COL_USERS).doc(u.uid).set(rec).then(function () { return loadProfile(u); });
    });
  }
  function login(email, password) {
    if (!ok) return Promise.reject(new Error('Firebase 설정을 불러오지 못했습니다.'));
    return auth.signInWithEmailAndPassword(email, password).then(function (cred) { return loadProfile(cred.user); });
  }
  function logout() { if (ok) return auth.signOut(); return Promise.resolve(); }

  // ── 화면 표시용 마스킹(이름·연락처가 그대로 보이지 않게) ──
  function maskName(n) {
    n = (n || '').trim();
    if (!n) return '이름 없음';
    if (n.length === 1) return n + '*';
    if (n.length === 2) return n[0] + '*';
    return n[0] + '*'.repeat(n.length - 2) + n[n.length - 1];
  }
  function maskPhone(p) {
    var d = (p || '').replace(/[^0-9]/g, '');
    if (d.length < 7) return '(없음)';
    if (d.length === 11) return d.slice(0, 3) + '-****-' + d.slice(7);
    return d.slice(0, 3) + '-***-' + d.slice(-4);
  }
  function maskEmail(e) {
    e = (e || '').trim();
    var i = e.indexOf('@');
    if (i < 1) return '(없음)';
    var id = e.slice(0, i), dom = e.slice(i);
    return id.slice(0, Math.min(2, id.length)) + '***' + dom;
  }
  function errText(e) {
    var c = e && e.code ? String(e.code) : '';
    if (c.indexOf('email-already-in-use') >= 0) return '이미 가입된 이메일입니다. 로그인해 주세요.';
    if (c.indexOf('invalid-email') >= 0) return '이메일 형식을 확인해 주세요.';
    if (c.indexOf('weak-password') >= 0) return '비밀번호는 6자 이상으로 정해 주세요.';
    if (c.indexOf('wrong-password') >= 0 || c.indexOf('invalid-credential') >= 0) return '이메일 또는 비밀번호가 맞지 않습니다.';
    if (c.indexOf('user-not-found') >= 0) return '가입되지 않은 이메일입니다. 회원가입을 해 주세요.';
    if (c.indexOf('too-many-requests') >= 0) return '잠시 뒤에 다시 시도해 주세요.';
    if (c.indexOf('permission-denied') >= 0) return '아직 준비되지 않았습니다. 잠시 뒤에 다시 열어 주세요.';
    if (c.indexOf('operation-not-allowed') >= 0) return '이메일 로그인이 아직 켜지지 않았습니다. (Firebase 콘솔에서 이메일/비밀번호 로그인을 켜야 합니다)';
    if (c.indexOf('network') >= 0) return '네트워크 연결을 확인해 주세요.';
    return (e && e.message) ? e.message : '처리하지 못했습니다. 다시 시도해 주세요.';
  }

  window.CH_AUTH = {
    ok: ok, auth: auth, db: db, storage: storage,
    ROLES: ROLES, ADMIN_ROLES: ADMIN_ROLES, isAdminRole: isAdminRole,
    COL_USERS: COL_USERS, COL_NEWS: COL_NEWS, COL_BULLETIN: COL_BULLETIN,
    COL_BULLETIN_ARCHIVE: COL_BULLETIN_ARCHIVE, PATH_STORAGE_BULLETIN: PATH_STORAGE_BULLETIN,
    current: current, signup: signup, login: login, logout: logout,
    maskName: maskName, maskPhone: maskPhone, maskEmail: maskEmail, errText: errText
  };
})();
