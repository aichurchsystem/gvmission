/* 회원가입·로그인·성도 화면·관리자 홈의 화면 스크립트 */
(function () {
  'use strict';
  var A = window.CH_AUTH;
  var $ = function (id) { return document.getElementById(id); };
  if (!A) return;

  function dt(ts) {
    try { var d = ts && ts.toDate ? ts.toDate() : null; return d ? d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.' : ''; } catch (e) { return ''; }
  }
  function infoHtml(p, isAdmin) {
    var safe = function (s) { var d = document.createElement('div'); d.textContent = s == null ? '' : String(s); return d.innerHTML; };
    return '<h3>' + safe(A.maskName(p.name)) + ' <small>(' + safe(p.role || '직분 없음') + ')</small></h3>' +
      '<small>연락처 ' + safe(A.maskPhone(p.phone)) + ' · 이메일 ' + safe(A.maskEmail(p.email)) + (p.createdAt ? ' · 가입 ' + dt(p.createdAt) : '') + '</small>' +
      '<div style="margin-top:10px;font-size:14.5px;color:var(--muted)">' + (isAdmin ? '관리자 권한: 글쓰기·수정·삭제·게시판 관리' : '일반 성도 권한: 읽기만 가능 (글쓰기·관리 메뉴 없음)') + '</div>';
  }

  // ── 회원가입
  var suForm = $('signupForm');
  if (suForm) {
    suForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var msg = $('suMsg'), btn = $('suBtn');
      var d = {
        name: $('suName').value.trim(), phone: $('suPhone').value.trim(), email: $('suEmail').value.trim(),
        password: $('suPw').value, role: $('suRole').value
      };
      if (!d.name) { msg.textContent = '이름을 적어 주세요.'; return; }
      if (!d.phone) { msg.textContent = '연락처를 적어 주세요.'; return; }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { msg.textContent = '이메일 형식을 확인해 주세요.'; return; }
      if (d.password.length < 6) { msg.textContent = '비밀번호는 6자 이상으로 정해 주세요.'; return; }
      if (A.ROLES.indexOf(d.role) < 0) { msg.textContent = '직분을 선택해 주세요.'; return; }
      if (!$('suAgree').checked) { msg.textContent = '개인정보 수집·이용에 동의해 주세요.'; return; }
      if (!A.ok) { msg.textContent = 'Firebase 설정을 불러오지 못했습니다.'; return; }
      btn.disabled = true; msg.className = 'fbmsg'; msg.textContent = '가입하는 중입니다…';
      A.signup(d).then(function (profile) {
        btn.disabled = false;
        var to = A.isAdminRole(profile && profile.role ? profile.role : d.role) ? 'admin/index.html' : 'member.html';
        msg.className = 'fbmsg fbmsg--ok'; msg.textContent = '가입이 끝났습니다. 화면으로 이동합니다…';
        window.location.href = to;
      }).catch(function (e) {
        btn.disabled = false; msg.className = 'fbmsg fbmsg--err'; msg.textContent = A.errText(e);
      });
    });
  }

  // ── 로그인
  var liForm = $('loginForm');
  if (liForm) {
    liForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var msg = $('liMsg'), btn = $('liBtn');
      var email = $('liEmail').value.trim(), pw = $('liPw').value;
      if (!email || !pw) { msg.textContent = '이메일과 비밀번호를 적어 주세요.'; return; }
      if (!A.ok) { msg.textContent = 'Firebase 설정을 불러오지 못했습니다.'; return; }
      btn.disabled = true; msg.className = 'fbmsg'; msg.textContent = '로그인하는 중입니다…';
      A.login(email, pw).then(function (profile) {
        btn.disabled = false;
        var to = A.isAdminRole(profile && profile.role) ? 'admin/index.html' : 'member.html';
        msg.className = 'fbmsg fbmsg--ok'; msg.textContent = '로그인되었습니다. 이동합니다…';
        window.location.href = to;
      }).catch(function (e) {
        btn.disabled = false; msg.className = 'fbmsg fbmsg--err'; msg.textContent = A.errText(e);
      });
    });
  }

  // ── 성도 화면 (일반 회원) — 로그인 안 하면 로그인 페이지로
  var memberBox = $('memberBox');
  if (memberBox) {
    var log = $('memberLogout');
    if (log) log.addEventListener('click', function () { A.logout().then(function () { window.location.replace('login.html'); }); });
    A.current().then(function (who) {
      if (!who) { window.location.replace('login.html'); return; }
      $('memberInfo').innerHTML = infoHtml(who.profile, false);
    });
  }

  // ── 관리자 홈 — 로그인 + 직분 확인(화면 차단). 실제 경계는 Firestore 규칙.
  var adminBox = $('adminBox');
  if (adminBox) {
    var log2 = $('adminLogout');
    if (log2) log2.addEventListener('click', function () { A.logout().then(function () { window.location.replace('../login.html'); }); });
    A.current().then(function (who) {
      if (!who) { window.location.replace('../login.html'); return; }
      if (!who.isAdmin) { window.location.replace('../member.html'); return; }
      $('adminInfo').innerHTML = infoHtml(who.profile, true);
      adminBox.hidden = false;
    });
  }
})();
