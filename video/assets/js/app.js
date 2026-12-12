/* ============ STATE ============ */

let allCameras = [];
let currentTrendPeriod = "month";
let currentStatusFilter = "ALL";
let currentPage = 1;
let pageSize = 10;

/* ============ HELPERS ============ */

function escapeHtml(value){
    return String(value ?? "")
        .replaceAll("&", "&amp;")
        .replaceAll("<", "&lt;")
        .replaceAll(">", "&gt;")
        .replaceAll('"', "&quot;")
        .replaceAll("'", "&#039;");
}

function durationToMinutes(text){
    if(!text) return 0;
    let min = 0;
    const d = text.match(/(\d+)\s*д/);
    const h = text.match(/(\d+)\s*ч/);
    const m = text.match(/(\d+)\s*мин/);
    if(d) min += parseInt(d[1]) * 1440;
    if(h) min += parseInt(h[1]) * 60;
    if(m) min += parseInt(m[1]);
    return min;
}

function minutesToText(min){
    min = Math.round(min);
    const d = Math.floor(min / 1440);
    const h = Math.floor((min % 1440) / 60);
    const m = min % 60;
    if(d) return `${d} д ${h} ч`;
    if(h) return `${h} ч ${m} мин`;
    return `${m} мин`;
}

function formatLastCheck(value){
    if(!value) return "—";
    // "YYYY-MM-DD HH:MM:SS" -> просто время, либо "вчера, HH:MM" при необходимости можно расширить
    const parts = value.split(" ");
    return parts.length > 1 ? parts[1].slice(0, 5) : value;
}

/* ============ NAV (заглушки для будущих страниц) ============ */

const PAGE_TITLES = {
    overview: ["Обзор системы", "Общее состояние видеонаблюдения"],
    events: ["История событий", "Полная лента падений и восстановлений видеокамер"],
    stats: ["Статистика", "Аналитика доступности видеонаблюдения"],
    cameras: ["Видеокамеры", "Карточки видеокамер: фото, ссылки, комментарии"],
    settings: ["Настройки", "Управление системой мониторинга"],
    reports: ["Отчёты", "Выгрузка данных по видеокамерам"],
    videoip: ["Реестр IP-адресов", "Видеокамеры, рабочие места и оборудование предприятия"],
    nvr: ["Видеосерверы", "Видеорегистраторы: диски и их состояние"],
    map: ["Карта объекта", "Расположение видеокамер и сетевое оборудование"]
};

function scrollPageTop(){
    var doit = function(){
        try { document.documentElement.scrollTop = 0; } catch(e){}
        try { document.body.scrollTop = 0; } catch(e){}
        try { window.scrollTo(0, 0); } catch(e){}
        var m = document.querySelector(".main"); if(m) m.scrollTop = 0;
    };
    doit();
    if(window.requestAnimationFrame){ requestAnimationFrame(doit); }
    setTimeout(doit, 0);
}

function switchPage(page){
    // при переходе на другую страницу — всегда показываем её с начала
    scrollPageTop();
    document.querySelectorAll(".nav-item[data-page]").forEach(i => {
        i.classList.toggle("active", i.dataset.page === page);
    });

    document.getElementById("page-overview").style.display = page === "overview" ? "" : "none";
    document.getElementById("page-events").style.display = page === "events" ? "" : "none";
    var _ps = document.getElementById("page-stats"); if(_ps) _ps.style.display = page === "stats" ? "" : "none";
    var _pc = document.getElementById("page-cameras"); if(_pc) _pc.style.display = page === "cameras" ? "" : "none";
    var _pst = document.getElementById("page-settings"); if(_pst) _pst.style.display = page === "settings" ? "" : "none";
    var _prp = document.getElementById("page-reports"); if(_prp) _prp.style.display = page === "reports" ? "" : "none";
    var _pmp = document.getElementById("page-map"); if(_pmp) _pmp.style.display = page === "map" ? "" : "none";
    var _pvi = document.getElementById("page-videoip"); if(_pvi) _pvi.style.display = page === "videoip" ? "" : "none";
    var _pnvr = document.getElementById("page-nvr"); if(_pnvr) _pnvr.style.display = page === "nvr" ? "" : "none";
    if(page === "nvr" && typeof loadNvrPage === "function") loadNvrPage();
    if(page === "videoip" && typeof loadVideoipPage === "function") loadVideoipPage();

    const titles = PAGE_TITLES[page];
    if(titles){
        document.getElementById("pageTitle").textContent = titles[0];
        document.getElementById("pageSubtitle").textContent = titles[1];
    }

    if(page === "events"){
        closeNotifDropdown();
        markNotificationsSeen();
        loadEventsHistory();
    }

    if(page === "stats"){
        closeNotifDropdown();
        loadStatsPage();
    }

    if(page === "cameras"){
        closeNotifDropdown();
        loadCamerasPage();
    }
    if(page === "map"){
        closeNotifDropdown();
        loadMapPage();
    }

    if(page === "settings"){
        closeNotifDropdown();
        loadSettingsPage();
    }
}

function initNav(){
    document.querySelectorAll(".nav-item[data-page], a[data-page]").forEach(item => {
        item.addEventListener("click", (e) => {
            const page = item.dataset.page;

            if(page === "overview" || page === "events" || page === "stats" || page === "cameras" || page === "settings" || page === "reports" || page === "map" || page === "videoip" || page === "nvr"){
                e.preventDefault();
                switchPage(page);
                return;
            }

            e.preventDefault();

            if(!item.classList.contains("nav-item")) return;

            const original = item.innerHTML;
            item.innerHTML += ' <span style="margin-left:auto;font-size:10px;opacity:.7;">скоро</span>';
            setTimeout(() => { item.innerHTML = original; }, 1400);
        });
    });
}

/* ============ STATUS / KPI / CAMERA LIST ============ */

function loadVideoservers(){
    fetch("api.php?endpoint=videoservers", {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const box = document.getElementById("vsList");
            if(!box) return;
            const servers = data.servers || [];
            if(servers.length === 0){
                box.innerHTML = '<div class="vs-loading">Нет серверов</div>';
                return;
            }
            let html = "";
            servers.forEach(s => {
                const up = String(s.status).toUpperCase() === "UP";
                html += '<div class="vs-item" title="' + escapeHtml(s.ip) + '">'
                     + '<span class="vs-dot ' + (up ? "up" : "down") + '"></span>'
                     + '<span class="vs-name">' + escapeHtml(s.name) + '</span>'
                     + '</div>';
            });
            box.innerHTML = html;
        })
        .catch(() => {
            const box = document.getElementById("vsList");
            if(box) box.innerHTML = '<div class="vs-loading">Ошибка</div>';
        });
}

function loadStatus(){
    try {
        const _sv = localStorage.getItem("perPage_overview");
        if(_sv){ const _s = document.getElementById("perPage"); if(_s){ _s.value = _sv; } pageSize = _sv === "all" ? Infinity : parseInt(_sv, 10); }
    } catch(e){}
    fetch("api.php?endpoint=status", {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            if(!data || !data.summary){ netFail(); return; }
            netOk();
            const s = data.summary || {};
            allCameras = data.cameras || [];

            const total = Number(s.total || 0);
            const up = Number(s.up || 0);
            const down = Number(s.down || 0);

            document.getElementById("kpiTotal").textContent = total;
            document.getElementById("kpiUp").textContent = up;
            document.getElementById("kpiDown").textContent = down;
            document.getElementById("kpiUpSub").textContent = total ? "от общего числа" : "—";
            document.getElementById("kpiDownSub").textContent = total ? "требуют внимания" : "—";
            /* kpi-bar + стрелки-значки (замена спарклайна) */
            if(total){
                const upPct = (up/total)*100, dnPct = (down/total)*100;
                const ub = document.getElementById("kpiUpBar");   if(ub) ub.style.width = upPct.toFixed(1) + "%";
                const db = document.getElementById("kpiDownBar"); if(db) db.style.width = dnPct.toFixed(1) + "%";
                const ut = document.getElementById("kpiUpTrend"); if(ut) ut.innerHTML = '<i class="ti ti-arrow-up-right"></i>' + upPct.toFixed(0) + '%';
                const dt = document.getElementById("kpiDownTrend"); if(dt) dt.innerHTML = '<i class="ti ti-arrow-down-right"></i>' + dnPct.toFixed(0) + '%';
            }
            document.getElementById("updatedTime").textContent = escapeHtml((data.updated || "—").split(" ")[1] || data.updated || "—");

            document.getElementById("legUp").textContent = up;
            document.getElementById("legDown").textContent = down;
            document.getElementById("legTotal").textContent = total;

            const downCams = allCameras.filter(c => String(c.status).toUpperCase() === "DOWN");
            if(downCams.length){
                const avgMin = downCams.reduce((sum, c) => sum + durationToMinutes(c.duration), 0) / downCams.length;
                document.getElementById("kpiAvgDown").textContent = minutesToText(avgMin);
            }else{
                document.getElementById("kpiAvgDown").textContent = "0 мин";
            }

            updateDonutChart(up, down);
            // подтягиваем активные комментарии для подсветки/фильтра
            if(typeof camerasComments === "undefined" || Object.keys(camerasComments||{}).length === 0){
                fetch("camera.php?path=comments", {cache:"no-store"})
                    .then(r => r.json())
                    .then(cd => { window.camerasComments = cd.comments || {}; renderCameraList(); })
                    .catch(() => renderCameraList());
            }
            renderCameraList();
        })
        .catch(err => {
            netFail();
            document.getElementById("camList").innerHTML =
                `<div class="empty-note">Нет связи с сервером: ${escapeHtml(err.message)}</div>`;
        });
}

