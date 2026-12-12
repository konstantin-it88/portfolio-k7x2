/* ============ СТРАНИЦА «ВИДЕОКАМЕРЫ» ============ */

let camerasComments = {};      // { ip: text } — активные комментарии
let camerasShops = {};         // { ip: подразделение }
let camerasShopFilterValue = "";
let camerasFilter = "all";     // all | up | down | comment
let camerasSearch = "";
let currentCardIp = null;      // IP открытой карточки
let cardVerifyCtx = null;      // контекст сверки: {was, now, was_state} или null
let camerasPage = 1;
let camerasPageSize = 10;

/* --- загрузка страницы --- */

function loadCamerasPage(){
    try {
        const _sv = localStorage.getItem("perPage_cameras");
        if(_sv){ const _s = document.getElementById("camerasPerPage"); if(_s){ _s.value = _sv; } camerasPageSize = _sv === "all" ? Infinity : parseInt(_sv, 10); }
    } catch(e){}
    // подтягиваем свежие комментарии, затем рендерим
    fetch("camera.php?path=comments", {cache:"no-store"})
        .then(r => r.json())
        .then(d => { camerasComments = d.comments || {}; })
        .catch(() => { camerasComments = {}; })
        .finally(function(){ loadShopsFilterList(); loadShopsMap(); })
        .finally(() => {
            // если статус ещё не загружен основным loadStatus — дёрнем сами
            if(!window.allCameras || allCameras.length === 0){
                fetch("api.php?endpoint=status", {cache:"no-store"})
                    .then(r => r.json())
                    .then(d => { window.allCameras = d.cameras || []; renderCamerasPage(); })
                    .catch(() => renderCamerasPage());
            } else {
                renderCamerasPage();
            }
        });
}

function setCamerasFilter(value){
    camerasFilter = value;
    document.querySelectorAll("#camerasFilters .pill").forEach(p => {
        p.classList.toggle("active", p.dataset.cfilter === value);
    });
    renderCamerasPage();
}

function onCamerasSearch(){
    const el = document.getElementById("camerasSearchInput");
    camerasSearch = (el ? el.value : "").trim().toLowerCase();
    renderCamerasPage();
}

/* --- рендер списка --- */

function onCamerasPerPage(){
    const sel = document.getElementById("camerasPerPage");
    const v = sel ? sel.value : "10";
    try { localStorage.setItem("perPage_cameras", v); } catch(e){}
    camerasPageSize = (v === "all") ? Infinity : parseInt(v, 10);
    camerasPage = 1;
    renderCamerasPage();
}

function changeCamerasPage(delta){
    camerasPage += delta;
    renderCamerasPage();
}

