/* ==========================================================================
   GV청소년선교회 — 웹툰 「빛을 삼킨 소년」
   화 목록·뷰어·이전/다음 화를 이 파일 하나로 그립니다.

   ── 새 화를 올릴 때 (이 배열만 고치면 됩니다) ──────────────────────────
   EPISODES 맨 앞에 한 칸을 더합니다. (맨 앞 = 가장 새 화)

     {
       id: 'ch01',                       // 주소에 붙는 이름 (?ep=ch01). 영문·숫자
       no: '제1화',                       // 화 번호 표기
       title: '금 간 교실과 첫 번째 균열',   // 화 제목
       open: '2026-12-29',               // 공식 공개일 — 이 날짜로 화면 문구가 만들어진다
       date: '2026-12-29',               // 올린 날
       images: [                         // 위에서 아래로 이어 붙일 컷들
         '/assets/toon/ch01/01.jpg',
         '/assets/toon/ch01/02.jpg'
       ]
     }

   images 가 비어 있으면 그 화의 공개일로 '12월 25일 오픈합니다' 화면이 나옵니다.
   문구는 open(없으면 date)에서 자동으로 만들어지므로 손으로 고치지 않습니다.
   컷은 폭 800px 기준으로 올리고, 파일 이름은 01.jpg, 02.jpg 처럼 번호 순서로.
   ========================================================================== */
