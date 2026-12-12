/* Раздел «Видеосерверы» (09.09.2026).
   Данные из api.php?endpoint=nvr - monitor_api собирает их из Zabbix
   (шаблон «Hikvision NVR by HTTP», опрос регистраторов по ISAPI).

   Что тут показано и почему именно так:
   - Свободное место у регистратора ВСЕГДА ноль: он пишет по кругу и
     постоянно перезаписывает старое. Поэтому смотрим не заполнение, а
     СОСТОЯНИЕ диска: пишется / ждёт очереди / отклонение.
   - Глубина архива важнее состояния дисков: диски видно сразу, а вот
     «есть ли запись за прошлую пятницу» по полке не понять. Считается
     поиском самой старой записи по контрольным камерам.
   - Камеры не на связи показаны справочно, одной свёрнутой строкой:
     уведомлений по ним нет, за связью камер следит реестр камер.

   Бейдж на пункте меню обновляется независимо от открытого раздела -
   иначе про отказ диска узнаешь только когда сам зайдёшь смотреть. */
let nvrData = null;
let nvrLoading = false;
const NVR_WATCH_MS = 180000;      /* диски опрашиваются раз в 10 минут, чаще незачем */
const NVR_ARCH_WARN = 14;         /* архив короче двух недель - обратить внимание */
const NVR_ARCH_BAD = 7;           /* короче недели - уже проблема */

function nvrEsc(s){
    return String(s == null ? "" : s).replace(/[&<>"]/g, function(c){
        return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c];
    });
}
function nvrTb(bytes){
    var b = Number(bytes) || 0;
    if(b <= 0) return "";
    return (b / Math.pow(1024, 4)).toFixed(1).replace(".", ",");
}
/* Русские окончания: 1 день, 2 дня, 5 дней; 1 камера, 2 камеры, 5 камер */
function nvrPlural(n, one, few, many){
    var a = Math.abs(Math.round(n));
    if(a % 10 === 1 && a % 100 !== 11) return one;
    if(a % 10 >= 2 && a % 10 <= 4 && (a % 100 < 12 || a % 100 > 14)) return few;
    return many;
}
function nvrDaysRu(n){
    if(n == null) return "нет данных";
    var v = Math.round(Number(n));
    return v + " " + nvrPlural(v, "день", "дня", "дней");
}
function nvrCamsRu(n){
    var v = Math.round(Number(n) || 0);
    return v + " " + nvrPlural(v, "видеокамера", "видеокамеры", "видеокамер");
}
function nvrArchCls(days){
    if(days == null) return "";
    if(days < NVR_ARCH_BAD) return " nvr-sum-bad";
    if(days < NVR_ARCH_WARN) return " nvr-sum-warn";
    return "";
}
function nvrSlotClass(level){
    if(level === "ok") return "nvr-slot nvr-slot-ok";
    if(level === "info") return "nvr-slot nvr-slot-idle";
    if(level === "warn") return "nvr-slot nvr-slot-warn";
    return "nvr-slot nvr-slot-bad";
}
function nvrSlotHtml(d){
    var tb = nvrTb(d.capacity);
    var short = (d.level === "ok" || d.level === "info") ? (tb || "—") : "!";
    var hint = d.name + ": " + d.status + (tb ? ", " + tb + " ТБ" : "");
    return '<div class="' + nvrSlotClass(d.level) + '" title="' + nvrEsc(hint) + '">'
         + '<span class="nvr-slot-n">' + nvrEsc(d.slot) + '</span>'
         + '<span class="nvr-slot-v">' + nvrEsc(short) + '</span>'
         + '</div>';
}
/* Сводка по всем регистраторам: то, что должно быть видно без чтения карточек.
   Считаем только камеры со статусом «Рабочее» в реестре - за них отвечает
   служба. Снятые и давно нерабочие в цифры не идут, иначе портал расходится
   с реестром. */
