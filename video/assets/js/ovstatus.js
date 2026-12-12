/* OV-STATUS v1.3 (2026-11-18): плашка «Обзора» считает недоступные из allCameras (строго status==="DOWN") —
   как кольцо «Общая доступность» и список «Недоступны сейчас», а НЕ из плитки #kpiDown. Ядро app.js
   кладёт в #kpiDown = всего − UP, поэтому туда попадают камеры в прочих статусах (отключённые и т.п.),
   и плашка показывала «Требуют внимания: 7» при 3 реально недоступных. Теперь источник единый. Если
   allCameras ещё не загружен — временно берём старые плитки. app.js/charts.js не трогаем (грабля 92).
   OV-STATUS v1.2 (2026-11-05): плашка без слова «в норме» и без чипа «недоступны».
   OV-STATUS v1.1 (29.10.2026): «видеосервер» → «видеорегистратор» в тексте аварии.
   OV-STATUS v1 (29.10.2026) — строка статуса «Обзора» в стиле Backup Center (редизайн видео, шаг 3).
   Уровни: ok — все на связи; norm — 1–4 недоступны (зелёный); warn — 5+ или больше 2%;
   crit — упал видеорегистратор или больше 10%. */
(function(){
  var WARN_N = 5, WARN_PCT = 2, CRIT_PCT = 10;
  function el(id){ return document.getElementById(id); }
  function num(id){ var e = el(id); var n = parseInt(e ? e.textContent : "", 10); return isNaN(n) ? null : n; }
  function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[c]; }); }
  function plural(n, a, b, c){ var m = n % 100, k = n % 10; if(m > 10 && m < 20) return c; if(k === 1) return a; if(k > 1 && k < 5) return b; return c; }
  function shortSrv(n){ return String(n || "").replace(/^VIDEOSERVER\s*/i, ""); }
  function pctText(p){ return p >= 99.95 ? "100%" : p.toFixed(1).replace(".", ",") + "%"; }
  function cams(){ try { if(typeof allCameras !== "undefined" && allCameras && allCameras.length) return allCameras; } catch(e){} return window.allCameras || []; }
  function isDown(c){ return String(c.status).toUpperCase() === "DOWN"; }
  function render(){
    var box = el("ovStatus"); if(!box) return;
    /* источник недоступных — тот же, что у кольца и списка: allCameras (status DOWN).
       пока allCameras не готов — откат на плитки ядра. */
    var list = cams();
    var total = list.length || num("kpiTotal") || 0;
    if(!total) return;
    var down = list.length ? list.filter(isDown).length : (num("kpiDown") || 0);
    var up = total - down;
    var pct = total ? up / total * 100 : 0, dpct = total ? down / total * 100 : 0;
    var srv = [].slice.call(document.querySelectorAll("#vsList .vs-item")).map(function(it){
      var n = it.querySelector(".vs-name"); return { name: n ? n.textContent : "", up: !!it.querySelector(".vs-dot.up") };
    });
    var srvDown = srv.filter(function(s){ return !s.up; });
    var lvl = "ok";
    if(srvDown.length || dpct > CRIT_PCT) lvl = "crit";
    else if(down >= WARN_N || dpct > WARN_PCT) lvl = "warn";
    else if(down > 0) lvl = "norm";

    var head;
    if(lvl === "crit"){
      head = '<i class="ti ti-alert-triangle"></i> ' + (srvDown.length === 1 ? "Авария: видеорегистратор " + esc(shortSrv(srvDown[0].name)) + " не отвечает"
           : srvDown.length > 1 ? "Авария: не отвечают видеорегистраторы — " + srvDown.length
           : "Авария: недоступно " + down + " " + plural(down, "видеокамера", "видеокамеры", "видеокамер"));
    } else if(lvl === "warn"){
      head = '<i class="ti ti-alert-circle"></i> Требуют внимания: ' + down;
    } else {
      head = '<i class="ti ti-shield-check"></i> Видеонаблюдение';
    }
    var h = '<span class="ovs-head ' + lvl + '">' + head + '</span><span class="ovs-sep"></span>'
          + '<span class="ovs-m"><b>' + up + '/' + total + '</b> <span>доступны · ' + pctText(pct) + '</span></span>';
    if((lvl === "warn" || lvl === "crit") && down > 0){
      var avg = el("kpiAvgDown");
      h += '<span class="ovs-m"><b class="ovs-amber">' + esc(avg ? avg.textContent : "—") + '</b> <span>средний простой</span></span>';
    }
    if(srv.length){
      h += '<span class="ovs-vs">Видеорегистраторы' + srv.map(function(s){
        return '<span><span class="ovs-dot' + (s.up ? "" : " down") + '"></span>' + esc(shortSrv(s.name)) + '</span>';
      }).join("") + '</span>';
    }
    box.innerHTML = h;
  }
  var t = null;
  function soon(){ if(t) clearTimeout(t); t = setTimeout(render, 60); }
  function start(){
    ["kpiTotal", "kpiUp", "kpiDown", "kpiAvgDown", "vsList"].forEach(function(id){
      var e = el(id); if(e) new MutationObserver(soon).observe(e, {childList:true, characterData:true, subtree:true});
    });
    render();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
