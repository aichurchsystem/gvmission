/* GV청소년선교회 홈페이지 관리자 — 로그인 · 사진 전환 선택 · 히어로 사진 관리
   (2026-12-13 목사님 지시: "관리자가 사진을 변경가능하게해줘 그리고 사진전환을
    선택하게해줘 모자이크, 세로빗금, 가로빗금, 서서히교환")

   · 아이디는 'Church', 비밀번호는 해시로만 비교합니다(공개 화면에 그대로 적지 않음).
   · 저장은 Firestore(goldenbell/_gvm_hero_config · _gvm_hero_photo_*)로 —
     모든 방문자가 같은 사진과 전환 방식을 봅니다.
*/
(function () {
  'use strict';

  var ADMIN_ID = 'Church';
  var PW_SHA256 = '11e57441a9a243f82420a4f78f1755de676de60246758ff89234dfa2253fc63c';
  var SESSION_KEY = 'gvm_admin_v1';
  var STORE = window.GVHeroStore;
  var FX = window.GVHeroFX;

  var editor = { transition: 'mosaic', photos: [] };
  var savedJson = '';
  var failCount = 0;
  var lockUntil = 0;
  var busy = false;

  var $ = function (id) { return document.getElementById(id); };

  /* ── 해시 ─────────────────────────────────────────── */
  function toHex(buf) {
    var b = new Uint8Array(buf), s = '', i;
    for (i = 0; i < b.length; i++) s += ('00' + b[i].toString(16)).slice(-2);
    return s;
  }
  function sha256(text) {
    if (window.crypto && window.crypto.subtle && window.crypto.subtle.digest) {
      return window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
        .then(toHex);
    }
    /* 아주 오래된 브라우저용 — crypto.subtle 이 없을 때만 쓰는 대체 계산 */
    return Promise.resolve(fnv(text));
  }
  function fnv(s) {
    var h1 = 0x811c9dc5, h2 = 0x01000193, i;
    for (i = 0; i < s.length; i++) {
      h1 ^= s.charCodeAt(i); h1 = (h1 * 0x01000193) >>> 0;
      h2 = (h2 + s.charCodeAt(i) * (i + 7)) >>> 0;
    }
    return (h1.toString(16) + h2.toString(16)).padStart(16, '0') + '-fallback';
  }

  /* ── 로그인 ───────────────────────────────────────── */
  var gate = $('gate'), adm = $('adm'), err = $('loginErr'), loginBtn = $('loginBtn');

  $('loginForm').addEventListener('submit', function (e) {
    e.preventDefault();
    err.hidden = true;
    if (Date.now() < lockUntil) {
      err.textContent = '잠시 뒤에 다시 시도해 주세요.';
      err.hidden = false;
      return;
    }
    var id = $('loginId').value.trim();
    var pw = $('loginPw').value;
    if (!id || !pw) return;
    loginBtn.disabled = true;
    sha256(pw).then(function (h) {
      var ok = (id === ADMIN_ID) && (h === PW_SHA256 || h === fnv(pw));
      loginBtn.disabled = false;
      if (ok) {
        failCount = 0;
        try { sessionStorage.setItem(SESSION_KEY, String(Date.now())); } catch (e2) {}
        enter();
      } else {
        failCount += 1;
        if (failCount >= 5) { lockUntil = Date.now() + 30000; failCount = 0; }
        err.textContent = failCount >= 5 || Date.now() < lockUntil
          ? '여러 번 틀렸습니다. 30초 뒤에 다시 시도해 주세요.'
          : '아이디 또는 비밀번호가 맞지 않습니다.';
        err.hidden = false;
        $('loginPw').value = '';
      }
    });
  });

  $('logoutBtn').addEventListener('click', function () {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    location.reload();
  });

  function enter() {
    gate.hidden = true;
    adm.hidden = false;
    boot();
  }
  try {
    if (sessionStorage.getItem(SESSION_KEY)) enter();
  } catch (e) {}

  /* ── 처음 상태 ────────────────────────────────────── */
  function boot() {
    loadEditor();
    renderModes();
    renderPhotos();
    renderStatus('saved');
    seedPreview();
    msg('지금 홈에 걸린 설정입니다. 바꾼 뒤 저장을 누르면 모든 방문자에게 바로 적용됩니다.');

    /* 서버(Firestore)의 최신 설정을 받아 온다 — 아직 손대지 않았다면 화면도 맞춘다 */
    if (STORE) {
      STORE.load({ force: true }).then(function (st) {
        if (isDirty()) {
          msg('서버의 최신 설정과 다릅니다. 화면의 내용을 저장하면 서버가 바뀝니다.', 'warn');
          return;
        }
        loadEditor();
        renderModes();
        renderPhotos();
        renderStatus(st.error ? 'warn' : 'saved');
      });
    }
  }

  function loadEditor() {
    var st = STORE ? STORE.state() : { transition: 'mosaic', photos: [] };
    editor.transition = st.transition || 'mosaic';
    editor.photos = (st.photos || []).map(function (p, i) {
      return {
        id: p.id || ('p' + i),
        caption: p.caption || '',
        url: p.url || (p.data ? '' : (p.src || '')),
        data: p.data || '',
        w: p.w || 1200,
        h: p.h || 0
      };
    });
    savedJson = snapshot();
  }

  function snapshot() {
    return JSON.stringify({
      transition: editor.transition,
      photos: editor.photos.map(function (p) {
        return { id: p.id, caption: p.caption, url: p.url, data: p.data ? p.data.length + ':' + p.data.slice(0, 48) : '' };
      })
    });
  }
  function isDirty() { return snapshot() !== savedJson; }

  /* ── 전환 방식 카드 ───────────────────────────────── */
  var modesEl = $('modes');
  function renderModes() {
    modesEl.innerHTML = '';
    (STORE ? STORE.TRANSITIONS : []).forEach(function (t) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'mode';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', editor.transition === t.key ? 'true' : 'false');
      b.dataset.key = t.key;
      var art = document.createElement('span');
      art.className = 'mode__art art--' + t.key;
      var lab = document.createElement('span');
      lab.className = 'mode__label';
      lab.textContent = t.label;
      var desc = document.createElement('span');
      desc.className = 'mode__desc';
      desc.textContent = t.desc;
      b.appendChild(art); b.appendChild(lab); b.appendChild(desc);
      b.addEventListener('click', function () { setMode(t.key); });
      modesEl.appendChild(b);
    });
  }

  function setMode(key) {
    if (editor.transition === key) return;
    editor.transition = key;
    renderModes();
    markDirty();
    playPreview(key);
  }

  /* ── 미리보기 ─────────────────────────────────────── */
  var previewCell = $('previewCell');
  var previewCap = $('previewCap');
  var pIdx = 0;

  function previewable() {
    return editor.photos.filter(function (p) { return !!(p.data || p.url); });
  }

  function seedPreview() {
    var list = previewable();
    var a = $('previewImgA');
    if (list.length && a) {
      a.src = list[0].data || list[0].url;
      a.style.transition = 'none';
      a.classList.add('is-active');
    }
  }

  function playPreview(mode) {
    var list = previewable();
    if (!list.length || !FX) return;
    pIdx = (pIdx + 1) % list.length;
    var next = list[pIdx];
    var old = previewCell.querySelector('img.is-active');
    var img = document.createElement('img');
    img.alt = '';
    img.decoding = 'async';
    img.src = next.data || next.url;
    img.style.transition = 'none';
    previewCell.appendChild(img);

    var ready;
    try { ready = (img.decode ? img.decode() : Promise.resolve()).catch(function () {}); }
    catch (e) { ready = Promise.resolve(); }

    ready.then(function () {
      var m = mode || editor.transition;
      var label = m;
      (STORE ? STORE.TRANSITIONS : []).forEach(function (t) { if (t.key === m) label = t.label; });
      previewCap.textContent = '미리보기 · ' + label;
      if (m === 'fade') {
        FX.crossFade(img, old, FX.DURATION.fade).then(function () {
          if (old && old !== img && old.parentNode) old.parentNode.removeChild(old);
          trimPreview();
        });
        return;
      }
      FX.reveal(previewCell, img, m, FX.DURATION[m]).then(function (canvas) {
        img.style.transition = 'none';
        img.style.zIndex = '2';
        img.classList.add('is-active');
        if (old && old !== img) {
          old.classList.remove('is-active');
          old.classList.remove('is-top');
          if (old.parentNode) old.parentNode.removeChild(old);
        }
        if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
        trimPreview();
      });
    });
  }
  function trimPreview() {
    var imgs = Array.prototype.slice.call(previewCell.querySelectorAll('img'));
    while (imgs.length > 2) {
      var drop = imgs.shift();
      if (drop.parentNode && !drop.classList.contains('is-active')) drop.parentNode.removeChild(drop);
      else imgs.push(drop);
      if (imgs.length <= 2) break;
    }
  }
  $('previewBtn').addEventListener('click', function () { playPreview(editor.transition); });

  /* ── 사진 목록 ────────────────────────────────────── */
  var photoList = $('photoList');
  function renderPhotos() {
    photoList.innerHTML = '';
    $('photoCount').textContent = '사진 ' + editor.photos.length + '장';
    editor.photos.forEach(function (p, i) {
      var box = document.createElement('div');
      box.className = 'photo';

      var th = document.createElement('div');
      th.className = 'photo__thumb';
      var im = document.createElement('img');
      im.alt = '';
      im.loading = 'lazy';
      im.src = p.data || p.url;
      var no = document.createElement('span');
      no.className = 'photo__no';
      no.textContent = String(i + 1);
      th.appendChild(im); th.appendChild(no);

      var body = document.createElement('div');
      body.className = 'photo__body';

      var cap = document.createElement('input');
      cap.className = 'photo__cap';
      cap.type = 'text';
      cap.value = p.caption || '';
      cap.placeholder = '사진 설명(캡션)';
      cap.setAttribute('aria-label', (i + 1) + '번 사진 설명');
      cap.addEventListener('input', function () {
        editor.photos[i].caption = cap.value;
        markDirty();
      });

      var tools = document.createElement('div');
      tools.className = 'photo__tools';
      tools.appendChild(toolBtn('↑', '위로', function () { move(i, -1); }));
      tools.appendChild(toolBtn('↓', '아래로', function () { move(i, 1); }));
      tools.appendChild(toolBtn('교체', '사진 교체', function () { replacePhoto(i); }));
      var del = toolBtn('삭제', '이 사진 삭제', function () { removePhoto(i); });
      del.classList.add('photo__btn--del');
      tools.appendChild(del);

      body.appendChild(cap); body.appendChild(tools);
      box.appendChild(th); box.appendChild(body);
      photoList.appendChild(box);
    });
  }

  function toolBtn(label, title, fn) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'photo__btn';
    b.textContent = label;
    b.title = title;
    b.addEventListener('click', fn);
    return b;
  }

  function move(i, dir) {
    var j = i + dir;
    if (j < 0 || j >= editor.photos.length) return;
    var t = editor.photos[i];
    editor.photos[i] = editor.photos[j];
    editor.photos[j] = t;
    renderPhotos();
    markDirty();
  }

  function removePhoto(i) {
    if (editor.photos.length <= 3) {
      msg('히어로가 3칸이라 사진은 3장보다 적게 줄일 수 없습니다.', 'warn');
      return;
    }
    editor.photos.splice(i, 1);
    renderPhotos();
    markDirty();
  }

  function replacePhoto(i) {
    var inp = document.createElement('input');
    inp.type = 'file';
    inp.accept = 'image/*';
    inp.addEventListener('change', function () {
      var f = inp.files && inp.files[0];
      if (!f) return;
      msg('사진을 줄이는 중입니다…');
      compressFile(f).then(function (out) {
        editor.photos[i].data = out.data;
        editor.photos[i].url = '';
        editor.photos[i].w = out.w;
        editor.photos[i].h = out.h;
        renderPhotos();
        markDirty();
        msg((i + 1) + '번 사진을 바꿨습니다. 저장을 눌러야 홈에 적용됩니다.');
      }).catch(function (e) { msg(e.message || '사진을 읽지 못했습니다.', 'err'); });
    });
    inp.click();
  }

  /* ── 사진 추가 ────────────────────────────────────── */
  $('fileInput').addEventListener('change', function (e) {
    var files = Array.prototype.slice.call(e.target.files || []);
    if (!files.length) return;
    e.target.value = '';
    msg('사진 ' + files.length + '장을 줄이는 중입니다…');
    var chain = Promise.resolve();
    files.forEach(function (f) {
      chain = chain.then(function () {
        return compressFile(f).then(function (out) {
          editor.photos.push({ id: newId(), caption: '', url: '', data: out.data, w: out.w, h: out.h });
        });
      });
    });
    chain.then(function () {
      renderPhotos();
      markDirty();
      msg(files.length + '장을 더했습니다. 저장을 눌러야 홈에 적용됩니다.');
    }).catch(function (err2) { msg(err2.message || '사진을 읽지 못했습니다.', 'err'); });
  });

  $('urlAddBtn').addEventListener('click', function () {
    var u = $('urlInput').value.trim();
    if (!u) return;
    if (!/^https?:\/\//i.test(u) && !/^assets\//i.test(u)) {
      msg('http:// 또는 https:// 로 시작하는 이미지 주소를 넣어 주세요.', 'warn');
      return;
    }
    editor.photos.push({ id: newId(), caption: '', url: u, data: '', w: 1200, h: 0 });
    $('urlInput').value = '';
    renderPhotos();
    markDirty();
    msg('사진 주소를 더했습니다. 저장을 눌러야 홈에 적용됩니다.');
  });

  $('resetBtn').addEventListener('click', function () {
    if (!window.confirm('기본 사진으로 되돌릴까요? 저장하면 모든 방문자가 기본 사진을 보게 됩니다.')) return;
    var defs = STORE ? STORE.DEFAULTS : [];
    editor.photos = defs.map(function (p, i) {
      return { id: 'd' + i, caption: p.caption || '', url: p.src, data: '', w: p.w || 1200, h: 0 };
    });
    renderPhotos();
    markDirty();
    msg('기본 사진 ' + defs.length + '장으로 채웠습니다. 저장을 눌러 적용하세요.');
  });

  function newId() {
    return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  /* 사진 줄이기 — 폭 최대 1200px · JPEG 품질 0.8 (한 장 80~180KB) */
  function compressFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type)) { reject(new Error('이미지 파일이 아닙니다.')); return; }
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var maxW = 1200;
        var scale = Math.min(1, maxW / (img.naturalWidth || maxW));
        var w = Math.max(1, Math.round((img.naturalWidth || maxW) * scale));
        var h = Math.max(1, Math.round((img.naturalHeight || maxW) * scale));
        var c = document.createElement('canvas');
        c.width = w; c.height = h;
        var ctx = c.getContext('2d');
        if (ctx.imageSmoothingQuality) ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        resolve({ data: c.toDataURL('image/jpeg', 0.80), w: w, h: h });
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('사진을 읽지 못했습니다.')); };
      img.src = url;
    });
  }

  /* ── 저장 ─────────────────────────────────────────── */
  $('saveBtn').addEventListener('click', function () {
    if (busy) return;
    if (editor.photos.length < 3) { msg('사진은 3장 이상이어야 합니다.', 'warn'); return; }
    var missing = editor.photos.filter(function (p) { return !(p.data || p.url); });
    if (missing.length) { msg('사진 주소가 비어 있는 칸이 있습니다.', 'warn'); return; }

    busy = true;
    $('saveBtn').disabled = true;
    msg('저장하는 중입니다…');
    if (!STORE) { msg('저장 모듈을 불러오지 못했습니다.', 'err'); busy = false; $('saveBtn').disabled = false; return; }

    STORE.save({ transition: editor.transition, photos: editor.photos }).then(function () {
      busy = false;
      $('saveBtn').disabled = false;
      savedJson = snapshot();
      msg('저장했습니다. 이제 모든 방문자의 홈 첫 화면에 적용됩니다.', 'ok');
      renderStatus('saved');
    }).catch(function (e) {
      busy = false;
      $('saveBtn').disabled = false;
      msg('저장하지 못했습니다 — ' + ((e && e.message) || '알 수 없는 오류'), 'err');
      renderStatus('err');
    });
  });

  /* ── 상태 표시 ────────────────────────────────────── */
  var statusBar = $('statusBar'), statusText = $('statusText'), statusDot = $('statusDot');
  function renderStatus(kind) {
    var st = STORE ? STORE.state() : {};
    var label = st.transition || 'mosaic';
    (STORE ? STORE.TRANSITIONS : []).forEach(function (t) { if (t.key === (st.transition || '')) label = t.label; });
    var when = st.updatedAt ? new Date(st.updatedAt) : null;
    var stamp = when
      ? when.getFullYear() + '. ' + (when.getMonth() + 1) + '. ' + when.getDate() + '. ' +
        String(when.getHours()).padStart(2, '0') + ':' + String(when.getMinutes()).padStart(2, '0')
      : '아직 저장 기록 없음(기본 사진)';
    statusText.textContent = '지금 홈에 걸린 설정 — ' + label + ' · 사진 ' + (st.photos ? st.photos.length : 0) + '장 · ' + stamp;
    statusBar.classList.remove('is-ok', 'is-warn', 'is-err');
    statusBar.classList.add(kind === 'err' ? 'is-err' : kind === 'warn' ? 'is-warn' : 'is-ok');
  }

  var msgEl = $('saveMsg');
  function msg(text, kind) {
    msgEl.textContent = text;
    msgEl.classList.remove('is-ok', 'is-err');
    if (kind === 'ok') msgEl.classList.add('is-ok');
    if (kind === 'err') msgEl.classList.add('is-err');
    if (kind === 'warn') msgEl.classList.add('is-err');
  }
  function markDirty() {
    if (!isDirty()) return;
    msg('아직 저장하지 않았습니다. 저장을 눌러야 홈에 적용됩니다.');
  }

  /* 창을 닫을 때 저장 안 한 것이 있으면 한 번 묻는다 */
  window.addEventListener('beforeunload', function (e) {
    if (!adm.hidden && isDirty()) { e.preventDefault(); e.returnValue = ''; }
  });
})();
