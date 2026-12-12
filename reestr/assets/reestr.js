/* reestr.js — раздел «Реестр ИТ» (/reestr/). Метка: REESTR-JS v4 (30.11.2026; v4 — «Проверка» Важно/К сведению/Принято
   и «Это норма»; карта подсети 16×16; инвентаризация отдела; выгрузка в .xlsx без библиотек).
   REESTR-JS v6 (30.11.2026): карта v3 — окраска по активности за 30 дней (ping + вход в домен), точка «в сети сейчас»,
   резерв, сводка справа (свободные отрезки, «можно освободить»), фильтр «не видели > 30 дней»; режимы тип/подразделение убраны.
   REESTR-JS v7 (30.11.2026): вкладки подсетей из «Настроек» (без зашитых 190/191), раздел «Настройки» (диапазоны, подсети,
   сбор данных, журнал), диапазоны на карте и «первый свободный» по диапазону.
   REESTR-JS v8 (01.12.2026): «Настройки» спокойными строками — диапазоны правятся по клику; ч.2: справочники, подразделения,
   проверки и сроки (DAYS, OLD_MONTHS из api limits).
   REESTR-JS v18 (02.12.2026): в карточке ИБП/принтера/сети и т.п. вместо «Имя ПК» сразу «Модель» (имя ПК — в «Ещё поля»).
   REESTR-JS v17.9 (02.12.2026): у устройства без логина поле называется «Подразделение» (выбранное главнее AD), у сотрудника — «Подразделение — если нет в AD».
   REESTR-JS v17.8 (02.12.2026): «Подразделение — если нет в AD» в карточке — выпадающий список подразделений из AD;
   у выбранных галочками — «Подразделение…» разом.
   REESTR-JS v17.7 (02.12.2026): у iLO/iDRAC в колонке AD «—» (модуль управления сервера, с AD не сверяется).
   REESTR-JS v17.6 (02.12.2026): заголовок стоит ровно над значениями — слева, как текст; ✓ AD и «Замечания» по центру; между колонками отступ 20px.
   REESTR-JS v17.5 (02.12.2026): заголовки по центру (кроме IP), значения — слева от края колонки; ✓ AD и «Замечания» — по центру.
   REESTR-JS v17.4 (02.12.2026): в таблице все колонки, кроме IP, — по центру (и заголовки, и значения); IP шире (170px), чтобы следующая колонка не прижималась.
   REESTR-JS v17.3 (02.12.2026): ширины колонок «оборудования» — место делится ровнее: Название 32%, Тип 10%, Имя ПК 18%, Подразделение 17%.
   REESTR-JS v17.2 (02.12.2026): колонки — свой порядок для «оборудования» (IP · Название · Тип · Имя ПК · Подразделение · AD · Замечания),
   «Подразделение» там уже (16%); в «Колонках» стрелки ↑↓ — порядок запоминается в браузере.
   REESTR-JS v17.1 (02.12.2026): в «Справочниках» стрелки ↑↓ — порядок типов и статусов (так же в выпадающих списках карточки);
   у правки строки кнопка «Готово» (и Enter); при правках панель «Сохранить» прилипает к низу экрана.
   REESTR-JS v17 (02.12.2026): типы устройств по подсетям — галочки «Типы» в «Настройки → Подсети», в карточке только типы подсети.
   REESTR-JS v16.2 (01.12.2026): в «Настройки → Подсети» маска /24 видна рядом с адресом.
   REESTR-JS v16.1 (01.12.2026): подзаголовок — записей / свободно / в сети по текущей подсети.
   REESTR-JS v16 (01.12.2026): вид вкладки подсети из «Настроек» (пользователи/оборудование); для ПК из AD без записи — логин и тип подставлены.
   REESTR-JS v15.3 (01.12.2026): колонка «Подразделение» шире (28%), «Логин» 150px.
   REESTR-JS v15.2 (01.12.2026): «ПК в AD: включён в домене» без даты входа (дата AD отстаёт до 2 недель — путала).
   REESTR-JS v15.1 (01.12.2026): в карточке «Ещё на этом адресе» — кто ещё на том же IP, со ссылками.
   REESTR-JS v15 (01.12.2026): карточка — пустые необязательные поля свёрнуты в «Ещё поля»; «Ещё у сотрудника» со ссылками; в таблице у логина «+1».
   REESTR-JS v14 (01.12.2026): в «Проверке» блок «Похоже, ПК переименованы» — исправить имена из AD разом.
   REESTR-JS v13 (01.12.2026): колонка «Active Directory» (✓ / нет / откл. / архив) и отдельно «Замечания» (⚠ / i / норма);
   в карточке «Описание в AD»; при «ПК нет в AD» кнопка «Взять имя …» — ПК из DNS на этом IP.
   REESTR-JS v12 (01.12.2026): «Освободить адрес» (в карточке и в полосе действий) = в архив; статус «свободен» из выбора убран; в архивной карточке «Адрес до архива · сейчас: …».
   REESTR-JS v11 (01.12.2026): в карточке «История адреса» (кто был на IP раньше); в архиве IP без приписки «был».
   REESTR-JS v10.2 (01.12.2026): кнопка «Обновить из AD» в шапке (sync_now + перезагрузка списка).
   REESTR-JS v10.1 (01.12.2026): в подсети «Пользователи» в карточке тип только ПК / Ноутбук.
   REESTR-JS v10 (01.12.2026): «Списать в архив» — запись уходит в «Архив» (пилюля рядом со «Свободные»), IP освобождается; «Вернуть в работу»;
   в полосе действий только «Подтвердить» и «Сменить статус».
   REESTR-JS v9.2 (01.12.2026): колонка AD — «списан»; при имени ПК галочка только если есть этот компьютер, иначе «нет в AD».
   REESTR-JS v9.1 (01.12.2026): галочки приглушены, пока ничего не выбрано (класс has-chk у таблицы).
   REESTR-JS v9 (01.12.2026): галочки и массовые действия (статус, место, подтвердить, списать), колонки на выбор, в карточке «Списать» / «Стереть».
   Вкладки как листы Excel: 190 — серверы и оборудование, 191 — пользователи; «Проверка» — проблемы по видам.
   Данные: api.php?a=list. Фильтры, поиск, вкладка — в браузере; вкладка и подразделение запоминаются. */
