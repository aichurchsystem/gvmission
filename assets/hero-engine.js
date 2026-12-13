/* ==========================================================================
   히어로 사진 전환 엔진 — 모자이크 · 세로빗금 · 가로빗금 · 서서히교환
   (2026-12-13 목사님 지시: "관리자가 사진을 변경가능하게해줘 그리고 사진전환을
    선택하게해줘 모자이크, 세로빗금, 가로빗금, 서서히교환")

   · 홈(index.html)의 히어로 칸과, 관리자(admin.html)의 미리보기 상자가 같은 엔진을 씁니다.
   · 사진을 통째로 겹쳐 흐리는 대신, 칸을 잘게 나눠 새 사진을 차례로 끼워 넣습니다.
   · reveal(cellEl, imgEl, mode, durationMs, still)
       mode: 'mosaic'(대각선 타일) · 'vstripe'(세로빗금) · 'hstripe'(가로빗금)
       돌려 주는 Promise 는 다 그린 canvas 를 넘기고(null 이면 그릴 수 없음),
       부르는 쪽이 사진을 is-active 로 바꾼 뒤 canvas 를 떼면 됩니다.
     crossFade(nxt, cur, ms) — '서서히교환'(크로스페이드)
   ========================================================================== */
(function () {
  'use strict';

  var TILE_FADE_MS = 300;      /* 타일 하나가 자기 자리에서 새 사진 색으로 바뀌는 시간 */
  var TILE_PX = 15;            /* 타일 한 변 목표 크기(CSS px) */
  var MAX_TILES = 1200;        /* 칸 하나의 타일 상한 (성능 안전판) */
  var STRIPE_FADE_MS = 350;    /* 빗금 한 줄이 새 사진으로 차는 시간 */
  var V_STRIPE_PX = 11;        /* 세로빗금 한 줄 목표 너비 */
  var H_STRIPE_PX = 10;        /* 가로빗금 한 줄 목표 높이 */

  var DURATION = { mosaic: 2800, vstripe: 2400, hstripe: 2400, fade: 1800 };

  /* object-position 한 칸 → 여백(px). box = 칸 크기 - 사진 크기 */
  function offsetOf(v, box) {
    v = String(v || '50%');
    if (v === 'left' || v === 'top') return 0;
    if (v === 'center') return box * 0.5;
    if (v === 'right' || v === 'bottom') return box;
    if (v.indexOf('%') >= 0) return box * (parseFloat(v) / 100);
    var n = parseFloat(v);            /* px 값은 그대로 */
    return isFinite(n) ? n : box * 0.5;
  }

  /* 칸과 오프스크린 그림판을 준비한다. 그릴 수 없으면 null */
  function prepare(cellEl, imgEl, fadeMs) {
    var W = cellEl.clientWidth, H = cellEl.clientHeight;
    var nw = imgEl.naturalWidth, nh = imgEl.naturalHeight;
    if (!W || !H || !nw || !nh) return null;

    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var cs = window.getComputedStyle(imgEl);

    /* 칸의 img 와 똑같이 보이도록 object-fit:cover · object-position 을 따라 계산 */
    var scale = Math.max(W / nw, H / nh);
    var dw = nw * scale, dh = nh * scale;
    var opBits = String(cs.objectPosition || '50% 50%').replace(/\s+/g, ' ').split(' ');
    var ox = offsetOf(opBits[0], W - dw);
    var oy = offsetOf(opBits.length > 1 ? opBits[1] : '50%', H - dh);

    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    canvas.className = 'mosaic__tiles';
    var ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
    /* 칸 위에만 얹히도록 — 사이트 CSS 가 없어도 레이아웃을 흔들지 않게 인라인으로도 지정 */
    canvas.style.position = 'absolute';
    canvas.style.left = '0';
    canvas.style.top = '0';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.zIndex = '2';
    canvas.style.pointerEvents = 'none';
    canvas.style.borderRadius = 'inherit';
    /* 칸 사진에 걸린 필터(색 보정)가 있으면 타일에도 똑같이 */
    if (cs.filter && cs.filter !== 'none') canvas.style.filter = cs.filter;
    cellEl.appendChild(canvas);

    /* 새 사진을 칸과 꼭 같은 크기·위치로 한 번만 그려 둔다(object-fit:cover 와 같은 계산).
       조각은 이 그림에서 1:1 로 떠 오기만 하므로, srcset 이 고른 파일의 실제 픽셀 크기가
       달라도(자연 크기 값이 밀도 보정되어도) 화면과 어긋나지 않는다. */
    var off = document.createElement('canvas');
    off.width = canvas.width;
    off.height = canvas.height;
    var octx = off.getContext('2d');
    if (!octx) { cellEl.removeChild(canvas); return null; }
    octx.imageSmoothingEnabled = true;
    if ('imageSmoothingQuality' in octx) octx.imageSmoothingQuality = 'high';
    octx.drawImage(imgEl, ox * dpr, oy * dpr, dw * dpr, dh * dpr);

    return {
      W: W, H: H, dpr: dpr, canvas: canvas, ctx: ctx, off: off,
      fadeMs: Math.min(fadeMs, 1e6), durationMs: 0
    };
  }

  /* 조각(rect)들을 시간표대로 차례로 채운다
     · mosaic 타일: 자기 자리에서 짧게 페이드
     · 빗금: 줄 방향과 직각으로 '채워지듯' 스윕 (경계가 또렷하게) */
  function run(P, rects, still) {
    var ctx = P.ctx, off = P.off, fadeMs = P.fadeMs, durationMs = P.durationMs;
    rects.sort(function (a, b) { return a.at - b.at; });

    function clearArea(x0, y0, x1, y1) { ctx.clearRect(x0, y0, x1 - x0, y1 - y0); }

    function draw(r, alpha, frac) {
      var w = r.x1 - r.x0, h = r.y1 - r.y0;
      if (w <= 0 || h <= 0) return;
      if (r.sweep) {
        /* 줄이 채워지는 중 — 아직 안 찬 쪽은 옛 사진이 그대로 보이게 투명으로 둔다 */
        frac = frac === undefined ? 1 : Math.max(0, Math.min(1, frac));
        if (frac <= 0) { clearArea(r.x0, r.y0, r.x1, r.y1); return; }
        if (r.sweep === 'down') {
          var hh = Math.max(1, Math.round(h * frac));
          clearArea(r.x0, r.y0, r.x1, r.y0 + hh);
          ctx.drawImage(off, r.x0, r.y0, w, hh, r.x0, r.y0, w, hh);
        } else {
          var ww = Math.max(1, Math.round(w * frac));
          clearArea(r.x0, r.y0, r.x0 + ww, r.y1);
          ctx.drawImage(off, r.x0, r.y0, ww, h, r.x0, r.y0, ww, h);
        }
        return;
      }
      /* 이 자리만 지우고 현재 투명도로 다시 그린다 → 옛 사진 위에서 정확한 페이드 */
      clearArea(r.x0, r.y0, r.x1, r.y1);
      if (alpha < 1) ctx.globalAlpha = alpha;
      ctx.drawImage(off, r.x0, r.y0, w, h, r.x0, r.y0, w, h);
      if (alpha < 1) ctx.globalAlpha = 1;
    }

    /* 채워지는 진행률 — 처음 빠르고 끝에서 천천히(부드럽게 멎도록) */
    function sweepFrac(r, el) {
      var p = fadeMs > 0 ? (el - r.at) / fadeMs : 1;
      if (p < 0) p = 0;
      if (p > 1) p = 1;
      return p;   /* 줄마다 같은 속도로 — 이웃 줄과 높낮이가 고르게 보이도록 */
    }

    return new Promise(function (resolve) {
      var i = 0, n = rects.length, t0 = 0, done = false, active = [];
      function finish() {
        if (done) return;
        done = true;
        resolve(P.canvas);
      }
      /* still(0~1): 미리보기·검수용 — 그 진행 지점까지만 그리고 멈춘 한 장면 */
      if (typeof still === 'number') {
        var upto = still * durationMs, ridx;
        for (ridx = 0; ridx < n && rects[ridx].at <= upto; ridx += 1) {
          var rr = rects[ridx];
          var tprog = fadeMs ? Math.min(1, (upto - rr.at) / fadeMs) : 1;
          if (rr.sweep) draw(rr, 1, sweepFrac(rr, upto));
          else draw(rr, 1 - Math.pow(1 - tprog, 3));
        }
        finish();
        return;
      }
      function step(ts) {
        if (done) return;
        if (!t0) t0 = ts;
        var el = ts - t0;
        while (i < n && rects[i].at <= el) { active.push(rects[i]); i += 1; }
        var keep = [], j, r, a;
        for (j = 0; j < active.length; j += 1) {
          r = active[j];
          a = fadeMs > 0 ? (el - r.at) / fadeMs : 1;
          if (a >= 1) { if (r.sweep) draw(r, 1, 1); else draw(r, 1); }
          else if (r.sweep) { draw(r, 1, sweepFrac(r, el)); keep.push(r); }
          else { draw(r, 1 - Math.pow(1 - a, 3)); keep.push(r); }  /* 빠르게 새 색으로 */
        }
        active = keep;
        if (i < n || active.length) window.requestAnimationFrame(step);
        else finish();
      }
      window.requestAnimationFrame(step);
      /* 탭이 가려지거나 rAF 가 멈춰도 끝나게 — 남은 조각을 한 번에 채운다 */
      window.setTimeout(function () {
        if (done) return;
        while (i < n) { if (rects[i].sweep) draw(rects[i], 1, 1); else draw(rects[i], 1); i += 1; }
        for (var j = 0; j < active.length; j += 1) {
          if (active[j].sweep) draw(active[j], 1, 1); else draw(active[j], 1);
        }
        active = [];
        finish();
      }, durationMs + 900);
    });
  }

  /* 칸을 작은 타일 수백 개로 나눠 대각선으로 물결처럼 채운다 (모자이크) */
  function mosaicRects(P, pattern) {
    var W = P.W, H = P.H, dpr = P.dpr;
    var maxTiles = window.innerWidth <= 900 ? 600 : MAX_TILES;
    var t = Math.max(TILE_PX, Math.sqrt((W * H) / maxTiles));
    var cols = Math.max(4, Math.min(64, Math.round(W / t)));
    var rows = Math.max(3, Math.min(40, Math.round(H / t)));

    /* 타일 경계를 기기 픽셀에 맞춰 잘라 실금이 생기지 않게 */
    var xe = [], ye = [], c, r, k;
    for (k = 0; k <= cols; k++) xe.push(Math.round((k * W * dpr) / cols));
    for (k = 0; k <= rows; k++) ye.push(Math.round((k * H * dpr) / rows));

    var out = [];
    var diag = Math.sqrt(W * W + H * H) / 2;
    for (r = 0; r < rows; r++) {
      for (c = 0; c < cols; c++) {
        var bx = (xe[c] + xe[c + 1]) / 2 / dpr;   /* 타일 중심 (CSS px) */
        var by = (ye[r] + ye[r + 1]) / 2 / dpr;
        var key;
        if (pattern === 'scatter') {
          key = Math.random();
        } else if (pattern === 'radial') {
          var dx = (bx / W - 0.5) * W, dy = (by / H - 0.5) * H;
          key = Math.sqrt(dx * dx + dy * dy) / diag;    /* 가운데 0 → 가장자리 1 */
        } else {
          /* 대각선: 왼쪽 위 → 오른쪽 아래로 흐르는 띠 */
          key = 0.5 * (c / Math.max(1, cols - 1)) + 0.5 * (r / Math.max(1, rows - 1));
          key += (Math.random() - 0.5) * 0.05;
        }
        if (key < 0) key = 0;
        if (key > 1) key = 1;
        out.push({ c: c, r: r, at: key * Math.max(0, P.durationMs - P.fadeMs),
          x0: xe[c], x1: xe[c + 1], y0: ye[r], y1: ye[r + 1] });
      }
    }
    return out;
  }

  /* 빗금 — 세로줄은 왼쪽→오른쪽, 가로줄은 위→아래로 한 줄씩 새 사진으로 찬다 */
  function stripeRects(P, axis) {
    var span = axis === 'x' ? P.canvas.width : P.canvas.height;
    var across = axis === 'x' ? P.canvas.height : P.canvas.width;
    var target = axis === 'x' ? V_STRIPE_PX : H_STRIPE_PX;
    var cssSpan = axis === 'x' ? P.W : P.H;
    var n = Math.round(cssSpan / target);
    n = Math.max(8, Math.min(40, n));
    /* 좁은 칸(모바일)에서도 줄이 너무 촘촘하지 않게 */
    if (axis === 'x') n = Math.max(9, n);

    var edges = [], i;
    for (i = 0; i <= n; i++) edges.push(Math.round((i * span) / n));

    var total = P.durationMs, fade = P.fadeMs;
    var stagger = n > 1 ? Math.max(16, (total - fade) / (n - 1)) : 0;
    var out = [];
    for (i = 0; i < n; i++) {
      var a = edges[i], b = edges[i + 1];
      if (b - a <= 0) continue;
      out.push(axis === 'x'
        ? { at: i * stagger, x0: a, x1: b, y0: 0, y1: across, sweep: 'down' }
        : { at: i * stagger, x0: 0, x1: across, y0: a, y1: b, sweep: 'right' });
    }
    return out;
  }

  /* 모드 하나로 새 사진을 칸 위에 그려 준다 */
  function reveal(cellEl, imgEl, mode, durationMs, still) {
    var dur = durationMs || DURATION[mode] || DURATION.mosaic;
    var isBar = mode === 'vstripe' || mode === 'hstripe';
    var P = prepare(cellEl, imgEl, isBar ? STRIPE_FADE_MS : TILE_FADE_MS);
    if (!P) return Promise.resolve(null);
    P.durationMs = dur;
    var rects;
    if (mode === 'vstripe') rects = stripeRects(P, 'x');
    else if (mode === 'hstripe') rects = stripeRects(P, 'y');
    else rects = mosaicRects(P, mode === 'scatter' || mode === 'radial' ? mode : 'diagonal');
    return run(P, rects, still);
  }

  /* 서서히교환 — CSS 크로스페이드 (새 사진을 위에 겹쳐 천천히 밝힌다) */
  function crossFade(nxt, cur, ms) {
    ms = ms || DURATION.fade;
    return new Promise(function (resolve) {
      nxt.style.transition = 'opacity ' + ms + 'ms ease';
      nxt.style.zIndex = '2';
      nxt.classList.add('is-top');           /* opacity 1 로 — 위 transition 시간만큼 천천히 */
      window.setTimeout(function () {
        if (cur && cur !== nxt) {
          cur.classList.remove('is-active');
          cur.classList.remove('is-top');
          cur.style.zIndex = '1';
        }
        nxt.classList.remove('is-top');
        nxt.classList.add('is-active');
        nxt.style.transition = 'none';
        resolve();
      }, ms);
    });
  }

  window.GVHeroFX = {
    DURATION: DURATION,
    TILE_FADE_MS: TILE_FADE_MS,
    reveal: reveal,
    crossFade: crossFade
  };
})();
