/* Реестр IP-адресов (2026-07-23). Данные из videoip_api.php, правка на месте:
   клик по ячейке -> поле ввода -> Enter/уход из поля сохраняет. */
let viRows = [];
let viCurrentPage = 1;
let viPageSize = 50;
try { const _v = localStorage.getItem("perPage_videoip");
      if(_v){ viPageSize = _v === "all" ? Infinity : parseInt(_v, 10); } } catch(e){}
let viSummary = [];

function viStateBadge(st){
    var s = st || "";
    var caret = '<i class="ti ti-chevron-down vi-badge-caret"></i>';
    if(s === "Рабочее")    return '<span class="vi-badge vi-badge-ok"><span class="vi-dot"></span>Рабочее'+caret+'</span>';
    if(s === "Не рабочее") return '<span class="vi-badge vi-badge-off"><span class="vi-dot"></span>Не рабочее'+caret+'</span>';
    if(s === "Прочее")     return '<span class="vi-badge vi-badge-other"><span class="vi-dot"></span>Прочее'+caret+'</span>';
    return '<span class="vi-badge vi-badge-none">\u2014'+caret+'</span>';
}
function viStateLabel(s){
    return (!s || s === "Прочее") ? "Прочее" : s;
}
function viRowStateClass(r){
    const s = r.state || "";
    if(s === "Не рабочее") return " vi-off";
    if(s === "Прочее" || !s) return " vi-prochee";
    return "";
}

/* Раздел «Реестр IP» — отдельная страница, данные грузятся при первом входе. */
function loadVideoipPage(){
    // сброс поиска при каждом входе на страницу — чтобы старый запрос не оставался
    var srch = document.getElementById("viSearch");
    if(srch) srch.value = "";
    viCurrentPage = 1;
    if(viRows.length === 0) loadVideoip();
    else renderVideoip();  // данные уже есть — перерисовать с чистым поиском
}

function loadVideoip(){
    fetch("videoip_api.php?action=list", {cache:"no-store"})
        .then(r => r.json())
        .then(d => {
            if(!d.success){ document.getElementById("videoipList").innerHTML =
                `<div class="empty-note">${escapeHtml(d.error || "Ошибка")}</div>`; return; }
            viRows = d.rows || [];
            viSummary = d.summary || [];
            renderViSummary();
            renderVideoip();
        })
        .catch(e => { document.getElementById("videoipList").innerHTML =
            `<div class="empty-note">Ошибка загрузки: ${escapeHtml(e.message)}</div>`; });
}

function renderViSummary(){
    const box = document.getElementById("videoipSummary");
    if(!box) return;
    // Сколько записей реально уйдёт в сверку с картой FPinger:
    // заполнен номер видеокамеры + состояние «Рабочее».
    const sync = viRows.filter(r => String(r.num || "").trim() !== "" && r.state === "Рабочее").length;
    const syncBox = document.getElementById("viSyncCount");
    if(syncBox){
        syncBox.innerHTML = `<i class="ti ti-file-search"></i> На сверку с картой FPinger: <b>${sync}</b> `
            + pluralCameras(sync);
    }
    box.innerHTML = viSummary.map(s => {
        const pct = s.total ? Math.round(s.busy / s.total * 100) : 0;
        const col = pct >= 90 ? "var(--red)" : (pct >= 70 ? "var(--orange)" : "var(--green)");
        return `<div class="vi-net vi-net-compact">
            <div class="vi-net-row">
                <span class="vi-net-name">${escapeHtml(s.net)}</span>
                <span class="vi-net-stat">занято ${s.busy} из ${s.total} · свободно <b style="color:${col}">${s.free}</b></span>
                <button class="card-btn vi-net-btn" onclick="showFreeIps('${escapeHtml(s.net)}')"><i class="ti ti-list"></i> Свободные</button>
            </div>
            <div class="vi-net-bar"><i style="width:${pct}%;background:${col}"></i></div>
        </div>`;
    }).join("");
}

