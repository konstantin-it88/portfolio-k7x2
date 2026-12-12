/* MAP-PAGE v1.1 (2026-12-07) — «Карта объекта»: кнопка «во весь экран»; штатная «Вписать в экран» скрыта
   (по просьбе оператора — две похожие иконки). Оверлей: ядро map.js не трогаем (грабля 92). Кнопка
   ставится в .map-toolbar после зума; Fullscreen API на #mapCanvasWrap; ядро переписывает innerHTML
   панели при каждом рендере — возвращаем кнопку и прячем «Вписать в экран» через MutationObserver;
   после входа/выхода — mapReset() (перевписать карту в новый размер). */
(function(){
  "use strict";
  var WRAP_ID = "mapCanvasWrap", BTN_ID = "mapFsBtn";
  function wrapEl(){ return document.getElementById(WRAP_ID); }
  function inFs(){ return !!(document.fullscreenElement || document.webkitFullscreenElement); }
  function reqFs(el){ var f = el.requestFullscreen || el.webkitRequestFullscreen || el.msRequestFullscreen; if(f) try { f.call(el); } catch(e){} }
  function exitFs(){ var f = document.exitFullscreen || document.webkitExitFullscreen || document.msExitFullscreen; if(f) try { f.call(document); } catch(e){} }
  function toggle(){ var w = wrapEl(); if(!w) return; if(inFs()) exitFs(); else reqFs(w); }
  function setIcon(){
    var b = document.getElementById(BTN_ID); if(!b) return;
    var fs = inFs();
    b.innerHTML = '<i class="ti ti-' + (fs ? "minimize" : "maximize") + '"></i>';
    b.title = fs ? "Выйти из полного экрана" : "На весь экран";
  }
  function addBtn(){
    var w = wrapEl(); if(!w) return;
    var tb = w.querySelector(".map-toolbar"); if(!tb) return;
    var fit = tb.querySelector('button[title="Вписать в экран"]');  // штатная «Вписать в экран» — прячем
    if(fit) fit.style.display = "none";
    if(document.getElementById(BTN_ID)){ setIcon(); return; }
    var btn = document.createElement("button");
    btn.id = BTN_ID; btn.className = "map-tool-btn";
    btn.addEventListener("click", toggle);
    var zout = tb.querySelector('button[title="Отдалить"]');          // ставим после зума
    if(zout && zout.nextSibling) tb.insertBefore(btn, zout.nextSibling);
    else if(zout) tb.appendChild(btn);
    else tb.insertBefore(btn, tb.firstChild);
    setIcon();
  }
  function solidBg(el){
    try { var c = getComputedStyle(el).backgroundColor; if(c && c !== "rgba(0, 0, 0, 0)" && c !== "transparent") return c; } catch(e){}
    return null;
  }
  function onFsChange(){
    var w = wrapEl();
    if(w){
      if(inFs()) w.style.background = solidBg(w) || solidBg(document.body) || "#0f1a2b";
      else w.style.background = "";
    }
    setIcon();
    if(typeof window.mapReset === "function"){ try { setTimeout(window.mapReset, 60); } catch(e){} }
  }
  function setup(){
    var w = wrapEl();
    if(!w){ return void setTimeout(setup, 500); }
    try { new MutationObserver(addBtn).observe(w, {childList:true}); } catch(e){}
    document.addEventListener("fullscreenchange", onFsChange);
    document.addEventListener("webkitfullscreenchange", onFsChange);
    addBtn();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", setup);
  else setup();
})();