function renderCamerasPage(){
    const box = document.getElementById("camerasList");
    if(!box) return;

    let rows = (window.allCameras || []).slice();

    // фильтр по статусу/комментарию
    rows = rows.filter(cam => {
        const isUp = String(cam.status).toUpperCase() === "UP";
        if(camerasFilter === "up" && !isUp) return false;
        if(camerasFilter === "down" && isUp) return false;
        if(camerasFilter === "comment" && !camerasComments[cam.ip]) return false;
        if(camerasShopFilterValue && camerasShops[cam.ip] !== camerasShopFilterValue) return false;
        return true;
    });

    // поиск
    if(camerasSearch){
        rows = rows.filter(cam =>
            String(cam.name).toLowerCase().includes(camerasSearch) ||
            String(cam.ip).toLowerCase().includes(camerasSearch)
        );
    }

    // сортировка: недоступные сверху
    rows.sort((a, b) => {
        const sa = String(a.status).toUpperCase() === "DOWN" ? 0 : 1;
        const sb = String(b.status).toUpperCase() === "DOWN" ? 0 : 1;
        return sa - sb;
    });

    const cnt = document.getElementById("camerasCount");
    if(cnt) cnt.textContent = rows.length + " " + pluralCameras(rows.length);

    if(rows.length === 0){
        box.innerHTML = `<div class="empty-note">Нет видеокамер для отображения</div>`;
        return;
    }

    // пагинация
    const totalPages = camerasPageSize === Infinity ? 1 : Math.max(1, Math.ceil(rows.length / camerasPageSize));
    if(camerasPage > totalPages) camerasPage = totalPages;
    if(camerasPage < 1) camerasPage = 1;
    const startIdx = camerasPageSize === Infinity ? 0 : (camerasPage - 1) * camerasPageSize;
    const pageRows = camerasPageSize === Infinity ? rows : rows.slice(startIdx, startIdx + camerasPageSize);
    const _pi = document.getElementById("camerasPageInfo");
    renderPageNums(camerasPage, totalPages, "camerasPageNums", "goToCamerasPage");
    if(_pi){ const _n = rows.length; if(camerasPageSize === Infinity){ _pi.textContent = "Показано все " + _n; } else { const _a = startIdx + 1, _b = Math.min(startIdx + camerasPageSize, _n); _pi.textContent = "Показано " + _a + "–" + _b + " из " + _n; } }
    const _pb = document.getElementById("camerasPrevBtn");
    const _nb = document.getElementById("camerasNextBtn");
    if(_pb) _pb.disabled = camerasPage <= 1;
    if(_nb) _nb.disabled = camerasPage >= totalPages;
    let html = "";
    pageRows.forEach(cam => {
        const isUp = String(cam.status).toUpperCase() === "UP";
        const comment = camerasComments[cam.ip];
        const commentHtml = comment
            ? `<div class="cam-comment"><i class="ti ti-alert-triangle"></i> ${escapeHtml(comment)}</div>`
            : "";

        html += `
            <div class="cam-row cam-row-page cam-clickable" onclick="openCameraCard('${escapeHtml(cam.ip)}')">
                <div class="cam-icon ${isUp ? "up" : "down"}"><i class="ti ti-camera"></i></div>
                <div class="cam-main">
                    <div class="cam-name">${escapeHtml(cam.name)}</div>
                    <div class="cam-ip">${escapeHtml(cam.ip)}</div>
                    ${commentHtml}
                </div>
                <div class="cam-ipcol"><b>${escapeHtml(cam.ip)}</b></div>
                <div class="cam-mid">
                    <div class="cam-status ${isUp ? "up" : "down"}">${isUp ? "Доступна" : "Недоступна"}</div>
                </div>
                <div class="cam-dept">${escapeHtml(camerasShops[cam.ip] || "—")}</div>
                <div class="cam-right cam-open-hint"><i class="ti ti-chevron-right"></i></div>
            </div>
        `;
    });
    box.innerHTML = html;
}

/* --- карточка камеры (модальное окно) --- */