(function () {
  'use strict';

  var SERIES = {
    title: '빛을 삼킨 소년',
    author: '박재용'
  };

  var EPISODES = [
    {
      id: 'prologue',
      no: '프롤로그',
      tag: 'PROLOGUE',
      title: '잊혀진 왕관과 이어폰 너머의 속삭임',
      open: '2026-12-25',
      date: '2026-12-25',
      images: [
        /* 컷이 나오면 이 자리에 경로를 채웁니다. 예:
           '/assets/toon/prologue-01/01.jpg',
           '/assets/toon/prologue-01/02.jpg' */
      ]
    }
  ];

  var body = document.body;
  var isToon = body.getAttribute('data-page') === 'toon';
  if (!isToon) return;

  var barNo = document.getElementById('barNo');
  var barTitle = document.getElementById('barTitle');
  var view = document.getElementById('viewer');
  var navrow = document.getElementById('epNav');
  var list = document.getElementById('epList');
  var topBtn = document.getElementById('toTop');
  var countEl = document.getElementById('epCount');

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text) n.textContent = text;
    return n;
  }

  function fmtDate(s) {
    var p = String(s || '').split('-');
    if (p.length !== 3) return s || '';
    return p[0] + '. ' + Number(p[1]) + '. ' + Number(p[2]) + '.';
  }

  function isReady(ep) { return !!(ep.images && ep.images.length); }

  /* ---------- 공개일에서 문구를 만든다 ---------- */
  /* open:'2026-12-25' → '12월 25일' / '12월 25일(금)'
     화가 늘어도 각 화의 공개일이 그대로 찍히도록 날짜에서 만듭니다. */
  var WEEK = ['일', '월', '화', '수', '목', '금', '토'];

  function openParts(s) {
    var p = String(s || '').split('-');
    if (p.length !== 3) return null;
    var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
    if (!y || !m || !d) return null;
    return { y: y, m: m, d: d, w: WEEK[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] };
  }

  function openWhen(ep) { return ep.open || ep.date; }

  function openLabel(ep) {            /* 2026-12-25 → 12월 25일 */
    var o = openParts(openWhen(ep));
    return o ? o.m + '월 ' + o.d + '일' : '';
  }

  function openLong(ep) {             /* 2026-12-25 → 12월 25일(금) */
    var o = openParts(openWhen(ep));
    return o ? o.m + '월 ' + o.d + '일(' + o.w + ')' : '';
  }

  function currentId() {
    var q = new URLSearchParams(window.location.search).get('ep');
    for (var i = 0; i < EPISODES.length; i++) {
      if (EPISODES[i].id === q) return q;
    }
    return EPISODES.length ? EPISODES[0].id : '';
  }

  function findEp(id) {
    for (var i = 0; i < EPISODES.length; i++) {
      if (EPISODES[i].id === id) return i;
    }
    return 0;
  }

  /* ---------- 화면 한 화 그리기 ---------- */
  function render(id, push) {
    if (!EPISODES.length) return;
    var idx = findEp(id);
    var ep = EPISODES[idx];

    if (barNo) barNo.textContent = ep.no;
    if (barTitle) barTitle.textContent = ep.title;
    document.title = ep.no + ' ' + ep.title + ' | ' + SERIES.title + ' — GV청소년선교회';

    view.textContent = '';

    /* 화 머리 */
    var head = el('div', 'tw-ephead');
    head.appendChild(el('p', 'tw-ephead__no', ep.no));
    head.appendChild(el('h2', '', ep.title));
    var meta = el('div', 'tw-ephead__meta');
    meta.appendChild(el('span', '', SERIES.title));
    meta.appendChild(el('span', 'dotsep'));
    if (isReady(ep)) {
      meta.appendChild(el('span', '', fmtDate(ep.date)));
      meta.appendChild(el('span', 'dotsep'));
      meta.appendChild(el('span', '', ep.images.length + '컷'));
    } else {
      meta.appendChild(el('span', '', openLabel(ep) + ' 오픈'));
    }
    head.appendChild(meta);
    view.appendChild(head);

    if (isReady(ep)) {
      var wrap = el('div', 'tw-cuts');
      ep.images.forEach(function (src, i) {
        var fig = el('figure', 'tw-cut');
        var img = document.createElement('img');
        img.src = src;
        img.alt = SERIES.title + ' ' + ep.no + ' ' + (i + 1) + '번째 컷';
        img.loading = i < 2 ? 'eager' : 'lazy';
        img.decoding = 'async';
        fig.appendChild(img);
        wrap.appendChild(fig);
      });
      view.appendChild(wrap);
    } else {
      view.appendChild(soonPanel(ep));
    }

    /* 이전 / 다음 — 없는 쪽은 그리지 않는다 */
    var newer = EPISODES[idx - 1];
    var older = EPISODES[idx + 1];
    navrow.textContent = '';
    if (older) navrow.appendChild(navBtn(older, '이전 화', 'prev'));
    if (newer) navrow.appendChild(navBtn(newer, '다음 화', 'next'));
    navrow.hidden = !older && !newer;
    navrow.classList.toggle('is-single', !!older !== !!newer);

    /* 주소만 바꾼다(스크롤은 그대로) */
    if (push && window.history && window.history.replaceState) {
      var url = window.location.pathname + '?ep=' + encodeURIComponent(ep.id);
      window.history.replaceState(null, '', url);
    }

    paintList(idx);
  }

  function soonPanel(ep) {
    var box = el('div', 'tw-soon');
    var bg = el('div', 'tw-soon__bg');
    box.appendChild(bg);
    var inn = el('div', 'tw-soon__in');
    inn.appendChild(el('span', 'tw-soon__tag', (ep.tag || ep.no) + ' · ' + openLabel(ep) + ' 오픈'));
    inn.appendChild(el('h2', '', openLabel(ep) + ' 오픈합니다'));
    var p = el('p', '', '');
    p.innerHTML = '이 화는 ' + openLong(ep) + ' 00:00에 이 자리에 올라갑니다.<br />매주 화·목요일에 새 화가 올라갑니다.';
    inn.appendChild(p);
    inn.appendChild(el('div', 'tw-soon__rule'));
    inn.appendChild(el('p', 'tw-soon__note', '올라오는 날 위에서 아래로 내리며 읽으실 수 있습니다.'));
    box.appendChild(inn);
    return box;
  }

  function navBtn(ep, label, dir) {
    var a = document.createElement('a');
    a.className = 'tw-navrow__btn tw-navrow__btn--' + dir + (ep ? '' : ' is-off');
    a.setAttribute('href', ep ? '?ep=' + encodeURIComponent(ep.id) : '#viewer');
    if (!ep) a.setAttribute('aria-disabled', 'true');
    a.appendChild(el('span', 'tw-navrow__k', label));
    a.appendChild(el('span', 'tw-navrow__t', ep ? ep.no + ' · ' + ep.title : '없습니다'));
    if (ep) {
      a.addEventListener('click', function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
        ev.preventDefault();
        render(ep.id, true);
        scrollToViewer();
      });
    }
    return a;
  }

  /* ---------- 화 목록 ---------- */
  function paintList(current) {
    if (!list) return;
    list.textContent = '';
    EPISODES.forEach(function (ep, i) {
      var a = document.createElement('a');
      a.className = 'tw-ep';
      a.href = '?ep=' + encodeURIComponent(ep.id);
      a.setAttribute('aria-current', i === current ? 'true' : 'false');
      a.appendChild(el('span', 'tw-ep__no', ep.no));

      var bodyEl = el('span', 'tw-ep__body');
      bodyEl.appendChild(el('h3', '', ep.title));
      var m = el('span', 'tw-ep__meta');
      if (isReady(ep)) {
        m.appendChild(el('span', '', fmtDate(ep.date)));
        m.appendChild(el('span', '', ep.images.length + '컷'));
      } else {
        m.appendChild(el('span', '', openLong(ep) + ' 00:00'));
      }
      bodyEl.appendChild(m);
      a.appendChild(bodyEl);

      a.appendChild(el('span', 'tw-badge ' + (isReady(ep) ? 'tw-badge--open' : 'tw-badge--soon'),
        isReady(ep) ? '공개' : openLabel(ep) + ' 오픈'));

      a.addEventListener('click', function (ev) {
        if (ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
        ev.preventDefault();
        render(ep.id, true);
        scrollToViewer();
      });
      list.appendChild(a);
    });
    if (countEl) countEl.textContent = String(EPISODES.length);
  }

  function scrollToViewer() {
    var read = document.getElementById('read');
    if (!read) return;
    var top = read.getBoundingClientRect().top + window.pageYOffset;
    window.scrollTo({ top: top - 0, behavior: 'smooth' });
  }

  /* ---------- 맨 위로 ---------- */
  var topBtns = document.querySelectorAll('[data-top]');
  Array.prototype.forEach.call(topBtns, function (b) {
    b.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  });
  if (topBtn) {
    var onScroll = function () {
      topBtn.classList.toggle('is-on', window.pageYOffset > 520);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* 첫 화면 */
  render(currentId(), false);
})();
