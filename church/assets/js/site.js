/* 글로벌비전교회 새 홈페이지 — 2026.12 */
(function () {
  'use strict';

  // ---- header scroll state ----
  var hdr = document.querySelector('.hdr');
  var isHome = document.body.classList.contains('is-home');
  if (hdr) {
    var onScroll = function () {
      if (window.scrollY > 24) {
        hdr.classList.add('is-scrolled');
        hdr.classList.add('is-solid');
      } else {
        hdr.classList.remove('is-scrolled');
        hdr.classList.remove('is-solid');
      }
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ---- mobile drawer ----
  var drawer = document.querySelector('.drawer');
  var openBtn = document.querySelector('.burger');
  var closeBtn = document.querySelector('.drawer__close');
  var bg = document.querySelector('.drawer__bg');
  function setDrawer(open) {
    if (!drawer) return;
    drawer.classList.toggle('is-open', open);
    document.body.style.overflow = open ? 'hidden' : '';
    if (openBtn) openBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (openBtn) openBtn.addEventListener('click', function () { setDrawer(true); });
  if (closeBtn) closeBtn.addEventListener('click', function () { setDrawer(false); });
  if (bg) bg.addEventListener('click', function () { setDrawer(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') setDrawer(false);
  });

  // ---- hero slider ----
  var hero = document.querySelector('.hero');
  if (hero) {
    var slides = Array.prototype.slice.call(hero.querySelectorAll('.hero__slide'));
    var copies = Array.prototype.slice.call(hero.querySelectorAll('.hero__copy'));
    var dots = Array.prototype.slice.call(hero.querySelectorAll('.hero__dots button'));
    var numEl = hero.querySelector('.hero__num b');
    var idx = 0;
    var timer = null;
    var DUR = 6500;          // 자동 전환 간격 (유지)
    var FADE = 1100;         // 배경 크로스페이드 (CSS 1.1s와 맞춤)
    var EXIT = 650;          // 문구가 나가는 시간 (0.55s + 여유)
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var hideDelay = reduce ? 0 : FADE;
    var exitDelay = reduce ? 0 : EXIT;

    function show(n) {
      var next = (n + slides.length) % slides.length;
      if (next === idx && slides[idx].classList.contains('is-top')) {
        restart();
        return;
      }
      var prev = idx;
      idx = next;

      // 배경: 이전 사진은 그 아래에 그대로 둔 채 새 사진이 위에서 서서히 덮는다
      slides.forEach(function (s, i) {
        if (i === idx) {
          clearTimeout(s._hideT);
          s.classList.add('is-active', 'is-top');
        } else {
          s.classList.remove('is-top');
          if (i === prev) {
            s.classList.add('is-active');
            clearTimeout(s._hideT);
            s._hideT = setTimeout(function () {
              if (!s.classList.contains('is-top')) s.classList.remove('is-active');
            }, hideDelay);
          } else {
            s.classList.remove('is-active');
          }
        }
      });

      // 문구: 나가는 세트는 위로 살짝 오르며 사라지고, 새 세트는 줄별로 차례로 올라온다
      copies.forEach(function (c, i) {
        clearTimeout(c._t);
        if (i === idx) {
          c.classList.remove('is-leaving');
          c.classList.add('is-active');
        } else {
          if (c.classList.contains('is-active')) {
            c.classList.remove('is-active');
            c.classList.add('is-leaving');
            c._t = setTimeout(function () { c.classList.remove('is-leaving'); }, exitDelay);
          } else {
            c.classList.remove('is-leaving');
          }
        }
      });

      dots.forEach(function (d, i) {
        d.classList.toggle('is-active', i === idx);
        d.setAttribute('aria-current', i === idx ? 'true' : 'false');
      });
      if (numEl) numEl.textContent = String(idx + 1).padStart(2, '0');
      restart();
    }
    function restart() {
      if (timer) clearTimeout(timer);
      // 문구 등장(스태거 480ms + 0.95s)이 끝나기 전에는 넘어가지 않도록 간격을 보장한다
      timer = setTimeout(function () { show(idx + 1); }, Math.max(DUR, reduce ? 0 : 2300));
    }
    dots.forEach(function (d, i) {
      d.addEventListener('click', function () { show(i); });
    });
    var prevBtn = hero.querySelector('.hero__prev');
    var nextBtn = hero.querySelector('.hero__next');
    if (prevBtn) prevBtn.addEventListener('click', function () { show(idx - 1); });
    if (nextBtn) nextBtn.addEventListener('click', function () { show(idx + 1); });
    // pause when tab hidden
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (timer) clearTimeout(timer); }
      else restart();
    });
    restart();
  }


  // ---- 신앙 문서 따라오는 배너 ----
  var creedbar = document.getElementById('creedbar');
  if (creedbar) {
    var cTab = document.getElementById('creedbarTab');
    var cClose = document.getElementById('creedbarClose');
    try { if (window.localStorage.getItem('creedbarClosed') === '1') creedbar.style.display = 'none'; } catch (e) {}
    if (cClose) cClose.addEventListener('click', function () {
      creedbar.style.display = 'none';
      try { window.localStorage.setItem('creedbarClosed', '1'); } catch (e) {}
    });
    if (cTab) cTab.addEventListener('click', function () {
      var open = creedbar.classList.toggle('is-open');
      cTab.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && creedbar.classList.contains('is-open')) {
        creedbar.classList.remove('is-open');
        if (cTab) cTab.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ---- reveal on scroll ----
  var revealEls = document.querySelectorAll('.reveal');
  if (revealEls.length) {
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.classList.add('is-in');
            io.unobserve(en.target);
          }
        });
      }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
      revealEls.forEach(function (el) { io.observe(el); });
    } else {
      revealEls.forEach(function (el) { el.classList.add('is-in'); });
    }
  }

  // ---- current year in footer ----
  var y = document.querySelector('[data-year]');
  if (y) y.textContent = String(new Date().getFullYear());
})();