function showFreeIps(net){
    fetch("videoip_api.php?action=free&net=" + encodeURIComponent(net), {cache:"no-store"})
        .then(r => r.json())
        .then(d => {
            if(!d.success){ toast(d.error || "Ошибка"); return; }
            var head = d.free.slice(0, 120);
            var m = document.getElementById("freeIpsModal");
            if(!m){
                m = document.createElement("div");
                m.id = "freeIpsModal";
                m.className = "flap-modal";
                m.innerHTML = '<div class="flap-modal-card" style="max-width:520px;"><div class="flap-modal-body" id="freeIpsBody"></div></div>';
                document.body.appendChild(m);
                m.addEventListener("click", function(e){ if(e.target===m) closeFreeIps(); });
            }
            var cells = head.map(function(ip){
                return '<div class="free-ip" onclick="pickFreeIp(\''+escapeHtml(ip)+'\')">'+escapeHtml(ip)+'</div>';
            }).join("");
            document.getElementById("freeIpsBody").innerHTML =
                '<div style="display:flex;align-items:center;gap:10px;margin-bottom:6px;">'
              +   '<div style="width:32px;height:32px;border-radius:8px;background:var(--green-soft);color:var(--green);display:flex;align-items:center;justify-content:center;font-size:16px;"><i class="ti ti-square-plus"></i></div>'
              +   '<div style="font-size:16px;font-weight:600;color:var(--text);">Свободные адреса</div>'
              +   '<button class="card-btn" style="margin-left:auto;padding:6px 9px;" onclick="closeFreeIps()"><i class="ti ti-x"></i></button>'
              + '</div>'
              + '<div style="font-size:12.5px;color:var(--muted);margin-bottom:14px;">'+escapeHtml(net)+' · всего свободно <b style="color:var(--green);">'+d.count+'</b>'+(d.count>head.length?(", показаны первые "+head.length):"")+'</div>'
              + '<div class="free-ip-grid">'+cells+'</div>';
            m.classList.add("open");
            document.body.style.overflow = "hidden";
        });
}
function closeFreeIps(){
    var m = document.getElementById("freeIpsModal");
    if(m) m.classList.remove("open");
    document.body.style.overflow = "";
}
function pickFreeIp(ip){
    // если открыта форма добавления — подставить IP туда
    var f = document.getElementById("viNewIp");
    if(f){ f.value = ip; if(typeof viCheckIp==="function") viCheckIp(); }
    closeFreeIps();
    var addm = document.getElementById("addCameraModal");
    if(addm && !addm.classList.contains("open") && typeof openAddCamera==="function"){ /* не открываем сами */ }
    if(typeof toast==="function") toast("IP " + ip + " подставлен");
}