function setStatusFilter(value){
    currentStatusFilter = value;
    currentPage = 1;
    document.querySelectorAll(".pill[data-filter]").forEach(p => {
        p.classList.toggle("active", p.dataset.filter === value);
    });
    renderCameraList();
}

function onSearchInput(){
    currentPage = 1;
    renderCameraList();
}

function onPerPageChange(){
    const val = document.getElementById("perPage").value;
    try { localStorage.setItem("perPage_overview", val); } catch(e){}
    pageSize = val === "all" ? Infinity : parseInt(val, 10);
    currentPage = 1;
    renderCameraList();
}

function changePage(delta){
    currentPage += delta;
    renderCameraList();
}

function renderCameraList(){
    const search = document.getElementById("search").value.toLowerCase().trim();

    let rows = allCameras.filter(cam => {
        const name = String(cam.name || "").toLowerCase();
        const ip = String(cam.ip || "").toLowerCase();
        const status = String(cam.status || "").toUpperCase();

        if(search && !name.includes(search) && !ip.includes(search)) return false;
        if(currentStatusFilter === "COMMENT"){
            if(!(window.camerasComments && window.camerasComments[cam.ip])) return false;
        } else if(currentStatusFilter !== "ALL" && status !== currentStatusFilter){
            return false;
        }
        return true;
    });

    rows.sort((a, b) => {
        const sa = String(a.status).toUpperCase() === "DOWN" ? 0 : 1;
        const sb = String(b.status).toUpperCase() === "DOWN" ? 0 : 1;
        if(sa !== sb) return sa - sb;
        return durationToMinutes(b.duration) - durationToMinutes(a.duration);
    });

    const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
    if(currentPage > totalPages) currentPage = totalPages;
    if(currentPage < 1) currentPage = 1;

    const start = (currentPage - 1) * pageSize;
    const visible = pageSize === Infinity ? rows : rows.slice(start, start + pageSize);

    const box = document.getElementById("camList");

    const pageInfo = document.getElementById("pageInfo");
    renderPageNums(currentPage, totalPages, "pageNums", "goToPage");
    if(pageInfo){ const _n = rows.length; if(pageSize === Infinity){ pageInfo.textContent = `Показано все ${_n}`; } else { const _a = start + 1, _b = Math.min(start + pageSize, _n); pageInfo.textContent = `Показано ${_a}–${_b} из ${_n}`; } }

    const prevBtn = document.getElementById("prevPageBtn");
    const nextBtn = document.getElementById("nextPageBtn");
    if(prevBtn) prevBtn.disabled = currentPage <= 1;
    if(nextBtn) nextBtn.disabled = currentPage >= totalPages;

    if(visible.length === 0){
        box.innerHTML = `<div class="empty-note">Нет видеокамер для отображения</div>`;
        return;
    }

    let html = "";

    visible.forEach(cam => {
        const isUp = String(cam.status).toUpperCase() === "UP";
        const lastCheck = formatLastCheck(cam.last_check);

        const rightCol = isUp
            ? (cam.ping_ms != null ? `<b>${cam.ping_ms} мс</b>` : `<b>—</b>`)
            : `<b>${escapeHtml(cam.duration || "—")}</b>`;

        html += `
            <div class="cam-row cam-clickable" onclick="if(typeof openCameraCard==='function')openCameraCard('${escapeHtml(cam.ip)}')">
                <div class="cam-icon ${isUp ? "up" : "down"} cam-icon-click" onclick="event.stopPropagation();if(typeof openCameraPhotoLightbox==='function')openCameraPhotoLightbox('${escapeHtml(cam.ip)}')"><i class="ti ti-camera"></i></div>
                <div class="cam-main">
                    <div class="cam-name">${escapeHtml(cam.name)}</div>
                    <div class="cam-ip">${escapeHtml(cam.ip)}</div>
                    ${(window.camerasComments && window.camerasComments[cam.ip]) ? '<div class="cam-comment"><i class="ti ti-alert-triangle"></i> ' + escapeHtml(window.camerasComments[cam.ip]) + '</div>' : ''}
                </div>
                <div class="cam-ipcol"><b>${escapeHtml(cam.ip)}</b></div>
                <div class="cam-mid">
                    <div class="cam-status ${isUp ? "up" : "down"}">${isUp ? "Доступна" : "Недоступна"}</div>
                </div>
                <div class="cam-right"><b>${escapeHtml(lastCheck)}</b></div>
                <div class="cam-right ${isUp ? "" : "bad"}">${rightCol}</div>
            </div>
        `;
    });

    box.innerHTML = html;
}

/* ============ TOP PROBLEM CAMERAS ============ */

