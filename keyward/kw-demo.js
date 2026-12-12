/* Демо-стенд Keyward: настоящий интерфейс (assets/app.js), а вместо сервера — выдуманные записи в памяти вкладки.
   Пароли — случайные строки, генерируются при открытии страницы. */
(function () {
  'use strict';
  var KEY = 'kw_demo_v1';
  function b64u(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  var ME = { login: 'demo.admin', name: 'Демо-пользователь', role: 'admin', acl: {}, exp: Math.floor(Date.now() / 1000) + 8 * 3600 };
  window.KEYWARD_USER = ME.name;
  window.KEYWARD_TOKEN = b64u(ME) + '.demo';

  function rnd(n) { var c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!#%*-_', s = ''; for (var i = 0; i < n; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
  function pw() { return rnd(4) + '-' + rnd(5) + '-' + rnd(4); }
  var now = Date.now(), DAY = 864e5;
  function isoAgo(d, h) { return new Date(now - d * DAY - (h || 0) * 36e5).toISOString(); }
  function dateIn(d) { return new Date(now + d * DAY).toISOString().slice(0, 10); }

  function init() {
    var C = [[1, 'Сетевое оборудование'], [2, 'Серверы и виртуализация'], [3, 'Хранилища и резервные копии'], [4, 'Видеонаблюдение'],
      [5, 'Сервисы и прочее'], [6, 'Лицензии и подписки'], [7, 'Личное', 'personal']].map(function (c) { return { id: 'c' + c[0], name: c[1], kind: c[2] || 'shared' }; });
    var id = 0;
    function it(coll, kind, title, type, host, user, extra) {
      var o = { id: 'i' + (++id), kind: kind, title: title, type: type || '', host: host || '', user: user || '', pass: kind === 'note' ? '' : pw(), url: '', collectionId: 'c' + coll,
        owner: 'Отдел ИТ', status: 'в работе', notes: '', noteBody: '', seats: '', validUntil: '', price: '', period: 'year', startsAt: '', renewsAt: '', remindDays: 30,
        extras: [], fav: false, updated: isoAgo(Math.floor(Math.random() * 90)), created: isoAgo(120 + id) };
      for (var k in extra || {}) o[k] = extra[k];
      return o;
    }
    var I = [
      it(1, 'secret', 'Коммутатор ядра SW-CORE-01', 'Коммутатор', '10.40.0.2', 'net.admin', { url: 'https://10.40.0.2', fav: true, notes: 'Стек из двух коммутаторов, консоль — порт 1 стойки А' }),
      it(1, 'secret', 'Коммутатор ядра SW-CORE-02', 'Коммутатор', '10.40.0.3', 'net.admin'),
      it(1, 'secret', 'Шлюз GW-01 (Site_1)', 'Маршрутизатор', '10.40.0.1', 'gw.admin', { url: 'https://10.40.0.1', extras: [{ id: 'x1', label: 'Резервная учётка', user: 'gw.backup', pass: pw(), url: '' }] }),
      it(1, 'secret', 'Контроллер Wi-Fi', 'Контроллер', '10.40.0.10', 'wifi.ops', { url: 'https://10.40.0.10:8043' }),
      it(1, 'secret', 'Гостевой Wi-Fi «Demo-Guest»', 'Wi-Fi', '', '', { notes: 'Пароль меняется раз в квартал' }),
      it(1, 'secret', 'Межсетевой экран FW-01', 'Межсетевой экран', '10.40.0.254', 'fw.admin', { fav: true }),
      it(2, 'secret', 'Гипервизор HV-01', 'Hyper-V', 'SRV01.demo.local', 'DEMO\\hv.admin', { extras: [{ id: 'x2', label: 'iLO', user: 'ilo.ops', pass: pw(), url: 'https://10.40.190.31' }] }),
      it(2, 'secret', 'Гипервизор HV-02', 'Hyper-V', 'SRV02.demo.local', 'DEMO\\hv.admin', { extras: [{ id: 'x3', label: 'iLO', user: 'ilo.ops', pass: pw(), url: 'https://10.40.190.33' }] }),
      it(2, 'secret', 'Контроллер домена — DSRM', 'Windows Server', 'DC-A.demo.local', 'Administrator', { notes: 'Режим восстановления служб каталогов' }),
      it(2, 'secret', 'СУБД PostgreSQL — служебная', 'PostgreSQL', 'SRV12.demo.local', 'pg.svc'),
      it(2, 'secret', 'Сервер приложений APP-01', 'Linux', 'APP-01.demo.local', 'root', { fav: true }),
      it(2, 'note', 'Порядок перезапуска кластера', '', '', '', { noteBody: '1. Перевести роли на второй узел.\n2. Перезапустить первый узел.\n3. Проверить кворум и вернуть роли.' }),
      it(3, 'secret', 'Хранилище NAS-01', 'NAS', 'NAS-01.demo.local', 'nas.admin', { url: 'https://NAS-01.demo.local:5001' }),
      it(3, 'secret', 'Хранилище резервных копий BKP-01', 'Сервер копий', 'BKP-01.demo.local', 'bkp.svc'),
      it(3, 'secret', 'Ключ шифрования выгрузок', 'Ключ', '', '', { notes: 'Нужен для восстановления архивов' }),
      it(4, 'secret', 'Видеорегистратор 128-1', 'Видеорегистратор', '10.40.20.101', 'nvr.view'),
      it(4, 'secret', 'Видеорегистратор 256', 'Видеорегистратор', '10.40.21.104', 'nvr.view'),
      it(4, 'secret', 'Камеры — сервисная учётная запись', 'Камеры', '', 'cam.svc'),
      it(5, 'secret', 'IP-АТС — веб-интерфейс', 'АТС', '10.40.190.150', 'pbx.admin', { url: 'https://10.40.190.150:8088' }),
      it(5, 'secret', 'Панель VPN', 'VPN', 'vpn.demo.local', 'vpn.admin'),
      it(5, 'secret', 'Мониторинг Zabbix', 'Zabbix', 'zabbix.demo.local', 'Admin', { url: 'https://zabbix.demo.local' }),
      it(5, 'secret', 'ИБП UPS-01', 'ИБП', '10.40.190.19', 'ups.ops'),
      it(5, 'secret', 'Почтовый ящик сканера', 'Почта', 'mail.demo.local', 'scan@demo.local'),
      it(6, 'license', 'Антивирус — 150 рабочих мест', 'Лицензия', '', '', { seats: '150', validUntil: dateIn(21), notes: 'Ключ активации в поле пароля' }),
      it(6, 'license', 'Офисный пакет — 40 мест', 'Лицензия', '', '', { seats: '40', validUntil: dateIn(240) }),
      it(6, 'subscription', 'Облачное хранилище — подписка', 'Подписка', '', 'it@demo.local', { price: '45000', period: 'year', startsAt: dateIn(-345), renewsAt: dateIn(20), remindDays: 30 }),
      it(6, 'subscription', 'Домен demo.local и сертификат', 'Подписка', '', 'it@demo.local', { price: '12000', period: 'year', startsAt: dateIn(-200), renewsAt: dateIn(165) }),
      it(7, 'secret', 'Тестовый стенд — личный', 'Linux', 'lab.demo.local', 'demo')
    ];
    var A = [it(2, 'secret', 'Старый файловый сервер FS-OLD', 'Windows Server', 'FS-OLD.demo.local', 'Administrator', { deletedAt: isoAgo(12), deletedBy: 'Демо-пользователь' }),
      it(1, 'secret', 'Точка доступа склада (заменена)', 'Wi-Fi', '10.40.0.41', 'ap.admin', { deletedAt: isoAgo(30), deletedBy: 'Смирнов Алексей' })];
    var H = [{ id: 'h1', itemId: 'i3', title: I[2].title, account: 'основная', login: 'gw.admin', pass: pw(), reason: 'смена', changedBy: 'Демо-пользователь', changedAt: isoAgo(40) },
      { id: 'h2', itemId: 'i7', title: I[6].title, account: 'основная', login: 'DEMO\\hv.admin', pass: pw(), reason: 'смена', changedBy: 'Смирнов Алексей', changedAt: isoAgo(75) },
      { id: 'h3', itemId: 'i5', title: I[4].title, account: 'основная', login: '', pass: pw(), reason: 'смена', changedBy: 'Демо-пользователь', changedAt: isoAgo(92) }];
    var N = [{ id: 'n1', title: 'Подписка скоро закончится', body: '«Облачное хранилище — подписка» продлевается через 20 дней.', item_id: 'i26', read: false, created: isoAgo(1) },
      { id: 'n2', title: 'Лицензия скоро закончится', body: '«Антивирус — 150 рабочих мест» действует ещё 21 день.', item_id: null, read: false, created: isoAgo(2) }];
    var ACT = [['demo.admin', 'Демо-пользователь'], ['a.smirnov', 'Смирнов Алексей'], ['d.volkov', 'Волков Дмитрий'], ['o.kim', 'Ким Ольга']];
    var EV = [], eid = 0;
    for (var d = 0; d < 21; d++) {
      var n = 3 + Math.floor(Math.random() * 7);
      for (var k = 0; k < n; k++) {
        var a = ACT[Math.floor(Math.random() * ACT.length)], x = I[Math.floor(Math.random() * I.length)], r = Math.random();
        var act = r < .15 ? 'session.open' : r < .55 ? 'item.reveal' : r < .8 ? 'item.copy' : r < .93 ? 'item.update' : 'item.create';
        var at = new Date(now - d * DAY); at.setHours(8 + Math.floor(Math.random() * 10), Math.floor(Math.random() * 60), 0, 0);
        if (at > now) continue;
        EV.push({ id: ++eid, at: at.toISOString(), atIso: at.toISOString(), actor: a[0], actorName: a[1], action: act, itemId: act === 'session.open' ? null : x.id,
          title: act === 'session.open' ? null : x.title, coll: act === 'session.open' ? null : nameOf(C, x.collectionId), detail: act === 'item.update' ? 'пароль' : '', exists: true, archived: false, ip: '10.40.191.' + (20 + Math.floor(Math.random() * 200)) });
      }
    }
    var ROLES = { 'demo.admin': 'admin', 'a.smirnov': 'admin', 'd.volkov': 'editor', 'o.kim': 'viewer', 'r.esenov': 'viewer', 'n.orlov': 'none' };
    var ACL = { 'o.kim': { c4: 'editor' }, 'r.esenov': { c1: 'viewer', __audit_all__: '1' } };
    return { C: C, I: I, A: A, H: H, N: N, EV: EV, ROLES: ROLES, ACL: ACL, seq: 100 };
  }
  function nameOf(C, id) { for (var i = 0; i < C.length; i++) if (C[i].id === id) return C[i].name; return ''; }
  var S; try { S = JSON.parse(sessionStorage.getItem(KEY)); } catch (e) {}
  if (!S || !S.I) S = init();
  function save() { try { sessionStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  save();
  function log(action, x, detail) {
    var t = new Date().toISOString();
    S.EV.unshift({ id: ++S.seq + 100000, at: t, atIso: t, actor: ME.login, actorName: ME.name, action: action, itemId: x ? x.id : null, title: x ? x.title : null,
      coll: x ? nameOf(S.C, x.collectionId) : null, detail: detail || '', exists: true, archived: false, ip: '10.40.191.40' });
  }
  function find(arr, id) { for (var i = 0; i < arr.length; i++) if (arr[i].id === id) return arr[i]; return null; }
  function dayKey(iso) { var d = new Date(iso); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  var GROUP = { view: /reveal/, copy: /copy/, change: /create|update|restore|renew|import|collection/, delete: /delete|purge/, login: /session/ };

  function api(method, path, body) {
    var u = new URL(path, 'http://x'), p = u.pathname, q = u.searchParams, m;
    if (p === '/me') return Object.assign({}, ME);
    if (p === '/collections' && method === 'GET') return { collections: S.C.map(function (c) {
      return { id: c.id, name: c.name, kind: c.kind, items: S.I.filter(function (i) { return i.collectionId === c.id; }).length, archived: S.A.filter(function (i) { return i.collectionId === c.id; }).length }; }) };
    if (p === '/collections' && method === 'POST') { var c = { id: 'c' + (++S.seq), name: body.name, kind: 'shared' }; S.C.push(c); log('collection.create', null); return { collection: c }; }
    if ((m = p.match(/^\/collections\/(.+)$/))) {
      var cc = find(S.C, m[1]);
      if (method === 'PUT') { var old = cc.name; cc.name = body.name; return { collection: cc, oldName: old }; }
      if (method === 'DELETE') { S.C = S.C.filter(function (x) { return x !== cc; }); return { name: cc.name }; }
    }
    if (p === '/items' && method === 'GET') return { items: S.I };
    if (p === '/items' && method === 'POST') { var n = Object.assign({}, body, { id: 'i' + (++S.seq), updated: new Date().toISOString(), fav: false }); delete n.coll; S.I.unshift(n); log('item.create', n); return { item: n }; }
    if ((m = p.match(/^\/items\/([^/]+)\/(fav|renew|access|restore|history)$/))) {
      var x = find(S.I, m[1]) || find(S.A, m[1]);
      if (m[2] === 'fav') { x.fav = !x.fav; return { item: x }; }
      if (m[2] === 'renew') { var dt = new Date(x.renewsAt || Date.now()); dt.setFullYear(dt.getFullYear() + 1); x.renewsAt = dt.toISOString().slice(0, 10); x.updated = new Date().toISOString(); log('subscription.renew', x, 'до ' + dt.toLocaleDateString('ru-RU')); return { item: x }; }
      if (m[2] === 'access') { log(body && body.action === 'copy' ? 'item.copy' : 'item.reveal', x, body && body.what); return { ok: true }; }
      if (m[2] === 'restore') { S.A = S.A.filter(function (y) { return y !== x; }); delete x.deletedAt; S.I.unshift(x); log('item.restore', x); return { item: x }; }
      if (m[2] === 'history') return { history: S.H.filter(function (h) { return h.itemId === x.id; }) };
    }
    if ((m = p.match(/^\/items\/([^/]+)$/))) {
      var y = find(S.I, m[1]);
      if (method === 'PUT') {
        if (body.pass !== y.pass) S.H.unshift({ id: 'h' + (++S.seq), itemId: y.id, title: y.title, account: 'основная', login: y.user, pass: y.pass, reason: 'смена', changedBy: ME.name, changedAt: new Date().toISOString() });
        Object.assign(y, body, { updated: new Date().toISOString() }); delete y.coll; log('item.update', y, 'пароль'); return { item: y };
      }
      if (method === 'DELETE') { S.I = S.I.filter(function (z) { return z !== y; }); y.deletedAt = new Date().toISOString(); y.deletedBy = ME.name; S.A.unshift(y); log('item.delete', y, 'в архив'); return { ok: true }; }
    }
    if (p === '/history') return { history: S.H };
    if (p === '/archive') return { items: S.A.map(function (a) { return Object.assign({ canRestore: true, canPurge: true }, a); }), canPurge: true };
    if ((m = p.match(/^\/archive\/(.+)$/)) && method === 'DELETE') { var z = find(S.A, m[1]); S.A = S.A.filter(function (w) { return w !== z; }); log('item.purge', z); return { ok: true }; }
    if (p === '/notifications' && method === 'GET') return { notifications: S.N, unread: S.N.filter(function (n) { return !n.read; }).length };
    if (p === '/notifications/read-all') { S.N.forEach(function (n) { n.read = true; }); return { ok: true }; }
    if ((m = p.match(/^\/notifications\/(.+)\/read$/))) { var nn = find(S.N, m[1]); if (nn) nn.read = true; return { ok: true }; }
    if (p === '/audit') {
      var L = S.EV.slice();
      if (q.get('actor')) L = L.filter(function (e) { return e.actor === q.get('actor'); });
      if (q.get('item')) L = L.filter(function (e) { return e.itemId === q.get('item'); });
      if (q.get('q')) { var s = q.get('q').toLowerCase(); L = L.filter(function (e) { return ((e.title || '') + ' ' + e.actorName + ' ' + (e.coll || '')).toLowerCase().indexOf(s) >= 0; }); }
      if (q.get('since')) L = L.filter(function (e) { return e.at >= q.get('since'); });
      var counts = {}; Object.keys(GROUP).forEach(function (g) { counts[g] = L.filter(function (e) { return GROUP[g].test(e.action); }).length; });
      if (q.get('group')) L = L.filter(function (e) { return GROUP[q.get('group')].test(e.action); });
      if (q.get('summary')) {
        var days = {}; L.forEach(function (e) { var k = dayKey(e.at); days[k] = days[k] || { day: k, n: 0, by: {} }; days[k].n++; days[k].by[e.actorName] = (days[k].by[e.actorName] || 0) + 1; });
        var dl = Object.keys(days).sort().reverse().map(function (k) { var o = days[k]; o.by = Object.keys(o.by).map(function (n) { return { name: n, n: o.by[n] }; }); return o; });
        var actors = {}; S.EV.forEach(function (e) { actors[e.actor] = e.actorName; });
        return { counts: counts, days: dl, actors: Object.keys(actors).map(function (k) { return { login: k, name: actors[k], actor: k, actorName: actors[k] }; }), today: dayKey(new Date().toISOString()), isAdmin: true };
      }
      var dd = q.get('day'); L = L.filter(function (e) { return dayKey(e.at) === dd; }).sort(function (a, b) { return a.at < b.at ? 1 : -1; });
      return { events: L, hasMore: false };
    }
    if (p === '/about') return { version: '2.7.0 · 11.10.2026', isAdmin: true,
      counts: { items: S.I.length, secrets: S.I.filter(function (i) { return i.kind === 'secret'; }).length, licenses: S.I.filter(function (i) { return i.kind === 'license'; }).length,
        subscriptions: S.I.filter(function (i) { return i.kind === 'subscription'; }).length, notes: S.I.filter(function (i) { return i.kind === 'note'; }).length,
        extras: S.I.reduce(function (a, i) { return a + (i.extras || []).length; }, 0), collections: S.C.length, archived: S.A.length, old_passwords: S.H.length, audit_events: S.EV.length, audit_since: isoAgo(120) },
      system: { node: 'v22.11.0', postgres: 'PostgreSQL 16.4', dbSize: '14 МБ', uptimeSec: 1209600 + 7380, startedAt: isoAgo(14, 2), host: 'SRV-APP', memMb: 74, auditTz: 'Asia/Almaty' },
      backup: { available: true, ok: true, started: isoAgo(0, 9), finished: isoAgo(0, 9), file: 'keyward_' + dayKey(isoAgo(0, 9)) + '.7z', records: S.I.length, archived: S.A.length, copiedToShare: true, warnings: [] } };
    return { ok: true };
  }
  function roles(method, path, body) {
    if (method === 'GET' && /ad=1/.test(path)) {
      var lg = (path.match(/login=([^&]+)/) || [])[1], ad = {};
      var names = { 'demo.admin': 'Демо-пользователь', 'a.smirnov': 'Смирнов Алексей', 'd.volkov': 'Волков Дмитрий', 'o.kim': 'Ким Ольга', 'r.esenov': 'Есенов Руслан', 'n.orlov': 'Орлов Николай' };
      (lg ? [decodeURIComponent(lg)] : Object.keys(S.ROLES)).forEach(function (l) { ad[l] = names[l] ? { found: true, name: names[l], in_group: l !== 'n.orlov', disabled: false, local: false } : { found: false }; });
      return { ad: ad, ad_error: '' };
    }
    if (method === 'GET') return { me: ME.login, my_role: 'admin', is_admin: true, roles: S.ROLES, acl: S.ACL, valid: Object.keys(S.ROLES) };
    if (body.action === 'delete') { delete S.ROLES[body.login]; delete S.ACL[body.login]; }
    else if (body.action === 'rename') { S.ROLES[body.new_login] = S.ROLES[body.login]; delete S.ROLES[body.login]; }
    else if (body.action === 'audit') { S.ACL[body.login] = S.ACL[body.login] || {}; if (body.value) S.ACL[body.login].__audit_all__ = '1'; else delete S.ACL[body.login].__audit_all__; }
    else if (body.cat) { S.ACL[body.login] = S.ACL[body.login] || {}; if (body.level) S.ACL[body.login][body.cat] = body.level; else delete S.ACL[body.login][body.cat]; }
    else if (body.role) S.ROLES[body.login] = body.role;
    return { ok: true, roles: S.ROLES, acl: S.ACL };
  }
  var of = window.fetch;
  window.fetch = function (url, o) {
    url = String(url); o = o || {};
    var method = (o.method || 'GET').toUpperCase(), body = null;
    try { body = o.body ? JSON.parse(o.body) : null; } catch (e) {}
    var res = null;
    if (url.indexOf('/keyward/api') === 0) res = api(method, url.slice('/keyward/api'.length), body);
    else if (url.indexOf('/keyward/roles_api.php') === 0) res = roles(method, url.slice('/keyward'.length), body);
    else return of.apply(this, arguments);
    save();
    return new Promise(function (r) { setTimeout(function () { r(new Response(JSON.stringify(res), { status: 200, headers: { 'Content-Type': 'application/json' } })); }, 80); });
  };
})();