function viUpdateKpi(){
    var total = viRows.length;
    var work = viRows.filter(function(r){ return r.state==="Рабочее"; }).length;
    var off  = viRows.filter(function(r){ return r.state==="Не рабочее"; }).length;
    var sync = viRows.filter(function(r){ return String(r.num||"").trim()!=="" && r.state==="Рабочее"; }).length;
    var set=function(id,v){ var e=document.getElementById(id); if(e) e.textContent=v; };
    set("viKpiTotal",total); set("viKpiWork",work); set("viKpiOff",off); set("viKpiSync",sync);
}
function viKpiFilter(state){
    var sel=document.getElementById("viState");
    if(sel){ sel.value=state; viCurrentPage=1; renderVideoip(); }
    var box=document.getElementById("videoipSummary");
    if(box) box.scrollIntoView({behavior:"smooth", block:"nearest"});
}
function renderVideoip(){
    viUpdateKpi();
    const box = document.getElementById("videoipList");
    if(!box) return;
    const q = (document.getElementById("viSearch").value || "").toLowerCase().trim();
    const fReg = document.getElementById("viReg").value;
    const fType = document.getElementById("viType").value;
    const fState = document.getElementById("viState").value;
    let rows = viRows.filter(r => {
        if(q && !(String(r.ip).includes(q) || String(r.name).toLowerCase().includes(q))) return false;
        if(fReg === "_none" ? r.reg : (fReg && r.reg !== fReg)) return false;
        if(fType && r.type !== fType) return false;
        if(fState === "_prochee"){ if(r.state !== "Прочее") return false; }
        else if(fState && r.state !== fState) return false;
        return true;
    });
    document.getElementById("viCount").textContent = rows.length + " из " + viRows.length;
    if(rows.length === 0){ box.innerHTML = `<div class="empty-note">Ничего не найдено</div>`; return; }
    // Порядок регистраторов задан явно: 128-1, 128-2, 256; внутри — по номеру
    // видеокамеры ЧИСЛОМ (иначе «10» встанет раньше «2»). Записи без
    // регистратора уходят в конец и сортируются по адресу.
    const regOrder = {"128-1": 1, "128-2": 2, "256": 3};
    rows.sort((a, b) => {
        const ra = regOrder[a.reg] || 9, rb = regOrder[b.reg] || 9;
        if(ra !== rb) return ra - rb;
        if(ra === 9) return viIpNum(a.ip) - viIpNum(b.ip);
        const na = parseInt(a.num, 10), nb = parseInt(b.num, 10);
        if(isNaN(na) && isNaN(nb)) return viIpNum(a.ip) - viIpNum(b.ip);
        if(isNaN(na)) return 1;
        if(isNaN(nb)) return -1;
        return na - nb;
    });
    let html = `<div class="vi-grid vi-head">
        <div class="vi-c">Видеосервер</div><div class="vi-c">№ видеокамеры</div><div>IP-адрес</div>
        <div>Состояние</div><div>Наименование</div><div class="vi-c">Тип</div><div></div>
    </div>`;
    // Постраничный вывод: 491 запись целиком рисовать незачем.
    const totalPages = Math.max(1, Math.ceil(rows.length / viPageSize));
    if(viCurrentPage > totalPages) viCurrentPage = totalPages;
    if(viCurrentPage < 1) viCurrentPage = 1;
    const start = (viCurrentPage - 1) * viPageSize;
    const visible = viPageSize === Infinity ? rows : rows.slice(start, start + viPageSize);
    const pi = document.getElementById("viPageInfo");
    if(pi){
        pi.textContent = viPageSize === Infinity
            ? `Показано все ${rows.length}`
            : `Показано ${rows.length ? start + 1 : 0}\u2013${Math.min(start + viPageSize, rows.length)} из ${rows.length}`;
    }
    if(typeof renderPageNums === "function") renderPageNums(viCurrentPage, totalPages, "viPageNums", "goToViPage");
    const pb = document.getElementById("viPrevBtn"), nb = document.getElementById("viNextBtn");
    if(pb) pb.disabled = viCurrentPage <= 1;
    if(nb) nb.disabled = viCurrentPage >= totalPages;
    visible.forEach(r => {
        const cls = viRowStateClass(r);
        html += `<div class="vi-grid vi-row${cls}" data-ip="${escapeHtml(r.ip)}">
            <div class="vi-ed" data-f="reg">${escapeHtml(r.reg || "—")}</div>
            <div class="vi-ed vi-c" data-f="num">${escapeHtml(r.num || "—")}</div>
            <div class="vi-ip">${escapeHtml(r.ip)}</div>
            <div class="vi-ed" data-f="state">${viStateBadge(r.state)}</div>
            <div class="vi-ed" data-f="name">${escapeHtml(r.name || "—")}</div>
            <div class="vi-c vi-type">${escapeHtml(viTypeName(r.type))}</div>
            <div class="vi-c"><i class="ti ti-trash vi-rm" title="Удалить запись"></i></div>
        </div>`;
    });
    box.innerHTML = html;
    box.querySelectorAll(".vi-ed").forEach(c => c.addEventListener("click", () => viEdit(c)));
    box.querySelectorAll(".vi-rm").forEach(c => c.addEventListener("click", e => {
        viDelete(e.target.closest(".vi-row").dataset.ip);
    }));
}