function nvrSumHtml(d){
    var servers = d.servers || [];
    var camTotal = 0, camOnline = 0, camOff = 0, dOk = 0, dTotal = 0, arch = null;
    servers.forEach(function(s){
        var c = s.cameras || {};
        camTotal += Number(c.total) || 0;
        camOnline += Number(c.online) || 0;
        camOff += Number(c.offline) || 0;
        dOk += Number(s.disks_ok) || 0;
        dTotal += Number(s.disks_total) || 0;
        var a = (s.archive || {}).min;
        if(a != null && (arch === null || a < arch)) arch = a;
    });
    var iss = (d.issues || []).filter(function(i){ return i.level === "crit" || i.level === "warn"; });
    var offline = servers.filter(function(s){ return s.enabled && !s.online; });
    var devN = iss.length + offline.length;
    var devCls = devN ? (offline.length || iss.some(function(i){ return i.level === "crit"; })
                         ? " nvr-sum-bad" : " nvr-sum-warn") : " nvr-sum-ok";
    function box(lbl, val, cls, note, noteCls){
        return '<div class="nvr-sum-item">'
             + '<div class="nvr-sum-lbl">' + lbl + '</div>'
             + '<div class="nvr-sum-val' + (cls || "") + '">' + val + '</div>'
             + '<div class="nvr-sum-note' + (noteCls || "") + '">' + (note || "&nbsp;") + '</div>'
             + '</div>';
    }
    return '<div class="nvr-sum">'
         + box("Видеокамеры на связи",
               camOnline + ' <span class="nvr-sum-of">из ' + camTotal + '</span>', "",
               camOff ? camOff + " " + nvrPlural(camOff, "видеокамера не на связи", "видеокамеры не на связи", "видеокамер не на связи") : "все рабочие на связи",
               camOff ? " nvr-sum-note-warn" : "")
         + box("Глубина архива", nvrDaysRu(arch), nvrArchCls(arch), "минимум по регистраторам", "")
         + box("Диски в записи",
               dOk + ' <span class="nvr-sum-of">из ' + dTotal + '</span>', "",
               (dTotal - dOk) > 0 ? (dTotal - dOk) + " ждут очереди" : "все диски пишут", "")
         + box("Отклонения", devN ? devN : "нет", devCls,
               devN ? "смотрите в карточках" : "по дискам и архиву", "")
         + '</div>';
}
function nvrLegendHtml(){
    return '<div class="nvr-legend nvr-legend-top">'
         + '<span><i class="nvr-dot nvr-dot-ok"></i>пишется</span>'
         + '<span><i class="nvr-dot nvr-dot-idle"></i>ждёт очереди</span>'
         + '<span><i class="nvr-dot nvr-dot-bad"></i>отклонение</span>'
         + '<span class="nvr-legend-note">в плитке — номер слота и ёмкость диска, ТБ</span>'
         + '</div>';
}
function nvrHeadHtml(s){
    var c = s.cameras || {};
    var a = s.archive || {};
    var chip, cams = "", right;
    if(!s.enabled){
        chip = '<span class="nvr-chip">выключен в мониторинге</span>';
    } else if(!s.online){
        chip = '<span class="nvr-chip nvr-chip-bad">нет ответа по ISAPI</span>';
    } else {
        chip = '<span class="nvr-chip nvr-chip-ok">на связи</span>';
    }
    if(c.total){
        cams = '<span class="nvr-cams">' + nvrCamsRu(c.total) + ' в работе · '
             + (Number(c.online) || 0) + ' на связи'
             + (Number(c.offline) ? ' · <b class="nvr-warn">' + c.offline + ' нет</b>' : '')
             + '</span>';
    }
    if(a.min != null){
        right = '<span class="nvr-state nvr-arch' + (nvrArchCls(a.min) ? " nvr-warn" : "") + '">'
              + '<i class="ti ti-history"></i>архив ' + nvrEsc(a.min_text || nvrDaysRu(a.min)) + '</span>';
    } else {
        right = '<span class="nvr-state nvr-arch"><i class="ti ti-history"></i>архив: нет данных</span>';
    }
    return '<div class="nvr-head">'
         + '<span class="nvr-title">' + nvrEsc(s.name) + '</span>'
         + chip + cams + right + '</div>';
}
function nvrSubHtml(s){
    var parts = ["IP-адрес " + nvrEsc(s.ip)];
    if(s.model) parts.push("модель " + nvrEsc(s.model));
    if(s.firmware) parts.push("прошивка " + nvrEsc(s.firmware));
    if(s.online){
        if(s.capacity_text && s.capacity_text !== "—") parts.push(nvrEsc(s.capacity_text));
        parts.push(s.disks_ok + " пишется");
        parts.push(s.disks_idle + " ждут очереди");
        if(s.disks_bad > 0) parts.push('<b class="nvr-bad">' + s.disks_bad + " с отклонением</b>");
    }
    return '<div class="nvr-sub">' + parts.join(" · ") + '</div>';
}
/* Камера на связи, но в архив не пишет. Отдельная панель, красная и первая:
   это важнее потери связи - камеру видно в живом просмотре, а в архиве по ней
   дыра, и заметить это иначе нельзя. Дата последней записи ищется в Zabbix
   короткими окнами, поэтому она диапазоном: «7-14 дней назад». */
