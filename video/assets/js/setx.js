/* SETTINGS-PAGE v2.1 (2026-12-07) — на всю ширину: контент без ограничения ширины, список
   подразделений — адаптивная сетка (плитки заполняют ряд, 2–4 колонки по ширине экрана). */
/* SETTINGS-PAGE v2 (2026-12-07) — «Настройки» в стиле «Реестра ИТ»: слева подменю разделов со
   счётчиками (Подразделения / Пользователи), справа — контент выбранного раздела. Оверлей: ядро
   settings.js и его функции (addShopPrompt/renameShopPrompt/deleteShopConfirm/loadShopsAdmin/
   loadUsersAdmin/umEdit…) переиспользуем — меняем только разметку страницы и стиль; #page-settings
   перестраиваем на клиенте при показе (грабля 92 — ядро/ index.php не редактируем). */
(function(){
  "use strict";
  function el(id){ return document.getElementById(id); }
  function css(){
    if(el("setx-styles")) return;
    var s = document.createElement("style"); s.id = "setx-styles";
    s.textContent = [
      "#page-settings .setx-wrap{max-width:none;margin:0}",
      "#page-settings .setx-layout{display:flex;gap:18px;align-items:flex-start}",
      "@media(max-width:860px){#page-settings .setx-layout{flex-direction:column}#page-settings .setx-nav{width:100%!important;display:flex;flex-direction:row;gap:6px;overflow:auto}}",
      ".setx-nav{width:238px;flex:none;background:var(--panel,#141f33);border:1px solid var(--border);border-radius:10px;padding:8px}",
      ".setx-nav-i{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:8px;color:var(--muted);cursor:pointer;font-weight:500;white-space:nowrap}",
      ".setx-nav-i i{font-size:17px;width:18px;text-align:center;flex:none}",
      ".setx-nav-i .cnt{margin-left:auto;font-size:12px;background:var(--panel-soft,#18253c);border:1px solid var(--border);border-radius:20px;padding:1px 9px;color:var(--muted)}",
      ".setx-nav-i.active{background:rgba(91,140,255,.14);color:#cfe0ff}",
      ".setx-nav-i.active .cnt{background:rgba(91,140,255,.18);border-color:transparent;color:#cfe0ff}",
      ".setx-nav-i:not(.active):hover{background:var(--panel-soft,#18253c);color:var(--text)}",
      ".setx-content{flex:1;min-width:0;background:var(--panel,#141f33);border:1px solid var(--border);border-radius:10px}",
      ".setx-pane{display:none}.setx-pane.active{display:block}",
      ".setx-h{display:flex;align-items:flex-start;gap:12px;padding:18px 20px;border-bottom:1px solid var(--border)}",
      ".setx-ic{width:38px;height:38px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:rgba(91,140,255,.14);color:var(--blue,#5b8cff);font-size:19px;flex:none}",
      ".setx-ic.users{background:rgba(35,197,93,.14);color:var(--green,#23c55d)}",
      ".setx-t{font-size:16px;font-weight:600;color:var(--text)}",
      ".setx-s{color:var(--muted);font-size:12.5px;margin-top:2px}",
      ".setx-b{padding:16px 20px 20px}",
      ".setx-note{display:flex;align-items:center;gap:8px;color:var(--muted);font-size:12.5px;background:var(--panel-soft,#18253c);border:1px solid var(--border);border-radius:8px;padding:9px 12px;margin-bottom:14px}",
      ".setx-note b{color:var(--text)}",
      "#page-settings .settings-add-row{display:flex;gap:10px;margin-bottom:16px}",
      "#page-settings .settings-add-row input{flex:1;background:var(--panel-soft,#18253c);border:1px solid var(--border);border-radius:8px;color:var(--text);padding:9px 12px;font-size:14px;outline:none}",
      "#shopsAdminList{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:8px 14px}",
      "#shopsAdminList .empty-note{grid-column:1/-1}",
      "#shopsAdminList .shop-admin-row{display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:9px;background:var(--panel-soft,#18253c);min-width:0}",
      "#shopsAdminList .shop-admin-row:hover{border-color:#32456a}",
      "#shopsAdminList .shop-admin-name{display:flex;align-items:center;gap:8px;font-weight:500;color:var(--text);flex:1;min-width:0}",
      "#shopsAdminList .shop-admin-name>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}",
      "#shopsAdminList .shop-admin-count{color:var(--muted);font-size:11.5px;background:var(--panel,#141f33);border:1px solid var(--border);border-radius:20px;padding:2px 9px;flex:none;white-space:nowrap}",
      "#shopsAdminList .shop-admin-actions{margin-left:auto;display:flex;gap:6px;flex:none}",
      "#shopsAdminList .shop-admin-actions .card-btn{width:30px;height:30px;border-radius:7px;border:1px solid var(--border);background:transparent;color:var(--muted);display:inline-flex;align-items:center;justify-content:center;padding:0;cursor:pointer}",
      "#shopsAdminList .shop-admin-actions .card-btn:hover{color:var(--text);border-color:var(--blue,#5b8cff)}",
      "#shopsAdminList .shop-admin-actions .card-btn.danger:hover{color:var(--red,#e5565c);border-color:var(--red,#e5565c)}"
    ].join("");
    document.head.appendChild(s);
  }
  function markup(){
    return ''
    + '<div class="setx-wrap"><div class="setx-layout">'
    + '<div class="setx-nav">'
    +   '<div class="setx-nav-i active" data-tab="shops"><i class="ti ti-building-factory-2"></i> Подразделения <span class="cnt" id="setxShopCnt">—</span></div>'
    +   '<div class="setx-nav-i" data-tab="users"><i class="ti ti-users"></i> Пользователи <span class="cnt" id="setxUserCnt">—</span></div>'
    + '</div>'
    + '<div class="setx-content">'
    +   '<div class="setx-pane active" data-pane="shops">'
    +     '<div class="setx-h"><div class="setx-ic"><i class="ti ti-building-factory-2"></i></div>'
    +       '<div><div class="setx-t">Подразделения</div><div class="setx-s">Группы для привязки видеокамер</div></div></div>'
    +     '<div class="setx-b">'
    +       '<div class="settings-add-row">'
    +         '<input type="text" id="newShopInput" placeholder="Название нового подразделения..." onkeydown="if(event.key===\'Enter\')addShopPrompt()">'
    +         '<button class="card-btn primary" onclick="addShopPrompt()"><i class="ti ti-plus"></i> Добавить</button>'
    +       '</div>'
    +       '<div id="shopsAdminList"><div class="empty-note">Загрузка...</div></div>'
    +     '</div>'
    +   '</div>'
    +   '<div class="setx-pane" data-pane="users">'
    +     '<div class="setx-h"><div class="setx-ic users"><i class="ti ti-users"></i></div>'
    +       '<div><div class="setx-t">Пользователи</div><div class="setx-s">Доступ к видеопорталу</div></div></div>'
    +     '<div class="setx-b">'
    +       '<div class="setx-note"><i class="ti ti-info-circle"></i> Состав ведётся в AD-группе <b>VideoMonitor</b>. Здесь назначаются роли.</div>'
    +       '<div id="usersAdminList"><div class="empty-note">Загрузка...</div></div>'
    +     '</div>'
    +   '</div>'
    + '</div>'
    + '</div></div>';
  }
  function switchTab(tab){
    var ns = document.querySelectorAll("#page-settings .setx-nav-i");
    for(var i=0;i<ns.length;i++) ns[i].classList.toggle("active", ns[i].getAttribute("data-tab")===tab);
    var ps = document.querySelectorAll("#page-settings .setx-pane");
    for(var j=0;j<ps.length;j++) ps[j].classList.toggle("active", ps[j].getAttribute("data-pane")===tab);
  }
  var wired = false;
  function wireCounts(){
    if(wired) return; wired = true;
    var sl = el("shopsAdminList"), ul = el("usersAdminList");
    function upd(){
      var sc = el("setxShopCnt"), uc = el("setxUserCnt");
      if(sc && sl) sc.textContent = sl.querySelector(".shop-admin-row") ? sl.querySelectorAll(".shop-admin-row").length : (sl.querySelector(".empty-note") ? "0" : "—");
      if(uc && ul) uc.textContent = ul.querySelector(".um-tbl tbody tr") ? ul.querySelectorAll(".um-tbl tbody tr").length : (ul.querySelector(".empty-note") ? "0" : "—");
    }
    try { if(sl) new MutationObserver(upd).observe(sl, {childList:true, subtree:true}); } catch(e){}
    try { if(ul) new MutationObserver(upd).observe(ul, {childList:true, subtree:true}); } catch(e){}
  }
  function build(){
    var p = el("page-settings"); if(!p) return;
    if(!p.querySelector(".setx-wrap")){
      p.innerHTML = markup();
      css();
      wireCounts();
      var ns = p.querySelectorAll(".setx-nav-i");
      for(var i=0;i<ns.length;i++) ns[i].addEventListener("click", function(){ switchTab(this.getAttribute("data-tab")); });
    }
    try { if(typeof window.loadShopsAdmin === "function") window.loadShopsAdmin(); } catch(e){}
    try { if(typeof window.loadUsersAdmin === "function") window.loadUsersAdmin(); } catch(e){}
  }
  var orig = window.loadSettingsPage;
  window.loadSettingsPage = function(){ try { build(); } catch(e){} if(typeof orig === "function"){ try { orig(); } catch(e){} } };
  function ready(){
    var nav = document.querySelector('.nav-item[data-page="settings"]');
    if(nav) nav.addEventListener("click", function(){ setTimeout(build, 60); });
    var p = el("page-settings");
    if(p && p.style.display !== "none") build();
  }
  if(document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
})();