function viTypeName(t){
    return t === "camera" ? "Видеокамера" : (t === "user" ? "Пользователь" : "Оборудование");
}

function viEdit(cell){
    if(cell.querySelector("input,select")) return;
    const row = cell.closest(".vi-row");
    const ip = row.dataset.ip;
    const field = cell.dataset.f;
    const rec = viRows.find(r => r.ip === ip);
    if(!rec) return;
    const old = rec[field] || "";
    let el;
    if(field === "state"){
        el = document.createElement("select");
        // Цвет пунктов — те же, что у строк таблицы: так видно, что выбираешь.
        // Chrome и Edge красят option, Firefox — нет; для нас достаточно.
        const stCol = {"Прочее": "var(--orange)", "Не рабочее": "var(--red)", "Рабочее": ""};
        ["Прочее", "Рабочее", "Не рабочее"].forEach(v => {
            const o = document.createElement("option");
            o.value = v; o.textContent = v;
            if(stCol[v]) o.style.color = stCol[v];
            if(v === old || (!old && v === "Прочее")) o.selected = true;
            el.appendChild(o);
        });
    } else if(field === "reg"){
        el = document.createElement("select");
        ["", "256", "128-1", "128-2"].forEach(v => {
            const o = document.createElement("option");
            o.value = v; o.textContent = v || "—";
            if(v === old) o.selected = true;
            el.appendChild(o);
        });
    } else {
        el = document.createElement("input");
        el.type = "text"; el.value = old;
    }
    el.className = "vi-input";
    cell.innerHTML = ""; cell.appendChild(el); el.focus();
    const done = () => {
        const val = el.value.trim();
        if(val === old){
            if(field === "state"){ cell.innerHTML = viStateBadge(old); } else { cell.textContent = old || "—"; }
            return;
        }
        // перевод в «Не рабочее» — окно-предупреждение (снятие с мониторинга + удаление профиля через сутки)
        if(field === "state" && val === "Не рабочее"){
            confirmStateOff(rec.name, rec.ip,
                function(){ rec[field] = val; viSave(rec, function(){ renderVideoip(); }); },
                function(){ cell.innerHTML = viStateBadge(old); }  // отмена — вернуть старое
            );
            return;
        }
        // перевод в «Рабочее» — после сохранения открыть карточку профиля,
        // если он не заполнен полностью (нет фото / подразделения / описания).
        // Профиль удалён (прошли сутки после снятия) → полей нет → откроется.
        // Профиль цел (вернули за сутки) → всё заполнено → не откроется.
        if(field === "state" && val === "Рабочее"){
            // Проверяем профиль ДО сохранения статуса.
            // Профиль полный → сохраняем сразу. Неполный → открываем карточку;
            // статус «Рабочее» сохранится ТОЛЬКО при «Готово», иначе откат (крестик = отмена).
            fetch("camera.php?path=camera/" + encodeURIComponent(rec.ip), {cache:"no-store"})
                .then(function(r){ return r.json(); })
                .then(function(d){
                    var hasPhoto = !!(d.photos && d.photos.length);
                    var hasShop  = !!(d.shop && String(d.shop).trim());
                    var hasDesc  = !!(d.description && String(d.description).trim());
                    if(hasPhoto && hasShop && hasDesc){
                        // профиль полный → просто сохранить статус
                        rec[field] = val; viSave(rec, function(){ renderVideoip(); });
                    } else {
                        // профиль неполный → карточка; статус через колбэки
                        window.videoipIndex = window.videoipIndex || {};
                        window.videoipIndex[rec.ip] = { server: rec.reg, num: rec.num };
                        window._cardActivate = {
                            onActivated: function(){ rec[field] = val; viSave(rec, function(){ renderVideoip(); }); },
                            onCancel:    function(){ cell.innerHTML = viStateBadge(old); }
                        };
                        if(typeof openCameraCard === "function") openCameraCard(rec.ip, {mode:"create"});
                    }
                })
                .catch(function(){
                    // при ошибке проверки — сохранить статус как раньше (не блокируем)
                    rec[field] = val; viSave(rec, function(){ renderVideoip(); });
                });
            return;
        }
        rec[field] = val;
        viSave(rec, () => {
            if(field === "state") renderVideoip();
            else if(field === "state"){ cell.innerHTML = viStateBadge(val); } else cell.textContent = val || "—";
        });
    };
    // для select — реагируем на change (мгновенно, надёжно в webview Битрикса),
    // чтобы окно появлялось сразу без задержки blur. Флаг не даёт сработать дважды.
    var fired = false;
    var fire = function(){ if(fired) return; fired = true; done(); };
    if(el.tagName === "SELECT"){
        el.addEventListener("change", fire);
    }
    el.addEventListener("blur", fire);
    el.addEventListener("keydown", e => {
        if(e.key === "Enter") el.blur();
        if(e.key === "Escape"){ fired = true; if(field === "state"){ cell.innerHTML = viStateBadge(old); } else { cell.textContent = old || "—"; } }
    });
}

