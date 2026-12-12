/* REPORTS-PAGE v1.1 (2026-12-07) — «Отчёты»: кнопка «Скачать Excel» с обратной связью, как в Бэкапе:
   «Собираем файл…» (спиннер) → скачивание blob'ом → «✓ Файл скачан». Строку НЕ запоминаем: после
   перезагрузки страницы её нет (показывается только сразу после скачивания). Оверлей: ядро/index.php
   не трогаем (грабля 92); перехватываем клик по готовой ссылке. */
(function(){
  "use strict";
  function style(){
    if(document.getElementById("repx-style")) return;
    var s=document.createElement("style"); s.id="repx-style";
    s.textContent=".repx-spin{display:inline-block;animation:repx-rot .8s linear infinite}@keyframes repx-rot{to{transform:rotate(360deg)}}"
      +".repx-status{margin-top:10px;font-size:12.5px;color:var(--muted);min-height:16px;display:flex;align-items:center;gap:6px}";
    document.head.appendChild(s);
  }
  function wire(){
    var page=document.getElementById("page-reports"); if(!page) return;
    var link=page.querySelector('a.card-btn.primary[href*="videoip-report"]');
    if(!link || link.getAttribute("data-repx")) return;
    link.setAttribute("data-repx","1");
    style();
    var status=document.createElement("div"); status.className="repx-status";
    link.parentNode.insertBefore(status, link.nextSibling);
    var origHtml=link.innerHTML, busy=false;
    link.addEventListener("click", function(e){
      e.preventDefault();
      if(busy) return; busy=true;
      var url=link.getAttribute("href");
      link.style.pointerEvents="none"; link.style.opacity="0.75";
      link.innerHTML='<i class="ti ti-loader-2 repx-spin"></i> Собираем файл…';
      status.style.color="var(--muted)"; status.innerHTML="";
      fetch(url, {credentials:"same-origin"})
        .then(function(r){
          if(r.status===401){ location.href="../"; throw new Error("401"); }
          if(!r.ok) throw new Error("HTTP "+r.status);
          var fn="Otchet_Video_IP.xlsx", cd=r.headers.get("Content-Disposition")||"";
          var m=/filename="?([^";]+)"?/.exec(cd); if(m) fn=m[1];
          return r.blob().then(function(b){ return {b:b,fn:fn}; });
        })
        .then(function(o){
          var u=URL.createObjectURL(o.b), a=document.createElement("a");
          a.href=u; a.download=o.fn; document.body.appendChild(a); a.click();
          setTimeout(function(){ URL.revokeObjectURL(u); a.remove(); }, 2000);
          status.style.color="var(--green,#23c55d)";
          status.innerHTML='<i class="ti ti-circle-check"></i> Файл скачан';
        })
        .catch(function(err){
          if(String(err.message)!=="401"){ status.style.color="var(--red,#e5565c)"; status.innerHTML='<i class="ti ti-alert-circle"></i> Не удалось скачать, попробуйте ещё раз'; }
        })
        .then(function(){ busy=false; link.style.pointerEvents=""; link.style.opacity=""; link.innerHTML=origHtml; });
    });
  }
  if(document.readyState==="loading") document.addEventListener("DOMContentLoaded", wire); else wire();
  var n=document.querySelector('.nav-item[data-page="reports"]');
  if(n) n.addEventListener("click", function(){ setTimeout(wire,60); });
})();
