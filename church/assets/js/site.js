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
        if (isHome) hdr.classList.add('is-solid');
      } else {
        hdr.classList.remove('is-scrolled');
        if (isHome) hdr.classList.remove('is-solid');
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
    var DUR = 6500;
    function show(n) {
      idx = (n + slides.length) % slides.length;
      slides.forEach(function (s, i) { s.classList.toggle('is-active', i === idx); });
      copies.forEach(function (s, i) { s.classList.toggle('is-active', i === idx); });
      dots.forEach(function (d, i) {
        d.classList.toggle('is-active', i === idx);
        d.setAttribute('aria-current', i === idx ? 'true' : 'false');
      });
      if (numEl) numEl.textContent = String(idx + 1).padStart(2, '0');
      restart();
    }
    function restart() {
      if (timer) clearTimeout(timer);
      timer = setTimeout(function () { show(idx + 1); }, DUR);
    }
    dots.forEach(function (d, i) {
      d.addEventListener('click', function () { show(i); });
    });
    var prev = hero.querySelector('.hero__prev');
    var next = hero.querySelector('.hero__next');
    if (prev) prev.addEventListener('click', function () { show(idx - 1); });
    if (next) next.addEventListener('click', function () { show(idx + 1); });
    // pause when tab hidden
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (timer) clearTimeout(timer); }
      else restart();
    });
    show(0);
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
