/* NVR-PAGE v2.0 (2026-11-18): убрана категория «числятся нерабочими» в карточках (чип + таблица) —
   временно обнуляем s.cameras.inactive вокруг вызова ядра nvrOffCamsHtml. */
/* NVR-PAGE v1.9 (2026-11-18): выбор раскрытия карточек НЕ запоминаем между загрузками —
   раскрытие живёт только пока открыта страница; при перезагрузке все снова свёрнуты. */
/* NVR-PAGE v1.8 (2026-11-18): убран «· N нет» и в верхней строке статуса (над таблицей) —
   остаётся «видеокамеры N из M». */
/* NVR-PAGE v1.7 (2026-11-18): убран дублирующий счётчик камер не на связи — бейдж «все / N нет»
   в таблице (остаётся «N из M») и «· N нет» в шапке карточки (остаётся «N в работе · N на связи»);
   текст шапки из ядра перехватываем в оверлее. */
/* NVR-PAGE v1.6 (2026-11-18): по умолчанию ВСЕ карточки свёрнуты (без авто-раскрытия проблемных);
   ручное раскрытие и память nvxOpen сохраняются. */
/* NVR-PAGE v1.5 (2026-11-18): «Авария» в шапке — только если регистратор не на связи; камера без
   записи в архив и прочие отклонения -> «Есть отклонения» (предупреждение), не авария. */
/* NVR-PAGE v1.4 (29.10.2026): вместо четырёх плиток — строка статуса, как на «Обзоре» (без цветной полосы).
   NVR-PAGE v1.3 — только CSS (заголовки карточек по колонкам).
   NVR-PAGE v1.2 (29.10.2026): наведение на карточку — синяя рамка (как поиск в фокусе) вместо синего названия,
   без всплывающих подсказок; таблица выровнена по колонкам (цифры одной ширины), в «Дисках» — полоска пишется/очередь.
   NVR-PAGE v1.1 (29.10.2026): карточки свёрнуты, кроме проблемных (выбор запоминается); «развернуть все»;
   строка таблицы и «N нет» раскрывают карточку; одна камера не на связи — имя сразу в строке; строки камер
   открывают карточку видеокамеры; отстающая прошивка — оранжевым; проблемный регистратор в таблице — красной чертой.
   NVR-PAGE v1 (29.10.2026) — страница «Видеорегистраторы» в стиле Backup Center (редизайн видео, шаг 4).
   nvr.js не трогаем: подменяем его глобальные функции, как camspage.js/ovpanels.js.
   - название: «Видеосерверы» → «Видеорегистраторы» (меню, заголовок, подзаголовок);
   - nvrSumHtml: под плитками сводки — таблица «строка на регистратор», нажатие ведёт к карточке;
   - nvrCardHtml: у карточки появляется id, чтобы было куда вести;
   - nvrSlotHtml: диск, чья ёмкость отличается от большинства на полке, — оранжевая цифра и подсказка.
     map() передаёт третьим аргументом весь массив дисков полки — по нему и считаем «обычную» ёмкость. */
