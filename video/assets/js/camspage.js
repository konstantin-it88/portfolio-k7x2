/* CAMS-PAGE v1.2.2 (29.10.2026): подсказка поиска ставится при каждой отрисовке (в v1.2.1 не применялась).
   CAMS-PAGE v1.2.1 (29.10.2026): подсказка в поиске — «Поиск видеокамеры по названию или IP-адресу».
   CAMS-PAGE v1.2 (29.10.2026): панель фильтров — поиск слева во всю ширину с очисткой, подразделение своим меню
   (поиск по названию, счётчики, недоступные красным), под ними вкладки и «сброс фильтров». Системный select скрыт.
   CAMS-PAGE v1.1 (29.10.2026): без точек в «Состоянии», значок зелёный/красный и по нажатию открывает фото, у правой колонки стрелка сортировки слева,
   подразделение — как заведено, без выделения.
   CAMS-PAGE v1 (29.10.2026) — страница «Видеокамеры» в стиле Backup Center (редизайн видео, шаг 4).
   Подменяет window.renderCamerasPage своей версией: вкладки-фильтры со счётчиками, колонка «Простой / отклик»,
   сортировка по заголовкам, подразделение «КОД — расшифровка». Фильтры, поиск, подразделения, карточка камеры,
   постраничный вывод — прежние (cameras.js не менялся). Данные те же: allCameras, camerasComments, camerasShops. */