function toggleCameraIncidents(row, idx){
    const dropdown = document.getElementById("camInc_" + idx);
    if(!dropdown) return;

    const isOpen = dropdown.classList.contains("open");

    document.querySelectorAll(".cam-incidents-dropdown.open").forEach(d => d.classList.remove("open"));
    document.querySelectorAll(".problem-row.active-row").forEach(r => r.classList.remove("active-row"));

    if(isOpen) return;

    dropdown.classList.add("open");
    row.classList.add("active-row");
    dropdown.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    const name = row.dataset.camName;
    const ip = row.dataset.camIp;

    fetch("api.php?endpoint=events&limit=300&period=month", {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const events = (data.events || []).filter(ev => ev.name === name && ev.ip === ip);

            if(events.length === 0){
                dropdown.innerHTML = `<div class="empty-note">Инцидентов не найдено</div>`;
                return;
            }

            let html = `<div class="notif-list">`;

            events.forEach(ev => {
                const isDown = String(ev.type).toUpperCase() === "DOWN";
                const title = isDown ? "Камера недоступна" : "Камера восстановлена";
                const sub = isDown
                    ? escapeHtml(ev.time)
                    : `${escapeHtml(ev.time)}${ev.downtime ? " \u00b7 простой " + escapeHtml(ev.downtime) : ""}`;

                const flapTag = ev.flap
                    ? '<span class="ev-flap" title="Потеря связи короче 3 минут — в счётчик падений не идёт">link flapping</span>'
                    : "";
                html += `
                    <div class="notif-item${ev.flap ? " is-flap" : ""}">
                        <div class="notif-icon ${isDown ? "down" : "up"}"><i class="ti ti-arrow-${isDown ? "down" : "up"}"></i></div>
                        <div class="notif-body">
                            <div class="notif-title">${title}</div>
                            <div class="notif-sub">${sub}${flapTag}</div>
                        </div>
                    </div>
                `;
            });

            html += `</div>`;

            dropdown.innerHTML = html;
        })
        .catch(err => {
            dropdown.innerHTML = `<div class="empty-note">Ошибка: ${escapeHtml(err.message)}</div>`;
        });
}
function loadTopProblems(){
    fetch("api.php?endpoint=stats&period=month", {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const top = data.top_problem_cameras || [];
            const box = document.getElementById("topProblems");
            const meta = document.getElementById("topMeta");
            if(top.length === 0){
                box.innerHTML = `<div class="empty-note">Нет данных за месяц</div>`;
                if(meta) meta.textContent = "за месяц";
                return;
            }
            // Аптайм приходит из API (поле uptime) — считается на бэкенде из точных
            // секунд. Раньше разбирали обратно округлённую строку total_downtime.
            const rows = top.slice(0, 6).map(item => ({ ...item, uptime: Number(item.uptime || 0) }));
            const crit = rows.filter(r => r.uptime < 97).length;
            if(meta){
                meta.innerHTML = crit
                    ? `<span class="badge-crit">${crit} ${pluralCameras(crit)}</span> · за месяц`
                    : "за месяц";
            }
            let html = `<div class="tp-grid tp-head">
                    <div></div>
                    <div>Видеокамера</div>
                    <div class="tp-c tp-hide-m">IP-адрес</div>
                    <div class="tp-c tp-hide-m">Простой</div>
                    <div class="tp-c">Инцидентов</div>
                    <div class="tp-c tp-hide-m">Аптайм</div>
                </div>`;
            rows.forEach((item, idx) => {
                const rankCls = idx < 3 ? ` r${idx + 1}` : "";
                const uptColor = item.uptime >= 99 ? "var(--green)" : (item.uptime >= 97 ? "var(--orange)" : "var(--red)");
                const uptTxt = item.uptime.toFixed(1) + "%";
                html += `
                    <div class="problem-row-wrap">
                        <div class="tp-grid tp-row problem-row" data-cam-name="${escapeHtml(item.name)}" data-cam-ip="${escapeHtml(item.ip)}">
                            <div class="tp-rank${rankCls}">${idx + 1}</div>
                            <div>
                                <div class="tp-name">${escapeHtml(item.name)}</div>
                                <div class="tp-msub-only tp-ip">${escapeHtml(item.ip)}</div>
                            </div>
                            <div class="tp-c tp-ip tp-hide-m">${escapeHtml(item.ip)}</div>
                            <div class="tp-c tp-val tp-hide-m">${escapeHtml(item.total_downtime || "—")}</div>
                            <div class="tp-c tp-cnt">${item.incidents}</div>
                            <div class="tp-upt tp-hide-m">
                                <span class="p" style="color:${uptColor}">${uptTxt}</span>
                                <span class="tp-bar"><i style="width:${item.uptime.toFixed(1)}%;background:${uptColor}"></i></span>
                            </div>
                        </div>
                        <div class="tp-msub">
                            <span class="tp-val">${escapeHtml(item.total_downtime || "—")}</span>
                            <span class="tp-bar"><i style="width:${item.uptime.toFixed(1)}%;background:${uptColor}"></i></span>
                            <span class="p tp-val" style="color:${uptColor};font-weight:700">${uptTxt}</span>
                        </div>
                        <div class="cam-incidents-dropdown" id="camInc_${idx}"></div>
                    </div>
                `;
            });
            box.innerHTML = html;
            box.querySelectorAll(".problem-row-wrap").forEach((wrapEl, idx) => {
                const row = wrapEl.querySelector(".problem-row");
                if(!row) return;
                row.addEventListener("click", () => toggleCameraIncidents(row, idx));
            });
        })
        .catch(err => {
            document.getElementById("topProblems").innerHTML =
                `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}
var PERIOD_TITLES = { day:"день", week:"неделю", month:"месяц", year:"год" };
function loadStatsPanel(period){
    // период приходит от кнопок [День][Неделя][Месяц][Год] (см. loadTrend).
    // Раньше здесь было жёстко зашито "month" — цифры не реагировали на кнопки.
    period = period || "month";
    var ttl = document.getElementById("statsPanelTitle");
    if(ttl) ttl.textContent = "Статистика за " + (PERIOD_TITLES[period] || "период");
    fetch("api.php?endpoint=stats&period=" + encodeURIComponent(period), {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            document.getElementById("statAvailability").textContent = Number(data.availability || 0).toFixed(1) + "%";
            document.getElementById("statIncidents").textContent = data.total_incidents ?? "—";
            var _ad = document.getElementById("statAvgDown");
            if(_ad) _ad.textContent = data.avg_downtime || "—";
            var _mt = document.getElementById("statMtbf");
            if(_mt) _mt.textContent = (data.mtbf_days != null) ? (data.mtbf_days + " дн") : "—";

            const top = data.top_problem_cameras || [];
            // общее время простоя за период - грубая сумма по топ-камерам (доступные данные API)
            // при желании можно расширить API отдельным полем total_downtime за весь период
        })
        .catch(() => {});
}

/* ============ TREND (данные -> charts.js) ============ */

function loadTrend(period){
    currentTrendPeriod = period;

    document.querySelectorAll("#trendPeriods .pbtn").forEach(btn => {
        btn.classList.toggle("active", btn.dataset.period === period);
    });

    fetch("api.php?endpoint=trend&period=" + encodeURIComponent(period), {cache:"no-store"})
        .then(r => r.json())
        .then(data => updateTrendChart(data.points || []))
        .catch(() => updateTrendChart([]));
    loadStatsPanel(period);   // цифры справа считаются за ТОТ ЖЕ период, что и график
}

function initTrendPeriodButtons(){
    document.querySelectorAll("#trendPeriods .pbtn").forEach(btn => {
        btn.addEventListener("click", () => loadTrend(btn.dataset.period));
    });
}

/* ============ EVENTS FEED ============ */

function loadEvents(){
    fetch("api.php?endpoint=events&limit=8", {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const events = data.events || [];
            const box = document.getElementById("eventsGrid");

            if(events.length === 0){
                box.innerHTML = `<div class="empty-note">Событий пока нет</div>`;
                return;
            }

            let html = "";

            // --- схлопывание кратких сбоев (сводка, а не журнал) ---
            const groupedEv = [];
            const flapByIpEv = {};
            events.forEach(ev => {
                if(!ev.flap){ groupedEv.push(ev); return; }   // реальное событие — как есть
                const k = ev.ip;
                if(flapByIpEv[k]){ flapByIpEv[k].count++; }
                else { flapByIpEv[k] = { ev: ev, count: 1 }; groupedEv.push(flapByIpEv[k]); }
            });

            groupedEv.forEach(item => {
                const isGroup = !!item.count;   // схлопнутый краткий сбой?
                const ev = isGroup ? item.ev : item;
                const isDown = String(ev.type).toUpperCase() === "DOWN";
                const timePart = (ev.time || "").split(" ")[1] || ev.time;

                html += `
                    <div class="ev${isGroup ? " is-flap" : ""}">
                        <div class="ev-icon" style="background:${isDown ? "var(--red)" : "var(--green)"}">
                            <i class="ti ti-arrow-${isDown ? "down" : "up"}"></i>
                        </div>
                        <div>
                            <div class="ev-name">Видеокамера ${escapeHtml(ev.name)}</div>
                            <div class="ev-sub">${isGroup
                                ? escapeHtml(ev.ip) + ' <span class="ev-flap" title="Потеря связи короче 3 минут — в счётчик падений не идёт">link flapping · ' + item.count + '</span>'
                                : (isDown ? "недоступна" : "восстановлена") + " · " + escapeHtml(ev.ip)}</div>
                            <div class="ev-sub">${escapeHtml(timePart)}</div>
                        </div>
                    </div>
                `;
            });

            box.innerHTML = html;
        })
        .catch(err => {
            document.getElementById("eventsGrid").innerHTML =
                `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}

/* ============ EVENTS HISTORY PAGE ============ */

let eventsHistoryData = [];
let currentEventsType = "ALL";
let currentEventsPeriod = "month";
let eventsCurrentPage = 1;
let eventsPageSize = 20;

const MONTHS_RU = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];

function dayLabel(dateObj){
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    const target = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate());

    if(target.getTime() === today.getTime()) return "Сегодня";
    if(target.getTime() === yesterday.getTime()) return "Вчера";

    return `${dateObj.getDate()} ${MONTHS_RU[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
}

function loadVideoipCheck(){
    var body = document.getElementById("videoipCheckBody");
    var meta = document.getElementById("videoipCheckMeta");
    if(!body) return;
    fetch("api.php?endpoint=videoip-check", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            var add = d.add || [], del = d.delete || [], ren = d.rename || [];
            // Четвёртая категория: есть на карте FPinger, но нет в реестре.
            var orph = d.orphan || [];
            var vipTotal = add.length + del.length + ren.length + orph.length;
            var vipDateShort = "";
            if(d.updated){
                var vipParts = String(d.updated).split(" ");
                var vipD = (vipParts[0] || "").split("-");   // [YYYY, MM, DD]
                var vipT = (vipParts[1] || "").split(":");   // [HH, MM, SS]
                if(vipD.length === 3 && vipT.length >= 2){
                    vipDateShort = vipD[2] + "." + vipD[1] + " · " + vipT[0] + ":" + vipT[1];
                } else {
                    vipDateShort = String(d.updated);
                }
            }
            var vipDate = vipDateShort ? ('<span class="vip-meta-date">' + escapeHtml(vipDateShort) + '</span>') : "";
            function vcc(n, icon, cls){ return n>0 ? '<span class="cards-cnt '+cls+'"><i class="ti '+icon+'"></i>'+n+'</span>' : ''; }
            var vcnt = vcc(add.length,'ti-map-pin-plus','cc-create') + vcc(ren.length,'ti-pencil','cc-verify')
                     + vcc(del.length,'ti-map-pin-minus','cc-del') + vcc(orph.length,'ti-help-circle','cc-mut');
            if(meta){
                if(vipTotal === 0){
                    meta.innerHTML = '<span class="vip-badge vip-badge-ok"><i class="ti ti-circle-check"></i> Расхождений нет</span>';
                } else {
                    meta.innerHTML = vcnt + ' <span class="vip-badge vip-badge-warn"><i class="ti ti-alert-triangle"></i> ' + pluralRasho(vipTotal) + '</span>';
                }
            }
            if(vipTotal === 0){
                body.innerHTML = '<div class="vip-ok"><i class="ti ti-circle-check"></i> Расхождений нет — реестр IP и карта совпадают</div>';
                return;
            }
            var html = "";
            html += vipGroup("➕ Нет на карте — добавить", add, "add");
            html += vipGroup("🗑️ Помечены на удаление — убрать с карты", del, "del");
            html += vipGroup("✏️ Переименовать на карте", ren, "ren");
            html += vipGroup("❓ Есть на карте, но нет в реестре", orph, "orph");
            body.innerHTML = html;
        })
        .catch(function(){
            body.innerHTML = '<div class="empty-note">Не удалось загрузить сверку</div>';
        });
}

function toggleCards(){
    var body = document.getElementById("cardsCheckBody");
    var arrow = document.getElementById("cardsArrow");
    if(!body) return;
    var collapsed = body.classList.toggle("sverka-collapsed");
    var head = arrow ? arrow.closest(".sverka-head") : null;
    if(head) head.classList.toggle("open", !collapsed);
}

function openCardCreate(btn){
    var ip = btn.getAttribute("data-ip");
    // карточка в режиме создания профиля — блок «Создание профиля» + кнопка «Готово»
    if(typeof openCameraCard === "function") openCameraCard(ip, {mode:'create'});
}

function openCardVerify(btn){
    var ip = btn.getAttribute("data-ip");
    var now = btn.getAttribute("data-name") || "";
    var was = btn.getAttribute("data-was") || "";
    var wasState = btn.getAttribute("data-was-state") || "";
    if(typeof openCameraCard === "function"){
        openCameraCard(ip, {now: now, was: was, was_state: wasState});
    }
}

function cardsVerify(btn){
    var ip = btn.getAttribute("data-ip");
    var name = btn.getAttribute("data-name");
    var state = btn.getAttribute("data-state") || "Рабочее";
    if(btn.disabled) return;
    btn.disabled = true; btn.textContent = "\u2026";
    var body = new URLSearchParams();
    body.set("ip", ip); body.set("name", name); body.set("state", state);
    fetch("cards_verify.php", {method:"POST", body:body, cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d && (d.ok || d.success)){ loadCardsCheck(); }
            else { btn.disabled=false; btn.textContent="\u0421\u0432\u0435\u0440\u0435\u043d\u043e"; alert(d && d.error ? d.error : "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0441\u043e\u0445\u0440\u0430\u043d\u0438\u0442\u044c"); }
        })
        .catch(function(){ btn.disabled=false; btn.textContent="\u0421\u0432\u0435\u0440\u0435\u043d\u043e"; alert("\u041e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0442\u0438"); });
}

function cardsDelete(btn){
    var ip = btn.getAttribute("data-ip");
    if(btn.disabled) return;
    if(!confirm("\u0423\u0434\u0430\u043b\u0438\u0442\u044c \u043f\u0440\u043e\u0444\u0438\u043b\u044c " + ip + "?\n\n\u041a\u0430\u043c\u0435\u0440\u044b \u043d\u0435\u0442 \u0432 \u0440\u0435\u0435\u0441\u0442\u0440\u0435. \u0411\u0443\u0434\u0443\u0442 \u0443\u0434\u0430\u043b\u0435\u043d\u044b \u0444\u043e\u0442\u043e, \u0437\u0430\u043c\u0435\u0442\u043a\u0438 \u0438 \u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b\u0435\u043d\u0438\u0435. \u041e\u0442\u043c\u0435\u043d\u0438\u0442\u044c \u043d\u0435\u043b\u044c\u0437\u044f.")){ return; }
    btn.disabled = true; btn.textContent = "\u2026";
    var body = new URLSearchParams();
    body.set("ip", ip);
    fetch("cards_delete.php", {method:"POST", body:body, cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d && (d.ok || d.success)){ loadCardsCheck(); }
            else { btn.disabled=false; btn.textContent="\u0423\u0434\u0430\u043b\u0438\u0442\u044c \u043f\u0440\u043e\u0444\u0438\u043b\u044c"; alert(d && (d.error||d.detail) ? (d.error||d.detail) : "\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0443\u0434\u0430\u043b\u0438\u0442\u044c"); }
        })
        .catch(function(){ btn.disabled=false; btn.textContent="\u0423\u0434\u0430\u043b\u0438\u0442\u044c \u043f\u0440\u043e\u0444\u0438\u043b\u044c"; alert("\u041e\u0448\u0438\u0431\u043a\u0430 \u0441\u0435\u0442\u0438"); });
}

function cardsGroup(title, cls, items, note, opts){
    opts = opts || {};
    var h = '<div class="vip-group vip-' + cls + '">';
    h += '<div class="vip-group-head">' + title + ' <span class="vip-count">' + items.length + '</span></div>';
    if(note){ h += '<div class="knote-line">' + note + '</div>'; }
    items.forEach(function(c){
        var ik = opts.kind, rowIcon = '';
        if(ik === 'verify'){ rowIcon = '<i class="ti ti-refresh cards-ico cards-ico-verify"></i>'; }
        else if(ik === 'delete'){ rowIcon = '<i class="ti ti-trash cards-ico cards-ico-del"></i>'; }
        else if(ik === 'create'){ rowIcon = '<i class="ti ti-plus cards-ico cards-ico-create"></i>'; }
        else if(cls === 'photo'){ rowIcon = '<i class="ti ti-photo cards-ico"></i>'; }
        else if(cls === 'shop'){ rowIcon = '<i class="ti ti-building cards-ico"></i>'; }
        else { rowIcon = '<i class="ti ti-point cards-ico"></i>'; }

        var IPLABEL = '<span class="cards-ip-label">IP-\u0430\u0434\u0440\u0435\u0441:</span> ';
        var title = '', sub = IPLABEL + escapeHtml(c.ip||""), btn = '';
        if(ik === 'verify'){
            title = (c.was && c.was !== c.now)
                ? '\u00ab'+escapeHtml(c.was)+'\u00bb \u2192 <b>\u00ab'+escapeHtml(c.now)+'\u00bb</b>'
                : '<b>\u00ab'+escapeHtml(c.now)+'\u00bb</b>'+(c.was_state?' <span class="cards-tag">\u0431\u044b\u043b\u043e: '+escapeHtml(c.was_state)+'</span>':'');
            btn = '<button class="cards-btn cards-btn-verify" onclick="openCardVerify(this)" data-ip="'+escapeHtml(c.ip)+'" data-name="'+escapeHtml(c.now||"")+'" data-was="'+escapeHtml(c.was||"")+'" data-was-state="'+escapeHtml(c.was_state||"")+'" data-state="\u0420\u0430\u0431\u043e\u0447\u0435\u0435">\u041f\u0440\u043e\u0432\u0435\u0440\u0438\u0442\u044c</button>';
        } else if(ik === 'delete'){
            title = '<b>'+escapeHtml(c.name||c.ip)+'</b>';
            sub = escapeHtml(c.ip)+' \u00b7 '+escapeHtml(c.shop||'\u0431\u0435\u0437 \u043f\u043e\u0434\u0440\u0430\u0437\u0434\u0435\u043b\u0435\u043d\u0438\u044f')+(c.has_photo?' \u00b7 \u0444\u043e\u0442\u043e \u0435\u0441\u0442\u044c':' \u00b7 \u0431\u0435\u0437 \u0444\u043e\u0442\u043e');
            btn = '<button class="cards-btn cards-btn-del" onclick="cardsDelete(this)" data-ip="'+escapeHtml(c.ip)+'">\u0423\u0434\u0430\u043b\u0438\u0442\u044c \u043f\u0440\u043e\u0444\u0438\u043b\u044c</button>';
        } else if(ik === 'create'){
            title = '<b>'+escapeHtml(c.name||c.ip)+'</b>';
            btn = '<button class="cards-btn cards-btn-create" onclick="openCardCreate(this)" data-ip="'+escapeHtml(c.ip)+'">\u0421\u043e\u0437\u0434\u0430\u0442\u044c \u043f\u0440\u043e\u0444\u0438\u043b\u044c</button>';
        } else {
            title = '<b>'+escapeHtml(c.name||c.ip)+'</b>';
        }
        h += '<div class="cards-row">'
          +   '<div class="cards-top">' + rowIcon
          +     '<div class="cards-body"><div class="cards-title">'+title+'</div><div class="cards-ip">'+sub+'</div></div>'
          +   '</div>'
          +   (btn ? '<div class="cards-actions">'+btn+'</div>' : '')
          + '</div>';
    });
    h += '</div>';
    return h;
}

function loadCardsCheck(){
    var body = document.getElementById("cardsCheckBody");
    var meta = document.getElementById("cardsCheckMeta");
    if(!body) return;
    fetch("api.php?endpoint=cards-check", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(d){
            var rc = d.renamed || [], orph = d.orphan || [], nc = d.no_card || [];
            var np = d.no_photo || [], ns = d.no_shop || [];
            var total = rc.length + nc.length + np.length + ns.length;
            var dt = "";
            if(d.updated){
                var P = String(d.updated).split(" ");
                var D = (P[0]||"").split("-"), T = (P[1]||"").split(":");
                if(D.length===3 && T.length>=2) dt = D[2]+"."+D[1]+" \u00b7 "+T[0]+":"+T[1];
            }
            var dateSpan = dt ? '<span class="vip-meta-date">'+escapeHtml(dt)+'</span>' : "";
            var syncT = document.getElementById("syncLastTime");
            if(syncT && dt) syncT.textContent = dt.split(" \u00b7 ")[1] || dt;
            // счётчики по категориям (только ненулевые)
            var cnt = '';
            function cc(n, icon, cls){ return n>0 ? '<span class="cards-cnt '+cls+'"><i class="ti '+icon+'"></i>'+n+'</span>' : ''; }
            cnt = cc(rc.length,'ti-refresh','cc-verify') + cc(nc.length,'ti-plus','cc-create')
                + cc(np.length,'ti-photo','cc-mut') + cc(ns.length,'ti-building','cc-mut');
            if(meta){
                meta.innerHTML = (total===0)
                    ? '<span class="vip-badge vip-badge-ok"><i class="ti ti-circle-check"></i> Расхождений нет</span>'
                    : cnt+' <span class="vip-badge vip-badge-warn"><i class="ti ti-alert-triangle"></i> '+pluralRasho(total)+'</span>';
            }
            if(total===0){
                body.innerHTML = '<div class="vip-ok"><i class="ti ti-circle-check"></i> Карточки соответствуют реестру</div>';
                return;
            }
            var cats = [
                {arr:rc,   t:'Проверить видеокамеру', icon:'ti-refresh',  cls:'ren',   note:'имя или статус на IP изменились \u2014 сверьте фото', kind:'verify'},
                {arr:nc,   t:'Не заведены',           icon:'ti-plus',     cls:'add',   note:'камера в реестре есть, профиля нет \u2014 создать', kind:'create'},
                {arr:np,   t:'Без фото',              icon:'ti-photo',    cls:'photo', note:'рабочая камера без снимка \u2014 сфотографировать'},
                {arr:ns,   t:'Без подразделения',     icon:'ti-building', cls:'shop',  note:'не указан участок \u2014 присвоить'}
            ];
            var html = "", zeros = [];
            cats.forEach(function(cat){
                if(cat.arr.length){
                    html += cardsGroup('<i class="ti '+cat.icon+'"></i> '+cat.t, cat.cls, cat.arr, cat.note, {kind:cat.kind});
                } else {
                    zeros.push(cat.t+' 0');
                }
            });
            if(zeros.length){
                html += '<div class="cards-quiet"><i class="ti ti-circle-check"></i><span>'
                     + (zeros.length===5 ? '\u0412\u0441\u0451 \u0432 \u043f\u043e\u0440\u044f\u0434\u043a\u0435: ' : '\u0412\u0441\u0451 \u043e\u0441\u0442\u0430\u043b\u044c\u043d\u043e\u0435 \u0432 \u043f\u043e\u0440\u044f\u0434\u043a\u0435: ')
                     + zeros.join(' \u00b7 ') + '</span></div>';
            }
            body.innerHTML = html;
        })
        .catch(function(){
            body.innerHTML = '<div class="empty-note">\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c \u0441\u0432\u0435\u0440\u043a\u0443</div>';
        });
}

function vipGroup(title, items, cls){
    if(!items || items.length === 0) return "";
    var h = '<div class="vip-group vip-' + cls + '">';
    h += '<div class="vip-group-head">' + title + ' <span class="vip-count">' + items.length + '</span></div>';
    items.forEach(function(c){
        var ico = '';
        if(cls === 'add'){ ico = '<i class="ti ti-map-pin-plus cards-ico cards-ico-create"></i>'; }
        else if(cls === 'del'){ ico = '<i class="ti ti-map-pin-minus cards-ico cards-ico-del"></i>'; }
        else if(cls === 'ren'){ ico = '<i class="ti ti-pencil cards-ico cards-ico-verify"></i>'; }
        else if(cls === 'orph'){ ico = '<i class="ti ti-help-circle cards-ico"></i>'; }
        else { ico = '<i class="ti ti-point cards-ico"></i>'; }
        var sub = '<span class="cards-ip-label">IP-\u0430\u0434\u0440\u0435\u0441:</span> ' + escapeHtml(c.ip || "")
                + (c.reg ? ' \u00b7 \u0420\u0435\u0433\u0438\u0441\u0442\u0440\u0430\u0442\u043e\u0440 ' + escapeHtml(c.reg) : "");
        var extra = '';
        if(cls === 'orph'){ extra = '<div class="cards-ip vip-mapname">\u0438\u043c\u044f \u043d\u0430 \u043a\u0430\u0440\u0442\u0435 \u2014 \u0432\u043d\u0435\u0441\u0438\u0442\u0435 \u0432 \u0440\u0435\u0435\u0441\u0442\u0440 \u043b\u0438\u0431\u043e \u0443\u0431\u0435\u0440\u0438\u0442\u0435 \u0441 \u043a\u0430\u0440\u0442\u044b</div>'; }
        if(cls === 'ren' && c.map_name){ extra = '<div class="cards-ip vip-mapname">\u043d\u0430 \u043a\u0430\u0440\u0442\u0435: ' + escapeHtml(c.map_name) + '</div>'; }
        h += '<div class="cards-row"><div class="cards-top">' + ico
           + '<div class="cards-body"><div class="cards-title"><b>' + escapeHtml(c.name || "") + '</b></div>'
           + '<div class="cards-ip">' + sub + '</div>' + extra + '</div></div></div>';
    });
    h += '</div>';
    return h;
}

function loadEventsHistory(){
    if(typeof loadVideoipCheck === "function") loadVideoipCheck();
    if(typeof loadCardsCheck === "function") loadCardsCheck();
    try {
        const _sv = localStorage.getItem("perPage_events");
        if(_sv){ const _s = document.getElementById("eventsPerPage"); if(_s){ _s.value = _sv; } eventsPageSize = _sv === "all" ? Infinity : parseInt(_sv, 10); }
    } catch(e){}
    const box = document.getElementById("eventsHistoryList");
    box.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    const periodParam = currentEventsPeriod ? "&period=" + encodeURIComponent(currentEventsPeriod) : "";

    fetch("api.php?endpoint=events&limit=300" + periodParam, {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            eventsHistoryData = data.events || [];
            renderEventsHistory();
        })
        .catch(err => {
            box.innerHTML = `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}

