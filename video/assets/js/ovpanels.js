/* OV-PANELS v3.11 (2026-12-07) — «Обзор»: кольцо «Общая доступность» без артефакта — зелёная
   рисуется полным кругом, красная (недоступные) — дугой поверх; пропорция точная, без «шипа». */
/* OV-PANELS v3.10 (2026-11-18) — «Обзор»: в шапке «Топ проблемных» справа только «за месяц»
   (число/пилюлю убрали). */
/* OV-PANELS v3.9 (2026-11-18) — «Обзор»: подпись пилюли «Топ проблемных» «N видеокамер» → «ниже 97%: N»
   (поясняет, что ядро считает камеры с аптаймом <97%). Только текст из оверлея, ядро не трогаем. */
/* OV-PANELS v3.8 (2026-11-18) — «Обзор»: цвет цифр «Ср. длительность падения» = var(--orange)
   (#f59e0b), как «простой» в списке «Недоступны сейчас» (было глуше #e3b341). Правка цвета. */
/* OV-PANELS v3.7 (2026-11-06) — «Обзор»: кольцо как старое — больше диаметр (200) и тоньше дуга (23, R=82),
   отношение толщины к радиусу ≈0.28. Остальное как в v3.6.
/* OV-PANELS v3.6 (2026-11-06) — «Обзор»: блоки «Общая доступность» и «Статистика» симметричны — строки
   сверху (линии совпадают), у обоих внизу строка-итог с линией одинаковой высоты, прижата к низу и на
   одном уровне; «Подробнее» — в правой части нижней строки. Остальное как в v3.5.
/* OV-PANELS v3.5 (2026-11-06) — «Обзор»: разделители легенды и «Статистики» выровнены — одинаковая высота
   строк (54px) и общий старт; под «Всего видеокамер» добавлена линия. Остальное как в v3.4.
/* OV-PANELS v3.4 (2026-11-06) — «Обзор»: текст внутри кольца («доступны сейчас» и %) белый и подогнан
   по размеру, чтобы не задевать толстое кольцо. Остальное как в v3.3.
/* OV-PANELS v3.3 (2026-11-06) — «Обзор»: красная доля кольца начинается ровно сверху (12 ч) и равна
   точной пропорции недоступных (без минимума), зелёная — остаток. Остальное как в v3.2.
/* OV-PANELS v3.2 (2026-11-06) — «Обзор»: кольцо «как было» — зелёный #23c55d, текст внутри белый,
   красная доля реальной (тонкой) пропорции. Остальное как в v3.1.
/* OV-PANELS v3.1 (2026-11-06) — «Обзор»: когда все камеры на связи, «Недоступны сейчас» скрывается,
   а «Последние события» растягиваются на всю ширину (+ колонка IP-адрес, до 8 строк). Появились
   недоступные — возвращаются две колонки. Остальное как в v3.0 (толстое двухцветное кольцо).
/* OV-PANELS v3.0 (2026-11-06) — «Обзор»: кольцо «Общая доступность» сделано толще (дуга 24), как было.
/* OV-PANELS v2.9 (2026-11-05) — кольцо крупнее (184px), легенда —
   единая типографика со «Статистикой» (цифры 23px, одинаковые строки), «Дольше всех не работает»
   при 100% показывает «все на связи». Остальное как в v2.8 (двухцветное кольцо, выравнивание).
/* OV-PANELS v2.8 (2026-11-05) — «Обзор»: кольцо «Общая доступность» двухцветное (зелёная дуга —
   доступные, красная — недоступные, с минимальной видимой толщиной при сбоях) и толще; колонки
   верхнего и нижнего рядов выровнены в единую сетку 1.5:1; цифры «Статистики» крупнее.
   OV-PANELS v2.7 (2026-11-05) — кольцо толще, значок статуса убран,
   цифры «Статистики» покрашены по id (Средняя — зелёная, длительность — янтарная, между сбоями —
   синяя) из оверлея, без правки ядра. Остальное как в v2.6.
   v2.6 — карточка «Общая доступность» упрощена:
   только кольцо (доступны сейчас) + кликабельная легенда + строка «за сутки».
   Убраны: мини-график «Доступность по дням», стрелка «к среднему», переключатель периода
   (период относится к «Статистике», а «сейчас» от него не зависит). «Дольше всех не работает»
   в «Статистике» оставлена. Порядок «Обзора»: сверху кольцо + «Статистика», ниже списки.
   Правится ТОЛЬКО этот оверлей; app.js/cameras.js не трогаем (грабля 92).
   v2.5 — компактное кольцо + мини-тренд (отменён по просьбе оператора 05.11.2026).
   v2.4 — кольцо вместо «Доступности по дням» + перестановка блоков.
   v2.3.2 / v2.3 / v2.2 / v2 (29.10.2026) — редизайн «Обзора» под Backup Center. */
