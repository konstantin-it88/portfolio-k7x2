/* ============ СТРАНИЦА «СТАТИСТИКА» ============ */

let statsPagePeriod = "month";
let statsPageLoaded = false;

const HEAT_DAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

function setStatsPeriod(period){
    statsPagePeriod = period;
    document.querySelectorAll('#statsPeriods .pbtn').forEach(p => {
        p.classList.toggle("active", p.dataset.statsPeriod === period);
    });
    // Данные меняются целиком, поэтому старая позиция прокрутки бессмысленна:
    // человек смотрел 12-ю строку месяца и оказался бы на 12-й строке года.
    // Возвращаем в начало списков — там самые проблемные камеры.
    const _rs = document.getElementById("relSearch");
    if(_rs && _rs.value){ _rs.value = ""; }
    ["reliabilityRows", "flapRows", "zonesRows"].forEach(id => {
        const el = document.getElementById(id);
        if(el) el.scrollTop = 0;
    });
    loadStatsPage();
}

function loadStatsPage(){
    loadStatsKpi();
    loadReliability();
    loadHeatmap();
    loadZonesStats();
    loadFlapping();
    statsPageLoaded = true;
}

/* ---------- KPI сверху ---------- */

function loadStatsKpi(){
    fetch("api.php?endpoint=stats&period=" + encodeURIComponent(statsPagePeriod), {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const up = Number(data.availability || 0);
            setText("kpiUptime", up.toFixed(1) + "%");
            const upEl = document.getElementById("kpiUptime");
            if(upEl) upEl.style.color = up >= 97 ? "var(--green)" : (up >= 90 ? "var(--orange)" : "var(--red)");

            setText("kpiIncidents", data.total_incidents ?? "—");
            setText("statsAvgDown", data.avg_downtime || "—");
            setText("kpiMtbf", data.mtbf_days != null ? data.mtbf_days + " дн" : "—");
        })
        .catch(() => {});
}

/* ---------- рейтинг надёжности ---------- */