function setEventsType(type){
    currentEventsType = type;
    eventsCurrentPage = 1;
    document.querySelectorAll('.pill[data-events-type]').forEach(p => {
        p.classList.toggle("active", p.dataset.eventsType === type);
    });
    renderEventsHistory();
}

function setEventsPeriod(period){
    currentEventsPeriod = period;
    eventsCurrentPage = 1;
    document.querySelectorAll('#eventsPeriods .pbtn').forEach(p => {
        p.classList.toggle("active", p.dataset.eventsPeriod === period);
    });
    loadEventsHistory();
}

function onEventsSearchInput(){
    eventsCurrentPage = 1;
    renderEventsHistory();
}

function onEventsPerPageChange(){
    const val = document.getElementById("eventsPerPage").value;
    try { localStorage.setItem("perPage_events", val); } catch(e){}
    eventsPageSize = val === "all" ? Infinity : parseInt(val, 10);
    eventsCurrentPage = 1;
    renderEventsHistory();
}

function changeEventsPage(delta){
    eventsCurrentPage += delta;
    renderEventsHistory();
}

function renderEventsHistory(){
    const box = document.getElementById("eventsHistoryList");
    const search = document.getElementById("eventsSearch").value.toLowerCase().trim();

    let rows = eventsHistoryData.filter(ev => {
        if(currentEventsType !== "ALL" && String(ev.type).toUpperCase() !== currentEventsType) return false;
        if(hideFlaps && ev.flap) return false;
        if(search && !String(ev.name).toLowerCase().includes(search) && !String(ev.ip).toLowerCase().includes(search)) return false;
        return true;
    });

    // Карта «IP -> время самого свежего события». eventsHistoryData отсортирован
    // по убыванию времени, поэтому ПЕРВОЕ встреченное событие для IP и есть последнее.
    // Нужна, чтобы отличить активное падение от исторического (см. durHtml ниже).
    const _latestByIp = {};
    eventsHistoryData.forEach(e => { if(!(e.ip in _latestByIp)) _latestByIp[e.ip] = e.time; });

    const totalPages = Math.max(1, Math.ceil(rows.length / eventsPageSize));
    if(eventsCurrentPage > totalPages) eventsCurrentPage = totalPages;
    if(eventsCurrentPage < 1) eventsCurrentPage = 1;

    const start = (eventsCurrentPage - 1) * eventsPageSize;
    const visible = eventsPageSize === Infinity ? rows : rows.slice(start, start + eventsPageSize);

    const pageInfo = document.getElementById("eventsPageInfo");
    renderPageNums(eventsCurrentPage, totalPages, "eventsPageNums", "goToEventsPage");
    if(pageInfo){ const _n = rows.length; if(eventsPageSize === Infinity){ pageInfo.textContent = `Показано все ${_n}`; } else { const _a = start + 1, _b = Math.min(start + eventsPageSize, _n); pageInfo.textContent = `Показано ${_a}–${_b} из ${_n}`; } }

    const prevBtn = document.getElementById("eventsPrevBtn");
    const nextBtn = document.getElementById("eventsNextBtn");
    if(prevBtn) prevBtn.disabled = eventsCurrentPage <= 1;
    if(nextBtn) nextBtn.disabled = eventsCurrentPage >= totalPages;

    if(visible.length === 0){
        box.innerHTML = `<div class="empty-note">Событий не найдено</div>`;
        return;
    }

    const groups = [];
    let currentGroupLabel = null;
    let currentGroupRows = null;

    visible.forEach(ev => {
        const d = new Date(ev.time.replace(" ", "T"));
        const label = dayLabel(d);

        if(label !== currentGroupLabel){
            currentGroupLabel = label;
            currentGroupRows = [];
            groups.push({ label, rows: currentGroupRows, date: d });   // дату храним: нужна для «13 июля»
        }

        currentGroupRows.push(ev);
    });

    let html = "";

    groups.forEach(group => {
        // «Сегодня» / «Вчера» — слева, дата и счётчик — справа. У старых групп ярлык
        // УЖЕ содержит дату («13 июля 2026»), поэтому второй раз её не дублируем.
        const _isRel = (group.label === "Сегодня" || group.label === "Вчера");
        const _d = group.date;
        const _datePart = _isRel ? `${_d.getDate()} ${MONTHS_RU[_d.getMonth()]} · ` : "";
        const _cnt = group.rows.length;
        // «19 событий» без уточнения врёт: 93% из них — сетевой шум (4.2.3b).
        const _flaps = group.rows.filter(e => e.flap).length;

        html += `<div class="day-group">
            <div class="day-heading">
                <span class="day-name">${escapeHtml(group.label)}</span>
                <span class="day-line"></span>
                <span class="day-meta">${_datePart}${_cnt} ${pluralEvents(_cnt)}${_flaps ? ` · <span class="day-flaps">${_flaps} link flapping</span>` : ""}</span>
            </div>`;

        group.rows.forEach(ev => {
            const isDown = String(ev.type).toUpperCase() === "DOWN";
            // Имя камеры само по себе - статус переехал в колонку «Простой»
            // (см. ниже), как на «Обзоре»: cam-status сверху, cam-sub снизу.
            const title = escapeHtml(ev.name);
            const flapTag = ev.flap
                ? '<span class="ev-flap" title="Потеря связи короче 3 минут — в статистике падений не учитывается">link flapping</span>'
                : "";
            // IP уехал в свою колонку — в подстроке остаётся только длительность
            // «Простой» — своя колонка. У падений длительности НЕТ: API отдаёт downtime
            // только вместе с восстановлением (камера ещё недоступна — считать нечего).
            // Бейдж flapping идёт сюда же: он объясняет именно эту цифру.
            // Живой простой — ТОЛЬКО у активного падения: камера сейчас DOWN по Zabbix
            // И это её последнее событие. У исторического падения (камера давно поднялась)
            // прочерк: иначе рядом с событием месячной давности стоял бы текущий простой.
            const _camNow = allCameras.find(c => c.ip === ev.ip);
            const _isActiveDown = isDown && _camNow
                && String(_camNow.status).toUpperCase() === "DOWN"
                && _latestByIp[ev.ip] === ev.time;

            // [v24] Статус («Недоступна»/«Восстановлена») теперь живёт в колонке
            // «Простой» сверху (cam-status), длительность — под ним мелко (cam-sub) -
            // тот же язык, что и в «Состоянии видеокамер» (cam-status/cam-sub).
            // hist-live оставляем ТОЛЬКО для реально текущего простоя (красный,
            // жирный) - иначе теряется единственный сигнал "это прямо сейчас",
            // ведь cam-status и так красный у любого DOWN, живого или исторического.
            const durSubHtml = _isActiveDown
                ? '<span class="hist-live">' + escapeHtml(_camNow.duration || "—") + '</span>'
                : ((isDown || !ev.downtime) ? "—" : escapeHtml(ev.downtime));
            const timePart = (ev.time || "").split(" ")[1] || "";

            html += `
                <div class="hist-row cam-clickable${ev.flap ? " is-flap" : ""}" onclick="openCameraCard('${escapeHtml(ev.ip)}')">
                    <div class="hist-icon ${isDown ? "down" : "up"}"><i class="ti ti-arrow-${isDown ? "down" : "up"}"></i></div>
                    <div class="hist-body">
                        <div class="hist-title">${title}</div>
                        <div class="hist-ip-inline">${escapeHtml(ev.ip)}</div>
                    </div>
                    <div class="hist-ip">${escapeHtml(ev.ip)}</div>
                    <div class="hist-dur">
                        <div class="cam-status ${isDown ? "down" : "up"}">${isDown ? "Недоступна" : "Восстановлена"}</div>
                        <div class="cam-sub">${durSubHtml}${flapTag}</div>
                    </div>
                    <div class="hist-time">${escapeHtml(timePart)}</div>
                </div>
            `;
        });

        html += `</div>`;
    });

    box.innerHTML = html;
}