(function(){
  function el(id){ return document.getElementById(id); }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]; }); }
  function mins(t){ if(!t) return 0; var m = 0, d = String(t).match(/(\d+)\s*д/), h = String(t).match(/(\d+)\s*ч/), n = String(t).match(/(\d+)\s*мин/);
    if(d) m += +d[1] * 1440; if(h) m += +h[1] * 60; if(n) m += +n[1]; return m; }
  function cams(){ try { if(typeof allCameras !== "undefined" && allCameras && allCameras.length) return allCameras; } catch(e){} return window.allCameras || []; }
  function isDown(c){ return String(c.status).toUpperCase() === "DOWN"; }
  function soloMode(){ var l = cams(); return l.length > 0 && !l.some(isDown); }
  function lvl(v){ return v >= 99 ? "ok" : (v >= 97 ? "warn" : "bad"); }
  function pcTxt(v){ return (v >= 99.95 ? "100" : v.toFixed(1).replace(".", ",")) + "%"; }
  function card(id, title, tag, link){
    var c = document.createElement("div"); c.className = "card ovx-card"; c.id = id;
    c.innerHTML = '<div class="panel-head ovx-head"><span>' + title + (tag ? ' <span class="ovx-tag">' + tag + '</span>' : '') + '</span>'
      + (link ? '<a href="#" class="ovx-link">' + link + '</a>' : '') + '</div><div class="ovx-body"></div>';
    return c;
  }
  function showDown(e){ if(e) e.preventDefault(); gotoFilter("DOWN"); }
  function gotoFilter(f){
    try { if(typeof setStatusFilter === "function") setStatusFilter(f); } catch(x){}
    var p = document.querySelector('#page-overview .pill[data-filter="' + f + '"]');
    if(p){ try { p.click(); } catch(x){} if(p.scrollIntoView) p.scrollIntoView({behavior:"smooth", block:"center"}); }
  }
  function goPage(page){ return function(e){ if(e) e.preventDefault(); var n = document.querySelector('.nav-item[data-page="' + page + '"]'); if(n) n.click(); }; }

  /* ---------- Недоступны сейчас ---------- */
  function renderDown(){
    var rowA = el("ovxRowA"); if(rowA) rowA.classList.toggle("ovx-solo", soloMode());
    try { renderEv(lastEv); } catch(e){}
    var b = document.querySelector("#ovxDown .ovx-body"); if(!b) return;
    var list = cams().filter(isDown).sort(function(a, z){ return mins(z.duration) - mins(a.duration); });
    var upd = el("updatedTime");
    function foot(link){ return '<div class="ovx-foot2">' + (link || '<span></span>') + '<span><i class="ti ti-clock"></i> обновлено в ' + esc(upd ? upd.textContent : "—") + ' · каждые 30 с</span></div>'; }
    if(!list.length){
      var total = parseInt((el("kpiTotal") || {}).textContent, 10);
      b.innerHTML = isNaN(total) ? '<div class="ovx-empty">Загрузка…</div>'
        : '<div class="ovx-rows"><div class="ovx-empty ok"><i class="ti ti-circle-check"></i> Все видеокамеры на связи</div></div>' + foot("");
      return;
    }
    var h = '<div class="ovx-row ovx-th ovx-c3"><span>Видеокамера</span><span>IP-адрес</span><span class="r">Простой</span></div>';
    list.slice(0, 5).forEach(function(c){
      var m = mins(c.duration);
      h += '<div class="ovx-row ovx-c3 ovx-click" data-ip="' + esc(c.ip) + '"><span class="ovx-name">' + esc(c.name || c.ip) + '</span>'
        + '<span class="ovx-ip">' + esc(c.ip) + '</span><span class="r ' + (m >= 15 ? "bad" : "warn") + '">' + esc(c.duration || "—") + '</span></div>';
    });
    b.innerHTML = '<div class="ovx-rows">' + h + '</div>' + foot('<a href="#" class="ovx-alldown">' + (list.length > 5 ? 'ещё ' + (list.length - 5) + ' — показать все' : 'показать в таблице') + '</a>');
    b.querySelectorAll(".ovx-click").forEach(function(r){ r.addEventListener("click", function(){ if(typeof openCameraCard === "function") openCameraCard(r.getAttribute("data-ip")); }); });
    var a = b.querySelector(".ovx-alldown"); if(a) a.addEventListener("click", showDown);
  }

  /* ---------- Общая доступность (кольцо + легенда, без графика) ---------- */
  function ovrStyle(){
    if(document.getElementById("ovr-style")) return;
    var s = document.createElement("style"); s.id = "ovr-style";
    s.textContent =
      /* колонки верх/низ — единая сетка, вертикальный разрыв одной линией */
      "#page-overview .ovx-grid2{grid-template-columns:1.5fr 1fr!important}"
      /* цвета и крупный размер значений «Статистики» (ядро, строки с id) — из оверлея */
      + "#statAvailability{color:#23c55d!important;font-size:23px!important}"
      + "#statIncidents{color:var(--text,#e7edf3)!important;font-size:23px!important}"
      + "#statAvgDown{color:var(--orange)!important;font-size:23px!important}"
      + "#statMtbf{color:#5b8cff!important;font-size:23px!important}"
      + ".ovr-wrap{display:grid;grid-template-columns:auto 1fr;gap:28px;align-items:start;padding:0}"
      + ".ovr-ringcell{display:flex;flex-direction:column;align-items:center;align-self:center}"
      + ".ovr-ring{position:relative;width:200px;height:200px;flex:none;margin:0 auto}"
      + ".ovr-ring svg{transform:rotate(-90deg)}"
      + ".ovr-track{stroke:rgba(130,145,165,.2)}"
      + ".ovr-arc.ok{stroke:#23c55d}.ovr-arc.warn{stroke:#e3b341}.ovr-arc.bad{stroke:#e5565c}"
      + ".ovr-ctr{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center}"
      + ".ovr-cap{font-size:12px;color:#fff;opacity:.85;white-space:nowrap}"
      + ".ovr-pct{font-size:36px;font-weight:600;margin-top:2px;color:#fff;white-space:nowrap}"
      + ".ovr-legend{display:flex;flex-direction:column;gap:0}"
      + ".ovr-lrow{display:flex;justify-content:space-between;align-items:center;height:52px;padding:0 10px;border-radius:8px;cursor:pointer;border-bottom:1px solid var(--border,#1f2c3b)}"
      + "#ovxOverall .ovr-lrow:last-child{border-bottom:none}"
      + ".ovr-lrow:hover{background:rgba(130,145,165,.1)}"
      + "#ovxOverall .ovx-head{margin-bottom:12px}"
      + "#statsPanelTitle{margin-bottom:12px!important}"
      + "#page-overview .stat-block{min-height:52px!important;padding-top:0!important;padding-bottom:0!important;display:flex!important;align-items:center!important}"
      + ".ovr-lrow .l{display:flex;align-items:center;gap:11px;font-size:14px;opacity:.75}"
      + ".ovr-rt{display:flex;align-items:center;gap:8px}"
      + ".ovr-lrow b{font-size:23px;font-weight:600;line-height:1}"
      + ".ovr-lrow b.ok{color:#23c55d}.ovr-lrow b.bad{color:#e5565c}.ovr-lrow b.all{color:var(--text,#e7edf3)}"
      + ".ovr-chev{font-size:14px;opacity:.45}.ovr-lrow:hover .ovr-chev{opacity:.9}"
      + ".ovr-dot{display:inline-block;width:10px;height:10px;border-radius:50%}"
      + ".ovr-dot.ok{background:#23c55d}.ovr-dot.bad{background:#e5565c}.ovr-dot.all{background:#5b8cff}"
      + ".ovr-daily b{color:var(--text,#e7edf3);font-weight:600}"
      + ".ovr-worst{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:46px;margin-top:auto;padding:0;border-top:1px solid var(--border,#1f2c3b)}"
      + ".ovr-worst .ovr-wtext{font-size:13px;color:var(--text-muted,#8a97a6);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}"
      + ".ovr-worst .ovr-wtext b{color:var(--text,#e7edf3);font-weight:600}"
      + ".ovr-worst .ovr-wlink{font-size:12px;color:#5b8cff;text-decoration:none;white-space:nowrap;flex:none}"
      + "#page-overview .ovx-statcard{display:flex;flex-direction:column}"
      + "#page-overview .ovx-statcard .stat-btn{display:none!important}"
      + "#ovxOverall{display:flex;flex-direction:column}"
      + "#ovxOverall .ovx-body{flex:1;display:flex;flex-direction:column}"
      + "#ovxOverall .ovr-wrap{flex:1}"
      + "#ovxOverall .ovx-foot2{margin-top:auto;min-height:46px;align-items:center}"
      + "#ovxOverall .ovx-foot2>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}"
      + "#page-overview #ovxRowA.ovx-solo{grid-template-columns:1fr!important}"
      + "#ovxRowA.ovx-solo #ovxDown{display:none!important}"
      + "#ovxEv .ovx-row.ovx-c4{display:grid;grid-template-columns:1.6fr 1.1fr 1fr auto;gap:14px}"
      + "@media(max-width:720px){.ovr-wrap{grid-template-columns:1fr;gap:16px}}";
    document.head.appendChild(s);
  }
  function worst(){ var l = cams().filter(isDown).sort(function(a, z){ return mins(z.duration) - mins(a.duration); }); return l[0]; }
  function syncStats(){
    var sa = el("statAvailability"); var cardEl = sa ? sa.closest(".card") : null; if(!cardEl) return;
    var w = worst(), row = cardEl.querySelector(".ovr-worst");
    if(!row){ row = document.createElement("div"); row.className = "ovr-worst"; cardEl.appendChild(row); }
    row.innerHTML = '<span class="ovr-wtext">Дольше всех не работает: <b>' + (w ? esc(w.name || w.ip) + ' · ' + esc(w.duration || "—") : 'все на связи') + '</b></span>'
      + '<a href="#" class="ovr-wlink">Подробнее →</a>';
    var wl = row.querySelector(".ovr-wlink"); if(wl) wl.addEventListener("click", goPage("stats"));
  }
  var dailyCounts = null;
  function renderOverall(){
    var b = document.querySelector("#ovxOverall .ovx-body"); if(!b) return;
    var list = cams(), total = list.length, downN = list.filter(isDown).length, up = total - downN;
    if(!total){ b.innerHTML = '<div class="ovx-empty">Загрузка…</div>'; return; }
    var pct = up / total * 100, cls = lvl(pct);
    var R = 82, SW = 23, C = 2 * Math.PI * R;
    /* двухцветное кольцо: зелёная дуга — доступные, красная — недоступные (мин. видимая при сбоях) */
    /* точная пропорция, без минимума; красная начинается ровно сверху (12 ч), зелёная — остаток */
    var rLen = downN > 0 ? downN / total * C : 0;
    var gLen = C - rLen;
    var ringSvg = '<svg width="200" height="200" viewBox="0 0 200 200">'
      + '<circle class="ovr-track" cx="100" cy="100" r="' + R + '" fill="none" stroke-width="' + SW + '"/>'
      + '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="#23c55d" stroke-width="' + SW + '"/>'
      + (rLen > 0 ? '<circle cx="100" cy="100" r="' + R + '" fill="none" stroke="#e5565c" stroke-width="' + SW + '" stroke-dasharray="' + rLen.toFixed(2) + ' ' + (C - rLen).toFixed(2) + '" stroke-dashoffset="0"/>' : '')
      + '</svg>';
    var dc = dailyCounts;
    var daily = dc ? ('За сутки: упало <b>' + dc.down + '</b> · восстановлено <b>' + dc.up + '</b>' + (dc.flap ? ' · короткие сбои <b>' + dc.flap + '</b>' : '')) : 'За сутки: загрузка…';
    var upd = el("updatedTime");
    function lrow(f, dot, label, val){
      return '<div class="ovr-lrow" data-f="' + f + '"><span class="l"><span class="ovr-dot ' + dot + '"></span>' + label + '</span>'
        + '<span class="ovr-rt"><b class="' + dot + '">' + val + '</b><span class="ovr-chev">›</span></span></div>';
    }
    b.innerHTML = '<div class="ovr-wrap">'
      + '<div class="ovr-ringcell"><div class="ovr-ring">' + ringSvg
      +   '<div class="ovr-ctr"><div class="ovr-cap">доступны сейчас</div><div class="ovr-pct">' + pcTxt(pct) + '</div></div></div></div>'
      + '<div class="ovr-legend">'
      +   lrow("UP", "ok", "Доступные видеокамеры", up)
      +   lrow("DOWN", "bad", "Недоступные видеокамеры", downN)
      +   lrow("ALL", "all", "Всего видеокамер", total)
      + '</div>'
      + '</div>'
      + '<div class="ovx-foot2"><span class="ovr-daily">' + daily + '</span><span><i class="ti ti-clock"></i> обновлено в ' + esc(upd ? upd.textContent : "—") + ' · каждые 30 с</span></div>';
    b.querySelectorAll(".ovr-lrow[data-f]").forEach(function(r){ r.addEventListener("click", function(){ gotoFilter(r.getAttribute("data-f")); }); });
    syncStats();
  }
  function loadDaily(){
    fetch("api.php?endpoint=events&limit=500", {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(d){
      var cut = Date.now() - 86400000, c = {down:0, up:0, flap:0};
      (d.events || []).forEach(function(e){
        var m = String(e.time || "").match(/(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/); if(!m) return;
        if(new Date(+m[1], +m[2]-1, +m[3], +m[4], +m[5]).getTime() < cut) return;
        if(e.flap) c.flap++; else if(String(e.type).toUpperCase() === "DOWN") c.down++; else c.up++;
      });
      dailyCounts = c; try { renderOverall(); } catch(x){}
    }).catch(function(){});
  }

  /* ---------- Последние события (узкий / широкий режим) ---------- */
  var lastEv = null;
  function renderEv(all){
    var b = document.querySelector("#ovxEv .ovx-body"); if(!b || !all) return;
    var solo = soloMode(), ev = all.slice(0, solo ? 8 : 5), c = solo ? "ovx-c4" : "ovx-c3";
    if(!ev.length){ b.innerHTML = '<div class="ovx-empty">Событий пока нет</div>'; return; }
    var h = solo
      ? '<div class="ovx-row ovx-th ' + c + '"><span>Видеокамера</span><span>IP-адрес</span><span>Событие</span><span class="r">Время</span></div>'
      : '<div class="ovx-row ovx-th ' + c + '"><span>Видеокамера</span><span>Событие</span><span class="r">Время</span></div>';
    ev.forEach(function(e){
      var down = String(e.type).toUpperCase() === "DOWN", t = String(e.time || ""), tm = (t.split(" ")[1] || t).slice(0, 5);
      var day = (t.split(" ")[0] || ""), n = new Date(), today = n.getFullYear() + "-" + ("0" + (n.getMonth() + 1)).slice(-2) + "-" + ("0" + n.getDate()).slice(-2);
      var dm = day.match(/(\d{4})-(\d{2})-(\d{2})/);
      var evCell = '<span class="' + (down ? "bad" : "ok") + '"><i class="ti ti-arrow-' + (down ? "down" : "up") + '"></i>' + (down ? "недоступна" : "на связи") + '</span>';
      var timeCell = '<span class="r ovx-time">' + (dm && day !== today ? dm[3] + "." + dm[2] + " " : "") + esc(tm) + '</span>';
      h += '<div class="ovx-row ' + c + (e.ip ? ' ovx-click" data-ip="' + esc(e.ip) : '') + '"><span class="ovx-name">' + esc(e.name || e.ip) + '</span>'
        + (solo ? '<span class="ovx-ip">' + esc(e.ip || "") + '</span>' : '') + evCell + timeCell + '</div>';
    });
    b.innerHTML = '<div class="ovx-rows">' + h + '</div><div class="ovx-foot2"><a href="#" class="ovx-allev">показать все события</a><span><i class="ti ti-clock"></i> обновляется каждую минуту</span></div>';
    b.querySelectorAll(".ovx-click").forEach(function(r){ r.addEventListener("click", function(){ if(typeof openCameraCard === "function") openCameraCard(r.getAttribute("data-ip")); }); });
    var a = b.querySelector(".ovx-allev"); if(a) a.addEventListener("click", goPage("events"));
  }
  function loadEv(){
    fetch("api.php?endpoint=events&limit=20", {cache:"no-store"}).then(function(r){ return r.json(); }).then(function(d){
      lastEv = (d.events || []).filter(function(e){ return !e.flap; });
      renderEv(lastEv);
    }).catch(function(){ var b = document.querySelector("#ovxEv .ovx-body"); if(b && !lastEv) b.innerHTML = '<div class="ovx-empty">Ошибка загрузки</div>'; });
  }

  /* ---------- таблица «Состояние видеокамер» — счётчики на вкладках и подписи колонок ---------- */
  function tableCounts(){
    var inp = document.getElementById("search"), q = inp ? inp.value.toLowerCase().trim() : "", C = window.camerasComments || {};
    try { if(typeof camerasComments !== "undefined" && camerasComments) C = camerasComments; } catch(e){}
    var base = cams().filter(function(c){ return !q || String(c.name || "").toLowerCase().indexOf(q) >= 0 || String(c.ip || "").toLowerCase().indexOf(q) >= 0; });
    var n = { ALL: base.length, UP: 0, DOWN: 0, COMMENT: 0 };
    base.forEach(function(c){ if(String(c.status).toUpperCase() === "UP") n.UP++; else n.DOWN++; if(C[c.ip]) n.COMMENT++; });
    document.querySelectorAll('#page-overview .pill[data-filter]').forEach(function(p){
      var b = p.querySelector(".cp-n"); if(!b){ b = document.createElement("b"); b.className = "cp-n"; p.appendChild(b); }
      var k = p.getAttribute("data-filter"); b.textContent = n[k] != null ? n[k] : "";
    });
  }
  function tableHead(){
    var h = document.querySelector("#page-overview .cam-head"); if(!h || h.getAttribute("data-ovt")) return;
    var d = h.children; if(d.length >= 6){ d[3].textContent = "Состояние"; d[4].textContent = "Проверка"; d[5].textContent = "Простой / отклик"; }
    h.setAttribute("data-ovt", "1");
    var si = document.getElementById("search"); if(si) si.placeholder = "Поиск видеокамеры по названию или IP-адресу";
    var fl = si ? si.closest(".filters") : null, box = si ? si.closest(".search-input") : null;
    if(fl && box && !fl.querySelector(".ovt-tb1")){
      var r1 = document.createElement("div"); r1.className = "ovt-tb1";
      var r2 = document.createElement("div"); r2.className = "ovt-tb2";
      r1.appendChild(box);
      var x = document.createElement("button"); x.type = "button"; x.className = "ovt-clear"; x.title = "Очистить"; x.innerHTML = '<i class="ti ti-x"></i>'; x.style.display = "none";
      x.addEventListener("click", function(){ si.value = ""; x.style.display = "none"; if(typeof onSearchInput === "function") onSearchInput(); si.focus(); });
      si.addEventListener("input", function(){ x.style.display = si.value ? "" : "none"; });
      box.appendChild(x);
      [].slice.call(fl.querySelectorAll(".pill[data-filter]")).forEach(function(p){ r2.appendChild(p); });
      fl.insertBefore(r2, fl.firstChild); fl.insertBefore(r1, fl.firstChild); fl.classList.add("ovt-on");
    }
  }
  if(typeof window.renderCameraList === "function"){
    var origRCL = window.renderCameraList;
    window.renderCameraList = function(){ var r = origRCL.apply(this, arguments); try { tableHead(); tableCounts(); } catch(e){} return r; };
  }
  var t = null; function soon(){ if(t) clearTimeout(t); t = setTimeout(function(){ renderDown(); renderOverall(); }, 80); }
  function start(){
    var po = el("page-overview"), st = el("ovStatus"); if(!po || !st || el("ovxRowA")) return;
    var statCard = el("statAvailability") ? el("statAvailability").closest(".card") : null;
    if(statCard) statCard.classList.add("ovx-statcard");
    var rowA = document.createElement("div"); rowA.className = "ovx-grid2"; rowA.id = "ovxRowA";
    var rowB = document.createElement("div"); rowB.className = "ovx-grid2 ovx-wide"; rowB.id = "ovxRowB";
    var cDown = card("ovxDown", "Недоступны сейчас", "ZABBIX", "Все →");
    var cEv = card("ovxEv", "Последние события", "ZABBIX", "Все →");
    var cOverall = card("ovxOverall", "Общая доступность", "", "");
    rowA.appendChild(cDown); rowA.appendChild(cEv);
    rowB.appendChild(cOverall); if(statCard) rowB.appendChild(statCard);
    ovrStyle();
    /* порядок: сверху кольцо + «Статистика» (rowB), ниже списки (rowA) */
    st.parentNode.insertBefore(rowA, st.nextSibling); st.parentNode.insertBefore(rowB, st.nextSibling);
    po.classList.add("ovx-on");
    cDown.querySelector(".ovx-link").addEventListener("click", showDown);
    cEv.querySelector(".ovx-link").addEventListener("click", goPage("events"));
    ["kpiTotal", "kpiDown", "updatedTime"].forEach(function(id){ var e = el(id); if(e) new MutationObserver(soon).observe(e, {childList:true, characterData:true, subtree:true}); });
    ["statAvailability", "statIncidents"].forEach(function(id){ var e = el(id); if(e) new MutationObserver(function(){ try { renderOverall(); } catch(x){} }).observe(e, {childList:true, characterData:true}); });
    renderDown(); renderOverall(); try { tableHead(); tableCounts(); } catch(e){}
    loadEv(); setInterval(loadEv, 60000);
    loadDaily(); setInterval(loadDaily, 60000);
  }
  /* ---------- «Топ проблемных»: вместо красной пилюли «N видеокамер» — обычный цветной текст «ниже 97%: N» ---------- */
  function ovtopMeta(){
    var m = el("topMeta"); if(!m) return;
    if(m.innerHTML.indexOf("ниже 97%") >= 0) return;            /* уже переписано (переживает перерисовку ядра) */
    var b = m.querySelector(".badge-crit"); if(!b) return;       /* нет критичных -> «за месяц», не трогаем */
    var n = (b.textContent.match(/\d+/) || [])[0]; if(n == null) return;
    m.innerHTML = "за месяц";
  }
  (function(){ var m = el("topMeta"); if(m){ new MutationObserver(function(){ try { ovtopMeta(); } catch(e){} }).observe(m, {childList:true, subtree:true, characterData:true}); } try { ovtopMeta(); } catch(e){} })();
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
