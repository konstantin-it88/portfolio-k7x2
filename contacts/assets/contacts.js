/* contacts.js — Адресная книга. Метка: CONTACTS-JS v1.9k (12.12.2026, проект ADDR; v1.9k — раздел «Скрытые (ИТ)» назван «Служебные учётки» (оператор); v1.9j — «Скрытые (ИТ)» не попадают в «Проверку»; v1.9i — «Подтвердить запись» в карточке и «Подтвердить все» в «Проверке», состояние задачи SRV296; v1.9h — телефония главнее AD: расхождения (нет в AD / другой / несколько / у другого / только служебный) с действиями — записать, исправить, выбрать, переназначить; v1.9g — «номер не записан в AD» (номер есть в телефонии, в AD пусто): в «Проверке» и кнопка «Записать в AD» — ставит в очередь, пишет задание на SRV296 после «да» оператора; v1.9f — свои окна подтверждения в стиле портала вместо системных confirm/alert/prompt; номер «из телефонии»; v1.9e — «Привязать к AD по логину» в карточке ручного контакта; сверка ФИО без ь/ъ (Бауыржан = Каримова); v1.9d — сверка ручных контактов: есть ли в телефонии (по номеру или ФИО), похожий сотрудник AD (опечатка в ФИО) с кнопкой «Объединить»; v1.9b — «Настройки» для ИТ (правила «Проверки», сроки, почта-исключения SRV03, пароли, Outlook) без кода; записи без номера и без почты в «Проверку» не попадают; буквы-разделители не липнут к шапке; казахские буквы в алфавите; v1.9 — «Настройка Outlook» для ИТ: почта Hoster.kz + книга PC0263, копирование по строкам, пароли по кнопке (в журнал); v1.8h — вид задаёт пункт меню («Все контакты» — список, «По подразделениям» — по отделам), переключатель «Список / По отделам» убран; «дубль сотрудника AD» только для записей книги (скрытые «второй пароль» — не дубль); v1.8f — сверка «нет в AD» в «Проверке» (ручные/скрытые, не служебные): «Проверен, работает» / «Уволен → в архив»; v1.8d — ровные колонки, дубли «ручной = сотрудник AD» в «Проверке» и кнопка «Объединить», липкая буква под шапкой без просвета; v1.8c — «скопировать почту» рядом с адресом; v1.8b — заметный отклик на «скопировать» (значок → галочка, всплывающая надпись у кнопки); для AddrBook колонка «Пароль» в таблице (показать на 20 с / скопировать / задать прямо в строке) вместо значка-ключа; v1.8 — пароли: своя форма (логин, показать, генератор), кто менял/смотрел, 5 прежних с возвратом, автоскрытие 20 с и очистка буфера 30 с, экран «Пароли»; спокойный вид: значок типа вместо цветных инициалов, должность под ФИО, плотные строки, номер копируется щелчком, действия при наведении, буквы-разделители вместо алфавитной полосы, без лишних переключателей; v1.6 — фильтры отдела/вида действуют во всех разделах и сбрасываются при смене раздела, счётчики по разделу, «ещё нашлось в других разделах», Excel в шапке; v1.1 — колонки фиксированной ширины, «Проверка» без «нет почты»; v1.2 — ручные контакты «Прочие»; v1.3 — «Скрытые (ИТ)», «Архив», пароли).
   Поиск по мере ввода (ФИО, номер, должность, почта; ё=е; неверная раскладка), фильтры, вид «Список / По отделам»,
   алфавит, карточка сбоку (позвонить, написать, копировать, vCard, коллеги), избранное, «в книге» (AddrBook),
   «Проверка», журнал, выгрузка .xlsx без библиотек. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var D = null, ROWS = [], VIEW = [], S = { menu: 'all', chip: 'all', dept: '', q: '', view: 'list', sort: 'fio', dir: 1, letter: '', sel: '' };
  // v1.8h: вид не запоминается — его задаёт пункт меню
  var collapsed = {};
  var COLORS = ['#5b6cf0', '#0ea5a4', '#a855f7', '#e11d48', '#16a34a', '#d97706', '#2563eb', '#db2777', '#64748b', '#0891b2'];
  var EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.`", RU = 'йцукенгшщзхъфывапролджэячсмитьбюё';

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) { return String(s || '').toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim(); }
  function swapLayout(s) { var o = ''; for (var i = 0; i < s.length; i++) { var c = s[i], j = EN.indexOf(c); if (j >= 0) o += RU[j]; else { j = RU.indexOf(c); o += j >= 0 ? EN[j] : c; } } return o; }
  var KZ = { 'ә': 'а', 'ө': 'о', 'қ': 'к', 'ү': 'у', 'ұ': 'у', 'і': 'и', 'ң': 'н', 'ғ': 'г', 'һ': 'х' };
  function nk(s) {   // v1.9d: ключ ФИО для сверки — без регистра, ё/казахских букв, только фамилия+имя, порядок не важен
    var t = norm(s).replace(/[әөқүұіңғһ]/g, function (c) { return KZ[c]; }).replace(/[ьъ]/g, '').replace(/[^a-zа-я ]/g, ' ').trim().split(/\s+/).slice(0, 2);
    return t.sort().join(' ');
  }
  function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; var p = [], i, j; for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) { var q = [i]; for (j = 1; j <= b.length; j++) q[j] = Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = q; } return p[b.length]; }
  function initials(n) { var p = String(n || '').replace(/[«»"()]/g, '').split(/[\s\-—]+/).filter(Boolean); return ((p[0] || '?')[0] + ((p[1] || '')[0] || '')).toUpperCase(); }
  function color(k) { var h = 0; for (var i = 0; i < k.length; i++) h = (h * 31 + k.charCodeAt(i)) >>> 0; return COLORS[h % COLORS.length]; }
  function av(r, cls) {   // v1.8: нейтральный значок типа (сотрудник / служебный номер / ручной / скрытый / архив) вместо цветных инициалов
    var ic = r.flag === 'hid' ? 'i-key' : r.flag === 'arch' ? 'i-arch' : r.src === 'svc' ? 'i-phone' : r.src === 'man' ? 'i-card' : 'i-user';
    var t = r.flag === 'hid' ? 'Служебная учётка' : r.flag === 'arch' ? 'Архив' : r.src === 'svc' ? 'Служебный номер' : r.src === 'man' ? 'Контакт вне AD' : 'Сотрудник';
    return '<span class="ti ' + (cls || '') + (r.src === 'svc' ? ' svc' : '') + '" title="' + t + '">' + svg(ic) + '</span>'; }
  var CO = 'ТОО "Демо-предприятие"';
  function fdt(ts) { if (!ts) return ''; var d = new Date(ts * 1000), z = function (n) { return (n < 10 ? '0' : '') + n; }; return z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear() + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); }
  function who(b) { return b === 'import' ? 'старая книга' : b === 'sync' ? 'из AD' : (b || '?'); }
  function pwLogin(r) { return r.pwl || ''; }
  function svg(id) { return '<svg><use href="#' + id + '"/></svg>'; }
  function toast(t) { var e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { e.hidden = true; }, 1800); }
  function ago(ts) { if (!ts) return 'нет данных'; var m = Math.round((D.now - ts) / 60); if (m < 1) return 'только что'; if (m < 60) return m + ' мин назад'; var h = Math.floor(m / 60); if (h < 24) return h + ' ч назад'; return Math.floor(h / 24) + ' дн назад'; }
  function plural(n, a, b, c) { var m = n % 10, h = n % 100; return n + ' ' + (m === 1 && h !== 11 ? a : (m >= 2 && m <= 4 && (h < 10 || h >= 20) ? b : c)); }

  function api(a, body) {
    var o = { credentials: 'same-origin', headers: { 'X-Requested-With': 'XMLHttpRequest' } };
    if (body) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return fetch('api.php?a=' + a, o).then(function (r) {
      return r.json().catch(function () { return { error: 'Ответ сервера не разобран (' + r.status + ')' }; }).then(function (j) {
        if (r.status === 401) { location.reload(); throw new Error(j.error || 'Сессия истекла'); }
        if (!r.ok || j.error) { var er = new Error(j.error || ('Ошибка ' + r.status)); er.j = j; er.status = r.status; throw er; } return j;
      });
    });
  }
  var OK_SVG = '<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  function flash(btn, msg) {   // отклик у самой кнопки: значок → галочка на 1,5 с + надпись над кнопкой
    if (!btn || !btn.getBoundingClientRect) return;
    if (!btn._ico) btn._ico = btn.innerHTML;
    if (btn.querySelector('svg')) { var sv = btn.querySelector('svg'); sv.outerHTML = OK_SVG; }
    btn.classList.add('copied'); clearTimeout(btn._ft);
    btn._ft = setTimeout(function () { btn.innerHTML = btn._ico; btn._ico = null; btn.classList.remove('copied'); }, 1500);
    var b = btn.getBoundingClientRect(), tip = document.createElement('div');
    tip.className = 'ctip'; tip.textContent = msg || 'Скопировано';
    document.body.appendChild(tip);
    var x = Math.min(window.innerWidth - tip.offsetWidth - 8, Math.max(8, b.left + b.width / 2 - tip.offsetWidth / 2));
    tip.style.left = x + 'px'; tip.style.top = Math.max(6, b.top - tip.offsetHeight - 8) + 'px';
    setTimeout(function () { tip.classList.add('out'); }, 1300); setTimeout(function () { tip.remove(); }, 1700);
  }
  var lastBtn = null;
  function copy(t, msg) {
    var btn = lastBtn; lastBtn = null;
    var done = function () { toast(msg || 'Скопировано'); flash(btn, '✓ ' + (msg || 'Скопировано').replace(/ — .*/, '')); };
    // сначала execCommand — срабатывает сразу и в любом окне; не вышло — Clipboard API; не вышло и он — говорим об этом, а не молчим
    var x = document.createElement('textarea'); x.value = t; x.setAttribute('readonly', ''); x.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.appendChild(x); x.select(); var okc = false; try { okc = document.execCommand('copy'); } catch (e) {} x.remove();
    if (okc) { done(); return; }
    var fail = function () { toast('Не удалось скопировать — выделите и нажмите Ctrl+C'); };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fail); else fail();
  }

  function inB(r) { return r.inbook && !r.flag; }
  /* ---------- данные ---------- */
  function load(keepSel) {
    return api('list').then(function (j) {
      D = j; ROWS = j.rows;
      var dup = {}, byFio = {};
      j.rows.forEach(function (r) { if (r.src === 'ad') byFio[norm(r.fio)] = r.k; });
      ROWS.forEach(function (r) {
        r._h = norm([r.fio, r.title, r.dept, r.phone, r.mail, r.sam, r.company, r.pwl].join(' '));
        r._f = norm(r.fio); r._l = (r._f[0] || '#').toUpperCase(); if (!/[А-ЯЁӘӨҚҮҰІҢҒҺA-Z]/.test(r._l)) r._l = '#';
        if (r.src === 'ad' && r.phone) (dup[r.phone] = dup[r.phone] || []).push(r);
      });
      var C = j.cfg || {}; CFG = C; PW_OLD = C.pw_old_days || 180;
      var T = j.tel && j.tel.rows && j.tel.rows.length ? j.tel : null, TV = {}, TN = {}, AD = [];   // v1.9d: снимок телефонии (сборщик, каждые 15 мин)
      if (T) T.rows.forEach(function (t) { TV[t[0]] = t; if (t[1]) { var x = nk(t[1]); (TN[x] = TN[x] || []).push(t); } });
      ROWS.forEach(function (r) { if (r.src === 'ad') { r._nk = nk(r.fio); AD.push(r); } });
      var on = function (k) { return C[k] === undefined || !!C[k]; };   // v1.9b: правила «Проверки» — из «Настроек»
      ROWS.forEach(function (r) {
        r._chk = []; r._dup = '';
        if (r.src === 'ad') {
          if (!r.phone && on('chk_nophone') && !r.nph && !(on('chk_nophone_tel') && !r.ti)) r._chk.push('нет номера');   // v1.9i: номера ведёт телефония
          if (r.phone && dup[r.phone].length > 1 && on('chk_dupphone')) r._chk.push('номер у ' + dup[r.phone].length);
          if (!r.title && on('chk_notitle')) r._chk.push('нет должности');
          if ((r.ti || r.adq) && on('chk_telnoad')) r._chk.push(r.adq ? 'в очереди на запись в AD' : tiLabel(r.ti));   // v1.9h: телефония главнее
        }
        if (r.src === 'man' && !r.flag && byFio[r._f]) { r._dup = byFio[r._f]; if (on('chk_dup')) r._chk.push('дубль сотрудника AD'); }
        else if (r.src === 'man' && !r.flag && on('chk_noad') && !(r.ack && (j.now - r.ack) < (j.ack_days || 180) * 86400)) r._chk.push('нет в AD — проверить');
        r._tel = null; r._sim = '';
        if (r.src === 'man' && !r.flag) {
          if (T) { var tn = TN[nk(r.fio)]; r._tel = (r.phone && TV[r.phone]) ? { t: TV[r.phone], by: 'номер' } : (tn ? { t: tn[0], by: 'ФИО' } : { t: null }); }
          if (!r._dup) { var mk = nk(r.fio), best = 3; if (mk.length >= 8) AD.forEach(function (a) { var d = lev(mk, a._nk); if (d < best) { best = d; r._sim = a.k; } });
            if (r._sim && on('chk_dup')) r._chk.push('похож на сотрудника AD'); }
          if (r._chk.length && r._tel) r._chk.push(r._tel.t ? 'в телефонии: ' + r._tel.t[0] + (r._tel.by === 'ФИО' ? ' (по ФИО)' : '') : 'нет в телефонии');
        }
        r._noc = !r.phone && !r.mail && !r.ti && on('chk_skip_empty'); if (r._noc) r._chk = [];   // ни номера, ни почты (SRV03 — не почта) — в «Проверку» не попадает вовсе (оператор 12.12)
      });
      if (on('chk_telnoad')) ROWS.forEach(function (r) { if (r.ti && r.ti.t === 'busy' && !r._noc) { var o = ROWS.filter(function (x) { return x.k === r.ti.other; })[0]; if (o && !o.adq) o._chk.push('номер ' + r.ti.oip + ' по телефонии — ' + r.fio.split(' ')[0]); } });
      if (!keepSel) S.sel = '';
      $('syncbtn').hidden = !j.me.edit; $('addbtn').hidden = !j.me.edit; $('olbtn').hidden = !j.me.edit;
      fillDepts(); renderNav(); render();
    }).catch(function (e) { $('subt').textContent = 'Ошибка: ' + e.message; $('tbl').innerHTML = '<table><tbody><tr class="empty"><td>' + esc(e.message) + '</td></tr></tbody></table>'; });
  }
  function fillDepts() {
    var c = {}; secRows().forEach(function (r) { if (r.dept) c[r.dept] = (c[r.dept] || 0) + 1; });
    if (S.dept && !c[S.dept]) c[S.dept] = 0;
    var sel = $('dept'), cur = S.dept;
    sel.innerHTML = '<option value="">Подразделение: все</option>' + Object.keys(c).sort(function (a, b) { return a.localeCompare(b, 'ru'); })
      .map(function (d) { return '<option value="' + esc(d) + '"' + (d === cur ? ' selected' : '') + '>' + esc(d) + ' · ' + c[d] + '</option>'; }).join('');
    sel.value = cur; sel.classList.toggle('on', !!cur);
  }
  /* строки текущего раздела меню — до фильтров вида (chip), отдела, поиска и буквы */
  function inSec(r, m) {
    if (m === 'hid') return r.flag === 'hid';
    if (m === 'arch') return r.flag === 'arch';
    if (m === 'out') return !r.inbook && !r.flag;
    if (m === 'pw') return !!(r.haspw || r.mail);
    if (m === 'chk') return r._chk.length > 0 && !r.flag;   // v1.9j: скрытые (ИТ) и архив в «Проверку» не идут
    if (!inB(r)) return false;
    if (m === 'fav' && !r.fav) return false;
    if (m === 'svc' && r.src !== 'svc') return false;
    if (m === 'chk' && !r._chk.length) return false;
    return true;
  }
  function secRows() { return ROWS.filter(function (r) { return inSec(r, S.menu) && (S.menu !== 'pw' || r.haspw); }); }
  var PW_OLD = 180, CFG = {};   // «давно не менялся», дней — из «Настроек» (v1.9b)
  function pwOld(r) { return r.haspw && r.pwu && (D.now - r.pwu) > PW_OLD * 86400; }
  function pwChip(r, c) { return c === 'nopw' ? (!r.haspw && !!r.mail) : c === 'old' ? pwOld(r) : !!r.haspw; }
  function where(r) { return r.flag === 'hid' ? 'hid' : r.flag === 'arch' ? 'arch' : (!r.inbook ? 'out' : 'all'); }

  /* ---------- меню ---------- */
  function renderNav() {
    var inb = ROWS.filter(inB);
    var n = { all: inb.length, dep: Object.keys(inb.reduce(function (a, r) { if (r.dept) a[r.dept] = 1; return a; }, {})).length,
      fav: ROWS.filter(function (r) { return r.fav && inB(r); }).length, svc: inb.filter(function (r) { return r.src === 'svc'; }).length,
      out: ROWS.filter(function (r) { return !r.inbook && !r.flag; }).length, pw: ROWS.filter(function (r) { return r.haspw; }).length, hid: ROWS.filter(function (r) { return r.flag === 'hid'; }).length, arch: ROWS.filter(function (r) { return r.flag === 'arch'; }).length, chk: ROWS.filter(function (r) { return inSec(r, 'chk'); }).length };
    var it = function (id, ico, t, cnt, w) { return '<button class="m' + (S.menu === id ? ' on' : '') + '" data-m="' + id + '">' + svg(ico) + t + (cnt != null ? '<span class="n' + (w ? ' w' : '') + '">' + cnt + '</span>' : '') + '</button>'; };
    var h = it('all', 'i-users', 'Все контакты', n.all) + it('dep', 'i-tree', 'По подразделениям', n.dep) + it('fav', 'i-star', 'Избранное', n.fav) + it('svc', 'i-phone', 'Служебные номера', n.svc);
    if (D.me.edit) h += '<div class="sep"></div><div class="grp">Для ИТ · AddrBook</div>' + it('out', 'i-hide', 'Вне книги', n.out) + it('pw', 'i-lock', 'Пароли', n.pw) + it('chk', 'i-check', 'Проверка', n.chk, n.chk > 0) + it('hid', 'i-key', 'Служебные учётки', n.hid) + it('arch', 'i-arch', 'Архив', n.arch) +
      '<button class="m" data-m="log">' + svg('i-log') + 'Журнал изменений</button><button class="m" data-m="cfg">' + svg('i-gear') + 'Настройки</button>';
    $('nav').innerHTML = h;
  }
  $('nav').onclick = function (e) {
    var b = e.target.closest('[data-m]'); if (!b) return;
    var m = b.getAttribute('data-m');
    if (m === 'log') { showLog(); return; }
    if (m === 'cfg') { cfgForm(); return; }
    S.menu = m; S.letter = ''; S.chip = 'all'; S.dept = ''; S.view = m === 'dep' ? 'dep' : 'list';
    $('side').classList.remove('open'); renderNav(); render();
  };

  /* ---------- фильтр ---------- */
  function filtered() {
    var q = norm(S.q), toks = q ? q.split(' ') : [];
    var base = ROWS.filter(function (r) {
      if (!inSec(r, S.menu)) return false;
      if (S.menu === 'pw') { if (!pwChip(r, S.chip)) return false; }
      else if (S.chip === 'emp' && r.src !== 'ad') return false;
      if (S.chip === 'svc' && r.src !== 'svc') return false;
      if (S.chip === 'man' && r.src !== 'man') return false;
      if (S.dept && r.dept !== S.dept) return false;
      return true;
    });
    var match = function (tk) { return base.filter(function (r) { for (var i = 0; i < tk.length; i++) if (r._h.indexOf(tk[i]) < 0) return false; return true; }); };
    var out = toks.length ? match(toks) : base;
    S.swapped = '';
    if (toks.length && !out.length) { var sw = norm(swapLayout(q)); var o2 = match(sw.split(' ')); if (o2.length) { out = o2; S.swapped = sw; } }
    S.extra = null;
    if (toks.length) {   // что ещё нашлось вне текущих фильтров/раздела (правящие видят и скрытые/архив/вне книги)
      var tk = S.swapped ? S.swapped.split(' ') : toks, seen = {}; out.forEach(function (r) { seen[r.k] = 1; });
      var ex = { all: 0, out: 0, hid: 0, arch: 0 }, nx = 0;
      ROWS.forEach(function (r) {
        if (seen[r.k] || (!D.me.edit && !inB(r))) return;
        for (var i = 0; i < tk.length; i++) if (r._h.indexOf(tk[i]) < 0) return;
        ex[where(r)]++; nx++;
      });
      if (nx) S.extra = ex;
    }
    var lettersAll = {}; out.forEach(function (r) { lettersAll[r._l] = 1; });
    if (S.letter) out = out.filter(function (r) { return r._l === S.letter; });
    var key = S.sort, dir = S.dir;
    out.sort(function (a, b) {
      var c;
      if (key === 'pwu') c = (a.pwu || 0) - (b.pwu || 0);
      else { var x = key === 'phone' ? (a.phone || '￿') : norm(key === 'pwl' ? pwLogin(a) : a[key]) || '￿', y = key === 'phone' ? (b.phone || '￿') : norm(key === 'pwl' ? pwLogin(b) : b[key]) || '￿';
        c = key === 'phone' ? x.localeCompare(y, 'ru', { numeric: true }) : x.localeCompare(y, 'ru'); }
      return (c || a._f.localeCompare(b._f, 'ru')) * dir;
    });
    S.letters = lettersAll;
    return out;
  }
  function hl(s) {
    var q = S.swapped || norm(S.q); s = String(s || ''); if (!q) return esc(s);
    var ns = s.toLowerCase().replace(/ё/g, 'е'), marks = [];
    q.split(' ').forEach(function (t) { if (!t) return; var i = ns.indexOf(t); if (i >= 0) marks.push([i, i + t.length]); });
    if (!marks.length) return esc(s);
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var o = '', p = 0; marks.forEach(function (m) { if (m[0] < p) return; o += esc(s.slice(p, m[0])) + '<mark>' + esc(s.slice(m[0], m[1])) + '</mark>'; p = m[1]; });
    return o + esc(s.slice(p));
  }

  /* ---------- таблица ---------- */
  function rowHtml(r) {
    var tags = (r.isnew ? '<span class="tag new">новый</span>' : '') +
      (!r.inbook && !r.flag ? '<span class="tag out">вне книги</span>' : '') + (r.flag === 'hid' && S.menu !== 'hid' ? '<span class="tag out">служебная учётка</span>' : '') + (r.flag === 'arch' && S.menu !== 'arch' ? '<span class="tag out">архив</span>' : '') +  '';
    var co = r.company && r.company !== CO ? r.company.replace(/^ТОО\s*/, '').replace(/"/g, '') : '';
    var sub = [r.title ? hl(r.title) : (r.src === 'svc' ? 'Служебный номер' : ''), esc(co)].filter(Boolean).join(' · ');
    if (S.menu === 'chk' && r._chk.length) sub = '<span class="cw">' + esc(r._chk.join(' · ')) + '</span>' + (sub ? ' · ' + sub : '');
    return '<tr class="r' + (S.sel === r.k ? ' pick' : '') + (!inB(r) ? ' out' : '') + '" data-k="' + esc(r.k) + '">' +
      '<td><div class="who">' + av(r) + '<div class="wt"><div class="nm"><span class="nt">' + hl(r.fio) + '</span>' + tags + '</div>' + (sub ? '<div class="lg">' + sub + '</div>' : '') + '</div></div></td>' +
      (S.menu === 'pw' ? '<td class="col-dept">' + (r.haspw ? (r.pwl ? hl(r.pwl) : '<span class="dim">' + hl(r.mail || r.sam) + '</span>') : '<span class="dim">пароля нет</span>') + '</td>' : S.view === 'dep' ? '' : '<td class="col-dept">' + hl(r.dept) + '</td>') +
      '<td>' + (r.phone ? '<button class="vn" data-copy="' + esc(r.phone) + '" data-msg="Номер ' + esc(r.phone) + ' скопирован" title="Щелчок — скопировать номер">' + hl(r.phone) + '</button>' : '') + '</td>' +
      (NOMAIL ? '' : (S.menu === 'pw' ? '<td class="col-mail' + (pwOld(r) ? ' warn' : '') + '">' + (r.pwu ? esc(fdt(r.pwu)) + ' <span class="mut">· ' + esc(ago(r.pwu)) + '</span>' : (r.mail && !r.haspw ? '<span class="dim">почта ' + hl(r.mail) + '</span>' : '')) + '</td>' :
      '<td class="col-mail">' + (r.mail ? '<span class="ml"><a href="mailto:' + esc(r.mail) + '" data-stop>' + hl(r.mail) + '</a><button class="rb mc" data-copy="' + esc(r.mail) + '" data-msg="Почта скопирована" title="Скопировать почту">' + svg('i-copy') + '</button></span>' : '') + '</td>')) +
      (D.me.edit ? '<td class="col-pw">' + pwCell(r) + '</td>' : '') +
      '<td class="acts">' +
      '<button class="star' + (r.fav ? ' on' : '') + '" data-fav="' + esc(r.k) + '" title="' + (r.fav ? 'Убрать из избранного' : 'В избранное') + '">' + svg('i-star') + '</button></td></tr>';
  }
  function pwCell(r) {   // колонка «Пароль» (только AddrBook): у кого есть пароль — показать/скопировать; у кого почта без пароля — задать
    if (r.haspw) return '<span class="pwc" data-pwk="' + esc(r.k) + '">••••••</span><button class="rb" data-rpw="show" data-k="' + esc(r.k) + '" title="Показать на 20 с (пишется в журнал)">' + svg('i-eye') + '</button><button class="rb" data-rpw="copy" data-k="' + esc(r.k) + '" title="Скопировать, буфер очистится через 30 с (пишется в журнал)">' + svg('i-copy') + '</button>';
    if (r.mail) return '<button class="rb hv" data-rpw="set" data-k="' + esc(r.k) + '" title="Задать пароль">' + svg('i-plus') + '</button>';
    return '';
  }
  var NOMAIL = false;   // колонка Email не помещается (узкое окно / открыта карточка) — не рисуем её вовсе, чтобы таблица заняла всю ширину
  function th(key, t, cls) { var on = S.sort === key; return '<th class="' + (cls || '') + '" data-sort="' + key + '">' + t + (on ? (S.dir > 0 ? ' ▲' : ' ▼') : '') + '</th>'; }
  function render() {
    if (!D) return;
    VIEW = filtered();
    var titles = { all: 'Все контакты', dep: 'По подразделениям', fav: 'Избранное', svc: 'Служебные номера', out: 'Вне книги', chk: 'Проверка', hid: 'Служебные учётки', arch: 'Архив', pw: 'Пароли' };
    $('title').textContent = titles[S.menu] || 'Все контакты';
    var inb = ROWS.filter(inB).length, sy = D.sync;
    var secN = secRows().length;
    $('subt').innerHTML = (VIEW.length !== secN ? 'найдено ' + VIEW.length + ' из ' + secN : plural(secN, 'контакт', 'контакта', 'контактов')) +
      ' · обновлено ' + esc(ago(sy.ok_at)) + '<span class="dot' + (sy.last_ok === 0 ? ' bad' : '') + '" title="' + esc(sy.err || (sy.last_ok === 0 ? 'последний сбор из AD с ошибкой' : 'сбор из AD в порядке; в книге ' + inb)) + '"></span>' +
      (S.swapped ? ' · раскладка: «' + esc(S.swapped) + '»' : '');
    var nAll = secRows(), cnt = { all: nAll.length, emp: nAll.filter(function (r) { return r.src === 'ad'; }).length, svc: nAll.filter(function (r) { return r.src === 'svc'; }).length, man: nAll.filter(function (r) { return r.src === 'man'; }).length };
    fillDepts();
    var kinds = ['emp', 'svc', 'man'].filter(function (k) { return cnt[k]; }).length;
    var CH = [['all', 'Все'], ['emp', 'Сотрудники'], ['svc', 'Служебные'], ['man', 'Прочие']];
    if (S.menu === 'pw') {   // экран «Пароли»: свои фильтры
      var pb = ROWS.filter(function (r) { return inSec(r, 'pw'); });
      CH = [['all', 'С паролем'], ['old', 'Не менялся > ' + PW_OLD + ' дн'], ['nopw', 'Есть почта, нет пароля']];
      cnt = {}; CH.forEach(function (c) { cnt[c[0]] = pb.filter(function (r) { return pwChip(r, c[0]); }).length; }); kinds = 9;
    }
    $('chips').hidden = kinds < 2 && S.chip === 'all';
    $('view').hidden = true;   // v1.8h: вид задаёт меню
    $('chips').innerHTML = CH.filter(function (c) { return c[0] === 'all' || cnt[c[0]] || S.chip === c[0] || S.menu === 'pw'; }).map(function (c) { return '<button class="chip' + (S.chip === c[0] ? ' on' : '') + '" data-c="' + c[0] + '">' + c[1] + '<i>' + cnt[c[0]] + '</i></button>'; }).join('');
    [].forEach.call($('view').children, function (b) { b.classList.toggle('on', b.getAttribute('data-v') === S.view); });
    var pwv = S.menu === 'pw', dep = S.view === 'dep' && !pwv, ed = D.me.edit;
    NOMAIL = window.innerWidth <= 1250 || (window.innerWidth <= 1700 && !!S.sel && !!byK(S.sel));
    var NC = (dep ? 4 : 5) + (ed ? 1 : 0) - (NOMAIL ? 1 : 0);
    var h = '<table class="' + (dep ? 'dep' : '') + (pwv ? ' pwt' : '') + '"><colgroup><col class="c-fio">' + (dep ? '' : '<col class="c-dept col-dept">') + '<col class="c-ph">' + (NOMAIL ? '' : '<col class="c-mail col-mail">') + (ed ? '<col class="c-pw col-pw">' : '') + '<col class="c-st"></colgroup><thead><tr>' + th('fio', 'ФИО и должность') +
      (pwv ? th('pwl', 'Логин', 'col-dept') : dep ? '' : th('dept', 'Подразделение', 'col-dept')) + th('phone', 'Номер') + (NOMAIL ? '' : pwv ? th('pwu', 'Пароль изменён', 'col-mail') : '<th class="col-mail ns">Email</th>') + (ed ? '<th class="col-pw ns">Пароль</th>' : '') + '<th class="ns"></th></tr></thead><tbody>';
    if (S.menu === 'chk' && ed) { var aq = ROWS.filter(function (r) { return r.adq; }), anc = aq.filter(function (r) { return r.adq.st === ''; }).length, A = D.agent || {};
      if (aq.length) h += '<tr class="more aqb"><td colspan="' + NC + '">Очередь «Записать в AD»: ' + aq.length + (anc ? ', ждут подтверждения ' + anc + ' <button class="btn pri" data-adqall>Подтвердить все</button>' : '') +
        ' <span class="mut">· ' + (A.on ? 'автозапись включена' + (A.seen ? ', задача SRV296 на связи ' + esc(fdt(A.seen)) : ', задача SRV296 ещё не выходила на связь') : 'автозапись выключена — запись командой ad_fill -Apply') + '</span></td></tr>'; }
    if (!VIEW.length) h += '<tr class="empty"><td colspan="' + NC + '">' + (S.q ? 'Никого не нашлось по «' + esc(S.q) + '»' : 'Здесь пока пусто') + '</td></tr>';
    else if (dep) {
      var g = {}; VIEW.forEach(function (r) { var d = r.dept || 'Без подразделения'; (g[d] = g[d] || []).push(r); });
      Object.keys(g).sort(function (a, b) { return a.localeCompare(b, 'ru'); }).forEach(function (d) {
        var list = g[d].slice().sort(function (a, b) { return (a.src === 'svc') - (b.src === 'svc') || a._f.localeCompare(b._f, 'ru'); });
        var c = collapsed[d] && !S.q;
        h += '<tr class="g" data-g="' + esc(d) + '"><td colspan="' + NC + '">' + (c ? '▸ ' : '▾ ') + esc(d) + '<em>· ' + list.length + '</em></td></tr>';
        if (!c) h += list.map(rowHtml).join('');
      });
    } else if (S.sort === 'fio' && !S.q && VIEW.length > 12) {   // буквы-разделители вместо алфавитной полосы
      var pl = ''; VIEW.forEach(function (r) { if (r._l !== pl) { pl = r._l; h += '<tr class="L"><td colspan="' + NC + '">' + esc(pl) + '</td></tr>'; } h += rowHtml(r); });
    } else h += VIEW.map(rowHtml).join('');
    if (S.extra) {
      var nm = { all: S.menu === 'all' && (S.dept || S.chip !== 'all' || S.letter) ? 'вне фильтра отдела/вида' : 'в «Все контакты»', out: 'во «Вне книги»', hid: 'в «Служебные учётки»', arch: 'в «Архив»' };
      var parts = ['all', 'out', 'hid', 'arch'].filter(function (k) { return S.extra[k]; }).map(function (k) {
        return '<button class="lnk" data-jump="' + k + '">' + S.extra[k] + ' ' + nm[k] + '</button>'; });
      h += '<tr class="more"><td colspan="' + NC + '">Ещё нашлось: ' + parts.join(' · ') + '</td></tr>';
    }
    $('tbl').innerHTML = h + '</tbody></table>';
    var thd = $('tbl').querySelector('thead'); if (thd) $('tbl').style.setProperty('--th', thd.offsetHeight + 'px');
    renderDrawer();
    document.querySelector('.content').classList.toggle('has-drawer', !!S.sel && !$('drawer').hidden);
  }

  /* ---------- карточка ---------- */
  function byK(k) { for (var i = 0; i < ROWS.length; i++) if (ROWS[i].k === k) return ROWS[i]; return null; }
  function renderDrawer() {
    var r = S.sel && byK(S.sel), d = $('drawer');
    if (!r) { d.hidden = true; return; }
    var col = ROWS.filter(function (x) { return inB(x) && x.dept && x.dept === r.dept && x.k !== r.k; }).sort(function (a, b) { return a._f.localeCompare(b._f, 'ru'); });
    var h = '<button class="hb dx" data-close title="Закрыть (Esc)">' + svg('i-x') + '</button>' + av(r, 'big') +
      '<div class="dn">' + esc(r.fio) + '<button class="star' + (r.fav ? ' on' : '') + '" data-fav="' + esc(r.k) + '">' + svg('i-star') + '</button></div>' +
      '<div class="dt">' + esc(r.title || (r.src === 'svc' ? 'Служебный номер' : '')) + '</div><div class="dd">' + esc([r.dept, r.company].filter(Boolean).join(' · ')) + '</div>' +
      '<div class="qas"><a class="qa pri" ' + (r.phone ? 'href="tel:' + esc(r.phone) + '"' : 'disabled') + '>' + svg('i-phone') + 'Позвонить</a>' +
      '<a class="qa" ' + (r.mail ? 'href="mailto:' + esc(r.mail) + '"' : 'disabled') + '>' + svg('i-mail') + 'Написать</a>' +
      '<button class="qa" data-copyall>' + svg('i-copy') + 'Копировать</button><button class="qa" data-vcf>' + svg('i-card') + 'vCard</button></div>' +
      '<div class="f"><span class="k">' + (r.src === 'man' ? 'Телефон' : 'Внутренний номер') + (r.ptel ? '<span class="ptel" title="В AD (ipPhone) номера нет — взят из телефонии: там ровно один номер на это ФИО">из телефонии</span>' : '') + '</span><span class="v">' + (r.phone ? '<span class="vn" style="font-size:' + (r.phone.length > 6 ? 15 : 20) + 'px">' + esc(r.phone) + '</span><button class="cp" data-copy="' + esc(r.phone) + '" data-msg="Номер скопирован">' + svg('i-copy') + '</button>' : '<span class="dim">нет</span>') + '</span></div>' +
      '<div class="f"><span class="k">Email</span><span class="v">' + (r.mail ? '<a href="mailto:' + esc(r.mail) + '">' + esc(r.mail) + '</a><button class="cp" data-copy="' + esc(r.mail) + '" data-msg="Почта скопирована">' + svg('i-copy') + '</button>' : '<span class="dim">нет</span>') + '</span></div>' +
      '<div class="f"><span class="k">Подразделение</span><span class="v">' + esc(r.dept || '—') + '</span></div>' +
      (D.me.edit && r.src === 'man' && !r.flag ? telBox(r) : '') +
      (D.me.edit ? pwBlock(r) : '') +
      (D.me.edit && r.src === 'ad' && (r.ti || r.adq) ? adqBox(r) : '') +
      (D.me.edit && r.src === 'ad' && !r.phone && !r.ti && !r.adq ? '<div class="dupbox ack">' + (r.nph ? '<span>Без телефона — это норма · отметил ' + esc(who(r.nph.by)) + ', ' + esc(fdt(r.nph.at)) + '.</span><span class="ackb"><button class="btn" data-nph="0">Отменить</button></span>'
        : '<span>Номера нет ни в AD, ни в телефонии (АТС). Если у человека нет рабочего телефона — отметьте, и «нет номера» больше не появится.</span><span class="ackb"><button class="btn" data-nph="1">Без телефона — это норма</button></span>') + '</div>' : '') +
      (D.me.edit && r.mail ? '<div class="olb"><button class="btn" data-olset title="Почта Hoster.kz и книга PC0263 — с почтой и паролем этого сотрудника">' + svg('i-gear') + 'Настройка Outlook</button></div>' : '') +
      (D.me.edit && r.sam ? '<div class="f"><span class="k">Логин</span><span class="v mut">' + esc(r.sam) + '</span></div>' : '') +
      (D.me.edit && r.src === 'man' ? '<div class="qas"><button class="qa" data-medit>' + svg('i-edit') + 'Изменить</button><button class="qa" data-mdel>' + svg('i-trash') + 'Удалить</button></div>' : '') +
      (D.me.edit && r.src === 'man' && !r._dup && !r.flag && !r._noc ? '<div class="dupbox ack">' + (r._chk.indexOf('нет в AD — проверить') >= 0 ? 'Этого человека нет в AD. Проверьте: работает ли он (филиал, внешний контакт) или уволен.' : 'Проверен: ' + esc(fdt(r.ack)) + ' · ' + esc(who(r.ackby)) + '. Снова попадёт в «Проверку» через ' + (D.ack_days || 180) + ' дн. после отметки.') +
        '<span class="ackb">' + (r._chk.indexOf('нет в AD — проверить') >= 0 ? '<button class="btn pri" data-ack="1">Проверен, работает</button>' : '<button class="btn" data-ack="0">Снять отметку</button>') + '<button class="btn" data-toarch>Уволен → в архив</button></span></div>' : '') +
      (D.me.edit && r.src === 'man' && r.flag === 'arch' ? '<div class="qas"><button class="qa" data-unarch>' + svg('i-undo') + 'Вернуть из архива</button></div>' : '') +
      (D.me.edit && r._dup ? '<div class="dupbox">Есть сотрудник AD с тем же ФИО. Объединить: пароль и избранное перейдут к нему, эта ручная запись удалится.<button class="btn pri" data-merge="' + esc(r._dup) + '">Объединить с записью из AD</button></div>' : '') +
      (D.me.edit && !r.flag ? '<div class="f"><span class="k">В книге (Outlook, телефоны)</span><button class="sw' + (r.inbook ? ' on' : '') + '" data-inbook="' + esc(r.k) + '" title="Показывать в книге"></button></div>' : '') +
      (r._chk.length && D.me.edit ? '<div class="f"><span class="k">Проверка</span><span class="v" style="color:var(--warn)">' + esc(r._chk.join(', ')) + '</span></div>' : '');
    if (col.length) h += '<div class="sec">В этом отделе · ' + col.length + '</div>' + col.slice(0, 15).map(function (x) {
      return '<div class="col" data-k="' + esc(x.k) + '">' + av(x) + '<div><div>' + esc(x.fio) + '</div><div class="mut" style="font-size:11.5px">' + esc(x.title || (x.src === 'svc' ? 'служебный' : '')) + '</div></div><span class="vn">' + esc(x.phone || '') + '</span></div>';
    }).join('') + (col.length > 15 ? '<div class="mut" style="padding:6px 4px">и ещё ' + (col.length - 15) + '</div>' : '');
    h += '<div class="note">' + (r.flag ? (r.flag === 'hid' ? 'Служебная учётка (ящик, рабочая учётка и т.п.): видна только группе AddrBook, в общую книгу и Outlook не уходит.' : 'Архивная запись: видна только группе AddrBook, в общую книгу и Outlook не уходит.') + (r.src === 'man' ? ' Раздел меняется кнопкой «Изменить».' : '') : r.src === 'man' ? 'Контакт ведётся вручную на этой странице (группа AddrBook): его нет в AD.' : (r.src === 'svc' ? 'Служебный номер берётся из телефонии вместе с подразделением.' : 'ФИО, должность, отдел и номер берутся из AD и правятся там (номер — в телефонии).') + (D.me.edit ? ' Здесь — «в книге» и избранное.' : ' Здесь — только избранное.')) + '</div>';
    d.innerHTML = h; d.hidden = false;
    if (D.me.edit) pwInfo(r);
  }

  /* v1.9h: телефония главнее AD (берёт номера с АТС). Портал в AD не пишет: кнопка ставит операцию в очередь, запись — задание на SRV296. */
  function tiLabel(t) { return { miss: 'номер не записан в AD', diff: 'в AD другой номер (' + t.ip + ')', multi: 'в телефонии несколько номеров', busy: 'номер ' + (t.oip || '') + ' в AD у другого', svc: 'в телефонии только служебный' }[t.t] || 'расхождение с телефонией'; }
  function rowBy(k) { return ROWS.filter(function (x) { return x.k === k; })[0]; }
  function vnTxt(v) { return '<b>' + esc(v[0]) + '</b>' + (v[1] ? ' · ' + esc(v[1]) : '') + (v[2] ? ' · <span class="mut">' + esc(v[2]) + '</span>' : ''); }
  function adqBox(r) {
    var t = r.ti, q = r.adq, h;
    if (q) { var pr = q.pair ? rowBy(q.pair) : null, A = D.agent || {};
      h = '<span>ipPhone <b>' + esc(q.old || 'пусто') + '</b> → <b>' + esc(q.vn || 'очистить') + '</b>' + (pr ? ' (вместе с: ' + esc(pr.fio) + ', ipPhone ' + (q.vn ? 'очистить' : '→ ему') + ')' : '') + ' · поставил ' + esc(who(q.by)) + ', ' + esc(fdt(q.at)) + '.<br>' +
        (q.err ? '<span class="aqerr">Не записалось: ' + esc(q.err) + '</span><br>' : '') +
        (q.st === 'sent' ? '<span class="aqok">Записано в AD задачей SRV296 — пометка снимется при ближайшем сборе.</span>'
          : q.st === 'ok' ? '<span class="mut">Подтвердил ' + esc(who(q.cby)) + ', ' + esc(fdt(q.cat)) + '. ' + (A.on ? 'Запишет задача на SRV296 (раз в 15 мин).' : 'Автозапись выключена («Настройки») — запись командой ad_fill -Apply.') + '</span>'
          : '<span class="mut">Ждёт подтверждения. ' + (A.on ? 'После «Подтвердить» запишет задача на SRV296 (раз в 15 мин).' : 'Запись — командой ad_fill -Apply (автозапись выключена).') + '</span>') + '</span>' +
        '<span class="ackb">' + (q.st === '' ? '<button class="btn pri" data-adqc>' + svg('i-check') + 'Подтвердить запись</button>' : '') + (q.st !== 'sent' ? '<button class="btn" data-adq="0">Убрать из очереди</button>' : '') + '</span>';
      return '<div class="dupbox ack adq">' + h + '</div>'; }
    if (!t) return '';
    var v = t.vns || [], one = v[0] || ['', '', ''];
    if (t.t === 'miss') h = '<span>В AD (ipPhone) номера нет. В телефонии (АТС) на это ФИО один номер — ' + vnTxt(one) + ', ни у кого в AD он не стоит.</span><button class="btn pri" data-adq="1" data-vn="' + esc(one[0]) + '">' + svg('i-check') + 'Записать в AD</button>';
    else if (t.t === 'diff') h = '<span>В AD (ipPhone) стоит <b>' + esc(t.ip) + '</b>, а по телефонии (АТС) у этого ФИО номер ' + vnTxt(one) + '. Телефония главнее — в книге и Outlook уже показан ' + esc(one[0]) + '.</span><button class="btn pri" data-adq="1" data-vn="' + esc(one[0]) + '">' + svg('i-check') + 'Исправить в AD на ' + esc(one[0]) + '</button>';
    else if (t.t === 'multi') h = '<span>В телефонии на это ФИО несколько номеров' + (t.ip ? ' (в AD сейчас <b>' + esc(t.ip) + '</b> — его среди них нет)' : '') + '. Выберите, какой записать в AD:</span><div class="adqv">' + v.map(function (x, i) { return '<label><input type="radio" name="adqvn" value="' + esc(x[0]) + '"' + (i === 0 ? ' checked' : '') + '> ' + vnTxt(x) + '</label>'; }).join('') + '</div><button class="btn pri" data-adq="1">' + svg('i-check') + 'Записать выбранный в AD</button>';
    else if (t.t === 'busy') { var o = rowBy(t.other); h = '<span>По телефонии (АТС) номер ' + vnTxt(one) + ' — у этого человека, а в AD он записан у <b>' + esc(o ? o.fio : t.other) + '</b>' + (o && o.sam ? ' (' + esc(o.sam) + ')' : '') + '.' + (t.ip ? ' У этого сотрудника в AD сейчас <b>' + esc(t.ip) + '</b>.' : '') + '</span><button class="btn pri" data-adq="1" data-vn="' + esc(one[0]) + '">' + svg('i-check') + 'Переназначить: ему ' + esc(one[0]) + ', у другого очистить</button>'; }
    else if (t.t === 'svc') h = '<span>Личного номера в телефонии нет, на это ФИО есть только служебный: ' + v.map(vnTxt).join(', ') + '.</span>' + (v.length === 1 ? '<button class="btn" data-adq="1" data-vn="' + esc(one[0]) + '">Записать служебный в AD как личный</button>' : '');
    return '<div class="dupbox ack adq">' + h + '</div>';
  }

  /* v1.9f: своё окно подтверждения (вместо системных confirm/alert/prompt). opts: title, text (HTML), ok, cancel (false — без «Отмена»), danger, icon, input (подсказка поля).
     Promise: false/null — отмена; true — «да»; строка — текст поля. */
  function ask(o) {
    return new Promise(function (res) {
      var w = document.createElement('div'); w.className = 'dlg';
      w.innerHTML = '<div class="dbox' + (o.danger ? ' dng' : '') + '" role="dialog" aria-modal="true"><div class="dhd">' + (o.icon ? '<span class="dic">' + svg(o.icon) + '</span>' : '') + '<b>' + esc(o.title || '') + '</b></div>' +
        (o.text ? '<div class="dtx">' + o.text + '</div>' : '') + (o.choices ? '<div class="dch">' + o.choices.map(function (c, i) { return '<label class="dco"><input type="radio" name="dch" value="' + esc(c.v) + '"' + (i === 0 ? ' checked' : '') + '><span><b>' + esc(c.label) + '</b>' + (c.sub ? '<i>' + c.sub + '</i>' : '') + '</span></label>'; }).join('') + '</div>' : '') + (o.input ? '<input class="din" placeholder="' + esc(o.input) + '" maxlength="200" spellcheck="false">' : '') +
        '<div class="dac">' + (o.cancel === false ? '' : '<button class="btn" data-no>' + esc(o.cancel || 'Отмена') + '</button>') + '<button class="btn ' + (o.danger ? 'dng' : 'pri') + '" data-yes>' + esc(o.ok || 'OK') + '</button></div></div>';
      document.body.appendChild(w);
      var inp = w.querySelector('.din'), done = function (v) { document.removeEventListener('keydown', key, true); w.classList.add('out'); setTimeout(function () { w.remove(); }, 150); res(v); };
      var yes = function () { var ch = w.querySelector('input[name=dch]:checked'); done(ch ? ch.value : inp ? (inp.value.trim() || true) : true); };
      var key = function (e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); done(o.cancel === false ? true : null); } else if (e.key === 'Enter') { e.stopPropagation(); e.preventDefault(); yes(); } };
      document.addEventListener('keydown', key, true);
      w.addEventListener('click', function (e) { if (e.target === w) done(o.cancel === false ? true : null); else if (e.target.closest('[data-no]')) done(null); else if (e.target.closest('[data-yes]')) yes(); });
      setTimeout(function () { (inp || w.querySelector('[data-yes]')).focus(); }, 30);
    });
  }
  function doMerge(act, body, r, adName, onErr) {   // v1.9f: если пароль у обеих записей — спросить, какой оставить
    api(act, body).then(function (j) { mergedOk(j); return load(true); }).catch(function (er) {
      var b = er.j && er.j.both; if (!b) { onErr(er); return; }
      var sub = function (x) { return x ? 'изменён ' + esc(fdt(x.upd)) + ' · ' + esc(who(x.by)) + (x.login ? ' · логин ' + esc(x.login) : '') + (x.vat ? '<br>смотрели ' + esc(fdt(x.vat)) : '') : ''; };
      ask({ title: 'Какой пароль оставить?', icon: 'i-lock', ok: 'Объединить',
        text: 'Пароль есть у обеих записей. Выбранный станет текущим у сотрудника AD, второй уйдёт в «Прежние пароли» — его можно будет посмотреть или вернуть.',
        choices: [
          { v: 'man', label: 'Из ручной записи · ' + r.fio, sub: sub(b.man) + ((b.man.upd || 0) >= (b.ad.upd || 0) ? '<br><em>новее</em>' : '') },
          { v: 'ad', label: 'Из записи AD · ' + adName, sub: sub(b.ad) + ((b.ad.upd || 0) > (b.man.upd || 0) ? '<br><em>новее</em>' : '') }
        ].sort(function (x, y) { return (b[y.v].upd || 0) - (b[x.v].upd || 0); }) }).then(function (keep) {
          if (!keep || keep === true) return;
          var b2 = {}; for (var x in body) b2[x] = body[x]; b2.keep = keep;
          api(act, b2).then(function (j) { mergedOk(j); return load(true); }).catch(onErr);
        });
    });
  }
  function mergedOk(j) {
    S.sel = j.into; PWI = {};
    toast('Объединено с «' + j.fio + '»' + (j.moved && j.moved.length ? ': перенесено — ' + j.moved.join(', ') : ''));
    if (j.phone) ask({ title: 'Объединено с «' + j.fio + '»', icon: 'i-phone', ok: 'Понятно', cancel: false,
      text: 'Номер <b>' + esc(j.phone) + '</b> был только в ручной записи. Если в телефонии он записан на это ФИО — книга подставит его сама при ближайшем сборе (до 15 минут, с пометкой «из телефонии»). Если не появится — внесите его в AD (ipPhone). Отметка — в журнале.' });
  }
  function telBox(r) {   // v1.9d: сверка ручного контакта с телефонией и AD
    var h = '', tl = r._tel, s = r._sim && byK(r._sim);
    if (tl) h += '<div class="f"><span class="k">Телефония</span><span class="v">' + (tl.t ? '<span class="vn">' + esc(tl.t[0]) + '</span>&nbsp;' + esc(tl.t[1] || 'без имени') + (tl.t[2] ? ' <span class="mut">· ' + esc(tl.t[2]) + '</span>' : '') + (tl.by === 'ФИО' ? ' <span class="mut">(найден по ФИО)</span>' : '') + (tl.t[4] === 'Absent' ? ' <span style="color:var(--warn)">· не зарегистрирован</span>' : '')
      : '<span style="color:var(--warn)">нет ни по номеру, ни по ФИО</span>') + '</span></div>';
    if (s) h += '<div class="dupbox">Похож на сотрудника AD (возможна опечатка в ФИО): <b>' + esc(s.fio) + '</b>' + [s.title, s.dept, s.phone ? 'вн ' + s.phone : '', s.mail].filter(Boolean).map(function (x) { return ' · ' + esc(x); }).join('') +
      (r.phone && r.phone !== s.phone ? '<span class="mut">Номер ' + esc(r.phone) + ' есть только в этой ручной записи. После объединения книга возьмёт номер из телефонии, если там ровно один номер на это ФИО; иначе — внести в AD (ipPhone).</span>' : '') +
      '<button class="btn pri" data-merge="' + esc(s.k) + '">Один человек — объединить</button></div>';
    h += '<div class="ctlnk"><span class="k">Привязать к AD по логину</span><span class="lnr"><input id="lk-sam" placeholder="логин AD, например REsenov2" value="' + esc(s && s.sam ? s.sam : '') + '" spellcheck="false" autocomplete="off"><button class="btn" data-link>Привязать</button></span>' +
      '<span class="mut">Найдёт сотрудника в книге по логину и объединит: ФИО, должность, отдел, почта — из AD; пароль и избранное перейдут к нему. Всё — в журнал.</span><div class="lkerr" id="lk-err" hidden></div></div>';
    return h;
  }
  /* ---------- пароли (AddrBook) ---------- */
  var PWI = {}, PWT = { hide: 0, tick: 0, clip: 0 };
  function pwBlock(r) {
    return '<div class="pwb"><div class="f"><span class="k">Пароль</span><span class="v">' + (r.haspw ? '<span id="pwv" class="pwmask">••••••••••</span><span id="pwcd" class="mut"></span>' +
      '<button class="cp" data-pwshow title="Показать на 20 с (пишется в журнал)">' + svg('i-eye') + '</button><button class="cp" data-pwcopy title="Скопировать, буфер очистится через 30 с (пишется в журнал)">' + svg('i-copy') + '</button>' : '<span class="dim">нет</span>') +
      '<button class="cp" data-pwset title="' + (r.haspw ? 'Изменить пароль или логин' : 'Задать пароль') + '">' + svg('i-edit') + '</button></span></div>' +
      (r.haspw ? '<div class="f"><span class="k">Логин / учётка</span><span class="v">' + (r.pwl ? esc(r.pwl) + '<button class="cp" data-copy="' + esc(r.pwl) + '" data-msg="Логин скопирован">' + svg('i-copy') + '</button>' : '<span class="dim">не указан</span>') + '</span></div>' : '') +
      '<div class="pwm" id="pwm"></div><div id="pwh"></div></div>';
  }
  function pwInfo(r, force) {
    if (!force && PWI[r.k]) return pwInfoShow(r, PWI[r.k]);
    api('pw_info', { k: r.k }).then(function (j) { PWI[r.k] = j; if (S.sel === r.k) pwInfoShow(r, j); }).catch(function () {});
  }
  function pwInfoShow(r, j) {
    var m = $('pwm'), hh = $('pwh'); if (!m) return;
    var c = j.cur;
    m.innerHTML = c ? 'Изменён ' + esc(fdt(c.upd)) + ' · ' + esc(who(c.by)) + '<br>' + (c.vat ? 'Смотрел ' + esc(fdt(c.vat)) + ' · ' + esc(who(c.vby)) : 'После смены никто не смотрел') : '';
    if (!j.old.length) { hh.innerHTML = ''; return; }
    hh.innerHTML = '<details class="pwold"' + (PWI.open === r.k ? ' open' : '') + '><summary>Прежние пароли · ' + j.old.length + '</summary>' + j.old.map(function (o) {
      return '<div class="po" data-oid="' + o.id + '"><div><div>' + esc(fdt(o.upd)) + ' <span class="mut">· ' + esc(who(o.by)) + '</span></div><div class="mut">заменён ' + esc(fdt(o.gone)) + ' · ' + esc(who(o.gby)) + (o.login ? ' · логин ' + esc(o.login) : '') + '</div><div class="pwo" hidden></div></div>' +
        '<button class="cp" data-pwoshow title="Показать на 20 с (пишется в журнал)">' + svg('i-eye') + '</button><button class="cp" data-pwrest title="Вернуть этот пароль (текущий уйдёт в прежние)">' + svg('i-undo') + '</button></div>'; }).join('') + '</details>';
    hh.querySelector('details').ontoggle = function () { PWI.open = this.open ? r.k : ''; };
  }
  function pwMask() { clearTimeout(PWT.hide); clearInterval(PWT.tick); var e = $('pwv'); if (e) { e.textContent = '••••••••••'; e.className = 'pwmask'; } var c = $('pwcd'); if (c) c.textContent = '';
    [].forEach.call(document.querySelectorAll('.pwo'), function (x) { x.textContent = ''; x.hidden = true; });
    [].forEach.call(document.querySelectorAll('.pwc.on'), function (x) { x.textContent = '••••••'; x.classList.remove('on'); }); }
  function pwReveal(el, pw) {   // показать на 20 с, затем снова точки
    pwMask(); el.textContent = pw; el.hidden = false; if (el.id === 'pwv') el.className = 'pwtxt'; if (el.classList.contains('pwc')) { el.classList.add('on'); el.title = pw; }
    var sec = CFG.pw_show_sec || 20, left = sec, c = $('pwcd'); if (c && el.id === 'pwv') c.textContent = left + ' с';
    PWT.tick = setInterval(function () { left--; if (c && el.id === 'pwv') c.textContent = left + ' с'; }, 1000);
    PWT.hide = setTimeout(pwMask, sec * 1000);
  }
  function pwCopy(pw) {   // скопировать; через 30 с затереть буфер (если вкладка в фокусе — так разрешает браузер)
    var cs = CFG.pw_clip_sec || 30;
    copy(pw, 'Пароль скопирован — буфер очистится через ' + cs + ' с');
    clearTimeout(PWT.clip);
    PWT.clip = setTimeout(function () {
      var wipe = function () { if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(' ').catch(function () {}); else copy(' ', 'Буфер очищен'); };
      if (document.hasFocus()) wipe(); else window.addEventListener('focus', function f() { window.removeEventListener('focus', f); wipe(); });
    }, cs * 1000);
  }
  function pwGen() {   // 14 символов, без похожих (0/O/o, 1/l/I), обязательно строчные, заглавные, цифры, знак
    var sets = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!#%+=?@*-_'], all = sets.join(''), out = [];
    var rnd = function (n) { var u = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(u); while (u[0] >= lim); return u[0] % n; };
    sets.forEach(function (st) { out.push(st[rnd(st.length)]); });
    while (out.length < 14) out.push(all[rnd(all.length)]);
    for (var i = out.length - 1; i > 0; i--) { var j = rnd(i + 1), t = out[i]; out[i] = out[j]; out[j] = t; }
    return out.join('');
  }
  function pwForm(r) {
    var lg = r.pwl || (r.haspw ? '' : (r.mail || r.sam || ''));
    $('mtitle').textContent = (r.haspw ? 'Пароль: ' : 'Новый пароль: ') + r.fio;
    $('mbody').innerHTML = '<form id="pform" class="mform" autocomplete="off">' +
      '<label class="fl"><span>Логин / учётка</span><input id="pf-login" value="' + esc(lg) + '" maxlength="120" placeholder="' + esc(r.mail || 'логин') + '" autocomplete="off" spellcheck="false"></label>' +
      '<label class="fl"><span>' + (r.haspw ? 'Новый пароль (пусто — оставить прежний)' : 'Пароль *') + '</span><span class="pwin"><input id="pf-pw" type="password" maxlength="500" autocomplete="new-password" spellcheck="false"' + (r.haspw ? '' : ' required') + '>' +
      '<button type="button" class="cp" data-pfeye title="Показать / скрыть">' + svg('i-eye') + '</button><button type="button" class="btn" data-pfgen title="14 символов, без похожих 0/O, 1/l">' + svg('i-dice') + 'Сгенерировать</button></span></label>' +
      '<div class="merr" id="pf-err" hidden></div>' +
      '<div class="mact">' + (r.haspw ? '<button type="button" class="btn dng" data-pfdel>' + svg('i-trash') + 'Стереть</button>' : '') + '<span class="mut">' + (r.haspw ? 'Прежний пароль сохранится в истории.' : 'Изменения попадают в журнал (без значения).') + '</span><span class="sp"></span>' +
      '<button type="button" class="btn" data-mcancel>Отмена</button><button type="submit" class="btn pri">Сохранить</button></div></form>';
    $('modal').hidden = false; (r.haspw ? $('pf-pw') : (lg ? $('pf-pw') : $('pf-login'))).focus();
    var box = $('mbody'), pw = $('pf-pw');
    box.querySelector('[data-mcancel]').onclick = function () { $('modal').hidden = true; };
    box.querySelector('[data-pfeye]').onclick = function () { pw.type = pw.type === 'password' ? 'text' : 'password'; };
    box.querySelector('[data-pfgen]').onclick = function () { pw.value = pwGen(); pw.type = 'text'; pw.focus(); pw.select(); };
    var err = function (er) { var m = $('pf-err'); m.textContent = er.message; m.hidden = false; };
    var done = function (msg) { PWI[r.k] = null; $('modal').hidden = true; toast(msg); return load(true); };
    var del = box.querySelector('[data-pfdel]');
    if (del) del.onclick = function () { ask({ title: 'Стереть пароль?', text: esc(r.fio) + '<br><span class="mut">Его можно будет вернуть из «Прежних паролей».</span>', ok: 'Стереть', danger: true, icon: 'i-trash' }).then(function (v) { if (!v) return; api('pw_set', { k: r.k, pw: '', login: '' }).then(function () { return done('Пароль стёрт — прежний в истории'); }).catch(err); }); };
    $('pform').onsubmit = function (e) {
      e.preventDefault();
      var v = pw.value, b = { k: r.k, login: $('pf-login').value };
      if (v === '' && !r.haspw) { err(new Error('Введите пароль или нажмите «Сгенерировать»')); return; }
      b.pw = v === '' ? null : v;
      var btn = this.querySelector('[type=submit]'); btn.disabled = true;
      api('pw_set', b).then(function (j) { return done(v === '' ? (j.changed ? 'Логин сохранён' : 'Без изменений') : (r.haspw ? 'Пароль изменён — прежний в истории' : 'Пароль сохранён')); }).catch(function (er) { err(er); btn.disabled = false; });
    };
  }
  /* ---------- «Настройка Outlook» (AddrBook): почта Hoster.kz + книга PC0263 для CalDav Synchronizer ---------- */
  var OL = null, OLR = null;
  function olForm(r) {
    OLR = r;
    if (!OL) { api('ol').then(function (j) { OL = j.ol; olForm(r); }).catch(function (er) { toast(er.message); }); return; }
    var o = OL, mail = r && r.mail, hasPw = r && r.haspw;
    var row = function (k, v, cp, note) { return '<tr><th>' + k + '</th><td><code>' + esc(v) + '</code>' + (note ? ' <span class="mut">' + note + '</span>' : '') + '</td><td class="oc">' + (cp ? '<button class="cp" data-copy="' + esc(v) + '" data-msg="' + esc(k) + ' — скопировано">' + svg('i-copy') + '</button>' : '') + '</td></tr>'; };
    var txt = function (k, v) { return '<tr><th>' + k + '</th><td>' + v + '</td><td class="oc"></td></tr>'; };
    var pwRow = function (k, which, note) { return '<tr><th>' + k + '</th><td><span class="pwc olpw">••••••••</span>' + (note ? ' <span class="mut">' + note + '</span>' : '') + '</td><td class="oc"><button class="cp" data-olact="show" data-olpw="' + which + '" title="Показать на 20 с (пишется в журнал)">' + svg('i-eye') + '</button><button class="cp" data-olact="copy" data-olpw="' + which + '" title="Скопировать, буфер очистится через 30 с (пишется в журнал)">' + svg('i-copy') + '</button></td></tr>'; };
    var user = mail ? row('Имя пользователя', r.mail, 1) : txt('Имя пользователя', 'полный адрес почты сотрудника');
    var mpw = !r ? txt('Пароль', 'пароль от почты сотрудника — в его карточке') : hasPw ? pwRow('Пароль', 'mail', 'из книги') :
      txt('Пароль', '<span class="dim">в книге не задан</span> <button class="btn" data-olpwset="' + esc(r.k) + '">' + svg('i-edit') + 'Задать</button>');
    $('mtitle').textContent = 'Настройка Outlook' + (r ? ': ' + r.fio : '');
    $('mbody').innerHTML = '<div class="olf">' +
      '<p class="mut">' + (r ? 'Почта и пароль подставлены из карточки. ' : 'Общие параметры. Для конкретного сотрудника — кнопка «Настройка Outlook» в его карточке (подставит почту и пароль). ') + 'Пароли — только кнопками, каждый просмотр пишется в журнал.</p>' +
      '<div class="olg"><div><div class="sec">' + svg('i-mail') + 'Входящая почта (IMAP) · Hoster.kz</div><table class="olt">' + row('Сервер', o.mail_host, 1) + row('Порт', String(o.imap_port), 1) + txt('Шифрование', esc(o.ssl)) + user + mpw + '</table></div>' +
      '<div><div class="sec">' + svg('i-mail') + 'Исходящая почта (SMTP)</div><table class="olt">' + row('Сервер', o.mail_host, 1) + row('Порт', String(o.smtp_port), 1) + txt('Шифрование', esc(o.ssl)) + txt('Авторизация', 'требуется · тот же логин и пароль, что для входящей') + '</table></div></div>' +
      '<div class="sec">' + svg('i-book') + 'Адресная книга · CalDav Synchronizer → New profile → CardDAV</div><table class="olt">' +
      row('Name', o.dav_name, 1) + txt('Outlook folder', 'нажать «…» → выбрать папку <code>Контакты</code>') + row('DAV URL', o.dav_url, 1) + row('Username', o.dav_user, 1) +
      pwRow('Password', 'dav', 'общая учётка PC0263, одна на всех') + row('Synchronization mode', o.dav_mode, 1, '— только чтение с сервера') + row('Synchronization interval', o.dav_int, 0) + '</table>' +
      '<p class="mut">В книге PC0263 — только сотрудники с почтой; портал обновляет её каждые 15 минут. Правки в Outlook не сохраняются: режим Replicate каждый раз берёт копию с сервера.</p>' +
      '<div class="mact"><button class="btn pri" data-olall>' + svg('i-copy') + 'Скопировать всё (без паролей)</button><span class="sp"></span><button class="btn" data-mcancel>Закрыть</button></div></div>';
    $('modal').hidden = false;
    $('mbody').querySelector('[data-mcancel]').onclick = function () { pwMask(); $('modal').hidden = true; };
  }
  function olPw(op) {
    var which = op.getAttribute('data-olpw'), act = op.getAttribute('data-olact'), cell = op.closest('tr').querySelector('.pwc');
    if (act === 'show' && cell.classList.contains('on')) { pwMask(); return; }
    var cb = lastBtn; lastBtn = null;
    (which === 'dav' ? api('dav_pw', {}) : api('pw_get', { k: OLR.k })).then(function (j) {
      if (act === 'copy') { lastBtn = cb; pwCopy(j.pw); } else pwReveal(cell, j.pw);
      if (which === 'mail') PWI[OLR.k] = null;
    }).catch(function (er) { toast(er.message); });
  }
  function olCopyAll() {
    var o = OL, r = OLR, u = r && r.mail ? r.mail : 'полный адрес почты';
    copy(['Настройка почты Hoster.kz' + (r ? ' — ' + r.fio : ''), '',
      'Входящая почта (IMAP)', 'Сервер: ' + o.mail_host, 'Порт: ' + o.imap_port, 'Шифрование: ' + o.ssl, 'Имя пользователя: ' + u, 'Пароль: пароль от почты', '',
      'Исходящая почта (SMTP)', 'Сервер: ' + o.mail_host, 'Порт: ' + o.smtp_port, 'Шифрование: ' + o.ssl, 'Требуется авторизация: да', 'Имя пользователя: ' + u, 'Пароль: тот же, что и выше', '',
      'Адресная книга (CalDav Synchronizer, CardDAV)', 'Name: ' + o.dav_name, 'Outlook folder: Контакты', 'DAV URL: ' + o.dav_url, 'Username: ' + o.dav_user, 'Password: (скопировать отдельно на портале)',
      'Synchronization mode: ' + o.dav_mode, 'Synchronization interval: ' + o.dav_int].join('\r\n'), 'Настройки скопированы (без паролей)');
  }
  function vcard(r) {
    var p = r.fio.split(' '), e = function (s) { return String(s || '').replace(/([,;\\])/g, '\\$1'); };
    var v = ['BEGIN:VCARD', 'VERSION:3.0', 'FN:' + e(r.fio), 'N:' + e(p[0]) + ';' + e(p.slice(1).join(' ')) + ';;;', 'ORG:' + e(r.company || 'Демо-предприятие') + (r.dept ? ';' + e(r.dept) : '')];
    if (r.title) v.push('TITLE:' + e(r.title)); if (r.phone) v.push('TEL;TYPE=WORK,VOICE:' + r.phone); if (r.mail) v.push('EMAIL;TYPE=WORK:' + r.mail);
    v.push('END:VCARD');
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([v.join('\r\n') + '\r\n'], { type: 'text/vcard;charset=utf-8' }));
    a.download = r.fio.replace(/[\\\/:*?"<>|]+/g, '') + '.vcf'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }

  /* ---------- действия ---------- */
  function setFav(k, on) { var r = byK(k); if (!r) return; r.fav = on ? 1 : 0; renderNav(); render(); api('fav', { k: k, on: on }).catch(function (e) { r.fav = on ? 0 : 1; render(); toast(e.message); }); }
  function setInbook(k, on) { var r = byK(k); if (!r) return; api('inbook', { k: k, on: on }).then(function () { r.inbook = on ? 1 : 0; fillDepts(); renderNav(); render(); toast(on ? 'Снова в книге' : 'Убран из книги — пропадёт из Outlook при следующей раздаче'); }).catch(function (e) { toast(e.message); }); }
  document.addEventListener('click', function (e) {
    var t = e.target;
    lastBtn = t.closest('[data-copy],[data-rpw="copy"],[data-pwcopy],[data-copyall],[data-olact="copy"],[data-olall]');
    var op = t.closest('[data-olact]'); if (op) { e.stopPropagation(); olPw(op); return; }
    if (t.closest('[data-olall]')) { olCopyAll(); return; }
    if (t.closest('[data-olpwset]')) { var ro = byK(t.closest('[data-olpwset]').getAttribute('data-olpwset')); if (ro) pwForm(ro); return; }
    var rp = t.closest('[data-rpw]'); if (rp) { e.stopPropagation(); var rk = rp.getAttribute('data-k'), rr = byK(rk), act = rp.getAttribute('data-rpw'); if (!rr) return;
      if (act === 'set') { pwForm(rr); return; }
      var cell = rp.parentNode.querySelector('.pwc');
      if (act === 'show' && cell && cell.classList.contains('on')) { pwMask(); return; }
      var cb = lastBtn; lastBtn = null;
      api('pw_get', { k: rk }).then(function (j) { if (act === 'copy') { lastBtn = cb; pwCopy(j.pw); } else if (cell) pwReveal(cell, j.pw); PWI[rk] = null; if (S.sel === rk) pwInfo(rr, true); }).catch(function (er) { toast(er.message); });
      return; }
    var cp = t.closest('[data-copy]'); if (cp) { e.stopPropagation(); copy(cp.getAttribute('data-copy'), cp.getAttribute('data-msg')); return; }
    var fv = t.closest('[data-fav]'); if (fv) { e.stopPropagation(); var r0 = byK(fv.getAttribute('data-fav')); if (r0) setFav(r0.k, !r0.fav); return; }
    var ib = t.closest('[data-inbook]'); if (ib) { var r1 = byK(ib.getAttribute('data-inbook')); if (r1) setInbook(r1.k, !r1.inbook); return; }
    if (t.closest('[data-stop]')) return;
    if (t.closest('[data-close]')) { S.sel = ''; render(); return; }
    var r2 = S.sel && byK(S.sel);
    if (t.closest('[data-copyall]') && r2) { copy([r2.fio, r2.title, r2.dept, r2.phone ? 'вн. ' + r2.phone : '', r2.mail].filter(Boolean).join('\n'), 'Контакт скопирован'); return; }
    if (t.closest('[data-vcf]') && r2) { vcard(r2); return; }
    if (t.closest('[data-medit]') && r2) { manForm(r2); return; }
    if (t.closest('[data-pwshow]') && r2) { var pv = $('pwv'); if (pv && pv.className === 'pwtxt') { pwMask(); return; } api('pw_get', { k: r2.k }).then(function (j) { var e = $('pwv'); if (e) pwReveal(e, j.pw); PWI[r2.k] = null; pwInfo(r2, true); }).catch(function (er) { toast(er.message); }); return; }
    if (t.closest('[data-pwcopy]') && r2) { var cb2 = lastBtn; lastBtn = null; api('pw_get', { k: r2.k }).then(function (j) { lastBtn = cb2; pwCopy(j.pw); PWI[r2.k] = null; pwInfo(r2, true); }).catch(function (er) { toast(er.message); }); return; }
    if (t.closest('[data-pwset]') && r2) { pwForm(r2); return; }
    if (t.closest('[data-olset]') && r2) { olForm(r2); return; }
    var po = t.closest('[data-oid]');
    if (po && r2 && t.closest('[data-pwoshow]')) { var oe = po.querySelector('.pwo'); if (!oe.hidden) { pwMask(); return; } api('pw_get', { k: r2.k, id: +po.getAttribute('data-oid') }).then(function (j) { pwReveal(oe, j.pw); }).catch(function (er) { toast(er.message); }); return; }
    if (po && r2 && t.closest('[data-pwrest]')) { var oid = +po.getAttribute('data-oid'); ask({ title: 'Вернуть прежний пароль?', text: esc(r2.fio) + '<br><span class="mut">Текущий уйдёт в «Прежние пароли».</span>', ok: 'Вернуть', icon: 'i-undo' }).then(function (v) { if (!v) return; api('pw_restore', { k: r2.k, id: oid }).then(function () { PWI[r2.k] = null; toast('Прежний пароль возвращён'); return load(true); }).catch(function (er) { toast(er.message); }); }); return; }
    if (t.closest('[data-mdel]') && r2) { manDel(r2); return; }
    var np = t.closest('[data-nph]'); if (np && r2) { var non = np.getAttribute('data-nph') === '1'; api('nophone', { k: r2.k, on: non ? 1 : 0 }).then(function () { toast(non ? 'Отмечено: без телефона — норма' : 'Отметка снята'); return load(true); }).catch(function (er) { toast(er.message); }); return; }
    if (t.closest('[data-adqc]') && r2) { api('adq_confirm', { k: r2.k }).then(function (j) { toast('Подтверждено: ' + j.confirmed + (j.auto ? ' — запишет задача SRV296' : ' — автозапись выключена, запись через ad_fill')); return load(true); }).catch(function (er) { toast(er.message); }); return; }
    var aq = t.closest('[data-adq]'); if (aq && r2) { var aon = aq.getAttribute('data-adq') === '1', avn = aq.getAttribute('data-vn') || '';
      if (aon && !avn) { var rb = aq.parentNode.querySelector('input[name=adqvn]:checked'); avn = rb ? rb.value : ''; }
      var doAq = function () { api('adq', { k: r2.k, on: aon ? 1 : 0, vn: avn }).then(function (j) { toast(aon ? 'В очереди на запись в AD: ' + j.queued : 'Убран из очереди'); return load(true); }).catch(function (er) { toast(er.message); }); };
      if (!aon) { doAq(); return; }
      var ti = r2.ti || {}, ob = ti.t === 'busy' ? rowBy(ti.other) : null;
      ask({ title: ti.t === 'busy' ? 'Переназначить номер?' : 'Записать номер в AD?', icon: 'i-check', ok: 'В очередь',
        text: esc(r2.fio) + ' · ipPhone <b>' + esc(ti.ip || 'пусто') + '</b> → <b>' + esc(avn) + '</b>' + (ob ? '<br>' + esc(ob.fio) + ' · ipPhone <b>' + esc(ti.oip) + '</b> → <b>очистить</b>' : '') +
          '<br><span class="mut">Портал сам в AD не пишет: операция попадёт в очередь, её запишет задание на SRV296 под вашей учёткой (проба, затем запись, с бэкапом).</span>' }).then(function (y) { if (y) doAq(); }); return; }
    var ak = t.closest('[data-ack]'); if (ak && r2) { var on = ak.getAttribute('data-ack') === '1';
      var doAck = function (note) { api('ack', { k: r2.k, on: on ? 1 : 0, note: note || '' }).then(function () { toast(on ? 'Отмечен: проверен, работает' : 'Отметка снята'); return load(true); }).catch(function (er) { toast(er.message); }); };
      if (!on) { doAck(''); return; }
      ask({ title: 'Проверен, работает', icon: 'i-check', text: esc(r2.fio) + '<br><span class="mut">Снова попадёт в «Проверку» через ' + (D.ack_days || 180) + ' дн.</span>', input: 'Заметка (необязательно): филиал Подразделение Аврора, подрядчик, сверено с отделом кадров…', ok: 'Отметить' }).then(function (v) { if (v === null || v === false) return; doAck(v === true ? '' : v); }); return; }
    if (t.closest('[data-toarch]') && r2) { ask({ title: 'Перевести в архив?', icon: 'i-arch', danger: true, ok: 'В архив', text: esc(r2.fio) + '<br><span class="mut">Запись пропадёт из книги и Outlook при следующей раздаче, пароль сохранится. Вернуть можно из «Архива».</span>' }).then(function (v) { if (!v) return;
      api('man_flag', { k: r2.k, flag: 'arch' }).then(function () { toast('Переведён в архив'); return load(true); }).catch(function (er) { toast(er.message); }); }); return; }
    if (t.closest('[data-unarch]') && r2) { api('man_flag', { k: r2.k, flag: '' }).then(function () { toast('Возвращён в книгу'); return load(true); }).catch(function (er) { toast(er.message); }); return; }
    var mg = t.closest('[data-merge]'); if (mg && r2) { var into = mg.getAttribute('data-merge'), tr2 = byK(into);
      ask({ title: 'Объединить с сотрудником AD?', icon: 'i-users', ok: 'Объединить', text: '<span class="mut">Ручная запись</span> ' + esc(r2.fio) + '<br><span class="mut">Сотрудник AD</span> <b>' + esc(tr2 ? tr2.fio : '') + '</b><br><span class="mut">Пароль, прежние пароли и избранное перейдут к записи из AD, ручная запись удалится. Всё пишется в журнал.</span>' }).then(function (v) { if (!v) return;
      doMerge('man_merge', { k: r2.k, into: into }, r2, tr2 ? tr2.fio : 'сотрудник AD', function (er) { toast(er.message); }); }); return; }
    if (t.closest('[data-link]') && r2) { var sm = ($('lk-sam').value || '').trim(), le = $('lk-err'); le.hidden = true; if (!sm) { $('lk-sam').focus(); return; }
      ask({ title: 'Привязать к AD?', icon: 'i-user', ok: 'Привязать', text: esc(r2.fio) + ' → учётка <b>' + esc(sm) + '</b><br><span class="mut">Ручная запись объединится с сотрудником из AD: данные — из AD, пароль и избранное перейдут к нему. Всё пишется в журнал.</span>' }).then(function (v) { if (!v) return;
      doMerge('man_link', { k: r2.k, sam: sm }, r2, sm, function (er) { le.textContent = er.message; le.hidden = false; }); }); return; }
    var tr = t.closest('tr.r, .col'); if (tr) { if (S.sel !== tr.getAttribute('data-k')) pwMask(); S.sel = tr.getAttribute('data-k'); render(); return; }
    var g = t.closest('tr.g'); if (g) { var d = g.getAttribute('data-g'); collapsed[d] = !collapsed[d]; render(); return; }
    var s = t.closest('th[data-sort]'); if (s) { var k = s.getAttribute('data-sort'); if (S.sort === k) S.dir = -S.dir; else { S.sort = k; S.dir = 1; } render(); return; }
    var l = t.closest('[data-l]'); if (l && !l.disabled) { var x = l.getAttribute('data-l'); S.letter = S.letter === x ? '' : x; render(); return; }
    if (t.closest('[data-adqall]')) { ask({ title: 'Подтвердить всю очередь?', icon: 'i-check', ok: 'Подтвердить', text: 'Все операции «Записать в AD», ждущие подтверждения.<br><span class="mut">Каждая запишется, только если в AD сейчас то же значение, что при постановке; перед записью — бэкап.</span>' }).then(function (y) { if (!y) return;
      api('adq_confirm', { all: 1 }).then(function (j) { toast('Подтверждено: ' + j.confirmed); return load(true); }).catch(function (er) { toast(er.message); }); }); return; }
    var jb = t.closest('[data-jump]'); if (jb) { S.menu = jb.getAttribute('data-jump'); S.chip = 'all'; S.dept = ''; S.letter = ''; S.view = 'list'; renderNav(); render(); return; }
    var c = t.closest('[data-c]'); if (c) { S.chip = c.getAttribute('data-c'); render(); return; }
    var v = t.closest('[data-v]'); if (v) { S.view = v.getAttribute('data-v'); if (S.view !== 'dep' && S.menu === 'dep') S.menu = 'all'; renderNav(); render(); return; }
  });
  var qt; $('q').addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(function () { S.q = $('q').value; S.letter = ''; render(); }, 80); });
  $('dept').onchange = function () { S.dept = this.value; render(); };
  $('sbtn').onclick = function () { $('side').classList.toggle('open'); };
  $('syncbtn').onclick = function () { var b = this; b.disabled = true; toast('Сбор из AD…'); api('sync_now', {}).then(function (j) { toast(j.ok ? 'Данные обновлены' : 'Сбор с ошибкой: ' + (j.err || '')); return load(true); }).catch(function (e) { toast(e.message); }).then(function () { b.disabled = false; }); };
  $('xlsbtn').onclick = function () { if (D) exportXlsx(); };
  $('addbtn').onclick = function () { if (D) manForm(null); };
  $('olbtn').onclick = function () { if (D) olForm(null); };
  $('mclose').onclick = function () { $('modal').hidden = true; };
  document.addEventListener('keydown', function (e) {
    var inInput = /INPUT|TEXTAREA|SELECT/.test((e.target || {}).tagName || '');
    if (e.key === '/' && !inInput) { e.preventDefault(); $('q').focus(); $('q').select(); return; }
    if (e.key === 'Escape') { if (!$('modal').hidden) { $('modal').hidden = true; return; } if (S.sel) { S.sel = ''; render(); return; } if (S.q) { $('q').value = ''; S.q = ''; render(); } return; }
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && VIEW.length && (!inInput || e.target.id === 'q')) {
      e.preventDefault(); var i = -1; for (var j = 0; j < VIEW.length; j++) if (VIEW[j].k === S.sel) i = j;
      i = Math.max(0, Math.min(VIEW.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))); S.sel = VIEW[i].k; render();
      var el = document.querySelector('tr.pick'); if (el) el.scrollIntoView({ block: 'nearest' });
    }
    if (e.key === 'Enter' && e.target.id === 'q' && VIEW.length === 1) { S.sel = VIEW[0].k; render(); }
  });

  /* ---------- ручные контакты (AddrBook) ---------- */
  function manForm(r) {
    var v = r || { fio: '', title: '', dept: '', company: 'ТОО "Демо-предприятие"', phone: '', mail: '' };
    var depts = {}; ROWS.forEach(function (x) { if (x.dept) depts[x.dept] = 1; });
    var fld = function (id, t, val, ph, extra) { return '<label class="fl"><span>' + t + '</span><input id="mf-' + id + '" value="' + esc(val) + '" placeholder="' + esc(ph || '') + '"' + (extra || '') + '></label>'; };
    $('mtitle').textContent = r ? 'Изменить контакт' : 'Новый контакт';
    $('mbody').innerHTML = '<form id="mform" class="mform" autocomplete="off">' +
      fld('fio', 'ФИО или название *', v.fio, 'Иванов Иван Иванович / Филиал Подразделение Аврора, приёмная', ' required maxlength="120"') +
      fld('title', 'Должность', v.title, '', ' maxlength="120"') +
      fld('dept', 'Подразделение', v.dept, 'можно выбрать из списка', ' list="mf-depts" maxlength="120"') +
      '<datalist id="mf-depts">' + Object.keys(depts).sort(function (a, b) { return a.localeCompare(b, 'ru'); }).map(function (d) { return '<option value="' + esc(d) + '">'; }).join('') + '</datalist>' +
      fld('company', 'Организация', v.company, '', ' maxlength="120"') +
      '<label class="fl"><span>Где показывать</span><select id="mf-flag" class="sel"><option value="">В книге (все видят, уходит в Outlook)</option><option value="hid">Служебные учётки — только AddrBook</option><option value="arch">Архив — только AddrBook</option></select></label>' +
      '<div class="row2">' + fld('phone', 'Телефон', v.phone, '1234 или +7 700 …', ' maxlength="40" inputmode="tel"') + fld('mail', 'Email', v.mail, 'name@demo.local', ' maxlength="120" type="email"') + '</div>' +
      '<div class="merr" id="mf-err" hidden></div>' +
      '<div class="mact"><span class="mut">Для книги нужен телефон или email. Изменения попадают в журнал.</span><span class="sp"></span><button type="button" class="btn" data-mcancel>Отмена</button><button type="submit" class="btn pri">' + (r ? 'Сохранить' : 'Добавить') + '</button></div></form>';
    $('mf-flag').value = v.flag || (S.menu === 'hid' || S.menu === 'arch' ? S.menu : '');
    $('modal').hidden = false; $('mf-fio').focus();
    $('mbody').querySelector('[data-mcancel]').onclick = function () { $('modal').hidden = true; };
    $('mform').onsubmit = function (e) {
      e.preventDefault();
      var b = { k: r ? r.k : '' }; ['fio', 'title', 'dept', 'company', 'phone', 'mail', 'flag'].forEach(function (f) { b[f] = $('mf-' + f).value; });
      var btn = this.querySelector('[type=submit]'); btn.disabled = true;
      api('man_save', b).then(function (j) { $('modal').hidden = true; S.sel = j.k; toast(r ? 'Контакт сохранён' : 'Контакт добавлен'); return load(true); })
        .catch(function (er) { var m = $('mf-err'); m.textContent = er.message; m.hidden = false; btn.disabled = false; });
    };
  }
  function manDel(r) {
    ask({ title: 'Удалить контакт?', icon: 'i-trash', danger: true, ok: 'Удалить', text: esc(r.fio) + '<br><span class="mut">Он пропадёт и из Outlook при следующей раздаче. Запись останется в журнале.</span>' }).then(function (v) { if (!v) return;
    api('man_del', { k: r.k }).then(function () { S.sel = ''; toast('Контакт удалён'); return load(); }).catch(function (e) { toast(e.message); }); });
  }

  /* ---------- журнал ---------- */
  /* ---------- «Настройки» (AddrBook, v1.9b): правила книги без правки кода ---------- */
  function cfgForm() {
    $('mtitle').textContent = 'Настройки книги'; $('mbody').innerHTML = '<p class="mut">Загрузка…</p>'; $('modal').hidden = false;
    api('cfg').then(function (j) {
      var secs = [], by = {};
      j.items.forEach(function (it) { if (!by[it.sec]) { by[it.sec] = []; secs.push(it.sec); } by[it.sec].push(it); });
      var fld = function (it) {
        var id = 'cf-' + it.k, ch = String(it.v) !== String(it.def), up = it.upd ? 'изменено ' + fdt(it.upd.at) + ' · ' + who(it.upd.by) : '';
        var dv = it.t === 'bool' ? (it.def ? 'вкл.' : 'выкл.') : String(it.def).replace(/\n/g, ', ');
        var meta = '<span class="cfm">' + (ch ? 'по умолчанию: ' + esc(dv) + (up ? ' · ' + esc(up) : '') : 'по умолчанию') + '</span>';
        if (it.t === 'bool') return '<label class="cfr cfb"><button type="button" class="sw' + (it.v ? ' on' : '') + '" data-cfk="' + it.k + '"></button><span><b>' + esc(it.label) + '</b>' + (it.hint ? '<i>' + esc(it.hint) + '</i>' : '') + meta + '</span></label>';
        var inp = it.t === 'text' ? '<textarea id="' + id + '" data-cfk="' + it.k + '" rows="3" spellcheck="false">' + esc(it.v) + '</textarea>'
          : '<input id="' + id + '" data-cfk="' + it.k + '" value="' + esc(it.v) + '"' + (it.t === 'int' ? ' type="number" min="' + it.min + '" max="' + it.max + '"' : '') + ' spellcheck="false">';
        return '<div class="cfr"><label for="' + id + '"><b>' + esc(it.label) + '</b>' + (it.hint && it.t !== 'int' ? '<i>' + esc(it.hint) + '</i>' : '') + meta + '</label><span class="cfi">' + inp + (it.t === 'int' && it.hint ? '<em>' + esc(it.hint) + '</em>' : '') + '</span><span class="cfe" data-cfe="' + it.k + '"></span></div>';
      };
      var h = '<form id="cform" class="cff" autocomplete="off"><p class="mut">Правила книги для группы AddrBook. Каждое изменение — в журнал (было → стало, кто). Действует сразу после «Сохранить» (у остальных — после обновления страницы).</p>' +
        secs.map(function (s) { return '<div class="sec">' + esc(s) + '</div>' + by[s].map(fld).join('') + (s === 'Настройка Outlook' ? '<div class="cfr"><label><b>DAV URL и учётка PC0263</b><i>задаются в раздаче (dav.php) — здесь только для справки</i></label><span class="cfi"><code>' + esc(j.fixed.dav_url) + '</code> · <code>' + esc(j.fixed.dav_user) + '</code></span></div>' : ''); }).join('') +
        '<div class="merr" id="cf-err" hidden></div><div class="mact"><span class="mut" id="cf-n">Без изменений</span><span class="sp"></span><button type="button" class="btn" data-mcancel>Закрыть</button><button type="submit" class="btn pri" disabled>Сохранить</button></div></form>';
      $('mbody').innerHTML = h;
      var f = $('cform'), orig = {}; j.items.forEach(function (it) { orig[it.k] = it; });
      var val = function (el) { return el.tagName === 'BUTTON' ? (el.classList.contains('on') ? 1 : 0) : el.value; };
      var diff = function () { var d = {}; [].forEach.call(f.querySelectorAll('[data-cfk]'), function (el) { var k = el.getAttribute('data-cfk'), v = val(el); if (String(v).replace(/\r/g, '').trim() !== String(orig[k].v)) d[k] = v; }); return d; };
      var upd = function () { var n = Object.keys(diff()).length; f.querySelector('[type=submit]').disabled = !n; $('cf-n').textContent = n ? 'Изменено: ' + n : 'Без изменений'; };
      f.addEventListener('input', upd);
      f.addEventListener('click', function (e) { var b = e.target.closest('button.sw[data-cfk]'); if (b) { b.classList.toggle('on'); upd(); } });
      f.querySelector('[data-mcancel]').onclick = function () { $('modal').hidden = true; };
      f.onsubmit = function (e) {
        e.preventDefault(); var d = diff(), btn = f.querySelector('[type=submit]'); btn.disabled = true;
        [].forEach.call(f.querySelectorAll('[data-cfe]'), function (x) { x.textContent = ''; }); $('cf-err').hidden = true;
        fetch('api.php?a=cfg_set', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify({ v: d }) })
          .then(function (r) { return r.json(); }).then(function (r) {
            if (r.error) { $('cf-err').textContent = r.error; $('cf-err').hidden = false; Object.keys(r.fields || {}).forEach(function (k) { var x = f.querySelector('[data-cfe="' + k + '"]'); if (x) x.textContent = r.fields[k]; }); btn.disabled = false; return; }
            OL = null; toast('Настройки сохранены: ' + r.changed); $('modal').hidden = true; return load(true);
          }).catch(function (er) { $('cf-err').textContent = er.message; $('cf-err').hidden = false; btn.disabled = false; });
      };
    }).catch(function (e) { $('mbody').innerHTML = '<p>' + esc(e.message) + '</p>'; });
  }
  function showLog() {
    $('mtitle').textContent = 'Журнал изменений'; $('mbody').innerHTML = '<p class="mut">Загрузка…</p>'; $('modal').hidden = false;
    api('log').then(function (j) {
      var f = function (ts) { var d = new Date(ts * 1000), z = function (n) { return (n < 10 ? '0' : '') + n; }; return z(d.getDate()) + '.' + z(d.getMonth() + 1) + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()); };
      var h = '<div class="sec">Последние сборы</div><table>' + j.runs.map(function (r) { return '<tr><td>' + f(r.at) + '</td><td>' + (r.ok ? '<span style="color:var(--ok)">ок</span>' : '<span style="color:var(--err)">ошибка</span>') + '</td><td class="mut">AD ' + r.ad + ', служебных ' + r.svc + ', новых ' + r.added + ', изменено ' + r.changed + ', пропало ' + r.gone + ' · ' + r.sec + ' с</td><td class="mut">' + esc(r.err || '') + '</td></tr>'; }).join('') + '</table>';
      h += '<div class="sec">Изменения</div>' + (j.rows.length ? '<table>' + j.rows.map(function (r) { return '<tr><td style="white-space:nowrap">' + f(r.at) + '</td><td>' + esc(r.fio || r.k) + '</td><td class="mut">' + esc(r.field === '*' ? '' : r.field) + '</td><td>' + (r.old != null ? '<span class="mut">' + esc(r.old) + '</span> → ' : '') + esc(r.new || '') + '</td><td class="mut">' + esc(r.by === 'sync' ? 'из AD' : (r.by === 'import' ? 'старая книга' : r.by)) + '</td></tr>'; }).join('') + '</table>' : '<p class="mut">Пока изменений нет — журнал ведётся со второго сбора.</p>');
      $('mbody').innerHTML = h;
    }).catch(function (e) { $('mbody').innerHTML = '<p>' + esc(e.message) + '</p>'; });
  }

  /* ---------- выгрузка .xlsx (минимальный OOXML, zip без сжатия) ---------- */
  var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], central = [], off = 0;
    var u16 = function (v) { return [v & 255, (v >>> 8) & 255]; }, u32 = function (v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    files.forEach(function (f) {
      var name = enc.encode(f[0]), data = enc.encode(f[1]), crc = crc32(data);
      var head = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(head), name, data);
      central.push([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), name);
      off += head.length + name.length + data.length;
    });
    var cs = 0; central.forEach(function (c, i) { if (i % 2 === 0) { parts.push(new Uint8Array(c)); cs += c.length; } else { parts.push(c); cs += c.length; } });
    parts.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cs), u32(off), u16(0))));
    return new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function exportXlsx() {
    var x = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); };
    var cols = ['ФИО', 'Должность', 'Подразделение', 'Организация', 'Вн. номер', 'Email', 'Тип'];
    var L = 'ABCDEFG', rowsX = [cols].concat(VIEW.map(function (r) { return [r.fio, r.title, r.dept, r.company, r.phone, r.mail, r.src === 'svc' ? 'служебный' : (r.src === 'man' ? 'прочие' : 'сотрудник')]; }));
    var sd = rowsX.map(function (row, i) { return '<row r="' + (i + 1) + '">' + row.map(function (v, j) { return v === '' || v == null ? '' : '<c r="' + L[j] + (i + 1) + '" t="inlineStr"' + (i === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + x(v) + '</t></is></c>'; }).join('') + '</row>'; }).join('');
    var n = rowsX.length, W = [38, 40, 34, 22, 12, 30, 12];
    var files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Адресная книга" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'Адресная книга\'!$A$1:$G$' + n + '</definedName></definedNames></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFD9E1F2"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
      ['xl/worksheets/sheet1.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + W.map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('') + '</cols><sheetData>' + sd + '</sheetData><autoFilter ref="A1:G' + n + '"/></worksheet>']
    ];
    var d = new Date(), z = function (v) { return (v < 10 ? '0' : '') + v; };
    var a = document.createElement('a'); a.href = URL.createObjectURL(zip(files));
    a.download = 'Адресная_книга' + (S.dept ? '_' + S.dept.replace(/[\\\/:*?"<>|\s]+/g, '_') : '') + '_' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '.xlsx';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('Выгружено строк: ' + VIEW.length);
  }

  var rz; window.addEventListener('resize', function () { clearTimeout(rz); rz = setTimeout(render, 150); });
  load();
  setInterval(function () { if (document.visibilityState === 'visible' && $('modal').hidden) load(true); }, 5 * 60 * 1000);
})();
