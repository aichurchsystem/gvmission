/* ==========================================================================
   히어로 사진·전환 설정 저장소 (모든 방문자에게 함께 보이게 — Firestore)
   (2026-12-13 목사님 지시로 만든 관리자 기능의 저장 쪽)

   정적 GitHub Pages 라서 localStorage 만 쓰면 관리자 기기에서만 바뀝니다.
   그래서 교회가 이미 쓰는 파이어베이스 프로젝트(gd27-checkin)의 Firestore 에 담고,
   홈(index.html)과 관리자(admin.html)가 같은 자리를 읽습니다.

   자리
     goldenbell/_gvm_hero_config              전환 방식 + 사진 목록(순서·캡션)
     goldenbell/_gvm_hero_photo_{id}          사진 한 장(압축한 JPEG 를 data URL 로, 문서당 1MiB 안쪽)
   · goldenbell 컬렉션은 성경 골든벨 앱의 방 코드 자리지만, 앱은 코드로 된 문서만
     하나씩 읽고 목록을 훑지 않으므로 '_gvm_' 으로 시작하는 이 문서들과 부딪히지 않습니다.
   · 인터넷이 없거나 규칙에 막히면 기본 사진 + 저장된 마지막 설정으로 그대로 돕니다.
   ========================================================================== */