(function(){
  if(typeof window.renderCamerasPage !== "function") return;
  var sortKey = "status", sortDir = 1;
  try { var sv = localStorage.getItem("camsSort"); if(sv){ sv = JSON.parse(sv); sortKey = sv.k || sortKey; sortDir = sv.d || 1; } } catch(e){}
  try { if(!localStorage.getItem("perPage_cameras")){ camerasPageSize = 50; var s0 = document.getElementById("camerasPerPage"); if(s0) s0.value = "50"; } } catch(e){}

  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]; }); }
  function mins(t){ if(!t) return 0; var m = 0, s = String(t), d = s.match(/(\d+)\s*д/), h = s.match(/(\d+)\s*ч/), n = s.match(/(\d+)\s*мин/);
    if(d) m += +d[1] * 1440; if(h) m += +h[1] * 60; if(n) m += +n[1]; return m; }
  function ipNum(ip){ return String(ip || "").split(".").reduce(function(a, x){ return a * 256 + (parseInt(x, 10) || 0); }, 0); }
  function up(c){ return String(c.status).toUpperCase() === "UP"; }
  function cm(){ try { return camerasComments || {}; } catch(e){ return {}; } }
  function sh(){ try { return camerasShops || {}; } catch(e){ return {}; } }
  function dept(t){
    t = String(t || ""); if(!t) return '<span class="cp-mu">—</span>';
    return esc(t);
  }
  var COLS = [["name","Видеокамера"],["ip","IP-адрес"],["status","Состояние"],["dept","Подразделение"],["metric","Простой / отклик"]];
  function header(){
    var h = document.querySelector("#page-cameras .cam-head-page"); if(!h) return;
    h.className = "cam-head-page cp-head";
    h.innerHTML = "<div></div>" + COLS.map(function(c){
      var on = c[0] === sortKey;
      var ic = '<i class="ti ' + (on ? (sortDir > 0 ? "ti-chevron-up" : "ti-chevron-down") : "ti-selector") + '"></i>';
      return '<div class="cp-sort' + (on ? " on" : "") + (c[0] === "metric" ? " r" : "") + '" data-k="' + c[0] + '">'
        + (c[0] === "metric" ? ic + ' ' + c[1] : c[1] + ' ' + ic) + '</div>';
    }).join("") + "<div></div>";
    h.querySelectorAll(".cp-sort").forEach(function(x){ x.addEventListener("click", function(){
      var k = x.getAttribute("data-k"); if(k === sortKey) sortDir = -sortDir; else { sortKey = k; sortDir = 1; }
      try { localStorage.setItem("camsSort", JSON.stringify({k:sortKey, d:sortDir})); } catch(e){}
      window.renderCamerasPage();
    }); });
  }
  function cmp(a, b){
    var r = 0;
    if(sortKey === "name") r = String(a.name || "").localeCompare(String(b.name || ""), "ru", {numeric:true});
    else if(sortKey === "ip") r = ipNum(a.ip) - ipNum(b.ip);
    else if(sortKey === "dept") r = String(sh()[a.ip] || "яяя").localeCompare(String(sh()[b.ip] || "яяя"), "ru");
    else if(sortKey === "metric"){
      var ua = up(a), ub = up(b);
      if(ua !== ub) r = ua ? 1 : -1;
      else r = ua ? (Number(a.ping_ms) || 0) - (Number(b.ping_ms) || 0) : mins(b.duration) - mins(a.duration);
    } else {
      var sa = up(a) ? 1 : 0, sb = up(b) ? 1 : 0; r = sa - sb;
      if(!r) r = !up(a) ? mins(b.duration) - mins(a.duration) : String(a.name || "").localeCompare(String(b.name || ""), "ru", {numeric:true});
      return r * sortDir;
    }
    return r * sortDir;
  }
  function tabs(base){
    var n = { all: base.length, up: 0, down: 0, comment: 0 }, C = cm();
    base.forEach(function(c){ if(up(c)) n.up++; else n.down++; if(C[c.ip]) n.comment++; });
    document.querySelectorAll("#camerasFilters .pill[data-cfilter]").forEach(function(p){
      var k = p.getAttribute("data-cfilter"), b = p.querySelector(".cp-n");
      if(!b){ b = document.createElement("b"); b.className = "cp-n"; p.appendChild(b); }
      b.textContent = n[k] != null ? n[k] : "";
    });
  }
  window.renderCamerasPage = function(){
    var box = document.getElementById("camerasList"); if(!box) return;
    layout(); header();
    var C = cm(), S = sh(), q = "", f = "all", shop = "";
    try { q = camerasSearch || ""; f = camerasFilter || "all"; shop = camerasShopFilterValue || ""; } catch(e){}
    var base = (window.allCameras || []).filter(function(c){
      if(shop && S[c.ip] !== shop) return false;
      if(q && String(c.name).toLowerCase().indexOf(q) < 0 && String(c.ip).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
    tabs(base);
    var rows = base.filter(function(c){
      if(f === "up") return up(c); if(f === "down") return !up(c); if(f === "comment") return !!C[c.ip]; return true;
    }).sort(cmp);
    var cnt = document.getElementById("camerasCount"); if(cnt) cnt.textContent = rows.length + " " + (typeof pluralCameras === "function" ? pluralCameras(rows.length) : "");
    if(!rows.length){ box.innerHTML = '<div class="empty-note">Нет видеокамер для отображения</div>'; renderPageNums && renderPageNums(1, 1, "camerasPageNums", "goToCamerasPage"); var pi0 = document.getElementById("camerasPageInfo"); if(pi0) pi0.textContent = ""; return; }
    var size = 50; try { size = camerasPageSize; } catch(e){}
    var total = size === Infinity ? 1 : Math.max(1, Math.ceil(rows.length / size));
    try { if(camerasPage > total) camerasPage = total; if(camerasPage < 1) camerasPage = 1; } catch(e){}
    var pg = 1; try { pg = camerasPage; } catch(e){}
    var st = size === Infinity ? 0 : (pg - 1) * size, part = size === Infinity ? rows : rows.slice(st, st + size);
    if(typeof renderPageNums === "function") renderPageNums(pg, total, "camerasPageNums", "goToCamerasPage");
    var pi = document.getElementById("camerasPageInfo");
    if(pi) pi.textContent = size === Infinity ? "Показано все " + rows.length : "Показано " + (st + 1) + "–" + Math.min(st + size, rows.length) + " из " + rows.length;
    var pb = document.getElementById("camerasPrevBtn"), nb = document.getElementById("camerasNextBtn");
    if(pb) pb.disabled = pg <= 1; if(nb) nb.disabled = pg >= total;
    box.innerHTML = part.map(function(c){
      var u = up(c), com = C[c.ip], m = mins(c.duration);
      var metric = u ? (c.ping_ms != null ? String(c.ping_ms).replace(".", ",") + " мс" : "—") : esc(c.duration || "—");
      return '<div class="cam-row cam-row-page cam-clickable cp-row" onclick="openCameraCard(\'' + esc(c.ip) + '\')">'
        + '<div class="cp-ico ' + (u ? "up" : "down") + '" title="Фото видеокамеры" onclick="event.stopPropagation();if(typeof openCameraPhotoLightbox===\'function\')openCameraPhotoLightbox(\'' + esc(c.ip) + '\')"><i class="ti ti-camera"></i></div>'
        + '<div class="cp-namecol"><div class="cp-name">' + esc(c.name) + (com ? ' <i class="ti ti-alert-triangle cp-warn" title="' + esc(com) + '"></i>' : '') + '</div>'
        + (com ? '<div class="cp-com">' + esc(com) + '</div>' : '') + '</div>'
        + '<div class="cp-ip">' + esc(c.ip) + '</div>'
        + '<div class="cp-st ' + (u ? "up" : "down") + '">' + (u ? "Доступна" : "Недоступна") + '</div>'
        + '<div class="cp-dept">' + dept(S[c.ip]) + '</div>'
        + '<div class="cp-metric ' + (u ? "" : (m >= 15 ? "bad" : "warn")) + '">' + metric + '</div>'
        + '<div class="cp-chev"><i class="ti ti-chevron-right"></i></div></div>';
    }).join("");
  };
  var laid = false;
  function shopSel(){ return document.getElementById("camerasShopFilter"); }
  function shopVal(){ try { return camerasShopFilterValue || ""; } catch(e){ return ""; } }
  function shopStats(){
    var S = sh(), st = {}, all = window.allCameras || [];
    all.forEach(function(c){ var k = S[c.ip]; if(!k) return; st[k] = st[k] || {n:0, d:0}; st[k].n++; if(!up(c)) st[k].d++; });
    return { st: st, total: all.length, down: all.filter(function(c){ return !up(c); }).length };
  }
  function shopNames(){
    var sel = shopSel(), out = [];
    if(sel) [].forEach.call(sel.options, function(o){ if(o.value) out.push(o.value); });
    var st = shopStats().st; Object.keys(st).forEach(function(k){ if(out.indexOf(k) < 0) out.push(k); });
    return out;
  }
  var PH = "Поиск видеокамеры по названию или IP-адресу";
  function setPH(){ var i = document.getElementById("camerasSearchInput"); if(i && i.placeholder !== PH) i.placeholder = PH; }
  function deptLabel(){
    setPH();
    var b = document.getElementById("cpDeptBtn"); if(!b) return;
    var v = shopVal(), s = shopStats(), n = v ? ((s.st[v] || {}).n || 0) : s.total;
    b.innerHTML = '<i class="ti ti-building"></i><span class="cp-dl">' + esc(v || "Все подразделения") + '</span><span class="cp-dn">' + n + '</span><i class="ti ti-chevron-down cp-dc"></i>';
    b.classList.toggle("on", !!v);
    var r = document.getElementById("cpReset"); if(r){ var q = ""; try { q = camerasSearch || ""; } catch(e){} var f = "all"; try { f = camerasFilter; } catch(e){} r.style.visibility = (v || q || f !== "all") ? "visible" : "hidden"; }
    var x = document.getElementById("cpClear"), inp = document.getElementById("camerasSearchInput"); if(x && inp) x.style.display = inp.value ? "" : "none";
  }
  function pickShop(v){
    var sel = shopSel();
    if(sel){ if(![].some.call(sel.options, function(o){ return o.value === v; })){ var o = document.createElement("option"); o.value = v; o.textContent = v; sel.appendChild(o); } sel.value = v; }
    if(typeof onShopFilterChange === "function") onShopFilterChange(); else { try { camerasShopFilterValue = v; } catch(e){} window.renderCamerasPage(); }
    closeMenu();
  }
  function menuHtml(q){
    var s = shopStats(), v = shopVal(), names = shopNames(); q = (q || "").toLowerCase();
    var h = '<div class="cp-mi' + (!v ? " on" : "") + '" data-v=""><span>Все подразделения</span><span class="cp-mc">' + s.total + (s.down ? ' · <b class="cp-md">' + s.down + '</b>' : '') + '</span></div>';
    names.filter(function(n){ return !q || n.toLowerCase().indexOf(q) >= 0; }).forEach(function(n){
      var x = s.st[n] || {n:0, d:0};
      h += '<div class="cp-mi' + (n === v ? " on" : "") + '" data-v="' + esc(n) + '"><span>' + esc(n) + '</span><span class="cp-mc">' + x.n + (x.d ? ' · <b class="cp-md">' + x.d + '</b>' : '') + '</span></div>';
    });
    return h;
  }
  function openMenu(){
    var m = document.getElementById("cpDeptMenu"); if(!m) return;
    m.innerHTML = '<input type="text" class="cp-mq" placeholder="Найти подразделение…"><div class="cp-ml">' + menuHtml("") + '</div>';
    m.style.display = "block";
    var q = m.querySelector(".cp-mq"), l = m.querySelector(".cp-ml");
    q.addEventListener("input", function(){ l.innerHTML = menuHtml(q.value); });
    q.addEventListener("keydown", function(e){ if(e.key === "Escape") closeMenu(); if(e.key === "Enter"){ var f = l.querySelector(".cp-mi:not([data-v=''])") || l.querySelector(".cp-mi"); if(f) pickShop(f.getAttribute("data-v")); } });
    l.addEventListener("click", function(e){ var it = e.target.closest(".cp-mi"); if(it) pickShop(it.getAttribute("data-v")); });
    setTimeout(function(){ q.focus(); }, 0);
  }
  function closeMenu(){ var m = document.getElementById("cpDeptMenu"); if(m) m.style.display = "none"; }
  document.addEventListener("click", function(e){ var w = document.getElementById("cpDeptWrap"); if(w && !w.contains(e.target)) closeMenu(); });
  document.addEventListener("keydown", function(e){ if(e.key === "Escape") closeMenu(); });
  function layout(){
    if(laid){ deptLabel(); return; }
    var pc = document.getElementById("page-cameras"), fl = document.getElementById("camerasFilters"), list = document.getElementById("camerasList");
    if(!pc || !fl || !list) return;
    var tableCard = list.closest(".card"), fCard = fl.closest(".card");
    if(tableCard && fCard && tableCard !== fCard){ tableCard.insertBefore(fl, tableCard.firstChild); fCard.style.display = "none"; }
    var search = fl.querySelector(".search-input"), sel = shopSel();
    var r1 = document.createElement("div"); r1.className = "cp-tb1";
    var r2 = document.createElement("div"); r2.className = "cp-tb2";
    if(search){ r1.appendChild(search); var x = document.createElement("button"); x.type = "button"; x.id = "cpClear"; x.className = "cp-clear"; x.title = "Очистить"; x.innerHTML = '<i class="ti ti-x"></i>';
      x.addEventListener("click", function(){ var i = document.getElementById("camerasSearchInput"); if(i){ i.value = ""; if(typeof onCamerasSearch === "function") onCamerasSearch(); i.focus(); } }); search.appendChild(x);
      var inp = document.getElementById("camerasSearchInput"); if(inp){ inp.addEventListener("input", deptLabel); inp.placeholder = "Поиск видеокамеры по названию или IP-адресу"; } }
    var w = document.createElement("div"); w.id = "cpDeptWrap"; w.className = "cp-dept-wrap";
    w.innerHTML = '<button type="button" id="cpDeptBtn" class="cp-dept-btn"></button><div id="cpDeptMenu" class="cp-menu" style="display:none"></div>';
    r1.appendChild(w);
    w.querySelector("#cpDeptBtn").addEventListener("click", function(e){ e.stopPropagation(); var m = document.getElementById("cpDeptMenu"); if(m.style.display === "block") closeMenu(); else openMenu(); });
    [].slice.call(fl.querySelectorAll(".pill[data-cfilter]")).forEach(function(p){ r2.appendChild(p); });
    var rs = document.createElement("button"); rs.type = "button"; rs.id = "cpReset"; rs.className = "cp-reset"; rs.innerHTML = 'сброс фильтров <i class="ti ti-x"></i>';
    rs.addEventListener("click", function(){
      var i = document.getElementById("camerasSearchInput"); if(i) i.value = "";
      try { camerasSearch = ""; } catch(e){}
      var sl = shopSel(); if(sl) sl.value = "";
      try { camerasShopFilterValue = ""; } catch(e){}
      if(typeof setCamerasFilter === "function") setCamerasFilter("all"); else window.renderCamerasPage();
    });
    r2.appendChild(rs);
    if(sel) sel.style.display = "none";
    fl.insertBefore(r2, fl.firstChild); fl.insertBefore(r1, fl.firstChild);
    pc.classList.add("cp-on"); laid = true; deptLabel();
  }
})();