function confirmStateOff(name, ip, onYes, onNo){
    let m = document.getElementById("stateOffModal");
    if(!m){
        m = document.createElement("div");
        m.id = "stateOffModal";
        m.className = "flap-modal";
        m.innerHTML = '<div class="flap-modal-card" style="max-width:480px;"><div class="flap-modal-body" id="stateOffBody"></div></div>';
        document.body.appendChild(m);
    }
    const body = m.querySelector("#stateOffBody");
    body.innerHTML =
        '<div style="display:flex;flex-direction:column;align-items:center;text-align:center;">'
      +   '<div style="width:52px;height:52px;border-radius:50%;background:rgba(226,75,74,.13);color:var(--red);display:flex;align-items:center;justify-content:center;font-size:24px;margin-bottom:14px;"><i class="ti ti-alert-triangle"></i></div>'
      +   '<div style="color:var(--text);font-size:18px;font-weight:600;margin-bottom:16px;">Снять камеру с мониторинга?</div>'
      +   '<div style="color:var(--text);font-size:16px;font-weight:600;margin-bottom:3px;">'+escapeHtml(name||ip)+'</div>'
      +   '<div style="color:var(--muted);font-size:12.5px;font-family:monospace;margin-bottom:16px;">IP-адрес: '+escapeHtml(ip)+'</div>'
      + '</div>'
      + '<div style="background:var(--card2,#1a2440);border:1px solid var(--border);border-radius:10px;padding:12px 14px;margin-bottom:20px;display:flex;gap:10px;align-items:flex-start;">'
      +   '<span style="color:var(--muted);font-size:15px;flex-shrink:0;margin-top:1px;"><i class="ti ti-clock"></i></span>'
      +   '<div style="color:var(--muted);font-size:12.5px;line-height:1.55;">Профиль (фото, подразделение, описание) удалится <b style="color:var(--text);">через сутки</b>, если не вернуть «Рабочее».</div>'
      + '</div>'
      + '<div style="display:flex;gap:10px;">'
      +   '<button class="soff-btn2 soff-red" onclick="closeStateOff(true)">Снять с мониторинга</button>'
      +   '<button class="soff-btn2 soff-blue" onclick="closeStateOff(false)">Отмена</button>'
      + '</div>';
    m._onYes = onYes; m._onNo = onNo;
    m.onclick = function(e){ if(e.target===m) closeStateOff(false); };
    m.classList.add("open");
    document.body.style.overflow = "hidden";
}
function closeStateOff(yes){
    const m = document.getElementById("stateOffModal");
    if(!m) return;
    m.classList.remove("open");
    document.body.style.overflow = "";
    const cb = yes ? m._onYes : m._onNo;
    m._onYes = m._onNo = null;
    if(typeof cb === "function") cb();
}
function viSave(rec, ok){
    const fd = new FormData();
    Object.keys(rec).forEach(k => fd.append(k, rec[k] === true ? "1" : (rec[k] === false ? "" : rec[k])));
    fetch("videoip_api.php?action=save", {method:"POST", body:fd})
        .then(r => r.json())
        .then(d => { if(d.success){ if(ok) ok(); loadVideoip(); } else alert(d.error || "Не сохранилось"); })
        .catch(e => alert("Ошибка: " + e.message));
}