function nvrRecRow(x){
    return '<div class="nvr-offrow">'
         + '<span class="nvr-offrow-ch">' + nvrEsc(x.id) + '</span>'
         + '<span class="nvr-offrow-nm">' + nvrEsc(x.name) + '</span>'
         + '<span class="nvr-offrow-ip">' + nvrEsc(x.ip || "—") + '</span>'
         + '<span class="nvr-offrow-last">' + nvrEsc(x.last_text || "дата не определена") + '</span>'
         + '</div>';
}
function nvrRecHtml(s){
    var norec = (s.cameras || {}).norec || [];
    if(!norec.length) return "";
    return '<details class="nvr-offcams nvr-recbox"><summary>'
         + '<i class="ti ti-alert-triangle nvr-officon nvr-officon-bad" aria-hidden="true"></i>'
         + '<span class="nvr-offtitle"><b class="nvr-bad">Не идёт запись в архив: '
         + nvrCamsRu(norec.length) + '</b></span>'
         + '<span class="nvr-offtoggle"><i class="ti ti-chevron-down" aria-hidden="true"></i></span>'
         + '</summary>'
         + '<div class="nvr-offsec">'
         + '<div class="nvr-offsec-h nvr-offsec-h-bad">Камера на связи, а фрагментов за сутки нет</div>'
         + '<div class="nvr-offtable">'
         + '<div class="nvr-offrow nvr-offhead"><span>канал</span><span>наименование</span>'
         + '<span>IP-адрес</span><span>последняя запись</span></div>'
         + norec.map(nvrRecRow).join("")
         + '</div></div></details>';
}
/* Камеры не на связи - справочно, свёрнутой строкой. Уведомлений по ним нет:
   за связью камер следит реестр. Три раздела разведены по смыслу:
   - не на связи: числятся рабочими, но регистратор их не видит - это работа;
   - числятся нерабочими: в реестре так и помечены, тревожить незачем;
   - нет в реестре: канал в регистраторе есть, камеры в реестре нет - почти
     всегда снятая камера, забытая в настройках. */
