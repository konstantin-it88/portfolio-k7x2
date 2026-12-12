/* PAGE-FOOT v1 (29.10.2026) — подвал видеопортала: грамотные подписи и прижат к низу окна.
   Тексты состояния выставляет app.js (netOk/netFail): «работает/потеряна», «подключен/неизвестно».
   app.js не трогаем — подменяем слова на лету:
   - «Связь с сервером» видна только при потере связи (когда всё хорошо, это и так очевидно);
   - Zabbix: «подключен» → «подключён», «неизвестно» → «нет данных». */
(function(){
  var MAP = { "подключен": "подключён", "неизвестно": "нет данных" };
  function fix(){
    var c = document.getElementById("connState"), w = document.getElementById("pfConn");
    if(c && w){ var bad = c.textContent.trim() !== "работает"; w.style.display = bad ? "" : "none"; }
    var z = document.getElementById("zbxState");
    if(z){
      var t = z.textContent.trim();
      if(MAP[t]){ z.textContent = MAP[t]; t = MAP[t]; }
      z.classList.toggle("pf-bad", t === "нет данных");
    }
  }
  function init(){
    fix();
    if(typeof MutationObserver !== "function") return;
    var mo = new MutationObserver(fix);
    ["connState", "zbxState"].forEach(function(id){
      var e = document.getElementById(id); if(e) mo.observe(e, {childList: true, characterData: true, subtree: true});
    });
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