function viDelete(ip){
    if(!confirm("Удалить запись " + ip + " из реестра?")) return;
    const fd = new FormData(); fd.append("ip", ip);
    fetch("videoip_api.php?action=delete", {method:"POST", body:fd})
        .then(r => r.json())
        .then(d => { if(d.success) loadVideoip(); else alert(d.error || "Ошибка"); });
}

/* ---- добавление новой записи ---- */
function viCheckIp(){
    const el = document.getElementById("viNewIp");
    const hint = document.getElementById("viAddHint");
    const ip = (el.value || "").trim();
    if(!ip){ hint.style.display = "none"; return; }
    const busy = viRows.find(r => r.ip === ip);
    if(busy){
        hint.className = "vi-add-hint busy";
        hint.innerHTML = `Адрес <b>${escapeHtml(ip)}</b> уже занят: ${escapeHtml(busy.name || "—")}`
                       + (busy.reg ? ` (регистратор ${escapeHtml(busy.reg)})` : "");
        hint.style.display = "block";
    } else if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)){
        hint.className = "vi-add-hint busy";
        hint.textContent = "Не похоже на IP-адрес";
        hint.style.display = "block";
    } else {
        hint.className = "vi-add-hint free";
        hint.textContent = "Адрес свободен";
        hint.style.display = "block";
    }
}


function openAddCamera(){
    var m = document.getElementById("addCameraModal");
    if(!m) return;
    // сброс полей
    ["viNewIp","viNewNum","viNewName"].forEach(function(id){ var e=document.getElementById(id); if(e) e.value=""; });
    var rg=document.getElementById("viNewReg"); if(rg) rg.value="";
    var st=document.getElementById("viNewState"); if(st) st.value="Рабочее";
    var tp=document.getElementById("viNewType"); if(tp) tp.value="camera";
    var h=document.getElementById("viAddHint"); if(h) h.style.display="none";
    m.classList.add("open");
    document.body.style.overflow="hidden";
}
function closeAddCamera(){
    var m = document.getElementById("addCameraModal");
    if(m) m.classList.remove("open");
    document.body.style.overflow="";
}


var _acFreeList = [];   // свободные адреса (кэш на текущий регистратор)
var _acTab = "slots";

function viBuildLists(){
    var reg = document.getElementById("viNewReg").value;
    var wrap = document.getElementById("acTabsWrap");
    if(!reg){ if(wrap) wrap.style.display="none"; return; }
    if(wrap) wrap.style.display="block";
    // 1) слоты — нерабочие/удалённые камеры этого регистратора
    var slots = viRows.filter(function(r){
        return r.reg===reg && r.type==="camera" && (r.state==="Не рабочее" || r.deleted);
    }).sort(function(a,b){ return (parseInt(a.num,10)||1e9)-(parseInt(b.num,10)||1e9); });
    window._acSlots = slots;
    var sc = document.getElementById("acSlotsCount"); if(sc) sc.textContent = slots.length;
    // 2) свободные адреса — из пула
    var net = reg==="256" ? "193.0.0.0/23" : "10.40.0.0/23";
    fetch("videoip_api.php?action=free&net="+encodeURIComponent(net), {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            _acFreeList = (d && d.success && d.free) ? d.free : [];
            var fc = document.getElementById("acFreeCount"); if(fc) fc.textContent = _acFreeList.length;
            acRenderList();
        })
        .catch(function(){ _acFreeList=[]; acRenderList(); });
    // авто-вкладка: есть слоты → слоты, иначе свободные
    _acTab = slots.length ? "slots" : "free";
    acSwitchTab(_acTab);
    acRenderList();
}