function nvrCamRow(x, dim, extra){
    return '<div class="nvr-offrow' + (dim ? " nvr-offrow-dim" : "") + '">'
         + '<span class="nvr-offrow-ch">' + nvrEsc(x.id) + '</span>'
         + '<span class="nvr-offrow-nm">' + nvrEsc(x.name) + '</span>'
         + '<span class="nvr-offrow-ip">' + nvrEsc(x.ip || "—") + '</span>'
         + '<span class="nvr-offrow-ex">' + (extra || "") + '</span>'
         + '</div>';
}
function nvrCamSec(title, rows, bad){
    if(!rows) return "";
    return '<div class="nvr-offsec"><div class="nvr-offsec-h'
         + (bad ? " nvr-offsec-h-bad" : "") + '">' + title + '</div>'
         + '<div class="nvr-offtable">'
         + '<div class="nvr-offrow nvr-offhead">'
         + '<span>канал</span><span>наименование</span><span>IP-адрес</span><span>примечание</span></div>'
         + rows + '</div></div>';
}
function nvrOffCamsHtml(s){
    var c = s.cameras || {};
    var off = c.off || [], inact = c.inactive || [], ghost = c.ghost || [];
    if(!off.length && !inact.length && !ghost.length) return "";
    var head = [];
    if(off.length) head.push('<b class="nvr-warn">Не на связи: ' + nvrCamsRu(off.length) + '</b>');
    if(inact.length) head.push('числятся нерабочими: ' + inact.length);
    if(ghost.length) head.push('нет в реестре: ' + ghost.length);
    var body = nvrCamSec("Не на связи — числятся рабочими",
                         off.map(function(x){ return nvrCamRow(x, false, ""); }).join(""))
             + nvrCamSec("Числятся нерабочими в реестре",
                         inact.map(function(x){
                             return nvrCamRow(x, true, x.online ? '<span class="nvr-offrow-ok">на связи</span>' : "");
                         }).join(""))
             + nvrCamSec("Нет в реестре — вероятно, снятые камеры",
                         ghost.map(function(x){
                             return nvrCamRow(x, true, x.online ? '<span class="nvr-offrow-ok">на связи</span>' : "");
                         }).join(""));
    return '<details class="nvr-offcams"><summary>'
         + '<i class="ti ti-video-off nvr-officon" aria-hidden="true"></i>'
         + '<span class="nvr-offtitle">'
         + head.join(' <span class="nvr-offsep">·</span> ') + '</span>'
         + '<span class="nvr-offtoggle"><i class="ti ti-chevron-down" aria-hidden="true"></i></span>'
         + '</summary>' + body + '</details>';
}
function nvrCardHtml(s, issues){
    var slots = (s.disks || []).map(nvrSlotHtml).join("");
    var mine = (issues || []).filter(function(i){
        /* отклонение про запись показано отдельной панелью, не дублируем */
        return i.host === s.name && String(i.subject || "").indexOf("Не идёт запись") !== 0;
    });
    var warn = "";
    if(mine.length){
        warn = '<div class="nvr-issues">' + mine.map(function(i){
            return '<div class="nvr-issue nvr-' + (i.level === "crit" ? "bad" : "warn") + '">'
                 + '<i class="ti ti-alert-triangle"></i> ' + nvrEsc(i.subject)
                 + (i.detail ? ' — ' + nvrEsc(i.detail) : '') + '</div>';
        }).join("") + '</div>';
    }
    return '<div class="card nvr-card">' + nvrHeadHtml(s) + nvrSubHtml(s)
         + '<div class="nvr-shelf">' + slots + '</div>'
         + nvrRecHtml(s) + nvrOffCamsHtml(s) + warn + '</div>';
}
function nvrRender(){
    var el = document.getElementById("nvrList");
    if(!el) return;
    if(!nvrData){ el.innerHTML = '<div class="empty-note">Загрузка...</div>'; return; }
    var servers = nvrData.servers || [];
    if(!servers.length){
        el.innerHTML = '<div class="empty-note">Видеорегистраторы не найдены</div>';
        return;
    }
    el.innerHTML = nvrSumHtml(nvrData) + nvrLegendHtml()
                 + servers.map(function(s){ return nvrCardHtml(s, nvrData.issues); }).join("");
}
/* Бейдж на пункте меню: сколько отклонений по регистраторам.
   Красный - отказ диска или потеря связи, оранжевый - предупреждение
   (например, диск неделю не участвует в записи или короткий архив).
   Камеры не на связи в бейдж не идут - это справочная информация. */
function nvrBadge(data){
    var nav = document.querySelector('.nav-item[data-page="nvr"]');
    if(!nav) return;
    var b = nav.querySelector(".nav-badge");
    var issues = (data && data.issues) || [];
    var bad = issues.filter(function(i){ return i.level === "crit" || i.level === "warn"; });
    var offline = ((data && data.servers) || []).filter(function(s){
        return s.enabled && !s.online;
    });
    var n = bad.length + offline.length;
    if(!n){ if(b) b.parentNode.removeChild(b); return; }
    if(!b){
        b = document.createElement("span");
        nav.appendChild(b);
    }
    var crit = offline.length > 0 || bad.some(function(i){ return i.level === "crit"; });
    b.className = "nav-badge" + (crit ? "" : " nav-badge-warn");
    b.textContent = n;
    var parts = offline.map(function(s){ return s.name + ": нет ответа"; })
        .concat(bad.map(function(i){ return i.host + ": " + i.subject; }));
    b.title = parts.slice(0, 8).join("\n");
}
function loadNvr(){
    if(nvrLoading) return;
    nvrLoading = true;
    fetch("api.php?endpoint=nvr", {cache:"no-store"})
        .then(function(r){ return r.json(); })
        .then(function(j){
            nvrData = j;
            nvrBadge(j);
            var p = document.getElementById("page-nvr");
            if(p && p.style.display !== "none") nvrRender();
        })
        .catch(function(e){
            console.error(e);
            var el = document.getElementById("nvrList");
            if(el && !nvrData) el.innerHTML = '<div class="empty-note">Не удалось получить данные о видеорегистраторах</div>';
        })
        .then(function(){ nvrLoading = false; });
}
function loadNvrPage(){
    if(!nvrData) loadNvr();
    else { nvrRender(); loadNvr(); }
}
/* Следим за отклонениями независимо от открытого раздела */
if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", loadNvr);
} else {
    loadNvr();
}
setInterval(loadNvr, NVR_WATCH_MS);
