/* Демо-стенд: разметка шаблонов сайта ЭДО (base, list, table, detail, new, archive, notifications, audit_all,
   users, delivery, resolutions, delete) с выдуманными данными. Состояние — в sessionStorage этой вкладки. */
(function () {
'use strict';
var KEY = 'edo_demo_v1';
var TODAY = new Date(); TODAY.setHours(0, 0, 0, 0);
function addD(n) { var d = new Date(TODAY); d.setDate(d.getDate() + n); return d; }
function iso(d) { return d ? new Date(d).toISOString().slice(0, 10) : ''; }
function dmy(d) { if (!d) return ''; d = new Date(d); return ('0' + d.getDate()).slice(-2) + '.' + ('0' + (d.getMonth() + 1)).slice(-2) + '.' + d.getFullYear(); }
function dmyhm(d) { d = new Date(d); return dmy(d) + ' ' + ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2); }
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
var seed = 20261212; function R() { seed = seed * 16807 % 2147483647; return seed / 2147483647; }
function ri(a, b) { return a + Math.floor(R() * (b - a + 1)); } function pick(a) { return a[Math.floor(R() * a.length)]; }

var ROLES = [['secretary', 'Секретарь'], ['director', 'Руководитель'], ['executor', 'Исполнитель'], ['admin', 'Администратор']];
var ME = 1;

function initState() {
  var U = [
    [1, 'Демо-пользователь', 'demo.admin', 'Отдел ИТ', 'Администратор системы', 'admin'],
    [2, 'Смирнова Алия', 'a.smirnova', 'Канцелярия', 'Секретарь', 'secretary'],
    [3, 'Волков Дмитрий', 'd.volkov', 'Руководство', 'Директор направления', 'director'],
    [4, 'Ахметова Айгерим', 'a.akhmetova', 'Финансовый отдел', 'Главный бухгалтер', 'executor'],
    [5, 'Ким Ольга', 'o.kim', 'Отдел кадров', 'Специалист по кадрам', 'executor'],
    [6, 'Орлов Тимур', 't.orlov', 'Отдел снабжения', 'Менеджер по закупкам', 'executor'],
    [7, 'Петрова Сауле', 's.petrova', 'Юридический отдел', 'Юрист', 'executor'],
    [8, 'Нурланов Олег', 'o.nurlanov', 'Отдел ИТ', 'Системный администратор', 'executor'],
    [9, 'Белова Карина', 'k.belova', 'Отдел охраны труда', 'Инженер по ОТ', 'executor'],
    [10, 'Есенов Руслан', 'r.esenov', 'Склад №1', 'Начальник склада', 'executor'],
    [11, 'Тимуров Арман', 'a.timurov', 'Цех №2', 'Мастер участка', 'executor'],
    [12, 'Сергеева Мария', 'm.sergeeva', 'Финансовый отдел', 'Экономист', 'executor'],
    [13, 'Lindqvist Erik', 'e.lindqvist', 'Отдел продаж', 'Менеджер по работе с партнёрами', 'executor'],
    [14, 'admin', 'admin', '', '', 'admin']
  ].map(function (u) { return { id: u[0], name: u[1], login: u[2], dept: u[3], title: u[4], role: u[5], active: true, blocked: false, domain: u[0] !== 14 }; });
  U[12].active = false;
  var DLV = ['Электронная почта', 'Курьер', 'Почта', 'Нарочно', 'Портал ЭДО', 'Факс'].map(function (n, i) { return { id: i + 1, name: n, active: i !== 5 }; });
  var SND = ['ТОО «Вектор»', 'АО «Демо-Логистик»', 'ТОО «Альфа-Снаб»', 'ИП Сергеев А.В.', 'ТОО «ТехноПарк»', 'Акимат района (демо)',
    'ТОО «Омега Сервис»', 'АО «Энергосбыт-Демо»', 'ТОО «Северный терминал»', 'Налоговое управление (демо)', 'ЧСИ Иванов П.П. (демо)', 'ТОО «Гамма Консалт»'];
  var SUB = ['запрос коммерческого предложения', 'претензия по срокам поставки', 'акт сверки взаиморасчётов за ноябрь',
    'уведомление о плановом отключении электроэнергии', 'письмо о продлении договора', 'запрос документов для тендера',
    'счёт-фактура на оплату услуг связи', 'информационное письмо о смене реквизитов', 'приглашение на семинар по охране труда',
    'ответ на претензию', 'предложение о сотрудничестве', 'запрос на предоставление отчётности', 'исполнительный документ (демо)',
    'уведомление о проверке', 'гарантийное письмо'];
  var RES = ['Подготовить ответ', 'Рассмотреть и доложить', 'Для исполнения', 'Ознакомить подразделения', 'Согласовать с юристом', 'Принять к сведению'];
  var D = [], A = [], N = [], n = 1548, on = 31, id = 0;
  for (var i = 0; i < 34; i++) {
    var out = R() < 0.25, dd = -ri(0, 40), st, ex = null, due = null, res = '', arch = null;
    var k = R();
    if (out) st = k < 0.3 ? 'review' : k < 0.45 ? 'approved' : k < 0.55 ? 'rework' : 'done';
    else st = k < 0.25 ? 'review' : k < 0.65 ? 'progress' : 'done';
    if (!out && st !== 'review') { ex = pick([4, 5, 6, 7, 8, 9, 10, 11, 12]); res = pick(RES); due = R() < 0.15 ? null : addD(dd + ri(5, 20)); }
    if (out && st !== 'review') res = st === 'rework' ? 'Уточнить сумму и сроки' : R() < 0.5 ? 'Согласовано' : '';
    if (st === 'done') arch = addD(Math.min(0, dd + ri(1, 10)));
    id++;
    var reg = addD(dd);
    var doc = { id: id, dir: out ? 'out' : 'in', num: out ? 'ИСХ-2026-' + ('00' + (on++)).slice(-3) : String(n++), reg: iso(reg),
      ext: out ? '' : (R() < 0.15 ? 'нет номера' : ('0' + ri(1, 9)).slice(-2) + '-' + ri(10, 40) + '/' + ri(10, 99) + ' от ' + dmy(addD(dd - ri(1, 3)))),
      sender: pick(SND), subject: pick(SUB), delivery: pick([1, 1, 2, 3, 4, 5]), status: st, executor: ex, due: iso(due), resolution: res,
      archived: arch ? iso(arch) : null, files: [], answer: [] };
    doc.files = ['Скан_' + doc.num + '.pdf']; if (st === 'done' && !out && R() < 0.5) doc.answer = ['Ответ_' + doc.num + '.docx'];
    D.push(doc);
    var t0 = new Date(reg); t0.setHours(9, ri(0, 59));
    A.push({ ts: +t0, doc: id, label: doc.num, user: 2, action: 'зарегистрировал документ' });
    if (!out && st !== 'review') { var t1 = new Date(t0); t1.setHours(11, ri(0, 59)); A.push({ ts: +t1, doc: id, label: doc.num, user: 3, action: 'наложил резолюцию «' + res + '», исполнитель ' + U[ex - 1].name + ', ' + (due ? 'срок ' + dmy(due) : 'без срока') }); }
    if (out && st !== 'review') { var t2 = new Date(t0); t2.setHours(12, ri(0, 59)); A.push({ ts: +t2, doc: id, label: doc.num, user: 3, action: st === 'rework' ? 'вернул на доработку: «' + res + '»' : 'согласовал' }); }
    if (st === 'done') { var t3 = new Date(arch); t3.setHours(16, ri(0, 59)); A.push({ ts: +t3, doc: id, label: doc.num, user: out ? 2 : ex, action: out ? 'отметил отправку адресату; документ переведён в архив' : 'отметил исполнение; документ переведён в архив' }); }
    if (st === 'review') N.push({ ts: +t0, doc: id, text: out ? 'Исходящий документ ' + doc.num + ' на согласование' : 'Новый документ ' + doc.num + ' на рассмотрение', read: R() < 0.4 });
    if (st === 'done') N.push({ ts: +new Date(arch), doc: id, text: 'Документ ' + doc.num + (out ? ' отправлен адресату' : ' исполнен'), read: true });
  }
  A.push({ ts: +addD(-1) + 5400000, doc: null, label: 'Система', user: 0, action: 'резервная копия создана и проверена' });
  A.push({ ts: +addD(-3) + 9000000, doc: null, label: '1499', user: 1, action: 'УДАЛИЛ документ 1499 («дубликат регистрации», отправитель ТОО «Вектор»). Причина: зарегистрирован дважды' });
  var P = [['in', 'Подготовить ответ', false], ['in', 'Рассмотреть и доложить', false], ['in', 'Для исполнения', false],
    ['in', 'Ознакомить подразделения', true], ['in', 'Принять к сведению', true], ['out', 'Согласовано', false], ['out', 'Уточнить сумму и сроки', false]]
    .map(function (p, i) { return { id: i + 1, kind: p[0], text: p[1], no_due: p[2], active: true }; });
  return { U: U, DLV: DLV, D: D, A: A, N: N, P: P, msg: null };
}
var S; try { S = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
if (!S || !S.D) S = initState();
function save() { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
function user(id) { if (!id) return null; for (var i = 0; i < S.U.length; i++) if (S.U[i].id === +id) return S.U[i]; return null; }
function uname(id) { var u = user(id); return u ? u.name : (id === 0 ? 'Система' : ''); }
function dlv(id) { for (var i = 0; i < S.DLV.length; i++) if (S.DLV[i].id === +id) return S.DLV[i].name; return ''; }
function doc(id) { for (var i = 0; i < S.D.length; i++) if (S.D[i].id === +id) return S.D[i]; return null; }
function overdue(d) { return d.status === 'progress' && d.due && new Date(d.due) < TODAY; }
var OUTL = { review: 'На согласовании', approved: 'Согласован, ждёт отправки', rework: 'На доработке', done: 'Отправлено' };
var STL = { review: 'На рассмотрении', progress: 'На исполнении', done: 'Исполнено', approved: 'Согласован', rework: 'На доработке' };
function dstat(d) { return d.dir === 'out' ? (OUTL[d.status] || STL[d.status]) : overdue(d) ? 'Просрочено' : STL[d.status]; }
function css(d) { return overdue(d) ? 'overdue' : d.status; }
function route(d) {
  var steps, idx;
  if (d.dir === 'out') { steps = ['Регистрация', 'Согласование', 'Отправка', 'Архив']; idx = d.archived ? 3 : ({ rework: 0, approved: 2 }[d.status] !== undefined ? { rework: 0, approved: 2 }[d.status] : 1); }
  else { steps = ['Регистрация', 'Руководитель', 'Исполнитель', 'Контроль', 'Архив']; idx = d.archived ? 4 : ({ review: 1, progress: 2 }[d.status] || 3); }
  return steps.map(function (s, i) { return '<span class="' + (i === idx ? 'cur' : i < idx ? 'pass' : '') + '">' + s + '</span>'; }).join('');
}
function sortDocs(a) { return a.sort(function (x, y) { return y.reg < x.reg ? -1 : y.reg > x.reg ? 1 : y.id - x.id; }); }
function search(a, q) {
  q.split(/\s+/).filter(Boolean).forEach(function (w) {
    w = w.toLowerCase();
    a = a.filter(function (d) { return [d.num, d.sender, d.subject, d.ext, d.resolution, dlv(d.delivery), uname(d.executor)].join(' ').toLowerCase().indexOf(w) >= 0; });
  });
  return a;
}
function audit(d, action) { S.A.push({ ts: Date.now(), doc: d ? d.id : null, label: d ? d.num : 'Система', user: ME, action: action }); }
function notify(d, text) { S.N.push({ ts: Date.now(), doc: d.id, text: text, read: false }); }

/* ---------- маршрутизация: hash, как адреса сайта ---------- */
var H = location.hash.replace(/^#/, '') || 'list', path = H.split('?')[0], P = {};
(H.split('?')[1] || '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); P[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' ')); });
var parts = path.split('/'), V = parts[0], ID = parts[1];
window.addEventListener('hashchange', function () { location.reload(); });

function table(docs, compact) {
  if (!docs.length) return '<div class="empty">Документов нет или ничего не найдено. Измените запрос.</div>';
  return '<div class="tw"><table>\n<tr><th>Номер</th><th>Дата</th><th>Номер исх.</th><th>Отправитель / адресат</th><th>Тема</th><th>Вид доставки</th><th>Исполнитель</th>' +
    (compact ? '' : '<th>Срок</th><th>Статус</th>') + '</tr>\n' + docs.map(function (d) {
      return '<tr class="row" data-href="#detail/' + d.id + '"><td><a href="#detail/' + d.id + '">' + esc(d.num) + '</a></td><td>' + dmy(d.reg) + '</td>\n<td>' +
        (d.dir === 'in' ? esc(d.ext || 'нет номера') : '—') + '</td>\n<td>' + esc(d.sender) + '</td><td>' + esc(d.subject) + '</td><td>' + esc(dlv(d.delivery) || '—') + '</td><td>' + esc(uname(d.executor) || '—') + '</td>\n' +
        (compact ? '' : '<td>' + (d.due ? dmy(d.due) : '—') + '</td><td><span class="st ' + css(d) + '">' + dstat(d) + '</span></td>') + '</tr>';
    }).join('') + '\n</table></div>';
}
function pager(n) { return n > 100 ? '<div class="pager"><span>Страница 1 из ' + Math.ceil(n / 100) + ' · записей: ' + n + '</span></div>' : ''; }
function settabs(u) {
  return '<div class="settabs">\n' + [['users', 'Пользователи'], ['delivery', 'Виды доставки'], ['ad', 'Active Directory'], ['backup', 'Резервные копии'], ['disk', 'Обслуживание диска'], ['resolutions', 'Резолюции']]
    .map(function (t) { return '<a href="#' + t[0] + '" class="' + (u === t[0] ? 'on' : '') + '">' + t[1] + '</a>'; }).join('\n') + '\n</div>';
}
function picker(pid, label, field) {
  return '<div><label for="' + pid + '">' + label + '</label>\n<div class="cb" data-url="employees"><input type="text" id="' + pid + '" autocomplete="off" placeholder="Начните вводить фамилию, имя или логин" aria-autocomplete="list">\n<input type="hidden" name="' + (field || 'executor') + '"><div class="cbl" hidden></div></div></div>';
}
function picks(kind, target, due) {
  var L = S.P.filter(function (p) { return p.kind === kind && p.active; });
  if (!L.length) return '';
  return '<div class="qpicks" data-target="' + target + '"' + (due ? ' data-due="' + due + '"' : '') + '><span class="note" style="margin:0">Быстрый выбор:</span>\n' +
    L.map(function (p) { return '<button type="button" class="qpick" data-text="' + esc(p.text) + '"' + (p.no_due ? ' data-nodue="1" title="Срок не нужен"' : '') + '>' + esc(p.text) + '</button>'; }).join('\n') +
    (due ? '\n<span class="qnodue" hidden>срок не нужен — поле «Срок» можно оставить пустым</span>' : '') + '</div>';
}
function getForm(ph, extra, cols) {
  return '<form method="get" class="filters" style="grid-template-columns:' + (cols || '1fr auto') + '"><input name="q" value="' + esc(P.q || '') + '" placeholder="' + ph + '">' + (extra || '') + '<button class="btn">Найти</button></form>';
}

/* ---------- страницы ---------- */
function vList() {
  var base = S.D.filter(function (d) { return !d.archived; });
  var F = { in: function (d) { return d.dir === 'in'; }, out: function (d) { return d.dir === 'out'; }, review: function (d) { return d.status === 'review'; },
    progress: function (d) { return d.status === 'progress'; }, overdue: overdue };
  var labels = [['', 'Все'], ['in', 'Входящие'], ['out', 'Исходящие'], ['review', 'Ждут руководителя'], ['progress', 'На исполнении'], ['overdue', 'Просрочено']];
  var flt = P.status || '';
  var qs = sortDocs(search(F[flt] ? base.filter(F[flt]) : base.slice(), P.q || ''));
  return '<div class="panel"><h2>Документы в работе</h2>\n<div style="margin-bottom:12px"><a href="#new" class="btn">Регистрация</a></div>\n<div class="chips">' +
    labels.map(function (l) { return '<a class="' + (flt === l[0] ? 'on' : '') + '" href="#list' + (l[0] ? '?status=' + l[0] : '') + '">' + l[1] + ' · ' + (l[0] ? base.filter(F[l[0]]).length : base.length) + '</a>'; }).join('') + '</div>\n' +
    getForm('Поиск по номеру, номеру исходящего, отправителю, теме, исполнителю, резолюции', flt ? '<input type="hidden" name="status" value="' + flt + '">' : '') + '\n' +
    pager(qs.length) + table(qs) + '</div>';
}
function vDetail() {
  var d = doc(ID); if (!d) return '<div class="panel"><div class="empty">Документ не найден. Возможно, он удалён.</div><a href="#list" class="btn sec">Назад к списку</a></div>';
  var out = d.dir === 'out', h = '<div class="panel"><a href="#list" class="btn sec">Назад к списку</a>\n<h2 style="margin-top:14px">' + esc(d.num) + ': ' + esc(d.subject) + '</h2>\n<div class="route">' + route(d) + '</div>\n' +
    '<dl class="kv"><dt>Статус</dt><dd><span class="st ' + css(d) + '">' + dstat(d) + '</span></dd>\n<dt>Дата регистрации</dt><dd>' + dmy(d.reg) + '</dd>\n' +
    (out ? '' : '<dt>Номер исходящего</dt><dd>' + esc(d.ext || 'нет номера') + '</dd>') + '\n<dt>Вид доставки</dt><dd>' + esc(dlv(d.delivery) || '—') + '</dd>\n<dt>' + (out ? 'Адресат' : 'Отправитель') + '</dt><dd>' + esc(d.sender) + '</dd>\n' +
    '<dt>Файл письма</dt><dd>' + (d.files.length ? d.files.map(function (f) { return '<a href="#" data-file="' + esc(f) + '">' + esc(f) + '</a>'; }).join(', ') : '—') + '</dd>' +
    (d.answer.length ? '<dt>Ответ исполнителя</dt><dd>' + d.answer.map(function (f) { return '<a href="#" data-file="' + esc(f) + '">' + esc(f) + '</a>'; }).join(', ') + '</dd>' : '') + '\n' +
    (out ? '<dt>Комментарий руководителя</dt><dd>' + esc(d.resolution || '—') + '</dd>\n'
      : '<dt>Исполнитель</dt><dd>' + esc(uname(d.executor) || 'не назначен') + '</dd>\n<dt>Срок</dt><dd>' + (d.due ? dmy(d.due) : d.executor ? 'без срока' : '—') + '</dd>\n<dt>Резолюция</dt><dd>' + esc(d.resolution || '—') + '</dd>') + '</dl>\n\n';
  if (d.status === 'review') {
    if (out) h += '<h3>Согласование руководителем</h3>\n<form method="post" data-act="out_approve">\n<label class="f">Комментарий (обязателен при возврате на доработку)<textarea name="comment" id="out_comment" rows="2"></textarea></label>\n' + picks('out', 'out_comment') +
      '\n<div class="row-btns">\n<button class="btn" data-ok="Согласовать" data-confirm="Согласовать документ ' + esc(d.num) + '?">Согласовать</button>\n<button class="btn sec" name="act" value="out_return" data-require="comment" data-ok="Вернуть на доработку" data-confirm="Вернуть документ ' + esc(d.num) + ' на доработку секретарю?">Вернуть на доработку</button></div></form>\n';
    else h += '<h3>Резолюция руководителя</h3>\n<form method="post" data-act="resolve"><div class="fgrid">' + picker('exq', 'Исполнитель') + '<div><label for="id_due_date">Срок исполнения:</label><input type="date" name="due_date" id="id_due_date"></div><div><label for="id_resolution">Резолюция:</label><textarea name="resolution" cols="40" rows="2" required id="id_resolution"></textarea></div></div>\n' +
      picks('in', 'id_resolution', 'id_due_date') + '\n<div><button class="btn">Сохранить резолюцию</button></div></form>';
  }
  if (out && d.status === 'approved') h += '\n<h3>Отправка адресату</h3><p class="note">Документ согласован. Отправьте его адресату и нажмите кнопку только после фактической отправки.</p>\n<form method="post" data-act="out_send">\n<div><button class="btn" data-ok="Отправить" data-confirm="Подтвердите, что документ ' + esc(d.num) + ' уже отправлен адресату.">Отправить</button></div></form>';
  if (out && d.status === 'rework') h += '\n<h3>Доработка</h3><p class="note">Учтите комментарий руководителя, при необходимости замените файл и отправьте документ повторно.</p>\n<form method="post" data-act="out_resubmit">\n<div><button class="btn" data-ok="Отправить" data-confirm="Отправить документ ' + esc(d.num) + ' на согласование повторно?">Отправить на согласование повторно</button></div></form>';
  if (!out && d.status === 'progress') h += '\n<h3>Исполнение</h3>\n<form method="post" data-act="complete" enctype="multipart/form-data"><div id="ansfiles-box"><label>Вложения (ответ исполнителя, необязательно)</label><div id="ansfiles"><div class="filerow"><input type="file" name="file"></div></div><div><button type="button" class="btn sec js-addfile" data-list="ansfiles" title="Добавить ещё один файл" aria-label="Добавить ещё один файл">+</button></div></div>\n<div><button class="btn" data-ok="Исполнено" data-confirm="Подтвердите исполнение документа ' + esc(d.num) + '.">Исполнено</button></div></form>';
  h += '\n\n<h3>Администрирование</h3>\n';
  if (!out && d.status === 'progress') h += '<form method="post" data-act="reassign" class="box"><b>Смена исполнителя</b>\n<span class="note" style="margin:0">Если исполнитель отсутствует или уволен, назначьте другого. Резолюция сохранится.</span>\n<div class="fgrid">' + picker('exq2', 'Новый исполнитель') +
    '<div><label for="id_due_date2">Срок исполнения:</label><input type="date" name="due_date" id="id_due_date2" value="' + (d.due || '') + '"></div><div><label for="id_reason">Причина замены:</label><select name="reason" id="id_reason"><option>Исполнитель отсутствует</option><option>Исполнитель уволен</option><option>Другая причина</option></select></div></div>\n' +
    '<div><button class="btn sec" data-ok="Заменить" data-confirm="Заменить исполнителя документа ' + esc(d.num) + ' (сейчас: ' + esc(uname(d.executor)) + ')?">Сменить исполнителя</button></div></form>\n';
  h += '<a href="#delete/' + d.id + '" class="btn sec danger">Удалить запись</a>\n\n<h3>Журнал действий</h3><ul class="log">' +
    S.A.filter(function (a) { return a.doc === d.id; }).sort(function (x, y) { return x.ts - y.ts; }).map(function (a) { return '\n<li><time>' + dmyhm(a.ts) + '</time>' + esc(uname(a.user)) + ' ' + esc(a.action) + '</li>'; }).join('') + '</ul></div>';
  return h;
}
function nextNum(dir) {
  var last = S.D.filter(function (d) { return d.dir === dir; }).sort(function (a, b) { return b.id - a.id; })[0];
  var s = last ? last.num : (dir === 'in' ? 'ВХ' : 'ИСХ') + '-2026-000', m = s.match(/(\d+)(?!.*\d)/);
  var cand = s.slice(0, m.index) + String(+m[1] + 1).padStart(m[1].length, '0') + s.slice(m.index + m[1].length);
  while (S.D.some(function (d) { return d.num === cand; })) { m = cand.match(/(\d+)(?!.*\d)/); cand = cand.slice(0, m.index) + String(+m[1] + 1).padStart(m[1].length, '0'); }
  return cand;
}
function vNew() {
  var dir = P.direction === 'out' ? 'out' : 'in';
  return '<div class="panel"><h2>Регистрация документа</h2>\n<form method="post" data-act="register" enctype="multipart/form-data"><div class="fgrid">' +
    '<div><label for="id_direction">Тип документа:</label><select name="direction" onchange="location.hash=\'#new?direction=\'+this.value" id="id_direction"><option value="in"' + (dir === 'in' ? ' selected' : '') + '>Входящий</option><option value="out"' + (dir === 'out' ? ' selected' : '') + '>Исходящий</option></select></div>' +
    '<div><label for="id_reg_number">Номер (можно изменить):</label><input type="text" name="reg_number" value="' + nextNum(dir) + '" maxlength="32" required id="id_reg_number"></div>' +
    (dir === 'in' ? '<div><label for="id_external_number">Номер исходящего (письма отправителя):</label><input type="text" name="external_number" placeholder="если нет, оставьте пустым" maxlength="100" id="id_external_number"></div>' : '') +
    '<div><label for="id_sender">' + (dir === 'out' ? 'Адресат' : 'Отправитель') + ':</label><input type="text" name="sender" maxlength="255" required id="id_sender"></div>' +
    '<div><label for="id_subject">Тема:</label><input type="text" name="subject" maxlength="500" required id="id_subject"></div>' +
    '<div><label for="id_delivery">Вид доставки:</label><select name="delivery" id="id_delivery"><option value="">— не указан —</option>' + S.DLV.filter(function (x) { return x.active; }).map(function (x) { return '<option value="' + x.id + '">' + esc(x.name) + '</option>'; }).join('') + '</select></div>' +
    (dir === 'in' ? picker('rcpt', 'Кому (обязательно)', 'recipient') + '<div><label for="rcpt_due">Срок исполнения (если направляете сотруднику)</label><input type="date" id="rcpt_due" name="due_date"></div>' : '') +
    '\n<div id="files"><label>Вложения</label>\n<div id="filelist"><div class="filerow"><input type="file" name="file"></div></div>\n<div><button type="button" class="btn sec js-addfile" data-list="filelist" title="Добавить ещё один файл" aria-label="Добавить ещё один файл">+</button></div></div></div>\n' +
    '<div><button class="btn" data-ok="Зарегистрировать"\n data-confirm="Зарегистрировать документ {num} и передать руководителю?"\n data-confirm-out="Зарегистрировать документ {num} и отправить на согласование руководителю?">Зарегистрировать</button></div></form></div>';
}
function vArchive() {
  var a = S.D.filter(function (d) { return d.archived; });
  if (P.date_from) a = a.filter(function (d) { return d.reg >= P.date_from; });
  if (P.date_to) a = a.filter(function (d) { return d.reg <= P.date_to; });
  if (P.direction) a = a.filter(function (d) { return d.dir === P.direction; });
  if (P.executor) a = a.filter(function (d) { return String(d.executor) === P.executor; });
  a = sortDocs(search(a, P.q || ''));
  var ex = S.U.filter(function (u) { return u.id !== 14; });
  return '<div class="panel"><h2>Электронный архив</h2>\n<form method="get" class="filters">\n<input name="q" value="' + esc(P.q || '') + '" placeholder="Поиск по номеру, номеру исходящего, отправителю, исполнителю, виду доставки, ключевым словам">\n' +
    '<input type="date" name="date_from" value="' + esc(P.date_from || '') + '" title="Дата с"><input type="date" name="date_to" value="' + esc(P.date_to || '') + '" title="Дата по">\n' +
    '<select name="direction"><option value="">Входящие и исходящие</option><option value="in"' + (P.direction === 'in' ? ' selected' : '') + '>Только входящие</option><option value="out"' + (P.direction === 'out' ? ' selected' : '') + '>Только исходящие</option></select>\n' +
    '<select name="executor"><option value="">Все исполнители</option>\n' + ex.map(function (u) { return '<option value="' + u.id + '"' + (P.executor === String(u.id) ? ' selected' : '') + '>' + esc(u.name) + '</option>'; }).join('') + '</select>\n<button class="btn">Найти</button></form>\n' +
    '<div class="row-btns" style="margin:0 0 8px"><a class="btn sec" href="#" data-demo="Выгрузка в Excel на демо-стенде отключена." title="Выгружаются все найденные записи, а не только эта страница">Выгрузить в Excel (' + a.length + ')</a></div>\n' + pager(a.length) + table(a, true) + '</div>';
}
function vNotif() {
  var L = S.N.slice().sort(function (a, b) { return b.ts - a.ts; });
  if (P.q) L = L.filter(function (n) { return n.text.toLowerCase().indexOf(P.q.toLowerCase()) >= 0; });
  var h = '<div class="panel"><h2>Уведомления</h2>\n' + getForm('Поиск по тексту уведомления (номер документа, действие)') + '\n' +
    (L.length ? '<ul class="log">' + L.map(function (n) { return '\n<li class="' + (n.read ? '' : 'unread') + '"><time>' + dmyhm(n.ts) + '</time>' + (n.doc ? '<a href="#detail/' + n.doc + '">' + esc(n.text) + '</a>' : esc(n.text)) + '</li>'; }).join('') + '</ul>' : '<div class="empty">Уведомлений нет или ничего не найдено.</div>') + '</div>';
  S.N.forEach(function (n) { n.read = true; }); save();
  return h;
}
function vJournal() {
  var L = S.A.slice().sort(function (a, b) { return b.ts - a.ts; });
  if (P.q) { var q = P.q.toLowerCase(); L = L.filter(function (a) { return [a.label, uname(a.user), a.action, dmyhm(a.ts)].join(' ').toLowerCase().indexOf(q) >= 0; }); }
  return '<div class="panel"><h2>Журнал действий</h2>\n' + getForm('Поиск по номеру документа, пользователю, действию, дате (дд.мм.гггг)') +
    '\n<p class="note">Сохраняются все действия за всё время работы, включая удалённые документы. Свежие записи вверху, ранние внизу, по 100 на странице.</p>\n' + pager(L.length) +
    (L.length ? '<div class="tw"><table><tr><th>Время</th><th>Документ</th><th>Пользователь</th><th>Действие</th></tr>\n' + L.map(function (a) {
      return '<tr><td style="white-space:nowrap">' + dmyhm(a.ts) + '</td>\n<td>' + (a.doc && doc(a.doc) ? '<a href="#detail/' + a.doc + '">' + esc(a.label) + '</a>' : a.label === 'Система' ? 'Система' : esc(a.label) + ' <span class="st done" style="background:var(--bg);color:var(--mute)">удалён</span>') +
        '</td>\n<td>' + esc(uname(a.user)) + '</td><td>' + esc(a.action) + '</td></tr>';
    }).join('') + '</table></div>' : '<div class="empty">Ничего не найдено. Измените запрос.</div>') + '</div>';
}
function vUsers() {
  var L = S.U.slice();
  if (P.q) { var q = P.q.toLowerCase(); L = L.filter(function (u) { return (u.name + ' ' + u.login + ' ' + u.dept).toLowerCase().indexOf(q) >= 0; }); }
  if (P.role) L = L.filter(function (u) { return u.role === P.role; });
  return settabs('users') + '\n\n<div class="panel"><h2>Пользователи и роли</h2>\n<p class="note" style="margin-top:0">Вход выполняется доменной учётной записью demo.local. Все доменные пользователи по умолчанию получают роль «Исполнитель», остальные роли назначает администратор. Синхронизация с доменом роль существующих пользователей не меняет.</p>\n' +
    '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:flex-start;margin-bottom:12px">\n<form method="get" class="filters" style="grid-template-columns:2fr 1fr auto;flex:1;min-width:300px;margin:0"><input name="q" value="' + esc(P.q || '') + '" placeholder="Поиск по ФИО, логину, подразделению"><select name="role"><option value="">Все роли</option>' +
    ROLES.map(function (r) { return '<option value="' + r[0] + '"' + (P.role === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select><button class="btn">Найти</button></form>\n' +
    '<form method="post" data-act="users_sync" class="inline"><button class="btn sec" data-ok="Обновить" data-confirm="Обновить список сотрудников из домена? Новые пользователи получат роль «Исполнитель».">Обновить из домена</button></form></div>\n' +
    '<div class="tw"><table><tr><th>Сотрудник</th><th>Логин</th><th>Подразделение, должность</th><th>Роль</th><th>Статус</th><th></th></tr>\n' + L.map(function (u) {
      return '<tr><td>' + esc(u.name) + '</td>\n<td>' + (u.domain ? 'demo&#92;' + esc(u.login) : esc(u.login) + ' <span class="note">локальная</span>') + '</td>\n<td>' + esc(u.dept) + (u.dept && u.title ? ', ' : '') + esc(u.title) + '</td>\n' +
        '<td><form method="post" data-act="user_role" data-uid="' + u.id + '" style="display:flex;gap:8px;max-width:none;align-items:center">\n<select name="role"' + (u.id === ME ? ' disabled title="Свою роль изменить нельзя"' : '') + '>' +
        ROLES.map(function (r) { return '<option value="' + r[0] + '"' + (u.role === r[0] ? ' selected' : '') + '>' + r[1] + '</option>'; }).join('') + '</select>\n' +
        (u.id !== ME ? '<button class="btn sec" data-ok="Изменить" data-confirm="Изменить роль пользователя ' + esc(u.name) + ' на «{role}»?">Сохранить</button>' : '') + '</form></td>\n' +
        '<td>' + (u.blocked ? '<span class="st rework" title="Отключён администратором">Отключён</span>' : u.active ? '<span class="st done">Активен</span>' : '<span class="st review" title="Учётная запись отключена в домене">Отключён в домене</span>') + '</td>\n' +
        '<td>' + (u.id !== ME ? '<form method="post" data-act="user_block" data-uid="' + u.id + '" class="inline"><button class="btn sec' + (u.blocked ? '' : ' danger') + '" data-ok="' + (u.blocked ? 'Включить' : 'Отключить') + '" data-confirm="' + (u.blocked ? 'Включить' : 'Отключить') + ' учётную запись ' + esc(u.name) + '?">' + (u.blocked ? 'Включить' : 'Отключить') + '</button></form>' : '') + '</td></tr>';
    }).join('') + '</table></div></div>';
}
function vDelivery() {
  return settabs('delivery') + '\n\n<div class="panel"><h2>Виды доставки</h2>\n<p class="note" style="margin-top:0">Список для поля «Вид доставки» при регистрации документа. Скрытые виды не показываются в списке, но остаются в уже зарегистрированных документах. Удалить можно только вид, который нигде не использован.</p>\n' +
    '<form method="post" data-act="dlv_add" class="filters" style="grid-template-columns:1fr auto;max-width:560px"><input name="name" maxlength="100" required placeholder="Новый вид доставки"><button class="btn">Добавить</button></form>\n' +
    '<div class="tw"><table><tr><th>Название</th><th>Документов</th><th>Показ</th><th>Порядок</th><th></th></tr>\n' + S.DLV.map(function (x, i) {
      var n = S.D.filter(function (d) { return +d.delivery === x.id; }).length;
      return '<tr><td>\n<form method="post" data-act="dlv_rename" data-id="' + x.id + '" style="display:flex;gap:8px;max-width:420px"><input name="name" value="' + esc(x.name) + '" maxlength="100" required style="flex:1"><button class="btn sec" data-ok="Переименовать" data-confirm="Переименовать вид доставки «' + esc(x.name) + '»? Новое название появится и в уже зарегистрированных документах.">Сохранить</button></form></td>\n' +
        '<td>' + n + '</td><td><form method="post" data-act="dlv_toggle" data-id="' + x.id + '" class="inline"><button class="btn sec">' + (x.active ? 'Скрыть' : 'Показывать') + '</button></form> ' + (x.active ? '<span class="st done">Показывается</span>' : '<span class="st review">Скрыт</span>') + '</td>\n' +
        '<td><form method="post" data-act="dlv_move" data-id="' + x.id + '" data-dir="-1" class="inline"><button class="btn sec"' + (i ? '' : ' disabled') + ' title="Выше">↑</button></form> <form method="post" data-act="dlv_move" data-id="' + x.id + '" data-dir="1" class="inline"><button class="btn sec"' + (i < S.DLV.length - 1 ? '' : ' disabled') + ' title="Ниже">↓</button></form></td>\n' +
        '<td>' + (n ? '' : '<form method="post" data-act="dlv_del" data-id="' + x.id + '" class="inline"><button class="btn sec danger" data-ok="Удалить" data-confirm="Удалить вид доставки «' + esc(x.name) + '»?">Удалить</button></form>') + '</td></tr>';
    }).join('') + '</table></div></div>';
}
function vRes() {
  return settabs('resolutions') + '\n\n<div class="panel"><h2>Резолюции</h2>\n<p class="note" style="margin-top:0">Кнопки быстрого выбора под полем «Резолюция» (входящие) и «Комментарий» (исходящие) у руководителя. Клик вставляет текст в пустое поле или дописывает его через точку; текст можно исправить вручную. Изменения не затрагивают уже наложенные резолюции. Отметка «срок не нужен» разрешает сохранить резолюцию с этой фразой без срока — такой документ не попадает в просроченные.</p>\n' +
    [['in', 'Входящие — резолюция'], ['out', 'Исходящие — комментарий']].map(function (g) {
      var L = S.P.filter(function (p) { return p.kind === g[0]; }), isin = g[0] === 'in';
      return '\n<h3>' + g[1] + '</h3>\n<form method="post" data-act="res_add" data-kind="' + g[0] + '" class="filters" style="grid-template-columns:1fr auto' + (isin ? ' auto' : '') + ';max-width:720px"><input name="text" maxlength="200" required placeholder="Новый вариант">' +
        (isin ? '<label style="white-space:nowrap;align-self:center"><input type="checkbox" name="no_due" value="1"> срок не нужен</label>' : '') + '<button class="btn">Добавить</button></form>\n' +
        '<div class="tw"><table><tr><th>Текст</th>' + (isin ? '<th>Срок</th>' : '') + '<th>Показ</th><th></th></tr>\n' + L.map(function (r) {
          return '<tr><td>\n<form method="post" data-act="res_rename" data-id="' + r.id + '" style="display:flex;gap:8px;max-width:460px"><input name="text" value="' + esc(r.text) + '" maxlength="200" required style="flex:1"><button class="btn sec">Сохранить</button></form></td>\n' +
            (isin ? '<td style="white-space:nowrap"><form method="post" data-act="res_nodue" data-id="' + r.id + '" style="display:inline"><button class="btn sec" title="Переключить">' + (r.no_due ? 'не нужен' : 'обязателен') + '</button></form></td>' : '') +
            '<td>' + (r.active ? '<span class="st done">Показывается</span>' : '<span class="st review">Скрыт</span>') + ' <form method="post" data-act="res_toggle" data-id="' + r.id + '" class="inline"><button class="btn sec">' + (r.active ? 'Скрыть' : 'Показывать') + '</button></form></td>\n' +
            '<td><form method="post" data-act="res_del" data-id="' + r.id + '" class="inline"><button class="btn sec danger" data-ok="Удалить" data-confirm="Удалить вариант «' + esc(r.text) + '»?">Удалить</button></form></td></tr>';
        }).join('') + '</table></div>';
    }).join('') + '</div>';
}
function vAD() {
  return settabs('ad') + '\n\n<div class="panel"><h2>Active Directory</h2>\n<p class="note" style="margin-top:0">Подключение к домену для входа сотрудников и обновления списка пользователей. Перед сохранением подключение проверяется; при ошибке ничего не меняется.</p>\n' +
    '<div class="probe ok">Подключение работает: контроллеры отвечают, найдено сотрудников: ' + S.U.filter(function (u) { return u.domain; }).length + '.</div>\n' +
    '<form method="post" data-act="demo" class="wide"><div class="adgrid"><div><label>Домен</label><input value="demo.local"></div><div><label>Контроллеры домена (через запятую)</label><input value="dc01.demo.local, dc02.demo.local"></div>' +
    '<div><label>Учётная запись для чтения каталога</label><input value="svc-edo-read@demo.local"></div><div><label>Пароль</label><input type="password" placeholder="задан; оставьте пустым, чтобы не менять"></div></div>\n<h3>Папки с сотрудниками</h3><div class="ougrid">' +
    ['Сотрудники', 'Руководство', 'Производство', 'Филиалы'].map(function (o, i) { return '<input value="' + o + '" title="Папка ' + (i + 1) + '">'; }).join('') + '<input placeholder="Папка 5"><input placeholder="Папка 6"></div>\n' +
    '<div class="row-btns"><button class="btn" data-ok="Сохранить" data-confirm="Проверить подключение и сохранить настройки домена?">Проверить и сохранить</button></div></form></div>';
}
function vBackup() {
  var rows = []; for (var i = 0; i < 7; i++) { var t = addD(-i); t.setHours(1, 30); rows.push('<tr><td>' + dmyhm(t) + '</td><td>по расписанию</td><td>' + (40 + i % 3) + ' МБ</td><td><span class="st done">Проверена</span></td></tr>'); }
  return settabs('backup') + '\n\n<div class="panel"><h2>Резервные копии</h2>\n<p class="note" style="margin-top:0">Копия базы, вложений и кода сайта (без ключей и паролей). Каждая копия проверяется: размер, восстановимость базы, контрольная сумма, все файлы на месте.</p>\n' +
    '<div class="stats3"><div><span>Последняя копия</span><b>' + dmyhm(new Date(+addD(0) + 5400000)) + '</b></div><div><span>Хранилище</span><b>Сетевая папка NAS-01</b></div><div><span>Свободно</span><b>1,2 ТБ</b></div></div>\n' +
    '<form method="post" data-act="demo"><div class="adgrid"><div><label><input type="checkbox" checked> Копии по расписанию включены</label></div><div><label>Время запуска</label><input type="time" value="01:30"></div>' +
    '<div><label>Папка внутри</label><input value="edo_backup"></div><div><label>Хранение базы, дней</label><input value="30"></div></div>\n<div class="wd">' + ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'].map(function (d) { return '<label><input type="checkbox" checked> ' + d + '</label>'; }).join('') + '</div>\n' +
    '<div class="row-btns"><button class="btn">Сохранить</button><button class="btn sec" name="act" value="now">Сделать копию сейчас</button><button class="btn sec" name="act" value="check">Проверить копию</button></div></form>\n' +
    '<h3>Последние копии</h3><div class="tw"><table><tr><th>Время</th><th>Запуск</th><th>Размер</th><th>Проверка</th></tr>' + rows.join('') + '</table></div></div>';
}
function vDisk() {
  return settabs('disk') + '\n\n<div class="panel"><h2>Обслуживание диска</h2>\n<p class="note" style="margin-top:0">Удаление с сервера вложений документов архива за выбранный период. Карточки, номера, резолюции и журнал остаются; у файла появляется пометка «удалён с сервера». Файлы остаются в резервных копиях.</p>\n' +
    '<div class="stats3"><div><span>Вложений в архиве</span><b>' + S.D.filter(function (d) { return d.archived; }).length + ' файлов</b></div><div><span>Занято</span><b>1,8 ГБ</b></div><div><span>Свободно на диске</span><b>212 ГБ</b></div></div>\n' +
    '<form method="post" data-act="demo"><div class="dgrid"><div><label>Архив с</label><input type="date" data-recount value="2025-01-01"></div><div><label>по</label><input type="date" data-recount value="2025-12-31"></div><div><button class="btn sec">Подсчитать</button></div></div>\n' +
    '<label style="display:flex;gap:8px;align-items:center;margin-top:8px"><input type="checkbox" id="dconf"> Я понимаю, что файлы будут удалены с сервера</label>\n<div class="row-btns"><button class="btn danger" id="ddel" data-enable-by="dconf" disabled>Удалить вложения за период</button></div></form></div>';
}
function vDelete() {
  var d = doc(ID); if (!d) return '<div class="panel"><div class="empty">Документ не найден.</div></div>';
  return '<div class="panel"><h2 style="color:var(--over)">Удаление документа</h2>\n<p><b>' + esc(d.num) + '</b>: ' + esc(d.subject) + '</p><p class="note">Отправитель: ' + esc(d.sender) + '. Статус: ' + dstat(d) + '.</p>\n' +
    '<div class="alert-warn">Будут безвозвратно удалены карточка, прикреплённые файлы, задачи и уведомления. Запись об удалении (кто, когда и почему) сохранится в журнале.</div>\n' +
    '<form method="post" data-act="delete">\n<label class="f">Причина удаления<textarea name="reason" rows="2" required></textarea></label>\n<label class="f">Для подтверждения введите номер документа: <b>' + esc(d.num) + '</b><input name="confirm" autocomplete="off" required></label>\n' +
    '<div class="row-btns"><button class="btn danger">Удалить безвозвратно</button><a href="#detail/' + d.id + '" class="btn sec">Отмена</a></div></form></div>';
}

/* ---------- шапка, меню, сообщения ---------- */
var VIEWS = { list: vList, detail: vDetail, new: vNew, archive: vArchive, notifications: vNotif, journal: vJournal, users: vUsers, delivery: vDelivery,
  resolutions: vRes, ad: vAD, backup: vBackup, disk: vDisk, delete: vDelete, settings: vUsers };
if (!VIEWS[V]) V = 'list';
var unread = S.N.filter(function (n) { return !n.read; }).length;
var navOn = { list: 'list', detail: 'list', delete: 'list', new: 'list', journal: 'journal', archive: 'archive', notifications: 'notifications' }[V] || 'settings';
document.getElementById('nav').innerHTML = '\n<a href="#list" class="' + (navOn === 'list' ? 'on' : '') + '">Документы</a>\n<a href="#journal" class="' + (navOn === 'journal' ? 'on' : '') + '">Журнал</a>\n' +
  '<a href="#archive" class="' + (navOn === 'archive' ? 'on' : '') + '">Архив</a>\n<a href="#notifications" class="' + (navOn === 'notifications' ? 'on' : '') + '">Уведомления' + (unread && V !== 'notifications' ? '<span class="n">' + unread + '</span>' : '') + '</a>\n' +
  '<a href="#users" class="' + (navOn === 'settings' ? 'on' : '') + '">Настройки</a>';
var body = VIEWS[V]();
var msg = S.msg; S.msg = null; save();
document.getElementById('main').innerHTML = (msg ? '<div class="msg ' + (msg[0] || '') + '">' + esc(msg[1]) + '</div>' : '') +
  '<div class="msg" style="background:var(--progbg);color:var(--prog)">Демо-стенд: предприятие, люди и документы вымышлены. Изменения хранятся только в этой вкладке браузера.</div>' + body;

/* ---------- поиск сотрудников: ответ «сервера» ---------- */
var of = window.fetch;
window.fetch = function (url, o) {
  if (typeof url === 'string' && url.indexOf('employees') === 0) {
    var q = decodeURIComponent((url.split('q=')[1] || '')).toLowerCase();
    var L = S.U.filter(function (u) { return u.active && !u.blocked && u.id !== 14 && (!q || (u.name + ' ' + u.login + ' ' + u.dept).toLowerCase().indexOf(q) >= 0); })
      .map(function (u) { return { id: u.id, name: u.name, dept: u.dept, recent: [4, 7, 8].indexOf(u.id) >= 0 && !q }; });
    return Promise.resolve(new Response(JSON.stringify({ results: L }), { headers: { 'Content-Type': 'application/json' } }));
  }
  return of.apply(this, arguments);
};

/* ---------- формы ---------- */
function go(h, m) { S.msg = m || null; save(); if (location.hash === h) location.reload(); else location.hash = h; }
document.addEventListener('click', function (e) {
  var a = e.target.closest('[data-file],[data-demo]');
  if (a) { e.preventDefault(); S.msg = ['', a.dataset.demo || 'Файл «' + a.dataset.file + '»: на демо-стенде файлы не хранятся.']; save(); location.reload(); }
});
document.addEventListener('submit', function (e) {
  var f = e.target; e.preventDefault();
  if ((f.getAttribute('method') || 'get').toLowerCase() === 'get') {
    var p = []; new FormData(f).forEach(function (v, k) { if (v) p.push(encodeURIComponent(k) + '=' + encodeURIComponent(v)); });
    location.hash = '#' + V + (p.length ? '?' + p.join('&') : ''); return;
  }
  var act = f.dataset.act, sub = e.submitter, fd = new FormData(f), d = doc(ID);
  if (sub && sub.name === 'act' && sub.value) act = sub.value;
  var val = function (k) { return (fd.get(k) || '').toString().trim(); };
  switch (act) {
    case 'logout': location.href = '../'; return;
    case 'register': {
      var dir = val('direction') || 'in', num = val('reg_number');
      if (S.D.some(function (x) { return x.num === num; })) { S.msg = ['danger', 'Этот номер уже занят. Обновите страницу.']; save(); location.reload(); return; }
      var rc = +val('recipient') || null, due = val('due_date') || '';
      var nd = { id: Math.max.apply(null, S.D.map(function (x) { return x.id; }).concat([0])) + 1, dir: dir, num: num, reg: iso(TODAY), ext: dir === 'in' ? (val('external_number') || 'нет номера') : '',
        sender: val('sender'), subject: val('subject'), delivery: +val('delivery') || null, status: 'review', executor: null, due: '', resolution: '', archived: null,
        files: fd.getAll('file').filter(function (x) { return x && x.name; }).map(function (x) { return x.name; }), answer: [] };
      if (dir === 'in' && !rc) { S.msg = ['danger', 'Выберите получателя из списка.']; save(); location.reload(); return; }
      S.D.push(nd); audit(nd, 'зарегистрировал документ');
      if (rc) { nd.executor = rc; nd.due = due; nd.status = 'progress'; audit(nd, 'направил на исполнение, ' + uname(rc) + ', ' + (due ? 'срок ' + dmy(due) : 'без срока')); }
      else notify(nd, dir === 'out' ? 'Исходящий документ ' + num + ' на согласование' : 'Новый документ ' + num + ' на рассмотрение');
      go('#detail/' + nd.id); return;
    }
    case 'resolve': {
      var ex = +val('executor'), txt = val('resolution'), du = val('due_date');
      if (!ex || !txt) { go('#detail/' + d.id, ['danger', 'Резолюция не сохранена: выберите исполнителя из списка, укажите срок и текст резолюции.']); return; }
      var nodue = S.P.some(function (p) { return p.kind === 'in' && p.no_due && txt.toLowerCase().indexOf(p.text.toLowerCase()) >= 0; });
      if (!du && !nodue) { go('#detail/' + d.id, ['danger', 'Укажите срок исполнения или выберите вариант резолюции, для которого срок не нужен.']); return; }
      d.executor = ex; d.resolution = txt; d.due = du; d.status = 'progress';
      notify(d, 'Вам назначен документ ' + d.num + ', ' + (du ? 'срок ' + dmy(du) : 'без срока'));
      audit(d, 'наложил резолюцию «' + txt + '», исполнитель ' + uname(ex) + ', ' + (du ? 'срок ' + dmy(du) : 'без срока'));
      go('#detail/' + d.id, ['', 'Резолюция сохранена. Исполнитель уведомлён.']); return;
    }
    case 'complete': d.status = 'done'; d.archived = iso(TODAY);
      var af = fd.getAll('file').filter(function (x) { return x && x.name; }).map(function (x) { return x.name; }); d.answer = d.answer.concat(af);
      audit(d, 'отметил исполнение; документ переведён в архив' + (af.length ? '; приложил ответ (' + af.length + ' файл.)' : '')); notify(d, 'Документ ' + d.num + ' исполнен');
      go('#detail/' + d.id, ['', 'Документ исполнен и перенесён в архив.']); return;
    case 'reassign': {
      var ne = +val('executor'); if (!ne) { go('#detail/' + d.id, ['danger', 'Не удалось заменить исполнителя: проверьте выбранного исполнителя и срок.']); return; }
      var old = uname(d.executor); d.executor = ne; d.due = val('due_date');
      notify(d, 'Вам назначен документ ' + d.num + ', ' + (d.due ? 'срок ' + dmy(d.due) : 'без срока'));
      audit(d, 'заменил исполнителя: ' + old + ' на ' + uname(ne) + ', ' + (d.due ? 'срок ' + dmy(d.due) : 'без срока') + '. Причина: ' + val('reason'));
      go('#detail/' + d.id, ['', 'Исполнитель заменён: ' + uname(ne) + '.']); return;
    }
    case 'out_approve': d.status = 'approved'; d.resolution = val('comment'); audit(d, 'согласовал' + (d.resolution ? ': «' + d.resolution + '»' : '')); notify(d, 'Документ ' + d.num + ' согласован, можно отправлять адресату');
      go('#detail/' + d.id, ['', 'Документ согласован. Секретарь уведомлён.']); return;
    case 'out_return': d.status = 'rework'; d.resolution = val('comment'); audit(d, 'вернул на доработку: «' + d.resolution + '»'); notify(d, 'Документ ' + d.num + ' возвращён на доработку');
      go('#detail/' + d.id, ['', 'Документ возвращён на доработку.']); return;
    case 'out_resubmit': d.status = 'review'; audit(d, 'повторно отправил на согласование'); notify(d, 'Исходящий документ ' + d.num + ' повторно на согласование');
      go('#detail/' + d.id, ['', 'Документ отправлен на согласование повторно.']); return;
    case 'out_send': d.status = 'done'; d.archived = iso(TODAY); audit(d, 'отметил отправку адресату; документ переведён в архив'); notify(d, 'Документ ' + d.num + ' отправлен адресату');
      go('#detail/' + d.id, ['', 'Документ отмечен как отправленный и помещён в архив.']); return;
    case 'delete':
      if (val('confirm') !== d.num) { S.msg = ['danger', 'Номер документа введён неверно.']; save(); location.reload(); return; }
      S.A.push({ ts: Date.now(), doc: null, label: d.num, user: ME, action: 'УДАЛИЛ документ ' + d.num + ' («' + d.subject + '», отправитель ' + d.sender + '). Причина: ' + val('reason') });
      S.D = S.D.filter(function (x) { return x.id !== d.id; }); S.N = S.N.filter(function (n) { return n.doc !== d.id; });
      go('#list', ['', 'Документ ' + d.num + ' удалён. Запись об удалении сохранена в журнале.']); return;
    case 'user_role': { var u = user(f.dataset.uid); u.role = val('role'); go('#users', ['', 'Роль пользователя ' + u.name + ' изменена: ' + ROLES.filter(function (r) { return r[0] === u.role; })[0][1] + '.']); return; }
    case 'user_block': { var u2 = user(f.dataset.uid); u2.blocked = !u2.blocked; go('#users', ['', 'Учётная запись ' + u2.name + (u2.blocked ? ' отключена.' : ' включена.')]); return; }
    case 'users_sync': go('#users', ['', 'Список обновлён из домена. Новых: 0, обновлено: ' + (S.U.length - 1) + '.']); return;
    case 'dlv_add': S.DLV.push({ id: Math.max.apply(null, S.DLV.map(function (x) { return x.id; })) + 1, name: val('name'), active: true }); go('#delivery', ['', 'Добавлено: ' + val('name') + '.']); return;
    case 'dlv_rename': S.DLV.forEach(function (x) { if (x.id === +f.dataset.id) x.name = val('name'); }); go('#delivery', ['', 'Сохранено.']); return;
    case 'dlv_toggle': S.DLV.forEach(function (x) { if (x.id === +f.dataset.id) x.active = !x.active; }); go('#delivery'); return;
    case 'dlv_move': { var i = S.DLV.findIndex(function (x) { return x.id === +f.dataset.id; }), j = i + +f.dataset.dir; var t = S.DLV[i]; S.DLV[i] = S.DLV[j]; S.DLV[j] = t; go('#delivery'); return; }
    case 'dlv_del': { var nm = dlv(f.dataset.id); S.DLV = S.DLV.filter(function (x) { return x.id !== +f.dataset.id; }); go('#delivery', ['', 'Удалено: ' + nm + '.']); return; }
    case 'res_add': S.P.push({ id: Math.max.apply(null, S.P.map(function (x) { return x.id; }).concat([0])) + 1, kind: f.dataset.kind, text: val('text'), no_due: !!fd.get('no_due'), active: true }); go('#resolutions', ['', 'Добавлено: ' + val('text') + '.']); return;
    case 'res_rename': S.P.forEach(function (x) { if (x.id === +f.dataset.id) x.text = val('text'); }); go('#resolutions', ['', 'Сохранено.']); return;
    case 'res_nodue': S.P.forEach(function (x) { if (x.id === +f.dataset.id) x.no_due = !x.no_due; }); go('#resolutions'); return;
    case 'res_toggle': S.P.forEach(function (x) { if (x.id === +f.dataset.id) x.active = !x.active; }); go('#resolutions'); return;
    case 'res_del': S.P = S.P.filter(function (x) { return x.id !== +f.dataset.id; }); go('#resolutions', ['', 'Удалено.']); return;
    case 'now': go('#' + V, ['', 'Заявка принята: сервер начнёт копию в течение 5 минут. Результат появится ниже и в журнале.']); return;
    case 'check': go('#' + V, ['', 'Заявка принята: проверка начнётся в течение 5 минут, рабочая база не затрагивается.']); return;
    default: go('#' + H, ['', 'Демо-стенд: настройки только для просмотра, изменения не сохраняются.']);
  }
}, true);
})();