(function () {
  'use strict';
  var API = 'api.php';
  var D = null, TAB = '', DEPT = '', FR = 'all', Q = '', SEL = null, LIMIT = 400, OPENCK = {}, NEW = null;
  var VIEW = 'table', CKL = 'imp', OLD = false, OLD_MONTHS = 6, ACC_FORM = null;
  var MHIDE = {}, MSEL = '', STALE = false, DAYS = 30, RGS = [], CFGS = 'rng', CFG = null;
  var $ = function (id) { return document.getElementById(id); };
  function ls(k, d) { try { var v = localStorage.getItem('reestr3-' + k); return v == null ? d : v; } catch (e) { return d; } }
  function lss(k, v) { try { localStorage.setItem('reestr3-' + k, v); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ipn(ip) { if (!ip) return 9e12; var p = ip.split('.'); var n = ((+p[0] * 256 + +p[1]) * 256 + +p[2]) * 256 + +p[3]; return /^192\.168\.19[01]\./.test(ip) ? n : n + 5e12; }
  function dt(t, tm) { if (!t) return '—'; var d = new Date(t * 1000), z = function (n) { return (n < 10 ? '0' : '') + n; };
    var s = z(d.getDate()) + '.' + z(d.getMonth() + 1) + '.' + d.getFullYear(); return tm ? s + ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) : s; }
  function ago(t) { if (!t) return 'никогда'; var m = Math.round((Date.now() / 1000 - t) / 60);
    if (m < 1) return 'только что'; if (m < 60) return m + ' мин назад'; var h = Math.round(m / 60); if (h < 48) return h + ' ч назад'; return Math.round(h / 24) + ' дн. назад'; }
  function key(r) { return r.id ? 'i' + r.id : (r.src + ':' + (r.pc || r.ip)); }
  function nck(r) { return Object.keys(r.checks || {}).length; }
  var IMP = {};   /* коды уровня «Важно» — приходят из API (checks[].level) */
  function lvl(r) { var k = Object.keys(r.checks || {}); if (!k.length) return ''; return k.some(function (c) { return IMP[c]; }) ? 'imp' : 'info'; }
  function oldConf(r) { return r.id && r.status !== 'списан' && (!r.confirmed_at || (Date.now() / 1000 - r.confirmed_at) > OLD_MONTHS * 30.5 * 86400); }
  /* подсети из «Настроек»: tid — короткий ключ вкладки (третий октет, если он уникален) */
  var SUB = [], USERS = '';
  function setSubnets(list, rows) {
    var oct = {}; list.forEach(function (n) { var o = n.net.split('.')[2]; oct[o] = (oct[o] || 0) + 1; });
    SUB = list.map(function (n) { var o = n.net.split('.')[2]; return { net: n.net, title: n.title, ping: n.ping, view: n.view || '', kinds: n.kinds || null, tid: oct[o] > 1 ? n.net.replace(/\./g, '-') : o }; });
    var lg = {}; rows.forEach(function (r) { var t = subOfIp(r.ip); if (t && r.login) lg[t.tid] = (lg[t.tid] || 0) + 1; });
    var guess = SUB.length ? SUB.slice().sort(function (a, b) { return (lg[b.tid] || 0) - (lg[a.tid] || 0); })[0].tid : '';
    /* v16: вид вкладки задаётся в «Настройки → Подсети»; не задан — «пользователи» у подсети с наибольшим числом логинов */
    SUB.forEach(function (s) { s.users = s.view ? s.view === 'users' : s.tid === guess; });
    var fu = SUB.filter(function (s) { return s.users; })[0];
    USERS = fu ? fu.tid : guess;
  }
  function subOfIp(ip) { if (!ip) return null; for (var i = 0; i < SUB.length; i++) if (ip.indexOf(SUB[i].net + '.') === 0) return SUB[i]; return null; }
  function subT(t) { for (var i = 0; i < SUB.length; i++) if (SUB[i].tid === t) return SUB[i]; return null; }
  function isNetTab(t) { return !!subT(t); }
  function isUsers() { var s = subT(TAB); return s ? !!s.users : false; }
  function tabOf(r) {
    var s = subOfIp(r.ip); if (s) return s.tid;
    return (r.login || r.kind === 'ПК' || r.kind === 'Ноутбук') ? USERS : (SUB.length ? SUB[0].tid : '');
  }

  function api(url, body) {
    var o = { credentials: 'same-origin', headers: { 'Accept': 'application/json' } };
    if (body) { o.method = 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(body); }
    return fetch(url, o).then(function (r) {
      return r.text().then(function (t) {
        var j; try { j = JSON.parse(t); } catch (e) { throw new Error(r.status === 200 ? 'Сессия истекла — обновите страницу' : 'Ошибка ' + r.status); }
        if (!r.ok) throw new Error(j.error || ('Ошибка ' + r.status));
        return j;
      });
    });
  }
  function load(keep) {
    var b = $('reloadbtn'); if (b) b.classList.add('spin');
    return api(API + '?a=list').then(function (d) {
      setSubnets(d.subnets || [], d.rows);
      if (!isNetTab(TAB) && TAB !== 'check' && TAB !== 'cfg') TAB = USERS;
      d.rows.forEach(function (r) { r.tab = tabOf(r); });
      d.rows.sort(function (a, b) { return ipn(a.ip) - ipn(b.ip) || String(a.pc || '').localeCompare(String(b.pc || '')); });
      IMP = {}; d.checks.forEach(function (c) { if (c.level === 'imp') IMP[c.code] = 1; });
      if (d.limits) { DAYS = +d.limits.map_days || 30; OLD_MONTHS = +d.limits.old_months || 6; }
      D = d; if (!keep) { SEL = null; NEW = null; }
      head(); render();
    }).catch(function (e) { $('tbody').innerHTML = '<tr><td class="rs-empty">' + esc(e.message) + '</td></tr>'; })
      .then(function () { if (b) setTimeout(function () { b.classList.remove('spin'); }, 400); });
  }

  function head() {
    var c = {}, chk = 0;
    D.rows.forEach(function (r) { if (r.src !== 'free' && r.status !== 'списан') c[r.tab] = (c[r.tab] || 0) + 1; if (lvl(r) === 'imp') chk++; });
    $('navsub').innerHTML = SUB.map(function (n) {
      return '<a class="nav-item' + (n.tid === TAB ? ' active' : '') + '" href="#' + esc(n.tid) + '" data-tab="' + esc(n.tid) + '"><svg class="i"><use href="#' + (n.users ? 'i-users' : 'i-server') + '"/></svg><span>' + esc(n.title) + '</span><span class="nc">' + (c[n.tid] || 0) + '</span></a>';
    }).join('');
    $('nchk').textContent = chk || '';
    subline();
  }
  /* v16.1: счётчики в подзаголовке — по текущей подсети (на «Проверке» и в «Настройках» — по всем) */
  function subline() {
    if (!D || !$('subline')) return;
    var s = D.sync || {}, last = s.last || {}, net = isNetTab(TAB);
    var l = D.rows.filter(function (r) { return !net || r.tab === TAB; });
    var rec = l.filter(function (r) { return r.id && r.status !== 'списан'; }).length,
        fr = l.filter(function (r) { return r.src === 'free'; }).length,
        on = l.filter(function (r) { return r.alive && r.src !== 'free' && r.status !== 'списан'; }).length;
    $('subline').textContent = 'Данные AD и сети: ' + ago(s.last_ok) + ' · записей ' + rec + (net ? (fr || +(subT(TAB) || {}).ping ? ' · свободно ' + fr : '') + (+(subT(TAB) || {}).ping ? ' · в сети сейчас ' + on : '') : ' · свободно ' + D.free)
      + (last.ok === 0 ? ' · последний сбор с ошибкой: ' + (last.err || '') : '');
  }

  function pass(r) {
    /* v10: списанные — только в «Архиве» (по всем подсетям), в остальных видах их нет */
    if (FR === 'arch') { if (r.status !== 'списан') return false; }
    else { if (r.status === 'списан') return false; if (r.tab !== TAB && !(NEW && r === NEW)) return false; }
    if (FR === 'busy' && r.src === 'free') return false;
    if (FR === 'free' && r.src !== 'free') return false;
    if (DEPT && r.dept !== DEPT) return false;
    if (OLD && !oldConf(r)) return false;
    if (STALE && (r.src === 'free' || actState(r) !== 's')) return false;
    if (Q) { var hay = [r.ip, r.ipdns, r.pc, r.login, r.name, r.hint, r.dept, r.label, r.place, r.model, r.kind, r.purpose, r.note].join(' ').toLowerCase(); if (hay.indexOf(Q) < 0) return false; }
    return true;
  }
  /* v13: «В AD» — только есть ли в домене (ПК, а без имени ПК — учётка); «Замечания» — отдельной колонкой */
  function inAdCell(r) {
    if (r.status === 'списан') return '<span class="mu" title="запись в архиве — с AD не сверяется">архив</span>';
    if (r.mgmt) return '<span class="mu" title="модуль управления сервера' + (r.pc ? ' ' + esc(r.pc) : '') + ' — с AD не сверяется">—</span>';   /* v17.7 */
    if (r.pc) return r.pc_on == null ? '<span class="mu" title="компьютера ' + esc(r.pc) + ' нет в AD">нет</span>'
      : r.pc_on ? '<span class="adok" title="компьютер ' + esc(r.pc) + ' есть в AD">✓</span>' : '<span class="mu" title="компьютер ' + esc(r.pc) + ' отключён в AD">откл.</span>';
    if (r.login) return r.user_on == null ? '<span class="mu" title="учётки ' + esc(r.login) + ' нет в AD">нет</span>' : '<span class="adok" title="учётка ' + esc(r.login) + ' есть в AD">✓</span>';
    return '<span class="mu" title="не доменное устройство">—</span>';
  }
  function chkCell(r) {
    if (r.status === 'списан') return '';
    var n = nck(r), l = lvl(r), t = esc(Object.keys(r.checks || {}).map(function (k) { return r.checks[k]; }).join('\n'));
    if (l === 'imp') return '<span class="adw d" title="' + t + '">⚠ ' + n + '</span>';
    if (l === 'info') return '<span class="adi" title="' + t + '">i ' + n + '</span>';
    var acc = Object.keys(r.accepted || {});
    if (acc.length) return '<span class="mu" title="принято как норма: ' + esc(acc.map(function (k) { return r.accepted[k].reason; }).join('; ')) + '">норма</span>';
    return '';
  }
  function adCell(r) {
    /* v9.2: «списан» вместо галочки; при имени ПК галочка — только если в AD есть именно этот компьютер */
    if (r.status === 'списан') return '<span class="mu" title="запись списана — с AD не сверяется">списан</span>';
    var n = nck(r), l = lvl(r), t = esc(Object.keys(r.checks || {}).map(function (k) { return r.checks[k]; }).join('\n'));
    if (l === 'imp') return '<span class="adw d" title="' + t + '">⚠ ' + n + '</span>';
    if (l === 'info') return '<span class="adi" title="' + t + '">i ' + n + '</span>';
    var acc = Object.keys(r.accepted || {});
    if (acc.length) return '<span class="adok" title="принято как норма: ' + esc(acc.map(function (k) { return r.accepted[k].reason; }).join('; ')) + '">✓</span>';
    if (r.pc) return r.pc_on != null ? '<span class="adok" title="компьютер ' + esc(r.pc) + ' есть в AD">✓</span>' : '<span class="mu" title="компьютера ' + esc(r.pc) + ' нет в AD">нет в AD</span>';
    if (r.user_on != null) return '<span class="adok" title="учётка ' + esc(r.login) + ' есть в AD">✓</span>';
    return '<span class="mu">—</span>';
  }
  function ipCell(r) {
    var dot = r.alive == null ? '<span class="dot" style="visibility:hidden"></span>' : '<span class="dot' + (r.alive ? ' on' : '') + '" title="' + (r.alive ? 'отвечает на ping' : 'не отвечает · последний раз ' + ago(r.last_alive)) + '"></span>';
    var vpn = (r.info || []).filter(function (x) { return x.indexOf('VPN') === 0; })[0];
    if (r.status === 'списан') return '<td class="ip"><span class="dot" style="visibility:hidden"></span><span class="mu" title="был адрес до списания">' + (r.ip_was ? esc(r.ip_was) : '—') + '</span></td>';
    return '<td class="ip">' + dot + esc(r.ip || '—') + (vpn && r.ip && r.ip.indexOf('10.8.0.') !== 0 ? '<span class="vp">' + esc(vpn) + '</span>' : '') + '</td>';
  }
  /* REESTR-JS v9: колонки — каталог; набор для каждой подсети-вкладки запоминается (пользователи / оборудование отдельно) */
  var CDEF = {
    ip:    ['IP', '170px', function (r) { return ipCell(r); }],
    name:  ['ФИО', '', function (r) { return '<td class="nm">' + (r.name ? esc(r.name) : (r.hint ? '<span class="mu" title="из описания ПК в AD">' + esc(r.hint) + '</span>' : '<span class="mu">—</span>')) + '</td>'; }],
    title: ['Название', '', function (r) { var t = r.label || r.name || r.pc || (r.src === 'net' ? 'неизвестное устройство' : '—'); return '<td class="nm">' + esc(t) + (r.purpose ? ' <span class="mu">' + esc(r.purpose) + '</span>' : '') + '</td>'; }],
    kind:  ['Тип', '110px', function (r) { return '<td>' + esc(r.kind) + '</td>'; }],
    dept:  ['Подразделение', '28%', function (r) { return '<td>' + esc(r.dept) + '</td>'; }],
    login: ['Логин', '150px', function (r) { var o = others(r); return '<td>' + esc(r.login) + (o.length ? ' <span class="lg2" title="у сотрудника ещё ' + o.length + ': ' + esc(o.map(function (x) { return (x.ip || '') + ' ' + (x.pc || x.label || ''); }).join(', ')) + '">+' + o.length + '</span>' : '') + '</td>'; }],
    pc:    ['Имя ПК', '110px', function (r) { return '<td>' + esc(r.pc || '') + '</td>'; }],
    pcm:   ['Имя ПК / модель', '18%', function (r) { return '<td>' + esc([r.pc, r.model].filter(Boolean).join(' · ')) + '</td>'; }],
    place: ['Место', '14%', function (r) { return '<td>' + esc(r.place) + '</td>'; }],
    model: ['Модель', '14%', function (r) { return '<td>' + esc(r.model) + '</td>'; }],
    status:['Статус', '100px', function (r) { return '<td>' + esc(r.status) + '</td>'; }],
    resp:  ['Ответственный', '13%', function (r) { return '<td>' + esc(r.resp) + '</td>'; }],
    os:    ['ОС', '14%', function (r) { return '<td class="mu">' + esc(r.os) + '</td>'; }],
    conf:  ['Подтверждено', '110px', function (r) { return '<td class="mu">' + (r.confirmed_at ? dt(r.confirmed_at) : '') + '</td>'; }],
    note:  ['Примечание', '16%', function (r) { return '<td class="mu">' + esc(r.note) + '</td>'; }],
    ad:    ['Active Directory', '120px', function (r) { return '<td class="ad">' + inAdCell(r) + '</td>'; }],
    chk:   ['Замечания', '96px', function (r) { return '<td class="ad">' + chkCell(r) + '</td>'; }]
  };
  var CDEF_U = ['ip', 'name', 'dept', 'login', 'pc', 'ad', 'chk'], CDEF_D = ['ip', 'title', 'kind', 'pcm', 'dept', 'ad', 'chk'];
  var CORDER = ['ip', 'name', 'title', 'kind', 'dept', 'login', 'pc', 'pcm', 'place', 'model', 'status', 'resp', 'os', 'conf', 'note', 'ad', 'chk'];
  /* v17.2: для «оборудования» — устройство (название, тип, имя/модель) вместе, потом где и чьё */
  var CORDER_D = ['ip', 'title', 'kind', 'pcm', 'pc', 'model', 'place', 'dept', 'status', 'resp', 'login', 'os', 'conf', 'note', 'ad', 'chk'];
  function corder() { return isUsers() ? CORDER : CORDER_D; }
  var CW_D = { title: '32%', pcm: '18%', dept: '17%', kind: '10%', pc: '130px', model: '13%', place: '13%', status: '110px', login: '130px' };
  function colW(c) { return !isUsers() && CW_D[c] ? CW_D[c] : CDEF[c][1]; }
  var CHK = {}, COLPOP = false, VISK = [];
  function colsKey() { return 'cols-' + (isUsers() ? 'u' : 'd'); }
  function curCols() {
    var d = isUsers() ? CDEF_U : CDEF_D, s = ls(colsKey(), '');
    var l = s ? s.split(',').filter(function (k) { return CDEF[k]; }) : d;
    if (l.indexOf('ip') < 0) l.unshift('ip');
    if (s && l.indexOf('chk') < 0 && ls(colsKey() + '-v13', '') !== '1') { l.push('chk'); lss(colsKey(), l.join(',')); lss(colsKey() + '-v13', '1'); }   /* v13: новая колонка «Замечания» */
    /* v17.2: свой порядок из «Колонок»; набор, сохранённый до v17.2, раскладывается в порядок по умолчанию один раз */
    if (s && ls(colsKey() + '-o', '') !== '1') { var co = corder(); l = co.filter(function (k) { return l.indexOf(k) >= 0; }); lss(colsKey(), l.join(',')); lss(colsKey() + '-o', '1'); }
    l = l.filter(function (k, i) { return l.indexOf(k) === i; });
    return ['ip'].concat(l.filter(function (k) { return k !== 'ip'; }));
  }
  function selectable(r) { return !!r.id; }
  function rowHtml(r, cols) {
    var k = key(r);
    var tr = '<tr class="r' + (r.src === 'free' ? ' free' : '') + (r.status === 'списан' ? ' wo' : '') + (SEL === k ? ' sel' : '') + (CHK[k] ? ' chk' : '') + '" data-k="' + esc(k) + '">'
      + '<td class="cb">' + (selectable(r) ? '<input type="checkbox" data-chk="' + esc(k) + '"' + (CHK[k] ? ' checked' : '') + ' aria-label="выбрать">' : '') + '</td>';
    if (r.src === 'free') return tr + cols.map(function (c, i) { return c === 'ip' ? ipCell(r) : (i === 1 ? '<td class="nm">свободен</td>' : '<td></td>'); }).join('') + '</tr>';
    return tr + cols.map(function (c) { return CDEF[c][2](r); }).join('') + '</tr>';
  }
  function colPop() {
    var cur = curCols(), ok = function (k) { return k !== 'ip' && (isUsers() ? k !== 'title' && k !== 'pcm' : k !== 'name'); };
    var on = cur.filter(ok), off = corder().filter(function (k) { return ok(k) && on.indexOf(k) < 0; });
    return '<div class="colpop" id="colpop"><div class="mu">Колонки · ' + esc((subT(TAB) || {}).title || '') + ' · ↑↓ — порядок</div>' + on.concat(off).map(function (k) {
        var i = on.indexOf(k);
        return '<div class="cpr"><label><input type="checkbox" data-col="' + k + '"' + (i >= 0 ? ' checked' : '') + '>' + esc(CDEF[k][0]) + '</label>'
          + (i >= 0 ? '<span class="mv"><button type="button" class="mvb" data-colmv="' + k + '|-1"' + (i ? '' : ' disabled') + ' title="левее">↑</button><button type="button" class="mvb" data-colmv="' + k + '|1"' + (i < on.length - 1 ? '' : ' disabled') + ' title="правее">↓</button></span>' : '') + '</div>';
      }).join('')
      + '<button type="button" class="rbtn sm" data-coldef="1">По умолчанию</button></div>';
  }
  function bulkBar() {
    var ids = Object.keys(CHK), el = $('bulkbar');
    if (!el) { el = document.createElement('div'); el.id = 'bulkbar'; el.className = 'bulkbar'; $('tcard').insertBefore(el, $('tcard').firstChild); }
    el.hidden = !ids.length; var tb = $('tbl'); if (tb) tb.classList.toggle('has-chk', ids.length > 0);
    if (!ids.length) { el.innerHTML = ''; return; }
    var places = {}; D.rows.forEach(function (r) { if (r.place) places[r.place] = 1; });
    el.innerHTML = '<b>' + ids.length + '</b><span class="mu">выбрано</span>'
      + '<button type="button" class="rbtn sm" data-bk="confirm" title="Отметить: проверено сегодня, данные верны">Подтвердить</button>'
      + '<select id="bkst" title="Сменить статус у выбранных"><option value="">Сменить статус…</option>' + D.statuses.filter(function (s) { return s !== 'списан' && s !== 'свободен'; }).map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select>'
      + '<select id="bkdp" title="Подразделение у выбранных — где нет данных AD"><option value="">Подразделение…</option><option value="-">— очистить —</option>' + (D.depts || []).slice().sort(function (a, b) { return a.localeCompare(b, 'ru'); }).map(function (d) { return '<option>' + esc(d) + '</option>'; }).join('') + '</select>'
      + '<button type="button" class="rbtn sm" data-bk="wo" title="Устройств больше нет: записи уйдут в «Архив», адреса станут свободными">Освободить адрес</button>'
      + '<span class="rc-msg" id="bkmsg"></span><button type="button" class="rbtn sm ghost" data-bk="clear" style="margin-left:auto" title="снять выбор">✕</button>';
  }
  function bulkDo(what) {
    var ids = Object.keys(CHK).map(function (k) { var m = /^i(\d+)$/.exec(k); return m ? +m[1] : 0; }).filter(Boolean), body = { ids: ids }, txt;
    if (what === 'clear') { CHK = {}; render(); return; }
    if (what === 'status') { var s = $('bkst').value; if (!s) return; body.set = { status: s }; txt = 'статус «' + s + '»'; }
    else if (what === 'dept') { var dp = $('bkdp').value; if (!dp) return; body.set = { dept: dp === '-' ? '' : dp }; txt = dp === '-' ? 'подразделение очистить' : 'подразделение «' + dp + '»'; }
    else if (what === 'place') { var p = $('bkpl').value.trim(); body.set = { place: p }; txt = p ? 'место «' + p + '»' : 'место очистить'; }
    else if (what === 'confirm') { body.confirm = 1; txt = 'подтвердить'; }
    else if (what === 'wo') { body.set = { status: 'списан' }; txt = 'освободить адреса'; }
    if (!window.confirm('Записей: ' + ids.length + ' — ' + txt + '?' + (what === 'wo' ? '\n\nЗаписи уйдут в «Архив» со всей историей, вернуть можно оттуда.' : ''))) { if ($('bkst')) $('bkst').value = ''; if ($('bkdp')) $('bkdp').value = ''; return; }
    api(API + '?a=bulk', body).then(function (d) { CHK = {}; return load(true).then(function () { var c = $('cnt'); if (c) c.insertAdjacentHTML('beforeend', ' · <span class="okm">' + txt + ': изменено ' + d.n + '</span>'); }); })
      .catch(function (e) { var m = $('bkmsg'); if (m) { m.className = 'rc-msg err'; m.textContent = e.message; } });
  }

  function deptOptions() {
    var cnt = {};
    D.rows.forEach(function (r) { if (r.tab === TAB && r.src !== 'free') cnt[r.dept || ''] = (cnt[r.dept || ''] || 0) + 1; });
    var ks = Object.keys(cnt).filter(function (k) { return k; }).sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    if (DEPT && !cnt[DEPT]) DEPT = '';
    $('dept').innerHTML = '<option value="">Подразделение: все</option>' + ks.map(function (k) { return '<option value="' + esc(k) + '"' + (k === DEPT ? ' selected' : '') + '>' + esc(k) + ' · ' + cnt[k] + '</option>'; }).join('')
      + (cnt[''] ? '<option value="" disabled>без подразделения · ' + cnt[''] + '</option>' : '');
  }

  /* v15: другие устройства того же сотрудника (по логину), без архива */
  function others(r) {
    if (!r.login || r.status === 'списан') return [];
    var l = String(r.login).toLowerCase();
    return D.rows.filter(function (x) { return x !== r && x.login && x.status !== 'списан' && x.src !== 'free' && String(x.login).toLowerCase() === l; });
  }
  function gotoRow(k) {
    var r = D.rows.filter(function (x) { return key(x) === k; })[0]; if (!r) return;
    if (r.tab && r.tab !== TAB) { TAB = r.tab; lss('tab', TAB); }
    FR = 'all'; segFr(); Q = ''; $('q').value = ''; DEPT = ''; lss('dept', ''); VIEW = 'table'; if (location.hash !== '#' + TAB) history.replaceState(null, '', '#' + TAB); LIMIT = 100000; SEL = k; render();
    var el = document.querySelector('tr.r.sel'); if (el && el.scrollIntoView) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
  function render() {
    subline();
    document.querySelectorAll('.nav-item[data-tab]').forEach(function (a) { a.classList.toggle('active', a.getAttribute('data-tab') === TAB); });
    var isChk = TAB === 'check', isCfg = TAB === 'cfg', st0 = subT(TAB);
    $('h1').textContent = isChk ? 'Проверка' : isCfg ? 'Настройки' : (st0 ? st0.title + ' · ' + st0.net + '.x' : '');
    $('cfgwrap').hidden = !isCfg;
    if (isCfg) { ['filters', 'tcard', 'ccard', 'mapwrap', 'invbar'].forEach(function (id) { $(id).hidden = true; }); renderCfg(); return; }
    $('filters').hidden = isChk; $('tcard').hidden = isChk; $('ccard').hidden = !isChk;
    var st = subT(TAB); $('h1').textContent = isChk ? 'Проверка' : TAB === 'cfg' ? 'Настройки' : (st ? st.title + ' · ' + st.net + '.x' : '');
    $('mapwrap').hidden = isChk || VIEW !== 'map';
    $('tcard').hidden = isChk || VIEW === 'map';
    document.querySelectorAll('#segView .pill').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-v') === VIEW); });
    if (isChk) { renderChecks(); return; }
    deptOptions(); invBar();
    var na = D.rows.filter(function (r) { return r.status === 'списан'; }).length, ap = document.querySelector('#segFree [data-fr="arch"]'); if (ap) ap.textContent = 'Архив' + (na ? ' · ' + na : '');
    if (VIEW === 'map') { renderMap(); return; }
    var cols = curCols(), span = cols.length + 1, vis = [];
    $('tbl').innerHTML = '<colgroup><col style="width:34px">' + cols.map(function (c) { return '<col' + (colW(c) ? ' style="width:' + colW(c) + '"' : '') + '>'; }).join('') + '</colgroup><thead><tr><th class="cb"><input type="checkbox" id="chkall" aria-label="выбрать все"></th>'
      + cols.map(function (c) { return '<th>' + esc(CDEF[c][0]) + '</th>'; }).join('') + '</tr></thead><tbody id="tbody"></tbody>';
    /* v17.6: заголовок выровнен так же, как значения: текст слева, значки AD и «Замечания» по центру */
    var al = $('tblal'); if (!al) { al = document.createElement('style'); al.id = 'tblal'; document.head.appendChild(al); }
    al.textContent = cols.map(function (c, i) { return c === 'ad' || c === 'chk' ? '#tbl>thead>tr>th:nth-child(' + (i + 2) + '),#tbl>tbody>tr>td:nth-child(' + (i + 2) + '){text-align:center}' : ''; }).join('');
    var out = [], n = 0, shown = 0;
    for (var i = 0; i < D.rows.length; i++) {
      var r = D.rows[i]; if (!pass(r)) continue; n++;
      if (shown >= LIMIT && SEL !== key(r)) continue;
      if (selectable(r)) vis.push(key(r));
      shown++; out.push(rowHtml(r, cols));
      if (SEL === key(r)) out.push('<tr class="card"><td colspan="' + span + '">' + card(r) + '</td></tr>');
    }
    if (!n) out.push('<tr><td colspan="' + span + '" class="rs-empty">Ничего не найдено</td></tr>');
    if (n > shown) out.push('<tr class="rs-more"><td colspan="' + span + '" data-more="1">Показано ' + shown + ' из ' + n + ' — показать все</td></tr>');
    $('tbody').innerHTML = out.join('');
    var ca = $('chkall'); VISK = vis; ca.checked = vis.length > 0 && vis.every(function (k) { return CHK[k]; }); ca.indeterminate = !ca.checked && vis.some(function (k) { return CHK[k]; });
    bulkBar();
    $('cnt').innerHTML = n + ' строк' + (STALE ? ' · <button type="button" class="rbtn sm on" data-stalex="1" title="убрать фильтр">не видели > ' + DAYS + ' дн. ✕</button>' : '');
    if (SEL) bindCard();
  }

  /* v14: переименованные ПК — в реестре старое имя (его нет в AD), на этом IP в AD другой ПК. Исправить разом. */
  var FIXOFF = {};
  /* по умолчанию отмечены только пары с одинаковым номером (DEML1043 ↔ PC0152) — остальные проверить глазами */
  function fxOff(r) { if (FIXOFF[r.id] != null) return FIXOFF[r.id]; var d = function (s) { return String(s || '').replace(/\D/g, ''); }; return d(r.pc) !== d(r.sugg_pc); }
  function fixPcBlock() {
    var l = D.rows.filter(function (r) { return r.id && r.sugg_pc && r.status !== 'списан'; });
    if (!l.length) return '';
    var on = l.filter(function (r) { return !fxOff(r); }).length;
    return '<div class="fixpc"><div class="fx-h"><b>Похоже, ПК переименованы · ' + l.length + '</b><span class="mu">В реестре старое имя, его нет в AD. На том же IP в AD — другой компьютер. Исправление ставит имя из AD, строки склеиваются. Отмечены пары с одинаковым номером — остальные проверьте.</span></div>'
      + '<table class="tbl rs"><colgroup><col style="width:34px"><col style="width:150px"><col style="width:22%"><col style="width:130px"><col style="width:130px"><col></colgroup><thead><tr><th class="cb"></th><th>IP</th><th>Сотрудник</th><th>В реестре</th><th>В AD</th><th>Описание в AD</th></tr></thead><tbody>'
      + l.map(function (r) { return '<tr class="r' + (fxOff(r) ? '' : ' chk') + '"><td class="cb"><input type="checkbox" data-fx="' + r.id + '"' + (fxOff(r) ? '' : ' checked') + '></td><td class="ip">' + esc(r.ip) + '</td><td>' + esc(r.name || r.login || '') + '</td><td class="mu">' + esc(r.pc) + '</td><td>' + esc(r.sugg_pc) + '</td><td class="mu">' + esc(r.sugg_descr || '') + '</td></tr>'; }).join('')
      + '</tbody></table><div class="fx-f"><button type="button" class="rbtn pri sm" data-fxgo="1"' + (on ? '' : ' disabled') + '>Исправить отмеченные · ' + on + '</button><span class="rc-msg" id="fxmsg"></span></div></div>';
  }
  document.addEventListener('change', function (e) { var t = e.target; if (t.matches && t.matches('[data-fx]')) { var id = +t.getAttribute('data-fx'); FIXOFF[id] = !t.checked; renderChecks(); } });
  document.addEventListener('click', function (e) {
    if (!e.target.closest('[data-fxgo]')) return;
    var l = D.rows.filter(function (r) { return r.id && r.sugg_pc && r.status !== 'списан' && !fxOff(r); }).map(function (r) { return { id: r.id, pc: r.sugg_pc }; });
    if (!l.length || !window.confirm('Поставить имя ПК из AD в ' + l.length + ' записях?\n\nСтарые имена останутся в истории правок.')) return;
    api(API + '?a=fixpc', { list: l }).then(function (d) { FIXOFF = {}; return load(true).then(function () { var m = $('fxmsg'); if (m) { m.className = 'rc-msg ok'; m.textContent = 'исправлено ' + d.n + (d.skip && d.skip.length ? ', пропущено ' + d.skip.length : ''); } }); })
      .catch(function (er) { var m = $('fxmsg'); if (m) { m.className = 'rc-msg err'; m.textContent = er.message; } });
  });
  function renderChecks() {
    var by = {}, acc = [];
    D.rows.forEach(function (r) {
      Object.keys(r.checks || {}).forEach(function (k) { (by[k] = by[k] || []).push(r); });
      Object.keys(r.accepted || {}).forEach(function (k) { acc.push({ r: r, code: k, a: r.accepted[k] }); });
    });
    var nImp = 0, nInfo = 0;
    D.checks.forEach(function (c) { var n = (by[c.code] || []).length; if (c.level === 'imp') nImp += n; else nInfo += n; });
    var out = ['<div class="ckbar"><div class="seg" id="segCk">'
      + '<button type="button" class="pill' + (CKL === 'imp' ? ' active' : '') + '" data-ckl="imp">Важно · ' + nImp + '</button>'
      + '<button type="button" class="pill' + (CKL === 'info' ? ' active' : '') + '" data-ckl="info">К сведению · ' + nInfo + '</button>'
      + '<button type="button" class="pill' + (CKL === 'acc' ? ' active' : '') + '" data-ckl="acc">Принято как норма · ' + (acc.length + (D.exc_stale || []).length) + '</button></div></div>'];
    if (CKL === 'acc') { out.push(accList(acc)); $('ccard').innerHTML = out.join(''); if (SEL) bindCard(); return; }
    out.push(fixPcBlock());
    var any = false;
    D.checks.forEach(function (c) {
      if (c.level !== CKL) return;
      var rows = by[c.code] || [], n = rows.length, open = OPENCK[c.code] && n;
      if (n) any = true;
      out.push('<div class="ck' + (n ? '' : ' zero') + '" data-ck="' + c.code + '"><div class="ck-h"><span class="ar">' + (n ? (open ? '▾' : '▸') : '') + '</span><span class="t">' + esc(c.title) + '</span><span class="n ' + (n ? (c.level === 'imp' ? 'd' : 'w') : 'z') + '">' + (n || '0') + '</span></div>');
      if (open) {
        out.push('<div class="ck-b"><table class="tbl rs"><colgroup><col style="width:150px"><col style="width:18%"><col><col style="width:24%"><col style="width:120px"></colgroup><thead><tr><th>IP</th><th>Устройство</th><th>Сотрудник / подразделение</th><th>Что не так</th><th></th></tr></thead><tbody>');
        rows.forEach(function (r) {
          var fk = c.code + '|' + key(r);
          out.push('<tr class="r' + (SEL === key(r) ? ' sel' : '') + '" data-k="' + esc(key(r)) + '">' + ipCell(r) + '<td class="nm">' + esc(r.pc || r.label || r.kind || '—') + '</td><td>' + esc(r.name || r.hint || '') + (r.dept ? ' <span class="mu">' + esc(r.dept) + '</span>' : '') + '</td><td>' + esc(r.checks[c.code]) + '</td>'
            + '<td style="text-align:right"><button type="button" class="rbtn sm" data-acc="' + esc(fk) + '">Это норма…</button></td></tr>');
          if (ACC_FORM === fk) out.push('<tr class="card"><td colspan="5"><div class="accf"><input type="text" maxlength="200" placeholder="Причина: например, «PC0261, не в домене»" data-accr="1"><button type="button" class="rbtn pri sm" data-accok="' + esc(fk) + '">Принять как норму</button><button type="button" class="rbtn sm" data-accno="1">Отмена</button><span class="rc-msg" data-accmsg="1"></span></div></td></tr>');
          if (SEL === key(r)) out.push('<tr class="card"><td colspan="5">' + card(r) + '</td></tr>');
        });
        out.push('</tbody></table></div>');
      }
      out.push('</div>');
    });
    if (!any) out.push('<div class="ck-ok">' + (CKL === 'imp' ? 'Важных расхождений нет' : 'Нечего показать') + '</div>');
    $('ccard').innerHTML = out.join('');
    var ai = document.querySelector('[data-accr]'); if (ai) ai.focus();
    if (SEL) bindCard();
  }
  function accList(acc) {
    var t = {}; D.checks.forEach(function (c) { t[c.code] = c.title; });
    var h = '<table class="tbl rs"><colgroup><col style="width:150px"><col style="width:16%"><col style="width:26%"><col><col style="width:150px"><col style="width:90px"></colgroup><thead><tr><th>IP</th><th>Устройство</th><th>Проверка</th><th>Причина</th><th>Кто, когда</th><th></th></tr></thead><tbody>';
    if (!acc.length && !(D.exc_stale || []).length) return h + '<tr><td colspan="6" class="rs-empty">Исключений нет</td></tr></tbody></table>';
    acc.forEach(function (x) {
      h += '<tr class="r" data-k="' + esc(key(x.r)) + '">' + ipCell(x.r) + '<td class="nm">' + esc(x.r.pc || x.r.label || '—') + '</td><td>' + esc(t[x.code] || x.code) + '</td><td>' + esc(x.a.reason) + '</td><td class="mu">' + esc(x.a.by) + ', ' + dt(x.a.at) + '</td><td style="text-align:right"><button type="button" class="rbtn sm" data-unacc="' + x.a.id + '">Вернуть</button></td></tr>';
      if (SEL === key(x.r)) h += '<tr class="card"><td colspan="6">' + card(x.r) + '</td></tr>';
    });
    (D.exc_stale || []).forEach(function (e) {
      h += '<tr><td class="ip">' + esc(e.ip || '—') + '</td><td class="nm">' + esc(e.pc || '—') + '</td><td>' + esc(t[e.code] || e.code) + '</td><td>' + esc(e.reason) + ' <span class="mu">— уже не действует: строка изменилась</span></td><td class="mu">' + esc(e.by) + ', ' + dt(e.at) + '</td><td style="text-align:right"><button type="button" class="rbtn sm" data-unacc="' + e.id + '">Удалить</button></td></tr>';
    });
    return h + '</tbody></table>';
  }

  /* ---- карта подсети ---- */
  function subnet() { var st = subT(TAB); return st ? st.net + '.' : ''; }
  function cellInfo() {
    var m = {};
    D.rows.forEach(function (r) { if (r.ip && r.ip.indexOf(subnet()) === 0) { var h = +r.ip.split('.')[3]; (m[h] = m[h] || []).push(r); } });
    return m;
  }
  /* активность адреса: видели за DAYS дней (ping или вход ПК в домен) */
  function lastSeen(r) { return Math.max(r.last_alive || 0, r.pc_logon || 0) || 0; }
  function histDays() { var f = D.sync && D.sync.first; return f ? (Date.now() / 1000 - f) / 86400 : 0; }
  function actState(r) {
    var ls = lastSeen(r), lim = Date.now() / 1000 - DAYS * 86400;
    if (ls && ls >= lim) return 'a';
    if (ls || histDays() >= DAYS) return 's';
    return 'n';
  }
  function cellState(busy) {
    if (!busy.length) return 'f';
    if (busy.map(lvl).indexOf('imp') >= 0) return 'p';
    if (busy.some(function (r) { return r.status === 'резерв'; })) return 'r';
    var st = busy.map(actState);
    return st.indexOf('a') >= 0 ? 'a' : st.indexOf('s') >= 0 ? 's' : 'n';
  }
  function rangesOf(net) { return (D.ranges || []).filter(function (r) { return r.net === net; }); }
  function rangeAt(rs, i) { for (var k = 0; k < rs.length; k++) if (i >= +rs[k].a && i <= +rs[k].b) return rs[k]; return null; }
  var LEG = [['a', 'активен — видели за 30 дней'], ['s', 'не видели > 30 дней'], ['n', 'нет данных'], ['p', 'проблема'], ['r', 'резерв'], ['f', 'свободен']];
  function renderMap() {
    var m = cellInfo(), cells = [], cnt = { a: 0, s: 0, n: 0, p: 0, r: 0, f: 0 }, on = 0;
    RGS = rangesOf(subnet().slice(0, -1));
    for (var i = 1; i < 255; i++) {
      var busy = (m[i] || []).filter(function (r) { return r.src !== 'free' && r.status !== 'списан'; }), st = cellState(busy), alive = busy.some(function (r) { return r.alive; });
      cnt[st]++; if (alive) on++;
      cells[i] = { st: st, busy: busy, alive: alive, ok: !busy.length ? (FR !== 'busy' && !DEPT && !Q && !OLD) : busy.some(function (r) { return pass(r); }) };
    }
    var used = 254 - cnt.f, pct = function (n) { return (n / 254 * 100).toFixed(1) + '%'; };
    $('maphead').innerHTML = '<div class="mh1"><span class="mnet">' + subnet() + '0/24</span><span class="mu">занято ' + used + ' из 254 · в сети сейчас ' + on + '</span></div>'
      + '<div class="mbar"><i class="s-a" style="width:' + pct(cnt.a) + '"></i><i class="s-s" style="width:' + pct(cnt.s) + '"></i><i class="s-n" style="width:' + pct(cnt.n) + '"></i><i class="s-p" style="width:' + pct(cnt.p) + '"></i><i class="s-r" style="width:' + pct(cnt.r) + '"></i></div>'
      + '<div class="mleg">' + LEG.map(function (x) { return '<button type="button" class="mchip' + (MHIDE[x[0]] ? ' off' : '') + '" data-mh="' + x[0] + '"><i class="s-' + x[0] + '"></i>' + x[1] + ' · ' + cnt[x[0]] + '</button>'; }).join('')
      + '<span class="mchip nb"><b class="dotw"></b>в сети сейчас</span></div>'
      + (histDays() < DAYS ? '<div class="mnote">История «в сети» собирается с ' + dt(D.sync.first) + '. Для ПК в домене активность видна сразу (вход в AD), для оборудования вне домена «не видели > ' + DAYS + ' дней» заработает через ' + Math.max(1, Math.ceil(DAYS - histDays())) + ' дн.</div>' : '');
    var g = ['<div></div>'];
    for (var c = 0; c < 16; c++) g.push('<div class="mhd">+' + c + '</div>');
    for (var r = 0; r < 16; r++) {
      var rr = rangeAt(RGS, r * 16) || rangeAt(RGS, r * 16 + 8);
      g.push('<div class="mrl"' + (rr ? ' style="border-left:3px solid ' + esc(rr.color) + ';padding-left:4px" title="' + esc(rr.name) + '"' : '') + '>.' + (r * 16) + '</div>');
      for (var c = 0; c < 16; c++) {
        var i = r * 16 + c;
        if (i === 0 || i === 255) { g.push('<div class="mc x" title="' + subnet() + i + ' — ' + (i ? 'широковещательный' : 'адрес сети') + '"></div>'); continue; }
        var x = cells[i], cls = 'mc s-' + x.st + (x.alive ? ' on' : ''), rg = rangeAt(RGS, i);
        if (!x.ok || MHIDE[x.st]) cls += ' dim';
        if (MSEL === subnet() + i) cls += ' sel';
        var ls = x.busy.reduce(function (mx, b) { return Math.max(mx, lastSeen(b)); }, 0);
        var tip = subnet() + i + ' — ' + (x.busy.length ? x.busy.map(function (b) { return (b.pc || b.label || b.kind || '?') + (b.name && b.name !== b.label ? ' · ' + b.name : ''); }).join(' / ')
          + (x.alive ? ' · в сети сейчас' : ' · последний раз ' + (ls ? ago(ls) : 'нет данных')) + (x.st === 'p' ? ' · есть проблема' : '') : 'свободен');
        if (rg) tip += ' · диапазон «' + rg.name + '»';
        g.push('<div class="' + cls + '"' + (rg ? ' style="box-shadow:inset 0 -3px 0 ' + esc(rg.color) + '"' : '') + ' data-ip="' + subnet() + i + '" title="' + esc(tip) + '">' + i + '</div>');
      }
    }
    $('mapgrid').innerHTML = g.join('');
    mapSide(cells, cnt);
    var cr = SEL ? (NEW && SEL === key(NEW) ? NEW : D.rows.filter(function (x) { return key(x) === SEL; })[0]) : null;
    $('mapcard').innerHTML = cr ? card(cr) : ''; $('mapcard').hidden = !cr;
    if (cr) bindCard();
  }
  function freeRuns(cells) {
    var runs = [], st = 0;
    for (var i = 1; i <= 255; i++) {
      var f = i < 255 && cells[i] && cells[i].st === 'f';
      if (f && !st) st = i;
      if (!f && st) { runs.push([st, i - 1]); st = 0; }
    }
    return runs;
  }
  function mapSide(cells, cnt) {
    var el = $('mapside');
    if (MSEL && MSEL.indexOf(subnet()) === 0) {
      var i = +MSEL.split('.')[3], x = cells[i] || { busy: [] };
      if (!x.busy.length) { el.innerHTML = '<button type="button" class="ms-back" data-mback="1">← сводка</button><b class="ms-ip">' + esc(MSEL) + '</b><div class="ms-sub">свободен — не записан в реестре, не используется в AD, не отвечает</div><button type="button" class="rbtn pri sm" data-free="' + esc(MSEL) + '">Создать запись</button>'; return; }
      el.innerHTML = '<button type="button" class="ms-back" data-mback="1">← сводка</button>' + x.busy.map(function (r) {
        var why = Object.keys(r.checks || {}).map(function (k) { return '<div class="ms-w' + (IMP[k] ? ' d' : '') + '">' + esc(r.checks[k]) + '</div>'; }).join('');
        var ls = lastSeen(r);
        var kv = [[r.user ? 'Сотрудник' : 'Название', r.user || r.label || r.hint || '—'], ['Подразделение', r.dept || '—'], ['Логин', r.login || '—'],
          ['Статус', r.status || (r.src === 'ad' ? 'нет в реестре' : r.src === 'net' ? 'неизвестное' : '—')],
          ['В сети', r.alive ? 'да, сейчас' : (ls ? 'последний раз ' + ago(ls) : 'нет данных')]]
          .map(function (p) { return '<div class="ms-r"><span>' + p[0] + '</span><span>' + esc(p[1]) + '</span></div>'; }).join('');
        return '<b class="ms-ip">' + esc(r.ip) + '</b><div class="ms-sub">' + esc([r.pc, r.kind, r.label].filter(Boolean).join(' · ') || '—') + '</div>' + kv + why
          + '<button type="button" class="rbtn sm" data-open="' + esc(key(r)) + '">Открыть карточку</button>';
      }).join('<hr class="ms-hr">');
      return;
    }
    var runs = freeRuns(cells), first = runs.length ? runs[0][0] : 0;
    var list = runs.slice(0, 14).map(function (r) { return '<span class="ms-run" data-free="' + subnet() + r[0] + '" title="создать запись на .' + r[0] + '">.' + r[0] + (r[1] > r[0] ? '–.' + r[1] : '') + '</span>'; }).join('')
      + (runs.length > 14 ? '<span class="mu">и ещё ' + (runs.length - 14) + '</span>' : '');
    el.innerHTML = '<b class="ms-ip">' + subnet() + '0/24</b><div class="ms-sub">нажмите на клетку — здесь будет адрес</div>'
      + '<div class="ms-h">Свободно · ' + cnt.f + '</div>' + (cnt.f ? '<div class="ms-runs">' + list + '</div><button type="button" class="rbtn pri sm" data-free="' + subnet() + first + '">Взять первый свободный → .' + first + '</button>' : '<div class="mu">свободных адресов нет</div>')
      + (RGS.length ? '<div class="ms-h">По диапазонам</div>' + RGS.map(function (rg) {
          var fr = 0, ff = 0; for (var i = +rg.a; i <= +rg.b; i++) if (cells[i] && cells[i].st === 'f') { fr++; if (!ff) ff = i; }
          return '<div class="ms-rg"><i style="background:' + esc(rg.color) + '"></i><span>' + esc(rg.name) + ' <em>.' + rg.a + (rg.b !== rg.a ? '–.' + rg.b : '') + '</em></span>'
            + (ff ? '<button type="button" class="ms-run" data-free="' + subnet() + ff + '" title="первый свободный в диапазоне">' + fr + ' → .' + ff + '</button>' : '<b class="ms-full">0</b>') + '</div>';
        }).join('') : '')
      + '<div class="ms-h">Можно освободить · ' + cnt.s + '</div><div class="mu">Адреса, где устройство не видели больше ' + DAYS + ' дней: ни ответа на ping, ни входа в домен.</div>'
      + (cnt.s ? '<button type="button" class="rbtn sm" data-stale="1">Показать списком</button>' : '')
      + (cnt.p ? '<div class="ms-h">С проблемой · ' + cnt.p + '</div><button type="button" class="rbtn sm" data-gock="1">Открыть «Проверку»</button>' : '');
  }

  /* ---- «Настройки» (REESTR-JS v8: спокойные строки; ч.2 — справочники, подразделения, проверки) ---- */
  var CFGSEC = [['rng', 'Диапазоны IP'], ['net', 'Подсети'], ['sync', 'Сбор данных'], ['dict', 'Справочники'], ['dept', 'Подразделения'], ['chk', 'Проверки'], ['log', 'Журнал изменений']];
  var PALC = ['#378ADD', '#1D9E75', '#D85A30', '#7F77DD', '#BA7517', '#D4537E', '#639922', '#888780'];
  var RNET = '', RDRAFT = null, NDRAFT = null, LOGQ = '', ROPEN = -1, XD = null, XOPEN = '';
  function renderCfg() {
    var nav = CFGSEC.map(function (x) { return '<button type="button" class="cfn' + (CFGS === x[0] ? ' on' : '') + '" data-cfs="' + x[0] + '">' + x[1] + '</button>'; }).join('');
    $('cfgwrap').innerHTML = '<div class="cfg"><div class="cfnav">' + nav + '</div><div class="cfbody" id="cfbody">Загрузка…</div></div>';
    var b = $('cfbody');
    if (!CFGSEC.some(function (x) { return x[0] === CFGS; })) CFGS = 'rng';
    if (CFGS === 'rng') return cfgRanges(b);
    if (CFGS === 'net') return cfgNets(b);
    if (CFGS === 'sync') return cfgSync(b);
    if (CFGS === 'log') return cfgLog(b);
    return cfgX(b);
  }
  function saveBar(on, attr) {
    return '<div class="cfact' + (on ? ' dirty' : '') + '"><button type="button" class="rbtn pri" data-' + attr + 'save="1"' + (on ? '' : ' disabled') + '>Сохранить</button>'
      + '<button type="button" class="rbtn" data-' + attr + 'reset="1"' + (on ? '' : ' disabled') + '>Отменить правки</button><span class="rc-msg" id="cfmsg"></span><span class="mu" style="margin-left:auto">изменения пишутся в журнал</span></div>';
  }
  function cfgRanges(b) {
    if (!RNET || !SUB.some(function (n) { return n.net === RNET; })) RNET = SUB.length ? SUB[0].net : '';
    if (!RDRAFT || RDRAFT.net !== RNET) { RDRAFT = { net: RNET, list: rangesOf(RNET).map(function (r) { return { a: +r.a, b: +r.b, name: r.name, color: r.color }; }), dirty: false }; ROPEN = -1; }
    var used = {}; D.rows.forEach(function (r) { if (r.src !== 'free' && r.ip && r.ip.indexOf(RNET + '.') === 0) used[+r.ip.split('.')[3]] = 1; });
    var rows = RDRAFT.list.map(function (r, i) {
      var tot = 0, bz = 0; for (var k = r.a; k <= r.b; k++) { tot++; if (used[k]) bz++; }
      var h = '<div class="sr rr' + (ROPEN === i ? ' open' : '') + '" data-ropen="' + i + '"><span class="dot" style="background:' + esc(r.color) + '"></span><span class="t">' + esc(r.name) + '</span>'
        + '<span class="v">' + (r.a === r.b ? '.' + r.a : '.' + r.a + ' – .' + r.b) + '</span>'
        + '<span class="occ"><span class="ob"><i style="width:' + (tot ? Math.round(bz / tot * 100) : 0) + '%"></i></span><span class="s">' + (tot - bz ? 'свободно ' + (tot - bz) : 'заполнен') + '</span></span><span class="chev">' + (ROPEN === i ? '▴' : '▾') + '</span></div>';
      if (ROPEN === i) h += '<div class="sed"><div class="sed-g"><label>Назначение<input class="ci" data-rf="name" data-ri="' + i + '" value="' + esc(r.name) + '" maxlength="60"></label>'
        + '<label>с<input class="ci n" data-rf="a" data-ri="' + i + '" value="' + r.a + '" inputmode="numeric"></label><label>по<input class="ci n" data-rf="b" data-ri="' + i + '" value="' + r.b + '" inputmode="numeric"></label></div>'
        + '<div class="sed-f"><span class="sws">' + PALC.map(function (c) { return '<i class="sw' + (c === r.color ? ' on' : '') + '" style="background:' + c + '" data-rcol="' + i + '|' + c + '"></i>'; }).join('') + '</span>'
        + '<button type="button" class="rbtn sm" data-rdel="' + i + '">Удалить диапазон</button></div></div>';
      return h;
    }).join('');
    var strip = '', p = 1, lst = RDRAFT.list.slice().sort(function (x, y) { return x.a - y.a; });
    lst.concat([{ a: 255, b: 255 }]).forEach(function (r) { if (r.a > p) strip += '<span style="flex:' + (r.a - p) + '"></span>'; if (r.name != null) strip += '<span style="flex:' + (r.b - r.a + 1) + ';background:' + esc(r.color) + '" title="' + esc(r.name) + ' .' + r.a + '–.' + r.b + '"></span>'; p = Math.max(p, r.b + 1); });
    b.innerHTML = '<div class="cfh"><b>Диапазоны IP по назначению</b><div class="seg">' + SUB.map(function (n) { return '<button type="button" class="pill' + (n.net === RNET ? ' active' : '') + '" data-rnet="' + esc(n.net) + '">' + esc(n.net) + '</button>'; }).join('') + '</div>'
      + '<button type="button" class="rbtn sm" data-radd="1" style="margin-left:auto">+ Добавить диапазон</button></div>'
      + '<p class="mu">Полосы на карте и «первый свободный» по назначению. Нажмите на строку, чтобы изменить.</p>'
      + '<div class="sl">' + (rows || '<div class="sr"><span class="t mu">Волков нет — карта работает и без них</span></div>') + '</div>'
      + '<div class="rbar">' + strip + '</div><div class="rbar-l mu"><span>.1</span><span>серое — без диапазона</span><span>.254</span></div>'
      + saveBar(RDRAFT.dirty, 'r');
  }
  function cfgNets(b) {
    if (!NDRAFT) NDRAFT = { list: SUB.map(function (n) { return { net: n.net, title: n.title, ping: +n.ping ? 1 : 0, view: n.users ? 'users' : 'devices', kinds: n.kinds && n.kinds.length ? n.kinds.slice() : (n.users ? ['ПК', 'Ноутбук'] : []) }; }), dirty: false };
    b.innerHTML = '<div class="cfh"><b>Подсети</b><button type="button" class="rbtn sm" data-nadd="1" style="margin-left:auto">+ Добавить подсеть</button></div>'
      + '<p class="mu">Каждая подсеть — своя вкладка с таблицей и картой. Формат — три числа: 10.40.190 (сеть /24). Вид: «пользователи» — колонки ФИО и логин, «оборудование» — название и тип. Типы — какие можно выбрать в карточке этой подсети; ничего не отмечено — все.</p>'
      + '<div class="sl">' + NDRAFT.list.map(function (n, i) {
          return '<div class="sr ed"><span class="netm"><input class="ci n2" data-nf="net" data-ni="' + i + '" value="' + esc(n.net) + '" placeholder="10.40.192"><span class="mask" title="маска подсети: 255.255.255.0, адреса .1–.254">/24</span></span><input class="ci t" data-nf="title" data-ni="' + i + '" value="' + esc(n.title) + '" maxlength="40">'
            + '<select class="ci vw" data-nf="view" data-ni="' + i + '" title="вид вкладки: колонки ФИО/логин или название/тип"><option value="users"' + (n.view === 'users' ? ' selected' : '') + '>пользователи</option><option value="devices"' + (n.view !== 'users' ? ' selected' : '') + '>оборудование</option></select>'
            + '<label class="tgl" title="пинговать"><input type="checkbox" data-nf="ping" data-ni="' + i + '"' + (n.ping ? ' checked' : '') + '><i></i><span class="s">ping</span></label>'
            + '<button type="button" class="rbtn sm ghost" data-ndel="' + i + '"' + (NDRAFT.list.length < 2 ? ' disabled' : '') + ' title="убрать">✕</button></div>'
            + '<div class="sr nk"><span class="s">Типы</span><span class="kcs">' + D.kinds.concat((n.kinds || []).filter(function (k) { return D.kinds.indexOf(k) < 0; })).map(function (k) {
                var on = (n.kinds || []).indexOf(k) >= 0;
                return '<button type="button" class="kc' + (on ? ' on' : '') + '" data-nk="' + i + '" data-kn="' + esc(k) + '" aria-pressed="' + on + '">' + esc(k) + '</button>';
              }).join('') + '</span><span class="s">' + ((n.kinds || []).length ? '' : 'все типы') + '</span></div>';
        }).join('') + '</div>' + saveBar(NDRAFT.dirty, 'n');
  }
  function cfgSync(b) {
    b.innerHTML = '<div class="cfh"><b>Сбор данных</b><button type="button" class="rbtn pri sm" data-syncnow="1" style="margin-left:auto">Собрать сейчас</button></div><div id="cfsync" class="mu">Загрузка…</div>';
    api(API + '?a=cfg').then(function (c) {
      CFG = c;
      var runs = c.runs.map(function (r) { return '<tr><td>' + dt(r.at, true) + '</td><td>' + (r.ok ? 'да' : '<span class="rd">ошибка</span>') + '</td><td>' + (r.sec || '') + ' с</td><td>' + (r.users || '') + '</td><td>' + (r.comps || '') + '</td><td>' + (r.alive || '') + '</td><td class="mu">' + esc(r.err || '') + '</td></tr>'; }).join('');
      $('cfsync').innerHTML = '<p>Сборщик берёт из AD пользователей и компьютеры, проверяет имена в DNS и пингует подсети. По расписанию: минуты <b>' + esc(c.cron_min || '—') + '</b> каждого часа.</p>'
        + '<table class="tbl cft"><thead><tr><th>Когда</th><th>Успешно</th><th>Время</th><th>Польз.</th><th>ПК</th><th>В сети</th><th>Ошибка</th></tr></thead><tbody>' + runs + '</tbody></table>'
        + '<div class="sg">Последние ошибки сборщика</div>' + (c.errors.length ? '<pre class="cfpre">' + esc(c.errors.join('\n')) + '</pre>' : '<p class="mu">Ошибок нет.</p>');
    }).catch(function (e) { $('cfsync').textContent = e.message; });
  }
  /* ---- ч.2: справочники, подразделения, проверки — один черновик XD на раздел ---- */
  function cfgX(b) {
    if (XD && XD.sec === CFGS) return drawX(b);
    b.innerHTML = '<p class="mu">Загрузка…</p>';
    api(API + '?a=cfg').then(function (c) {
      CFG = c; XOPEN = '';
      if (CFGS === 'dict') XD = { sec: 'dict', kinds: c.kinds.map(function (x) { return { name: x.name, old: x.name, hidden: x.hidden, n: x.n }; }), statuses: c.statuses.map(function (x) { return { name: x.name, old: x.name, hidden: x.hidden, n: x.n, sys: x.sys }; }) };
      else if (CFGS === 'dept') XD = { sec: 'dept', list: c.ou.list.map(function (x) { return { ou: x.ou, name: x.name, n: x.n }; }), service: c.ou.service.slice() };
      else XD = { sec: 'chk', checks: c.checks.map(function (x) { return { code: x.code, title: x.title, on: x.on, level: x.level }; }), limits: { stale_days: c.limits.stale_days, map_days: c.limits.map_days, old_months: c.limits.old_months } };
      XD.dirty = false; drawX($('cfbody'));
    }).catch(function (e) { b.innerHTML = '<p class="rc-msg err">' + esc(e.message) + '</p>'; });
  }
  function drawX(b) {
    if (!b) return;
    if (XD.sec === 'dict') b.innerHTML = '<div class="cfh"><b>Справочники</b></div><p class="mu">Списки для полей «Тип» и «Статус» в карточке. Нажмите на строку — переименовать, скрыть из выбора или удалить неиспользуемое. Стрелки ↑↓ — порядок в списках карточки. Правки записываются кнопкой «Сохранить».</p>'
      + dictGroup('Типы устройств', 'kinds', 'Добавить тип') + dictGroup('Статусы', 'statuses', 'Добавить статус')
      + '<p class="hint">Замок — на системный статус опираются проверки и карта, его нельзя переименовать или удалить. Переименование меняет все записи сразу.</p>' + saveBar(XD.dirty, 'x');
    else if (XD.sec === 'dept') b.innerHTML = '<div class="cfh"><b>Подразделения</b></div><p class="mu">Подразделение берётся из OU в AD. Здесь — как его показывать и какие OU служебные.</p>'
      + '<div class="sg">Как называть OU</div><div class="sl">' + XD.list.map(function (x, i) {
          var k = 'o' + i, open = XOPEN === k;
          return '<div class="sr' + (open ? ' open' : '') + '" data-xopen="' + k + '"><span class="t">' + esc(x.ou) + '</span><span class="v' + (x.name ? '' : ' mu') + '">' + esc(x.name || 'как в AD') + '</span><span class="s">' + x.n + '</span><span class="chev">' + (open ? '▴' : '▾') + '</span></div>'
            + (open ? '<div class="sed"><div class="sed-g one"><label>Показывать как<input class="ci" data-xo="' + i + '" value="' + esc(x.name) + '" maxlength="60" placeholder="' + esc(x.ou) + '"></label></div><p class="hint">Пусто — как в AD.</p></div>' : '');
        }).join('') + '</div>'
      + '<div class="sg">Служебные OU — устройство относится к отделу выше</div><div class="sl">' + XD.service.map(function (s, i) {
          return '<div class="sr"><span class="t">' + esc(s) + '…</span><button type="button" class="rbtn sm ghost" data-xsdel="' + i + '" title="убрать">✕</button></div>';
        }).join('') + '<div class="sr add"><input class="ci t" id="xsnew" placeholder="начало имени OU, например USB" maxlength="40"><button type="button" class="rbtn sm" data-xsadd="1">Добавить</button></div></div>'
      + '<p class="hint">Число справа — включённые ПК и учётки в этой OU. Новая OU в AD появится здесь сама.</p>' + saveBar(XD.dirty, 'x');
    else {
      var L = XD.limits;
      b.innerHTML = '<div class="cfh"><b>Проверки</b></div><p class="mu">Что считать расхождением и насколько это срочно. Выключенная проверка пропадает из «Проверки» и с карты.</p>'
        + chkGroup('imp', 'Важно — разобрать в первую очередь') + chkGroup('info', 'К сведению')
        + '<div class="sg">Сроки</div><div class="sl">'
        + limRow('stale_days', 'ПК не входил в домен — считать давно', 'дней') + limRow('map_days', 'Карта: «не видели» — дольше', 'дней') + limRow('old_months', '«Давно не проверялось» — дольше', 'месяцев')
        + '</div><div class="sg">Исключения</div><div class="sl"><div class="sr" data-gock="acc"><span class="t">Принято как норма</span><span class="v">' + ((D.rows.reduce(function (s, r) { return s + Object.keys(r.accepted || {}).length; }, 0)) + (D.exc_stale || []).length) + '</span><span class="chev">→</span></div></div>'
        + saveBar(XD.dirty, 'x');
    }
  }
  function dictGroup(title, key, add) {
    return '<div class="sg">' + title + '</div><div class="sl">' + XD[key].map(function (x, i) {
      var k = key + i, open = XOPEN === k;
      var h = '<div class="sr' + (open ? ' open' : '') + (x.hidden ? ' off' : '') + '" data-xopen="' + (x.sys ? '' : k) + '"><span class="t">' + esc(x.name || 'без названия') + (x.hidden ? ' <span class="s">скрыт</span>' : '') + (x.old && x.old !== x.name ? ' <span class="s">было «' + esc(x.old) + '»</span>' : '') + '</span>'
        + '<span class="s">' + (x.n ? x.n + ' зап.' : '') + '</span>'
        + '<span class="mv"><button type="button" class="mvb" data-xmv="' + key + '|' + i + '|-1"' + (i ? '' : ' disabled') + ' title="выше">↑</button><button type="button" class="mvb" data-xmv="' + key + '|' + i + '|1"' + (i < XD[key].length - 1 ? '' : ' disabled') + ' title="ниже">↓</button></span>'
        + '<span class="chev">' + (x.sys ? '<svg class="lk" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>' : (open ? '▴' : '▾')) + '</span></div>';
      if (open) h += '<div class="sed"><div class="sed-g one"><label>Название<input class="ci" data-xn="' + key + '|' + i + '" value="' + esc(x.name) + '" maxlength="40"></label></div>'
        + '<div class="sed-f"><label class="tgl"><input type="checkbox" data-xh="' + key + '|' + i + '"' + (x.hidden ? ' checked' : '') + '><i></i><span>Скрыть из выбора</span></label>'
        + '<span class="sed-b">' + (x.n ? '<span class="s">используется — удалить нельзя</span>' : '<button type="button" class="rbtn sm" data-xdel="' + key + '|' + i + '">Удалить</button>')
        + '<button type="button" class="rbtn sm pri" data-xok="' + key + '|' + i + '" title="свернуть; записать — кнопкой «Сохранить» внизу">Готово</button></span></div></div>';
      return h;
    }).join('') + '<div class="sr add" data-xadd="' + key + '"><span class="t ac">+ ' + add + '</span></div></div>';
  }
  function chkGroup(lv, title) {
    var r = XD.checks.map(function (x, i) { return [x, i]; }).filter(function (p) { return p[0].level === lv; });
    return '<div class="sg">' + title + '</div><div class="sl">' + r.map(function (p) {
      var x = p[0], i = p[1];
      return '<div class="sr' + (x.on ? '' : ' off') + '"><span class="t">' + esc(x.code === 'pc_stale' ? 'ПК давно не входил в домен' : x.title) + '</span>'
        + '<button type="button" class="lnk" data-xlv="' + i + '" title="перенести">' + (lv === 'imp' ? 'в «К сведению»' : 'в «Важно»') + '</button>'
        + '<label class="tgl"><input type="checkbox" data-xon="' + i + '"' + (x.on ? ' checked' : '') + '><i></i></label></div>';
    }).join('') + (r.length ? '' : '<div class="sr"><span class="t mu">Нет проверок этого уровня</span></div>') + '</div>';
  }
  function limRow(k, t, u) { return '<div class="sr"><span class="t">' + t + '</span><span class="v"><input class="ci n" data-xl="' + k + '" value="' + XD.limits[k] + '" inputmode="numeric"> ' + u + '</span></div>'; }
  /* v17.1: «Готово» — свернуть строку; новая строка без названия убирается */
  function xOk(ref) { var p = ref.split('|'), L = XD[p[0]], x = L[+p[1]];
    if (x && !String(x.name).trim() && !x.old) L.splice(+p[1], 1);
    XOPEN = ''; drawX($('cfbody')); if (XD.dirty) { xDirty(); cfgMsg('не забудьте «Сохранить»', true); } }
  function xDirty() { XD.dirty = true; var s = document.querySelector('[data-xsave]'), r = document.querySelector('[data-xreset]'); if (s) s.disabled = false; if (r) r.disabled = false; var a = document.querySelector('.cfact'); if (a) a.classList.add('dirty'); }
  function xEvents(e) {
    var x;
    if (!XD) return false;
    if ((x = e.target.closest('[data-xopen]')) && !e.target.closest('input,button,label')) { var k = x.getAttribute('data-xopen'); if (!k) return true; XOPEN = XOPEN === k ? '' : k; drawX($('cfbody')); return true; }
    if ((x = e.target.closest('[data-xadd]'))) { var key = x.getAttribute('data-xadd'); XD[key].push({ name: '', old: '', hidden: 0, n: 0 }); XOPEN = key + (XD[key].length - 1); xDirty(); drawX($('cfbody')); var inp = document.querySelector('[data-xn="' + key + '|' + (XD[key].length - 1) + '"]'); if (inp) inp.focus(); return true; }
    if ((x = e.target.closest('[data-xmv]'))) { var q = x.getAttribute('data-xmv').split('|'), L = XD[q[0]], a = +q[1], b = a + (+q[2]);
      if (b < 0 || b >= L.length) return true; var t = L[a]; L[a] = L[b]; L[b] = t; XOPEN = ''; xDirty(); drawX($('cfbody'));
      var f = document.querySelector('[data-xmv="' + q[0] + '|' + b + '|' + q[2] + '"]'); if (f && !f.disabled) f.focus(); return true; }
    if ((x = e.target.closest('[data-xok]'))) { xOk(x.getAttribute('data-xok')); return true; }
    if ((x = e.target.closest('[data-xdel]'))) { var p = x.getAttribute('data-xdel').split('|'); XD[p[0]].splice(+p[1], 1); XOPEN = ''; xDirty(); drawX($('cfbody')); return true; }
    if ((x = e.target.closest('[data-xlv]'))) { var c = XD.checks[+x.getAttribute('data-xlv')]; c.level = c.level === 'imp' ? 'info' : 'imp'; xDirty(); drawX($('cfbody')); return true; }
    if ((x = e.target.closest('[data-xsdel]'))) { XD.service.splice(+x.getAttribute('data-xsdel'), 1); xDirty(); drawX($('cfbody')); return true; }
    if (e.target.closest('[data-xsadd]')) { var v = ($('xsnew').value || '').trim(); if (v && XD.service.indexOf(v) < 0) { XD.service.push(v); xDirty(); drawX($('cfbody')); } return true; }
    if (e.target.closest('[data-xreset]')) { XD = null; renderCfg(); return true; }
    if (e.target.closest('[data-xsave]')) {
      var a, body;
      if (XD.sec === 'dict') {
        var bad = XD.kinds.concat(XD.statuses).filter(function (y) { return !String(y.name).trim(); });
        if (bad.length) { cfgMsg('Заполните название у новой строки или удалите её'); return true; }
        a = 'dict'; body = { kinds: XD.kinds, statuses: XD.statuses };
      } else if (XD.sec === 'dept') { a = 'ou'; body = { names: {}, service: XD.service }; XD.list.forEach(function (y) { if (y.name.trim()) body.names[y.ou] = y.name.trim(); }); }
      else { a = 'checks'; body = { checks: {}, limits: XD.limits }; XD.checks.forEach(function (y) { body.checks[y.code] = { on: y.on, level: y.level }; }); }
      api(API + '?a=' + a, body).then(function (d) { XD = null; return load(true).then(function () { renderCfg(); setTimeout(function () { cfgMsg('сохранено' + (d.renamed ? ' — переименовано в записях: ' + d.renamed : ''), true); }, 300); }); }).catch(function (er) { cfgMsg(er.message); });
      return true; }
    return false;
  }
  function xInput(e) {
    var t = e.target, p;
    if (!XD || !t.hasAttribute) return false;
    if (t.hasAttribute('data-xn')) { p = t.getAttribute('data-xn').split('|'); XD[p[0]][+p[1]].name = t.value; xDirty(); return true; }
    if (t.hasAttribute('data-xh')) { p = t.getAttribute('data-xh').split('|'); XD[p[0]][+p[1]].hidden = t.checked ? 1 : 0; xDirty(); return true; }
    if (t.hasAttribute('data-xo')) { XD.list[+t.getAttribute('data-xo')].name = t.value; xDirty(); return true; }
    if (t.hasAttribute('data-xon')) { XD.checks[+t.getAttribute('data-xon')].on = t.checked ? 1 : 0; xDirty(); var r = t.closest('.sr'); if (r) r.classList.toggle('off', !t.checked); return true; }
    if (t.hasAttribute('data-xl')) { XD.limits[t.getAttribute('data-xl')] = parseInt(t.value, 10) || 0; xDirty(); return true; }
    return false;
  }
  function cfgLog(b) {
    b.innerHTML = '<div class="cfh"><b>Журнал изменений</b><label class="search-box" style="margin-left:auto;max-width:340px"><input id="logq" type="search" placeholder="кто, адрес, ПК, поле, значение" value="' + esc(LOGQ) + '"></label></div><div id="cflog" class="mu">Загрузка…</div>';
    var lq = $('logq'), t; lq.oninput = function () { clearTimeout(t); var v = this.value; t = setTimeout(function () { LOGQ = v; loadLog(); }, 300); };
    loadLog();
  }
  function loadLog() {
    api(API + '?a=log&q=' + encodeURIComponent(LOGQ)).then(function (d) {
      var el = $('cflog'); if (!el) return;
      el.innerHTML = '<p class="mu">Показано ' + d.rows.length + ' из ' + d.total + '</p><table class="tbl cft"><colgroup><col style="width:130px"><col style="width:110px"><col style="width:200px"><col style="width:130px"><col><col></colgroup><thead><tr><th>Когда</th><th>Кто</th><th>Что</th><th>Поле</th><th>Было</th><th>Стало</th></tr></thead><tbody>'
        + d.rows.map(function (r) { return '<tr><td>' + dt(r.at, true) + '</td><td>' + esc(r.by) + '</td><td>' + (r.what === 'настройки' ? '<span class="mu">настройки · </span>' : '') + esc(r.obj) + '</td><td>' + esc(r.field) + '</td><td class="mu lw">' + esc(r.old == null ? '' : String(r.old).slice(0, 200)) + '</td><td class="lw">' + esc(r.new == null ? '' : String(r.new).slice(0, 200)) + '</td></tr>'; }).join('')
        + '</tbody></table>';
    }).catch(function (e) { var el = $('cflog'); if (el) el.textContent = e.message; });
  }
  function cfgMsg(t, ok) { var m = $('cfmsg'); if (m) { m.className = 'rc-msg ' + (ok ? 'ok' : 'err'); m.textContent = t; } }
  function cfgEvents(e) {
    var x;
    if ((x = e.target.closest('[data-cfs]'))) {
      if (XD && XD.dirty && !window.confirm('Есть несохранённые правки. Сбросить их?')) return true;
      XD = null; CFGS = x.getAttribute('data-cfs'); lss('cfgs', CFGS); renderCfg(); return true; }
    if (xEvents(e)) return true;
    if ((x = e.target.closest('[data-rnet]'))) { if (RDRAFT && RDRAFT.dirty && !window.confirm('Есть несохранённые правки диапазонов. Сбросить их?')) return true; RNET = x.getAttribute('data-rnet'); RDRAFT = null; renderCfg(); return true; }
    if ((x = e.target.closest('[data-ropen]')) && !e.target.closest('input,button')) { var i = +x.getAttribute('data-ropen'); ROPEN = ROPEN === i ? -1 : i; renderCfg(); return true; }
    if (e.target.closest('[data-radd]')) {
      var l = RDRAFT.list, used = {}; l.forEach(function (r) { for (var k = r.a; k <= r.b; k++) used[k] = 1; });
      var st = 1; while (st < 255 && used[st]) st++; var en = st; while (en < 254 && !used[en + 1] && en - st < 15) en++;
      l.push({ a: st, b: en, name: 'Новый диапазон', color: PALC[l.length % PALC.length] }); ROPEN = l.length - 1; RDRAFT.dirty = true; renderCfg(); return true; }
    if ((x = e.target.closest('[data-rdel]'))) { RDRAFT.list.splice(+x.getAttribute('data-rdel'), 1); ROPEN = -1; RDRAFT.dirty = true; renderCfg(); return true; }
    if ((x = e.target.closest('[data-rcol]'))) { var p = x.getAttribute('data-rcol').split('|'); RDRAFT.list[+p[0]].color = p[1]; RDRAFT.dirty = true; renderCfg(); return true; }
    if (e.target.closest('[data-rreset]')) { RDRAFT = null; renderCfg(); return true; }
    if (e.target.closest('[data-rsave]')) {
      api(API + '?a=ranges', { net: RNET, list: RDRAFT.list }).then(function () { RDRAFT = null; return load(true); }).then(function () { cfgMsg('сохранено', true); }).catch(function (er) { cfgMsg(er.message); });
      return true; }
    if ((x = e.target.closest('[data-nk]'))) { var nn = NDRAFT.list[+x.getAttribute('data-nk')], kn = x.getAttribute('data-kn'); nn.kinds = nn.kinds || [];
      var ki = nn.kinds.indexOf(kn); if (ki >= 0) nn.kinds.splice(ki, 1); else nn.kinds.push(kn); NDRAFT.dirty = true; renderCfg(); return true; }
    if (e.target.closest('[data-nadd]')) { NDRAFT.list.push({ net: '', title: 'Новая подсеть', ping: 1, view: 'devices', kinds: [] }); NDRAFT.dirty = true; renderCfg(); return true; }
    if ((x = e.target.closest('[data-ndel]'))) { NDRAFT.list.splice(+x.getAttribute('data-ndel'), 1); NDRAFT.dirty = true; renderCfg(); return true; }
    if (e.target.closest('[data-nreset]')) { NDRAFT = null; renderCfg(); return true; }
    if (e.target.closest('[data-nsave]')) {
      api(API + '?a=subnets', { list: NDRAFT.list }).then(function () { NDRAFT = null; return load(true); }).then(function () { cfgMsg('сохранено — вкладки обновлены', true); }).catch(function (er) { cfgMsg(er.message); });
      return true; }
    if ((x = e.target.closest('[data-syncnow]'))) {
      x.disabled = true; x.textContent = 'Собираю…';
      api(API + '?a=sync_now', {}).then(function (d) { return load(true).then(function () { renderCfg(); cfgMsg('собрано за ' + d.sec + ' с', true); }); })
        .catch(function (er) { x.disabled = false; x.textContent = 'Собрать сейчас'; var el = $('cfsync'); if (el) el.insertAdjacentHTML('afterbegin', '<p class="rc-msg err">' + esc(er.message) + '</p>'); });
      return true; }
    return false;
  }
  function cfgInput(e) {
    var t = e.target, i;
    if (xInput(e)) return;
    if (t.hasAttribute && t.hasAttribute('data-rf')) { i = +t.getAttribute('data-ri'); var f = t.getAttribute('data-rf'); RDRAFT.list[i][f] = f === 'name' ? t.value : (parseInt(t.value, 10) || 0); RDRAFT.dirty = true;
      var sb = document.querySelector('[data-rsave]'), rb = document.querySelector('[data-rreset]'); if (sb) sb.disabled = false; if (rb) rb.disabled = false; var ab = document.querySelector('.cfact'); if (ab) ab.classList.add('dirty'); return; }
    if (t.hasAttribute && t.hasAttribute('data-nf')) { i = +t.getAttribute('data-ni'); var g = t.getAttribute('data-nf'); NDRAFT.list[i][g] = g === 'ping' ? (t.checked ? 1 : 0) : t.value; NDRAFT.dirty = true;
      var s2 = document.querySelector('[data-nsave]'), r2 = document.querySelector('[data-nreset]'); if (s2) s2.disabled = false; if (r2) r2.disabled = false; var a2 = document.querySelector('.cfact'); if (a2) a2.classList.add('dirty'); }
  }
  document.addEventListener('input', cfgInput); document.addEventListener('change', cfgInput);
  window.addEventListener('beforeunload', function (e) { if ((RDRAFT && RDRAFT.dirty) || (NDRAFT && NDRAFT.dirty) || (XD && XD.dirty)) { e.preventDefault(); e.returnValue = ''; } });

  /* ---- инвентаризация ---- */
  function invBar() {
    var bar = $('invbar');
    if (!DEPT) { bar.hidden = true; return; }
    var rows = D.rows.filter(function (r) { return r.tab === TAB && r.dept === DEPT && r.id && r.status !== 'списан'; });
    var conf = rows.filter(function (r) { return !oldConf(r); }).length;
    bar.hidden = false;
    bar.innerHTML = '<span><b>' + esc(DEPT) + '</b> · записей ' + rows.length + '</span><span class="mu">подтверждено за ' + OLD_MONTHS + ' мес: ' + conf + ' · давно не проверялось: ' + (rows.length - conf) + '</span>'
      + '<button type="button" class="rbtn sm" id="invall" style="margin-left:auto"' + (rows.length ? '' : ' disabled') + '>Подтвердить всё подразделение</button><span class="rc-msg" id="invmsg"></span>';
    $('invall').onclick = function () {
      if (!window.confirm('Отметить как проверенные сегодня все ' + rows.length + ' записей «' + DEPT + '» на этой вкладке?')) return;
      this.disabled = true;
      api(API + '?a=confirm', { ids: rows.map(function (r) { return r.id; }) }).then(function (d) {
        return load(true).then(function () { var m = $('invmsg'); if (m) { m.className = 'rc-msg ok'; m.textContent = 'подтверждено: ' + d.n; } });
      }).catch(function (e) { var m = $('invmsg'); m.className = 'rc-msg err'; m.textContent = e.message; });
    };
  }

  /* ---- выгрузка в .xlsx (минимальный OOXML, zip без сжатия) ---- */
  var CRC = (function () { var t = [], c; for (var n = 0; n < 256; n++) { c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], cd = [], off = 0;
    function u16(v) { return [v & 255, (v >>> 8) & 255]; } function u32(v) { return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; }
    files.forEach(function (f) {
      var name = enc.encode(f[0]), data = enc.encode(f[1]), crc = crc32(data);
      var lh = [].concat(u32(0x04034b50), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0));
      parts.push(new Uint8Array(lh), name, data);
      cd.push([].concat(u32(0x02014b50), u16(20), u16(20), u16(0x0800), u16(0), u16(0), u16(0x21), u32(crc), u32(data.length), u32(data.length), u16(name.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(off)), name);
      off += lh.length + name.length + data.length;
    });
    var cdl = 0; cd.forEach(function (x) { cdl += x.length; });
    cd.forEach(function (x) { parts.push(x instanceof Uint8Array ? x : new Uint8Array(x)); });
    parts.push(new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(files.length), u16(files.length), u32(cdl), u32(off), u16(0))));
    return new Blob(parts, { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }
  function xe(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ''); }
  function colName(i) { var s = ''; i++; while (i) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function exportXlsx() {
    var head = ['IP', 'Устройство / ПК', 'ФИО', 'Логин', 'Подразделение', 'Тип', 'Название', 'Назначение', 'Модель', 'Место', 'Статус', 'Подтверждено', 'В сети', 'Проверка AD', 'Примечание'];
    var rows = D.rows.filter(pass).map(function (r) {
      return [r.ip, r.pc, r.name || r.hint, r.login, r.dept, r.kind, r.label, r.purpose, r.model, r.place, r.src === 'free' ? 'свободен' : r.status, r.confirmed_at ? dt(r.confirmed_at) : '', r.alive == null ? '' : (r.alive ? 'да' : 'нет'),
        Object.keys(r.checks || {}).map(function (k) { return r.checks[k]; }).join('; '), r.note];
    });
    var all = [head].concat(rows), xml = '';
    all.forEach(function (row, ri) {
      xml += '<row r="' + (ri + 1) + '">' + row.map(function (v, ci) { return '<c r="' + colName(ci) + (ri + 1) + '" t="inlineStr"' + (ri === 0 ? ' s="1"' : '') + '><is><t xml:space="preserve">' + xe(v) + '</t></is></c>'; }).join('') + '</row>';
    });
    var widths = [16, 16, 30, 14, 28, 12, 26, 26, 22, 18, 12, 13, 8, 40, 40].map(function (w, i) { return '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; }).join('');
    var sheet = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>' + widths + '</cols><sheetData>' + xml + '</sheetData><autoFilter ref="A1:' + colName(head.length - 1) + all.length + '"/></worksheet>';
    var title = (subT(TAB) || { title: 'Реестр' }).title.slice(0, 31).replace(/[\\\/?*\[\]:]/g, ' ');
    var files = [
      ['[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>'],
      ['_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
      ['xl/workbook.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="' + xe(title) + '" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'' + xe(title) + '\'!$A$1:$' + colName(head.length - 1) + '$' + all.length + '</definedName></definedNames></workbook>'],
      ['xl/_rels/workbook.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>'],
      ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>'],
      ['xl/worksheets/sheet1.xml', sheet]
    ];
    var d = new Date(), z = function (n) { return (n < 10 ? '0' : '') + n; };
    var a = document.createElement('a'); a.href = URL.createObjectURL(zip(files));
    a.download = 'Реестр_' + ((subT(TAB) || { title: '' }).title.replace(/[\\\/:*?"<>|\s]+/g, '_')) + (DEPT ? '_' + DEPT.replace(/[\\/:*?"<>|]/g, '') : '') + '_' + d.getFullYear() + z(d.getMonth() + 1) + z(d.getDate()) + '.xlsx';
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
  }
  window.__reestrXlsx = { zip: zip, crc32: crc32 };

  function opt(list, cur) { return '<option value=""></option>' + list.map(function (x) { return '<option' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>'; }).join(''); }
  /* v10.1: в подсети «Пользователи» тип — только ПК или ноутбук (текущее значение записи сохраняется в списке) */
  /* v17: типы подсети из «Настройки → Подсети»; не заданы — у «пользователей» ПК и ноутбук, у остальных все */
  function netKinds(s) {
    if (s && s.kinds && s.kinds.length) return D.kinds.filter(function (k) { return s.kinds.indexOf(k) >= 0; });
    return s && s.users ? D.kinds.filter(function (k) { return k === 'ПК' || k === 'Ноутбук'; }) : D.kinds.slice();
  }
  function kindsFor(r) {
    var l = netKinds((r.ip ? subOfIp(r.ip) : null) || subT(TAB));
    if (r.kind && l.indexOf(r.kind) < 0) l.push(r.kind);   /* у старой записи текущий тип остаётся виден */
    return l;
  }
  /* v11: история адреса — кто был на этом IP раньше (свежие сверху); у архивной записи — её прежний адрес */
  function ipHist(r) {
    var ip = r.status === 'списан' ? r.ip_was : r.ip, l = ip && D.ip_hist ? (D.ip_hist[ip] || []) : [];
    if (r.status !== 'списан') l = l.filter(function (x) { return x.id !== r.id; });
    if (!l.length) return '';
    if (r.status === 'списан') {
      var me = l.filter(function (x) { return x.id === r.id; })[0], cur = D.rows.filter(function (x) { return x.ip === ip && x.src !== 'free' && x.status !== 'списан'; })[0];
      return '<div class="rc-cap rc-ahc">Адрес до архива</div><div class="rc-ah"><span class="mu">' + esc(ip) + '</span><span>' + (me ? 'до ' + dt(me.at) + (me.by ? ' · освободил ' + esc(me.by) : '') : '') + '</span><span class="mu">' + (cur ? (cur.src === 'net' ? 'сейчас: отвечает на ping, нигде не записан' : 'сейчас: ' + esc(cur.name || cur.label || cur.pc || 'занят')) : 'сейчас свободен') + '</span></div>';
    }
    return '<div class="rc-cap rc-ahc">История адреса ' + esc(ip) + ' · ' + l.length + '</div><div class="rc-ah">' + l.map(function (x) {
      return '<span class="mu">до ' + dt(x.at) + '</span><span>' + esc([x.who, x.pc, x.login].filter(Boolean).join(' · ') || 'запись ' + x.id) + '</span><span class="mu">' + esc(x.now) + '</span>';
    }).join('') + '</div>';
  }
  function card(r) {
    var why = Object.keys(r.checks || {}).map(function (k) { return '<span>' + esc(r.checks[k]) + '</span>'; }).join('');
    var auto = [
      ['Сотрудник', r.user ? r.user + ' (' + r.login + ')' + (r.user_on === 0 ? ' — учётка отключена' : '') : (r.hint ? 'в описании ПК: ' + r.hint : '—')],
      ['Подразделение', r.dept || '—'], ['ОС', r.os || '—'],
      ['ПК в AD', r.mgmt ? 'не сверяется — модуль управления' + (r.pc ? ' сервера ' + r.pc : '') : r.pc_on == null ? 'нет в домене' : (r.pc_on ? 'включён в домене' : 'отключён в домене')],
      ['Описание в AD', r.pc_on == null ? '—' : (r.descr || 'пусто')],
      ['IP в DNS', r.ipdns || '—'], ['В сети', r.alive == null ? '—' : (r.alive ? 'да' : 'нет, последний раз ' + ago(r.last_alive))]
    ].map(function (x) { return '<span>' + esc(x[0]) + '</span><span>' + esc(x[1]) + '</span>'; }).join('');
    var v = function (k) { return esc(r[k] || ''); };
    var meta = r.id ? 'изменено ' + dt(r.updated_at, true) + (r.updated_by ? ' · ' + esc(r.updated_by) : '') + ' · подтверждено ' + dt(r.confirmed_at) : 'записи в реестре нет — сохранение создаст её';
    return '<div class="rc"><div class="rc-h"><b>' + esc(r.pc || r.label || r.name || r.ip || 'Новая запись') + '</b><span>' + esc(r.ip || '') + '</span></div>'
      + (why ? '<div class="rc-why">' + why + (r.sugg_pc ? '<button type="button" class="rbtn sm" data-sugg="' + esc(r.sugg_pc) + '" title="Подставить имя ПК из AD — запись склеится с ним">Взять имя ' + esc(r.sugg_pc) + '</button>' : '') + '</div>' : '')
      + '<div class="rc-cols"><div><div class="rc-cap">Из AD и сети — обновляется само</div><div class="rc-kv">' + auto + '</div>' + sameIpHtml(r) + othersHtml(r) + ipHist(r) + '</div>'
      + '<div><div class="rc-cap">Ведём вручную · ' + meta + '</div><form class="rc-f" autocomplete="off">'
      + formFields(r) + '</form>'
      + '<div class="rc-act"><button type="button" class="rbtn pri" data-save="1">Сохранить</button><button type="button" class="rbtn" data-save="2" title="Сохранить и отметить: проверено сегодня">Сохранить и подтвердить</button>'
      + '<button type="button" class="rbtn" data-close="1">Закрыть</button><span class="rc-msg" data-msg="1"></span>'
      + (r.id ? '<span class="rc-rt">' + (r.status !== 'списан' ? '<button type="button" class="rbtn" data-wo="1" title="Устройства больше нет или его забрали: запись уйдёт в «Архив», IP станет свободным">Освободить адрес</button>'
          : '<button type="button" class="rbtn" data-back="1" title="Вернуть запись из архива">Вернуть в работу</button><button type="button" class="rbtn dng" data-erase="1" title="Удалить совсем — в журнале останется строка «стёрта»">Стереть…</button>') + '</span>' : '') + '</div>'
      + (r.id ? '<details class="rc-hist" data-hist="' + r.id + '"><summary>История правок</summary><div>загрузка…</div></details>' : '')
      + '</div></div></div>';
  }
  /* v17.8: подразделение вручную — выбор из подразделений AD (список ru-сортировкой); старое значение не из списка остаётся видно */
  function deptSel(cur) {
    var l = (D.depts || []).slice().sort(function (a, b) { return a.localeCompare(b, 'ru'); });
    var extra = cur && l.indexOf(cur) < 0 ? '<option selected value="' + esc(cur) + '">' + esc(cur) + ' (вписано вручную, нет в AD)</option>' : '';
    return '<select name="dept"><option value="">— не задано —</option>' + extra + l.map(function (d) { return '<option' + (d === cur ? ' selected' : '') + '>' + esc(d) + '</option>'; }).join('') + '</select>';
  }
  var FIELDS = ['ip', 'pc', 'kind', 'status', 'login', 'label', 'purpose', 'model', 'place', 'resp', 'dept', 'activation', 'note'];
  /* v15: в карточке — только нужные поля; пустые необязательные свёрнуты в «Ещё поля» (в форме остаются — сохранение не меняется) */
  function formFields(r) {
    var v = function (k) { return esc(r[k] || ''); }, users = r.ip && subOfIp(r.ip) ? !!subOfIp(r.ip).users : isUsers();
    var F = {
      ip: '<label>IP<input name="ip" value="' + v('ip') + '"></label>', pc: '<label>Имя ПК<input name="pc" value="' + esc(r.pc || '') + '"></label>',
      kind: '<label>Тип<select name="kind">' + opt(kindsFor(r), (!r.id && r.sugg_kind && kindsFor(r).indexOf(r.sugg_kind) >= 0 && r.sugg_kind) || r.kind) + '</select></label>',
      status: '<label>Статус<select name="status">' + opt(D.statuses.filter(function (s) { return (s !== 'свободен' && s !== 'списан') || s === r.status; }), r.status || (r.id ? '' : 'в работе')) + '</select></label>',
      login: '<label>Логин сотрудника<input name="login" value="' + esc(r.login || (!r.id && r.sugg_login) || '') + '"' + (!r.id && r.sugg_login && !r.login ? ' title="подставлен по описанию ПК в AD"' : '') + '></label>', label: '<label>Название<input name="label" value="' + v('label') + '"></label>',
      purpose: '<label>Назначение<input name="purpose" value="' + v('purpose') + '"></label>', model: '<label>Модель<input name="model" value="' + v('model') + '"></label>',
      place: '<label>Место<input name="place" value="' + v('place') + '"></label>', resp: '<label>Ответственный<input name="resp" value="' + v('resp') + '"></label>',
      dept: '<label' + (r.login ? '>Подразделение — если нет в AD' : ' title="для устройства без сотрудника выбранное здесь главнее, чем OU в AD">Подразделение') + deptSel(r.mdept || '') + '</label>',
      activation: '<label>Активация<input name="activation" value="' + v('activation') + '" placeholder="KMS · ключ — ссылкой на запись в МП"></label>',
      note: '<label class="w2">Примечание<textarea name="note">' + v('note') + '</textarea></label>'
    };
    /* v18: «Имя ПК» — только для компьютеров (как в AD); у ИБП, принтера, сети на его месте «Модель» */
    var comp = !r.kind || ['ПК', 'Ноутбук', 'Сервер', 'ВМ'].indexOf(r.kind) >= 0;
    var core = users ? ['ip', 'pc', 'login', 'kind', 'status'] : ['ip', 'label', 'kind', 'status', comp ? 'pc' : 'model', 'place'];
    var has = { pc: r.pc, label: r.label, purpose: r.purpose, model: r.model, place: r.place, resp: r.resp, activation: r.activation, login: r.login || r.sugg_login,
      dept: (r.mdept && !(r.user && r.user_on != null)) || (!r.login && !users) };   /* подразделение вручную — только если сотрудника нет в AD */
    var opt2 = ['pc', 'login', 'label', 'purpose', 'model', 'place', 'resp', 'dept', 'activation'].filter(function (k) { return core.indexOf(k) < 0; });
    var shown = opt2.filter(function (k) { return has[k]; }), hid = opt2.filter(function (k) { return !has[k]; });
    var names = { pc: 'Имя ПК', login: 'Логин', label: 'Название', purpose: 'Назначение', model: 'Модель', place: 'Место', resp: 'Ответственный', dept: 'Подразделение', activation: 'Активация' };
    return core.concat(shown).map(function (k) { return F[k]; }).join('') + F.note
      + (hid.length ? '<details class="rc-more w2"><summary>Ещё поля: ' + hid.map(function (k) { return names[k]; }).join(', ') + '</summary><div class="rc-f">' + hid.map(function (k) { return F[k]; }).join('') + '</div></details>' : '');
  }
  /* v15.1: другие устройства на этом же IP — со ссылками */
  function sameIpHtml(r) {
    if (!r.ip || r.status === 'списан') return '';
    var o = D.rows.filter(function (x) { return x !== r && x.ip === r.ip && x.src !== 'free' && x.status !== 'списан'; });
    if (!o.length) return '';
    return '<div class="rc-ob"><div class="rc-cap">Ещё на этом адресе · ' + o.length + '</div><div class="rc-oth">' + o.map(function (x) {
      return '<button type="button" class="lnk2" data-goto="' + esc(key(x)) + '" title="открыть"><span class="ipm">' + esc(x.pc || x.label || '—') + '</span>' + esc(x.name || x.hint || x.login || '') + '<span class="mu">' + esc([x.id ? 'в реестре' : 'только в AD', x.alive ? 'в сети' : 'не в сети'].filter(Boolean).join(' · ')) + '</span></button>';
    }).join('') + '</div></div>';
  }
  function othersHtml(r) {
    var o = others(r); if (!o.length) return '';
    return '<div class="rc-ob"><div class="rc-cap">Ещё у сотрудника · ' + o.length + '</div><div class="rc-oth">' + o.map(function (x) {
      return '<button type="button" class="lnk2" data-goto="' + esc(key(x)) + '" title="открыть эту запись"><span class="ipm">' + esc(x.ip || '—') + '</span>' + esc(x.pc || x.label || x.kind || '') + '<span class="mu">' + esc([x.kind, x.alive ? 'в сети' : 'не в сети'].filter(Boolean).join(' · ')) + '</span></button>';
    }).join('') + '</div></div>';
  }
  document.addEventListener('click', function (e) { var g = e.target.closest('[data-goto]'); if (g) { e.stopPropagation(); gotoRow(g.getAttribute('data-goto')); } }, true);
  function bindCard() {
    var c = document.querySelector('.rc'); if (!c) return;
    var r = NEW && SEL === key(NEW) ? NEW : D.rows.filter(function (x) { return key(x) === SEL; })[0]; if (!r) return;
    c.querySelectorAll('[data-save]').forEach(function (b) { b.onclick = function () { save(r, c, b.getAttribute('data-save') === '2'); }; });
    var sg = c.querySelector('[data-sugg]');
    if (sg) sg.onclick = function () { var f = c.querySelector('[name=pc]'); if (f) { f.value = sg.getAttribute('data-sugg'); f.dispatchEvent(new Event('input', { bubbles: true })); f.focus(); }
      var m = c.querySelector('[data-msg]'); if (m) { m.className = 'rc-msg ok'; m.textContent = 'имя ПК подставлено — нажмите «Сохранить»'; } };
    var wo = c.querySelector('[data-wo]'), er = c.querySelector('[data-erase]'), cmsg = c.querySelector('[data-msg]');
    if (wo) wo.onclick = function () { if (!window.confirm('Освободить адрес ' + (r.ip || '') + '?\n\n' + (r.name || r.pc || r.label || 'Запись') + ' уйдёт в «Архив» со всей историей' + (r.ip ? ', адрес ' + r.ip + ' станет свободным' : '') + '. Вернуть можно из «Архива».')) return;
      api(API + '?a=bulk', { ids: [r.id], set: { status: 'списан' } }).then(function () { SEL = null; return load(true); }).catch(function (e) { cmsg.className = 'rc-msg err'; cmsg.textContent = e.message; }); };
    var bk2 = c.querySelector('[data-back]');
    if (bk2) bk2.onclick = function () { api(API + '?a=bulk', { ids: [r.id], set: { status: 'в работе' } }).then(function () { FR = 'all'; segFr(); return load(true); }).then(function () { var m = document.querySelector('.rc [data-msg]'); if (m) { m.className = 'rc-msg ok'; m.textContent = 'возвращена — укажите IP' + (r.ip_was ? ' (был ' + r.ip_was + ')' : '') + ' и сохраните'; } }).catch(function (e) { cmsg.className = 'rc-msg err'; cmsg.textContent = e.message; }); };
    if (er) er.onclick = function () { if (!window.confirm('Стереть запись ' + (r.pc || r.label || r.ip) + ' совсем? Вернуть её будет нельзя, в журнале останется строка «стёрта».')) return;
      api(API + '?a=erase', { id: r.id, ver: r.ver }).then(function () { SEL = null; return load(true); }).catch(function (e) { cmsg.className = 'rc-msg err'; cmsg.textContent = e.message; }); };
    c.querySelector('[data-close]').onclick = function () { SEL = null; if (NEW) { D.rows.splice(D.rows.indexOf(NEW), 1); NEW = null; } render(); };
    var h = c.querySelector('[data-hist]');
    if (h) h.addEventListener('toggle', function () {
      if (!h.open || h.dataset.done) return; h.dataset.done = 1;
      api(API + '?a=item&id=' + h.getAttribute('data-hist')).then(function (d) {
        h.lastChild.innerHTML = d.history.length ? d.history.map(function (x) { return '<div>' + dt(x.at, true) + ' · ' + esc(x.by) + ' · ' + esc(x.field) + ': ' + esc(x.old == null ? '∅' : x.old) + ' → ' + esc(x.new == null ? '∅' : x.new) + '</div>'; }).join('') : 'правок нет';
      }).catch(function (e) { h.lastChild.textContent = e.message; });
    });
  }
  function save(r, c, confirm) {
    var f = c.querySelector('form'), msg = c.querySelector('[data-msg]'), body = { id: r.id || 0, ver: r.ver, confirm: confirm };
    FIELDS.forEach(function (k) { body[k] = f.elements[k].value; });
    msg.className = 'rc-msg'; msg.textContent = 'сохраняю…';
    c.querySelectorAll('[data-save]').forEach(function (b) { b.disabled = true; });
    api(API + '?a=save', body).then(function (d) {
      SEL = 'i' + d.id; NEW = null;
      return load(true).then(function () { var m = document.querySelector('.rc [data-msg]'); if (m) { m.className = 'rc-msg ok'; m.textContent = d.same ? 'изменений нет' : 'сохранено'; } });
    }).catch(function (e) { msg.className = 'rc-msg err'; msg.textContent = e.message; c.querySelectorAll('[data-save]').forEach(function (b) { b.disabled = false; }); });
  }

  function setTab(t) { TAB = t; lss('tab', t); SEL = null; CHK = {}; LIMIT = 400; if (location.hash !== '#' + t) history.replaceState(null, '', '#' + t); render(); }
  document.getElementById('side').addEventListener('click', function (e) { var a = e.target.closest('.nav-item[data-tab]'); if (!a) return; e.preventDefault(); setTab(a.getAttribute('data-tab')); });
  function segFr() { document.querySelectorAll('#segFree .pill').forEach(function (x) { x.classList.toggle('active', x.getAttribute('data-fr') === FR); }); }
  $('segFree').insertAdjacentHTML('beforeend', '<button type="button" class="pill" data-fr="arch" title="Списанные устройства — история, адрес свободен">Архив</button>');
  $('segFree').onclick = function (e) { var b = e.target.closest('[data-fr]'); if (!b) return; FR = b.getAttribute('data-fr');
    this.querySelectorAll('.pill').forEach(function (x) { x.classList.toggle('active', x === b); }); render(); };
  $('dept').onchange = function () { DEPT = this.value; lss('dept', DEPT); render(); };
  $('segView').onclick = function (e) { var b = e.target.closest('[data-v]'); if (!b) return; VIEW = b.getAttribute('data-v'); lss('view', VIEW); SEL = null; render(); };
  $('oldbtn').onclick = function () { OLD = !OLD; this.classList.toggle('on', OLD); render(); };
  $('xlsbtn').onclick = function () { if (D) exportXlsx(); };
  /* v9: колонки и галочки */
  var colBtn = document.createElement('button'); colBtn.type = 'button'; colBtn.className = 'rbtn'; colBtn.id = 'colbtn'; colBtn.textContent = 'Колонки'; colBtn.title = 'Показать или скрыть колонки';
  var colWrap = document.createElement('span'); colWrap.className = 'colwrap'; colWrap.appendChild(colBtn); $('xlsbtn').parentNode.insertBefore(colWrap, $('xlsbtn'));
  colBtn.onclick = function (e) { e.stopPropagation(); var p = $('colpop'); if (p) { p.remove(); return; } colWrap.insertAdjacentHTML('beforeend', colPop()); };
  document.addEventListener('click', function (e) { var p = $('colpop'); if (p && !e.target.closest('.colwrap')) p.remove(); });
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.matches && t.matches('[data-col]')) { var l = curCols(), k = t.getAttribute('data-col'); if (t.checked) { var at = l.indexOf('ad') >= 0 ? l.indexOf('ad') : (l.indexOf('chk') >= 0 ? l.indexOf('chk') : l.length); l.splice(at, 0, k); } else l = l.filter(function (x) { return x !== k; });
      lss(colsKey(), l.join(',')); lss(colsKey() + '-o', '1'); render(); colPopRedraw(); return; }
    if (t.id === 'chkall') { VISK.forEach(function (k) { if (t.checked) CHK[k] = 1; else delete CHK[k]; }); render(); return; }
    if (t.matches && t.matches('[data-chk]')) { var k2 = t.getAttribute('data-chk'); if (t.checked) CHK[k2] = 1; else delete CHK[k2]; var row = t.closest('tr'); if (row) row.classList.toggle('chk', t.checked);
      var ca = $('chkall'); if (ca) { ca.checked = VISK.length > 0 && VISK.every(function (x) { return CHK[x]; }); ca.indeterminate = !ca.checked && VISK.some(function (x) { return CHK[x]; }); } bulkBar(); return; }
    if (t.id === 'bkst' && t.value) { bulkDo('status'); }
    if (t.id === 'bkdp' && t.value) { bulkDo('dept'); }
  });
  function colPopRedraw() { var p = $('colpop'); if (p) p.outerHTML = colPop(); }
  document.addEventListener('click', function (e) { var b = e.target.closest('[data-colmv]'); if (!b) return; e.stopPropagation();
    var q = b.getAttribute('data-colmv').split('|'), l = curCols(), a = l.indexOf(q[0]), c = a + (+q[1]);
    if (a < 1 || c < 1 || c >= l.length) return; var t = l[a]; l[a] = l[c]; l[c] = t; lss(colsKey(), l.join(',')); lss(colsKey() + '-o', '1'); render(); colPopRedraw();
    var f = document.querySelector('[data-colmv="' + q[0] + '|' + q[1] + '"]'); if (f && !f.disabled) f.focus(); });
  document.addEventListener('click', function (e) { if (e.target.closest('[data-coldef]')) { lss(colsKey(), ''); var p = $('colpop'); if (p) p.remove(); render(); } });
  var qt; $('q').oninput = function () { var v = this.value; clearTimeout(qt); qt = setTimeout(function () { Q = v.trim().toLowerCase(); render(); }, 150); };
  if ($('reloadbtn')) $('reloadbtn').onclick = function () { load(true); };
  function newRow(ip) {
    if (!D) return; if (!isNetTab(TAB)) TAB = USERS;
    if (NEW) D.rows.splice(D.rows.indexOf(NEW), 1);
    NEW = { id: null, ver: null, src: 'new', tab: TAB, ip: ip || subnet(), pc: '', kind: '', status: 'в работе', checks: {}, accepted: {}, info: [], alive: null };
    D.rows.unshift(NEW); SEL = key(NEW); FR = 'all'; render();
    var i = document.querySelector('.rc input[name=' + (ip ? 'pc' : 'ip') + ']'); if (i) i.focus();
  }
  function alertMsg(t) { var m = document.querySelector('[data-accmsg]') || document.querySelector('.rc [data-msg]'); if (m) { m.className = 'rc-msg err'; m.textContent = t; } }
  function acceptNow(fk) {
    var inp = document.querySelector('[data-accr]'), reason = inp ? inp.value.trim() : '';
    var code = fk.split('|')[0], k = fk.slice(code.length + 1), r = D.rows.filter(function (x) { return key(x) === k; })[0];
    if (!r) return;
    if (reason.length < 3) { alertMsg('Напишите причину — хотя бы пару слов'); return; }
    api(API + '?a=accept', { code: code, key: r.key || k, ip: r.ip || '', pc: r.pc || '', id: r.id || 0, reason: reason })
      .then(function () { ACC_FORM = null; return load(true); }).catch(function (er) { alertMsg(er.message); });
  }
  $('addbtn').onclick = function () { newRow(''); };
  /* v10.2: «Обновить из AD» в шапке — тот же сбор, что по расписанию (AD + DNS + ping), сразу */
  var syncBtn = document.createElement('button'); syncBtn.type = 'button'; syncBtn.className = 'rbtn hsync'; syncBtn.title = 'Забрать свежие данные из AD, DNS и сети сейчас (по расписанию — раз в 15 минут)';
  syncBtn.innerHTML = '<svg class="i"><use href="#i-refresh"/></svg><span>Обновить из AD</span>';
  $('addbtn').parentNode.insertBefore(syncBtn, $('addbtn'));
  syncBtn.onclick = function () {
    var sp = syncBtn.querySelector('span'), done = function (txt, ms) { sp.textContent = txt; setTimeout(function () { sp.textContent = 'Обновить из AD'; syncBtn.disabled = false; syncBtn.classList.remove('busy'); }, ms); };
    syncBtn.disabled = true; syncBtn.classList.add('busy'); sp.textContent = 'Обновляю…';
    api(API + '?a=sync_now', {}).then(function (d) { return load(true).then(function () { done('Обновлено за ' + d.sec + ' с', 2500); }); })
      .catch(function (e) { done(/идёт/.test(e.message) ? 'Уже обновляется — подождите' : 'Ошибка: ' + e.message, 4000); });
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-xn]')) { e.preventDefault(); xOk(e.target.getAttribute('data-xn')); } });
  document.addEventListener('keydown', function (e) { if (e.key === 'Enter' && e.target.matches && e.target.matches('[data-accr]')) { var b = document.querySelector('[data-accok]'); if (b) acceptNow(b.getAttribute('data-accok')); } });
  document.querySelector('.content').addEventListener('click', function (e) {
    if (TAB === 'cfg' && cfgEvents(e)) return;
    if (e.target.closest('[data-more]')) { LIMIT = 1e9; render(); return; }
    var ck = e.target.closest('[data-ckl]'); if (ck) { CKL = ck.getAttribute('data-ckl'); SEL = null; ACC_FORM = null; render(); return; }
    var ab = e.target.closest('[data-acc]'); if (ab) { ACC_FORM = ACC_FORM === ab.getAttribute('data-acc') ? null : ab.getAttribute('data-acc'); render(); return; }
    if (e.target.closest('[data-accno]')) { ACC_FORM = null; render(); return; }
    var ok = e.target.closest('[data-accok]'); if (ok) { acceptNow(ok.getAttribute('data-accok')); return; }
    var un = e.target.closest('[data-unacc]'); if (un) { un.disabled = true; api(API + '?a=unaccept', { id: +un.getAttribute('data-unacc') }).then(function () { return load(true); }).catch(function (er) { alertMsg(er.message); un.disabled = false; }); return; }
    var fr = e.target.closest('[data-free]'); if (fr) { newRow(fr.getAttribute('data-free')); return; }
    var mc = e.target.closest('.mc[data-ip]'); if (mc) { MSEL = mc.getAttribute('data-ip'); SEL = null; render(); return; }
    var mo = e.target.closest('[data-open]'); if (mo) { SEL = mo.getAttribute('data-open'); render(); var cc = $('mapcard'); if (cc && cc.scrollIntoView) cc.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    if (e.target.closest('[data-mback]')) { MSEL = ''; SEL = null; render(); return; }
    if (e.target.closest('[data-stale]')) { STALE = true; VIEW = 'table'; lss('view', VIEW); render(); return; }
    if (e.target.closest('[data-stalex]')) { STALE = false; render(); return; }
    var gk = e.target.closest('[data-gock]'); if (gk) { if (gk.getAttribute('data-gock') === 'acc') CKL = 'acc'; setTab('check'); return; }
    var mh = e.target.closest('[data-mh]'); if (mh) { var k = mh.getAttribute('data-mh'); MHIDE[k] = !MHIDE[k]; render(); return; }
    if (e.target.closest('.accf')) return;
    var h = e.target.closest('.ck-h'); if (h) { var ck = h.parentNode.getAttribute('data-ck'); OPENCK[ck] = !OPENCK[ck]; render(); return; }
    var bk = e.target.closest('[data-bk]'); if (bk) { bulkDo(bk.getAttribute('data-bk')); return; }
    if (e.target.closest('#bulkbar')) return;
    if (e.target.closest('tr.card')) return;
    if (e.target.closest('td.cb,th.cb')) return;
    var tr = e.target.closest('tr.r'); if (!tr) return;
    var k = tr.getAttribute('data-k'); SEL = SEL === k ? null : k; render();
  });
  var h0 = (location.hash || '').slice(1);
  TAB = h0 || ls('tab', '');
  DEPT = ls('dept', ''); VIEW = ls('view', 'table') === 'map' ? 'map' : 'table'; CFGS = ls('cfgs', 'rng');
  load(false);
  setInterval(function () { if (!SEL && !document.hidden) load(true); }, 5 * 60 * 1000);
})();