function initEventsHistoryFilters(){
    // фильтр link flapping: по умолчанию ВКЛючён; если пользователь менял — берём его выбор
    try {
        const _hf = localStorage.getItem("hideFlaps");
        hideFlaps = (_hf === null) ? true : (_hf === "1");
    } catch(e){ hideFlaps = true; }
    const _hfPill = document.getElementById("hideFlapsPill");
    if(_hfPill) _hfPill.classList.toggle("active", hideFlaps);
    document.querySelectorAll('.pill[data-events-type]').forEach(p => {
        p.addEventListener("click", () => setEventsType(p.dataset.eventsType));
    });
    document.querySelectorAll('#eventsPeriods .pbtn').forEach(p => {
        p.addEventListener("click", () => setEventsPeriod(p.dataset.eventsPeriod));
    });
}

/* ============ INIT ============ */

/* ---------- уведомления (колокольчик) ---------- */

let lastSeenNotifTime = null;

try{ lastSeenNotifTime = localStorage.getItem("monitor-notif-seen") || null; }catch(e){}

function relativeTime(timeStr){
    if(!timeStr) return "";

    const iso = timeStr.replace(" ", "T");
    const then = new Date(iso);

    if(isNaN(then)) return timeStr;

    const diffSec = Math.floor((Date.now() - then.getTime()) / 1000);

    if(diffSec < 60) return "только что";
    if(diffSec < 3600) return Math.floor(diffSec / 60) + " мин назад";
    if(diffSec < 86400) return Math.floor(diffSec / 3600) + " ч назад";
    return Math.floor(diffSec / 86400) + " д назад";
}