(function(){
  var TITLE = "Видеорегистраторы", SUB = "Диски, запись и глубина архива";
  try { if(typeof PAGE_TITLES === "object" && PAGE_TITLES) PAGE_TITLES.nvr = [TITLE, SUB]; } catch(e){}
  function navLabel(){
    var nav = document.querySelector('.nav-item[data-page="nvr"]'); if(!nav) return;
    for(var i = 0; i < nav.childNodes.length; i++){
      var n = nav.childNodes[i];
      if(n.nodeType === 3 && /Видеосерверы/.test(n.nodeValue)) n.nodeValue = n.nodeValue.replace("Видеосерверы", TITLE);
    }
    var p = document.getElementById("page-nvr"), t = document.getElementById("pageTitle"), s = document.getElementById("pageSubtitle");
    if(p && p.style.display !== "none" && t && /Видеосерверы/.test(t.textContent)){ t.textContent = TITLE; if(s) s.textContent = SUB; }
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", navLabel); else navLabel();

  function esc(s){ return typeof nvrEsc === "function" ? nvrEsc(s) : String(s == null ? "" : s); }
  function slug(name){ return "nvx-" + String(name || "").replace(/[^0-9A-Za-zА-Яа-я]+/g, "-"); }
  function shortName(n){ return String(n || "").replace(/^\s*(Видеорегистратор|VIDEOSERVER)\s*/i, "") || String(n || ""); }

  /* «Обычная» ёмкость полки — самая частая среди дисков с известной ёмкостью */
  var modeCache = typeof WeakMap === "function" ? new WeakMap() : null;
  function shelfMode(arr){
    if(!arr || !arr.length) return "";
    if(modeCache && modeCache.has(arr)) return modeCache.get(arr);
    var cnt = {}, best = "", bn = 0;
    arr.forEach(function(d){ var t = nvrTb(d.capacity); if(!t) return; cnt[t] = (cnt[t] || 0) + 1; if(cnt[t] > bn){ bn = cnt[t]; best = t; } });
    if(bn < 2) best = "";
    if(modeCache) modeCache.set(arr, best);
    return best;
  }

  if(typeof window.nvrSlotHtml === "function"){
    var origSlot = window.nvrSlotHtml;
    window.nvrSlotHtml = function(d, i, arr){
      var h = origSlot(d);
      var tb = nvrTb(d.capacity), m = shelfMode(arr);
      if(tb && m && tb !== m && (d.level === "ok" || d.level === "info")){
        h = h.replace('class="nvr-slot ', 'class="nvr-slot nvx-odd ')
             .replace(/title="([^"]*)"/, function(_, t){ return 'title="' + t + ' — ёмкость отличается от остальных дисков (обычно ' + m + ' ТБ)"'; });
      }
      return h;
    };
  }

  /* Проблемный регистратор: нет связи, отклонение по дискам/архиву, камеры без записи */
  function problem(s){
    if(!s.enabled) return false;
    if(!s.online || Number(s.disks_bad) > 0) return true;
    if(((s.cameras || {}).norec || []).length) return true;
    var a = s.archive || {}; if(a.min != null && nvrArchCls(a.min)) return true;
    var iss = (typeof nvrData !== "undefined" && nvrData && nvrData.issues) || [];
    return iss.some(function(i){ return i.host === s.name && (i.level === "crit" || i.level === "warn"); });
  }
  /* Выбор раскрытия НЕ запоминаем между загрузками: живёт только в рамках открытой страницы */
  var OPEN = {};
  function saveOpen(){}
  function isOpen(s){ var p = problem(s), k = s.name + "|" + (p ? 1 : 0); return OPEN.hasOwnProperty(k) ? !!OPEN[k] : false; }
  function setOpen(name, v){
    var s = ((typeof nvrData !== "undefined" && nvrData && nvrData.servers) || []).filter(function(x){ return x.name === name; })[0];
    if(!s) return; OPEN[s.name + "|" + (problem(s) ? 1 : 0)] = !!v; saveOpen();
    var el = document.getElementById(slug(name)); if(el) el.classList.toggle("nvx-col", !v);
  }
  function maxFw(){
    var best = null, sv = (typeof nvrData !== "undefined" && nvrData && nvrData.servers) || [];
    sv.forEach(function(s){ if(s.firmware && (best === null || cmpFw(s.firmware, best) > 0)) best = s.firmware; });
    return best;
  }
  function cmpFw(a, b){
    var x = String(a).match(/\d+/g) || [], y = String(b).match(/\d+/g) || [];
    for(var i = 0; i < Math.max(x.length, y.length); i++){ var d = (Number(x[i]) || 0) - (Number(y[i]) || 0); if(d) return d; }
    return 0;
  }
  if(typeof window.nvrCardHtml === "function"){
    var origCard = window.nvrCardHtml;
    window.nvrCardHtml = function(s, issues){
      var h = origCard(s, issues), hd = nvrHeadHtml(s);
      var hd2 = hd.replace('<div class="nvr-head">', '<div class="nvr-head nvx-head" data-nm="' + esc(s.name) + '"">')
                  .replace(/<\/div>$/, '<span class="nvx-chev"><i class="ti ti-chevron-down"></i></span></div>').replace(' · <b class="nvr-warn">' + (Number((s.cameras||{}).offline)||0) + ' нет</b>', '');
      h = h.replace(hd, function(){ return hd2; });
      var mf = maxFw();
      if(mf && s.firmware && cmpFw(s.firmware, mf) < 0){
        var fw = '<span class="nvx-warn" title="Прошивка старее, чем на других регистраторах (' + esc(mf) + ')">прошивка ' + esc(s.firmware) + '</span>'; h = h.replace("прошивка " + esc(s.firmware), function(){ return fw; });
      }
      var op = '<div class="card nvr-card' + (isOpen(s) ? '' : ' nvx-col') + '" id="' + slug(s.name) + '">';
      return h.replace('<div class="card nvr-card">', function(){ return op; });
    };
  }
  /* Одна камера не на связи — сразу её имя и IP вместо «1 видеокамера» */
  if(typeof window.nvrOffCamsHtml === "function"){
    var origOff = window.nvrOffCamsHtml;
    window.nvrOffCamsHtml = function(s){
      var c = s.cameras || {}, _in = c.inactive;
      if(_in && _in.length) c.inactive = [];   /* категорию «числятся нерабочими» на странице не показываем */
      var h; try { h = origOff(s); } finally { if(_in && _in.length) c.inactive = _in; }
      var off = c.off || [];
      if(off.length === 1){
        var one = '<b class="nvr-warn">Не на связи: ' + esc(off[0].name || off[0].ip) + '</b>' + (off[0].ip ? ' <span class="nvx-ip">' + esc(off[0].ip) + '</span>' : '');
        h = h.replace('<b class="nvr-warn">Не на связи: ' + nvrCamsRu(1) + '</b>', function(){ return one; });
      }
      return h;
    };
  }
  /* Строки камер открывают карточку видеокамеры — если камера есть в реестре портала */
  function known(ip){ try { return !!ip && typeof allCameras !== "undefined" && (allCameras || []).some(function(c){ return c.ip === ip; }); } catch(e){ return false; } }
  function clickRow(h, x){ if(!known(x.ip)) return h; var a = '<div data-ip="' + esc(x.ip) + '" title="Открыть карточку видеокамеры" class="nvx-cam nvr-offrow'; return h.replace('<div class="nvr-offrow', function(){ return a; }); }
  ["nvrCamRow", "nvrRecRow"].forEach(function(fn){
    if(typeof window[fn] !== "function") return;
    var o = window[fn]; window[fn] = function(x){ return clickRow(o.apply(this, arguments), x); };
  });
  if(typeof window.nvrLegendHtml === "function"){
    var origLeg = window.nvrLegendHtml;
    window.nvrLegendHtml = function(){
      return origLeg().replace(/<\/div>$/, '<span class="nvx-all"><a href="#" data-all="1">развернуть все</a> · <a href="#" data-all="0">свернуть все</a></span></div>');
    };
  }

  function row(s){
    var c = s.cameras || {}, a = s.archive || {};
    var link;
    if(!s.enabled) link = '<span class="nvx-mut">выключен</span>';
    else if(!s.online) link = '<span class="nvx-bad">нет ответа</span>';
    else link = '<span class="nvx-ok">на связи</span>';
    var cams = c.total ? ('<span class="nvx-cc"><span class="nvx-n">' + (Number(c.online) || 0) + '</span><span class="nvx-of">из ' + c.total + '</span>'
             + '' + '</span>')
             : '<span class="nvx-mut">—</span>';
    var dOk = Number(s.disks_ok) || 0, dT = Number(s.disks_total) || 0, dB = Number(s.disks_bad) || 0;
    var disks = (s.online && dT) ? ('<span class="nvx-cc"><span class="nvx-n">' + dOk + '</span><span class="nvx-of">из ' + dT + '</span>'
              + '<span class="nvx-bar" aria-hidden="true"><i class="nvx-bar-ok" style="width:' + (dOk / dT * 100).toFixed(1) + '%"></i>'
              + (dB ? '<i class="nvx-bar-bad" style="width:' + (dB / dT * 100).toFixed(1) + '%"></i>' : '') + '</span>'
              + (dB ? '<span class="nvx-bad">' + dB + ' откл.</span>' : '') + '</span>') : '<span class="nvx-mut">—</span>';
    var cap = (s.online && s.capacity_text && s.capacity_text !== "—") ? esc(s.capacity_text) : '<span class="nvx-mut">—</span>';
    var ac = a.min != null ? nvrArchCls(a.min) : "";
    var arch = a.min != null ? '<span class="' + (ac.indexOf("bad") >= 0 ? "nvx-bad" : ac.indexOf("warn") >= 0 ? "nvx-warn" : "") + '">' + esc(a.min_text || nvrDaysRu(a.min)) + '</span>'
             : '<span class="nvx-mut">нет данных</span>';
    return '<tr data-to="' + slug(s.name) + '" data-nm="' + esc(s.name) + '"' + (problem(s) ? ' class="nvx-prob"' : '') + '>'
         + '<td class="nvx-nm">' + esc(shortName(s.name)) + '</td><td>' + link + '</td><td>' + cams + '</td><td>' + disks + '</td><td>' + cap + '</td><td>' + arch + '</td></tr>';
  }
  /* Строка статуса: те же цифры, что считала nvrSumHtml, плюс итог одной фразой */
  function statusHtml(d){
    var servers = (d && d.servers) || [];
    var camT = 0, camOn = 0, camOff = 0, dOk = 0, dT = 0, arch = null;
    servers.forEach(function(s){
      var c = s.cameras || {};
      camT += Number(c.total) || 0; camOn += Number(c.online) || 0; camOff += Number(c.offline) || 0;
      dOk += Number(s.disks_ok) || 0; dT += Number(s.disks_total) || 0;
      var a = (s.archive || {}).min; if(a != null && (arch === null || a < arch)) arch = a;
    });
    var iss = ((d && d.issues) || []).filter(function(i){ return i.level === "crit" || i.level === "warn"; });
    var down = servers.filter(function(s){ return s.enabled && !s.online; });
    var crit = down.length > 0;  /* авария — только если регистратор не на связи; прочее — предупреждение */
    var n = iss.length + down.length, lvl = crit ? "crit" : (n ? "warn" : "ok"), head;
    if(lvl === "ok") head = '<i class="ti ti-circle-check"></i> Всё в норме';
    else if(down.length === 1) head = '<i class="ti ti-alert-triangle"></i> Авария: видеорегистратор ' + esc(shortName(down[0].name)) + ' не отвечает';
    else if(down.length > 1) head = '<i class="ti ti-alert-triangle"></i> Авария: не отвечают видеорегистраторы — ' + down.length;
    else head = '<i class="ti ti-alert-triangle"></i> ' + (crit ? "Авария" : "Есть отклонения") + ': ' + n;
    var ac = arch != null ? nvrArchCls(arch) : "";
    var archCls = ac.indexOf("bad") >= 0 ? "nvx-bad" : ac.indexOf("warn") >= 0 ? "nvx-warn" : "";
    return '<div class="card nvx-st nvx-st-' + lvl + '">'
         + '<span class="nvx-st-h">' + head + '</span>'
         + '<span class="nvx-st-i">архив не короче <b class="' + archCls + '">' + (arch != null ? esc(nvrDaysRu(arch)) : "—") + '</b></span>'
         + '<span class="nvx-st-i">диски пишут <b>' + dOk + '</b> <span class="nvx-mut">из ' + dT + '</span>'
         + (dT - dOk > 0 ? ' <span class="nvx-mut">· ' + (dT - dOk) + ' ждут очереди</span>' : '') + '</span>'
         + '<span class="nvx-st-i">видеокамеры <b>' + camOn + '</b> <span class="nvx-mut">из ' + camT + '</span>'
         + '' + '</span>'
         + '<span class="nvx-st-r">' + (n ? '<span class="' + (crit ? "nvx-bad" : "nvx-warn") + '">отклонений: ' + n + ' — смотрите в карточках</span>' : 'отклонений нет') + '</span>'
         + '</div>';
  }
  if(typeof window.nvrSumHtml === "function"){
    var origSum = window.nvrSumHtml;
    window.nvrSumHtml = function(d){
      var servers = (d && d.servers) || [], h;
      try { h = statusHtml(d); } catch(e){ h = origSum(d); }
      if(servers.length < 2) return h;
      return h + '<div class="card nvx-tbl"><table><colgroup><col style="width:13%"><col style="width:13%"><col style="width:24%"><col style="width:22%"><col style="width:13%"><col style="width:15%"></colgroup><thead><tr><th>Регистратор</th><th>Связь</th><th>Видеокамеры на связи</th><th>Диски пишут</th><th>Ёмкость</th><th>Архив</th></tr></thead><tbody>'
           + servers.map(row).join("") + '</tbody></table></div>';
    };
  }
  function go(el){
    el.scrollIntoView({behavior: "smooth", block: "start"});
    el.classList.remove("nvx-flash"); void el.offsetWidth; el.classList.add("nvx-flash");
  }
  document.addEventListener("click", function(e){
    if(!e.target.closest) return;
    var all = e.target.closest(".nvx-all a[data-all]");
    if(all){ e.preventDefault(); var v = all.getAttribute("data-all") === "1";
      ((typeof nvrData !== "undefined" && nvrData && nvrData.servers) || []).forEach(function(s){ setOpen(s.name, v); }); return; }
    var cam = e.target.closest("#page-nvr .nvx-cam[data-ip]");
    if(cam){ if(typeof openCameraCard === "function") openCameraCard(cam.getAttribute("data-ip")); return; }
    var hd = e.target.closest("#page-nvr .nvx-head");
    if(hd){ var card = hd.closest(".nvr-card"); setOpen(hd.getAttribute("data-nm"), card.classList.contains("nvx-col")); return; }
    var tr = e.target.closest(".nvx-tbl tr[data-to]"); if(!tr) return;
    e.preventDefault();
    var el = document.getElementById(tr.getAttribute("data-to")); if(!el) return;
    setOpen(tr.getAttribute("data-nm"), true);
    if(e.target.closest(".nvx-offl")){
      var d = el.querySelector("details.nvr-offcams:not(.nvr-recbox)");
      if(d){ d.open = true; d.scrollIntoView({behavior: "smooth", block: "center"}); d.classList.remove("nvx-flash"); void d.offsetWidth; d.classList.add("nvx-flash"); return; }
    }
    go(el);
  });
})();