function loadReliability(){
    const box = document.getElementById("reliabilityRows");
    if(box) box.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    fetch("api.php?endpoint=reliability&period=" + encodeURIComponent(statsPagePeriod), {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const rows = (data.cameras || []).slice(0, 15);
            if(rows.length === 0){
                box.innerHTML = `<div class="empty-note">Нет данных за период</div>`;
                return;
            }

            // цвета оценок. «не работает» = лежит сейчас (чинить), «нестабильна» = часто
            // падает (диагностировать) — это РАЗНЫЕ проблемы, и раньше обе красились одинаково
            const scoreColor = s => {
                if(s === "хорошо") return "var(--green)";
                if(s === "средне") return "var(--orange)";
                if(s === "нестабильна") return "var(--orange)";
                if(s === "не работает") return "var(--red)";
                return "var(--red)";   // «плохо»
            };
            // шкала оценки — чтобы «плохо» не было голословным
            const th = data.thresholds || {};
            const scaleEl = document.getElementById("relScale");
            if(scaleEl && th.good){
                scaleEl.textContent = "хорошо ≥" + th.good + "% · средне ≥" + th.mid
                    + "% · нестабильна — от " + (th.unstable_incidents || 5)
                    + " падений · не работает — лежит сейчас";
            }
            window._relRows = rows;   // для поиска

            let html = "";
            rows.forEach((c, idx) => {
                const col = scoreColor(c.score);
                const rankCls = idx < 3 ? ` r${idx + 1}` : "";
                html += `
                    <div class="rel-row">
                        <div class="tp-rank${rankCls}">${idx + 1}</div>
                        <div class="rel-cam">
                            <div class="rel-name">${escapeHtml(c.name)}</div>
                            <div class="rel-ip">${escapeHtml(c.ip)}</div>
                        </div>
                        <div class="rel-ipcol">${escapeHtml(c.ip)}</div>
                        <div class="rel-val" style="color:${col}">${Number(c.uptime).toFixed(1)}%</div>
                        <div class="rel-val rel-muted">${c.incidents}</div>
                        <div class="rel-val rel-muted">${escapeHtml(c.avg_downtime)}</div>
                        <div class="rel-val rel-muted">${c.mtbf_days != null ? escapeHtml(String(c.mtbf_days)) + " дн" : "—"}</div>
                        <div class="rel-score"><span style="color:${col};background:${col}22">${escapeHtml(c.score)}</span>${(c.incidents >= (th.unstable_incidents || 5) && c.score === "не работает") ? '<span class="rel-flag" title="Падала ' + c.incidents + ' раз за период — ищите системную причину">часто падает</span>' : ""}</div>
                    </div>
                `;
            });
            box.innerHTML = html;
        })
        .catch(err => {
            if(box) box.innerHTML = `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}

/* ---------- тепловая карта ---------- */

function loadHeatmap(){
    const box = document.getElementById("heatmapGrid");
    if(box) box.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    fetch("api.php?endpoint=heatmap&period=" + encodeURIComponent(statsPagePeriod), {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const matrix = data.matrix || [];
            const max = Number(data.max || 0);

            if(!matrix.length || max === 0){
                box.innerHTML = `<div class="empty-note">Падений за период не зафиксировано</div>`;
                return;
            }

            const cellColor = v => {
                if(v === 0) return "var(--panel-soft)";
                const t = v / max;
                if(t < 0.25) return "#2a3f6b";
                if(t < 0.5) return "#3b5bdb";
                if(t < 0.75) return "#8f6ad6";
                return "var(--red)";
            };

            // шапка часов (0..23, подписи через 3)
            let html = `<div class="heat-grid">`;
            html += `<div class="heat-corner"></div>`;
            for(let h = 0; h < 24; h++){
                html += `<div class="heat-hour">${h % 3 === 0 ? h : ""}</div>`;
            }
            // строки по дням
            for(let d = 0; d < 7; d++){
                html += `<div class="heat-day">${HEAT_DAYS[d]}</div>`;
                const row = matrix[d] || [];
                for(let h = 0; h < 24; h++){
                    const v = Number(row[h] || 0);
                    html += `<div class="heat-cell" style="background:${cellColor(v)}" title="${HEAT_DAYS[d]}, ${h}:00 — ${v} падений"></div>`;
                }
            }
            html += `</div>`;
            box.innerHTML = html;
        })
        .catch(err => {
            if(box) box.innerHTML = `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}

/* ---------- статистика по зонам ---------- */

function loadZonesStats(){
    const box = document.getElementById("zonesRows");
    if(box) box.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    fetch("api.php?endpoint=zones&period=" + encodeURIComponent(statsPagePeriod), {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const zones = data.zones || [];
            if(zones.length === 0){
                box.innerHTML = `<div class="empty-note">Нет данных за период</div>`;
                return;
            }

            // Оформление как в «Топ проблемных»: та же сетка, ранги, полоса аптайма.
            const bad = zones.filter(z => Number(z.uptime) < 97).length;
            const meta = document.getElementById("zonesMeta");
            if(meta){
                meta.innerHTML = bad
                    ? `<span class="badge-crit">${bad} ${pluralRu(bad, "подразделение", "подразделения", "подразделений")}</span>`
                    : "";
            }
            let html = `<div class="tp-grid tp-head">
                    <div></div>
                    <div>Подразделение</div>
                    <div class="tp-c">Видеокамер</div>
                    <div class="tp-c tp-hide-m">Аптайм</div>
                </div>`;
            zones.forEach((z, idx) => {
                const up = Number(z.uptime);
                const col = up >= 97 ? "var(--green)" : (up >= 90 ? "var(--orange)" : "var(--red)");
                const rankCls = idx < 3 ? ` r${idx + 1}` : "";
                html += `
                    <div class="tp-grid tp-row zone-grid">
                        <div class="tp-rank${rankCls}">${idx + 1}</div>
                        <div class="tp-name">${escapeHtml(z.zone)}</div>
                        <div class="tp-c tp-cnt">${z.cameras}</div>
                        <div class="tp-upt">
                            <span class="p" style="color:${col}">${up.toFixed(1)}%</span>
                            <span class="tp-bar"><i style="width:${up}%;background:${col}"></i></span>
                        </div>
                    </div>
                `;
            });
            box.innerHTML = html;
        })
        .catch(err => {
            if(box) box.innerHTML = `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        });
}

/* ---------- экспорт в Excel ---------- */

function exportStatsExcel(){
    // Открываем эндпоинт экспорта в новой вкладке — браузер скачает файл
    const url = "api.php?endpoint=export&period=" + encodeURIComponent(statsPagePeriod);
    window.open(url, "_blank");
}

/* ---------- helper ---------- */

function setText(id, val){
    const el = document.getElementById(id);
    if(el) el.textContent = val;
}


/* поиск по рейтингу надёжности (352 камеры — без фильтра видно только верхушку) */
function onRelSearch(val){
    const q = (val || "").trim().toLowerCase();
    document.querySelectorAll("#reliabilityRows .rel-row").forEach(row => {
        const nm = (row.querySelector(".rel-name")?.textContent || "").toLowerCase();
        const ip = (row.querySelector(".rel-ip")?.textContent || "").toLowerCase();
        row.style.display = (!q || nm.indexOf(q) !== -1 || ip.indexOf(q) !== -1) ? "" : "none";
    });
}


/* ---------- топ моргающих камер ---------- */
/* Моргания (падения < 3 мин) не считаются инцидентами — это сетевой шум.
   Но частые краткие сбои = симптом: кабель, разъём, питание, порт свитча.
   Если у камер в топе СОСЕДНИЕ IP — вероятно, одна общая точка отказа. */
function loadFlapping(){
    const box = document.getElementById("flapRows");
    if(!box) return;
    fetch("api.php?endpoint=flapping&period=" + encodeURIComponent(statsPagePeriod), {cache:"no-store"})
        .then(r => r.json())
        .then(data => {
            const rows = data.cameras || [];
            const hint = document.getElementById("flapHint");
            if(rows.length === 0){
                box.innerHTML = `<div class="empty-note">Кратких сбоев за период нет — связь стабильна</div>`;
                if(hint) hint.textContent = "";
                return;
            }
            // Таблица как в «Рейтинге надёжности»: полосу убрали — она считалась
            // относительно максимума, у первой строки всегда 100% и смысла не несла.
            let html = `<div class="tp-grid tp-head flap-grid">
                    <div></div>
                    <div>Видеокамера</div>
                    <div class="tp-c tp-hide-m">IP-адрес</div>
                    <div></div>
                    <div></div>
                    <div class="tp-c tp-hide-m">График</div>
                    <div class="tp-c tp-hide-m">Суммарно</div>
                    <div class="tp-c">Сбоев</div>
                </div>`;
            rows.forEach((c, idx) => {
                const rankCls = idx < 3 ? ` r${idx + 1}` : "";
                const col = idx === 0 ? "var(--red)" : "var(--orange)";
                const ipSafe = (c.ip || "").replace(/'/g, "");
                const nmSafe = (c.name || "").replace(/'/g, "\\'");
                html += `
                    <div class="tp-grid tp-row flap-grid">
                        <div class="tp-rank${rankCls}">${idx + 1}</div>
                        <div class="tp-name">${escapeHtml(c.name)}</div>
                        <div class="tp-c tp-ip tp-hide-m">${escapeHtml(c.ip)}</div>
                        <div></div>
                        <div></div>
                        <div class="tp-c"><button class="flap-tl-btn" onclick="openFlapTimeline('${ipSafe}','${nmSafe}')"><i class="ti ti-chart-histogram"></i> Timeline</button></div>
                        <div class="tp-c tp-val tp-hide-m">${escapeHtml(c.total_flap || "—")}</div>
                        <div class="tp-c tp-cnt" style="color:${col}">${c.flaps}</div>
                    </div>
                `;
            });
            box.innerHTML = html;
            if(hint){
                hint.innerHTML = "<b>Что это значит.</b> Краткий сбой — потеря связи короче "
                    + (data.threshold_min || 3) + " мин: в статистику падений не идёт, но частые "
                    + "сбои говорят о проблеме сети (кабель, разъём, питание, порт свитча). "
                    + "Если у камер в топе <b>соседние IP</b> — вероятно, у них общая точка отказа: "
                    + "проверьте её, одна замена уберёт их все сразу.";
            }
        })
        .catch(() => {
            box.innerHTML = `<div class="empty-note">Ошибка загрузки</div>`;
        });
}

/* ============ TIMELINE МОРГАНИЙ (флапов) по камере ============ */
function openFlapTimeline(ip, name){
    let modal = document.getElementById("flapModal");
    if(!modal){
        modal = document.createElement("div");
        modal.id = "flapModal";
        modal.className = "flap-modal";
        modal.innerHTML = '<div class="flap-modal-card"><div class="flap-modal-body"></div></div>';
        document.body.appendChild(modal);
        modal.addEventListener("click", function(e){ if(e.target === modal) closeFlapModal(); });
    }
    const body = modal.querySelector(".flap-modal-body");
    body.innerHTML = '<div class="flap-loading">\u0417\u0430\u0433\u0440\u0443\u0437\u043a\u0430 \u043c\u043e\u0440\u0433\u0430\u043d\u0438\u0439\u2026</div>';
    modal.classList.add("open");
    document.body.style.overflow = "hidden";
    const period = (typeof statsPagePeriod !== "undefined" && statsPagePeriod) ? statsPagePeriod : "month";
    fetch("api.php?endpoint=flapping-detail&ip=" + encodeURIComponent(ip) + "&period=" + encodeURIComponent(period), {cache:"no-store"})
        .then(r => r.json())
        .then(d => { renderFlapTimeline(body, d, name); })
        .catch(() => { body.innerHTML = '<div class="flap-loading">\u041d\u0435 \u0443\u0434\u0430\u043b\u043e\u0441\u044c \u0437\u0430\u0433\u0440\u0443\u0437\u0438\u0442\u044c \u0434\u0430\u043d\u043d\u044b\u0435</div>'; });
}
function closeFlapModal(){
    const modal = document.getElementById("flapModal");
    if(modal) modal.classList.remove("open");
    document.body.style.overflow = "";
}
function fmtFlapDur(sec){
    sec = Math.max(0, Math.round(sec));
    if(sec < 60) return sec + " \u0441";
    const m = Math.floor(sec/60), s = sec%60;
    if(m < 60) return s ? (m + " \u043c " + s + " \u0441") : (m + " \u043c");
    const h = Math.floor(m/60), mm = m%60;
    return mm ? (h + " \u0447 " + mm + " \u043c") : (h + " \u0447");
}
function pluralFlaps(n){
    const a = Math.abs(n) % 100, b = a % 10;
    if(a > 10 && a < 20) return "сбоев";
    if(b > 1 && b < 5) return "сбоя";
    if(b === 1) return "сбой";
    return "сбоев";
}
function renderFlapTimeline(box, d, fallbackName){
    const name = (d && d.name) ? d.name : (fallbackName || "");
    const ip = (d && d.ip) ? d.ip : "";
    const flaps = (d && d.flaps) ? d.flaps : [];
    const from = d ? d.from : 0, till = d ? d.till : 0;
    const periodName = {day:"день", today:"сегодня", week:"неделю", month:"месяц", year:"год"}[d ? d.period : "month"] || "период";
    const count = flaps.length;
    let totalSec = 0;
    flaps.forEach(f => totalSec += (f.duration_sec || 0));
    const avgSec = count ? Math.round(totalSec / count) : 0;
    const byHour = new Array(24).fill(0);
    flaps.forEach(f => { const h = new Date(f.start * 1000).getHours(); byHour[h]++; });
    let peakHour = 0, peakVal = 0;
    byHour.forEach((v,h) => { if(v > peakVal){ peakVal = v; peakHour = h; } });
    const peakLabel = count ? (String(peakHour).padStart(2,"0") + "–" + String((peakHour+2)%24).padStart(2,"0") + " ч") : "—";
    const headHtml =
        '<div class="flap-head"><div><div class="flap-name">' + escapeHtml(name) + '</div>' +
        '<div class="flap-ip">' + escapeHtml(ip) + ' · краткие сбои за ' + periodName + '</div></div>' +
        '<div class="flap-close" onclick="closeFlapModal()">✕</div></div>';
    if(count === 0){
        box.innerHTML = headHtml + '<div class="flap-empty">За выбранный период кратких сбоев не зафиксировано.</div>';
        return;
    }
    const dayMap = {};
    flaps.forEach(f => {
        const dt = new Date(f.start * 1000);
        const dayStart = Math.round(new Date(dt.getFullYear(), dt.getMonth(), dt.getDate()).getTime() / 1000);
        if(!dayMap[dayStart]) dayMap[dayStart] = {ts: dayStart, count: 0, totalSec: 0};
        dayMap[dayStart].count++;
        dayMap[dayStart].totalSec += (f.duration_sec || 0);
    });
    const dayFrom = new Date(from*1000); dayFrom.setHours(0,0,0,0);
    const dayTill = new Date(till*1000); dayTill.setHours(0,0,0,0);
    const days = [];
    for(let t = Math.round(dayFrom.getTime()/1000); t <= Math.round(dayTill.getTime()/1000); t += 86400){
        let found = null;
        for(const k in dayMap){ if(Math.abs(Number(k) - t) < 43200){ found = dayMap[k]; break; } }
        days.push(found ? found : {ts: t, count: 0, totalSec: 0});
    }
    const maxCount = Math.max.apply(null, days.map(x => x.count).concat([1]));
    box.innerHTML =
        headHtml +
        '<div class="flap-chips">' +
            '<div class="flap-chip"><div class="fc-val" style="color:#ef4444">' + count + '</div><div class="fc-lbl">всего сбоёв</div></div>' +
            '<div class="flap-chip"><div class="fc-val">' + fmtFlapDur(totalSec) + '</div><div class="fc-lbl">суммарно</div></div>' +
            '<div class="flap-chip"><div class="fc-val" style="color:#f0a020">' + fmtFlapDur(avgSec) + '</div><div class="fc-lbl">средний сбой</div></div>' +
            '<div class="flap-chip"><div class="fc-val" style="color:#5b6cf0">' + peakLabel + '</div><div class="fc-lbl">пик активности</div></div>' +
        '</div>' +
        '<div class="flap-toolbar">' +
            '<div class="flap-tl-title" id="flapViewTitle">Краткие сбои по дням</div>' +
            '<div class="flap-ctrls">' +
                '<button class="flap-cbtn" id="flapZoomOut" title="Отдалить">−</button>' +
                '<button class="flap-cbtn" id="flapLeft" title="Раньше">←</button>' +
                '<button class="flap-cbtn" id="flapRight" title="Позже">→</button>' +
                '<button class="flap-cbtn" id="flapZoomIn" title="Приблизить">+</button>' +
                '<button class="flap-cbtn flap-cbtn-reset" id="flapReset" title="Весь период">⟲</button>' +
            '</div>' +
        '</div>' +
        '<div id="flapMainWrap"></div>' +
        '<div class="flap-note" id="flapNote">Столбик = день, высота = число сбоёв. Клик по дню — разбивка по часам. Кнопки + / − приближают, ← → двигают период.</div>';
    let i0 = 0, i1 = days.length - 1;
    let hourMode = null;
    function clampWindow(){
        if(i0 < 0) i0 = 0;
        if(i1 > days.length-1) i1 = days.length-1;
        if(i1 < i0) i1 = i0;
    }
    function drawDays(){
        const wrap = document.getElementById("flapMainWrap");
        if(!wrap) return;
        const W = 800, H = 200, padL = 44, padR = 20, baseY = 158, topY = 20;
        const view = days.slice(i0, i1+1);
        const vN = Math.max(view.length, 1);
        const plotW = W - padL - padR;
        const slot = plotW / vN;
        const barW = Math.max(4, Math.min(28, slot * 0.72));
        let bars = "", ticks = "";
        const step = Math.max(1, Math.ceil(vN / 8));
        view.forEach((day, i) => {
            const x = padL + slot * i + (slot - barW)/2;
            const hh = day.count === 0 ? 3 : (3 + (baseY - topY - 3) * (day.count / maxCount));
            const y = baseY - hh;
            let col = "#2a3852";
            if(day.count > 0){
                const r = day.count / maxCount;
                col = r > 0.66 ? "#ef4444" : (r > 0.33 ? "#f0a020" : "#5b6cf0");
            }
            const dt = new Date(day.ts * 1000);
            const lbl = String(dt.getDate()).padStart(2,"0") + "." + String(dt.getMonth()+1).padStart(2,"0");
            const tip = lbl + " — " + day.count + " " + pluralFlaps(day.count) + (day.count ? (", " + fmtFlapDur(day.totalSec)) : "");
            const cursor = day.count > 0 ? "pointer" : "default";
            bars += '<rect class="flap-bar" x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="2" fill="'+col+'" style="cursor:'+cursor+'" data-dayts="'+day.ts+'"><title>'+escapeHtml(tip)+'</title></rect>';
            if(i % step === 0){
                ticks += '<text x="'+(padL+slot*i+slot/2).toFixed(1)+'" y="'+(baseY+18)+'" fill="#8b95a7" font-size="9" text-anchor="middle">'+lbl+'</text>';
            }
        });
        wrap.innerHTML = '<svg viewBox="0 0 '+W+' '+H+'" class="flap-svg"><line x1="'+padL+'" y1="'+baseY+'" x2="'+(W-padR)+'" y2="'+baseY+'" stroke="#1f2b40"/>'+bars+ticks+'</svg>';
        wrap.querySelectorAll(".flap-bar").forEach(function(b){
            b.addEventListener("click", function(){
                const ts = Number(b.getAttribute("data-dayts"));
                const day = days.find(x => x.ts === ts);
                if(day && day.count > 0) enterHourMode(ts);
            });
        });
        // прокрутка колесом — сдвиг периода (без зума, чтобы не ломать график)
        wrap.onwheel = function(e){
            e.preventDefault();
            if(hourMode) return;
            const w = i1 - i0;
            const dir = e.deltaY > 0 ? 1 : -1;
            const shift = Math.max(1, Math.floor(w*0.15));
            if(dir > 0){ i0 += shift; i1 += shift; if(i1>days.length-1){ i0 -= (i1-(days.length-1)); i1=days.length-1; } }
            else { i0 -= shift; i1 -= shift; if(i0<0){ i1 -= i0; i0=0; } }
            clampWindow(); drawDays();
        };
    }
    function enterHourMode(dayTs){
        const hours = new Array(24).fill(0);
        const durs = new Array(24).fill(0);
        flaps.forEach(f => {
            const dt = new Date(f.start*1000);
            const ds = Math.round(new Date(dt.getFullYear(),dt.getMonth(),dt.getDate()).getTime()/1000);
            if(Math.abs(ds - dayTs) < 43200){
                hours[dt.getHours()]++;
                durs[dt.getHours()] += (f.duration_sec||0);
            }
        });
        hourMode = {dayTs, hours, durs};
        drawHours();
        const dt = new Date(dayTs*1000);
        const lbl = String(dt.getDate()).padStart(2,"0") + "." + String(dt.getMonth()+1).padStart(2,"0");
        const t = document.getElementById("flapViewTitle");
        if(t) t.innerHTML = 'По часам — ' + lbl + ' <span class="flap-back">← назад к дням</span>';
        const back = t ? t.querySelector(".flap-back") : null;
        if(back) back.addEventListener("click", exitHourMode);
        const note = document.getElementById("flapNote");
        if(note) note.textContent = "Разбивка сбоёв по часам выбранного дня. Кнопка «назад к дням» — вернуться к обзору периода.";
    }
    function exitHourMode(){
        hourMode = null;
        drawDays();
        const t = document.getElementById("flapViewTitle");
        if(t) t.textContent = "Краткие сбои по дням";
        const note = document.getElementById("flapNote");
        if(note) note.textContent = "Столбик = день, высота = число сбоёв. Клик по дню — разбивка по часам. Кнопки + / − приближают, ← → двигают период.";
    }
    function drawHours(){
        const wrap = document.getElementById("flapMainWrap");
        if(!wrap || !hourMode) return;
        const W = 800, H = 200, padL = 44, padR = 20, baseY = 158, topY = 20;
        const hmax = Math.max.apply(null, hourMode.hours.concat([1]));
        const plotW = W - padL - padR;
        const slot = plotW / 24;
        const barW = slot * 0.68;
        let bars = "", ticks = "";
        for(let h=0; h<24; h++){
            const x = padL + slot*h + (slot-barW)/2;
            const c = hourMode.hours[h];
            const hh = c === 0 ? 3 : (3 + (baseY - topY - 3) * (c / hmax));
            const y = baseY - hh;
            let col = "#2a3852";
            if(c > 0){ const r = c/hmax; col = r > 0.66 ? "#ef4444" : (r > 0.33 ? "#f0a020" : "#5b6cf0"); }
            const tip = String(h).padStart(2,"0") + ":00 — " + c + " " + pluralFlaps(c) + (c ? (", " + fmtFlapDur(hourMode.durs[h])) : "");
            bars += '<rect x="'+x.toFixed(1)+'" y="'+y.toFixed(1)+'" width="'+barW.toFixed(1)+'" height="'+hh.toFixed(1)+'" rx="2" fill="'+col+'"><title>'+escapeHtml(tip)+'</title></rect>';
            if(h % 3 === 0){
                ticks += '<text x="'+(padL+slot*h+slot/2).toFixed(1)+'" y="'+(baseY+18)+'" fill="#8b95a7" font-size="9" text-anchor="middle">'+String(h).padStart(2,"0")+'</text>';
            }
        }
        wrap.innerHTML = '<svg viewBox="0 0 '+W+' '+H+'" class="flap-svg"><line x1="'+padL+'" y1="'+baseY+'" x2="'+(W-padR)+'" y2="'+baseY+'" stroke="#1f2b40"/>'+bars+ticks+'</svg>';
    }
    function bindBtn(id, fn){ const b = document.getElementById(id); if(b) b.addEventListener("click", fn); }
    bindBtn("flapZoomIn", function(){
        if(hourMode) return;
        const w = i1 - i0;
        if(w <= 1) return;
        const shrink = Math.max(1, Math.floor(w*0.25));
        i0 += shrink; i1 -= shrink; clampWindow(); drawDays();
    });
    bindBtn("flapZoomOut", function(){
        if(hourMode) return;
        const w = i1 - i0;
        const grow = Math.max(1, Math.floor(w*0.35)+1);
        i0 -= grow; i1 += grow; clampWindow(); drawDays();
    });
    bindBtn("flapLeft", function(){
        if(hourMode) return;
        const w = i1 - i0;
        const shift = Math.max(1, Math.floor(w*0.4));
        i0 -= shift; i1 -= shift; if(i0<0){ i1 -= i0; i0=0; } clampWindow(); drawDays();
    });
    bindBtn("flapRight", function(){
        if(hourMode) return;
        const w = i1 - i0;
        const shift = Math.max(1, Math.floor(w*0.4));
        i0 += shift; i1 += shift; if(i1>days.length-1){ i0 -= (i1-(days.length-1)); i1=days.length-1; } clampWindow(); drawDays();
    });
    bindBtn("flapReset", function(){ i0 = 0; i1 = days.length-1; exitHourMode(); });
    drawDays();
}
