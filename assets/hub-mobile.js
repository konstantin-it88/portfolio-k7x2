/* hub-mobile.js — demo IT HUB: кнопка с меню для телефонов в браузере и в окне «На экран Домой».
   Зачем: на iPhone нет приложения-оболочки, а «Вид как на ПК» и быстрый переход по разделам нужны.
   Повторяет меню приложения Android (HUBAPP_CLAUDE.md §1). Подключается ко всем страницам портала
   одной строкой nginx (sub_filter) — код разделов не меняется.
   Не работает: в приложении demo IT HUB (у него своё меню) и на компьютерах.
   Стили задаются через свойства элементов, без <style> и обработчиков в разметке. */
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  if (ua.indexOf('demoHubApp') !== -1) return;
  var touchMac = ua.indexOf('Macintosh') !== -1 && (navigator.maxTouchPoints || 0) > 1; // iPad
  if (!/iPhone|iPad|iPod|Android/.test(ua) && !touchMac) return;
  if (window.top !== window.self) return;
  if (window.__hubMobile) return;
  window.__hubMobile = true;

  var KEY = 'hub-desktop-view', WIDTH = 'width=1280';
  var desktop = false;
  try { desktop = localStorage.getItem(KEY) === '1'; } catch (e) {}

  /* Вид как на ПК: ширина раскладки 1280 (ровно 1200 нельзя — пороги max-width:1200px в стилях). */
  function fixViewport() {
    if (!desktop) return;
    var list = document.querySelectorAll('meta[name=viewport]');
    for (var i = 0; i < list.length; i++) {
      if (list[i].getAttribute('content') !== WIDTH) list[i].setAttribute('content', WIDTH);
    }
  }
  fixViewport();

  var SECTIONS = [
    ['\u0413\u043b\u0430\u0432\u043d\u0430\u044f', '/index.php', 'M4,11l8,-7l8,7M6,10v9h12v-9'],
    ['\u0412\u0438\u0434\u0435\u043e\u043d\u0430\u0431\u043b\u044e\u0434\u0435\u043d\u0438\u0435', '/video/', 'M4,7.5h10a1,1 0,0 1,1 1v7a1,1 0,0 1,-1 1H4a1,1 0,0 1,-1 -1v-7a1,1 0,0 1,1 -1zM15,11l5,-3v8l-5,-3'],
    ['Backup Center', '/backups/', 'M4,6.5a8,3 0,1 0,16 0a8,3 0,1 0,-16 0M4,6.5v11a8,3 0,0 0,16 0v-11M4,12a8,3 0,0 0,16 0'],
    ['\u041c\u0435\u043d\u0435\u0434\u0436\u0435\u0440 \u043f\u0430\u0440\u043e\u043b\u0435\u0439', '/keyward/', 'M4,15.5a3.5,3.5 0,1 0,7 0a3.5,3.5 0,1 0,-7 0M10,13l9,-9M16,7l3,3'],
    ['\u0421\u0435\u0442\u044c', '/net/', 'M10,4h4v4h-4zM4,16h4v4h-4zM16,16h4v4h-4zM12,8v4M6,16v-4h12v4'],
    ['\u041c\u0430\u0442\u0440\u0438\u0446\u0430 \u0434\u043e\u0441\u0442\u0443\u043f\u043e\u0432', '/access/', 'M12,3l7,3v5c0,4.5 -3,8 -7,10c-4,-2 -7,-5.5 -7,-10V6z'],
    ['IP-\u0442\u0435\u043b\u0435\u0444\u043e\u043d\u0438\u044f', '/phone/', 'M20,3h-2a2,2 0,0 0,-2 2v14a2,2 0,0 0,2 2h2a2,2 0,0 0,2 -2v-14a2,2 0,0 0,-2 -2zM16,4h-11a3,3 0,0 0,-3 3v10a3,3 0,0 0,3 3h11M12,8h-6v3h6zM12,14v.01M9,14v.01M6,14v.01M12,17v.01M9,17v.01M6,17v.01'],
    /* 04.10.2026: вместо раздела «Проблемы» — «Уведомления» (лента), как в меню портала на ПК. */
    ['\u0423\u0432\u0435\u0434\u043e\u043c\u043b\u0435\u043d\u0438\u044f', '/notify.php?tab=feed', 'M6,16v-5a6,6 0,0 1,12 0v5l2,2H4zM10,20a2,2 0,0 0,4 0'],
    /* ADDR-MENU v1 (12.12.2026): «Адресная книга» — раздел /contacts/ (проект ADDR), у всех вошедших. */
    ['\u0410\u0434\u0440\u0435\u0441\u043d\u0430\u044f\u0020\u043a\u043d\u0438\u0433\u0430', '/contacts/', 'M7,3h10a2,2 0,0 1,2 2v14a2,2 0,0 1,-2 2H7a2,2 0,0 1,-2 -2V5a2,2 0,0 1,2 -2zM9.4,10a2.6,2.6 0,1 0,5.2 0a2.6,2.6 0,1 0,-5.2 0M8.5,16.5c.7,-1.6 2,-2.4 3.5,-2.4s2.8,.8 3.5,2.4M3,7h2M3,12h2M3,17h2']
  ];
  var IC_DESKTOP = 'M4,4.5h16a1,1 0,0 1,1 1v9.5a1,1 0,0 1,-1 1H4a1,1 0,0 1,-1 -1V5.5a1,1 0,0 1,1 -1zM8.5,20h7M12,16v4';
  var IC_RELOAD = 'M20,12a8,8 0,1 1,-2.6 -5.9M20,4v5h-5';
  var IC_MENU = 'M5,7h14M5,12h14M5,17h14', IC_CLOSE = 'M6,6l12,12M18,6l-12,12';
  var NS = 'http://www.w3.org/2000/svg';

  function icon(path, color, size, width) {
    var s = document.createElementNS(NS, 'svg');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
    s.setAttribute('fill', 'none'); s.setAttribute('stroke', color); s.setAttribute('stroke-width', width || '1.8');
    s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round');
    s.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(NS, 'path'); p.setAttribute('d', path); s.appendChild(p);
    s.style.flex = 'none'; s.style.display = 'block';
    return s;
  }
  function css(el, o) { for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) el.style[k] = o[k]; return el; }
  function current() {
    var p = location.pathname;
    for (var i = 1; i < SECTIONS.length; i++) if (p.indexOf(SECTIONS[i][1].split('?')[0]) === 0) return i;
    return (p === '/' || p === '/index.php') ? 0 : -1;
  }

  var root, fab, card, open = false;

  /* Страница в «Виде как на ПК» уменьшена под экран — кнопку увеличиваем во столько же раз. */
  function scale() {
    var k = (window.innerWidth || 1) / (Math.min(screen.width, window.innerWidth) || 1);
    if (!(k > 1)) k = 1;
    if (k > 5) k = 5;
    return k;
  }
  function place() {
    if (!root) return;
    var k = scale();
    css(root, { transform: 'scale(' + k + ')', right: (14 * k) + 'px', bottom: 'calc(' + (14 * k) + 'px + env(safe-area-inset-bottom, 0px))' });
  }

  function row(path, label, colors, selected, trailing, action) {
    var b = document.createElement('button');
    b.type = 'button';
    css(b, { display: 'flex', alignItems: 'center', gap: '12px', width: '100%', minHeight: '44px', padding: '0 14px',
      border: '0', margin: '0', background: selected ? colors.selBg : 'transparent', color: selected ? colors.sel : colors.text,
      font: '15px/1.2 -apple-system, "Segoe UI", Roboto, sans-serif', textAlign: 'left', cursor: 'pointer',
      WebkitTapHighlightColor: 'transparent', borderRadius: '0' });
    b.appendChild(icon(path, selected ? colors.sel : colors.dim, '20'));
    var t = document.createElement('span'); t.textContent = label; css(t, { flex: '1 1 auto', whiteSpace: 'nowrap' });
    b.appendChild(t);
    if (trailing) b.appendChild(trailing);
    b.addEventListener('click', function (e) { e.stopPropagation(); close(); action(); });
    return b;
  }
  function divider(color) { return css(document.createElement('div'), { height: '1px', margin: '4px 0', background: color }); }
  function toggle(on, colors) {
    var tr = css(document.createElement('span'), { position: 'relative', flex: 'none', width: '34px', height: '20px',
      borderRadius: '10px', background: on ? '#ffd400' : colors.line });
    tr.appendChild(css(document.createElement('span'), { position: 'absolute', top: '2px', left: on ? '16px' : '2px',
      width: '16px', height: '16px', borderRadius: '50%', background: on ? '#17171e' : colors.dim }));
    return tr;
  }

  function build() {
    var light = document.documentElement.getAttribute('data-theme') === 'light';
    var c = light
      ? { panel: '#ffffff', line: '#dfe5ea', text: '#252a31', dim: '#5f738c', selBg: '#e8edf1', sel: '#8a6d00' }
      : { panel: '#303038', line: '#44444c', text: '#e8e8ea', dim: '#97979b', selBg: '#3c3c42', sel: '#ffd400' };   // цвета портала (THEME-BEE)
    var el = css(document.createElement('div'), { position: 'absolute', right: '0', bottom: '62px', width: '236px',
      padding: '6px 0', background: c.panel, border: '1px solid ' + c.line, borderRadius: '14px', overflow: 'hidden',
      boxSizing: 'border-box', boxShadow: '0 12px 32px rgba(0,0,0,.32)' });
    el.setAttribute('role', 'menu');
    el.appendChild(row(IC_DESKTOP, '\u0412\u0438\u0434 \u043a\u0430\u043a \u043d\u0430 \u041f\u041a', c, false, toggle(desktop, c), function () {
      try { localStorage.setItem(KEY, desktop ? '0' : '1'); } catch (e) {}
      location.reload();
    }));
    el.appendChild(divider(c.line));
    var cur = current();
    SECTIONS.forEach(function (s, i) {
      el.appendChild(row(s[2], s[0], c, i === cur, null, function () { location.href = s[1]; }));
    });
    el.appendChild(divider(c.line));
    el.appendChild(row(IC_RELOAD, '\u041e\u0431\u043d\u043e\u0432\u0438\u0442\u044c', c, false, null, function () { location.reload(); }));
    return el;
  }
  function setFabIcon(path) {
    while (fab.firstChild) fab.removeChild(fab.firstChild);
    fab.appendChild(icon(path, '#17171e', '24', '2'));
  }
  function close() {
    if (!open) return;
    open = false;
    if (card && card.parentNode) card.parentNode.removeChild(card);
    card = null; setFabIcon(IC_MENU); fab.setAttribute('aria-expanded', 'false');
  }
  function show() {
    open = true; card = build(); root.appendChild(card);
    setFabIcon(IC_CLOSE); fab.setAttribute('aria-expanded', 'true');
  }

  function init() {
    fixViewport();
    if (root || !document.body) return;
    root = css(document.createElement('div'), { position: 'fixed', zIndex: '2147483000', width: '52px', height: '52px',
      transformOrigin: '100% 100%' });
    root.id = 'hub-mobile-menu';
    fab = css(document.createElement('button'), { width: '52px', height: '52px', borderRadius: '50%', border: '0', padding: '0',
      background: '#ffd400', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
      boxShadow: '0 4px 14px rgba(0,0,0,.35)', WebkitTapHighlightColor: 'transparent' });
    fab.type = 'button'; fab.setAttribute('aria-label', '\u041c\u0435\u043d\u044e'); fab.setAttribute('aria-expanded', 'false');
    setFabIcon(IC_MENU);
    fab.addEventListener('click', function (e) { e.stopPropagation(); if (open) close(); else show(); });
    root.appendChild(fab);
    document.body.appendChild(root);
    place();
    document.addEventListener('click', function (e) { if (open && !root.contains(e.target)) close(); }, true);
    window.addEventListener('resize', place);
    window.addEventListener('orientationchange', function () { setTimeout(place, 300); });
    /* Пока открыта клавиатура, кнопка не должна закрывать поле ввода. */
    document.addEventListener('focusin', function (e) {
      var t = e.target && e.target.tagName;
      if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') { close(); root.style.display = 'none'; }
    });
    document.addEventListener('focusout', function () { root.style.display = ''; });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
  window.addEventListener('load', function () { fixViewport(); place(); });
})();