function acSwitchTab(tab){
    _acTab = tab;
    document.querySelectorAll("#acTabsWrap .ac-tab").forEach(function(el){
        el.classList.toggle("active", el.getAttribute("data-tab")===tab);
    });
    acRenderList();
}

function acRenderList(){
    var list = document.getElementById("acList");
    var hint = document.getElementById("acListHint");
    if(!list) return;
    var reg = document.getElementById("viNewReg").value;
    if(_acTab==="slots"){
        var slots = window._acSlots || [];
        if(hint) hint.textContent = "Слот освободился, когда камеру сняли с мониторинга. Номер уже настроен — выгоднее занять его.";
        if(!slots.length){ list.innerHTML = '<div class="ac-empty">Освободившихся слотов на регистраторе '+escapeHtml(reg)+' нет</div>'; return; }
        list.innerHTML = slots.map(function(sl){
            return '<div class="ac-item" onclick="acPick(\''+escapeHtml(sl.ip)+'\',\''+escapeHtml(sl.num||"")+'\')">'
                 + '<div class="ac-num">'+escapeHtml(sl.num||"?")+'</div>'
                 + '<div class="ac-item-main"><div class="ac-item-ip">'+escapeHtml(sl.ip)+'</div>'
                 + '<div class="ac-item-sub">освободила «'+escapeHtml(sl.name||"—")+'»</div></div>'
                 + '<i class="ti ti-circle-check ac-check"></i></div>';
        }).join("");
    } else {
        if(hint) hint.textContent = "Свободные адреса из пула. Номер задайте вручную после выбора.";
        if(!_acFreeList.length){ list.innerHTML = '<div class="ac-empty">Свободных адресов не найдено</div>'; return; }
        list.innerHTML = _acFreeList.slice(0,60).map(function(ip){
            return '<div class="ac-item" onclick="acPick(\''+escapeHtml(ip)+'\',\'\')">'
                 + '<div class="ac-num ac-num-free"><i class="ti ti-plus"></i></div>'
                 + '<div class="ac-item-main"><div class="ac-item-ip">'+escapeHtml(ip)+'</div>'
                 + '<div class="ac-item-sub">свободный адрес</div></div>'
                 + '<i class="ti ti-circle-check ac-check"></i></div>';
        }).join("");
    }
}

function acPick(ip, num){
    document.getElementById("viNewIp").value = ip;
    document.getElementById("viNewNum").value = num || "";
    // подсветить выбранную строку
    document.querySelectorAll("#acList .ac-item").forEach(function(el){ el.classList.remove("picked"); });
    if(window.event && window.event.currentTarget) window.event.currentTarget.classList.add("picked");
    if(typeof viCheckIp==="function") viCheckIp();
}