function loadNotifications(){
    fetch("api.php?endpoint=events&limit=15", {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const events = data.events || [];

            // В СЧЁТЧИК идут только РЕАЛЬНЫЕ падения: краткие сбои (<3 мин, ev.flap) —
            // сетевой шум, из-за них бейдж кричал «6» на пустом месте и обучал
            // игнорировать себя. Оба бейджа (колокол вверху и «События» в меню)
            // берут это одно число, поэтому рассинхрона между ними быть не может.
            const realEvents = events.filter(ev => !ev.flap);
            const unreadCount = lastSeenNotifTime
                ? realEvents.filter(ev => ev.time > lastSeenNotifTime).length
                : realEvents.length;

            const badge = document.getElementById("notifBadge");
            if(badge){
                if(unreadCount > 0){
                    badge.style.display = "flex";
                    badge.textContent = unreadCount > 9 ? "9+" : unreadCount;
                }else{
                    badge.style.display = "none";
                }
            }

            const sidebarBadge = document.getElementById("sidebarEventsBadge");
            if(sidebarBadge){
                if(unreadCount > 0){
                    sidebarBadge.style.display = "inline-block";
                    sidebarBadge.textContent = unreadCount > 9 ? "9+" : unreadCount;
                }else{
                    sidebarBadge.style.display = "none";
                }
            }

            const box = document.getElementById("notifList");
            if(!box) return;

            if(events.length === 0){
                box.innerHTML = `<div class="empty-note">Событий пока нет</div>`;
                return;
            }

            let html = "";

            // --- схлопывание кратких сбоев ---
            // Краткие сбои одной камеры сворачиваем в одну строку со счётчиком.
            // Реальные падения/восстановления НЕ группируем — каждое важно.
            const grouped = [];
            const flapByIp = {};
            events.forEach(ev => {
                if(!ev.flap){ grouped.push(ev); return; }
                const k = ev.ip;
                if(flapByIp[k]){ flapByIp[k].count++; }
                else { flapByIp[k] = { ev: ev, count: 1 }; grouped.push(flapByIp[k]); }
            });

            grouped.forEach(item => {
                const isGroup = !!item.count;   // схлопнутый краткий сбой?
                const ev = isGroup ? item.ev : item;
                const isDown = String(ev.type).toUpperCase() === "DOWN";
                // [v25] Имя без дублирующего «· недоступна» - статус переехал
                // в правую колонку (cam-status/cam-sub), тот же язык, что и
                // на «Обзоре», «Видеокамерах» и в «Истории событий» - единый
                // стиль по всему сайту, а не вразнобой.
                const title = escapeHtml(ev.name);
                const sub = isGroup
                    ? escapeHtml(ev.ip)
                    : (isDown ? escapeHtml(ev.ip)
                              : `${escapeHtml(ev.ip)}${ev.downtime ? " · была недоступна " + escapeHtml(ev.downtime) : ""}`);

                // пометка «краткий сбой» — только в уведомлениях колокола
                const flapTag = isGroup
                    ? '<span class="ev-flap" title="Потеря связи короче 3 минут — в счётчик падений не идёт">link flapping · ' + item.count + '</span>'
                    : "";

                // У схлопнутого флапа персистентного статуса нет (за пару секунд
                // могло быть и падение, и восстановление) - там только время.
                // У обычного события - статус сверху цветным, время под ним мелко.
                const rightHtml = isGroup
                    ? `<div class="cam-sub">${relativeTime(ev.time)}</div>`
                    : `<div class="cam-status ${isDown ? "down" : "up"}">${isDown ? "Недоступна" : "Восстановлена"}</div>
                       <div class="cam-sub">${relativeTime(ev.time)}</div>`;

                html += `
                    <div class="notif-item${isGroup ? " is-flap" : ""}">
                        <div class="notif-icon ${isDown ? "down" : "up"}"><i class="ti ti-arrow-${isDown ? "down" : "up"}"></i></div>
                        <div class="notif-body">
                            <div class="notif-title">${title}</div>
                            <div class="notif-sub">${sub}${flapTag}</div>
                        </div>
                        <div class="notif-right">${rightHtml}</div>
                    </div>
                `;
            });

            box.innerHTML = html;

            // запоминаем время самого свежего события - пригодится когда пользователь откроет панель
            window.__latestNotifTime = events[0]?.time || null;
        })
        .catch(err => {
            const box = document.getElementById("notifList");
            if(box) box.innerHTML = `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}

function markNotificationsSeen(){
    if(window.__latestNotifTime){
        lastSeenNotifTime = window.__latestNotifTime;
        try{ localStorage.setItem("monitor-notif-seen", lastSeenNotifTime); }catch(e){}
    }

    const badge = document.getElementById("notifBadge");
    if(badge) badge.style.display = "none";

    const sidebarBadge = document.getElementById("sidebarEventsBadge");
    if(sidebarBadge) sidebarBadge.style.display = "none";
}

function openNotifDropdown(){
    const dropdown = document.getElementById("notifDropdown");
    if(!dropdown) return;

    dropdown.classList.add("open");
    markNotificationsSeen();
}

function closeNotifDropdown(){
    document.getElementById("notifDropdown")?.classList.remove("open");
}

let notifCloseTimer = null;

function initNotifications(){
    const bell = document.getElementById("notifBell");
    const wrap = document.getElementById("notifWrap");

    if(bell){
        bell.addEventListener("click", (e) => {
            e.stopPropagation();
            const dropdown = document.getElementById("notifDropdown");
            if(dropdown.classList.contains("open")){
                closeNotifDropdown();
            }else{
                openNotifDropdown();
            }
        });
    }

    document.addEventListener("click", (e) => {
        if(wrap && !wrap.contains(e.target)) closeNotifDropdown();
    });

    if(wrap){
        wrap.addEventListener("mouseleave", () => {
            clearTimeout(notifCloseTimer);
            notifCloseTimer = setTimeout(() => closeNotifDropdown(), 350);
        });

        wrap.addEventListener("mouseenter", () => {
            clearTimeout(notifCloseTimer);
        });
    }
}

function loadAll(){
    loadStatus();
    loadVideoservers();
    loadTopProblems();
    loadTrend(currentTrendPeriod);   // loadTrend сам вызовет loadStatsPanel(period)
    loadNotifications();
    document.getElementById("refreshBtn")?.classList.add("spin-once");
    setTimeout(() => document.getElementById("refreshBtn")?.classList.remove("spin-once"), 500);
}

document.addEventListener("DOMContentLoaded", () => {
    initNav();
    initCharts();
    initTrendPeriodButtons();
    initNotifications();
    initEventsHistoryFilters();

    document.querySelectorAll(".pill[data-filter]").forEach(p => {
        p.addEventListener("click", () => setStatusFilter(p.dataset.filter));
    });

    document.getElementById("refreshBtn")?.addEventListener("click", loadAll);

    loadAll();
    setInterval(loadAll, 30000);
});


/* Склонение слова «событие» для счётчика в разделителе дня.
   Отдельная функция, а не pluralIncidents: там «инцидент/инцидентов». */
/* Склонение существительных по числу: 1 камера, 2 камеры, 5 камер.
   Правило русского языка: 11-14 всегда «камер», иначе смотрим последнюю цифру. */
function pluralRu(n, one, few, many){
    n = Math.abs(Number(n)) % 100;
    if(n >= 11 && n <= 14) return many;
    const d = n % 10;
    if(d === 1) return one;
    if(d >= 2 && d <= 4) return few;
    return many;
}
function pluralRasho(n){
    var a = Math.abs(n) % 100, b = a % 10;
    if(a > 10 && a < 20) return n + ' расхождений';
    if(b > 1 && b < 5) return n + ' расхождения';
    if(b === 1) return n + ' расхождение';
    return n + ' расхождений';
}

function pluralCameras(n){ return pluralRu(n, "видеокамера", "видеокамеры", "видеокамер"); }
function pluralIncidents(n){ return pluralRu(n, "инцидент", "инцидента", "инцидентов"); }
function pluralEvents(n){
    const t = n % 10, h = n % 100;
    if(t === 1 && h !== 11) return "событие";
    if(t >= 2 && t <= 4 && (h < 12 || h > 14)) return "события";
    return "событий";
}


/* ============ ФИЛЬТР «Скрыть link flapping» ============ */
/* Лента на 93% состоит из кратких сбоев (см. 4.2.3b) — это сетевой шум, а не аварии.
   Тумблер убирает их и оставляет то, ради чего ленту открывают. */

let hideFlaps = false;

function toggleHideFlaps(){
    hideFlaps = !hideFlaps;
    try { localStorage.setItem("hideFlaps", hideFlaps ? "1" : "0"); } catch(e){}
    const pill = document.getElementById("hideFlapsPill");
    if(pill) pill.classList.toggle("active", hideFlaps);
    eventsCurrentPage = 1;          // иначе останемся на странице, которой уже нет
    renderEventsHistory();
}


/* PAGE NUMBERS shared */
function renderPageNums(current, total, containerId, gotoName){
    const box = document.getElementById(containerId);
    if(!box) return;
    if(total <= 1){ box.innerHTML = ""; return; }
    const pages = [];
    const around = 1;
    let last = 0;
    for(let i = 1; i <= total; i++){
        if(i === 1 || i === total || (i >= current - around && i <= current + around)){
            if(last && i - last > 1) pages.push("...");
            pages.push(i);
            last = i;
        }
    }
    let html = "";
    pages.forEach(p => {
        if(p === "..."){
            html += '<span class="page-dots">…</span>';
        } else {
            const active = p === current ? " active" : "";
            html += '<button class="page-num' + active + '" onclick="' + gotoName + '(' + p + ')">' + p + '</button>';
        }
    });
    box.innerHTML = html;
}
function goToPage(n){ currentPage = n; renderCameraList(); }
function goToEventsPage(n){ eventsCurrentPage = n; renderEventsHistory(); }
function goToCamerasPage(n){ camerasPage = n; if(typeof renderCamerasPage === 'function') renderCamerasPage(); }

/* --- Сворачивание блока "Сверка видеокамер с картой FPinger" --- */
function toggleZones(){
    var body = document.getElementById("zonesBody");
    var head = document.getElementById("zonesHead");
    var collapsed = body.classList.toggle("sverka-collapsed");
    try{ localStorage.setItem("zonesOpen", collapsed ? "0" : "1"); }catch(e){}
}
function toggleTopProblems(){
    var body = document.getElementById("topBody");
    var head = document.getElementById("topHead");
    if(!body) return;
    var collapsed = body.classList.toggle("sverka-collapsed");
    if(head) head.classList.toggle("open", !collapsed);
    try{ localStorage.setItem("topOpen", collapsed ? "0" : "1"); }catch(e){}
}
function toggleSverka(){
    var body = document.getElementById("videoipCheckBody");
    var arrow = document.getElementById("sverkaArrow");
    if(!body) return;
    var collapsed = body.classList.toggle("sverka-collapsed");
    var head = arrow ? arrow.closest(".sverka-head") : null;
    if(head) head.classList.toggle("open", !collapsed);
}

/* ===== Состояние связи с сервером (2026-07-19) ===== */
var netLastOk = 0, netFailCount = 0, netStarted = false;
function netPad(n){ return n < 10 ? "0" + n : "" + n; }
function netTimeStr(ts){ var d = new Date(ts); return netPad(d.getHours()) + ":" + netPad(d.getMinutes()) + ":" + netPad(d.getSeconds()); }
function netSetTxt(id, txt){ var e = document.getElementById(id); if(e){ e.textContent = txt; } }
function netSetDot(id, bad){ var e = document.getElementById(id); if(e){ e.style.background = bad ? "#e5484d" : ""; } }
function netOk(){
    netLastOk = Date.now(); netFailCount = 0; netStarted = true;
    netSetTxt("connState", "работает"); netSetTxt("zbxState", "подключен");
    netSetDot("connDot", false); netSetDot("zbxDot", false);
    netSetTxt("updatedTime", netTimeStr(netLastOk));
    var ov = document.getElementById("netOverlay"); if(ov){ ov.style.display = "none"; }
}
function netFail(){
    netFailCount++;
    netSetTxt("connState", "потеряна"); netSetTxt("zbxState", "неизвестно");
    netSetDot("connDot", true); netSetDot("zbxDot", true);
    if(netFailCount >= 2 || !netStarted){ netShowOverlay(); }
}
function netShowOverlay(){
    var ov = document.getElementById("netOverlay"); if(!ov){ return; }
    var age = document.getElementById("netOverlayAge");
    if(age){
        if(netLastOk){
            var m = Math.round((Date.now() - netLastOk) / 60000);
            age.textContent = "Последние данные: " + netTimeStr(netLastOk) + " (" + m + " мин назад)";
        } else { age.textContent = "Данные ещё не загружались"; }
    }
    ov.style.display = "flex";
}
function netRecheck(btn){
    var t0 = Date.now();
    if(btn){ btn.disabled = true; btn.textContent = "Проверяем…"; }
    netFailCount = 1;
    netProbe().then(function(){
        setTimeout(function(){
            if(btn){ btn.disabled = false; btn.textContent = "Повторить"; }
            var ov = document.getElementById("netOverlay");
            var age = document.getElementById("netOverlayAge");
            if(ov && ov.style.display !== "none" && age){
                age.textContent = "Связи по-прежнему нет · " + netTimeStr(Date.now());
            }
        }, Math.max(0, 450 - (Date.now() - t0)));
    });
}
window.netRecheck = netRecheck;
function netProbe(){
    var ctl = new AbortController();
    var to = setTimeout(function(){ ctl.abort(); }, 5000);
    return fetch("api.php?endpoint=status", {cache:"no-store", signal: ctl.signal})
        .then(function(r){
            clearTimeout(to);
            if(r.status === 401){ location.href = "../"; return null; }
            return r.json();
        })
        .then(function(d){ if(d && d.summary){ netOk(); } else { netFail(); } })
        .catch(function(){ clearTimeout(to); netFail(); });
}
window.addEventListener("online", function(){ netRecheck(); });
window.addEventListener("offline", function(){ netFail(); });
netProbe();

// Подсветка блока сверки при наведении на шапку (замена :has)
document.addEventListener("mouseover", function(e){
    if(!e.target || !e.target.closest) return;
    var head = e.target.closest(".sverka-head");
    document.querySelectorAll(".sverka-hover").forEach(function(x){ x.classList.remove("sverka-hover"); });
    if(head){ var box = head.closest(".card") || head.closest(".panel") || head.parentElement; if(box) box.classList.add("sverka-hover"); }
});
