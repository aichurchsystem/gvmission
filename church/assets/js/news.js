/* 교회 소식 게시판 — 누구나 읽기, 관리자(목사·전도사·강도사·간사)만 글쓰기·수정·삭제 */
(function () {
  'use strict';
  var A = window.CH_AUTH;
  var $ = function (id) { return document.getElementById(id); };
  var listEl = $('newsList'), emptyEl = $('newsEmpty'), msgEl = $('newsListMsg'), viewEl = $('newsView');
  var writeBtn = $('newsWriteBtn'), form = $('newsForm'), titleI = $('newsTitle'), bodyI = $('newsBody');
  var formMsg = $('newsFormMsg'), saveBtn = $('newsSaveBtn'), cancelBtn = $('newsCancelBtn');
  var me = null, editingId = null, items = [];

  function fmtDate(ts) {
    try {
      var d = ts && ts.toDate ? ts.toDate() : (ts ? new Date(ts) : new Date());
      return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
    } catch (e) { return ''; }
  }
  function setMsg(t, ok) { msgEl.textContent = t || ''; msgEl.className = 'fbmsg' + (ok ? ' fbmsg--ok' : ''); }
  function showForm(show) {
    form.hidden = !show;
    if (!show) { editingId = null; formMsg.textContent = ''; }
  }

  if (!A || !A.ok) {
    msgEl.textContent = '게시판을 불러오지 못했습니다. 잠시 뒤에 다시 열어 주세요.';
    return;
  }

  function render() {
    listEl.innerHTML = '';
    viewEl.hidden = true;
    if (!items.length) { emptyEl.hidden = false; listEl.hidden = true; setMsg(''); return; }
    emptyEl.hidden = true; listEl.hidden = false;
    setMsg('총 ' + items.length + '건의 소식이 있습니다.', true);
    items.forEach(function (it) {
      var li = document.createElement('li');
      var row = document.createElement('div'); row.className = 'fbrow';
      var t = document.createElement('button'); t.type = 'button'; t.className = 'fbt'; t.style.cssText = 'text-align:left;background:none;border:0;cursor:pointer;font-family:inherit;padding:0';
      t.textContent = it.title || '(제목 없음)';
      var d = document.createElement('span'); d.className = 'fbd'; d.textContent = fmtDate(it.createdAt);
      var a = document.createElement('span'); a.className = 'fba'; a.textContent = it.authorDisplay || '';
      t.addEventListener('click', function () { openView(it); });
      row.appendChild(t); row.appendChild(a); row.appendChild(d); li.appendChild(row); listEl.appendChild(li);
    });
  }

  function openView(it) {
    viewEl.hidden = false;
    viewEl.innerHTML = '';
    var h = document.createElement('h3'); h.textContent = it.title || '';
    var m = document.createElement('small'); m.textContent = (it.authorDisplay || '') + ' · ' + fmtDate(it.createdAt) + (it.updatedAt ? ' (수정)' : '');
    var b = document.createElement('div'); b.style.cssText = 'margin-top:16px;white-space:pre-wrap'; b.textContent = it.body || '';
    viewEl.appendChild(h); viewEl.appendChild(m); viewEl.appendChild(b);
    if (me && me.isAdmin) {
      var bar = document.createElement('div'); bar.className = 'fbacts'; bar.style.marginTop = '18px';
      var eb = document.createElement('button'); eb.className = 'btn btn--outline btn--sm'; eb.type = 'button'; eb.textContent = '수정';
      eb.addEventListener('click', function () {
        editingId = it.id; titleI.value = it.title || ''; bodyI.value = it.body || '';
        form.hidden = false; saveBtn.textContent = '수정 저장'; titleI.focus();
      });
      var db2 = document.createElement('button'); db2.className = 'btn btn--outline btn--sm'; db2.type = 'button'; db2.textContent = '삭제';
      db2.addEventListener('click', function () {
        if (!window.confirm('이 소식을 삭제할까요?')) return;
        A.db.collection(A.COL_NEWS).doc(it.id).delete().then(load).catch(function (e) {
          window.alert('삭제하지 못했습니다: ' + A.errText(e));
        });
      });
      var cl = document.createElement('button'); cl.className = 'btn btn--outline btn--sm'; cl.type = 'button'; cl.textContent = '닫기';
      cl.addEventListener('click', function () { viewEl.hidden = true; });
      bar.appendChild(eb); bar.appendChild(db2); bar.appendChild(cl);
      viewEl.appendChild(bar);
    } else {
      var cl2 = document.createElement('button'); cl2.className = 'btn btn--outline btn--sm'; cl2.type = 'button'; cl2.style.marginTop = '18px'; cl2.textContent = '닫기';
      cl2.addEventListener('click', function () { viewEl.hidden = true; });
      viewEl.appendChild(cl2);
    }
    viewEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function load() {
    setMsg('소식을 불러오는 중입니다…');
    A.db.collection(A.COL_NEWS).orderBy('createdAt', 'desc').limit(50).get().then(function (qs) {
      items = qs.docs.map(function (d) { var x = d.data() || {}; x.id = d.id; return x; });
      render();
    }).catch(function (e) {
      try { console.warn('news load failed:', e && e.code, e && e.message); } catch (x) {}
      setMsg('게시판을 준비하고 있습니다. 잠시 뒤에 다시 열어 주세요.');
    });
  }

  if (writeBtn) writeBtn.addEventListener('click', function () {
    editingId = null; titleI.value = ''; bodyI.value = ''; saveBtn.textContent = '올리기';
    form.hidden = false; formMsg.textContent = ''; titleI.focus();
  });
  if (cancelBtn) cancelBtn.addEventListener('click', function () { showForm(false); });
  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    var title = titleI.value.trim(), body = bodyI.value.trim();
    if (!title || !body) { formMsg.textContent = '제목과 내용을 모두 적어 주세요.'; return; }
    if (!me || !me.isAdmin) { formMsg.textContent = '글쓰기는 관리자만 할 수 있습니다.'; return; }
    saveBtn.disabled = true; formMsg.textContent = '저장하는 중입니다…';
    var col = A.db.collection(A.COL_NEWS);
    var flow;
    if (editingId) {
      flow = col.doc(editingId).update({ title: title, body: body, updatedAt: firebase.firestore.FieldValue.serverTimestamp() });
    } else {
      flow = col.add({
        title: title, body: body,
        authorUid: me.user.uid, authorDisplay: A.maskName(me.profile.name) + ' (' + me.profile.role + ')',
        createdAt: firebase.firestore.FieldValue.serverTimestamp()
      });
    }
    flow.then(function () { saveBtn.disabled = false; showForm(false); load(); })
        .catch(function (e) { saveBtn.disabled = false; formMsg.textContent = '저장하지 못했습니다: ' + A.errText(e); });
  });

  A.current().then(function (who) {
    me = who;
    if (who && who.isAdmin && writeBtn) writeBtn.hidden = false;
    load();
  });
})();
