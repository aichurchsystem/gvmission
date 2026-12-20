/* 주보 게시판 — 최신 주보 한 부만 보이고(누구나 열람), 관리자만 새 주보 올리기.
   새 주보를 올리면 이전 주보는 관리자 전용 보관함(churchSiteBulletinArchive)으로 옮겨진다. */
(function () {
  'use strict';
  var A = window.CH_AUTH;
  var $ = function (id) { return document.getElementById(id); };
  var latestEl = $('bulLatest'), msgEl = $('bulMsg'), writeBtn = $('bulWriteBtn'), form = $('bulForm');
  var titleI = $('bulTitle'), dateI = $('bulDate'), fileI = $('bulFile');
  var formMsg = $('bulFormMsg'), saveBtn = $('bulSaveBtn'), cancelBtn = $('bulCancelBtn');
  var archWrap = $('bulArchiveWrap'), archEl = $('bulArchive');
  var me = null;

  if (!A || !A.ok) {
    if (msgEl) msgEl.textContent = '주보를 불러오지 못했습니다. 잠시 뒤에 다시 열어 주세요.';
    return;
  }

  function fmt(ts) {
    try {
      var d = ts && ts.toDate ? ts.toDate() : (ts ? new Date(ts) : null);
      if (!d) return '';
      return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.';
    } catch (e) { return ''; }
  }
  function isPdf(ct, name) { return (ct || '').indexOf('pdf') >= 0 || /\.pdf$/i.test(name || ''); }

  function renderLatest(data) {
    latestEl.innerHTML = '';
    if (!data) {
      var p = document.createElement('p'); p.className = 'fbempty';
      p.textContent = '아직 올라온 주보가 없습니다.';
      latestEl.appendChild(p);
      return;
    }
    var wrap = document.createElement('div'); wrap.className = 'fbbul';
    var media = document.createElement('div'); media.className = 'fbbul__media';
    if (data.url && !isPdf(data.contentType, data.fileName)) {
      var img = document.createElement('img'); img.src = data.url; img.alt = data.title || '주보'; img.loading = 'lazy';
      img.onerror = function () { img.remove(); media.innerHTML = '<span class="fbmsg">미리보기를 불러오지 못했습니다. 아래 파일 열기로 확인해 주세요.</span>'; };
      media.appendChild(img);
    } else if (data.url) {
      var emb = document.createElement('iframe');
      emb.src = data.url; emb.title = data.title || '주보 PDF'; emb.style.cssText = 'width:100%;height:520px;border:1px solid var(--line-2);border-radius:12px;background:#fff';
      media.appendChild(emb);
    } else {
      media.innerHTML = '<span class="fbmsg">파일 주소가 없습니다.</span>';
    }
    var meta = document.createElement('div'); meta.className = 'fbbul__meta';
    var h = document.createElement('h3'); h.textContent = data.title || '오전 예배 주보';
    var p1 = document.createElement('p'); p1.textContent = '날짜 · ' + (data.date || fmt(data.createdAt));
    var p2 = document.createElement('p'); p2.textContent = data.fileName ? ('파일 · ' + data.fileName) : '';
    meta.appendChild(h); meta.appendChild(p1);
    if (data.fileName) meta.appendChild(p2);
    if (data.url) {
      var a = document.createElement('a'); a.className = 'btn btn--ink btn--sm'; a.href = data.url; a.target = '_blank'; a.rel = 'noopener';
      a.innerHTML = '주보 파일 열기 <span class="arrow">↗</span>';
      meta.appendChild(a);
      var a2 = document.createElement('a'); a2.className = 'btn btn--outline btn--sm'; a2.href = data.url; a2.target = '_blank'; a2.rel = 'noopener'; a2.download = data.fileName || '주보';
      a2.style.marginLeft = '8px'; a2.textContent = '내려받기';
      meta.appendChild(a2);
    }
    wrap.appendChild(media); wrap.appendChild(meta);
    latestEl.appendChild(wrap);
  }

  function loadLatest() {
    msgEl.textContent = '주보를 불러오는 중입니다…';
    return A.db.collection(A.COL_BULLETIN).doc('latest').get().then(function (snap) {
      renderLatest(snap.exists ? snap.data() : null);
    }).catch(function (e) {
      try { console.warn('bulletin load failed:', e && e.code, e && e.message); } catch (x) {}
      latestEl.innerHTML = '<p class="fbempty">주보 게시판을 준비하고 있습니다. 잠시 뒤에 다시 열어 주세요.</p>';
      msgEl.textContent = '';
    });
  }

  function loadArchive() {
    archWrap.hidden = false;
    archEl.innerHTML = '<li><span class="fbrow"><span class="fbt">불러오는 중…</span></span></li>';
    A.db.collection(A.COL_BULLETIN_ARCHIVE).orderBy('archivedAt', 'desc').limit(60).get().then(function (qs) {
      archEl.innerHTML = '';
      if (qs.empty) { archEl.innerHTML = '<li><span class="fbrow"><span class="fbt">보관 중인 지난 주보가 없습니다.</span></span></li>'; return; }
      qs.docs.forEach(function (d) {
        var x = d.data() || {};
        var li = document.createElement('li');
        var a = document.createElement('a'); a.href = x.url || '#'; a.target = '_blank'; a.rel = 'noopener';
        var t = document.createElement('span'); t.className = 'fbt'; t.textContent = x.title || x.fileName || '주보';
        var dd = document.createElement('span'); dd.className = 'fbd'; dd.textContent = x.date || fmt(x.createdAt);
        a.appendChild(t); a.appendChild(dd); li.appendChild(a); archEl.appendChild(li);
      });
    }).catch(function () {
      archEl.innerHTML = '<li><span class="fbrow"><span class="fbt">보관함을 불러오지 못했습니다.</span></span></li>';
    });
  }

  function safeName(n) { return (n || 'bulletin').replace(/[^\w.\-가-힣]+/g, '_').slice(0, 80); }

  function upload(file) {
    if (!A.storage) return Promise.reject(new Error('파일 저장소(firebase-storage)를 불러오지 못했습니다.'));
    var path = A.PATH_STORAGE_BULLETIN + '/' + Date.now() + '-' + safeName(file.name);
    var ref = A.storage.ref().child(path);
    return ref.put(file).then(function (snap) { return snap.ref.getDownloadURL(); }).then(function (url) {
      return { url: url, path: path };
    });
  }

  if (form) form.addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (!me || !me.isAdmin) { formMsg.textContent = '주보 올리기는 관리자만 할 수 있습니다.'; return; }
    var file = fileI.files && fileI.files[0];
    if (!file) { formMsg.textContent = '주보 파일(PDF 또는 이미지)을 골라 주세요.'; return; }
    if (file.size > 20 * 1024 * 1024) { formMsg.textContent = '파일은 20MB 이하로 올려 주세요.'; return; }
    var title = titleI.value.trim() || (dateI.value ? dateI.value.replace(/-/g, '년 ').replace(/\D+$/, '') : '') ;
    if (!title) { var d = new Date(); title = d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 주보'; }
    saveBtn.disabled = true; formMsg.textContent = '올리는 중입니다…';
    var ref = A.db.collection(A.COL_BULLETIN).doc('latest');
    upload(file).then(function (up) {
      return ref.get().then(function (snap) {
        var prev = snap.exists ? snap.data() : null;
        var afterArchive = prev ? A.db.collection(A.COL_BULLETIN_ARCHIVE).add({
          title: prev.title || '', date: prev.date || '', url: prev.url || '', storagePath: prev.storagePath || '',
          fileName: prev.fileName || '', contentType: prev.contentType || '', size: prev.size || 0,
          authorDisplay: prev.authorDisplay || '', createdAt: prev.createdAt || null,
          archivedAt: firebase.firestore.FieldValue.serverTimestamp()
        }) : Promise.resolve();
        return afterArchive.then(function () {
          return ref.set({
            title: title, date: dateI.value || '', url: up.url, storagePath: up.path,
            fileName: file.name, contentType: file.type || '', size: file.size,
            authorUid: me.user.uid, authorDisplay: A.maskName(me.profile.name) + ' (' + me.profile.role + ')',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        });
      });
    }).then(function () {
      saveBtn.disabled = false; form.hidden = true; formMsg.textContent = '';
      titleI.value = ''; dateI.value = ''; fileI.value = '';
      loadLatest(); loadArchive();
    }).catch(function (e) {
      saveBtn.disabled = false;
      formMsg.textContent = '올리지 못했습니다: ' + A.errText(e);
    });
  });

  if (writeBtn) writeBtn.addEventListener('click', function () {
    form.hidden = false; formMsg.textContent = ''; titleI.focus();
  });
  if (cancelBtn) cancelBtn.addEventListener('click', function () { form.hidden = true; formMsg.textContent = ''; });

  A.current().then(function (who) {
    me = who;
    if (who && who.isAdmin) {
      if (writeBtn) writeBtn.hidden = false;
      loadArchive();
    }
    loadLatest();
  });
})();