function viSuggestIp(){
    const reg = document.getElementById("viNewReg").value;
    const hint = document.getElementById("viAddHint");
    if(reg){
        // Нерабочая или помеченная на удаление видеокамера — это освободившийся
        // слот: её номер УЖЕ настроен на регистраторе, ставить новую выгоднее
        // именно туда, а не занимать новый адрес из пула.
        const slots = viRows
            .filter(r => r.reg === reg && r.type === "camera"
                      && (r.state === "Не рабочее" || r.deleted))
            .sort((a, b) => (parseInt(a.num,10) || 1e9) - (parseInt(b.num,10) || 1e9));
        if(slots.length){
            const sl = slots[0];
            document.getElementById("viNewIp").value = sl.ip;
            document.getElementById("viNewNum").value = sl.num || "";
            hint.className = "vi-add-hint slot";
            hint.innerHTML = `Свободный слот <b>№${escapeHtml(sl.num || "?")}</b> на регистраторе `
                + `${escapeHtml(reg)} — освободила «${escapeHtml(sl.name || "—")}». `
                + `Запись будет перезаписана. Ещё слотов: ${slots.length - 1}`;
            hint.style.display = "block";
            return;
        }
    }
    // Слотов нет — берём адрес из пула: 256 живёт в 193.x, остальные в 192.x
    const net = reg === "256" ? "193.0.0.0/23" : "10.40.0.0/23";
    fetch("videoip_api.php?action=free&net=" + encodeURIComponent(net), {cache:"no-store"})
        .then(r => r.json())
        .then(d => {
            if(!d.success || !d.free.length){ toast("Свободных адресов не найдено"); return; }
            document.getElementById("viNewIp").value = d.free[0];
            document.getElementById("viNewNum").value = "";
            viCheckIp();
            if(reg){
                hint.className = "vi-add-hint free";
                hint.textContent = "Свободных слотов на регистраторе " + reg
                    + " нет — взят новый адрес из пула";
                hint.style.display = "block";
            }
        });
}

function viAdd(){
    const ip = document.getElementById("viNewIp").value.trim();
    const name = document.getElementById("viNewName").value.trim();
    if(!/^\d{1,3}(\.\d{1,3}){3}$/.test(ip)){ toast("Введите корректный IP-адрес"); return; }
    const exist = viRows.find(r => r.ip === ip);
    if(exist){
        // Занятие освободившегося слота — штатный сценарий, но подтверждаем:
        // старая запись будет перезаписана.
        const isSlot = exist.type === "camera" && (exist.state === "Не рабочее" || exist.deleted);
        const q = isSlot
            ? `Занять слот ${ip} (№${exist.num || "?"})? Запись «${exist.name || "—"}» будет заменена.`
            : `Адрес ${ip} уже занят: «${exist.name || "—"}». Перезаписать?`;
        if(!confirm(q)) return;
    }
    if(!name){ toast("Укажите наименование или владельца"); return; }
    const fd = new FormData();
    fd.append("ip", ip);
    fd.append("reg", document.getElementById("viNewReg").value);
    fd.append("num", document.getElementById("viNewNum").value.trim());
    fd.append("state", document.getElementById("viNewState").value);
    fd.append("name", name);
    fd.append("type", document.getElementById("viNewType").value);
    fd.append("note", "");
    fetch("videoip_api.php?action=save", {method:"POST", body:fd})
        .then(r => r.json())
        .then(d => {
            if(!d.success){ toast(d.error || "Не удалось добавить"); return; }
            toast("Адрес " + ip + " добавлен");
            ["viNewIp","viNewNum","viNewName"].forEach(id => document.getElementById(id).value = "");
            document.getElementById("viAddHint").style.display = "none";
            loadVideoip();
        })
        .catch(e => toast("Ошибка: " + e.message));
}

/** Адрес как число — для сортировки. */
function viIpNum(ip){
    return String(ip).split(".").reduce((a, o) => a * 256 + (parseInt(o, 10) || 0), 0);
}

function goToViPage(p){
    viCurrentPage = p;
    renderVideoip();
    document.getElementById("videoipList").scrollIntoView({behavior:"smooth", block:"start"});
}
function onViPerPageChange(){
    const v = document.getElementById("viPerPage").value;
    try { localStorage.setItem("perPage_videoip", v); } catch(e){}
    viPageSize = v === "all" ? Infinity : parseInt(v, 10);
    viCurrentPage = 1;
    renderVideoip();
}