function openCameraCard(ip, verifyCtx){
    currentCardIp = ip;
    cardVerifyCtx = verifyCtx || null;
    const modal = document.getElementById("cameraCardModal");
    const body = document.getElementById("cameraCardBody");
    modal.classList.add("open");
    body.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    fetch("camera.php?path=camera/" + encodeURIComponent(ip), {cache:"no-store"})
        .then(r => r.json())
        .then(data => renderCameraCard(data))
        .catch(err => {
            body.innerHTML = `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}

function closeCameraCard(){
    const modal = document.getElementById("cameraCardModal");
    if(modal) modal.classList.remove("open");
    currentCardIp = null;
    // активация из реестра: закрыли без «Готово» → откатить статус
    if(window._cardActivate){
        if(!window._cardActivate._done && typeof window._cardActivate.onCancel === "function"){
            window._cardActivate.onCancel();
        }
        window._cardActivate = null;
    }
}

function finishCardCreate(){
    if(!currentCardIp) return;
    var ip = currentCardIp;
    var btn = document.querySelector(".cvb-confirm");
    if(btn){ btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader"></i> Сохранение...'; }
    var desc = (document.getElementById("cardDescription")||{}).value || "";
    var shopSel = document.getElementById("cardShop");
    var shopVal = shopSel ? shopSel.value : "";
    if(shopVal === "__custom__"){
        var ci = document.getElementById("cardShopCustom");
        shopVal = ci ? ci.value.trim() : "";
    }
    var fd = new FormData();
    fd.append("description", desc);
    fd.append("web_url", "");
    fd.append("shop", shopVal);
    fetch("camera.php?path=camera/" + encodeURIComponent(ip) + "/info", {method:"POST", body:fd})
        .then(function(r){ return r.json(); })
        .then(function(){
            // убрать строку из "Не заведены" мгновенно
            var cbtn = document.querySelector('.cards-btn-create[data-ip="'+ip+'"]');
            var row = cbtn ? cbtn.closest('.cards-row') : null;
            if(row){
                var group = row.closest('.vip-group');
                row.remove();
                if(group){
                    var badge = group.querySelector('.vip-count');
                    if(badge){ var n = Math.max(0,(parseInt(badge.textContent,10)||1)-1); badge.textContent = n; }
                }
            }
            // активация из реестра: профиль заполнен → сохранить статус «Рабочее»
            if(window._cardActivate && typeof window._cardActivate.onActivated === "function"){
                window._cardActivate._done = true;      // помечаем: сохранено штатно
                window._cardActivate.onActivated();
            }
            closeCameraCard();
            if(typeof toast==="function") toast("Профиль создан");
        })
        .catch(function(){
            if(btn){ btn.disabled=false; btn.innerHTML='<i class="ti ti-check"></i> Готово, профиль создан'; }
            if(typeof toast==="function") toast("Ошибка сохранения");
        });
}

function confirmCardVerify(){
    if(!currentCardIp) return;
    var ip = currentCardIp;
    var vc = cardVerifyCtx || {};
    var btn = document.querySelector(".cvb-confirm");
    if(btn){ btn.disabled = true; btn.innerHTML = '<i class="ti ti-loader"></i> Сохранение...'; }
    var fd = new FormData();
    fd.append("ip", ip);
    fd.append("name", vc.now || "");
    fd.append("state", "Рабочее");
    fetch("cards_verify.php", {method:"POST", body:fd, cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(res){
            if(res && (res.ok || res.success)){
                // мгновенно убрать строку recheck из списка, без полного перезапроса
                var vbtn = document.querySelector('.cards-btn-verify[data-ip="'+ip+'"]');
                var row = vbtn ? vbtn.closest('.cards-row') : null;
                if(row){
                    var group = row.closest('.vip-group');
                    row.remove();
                    if(group){
                        var badge = group.querySelector('.vip-count');
                        if(badge){
                            var n = Math.max(0, (parseInt(badge.textContent,10)||1) - 1);
                            badge.textContent = n;
                        }
                    }
                }
                closeCameraCard();
                if(typeof updateCardsBadge === "function") updateCardsBadge();
            } else {
                if(btn){ btn.disabled = false; btn.innerHTML = '<i class="ti ti-circle-check"></i> Подтвердить'; }
                alert((res && res.error) || "Не удалось подтвердить сверку");
            }
        })
        .catch(function(err){
            if(btn){ btn.disabled = false; btn.innerHTML = '<i class="ti ti-circle-check"></i> Подтвердить'; }
            alert("Ошибка: " + err.message);
        });
}

function renderCameraCard(data){
    const body = document.getElementById("cameraCardBody");
    const ip = data.ip;

    // статус из СВЕЖЕГО allCameras (обновляется loadAll каждые 30с в любом разделе),
    // фолбэк на window.allCameras (наполняется только на «Видеокамерах»)
    const pool = (typeof allCameras !== "undefined" && allCameras.length) ? allCameras : (window.allCameras || []);
    const camObj = pool.find(c => c.ip === ip);
    const isUp = camObj ? String(camObj.status).toUpperCase() === "UP" : null;
    const statusBadge = isUp === null ? "" :
        `<span class="card-status ${isUp ? "up" : "down"}">${isUp ? "Доступна" : "Недоступна"}</span>`;

    // фото
    let photosHtml = "";
    if(data.photos && data.photos.length){
        photosHtml = `<div class="card-photos">` + data.photos.map(p => {
            const src = "camera.php?path=photo/" + encodeURIComponent(p.filename);
            var delBtnHtml = (window.CURRENT_USER_ROLE === "viewer") ? "" :
                `<button class="card-photo-del" title="Удалить фото" onclick="event.stopPropagation();deleteCameraPhoto(${p.id})"><i class="ti ti-trash"></i></button>`;
            return `
            <div class="card-photo">
                <img src="${src}" alt="фото" loading="lazy" onclick="openPhotoLightbox('${src}')">
                ${delBtnHtml}
            </div>`;
        }).join("") + `</div>`;
    } else {
        photosHtml = `<div class="card-nophoto"><i class="ti ti-photo-off"></i> Фото не загружено</div>`;
    }

    // активный комментарий
    let commentHtml = "";
    if(data.comment){
        const dt = data.comment.updated_at ? formatUnix(data.comment.updated_at) : "";
        commentHtml = `
            <div class="card-comment-active">
                <div class="cca-head"><i class="ti ti-alert-triangle"></i> Активный комментарий</div>
                <div class="cca-text">${escapeHtml(data.comment.text)}</div>
                <div class="cca-meta">${escapeHtml(data.comment.author || "")}${dt ? " · " + dt : ""}</div>
                <button class="card-btn danger" onclick="clearCameraComment()"><i class="ti ti-x"></i> Снять комментарий</button>
            </div>`;
    }

    const webUrl = "http://" + ip + "/doc/page/login.asp";

    var isViewer = (window.CURRENT_USER_ROLE === "viewer");

    var uploadBlockHtml = isViewer ? "" : `
            <label class="card-btn"><i class="ti ti-upload"></i> Загрузить фото
                <input type="file" accept="image/jpeg,image/png" style="display:none" onchange="uploadCameraPhoto(this)">
            </label>`;

    var isCompact = !!cardVerifyCtx;
    var shopBlockHtml = isViewer ? "" : `
        <div class="card-field">
            <label>Подразделение</label>
            <select id="cardShop" onchange="onShopSelectChange()">
                <option value="">— Выберите подразделение —</option>
            </select>
            <div id="cardShopCustomWrap" style="display:none;margin-top:6px;gap:6px;">
                <input id="cardShopCustom" type="text" placeholder="Впишите название подразделения" style="flex:1;">
                <button class="card-btn" onclick="saveCustomShop()" style="white-space:nowrap;"><i class="ti ti-check"></i> Готово</button>
            </div>
        </div>`;
    var descBlockHtml = isViewer ? "" : `
        <div class="card-field">
            <label>Описание</label>
            <textarea id="cardDescription" rows="2" placeholder="Например: камера на входе склада, 2 этаж">${escapeHtml(data.description || "")}</textarea>
        </div>
        <button class="card-btn" onclick="saveCameraInfo()"><i class="ti ti-device-floppy"></i> Сохранить описание</button>`;
    if(isCompact){ commentHtml = ""; descBlockHtml = ""; }

    var verifyBlockHtml = "";
    if(cardVerifyCtx && cardVerifyCtx.mode === 'create'){
        verifyBlockHtml = ''
          + '<div class="card-verify-box cvb-create">'
          +   '<div class="cvb-text">\u0417\u0430\u043f\u043e\u043b\u043d\u0438\u0442\u0435 \u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b\u0435\u043d\u0438\u0435 \u0438, \u0435\u0441\u043b\u0438 \u0435\u0441\u0442\u044c, \u0444\u043e\u0442\u043e \u2014 \u043f\u0440\u043e\u0444\u0438\u043b\u044c \u0441\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u0441\u044f, \u043a\u0430\u043c\u0435\u0440\u0430 \u0443\u0439\u0434\u0451\u0442 \u0438\u0437 \u00ab\u041d\u0435 \u0437\u0430\u0432\u0435\u0434\u0435\u043d\u044b\u00bb.</div>'
          +   '<button class="card-btn cvb-confirm cvb-create-btn" onclick="finishCardCreate()"><i class="ti ti-check"></i> \u0413\u043e\u0442\u043e\u0432\u043e</button>'
          + '</div>';
    } else if(cardVerifyCtx){
        var vc = cardVerifyCtx;
        var wasName = vc.was || (data.name || ip);
        var nowName = vc.now || (data.name || ip);
        var nameLine = (wasName === nowName)
            ? '<b>\u00ab'+escapeHtml(nowName)+'\u00bb</b>'
            : '<b>\u00ab'+escapeHtml(wasName)+'\u00bb</b> \u2192 <b>\u00ab'+escapeHtml(nowName)+'\u00bb</b>';
        var stLine = '';
        if(vc.was_state && vc.was_state !== '\u0420\u0430\u0431\u043e\u0447\u0435\u0435'){
            stLine = '<div style="margin-top:4px;">\u0421\u0442\u0430\u0442\u0443\u0441: <span style="color:#f08a8a;">'+escapeHtml(vc.was_state)+'</span> \u2192 <span style="color:#5dca8f;">\u0420\u0430\u0431\u043e\u0447\u0435\u0435</span></div>';
        }
        verifyBlockHtml = ''
          + '<div class="card-verify-box">'
          +   '<div class="cvb-head"><i class="ti ti-alert-triangle"></i> \u0427\u0442\u043e \u0438\u0437\u043c\u0435\u043d\u0438\u043b\u043e\u0441\u044c</div>'
          +   '<div class="cvb-text">'+nameLine+stLine+'</div>'
          +   '<div class="cvb-hint"><i class="ti ti-eye"></i> \u041f\u0440\u043e\u0432\u0435\u0440\u044c\u0442\u0435: \u0444\u043e\u0442\u043e \u0441\u043e\u043e\u0442\u0432\u0435\u0442\u0441\u0442\u0432\u0443\u0435\u0442 \u043a\u0430\u043c\u0435\u0440\u0435?</div>'
          +   '<button class="card-btn cvb-confirm cvb-verify-btn" onclick="confirmCardVerify()"><i class="ti ti-circle-check"></i> \u041f\u043e\u0434\u0442\u0432\u0435\u0440\u0434\u0438\u0442\u044c</button>'
          + '</div>';
    }
    body.innerHTML = `
        <div class="card-header">
            <div>
                <div class="card-title">${escapeHtml(data.name || ip)} ${statusBadge}</div>
                </div>
            <div class="card-meta">
                <div class="cm-row"><span class="cm-l">Регистратор</span><b class="cm-v" id="cardVipServer">${escapeHtml(String(((window.videoipIndex || {})[ip] || {}).server || "—"))}</b></div>
                <div class="cm-row"><span class="cm-l">№ камеры</span><b class="cm-v" id="cardVipNum">${escapeHtml(String(((window.videoipIndex || {})[ip] || {}).num || "—"))}</b></div>
                <div class="cm-row"><span class="cm-l">IP-адрес</span><b class="cm-v mono">${escapeHtml(ip)}</b></div>
                <div class="cm-ping">
                    <button class="card-ping-btn" id="cardPingBtn" onclick="pingCamera('${escapeHtml(ip)}')"><i class="ti ti-radar-2"></i> Ping</button>
                    <span class="card-ping-result" id="cardPingResult"></span>
                </div>
            </div>
            <button class="card-close" onclick="closeCameraCard()"><i class="ti ti-x"></i></button>
        </div>

        ${photosHtml}

        <div class="card-actions-row">
            ${uploadBlockHtml}
            <a class="card-btn primary" href="${escapeHtml(webUrl)}" target="_blank" rel="noopener"><i class="ti ti-external-link"></i> Открыть камеру</a>
        </div>
        ${isCompact ? '' : `<div class="card-hint">Ссылка открывается в браузере. Для старых камер настройте режим Internet Explorer в Microsoft Edge (см. подсказку у администратора).</div>`}
        ${shopBlockHtml}
        ${descBlockHtml}
        ${verifyBlockHtml}
        ${isCompact ? '' : `
        ${commentHtml}
        <div class="card-field" style="margin-top:14px;">
            <label>${data.comment ? "Изменить комментарий" : "Добавить комментарий (причина нерабочего состояния)"}</label>
            <textarea id="cardNewComment" rows="2" placeholder="Например: снята на время ремонта / нет доступа"></textarea>
            <button class="card-btn warn" onclick="saveCameraComment()"><i class="ti ti-message-plus"></i> Сохранить комментарий</button>
        </div>
        <div class="card-history">
            <div class="card-history-head" onclick="toggleCardHistory()"><i class="ti ti-history"></i> История комментариев <i class="ti ti-chevron-down" id="histChevron"></i></div>
            <div id="cardHistoryList" class="card-history-list" style="display:none;"></div>
        </div>`}
    `;
    loadShopsIntoCard(data.shop || "");
}

/* --- цеха в карточке --- */
function loadShopsIntoCard(currentShop){
    var sel = document.getElementById("cardShop");
    if(!sel) return;
    fetch("camera.php?path=shops", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            var shops = (d.shops || []).map(function(s){ return s.name; });
            var html = '<option value="">— Выберите подразделение —</option>';
            var found = false;
            shops.forEach(function(name){
                var sel2 = (name === currentShop) ? " selected" : "";
                if(name === currentShop) found = true;
                html += '<option value="' + escapeHtml(name) + '"' + sel2 + '>' + escapeHtml(name) + '</option>';
            });
            if(currentShop && !found){
                html += '<option value="' + escapeHtml(currentShop) + '" selected>' + escapeHtml(currentShop) + ' (вне списка)</option>';
            }
            sel.innerHTML = html;
        })
        .catch(function(){});
}

function onShopSelectChange(){
    var sel = document.getElementById("cardShop");
    var ci = document.getElementById("cardShopCustom");
    var wrap = document.getElementById("cardShopCustomWrap");
    if(!sel) return;
    if(sel.value === "__custom__"){
        if(wrap) wrap.style.display = "flex";
        if(ci) ci.focus();
    } else {
        if(wrap) wrap.style.display = "none";
        saveShopOnly(sel.value);
    }
}

function saveShopOnly(shopVal){
    if(!currentCardIp) return;
    var desc = document.getElementById("cardDescription");
    var fd = new FormData();
    fd.append("shop", shopVal);
    fd.append("description", desc ? desc.value : "");
    fd.append("web_url", "");
    fetch("camera.php?path=camera/" + encodeURIComponent(currentCardIp) + "/info", {method:"POST", body:fd})
        .then(function(r){ return r.json(); })
        .then(function(){ toast(shopVal ? "Подразделение сохранено" : "Подразделение очищено"); if(typeof refreshCommentsCache==="function") refreshCommentsCache(); })
        .catch(function(){ toast("Ошибка сохранения подразделения"); });
}

function saveCustomShop(){
    var ci = document.getElementById("cardShopCustom");
    if(!ci) return;
    var val = ci.value.trim();
    if(!val){ toast("Впишите название подразделения"); return; }
    saveShopOnly(val);
}

/* --- действия в карточке --- */

function saveCameraInfo(){
    if(!currentCardIp) return;
    const desc = document.getElementById("cardDescription").value;
    const url = "";  // ссылка формируется автоматически по IP
    const fd = new FormData();
    var shopSel = document.getElementById("cardShop");
    var shopVal = shopSel ? shopSel.value : "";
    if(shopVal === "__custom__"){
        var ci = document.getElementById("cardShopCustom");
        shopVal = ci ? ci.value.trim() : "";
    }
    fd.append("description", desc);
    fd.append("web_url", url);
    fd.append("shop", shopVal);
    fetch("camera.php?path=camera/" + encodeURIComponent(currentCardIp) + "/info", {method:"POST", body:fd})
        .then(r => r.json())
        .then(() => { toast("Сохранено"); })
        .catch(() => toast("Ошибка сохранения"));
}

function saveCameraComment(){
    if(!currentCardIp) return;
    const text = document.getElementById("cardNewComment").value.trim();
    if(!text){ toast("Введите текст комментария"); return; }
    const fd = new FormData();
    fd.append("text", text);
    fetch("camera.php?path=camera/" + encodeURIComponent(currentCardIp) + "/comment", {method:"POST", body:fd})
        .then(r => r.json())
        .then(() => { toast("Комментарий сохранён"); reloadCard(); refreshCommentsCache(); })
        .catch(() => toast("Ошибка"));
}

function clearCameraComment(){
    if(!currentCardIp) return;
    fetch("camera.php?path=camera/" + encodeURIComponent(currentCardIp) + "/comment", {method:"DELETE"})
        .then(r => r.json())
        .then(() => { toast("Комментарий снят"); reloadCard(); refreshCommentsCache(); })
        .catch(() => toast("Ошибка"));
}

function uploadCameraPhoto(input){
    if(!currentCardIp || !input.files || !input.files[0]) return;
    const fd = new FormData();
    fd.append("file", input.files[0]);
    toast("Загрузка фото...");
    fetch("camera.php?path=camera/" + encodeURIComponent(currentCardIp) + "/photo", {method:"POST", body:fd})
        .then(r => r.json())
        .then(d => { if(d.ok){ toast("Фото загружено"); reloadCard(); } else { toast(d.detail || "Ошибка"); } })
        .catch(() => toast("Ошибка загрузки"));
}

function deleteCameraPhoto(photoId){
    if(!currentCardIp) return;
    if(!confirm("\u0412\u044b \u0442\u043e\u0447\u043d\u043e \u0445\u043e\u0442\u0438\u0442\u0435 \u0443\u0434\u0430\u043b\u0438\u0442\u044c \u044d\u0442\u043e \u0444\u043e\u0442\u043e? \u0414\u0435\u0439\u0441\u0442\u0432\u0438\u0435 \u043d\u0435\u043e\u0431\u0440\u0430\u0442\u0438\u043c\u043e.")) return;
    fetch("camera.php?path=camera/" + encodeURIComponent(currentCardIp) + "/photo/" + photoId, {method:"DELETE"})
        .then(r => r.json())
        .then(() => { toast("Фото удалено"); reloadCard(); })
        .catch(() => toast("Ошибка"));
}

function toggleCardHistory(){
    const list = document.getElementById("cardHistoryList");
    const chev = document.getElementById("histChevron");
    if(!list) return;
    const open = list.style.display !== "none";
    if(open){ list.style.display = "none"; if(chev) chev.style.transform=""; return; }

    list.style.display = "block";
    if(chev) chev.style.transform = "rotate(180deg)";
    list.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    fetch("camera.php?path=camera/" + encodeURIComponent(currentCardIp) + "/history", {cache:"no-store"})
        .then(r => r.json())
        .then(d => {
            const h = d.history || [];
            if(h.length === 0){ list.innerHTML = `<div class="empty-note">История пуста</div>`; return; }
            list.innerHTML = h.map(item => `
                <div class="hist-item">
                    <div class="hist-text">${escapeHtml(item.text)}</div>
                    <div class="hist-meta">${escapeHtml(item.author || "")} · закрыт ${formatUnix(item.closed_at)}</div>
                </div>
            `).join("");
        })
        .catch(() => { list.innerHTML = `<div class="empty-note">Ошибка загрузки</div>`; });
}

function reloadCard(){
    if(currentCardIp) openCameraCard(currentCardIp);
}

function refreshCommentsCache(){
    fetch("camera.php?path=comments", {cache:"no-store"})
        .then(r => r.json())
        .then(d => { camerasComments = d.comments || {}; renderCamerasPage(); })
        .catch(() => {});
}

/* --- утилиты --- */

function formatUnix(ts){
    if(!ts) return "";
    const d = new Date(ts * 1000);
    const p = n => String(n).padStart(2, "0");
    return `${p(d.getDate())}.${p(d.getMonth()+1)}.${d.getFullYear()} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

let _toastTimer = null;
function toast(msg){
    let t = document.getElementById("miniToast");
    if(!t){
        t = document.createElement("div");
        t.id = "miniToast";
        t.className = "mini-toast";
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}


/* --- лайтбокс просмотра фото --- */
function openPhotoLightbox(src){
    let lb = document.getElementById("photoLightbox");
    if(!lb){
        lb = document.createElement("div");
        lb.id = "photoLightbox";
        lb.className = "photo-lightbox";
        lb.onclick = function(e){ if(e.target === lb) closePhotoLightbox(); };
        lb.innerHTML = `
            <div class="pl-inner">
                <button class="pl-close" onclick="closePhotoLightbox()"><i class="ti ti-x"></i></button>
                <img id="plImg" src="" alt="фото">
            </div>`;
        document.body.appendChild(lb);
        document.addEventListener("keydown", function(e){
            if(e.key === "Escape") closePhotoLightbox();
        });
    }
    document.getElementById("plImg").src = src;
    lb.classList.add("open");
}

function closePhotoLightbox(){
    const lb = document.getElementById("photoLightbox");
    if(lb) lb.classList.remove("open");
}


/* --- показать фото камеры по IP (для клика по иконке в списках) --- */
function openCameraPhotoLightbox(ip){
    fetch("camera.php?path=camera/" + encodeURIComponent(ip), {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            if(data.photos && data.photos.length){
                const src = "camera.php?path=photo/" + encodeURIComponent(data.photos[0].filename);
                openPhotoLightbox(src);
            } else {
                // фото нет — открываем карточку, чтобы можно было загрузить
                openCameraCard(ip);
            }
        })
        .catch(() => openCameraCard(ip));
}


/* --- фильтр по подразделению --- */
function loadShopsMap(){
    fetch("camera.php?path=shops-map", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){ camerasShops = d.map || {}; renderCamerasPage(); })
        .catch(function(){ camerasShops = {}; });
}

function loadShopsFilterList(){
    var sel = document.getElementById("camerasShopFilter");
    if(!sel) return;
    fetch("camera.php?path=shops", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            var html = '<option value="">Все подразделения</option>';
            (d.shops || []).forEach(function(s){
                if(s.cameras > 0){
                    html += '<option value="' + escapeHtml(s.name) + '">' + escapeHtml(s.name) + ' (' + s.cameras + ')</option>';
                }
            });
            sel.innerHTML = html;
            sel.value = camerasShopFilterValue;
        })
        .catch(function(){});
}

function onShopFilterChange(){
    var sel = document.getElementById("camerasShopFilter");
    camerasShopFilterValue = sel ? sel.value : "";
    renderCamerasPage();
}


/* ============ PING КАМЕРЫ ============ */
/* Пингует СЕРВЕР мониторинга, а не компьютер пользователя: браузер запустить cmd
   не может (и не должен — иначе любой сайт выполнял бы команды у посетителя).
   Плюс пинг с сервера диагностичнее: он в той же сети, что камеры. */

function pingCamera(ip, resultId, btnId){
    const box = document.getElementById(resultId || "cardPingResult");
    const btn = document.getElementById(btnId    || "cardPingBtn");
    if(!box) return;

    box.className = "card-ping-result wait";
    box.textContent = "проверяю…";
    if(btn) btn.disabled = true;

    fetch("camera.php?path=ping/" + encodeURIComponent(ip), {cache:"no-store"})
        .then(r => r.json())
        .then(d => {
            if(btn) btn.disabled = false;

            if(d && d.detail){
                box.className = "card-ping-result bad";
                box.textContent = d.detail;
                return;
            }
            if(d && d.alive){
                let t = d.received + " из " + d.sent;
                if(d.avg_ms != null) t += " · " + d.avg_ms + " мс";
                if(d.loss) t += " · потери " + d.loss + "%";
                box.className = "card-ping-result ok";
                box.textContent = t;
            } else {
                box.className = "card-ping-result bad";
                box.textContent = "не отвечает · 0 из " + ((d && d.sent) || 4);
            }
        })
        .catch(() => {
            if(btn) btn.disabled = false;
            box.className = "card-ping-result bad";
            box.textContent = "ошибка запроса";
        });
}


/* ============ ИНДЕКС «IP -> РЕГИСТРАТОР + НОМЕР КАНАЛА» ============ */
/* Грузится ОДИН раз на страницу. Источник — /mnt/camera_db/Видео IP.xlsx,
   тот же файл, из которого строится отчёт «Видео IP». */

window.videoipIndex = window.videoipIndex || null;
var _vipPromise = null;

function loadVideoipIndex(){
    if(_vipPromise) return _vipPromise;
    _vipPromise = fetch("camera.php?path=videoip-index", {cache:"no-store"})
        .then(r => r.json())
        .then(d => {
            window.videoipIndex = (d && d.index) || {};
            return window.videoipIndex;
        })
        .catch(() => {
            window.videoipIndex = {};
            return window.videoipIndex;
        });
    return _vipPromise;
}

/* Дозаполняет открытую карточку, если её открыли РАНЬШЕ, чем приехал индекс. */
function fillCardVip(ip){
    const vip = (window.videoipIndex || {})[ip] || {};
    const s = document.getElementById("cardVipServer");
    const n = document.getElementById("cardVipNum");
    if(s) s.textContent = vip.server != null ? String(vip.server) : "—";
    if(n) n.textContent = vip.num    != null ? String(vip.num)    : "—";
}

loadVideoipIndex().then(() => {
    if(window.currentCardIp) fillCardVip(window.currentCardIp);
});