(function () {
  'use strict';

  var PROJECT = 'gd27-checkin';
  var API_KEY = 'AIzaSyCajDdfxobtdGQUJDuqMWBQhnorlJe1D_U';
  var BASE = 'https://firestore.googleapis.com/v1/projects/' + PROJECT + '/databases/(default)/documents/';
  var COL = 'goldenbell';
  var CFG_ID = '_gvm_hero_config';
  var PHOTO_PREFIX = '_gvm_hero_photo_';
  var DOC_ROOT = 'projects/' + PROJECT + '/databases/(default)/documents/' + COL + '/';
  var SIGNUP = 'https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=' + API_KEY;
  var REFRESH = 'https://securetoken.googleapis.com/v1/token?key=' + API_KEY;

  var LS = 'gvm_hero_v1';          /* 마지막으로 받은 설정(깜빡임 방지) */
  var LS_AUTH = 'gvm_hero_auth_v1';/* 익명 로그인 토큰 */

  /* 사이트에 원래 들어 있던 기본 사진 21장 — '기본 사진으로 초기화'가 되돌아가는 자리 */
  var DEFAULTS = [
    { src: 'assets/images/gallery/gfocus-stand-group.jpg', srcset: 'assets/images/gallery/gfocus-stand-group-400.jpg 400w, assets/images/gallery/gfocus-stand-group-800.jpg 800w, assets/images/gallery/gfocus-stand-group.jpg 1600w', w: 1600, scene: 'stand', caption: 'STAND 비전 수련회 단체사진', priority: true },
    { src: 'assets/images/gallery/gfocus-prayer-1.jpg', srcset: 'assets/images/gallery/gfocus-prayer-1-400.jpg 400w, assets/images/gallery/gfocus-prayer-1-800.jpg 800w, assets/images/gallery/gfocus-prayer-1.jpg 1600w', w: 1600, scene: 'prayer', caption: '안수 기도', priority: true },
    { src: 'assets/images/gallery/gfocus-worship-panorama.jpg', srcset: 'assets/images/gallery/gfocus-worship-panorama-400.jpg 359w, assets/images/gallery/gfocus-worship-panorama-800.jpg 718w, assets/images/gallery/gfocus-worship-panorama.jpg 1435w', w: 1435, scene: 'worship', caption: '찬양하는 집회 전경', priority: true },
    { src: 'assets/images/gallery/gfocus-lecture-banner.jpg', srcset: 'assets/images/gallery/gfocus-lecture-banner-400.jpg 400w, assets/images/gallery/gfocus-lecture-banner-800.jpg 800w, assets/images/gallery/gfocus-lecture-banner.jpg 1600w', w: 1600, scene: 'lecture', caption: '강당 강의', priority: true },
    { src: 'assets/images/gallery/gfocus-media-team.jpg', srcset: 'assets/images/gallery/gfocus-media-team-400.jpg 359w, assets/images/gallery/gfocus-media-team-800.jpg 718w, assets/images/gallery/gfocus-media-team.jpg 1435w', w: 1435, scene: 'media', caption: '미디어 중계팀', priority: true },
    { src: 'assets/images/gallery/gfocus-counsel-group.jpg', srcset: 'assets/images/gallery/gfocus-counsel-group-400.jpg 400w, assets/images/gallery/gfocus-counsel-group-800.jpg 800w, assets/images/gallery/gfocus-counsel-group.jpg 1600w', w: 1600, scene: 'counsel', caption: '청소년을 위한 무료 상담소 운영', priority: true },
    { src: 'assets/images/gallery/gfocus-counsel-indoor.jpg', srcset: 'assets/images/gallery/gfocus-counsel-indoor-400.jpg 400w, assets/images/gallery/gfocus-counsel-indoor-800.jpg 800w, assets/images/gallery/gfocus-counsel-indoor.jpg 1600w', w: 1600, scene: 'counsel', caption: '무료 상담소 상담 장면', priority: true },
    { src: 'assets/images/gallery/gfocus-counsel-booth.jpg', srcset: 'assets/images/gallery/gfocus-counsel-booth-400.jpg 400w, assets/images/gallery/gfocus-counsel-booth-800.jpg 800w, assets/images/gallery/gfocus-counsel-booth.jpg 1600w', w: 1600, scene: 'counsel', caption: '야외 무료 상담 부스', priority: true },
    { src: 'assets/images/gallery/gfocus-forest-group.jpg', srcset: 'assets/images/gallery/gfocus-forest-group-400.jpg 400w, assets/images/gallery/gfocus-forest-group-800.jpg 800w, assets/images/gallery/gfocus-forest-group.jpg 1120w', w: 1120, scene: 'forest', caption: '숲속 단체사진' },
    { src: 'assets/images/gallery/gfocus-stage-band.jpg', srcset: 'assets/images/gallery/gfocus-stage-band-400.jpg 400w, assets/images/gallery/gfocus-stage-band-800.jpg 800w, assets/images/gallery/gfocus-stage-band.jpg 1600w', w: 1600, scene: 'worship', caption: '무대 밴드 찬양', priority: true },
    { src: 'assets/images/gallery/gfocus-sled-tube.jpg', srcset: 'assets/images/gallery/gfocus-sled-tube-400.jpg 359w, assets/images/gallery/gfocus-sled-tube-800.jpg 718w, assets/images/gallery/gfocus-sled-tube.jpg 1435w', w: 1435, scene: 'sled', caption: '눈썰매장' },
    { src: 'assets/images/gallery/gfocus-party.jpg', srcset: 'assets/images/gallery/gfocus-party-400.jpg 359w, assets/images/gallery/gfocus-party-800.jpg 718w, assets/images/gallery/gfocus-party.jpg 1435w', w: 1435, scene: 'party', caption: '친교 시간' },
    { src: 'assets/images/gallery/gfocus-lecture-christian.jpg', srcset: 'assets/images/gallery/gfocus-lecture-christian-400.jpg 400w, assets/images/gallery/gfocus-lecture-christian-800.jpg 800w, assets/images/gallery/gfocus-lecture-christian.jpg 1600w', w: 1600, scene: 'lecture', caption: '강당 강의', priority: true },
    { src: 'assets/images/gallery/gfocus-band-vocal-1.jpg', srcset: 'assets/images/gallery/gfocus-band-vocal-1-400.jpg 400w, assets/images/gallery/gfocus-band-vocal-1-800.jpg 800w, assets/images/gallery/gfocus-band-vocal-1.jpg 1600w', w: 1600, scene: 'band', caption: '밴드 보컬 연습' },
    { src: 'assets/images/gallery/gfocus-band-drum.jpg', srcset: 'assets/images/gallery/gfocus-band-drum-400.jpg 400w, assets/images/gallery/gfocus-band-drum-800.jpg 800w, assets/images/gallery/gfocus-band-drum.jpg 1600w', w: 1600, scene: 'band', caption: '드럼 연습' },
    { src: 'assets/images/gallery/gfocus-prayer-2.jpg', srcset: 'assets/images/gallery/gfocus-prayer-2-400.jpg 400w, assets/images/gallery/gfocus-prayer-2-800.jpg 800w, assets/images/gallery/gfocus-prayer-2.jpg 1600w', w: 1600, scene: 'prayer', caption: '안수 기도', priority: true },
    { src: 'assets/images/gallery/gfocus-prayer-3.jpg', srcset: 'assets/images/gallery/gfocus-prayer-3-400.jpg 400w, assets/images/gallery/gfocus-prayer-3-800.jpg 800w, assets/images/gallery/gfocus-prayer-3.jpg 1600w', w: 1600, scene: 'prayer', caption: '안수 기도', priority: true },
    { src: 'assets/images/gallery/gfocus-sled-group-1.jpg', srcset: 'assets/images/gallery/gfocus-sled-group-1-400.jpg 400w, assets/images/gallery/gfocus-sled-group-1-800.jpg 800w, assets/images/gallery/gfocus-sled-group-1.jpg 1600w', w: 1600, scene: 'sled', caption: '눈썰매장 단체사진' },
    { src: 'assets/images/gallery/gfocus-sled-group-2.jpg', srcset: 'assets/images/gallery/gfocus-sled-group-2-400.jpg 400w, assets/images/gallery/gfocus-sled-group-2-800.jpg 800w, assets/images/gallery/gfocus-sled-group-2.jpg 1600w', w: 1600, scene: 'sled', caption: '눈썰매장 단체사진' },
    { src: 'assets/images/gallery/gfocus-conference-stand.jpg', srcset: 'assets/images/gallery/gfocus-conference-stand-400.jpg 359w, assets/images/gallery/gfocus-conference-stand-800.jpg 718w, assets/images/gallery/gfocus-conference-stand.jpg 1435w', w: 1435, scene: 'conference', caption: 'STAND 비전컨퍼런스 강의', needsLarge: true },
    { src: 'assets/images/gallery/gfocus-conference-wide.jpg', srcset: 'assets/images/gallery/gfocus-conference-wide-400.jpg 400w, assets/images/gallery/gfocus-conference-wide-800.jpg 800w, assets/images/gallery/gfocus-conference-wide.jpg 1600w', w: 1600, scene: 'conference', caption: '강당 강의 전경', needsLarge: true }
  ];

  var TRANSITIONS = [
    { key: 'mosaic', label: '모자이크', desc: '작은 타일이 대각선으로 물결처럼' },
    { key: 'vstripe', label: '세로빗금', desc: '세로줄이 왼쪽→오른쪽으로' },
    { key: 'hstripe', label: '가로빗금', desc: '가로줄이 위→아래로' },
    { key: 'fade', label: '서서히교환', desc: '두 사진이 겹치며 서서히' }
  ];

  var state = {
    transition: 'mosaic',
    photos: DEFAULTS.slice(),   /* 엔진이 쓰는 모양: {src, srcset, w, caption, scene} */
    custom: false,              /* 관리자가 정한 사진인가 */
    updatedAt: 0,
    loaded: false,
    error: ''
  };

  /* ── 작은 도구 ───────────────────────────────────────── */
  function clone(o) { return JSON.parse(JSON.stringify(o)); }

  function enc(v) {
    if (v === null || v === undefined) return { nullValue: null };
    if (typeof v === 'string') return { stringValue: v };
    if (typeof v === 'boolean') return { booleanValue: v };
    if (typeof v === 'number') return (Math.round(v) === v) ? { integerValue: String(v) } : { doubleValue: v };
    if (Object.prototype.toString.call(v) === '[object Array]') {
      var vals = [], i;
      for (i = 0; i < v.length; i++) vals.push(enc(v[i]));
      return { arrayValue: { values: vals } };
    }
    if (typeof v === 'object') {
      var f = {}, k;
      for (k in v) if (Object.prototype.hasOwnProperty.call(v, k) && v[k] !== undefined) f[k] = enc(v[k]);
      return { mapValue: { fields: f } };
    }
    return { stringValue: String(v) };
  }
  function dec(x) {
    if (!x || typeof x !== 'object') return null;
    if ('nullValue' in x) return null;
    if ('stringValue' in x) return x.stringValue;
    if ('booleanValue' in x) return !!x.booleanValue;
    if ('integerValue' in x) return Number(x.integerValue);
    if ('doubleValue' in x) return Number(x.doubleValue);
    if ('timestampValue' in x) return x.timestampValue;
    if ('arrayValue' in x) {
      var out = [], vals = (x.arrayValue && x.arrayValue.values) || [];
      for (var i = 0; i < vals.length; i++) out.push(dec(vals[i]));
      return out;
    }
    if ('mapValue' in x) {
      var o = {}, fs = (x.mapValue && x.mapValue.fields) || {}, k;
      for (k in fs) if (Object.prototype.hasOwnProperty.call(fs, k)) o[k] = dec(fs[k]);
      return o;
    }
    return null;
  }
  function decFields(fields) {
    var o = {}, k;
    for (k in (fields || {})) if (Object.prototype.hasOwnProperty.call(fields, k)) o[k] = dec(fields[k]);
    return o;
  }

  function jfetch(url, opt) {
    return fetch(url, opt).then(function (r) {
      return r.text().then(function (t) {
        var j = null;
        try { j = t ? JSON.parse(t) : null; } catch (e) { j = null; }
        if (!r.ok) {
          var e = new Error((j && j.error && j.error.message) || ('HTTP ' + r.status));
          e.status = r.status; e.body = j;
          throw e;
        }
        return j;
      });
    });
  }

  /* ── 익명 로그인 (보안 규칙이 로그인한 사용자만 허용) ───── */
  function readAuth() {
    try { return JSON.parse(localStorage.getItem(LS_AUTH) || 'null'); } catch (e) { return null; }
  }
  function writeAuth(a) {
    try { localStorage.setItem(LS_AUTH, JSON.stringify(a)); } catch (e) {}
  }
  function signUp() {
    return jfetch(SIGNUP, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ returnSecureToken: true })
    }).then(function (j) {
      var a = { idToken: j.idToken, refreshToken: j.refreshToken, exp: Date.now() + (Number(j.expiresIn) || 3600) * 1000 };
      writeAuth(a);
      return a.idToken;
    });
  }
  function renew(rt) {
    return jfetch(REFRESH, {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(rt)
    }).then(function (j) {
      var a = { idToken: j.id_token, refreshToken: j.refresh_token || rt, exp: Date.now() + (Number(j.expires_in) || 3600) * 1000 };
      writeAuth(a);
      return a.idToken;
    });
  }
  function token() {
    var a = readAuth();
    if (a && a.idToken && a.exp > Date.now() + 60000) return Promise.resolve(a.idToken);
    if (a && a.refreshToken) {
      return renew(a.refreshToken).catch(function () { return signUp(); });
    }
    return signUp();
  }

  /* ── Firestore 읽기/쓰기 ─────────────────────────────── */
  function getDoc(id, tok) {
    /* batchGet 은 없는 문서를 404 대신 'missing' 으로 돌려준다 — 첫 방문에 콘솔 오류가 남지 않게 */
    return batchGet([id], tok).then(function (rows) { return rows[0] || null; });
  }
  function batchGet(ids, tok) {
    if (!ids.length) return Promise.resolve([]);
    var docs = ids.map(function (id) { return DOC_ROOT + id; });
    return jfetch(BASE + ':batchGet', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
      body: JSON.stringify({ documents: docs })
    }).then(function (rows) {
      var out = [];
      (rows || []).forEach(function (row) {
        if (!row.found) return;
        var name = String(row.found.name || '');
        var id = name.slice(name.lastIndexOf('/') + 1);
        var f = decFields(row.found.fields);
        f.id = id;
        out.push(f);
      });
      return out;
    });
  }
  function patchDoc(id, fields, tok, mask) {
    var names = [];
    for (var k in fields) if (Object.prototype.hasOwnProperty.call(fields, k)) names.push('updateMask.fieldPaths=' + encodeURIComponent(k));
    var body = { fields: {} };
    for (var k2 in fields) if (Object.prototype.hasOwnProperty.call(fields, k2) && fields[k2] !== undefined) body.fields[k2] = enc(fields[k2]);
    return jfetch(BASE + COL + '/' + id + (names.length ? ('?' + names.join('&')) : ''), {
      method: 'PATCH',
      headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
  }

  /* ── 캐시 ───────────────────────────────────────────── */
  function readCache() {
    try {
      var raw = localStorage.getItem(LS);
      if (!raw) return null;
      var c = JSON.parse(raw);
      if (!c || !c.transition) return null;
      return c;
    } catch (e) { return null; }
  }
  function writeCache(c) {
    try { localStorage.setItem(LS, JSON.stringify(c)); return true; }
    catch (e) {
      /* 사진이 커서 자리가 모자라면 사진은 빼고 설정만 남긴다 */
      try { localStorage.setItem(LS, JSON.stringify({ transition: c.transition, custom: c.custom, updatedAt: c.updatedAt, photos: [] })); } catch (e2) {}
      return false;
    }
  }

  /* 저장 모양(문서) → 엔진이 쓰는 사진 목록 */
  function toEnginePhotos(list) {
    var out = [];
    for (var i = 0; i < (list || []).length; i++) {
      var p = list[i];
      if (!p) continue;
      var src = p.url || p.data;
      if (!src) continue;
      out.push({
        id: p.id || ('p' + i),
        src: src,
        srcset: '',
        w: p.w || 1200,
        caption: p.caption || '',
        scene: 'u' + (p.id || i),
        priority: false,
        needsLarge: false,
        url: p.url || '',
        data: p.data || ''
      });
    }
    return out;
  }

  function applyTransition(t) {
    if (!t) return;                  /* 값이 없으면 지금 방식을 그대로 둔다 */
    var ok = false;
    for (var i = 0; i < TRANSITIONS.length; i++) if (TRANSITIONS[i].key === t) ok = true;
    state.transition = ok ? t : 'mosaic';
  }

  /* 관리자 저장본(캐시) — 첫 화면이 깜빡이지 않게 바로 쓴다 */
  function applyCache(c) {
    if (!c) return false;
    applyTransition(c.transition);
    if (c.custom) {
      var list = toEnginePhotos(c.photos || []);
      if (list.length) { state.photos = list; state.custom = true; }
    }
    state.updatedAt = c.updatedAt || 0;
    return true;
  }

  /* ── 불러오기(모든 방문자) ───────────────────────────── */
  var loading = null;
  function load(opts) {
    if (loading && !(opts && opts.force)) return loading;
    loading = token().then(function (tok) {
      return getDoc(CFG_ID, tok).then(function (doc) {
        if (!doc) return null;
        var cfg = doc.fields ? decFields(doc.fields) : doc;
        var photos = cfg.photos || [];
        var needIds = [];
        photos.forEach(function (p) { if (!p.url) needIds.push(PHOTO_PREFIX + p.id); });
        return batchGet(needIds, tok).then(function (rows) {
          var byId = {};
          rows.forEach(function (r) { byId[r.id] = r; });
          var full = photos.map(function (p) {
            var r = byId[PHOTO_PREFIX + p.id];
            return { id: p.id, caption: p.caption || '', url: p.url || '', data: r ? (r.data || '') : '', w: r ? (r.w || 1200) : 1200 };
          });
          return { transition: cfg.transition, photos: full, updatedAt: cfg.updatedAt || 0 };
        });
      });
    }).then(function (remote) {
      state.loaded = true;
      if (!remote) return state;                  /* 아직 관리자가 저장한 적 없음 → 기본 그대로 */
      var wasCustom = state.custom;
      applyTransition(remote.transition);
      var list = toEnginePhotos(remote.photos);
      if (list.length) { state.photos = list; state.custom = true; }
      state.updatedAt = remote.updatedAt || 0;
      writeCache({ transition: state.transition, custom: state.custom, updatedAt: state.updatedAt, photos: remote.photos });
      emit(wasCustom);
      return state;
    }).catch(function (e) {
      state.loaded = true;
      state.error = (e && e.message) || '불러오지 못했습니다';
      emit(false, true);
      return state;
    });
    return loading;
  }

  function emit(hadCustom, failed) {
    try {
      document.dispatchEvent(new CustomEvent('gvhero:update', {
        detail: { transition: state.transition, photos: state.photos, custom: state.custom, failed: !!failed, hadCustom: !!hadCustom }
      }));
    } catch (e) {}
  }

  /* ── 저장(관리자) ───────────────────────────────────── */
  /* payload: { transition, photos: [{id, caption, url, data, w}] } */
  function save(payload) {
    return token().then(function (tok) {
      var stored = payload.photos.map(function (p) {
        return { id: p.id, caption: p.caption || '', url: p.url || '' };
      });
      var cfg = {
        transition: payload.transition,
        photos: stored,
        updatedAt: Date.now(),
        rev: 1
      };
      return patchDoc(CFG_ID, cfg, tok, true).then(function () {
        /* 사진 본문은 문서 하나에 한 장씩 — 1MiB 를 넘지 않게 1200px·JPEG 0.8 로 압축된 값 */
        var jobs = [];
        payload.photos.forEach(function (p) {
          if (p.url || !p.data) return;
          jobs.push(patchDoc(PHOTO_PREFIX + p.id, {
            data: p.data, w: p.w || 1200, h: p.h || 0, updatedAt: Date.now()
          }, tok, true));
        });
        return Promise.all(jobs);
      }).then(function () {
        state.transition = payload.transition;
        var list = toEnginePhotos(payload.photos);
        if (list.length) { state.photos = list; state.custom = true; }
        state.updatedAt = cfg.updatedAt;
        writeCache({ transition: state.transition, custom: true, updatedAt: state.updatedAt, photos: payload.photos });
        emit(true);
        return state;
      });
    });
  }

  /* 기본 사진으로 되돌리기 — 저장하면 모든 방문자가 기본으로 돌아간다 */
  function resetToDefaults() {
    return save({ transition: state.transition, photos: DEFAULTS.map(function (p, i) {
      return { id: 'd' + i, caption: p.caption, url: p.src, w: p.w };
    }) }).then(function () {
      state.photos = DEFAULTS.slice();
      state.custom = false;
      writeCache({ transition: state.transition, custom: false, updatedAt: state.updatedAt, photos: [] });
      return state;
    });
  }

  /* 첫 화면은 캐시(마지막 설정)로 바로 시작한다 */
  applyCache(readCache());

  window.GVHeroStore = {
    PROJECT: PROJECT + '/' + COL,
    CFG_ID: CFG_ID,
    DEFAULTS: DEFAULTS,
    TRANSITIONS: TRANSITIONS,
    state: function () { return state; },
    load: load,
    save: save,
    resetToDefaults: resetToDefaults,
    readCache: readCache,
    writeCache: writeCache
  };
})();
