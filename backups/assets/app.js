/* ===== Тема (светлая/тёмная), синхронизация с видеопроектом через localStorage ===== */
function applyTheme(theme){
  document.documentElement.setAttribute('data-theme', theme);
  document.querySelectorAll('[data-theme-btn]').forEach(el => {
    el.classList.toggle('active', el.dataset.themeBtn === theme);
  });
  try { localStorage.setItem('monitor-theme', theme); } catch(e){}
  if (window.refreshChartColors) window.refreshChartColors();
}
(function initTheme(){
  let saved = 'dark';
  try { saved = localStorage.getItem('monitor-theme') || 'dark'; } catch(e){}
  applyTheme(saved);
})();
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-theme-btn]').forEach(btn => {
    btn.addEventListener('click', () => applyTheme(btn.dataset.themeBtn));
  });
  plInitServerClock();
});
// ===== Часы сервера SRV-APP внизу страницы (сервер синхронизирован по NTP с SRV296) =====
let plClockOffsetMs = 0;
async function plSyncServerClock() {
  try {
    const res = await fetch('servertime.php');
    const d = await res.json();
    plClockOffsetMs = d.epoch_ms - Date.now();
  } catch (e) {}
}
function plTickServerClock() {
  const el = document.getElementById('plServerClockTime');
  if (!el) return;
  const now = new Date(Date.now() + plClockOffsetMs);
  const dateOpts = { timeZone: 'Asia/Almaty', day: 'numeric', month: 'long', year: 'numeric' };
  const timeOpts = { timeZone: 'Asia/Almaty', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
  el.textContent = now.toLocaleDateString('ru-RU', dateOpts) + ', ' + now.toLocaleTimeString('ru-RU', timeOpts);
}
async function plInitServerClock() {
  // синк с сервером один раз при загрузке, потом просто тикаем локально -
  // не долбим servertime.php каждую секунду; ресинк раз в 5 минут против дрейфа
  await plSyncServerClock();
  plTickServerClock();
  setInterval(plTickServerClock, 1000);
  setInterval(plSyncServerClock, 5 * 60 * 1000);
}
// перерисовать графики обзора при смене темы
window.refreshChartColors = function(){
  if (typeof currentPage !== 'undefined' && currentPage === 'overview' && typeof allHosts !== 'undefined' && allHosts.length) {
    try { renderOverview(); } catch(e){}
  }
};

let allHosts = [];
let shareHostName = 'SRV273';
let successStats = null;
let successStatsAt = 0;
const SHARE_SLOW_MS = 200;
let chart = null;
let speedByHostChart = null;
let statusDonutChart = null;
let currentPage = 'overview';

const STATUS_META = {
  hung:    { icon: 'ti-clock-exclamation', cls: 'st-hung',    pill: 'pill-hung',    rank: 0, label: h => `Зависла ${h.hang_minutes}м` },
  running: { icon: 'ti-loader-2',          cls: 'st-running', pill: 'pill-running', rank: 1, label: h => monRunningLabel(h) },
  failed:  { icon: 'ti-alert-triangle',    cls: 'st-failed',  pill: 'pill-failed',  rank: 2, label: h => `Ошибка · ${fmtTime(h.last_backup_time)}` },
  nodata:  { icon: 'ti-help-circle',       cls: 'st-nodata',  pill: 'pill-nodata',  rank: 3, label: () => 'Нет данных' },
  // Было `${h.speed_avg_human} · время` - у коротких бэкапов монитор ничего не
  // измерял и в карточке стояло "0 B/s". Теперь: скорость (измеренная или
  // выведенная), длительность прогона и время завершения; пустые части
  // выпадают, а не оставляют висящие разделители.
  success: { icon: 'ti-circle-check',      cls: 'st-success', pill: 'pill-success', rank: 4, label: h => [doneSpeedText(h), (h.duration_seconds > 0 ? h.duration_human : null), fmtTime(h.last_backup_time)].filter(Boolean).join(' · ') },
};

const STATUS_TEXT = { hung: 'Зависла', running: 'Идёт', failed: 'Ошибка', nodata: 'Нет данных', success: 'Успешно' };

function statusKey(h) {
  if (!h.alive) return 'nodata';
  if (h.hang || isStaleRunning(h)) return 'hung';
  if (h.running) return 'running';
  if (h.status === 'FAILED') return 'failed';
  if (h.status === 'SUCCESS') return 'success';
  return 'nodata';
}

function fmtTime(unix) {
  if (!unix) return '-';
  const d = new Date(unix * 1000);
  const pad = n => String(n).padStart(2, '0');
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function fmtBytes(n) {
  if (!n) return '0 ГБ';
  const gb = n / 1024 / 1024 / 1024;
  // Запятая как в скорости: «22,1 МБ/с» рядом с «13.2 ГБ» выглядело
  // как две разные системы записи в одной строке.
  if (gb >= 1024) return (gb / 1024).toFixed(2).replace('.', ',') + ' ТБ';
  return gb.toFixed(1).replace('.', ',') + ' ГБ';
}
function fmtAgo(unix) {
  if (!unix) return '';
  const sec = Math.max(0, Math.floor(Date.now() / 1000) - unix);
  if (sec < 60) return `${sec}с назад`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}м назад`;
  const hrs = Math.floor(min / 60);
  return `${hrs}ч назад`;
}
// Скорость в человеческом виде. Своя функция нужна потому, что fmtBytes
// считает только в ГБ/ТБ - для 5 МБ/с она даёт "0.0 ГБ".
function fmtSpeed(bps) {
  const v = Number(bps);
  if (!v || v <= 0) return null;
  const mb = v / 1024 / 1024;
  // Запятая как десятичный разделитель: рядом в карточке стоят значения от
  // монитора и от портала, и «22,1» против «4.2» читалось как две разные системы.
  if (mb >= 1024) return (mb / 1024).toFixed(1).replace('.', ',') + ' ГБ/с';
  if (mb >= 1) return mb.toFixed(1).replace('.', ',') + ' МБ/с';
  return Math.round(v / 1024) + ' КБ/с';
}

function fmtElapsed(sec) {
  const s = Number(sec);
  if (!s || s < 0) return null;
  if (s < 60) return Math.round(s) + ' с';
  const min = Math.floor(s / 60);
  if (min < 60) return min + ' мин';
  const hrs = Math.floor(min / 60);
  const rest = min % 60;
  return rest ? `${hrs} ч ${rest} мин` : `${hrs} ч`;
}

// Скорость ЗАВЕРШЁННОГО прогона. Приоритет у измеренной монитором; если он не
// успел ничего измерить (короткий бэкап укладывается между двумя циклами) -
// берём выведенную из объёма и длительности и помечаем её знаком ~.
// Ноль не возвращаем никогда: "0 B/s" оператор читает как поломку.
function doneSpeedText(h) {
  if (h.speed_avg > 0) return fmtSpeed(h.speed_avg);  // формат наш, а не строка монитора (там «MB/s»)
  const der = fmtSpeed(h.speed_avg_derived);
  return der ? '\u2248' + der : null;  // ≈ вместо ~: это оценка, а не «примерно так»
}

// Скорость ИДУЩЕГО прогона: мгновенная, иначе средняя по уже записанному.
function liveSpeedText(h) {
  if (h.speed_current > 0) return fmtSpeed(h.speed_current);
  if (h.speed_avg > 0) return fmtSpeed(h.speed_avg);  // формат наш, а не строка монитора (там «MB/s»)
  return null;
}

// Сколько уже идёт текущий прогон. running_since считает backend по истории
// acronis_running; если его нет - возвращаем null, и вызывающий пишет "идёт".
function liveElapsedText(h) {
  if (!h.running_since) return null;
  return fmtElapsed(Math.floor(Date.now() / 1000) - Number(h.running_since));
}

function historySpeedCell(h) {
  const dim = t => `<span style="color:var(--text-muted);">${t}</span>`;
  if (h.running) return liveSpeedText(h) || dim('измеряется');
  return doneSpeedText(h) || dim('нет данных');
}

function historyDurationCell(h) {
  const dim = t => `<span style="color:var(--text-muted);">${t}</span>`;
  if (h.running) {
    const el = liveElapsedText(h);
    const pct = (h.progress_percent != null) ? ` · ≈${h.progress_percent}%` : '';
    if (el) return `идёт ${el}${pct}`;
    return pct ? `идёт${pct}` : 'идёт';
  }
  return h.duration_seconds > 0 ? h.duration_human : dim('нет данных');
}

function isStaleRunning(h) {
  return !!(h.running && h.stalled === true);
}
function liveProgressHtml(h) {
  if (!h.running) return '';
  const parts = [];
  const written = h.tib_written > 0 ? h.tib_written : h.tib_size;
  if (written > 0) parts.push(`записано ${fmtBytes(written)}`);
  if (h.speed_current > 0 && h.speed_current_human) parts.push(h.speed_current_human);
  if (h.progress_percent != null) parts.push(`≈${h.progress_percent}%`);
  const line1 = parts.join(' · ');
  const stale = isStaleRunning(h);
  const ago = h.tib_mtime ? fmtAgo(h.tib_mtime) : '';
  let out = '';
  if (line1) out += `<div style="margin-top:5px;font-size:12px;color:var(--text-dim);">${line1}</div>`;
  if (ago) out += `<div style="font-size:11px;color:${stale ? 'var(--amber)' : 'var(--text-muted)'};margin-top:1px;">${stale ? '<i class="ti ti-alert-triangle" aria-hidden="true" style="font-size:11px;margin-right:3px;"></i>' : ''}обновлено ${ago}</div>`;
  return out;
}

// Состояние бэкап-шары: доступность и время записи пробного файла (64КБ).
// Появилось 31.08 после разбора SMB-инцидента: бэкап полтора часа рапортовал
// проценты, а на хранилище не попадало ни байта - и портал этого не видел.
// Проверка ЗАПИСЬЮ, а не чтением: тогда шара читалась нормально.
// Решение о хранилище вынесено в shareState: тем же решением пользуется и строка
// на карточке, и колонка на странице «Серверы». Двух копий порогов быть не
// должно - они разойдутся при первой же правке.
function shareState(h) {
  const green = 'var(--green, #3fb950)';
  if (h.share_ok == null) {
    return { text: 'нет данных', color: 'var(--text-muted, #6e7681)', cls: 'srv-dim', icon: 'ti-database', title: 'Монитор не присылал результат пробной записи на хранилище' };
  }
  if (Number(h.share_ok) === 0) {
    return { text: 'не проходит', color: 'var(--red, #f85149)', cls: 'srv-err', icon: 'ti-database-off', title: 'Пробная запись 64 КБ на хранилище не прошла' };
  }
  const ms = (h.share_write_ms == null) ? null : Number(h.share_write_ms);
  if (ms == null) return { text: 'ок', color: green, cls: 'srv-ok', icon: 'ti-database', title: '' };
  // Во время собственной копии канал занят, и запись законно медленнее:
  // SRV267 дал 434 мс при здоровом хранилище (граблина 75). Метку «медленно» в
  // этом состоянии не ставим вообще - иначе портал ругается на норму.
  if (h.running) {
    return { text: ms + ' мс', color: green, cls: 'srv-ok', icon: 'ti-database', title: 'Во время своей копии канал занят, поэтому «медленно» здесь не отмечаем' };
  }
  // Порог относительный: базовый уровень у хостов различается в разы (15 мс
  // против 100 мс - у обоих норма), поэтому сравниваем с медианой самого хоста
  // за 7 дней. Пол 150 мс - чтобы рост 15 -> 50 мс не читался как деградация.
  // Абсолютный SHARE_SLOW_MS - страховка, пока медианы нет.
  const base = (h.share_baseline_ms == null) ? null : Number(h.share_baseline_ms);
  const limit = base ? Math.max(base * 3, 150) : SHARE_SLOW_MS;
  const slow = ms >= limit;
  return {
    text: slow ? ms + ' мс, медленно' : ms + ' мс',
    color: slow ? 'var(--amber, #d29922)' : green,
    cls: slow ? 'srv-warn' : 'srv-ok',
    icon: 'ti-database',
    title: base ? 'Норма для этого хоста около ' + base + ' мс (медиана за 7 дней)' : ''
  };
}

function shareLineHtml(h) {
  const s = shareState(h);
  const dim = 'var(--text-dim, #8b949e)';
  return '<div style="margin-top:5px;font-size:12px;display:flex;align-items:center;gap:5px;"'
    + (s.title ? ' title="' + s.title + '"' : '') + '>'
    + '<i class="ti ' + s.icon + '" aria-hidden="true" style="font-size:12px;color:' + s.color + ';"></i>'
    + '<span style="color:' + dim + ';">Запись на ' + shareHostName + ':</span>'
    + '<span style="color:' + s.color + ';">' + s.text + '</span></div>';
}

// Хосты с часовым поясом, отличным от общего UTC+5. У SRV272 это сделано
// сознательно под АСКУЭ-счётчики (грабля 74). Время на портале при этом ВЕРНОЕ:
// монитор отдаёт UTC, браузер переводит в наш пояс. Сдвинуто РАСПИСАНИЕ - 20:00
// по часам хоста это 22:00 по нашим, и в общем списке хост выглядит опоздавшим.
const HOST_TZ_NOTES = {
  SRV272: 'Часовой пояс хоста UTC+3 (сделано под АСКУЭ), у остальных UTC+5. Время показано верно, сдвинуто расписание: 20:00 по часам хоста = 22:00 по нашим.'
};

function hostTzBadge(host) {
  const note = HOST_TZ_NOTES[host];
  if (!note) return '';
  return `<i class="ti ti-clock-2" title="${note}" aria-label="${note}" style="font-size:12px;margin-left:5px;color:var(--text-muted);cursor:help;"></i>`;
}

// Время последнего ЗАВЕРШЁННОГО бэкапа. У идущего прогона это время
// предыдущего: монитор пишет acronis_lasttime только из завершённой операции,
// у текущей финального лога ещё нет. Значение верное, но без пометки читается
// как время текущего бэкапа.
function lastBackupCell(h) {
  const t = fmtTime(h.last_backup_time);
  if (!h.running || !h.last_backup_time) return t;
  const note = 'Текущий бэкап ещё не завершён — показано время предыдущего прогона';
  return `<span title="${note}">${t} <span style="color:var(--text-muted);font-size:11px;">(пред.)</span></span>`;
}

function pillHtml(h) {
  const key = statusKey(h);
  const meta = STATUS_META[key];
  return `<span class="pill ${meta.pill}"><i class="ti ${meta.icon}" aria-hidden="true"></i>${monStatusWord(h, key)}</span>`;
}

// ---------- Навигация ----------

function switchPage(page) {
  currentPage = page;
  document.querySelectorAll('.page').forEach(p => p.style.display = 'none');
  document.getElementById('page-' + page).style.display = '';
  document.querySelectorAll('.nav-item[data-page]').forEach(el => {
    el.classList.toggle('active', el.dataset.page === page);
  });

  const titles = {
    overview: ['Обзор системы', 'Общая сводка по всем серверам'],
    servers: ['Серверы', 'Состояние агентов мониторинга и хранилища'],
    storages: ['Хранилища', 'Ёмкость и нагрузка серверов резервного копирования'],
    infra: ['Инфраструктура', 'Кластеры, хосты и виртуальные машины: что где работает и чем защищено'],
    schedule: ['Расписание', 'Планы Acronis: когда делаются полные копии и что под защитой'],
    hardware: ['Состояние NAS', 'Диски, температура и RAID на Synology'],
    power: ['Состояние ИБП', 'Состояние ИБП: батареи, вход и выход'],
    plans: ['Планы и задания', ''],
    monitoring: ['Мониторинг', 'Живое состояние резервного копирования'],
    history: ['История', 'Последние резервные копии по всем серверам'],
    analytics: ['Аналитика', 'Скорость, объём и успешность'],
    notifications: ['Уведомления', ''],
    reports: ['Отчёты', 'Выгрузка истории резервного копирования в Excel'],
    settings: ['Настройки', ''],
    about: ['О системе', 'Acronis PC0306 Monitor'],
  };
  document.getElementById('pageTitle').textContent = titles[page][0];
  document.getElementById('pageSub').textContent = titles[page][1];

  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('drawerOverlay').classList.remove('open');

  renderCurrentPage();
}

document.querySelectorAll('.nav-item[data-page]').forEach(el => {
  el.addEventListener('click', () => switchPage(el.dataset.page));
});
document.getElementById('drawerToggle').onclick = () => {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('drawerOverlay').classList.add('open');
};
document.getElementById('drawerOverlay').onclick = () => {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('drawerOverlay').classList.remove('open');
};

// ---------- Загрузка данных ----------

async function loadData() {
  try {
    const res = await fetch('api.php?path=backups');
    const json = await res.json();
    if (!json.hosts) throw new Error(json.error || 'no data');
    allHosts = json.hosts;
    if (json.share_host) shareHostName = json.share_host;
    window.__dataUpdated = json.updated;
    await loadSuccess();
    renderCurrentPage();
  } catch (e) {
    console.error(e);
  }
}

function notifSeverityMeta(sev) {
  const map = { 0: ['Не классифицировано', 'var(--text-muted)'], 1: ['Информация', 'var(--text-muted)'], 2: ['Предупреждение', 'var(--amber)'], 3: ['Средняя', 'var(--amber)'], 4: ['Высокая', 'var(--red)'], 5: ['Нурланова', 'var(--red)'] };
  return map[sev] || map[0];
}
async function renderNotifications() {
  const liveIssues = allHosts.filter(h => {
    const k = statusKey(h);
    if (k === 'hung' || k === 'failed' || k === 'nodata') return true;
    return !!hostAnomaly(h);
  });
  const liveEl = document.getElementById('notifLive');
  if (liveIssues.length === 0) {
    liveEl.innerHTML = `<div class="empty-hint"><i class="ti ti-circle-check" aria-hidden="true"></i> Все серверы в норме</div>`;
  } else {
    liveEl.innerHTML = liveIssues.map(h => {
      const key = statusKey(h);
      const meta = STATUS_META[key];
      return `<div class="card ${meta.cls}" style="margin-bottom:8px;" onclick="openHistory('${h.host}')">
        <div class="card-head"><i class="ti ${meta.icon}" aria-hidden="true"></i><span class="card-name">${h.host}</span></div>
        <div class="card-meta">${meta.label(h)}</div>
        ${(key === 'failed' && h.error) ? `<div class="card-why" style="margin-top:8px;font-size:12.5px;line-height:1.45;max-width:1000px;"><b style="color:var(--red);font-weight:600;">Причина:</b> ${errEsc(h.error)}</div>` : ''}
      </div>`;   // ERR-UI-V1
    }).join('');
  }
  const histEl = document.getElementById('notifHistory');
  histEl.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  try {
    const res = await fetch('api.php?path=backups/events&days=30&limit=50');
    const json = await res.json();
    const events = json.events || [];
    if (events.length === 0) {
      histEl.innerHTML = `<div class="empty-hint"><i class="ti ti-circle-check" aria-hidden="true"></i> Событий не было — все бэкапы стабильны за последние 30 дней</div>`;
      return;
    }
    histEl.innerHTML = events.map(e => {
      const sm = notifSeverityMeta(e.severity);
      const status = e.resolved ? 'решено' : 'открыто';
      return `<div class="event-row">
        <i class="ti ti-alert-triangle" style="color:${sm[1]}" aria-hidden="true"></i>
        <span class="event-host">${e.host}</span>
        <span>${e.name}</span>
        <span class="event-time">${fmtTime(e.clock)} · ${status}</span>
      </div>`;
    }).join('');
  } catch (err) {
    histEl.innerHTML = '<div class="empty-hint">Не удалось загрузить историю событий</div>';
  }
}
function renderCurrentPage() {
  if (currentPage === 'overview') renderOverview();
  if (currentPage === 'servers') renderServers();
  if (currentPage === 'storages') renderStorages();
  if (currentPage === 'infra') renderInfra();
  if (currentPage === 'schedule') renderSchedule();
  if (currentPage === 'hardware') renderHardware();
  if (currentPage === 'power') renderPower();
  if (currentPage === 'plans') renderPlans();
  if (currentPage === 'monitoring') renderMonitoring();
  if (currentPage === 'history') renderHistory();
  if (currentPage === 'analytics') renderAnalytics();
  if (currentPage === 'notifications') renderNotifications();
  if (currentPage === 'notifications') renderNotifHw();
  if (currentPage === 'reports') renderReports();
  if (currentPage === 'about') renderAbout();
}

// ---------- Обзор ----------
function themeColors(){
  const cs = getComputedStyle(document.documentElement);
  return {
    tick: cs.getPropertyValue('--text-muted').trim() || '#6b7280',
    grid: (document.documentElement.getAttribute('data-theme') === 'light') ? 'rgba(0,0,0,0.06)' : 'rgba(255,255,255,0.05)'
  };
}
let ovSpeedChart = null, ovDonutChart = null, ovRateChart = null;

function renderOverview() {
  const ok = allHosts.filter(h => h.status === 'SUCCESS').length;
  const fail = allHosts.filter(h => h.status === 'FAILED').length;
  const run = allHosts.filter(h => h.running).length;
  const catFail = allHosts.filter(h => h.catalog_status === 'FAILED').length;
  const total = allHosts.length;
  const pct = total ? Math.round(ok / total * 100) : 0;

  // --- MTI с яркими иконками ---
  renderOvStatus(ok, fail, run, catFail, total);   // строка статуса вместо плиток (OVERVIEW-STATUS v1)

  // --- Итог снимка ушёл в шестую плитку MTI (02.09.2026): панель
  // «Последние копии» на две трети была пустой. ---
  // renderOvKpiWritten(); — итог записи теперь в строке статуса (OVERVIEW-STATUS v1)

  // --- Таблица заданий (6) ---
  // Десять строк вместо шести: панель заканчивалась задолго до низа блока, и
  // страница добирала разницу пустотой. Аманов же строк у соседней панели
  // Robocopy - тогда обе кончаются на одной линии.
  const jobs = allHosts.slice().sort((a, b) => (b.last_backup_time || 0) - (a.last_backup_time || 0)).slice(0, 8);
  const jobsRows = jobs.map(h => {
    let cls, icon, label;
    if (h.running) { cls = 'run'; icon = 'ti-player-play'; label = 'Идёт'; }
    else if (h.status === 'SUCCESS') { cls = 'ok'; icon = 'ti-circle-check'; label = 'Успешно'; }
    else { cls = 'fail'; icon = 'ti-alert-triangle'; label = 'Ошибка'; }
const sp = h.speed_avg || h.speed_avg_derived || 0;
    return `<div class="ovjob-row"><span class="ovjob-host">${h.host}</span><span class="ovjob-state ${cls}"><i class="ti ${icon}" aria-hidden="true"></i> ${label}</span><span class="ovjob-num ovjob-hide-sm">${h.tib_size ? fmtBytes(h.tib_size) : '—'}</span><span class="ovjob-num ovjob-hide-sm">${sp > 0 ? fmtSpeed(sp) : '—'}</span><span class="ovjob-time">${lastBackupCell(h)}</span></div>`;
  }).join('');
  document.getElementById('ovJobs').innerHTML = `<div class="ovjob-row ovjob-head"><span>Сервер</span><span>Состояние</span><span class="ovjob-num ovjob-hide-sm">Объём</span><span class="ovjob-num ovjob-hide-sm">Скорость</span><span>Время</span></div>${jobsRows}`;

  // --- Успешность бэкапов: по истории прогонов за 7 дней, а не по текущему
  // снимку. Раньше здесь была доля зелёных хостов: один упавший сервер ронял
  // цифру на неделю, а десятки успешных прогонов в неё не попадали.
  renderOvSuccess();

  // --- Копирование на хранилища (модуль Robocopy) ---
  renderOvRobo();

  // --- Полоса оповещений (её нет, когда проблем нет) ---
  renderOvAlertBar();
  // --- Хранилища + график скорости ---
  renderOvStorages();
  renderOvSpeedChart();
}

function renderOvDonut(ok, run, fail) {
  const c = document.getElementById('ovDonut');
  if (!c || typeof Chart === 'undefined') return;
  if (ovDonutChart) ovDonutChart.destroy();
  const empty = (ok + run + fail) === 0;
  ovDonutChart = new Chart(c, {
    type: 'doughnut',
    data: { labels: ['Успешно', 'В процессе', 'Ошибки'],
      datasets: [{ data: empty ? [1, 0, 0] : [ok, run, fail], backgroundColor: ['#22c55e', '#3b82f6', '#ef4444'], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '72%', plugins: { legend: { display: false } } }
  });
}

function renderOvRate(byDay) {
  const tc = themeColors();
  const c = document.getElementById('ovRateChart');
  if (!c || typeof Chart === 'undefined') return;
  if (ovRateChart) ovRateChart.destroy();
  // Реальная разбивка по дням из /api/backups/success. День без завершённых
  // прогонов рисуем серым нулём: раньше на таких днях стоял текущий процент,
  // и выходные выглядели рабочими.
  const src = Array.isArray(byDay) ? byDay : [];
  const labels = src.map(d => d.label);
  const data = src.map(d => (d.rate == null ? 0 : d.rate));
  const colors = src.map(d => d.rate == null ? 'rgba(139,148,158,0.35)' : (d.rate >= 95 ? '#22c55e' : d.rate >= 80 ? '#f59e0b' : '#ef4444'));
  ovRateChart = new Chart(c, {
    type: 'bar',
    data: { labels, datasets: [{ data, backgroundColor: colors, borderRadius: 3, barThickness: 14 }] },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { label: (item) => {
        const d = src[item.dataIndex] || {};
        return d.rate == null ? 'нет запусков' : `${d.rate}% · запусков ${d.runs}, ошибок ${d.failed}`;
      } } } },
      scales: { x: { grid: { display: false }, ticks: { color: tc.tick, font: { size: 9 } } }, y: { display: false, max: 100 } } }
  });
}

// Успешность за период считается на бэкенде по истории прогонов
// (/api/backups/success). Здесь только кэш: портал обновляется часто, а
// недельная статистика меняется раз в сутки - гонять два history.get по 16
// хостам на каждый цикл смысла нет.
const SUCCESS_TTL_MS = 5 * 60 * 1000;
async function loadSuccess(force) {
  if (!force && successStats && (Date.now() - successStatsAt) < SUCCESS_TTL_MS) return;
  try {
    const res = await fetch('api.php?path=backups/success&days=7');
    const json = await res.json();
    if (json && typeof json.runs === 'number') {
      successStats = json;
      successStatsAt = Date.now();
    }
  } catch (e) {
    console.error('loadSuccess', e);
  }
}

function renderOvSuccess() {
  const numEl = document.getElementById('ovRateNum');
  const subEl = document.getElementById('ovRateSub');
  const s = successStats;
  if (!s || s.rate == null) {
    if (numEl) numEl.innerHTML = '—';
    if (subEl) subEl.textContent = s ? 'за 7 дней нет завершённых запусков' : 'загрузка…';
    renderOvRate(null);
    return;
  }
  if (numEl) numEl.innerHTML = `${s.rate}%`;
  if (subEl) subEl.textContent = s.mode === 'host_day'   // SUCCESS-HOSTDAY-V1 / SUCCESS-UI-V2: итог дня по каждому серверу
    ? `за ${s.days} дн. · ${s.hosts_n} ${staPl(s.hosts_n, 'сервер', 'сервера', 'серверов')} · ${s.runs} ${staPl(s.runs, 'проверка', 'проверки', 'проверок')} · ошибок: ${s.failed}`   /* SUCCESS-UI-V3: короче, расшифровка в подсказке */
    : `за ${s.days} дн. · запусков ${s.runs} · ошибок ${s.failed}`;
  if (s.mode === 'host_day') {   // SUCCESS-UI-V2: подсказка, как считается процент
    const okN = s.runs - s.failed;
    const tip = 'Как считается процент:\n'
      + '• каждый сервер получает одну оценку за каждые сутки;\n'
      + '• берётся итог последнего запуска за день: успешно — день зелёный, ошибка — красный;\n'
      + '• если запуск упал, но повтор в тот же день прошёл, день зелёный — копия есть;\n'
      + `• ${s.hosts_n} ${staPl(s.hosts_n, 'сервер', 'сервера', 'серверов')} × ${s.days} ${staPl(s.days, 'день', 'дня', 'дней')} = ${s.runs} ${staPl(s.runs, 'проверка', 'проверки', 'проверок')}, успешных ${okN}: ${okN} / ${s.runs} = ${s.rate}%.`;
    [numEl, subEl].forEach(el => { if (el) { el.title = tip; el.style.cursor = 'help'; } });
  }
  renderOvRate(s.by_day || null);
}

async function renderOvStorages() {
  const box = document.getElementById('ovStorages');
  try {
    const res = await fetch('api.php?path=storages');
    const data = await res.json();
    const servers = (data && data.servers) ? data.servers : [];
    if (!servers.length) { box.innerHTML = '<div class="empty-hint">Нет данных</div>'; return; }
    box.innerHTML = servers.map(s => {
      const p = Math.round((s.disk && s.disk.pused) || 0);
      let col = 'var(--green)';
      if (p >= 90) col = 'var(--red)'; else if (p >= 75) col = 'var(--amber)';
      return `<div class="ovst-item"><div class="ovst-row"><span style="color:var(--text-dim);">${s.host} · ${s.mount}</span><span style="color:var(--text);">${p}%</span></div><div class="ovst-bar"><div class="ovst-fill" style="width:${p}%;background:${col};"></div></div></div>`;
    }).join('');
  } catch (e) { box.innerHTML = '<div class="empty-hint">Не удалось загрузить</div>'; }
}

// Подпись под заголовком панели: что именно показано и за какой период.
// Создаётся из JS рядом с канвасом, чтобы не править разметку index.php.
function chartCaption(canvasId, text) {
  const c = document.getElementById(canvasId);
  if (!c) return;
  const wrap = c.parentNode;
  if (!wrap || !wrap.parentNode) return;
  const id = 'cap-' + canvasId;
  let cap = document.getElementById(id);
  if (!cap) {
    cap = document.createElement('div');
    cap.id = id;
    cap.className = 'chart-cap';
    wrap.parentNode.insertBefore(cap, wrap);
  }
  cap.textContent = text || '';
}

// Период графика скорости - 7 дней, и это не произвольный выбор: история
// item'ов acronis_speed_avg / acronis_tib_size в PC0306 хранится неделю.
// Дальше запуски в истории есть, а их скорость и объём уже нет.
const OV_SPEED_DAYS = 7;
let ovSpeedCache = null, ovSpeedCacheAt = 0;

async function renderOvSpeedChart() {
  const tc = themeColors();
  const c = document.getElementById('ovSpeedChart');
  if (!c || typeof Chart === 'undefined') return;

  if (!ovSpeedCache || (Date.now() - ovSpeedCacheAt) > 5 * 60 * 1000) {
    try {
      const res = await fetch('api.php?path=backups/speed&days=' + OV_SPEED_DAYS);
      const j = await res.json();
      if (j && Array.isArray(j.by_day)) { ovSpeedCache = j; ovSpeedCacheAt = Date.now(); }
    } catch (e) {
      console.error('renderOvSpeedChart', e);
    }
  }
  const src = (ovSpeedCache && ovSpeedCache.by_day) ? ovSpeedCache.by_day : [];
  const withData = src.filter(d => d.avg_mbps != null).length;
  chartCaption('ovSpeedChart', withData
    ? `средняя и максимальная по завершённым запускам, МБ/с · ${OV_SPEED_DAYS} дней`
    : 'нет данных о скорости за период');

  if (ovSpeedChart) ovSpeedChart.destroy();
  ovSpeedChart = new Chart(c, {
    type: 'line',
    data: {
      labels: src.map(d => d.label),
      datasets: [
        { label: 'Средняя', data: src.map(d => d.avg_mbps), borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.12)', fill: true, tension: 0.3,
          borderWidth: 2, pointRadius: 2, spanGaps: false },
        { label: 'Максимум', data: src.map(d => d.max_mbps), borderColor: '#54b054',
          borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, fill: false,
          tension: 0.3, spanGaps: false }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { afterBody: (items) => {
        const d = src[items[0].dataIndex] || {};
        if (d.avg_mbps == null) return 'запусков нет';
        return `запусков: ${d.runs} · объём: ${d.gb} ГБ`;
      } } } },
      scales: { x: { grid: { display: false }, ticks: { color: tc.tick, font: { size: 10 } } },
        y: { grid: { color: tc.grid }, ticks: { color: tc.tick, font: { size: 10 } }, beginAtZero: true } } }
  });
}

// ---------- Серверы ----------

function renderServers() {
  const query = (document.getElementById('serversSearch').value || '').trim().toLowerCase();
  const rows = allHosts.filter(h => h.host.toLowerCase().includes(query)).slice();
  const latest = srvLatestVersion();

  // Проблемные вверх: молчащий агент и непроходящая запись - первыми, отставшая
  // версия и сбой каталога - следом. Иначе одну красную строку приходится
  // искать глазами среди шестнадцати.
  const rank = h => {
    const a = agentState(h);
    if (a.level === 'dead' || Number(h.share_ok) === 0) return 0;
    if (a.level === 'quiet' || h.catalog_status === 'FAILED' || srvVerOld(h, latest)) return 1;
    return 2;
  };
  rows.sort((a, b) => rank(a) - rank(b) || a.host.localeCompare(b.host));

  // Сводка сверху убрана по просьбе оператора: три плашки повторяли то, что и
  // так видно в колонках, и отделяли поиск от таблицы. Отметка времени осталась -
  // она отвечает на вопрос «насколько свежее то, что я вижу».
  const monUpd = document.getElementById('serversUpdated');
  if (monUpd) monUpd.textContent = (window._ifHvRows ? 'агент ' + allHosts.length + ' · с хоста ' + ifHvOnly().length + ' · ' : '')   // VMPROT-V2C
    + (window.__dataUpdated ? 'обновлено ' + new Date(window.__dataUpdated * 1000).toLocaleTimeString('ru-RU') : '');

  const body = rows.map(h => {
    const a = agentState(h);
    const s = shareState(h);
    const verOldHere = srvVerOld(h, latest);
    return '<tr class="clickable" onclick="openHistory(\'' + h.host + '\')">'
      + '<td class="srv-host">' + h.host + hostTzBadge(h.host) + '</td>'
      + '<td class="' + srvCopyCell(h).cls + '">' + srvCopyCell(h).text + '</td>'
      + '<td class="' + a.cls + '" title="' + a.title + '">' + a.text + '</td>'
      + '<td' + (verOldHere ? ' class="srv-warn" title="Актуальная версия ' + latest + '"' : ' class="srv-dim"') + '>' + (h.version || '—') + '</td>'
      + '<td class="' + (s.cls || '') + '"' + (s.title ? ' title="' + s.title + '"' : '') + '>' + s.text + '</td>'
      + '<td>' + srvCatalogCell(h) + '</td>'
      + '<td>' + srvLastCell(h) + '</td>'
      + '</tr>';
  }).join('');

  document.getElementById('serversTable').innerHTML =
    '<table class="mon-tbl srv-tbl"><thead><tr>'
    + '<th>Сервер</th><th>Копия</th><th>Агент</th><th>Версия</th>'
    + '<th>Запись на ' + shareHostName + '</th><th>Каталог</th><th>Последняя копия</th>'
    + '</tr></thead><tbody>' + body + '</tbody></table>' + srvHvSection(query);   // VMPROT-V2
}
document.getElementById('serversSearch').oninput = renderServers;

// ---------- Хранилища ----------

let storagesLoaded = false;
// ---------- Хранилища (Azure Storage: сводка, donut, тренд, таблица) ----------
let stDonutChart = null, stTrendChart = null, stLoaded = false;

async function renderStorages() {
  const box = document.getElementById('storagesCards');
  if (!stLoaded) box.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  try {
    const res = await fetch('api.php?path=storages');
    const data = await res.json();
    const servers = (data && data.servers) ? data.servers : [];
    if (!servers.length) { box.innerHTML = '<div class="empty-hint">Нет данных о хранилищах</div>'; return; }
    stLoaded = true;

    // --- суммарные метрики ---
    let totalTb = 0, usedTb = 0, freeTb = 0, allOnline = true;
    servers.forEach(s => {
      const d = s.disk || {};
      totalTb += d.total_tb || 0;
      usedTb += d.used_tb || 0;
      freeTb += d.free_tb || 0;
      if (!s.online) allOnline = false;
    });
    totalTb = Math.round(totalTb * 10) / 10;
    usedTb = Math.round(usedTb * 10) / 10;
    freeTb = Math.round(freeTb * 10) / 10;
    const pct = totalTb > 0 ? Math.round(usedTb / totalTb * 100) : 0;
    const anyFull = servers.some(s => (s.disk && s.disk.pused >= 90));
    const anyWarn = servers.some(s => (s.disk && s.disk.pused >= 75));
    let healthColor = 'var(--green)', healthText = 'В норме', healthIcon = 'ti-circle-check';
    if (anyFull) { healthColor = 'var(--red)'; healthText = 'Заполнено'; healthIcon = 'ti-alert-circle'; }
    else if (anyWarn) { healthColor = 'var(--amber)'; healthText = 'Заполняется'; healthIcon = 'ti-alert-triangle'; }

    renderStStatus(servers, totalTb, usedTb, freeTb, pct);   // строка статуса вместо плиток (STORAGES-V2)

    // --- donut ---
    document.getElementById('stDonutPct').textContent = pct + '%';
    document.getElementById('stDonutLegend').innerHTML = `
      <div class="ovdl-row"><span><span class="dot" style="background:var(--blue);"></span>Занято</span><span>${usedTb} ТБ</span></div>
      <div class="ovdl-row"><span><span class="dot" style="background:#2a3550;"></span>Свободно</span><span>${freeTb} ТБ</span></div>
    `;
    renderStDonut(usedTb, freeTb);

    // --- тренд (приближение вокруг текущего занятого; реальная история — из PC0306 позже) ---
    renderStTrend(usedTb, totalTb);
    renderStArchives();   // архивы Acronis на SRV273 (STORAGES-V2)
    renderStReplication(); // репликация SRV273 -> SRV274 (REPL-V1)

    // --- таблица серверов ---
    box.innerHTML = `
      <div class="st-table">
        <div class="st-row st-head"><span>Сервер</span><span>ОС</span><span class="st-c-n">Ёмкость</span><span class="st-c-n">Занято</span><span>Заполнение</span><span class="st-c-n">Сеть ↓</span><span>Статус</span></div>
        ${servers.map(storageRowHtml).join('')}
      </div>`;
  } catch (e) {
    box.innerHTML = '<div class="empty-hint">Не удалось загрузить данные хранилищ</div>';
  }
}

function storageRowHtml(s) {
  const d = s.disk || {}, n = s.net || {};
  const pused = Math.round(d.pused || 0);
  let col = 'var(--green)';
  if (pused >= 90) col = 'var(--red)'; else if (pused >= 75) col = 'var(--amber)';
  const stCol = s.online ? 'var(--green)' : 'var(--text-muted)';
  const stIcon = s.online ? 'ti-circle-check' : 'ti-circle-x';
  const stTxt = s.online ? 'ОК' : 'offline';
  const net = (n.in_mbps != null) ? `${n.in_mbps} Мбит/с` : '—';
  return `<div class="st-row">
    <span class="st-c-host">${s.host}${'' /* STORAGES-NOBADGE v1: метка «архивы Acronis» убрана */}<div class="st-c-mount">${s.mount}</div></span>
    <span class="st-c-dim">${s.os}</span>
    <span class="st-c-n">${d.total_tb ?? 0} ТБ</span>
    <span class="st-c-n">${d.used_tb ?? 0} ТБ</span>
    <span><div class="st-fill-wrap"><div class="st-fill-bar"><div class="st-fill" style="width:${Math.min(100,pused)}%;background:${col};"></div></div><span class="st-fill-pct">${pused}%</span></div></span>
    <span class="st-c-n st-c-dim">${net}</span>
    <span style="color:${stCol};font-size:11.5px;"><i class="ti ${stIcon}" style="font-size:12px;"></i> ${stTxt}</span>
  </div>`;
}

function renderStDonut(used, free) {
  const c = document.getElementById('stDonut');
  if (!c || typeof Chart === 'undefined') return;
  if (stDonutChart) stDonutChart.destroy();
  stDonutChart = new Chart(c, {
    type: 'doughnut',
    data: { labels: ['Занято', 'Свободно'], datasets: [{ data: [used, free], backgroundColor: ['#3b82f6', '#2a3550'], borderWidth: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '70%', plugins: { legend: { display: false } } }
  });
}

const ST_TREND_DAYS = 30;
let stTrendCache = null, stTrendCacheAt = 0;

async function renderStTrend(used, total) {
  const c = document.getElementById('stTrend');
  if (!c || typeof Chart === 'undefined') return;
  const tc = themeColors();

  // Кэш 10 минут: месячный тренд чаще не меняется, а запрос читает историю
  // PC0306 по пяти серверам.
  if (!stTrendCache || (Date.now() - stTrendCacheAt) > 10 * 60 * 1000) {
    try {
      const res = await fetch('api.php?path=storages/history&days=' + ST_TREND_DAYS);
      const j = await res.json();
      if (j && Array.isArray(j.total_by_day)) { stTrendCache = j; stTrendCacheAt = Date.now(); }
    } catch (e) {
      console.error('renderStTrend', e);
    }
  }

  const src = (stTrendCache && stTrendCache.total_by_day) ? stTrendCache.total_by_day : [];
  const cap = (stTrendCache && stTrendCache.capacity_tb) ? stTrendCache.capacity_tb : total;
  const withData = src.filter(d => d.used_tb != null).length;
  chartCaption('stTrend', withData
    ? `занято по дням (дневной пик), ТБ · ${ST_TREND_DAYS} дней · ёмкость ${cap} ТБ`
    : 'история заполнения недоступна');

  if (stTrendChart) stTrendChart.destroy();
  stTrendChart = new Chart(c, {
    type: 'line',
    data: {
      labels: src.map(d => d.label),
      datasets: [
        { label: 'Занято', data: src.map(d => d.used_tb), borderColor: '#3b82f6',
          backgroundColor: 'rgba(59,130,246,0.12)', fill: true, tension: 0.3,
          borderWidth: 2, pointRadius: 0, spanGaps: false },
        { label: 'Ёмкость', data: src.map(() => cap), borderColor: '#54b054',
          borderDash: [5, 4], borderWidth: 1.5, pointRadius: 0, fill: false }
      ]
    },
    options: { responsive: true, maintainAspectRatio: false,
      plugins: { legend: { display: false }, tooltip: { callbacks: { afterBody: (items) => {
        const d = src[items[0].dataIndex] || {};
        if (d.used_tb == null) return 'нет данных за этот день';
        return `хранилищ с данными: ${d.servers_with_data}`;
      } } } },
      scales: { x: { grid: { display: false }, ticks: { color: tc.tick, font: { size: 10 }, maxTicksLimit: 8 } },
        y: { grid: { color: tc.grid }, ticks: { color: tc.tick, font: { size: 10 } }, beginAtZero: true } } }
  });
}


// ---------- Мониторинг (карточки) ----------

let monStatusFilter = 'all';
function monSetStatus(k) { monStatusFilter = k; renderMonitoring(); }
function monStatusFiltersHtml() {
  const order = ['hung', 'running', 'failed', 'nodata', 'success'];
  const opts = [['all', 'Все']].concat(order.map(k => [k, STATUS_TEXT[k]]));
  const btns = opts.map(([v, l]) => `<button class="hist-tab-btn ${monStatusFilter === v ? 'active' : ''}" onclick="monSetStatus('${v}')">${l}</button>`).join('');
  return `<i class="ti ti-filter hist-filter-ic" aria-hidden="true"></i>${btns}`;
}
function fmtEta(sec) {
  if (!sec || sec <= 0) return null;
  const m = Math.round(sec / 60);
  if (m < 1) return 'меньше минуты';
  if (m < 60) return `~${m} мин`;
  const h = Math.floor(m / 60), mm = m % 60;
  return `~${h} ч ${mm} мин`;
}
// Порог, после которого "Начинается" перестаёт быть правдой: если за столько
// монитор не увидел ни одного прироста TIB, честнее сказать это прямо.
const MON_STARTING_GRACE_SEC = 600;

function monRunningLabel(h) {
  const since = Number(h.running_since) || 0;
  const elSec = since ? Math.max(0, Math.floor(Date.now() / 1000) - since) : 0;
  const el = elSec ? fmtElapsed(elSec) : null;
  // tib_written - это измеренный монитором РОСТ файла. Пока замеров нет,
  // процент честно равен нулю, и рисовать "0%" с пустой полосой нельзя:
  // выглядит как остановка, хотя бэкап просто только начался.
  const measured = h.tib_size > 0 && h.tib_written > 0;

  let s;
  if (measured) {
    s = el ? `Идёт ${el}` : 'Идёт сейчас';
    const pct = Math.min(100, Math.round((h.tib_written / h.tib_size) * 100)) || 0;
    s += ` · ${pct}%`;
    const spd = h.speed_avg || h.speed_current;
    const remaining = h.tib_size - h.tib_written;
    const eta = spd > 0 && remaining > 0 ? fmtEta(remaining / spd) : null;
    if (eta) s += ` · осталось ${eta}`;
  } else if (elSec > MON_STARTING_GRACE_SEC) {
    s = `Идёт ${el} · данных о записи пока нет`;
  } else {
    s = 'Начинается';
  }

  const an = hostAnomaly(h);
  if (an && an.type === 'stuck') s += ` <span style="color:var(--amber)">· ${an.label}</span>`;
  return s;
}

// Полоса прогресса рисуется только когда есть что показывать: пустая рамка
// хуже её отсутствия (пункт 6 плана §15).
function monRunningBar(h) {
  if (!h.running || !(h.tib_size > 0) || !(h.tib_written > 0)) return '';
  const pct = Math.min(100, Math.round((h.tib_written / h.tib_size) * 100)) || 0;
  if (pct <= 0) return '';
  return `<div class="bar"><div class="bar-fill" style="width:${pct}%"></div></div>`;
}
function renderMonitoring() {
  const ok = allHosts.filter(h => h.status === 'SUCCESS').length;
  const fail = allHosts.filter(h => h.status === 'FAILED').length;
  const run = allHosts.filter(h => h.running).length;
  document.getElementById('monKpis').innerHTML = `<div class="ovst ovst-${(fail) > 0 ? 'fail' : 'ok'}"><span class="ovst-title"><i class="ti ${(fail) > 0 ? 'ti-alert-circle' : 'ti-circle-check'}" aria-hidden="true"></i>${(fail) > 0 ? 'С ошибкой: ' + (fail) : 'Ошибок нет'}</span><span class="ovst-sep"></span><span class="ovst-m"><b>${ok}</b><span class="ovst-mu">успешно</span></span><span class="ovst-m"><b${(fail) > 0 ? ' style="color:var(--red)"' : ''}>${fail}</b><span class="ovst-mu">с ошибкой</span></span><span class="ovst-m"><b${(run) > 0 ? ' style="color:var(--blue)"' : ''}>${run}</b><span class="ovst-mu">идёт сейчас</span></span></div>`;   // MON-AN-STATUS v1
  const monFiltersEl = document.getElementById('monStatusFilters');
  if (monFiltersEl) monFiltersEl.innerHTML = monStatusFiltersHtml();
  const monUpdEl = document.getElementById('monUpdated');
  if (monUpdEl) monUpdEl.textContent = window.__dataUpdated ? 'обновлено ' + new Date(window.__dataUpdated * 1000).toLocaleTimeString('ru-RU') : '';

  const query = (document.getElementById('monSearch').value || '').trim().toLowerCase();
  const filtered = allHosts.filter(h => h.host.toLowerCase().includes(query) && (monStatusFilter === 'all' || statusKey(h) === monStatusFilter));
  const sorted = filtered.slice().sort((a, b) => STATUS_META[statusKey(a)].rank - STATUS_META[statusKey(b)].rank);

  // Таблица вместо сетки карточек (03.09.2026). Шестнадцать карточек по четыре
  // поля занимали три экрана, и сравнить серверы между собой было нельзя -
  // значения стояли в разных местах. В таблице колонки общие, глаз идёт вниз.
  // Сортировка по rank уже была: зависшие и идущие оказываются сверху сами.
  document.getElementById('monGrid').innerHTML =
    '<table class="mon-tbl"><thead><tr>'
    + '<th>Сервер</th><th>Состояние</th><th>Время</th>'
    + '<th class="num">Длительность</th><th class="num">Скорость</th><th class="num">Объём</th>'
    + '</tr></thead><tbody>'
    + sorted.map(h => monRowHtml(h, statusKey(h))).join('')
    + '</tbody></table>';
}
document.getElementById('monSearch').oninput = renderMonitoring;

// ---------- История ----------

let historyStatusFilter = 'all';

function historySetStatus(k) { historyStatusFilter = k; historyPage = 1; renderHistory(); }

function historyStatusFiltersHtml() {
  const opts = [['all','Все'], ['success','Успешно'], ['failed','Ошибка'], ['hung','Зависла'], ['running','Идёт']];
  const btns = opts.map(([v, l]) => `<button class="hist-tab-btn ${historyStatusFilter === v ? 'active' : ''}" onclick="historySetStatus('${v}')">${l}</button>`).join('');
  return `<i class="ti ti-filter hist-filter-ic" aria-hidden="true"></i>${btns}`;
}

let historyPeriod = 'all';

function historySetPeriod(p) { historyPeriod = p; historyPage = 1; renderHistory(); }

function historyPeriodFiltersHtml() {
  const opts = [['today','Сегодня'], ['week','Неделя'], ['month','Месяц'], ['all','Все']];
  const btns = opts.map(([v, l]) => `<button class="hist-tab-btn ${historyPeriod === v ? 'active' : ''}" onclick="historySetPeriod('${v}')">${l}</button>`).join('');
  return `<i class="ti ti-calendar-time hist-filter-ic" aria-hidden="true"></i>${btns}`;
}

function historyWithinPeriod(h) {
  if (historyPeriod === 'all') return true;
  if (!h.last_backup_time) return false;
  if (historyPeriod === 'today') {
    const now = new Date();
    const t = new Date(h.last_backup_time * 1000);
    return t.getFullYear() === now.getFullYear() && t.getMonth() === now.getMonth() && t.getDate() === now.getDate();
  }
  const diffSec = Math.floor(Date.now() / 1000) - h.last_backup_time;
  if (historyPeriod === 'week') return diffSec <= 7 * 86400;
  if (historyPeriod === 'month') return diffSec <= 30 * 86400;
  return true;
}

// Настройки, которые должны переживать перезагрузку страницы. Портал уже
// хранит так тему (ключ monitor-theme), механика привычная.
// try/catch обязателен: в приватном окне или при запрете хранения данных
// обращение к localStorage бросает исключение и без обёртки уронило бы весь
// скрипт портала.
const PREF_HIST_SIZE = 'monitor-hist-size';
const PREF_PLHIST_SIZE = 'monitor-plans-hist-size';

function prefGetInt(key, def) {
  try {
    const v = localStorage.getItem(key);
    if (v === null) return def;
    const n = parseInt(v, 10);
    return isNaN(n) ? def : n;
  } catch (e) {
    return def;
  }
}

function prefSetInt(key, val) {
  try { localStorage.setItem(key, String(val)); } catch (e) { }
}

let historyPage = 1;
let historyPageSize = prefGetInt(PREF_HIST_SIZE, 10);

function historySetSize(v) { historyPageSize = parseInt(v, 10); prefSetInt(PREF_HIST_SIZE, historyPageSize); historyPage = 1; renderHistory(); }
function historyGoPage(n) { historyPage = n; renderHistory(); }

function historyPagerHtml(total) {
  // Селектор размера собираем ДО проверки на «Все»: раньше ранний return
  // выбрасывал его вместе с номерами страниц, и переключиться назад можно
  // было только перезагрузкой страницы.
  const sizesHist = [10, 20, 50, 0];
  const sizeSelHist = `<div class="hist-pager-size"><span class="hist-pager-info">Показывать по:</span>` +
    `<select onchange="historySetSize(this.value)">` +
    sizesHist.map(s => `<option value="${s}" ${s === historyPageSize ? 'selected' : ''}>${s === 0 ? 'Все' : s}</option>`).join('') +
    `</select></div>`;
  if (historyPageSize === 0) {
    return `<div class="hist-pager">${sizeSelHist}<div class="hist-pager-mid">Показано всё: ${total}</div></div>`;
  }
  const pages = Math.max(1, Math.ceil(total / historyPageSize));
  if (historyPage > pages) historyPage = pages;
  const from = total === 0 ? 0 : (historyPage - 1) * historyPageSize + 1;
  const to = Math.min(historyPage * historyPageSize, total);
  let nums = [];
  const add = (n) => nums.push(n);
  if (pages <= 7) { for (let i = 1; i <= pages; i++) add(i); }
  else {
    add(1);
    if (historyPage > 3) nums.push('...');
    for (let i = Math.max(2, historyPage - 1); i <= Math.min(pages - 1, historyPage + 1); i++) add(i);
    if (historyPage < pages - 2) nums.push('...');
    add(pages);
  }
  const numBtns = nums.map(n => n === '...'
    ? '<span class="hist-page-dots">…</span>'
    : `<button class="hist-page-btn ${n === historyPage ? 'active' : ''}" onclick="historyGoPage(${n})">${n}</button>`
  ).join('');
  return `<div class="hist-pager">
    ${sizeSelHist}
    <div class="hist-pager-mid">Показано ${from}–${to} из ${total}</div>
    <div class="hist-pager-nav">
      <button class="hist-page-btn" ${historyPage <= 1 ? 'disabled' : ''} onclick="historyGoPage(${historyPage - 1})"><i class="ti ti-chevron-left" aria-hidden="true"></i></button>
      ${numBtns}
      <button class="hist-page-btn" ${historyPage >= pages ? 'disabled' : ''} onclick="historyGoPage(${historyPage + 1})"><i class="ti ti-chevron-right" aria-hidden="true"></i></button>
    </div>
  </div>`;
}

let expandedHistoryRows = new Set();

function toggleHistoryRow(host, ev) {
  ev.stopPropagation();
  if (expandedHistoryRows.has(host)) expandedHistoryRows.delete(host);
  else expandedHistoryRows.add(host);
  renderHistory();
}

function hostAnomaly(h) {
  const nowSec = Math.floor(Date.now() / 1000);
  if ((h.running || h.hang) && h.duration_seconds > 21600) {
    return { type: 'stuck', label: 'Слишком долго' };
  }
  if (h.last_backup_time) {
    const overdueSeconds = nowSec - h.last_backup_time;
    if (overdueSeconds > 93600) {
      const days = Math.floor(overdueSeconds / 86400);
      const label = days >= 1 ? `Просрочен, ${days}д` : `Просрочен, ${Math.floor(overdueSeconds / 3600)}ч`;
      return { type: 'overdue', label };
    }
  }
  return null;
}

function historyDetailHtml(h) {
  const catalogColor = h.catalog_status === 'FAILED' ? '#f87171' : (h.catalog_status === 'SUCCESS' ? '#4ade80' : 'var(--text-muted)');
  const measured = h.duration_seconds > 0;
  const maxSpeed = measured && h.speed_max ? Math.round(h.speed_max / 1024 / 1024) + ' МБ/с' : 'нет данных';
  return `
    <tr class="hist-detail-row">
      <td colspan="8" style="padding:0;border-bottom:1px solid var(--border);">
        <div style="background:rgba(255,255,255,.02);padding:14px 20px;display:grid;grid-template-columns:repeat(3,1fr);gap:12px 24px;">
          <div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Файл журнала</div><div style="font-size:13px;">${h.logfile || '-'}</div></div>
          <div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Версия монитора</div><div style="font-size:13px;">${h.version || '-'}</div></div>
          <div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Обновлено</div><div style="font-size:13px;">${fmtTime(h.last_update)}</div></div>
          <div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Каталог</div><div style="font-size:13px;color:${catalogColor};">${h.catalog_status || '-'}${h.catalog_error ? ' · ' + h.catalog_error : ''}</div></div>
          <div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Длительность</div><div style="font-size:13px;">${measured ? h.duration_human : 'нет данных'}</div></div>
          <div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Максимальная скорость</div><div style="font-size:13px;">${maxSpeed}</div></div>
          ${(h.status === 'FAILED' && h.error) ? `<div style="grid-column:1/-1;border-top:1px solid var(--border);padding-top:10px;"><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Причина ошибки</div><div style="font-size:13px;line-height:1.45;color:var(--red);">${errEsc(h.error)}</div></div>` : ''}
          ${h.running ? `<div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Записано</div><div style="font-size:13px;">${fmtBytes(h.tib_written || h.tib_size)}</div></div><div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Обновлено</div><div style="font-size:13px;">${fmtAgo(h.tib_mtime)}</div></div>` + (h.progress_percent != null ? `<div><div style="font-size:11px;color:var(--text-muted);margin-bottom:3px;">Оценка готовности</div><div style="font-size:13px;">≈${h.progress_percent}% <span style="color:var(--text-muted);font-size:11px;">(по среднему в этот день недели)</span></div></div>` : '') : ''}
        </div>
      </td>
    </tr>`;
}

function historyRowHtml(h) {
  const expanded = expandedHistoryRows.has(h.host);
  const chevron = `<i class="ti ${expanded ? 'ti-chevron-down' : 'ti-chevron-right'}" aria-hidden="true"></i>`;
  const anomaly = hostAnomaly(h);
  const rowBg = anomaly ? (anomaly.type === 'stuck' ? 'background:rgba(248,113,113,.06);' : 'background:rgba(239,159,39,.06);') : '';
  const anomalyBadge = anomaly ? (anomaly.type === 'stuck'
    ? `<span style="background:#4a1b0c;color:#f0997b;border-radius:6px;padding:2px 8px;font-size:12px;margin-left:6px;"><i class="ti ti-clock-exclamation" aria-hidden="true" style="font-size:12px;margin-right:3px;"></i>${anomaly.label}</span>`
    : `<span style="background:#412402;color:#ef9f27;border-radius:6px;padding:2px 8px;font-size:12px;margin-left:6px;"><i class="ti ti-calendar-exclamation" aria-hidden="true" style="font-size:12px;margin-right:3px;"></i>${anomaly.label}</span>`) : '';
  const mainRow = `
          <tr class="clickable" style="${rowBg}" onclick="openHistory('${h.host}')">
            <td onclick="toggleHistoryRow('${h.host}', event)" style="cursor:pointer;color:var(--text-muted);">${chevron}</td>
            <td>${h.host}${hostTzBadge(h.host)}</td>
            <td>${pillHtml(h)}${anomalyBadge}</td>
            <td>${lastBackupCell(h)}</td>
            <td>${fmtBytes(h.tib_size)}</td>
            <td>${historySpeedCell(h)}</td>
            <td>${historyDurationCell(h)}</td>
            <td style="color:var(--text-muted);">${h.version || '-'}</td>
          </tr>`;
  return mainRow + (expanded ? historyDetailHtml(h) : '');
}

function renderHistory() {
  const query = (document.getElementById('historySearch').value || '').trim().toLowerCase();
  const filtered = allHosts.filter(h => {
    if (query && !h.host.toLowerCase().includes(query)) return false;
    if (!historyWithinPeriod(h)) return false;
    if (historyStatusFilter !== 'all' && statusKey(h) !== historyStatusFilter) return false;
    if (document.getElementById('historyAnomalyToggle').checked && !hostAnomaly(h)) return false;
    return true;
  });
  const rows = filtered.slice().sort((a, b) => (b.last_backup_time || 0) - (a.last_backup_time || 0));

  document.getElementById('historyPeriodFilters').innerHTML = historyPeriodFiltersHtml();
  document.getElementById('historyStatusFilters').innerHTML = historyStatusFiltersHtml();
  document.getElementById('historyCount').textContent = `всего: ${rows.length}`;

  const pageRows = historyPageSize === 0 ? rows : rows.slice((historyPage - 1) * historyPageSize, historyPage * historyPageSize);

  document.getElementById('historyTable').innerHTML = `
    <table class="data-table">
      <thead><tr><th style="width:28px;"></th><th>Сервер</th><th>Статус</th><th>Последний бэкап</th><th>Объём</th><th>Скорость</th><th>Длительность</th><th>Версия</th></tr></thead>
      <tbody>
        ${pageRows.length ? pageRows.map(historyRowHtml).join('') : '<tr><td colspan="8" class="empty-hint" style="text-align:center;">Ничего не найдено</td></tr>'}
      </tbody>
    </table>
  `;
  document.getElementById('historyPager').innerHTML = historyPagerHtml(rows.length);
}
document.getElementById('historySearch').oninput = renderHistory;

// ---------- Аналитика ----------

function anLerpColor(a, b, t) {
  const ah = parseInt(a.slice(1), 16), bh = parseInt(b.slice(1), 16);
  const ar = (ah >> 16) & 0xff, ag = (ah >> 8) & 0xff, ab = ah & 0xff;
  const br = (bh >> 16) & 0xff, bg = (bh >> 8) & 0xff, bb = bh & 0xff;
  const rr = Math.round(ar + (br - ar) * t), rg = Math.round(ag + (bg - ag) * t), rb = Math.round(ab + (bb - ab) * t);
  return `rgb(${rr},${rg},${rb})`;
}
const anCenterTextPlugin = {
  id: 'anCenterText',
  afterDraw(chart) {
    const ds = chart.config.data.datasets[0];
    if (!ds) return;
    const total = ds.data.reduce((a, b) => a + b, 0);
    const { ctx, chartArea } = chart;
    if (!chartArea) return;
    const cx = (chartArea.left + chartArea.right) / 2;
    const cy = (chartArea.top + chartArea.bottom) / 2;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 22px sans-serif';
    ctx.fillStyle = '#c9d1d9';
    ctx.fillText(String(total), cx, cy - 8);
    ctx.font = '11px sans-serif';
    ctx.fillStyle = '#6b7280';
    ctx.fillText('всего', cx, cy + 12);
    ctx.restore();
  }
};
function analyticsProblemsHtml() {
  const problems = allHosts.map(h => ({ h, a: hostAnomaly(h) })).filter(x => x.a);
  if (!problems.length) {
    return `<div style="text-align:center;color:var(--text-muted);font-size:12.5px;padding:22px 0;"><i class="ti ti-circle-check" aria-hidden="true" style="font-size:22px;color:#4ade80;display:block;margin-bottom:6px;"></i>Аномалий не обнаружено</div>`;
  }
  return problems.map(({ h, a }) => {
    const color = a.type === 'stuck' ? '#f87171' : '#ef9f27';
    const icon = a.type === 'stuck' ? 'ti-clock-exclamation' : 'ti-calendar-exclamation';
    const sub = a.type === 'stuck' ? `Идёт уже ${h.duration_human || '-'}` : `Последний бэкап: ${fmtTime(h.last_backup_time)}`;
    return `<div class="ov-alert" style="border-left-color:${color};cursor:pointer;" onclick="openHistory('${h.host}')"><i class="ti ${icon}" aria-hidden="true" style="color:${color};font-size:14px;"></i><div><div class="ov-alert-t">${h.host} — ${a.label}</div><div class="ov-alert-s">${sub}</div></div></div>`;
  }).join('');
}
function analyticsTopVolumeHtml() {
  const top = allHosts.filter(h => h.tib_size > 0).slice().sort((a, b) => b.tib_size - a.tib_size).slice(0, 5);
  if (!top.length) {
    return `<div style="text-align:center;color:var(--text-muted);font-size:12.5px;padding:22px 0;">Нет данных</div>`;
  }
  const maxSqrt = Math.sqrt(top[0].tib_size);
  return top.map((h, i) => {
    const pct = Math.max(10, Math.round(Math.sqrt(h.tib_size) / maxSqrt * 100));
    const border = i < top.length - 1 ? 'border-bottom:1px solid var(--border);' : '';
    return `<div style="display:flex;align-items:center;gap:10px;padding:8px 0;${border}">
      <div style="width:20px;height:20px;border-radius:50%;background:var(--sidebar);border:1px solid var(--border-strong);display:flex;align-items:center;justify-content:center;font-size:11px;color:var(--text-muted);flex:none;">${i + 1}</div>
      <div style="flex:1;min-width:0;">
        <div style="display:flex;justify-content:space-between;font-size:12.5px;margin-bottom:5px;"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${h.host}</span><span style="color:var(--text-muted);margin-left:8px;">${fmtBytes(h.tib_size)}</span></div>
        <div style="height:6px;background:var(--sidebar);border-radius:3px;overflow:hidden;"><div style="height:100%;width:${pct}%;background:#3b82f6;border-radius:3px;"></div></div>
      </div>
    </div>`;
  }).join('');
}
const anBarValueLabels = {
  id: 'anBarValueLabels',
  afterDatasetsDraw(chart) {
    const meta = chart.getDatasetMeta(0);
    const data = chart.data.datasets[0].data;
    const { ctx } = chart;
    ctx.save();
    ctx.fillStyle = '#9aa0ab';
    ctx.font = '600 11px sans-serif';
    ctx.textAlign = 'center';
    meta.data.forEach((bar, i) => {
      ctx.fillText(data[i] + ' МБ/с', bar.x, bar.y - 8);
    });
    ctx.restore();
  }
};
function renderAnalytics() {
  const ok = allHosts.filter(h => h.status === 'SUCCESS').length;
  const fail = allHosts.filter(h => h.status === 'FAILED').length;
  const totalVolume = allHosts.reduce((sum, h) => sum + (h.tib_size || 0), 0);
  const withSpeed = allHosts.filter(h => h.speed_avg > 0);
  const avgSpeed = withSpeed.length ? Math.round(withSpeed.reduce((s, h) => s + h.speed_avg, 0) / withSpeed.length / 1024 / 1024) : 0;
  const successRate = (successStats && successStats.rate != null) ? successStats.rate : null;
  const anomalyCount = allHosts.filter(h => hostAnomaly(h)).length;

  document.getElementById('anKpis').innerHTML = `<div class="ovst ovst-${(anomalyCount) > 0 ? 'warn' : 'ok'}"><span class="ovst-title"><i class="ti ${(anomalyCount) > 0 ? 'ti-alert-triangle' : 'ti-circle-check'}" aria-hidden="true"></i>${(anomalyCount) > 0 ? 'Аномалий: ' + (anomalyCount) : 'Аномалий нет'}</span><span class="ovst-sep"></span><span class="ovst-m"><b>${successRate == null ? '—' : successRate + '%'}</b><span class="ovst-mu">успешность за 7 дней</span></span><span class="ovst-m"><b>${avgSpeed} МБ/с</b><span class="ovst-mu">средняя скорость</span></span><span class="ovst-m"><b>${fmtBytes(totalVolume)}</b><span class="ovst-mu">общий объём</span></span><span class="ovst-m"><b>${allHosts.length}</b><span class="ovst-mu">серверов</span></span></div>`;   // MON-AN-STATUS v1

  const bySpeed = allHosts.filter(h => h.speed_avg > 0).sort((a, b) => b.speed_avg - a.speed_avg);
  if (speedByHostChart) speedByHostChart.destroy();
  speedByHostChart = new Chart(document.getElementById('speedByHostChart'), {
    type: 'bar',
    data: {
      labels: bySpeed.map(h => h.host),
      datasets: [{ data: bySpeed.map(h => Math.round(h.speed_avg / 1024 / 1024)), backgroundColor: bySpeed.map((h, i) => anLerpColor('#60a5fa', '#1e3a5f', bySpeed.length > 1 ? i / (bySpeed.length - 1) : 0)), borderRadius: 4, barPercentage: 0.55, categoryPercentage: 0.75 }]
    },
    options: { responsive: true, maintainAspectRatio: false, layout: { padding: { top: 22 } }, plugins: { legend: { display: false } },
      scales: { y: { display: false, beginAtZero: true }, x: { grid: { display: false }, border: { display: false }, ticks: { color: '#9aa0ab', autoSkip: false, maxRotation: 45 } } } },
    plugins: [anBarValueLabels]
  });

  const counts = {};
  allHosts.forEach(h => { const k = statusKey(h); counts[k] = (counts[k] || 0) + 1; });
  const donutColors = { success: '#22c55e', failed: '#ef4444', running: '#3b82f6', hung: '#f59e0b', nodata: '#6b7280' };
  const keys = Object.keys(counts).filter(k => counts[k] > 0);
  if (statusDonutChart) statusDonutChart.destroy();
  statusDonutChart = new Chart(document.getElementById('statusDonutChart'), {
    type: 'doughnut',
    data: { labels: keys.map(k => STATUS_TEXT[k]), datasets: [{ data: keys.map(k => counts[k]), backgroundColor: keys.map(k => donutColors[k]), borderWidth: 3, borderColor: '#131b2e', hoverOffset: 0 }] },
    options: { responsive: true, maintainAspectRatio: false, cutout: '80%', plugins: { legend: { position: 'bottom', labels: { color: '#9aa0ab' } } } },
    plugins: [anCenterTextPlugin]
  });

  document.getElementById('anProblems').innerHTML = analyticsProblemsHtml();
  document.getElementById('anTopVolume').innerHTML = analyticsTopVolumeHtml();
  try { renderAnalyticsV2(); } catch (e) { console.error('renderAnalyticsV2', e); }   // ANALYTICS-V2
}

// ---------- О системе ----------

// ---------- Отчёты (выгрузка в Excel) ----------
let rpDays = 30;
const RP_PERIODS = [7, 30, 90];

function rpSetDays(d) { rpDays = d; renderReports(); }

function rpSheets() {
  const on = id => { const el = document.getElementById(id); return !el || el.checked; };
  const s = [];
  if (on('rpSummary')) s.push('summary');
  if (on('rpRuns')) s.push('runs');
  if (on('rpErrors')) s.push('errors');
  return s;
}

function rpRenderHint() {
  const hint = document.getElementById('rpHint');
  const btn = document.getElementById('rpBtn');
  if (!hint || !btn) return;
  const s = rpSheets();
  if (!s.length) {
    hint.textContent = 'Отметьте хотя бы один лист';
    btn.disabled = true;
    btn.style.opacity = '0.5';
    return;
  }
  btn.disabled = false;
  btn.style.opacity = '1';
  // За 90 дней backend читает историю PC0306 по шести ключам на 16 хостов -
  // это ощутимые секунды, лучше предупредить, чем оставить кнопку "молчащей".
  hint.textContent = (rpDays >= 90) ? 'За 90 дней файл собирается до минуты' : '';
}

function rpDownload() {
  const s = rpSheets();
  if (!s.length) return;
  // Скачивание через скрытый iframe, а не window.location: на бинарный ответ
  // часть браузеров оставляет страницу в состоянии "загружается".
  const url = 'report.php?days=' + rpDays + '&sheets=' + s.join(',');
  const f = document.createElement('iframe');
  f.style.display = 'none';
  f.src = url;
  document.body.appendChild(f);
  setTimeout(() => { if (f.parentNode) f.parentNode.removeChild(f); }, 120000);
}

async function renderReports() {
  const chipsEl = document.getElementById('rpChips');
  if (chipsEl) {
    chipsEl.innerHTML = RP_PERIODS.map(d => {
      const on = (d === rpDays);
      return `<span onclick="rpSetDays(${d})" style="cursor:pointer;font-size:12px;padding:5px 12px;border-radius:999px;border:1px solid ${on ? '#3b82f6' : 'var(--border)'};color:${on ? 'var(--text)' : 'var(--text-dim)'};background:${on ? 'rgba(59,130,246,0.18)' : 'transparent'};">${d} дней</span>`;
    }).join('');
  }
  rpRenderHint();

  const box = document.getElementById('rpPreview');
  if (!box) return;
  box.innerHTML = '<div class="empty-hint">Считаем…</div>';
  try {
    const res = await fetch('api.php?path=backups/success&days=' + rpDays);
    const j = await res.json();
    if (typeof j.runs !== 'number') throw new Error('нет данных');
    const row = (k, v, col) => `<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:7px 0;border-bottom:1px solid var(--border);"><span style="color:var(--text-dim);">${k}</span><b style="${col ? 'color:' + col + ';' : ''}">${v}</b></div>`;
    box.innerHTML =
      row('Период', rpDays + ' дней') +
      row('Запусков', j.runs) +
      row('Успешно', j.ok + (j.rate != null ? ' · ' + j.rate + '%' : ''), 'var(--green)') +
      row('С ошибкой', j.failed, j.failed ? 'var(--red)' : '') +
      row('Серверов', (j.hosts || []).length);
  } catch (e) {
    console.error('renderReports', e);
    box.innerHTML = '<div class="empty-hint">Не удалось посчитать предпросмотр</div>';
  }
}

function renderAbout() {
  const versionCounts = {};
  allHosts.forEach(h => { if (h.version) versionCounts[h.version] = (versionCounts[h.version] || 0) + 1; });
  const versionKeys = Object.keys(versionCounts).sort((a, b) => versionCounts[b] - versionCounts[a]);
  let versionText = 'нет данных';
  if (versionKeys.length === 1) {
    versionText = `${versionKeys[0]} (у всех ${versionCounts[versionKeys[0]]})`;
  } else if (versionKeys.length > 1) {
    versionText = `${versionKeys[0]} у ${versionCounts[versionKeys[0]]} из ${allHosts.length}, есть отличия`;
  }
  document.getElementById('aboutPanel').innerHTML = `
    <div class="panel-title">Acronis Backup Monitor</div>
    <div class="about-row"><span>Версия монитора</span><span>${versionText}</span></div>
    <div class="about-row"><span>Подключено серверов</span><span>${allHosts.length}</span></div>
    <div class="about-row"><span>Источник данных</span><span>PC0306 Server (10.40.190.16)</span></div>
    <div class="about-row"><span>Интервал опроса</span><span>~5 минут</span></div>
    <div class="about-row"><span>Автообновление страницы</span><span>каждые 30 секунд</span></div>
  `;
}

// ---------- Модалка истории скорости ----------

async function openHistory(host) {
  document.getElementById('modalTitle').textContent = host + ' - средняя скорость, 7 дней';
  document.getElementById('modalBg').classList.add('open');
  const res = await fetch('api.php?path=backups/history&host=' + encodeURIComponent(host) + '&days=7');
  const json = await res.json();
  const labels = (json.points || []).map(p => new Date(p.clock * 1000).toLocaleDateString('ru-RU', {day:'2-digit', month:'2-digit'}));
  const values = (json.points || []).map(p => Math.round(p.value / 1024 / 1024));
  if (chart) chart.destroy();
  chart = new Chart(document.getElementById('histChart'), {
    type: 'line',
    data: { labels, datasets: [{ data: values, borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,.1)', fill: true, tension: .3, pointRadius: 2 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { y: { ticks: { color: '#9aa0ab', callback: v => v + ' МБ/с' } }, x: { ticks: { color: '#9aa0ab' } } } }
  });
}
document.getElementById('modalClose').onclick = () => document.getElementById('modalBg').classList.remove('open');
document.getElementById('modalBg').onclick = (e) => { if (e.target.id === 'modalBg') e.currentTarget.classList.remove('open'); };
document.getElementById('refreshBtn').onclick = loadDataKeep;

loadData();
/* --- Авто-обновление не сбрасывает место, где человек читает (02.09.2026).
   loadData() каждые 30 секунд перерисовывает страницу целиком: прокрутка
   уходила наверх, раскрытые карточки сворачивались, открытый список
   закрывался - и всё это в самый неподходящий момент. Поэтому вокруг
   перерисовки снимаем и возвращаем состояние, а если человек прямо сейчас
   что-то делает - обновление пропускаем до следующего цикла. --- */
const UI_BUSY_MS = 15000;
let uiBusyUntil = 0;
['click', 'keydown', 'wheel', 'touchstart'].forEach(ev => {
  document.addEventListener(ev, () => { uiBusyUntil = Date.now() + UI_BUSY_MS; }, true);
});
function uiVisible(el) {
  if (!el) return false;
  if (el.offsetParent === null) return false;
  const st = window.getComputedStyle(el);
  return st.display !== 'none' && st.visibility !== 'hidden';
}
function uiIsBusy() {
  if (Date.now() < uiBusyUntil) return true;
  // Идёт копирование и человек смотрит на живой прогресс - не перерисовываем
  // страницу вообще: данные подтянутся следующим циклом.
  const prog = document.querySelectorAll('[id^="pl-progress-"]');
  for (let i = 0; i < prog.length; i++) {
    if (uiVisible(prog[i])) return true;
  }
  const pop = document.getElementById('histPlanPop');
  if (pop && !pop.hasAttribute('hidden')) return true;
  const modals = document.querySelectorAll('#modalBg.open, .pl-modal, .pl-confirm, [id$="Modal"]');
  for (let i = 0; i < modals.length; i++) {
    if (uiVisible(modals[i])) return true;
  }
  const ae = document.activeElement;
  if (ae && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName || '')) return true;
  return false;
}
function uiSnapshot() {
  const open = [];
  document.querySelectorAll('.plb-tbl.plb-open').forEach(t => { if (t.id) open.push(t.id); });
  const logs = [];
  document.querySelectorAll('[id^="plb-logrow-"]').forEach(r => {
    if (r.style.display !== 'none' && r.id) logs.push(r.id);
  });
  return {
    y: window.scrollY || document.documentElement.scrollTop || 0,
    open: open,
    logs: logs
  };
}
function uiRestore(s, tries) {
  if (!s) return;
  s.open.forEach(id => { const t = document.getElementById(id); if (t) t.classList.add('plb-open'); });
  s.logs.forEach(id => { const r = document.getElementById(id); if (r) r.style.display = ''; });
  if (s.y > 0) {
    window.scrollTo(0, s.y);
    // Разделы дорисовываются асинхронно. Пока контент не вернулся, страница
    // короткая, и scrollTo упирается в её высоту - позиция «съезжает» наверх.
    // Поэтому повторяем попытку, пока фактическая прокрутка не совпадёт с
    // сохранённой (до ~2 секунд), а потом сдаёмся.
    if (Math.abs((window.scrollY || 0) - s.y) > 4 && (tries || 0) < 12) {
      setTimeout(() => uiRestore(s, (tries || 0) + 1), 150);
    }
  }
}
/* Восстанавливаем дважды: часть разделов дорисовывается асинхронно уже
   после возврата из loadData(). */
async function loadDataKeep() {
  const snap = uiSnapshot();
  await loadData();
  uiRestore(snap);
  setTimeout(() => uiRestore(snap), 300);
}
// Когда в последний раз обновляли сами. Стартуем «уже обновлёнными»: страница
// только что загрузилась через loadData().
let autoLastAt = Date.now();
async function loadDataAuto() {
  // Авто-обновление: частота зависит от раздела — см. REFRESH_MS ниже.
  // «Хранилища», «Аналитика», «Уведомления», «Отчёты», «Планы и задания» и
  // «О системе» не обновляются вовсе — там нечего обновлять, а перерисовка
  // сбивала бы чтение (просьба оператора 02.09.2026).
  // Частота обновления по разделам — одно место, чтобы менять было просто.
  // «История» раз в 2 минуты: данные историчные, но оператор попросил всё же
  // подтягивать. Титов, которых здесь нет, авто-обновление не касается.
  const REFRESH_MS = {
    overview: 30000,
    servers: 30000,
    monitoring: 30000,
    hardware: 60000,
    power: 60000,
    history: 120000
  };
  if (typeof currentPage === 'undefined') return;
  const need = REFRESH_MS[currentPage];
  if (!need) return;
  if (Date.now() - autoLastAt < need - 1500) return;
  if (uiIsBusy()) return;
  autoLastAt = Date.now();
  await loadDataKeep();
}
setInterval(loadDataAuto, 30000);

// ---------- Планы и задания (графический Robocopy) ----------
let plCurrentTab = 'list';

function plSwitchTab(tab) {
  plCurrentTab = tab;
  ['list','create','audit','servers','progress','history'].forEach(t => {
    const pane = document.getElementById('ptab-' + t);
    if (pane) pane.style.display = (t === tab) ? 'block' : 'none';
    const btn = document.querySelector('.pl-tab[data-ptab="' + t + '"]');
    if (btn) btn.classList.toggle('active', t === tab);
  });
  if (tab === 'list') renderPlans();
  if (tab === 'history') plRenderHistory();
  if (tab === 'audit') plRenderAudit();
  if (tab === 'servers') plRenderServers();
  if (tab === 'progress') plRenderStats();
  if (tab === 'create') {
    // подставить владельца (текущий пользователь) если поле пустое
    const o = document.getElementById('plOwner');
    if (o && !o.value) o.value = (window.CURRENT_USER || '');
    plInitTimeSelects();
    plModeDesc();
  }
}

async function renderPlans() {
  const box = document.getElementById('plList');
  if (!box) return;
  box.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  try {
    const res = await fetch('plans_api.php?path=plans');
    const data = await res.json();
    const plans = (data && data.plans) ? data.plans : [];
    plPlansCache = plans;
    // сводка
    const sum = document.getElementById('plSummary');
    if (sum) {
      let jobs = 0;
      plans.forEach(p => jobs += (p.job_count || 0));
      // PLANS-STATUS v1: строка статуса вместо двух плиток (как «Обзор», «Хранилища», «Расписание»)
      const plOff = plans.filter(p => p.enabled === false || p.enabled === 0 || p.enabled === '0' || String(p.enabled).toLowerCase() === 'false').length;
      const plSt = rx => plans.filter(p => rx.test(String(p.last_status || ''))).length;
      const plBad = plSt(/fail|error|crit/i), plWarn = plSt(/warn|partial/i), plRun = plSt(/run|progress/i);
      const plTone = (plBad || plWarn || plOff) ? 'warn' : 'ok';   // PLANS-STATUS v2: ошибка плана — жёлтым, с именем
      const plBadNames = plans.filter(p => /fail|error|crit/i.test(String(p.last_status || ''))).map(p => p.name || '');
      const plTitle = plBad ? (plBad === 1 ? 'Последний запуск с ошибкой — ' + plBadNames[0] : 'Последний запуск с ошибкой — ' + plBad + ' ' + (plBad < 5 ? 'плана' : 'планов'))
        : plWarn ? 'С замечаниями: ' + plWarn : plOff ? 'Выключено планов: ' + plOff : 'Планы в норме';
      const plIcon = (plBad || plWarn || plOff) ? 'ti-alert-triangle' : 'ti-circle-check';
      const plLast = plans.map(p => p.last_started).filter(Boolean).sort().pop();
      sum.innerHTML = `<div class="ovst ovst-${plTone}"><span class="ovst-title"><i class="ti ${plIcon}" aria-hidden="true"></i>${plEsc(plTitle)}</span><span class="ovst-sep"></span>`
        + `<span class="ovst-m"><b>${plans.length}</b><span class="ovst-mu">планов${plOff ? ', выключено ' + plOff : ''}</span></span>`
        + `<span class="ovst-m"><b>${jobs}</b><span class="ovst-mu">заданий</span></span>`
        + (plRun ? `<span class="ovst-m"><b style="color:var(--blue)">${plRun}</b><span class="ovst-mu">идёт сейчас</span></span>` : '')
        + (plLast ? `<span class="ovst-next">последний запуск — ${plEsc(plcFmtWhen(plLast))}</span>` : '') + `</div>`;
    }
    if (!plans.length) {
      box.innerHTML = '<div class="empty-hint">Попов пока нет. Нажмите «Новый план», чтобы создать первый.</div>';
      return;
    }
    // подтянем расписания разом
    let scheds = [];
    try {
      const rs = await fetch('plans_api.php?path=schedules');
      const ds = await rs.json();
      scheds = (ds && ds.schedules) ? ds.schedules : [];
    } catch (e) {}
    const schedByPlan = {};
    scheds.forEach(s => { schedByPlan[s.plan_id] = s; });
    box.innerHTML = plans.map(p => plCardHtml(p, schedByPlan[p.id])).join('');
    replPlanAppend(box);   // репликация SRV273 -> SRV274 (REPL-PLAN-V1)
    plCheckActiveOnLoad(plans);
  } catch (e) {
    box.innerHTML = '<div class="empty-hint">Не удалось загрузить планы</div>';
  }
}

function plPathsHtml(desc) {
  if (!desc) return '';
  const arrow = desc.indexOf('→');
  let src = desc, dst = '';
  if (arrow >= 0) { src = desc.slice(0, arrow).trim(); dst = desc.slice(arrow + 1).trim(); }
  let html = `<div class="pl-path pl-path-src"><i class="ti ti-arrow-up-right" aria-hidden="true"></i><span class="pl-path-label">Откуда</span> <span class="pl-path-val">${plEsc(src)}</span></div>`;
  if (dst) html += `<div class="pl-path pl-path-dst"><i class="ti ti-arrow-down-right" aria-hidden="true"></i><span class="pl-path-label">Куда</span> <span class="pl-path-val">${plEsc(dst)}</span></div>`;
  return html;
}

// ---------- Карточка плана: правая колонка и нумерованные задания ----------
// Номера заданий - не украшение: служба выполняет их строго по порядку
// (ORDER BY order_index,id в RunPlanJobsHttp), следующее начинается только
// после завершения предыдущего. До этого по интерфейсу это было неотличимо
// от одновременного запуска.
const PLC_JOBS_VISIBLE = 4;
const plJobsByPlan = {};

const PLC_STATUS = {
  success: ['Успешно', 'var(--green)'],
  warning: ['Предупреждение', 'var(--amber)'],
  error: ['Ошибка', 'var(--red)'],
  stopped: ['Остановлен оператором', 'var(--text-dim)']
};

function plcFmtBytes(n) {
  n = Number(n) || 0;
  if (n <= 0) return '—';
  const gb = n / 1073741824;
  if (gb >= 1024) return (gb / 1024).toFixed(2).replace('.', ',') + ' ТБ';
  if (gb >= 1) return gb.toFixed(1).replace('.', ',') + ' ГБ';
  return Math.max(1, Math.round(n / 1048576)) + ' МБ';
}

function plcFmtDur(sec) {
  sec = Number(sec) || 0;
  if (sec <= 0) return '';
  if (sec < 60) return sec + ' с';
  const m = Math.floor(sec / 60);
  if (m < 60) return m + ' мин';
  const h = Math.floor(m / 60), r = m % 60;
  return r ? (h + ' ч ' + r + ' мин') : (h + ' ч');
}

// Единый формат даты на портале: ДД.ММ.ГГГГ, секунды — если они есть в строке.
// "2026-09-02 06:07:44" -> "02.09.2026 06:07:44"
function plFmtDT(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})(?::(\d{2}))?/.exec(s || '');
  if (!m) return s || '';
  return `${m[3]}.${m[2]}.${m[1]} ${m[4]}:${m[5]}` + (m[6] ? ':' + m[6] : '');
}
// Компактный вид для карточки плана: "01.09.2026 в 02:00".
function plcFmtWhen(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2})/.exec(s || '');
  return m ? `${m[3]}.${m[2]}.${m[1]} в ${m[4]}:${m[5]}` : '';
}

function plcJobsWord(n) {
  n = Number(n) || 0;
  const last = n % 10, two = n % 100;
  if (two >= 11 && two <= 14) return 'заданий';
  if (last === 1) return 'задание';
  if (last >= 2 && last <= 4) return 'задания';
  return 'заданий';
}

function plcLastRunHtml(p) {
  const st = PLC_STATUS[p.last_status];
  if (!st) {
    return '<div class="plc-r-title">Последний запуск</div>' +
           '<div class="plc-r-none">ещё не запускался</div>';
  }
  const when = plcFmtWhen(p.last_started);
  const dur = plcFmtDur(p.last_duration_sec);
  const spd = Number(p.last_speed_mbps) || 0;
  const jobs = Number(p.last_jobs) || 0;
  return `
    <div class="plc-r-title">Последний запуск</div>
    <div class="plc-r-status" style="color:${st[1]};">${st[0]}</div>
    <div class="plc-r-when">${when}${dur ? ' · ' + dur : ''}${jobs > 1 ? ' · ' + jobs + ' ' + plcJobsWord(jobs) : ''}</div>
    <div class="plc-kv"><span>Объём</span><b>${plcFmtBytes(p.last_bytes)}</b></div>
    <div class="plc-kv"><span>Скорость</span><b>${plSpeedText(p.last_speed_mbps, p.last_bytes, p.last_duration_sec)}</b></div>`;
}

function plcJobRowHtml(j, i) {
  const src = j.source_path || '';
  const dst = j.dest_path || '';
  return `<div class="plc-job"><span class="plc-num">${i + 1}</span>` +
    `<span class="plc-src" title="${plEsc(src)}">${plEsc(plTruncateFront(src, 120))}</span>` +
    `<span class="plc-arrow">→</span>` +
    `<span class="plc-dst" title="${plEsc(dst)}">${plEsc(plTruncateFront(dst, 120))}</span></div>`;
}

function plcRenderJobs(planId) {
  const box = document.getElementById('plc-jobs-' + planId);
  if (!box) return;
  const jobs = plJobsByPlan[planId];
  if (!jobs) { box.innerHTML = '<div class="plc-job-hint">Загрузка…</div>'; return; }
  if (!jobs.length) { box.innerHTML = '<div class="plc-job-hint">Заданий нет</div>'; return; }
  const all = box.dataset.all === '1';
  const shown = all ? jobs : jobs.slice(0, PLC_JOBS_VISIBLE);
  let html = shown.map(plcJobRowHtml).join('');
  if (jobs.length > PLC_JOBS_VISIBLE) {
    html += `<button type="button" class="plc-more" onclick="plcToggleJobs(${planId})">` +
            (all ? 'свернуть' : 'показать все (' + jobs.length + ')') + '</button>';
  }
  box.innerHTML = html;
}

function plcToggleJobs(planId) {
  const box = document.getElementById('plc-jobs-' + planId);
  if (!box) return;
  box.dataset.all = (box.dataset.all === '1') ? '0' : '1';
  plcRenderJobs(planId);
}

async function plcLoadJobs(planId) {
  if (plJobsByPlan[planId]) { plcRenderJobs(planId); return; }
  try {
    const res = await fetch('plans_api.php?path=jobs&plan_id=' + planId);
    const d = await res.json();
    plJobsByPlan[planId] = (d && d.jobs) ? d.jobs : [];
  } catch (e) {
    plJobsByPlan[planId] = [];
  }
  plcRenderJobs(planId);
}

function plCardHtml(p, sched) {
  const enabled = p.enabled !== false;
  let schedText = '';
  if (sched && sched.sched_type && sched.sched_type !== 'manual') {
    const names = { daily: 'ежедневно', weekdays: 'по будням', weekly: 'еженедельно', every_n_hours: 'каждые N ч', times_of_day: 'ежедневно' };
    let t = names[sched.sched_type] || sched.sched_type;
    if (sched.sched_type === 'every_n_hours') t = 'каждые ' + sched.every_n_hours + ' ч';
    else if (sched.sched_type === 'times_of_day') t = 'ежедневно: ' + (sched.times_of_day || '').split(',').map(s => s.trim()).filter(Boolean).sort().join(', ');
    else if (sched.at_time) t += ' в ' + sched.at_time;
    if (sched.sched_type === 'weekly' && sched.days_of_week) {
      const dm = { '1':'Пн','2':'Вт','3':'Ср','4':'Чт','5':'Пт','6':'Сб','7':'Вс' };
      t += ' (' + sched.days_of_week.split(',').map(d => dm[d] || d).join(',') + ')';
    }
    schedText = `<div class="pl-sched-badge-line"><i class="ti ti-clock" aria-hidden="true"></i> ${t}</div>`;
  }
  // Задания подтягиваем сразу после вставки карточки в DOM: они часть
  // содержимого, а не деталь "по требованию".
  setTimeout(function () { plcLoadJobs(p.id); }, 0);
  const jobCount = p.job_count || 0;
  return `
    <div class="pl-card">
      <div class="plc-body">
        <div class="plc-left">
          <div class="plc-head">
            <div class="pl-card-icon"><i class="ti ti-folders" aria-hidden="true"></i></div>
            <div class="pl-card-info" style="flex:1 1 auto;min-width:0;">
              <div class="pl-card-name">${plEsc(p.name)}</div>
              ${schedText}
            </div>
            <span class="pl-badge ${enabled ? 'on' : 'off'}">${enabled ? 'включён' : 'выключен'}</span>
          </div>
          <div class="plc-jobs-cap">${jobCount} ${plcJobsWord(jobCount)}${jobCount > 1 ? ' · выполняются по порядку' : ''}</div>
          <div class="plc-jobs" id="plc-jobs-${p.id}" data-all="0"><div class="plc-job-hint">Загрузка…</div></div>
        </div>
        <div class="plc-right" id="plc-right-${p.id}">
          ${plcLastRunHtml(p)}
          <div class="plc-actions">
            <button id="pl-run-btn-${p.id}" onclick="plRunPlan(${p.id})" class="pl-btn pl-btn-run" style="justify-content:center;"><i class="ti ti-player-play" aria-hidden="true"></i> ${jobCount > 1 ? 'Запустить по порядку' : 'Запустить'}</button>
            <button id="pl-stop-btn-${p.id}" onclick="plStopPlanRun(${p.id})" class="pl-btn pl-btn-danger" style="display:none;justify-content:center;"><i class="ti ti-player-stop" aria-hidden="true"></i> Стоп</button>
            <div class="plc-actions-row">
              <button onclick="plShowPlanLogs(${p.id})" class="pl-btn pl-btn-logs"><i class="ti ti-history" aria-hidden="true"></i> Логи</button>
              <button onclick="plEditPlan(${p.id})" class="pl-btn pl-btn-edit"><i class="ti ti-edit" aria-hidden="true"></i> Изменить</button>
            </div>
            <button onclick="plDeletePlan(${p.id})" class="pl-btn plc-btn-del" style="justify-content:center;"><i class="ti ti-trash" aria-hidden="true"></i> Удалить план</button>
          </div>
        </div>
      </div>
      <div id="pl-progress-${p.id}" class="pl-progress-panel" style="display:none;"></div>
      <div id="pl-run-result-${p.id}" class="pl-run-result"></div>
    </div>`;
}
async function plToggleCardJobs(planId) {
  const btn = document.getElementById('pl-jobs-toggle-' + planId);
  const box = document.getElementById('pl-jobs-expand-' + planId);
  if (!box) return;
  const opening = box.style.display === 'none';
  if (!opening) {
    box.style.display = 'none';
    if (btn) btn.classList.remove('open');
    return;
  }
  box.style.display = 'block';
  if (btn) btn.classList.add('open');
  if (box.dataset.loaded === '1') return;
  box.innerHTML = '<div class="empty-hint" style="padding:6px 0;">Загрузка…</div>';
  try {
    const res = await fetch('plans_api.php?path=jobs&plan_id=' + planId);
    const d = await res.json();
    const jobs = (d && d.jobs) ? d.jobs : [];
    if (!jobs.length) { box.innerHTML = '<div class="empty-hint" style="padding:6px 0;">Заданий нет</div>'; return; }
    box.innerHTML = jobs.map((j, i) => (i > 0 ? '<div class="pl-job-sep"></div>' : '') + plPathsHtml((j.source_path || '') + ' → ' + (j.dest_path || ''))).join('');
    box.dataset.loaded = '1';
  } catch (e) {
    box.innerHTML = '<div class="empty-hint" style="padding:6px 0;">Не удалось загрузить задания</div>';
  }
}

function plInitTimeSelects() {
  const hSel = document.getElementById('plSchedHour');
  const mSel = document.getElementById('plSchedMin');
  if (hSel && !hSel.options.length) {
    for (let h = 0; h < 24; h++) {
      const hh = String(h).padStart(2, '0');
      hSel.insertAdjacentHTML('beforeend', `<option value="${hh}"${hh==='02'?' selected':''}>${hh}</option>`);
    }
  }
  if (mSel && !mSel.options.length) {
    for (let m = 0; m < 60; m += 5) {
      const mm = String(m).padStart(2, '0');
      mSel.insertAdjacentHTML('beforeend', `<option value="${mm}">${mm}</option>`);
    }
  }
  const thSel = document.getElementById('plSchedTimesHour');
  const tmSel = document.getElementById('plSchedTimesMin');
  if (thSel && !thSel.options.length) {
    for (let h = 0; h < 24; h++) {
      const hh = String(h).padStart(2, '0');
      thSel.insertAdjacentHTML('beforeend', `<option value="${hh}"${hh==='02'?' selected':''}>${hh}</option>`);
    }
  }
  if (tmSel && !tmSel.options.length) {
    for (let m = 0; m < 60; m += 5) {
      const mm = String(m).padStart(2, '0');
      tmSel.insertAdjacentHTML('beforeend', `<option value="${mm}">${mm}</option>`);
    }
  }
}

function plSchedTypeChange() {
  const t = document.getElementById('plSchedType').value;
  const timeWrap = document.getElementById('plSchedTimeWrap');
  const hoursWrap = document.getElementById('plSchedHoursWrap');
  const daysWrap = document.getElementById('plSchedDaysWrap');
  const timesWrap = document.getElementById('plSchedTimesWrap');
  timeWrap.style.display = (t === 'daily' || t === 'weekdays' || t === 'weekly') ? 'block' : 'none';
  hoursWrap.style.display = (t === 'every_n_hours') ? 'block' : 'none';
  daysWrap.style.display = (t === 'weekly') ? 'block' : 'none';
  if (timesWrap) timesWrap.style.display = (t === 'times_of_day') ? 'block' : 'none';
  if (t === 'times_of_day') plRenderSchedTimes();
  document.querySelectorAll('#plSchedSeg .pl-seg-btn').forEach(b => b.classList.toggle('on', b.dataset.val === t));
  plSchedSummary();
}
function plSetSchedType(val) {
  const inp = document.getElementById('plSchedType');
  if (inp) inp.value = val;
  plSchedTypeChange();
}
function plSchedSummary() {
  const el = document.getElementById('plSchedSummary');
  if (!el) return;
  const t = document.getElementById('plSchedType').value;
  if (t === 'manual') { el.innerHTML = '<i class="ti ti-hand-click" aria-hidden="true"></i> Запуск только вручную, по кнопке'; return; }
  const hEl = document.getElementById('plSchedHour'), mEl = document.getElementById('plSchedMin');
  const at = ((hEl && hEl.value) || '02') + ':' + ((mEl && mEl.value) || '00');
  let txt = '';
  if (t === 'daily') txt = 'ежедневно в ' + at;
  else if (t === 'weekdays') txt = 'по будням (Пн–Пт) в ' + at;
  else if (t === 'weekly') {
    const nm = { '1':'Пн','2':'Вт','3':'Ср','4':'Чт','5':'Пт','6':'Сб','7':'Вс' };
    const days = Array.from(document.querySelectorAll('#plSchedDaysWrap input:checked')).map(c => nm[c.value]);
    txt = days.length ? ('еженедельно по ' + days.join(', ') + ' в ' + at) : 'выберите дни недели';
  } else if (t === 'every_n_hours') {
    const n = (document.getElementById('plSchedHours') || {}).value || '6';
    txt = 'каждые ' + n + ' ч';
  } else if (t === 'times_of_day') {
    txt = plSchedTimesList.length ? ('в течение дня: ' + plSchedTimesList.slice().sort().join(', ')) : 'выберите время (одно или несколько)';
  }
  el.innerHTML = '<i class="ti ti-calendar-repeat" aria-hidden="true"></i> Будет запускаться: ' + txt;
}
let plSchedTimesList = [];
function plAddSchedTime() {
  const hSel = document.getElementById('plSchedTimesHour');
  const mSel = document.getElementById('plSchedTimesMin');
  const hh = (hSel && hSel.value) || '02';
  const mm = (mSel && mSel.value) || '00';
  const t = hh + ':' + mm;
  if (plSchedTimesList.indexOf(t) === -1) {
    plSchedTimesList.push(t);
    plRenderSchedTimes();
    plSchedSummary();
  }
}
function plRemoveSchedTime(t) {
  plSchedTimesList = plSchedTimesList.filter(x => x !== t);
  plRenderSchedTimes();
  plSchedSummary();
}
function plRenderSchedTimes() {
  const box = document.getElementById('plSchedTimesChips');
  if (!box) return;
  if (!plSchedTimesList.length) { box.innerHTML = '<span class="empty-hint" style="padding:0;">времена не выбраны</span>'; return; }
  box.innerHTML = plSchedTimesList.slice().sort().map(t =>
    `<span class="pl-time-chip">${t}<span class="pl-time-chip-remove" onclick="plRemoveSchedTime('${t}')"><i class="ti ti-x" aria-hidden="true"></i></span></span>`
  ).join('');
}

let plEditingId = 0;
let plEditJobId = 0;
let plEditCredId = 0;

async function plCreatePlan() {
  const msg = document.getElementById('plCreateMsg');
  const name = document.getElementById('plName').value.trim();
  const owner = document.getElementById('plOwner').value.trim();
  if (!name) { plMsg('error', 'Укажите название плана'); return; }

  const collected = plCollectJobRows();
  const rows = collected.rows;
  const invalid = collected.invalid;
  const errEl = document.getElementById('plJobsErr');
  if (rows.length === 0) {
    if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Добавьте хотя бы одно задание копирования'; }
    plMsg('error', 'Добавьте хотя бы одно задание копирования');
    return;
  }
  if (invalid) {
    if (errEl) { errEl.style.display = 'block'; errEl.textContent = 'Укажите источник и назначение для каждого задания'; }
    plMsg('error', 'Укажите источник и назначение для каждого задания');
    return;
  }
  if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }

  const firstDesc = rows[0].source_path + ' → ' + rows[0].dest_path + (rows.length > 1 ? ' (+' + (rows.length - 1) + ')' : '');

  const schedType = document.getElementById('plSchedType').value;
  let atTime = '', everyN = '0', days = '', timesOfDay = '';
  if (schedType !== 'manual') {
    if (schedType === 'daily' || schedType === 'weekdays' || schedType === 'weekly') {
      const hh = document.getElementById('plSchedHour').value || '02';
      const mm = document.getElementById('plSchedMin').value || '00';
      atTime = hh + ':' + mm;
    }
    if (schedType === 'every_n_hours') {
      everyN = document.getElementById('plSchedHours').value || '0';
    }
    if (schedType === 'weekly') {
      days = Array.from(document.querySelectorAll('#plSchedDaysWrap input:checked')).map(c => c.value).join(',');
    }
    if (schedType === 'times_of_day') {
      timesOfDay = plSchedTimesList.slice().sort().join(',');
    }
  }

  // РЕЖИМ РЕДАКТИРОВАНИЯ
  if (plEditingId > 0) {
    plMsg('info', 'Сохранение…');
    try {
      await fetch('plans_api.php?path=plans/' + plEditingId + '/update', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name, description: firstDesc, owner,
          sched_type: schedType, at_time: atTime, every_n_hours: everyN, days_of_week: days, times_of_day: timesOfDay
        })
      });
      // Сохранение больше не пересоздаёт задания. Раньше здесь удалялись ВСЕ
      // задания плана и создавались заново. На backup_runs.job_id висит
      // ON DELETE SET NULL, поэтому каждое сохранение обнуляло привязку истории:
      // прогоны оставались без имени задания (пустая шапка общего лога пакета,
      // 218 из 399 прогонов уже так потеряли ссылку).
      // Теперь три ветки: карточка с data-jobid обновляется на месте, карточка
      // без id создаётся, удаляются только задания, которые оператор реально
      // убрал с формы. Удаления идут ПОСЛЕДНИМИ - сбой на середине не оставит
      // план без заданий.
      const keptIds = [];
      for (const row of rows) {
        const jbody = { plan_id: String(plEditingId), name: name, source_path: row.source_path, dest_path: row.dest_path, op_type: row.op_type, credential_id: '', file_mask: row.file_mask, order_index: row.order_index || '', exclude_dirs: row.exclude_dirs || '', exclude_files: row.exclude_files || '', min_age: row.min_age || '0', max_age: row.max_age || '0' };
        const jid = String(row.job_id || '');
        let updated = false;
        if (jid && plOriginalJobIds.indexOf(Number(jid)) !== -1) {
          const ru = await fetch('plans_api.php?path=jobs/' + jid + '/update', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(jbody)
          });
          const ju = await ru.json().catch(() => ({}));
          if (ju && ju.ok) { keptIds.push(Number(jid)); updated = true; }
          // не обновилось (задание убрали из базы другим сеансом) - создадим заново,
          // чтобы правка оператора не потерялась
        }
        if (!updated) {
          const rc = await fetch('plans_api.php?path=jobs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(jbody)
          });
          const jc = await rc.json().catch(() => ({}));
          if (jc && jc.id) keptIds.push(Number(jc.id));
        }
      }
      for (const jobId of plOriginalJobIds) {
        if (keptIds.indexOf(Number(jobId)) === -1) {
          await fetch('plans_api.php?path=jobs/' + jobId, { method: 'DELETE' });
        }
      }
      plOriginalJobIds = keptIds;
      plMsg('success', 'План обновлён');
      plResetForm();
      setTimeout(() => plSwitchTab('list'), 800);
    } catch (e) {
      plMsg('error', 'Ошибка сохранения');
    }
    return;
  }
  plMsg('info', 'Создание…');
  try {
    // 1. создать план
    const rp = await fetch('plans_api.php?path=plans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, description: firstDesc, owner })
    });
    const dp = await rp.json();
    if (!dp.id) { plMsg('error', 'Ошибка создания плана'); return; }
    const planId = dp.id;
    // 2. создать все задания плана
    for (const row of rows) {
      await fetch('plans_api.php?path=jobs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: String(planId), name: name, source_path: row.source_path, dest_path: row.dest_path, op_type: row.op_type, credential_id: '', file_mask: row.file_mask, order_index: row.order_index || '', exclude_dirs: row.exclude_dirs || '', exclude_files: row.exclude_files || '', min_age: row.min_age || '0', max_age: row.max_age || '0' })
      });
    }
    // 3. расписание (если не «вручную»)
    if (schedType !== 'manual') {
      await fetch('plans_api.php?path=schedules', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan_id: String(planId), sched_type: schedType, at_time: atTime, every_n_hours: everyN, days_of_week: days, times_of_day: timesOfDay })
      });
    }
    plMsg('success', 'План создан');
    plResetForm();
    setTimeout(() => plSwitchTab('list'), 800);
  } catch (e) {
    plMsg('error', 'Ошибка сети при создании');
  }
}

async function plDeletePlan(id) {
  // Раньше здесь был штатный confirm() браузера - единственное опасное
  // действие в модуле, показывавшее системный диалог вместо своего окна.
  const plan = plPlansCache.find(p => p.id === id);
  plShowDeleteConfirm(id, plan ? plan.name : ('#' + id), plan ? (plan.job_count || 0) : 0);
}

// Окно подтверждения удаления. Переиспользует разметку и стили pl-confirm от
// "Запустить", поэтому новых классов не появляется. Красное и называет план
// по имени: удаление необратимо и уносит с собой задания.
function plShowDeleteConfirm(planId, planName, jobCount) {
  let modal = document.getElementById('plRunConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'plRunConfirmModal';
    modal.className = 'pl-modal-overlay';
    document.body.appendChild(modal);
  }
  const jobsLine = (jobCount > 0)
    ? `Вместе с планом будут удалены <b style="color:#ef4444;">${jobCount} ${plcJobsWord(jobCount)}</b> копирования.`
    : 'Заданий в плане нет.';
  modal.innerHTML = `
    <div class="pl-confirm" style="border:0.5px solid rgba(239,68,68,0.35);">
      <div class="pl-confirm-head">
        <div class="pl-confirm-icon" style="background:rgba(239,68,68,0.15);"><i class="ti ti-trash" style="color:#ef4444;" aria-hidden="true"></i></div>
        <div class="pl-confirm-title">Удалить план?</div>
      </div>
      <div class="pl-confirm-body">План <b>${plEsc(planName)}</b> будет удалён безвозвратно.<br>${jobsLine}</div>
      <div class="pl-confirm-actions">
        <button class="pl-confirm-cancel" onclick="plCloseRunConfirm()">Отмена</button>
        <button class="pl-confirm-ok" style="background:#ef4444;color:#fff;" onclick="plCloseRunConfirm(); plDeletePlanConfirmed(${planId});">Удалить план</button>
      </div>
    </div>`;
  modal.style.display = 'flex';
  modal.onclick = (e) => { if (e.target === modal) plCloseRunConfirm(); };
}

// Сообщение в том же окне вместо alert(): одна кнопка, тот же вид.
function plShowInfoModal(title, body, color) {
  const col = color || '#ef4444';
  let modal = document.getElementById('plRunConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'plRunConfirmModal';
    modal.className = 'pl-modal-overlay';
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="pl-confirm" style="border:0.5px solid var(--border);">
      <div class="pl-confirm-head">
        <div class="pl-confirm-icon" style="background:rgba(239,68,68,0.15);"><i class="ti ti-alert-circle" style="color:${col};" aria-hidden="true"></i></div>
        <div class="pl-confirm-title">${plEsc(title)}</div>
      </div>
      <div class="pl-confirm-body">${body}</div>
      <div class="pl-confirm-actions">
        <button class="pl-confirm-ok" style="background:${col};color:#fff;" onclick="plCloseRunConfirm()">Понятно</button>
      </div>
    </div>`;
  modal.style.display = 'flex';
  modal.onclick = (e) => { if (e.target === modal) plCloseRunConfirm(); };
}

async function plDeletePlanConfirmed(id) {
  try {
    const res = await fetch('plans_api.php?path=plans/' + id, { method: 'DELETE' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    renderPlans();
  } catch (e) {
    console.error('plDeletePlan', e);
    plShowInfoModal('Не удалось удалить план',
      'Сервер не принял удаление. Проверь, отвечает ли служба BackupSvc на SRV296.');
  }
}

function plResetForm() {
  plEditingId = 0;
  plOriginalJobIds = [];
  plSchedTimesList = [];
  const nameEl = document.getElementById('plName'); if (nameEl) nameEl.value = '';
  const jobsList = document.getElementById('plJobsList'); if (jobsList) jobsList.innerHTML = '';
  const errEl = document.getElementById('plJobsErr'); if (errEl) { errEl.style.display = 'none'; errEl.textContent = ''; }
  const st = document.getElementById('plSchedType'); if (st) { st.value = 'manual'; plSchedTypeChange(); }
  const title = document.getElementById('plFormTitle'); if (title) title.textContent = 'Новый план резервного копирования';
  const btn = document.getElementById('plSubmitBtn'); if (btn) btn.textContent = 'Создать план';
  plAddJobRow();
}

function plNewPlan() {
  plResetForm();
  plSwitchTab('create');
}

async function plEditPlan(planId) {
  try {
    const res = await fetch('plans_api.php?path=plans/' + planId + '/detail');
    const d = await res.json();
    if (!d || !d.id) { alert('Не удалось загрузить план'); return; }
    // переключиться на вкладку создания (форма) и заполнить
    plSwitchTab('create');
    plEditingId = planId;
    document.getElementById('plName').value = d.name || '';

    const jobsList = document.getElementById('plJobsList');
    if (jobsList) jobsList.innerHTML = '';
    plOriginalJobIds = [];
    try {
      const jr = await fetch('plans_api.php?path=jobs&plan_id=' + planId);
      const jd = await jr.json();
      const jobs = (jd && jd.jobs) ? jd.jobs : [];
      if (jobs.length) {
        jobs.forEach(j => { plAddJobRow(j); plOriginalJobIds.push(j.id); });
      } else {
        plAddJobRow();
      }
    } catch (e) {
      plAddJobRow();
    }

    // расписание
    plInitTimeSelects();
    const st = document.getElementById('plSchedType');
    if (d.schedule && d.schedule.sched_type) {
      st.value = d.schedule.sched_type;
      plSchedTypeChange();
      if (d.schedule.at_time && d.schedule.at_time.includes(':')) {
        const [hh, mm] = d.schedule.at_time.split(':');
        const hSel = document.getElementById('plSchedHour'); const mSel = document.getElementById('plSchedMin');
        if (hSel) hSel.value = hh;
        if (mSel) mSel.value = mm;
      }
      if (d.schedule.sched_type === 'every_n_hours') {
        const h = document.getElementById('plSchedHours'); if (h) h.value = d.schedule.every_n_hours || 6;
      }
      if (d.schedule.sched_type === 'weekly' && d.schedule.days_of_week) {
        const set = new Set(d.schedule.days_of_week.split(','));
        document.querySelectorAll('#plSchedDaysWrap input').forEach(c => { c.checked = set.has(c.value); });
        plSchedSummary();
      }
      if (d.schedule.sched_type === 'times_of_day') {
        plSchedTimesList = (d.schedule.times_of_day || '').split(',').map(s => s.trim()).filter(Boolean);
        plRenderSchedTimes();
        plSchedSummary();
      }
    } else {
      st.value = 'manual'; plSchedTypeChange();
    }
    // сменить заголовок и кнопку
    const title = document.getElementById('plFormTitle'); if (title) title.textContent = 'Изменить план';
    const btn = document.getElementById('plSubmitBtn'); if (btn) btn.textContent = 'Сохранить изменения';
  } catch (e) {
    alert('Ошибка загрузки плана');
  }
}

function plRunPlan(planId) {
  const plan = plPlansCache.find(p => p.id === planId);
  const planName = plan ? plan.name : ('план #' + planId);
  const mode = plan ? (plan.op_type || plan.mode || '') : '';
  plShowRunConfirm(planId, planName, mode);
}

function plShowRunConfirm(planId, planName, mode) {
  // конфигурация по режиму
  const cfg = {
    MIRROR: { color: '#f59e0b', bg: 'rgba(245,158,11,0.15)', icon: 'ti-alert-triangle', title: 'Запустить зеркалирование?', modeName: 'Зеркало',
      body: `скопирует данные в режиме <b style="color:#f59e0b;">Зеркало</b>.<br><span style="color:#f59e0b;">Файлы, которых нет в источнике, будут удалены из приёмника.</span> Проверьте пути перед запуском.`,
      btn: 'Запустить', btnText: '#1a1a1a' },
    COPY: { color: '#22c55e', bg: 'rgba(34,197,94,0.15)', icon: 'ti-player-play', title: 'Запустить копирование?', modeName: 'Копирование',
      body: `скопирует данные в режиме <b style="color:#22c55e;">Копирование</b>.<br>Новые и изменённые файлы добавятся в приёмник. <span style="color:#22c55e;">Ничего не удаляется.</span>`,
      btn: 'Запустить', btnText: '#0d1117' },
    MOVE: { color: '#ef4444', bg: 'rgba(239,68,68,0.15)', icon: 'ti-alert-octagon', title: 'Запустить перенос?', modeName: 'Перенос',
      body: `перенесёт данные в режиме <b style="color:#ef4444;">Перенос</b>.<br><span style="color:#ef4444;">Файлы будут скопированы в приёмник и удалены из источника.</span> Источник опустеет.`,
      btn: 'Перенести', btnText: '#fff' },
    FILE: { color: '#60a5fa', bg: 'rgba(96,165,250,0.15)', icon: 'ti-file', title: 'Запустить копирование файлов?', modeName: 'Файлы по типу',
      body: `скопирует <b style="color:#60a5fa;">только файлы по маске</b> в приёмник. Остальное не трогается.`,
      btn: 'Запустить', btnText: '#0d1117' }
  };
  const c = cfg[mode] || cfg.COPY;
  const borderStyle = (mode === 'MOVE') ? 'border:0.5px solid rgba(239,68,68,0.35);' : 'border:0.5px solid var(--border);';

  let modal = document.getElementById('plRunConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'plRunConfirmModal';
    modal.className = 'pl-modal-overlay';
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="pl-confirm" style="${borderStyle}">
      <div class="pl-confirm-head">
        <div class="pl-confirm-icon" style="background:${c.bg};"><i class="ti ${c.icon}" style="color:${c.color};" aria-hidden="true"></i></div>
        <div class="pl-confirm-title">${c.title}</div>
      </div>
      <div class="pl-confirm-body">План <b>${plEsc(planName)}</b> ${c.body}</div>
      <div class="pl-confirm-actions">
        <button class="pl-confirm-cancel" onclick="plCloseRunConfirm()">Отмена</button>
        <button class="pl-confirm-ok" style="background:${c.color};color:${c.btnText};" onclick="plCloseRunConfirm(); plRunPlanConfirmed(${planId});">${c.btn}</button>
      </div>
    </div>`;
  modal.style.display = 'flex';
  modal.onclick = (e) => { if (e.target === modal) plCloseRunConfirm(); };
}

function plCloseRunConfirm() {
  const modal = document.getElementById('plRunConfirmModal');
  if (modal) modal.style.display = 'none';
}

// ===== Разбор причины запуска: если помимо успеха есть пропущенные файлы,
// выводим это отдельной строкой-предупреждением, а не мешаем в одну фразу =====
function plSplitReason(reasonText) {
  const marker = ' Не удалось скопировать:';
  const idx = reasonText ? reasonText.indexOf(marker) : -1;
  if (idx < 0) return { main: reasonText || '', note: '' };
  return { main: reasonText.slice(0, idx).trim(), note: reasonText.slice(idx).trim() };
}
function plReasonNoteHtml(reasonText) {
  const note = plSplitReason(reasonText).note;
  return note ? `<div class="pl-reason-note"><i class="ti ti-alert-triangle" aria-hidden="true"></i> ${plEsc(note)}</div>` : '';
}
async function plRunPlanConfirmed(planId) {
  const box = document.getElementById('pl-run-result-' + planId);
  if (box) box.innerHTML = '<div class="pl-run-line info">Копирование…</div>';
  plStartProgressPoll(planId);
  try {
    const rr = await fetch('plans_api.php?path=plans/' + planId + '/run&dry=0', { method: 'POST' });
    const dr = await rr.json();
    const runs = (dr && dr.runs) ? dr.runs : [];
    if (!runs.length) { if (box) box.innerHTML = '<div class="pl-run-line warn">В плане нет заданий</div>'; return; }
    // Сводка вместо пелены из плашек. Шестнадцать зелёных строк оператор не
    // читает: ему нужно «сколько прошло» и «что требует внимания». Подробности
    // не выбрасываем - прячем под «Все N заданий», данные те же.
    // Итог рисуем из базы (plRenderRunSummary). Ответ POST /run приходит только
    // после того, как отработал ВЕСЬ план - для 25 ГБ это минуты, и всё это время
    // оператор видел бы «Копирование…». Здесь он лишь второй повод перерисовать
    // сводку: основной - завершение опроса прогресса.
    plRenderRunSummary(planId);
  } catch (e) {
    if (box) box.innerHTML = '<div class="pl-run-line err">Ошибка запуска</div>';
  }
}
// ===== Живой прогресс копирования (панель на карточке плана) =====
const plProgressTimers = {};
function plCheckActiveOnLoad(plans) {
  (plans || []).forEach(p => {
    fetch('plans_api.php?path=plans/' + p.id + '/progress')
      .then(r => r.json())
      .then(pr => { if (pr && pr.active) plStartProgressPoll(p.id); })
      .catch(() => {});
  });
}
function plTruncateFront(s, maxLen) {
  s = s || '';
  if (s.length <= maxLen) return s;
  return '…' + s.slice(s.length - maxLen);
}
function plSetRunningButtons(planId, running) {
  const runBtn = document.getElementById('pl-run-btn-' + planId);
  const stopBtn = document.getElementById('pl-stop-btn-' + planId);
  if (runBtn) { runBtn.disabled = !!running; runBtn.style.opacity = running ? '0.5' : ''; runBtn.style.cursor = running ? 'not-allowed' : ''; }
  if (stopBtn) stopBtn.style.display = running ? '' : 'none';
}
function plStartProgressPoll(planId) {
  // на всякий случай сбрасываем прежний опрос этого плана - если предыдущий
  // interval почему-то не снялся (напр. рендер один раз бросил исключение и
  // "успел" пропустить свою же очистку), новый запуск не должен блокироваться
  // навсегда молчаливой ранней проверкой "already polling"
  if (plProgressTimers[planId]) { clearInterval(plProgressTimers[planId]); delete plProgressTimers[planId]; }
  const panel = document.getElementById('pl-progress-' + planId);
  if (panel) { panel.style.display = 'block'; panel.innerHTML = '<div class="pl-progress-head"><span class="pl-progress-dot"></span><span class="pl-progress-title">Запуск…</span></div>'; }
  plSetRunningButtons(planId, true);
  // "прогрев": сразу после клика сервер ещё может не успеть зарегистрировать
  // запуск (INSERT в backup_runs происходит внутри RunJob, уже ПОСЛЕ ответа на
  // POST /run) - поэтому первые несколько тиков отсутствие active:true не
  // считаем признаком завершения и не гасим панель/опрос, иначе первый же
  // быстрый опрос гасит только что созданный интервал раньше, чем сервер
  // вообще успел стартовать задание
  let everActive = false;
  let ticks = 0;
  const WARMUP_TICKS = 5; // 5 * 2000мс = ~10 сек на регистрацию запуска
  const tick = async () => {
    ticks++;
    try {
      const res = await fetch('plans_api.php?path=plans/' + planId + '/progress');
      const p = await res.json();
      // сначала проверяем активность и, если надо, снимаем опрос - ДО рендера,
      // чтобы возможное исключение в рендере никогда не мешало корректно
      // остановить интервал по завершении копирования
      if (!p || !p.active) {
        if (!everActive && ticks < WARMUP_TICKS) return; // прогрев - молча ждём следующий тик
        clearInterval(plProgressTimers[planId]);
        delete plProgressTimers[planId];
        const el = document.getElementById('pl-progress-' + planId);
        if (el) el.style.display = 'none';
        plSetRunningButtons(planId, false);
        if (everActive) plRenderRunSummary(planId);  // копирование закончилось - показываем итог
        plcRunBadge(planId, null);  // копирование закончилось - пометку убираем
        return;
      }
      everActive = true;
      plRenderProgressPanel(planId, p);
      plcRunBadge(planId, p);  // та же информация в правой панели: она видна, когда карточка прокручена
    } catch (e) {}
  };
  tick();
  plProgressTimers[planId] = setInterval(tick, 2000);
}
function plRenderProgressPanel(planId, p) {
  const panel = document.getElementById('pl-progress-' + planId);
  if (!panel || !p || !p.active) return;
  const jobLabel = (p.job_count > 1) ? `(${p.job_index} из ${p.job_count}) ` : '';
  if (p.phase === 'scanning' || p.phase === 'starting') {
    panel.innerHTML = `<div class="pl-progress-head">
        <span class="pl-progress-dot"></span>
        <span class="pl-progress-title">Подготовка ${jobLabel}— <b>${plEsc(p.job_name || '')}</b></span>
      </div>
      <div class="pl-progress-file">сканирование источника…</div>`;
    return;
  }
  const pct = Math.max(0, Math.min(100, parseFloat(p.percent || 0)));
  const speed = parseFloat(p.speed_mbps || 0);
  const fileShort = plEsc(plTruncateFront(p.current_file || '', 64));
  panel.innerHTML = `<div class="pl-progress-head">
      <span class="pl-progress-dot"></span>
      <span class="pl-progress-title">Копирование ${jobLabel}— <b>${plEsc(p.job_name || '')}</b></span>
    </div>
    <div class="pl-progress-file" title="${plEsc(p.current_file || '')}">${fileShort || '…'}</div>
    <div class="pl-progress-bar-track"><div class="pl-progress-bar-fill" style="width:${pct}%;"></div></div>
    <div class="pl-log-metrics">
      <span class="pl-metric"><i class="ti ti-percentage" aria-hidden="true"></i> ${pct.toFixed(1)}%</span>
      <span class="pl-metric"><i class="ti ti-files" aria-hidden="true"></i> ${p.files_copied || 0}${p.files_total ? ' / ' + p.files_total : ''}</span>
      <span class="pl-metric"><i class="ti ti-database" aria-hidden="true"></i> ${plFmtSize(p.bytes_copied)}${p.bytes_total ? ' / ' + plFmtSize(p.bytes_total) : ''}</span>
      <span class="pl-metric"><i class="ti ti-gauge" aria-hidden="true"></i> ${speed > 0 ? speed.toFixed(1) + ' МБ/с' : '—'}</span>
      <span class="pl-metric"><i class="ti ti-clock" aria-hidden="true"></i> ${plFmtDur(p.elapsed_sec)}</span>
    </div>`;
}
function plStopPlanRun(planId) {
  plShowStopConfirm(planId);
}
function plShowStopConfirm(planId) {
  // то же оформление, что и у окна подтверждения запуска (plShowRunConfirm) -
  // переиспользуем существующие классы .pl-modal-overlay/.pl-confirm-*, новых
  // стилей не требуется
  let modal = document.getElementById('plStopConfirmModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'plStopConfirmModal';
    modal.className = 'pl-modal-overlay';
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="pl-confirm" style="border:0.5px solid rgba(239,68,68,0.35);">
      <div class="pl-confirm-head">
        <div class="pl-confirm-icon" style="background:rgba(239,68,68,0.15);"><i class="ti ti-player-stop" style="color:#ef4444;" aria-hidden="true"></i></div>
        <div class="pl-confirm-title">Остановить копирование?</div>
      </div>
      <div class="pl-confirm-body">Текущий файл будет прерван недокопированным.</div>
      <div class="pl-confirm-actions">
        <button class="pl-confirm-cancel" onclick="plCloseStopConfirm()">Отмена</button>
        <button class="pl-confirm-ok" style="background:#ef4444;color:#fff;" onclick="plCloseStopConfirm(); plStopPlanRunConfirmed(${planId});">Остановить</button>
      </div>
    </div>`;
  modal.style.display = 'flex';
  modal.onclick = (e) => { if (e.target === modal) plCloseStopConfirm(); };
}
function plCloseStopConfirm() {
  const modal = document.getElementById('plStopConfirmModal');
  if (modal) modal.style.display = 'none';
}
function plStopPlanRunConfirmed(planId) {
  fetch('plans_api.php?path=plans/' + planId + '/stop', { method: 'POST' }).catch(() => {});
}

function plModeDesc() {
  const el = document.getElementById('plModeDesc');
  if (!el) return;
  const mode = document.getElementById('plMode').value;
  const descs = {
    MIRROR: { cls: 'warn', icon: 'ti-alert-triangle', short: 'Удаляет в приёмнике файлы, которых нет в источнике.', full: 'Делает точную копию: приёмник = источник. <b>Файлы, которых нет в источнике, удаляются из приёмника.</b> Подходит для полной синхронизации. Осторожно с путями — при ошибке сотрёт данные в цели.' },
    COPY: { cls: 'ok', icon: 'ti-circle-check', short: 'Ничего не удаляет — только добавляет и обновляет.', full: 'Копирует всё содержимое с подпапками. <b>Ничего не удаляет</b> — только добавляет и обновляет. Самый безопасный режим.' },
    MOVE: { cls: 'err', icon: 'ti-alert-octagon', short: 'Копирует в приёмник и удаляет из источника.', full: 'Переносит файлы: копирует в приёмник и <b>удаляет из источника</b>. Источник опустеет. Используйте, только если данные нужно именно переместить.' },
    FILE: { cls: 'info', icon: 'ti-file', short: 'Копирует только файлы по маске (например *.bak).', full: 'Копирует только определённые файлы — по типу (расширению) или имени. Укажите ниже, какие именно (например все <b>*.bak</b> или конкретный файл). Остальное не трогается.' }
  };
  const d = descs[mode] || descs.COPY;
  el.className = 'pl-mode-hint pop-' + d.cls;
  el.innerHTML = `<div class="pl-mode-line"><i class="ti ${d.icon}" aria-hidden="true"></i><span>${d.short}</span><a class="pl-mode-more" onclick="plToggleModeMore(event)">подробнее</a></div><div class="pl-mode-full" style="display:none">${d.full}</div>`;
  const maskWrap = document.getElementById('plMaskWrap');
  if (maskWrap) maskWrap.style.display = (mode === 'FILE') ? 'block' : 'none';
}
function plToggleModeMore(e) {
  if (e) e.preventDefault();
  const el = document.getElementById('plModeDesc');
  if (!el) return;
  const full = el.querySelector('.pl-mode-full');
  const more = el.querySelector('.pl-mode-more');
  if (!full) return;
  const open = full.style.display === 'none';
  full.style.display = open ? 'block' : 'none';
  if (more) more.textContent = open ? 'свернуть' : 'подробнее';
}
let plPlansCache = [];
async function plShowPlanLogs(planId) {
  const plan = plPlansCache.find(p => p.id === planId);
  const planName = plan ? plan.name : ('план #' + planId);
  // модалка со списком запусков плана по датам
  let modal = document.getElementById('plLogsModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'plLogsModal';
    modal.className = 'pl-modal-overlay';
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="pl-modal">
      <div class="pl-modal-head">
        <div class="pl-modal-title"><i class="ti ti-history" aria-hidden="true"></i> Логи запусков — ${plEsc(planName)}</div>
        <button class="pl-modal-close" aria-label="Закрыть" onclick="plCloseLogsModal()"><i class="ti ti-x" aria-hidden="true"></i></button>
      </div>
      <div class="pl-modal-body" id="plLogsBody"><div class="empty-hint">Загрузка…</div></div>
    </div>`;
  modal.style.display = 'flex';
  // закрытие по клику на фон
  modal.onclick = (e) => { if (e.target === modal) plCloseLogsModal(); };

  try {
    // получить задания плана, затем их запуски
    const rj = await fetch('plans_api.php?path=jobs&plan_id=' + planId);
    const dj = await rj.json();
    const jobs = (dj && dj.jobs) ? dj.jobs : [];
    let allRuns = [];
    for (const job of jobs) {
      const rr = await fetch('plans_api.php?path=runs&job_id=' + job.id);
      const dr = await rr.json();
      if (dr && dr.runs) allRuns = allRuns.concat(dr.runs);
    }
    allRuns.sort((a, b) => (b.started_at || '').localeCompare(a.started_at || ''));
    const body = document.getElementById('plLogsBody');
    if (!allRuns.length) { body.innerHTML = '<div class="empty-hint">Запусков ещё не было</div>'; return; }
    // группируем по batch_id (один запуск плана = одна карточка, даже если заданий несколько);
    // у старых запусков (до появления batch_id) группа по одному - id самого запуска
    const groups = [];
    const byKey = {};
    allRuns.forEach(r => {
      const key = r.batch_id || ('run-' + r.id);
      if (!byKey[key]) { byKey[key] = { runs: [] }; groups.push(byKey[key]); }
      byKey[key].runs.push(r);
    });
    body.innerHTML = groups.map(g => plBatchRowHtml(g.runs)).join('');
  } catch (e) {
    const body = document.getElementById('plLogsBody');
    if (body) body.innerHTML = '<div class="empty-hint">Не удалось загрузить логи</div>';
  }
}
const plBatchRunsCache = {};
// Сколько заданий пакета показывать в свёрнутом виде.
const PLB_VISIBLE = 3;
const plBatchExpanded = {};

function plBatchToggleJobs(batchKey) {
  // Никаких перерисовок списка: карточка живёт и в «Истории», и в модалке
  // «Логи запусков». Первая версия этой функции дёргала перерисовку по
  // глобальным переменным вкладки, одной из которых не существует - обращение
  // к необъявленной переменной валило обработчик молча, и кнопка «показать
  // остальные» не работала. Теперь только переключение класса на таблице:
  // все строки уже отрендерены, лишние скрыты CSS.
  const tbl = document.getElementById('plb-tbl-' + batchKey);
  const btn = document.getElementById('plb-more-' + batchKey);
  if (!tbl) return;
  const open = tbl.classList.toggle('plb-open');
  if (btn) btn.textContent = open ? (btn.dataset.less || 'свернуть задания')
                                  : (btn.dataset.more || 'показать остальные');
}

// Задание "с замечанием": честная ошибка, предупреждение, либо частичный сбой -
// по правилу от 27.08 (грабля 57) он сохраняется со статусом success, поэтому
// ни под один прежний фильтр не попадал и терялся в списке.
// Лог одного задания, раскрывается под его строкой. Путь и формат ответа те
// же, что у plToggleLogRow в модалке ({found, log}), скачивание переиспользует
// готовый plDownloadLogDirect - второй способ качать лог не нужен.
async function plJobLogToggle(runId, num) {
  const row = document.getElementById('plb-logrow-' + runId);
  const btn = document.getElementById('plb-logbtn-' + runId);
  if (!row) return;
  if (row.style.display !== 'none') {
    row.style.display = 'none';
    if (btn) btn.classList.remove('on');
    return;
  }
  row.style.display = '';
  if (btn) btn.classList.add('on');
  const box = document.getElementById('plb-logbox-' + runId);
  if (!box || box.dataset.loaded === '1') return;
  box.innerHTML = '<div class="plb-loghint">Загрузка лога…</div>';
  try {
    const res = await fetch('plans_api.php?path=runs/' + runId + '/log');
    const d = await res.json();
    if (d.found && d.log) {
      box.innerHTML = `<div class="plb-logbar"><b>Задание ${num}</b> · лог запуска #${runId}` +
        `<button type="button" class="plb-dl" onclick="plDownloadLogDirect(${runId})">скачать</button></div>` +
        '<pre class="plb-logpre">' + plLogHighlight(plEsc(d.log)) + '</pre>';
      box.dataset.loaded = '1';
    } else {
      box.innerHTML = '<div class="plb-loghint">Лог не найден</div>';
    }
  } catch (e) {
    console.error('plJobLogToggle', e);
    box.innerHTML = '<div class="plb-loghint">Не удалось загрузить лог</div>';
  }
}

function plRunProblem(r) {
  const st = r.status || 'error';
  if (st === 'error' || st === 'warning') return true;
  if (Number(r.files_failed) > 0) return true;
  return /не удалось скопировать/i.test(String(r.reason || ''));
}

// Ячейка "Замечание": у проблемных - текст примечания янтарным, у остальных -
// хвост причины без слова "Готово." и без "скопировано файлов: N"
// (это число и так стоит в своей колонке).
function plRunNoteHtml(r, bad) {
  const parts = plSplitReason(r.reason) || {};
  if (bad) {
    const note = (parts.note || '').trim();
    const txt = note || (parts.main || '').trim() || 'см. подробный лог';
    return `<span class="plb-note">${plEsc(txt)}</span>`;
  }
  let main = (parts.main || '').trim();
  main = main.replace(/^Готово\.\s*/i, '').replace(/^скопировано файлов:\s*\d+[,.]?\s*/i, '');
  main = main.replace(/^\s*[,.]\s*/, '').trim();
  return main ? `<span class="plb-note-dim">${plEsc(main)}</span>` : '';
}

/* Разбор столбца времени "2026-09-02 06:07:44+05" -> миллисекунды.
   Смещение зоны игнорируем: все запуски одного пакета в одной зоне, а нужна
   только разница между ними. */
function plParseTs(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})[ T](\d{2}):(\d{2}):(\d{2})/.exec(s || '');
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime();
}
/* Сколько шёл ВЕСЬ пакет: от старта первого задания до финиша последнего.
   Задания в плане выполняются строго по очереди (проверено 02.09.2026 по
   backup_runs: каждое следующее стартует в секунду завершения предыдущего),
   поэтому размах по времени и есть длительность плана. Если finished_at не
   пришёл - достраиваем конец из длительности последнего задания. */
function plBatchSpanSec(runs) {
  if (!runs.length) return 0;
  const last = runs[runs.length - 1];
  const a = plParseTs(runs[0].started_at);
  if (a === null) return 0;
  let end = plParseTs(last.finished_at);
  // Пакет ещё идёт — конца нет, считаем «сколько идёт прямо сейчас».
  if (end === null && (last.status || '') === 'running') end = Date.now();
  if (end === null) {
    const s = plParseTs(last.started_at);
    if (s === null) return 0;
    end = s + (last.duration_sec || 0) * 1000;
  }
  const sec = Math.round((end - a) / 1000);
  return sec > 0 ? sec : 0;
}
function plBatchRowHtml(runs, showPlan) {
  // Задания внутри пакета показываем в порядке ВЫПОЛНЕНИЯ. Запуски приходят
  // «сначала новые», и без этой сортировки номер 1 доставался последнему
  // заданию плана: 02.09 план из трёх заданий (6462 / 13 / 2 файла) в
  // интерфейсе выглядел задом наперёд.
  runs = runs.slice().sort((a, b) =>
    ((a.started_at || '').localeCompare(b.started_at || '')) || ((a.id || 0) - (b.id || 0)));
  const first = runs[0];
  const anyErr = runs.some(r => (r.status || 'error') === 'error');
  const anyWarn = runs.some(r => (r.status || 'error') === 'warning');
  // Служба пишет статус 'running' на время копирования и 'stopped' при
  // остановке оператором. Раньше интерфейс о них не знал: подпись строки
  // сваливалась в последнюю ветку и идущее задание показывалось как «ошибка».
  const anyRun = runs.some(r => (r.status || '') === 'running');
  const overall = anyErr ? 'error' : (anyRun ? 'running' : (anyWarn ? 'warning' : 'success'));
  const dotColor = overall === 'success' ? 'var(--green)'
    : (overall === 'running' ? 'var(--blue,#5eb3ff)'
    : (overall === 'warning' ? 'var(--amber,#f59e0b)' : 'var(--red)'));
  const stLabel = overall === 'success' ? 'успешно'
    : (overall === 'running' ? 'идёт'
    : (overall === 'warning' ? 'предупреждение' : 'ошибка'));
  const dry = first.dry_run ? ' <span class="hist-dry">тест</span>' : '';
  // название плана показываем только во вкладке "История" (showPlan=true) -
  // в модалке "Логи запусков" план и так один, дублировать не нужно
  const planHtml = showPlan ? `<div class="pl-batch-plan"><i class="ti ti-clipboard-list" aria-hidden="true"></i> ${plEsc(first.plan_name || '')}</div>` : '';
  let totalBytes = 0, totalFiles = 0, sumDur = 0;
  runs.forEach(r => {
    totalBytes += (r.bytes_copied || 0);
    totalFiles += (r.files_copied ?? r.files_total ?? 0);
    sumDur += (r.duration_sec || 0);
  });
  // Показываем, сколько план шёл целиком. Раньше бралось самое долгое задание:
  // пакет 02.09 из трёх заданий показывал «26 мин 51 сек» при реальных 40 мин.
  // duration_sec в базе не равен разнице времён (туда пишется время robocopy),
  // поэтому он только запасной вариант.
  const batchDur = plBatchSpanSec(runs) || sumDur;
  let metrics = `<span class="pl-metric"><i class="ti ti-copy" aria-hidden="true"></i> ${runs.length} задани${runs.length === 1 ? 'е' : 'й'}</span>`;
  metrics += `<span class="pl-metric"><i class="ti ti-files" aria-hidden="true"></i> ${totalFiles}</span>`;
  if (totalBytes > 0) metrics += `<span class="pl-metric"><i class="ti ti-database" aria-hidden="true"></i> ${plFmtSize(totalBytes)}</span>`;
  metrics += `<span class="pl-metric" title="Сколько шёл весь план: от старта первого задания до финиша последнего"><i class="ti ti-clock" aria-hidden="true"></i> ${plFmtDur(batchDur)}</span>`;
  // ключ группы - используем как кеш данных заданий (нужны при сборке общего
  // лога по клику, без повторного запроса к серверу) и как id блока с логом
  const batchKey = first.batch_id || ('run-' + first.id);
  plBatchRunsCache[batchKey] = runs;
  // Свёрнуто видны первые PLB_VISIBLE заданий ПЛЮС все проблемные, даже если
  // они в конце: иначе «не удалось скопировать» у десятого задания из
  // одиннадцати не видно, пока карточку не раскроешь.
  // Рендерим ВСЕ строки сразу, лишние скрываем классом - раскрытие тогда не
  // требует перерисовки списка и работает одинаково в «Истории» и в модалке.
  const problemIdx = [];
  runs.forEach((r, i) => { if (plRunProblem(r)) problemIdx.push(i); });
  const vis = {};
  for (let i = 0; i < PLB_VISIBLE && i < runs.length; i++) vis[i] = true;
  problemIdx.forEach(i => { vis[i] = true; });
  const hidden = runs.length - Object.keys(vis).length;

  const rowsHtml = runs.map((r, i) => {
    const st = r.status || 'error';
    const bad = plRunProblem(r);
    const label = st === 'success' ? 'успешно'
      : (st === 'warning' ? 'предупреждение'
      : (st === 'running' ? 'идёт'
      : (st === 'stopped' ? 'остановлено' : 'ошибка')));
    const rColor = st === 'success' ? 'var(--green)'
      : (st === 'warning' ? 'var(--amber,#f59e0b)'
      : (st === 'running' ? 'var(--blue,#5eb3ff)'
      : (st === 'stopped' ? 'var(--text-muted)' : 'var(--red)')));
    const cls = (bad ? 'plb-bad' : '') + (vis[i] ? '' : ' plb-hid');
    const jobTitle = plEsc(plRunTitle(r));  // «Задание 8» само по себе ничего не говорит
    // Лог КОНКРЕТНОГО задания: иконка в строке. Общий лог на пакет остаётся,
    // но раньше, чтобы посмотреть одно проблемное задание из десяти, надо было
    // открыть склеенный лог и искать в нём нужный кусок.
    const logBtn = r.id
      ? `<button type="button" class="plb-act" id="plb-logbtn-${r.id}" title="Лог задания ${i + 1}" onclick="plJobLogToggle(${r.id}, ${i + 1})"><i class="ti ti-file-text" aria-hidden="true"></i></button>`
      : '';
    // Строка с логом наследует plb-hid: при сворачивании открытый лог скрытого
    // задания не должен остаться висеть на экране.
    const logRow = r.id
      ? `<tr class="plb-logrow${vis[i] ? '' : ' plb-hid'}" id="plb-logrow-${r.id}" style="display:none;">
      <td colspan="6"><div id="plb-logbox-${r.id}"></div></td>
    </tr>`
      : '';
    return `<tr class="${cls}">
      <td><span class="plb-num ${bad ? 'bad' : ''}">${i + 1}</span></td>
      <td class="plb-job-cell" title="${jobTitle}">${jobTitle}</td>
      <td style="color:${rColor};">${label}</td>
      <td>${r.files_copied ?? r.files_total ?? 0}</td>
      <td class="plb-note-cell">${plRunNoteHtml(r, bad)}</td>
      <td class="plb-act-cell">${logBtn}</td>
    </tr>${logRow}`;
  }).join('');

  const moreRow = hidden > 0
    ? `<tr class="plb-more-row"><td colspan="6"><button type="button" class="plb-more" id="plb-more-${batchKey}" data-more="показать остальные ${hidden}" data-less="свернуть задания" onclick="plBatchToggleJobs('${batchKey}')">показать остальные ${hidden}</button></td></tr>`
    : '';

  const jobsHtml = `<table class="plb-tbl" id="plb-tbl-${batchKey}">
      <thead><tr><th class="plb-th-num">№</th><th class="plb-th-job">Задание</th><th>Результат</th><th class="plb-th-files" title="Сколько файлов реально скопировано в этот раз. Ноль означает, что с прошлого запуска ничего не изменилось.">Скопировано</th><th>Замечание</th><th class="plb-th-act"></th></tr></thead>
      <tbody>${rowsHtml}${moreRow}</tbody>
    </table>`;
  // один общий лог на весь пакет заданий вместо отдельной кнопки на каждое -
  // оператору неудобно кликать по N одинаково выглядящим кнопкам
  const actions = `<button class="pl-log-btn" onclick="plToggleCombinedLog('${batchKey}')"><i class="ti ti-file-text" aria-hidden="true"></i> Показать общий лог</button> <button class="pl-log-btn" onclick="plDownloadCombinedLog('${batchKey}')"><i class="ti ti-download" aria-hidden="true"></i> Скачать общий лог</button>`;
  const logsExpand = `<div id="pl-modal-log-${batchKey}" class="pl-log-expand" style="display:none;"></div>`;
  const problemChip = problemIdx.length
    ? `<span class="plb-chip" title="Задания с ошибкой, предупреждением или частично не скопированными файлами">⚠ замечания: ${problemIdx.length}</span>`
    : '';
  return `<div class="pl-batch-card">
    <div class="plb-head">
      <div class="plb-head-left">
        ${planHtml}
        <div class="pl-batch-date"><i class="ti ti-clock" aria-hidden="true"></i> ${plEsc(plFmtDT(first.started_at))}${dry}</div>
        <div class="pl-batch-metrics">${metrics}</div>
      </div>
      <div class="plb-head-right">
        <div class="pl-batch-status" style="color:${dotColor};">${stLabel}</div>
        ${problemChip}
      </div>
    </div>
    ${jobsHtml}
    <div class="pl-batch-actions">${actions}</div>
    ${logsExpand}
  </div>`;
}
async function plBuildCombinedLog(batchKey) {
  const runs = await plBatchRunsFetch(batchKey);
  const sep = '='.repeat(60);
  const parts = [];
  for (let i = 0; i < runs.length; i++) {
    const r = runs[i];
    const st = r.status || 'error';
    const label = st === 'success' ? 'успешно' : (st === 'warning' ? 'предупреждение' : (st === 'stopped' ? 'остановлено оператором' : 'ошибка'));
    let text = '(нет данных о запуске)';
    if (r.id) {
      try {
        const res = await fetch('plans_api.php?path=runs/' + r.id + '/log');
        const d = await res.json();
        text = (d && d.found && d.log) ? d.log : '(лог не найден)';
      } catch (e) {
        text = '(не удалось загрузить лог)';
      }
    }
    // Имя задания: своего названия у заданий нет (при создании ставится имя
    // плана), поэтому в шапке шестнадцать раз подряд стояло «FILESERVER46».
    // Берём последний сегмент источника - «Департамент Альтаир» говорит
    // оператору сразу, о каком задании речь.
    const name = plRunTitle(r);
    // «файлов: 0» читалось как «ничего не скопировалось, что-то не так», хотя ноль
    // там законный: с прошлого раза ничего не изменилось. Показываем оба числа.
    const copied = Number(r.files_copied || 0);
    const totalF = Number(r.files_total || 0);
    parts.push(sep + '\n' + 'Задание ' + (i + 1) + ' из ' + runs.length + ' — ' + name + '\n' +
      plFmtDT(r.started_at) + ' · ' + label + ' · скопировано: ' + copied + ' из ' + totalF + '\n' +
      sep + '\n\n' + text);
  }
  return parts.join('\n\n\n');
}
async function plToggleCombinedLog(batchKey) {
  const box = document.getElementById('pl-modal-log-' + batchKey);
  if (!box) return;
  if (box.style.display === 'block') { box.style.display = 'none'; return; }
  box.style.display = 'block';
  box.innerHTML = '<div class="empty-hint" style="padding:8px 0;">Загрузка логов…</div>';
  const combined = await plBuildCombinedLog(batchKey);
  box.innerHTML = '<pre class="pl-log-pre">' + plLogHighlight(plEsc(combined)) + '</pre>';
}
// PL-DL-V1 (26.10.2026): приложение Backup Center не показывает панель загрузок — после скачивания лога
// подтверждаем сами: нажатая кнопка на 3 с «✓ Скачано» и всплывающая строка с именем файла внизу справа.
function plDlConfirm(fn) {
  const btn = document.activeElement && document.activeElement.tagName === 'BUTTON' ? document.activeElement : null;
  if (btn && !btn._dlOrig) {
    btn._dlOrig = btn.innerHTML;
    btn.innerHTML = btn.textContent.trim() ? '<i class="ti ti-check" aria-hidden="true"></i> Скачано' : '<i class="ti ti-check" aria-hidden="true"></i>';
    btn.classList.add('pl-dl-done');
    setTimeout(() => { btn.innerHTML = btn._dlOrig; btn._dlOrig = null; btn.classList.remove('pl-dl-done'); }, 3000);
  }
  let t = document.getElementById('plDlToast');
  if (!t) { t = document.createElement('div'); t.id = 'plDlToast'; t.className = 'pl-dl-toast'; document.body.appendChild(t); }
  t.innerHTML = '<i class="ti ti-circle-check" aria-hidden="true"></i> Лог сохранён: <b>' + plEsc(fn) + '</b> — в папке «Загрузки»';
  t.classList.add('show'); clearTimeout(t._t); t._t = setTimeout(() => t.classList.remove('show'), 6000);
}
async function plDownloadCombinedLog(batchKey) {
  const combined = await plBuildCombinedLog(batchKey);
  const blob = new Blob([combined], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'backup_log_batch_' + String(batchKey).replace(/[^a-zA-Z0-9_-]/g, '_') + '.txt';
  document.body.appendChild(a);
  a.click();
  plDlConfirm(a.download);
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

let plStatsPeriod = 'month';

async function plRenderStats() {
  const box = document.getElementById('plStats');
  if (!box) return;
  box.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  try {
    const res = await fetch('plans_api.php?path=stats&period=' + plStatsPeriod);
    const d = await res.json();
    const s = d.summary || {};
    const byDay = d.by_day || [];
    const top = d.top_plans || [];
    const plabel = d.period_label || 'за 30 дней';

    // фильтр периода (как в истории)
    const per = [['today', 'Сегодня'], ['week', 'Неделя'], ['month', 'Месяц'], ['all', 'Всё время']];
    const perBtns = per.map(([v, l]) => `<button class="hist-tab-btn ${plStatsPeriod === v ? 'active' : ''}" onclick="plStatsSetPeriod('${v}')">${l}</button>`).join('');
    let html = `<div class="hist-filters"><div class="hist-filter-line"><i class="ti ti-calendar-time hist-filter-ic" aria-hidden="true"></i>${perBtns}</div></div>`;

    // сводка
    const okErr = `${s.ok_runs || 0} успешно${s.err_runs ? ' · ' + s.err_runs + ' с ошибкой' : ''}`;
    html += `<div class="stats-summary">
      ${plStatCard('ti-database', '#60a5fa', 'Всего скопировано', plFmtSize(s.total_bytes), plabel)}
      ${plStatCard('ti-player-play', '#22c55e', 'Запусков', (s.runs || 0), okErr)}
      ${plStatCard('ti-gauge', '#f59e0b', 'Средняя скорость', (s.avg_speed || 0) + ' МБ/с', 'пик ' + (s.max_speed || 0) + ' МБ/с')}
      ${plStatCard('ti-clock', '#c084fc', 'Общее время', plFmtDur(s.total_dur), 'копирования')}
    </div>`;

    if (byDay.length) {
      html += `<div class="stats-panel"><div class="stats-panel-title"><i class="ti ti-chart-bar" style="color:#60a5fa" aria-hidden="true"></i> Объём копирования по дням</div>${plBarChart(byDay)}</div>`;
    }
    html += '<div class="stats-row">';
    if (byDay.length) {
      html += `<div class="stats-panel"><div class="stats-panel-title"><i class="ti ti-activity" style="color:#f59e0b" aria-hidden="true"></i> Скорость сети (МБ/с)</div>${plLineChart(byDay)}</div>`;
    }
    if (top.length) {
      html += `<div class="stats-panel"><div class="stats-panel-title"><i class="ti ti-trophy" style="color:#c084fc" aria-hidden="true"></i> Топ планов по объёму</div>${plTopPlans(top)}</div>`;
    }
    html += '</div>';

    if (!byDay.length && !top.length) {
      html += '<div class="empty-hint">За выбранный период нет данных о копировании.</div>';
    }
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<div class="empty-hint">Не удалось загрузить статистику</div>';
  }
}

function plStatsSetPeriod(p) { plStatsPeriod = p; plRenderStats(); }

function plStatCard(icon, color, label, value, sub) {
  return `<div class="stat-card">
    <div class="stat-label"><i class="ti ${icon}" style="color:${color}" aria-hidden="true"></i> ${label}</div>
    <div class="stat-value">${value}</div>
    <div class="stat-sub">${sub}</div>
  </div>`;
}

function plBarChart(days) {
  const max = Math.max(...days.map(d => d.bytes), 1);
  const w = 640, h = 160, n = days.length;
  const bw = Math.min(40, (w - 20) / n - 8);
  const gap = ((w - 20) - bw * n) / Math.max(n, 1);
  let bars = '', labels = '';
  days.forEach((d, i) => {
    const bh = Math.max(2, (d.bytes / max) * 110);
    const x = 10 + i * (bw + gap);
    const y = 130 - bh;
    const color = d.bytes === max ? '#3b82f6' : '#60a5fa';
    bars += `<rect x="${x}" y="${y}" width="${bw}" height="${bh}" rx="3" fill="${color}"><title>${d.day}: ${plFmtSize(d.bytes)}</title></rect>`;
    if (i === 0 || i === n - 1 || i === Math.floor(n / 2)) {
      labels += `<text x="${x}" y="148" fill="#64748b" font-size="9">${d.day.slice(5)}</text>`;
    }
  });
  return `<svg viewBox="0 0 ${w} 160" style="width:100%;height:auto;" xmlns="http://www.w3.org/2000/svg">
    <line x1="0" y1="130" x2="${w}" y2="130" stroke="rgba(148,163,184,0.2)" stroke-width="1"/>
    ${bars}${labels}
  </svg>`;
}

function plLineChart(days) {
  const max = Math.max(...days.map(d => parseFloat(d.speed) || 0), 1);
  const w = 400, h = 140, n = days.length;
  const step = n > 1 ? w / (n - 1) : w;
  const pts = days.map((d, i) => {
    const x = i * step;
    const y = 115 - (parseFloat(d.speed) / max) * 95;
    return `${x.toFixed(0)},${y.toFixed(0)}`;
  }).join(' ');
  const area = pts + ` ${w},115 0,115`;
  return `<svg viewBox="0 0 ${w} 140" style="width:100%;height:auto;" xmlns="http://www.w3.org/2000/svg">
    <line x1="0" y1="115" x2="${w}" y2="115" stroke="rgba(148,163,184,0.2)" stroke-width="1"/>
    <defs><linearGradient id="spgrad" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#f59e0b" stop-opacity="0"/></linearGradient></defs>
    <polygon points="${area}" fill="url(#spgrad)" opacity="0.15"/>
    <polyline points="${pts}" fill="none" stroke="#f59e0b" stroke-width="2"/>
  </svg>`;
}

function plTopPlans(top) {
  const max = Math.max(...top.map(t => t.bytes), 1);
  const colors = ['#60a5fa', '#22c55e', '#f59e0b', '#c084fc', '#ef4444', '#14b8a6'];
  return '<div class="top-plans">' + top.map((t, i) => {
    const pct = Math.round((t.bytes / max) * 100);
    return `<div class="top-plan">
      <div class="top-plan-head"><span>${plEsc(t.name)}</span><span class="top-plan-val">${plFmtSize(t.bytes)}</span></div>
      <div class="top-plan-bar"><div style="width:${pct}%;background:${colors[i % colors.length]};"></div></div>
    </div>`;
  }).join('') + '</div>';
}

function plFmtSize(bytes) {
  bytes = bytes || 0;
  if (bytes <= 0) return '—';
  const u = ['Б', 'КБ', 'МБ', 'ГБ', 'ТБ'];
  let i = 0, v = bytes;
  while (v >= 1024 && i < u.length - 1) { v /= 1024; i++; }
  return v.toFixed(v >= 10 || i === 0 ? 0 : 1) + ' ' + u[i];
}

function plFmtDur(sec) {
  sec = sec || 0;
  if (sec < 60) return sec + ' сек';
  const m = Math.floor(sec / 60), s = sec % 60;
  if (m < 60) return m + ' мин ' + (s ? s + ' сек' : '');
  const h = Math.floor(m / 60);
  return h + ' ч ' + (m % 60) + ' мин';
}

function plLogRowHtml(r) {
  const st = r.status || 'error';
  const dotColor = st === 'success' ? 'var(--green)' : (st === 'warning' ? 'var(--amber,#f59e0b)' : 'var(--red)');
  const stLabel = st === 'success' ? 'успешно' : (st === 'warning' ? 'предупреждение' : 'ошибка');
  const reasonMainC = plSplitReason(r.reason).main;
  const reason = reasonMainC ? plEsc(reasonMainC) : '';
  const reasonNoteHtmlC = plReasonNoteHtml(r.reason);
  const dry = r.dry_run ? ' <span class="hist-dry">тест</span>' : '';
  const bytes = r.bytes_copied || 0;
  const speed = parseFloat(r.speed_mbps || 0);
  let metrics = `<span class="pl-metric"><i class="ti ti-files" aria-hidden="true"></i> ${r.files_copied ?? r.files_total ?? 0}</span>`;
  if (bytes > 0) metrics += `<span class="pl-metric"><i class="ti ti-database" aria-hidden="true"></i> ${plFmtSize(bytes)}</span>`;
  metrics += `<span class="pl-metric"><i class="ti ti-gauge" aria-hidden="true"></i> ${plSpeedText(r.speed_mbps, r.bytes_copied, r.duration_sec)}</span>`;
  metrics += `<span class="pl-metric"><i class="ti ti-clock" aria-hidden="true"></i> ${plFmtDur(r.duration_sec)}</span>`;
  const logBtn = r.id ? `<button class="pl-log-btn" onclick="plToggleLogRow(${r.id})"><i class="ti ti-file-text" aria-hidden="true"></i> Подробный лог</button> <button class="pl-log-btn" onclick="plDownloadLogDirect(${r.id})"><i class="ti ti-download" aria-hidden="true"></i> Скачать лог</button>` : '';
  return `<div class="pl-log-row">
    <div class="pl-log-row-head">
      <div class="pl-log-dot" style="background:${dotColor};"></div>
      <div class="pl-log-info">
        <div class="pl-log-date">${plEsc(plFmtDT(r.started_at))}${dry} <span class="pl-log-st" style="color:${dotColor};">${stLabel}</span></div>
        <div class="pl-log-metrics">${metrics}</div>
        ${reason ? `<div class="pl-log-reason-line">${reason}</div>` : ''}
        ${reasonNoteHtmlC}
      </div>
    </div>
    <div class="pl-log-actions-row">${logBtn}</div>
    <div id="pl-modal-log-${r.id}" class="pl-log-expand" style="display:none;"></div>
  </div>`;
}

async function plToggleLogRow(runId) {
  const box = document.getElementById('pl-modal-log-' + runId);
  if (!box) return;
  if (box.style.display === 'block') { box.style.display = 'none'; return; }
  box.style.display = 'block';
  box.innerHTML = '<div class="empty-hint" style="padding:8px 0;">Загрузка лога…</div>';
  try {
    const res = await fetch('plans_api.php?path=runs/' + runId + '/log');
    const d = await res.json();
    if (d.found && d.log) {
      box.innerHTML = `<pre class="pl-log-pre" id="pl-logtext-${runId}">${plEsc(d.log)}</pre>`;
    } else {
      box.innerHTML = '<div class="empty-hint" style="padding:8px 0;">Лог не найден</div>';
    }
  } catch (e) {
    box.innerHTML = '<div class="empty-hint" style="padding:8px 0;">Не удалось загрузить лог</div>';
  }
}

async function plDownloadLogDirect(runId) {
  try {
    const res = await fetch('plans_api.php?path=runs/' + runId + '/log');
    const d = await res.json();
    if (!d.found || !d.log) { alert('Лог не найден'); return; }
    const blob = new Blob([d.log], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'backup_log_run_' + runId + '.txt';
    document.body.appendChild(a);
    a.click();
    plDlConfirm(a.download);
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  } catch (e) {
    alert('Не удалось скачать лог');
  }
}

function plDownloadLog(runId) {
  const pre = document.getElementById('pl-logtext-' + runId);
  if (!pre) return;
  const text = pre.textContent || '';
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'backup_log_run_' + runId + '.txt';
  document.body.appendChild(a);
  a.click();
  plDlConfirm(a.download);
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function plCloseLogsModal() {
  const modal = document.getElementById('plLogsModal');
  if (modal) modal.style.display = 'none';
}

async function plShowLog(runId) {
  const box = document.getElementById('pl-log-' + runId);
  if (!box) return;
  if (box.style.display === 'block') { box.style.display = 'none'; return; }
  box.style.display = 'block';
  box.innerHTML = '<div class="pl-run-line info">Загрузка лога…</div>';
  try {
    const res = await fetch('plans_api.php?path=runs/' + runId + '/log');
    const d = await res.json();
    if (d.found && d.log) {
      box.innerHTML = '<pre class="pl-log-pre">' + plEsc(d.log) + '</pre>';
    } else {
      box.innerHTML = '<div class="pl-run-line warn">Лог не найден</div>';
    }
  } catch (e) {
    box.innerHTML = '<div class="pl-run-line err">Не удалось загрузить лог</div>';
  }
}

// «Сегодня» по умолчанию: при входе в историю нужна сегодняшняя картина.
// Период намеренно не сохраняется между открытиями - иначе после просмотра
// «Все» портал снова открывался бы с «Все» (в отличие от размера страницы,
// который оператор просил запоминать).
let plHistPeriod = 'today';
let plHistStatus = 'all';
// 0 = все планы. Фильтр намеренно НЕ запоминается между открытиями: это
// инструмент разбора конкретного случая, а не постоянная настройка -
// забытый фильтр по плану выглядел бы как «история опустела».
let plHistPlan = 0;
let plHistPlans = null;
let plHistPage = 1;
let plHistPageSize = prefGetInt(PREF_PLHIST_SIZE, 10);

async function plRenderHistory() {
  const box = document.getElementById('plHistory');
  if (!box) return;
  box.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  // Список планов для выпадающего фильтра: один запрос на всё время работы
  // страницы, планы за сессию не меняются.
  if (!plHistPlans) {
    try {
      const pr = await fetch('plans_api.php?path=plans');
      const pd = await pr.json();
      plHistPlans = (pd && pd.plans) ? pd.plans : [];
    } catch (e) {
      plHistPlans = [];
    }
  }
  try {
    const limit = plHistPageSize === 0 ? 100000 : plHistPageSize;
    const offset = plHistPageSize === 0 ? 0 : (plHistPage - 1) * plHistPageSize;
    let url = 'plans_api.php?path=runs&limit=' + limit + '&offset=' + offset;
    if (plHistPeriod !== 'all') url += '&period=' + plHistPeriod;
    if (plHistStatus !== 'all') url += '&fstatus=' + plHistStatus;
    if (plHistPlan) url += '&plan_id=' + plHistPlan;
    const res = await fetch(url);
    const data = await res.json();
    const runs = (data && data.runs) ? data.runs : [];
    const total = data.total || 0;

    let html = plHistFiltersHtml(total);
    if (!runs.length) {
      // «Проблем не найдено» и «запусков нет» - разные новости, и вторая при
      // включённом фильтре проблем читается как сбой портала.
      const emptyTxt = (plHistStatus === 'problem')
        ? 'За выбранный период замечаний не найдено'
        : 'За выбранный период запусков нет';
      box.innerHTML = html + `<div class="empty-hint">${emptyTxt}</div>`;
      return;
    }
    // группируем построчные запуски в карточки по batch_id - один пакетный
    // запуск плана (несколько заданий) показываем одной карточкой, как в
    // модалке "Логи запусков", а не россыпью одинаковых строк
    const histGroups = {};
    const histGroupOrder = [];
    runs.forEach(r => {
      const gk = r.batch_id || ('run-' + r.id);
      if (!histGroups[gk]) { histGroups[gk] = []; histGroupOrder.push(gk); }
      histGroups[gk].push(r);
    });
    html += `<div class="pl-batch-list">${histGroupOrder.map(gk => plBatchRowHtml(histGroups[gk], true)).join('')}</div>`;
    html += plHistPagerHtml(total);
    box.innerHTML = html;
  } catch (e) {
    box.innerHTML = '<div class="empty-hint">Не удалось загрузить историю</div>';
  }
}

function plHistFiltersHtml(total) {
  const per = [['today', 'Сегодня'], ['week', 'Неделя'], ['month', 'Месяц'], ['all', 'Все']];
  // «Предупр.» убрана сознательно: предупреждения входят в «Замечания», а
  // отдельная кнопка показывала «запусков нет» при висящем на карточке
  // «Не удалось скопировать» - частичные сбои сохраняются как success.
  // «Замечания» и «Ошибки» НЕ пересекаются: первое - успешно с оговоркой,
  // второе - падения (условие разведено в GetRuns на стороне службы).
  const st = [['all', 'Все'], ['success', 'Успешно'], ['problem', 'Замечания'], ['error', 'Ошибки']];
  const perBtns = per.map(([v, l]) => `<button class="hist-tab-btn ${plHistPeriod === v ? 'active' : ''}" onclick="plHistSetPeriod('${v}')">${l}</button>`).join('');
  // Кнопка «Замечания» выглядит как остальные фильтры: ни цвета, ни иконки.
  // Янтарным остаются сами строки заданий и чип на карточке - там это про
  // конкретные данные, а в строке фильтров лишний акцент только шумит.
  const stBtns = st.map(([v, l]) => `<button class="hist-tab-btn ${plHistStatus === v ? 'active' : ''}" onclick="plHistSetStatus('${v}')">${l}</button>`).join('');
  // Свой список вместо системного select: планов больше десятка, нужен поиск,
  // а системное меню на тёмном фоне выглядит чужеродно (просьба 02.09.2026).
  const planSel = `<div class="hist-filter-line hist-plan-wrap">` +
    `<i class="ti ti-clipboard-list hist-filter-ic" aria-hidden="true"></i>` +
    `<button type="button" class="hist-plan-btn" onclick="plHistPlanToggle(event)" title="Фильтр по плану">` +
      `<span class="hist-plan-lbl">План:</span><b>${plEsc(plHistPlanName())}</b>` +
      `<i class="ti ti-chevron-down hist-plan-chev" aria-hidden="true"></i>` +
    `</button>` +
    `<div class="hist-plan-pop" id="histPlanPop" hidden>` +
      `<div class="hist-plan-search"><i class="ti ti-search" aria-hidden="true"></i>` +
      `<input type="text" id="histPlanQ" placeholder="поиск по названию" autocomplete="off"` +
      ` oninput="plHistPlanFilter(this.value)" onkeydown="if(event.key==='Escape')plHistPlanClose()"></div>` +
      `<div class="hist-plan-list" id="histPlanList">${plHistPlanItemsHtml('')}</div>` +
    `</div></div>`;
  return `<div class="hist-filters">
    <div class="hist-filter-line">
      <i class="ti ti-calendar-time hist-filter-ic" aria-hidden="true"></i>
      ${perBtns}
    </div>
    <span class="hist-filter-sep"></span>
    <div class="hist-filter-line">
      <i class="ti ti-filter hist-filter-ic" aria-hidden="true"></i>
      ${stBtns}
    </div>
    <span class="hist-filter-sep"></span>
    ${planSel}
    <div class="hist-count">найдено: ${total}</div>
  </div>`;
}

function plHistPagerHtml(total) {
  // См. historyPagerHtml: селектор размера обязан быть виден и в режиме «Все».
  const sizesPlans = [10, 20, 50, 0];
  const sizeSelPlans = `<div class="hist-pager-size"><span class="hist-pager-info">Показывать по:</span>` +
    `<select onchange="plHistSetSize(this.value)">` +
    sizesPlans.map(s => `<option value="${s}" ${s === plHistPageSize ? 'selected' : ''}>${s === 0 ? 'Все' : s}</option>`).join('') +
    `</select></div>`;
  if (plHistPageSize === 0) {
    return `<div class="hist-pager">${sizeSelPlans}<div class="hist-pager-mid">Показано всё: ${total}</div></div>`;
  }
  const pages = Math.max(1, Math.ceil(total / plHistPageSize));
  if (plHistPage > pages) plHistPage = pages;
  const from = (plHistPage - 1) * plHistPageSize + 1;
  const to = Math.min(plHistPage * plHistPageSize, total);

  // номера страниц: 1 ... текущая-1 текущая текущая+1 ... последняя
  let nums = [];
  const add = (n) => nums.push(n);
  if (pages <= 7) { for (let i = 1; i <= pages; i++) add(i); }
  else {
    add(1);
    if (plHistPage > 3) nums.push('...');
    for (let i = Math.max(2, plHistPage - 1); i <= Math.min(pages - 1, plHistPage + 1); i++) add(i);
    if (plHistPage < pages - 2) nums.push('...');
    add(pages);
  }
  const numBtns = nums.map(n => n === '...'
    ? '<span class="hist-page-dots">…</span>'
    : `<button class="hist-page-btn ${n === plHistPage ? 'active' : ''}" onclick="plHistGoPage(${n})">${n}</button>`
  ).join('');

  return `<div class="hist-pager">
    ${sizeSelPlans}
    <div class="hist-pager-mid">Показано ${from}–${to} из ${total}</div>
    <div class="hist-pager-nav">
      <button class="hist-page-btn" ${plHistPage <= 1 ? 'disabled' : ''} onclick="plHistGoPage(${plHistPage - 1})"><i class="ti ti-chevron-left" aria-hidden="true"></i></button>
      ${numBtns}
      <button class="hist-page-btn" ${plHistPage >= pages ? 'disabled' : ''} onclick="plHistGoPage(${plHistPage + 1})"><i class="ti ti-chevron-right" aria-hidden="true"></i></button>
    </div>
  </div>`;
}

function plHistSetPeriod(p) { plHistPeriod = p; plHistPage = 1; plRenderHistory(); }
function plHistSetStatus(s) { plHistStatus = s; plHistPage = 1; plRenderHistory(); }
/* --- Фильтр «План»: свой выпадающий список (02.09.2026) --- */
let plHistPlanBound = false;
function plHistPlanName() {
  if (!plHistPlan) return 'Все';
  const p = (plHistPlans || []).filter(x => Number(x.id) === Number(plHistPlan))[0];
  return p ? (p.name || ('#' + p.id)) : ('#' + plHistPlan);
}
function plHistPlanItemsHtml(q) {
  const all = (plHistPlans || []).slice()
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || '')));
  const ql = String(q || '').trim().toLowerCase();
  const shown = ql ? all.filter(p => String(p.name || '').toLowerCase().indexOf(ql) !== -1) : all;
  const tick = '<i class="ti ti-check" aria-hidden="true"></i>';
  let h = `<button type="button" class="hist-plan-item${plHistPlan ? '' : ' sel'}" onclick="plHistPlanPick(0)">` +
          `<span class="nm">Все планы</span>${plHistPlan ? '' : tick}</button>`;
  if (!shown.length) return h + '<div class="hist-plan-none">ничего не найдено</div>';
  h += '<div class="hist-plan-grp">Планы</div>';
  shown.forEach(p => {
    const on = Number(plHistPlan) === Number(p.id);
    h += `<button type="button" class="hist-plan-item${on ? ' sel' : ''}" onclick="plHistPlanPick(${p.id})">` +
         `<span class="nm">${plEsc(p.name || ('#' + p.id))}</span>${on ? tick : ''}</button>`;
  });
  return h;
}
function plHistPlanFilter(q) {
  const box = document.getElementById('histPlanList');
  if (box) box.innerHTML = plHistPlanItemsHtml(q);
}
function plHistPlanClose() {
  const pop = document.getElementById('histPlanPop');
  if (pop) pop.setAttribute('hidden', '');
}
function plHistPlanOutside(ev) {
  const pop = document.getElementById('histPlanPop');
  if (!pop || pop.hasAttribute('hidden')) return;
  const wrap = document.querySelector('.hist-plan-wrap');
  if (wrap && wrap.contains(ev.target)) return;
  plHistPlanClose();
}
function plHistPlanToggle(e) {
  if (e) e.stopPropagation();
  const pop = document.getElementById('histPlanPop');
  if (!pop) return;
  if (!pop.hasAttribute('hidden')) { plHistPlanClose(); return; }
  pop.removeAttribute('hidden');
  const q = document.getElementById('histPlanQ');
  if (q) { q.value = ''; plHistPlanFilter(''); setTimeout(() => q.focus(), 0); }
  // Слушатель ставим один раз на документ: панель фильтров перерисовывается
  // при каждом обновлении истории, и навешивать заново значило бы копить их.
  if (!plHistPlanBound) { document.addEventListener('click', plHistPlanOutside); plHistPlanBound = true; }
}
function plHistPlanPick(id) {
  plHistPlanClose();
  plHistSetPlan(id);
}
function plHistSetPlan(v) { plHistPlan = parseInt(v, 10) || 0; plHistPage = 1; plRenderHistory(); }
function plHistSetSize(v) { plHistPageSize = parseInt(v, 10); prefSetInt(PREF_PLHIST_SIZE, plHistPageSize); plHistPage = 1; plRenderHistory(); }
function plHistGoPage(n) { plHistPage = n; plRenderHistory(); }

function plRunRowHtml(r) {
  const st = r.status || 'error';
  const cls = st === 'success' ? 'ok' : (st === 'warning' ? 'warn' : 'err');
  const label = st === 'success' ? 'успешно' : (st === 'warning' ? 'предупр.' : 'ошибка');
  const dry = r.dry_run ? ' <span class="hist-dry">тест</span>' : '';
  // Короткое имя (папка источника) вместо имени плана: у всех заданий плана
  // name одинаков, и список выглядел как шестнадцать строк «FILESERVER46».
  const title = plRunTitle(r) || ('задание #' + (r.job_id ?? '?'));
  // Имя плана рядом приглушённо: папка отвечает «что копировали», план - «чей
  // это прогон». В общем списке без плана короткое имя повисает без контекста.
  const planHint = (r.plan_name && r.plan_name !== title)
    ? ' <span class="hist-plan-hint">' + plEsc(r.plan_name) + '</span>' : '';
  const trig = r.triggered_by === 'schedule'
    ? '<span class="hist-trig sched"><i class="ti ti-clock" aria-hidden="true"></i> по расписанию</span>'
    : '<span class="hist-trig man"><i class="ti ti-hand-click" aria-hidden="true"></i> вручную</span>';
  const reasonMainD = plSplitReason(r.reason).main;
  const reason = (reasonMainD ? `<div class="hist-reason hist-reason-${cls}">${plEsc(reasonMainD)}</div>` : '') + plReasonNoteHtml(r.reason);
  const logBtn = r.id ? `<button class="pl-log-btn" onclick="plShowLog(${r.id})"><i class="ti ti-file-text" aria-hidden="true"></i> Подробный лог</button> <button class="pl-log-btn" onclick="plDownloadLogDirect(${r.id})"><i class="ti ti-download" aria-hidden="true"></i> Скачать лог</button>` : '';
  return `<div class="hist-row">
    <span>${plEsc(plFmtDT(r.started_at))}</span>
    <span>${plEsc(title)}${planHint} ${trig}</span>
    <span>${r.duration_sec ?? 0} с</span>
    <span>${r.files_total ?? 0}</span>
    <span class="hist-${cls}">${label}${dry}</span>
  </div>
  <div class="hist-detail">${reason}${logBtn}<div id="pl-log-${r.id}" class="pl-log-box" style="display:none;"></div></div>`;
}

function plMsg(type, text) {
  const msg = document.getElementById('plCreateMsg');
  if (!msg) return;
  const colors = { error: 'var(--red)', success: 'var(--green)', info: 'var(--text-dim)' };
  msg.innerHTML = `<div style="padding:8px 12px;margin-bottom:12px;border-radius:6px;background:rgba(255,255,255,0.04);color:${colors[type]||'var(--text)'};font-size:13px;">${plEsc(text)}</div>`;
}

let plResolveTimers = {};
function plResolveDebounced(which) {
  clearTimeout(plResolveTimers[which]);
  plResolveTimers[which] = setTimeout(() => plResolveServer(which), 500);
}

async function plResolveServer(which) {
  const input = document.getElementById(which === 'source' ? 'plSource' : 'plDest');
  const status = document.getElementById(which === 'source' ? 'plSrcStatus' : 'plDstStatus');
  if (!input || !status) return;
  const path = input.value.trim();
  if (!path) { status.innerHTML = ''; return; }
  // локальный путь (C:\...) — учётка не нужна
  if (!path.startsWith('\\\\')) {
    status.innerHTML = '<span class="pl-resolve-local"><i class="ti ti-device-desktop" aria-hidden="true"></i> локальный путь — учётка не требуется</span>';
    return;
  }
  try {
    const res = await fetch('plans_api.php?path=resolve&p=' + encodeURIComponent(path));
    const d = await res.json();
    if (!d.is_unc) { status.innerHTML = ''; return; }
    if (d.has_cred) {
      status.innerHTML = `<span class="pl-resolve-ok"><i class="ti ti-circle-check" aria-hidden="true"></i> сервер ${plEsc(d.matched_name)} — учётка найдена (${plEsc(d.username)})</span>`;
    } else {
      status.innerHTML = `<span class="pl-resolve-warn"><i class="ti ti-alert-triangle" aria-hidden="true"></i> сервер ${plEsc(d.server)} — учётка не заведена. Добавьте её во вкладке «Серверы».</span>`;
    }
  } catch (e) {
    status.innerHTML = '';
  }
}

function plEsc(s) {
  if (s == null) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ---------- Серверы и учётки ----------
let srvEditingId = 0;
let srvCache = [];

async function plRenderServers() {
  const box = document.getElementById('srvList');
  if (!box) return;
  box.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  try {
    const res = await fetch('plans_api.php?path=servers');
    const data = await res.json();
    const servers = (data && data.servers) ? data.servers : [];
    srvCache = servers;
    const srvSum = document.getElementById('srvSummary');
    if (srvSum) srvSum.innerHTML = `<div class="srv-stat"><div class="srv-stat-ico"><i class="ti ti-stack-2" aria-hidden="true"></i></div><div><div class="kpi-label">Серверов в справочнике</div><div class="kpi-value neutral">${servers.length}</div></div></div>`;
    srvApplyFilter();
  } catch (e) {
    box.innerHTML = '<div class="empty-hint">Не удалось загрузить серверы</div>';
  }
}

function srvCardHtml(s) {
  const rw = ((s.note || '').toLowerCase().indexOf('запис') >= 0);
  const accIco = rw ? 'ti-pencil' : 'ti-eye';
  const accTxt = rw ? 'Чтение и запись' : 'Только чтение';
  const accTip = rw ? 'учётка может писать в этот сервер — приёмник бэкапов' : 'учётка только читает этот сервер — источник данных';
  const cardCls = rw ? 'pl-card srv-rw' : 'pl-card srv-ro';
  const accCls = rw ? 'srv-acc-row rw' : 'srv-acc-row ro';
  return `
    <div class="${cardCls}">
      <div class="pl-card-head">
        <div class="pl-card-icon"><i class="ti ti-server" aria-hidden="true"></i></div>
        <div class="pl-card-info">
          <div class="pl-card-name">${plEsc(s.server_name)} <i class="ti ti-lock srv-lock" title="учётные данные сохранены" aria-hidden="true"></i></div>
          <div class="pl-card-meta">${s.host ? plEsc(s.host) : ''}</div>
          <div class="pl-path pl-path-src"><i class="ti ti-user" aria-hidden="true"></i><span class="pl-path-label">Учётная запись</span> <span class="pl-path-val">${plEsc(s.username)}</span></div>
          <div class="${accCls}" title="${accTip}"><i class="ti ${accIco}" aria-hidden="true"></i> ${accTxt}</div>
        </div>
      </div>
      <div class="pl-card-actions">
        <button onclick="srvEdit(${s.id})" class="pl-btn pl-btn-edit"><i class="ti ti-edit" aria-hidden="true"></i> Изменить</button>
        <button onclick="srvDelete(${s.id})" class="pl-btn pl-btn-danger"><i class="ti ti-trash" aria-hidden="true"></i> Удалить</button>
      </div>
    </div>`;
}
function srvApplyFilter() {
  const box = document.getElementById('srvList');
  if (!box) return;
  const se = document.getElementById('srvSearch');
  const q = se ? se.value.trim().toLowerCase() : '';
  let list = srvCache || [];
  if (q) list = list.filter(s => (s.server_name || '').toLowerCase().indexOf(q) >= 0);
  if (!list.length) { box.innerHTML = '<div class="empty-hint">' + (q ? 'Ничего не найдено' : 'Серверы пока не заведены.') + '</div>'; return; }
  box.innerHTML = list.map(srvCardHtml).join('');
}

function srvNewForm() {
  srvEditingId = 0;
  ['srvName','srvHost','srvUser','srvPass','srvNote'].forEach(id => { const el = document.getElementById(id); if (el) el.value = ''; });
  const nEl = document.getElementById('srvNote'); if (nEl) nEl.value = 'чтение';
  document.getElementById('srvName').disabled = false;
  const pass = document.getElementById('srvPass'); if (pass) pass.placeholder = 'Пароль';
  document.getElementById('srvFormTitle').textContent = 'Новый сервер';
  document.getElementById('srvSubmitBtn').textContent = 'Сохранить';
  document.getElementById('srvFormWrap').style.display = 'block';
  document.getElementById('srvFormMsg').innerHTML = '';
}

function srvEdit(id) {
  const s = srvCache.find(x => x.id === id);
  if (!s) return;
  srvEditingId = s.id;
  document.getElementById('srvName').value = s.server_name || '';
  document.getElementById('srvName').disabled = false;
  document.getElementById('srvHost').value = s.host || '';
  document.getElementById('srvUser').value = s.username || '';
  document.getElementById('srvPass').value = '';
  document.getElementById('srvPass').placeholder = 'Оставьте пустым — пароль не изменится';
  document.getElementById('srvNote').value = (((s.note||'').toLowerCase().indexOf('запис')>=0) ? 'чтение/запись' : 'чтение');
  document.getElementById('srvFormTitle').textContent = 'Изменить сервер: ' + (s.server_name || '');
  document.getElementById('srvSubmitBtn').textContent = 'Сохранить изменения';
  document.getElementById('srvFormWrap').style.display = 'block';
  document.getElementById('srvFormMsg').innerHTML = '';
}

function srvCancelForm() {
  document.getElementById('srvFormWrap').style.display = 'none';
  srvEditingId = 0;
}

function srvMsg(type, text) {
  const msg = document.getElementById('srvFormMsg');
  if (!msg) return;
  const colors = { error: 'var(--red)', success: 'var(--green)', info: 'var(--text-dim)' };
  msg.innerHTML = `<div style="padding:8px 12px;margin-bottom:12px;border-radius:6px;background:rgba(255,255,255,0.04);color:${colors[type]||'var(--text)'};font-size:13px;">${plEsc(text)}</div>`;
}

async function srvSave() {
  const name = document.getElementById('srvName').value.trim();
  const host = document.getElementById('srvHost').value.trim();
  const user = document.getElementById('srvUser').value.trim();
  const pass = document.getElementById('srvPass').value;
  const note = document.getElementById('srvNote').value.trim();

  if (!name) { srvMsg('error', 'Укажите имя сервера'); return; }
  if (!user) { srvMsg('error', 'Укажите логин'); return; }
  if (!srvEditingId && !pass) { srvMsg('error', 'Укажите пароль'); return; }

  srvMsg('info', 'Сохранение…');
  try {
    const payload = { server_name: name, host, username: user, password: pass, note };
    let url;
    if (srvEditingId) url = 'plans_api.php?path=servers/' + srvEditingId + '/update';
    else url = 'plans_api.php?path=servers';
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const d = await r.json();
    if (d.ok || d.id) {
      srvMsg('success', 'Сохранено');
      setTimeout(() => { srvCancelForm(); plRenderServers(); }, 700);
    } else {
      srvMsg('error', d.error || 'Ошибка сохранения');
    }
  } catch (e) {
    srvMsg('error', 'Ошибка сети');
  }
}

async function srvDelete(id) {
  if (!confirm('Удалить сервер и его учётку? Планы, использующие этот сервер, потеряют привязку.')) return;
  try {
    await fetch('plans_api.php?path=servers/' + id, { method: 'DELETE' });
    plRenderServers();
  } catch (e) {
    alert('Не удалось удалить');
  }
}

// ---------- Мини-меню пользователя (иконка -> имя + Выйти) ----------
(function userChipMenuInit() {
  var chip = document.getElementById('userChip');
  if (!chip) return;
  chip.addEventListener('click', function(e) {
    if (e.target.closest('.user-menu')) return;
    e.stopPropagation();
    chip.classList.toggle('open');
  });
  document.addEventListener('click', function() {
    chip.classList.remove('open');
  });
})();

let plJobUid = 0;
let plOriginalJobIds = [];

// Возраст в днях из карточки задания: 0..365, мусор и минус -> 0 (без ограничения).
// Проверка здесь — для удобства оператора: служба всё равно проверяет значение сама.
function plAgeVal(id) {
  const el = document.getElementById(id);
  if (!el) return '0';
  let v = parseInt(el.value, 10);
  if (isNaN(v) || v < 0) v = 0;
  if (v > 365) v = 365;
  return String(v);
}

function plJobRowHtml(uid, job) {
  job = job || {};
  const src = job.source_path || '';
  const dst = job.dest_path || '';
  const mode = job.op_type || 'MIRROR';
  const mask = job.file_mask || '';
  const xd = plXsToText(job.exclude_dirs || '');
  const xf = plXsToText(job.exclude_files || '');
  const minAge = String(job.min_age || 0);
  const maxAge = String(job.max_age || 0);
  // data-jobid: id задания из базы. У новой карточки его нет - такое задание
  // будет создано, у пришедшей из базы оно обновится на месте.
  return '<div class="pl-job-card" data-uid="' + uid + '" data-jobid="' + (job.id || '') + '">'
    + '<div class="pl-job-card-head"><span class="pl-job-card-title">Задание</span>'
    + '<button type="button" class="pl-job-remove" onclick="plRemoveJobRow(\'' + uid + '\')" aria-label="Удалить задание"><i class="ti ti-trash" aria-hidden="true"></i></button></div>'
    + '<div class="pl-form-row">'
    + '<div><label>Источник (откуда)</label><input type="text" id="plSrc_' + uid + '" value="' + plEsc(src) + '" placeholder="\\\\FILESERVER44\\Производство Гамма 2"></div>'
    + '<div><label>Назначение (куда)</label><input type="text" id="plDst_' + uid + '" value="' + plEsc(dst) + '" placeholder="\\\\BACKUP\\Backup\\44\\Основное"></div>'
    + '</div>'
    + '<div><label>Режим</label>'
    + '<select id="plModeSel_' + uid + '" onchange="plRowModeDesc(\'' + uid + '\')">'
    + '<option value="MIRROR"' + (mode === 'MIRROR' ? ' selected' : '') + '>Зеркало (/MIR)</option>'
    + '<option value="COPY"' + (mode === 'COPY' ? ' selected' : '') + '>Копирование (/E)</option>'
    + '<option value="MOVE"' + (mode === 'MOVE' ? ' selected' : '') + '>Перенос (/MOV)</option>'
    + '<option value="FILE"' + (mode === 'FILE' ? ' selected' : '') + '>Файлы (по типу/имени)</option>'
    + '</select>'
    + '<div id="plModeDesc_' + uid + '" class="pl-mode-hint"></div>'
    + '<div class="pl-form-row" style="margin-top:10px;">'
    + '<div><label>Не копировать папки (необязательно)</label>'
    + '<input type="text" id="plXd_' + uid + '" value="' + plEsc(xd) + '" placeholder="\\\\FILESERVER46\\Отдел\\Видео"></div>'
    + '<div><label>Не копировать файлы (необязательно)</label>'
    + '<input type="text" id="plXf_' + uid + '" value="' + plEsc(xf) + '" placeholder="*.tmp"></div>'
    + '</div>'
    + '<div class="pl-form-row" style="margin-top:10px;">'
    + '<div><label>Только файлы старше, дней</label>'
    + '<input type="number" min="0" max="365" step="1" id="plMinAge_' + uid + '" value="' + plEsc(minAge) + '" placeholder="0"></div>'
    + '<div><label>Только файлы моложе, дней</label>'
    + '<input type="number" min="0" max="365" step="1" id="plMaxAge_' + uid + '" value="' + plEsc(maxAge) + '" placeholder="0"></div>'
    + '</div>'
    + '<div class="pl-mask-hint">0 — без ограничения по возрасту. Старше N дней — ключ <code>/MINAGE:N</code>, моложе N дней — <code>/MAXAGE:N</code>. Чтобы старое вырезать, а свежее оставить в источнике, нужны два задания на одну пару папок: «Перенос» со «старше N» и «Копирование» с «моложе N».</div>'
    + '<div class="pl-mask-hint">Несколько значений — через точку с запятой: <code>Видео; Архив 2019</code>. Можно полный путь или просто имя папки. Кавычки для путей с пробелами портал подставит сам.</div>'
    + '<div id="plMaskWrap_' + uid + '" style="display:none;margin-top:10px;">'
    + '<label>Какие файлы копировать</label>'
    + '<input type="text" id="plMask_' + uid + '" value="' + plEsc(mask) + '" placeholder="*.bak">'
    + '<div class="pl-mask-hint">Примеры: <code>*.bak</code> — все файлы .bak · <code>*.mdf *.ldf</code> — базы SQL · <code>demo.map</code> — конкретный файл. Можно несколько через пробел.</div>'
    + '</div>'
    + '</div>'
    + '</div>';
}

function plAddJobRow(job) {
  plJobUid++;
  const uid = 'j' + plJobUid;
  const wrap = document.getElementById('plJobsList');
  if (!wrap) return uid;
  const tmp = document.createElement('div');
  tmp.innerHTML = plJobRowHtml(uid, job);
  wrap.appendChild(tmp.firstElementChild);
  plRowModeDesc(uid);
  return uid;
}

function plRemoveJobRow(uid) {
  const el = document.querySelector('.pl-job-card[data-uid="' + uid + '"]');
  if (el) el.remove();
}

function plRowModeDesc(uid) {
  const el = document.getElementById('plModeDesc_' + uid);
  if (!el) return;
  const modeSel = document.getElementById('plModeSel_' + uid);
  const mode = modeSel ? modeSel.value : 'MIRROR';
  const descs = {
    MIRROR: { cls: 'warn', icon: 'ti-alert-triangle', short: 'Удаляет в приёмнике файлы, которых нет в источнике.', full: 'Делает точную копию: приёмник = источник. <b>Файлы, которых нет в источнике, удаляются из приёмника.</b> Подходит для полной синхронизации. Осторожно с путями — при ошибке сотрёт данные в цели.' },
    COPY: { cls: 'ok', icon: 'ti-circle-check', short: 'Ничего не удаляет — только добавляет и обновляет.', full: 'Копирует всё содержимое с подпапками. <b>Ничего не удаляет</b> — только добавляет и обновляет. Самый безопасный режим.' },
    MOVE: { cls: 'err', icon: 'ti-alert-octagon', short: 'Копирует в приёмник и удаляет из источника.', full: 'Переносит файлы: копирует в приёмник и <b>удаляет из источника</b>. Источник опустеет. Используйте, только если данные нужно именно переместить.' },
    FILE: { cls: 'info', icon: 'ti-file', short: 'Копирует только файлы по маске (например *.bak).', full: 'Копирует только определённые файлы — по типу (расширению) или имени. Укажите ниже, какие именно (например все <b>*.bak</b> или конкретный файл). Остальное не трогается.' }
  };
  const d = descs[mode] || descs.COPY;
  el.className = 'pl-mode-hint pop-' + d.cls;
  el.innerHTML = '<div class="pl-mode-line"><i class="ti ' + d.icon + '" aria-hidden="true"></i><span>' + d.short + '</span><a class="pl-mode-more" onclick="plRowToggleModeMore(event,\'' + uid + '\')">подробнее</a></div><div class="pl-mode-full" style="display:none">' + d.full + '</div>';
  const maskWrap = document.getElementById('plMaskWrap_' + uid);
  if (maskWrap) maskWrap.style.display = (mode === 'FILE') ? 'block' : 'none';
}

function plRowToggleModeMore(e, uid) {
  if (e) e.preventDefault();
  const el = document.getElementById('plModeDesc_' + uid);
  if (!el) return;
  const full = el.querySelector('.pl-mode-full');
  const more = el.querySelector('.pl-mode-more');
  if (!full) return;
  const open = full.style.display === 'none';
  full.style.display = open ? 'block' : 'none';
  if (more) more.textContent = open ? 'свернуть' : 'подробнее';
}

function plCollectJobRows() {
  const cards = document.querySelectorAll('#plJobsList .pl-job-card');
  const rows = [];
  let invalid = false;
  cards.forEach(function (card) {
    const uid = card.getAttribute('data-uid');
    const srcEl = document.getElementById('plSrc_' + uid);
    const dstEl = document.getElementById('plDst_' + uid);
    const modeEl = document.getElementById('plModeSel_' + uid);
    const src = srcEl ? srcEl.value.trim() : '';
    const dst = dstEl ? dstEl.value.trim() : '';
    const mode = modeEl ? modeEl.value : 'MIRROR';
    const maskEl = document.getElementById('plMask_' + uid);
    const mask = (mode === 'FILE' && maskEl) ? maskEl.value.trim() : '';
    if (!src || !dst) invalid = true;
    // order_index по позиции карточки на форме: именно в этом порядке служба
    // будет выполнять задания. До этого поле не заполнялось вовсе и порядок
    // выходил из id, то есть из очереди записи при сохранении.
    const xdEl = document.getElementById('plXd_' + uid);
    const xfEl = document.getElementById('plXf_' + uid);
    rows.push({ source_path: src, dest_path: dst, op_type: mode, file_mask: mask, order_index: String(rows.length + 1),
                exclude_dirs: plTextToXs(xdEl ? xdEl.value : ''), exclude_files: plTextToXs(xfEl ? xfEl.value : ''),
                min_age: plAgeVal('plMinAge_' + uid), max_age: plAgeVal('plMaxAge_' + uid),
                job_id: card.getAttribute('data-jobid') || '' });
  });
  return { rows: rows, invalid: invalid };
}

/* --- Смена роли раздела в «Настройках» (02.09.2026). Настоящая проверка прав
   живёт на сервере: roles_api.php требует роль «Полный», а plans_api.php не
   принимает от «Просмотра» ничего, кроме GET. --- */
function bkSetRole(login, sel) {
  if (!sel) return;
  const role = sel.value;
  const wrap = sel.parentElement;
  const old = wrap ? wrap.querySelector('.bk-role-ok, .bk-role-err') : null;
  if (old) old.remove();
  const say = (cls, text) => {
    if (!wrap) return;
    const s = document.createElement('span');
    s.className = cls;
    s.textContent = text;
    wrap.appendChild(s);
    if (cls === 'bk-role-ok') setTimeout(() => s.remove(), 2500);
  };
  const fd = new FormData();
  fd.append('action', 'set_role');
  fd.append('login', login);
  fd.append('role', role);
  sel.disabled = true;
  fetch('roles_api.php?action=set_role', { method: 'POST', body: fd })
    .then(r => r.json())
    .then(d => {
      sel.disabled = false;
      if (d && d.success) {
        say('bk-role-ok', 'сохранено');
      } else {
        say('bk-role-err', (d && d.error) ? d.error : 'не удалось изменить роль');
      }
    })
    .catch(() => { sel.disabled = false; say('bk-role-err', 'не удалось изменить роль'); });
}

/* --- Панель «Последние копии» (02.09.2026). Заменила донат статусов: круг из
   одного сегмента ничего не сообщал, а объёма и скорости на первом экране не
   было вовсе. Считаем по ПОСЛЕДНЕЙ копии каждого сервера — поэтому подпись
   говорит «последние копии», а не «за сутки»: у сбойного сервера в сумму
   попадёт более старая копия. Окно считается от старта самой ранней копии до
   финиша самой поздней; если два сервера копируются одновременно, окно выйдет
   короче суммы длительностей — это нормально и честно. --- */
function ovHHMM(u) {
  if (!u) return '—';
  const d = new Date(u * 1000);
  const p = (n) => String(n).padStart(2, '0');
  return p(d.getHours()) + ':' + p(d.getMinutes());
}
function renderOvLast() {
  const box = document.getElementById('ovLast');
  if (!box) return;
  const all = allHosts || [];
  const hosts = all.filter(h => Number(h.last_backup_time) > 0);
  if (!hosts.length) { box.innerHTML = '<div class="empty-hint">Нет данных</div>'; return; }
  const total = all.length;
  const ok = all.filter(h => h.status === 'SUCCESS').length;
  let bytes = 0, durSum = 0, wStart = null, wEnd = null, longest = null;
  hosts.forEach(h => {
    const t = Number(h.last_backup_time) || 0;
    const d = Number(h.duration_seconds) || 0;
    bytes += Number(h.tib_size) || 0;
    durSum += d;
    if (wEnd === null || t > wEnd) wEnd = t;
    if (wStart === null || (t - d) < wStart) wStart = t - d;
    if (!longest || d > (Number(longest.duration_seconds) || 0)) longest = h;
  });
  const avg = durSum > 0 ? bytes / durSum : 0;
  const windowSec = (wStart !== null && wEnd !== null && wEnd > wStart) ? (wEnd - wStart) : 0;
  const longDur = longest ? (Number(longest.duration_seconds) || 0) : 0;
  box.innerHTML =
    '<div class="ovlast-grid">' +
      '<div><div class="ovlast-big">' + ok + '</div><div class="ovlast-lbl">копий из ' + total + '</div></div>' +
      '<div><div class="ovlast-mid">' + fmtBytes(bytes) + '</div><div class="ovlast-lbl">записано</div></div>' +
      '<div><div class="ovlast-mid">' + (avg > 0 ? fmtSpeed(avg) : '—') + '</div><div class="ovlast-lbl">средняя скорость</div></div>' +
      '<div><div class="ovlast-mid">' + (windowSec > 0 ? fmtElapsed(windowSec) : '—') + '</div><div class="ovlast-lbl">всё окно</div></div>' +
    '</div>' +
    '<div class="ovlast-note">с ' + ovHHMM(wStart) + ' до ' + ovHHMM(wEnd) +
      ((longest && longDur > 0) ? ' · дольше всех ' + longest.host + ', ' + fmtElapsed(longDur) : '') +
    '</div>';
}

// ===== Обзор: блок «Копирование на хранилища» (модуль Robocopy) =====
// Данные берём прямо из службы BackupSvc через plans_api.php: плановый список
// уже содержит итог последнего запуска, поэтому считать ничего не нужно.
// Кэш на 15 с — renderOverview() вызывается и по таймеру, и при переключении
// вкладок, а служба на SRV296 не должна получать три запроса на каждый чих.
var ovRoboCache = null, ovRoboAt = 0, ovRoboBusy = false;

function ovRoboTs(s) {
  if (!s) return 0;
  var m = String(s).replace('T', ' ').match(/^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):?(\d{2})?/);
  if (!m) return 0;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)).getTime() / 1000;
}

function ovRoboSpeed(v) {
  var n = Number(v) || 0;
  if (n <= 0) return '—';
  return (n >= 100 ? String(Math.round(n)) : n.toFixed(1)) + ' МБ/с';
}

function ovRoboPad(n) { return (n < 10 ? '0' : '') + n; }

// Ближайший запуск по расписанию. daily → at_time, times_of_day → список,
// every_n_hours → разворачиваем сетку от at_time с шагом N часов.
function ovRoboNext(plans, scheds) {
  var names = {};
  (plans || []).forEach(function (p) { names[p.id] = p.name; });
  var now = new Date(), best = null;
  (scheds || []).forEach(function (s) {
    if (s.enabled === false) return;
    var times = [];
    if (s.sched_type === 'times_of_day' && s.times_of_day) {
      times = String(s.times_of_day).split(',');
    } else if (s.sched_type === 'every_n_hours' && Number(s.every_n_hours) > 0) {
      var step = Number(s.every_n_hours), b = String(s.at_time || '00:00').split(':');
      for (var h = 0; h < 24; h += step) {
        times.push(ovRoboPad((Number(b[0]) + h) % 24) + ':' + (b[1] || '00'));
      }
    } else if (s.at_time) {
      times = [s.at_time];
    }
    times.forEach(function (t) {
      var p = String(t).trim().split(':');
      if (p.length < 2) return;
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Number(p[0]), Number(p[1]), 0);
      if (d.getTime() <= now.getTime()) d = new Date(d.getTime() + 86400000);
      if (!best || d.getTime() < best.at) {
        best = { at: d.getTime(), hhmm: ovRoboPad(d.getHours()) + ':' + ovRoboPad(d.getMinutes()), plan: names[s.plan_id] || '' };
      }
    });
  });
  return best;
}

function ovRoboIcon(st) {
  if (st === 'error') return ['ti-alert-circle', 'var(--red)'];
  if (st === 'warning') return ['ti-alert-triangle', 'var(--amber)'];
  if (st === 'running') return ['ti-player-play', 'var(--blue)'];
  if (st === 'stopped') return ['ti-player-stop', 'var(--text-dim)'];
  if (st === 'success') return ['ti-circle-check', 'var(--green)'];
  return ['ti-circle', 'var(--text-dim)'];
}

async function renderOvRobo() {
  var box = document.getElementById('ovRobo');
  var bar = document.getElementById('ovRoboRun');
  if (!box && !bar) return;
  if (!ovRoboCache || (Date.now() - ovRoboAt) > 15000) {
    if (ovRoboBusy) return;
    ovRoboBusy = true;
    try {
      var res = await Promise.all([
        fetch('plans_api.php?path=plans'),
        fetch('plans_api.php?path=schedules'),
        fetch('plans_api.php?path=runs&limit=150')
      ]);
      var js = await Promise.all(res.map(function (x) { return x.json(); }));
      ovRoboCache = {
        plans: (js[0] && js[0].plans) || [],
        scheds: (js[1] && js[1].schedules) || [],
        runs: (js[2] && js[2].runs) || []
      };
      ovRoboAt = Date.now();
    } catch (e) {
      ovRoboBusy = false;
      if (box && !ovRoboCache) box.innerHTML = '<div class="empty-hint">Нет связи со службой копирования</div>';
      return;
    }
    ovRoboBusy = false;
  }
  var c = ovRoboCache, plans = c.plans, runs = c.runs;

  // --- полоса активного копирования (её нет, когда ничего не идёт) ---
  if (bar) {
    var act = runs.filter(function (r) { return r.status === 'running'; })[0];
    if (!act) {
      bar.innerHTML = '';
    } else {
      var pl = plans.filter(function (p) { return p.id === act.plan_id; })[0] || {};
      var totalJobs = Number(pl.job_count) || 0;
      var idx = act.batch_id ? runs.filter(function (r) { return r.batch_id === act.batch_id; }).length : 1;
      var pct = totalJobs > 0 ? Math.min(100, Math.round(idx / totalJobs * 100)) : 0;
      var el = Math.max(0, Math.floor(Date.now() / 1000 - ovRoboTs(act.started_at)));
      var meta = [];
      if (Number(act.bytes_copied) > 0) meta.push(fmtBytes(Number(act.bytes_copied)));
      if (Number(act.speed_mbps) > 0) meta.push(ovRoboSpeed(act.speed_mbps));
      meta.push(fmtElapsed(el));
      bar.innerHTML =
        '<div class="ovrb-live">' +
          '<div class="ovrb-live-top">' +
            '<div class="ovrb-live-t"><i class="ti ti-player-play" aria-hidden="true"></i> Сейчас копируется — <b>' +
              (act.plan_name || pl.name || 'план') + '</b>' +
              (totalJobs > 0 ? ', задание ' + idx + ' из ' + totalJobs : '') + '</div>' +
            '<div class="ovrb-live-m">' + meta.join(' · ') + '</div>' +
          '</div>' +
          '<div class="ovrb-live-bar"><div style="width:' + pct + '%;"></div></div>' +
        '</div>';
    }
  }

  if (!box) return;

  // --- сводка за сутки ---
  var since = Date.now() / 1000 - 86400;
  var r24 = runs.filter(function (r) { return ovRoboTs(r.started_at) >= since; });
  var okN = r24.filter(function (r) { return r.status === 'success' || r.status === 'warning'; }).length;
  var errN = r24.filter(function (r) { return r.status === 'error'; }).length;
  var b24 = 0;
  r24.forEach(function (r) { b24 += Number(r.bytes_copied) || 0; });
  var plN = plans.filter(function (p) { return p.enabled !== false; }).length;

  var rows = plans.filter(function (p) { return ovRoboTs(p.last_started) > 0; })
    .sort(function (a, b) { return ovRoboTs(b.last_started) - ovRoboTs(a.last_started); })
    .slice(0, 8);

  // Сводка пишется в шапку панели, а не в поток: пока она стояла блоком над
  // таблицей, правая панель была выше левой на её высоту, и строки двух панелей
  // на Обзоре не совпадали по линии. В шапке пара «подпись - значение» идёт в
  // строку, поэтому высота панелей одинаковая.
  var sumEl = document.getElementById('ovRoboSum');
  if (sumEl) {
    sumEl.innerHTML =
      '<span><i>Попов</i><b>' + plN + '</b></span>' +
      '<span><i>Успешно</i><b style="color:var(--green);">' + okN + '</b></span>' +
      '<span><i>Ошибок</i><b style="color:' + (errN ? 'var(--red)' : 'var(--text-dim)') + ';">' + errN + '</b></span>' +
      '<span><i>Скопировано</i><b>' + fmtBytes(b24) + '</b></span>';
  }
  var html = '';

  if (!rows.length) {
    html += '<div class="empty-hint">Запусков ещё не было</div>';
  } else {
    html += '<div class="ovrb-row ovrb-head"><span>План</span><span>Начат</span>' +
            '<span class="ovrb-num ovrb-hide-sm">Объём</span><span class="ovrb-num">Скорость</span></div>';
    rows.forEach(function (p) {
      var ic = ovRoboIcon(p.last_status);
      var vol = Number(p.last_bytes) > 0 ? fmtBytes(Number(p.last_bytes)) : 'нет изменений';
      html += '<div class="ovrb-row">' +
        '<span class="ovrb-name"><i class="ti ' + ic[0] + '" style="color:' + ic[1] + ';" aria-hidden="true"></i>' + p.name + '</span>' +
        '<span class="ovrb-dim">' + plFmtDT(p.last_started) + '</span>' +
        '<span class="ovrb-num ovrb-hide-sm">' + vol + '</span>' +
        '<span class="ovrb-num ovrb-dim">' + plSpeedShort(p.last_speed_mbps, p.last_bytes, p.last_duration_sec) + '</span>' +
      '</div>';
    });
  }

  var nx = ovRoboNext(plans, c.scheds);
  if (nx) {
    html += '<div class="ovrb-note"><i class="ti ti-clock" aria-hidden="true"></i> ближайший запуск — ' +
            nx.hhmm + (nx.plan ? ', «' + nx.plan + '»' : '') + '</div>';
  }
  box.innerHTML = html;
}

// ===== Обзор: шестая MTI-плитка «Записано» =====
// Раньше эти четыре числа занимали целую панель «Последние копии», в которой
// две трети площади было пусто. В строке MTI они стоят на своём месте: это
// такой же итог снимка, как «Успешно» или «Ошибки».
function renderOvKpiWritten() {
  var box = document.getElementById('ovKpis');
  if (!box) return;
  var hosts = (allHosts || []).filter(function (h) { return Number(h.last_backup_time) > 0; });
  var bytes = 0, durSum = 0, wStart = null, wEnd = null;
  hosts.forEach(function (h) {
    var t = Number(h.last_backup_time) || 0;
    var d = Number(h.duration_seconds) || 0;
    bytes += Number(h.tib_size) || 0;
    durSum += d;
    if (wEnd === null || t > wEnd) wEnd = t;
    if (wStart === null || (t - d) < wStart) wStart = t - d;
  });
  var avg = durSum > 0 ? bytes / durSum : 0;
  var sub = (wStart !== null && wEnd !== null) ? ('с ' + ovHHMM(wStart) + ' до ' + ovHHMM(wEnd)) : '—';
  if (avg > 0) sub += ' · ' + fmtSpeed(avg);
  box.insertAdjacentHTML('beforeend',
    '<div class="kpi-tile">' +
      '<div class="kpi-body">' +
        '<div class="kpi-label">Записано</div>' +
        '<div class="kpi-value neutral">' + fmtBytes(bytes) + '</div>' +
        '<div class="kpi-sub dim">' + sub + '</div>' +
      '</div>' +
      '<div class="kpi-ic sq" style="background:#1a3a5c;"><i class="ti ti-database-export" style="color:#5eb3ff;" aria-hidden="true"></i></div>' +
    '</div>');
}

// ===== Обзор: полоса оповещений =====
// Вместо двух постоянных панелей («Всё в норме» + «Активные оповещения»),
// которые в нормальном состоянии занимали пол-экрана и не сообщали ничего
// сверх нулей в MTI. Полосы нет, когда проблем нет.
// ERR-UI-V1: причина ошибки бэкапа (acronis_error от монитора 7.1.10, по-русски) — в уведомлениях, полосе Обзора и Истории.
function errEsc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function errShort(e) {
  e = String(e || '');
  if (/после неё|after backup/i.test(e)) return 'копия есть, упал шаг после копирования';
  if (/не создана|backup failed/i.test(e)) return 'копия не создана';
  if (/каталогизац|cataloging/i.test(e)) return 'ошибка каталогизации';
  return '';
}
function renderOvAlertBar() {
  var bar = document.getElementById('ovAlertBar');
  if (!bar) return;
  bar.innerHTML = ''; return;   // OV-ATT-V1: всё показывает полоса статуса (renderOvStatus); ниже — прежний вариант, не выполняется
  var alerts = [];
  (allHosts || []).forEach(function (h) {
    if (h.status === 'FAILED') alerts.push({ red: true, t: 'Ошибка бэкапа ' + h.host, s: fmtTime(h.last_backup_time), r: errShort(h.error), full: h.error || '' });   // ERR-UI-V1
    if (isStaleRunning(h)) alerts.push({ red: false, t: 'Завис ' + h.host, s: 'нет роста · ' + fmtAgo(h.tib_mtime) });
    if (h.catalog_status === 'FAILED') alerts.push({ red: false, t: 'Каталог ' + h.host, s: fmtTime(h.last_backup_time) });
  });
  if (!alerts.length) { bar.innerHTML = ''; return; }
  var hasRed = alerts.some(function (a) { return a.red; });
  var items = alerts.slice(0, 3).map(function (a) {
    return '<span class="ovab-item"' + (a.full ? ' title="' + errEsc(a.full) + '"' : '') + '><i class="ti ' + (a.red ? 'ti-alert-circle' : 'ti-alert-triangle') +
           '" aria-hidden="true"></i>' + a.t + ' <span class="ovab-sub">' + a.s + '</span>' + (a.r ? ' <span class="ovab-sub">· ' + errEsc(a.r) + '</span>' : '') + '</span>';
  }).join('');
  var more = alerts.length > 3 ? '<span class="ovab-more">и ещё ' + (alerts.length - 3) + '</span>' : '';
  bar.innerHTML =
    '<div class="ovab ' + (hasRed ? 'ovab-red' : 'ovab-amber') + '">' +
      '<div class="ovab-list">' + items + more + '</div>' +
      '<span class="panel-link" onclick="switchPage(\'notifications\')">Все →</span>' +
    '</div>';
}

// ===== Исключения задания: человеческий ввод <-> аргументы robocopy =====
// Служба подставляет значение в /XD и /XF как есть, поэтому каждый путь
// обязан быть в кавычках: в них бывают пробелы («Департамент Альтаир»).
// Оператору кавычки печатать не нужно — форма ставит и снимает их сама,
// а несколько значений разделяются точкой с запятой (пробел разделителем
// быть не может ровно из-за пробелов в путях).
function plXsToText(s) {
  s = String(s || '').trim();
  if (!s) return '';
  const out = [];
  const re = /"([^"]*)"|(\S+)/g;
  let m;
  while ((m = re.exec(s)) !== null) out.push(m[1] !== undefined ? m[1] : m[2]);
  return out.join('; ');
}
function plTextToXs(t) {
  return String(t || '').split(';')
    .map(x => x.trim())
    .filter(x => x !== '')
    .map(x => '"' + x.replace(/"/g, '') + '"')
    .join(' ');
}

/* Подробности запуска: те же строки по заданиям, что были раньше, но по кнопке.
   Прятать целиком нельзя - когда что-то пошло не так, оператор идёт именно туда. */
function plToggleRunAll(planId) {
  const el = document.getElementById('pl-run-all-' + planId);
  const btn = document.getElementById('pl-run-all-btn-' + planId);
  if (!el) return;
  const open = el.style.display !== 'none';
  el.style.display = open ? 'none' : 'block';
  if (btn) btn.textContent = open ? btn.dataset.closed : btn.dataset.open;
}

/* ===== Сводка после запуска плана (03.09.2026) =====
   Источник данных - база через /api/runs, а не ответ POST /run: ответ приходит
   только когда отработал весь план, и привязывать к нему появление сводки
   значит держать оператора на надписи «Копирование…» минутами. Здесь сводка
   появляется сразу, как только опрос прогресса увидел, что копирование
   закончилось, и переживает обновление страницы.
   Пакет определяем по batch_id самого свежего прогона: у всех заданий одного
   запуска он общий. У одиночного запуска задания batch_id может не быть -
   тогда пакет из одного прогона. */
async function plRenderRunSummary(planId) {
  const box = document.getElementById('pl-run-result-' + planId);
  if (!box) return;
  try {
    const r = await fetch('plans_api.php?path=runs&plan_id=' + planId + '&limit=60');
    const d = await r.json();
    let runs = (d && d.runs) ? d.runs.slice() : [];
    if (!runs.length) { box.innerHTML = ''; return; }
    // порядок ответа API не считаем гарантированным - сортируем сами по id
    runs.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
    const bid = runs[0].batch_id || '';
    const pack = bid ? runs.filter(x => (x.batch_id || '') === bid) : [runs[0]];
    pack.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
    box.innerHTML = plRunSumHtml(planId, pack);
  } catch (e) {}
}

function plRunSumHtml(planId, pack) {
  let okN = 0, warnN = 0, errN = 0, stopN = 0, bytesSum = 0, filesSum = 0, durSum = 0;
  const probs = [];
  let detail = '';
  for (const r of pack) {
    const st = r.status || 'error';
    if (st === 'success') okN++;
    else if (st === 'warning') warnN++;
    else if (st === 'stopped') stopN++;
    else errN++;
    bytesSum += Number(r.bytes_copied || r.bytes || 0);
    filesSum += Number(r.files_total || 0);
    durSum += Number(r.duration_sec || 0);
    const cls = st === 'success' ? 'ok' : (st === 'warning' ? 'warn' : (st === 'stopped' ? 'info' : 'err'));
    const label = st === 'success' ? 'успешно' : (st === 'warning' ? 'предупреждение' : (st === 'stopped' ? 'остановлено оператором' : 'ошибка'));
    const name = plRunTitle(r) || ('задание #' + (r.job_id ?? '?'));
    const reasonMain = plSplitReason(r.reason).main;
    const reason = (reasonMain ? '<div class="pl-run-reason">' + plEsc(reasonMain) + '</div>' : '') + plReasonNoteHtml(r.reason);
    const logBtn = r.id ? '<button class="pl-log-btn" onclick="plShowLog(' + r.id + ')"><i class="ti ti-file-text" aria-hidden="true"></i> Подробный лог</button>' : '';
    detail += '<div class="pl-run-line ' + cls + '"><b>' + plEsc(name) + '</b> — ' + label
           + ' · файлов: ' + (r.files_total ?? 0) + ' · ' + (r.duration_sec ?? 0) + ' с'
           + reason + logBtn
           + '<div id="pl-log-' + r.id + '" class="pl-log-box" style="display:none;"></div></div>';
    if (plRunProblem(r)) probs.push({ name: name, note: plRunNoteHtml(r, true) });
  }
  const word = plcJobsWord(pack.length);
  const bid = (pack[0] && pack[0].batch_id) || '';  // без пакета кнопка общего лога не нужна
  // Одна строка вместо плиток: четыре крупные плитки для плана из одного
  // задания занимали пол-экрана ни за что. Счётчики показываем только когда
  // есть о чём сообщать - при полном успехе они лишний шум.
  let mark = '<span class="pl-sum-ok">\u2713</span>';
  let title = 'Запуск завершён';
  if (errN > 0) { mark = '<span class="pl-sum-err">\u2715</span>'; title = 'Завершён с ошибками'; }
  else if (stopN > 0) { mark = '<span class="pl-sum-info">\u25a0</span>'; title = 'Запуск остановлен'; }
  else if (warnN > 0) { mark = '<span class="pl-sum-warn">\u25b2</span>'; title = 'Завершён с замечаниями'; }
  let counts = '';
  if (warnN > 0 || errN > 0 || stopN > 0) {
    counts = ' · <span class="pl-sum-ok">' + okN + ' успешно</span>'
      + (warnN ? ' · <span class="pl-sum-warn">' + warnN + ' ' + (warnN === 1 ? 'замечание' : 'замечания') + '</span>' : '')
      + (errN ? ' · <span class="pl-sum-err">' + errN + ' ' + (errN === 1 ? 'ошибка' : 'ошибок') + '</span>' : '')
      + (stopN ? ' · <span class="pl-sum-info">остановлено: ' + stopN + '</span>' : '');
  }
  const vol = bytesSum > 0 ? plcFmtBytes(bytesSum) : (filesSum > 0 ? filesSum + ' файлов' : '');
  const sum = '<div class="pl-run-sum1">' + mark + '<b>' + title + '</b>'
    + '<span class="pl-sum-meta">' + pack.length + ' ' + word
    + (durSum > 0 ? ' · ' + plcFmtDur(durSum) : '')
    + (vol ? ' · ' + vol : '') + counts + '</span>'
    + '<button type="button" class="pl-sum-more" id="pl-run-all-btn-' + planId + '"'
    + ' data-open="свернуть" data-closed="подробнее \u25be"'
    + ' onclick="plToggleRunAll(' + planId + ')">подробнее \u25be</button>'
    + (bid ? '<button type="button" class="pl-sum-log" onclick="plDownloadCombinedLog(\'' + bid + '\')">общий лог</button>' : '')
    + '</div>';
  return sum + '<div id="pl-run-all-' + planId + '" style="display:none;">' + detail + '</div>';
}

/* ===== Пометка «идёт запуск» в панели «Последний запуск» (03.09.2026) =====
   Панель показывает результат ПРОШЛОГО запуска, и пока идёт новый, оператор
   видел зелёное «Успешно» - ровно в тот момент, когда копирование ещё не
   закончилось. Плашку ставит и снимает опрос прогресса.
   Вставляем отдельным узлом, а не перерисовкой панели: карточки планов
   перерисовываются авто-обновлением, и перерисовывать их из опроса значило бы
   драться с ним за один и тот же участок страницы. Если авто-обновление
   всё-таки заменит карточку, следующий тик (2 секунды) вернёт плашку. */
function plcRunBadge(planId, p) {
  const box = document.getElementById('plc-right-' + planId);
  if (!box) return;
  let el = document.getElementById('plc-run-badge-' + planId);
  if (!p) { if (el) el.remove(); return; }
  if (!el) {
    el = document.createElement('div');
    el.id = 'plc-run-badge-' + planId;
    el.className = 'plc-r-run';
    box.insertBefore(el, box.firstChild);
  }
  const many = Number(p.job_count) > 1;
  const scan = (p.phase === 'scanning' || p.phase === 'starting');
  const pct = Math.max(0, Math.min(100, parseFloat(p.percent || 0)));
  el.innerHTML = '<span class="plc-run-dot"></span><b>идёт запуск</b>'
    + (many ? '<span class="plc-run-idx">задание ' + p.job_index + ' из ' + p.job_count + '</span>' : '')
    + (scan ? '<span class="plc-run-idx">подготовка</span>' : '')
    + '<div class="plc-run-track"><div class="plc-run-fill" style="width:' + (scan ? 0 : pct) + '%;"></div></div>';
}

/* ===== Прогоны пакета для общего лога (03.09.2026, §25 уровень 2) =====
   Раньше лог собирался из plBatchRunsCache - а туда попадало то, что вернула
   «История»: уже отфильтрованное и порезанное пагинацией. Поэтому в скачанном
   логе было «Задание 1 из 15» при шестнадцати прогонах, и не хватало ровно
   сбойного: фильтр «успешно» его отбрасывал. Теперь пакет берётся запросом по
   batch_id, а служба при таком запросе снимает фильтр статуса принудительно.
   Кэш остался запасным вариантом и нужен по делу: у одиночного запуска задания
   batch_id может отсутствовать, и тогда ключ выглядит как run-123 - запрашивать
   по нему нечего. Порядок восстанавливаем по id: прогоны создаются службой в
   порядке выполнения заданий, поэтому id монотонен внутри пакета. */
async function plBatchRunsFetch(batchKey) {
  const key = String(batchKey || '');
  if (!key || key.indexOf('run-') === 0) return plBatchRunsCache[key] || [];
  try {
    const res = await fetch('plans_api.php?path=runs&limit=200&batch_id=' + encodeURIComponent(key));
    const d = await res.json();
    const runs = (d && d.runs) ? d.runs.slice() : [];
    if (!runs.length) return plBatchRunsCache[key] || [];
    runs.sort((a, b) => (Number(a.id) || 0) - (Number(b.id) || 0));
    return runs;
  } catch (e) {
    return plBatchRunsCache[key] || [];
  }
}

/* Короткое имя задания для шапок (03.09.2026). У заданий нет собственного
   названия: при создании им ставится имя плана, поэтому все шестнадцать
   заданий FILESERVER46 назывались одинаково, и в общем логе это выглядело как
   «Задание 8 из 16 — FILESERVER46». Последний сегмент источника отвечает на
   вопрос «какое именно задание» без лишних слов.
   source_path отдаётся /api/runs с 03.09.2026; если поля нет (ответ старой
   службы или прогон без задания), откатываемся на прежнее имя, чтобы шапка не
   осталась пустой. */
function plRunTitle(r) {
  let s = String((r && r.source_path) || '');
  while (s.length && (s.charAt(s.length - 1) === '\\' || s.charAt(s.length - 1) === '/')) s = s.slice(0, -1);
  if (s) {
    const seg = s.split(/[\\/]/).pop();
    if (seg) return seg;
  }
  return (r && (r.job_name || r.plan_name)) || '';
}

/* Подсветка лога при просмотре на странице (03.09.2026). Скачанный .txt
   остаётся обычным текстом - цвета там невозможны, и это правильно: файл
   уходит в переписку и должен читаться где угодно.
   Красим ровно то, что оператор ищет в логе глазами: границы между заданиями,
   шапку задания, строку результата и строки ошибок robocopy. Остальное не
   трогаем - подсветка всего превращается в пестроту, в которой снова ничего
   не видно.
   На вход принимает УЖЕ экранированный текст (plEsc), поэтому вставка своих
   тегов безопасна: содержимое лога к этому моменту тегом стать не может. */
function plLogHighlight(escaped) {
  return String(escaped || '').split('\n').map(function (line) {
    const t = line.trim();
    if (t.length >= 20 && /^=+$/.test(t)) return '<span class="pl-log-sep">' + line + '</span>';
    if (/^Задание \d+ из \d+/.test(t)) return '<span class="pl-log-jobhead">' + line + '</span>';
    if (/·\s*(успешно|предупреждение|ошибка|остановлено оператором)\s*·/.test(line)) {
      // Красим ТОЛЬКО слово результата, а не строку целиком: жёлтая строка
      // сливалась с жёлтым разделителем, и «предупреждение» в ней терялось -
      // именно то, что оператор и должен заметить. Дата и цифры остаются серыми,
      // поэтому цветное пятно в этом месте одно и означает ровно одно.
      return '<span class="pl-log-runhead">' + line.replace(
        /(успешно|предупреждение|ошибка|остановлено оператором)/,
        function (w) {
          const c = w === 'ошибка' ? 'pl-log-err'
            : (w === 'предупреждение' ? 'pl-log-warn'
            : (w === 'успешно' ? 'pl-log-ok' : 'pl-log-info'));
          return '<b class="' + c + '">' + w + '</b>';
        }) + '</span>';
    }
    // строки самого robocopy: код ошибки и исчерпанные повторы
    if (/(?:ОШИБКА|ERROR)\s+\d+\s+\(0x/.test(line) || /ПРЕВЫШЕН ПРЕДЕЛ|Retry limit exceeded/i.test(line)) {
      return '<span class="pl-log-err">' + line + '</span>';
    }
    return line;
  }).join('\n');
}

/* ===== Карточка «Мониторинга»: пары «ключ — значение» (03.09.2026) =====
   Было: три значения через точку без подписей - «22,1 MB/s · 14m 59s ·
   03.09.2026 20:20». Что из этого скорость, что длительность и что время
   завершения, приходилось угадывать; часть строк приходила готовой от монитора
   (латинские единицы, запятая) и не совпадала с форматом портала.
   Стало: у каждого числа есть имя, единицы форматирует портал, а состав строк
   зависит от того, что сейчас происходит с сервером - для идущей и для
   зависшей копии оператору нужны совсем другие поля, чем для завершённой. */
function monWhen(unix) {
  if (!unix) return null;
  const d = new Date(unix * 1000);
  const pad = n => String(n).padStart(2, '0');
  const hm = pad(d.getHours()) + ':' + pad(d.getMinutes());
  const now = new Date();
  const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, now)) return 'сегодня в ' + hm;
  const y = new Date(now.getTime() - 86400000);
  if (sameDay(d, y)) return 'вчера в ' + hm;
  return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + ' в ' + hm;
}

function monStatusWord(h, key) {
  if (key === 'hung') return 'зависла ' + (h.hang_minutes || 0) + ' мин';
  if (key === 'running') return 'идёт';
  if (key === 'failed') return 'ошибка';
  if (key === 'nodata') return 'нет данных';
  return 'успешно';
}

function monKv(k, v, cls) {
  if (v === null || v === undefined || v === '') return '';
  return '<div class="mon-kv"><span>' + k + '</span><b' + (cls ? ' class="' + cls + '"' : '') + '>' + v + '</b></div>';
}

function monCardRows(h, key) {
  const dash = '<span class="mon-dash">нет данных</span>';
  let out = '';
  if (key === 'running' || key === 'hung') {
    // У идущей копии время завершения ещё не существует, зато важны три вещи:
    // давно ли идёт, сколько уже записано и растёт ли файл. Последнее и есть
    // признак зависания, поэтому у зависшей копии эта строка янтарная.
    const el = liveElapsedText(h);
    out += monKv('Идёт', el ? el : dash);
    const written = h.tib_written > 0 ? h.tib_written : h.tib_size;
    const pct = (h.progress_percent != null) ? ' · ≈' + h.progress_percent + '%' : '';
    out += monKv('Записано', written > 0 ? fmtBytes(written) + pct : dash);
    out += monKv('Скорость', liveSpeedText(h) || '<span class="mon-dash">измеряется</span>');
    if (h.tib_mtime) {
      const stale = isStaleRunning(h) || key === 'hung';
      out += monKv(stale ? 'Файл не растёт' : 'Файл обновлён', fmtAgo(h.tib_mtime), stale ? 'mon-warn' : '');
    }
    return out;
  }
  if (key === 'nodata') {
    out += monKv('Монитор', '<span class="mon-dash">не отвечает</span>');
    out += monKv('Последняя копия', monWhen(h.last_backup_time) || dash);
    return out;
  }
  // завершённые: успешно и с ошибкой - состав одинаковый, разница в статусе
  out += monKv(key === 'failed' ? 'Завершилось' : 'Завершено', monWhen(h.last_backup_time) || dash);
  out += monKv('Длительность', h.duration_seconds > 0 ? fmtElapsed(h.duration_seconds) : dash);
  const measured = h.speed_avg > 0 ? fmtSpeed(h.speed_avg) : null;
  const derived = measured ? null : fmtSpeed(h.speed_avg_derived);
  if (measured) out += monKv('Скорость', measured);
  else if (derived) out += monKv('Скорость', '<span title="Монитор не успел измерить: короткая копия уложилась между двумя циклами опроса. Значение выведено из объёма и длительности." class="mon-est">≈' + derived + '</span>');
  else out += monKv('Скорость', dash);
  const size = h.tib_size > 0 ? h.tib_size : 0;
  if (size > 0) out += monKv('Объём', fmtBytes(size));
  return out;
}

/* ===== Строка таблицы «Мониторинга» (03.09.2026) =====
   Колонки одни для всех состояний, но смысл значений разный, поэтому текст
   проговаривает его словом: «завершена сегодня 20:20» против «начата 21:08».
   Слово «идёт» живёт только в колонке состояния - в длительности оно
   дублировалось («идёт» + «идёт 1 ч 4 мин»).
   У зависшей копии скорость показываем как «—», а не «0 МБ/с»: ноль читался бы
   как измеренная нулевая скорость, тогда как правда в подстроке «файл не
   растёт» - именно она и есть признак зависания. */
function monDash(t) { return '<span class="mon-dash">' + (t || '—') + '</span>'; }

function monTimeText(h, key) {
  if (key === 'running' || key === 'hung') {
    const st = h.running_since ? monWhen(Number(h.running_since)) : null;
    return st ? 'начата ' + st.replace('сегодня в ', 'в ') : monDash();
  }
  const w = monWhen(h.last_backup_time);
  if (!w) return monDash();
  // У завершённой копии слово не нужно: колонка «Состояние» уже сказала, что
  // копия закончилась, и «завершена сегодня в 20:20» читалось коряво.
  return (key === 'nodata' ? 'последняя ' : '') + w;
}

function monRowHtml(h, key) {
  const live = (key === 'running' || key === 'hung');
  const stale = live && (isStaleRunning(h) || key === 'hung');

  let dur;
  if (live) dur = liveElapsedText(h) || monDash();
  else dur = h.duration_seconds > 0 ? fmtElapsed(h.duration_seconds) : monDash();

  let spd;
  if (live) {
    spd = liveSpeedText(h) || monDash(stale ? '—' : 'измеряется');
  } else {
    const measured = h.speed_avg > 0 ? fmtSpeed(h.speed_avg) : null;
    const derived = measured ? null : fmtSpeed(h.speed_avg_derived);
    if (measured) spd = measured;
    else if (derived) spd = '<span class="mon-est" title="Монитор не успел измерить: короткая копия уложилась между двумя циклами опроса. Значение выведено из объёма и длительности.">≈' + derived + '</span>';
    else spd = monDash();
  }

  const bytes = live ? (h.tib_written > 0 ? h.tib_written : h.tib_size) : h.tib_size;
  const vol = bytes > 0 ? fmtBytes(bytes) : monDash();

  let row = '<tr class="mon-row' + (stale ? ' warn' : '') + '" onclick="openHistory(\'' + h.host + '\')">'
    + '<td class="mon-host">' + h.host + '</td>'
    + '<td class="mon-state mon-st-' + key + '">' + '<span class="st-ic ' + STATUS_META[key].pill + '"><i class="ti ' + STATUS_META[key].icon + '" aria-hidden="true"></i>' + monStatusWord(h, key) + '</span>' + '</td>'
    + '<td class="mon-when">' + monTimeText(h, key) + '</td>'
    + '<td class="mon-num">' + dur + '</td>'
    + '<td class="mon-num">' + spd + '</td>'
    + '<td class="mon-num">' + vol + '</td>'
    + '</tr>';

  // Подстрока с полосой - только у идущих: она отвечает на вопрос «двигается
  // ли вообще», который к завершённым копиям не относится.
  if (live) {
    const pct = (h.progress_percent != null) ? Math.max(0, Math.min(100, Number(h.progress_percent))) : null;
    const bits = [];
    if (pct != null) bits.push('≈' + pct + '%');
    if (h.tib_mtime) {
      const since = Math.max(0, Math.floor(Date.now() / 1000) - Number(h.tib_mtime));
      const ago = fmtElapsed(since) || 'меньше минуты';
      bits.push(stale ? 'файл не растёт ' + ago : 'файл обновлён ' + ago + ' назад');
    }
    if (pct != null || bits.length) {
      const bar = (pct != null)
        ? '<div class="mon-bar"><div class="mon-bar-fill' + (stale ? ' warn' : '') + '" style="width:' + pct + '%;"></div></div>'
        : '';
      row += '<tr class="mon-sub' + (stale ? ' warn' : '') + '" onclick="openHistory(\'' + h.host + '\')">'
        + '<td colspan="6">' + bar + '<div class="mon-sub-txt">' + bits.join(' · ') + '</div></td></tr>';
    }
  }
  return row;
}

/* ===== Страница «Серверы»: состояние агентов и хранилища (03.09.2026) =====
   Страница отвечает не на вопрос «что с копиями» (это «Мониторинг»), а на
   вопрос «что с самим мониторингом»: отчитывается ли агент, той ли он версии,
   проходит ли запись на хранилище, в порядке ли каталогизация.
   Главное, чего не хватало: свежесть отчёта. Молчащий агент означает, что все
   остальные цифры по этому серверу устарели, а страница показывала их как
   действительные - и абсолютное «03.09.2026 23:13» оператору приходилось
   сравнивать с текущим временем в голове. */

// Задача монитора выполняется раз в 5 минут, поэтому три пропущенных цикла -
// уже повод сказать «молчит», а три часа тишины - это «данных нет».
const AGENT_QUIET_MIN = 15;
const AGENT_DEAD_MIN = 180;

function agentState(h) {
  const t = Number(h.last_update || 0);
  if (!t) return { level: 'dead', text: 'нет отчётов', cls: 'srv-err', title: 'Монитор ни разу не отчитался' };
  const sec = Math.max(0, Math.floor(Date.now() / 1000) - t);
  const min = Math.floor(sec / 60);
  const human = fmtElapsed(sec) || 'меньше минуты';
  // Норма нейтральна: зелёное «на связи» в каждой из шестнадцати строк
  // перебивало то единственное, на что смотреть и нужно.
  if (min <= AGENT_QUIET_MIN) return { level: 'ok', text: 'на связи', cls: 'srv-dim', title: 'Последний отчёт ' + human + ' назад' };
  if (min >= AGENT_DEAD_MIN) return { level: 'dead', text: 'молчит ' + human, cls: 'srv-err', title: 'Данные по этому серверу устарели' };
  return { level: 'quiet', text: 'молчит ' + human, cls: 'srv-warn', title: 'Пропущено больше трёх циклов опроса' };
}

// Версии сравниваем по числам, а не строками: '7.1.10' строкой меньше '7.1.6'.
function srvVerCmp(a, b) {
  const A = String(a || '').split('.').map(x => parseInt(x, 10) || 0);
  const B = String(b || '').split('.').map(x => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const d = (A[i] || 0) - (B[i] || 0);
    if (d) return d;
  }
  return 0;
}
// Эталон - самая свежая версия среди хостов: отдельного места, где записана
// «актуальная», нет, а при раскатке важно видеть, кто не обновился.
function srvLatestVersion() {
  let best = '';
  (allHosts || []).forEach(h => { if (h.version && srvVerCmp(h.version, best) > 0) best = h.version; });
  return best;
}
function srvVerOld(h, latest) {
  return !!(h.version && latest && srvVerCmp(h.version, latest) < 0);
}

function srvCatalogCell(h) {
  const st = String(h.catalog_status || '');
  if (st === 'SUCCESS') return '<span class="srv-dim">ок</span>';
  if (st === 'FAILED') {
    const err = String(h.catalog_error || '').replace(/"/g, '&quot;');
    return '<span class="srv-err"' + (err ? ' title="' + err + '"' : '') + '>сбой</span>';
  }
  return '<span class="srv-dim">—</span>';
}

// Время ПОСЛЕДНЕЙ ЗАВЕРШЁННОЙ копии: у идущей копии финального лога ещё нет,
// и монитор отдаёт время предыдущей. Значение верное, но без пометки читается
// как время текущей.
function srvLastCell(h) {
  const w = monWhen(h.last_backup_time);
  if (!w) return '<span class="srv-dim">—</span>';
  if (!h.running) return w;
  return '<span title="Текущая копия ещё не завершена, показано время предыдущей">' + w
    + ' <span class="srv-dim">(пред.)</span></span>';
}

/* Результат копии на странице «Серверы» — обычным текстом, а не плашкой
   (03.09.2026). Плашка с зелёным фоном делала строку выше и перетягивала на
   себя внимание в каждой из шестнадцати строк, хотя смысл её - «всё в норме».
   Цвет остаётся, но только буквами: зелёное «успешно», красная «ошибка».
   На «Мониторинге» плашка не используется, а на других страницах pillHtml
   остаётся как был - он там уместен. */
function srvCopyCell(h) {
  const key = statusKey(h);
  const cls = key === 'success' ? 'srv-ok'
    : (key === 'failed' ? 'srv-err'
    : (key === 'hung' ? 'srv-warn'
    : (key === 'running' ? 'srv-run' : 'srv-dim')));
  return { text: '<span class="st-ic ' + STATUS_META[key].pill + '"><i class="ti ' + STATUS_META[key].icon + '" aria-hidden="true"></i>' + monStatusWord(h, key) + '</span>', cls: cls };
}

// ---------- Оборудование хранилищ (08.09.2026) ----------
// Данные из PC0306 через monitor_api: api.php?path=storages/hardware.
// Шаблон "Synology DiskStation" (SNMP v2c) на Backup/FILESERVER44/FILESERVER46.
// Стиль - как панели «Обзора»: заголовок, факты строкой, таблица с обычными
// заголовками колонок. Цветом помечаем ТОЛЬКО отклонения (правка 08.09.2026).
let hwCollapsed = {};
let hwData = null;
const HW_LV = { ok: '', info: 'hw-info', warn: 'hw-warn', crit: 'hw-crit' };
function hwCls(lv) { return HW_LV[lv] || ''; }
function hwPlural(n, forms) {
  const n10 = n % 10, n100 = n % 100;
  if (n10 === 1 && n100 !== 11) return forms[0];
  if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return forms[1];
  return forms[2];
}
function hwSlotRu(slot) { return String(slot || '').replace(/^Disk\b/, 'Диск'); }
function hwFact(lbl, val, lv) {
  return '<span class="hw-fact"><span class="hw-fact-lbl">' + lbl + '</span>'
    + '<span class="' + hwCls(lv) + '">' + val + '</span></span>';
}
function hwToggle(host) { hwCollapsed[host] = !hwIsCollapsed(host); hwPaint(); }
function hwFanText(s) {
  const sys = s.system || {};
  if (sys.fan_system_level === 'ok' && sys.fan_cpu_level === 'ok') return ['норма', 'ok'];
  const bad = [];
  if (sys.fan_system_level !== 'ok') bad.push('корпус: ' + sys.fan_system);
  if (sys.fan_cpu_level !== 'ok') bad.push('процессор: ' + sys.fan_cpu);
  const lv = (sys.fan_system_level === 'crit' || sys.fan_cpu_level === 'crit') ? 'crit' : 'warn';
  return [bad.join(', '), lv];
}
function hwStateLine(s) {
  if (!s.online) return ['нет ответа по SNMP', 'crit'];
  const bad = (s.issues || []).filter(i => i.level === 'warn' || i.level === 'crit');
  if (bad.length) return [bad.map(i => i.text).join(' &middot; '), s.level];
  if (s.disks_free > 0) {
    return [s.disks_free + ' ' + hwPlural(s.disks_free, ['диск', 'диска', 'дисков'])
      + ' в резерве, не входит в пул', 'info'];
  }
  return ['все проверки в норме', 'ok'];
}
function hwDiskRow(d) {
  const temp = (d.temp_c === null || d.temp_c === undefined)
    ? '<span class="hw-dash">&mdash;</span>'
    : '<span class="' + hwCls(d.temp_level) + '">' + d.temp_c + ' &deg;C</span>';
  return '<tr>'
    + '<td class="hw-slot">' + hwSlotRu(d.slot) + '</td>'
    + '<td class="hw-dim">' + (d.model || '&mdash;') + '</td>'
    + '<td class="hw-dim">' + (d.type || '&mdash;') + '</td>'
    + '<td class="' + hwCls(d.status_level) + '">' + d.status + '</td>'
    + '<td class="hw-dim">' + (d.health_level === 'ok' ? d.health
        : '<span class="' + hwCls(d.health_level) + '">' + d.health + '</span>') + '</td>'
    + '<td class="hw-num">' + temp + '</td>'
    + '</tr>';
}
function hwCardHtml(s) {
  const st = hwStateLine(s);
  const sys = s.system || {};
  const sub = [s.model, s.dsm, s.serial ? 'S/N ' + s.serial : '', s.ip].filter(Boolean).join(' &middot; ');
  const collapsed = hwIsCollapsed(s.host);
  const head = '<div class="hw-head" onclick="hwToggle(\'' + s.host + '\')">'
    + '<span class="hw-name">' + s.host + '</span>'
    + '<span class="hw-sub">' + sub + '</span>'
    + '<span class="hw-state ' + hwCls(st[1]) + '">' + st[0] + '</span>'
    + '<i class="ti ' + (collapsed ? 'ti-chevron-right' : 'ti-chevron-down') + ' hw-chev" aria-hidden="true"></i>'
    + '</div>';
  if (collapsed) return '<div class="panel hw-card">' + head + '</div>';
  const fan = hwFanText(s);
  const facts = '<div class="hw-facts">'
    + hwFact('система', sys.status || '&mdash;', sys.status_level)
    + hwFact('питание', sys.power || '&mdash;', sys.power_level)
    + hwFact('вентиляторы', fan[0], fan[1])
    + hwFact('корпус', (s.temp_c === null || s.temp_c === undefined) ? '&mdash;' : s.temp_c + ' &deg;C', s.temp_level)
    + hwFact('процессор', (s.cpu_busy === null || s.cpu_busy === undefined) ? '&mdash;' : s.cpu_busy + ' %', 'ok')
    + hwFact('очередь 1 мин', (s.load && s.load.m1 !== null && s.load.m1 !== undefined)
        ? String(s.load.m1).replace('.', ',') : '&mdash;', 'ok')
    + hwFact('диски', s.disks_total + ', в работе ' + s.disks_in_work, 'ok')
    + '</div>';
  const disks = '<div class="hw-tbl-wrap"><table class="hw-tbl">'
    + '<colgroup><col class="hw-c1"><col class="hw-c2"><col class="hw-c3">'
    + '<col class="hw-c4"><col class="hw-c5"><col class="hw-c6"></colgroup>'
    + '<thead><tr><th>Слот</th><th>Модель</th><th>Тип</th><th>Состояние</th>'
    + '<th>Здоровье</th><th class="hw-num">Температура</th></tr></thead><tbody>'
    + (s.disks || []).map(hwDiskRow).join('') + '</tbody></table></div>';
  const raid = (s.raid || []).slice()
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'ru'))
    .map(r => r.name + ' &mdash; <span class="' + hwCls(r.level) + '">' + r.status + '</span>')
    .join(', ');
  const foot = '<div class="hw-foot">'
    + '<span class="hw-fact"><span class="hw-fact-lbl">пулы и тома</span>'
    + (raid || '<span class="hw-dash">нет данных</span>') + '</span>'
    + '<span class="hw-fact"><span class="hw-fact-lbl">обновление DSM</span>'
    + '<span class="' + hwCls(sys.upgrade_level) + '">' + (sys.upgrade || '&mdash;') + '</span></span>'
    + '</div>';
  return '<div class="panel hw-card">' + head + facts + disks + foot + '</div>';
}
function hwPaint() {
  const el = document.getElementById('hwCards');
  if (!el || !hwData) return;
  const servers = hwData.servers || [];
  if (!servers.length) { el.innerHTML = '<div class="empty-hint">Нет данных по оборудованию</div>'; return; }
  el.innerHTML = servers.map(hwCardHtml).join('');
}
async function renderHardware() {
  const el = document.getElementById('hwCards');
  if (!el) return;
  if (!hwData) el.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  try {
    const res = await fetch('api.php?path=storages/hardware');
    hwData = await res.json();
    hwPaint();
  } catch (e) {
    console.error(e);
    el.innerHTML = '<div class="empty-hint">Не удалось получить данные об оборудовании</div>';
  }
}

// ---------- Электропитание: ИБП APC (08.09.2026) ----------
// Данные из PC0306 через monitor_api: api.php?path=power.
// Строй тот же, что у «Оборудования»: шапка, факты строкой, группы
// параметров, сворачивание по клику. Цвет - только на отклонениях.
// Здесь же плашка «Температура в серверной» в шапке портала: среднее
// по внешним датчикам на картах ИБП, считается на стороне monitor_api.
let pwCollapsed = {};
let pwData = null;
function pwZ(v) { return (v === null || v === undefined || v === '') ? null : v; }
function pwNum(v, unit) {
  if (pwZ(v) === null) return '&mdash;';
  return String(v).replace('.', ',') + (unit ? ' ' + unit : '');
}
function pwFact(lbl, val, lv) {
  return '<span class="hw-fact"><span class="hw-fact-lbl">' + lbl + '</span>'
    + '<span class="' + hwCls(lv) + '">' + val + '</span></span>';
}
function pwRow(lbl, val, lv) {
  return '<div class="pw-row"><span class="pw-row-lbl">' + lbl + '</span>'
    + '<span class="pw-row-val ' + hwCls(lv) + '">' + val + '</span></div>';
}
function pwToggle(host) { pwCollapsed[host] = !pwIsCollapsed(host); pwPaint(); }
function pwStateLine(s) {
  if (!s.online) return ['нет ответа по SNMP', 'crit'];
  const bad = (s.issues || []).filter(i => i.level === 'warn' || i.level === 'crit');
  if (bad.length) return [bad.map(i => i.text).join(' &middot; '), s.level];
  const b = s.battery || {};
  return [(s.mode || '') + ', батарея ' + String(b.status || ''), 'ok'];
}
function pwCardHtml(s) {
  const b = s.battery || {}, i = s.input || {}, o = s.output || {};
  const st = pwStateLine(s);
  const sub = [s.model, s.serial ? 'S/N ' + s.serial : '', s.ip].filter(Boolean).join(' &middot; ');
  const collapsed = pwIsCollapsed(s.host);
  const head = '<div class="hw-head" onclick="pwToggle(\'' + s.host + '\')">'
    + '<span class="hw-name">' + (s.name || s.host) + '</span>'
    + '<span class="hw-sub">' + sub + '</span>'
    + '<span class="hw-state ' + hwCls(st[1]) + '">' + st[0] + '</span>'
    + '<i class="ti ' + (collapsed ? 'ti-chevron-right' : 'ti-chevron-down') + ' hw-chev" aria-hidden="true"></i>'
    + '</div>';
  if (collapsed) return '<div class="panel hw-card">' + head + '</div>';
  const facts = '<div class="hw-facts">'
    + pwFact('режим', s.mode || '&mdash;', s.mode_level)
    + pwFact('заряд', pwNum(b.charge, '%'), b.charge_level)
    + pwFact('автономность', b.runtime_text || '&mdash;', b.runtime_level)
    + pwFact('нагрузка', pwNum(o.load, '%'), o.load_level)
    + pwFact('батарея', pwNum(b.temp_c, '&deg;C'), b.temp_level)
    + pwFact('в шкафу', pwNum(s.room_temp, '&deg;C'), 'ok')
    + '</div>';
  const groups = '<div class="pw-groups">'
    + '<div class="pw-g"><div class="pw-g-title">Вход</div>'
      + pwRow('напряжение', pwNum(i.voltage, 'В'), i.voltage_level)
      + pwRow('частота', pwNum(i.frequency, 'Гц'), 'ok')
      + pwRow('последний переход на батарею', i.fail_cause || '&mdash;',
              i.fail_level === 'info' ? 'info' : 'ok')
    + '</div>'
    + '<div class="pw-g"><div class="pw-g-title">Выход</div>'
      + pwRow('напряжение', pwNum(o.voltage, 'В'), 'ok')
      + pwRow('нагрузка', pwNum(o.load, '%'), o.load_level)
      + pwRow('ток', pwNum(o.current, 'А'), 'ok')
    + '</div>'
    + '<div class="pw-g"><div class="pw-g-title">Батарея</div>'
      + pwRow('напряжение', pwNum(b.voltage, 'В'), 'ok')
      + pwRow('температура', pwNum(b.temp_c, '&deg;C'), b.temp_level)
      + pwRow('установлена', b.installed || '&mdash;', 'ok')
      + pwRow('замена', b.replace || '&mdash;', b.replace_level)
    + '</div>'
    + '</div>';
  return '<div class="panel hw-card">' + head + facts + groups + '</div>';
}
function pwPaint() {
  const el = document.getElementById('pwCards');
  if (!el || !pwData) return;
  const servers = pwData.servers || [];
  if (!servers.length) { el.innerHTML = '<div class="empty-hint">Нет данных по ИБП</div>'; return; }
  el.innerHTML = servers.map(pwCardHtml).join('');
}
async function renderPower() {
  const el = document.getElementById('pwCards');
  if (!el) return;
  if (!pwData) el.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  try {
    const res = await fetch('api.php?path=power');
    pwData = await res.json();
    pwPaint();
    roomPaint(pwData.room);
  } catch (e) {
    console.error(e);
    el.innerHTML = '<div class="empty-hint">Не удалось получить данные об ИБП</div>';
  }
}

// Плашка «Температура в серверной» в шапке - видна на всех разделах.
// Иконка и цвет по состоянию: норма зелёная, холодно синяя, жарко - пламя.
const ROOM_ICON = { ok: ['ti-snowflake', 'rt-ok'], cold: ['ti-snowflake', 'rt-cold'],
                    hot: ['ti-flame', 'rt-hot'], none: ['ti-snowflake-off', 'rt-none'] };
function roomPaint(r) {
  const el = document.getElementById('roomTemp');
  if (!el) return;
  const st = (r && r.state) ? r.state : 'none';
  const ico = ROOM_ICON[st] || ROOM_ICON.none;
  const val = (r && r.avg !== null && r.avg !== undefined)
    ? String(r.avg).replace('.', ',') + ' &deg;C' : 'нет данных';
  el.className = 'room-temp on';
  el.innerHTML = '<i class="ti ' + ico[0] + ' ' + ico[1] + '" aria-hidden="true"></i>'
    + '<span class="room-temp-lbl">Температура в серверной</span>'
    + '<span class="room-temp-val ' + ico[1] + '">' + val + '</span>';
  const parts = ((r && r.sensors) || []).map(s =>
    s.name + ' — ' + String(s.temp).replace('.', ',') + ' °C');
  if (r && r.text) parts.push('состояние: ' + r.text);
  el.title = parts.length ? parts.join('\n') : 'Датчики ИБП не отвечают';
}
async function renderRoomTemp() {
  if (!document.getElementById('roomTemp')) return;
  try {
    const res = await fetch('api.php?path=power');
    const j = await res.json();
    roomPaint(j.room);
  } catch (e) { console.error(e); }
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderRoomTemp);
} else {
  renderRoomTemp();
}
setInterval(renderRoomTemp, 60000);

// ---------- Уведомления по оборудованию и питанию (08.09.2026) ----------
// Отклонения приходят готовыми из трёх эндпоинтов monitor_api:
// storages/hardware (диски, RAID, вентиляторы, температуры Synology),
// power (ИБП, батареи, вход/выход, температура серверной) и
// disks (свободное место на томах). Формулировки и уровни считает
// бэкенд - здесь только показ, счётчик в меню и «отложить».
//
// «Отложить» (7/30/90 дней) хранится на сервере, а не в браузере:
// отложенное должно быть одинаковым у всех и не теряться при чистке
// кэша. Ключ - «раздел|объект|что», без цифр: иначе отложенное
// возвращалось бы при каждом изменении значения.
const NOTIF_LV = {
  crit: ['ti-alert-octagon', 'hw-crit', 'критично'],
  warn: ['ti-alert-triangle', 'hw-warn', 'предупреждение'],
  info: ['ti-info-circle', 'hw-info', 'к сведению'],
};
const NOTIF_SNOOZE_DAYS = [7, 30, 90];
let notifAll = [];
let notifSnoozed = [];
async function hwPwIssues() {
  const out = [];
  try {
    const j = await (await fetch('api.php?path=storages/hardware')).json();
    (j.issues || []).forEach(i => out.push(Object.assign({ src: 'Оборудование' }, i)));
  } catch (e) { console.error(e); }
  try {
    const j = await (await fetch('api.php?path=power')).json();
    (j.issues || []).forEach(i => out.push(Object.assign({ src: 'Электропитание' }, i)));
    if (j.room) roomPaint(j.room);
  } catch (e) { console.error(e); }
  try {
    const j = await (await fetch('api.php?path=disks')).json();
    (j.issues || []).forEach(i => out.push(Object.assign({ src: 'Свободное место' }, i)));
  } catch (e) { console.error(e); }
  const rank = { crit: 0, warn: 1, info: 2 };
  out.sort((a, b) => (rank[a.level] === undefined ? 9 : rank[a.level])
                   - (rank[b.level] === undefined ? 9 : rank[b.level]));
  return out;
}
function notifKey(i) {
  return (i.src || '') + '|' + (i.host || '') + '|' + (i.subject || i.text || '');
}
function notifDate(ts) {
  const d = new Date(Number(ts) * 1000);
  const p = n => (n < 10 ? '0' : '') + n;
  return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear();
}
function notifSetBadge(issues) {
  const nav = document.querySelector('.nav-item[data-page="notifications"]');
  if (!nav) return;
  let b = nav.querySelector('.nav-badge');
  const bad = issues.filter(i => i.level === 'crit' || i.level === 'warn');
  if (!bad.length) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('span'); nav.appendChild(b); }
  b.className = 'nav-badge' + (bad.some(i => i.level === 'crit') ? ' crit' : '');
  b.textContent = bad.length;
}
function notifParts(i) {
  let subj = i.subject || '', det = i.detail || '';
  if (!subj) {
    const parts = String(i.text || '').split(' — ');
    subj = parts[0] || '';
    det = parts.slice(1).join(' — ');
  }
  return [subj, det];
}
function notifHwRow(i, idx) {
  const m = NOTIF_LV[i.level] || NOTIF_LV.info;
  const p = notifParts(i);
  return '<div class="nhw-row">'
    + '<i class="ti ' + m[0] + ' ' + m[1] + ' nhw-ico" aria-hidden="true"></i>'
    + '<div class="nhw-main">'
      + '<div class="nhw-top"><span class="nhw-host">' + i.host + '</span>'
      + (p[0] ? '<span class="nhw-subj"> · ' + p[0] + '</span>' : '') + '</div>'
      + (p[1] ? '<div class="nhw-det">' + p[1] + '</div>' : '')
    + '</div>'
    + '<div class="nhw-right">'
      + '<div class="nhw-lv ' + m[1] + '">' + m[2] + '</div>'
      + '<div class="nhw-src">' + i.src + '</div>'
    + '</div>'
    + '<div class="nhw-act" id="nhw-act-' + idx + '">'
      + '<button class="nhw-btn" onclick="notifSnoozeMenu(' + idx + ')">'
      + '<i class="ti ti-clock-pause" aria-hidden="true"></i> Отложить</button>'
    + '</div>'
    + '</div>';
}
function notifSnzRow(s, n, still) {
  return '<div class="nhw-row nhw-snz">'
    + '<i class="ti ti-clock-pause nhw-ico nhw-snz-ico" aria-hidden="true"></i>'
    + '<div class="nhw-main">'
      + '<div class="nhw-top"><span class="nhw-host">' + (s.host || '') + '</span>'
      + (s.subject ? '<span class="nhw-subj"> · ' + s.subject + '</span>' : '') + '</div>'
      + '<div class="nhw-snz-det">вернётся ' + notifDate(s.until)
        + (s.author ? ' · отложил ' + s.author : '') + ' на ' + s.days + ' дн.'
        + (still ? '' : ' · сейчас в норме') + '</div>'
    + '</div>'
    + '<div class="nhw-right"><div class="nhw-src">' + (s.source || '') + '</div></div>'
    + '<div class="nhw-act">'
      + '<button class="nhw-btn" onclick="notifUnsnooze(' + n + ')">'
      + '<i class="ti ti-rotate" aria-hidden="true"></i> Вернуть</button>'
    + '</div>'
    + '</div>';
}
function notifSnoozeMenu(idx) {
  const el = document.getElementById('nhw-act-' + idx);
  if (!el) return;
  el.innerHTML = '<span class="nhw-snz-lbl">отложить на</span>'
    + NOTIF_SNOOZE_DAYS.map(d => '<button class="nhw-btn" onclick="notifSnooze('
        + idx + ',' + d + ')">' + d + ' дн.</button>').join('')
    + '<button class="nhw-btn nhw-btn-x" onclick="notifPaint()" title="отмена">'
    + '<i class="ti ti-x" aria-hidden="true"></i></button>';
}
async function notifSnooze(idx, days) {
  const i = notifAll[idx];
  if (!i) return;
  const p = notifParts(i);
  const fd = new FormData();
  fd.append('key', notifKey(i));
  fd.append('days', days);
  fd.append('host', i.host || '');
  fd.append('subject', p[0]);
  fd.append('source', i.src || '');
  try {
    const r = await fetch('notif_api.php?path=notif/snooze', { method: 'POST', body: fd });
    const j = await r.json();
    if (j.snoozes) notifSnoozed = j.snoozes;
  } catch (e) { console.error(e); }
  notifPaint();
}
async function notifUnsnooze(n) {
  const s = notifSnoozed[n];
  if (!s) return;
  const fd = new FormData();
  fd.append('key', s.key);
  try {
    const r = await fetch('notif_api.php?path=notif/unsnooze', { method: 'POST', body: fd });
    const j = await r.json();
    if (j.snoozes) notifSnoozed = j.snoozes;
  } catch (e) { console.error(e); }
  notifPaint();
}
function notifPaint() {
  const snzKeys = new Set(notifSnoozed.map(s => s.key));
  const liveKeys = new Set(notifAll.map(notifKey));
  const active = [];
  notifAll.forEach((i, idx) => { i._idx = idx; if (!snzKeys.has(notifKey(i))) active.push(i); });
  notifSetBadge(active);
  const el = document.getElementById('notifHw');
  if (!el) return;
  let html = '';
  if (!active.length) {
    html += '<div class="empty-hint"><i class="ti ti-circle-check" aria-hidden="true"></i>'
      + ' Диски, RAID, вентиляторы, ИБП, свободное место и температура серверной — в норме</div>';
  } else {
    html += active.map(i => notifHwRow(i, i._idx)).join('');
  }
  if (notifSnoozed.length) {
    html += '<div class="nhw-snz-head"><i class="ti ti-clock-pause" aria-hidden="true"></i>'
      + ' Отложенные · ' + notifSnoozed.length
      + '<span class="nhw-snz-note">вернутся сами</span></div>';
    html += notifSnoozed.map((s, n) => notifSnzRow(s, n, liveKeys.has(s.key))).join('');
  }
  el.innerHTML = html;
}
async function renderNotifHw() {
  notifAll = await hwPwIssues();
  try {
    const j = await (await fetch('notif_api.php?path=notif/snoozes')).json();
    notifSnoozed = j.snoozes || [];
  } catch (e) { console.error(e); notifSnoozed = []; }
  notifPaint();
}
// счётчик в меню держим свежим независимо от открытого раздела
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', renderNotifHw);
} else {
  renderNotifHw();
}
setInterval(renderNotifHw, 120000);

// ---------- Скорость копирования: ноль бывает двух разных видов (08.09.2026) ----------
// Служба пишет speed_mbps = 0 и когда копировать было нечего (bytes_copied = 0),
// и когда всё скопировалось быстрее секунды (duration_sec = 0 -> делить не на что).
// Прочерк путал эти случаи между собой и читался как «данных нет».
function plSpeedText(speedMbps, bytes, durationSec) {
  const s = Number(speedMbps) || 0;
  if (s > 0) {
    return (s >= 100 ? String(Math.round(s)) : s.toFixed(1).replace('.', ',')) + ' МБ/с';
  }
  if ((Number(bytes) || 0) <= 0) return 'нет изменений';
  const d = Number(durationSec) || 0;
  if (d < 1) return 'меньше секунды';
  return '—';
}
// Короткий вариант для узкой колонки «Обзора»: там про нулевой объём уже
// написано в колонке «Объём», поэтому здесь только про быстрый прогон.
function plSpeedShort(speedMbps, bytes, durationSec) {
  const s = Number(speedMbps) || 0;
  if (s > 0) {
    return (s >= 100 ? String(Math.round(s)) : s.toFixed(1).replace('.', ',')) + ' МБ/с';
  }
  if ((Number(bytes) || 0) <= 0) return '—';
  return (Number(durationSec) || 0) < 1 ? '< 1 с' : '—';
}


/* ===== Помощник Robocopy (23.09.2026) =====
   Отвечает не на вопрос «команда robocopy отработала без ошибок», а на вопрос
   «резервная копия появилась». Признак тихого отказа — robocopy не видит файлов
   в ИСТОЧНИКЕ: именно так задание 1CBackup месяц рапортовало «успешно», копируя
   ноль файлов. Правила и пороги живут в службе (GET /api/audit), портал рисует. */

async function plAuditFetch() {
  const r = await fetch('plans_api.php?path=audit');
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return await r.json();
}

/* Счётчик считает только НЕотложенные проблемы: иначе кнопка «отложить»
   ничего не меняла бы на вид и смысл её терялся. */
async function plAuditBadge() {
  const b = document.getElementById('plAuditBadge');
  if (!b) return;
  try {
    const d = await plAuditFetch();
    const n = Number(d.problems || 0);
    b.textContent = String(n);
    b.style.display = n > 0 ? 'inline-block' : 'none';
  } catch (e) {
    b.style.display = 'none';
  }
}

/* Одна причина — одна карточка. Помощник считает по заданиям, а план может
   состоять из многих: 24.09 план 19 (FILESERVER46, 16 заданий) не вышел по
   расписанию и дал 16 одинаковых тревог, среди которых терялась единственная
   настоящая находка — пустой источник у задания 100. Группируем по связке
   план + правило + текст: разные причины в одну карточку не сливаются. */
function plAuditGroupKey(a) {
  return (a.plan_name || '') + '|' + (a.rule || '') + '|' + (a.title || '');
}

function plAuditGroupsHtml(list) {
  const order = [];
  const map = {};
  list.forEach(function (a) {
    const k = plAuditGroupKey(a);
    if (!map[k]) { map[k] = []; order.push(k); }
    map[k].push(a);
  });
  return order.map(function (k) {
    const g = map[k];
    return (g.length === 1) ? plAuditItemHtml(g[0]) : plAuditGroupHtml(g);
  }).join('');
}

function plAuditGroupHtml(g) {
  const a = g[0];
  const lvl = (a.level === 'alert') ? 'alert' : 'warn';
  const cls = a.snoozed ? 'pl-audit-item pl-audit-off' : ('pl-audit-item pl-audit-' + lvl);
  const mark = (lvl === 'alert') ? 'Тревога' : 'Внимание';
  const ids = g.map(function (x) { return Number(x.job_id || 0); });
  const shown = ids.slice(0, 12).join(', ') + (ids.length > 12 ? ' и ещё ' + (ids.length - 12) : '');
  const keys = g.map(function (x) { return String(x.key || ''); }).join(',');
  let foot;
  if (a.snoozed) {
    foot = '<div class="pl-audit-foot">Отложено до ' + plEsc(a.until || '')
         + (a.author ? ' · ' + plEsc(a.author) : '')
         + ' <button class="pl-btn" onclick="plUnsnoozeMany(\'' + plEsc(keys) + '\')">Вернуть все</button></div>';
  } else {
    const btns = [1, 7, 30, 90].map(function (d) {
      return '<button class="pl-btn" onclick="plSnoozeMany(\'' + plEsc(keys) + '\',' + d + ')">' + d + ' дн.</button>';
    }).join(' ');
    foot = '<div class="pl-audit-foot">Отложить все: ' + btns + '</div>';
  }
  return '<div class="' + cls + '">'
    + '<div class="pl-audit-head"><span class="pl-audit-mark">' + mark + '</span> '
    + plEsc(a.plan_name || '—') + ' · заданий: ' + g.length
    + (a.op_type ? ' · ' + plEsc(a.op_type) : '') + '</div>'
    + '<div class="pl-audit-title">' + plEsc(a.title || '') + '</div>'
    + '<div class="pl-audit-detail">' + plEsc(a.detail || '') + '</div>'
    + '<div class="pl-audit-jobs">Задания: ' + plEsc(shown) + '</div>'
    + foot
    + '</div>';
}

/* Отложить всю группу — это N обращений к службе: ключ отложки привязан к
   заданию, и иначе половина карточки вернулась бы завтра, а половина нет.
   Рендер и счётчик обновляются один раз в конце, а не после каждого запроса. */
async function plSnoozeMany(keys, days) {
  const list = String(keys).split(',').filter(function (k) { return k; });
  for (let i = 0; i < list.length; i++) {
    try {
      const r = await fetch('plans_api.php?path=audit/snooze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: list[i], days: String(days) })
      });
      const d = await r.json();
      if (!d.ok) { plMsg('error', d.error || 'Не удалось отложить'); break; }
    } catch (e) {
      plMsg('error', 'Не удалось отложить');
      break;
    }
  }
  await plRenderAudit();
  await plAuditBadge();
}

async function plUnsnoozeMany(keys) {
  const list = String(keys).split(',').filter(function (k) { return k; });
  for (let i = 0; i < list.length; i++) {
    try {
      const r = await fetch('plans_api.php?path=audit/unsnooze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key: list[i] })
      });
      const d = await r.json();
      if (!d.ok) { plMsg('error', d.error || 'Не удалось вернуть'); break; }
    } catch (e) {
      plMsg('error', 'Не удалось вернуть');
      break;
    }
  }
  await plRenderAudit();
  await plAuditBadge();
}

function plAuditItemHtml(a) {
  const lvl = (a.level === 'alert') ? 'alert' : 'warn';
  const cls = a.snoozed ? 'pl-audit-item pl-audit-off' : ('pl-audit-item pl-audit-' + lvl);
  const mark = (lvl === 'alert') ? 'Тревога' : 'Внимание';
  const key = plEsc(a.key || '');
  let foot;
  if (a.snoozed) {
    foot = '<div class="pl-audit-foot">Отложено до ' + plEsc(a.until || '')
         + (a.author ? ' · ' + plEsc(a.author) : '')
         + ' <button class="pl-btn" onclick="plUnsnooze(\'' + key + '\')">Вернуть</button></div>';
  } else {
    const btns = [1, 7, 30, 90].map(function (d) {
      return '<button class="pl-btn" onclick="plSnooze(\'' + key + '\',' + d + ')">' + d + ' дн.</button>';
    }).join(' ');
    foot = '<div class="pl-audit-foot">Отложить: ' + btns + '</div>';
  }
  return '<div class="' + cls + '">'
    + '<div class="pl-audit-head"><span class="pl-audit-mark">' + mark + '</span> '
    + plEsc(a.plan_name || '—') + ' · задание ' + Number(a.job_id || 0)
    + (a.op_type ? ' · ' + plEsc(a.op_type) : '') + '</div>'
    + '<div class="pl-audit-title">' + plEsc(a.title || '') + '</div>'
    + '<div class="pl-audit-detail">' + plEsc(a.detail || '') + '</div>'
    + (a.source ? '<div class="pl-audit-path"><span>Откуда</span> ' + plEsc(a.source) + '</div>' : '')
    + (a.dest ? '<div class="pl-audit-path"><span>Куда</span> ' + plEsc(a.dest) + '</div>' : '')
    + foot
    + '</div>';
}

async function plRenderAudit() {
  const box = document.getElementById('plAuditBox');
  if (!box) return;
  box.innerHTML = '<div class="empty-hint">Проверяю задания…</div>';
  try {
    const d = await plAuditFetch();
    const all = d.alerts || [];
    const live = all.filter(function (a) { return !a.snoozed; });
    const off = all.filter(function (a) { return a.snoozed; });
    let h = '<div class="pl-audit-sum">Проверено заданий: ' + Number(d.jobs_checked || 0)
          + ' · проблем: ' + Number(d.problems || 0)
          + (Number(d.snoozed || 0) ? ' · отложено: ' + Number(d.snoozed) : '')
          + ' · проверка от ' + plEsc(d.generated_at || '')
          + ' <button class="pl-btn pl-audit-refresh" onclick="plAuditRefresh()">Проверить сейчас</button></div>';
    if (live.length === 0) {
      h += '<div class="pl-audit-ok">Все задания в порядке: копии создаются, ошибок нет.</div>';
    } else {
      h += plAuditGroupsHtml(live);
    }
    if (off.length) {
      h += '<div class="pl-audit-offhead">Отложенные · ' + off.length + '</div>'
         + plAuditGroupsHtml(off);
    }
    box.innerHTML = h;
  } catch (e) {
    box.innerHTML = '<div class="empty-hint">Не удалось получить проверку: '
                  + plEsc(String((e && e.message) || e)) + '</div>';
  }
}

async function plSnooze(key, days) {
  try {
    const r = await fetch('plans_api.php?path=audit/snooze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: key, days: String(days) })
    });
    const d = await r.json();
    if (!d.ok) { plMsg('error', d.error || 'Не удалось отложить'); return; }
    await plRenderAudit();
    await plAuditBadge();
  } catch (e) {
    plMsg('error', 'Не удалось отложить');
  }
}

async function plUnsnooze(key) {
  try {
    const r = await fetch('plans_api.php?path=audit/unsnooze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ key: key })
    });
    const d = await r.json();
    if (!d.ok) { plMsg('error', d.error || 'Не удалось вернуть'); return; }
    await plRenderAudit();
    await plAuditBadge();
  } catch (e) {
    plMsg('error', 'Не удалось вернуть');
  }
}

/* Счётчик нужен на любой вкладке раздела, поэтому считается при загрузке
   страницы, а не только при открытии «Помощника». */
(function plAuditInit() {
  const start = function () {
    plAuditBadge();
    setInterval(plAuditBadge, 300000);
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();


/* Ручная перепроверка: данные считаются в службе за доли секунды, поэтому
   отдельной кнопкой можно убедиться в результате сразу после правки задания,
   не перезагружая страницу. Обновляет и список, и счётчик на вкладке. */
async function plAuditRefresh() {
  // Кнопка живёт ВНУТРИ блока, который перерисовывает plRenderAudit, поэтому
  // после рендера это уже другой элемент — отклик приходится ставить дважды:
  // до перерисовки и на новой кнопке после неё. Без этого проверка проходила
  // мгновенно и со стороны выглядела так, будто кнопка не работает.
  const before = document.querySelector('.pl-audit-refresh');
  if (before) { before.textContent = 'Проверяю…'; before.disabled = true; }
  const box = document.getElementById('plAuditBox');
  if (box) box.innerHTML = '<div class="empty-hint">Проверяю задания…</div>';
  await plRenderAudit();
  await plAuditBadge();
  const after = document.querySelector('.pl-audit-refresh');
  if (!after) return;
  after.textContent = 'Обновлено';
  after.classList.add('pl-audit-done');
  setTimeout(function () {
    const b = document.querySelector('.pl-audit-refresh');
    if (!b) return;
    b.textContent = 'Проверить сейчас';
    b.classList.remove('pl-audit-done');
  }, 1800);
}

// ---------- Расписание Acronis (SCHEDULE-PAGE v1) ----------
// Данные: schedule_api.php (GET) — сводный отчёт: сборщик SRV296 + локальные части серверов + хранилище SRV273.
// Строка расписания из отчёта: "тип|числа|дни недели|время", например "monthly|3||20:00:00" или "monthly||friday|20:00:00".
let scLoaded = false;
const SC_DAYS_RU = { monday: 'пн', tuesday: 'вт', wednesday: 'ср', thursday: 'чт', friday: 'пт', saturday: 'сб', sunday: 'вс' };
const SC_DAYS_ORDER = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
const SC_UNITS_RU = { day: 'дн.', days: 'дн.', week: 'нед.', weeks: 'нед.', month: 'мес.', months: 'мес.', year: 'г.', years: 'г.' };

function scEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function scParse(s) {
  const p = String(s || '').split('|');
  const nums = (p[1] || '').split(/[,\s]+/).map(x => parseInt(x, 10)).filter(n => n >= 1 && n <= 31);
  const days = (p[2] || '').split(/[,\s]+/).map(x => x.trim().toLowerCase()).filter(x => SC_DAYS_RU[x]);
  const t = (p[3] || '').match(/^(\d{1,2}):(\d{2})/);
  return { type: (p[0] || '').trim(), nums, days, time: t ? (t[1].padStart(2, '0') + ':' + t[2]) : '' };
}

function scWhenText(s) {
  const x = scParse(s);
  if (!x.type) return '—';
  let w = '';
  if (x.nums.length) w = x.nums.map(n => n + '-е').join(', ');
  else if (x.days.length) w = 'по ' + x.days.map(d => SC_DAYS_RU[d]).join(', ');
  else if (x.type === 'daily') w = 'ежедневно';
  else w = x.type;
  return w + (x.time ? ' ' + x.time : '');
}

function scKeep(s) {
  const m = String(s || '').trim().match(/^(\d+)\s+([a-z]+)$/i);
  return m ? m[1] + ' ' + (SC_UNITS_RU[m[2].toLowerCase()] || m[2]) : (s || '—');
}

function scVmLabel(p) {
  const m = String(p.nazvanie || '').match(/\(([^)]+)\)\s*$/);
  return m ? m[1].trim() : '';
}

function scAgeHours(str) {
  const t = Date.parse(String(str || '').replace(' ', 'T'));
  return isNaN(t) ? null : (Date.now() - t) / 3600000;
}

async function renderSchedule() {
  const days = document.getElementById('scDays');
  if (!scLoaded) days.innerHTML = '<div class="empty-hint">Загрузка…</div>';
  let d;
  try {
    const res = await fetch('schedule_api.php', { cache: 'no-store' });
    if (!res.ok) {
      let msg = 'Не удалось загрузить расписание (' + res.status + ')';
      try { const j = await res.json(); if (j && j.error) msg = j.error; } catch (e) {}
      days.innerHTML = '<div class="empty-hint">' + scEsc(msg) + '</div>';
      return;
    }
    d = await res.json();
  } catch (e) {
    days.innerHTML = '<div class="empty-hint">Не удалось загрузить расписание</div>';
    return;
  }
  scLoaded = true;

  const servers = Array.isArray(d.servery) ? d.servery : [];
  const local = {};
  (Array.isArray(d.lokalnye) ? d.lokalnye : []).forEach(l => { if (l && l.imya) local[l.imya] = l; });
  const vmOs = d.os_vm_ruchnoy || {};

  // --- что требует внимания ---
  const att = [];
  (Array.isArray(d.preduprezhdeniya) ? d.preduprezhdeniya : []).forEach(p => att.push({ srv: p.server || '', txt: p.tekst || '' }));
  servers.forEach(s => {
    if (!s.opros && !att.some(a => a.srv === s.imya)) att.push({ srv: s.imya, txt: s.oshibka || 'не опрошен' });
    if (s.opros && !(s.plany || []).length) att.push({ srv: s.imya, txt: 'нет ни одного плана' });
    (s.plany || []).forEach(p => {
      if (String(p.vklyuchen).toLowerCase() !== 'true') att.push({ srv: s.imya, txt: 'план выключен: ' + (p.nazvanie || p.arhiv || '') });
      if (!p.polnaya) att.push({ srv: s.imya, txt: 'нет расписания полной копии: ' + (p.nazvanie || p.arhiv || '') });
    });
  });
  const age = scAgeHours(d.sobrano);
  if (age != null && age > 26) att.push({ srv: 'сборщик', txt: 'отчёт старый: собран ' + d.sobrano });

  // --- плитки ---
  const asked = d.serverov_sprosheno || servers.length, answered = d.serverov_otvetilo || servers.filter(s => s.opros).length;
  const plans = servers.reduce((n, s) => n + (s.plany || []).length, 0);
  const allOk = answered >= asked;
  const ageTxt = age == null ? '' : (age < 1 ? 'меньше часа назад' : Math.round(age) + ' ч назад');
  // SCHEDULE-STATUS v1: строка статуса вместо четырёх плиток (как «Обзор» и «Хранилища»)
  const scWarn = !allOk || att.length > 0;
  const scTitle = !allOk ? 'Опрошено ' + answered + ' из ' + asked : att.length ? 'Требуют внимания: ' + att.length : 'Замечаний нет';
  const scWhen = scEsc(String(d.sobrano || '—').slice(5, 16).replace(/^(\d\d)-(\d\d)/, '$2.$1'));
  document.getElementById('scSummary').innerHTML =
    `<div class="ovst ovst-${scWarn ? 'warn' : 'ok'}"><span class="ovst-title"><i class="ti ${scWarn ? 'ti-alert-triangle' : 'ti-circle-check'}" aria-hidden="true"></i>${scEsc(scTitle)}</span><span class="ovst-sep"></span>`
    + `<span class="ovst-m"><b${allOk ? '' : ' style="color:var(--amber)"'}>${answered}/${asked}</b><span class="ovst-mu">серверов опрошено</span></span>`
    + `<span class="ovst-m"><b>${plans}</b><span class="ovst-mu">планов на ${servers.filter(s => (s.plany || []).length).length} серверах</span></span>`
    + (att.length ? `<span class="ovst-m"><b style="color:var(--amber)">${att.length}</b><span class="ovst-mu">замечаний — список ниже</span></span>` : '')
    + `<span class="ovst-next"${age != null && age > 26 ? ' style="color:var(--amber)"' : ''}>собрано ${scWhen}${ageTxt ? ' · ' + scEsc(ageTxt) : ''}</span></div>`;

  // --- раскладка полных копий: колонки по числам + колонка дней недели ---
  const byNum = {}, byDay = {};
  servers.forEach(s => (s.plany || []).forEach(p => {
    const x = scParse(p.polnaya);
    const vm = scVmLabel(p);
    const chip = { name: vm || s.imya, host: vm ? s.imya : '', vm: !!vm, time: x.time, arhiv: p.arhiv || '', keep: scKeep(p.hranit), off: String(p.vklyuchen).toLowerCase() !== 'true' };
    if (x.nums.length) x.nums.forEach(n => (byNum[n] = byNum[n] || []).push(chip));
    else if (x.days.length) x.days.forEach(dd => (byDay[dd] = byDay[dd] || []).push(Object.assign({ wd: SC_DAYS_RU[dd] }, chip)));
  }));
  const times = {};
  servers.forEach(s => (s.plany || []).forEach(p => { const t = scParse(p.polnaya).time; if (t) times[t] = (times[t] || 0) + 1; }));
  const mainTime = Object.keys(times).sort((a, b) => times[b] - times[a])[0] || '';
  document.getElementById('scTimeHint').textContent = mainTime ? 'время по умолчанию ' + mainTime + ', иное указано' : '';

  const chipHtml = c => {
    const tip = [c.host ? 'ВМ на ' + c.host : '', 'архив ' + c.arhiv, 'хранить ' + c.keep, c.time ? 'старт ' + c.time : ''].filter(Boolean).join(' · ');
    return `<div class="sc-chip${c.vm ? ' sc-chip-vm' : ''}${c.off ? ' sc-chip-off' : ''}" title="${scEsc(tip)}">`
      + `${c.wd ? '<span class="sc-wd">' + c.wd + '</span>' : ''}<span class="sc-chip-n">${scEsc(c.name)}</span>`
      + `${c.time && c.time !== mainTime ? '<span class="sc-chip-t">' + c.time + '</span>' : ''}</div>`;
  };
  const cols = Object.keys(byNum).map(Number).sort((a, b) => a - b).map(n =>
    `<div class="sc-col"><div class="sc-col-h">${n}-е <span>${byNum[n].length}</span></div>${byNum[n].sort((a, b) => a.name.localeCompare(b.name)).map(chipHtml).join('')}</div>`);
  const wk = SC_DAYS_ORDER.filter(x => byDay[x]).reduce((a, x) => a.concat(byDay[x]), []);
  if (wk.length) cols.push(`<div class="sc-col sc-col-wk"><div class="sc-col-h">по дням недели <span>${wk.length}</span></div>${wk.map(chipHtml).join('')}</div>`);
  days.innerHTML = cols.length
    ? `<div class="sc-cols">${cols.join('')}</div><div class="sc-legend"><span><i class="sc-dot"></i>сервер — агент Acronis</span><span><i class="sc-dot sc-dot-vm"></i>ВМ — копируется целиком с хоста Hyper-V</span><span>в остальные дни — инкрементные копии</span></div>`
    : '<div class="empty-hint">В отчёте нет ни одного расписания полной копии</div>';

  // --- требуют внимания ---
  document.getElementById('scAttention').innerHTML = att.length
    ? `<div class="panel sc-att"><div class="panel-title"><i class="ti ti-alert-triangle" aria-hidden="true"></i> Требуют внимания</div>${att.map(a => `<div class="sc-att-row"><span class="sc-att-srv">${scEsc(a.srv)}</span><span>${scEsc(a.txt)}</span></div>`).join('')}</div>`
    : `<div class="panel sc-att-ok"><i class="ti ti-circle-check" aria-hidden="true"></i> Требуют внимания: замечаний нет — все серверы опрошены, у всех планов есть расписание</div>`;

  // --- таблица серверов ---
  const rows = servers.slice().sort((a, b) => String(a.imya).localeCompare(String(b.imya))).map(s => {
    const phys = s.tip === 'fizicheskiy';
    const os = String(s.os || '').replace(/^(Майкрософт|Microsoft)\s+/i, '');
    const own = (s.plany || []).filter(p => !scVmLabel(p));
    const vms = (s.plany || []).filter(p => scVmLabel(p));
    const prot = [];
    if (own.length) prot.push('<span class="sc-badge sc-b-agent">агент</span>');
    const vmNames = vms.flatMap(p => scVmLabel(p).split(/\s*,\s*/)).filter(Boolean);   // HV-WORDING v1
    if (vms.length) prot.push(`<span class="sc-badge sc-b-hv" title="агент Acronis на хосте копирует ВМ целиком: ${scEsc(vmNames.join(', '))}">копирует ВМ: ${vmNames.length}</span>`);
    if (!prot.length) prot.push('<span class="sc-badge sc-b-none">нет плана</span>');
    const planLines = (s.plany || []).map(p => {
      const vm = scVmLabel(p);
      const vmos = vm && vmOs[vm] ? ' <span class="sc-dim">' + scEsc(vmOs[vm]) + '</span>' : '';
      return `<div class="sc-plan">${vm ? '<span class="sc-plan-vm"><span class="sc-dim" style="font-weight:400">ВМ</span> ' + scEsc(vm) + '</span>' + vmos + ' · ' : ''}полная ${scEsc(scWhenText(p.polnaya))}`
        + `${p.inkr ? ' · инкр. ' + scEsc(scWhenText(p.inkr)) : ''}${p.diff ? ' · дифф. ' + scEsc(scWhenText(p.diff)) : ''} · хранить ${scEsc(scKeep(p.hranit))}</div>`;
    }).join('') || '<span class="sc-dim">—</span>';
    const src = local[s.imya]
      ? `<span class="sc-dim" title="получено ${scEsc(local[s.imya].polucheno || '')}">локально ${scEsc(String(local[s.imya].sobrano || '').slice(11, 16))}</span>`
      : '<span class="sc-dim">сборщик</span>';
    const err = s.opros ? '' : `<div class="sc-err">${scEsc(s.oshibka || 'не опрошен')}</div>`;
    return `<div class="sc-row">
      <span><b class="sc-host">${scEsc(s.imya)}</b><div class="sc-dim">${scEsc(s.model || '')}</div>${err}</span>
      <span>${phys ? 'железо' : 'виртуальная'}${(s.vm || []).length ? '<div class="sc-dim">ВМ на нём: ' + s.vm.length + '</div>' : ''}</span>
      <span class="sc-dim">${scEsc(os || '—')}</span>
      <span>${prot.join(' ')}</span>
      <span>${planLines}</span>
      <span>${src}</span>
    </div>`;
  }).join('');
  document.getElementById('scTable').innerHTML = servers.length
    ? `<div class="sc-table"><div class="sc-row sc-head"><span>Сервер</span><span>Нурланова</span><span>Система</span><span>Защита</span><span>Планы</span><span>Источник</span></div>${rows}</div>`
    : '<div class="empty-hint">В отчёте нет серверов</div>';
}

// ===== Обзор: строка статуса вместо шести плиток (OVERVIEW-STATUS v1) =====
// Одна строка: заголовок по состоянию (защищены / идёт копирование / ошибка / нет свежей копии),
// цифры справа — только то, что сейчас важно. Ошибки и каталогизация показываются, когда они не ноль.
// «Следующее окно» берётся из расписания Acronis (schedule_api.php), кэш 10 минут; нет данных — не показываем.
var ovNextCache = { t: 0, times: null };
var OV_STALE_HOURS = 36;

function ovPlural(n, one, few, many) {
  var a = Math.abs(n) % 100, b = a % 10;
  if (a > 10 && a < 20) return many;
  if (b > 1 && b < 5) return few;
  if (b === 1) return one;
  return many;
}

function ovNames(list) {
  var names = list.map(function (h) { return h.host; });
  return names.slice(0, 3).join(', ') + (names.length > 3 ? ' и ещё ' + (names.length - 3) : '');
}

function ovWritten() {
  var hosts = (allHosts || []).filter(function (h) { return Number(h.last_backup_time) > 0; });
  var bytes = 0, durSum = 0, wStart = null, wEnd = null;
  hosts.forEach(function (h) {
    var t = Number(h.last_backup_time) || 0, d = Number(h.duration_seconds) || 0;
    bytes += Number(h.tib_size) || 0; durSum += d;
    if (wEnd === null || t > wEnd) wEnd = t;
    if (wStart === null || (t - d) < wStart) wStart = t - d;
  });
  var sub = (wStart !== null && wEnd !== null) ? ('скопировано с ' + ovHHMM(wStart) + ' до ' + ovHHMM(wEnd)) : '';   // OV-WORDING v1
  if (durSum > 0 && bytes > 0) sub += (sub ? ' · ' : '') + fmtSpeed(bytes / durSum);
  return { bytes: bytes, sub: sub };
}

function ovNextWindowText() {
  var times = ovNextCache.times;
  if (!times || !times.length) return '';
  var now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
  var next = times.find(function (m) { return m > cur; });
  var today = next !== undefined;
  if (!today) next = times[0];
  var hh = String(Math.floor(next / 60)).padStart(2, '0') + ':' + String(next % 60).padStart(2, '0');
  return 'следующие копии — ' + (today ? 'сегодня' : 'завтра') + ' в ' + hh;
}

function ovLoadNextWindow() {
  if (Date.now() - ovNextCache.t < 600000) return;
  ovNextCache.t = Date.now();
  fetch('schedule_api.php', { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
    if (!d || !Array.isArray(d.servery)) return;
    var set = {};
    d.servery.forEach(function (s) {
      (s.plany || []).forEach(function (p) {
        [p.inkr, p.diff, p.polnaya].forEach(function (x) {
          var m = String(x || '').split('|')[3];
          var t = m && m.match(/^(\d{1,2}):(\d{2})/);
          if (t && String(x).split('|')[0] === 'daily') set[+t[1] * 60 + +t[2]] = 1;
        });
      });
    });
    ovNextCache.times = Object.keys(set).map(Number).sort(function (a, b) { return a - b; });
    var el = document.getElementById('ovStNext');
    if (el) el.textContent = ovNextWindowText();
  }).catch(function () {});
}

function renderOvStatus(ok, fail, run, catFail, total) {
  window._ovStArgs = [ok, fail, run, catFail, total];   // VMPROT-V2C: перерисовать, когда подгрузятся копии с хоста
  var hvOnly = ifHvOnly();
  if (!window._ifHvRows) ifHvEnsure();
  total += hvOnly.length; ok += hvOnly.filter(function (r) { return r.f && r.f.cls === 'ok'; }).length;
  // OV-ATT-V1 (07.12.2026): одна спокойная полоса, как в «Видеонаблюдении». Фон и рамка — как у карточки;
  // при проблемах заголовок оранжевый «Требует внимания: N», красным — только сама ошибка у сервера.
  // Отдельная полоса оповещений (renderOvAlertBar) больше не выводится — её содержимое здесь.
  var box = document.getElementById('ovKpis');
  if (!box) return;
  var hosts = allHosts || [];
  var failed = hosts.filter(function (h) { return h.status === 'FAILED' && !h.running; });
  var running = hosts.filter(function (h) { return h.running; });
  var hung = hosts.filter(function (h) { return statusKey(h) === 'hung'; });
  var nodata = hosts.filter(function (h) { return !h.alive; });
  var nowS = Date.now() / 1000;
  var stale = hosts.filter(function (h) { return h.alive && !h.running && Number(h.last_backup_time) > 0 && (nowS - Number(h.last_backup_time)) > OV_STALE_HOURS * 3600; });

  // проблемы по серверам: красное — ошибка копии, оранжевое — зависло / нет свежей копии / нет данных
  var probs = [], seen = {};
  function addProb(h, txt, red) { if (seen[h.host]) return; seen[h.host] = 1; probs.push({ h: h, txt: txt, red: red }); }
  failed.forEach(function (h) { addProb(h, errShort(h.error) || 'ошибка копии', true); });
  hung.forEach(function (h) { addProb(h, 'зависло', false); });
  stale.forEach(function (h) { addProb(h, 'нет свежей копии', false); });
  nodata.forEach(function (h) { addProb(h, 'нет данных', false); });
  hvOnly.forEach(function (r) { if (!r.f || r.f.cls === 'ok') return; addProb({ host: r.vm, error: r.f.tip, last_backup_time: 0 }, r.f.txt === 'архива нет' ? 'нет копии с хоста' : 'копия с хоста: ' + r.f.txt, r.f.cls === 'bad'); });   // VMPROT-V2C

  var cls = 'ok', icon = 'ti-shield-check', title = 'Все серверы защищены';
  if (probs.length) {
    cls = 'att'; icon = 'ti-alert-triangle';
    title = (probs.length % 10 === 1 && probs.length % 100 !== 11 ? 'Требует' : 'Требуют') + ' внимания: ' + probs.length;
  } else if (running.length) {
    cls = 'run'; icon = 'ti-loader-2';
    title = 'Копирование идёт: ' + running.length + ' из ' + total;
  }

  function hm(t) {
    t = Number(t) || 0; if (!t) return '';
    var d = new Date(t * 1000), n = new Date(), p = function (x) { return String(x).padStart(2, '0'); };
    var s = p(d.getHours()) + ':' + p(d.getMinutes());
    return d.toDateString() === n.toDateString() ? s : p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + s;
  }

  var w = ovWritten();
  var parts = [];
  parts.push('<span class="ovst-m"><b>' + ok + ' из ' + total + '</b><span class="ovst-mu">успешно</span></span>');
  if (cls === 'run') parts.push('<span class="ovst-m"><b>' + (total - running.length) + '</b><span class="ovst-mu">уже готово</span></span>');
  if (w.bytes) parts.push('<span class="ovst-m"><b>' + fmtBytes(w.bytes) + '</b><span class="ovst-mu">' + w.sub + '</span></span>');
  if (running.length && cls !== 'run') parts.push('<span class="ovst-m"><span class="ovst-mu">сейчас идёт</span> ' + ovNames(running) + '</span>');
  if (cls === 'run') parts.push('<span class="ovst-m"><span class="ovst-mu">сейчас</span> ' + ovNames(running) + '</span>');
  probs.slice(0, 3).forEach(function (p) {
    parts.push('<span class="ovst-m ovst-prob"' + (p.h.error ? ' title="' + errEsc(p.h.error) + '"' : '') + '><b>' + errEsc(p.h.host) + '</b>' +
      '<span class="' + (p.red ? 'ovst-bad' : 'ovst-wtx') + '">' + p.txt + '</span>' +
      (p.red && hm(p.h.last_backup_time) ? '<span class="ovst-mu">' + hm(p.h.last_backup_time) + '</span>' : '') + '</span>');
  });
  if (probs.length > 3) parts.push('<span class="ovst-m ovst-mu">и ещё ' + (probs.length - 3) + '</span>');
  if (catFail) parts.push('<span class="ovst-m ovst-wtx"><b>' + catFail + '</b>каталогизация</span>');

  box.innerHTML =
    '<div class="ovst ovst-' + cls + '">' +
      '<span class="ovst-title"><i class="ti ' + icon + '" aria-hidden="true"></i>' + title + '</span>' +
      '<span class="ovst-sep"></span>' + parts.join('') +
      '<span class="ovst-next"><span id="ovStNext">' + ovNextWindowText() + '</span>' +
        (probs.length || catFail ? '<span class="panel-link ovst-all" onclick="switchPage(\'notifications\')">Все →</span>' : '') + '</span>' +
    '</div>';
  ovLoadNextWindow();
}

// ---------- Инфраструктура: кластеры, хосты, ВМ и чем они защищены (INFRA-PAGE v3) ----------
// v3: резервный узел — полосой над хостом, ВМ в две колонки, нижний ряд одной высоты.
// v2: запас кластера на отказ узла, ресурсы хоста, свежесть копии у ВМ (allHosts монитора), компактные пустые узлы.
// Размещение — infra_api.php (collect_infra.ps1 на SRV296, раз в 5 минут).
// Защита — schedule_api.php (сводный отчёт расписания Acronis):
//   «агент»      — сервер внутри ВМ (имя из служб интеграции или имя ВМ без -new) сам есть в отчёте со своим планом;
//   «гипервизор» — ВМ попадает в план копирования ВМ на хосте (по названию плана в скобках или объектам плана).
let ifTimer = null;
const IF_STALE_MIN = 15;
const IF_COPY_STALE_H = 36;   // как на «Обзоре»
const IF_HOST_RESERVE_GB = 2; // память, которую оставляем хосту при расчёте переезда
const IF_DAYS_RU = { monday: 'пн', tuesday: 'вт', wednesday: 'ср', thursday: 'чт', friday: 'пт', saturday: 'сб', sunday: 'вс' };
const IF_DAYS_FULL = { 'пн': 'понедельникам', 'вт': 'вторникам', 'ср': 'средам', 'чт': 'четвергам', 'пт': 'пятницам', 'сб': 'субботам', 'вс': 'воскресеньям' };   // INFRA-ALIGN-V1

function ifEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function ifNorm(s) { return String(s || '').toLowerCase().replace(/-new$/, '').replace(/[^a-z0-9а-я]/g, ''); }
function ifShort(fqdn) { return String(fqdn || '').split('.')[0].toUpperCase(); }
function ifOsFull(v) {   // VMOS-V1: Linux — дистрибутив и версия из служб интеграции (Debian 13, Ubuntu 20.04, CentOS Stream 9)
  let n = ifOsShort(v.os);
  if (!n || String(v.os_platform) !== '129') return n;
  n = n.replace(/\s+Linux$/i, '').trim();
  const ver = v.os_major ? String(v.os_major) + (v.os_minor ? '.' + v.os_minor : '') : '';
  return ver && n.indexOf(ver) < 0 ? n + ' ' + ver : n;
}
function ifOsShort(os) {
  return String(os || '').replace(/^Microsoft\s+|^Майкрософт\s+/i, '').replace(/\s+(Standard|Datacenter|Essentials)$/i, '').replace(/GNU\/Linux/, 'Linux');
}
function ifAgeMin(str) {
  const t = Date.parse(String(str || '').replace(' ', 'T'));
  return isNaN(t) ? null : Math.max(0, Math.round((Date.now() - t) / 60000));
}

function ifAgoText(h) {
  if (h < 1) return 'меньше часа назад';
  if (h < 48) return Math.round(h) + ' ч назад';
  return Math.round(h / 24) + ' дн. назад';
}
// Последняя копия сервера по данным монитора Acronis (allHosts грузит «Обзор»).
function ifFresh(name) {
  const list = (typeof allHosts !== 'undefined' && Array.isArray(allHosts)) ? allHosts : [];
  const h = list.find(x => String(x.host || '').toUpperCase() === String(name || '').toUpperCase());
  if (!h) return null;
  if (h.running) return { cls: 'run', txt: 'копирует сейчас' };
  if (h.status === 'FAILED') return { cls: 'bad', txt: 'ошибка копии' };
  const t = Number(h.last_backup_time) || 0;
  if (!t) return { cls: 'warn', txt: 'копий нет' };
  const age = (Date.now() / 1000 - t) / 3600;
  return { cls: age > IF_COPY_STALE_H ? 'warn' : 'ok', txt: ifAgoText(age) };
}
function ifBar(used, total, cls) {
  const pct = total > 0 ? Math.min(100, Math.round(used / total * 100)) : 0;
  return `<div class="if-bar"><i class="${cls || ''}" style="width:${pct}%"></i></div>`;
}
function ifVmNeed(v) { return Math.max(Number(v.mem_gb) || 0, Number(v.mem_start_gb) || 0); }
function ifGb(x) { return (Math.round((Number(x) || 0) * 10) / 10).toString().replace('.', ','); }

async function ifFetch(url) {
  const r = await fetch(url, { cache: 'no-store' });
  let j = null; try { j = await r.json(); } catch (e) {}
  if (!r.ok) throw new Error((j && j.error) || ('HTTP ' + r.status));
  return j;
}

async function renderInfra() {
  const box = document.getElementById('ifBody');
  if (!box) return;
  if (ifTimer) clearInterval(ifTimer);
  ifTimer = setInterval(() => { if (currentPage === 'infra' && !document.hidden) renderInfra(); else if (currentPage !== 'infra') { clearInterval(ifTimer); ifTimer = null; } }, 60000);

  let inf, sch = null;
  try { inf = await ifFetch('infra_api.php'); }
  catch (e) { box.innerHTML = '<div class="empty-hint">Нет данных о размещении: ' + ifEsc(e.message) + '</div>'; document.getElementById('ifTop').innerHTML = ''; return; }
  try { sch = await ifFetch('schedule_api.php'); } catch (e) { sch = null; }
  let reg = null; try { reg = await ifFetch('servers_api.php'); } catch (e) { reg = null; }   // REGISTRY-UI v1
  window._ifReg = reg;

  const hosts = Array.isArray(inf.hosty) ? inf.hosty : [];
  window._ifHostNames = hosts.map(h => String(h.host || '')).filter(Boolean);   // VMPROT-V1
  const down = Array.isArray(inf.nedostupny) ? inf.nedostupny : [];
  const srv = (sch && Array.isArray(sch.servery)) ? sch.servery : [];
  const vmOsManual = (sch && sch.os_vm_ruchnoy) || {};

  // --- кто защищён агентом: серверы отчёта с собственными планами ---
  const agentSet = {};
  const vmPlans = [];   // планы копирования ВМ с хоста: метки для сопоставления
  srv.forEach(s => (s.plany || []).forEach(p => {
    const m = String(p.nazvanie || '').match(/\(([^)]+)\)\s*$/);
    if (m) {
      const labels = m[1].split(/[,;]/).map(ifNorm).filter(Boolean);
      (p.obyekty || []).forEach(o => { const n = ifNorm(o.put); if (n && n.length > 2 && !/^\d+$/.test(n)) labels.push(n); });
      const day = String(p.polnaya || '').split('|')[2] || '';
      vmPlans.push({ host: s.imya, labels, day: IF_DAYS_RU[day] || day, arhiv: p.arhiv || '' });
    } else { agentSet[String(s.imya).toUpperCase()] = true; }
  }));
  const physNames = srv.filter(s => s.tip === 'fizicheskiy').map(s => String(s.imya).toUpperCase());
  const hvArch = ifHvIndex(sch), hvRows = [];   // VMPROT-V2

  function protection(vm) {
    const out = [];
    const inner = vm.fqdn ? ifShort(vm.fqdn) : String(vm.name).replace(/-new$/i, '').toUpperCase();
    if (agentSet[inner]) {
      const f = ifFresh(inner);
      out.push({ cls: !f || f.cls === 'ok' || f.cls === 'run' ? 'ag' : (f.cls === 'bad' ? 'no' : 'wn'), txt: 'агент', fresh: f });
    }
    const n = ifNorm(vm.name), nf = ifNorm(ifShort(vm.fqdn));
    const hit = vmPlans.find(p => p.labels.some(l => l === n || l === nf || (l.length >= 4 && (n.startsWith(l) || l.startsWith(n)))));
    if (hit) out.push({ cls: 'hv', txt: 'копия с хоста', day: hit.day, tip: 'план на ' + hit.host + ', архив ' + hit.arhiv, host: hit.host, archive: String(hit.arhiv || '').replace(/\[Machine Name\]/i, vm.name) });   // VMPROT-V2
    return out;
  }

  // --- сборка: кластеры → хосты; хосты вне кластера; физические без виртуализации ---
  const clusters = {}, solo = [];
  let vmTotal = 0, vmRun = 0, unprot = [];
  hosts.forEach(h => {
    (h.vms || []).forEach(v => {
      vmTotal++; if (v.state === 'Running') vmRun++;
      v._prot = protection(v);
      v._reg = ifRegFor(v, reg);   // REGISTRY-UI v1: новые и исключённые — свои метки, не «без защиты»
      v._host = h.host; ifProtApply(v);   // VMPROT-V1: способ, заданный с портала, главнее автоматики
      { const hp = v._prot.find(x => x.cls === 'hv'); if (hp) hvRows.push({ vm: v.name, node: h.host, host: hp.host || h.host, archive: hp.archive || '', man: !!hp.man, off: v.state !== 'Running' }); }   // VMPROT-V2
      if (!v._prot.length && !ifRegQuiet(v._reg)) unprot.push(v.name);
    });
    if (h.cluster) (clusters[h.cluster] = clusters[h.cluster] || { name: h.cluster, nodes: h.nodes || [], hosts: [] }).hosts.push(h);
    else solo.push(h);
  });
  window._ifHvRows = hvRows; window._ifHvIdx = hvArch; window._ifHvAt = Date.now();   // VMPROT-V2: для «Серверов»
  down.forEach(d => {
    const inCl = Object.values(clusters).find(c => (c.nodes || []).some(n => String(n.name).toUpperCase() === String(d).toUpperCase()));
    const fake = { host: d, cluster: inCl ? inCl.name : '', vms: [], _down: true };
    if (inCl) inCl.hosts.push(fake); else solo.push(fake);
  });
  const hvNames = hosts.map(h => String(h.host).toUpperCase()).concat(down.map(d => String(d).toUpperCase()));
  const plainPhys = physNames.filter(n => !hvNames.includes(n)).sort();
  const vmInner = {};
  hosts.forEach(h => (h.vms || []).forEach(v => { vmInner[v.fqdn ? ifShort(v.fqdn) : String(v.name).replace(/-new$/i, '').toUpperCase()] = 1; }));
  const lost = srv.filter(s => s.tip === 'virtualnaya' && !vmInner[String(s.imya).toUpperCase()]).map(s => s.imya);

  // --- строка сверху ---
  const age = ifAgeMin(inf.sobrano);
  const stale = age == null || age > IF_STALE_MIN;
  const clCount = Object.keys(clusters).length;
  const nodesDown = Object.values(clusters).reduce((a, c) => a.concat((c.nodes || []).filter(n => n.state !== 'Up').map(n => n.name)), []);
  document.getElementById('ifTop').innerHTML = `
    <div class="if-top">
      <span><b>${plainPhys.length + hvNames.length}</b><span class="if-mu">физических</span></span>
      <span><b>${hvNames.length}</b><span class="if-mu">гипервизоров</span></span>
      <span><b>${clCount}</b><span class="if-mu">${staPl(clCount, 'кластер', 'кластера', 'кластеров')}</span></span>
      <span><b>${vmRun}</b><span class="if-mu">ВМ ${staPl(vmRun, 'работает', 'работают', 'работают')}${vmTotal > vmRun ? ', ' + (vmTotal - vmRun) + ' ' + staPl(vmTotal - vmRun, 'остановлена', 'остановлены', 'остановлены') : ''}</span></span>
      ${(() => { const g1 = (inf.hosty || []).reduce((a, h) => a + (h.vms || []).filter(v => Number(v.generation) === 1).length, 0); return g1 ? '<span title="Поколение 1: BIOS, IDE, диск MBR (до 2 ТБ), нет Secure Boot. Перевести в поколение 2 можно только пересозданием ВМ."><b>' + g1 + '</b><span class="if-mu">ВМ поколения 1</span></span>' : ''; })()}
      <span class="if-sep"></span>
      ${unprot.length ? `<span class="if-bad"><i class="ti ti-alert-triangle" aria-hidden="true"></i> ${unprot.length} ВМ без защиты</span>` : '<span class="if-good"><i class="ti ti-shield-check" aria-hidden="true"></i> все ВМ защищены</span>'}
      ${ifRegTop(reg)}
      ${nodesDown.length || down.length ? `<span class="if-bad"><i class="ti ti-server-off" aria-hidden="true"></i> не в строю: ${ifEsc(nodesDown.concat(down).filter((x, i, a) => a.indexOf(x) === i).join(', '))}</span>` : ''}
      <span class="if-upd ${stale ? 'if-warn' : ''}"><i class="ti ti-point-filled" aria-hidden="true"></i>размещение обновлено ${age == null ? '—' : (age < 1 ? 'только что' : age + ' мин назад')}</span>
    </div>`;

  // --- карточки ---
  const vmRow = v => {
    const inner = v.fqdn ? ifShort(v.fqdn) : '';
    const showInner = inner && String(v.fqdn).includes('.') && ifNorm(inner) !== ifNorm(v.name);
    const os = ifOsFull(v) || vmOsManual[v.name] || '';   // VMOS-V1
    const off = v.state !== 'Running';
    const badges = (!v._prot.length && ifRegBadge(v)) || (v._prot.length
      ? v._prot.map(p => `<span class="if-b if-${p.cls}${p.man ? ' if-man' : ''}"${p.tip ? ' title="' + ifEsc(p.tip) + '"' : ''}>${ifEsc(p.txt)}</span>`).join('')
      : '<span class="if-b if-no">нет защиты</span>');
    const ag = v._prot.find(p => p.fresh), hv = v._prot.find(p => p.cls === 'hv');
    let age = '';
    if (ag && ag.fresh) age = `<span class="if-age if-age-${ag.fresh.cls}" title="последняя копия по монитору Acronis">${ifEsc(ag.fresh.txt)}</span>`;
    else if (hv && ifHvFresh(hvArch, hv.host || v._host, hv.archive, v.name)) { const hf = ifHvFresh(hvArch, hv.host || v._host, hv.archive, v.name); age = `<span class="if-age if-age-${hf.cls}" title="${ifEsc(hf.tip)}">${ifEsc(hf.txt)}</span>`; }   // VMPROT-V2: свежесть из отчёта SRV273
    else if (hv) age = `<span class="if-age" title="полная копия ВМ с хоста по расписанию">полная ${hv.day ? 'по ' + ifEsc(IF_DAYS_FULL[hv.day] || hv.day) : 'по плану'}</span>`;   // INFRA-ALIGN-V1: «по субботам», а не «по сб»
    else age = '<span class="if-age"></span>';
    const tip = [v.state, v.generation ? 'поколение ' + v.generation : '', String(v.os_platform) === '129' && v.os_build ? 'ядро ' + v.os_build : '', v.uptime_h != null ? 'работает ' + v.uptime_h + ' ч' : '', v.cpu ? v.cpu + ' vCPU' : '', v.mem_gb ? ifGb(v.mem_gb) + ' ГБ' : '', v.fqdn].filter(Boolean).join(' · ');
    // INFRA-ALIGN-V1: ровные колонки — имя · поколение · система · копия · защита
    const sys = [showInner ? inner : '', os, off ? v.state : ''].filter(Boolean).map(ifEsc).join(' · ');
    return `<div class="if-vm if-vm5${v._prot.length ? '' : ' if-vm5r'}${off ? ' if-off' : ''}${ifRegRowCls(v)}" title="${ifEsc(tip)}"><span class="if-vm-n">${ifEsc(v.name)}</span><span class="if-vm-g">${vmGenTag(v.generation, true).replace('margin-left:8px;', '')}</span><span class="if-vm-s">${sys}</span>${age}<span class="if-bs">${badges}${ifRegBtn(v)}${ifProtBtn(v)}</span></div>`;
  };
  const resHtml = h => {
    const hw = h.hw || {};
    if (!hw.mem_gb) return '';
    const used = Math.max(0, hw.mem_gb - (hw.free_gb || 0));
    const vcpu = (h.vms || []).filter(v => v.state === 'Running').reduce((a, v) => a + (Number(v.cpu) || 0), 0);
    return `<div class="if-res"><span>память</span>${ifBar(used, hw.mem_gb)}<span>${ifGb(used)} / ${ifGb(hw.mem_gb)} ГБ</span>`
      + (hw.threads ? `<span>процессор</span>${ifBar(vcpu, hw.threads, 'if-bar-cpu')}<span>${vcpu} vCPU / ${hw.threads} ${staPl(hw.threads, 'поток', 'потока', 'потоков')}</span>` : '') + '</div>';
  };
  const hostCard = (h, mini) => {
    if (h._down) return `<div class="if-h if-h-down"><div class="if-hh"><span class="if-hn"><i class="ti ti-server-off" aria-hidden="true"></i>${ifEsc(h.host)}</span></div><div class="if-hm if-bad">не отвечает по WinRM — ВМ кластера должны переехать на соседний узел</div></div>`;
    const hw = h.hw || {};
    const vms = (h.vms || []).slice().sort((a, b) => (b._prot.length ? 1 : 0) - (a._prot.length ? 1 : 0) || String(a.name).localeCompare(String(b.name)));
    const run = vms.filter(v => v.state === 'Running').length;
    const info = [hw.model, ifOsShort(hw.os), hw.uptime_h != null && hw.uptime_h !== '' ? 'работает ' + (hw.uptime_h >= 48 ? Math.round(hw.uptime_h / 24) + ' дн.' : hw.uptime_h + ' ч') : ''].filter(Boolean).join(' · ');
    if (mini) {
      const used = hw.mem_gb ? Math.max(0, hw.mem_gb - (hw.free_gb || 0)) : 0;
      return `<div class="if-strip"><span class="if-hn"><i class="ti ti-server" aria-hidden="true"></i>${ifEsc(h.host)}</span>`
        + `<span class="if-mu">резерв · ВМ нет${hw.uptime_h ? ' · работает ' + (hw.uptime_h >= 48 ? Math.round(hw.uptime_h / 24) + ' дн.' : hw.uptime_h + ' ч') : ''}</span>`
        + (hw.mem_gb ? `<span class="if-strip-res">память ${ifBar(used, hw.mem_gb)} ${ifGb(used)} / ${ifGb(hw.mem_gb)} ГБ</span>` : '')
        + (hw.threads ? `<span class="if-mu">${hw.threads} ${staPl(hw.threads, 'поток', 'потока', 'потоков')}</span>` : '')
        + `<span class="if-strip-fo">${h._foNote || ''}</span></div>`;
    }
    const meta = 'Hyper-V' + (h.cluster ? '' : ' · вне кластера') + ' · ' + (vms.length ? run + ' ВМ ' + staPl(run, 'работает', 'работают', 'работают') + (vms.length > run ? ', ' + (vms.length - run) + ' ' + staPl(vms.length - run, 'остановлена', 'остановлены', 'остановлены') : '') : 'сейчас без ВМ');
    return `<div class="if-h"><div class="if-hh"><span class="if-hn"><i class="ti ti-server" aria-hidden="true"></i>${ifEsc(h.host)}</span><span class="if-hinfo">${ifEsc(info)}</span></div>`
      + `<div class="if-hm">${meta}${h.err ? ' · <span class="if-bad">' + ifEsc(h.err) + '</span>' : ''}</div>${resHtml(h)}<div class="if-vms${h._wide ? ' if-vms2' : ''}">${vms.map(vmRow).join('')}</div></div>`;
  };
  let html = '';
  Object.values(clusters).sort((a, b) => a.name.localeCompare(b.name)).forEach(c => {
    const nd = (c.nodes || []).map(n => n.state === 'Up' ? ifEsc(n.name) : `<span class="if-bad">${ifEsc(n.name)} — ${ifEsc(n.state)}</span>`).join(' + ');
    const allUp = (c.nodes || []).every(n => n.state === 'Up');
    const cnt = c.hosts.reduce((a, h) => a + (h.vms || []).length, 0);
    const live = c.hosts.filter(h => !h._down);
    const busy = live.filter(h => (h.vms || []).some(v => v.state === 'Running'));
    const idle = c.hosts.filter(h => h._down || !(h.vms || []).some(v => v.state === 'Running'));
    // запас на отказ: если упадёт узел с ВМ, хватит ли свободной памяти остальных живых узлов
    const fo = busy.map(h => {
      const need = (h.vms || []).filter(v => v.state === 'Running').reduce((a, v) => a + ifVmNeed(v), 0);
      const others = live.filter(x => x !== h && x.hw && x.hw.mem_gb);
      if (!others.length || !(h.hw && h.hw.mem_gb)) return null;
      const free = others.reduce((a, x) => a + Math.max(0, (x.hw.free_gb || 0) - IF_HOST_RESERVE_GB), 0);
      const okk = free >= need;
      const to = others.map(x => x.host).join(' + ');
      others.forEach(x => { if (busy.length === 1) x._foNote = `<div class="if-fo-note ${okk ? 'if-good' : 'if-bad'}">${okk ? 'свободно ' + ifGb(free) + ' ГБ — хватит на ВМ ' + ifEsc(h.host) : 'не хватит ' + ifGb(need - free) + ' ГБ на ВМ ' + ifEsc(h.host)}</div>`; });
      return `<span class="if-fo ${okk ? 'if-fo-ok' : 'if-fo-bad'}"><i class="ti ${okk ? 'ti-shield-check' : 'ti-alert-triangle'}" aria-hidden="true"></i> отказ ${ifEsc(h.host)} ${okk ? 'переживём' : 'не переживём'}: ${ifEsc(to)} ${okk ? 'примет' : 'не примет'} все ВМ — нужно ${ifGb(need)} ГБ, свободно ${ifGb(free)} ГБ</span>`;
    }).filter(Boolean).join('');
    busy.forEach(h => { h._wide = busy.length === 1; });
    const skew = busy.length === 1 && live.length > 1 ? '<span class="if-skew"><i class="ti ti-scale" aria-hidden="true"></i> все ВМ на одном узле</span>' : '';
    const grid = idle.length && busy.length
      ? `${idle.map(h => h._down ? '' : hostCard(h, true)).join('')}<div class="if-hs if-hs-wide">${busy.map(h => hostCard(h)).concat(idle.filter(h => h._down).map(h => hostCard(h))).join('')}</div>`
      : `<div class="if-hs">${c.hosts.map(h => hostCard(h)).join('')}</div>`;
    html += `<div class="if-cl"><div class="if-clh"><span><i class="ti ti-topology-star-3" aria-hidden="true"></i>кластер ${ifEsc(c.name)} · ${nd} · ${allUp ? 'все узлы в строю' : '<span class="if-bad">не все узлы в строю</span>'} · ${cnt} ВМ</span>${fo}${skew}</div>${grid}</div>`;
  });
  const tail = solo.map(h => hostCard(h));
  if (plainPhys.length) tail.push(`<div class="if-h"><div class="if-hh"><span class="if-hn"><i class="ti ti-device-desktop" aria-hidden="true"></i>Физические серверы</span></div><div class="if-hm">без виртуализации</div>`
    + plainPhys.map(n => { const f = ifFresh(n); const cls = !agentSet[n] ? 'no' : (!f || f.cls === 'ok' || f.cls === 'run' ? 'ag' : (f.cls === 'bad' ? 'no' : 'wn'));
      return `<div class="if-vm if-vm3"><span class="if-vm-n">${ifEsc(n)}</span>${f ? `<span class="if-age if-age-${f.cls}">${ifEsc(f.txt)}</span>` : '<span class="if-age"></span>'}<span class="if-bs"><span class="if-b if-${cls}">${agentSet[n] ? 'агент' : 'нет плана'}</span></span></div>`; }).join('') + '</div>');
  if (tail.length) html += `<div class="if-hs if-solo">${tail.join('')}</div>`;
  if (lost.length) html += `<div class="if-note"><i class="ti ti-help-circle" aria-hidden="true"></i> Виртуальные серверы из отчёта Acronis, не найденные на опрашиваемых хостах: ${ifEsc(lost.join(', '))}. Возможно, они на другом гипервизоре — его можно добавить в collect_infra.</div>`;
  html += `<div class="if-lg"><span>пунктир — кластер</span><span>агент — свой план Acronis внутри ВМ</span><span>копия с хоста — ВМ копируется целиком агентом Acronis на хосте Hyper-V, указан день полной копии</span><span>серым — сервер и система внутри ВМ</span><span>«N ч назад» — последняя успешная копия по монитору Acronis, жёлтым — старше 36 ч</span><span>наведение — состояние, время работы, ресурсы</span>${sch ? '' : '<span class="if-bad">расписание Acronis не загрузилось — защита не определена</span>'}</div>`;
  box.innerHTML = ifRegBar(reg) + (html || '<div class="empty-hint">В снимке нет ни одного хоста</div>');
}

// ===== Хранилища: строка статуса и архивы Acronis на SRV273 (STORAGES-V2) =====
// Строка статуса — те же классы ovst-*, что на «Обзоре». Рост и прогноз — по истории
// заполнения (api.php?path=storages/history, кэш stTrendCache у тренда).
// Архивы — раздел hranilishche сводного отчёта schedule_api.php (скрипт на SRV273, 06:45).
const STA_STALE_H = 36;      // как в acronis_storage_report.py и на «Обзоре»
const STA_REPORT_OLD_H = 30; // отчёт хранилища старше — жёлтая метка
let staShowAll = false;

function staEsc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function staNum(x, d) { return (Math.round((Number(x) || 0) * Math.pow(10, d)) / Math.pow(10, d)).toString().replace('.', ','); }
function staAgeH(str) {
  const t = Date.parse(String(str || '').replace(' ', 'T'));
  return isNaN(t) ? null : (Date.now() - t) / 3600000;
}
function staAgo(h) {
  if (h == null) return '';
  if (h < 1) return 'меньше часа назад';
  if (h < 48) return Math.round(h) + ' ч назад';
  return Math.round(h / 24) + ' дн. назад';
}

async function renderStStatus(servers, totalTb, usedTb, freeTb, pct) {
  const box = document.getElementById('stSummary');
  if (!box) return;
  const off = servers.filter(s => !s.online).map(s => s.host);
  const full = servers.filter(s => s.disk && s.disk.pused >= 90);
  const warn = servers.filter(s => s.disk && s.disk.pused >= 75 && s.disk.pused < 90);
  let cls = 'ok', icon = 'ti-circle-check', title = 'Хранилища в норме', extra = '';
  if (off.length) { cls = 'fail'; icon = 'ti-plug-connected-x'; title = 'Нет связи: ' + off.join(', '); }
  else if (full.length) { cls = 'fail'; icon = 'ti-alert-circle'; title = 'Заполнено: ' + full.map(s => s.host + ' ' + Math.round(s.disk.pused) + '%').join(', '); }
  else if (warn.length) { cls = 'warn'; icon = 'ti-alert-triangle'; title = 'Заполняется: ' + warn.map(s => s.host + ' ' + Math.round(s.disk.pused) + '%').join(', '); }

  // рост и прогноз — по дневным пикам истории
  if (!stTrendCache || (Date.now() - stTrendCacheAt) > 10 * 60 * 1000) {
    try {
      const j = await (await fetch('api.php?path=storages/history&days=' + ST_TREND_DAYS)).json();
      if (j && Array.isArray(j.total_by_day)) { stTrendCache = j; stTrendCacheAt = Date.now(); }
    } catch (e) {}
  }
  const pts = ((stTrendCache && stTrendCache.total_by_day) || []).filter(d => d.used_tb != null);
  let growth = '', forecast = '';
  if (pts.length >= 7) {
    const last = pts[pts.length - 1].used_tb, wk = pts[Math.max(0, pts.length - 8)].used_tb;
    const first = pts[0].used_tb, perDay = (last - first) / (pts.length - 1);
    const dw = last - wk;
    // STORAGES-WEEK v1: словами, а не знаком — «−10,1 ТБ» читалось как тире
    growth = Math.abs(dw) < 0.05 ? `<span class="ovst-m"><span class="ovst-mu">за неделю без изменений</span></span>`
      : dw > 0 ? `<span class="ovst-m"><b>+${staNum(dw, 1)} ТБ</b><span class="ovst-mu">рост за неделю</span></span>`
      : `<span class="ovst-m"><span class="ovst-mu" style="margin-right:5px">освободилось</span><b>${staNum(-dw, 1)} ТБ</b><span class="ovst-mu">за неделю</span></span>`;
    if (perDay > 0.005) {
      const days = freeTb / perDay;
      forecast = days > 730 ? 'при таком росте места хватит больше чем на 2 года'
        : 'при таком росте места хватит примерно на ' + (days > 60 ? Math.round(days / 30) + ' мес.' : Math.round(days) + ' дн.');
    } else forecast = 'за месяц заполнение не выросло';
  }
  box.innerHTML =
    `<div class="ovst ovst-${cls}"><span class="ovst-title"><i class="ti ${icon}" aria-hidden="true"></i>${staEsc(title)}</span><span class="ovst-sep"></span>`
    + `<span class="ovst-m"><b>${staNum(usedTb, 1)}</b><span class="ovst-mu">из ${staNum(totalTb, 1)} ТБ занято (${pct}%)</span></span>`
    + `<span class="ovst-m"><b>${servers.length - off.length}/${servers.length}</b><span class="ovst-mu">в сети</span></span>`
    + growth + extra + `<span class="ovst-next">${staEsc(forecast)}</span></div>`;
}

function staToggleAll() { staShowAll = !staShowAll; renderStArchives(true); }
function staScroll() { const p = document.getElementById('stArchPanel'); if (p) p.scrollIntoView({ behavior: 'smooth', block: 'start' }); }

let staCache = null, staCacheAt = 0;
// STA-CHAINS-V2: схема Acronis — полная копия 1-го числа, хранение 2 мес. Норма — до трёх цепочек (по одной на месяц);
// цепочка удаляется целиком, когда её последняя копия старше 2 мес. Внимание: несколько полных в одном месяце (повторы)
// или цепочка старше ~3,5 мес. (срок хранения не сработал). Даты — из имени цепочки <Архив>_ГГГГ_ММ_ДД_чч_мм_сс.
const STA_CHAIN_OLD_D = 105;
function staChainWhy(p, isVm, vmArch) {   // STOR-CHK-UI-V1: vmArch — архив ВМ (полная еженедельно, «повторы за месяц» не считаем)
  const out = [];
  const n = p.cepochek || 0;
  if (isVm || n < 2) return out;
  const list = Array.isArray(p.cepochki) ? p.cepochki : [];
  const dates = list.map(c => { const m = /_(\d{4})_(\d\d)_(\d\d)_\d\d_\d\d_\d\d$/.exec(String(c)); return m ? new Date(+m[1], +m[2] - 1, +m[3]) : null; });
  if (!list.length || dates.some(d => !d)) { if (n > 3) out.push('цепочек в папке: ' + n + ' — больше, чем по схеме (до 3)'); return out; }
  const byMonth = {};
  dates.forEach(d => { const k = String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); byMonth[k] = (byMonth[k] || 0) + 1; });
  Object.keys(byMonth).forEach(k => { if (byMonth[k] > 1 && !vmArch) out.push('полных копий за ' + k + ': ' + byMonth[k] + ' — повторы, лишние удалить через Acronis'); });
  const oldest = new Date(Math.min.apply(null, dates));
  const days = Math.floor((Date.now() - oldest.getTime()) / 86400000);
  if (days > STA_CHAIN_OLD_D) out.push('цепочка от ' + String(oldest.getDate()).padStart(2, '0') + '.' + String(oldest.getMonth() + 1).padStart(2, '0') + ' старше ' + STA_CHAIN_OLD_D + ' дн. — срок хранения не сработал');
  return out;
}
function staPl(n, a, b, c) { n = Math.abs(n) % 100; const x = n % 10; return n > 10 && n < 20 ? c : x === 1 ? a : x >= 2 && x <= 4 ? b : c; }   // STOR-CHK-UI-V1
async function renderStArchives(useCache) {
  const box = document.getElementById('stArch');
  if (!box) return;
  if (!useCache || !staCache || Date.now() - staCacheAt > 5 * 60 * 1000) {
    try {
      const r = await fetch('schedule_api.php', { cache: 'no-store' });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      staCache = await r.json(); staCacheAt = Date.now();
    } catch (e) {
      box.innerHTML = '<div class="panel-title">Архивы Acronis на SRV273</div><div class="empty-hint">Отчёт хранилища не загрузился: ' + staEsc(e.message) + '</div>';
      return;
    }
  }
  const h = (staCache && staCache.hranilishche) || null;
  const papki = h && Array.isArray(h.papki) ? h.papki : [];
  if (!papki.length) { box.innerHTML = '<div class="panel-title">Архивы Acronis на SRV273</div><div class="empty-hint">В отчёте нет папок архивов</div>'; return; }

  const rows = papki.map(p => {
    const name = String(p.papka || '').replace(/\.demo\.kz$/i, '');
    const isVm = /_VM$/i.test(name.split('.')[0]);
    const age = staAgeH(p.svezhiy);
    const why = [];
    const arch = Array.isArray(p.arhivy) ? p.arhivy : [];   // STOR-CHK-UI-V1: отчёт SRV273 v3 — по каждому архиву
    if (arch.length) {
      arch.forEach(a => {
        const lbl = isVm ? String(a.arhiv || '').replace(/^[^_]+_/, '') + ': ' : '';
        const nb = Number(a.bitye) || 0;
        if (nb) why.push(lbl + 'каталог архива помнит ' + nb + ' ' + staPl(nb, 'файл', 'файла', 'файлов') + ', которых нет на диске — очистка Acronis будет падать каждую ночь');
        const ch = Array.isArray(a.cepochki) ? a.cepochki : [];
        staChainWhy({ cepochek: ch.length, cepochki: ch }, false, isVm).forEach(w => why.push(lbl + w));
      });
    } else staChainWhy(p, isVm).forEach(w => why.push(w));   // STA-CHAINS-V2 (старый отчёт)
    if (!p.faylov) why.push('папка пустая');
    else if (age != null && age > STA_STALE_H) why.push('последняя запись ' + staAgo(age) + ' (порог ' + STA_STALE_H + ' ч)');
    return { name, gb: Number(p.gb) || 0, files: p.faylov || 0, chains: p.cepochek || 0, age, last: p.svezhiy || '', why, chainsList: p.cepochki || [], arch, isVm, bitye: Number(p.bitye) || 0 };
  }).sort((a, b) => (b.why.length - a.why.length) || (b.gb - a.gb));
  const bad = rows.filter(r => r.why.length);
  const fresh = rows.filter(r => r.age != null && r.age <= STA_STALE_H).length;
  const totalTb = (Number(h.vsego_gb) || rows.reduce((a, r) => a + r.gb, 0)) / 1024;
  const repAge = staAgeH(h.sobrano);
  const nArch = rows.reduce((a, r) => a + r.arch.length, 0), hasCat = rows.some(r => r.arch.length);

  const head = `<div class="panel-title-row"><span class="panel-title"><i class="ti ti-archive" aria-hidden="true"></i> Архивы Acronis на SRV273</span>`
    + `<span class="sta-meta${repAge != null && repAge > STA_REPORT_OLD_H ? ' sta-old' : ''}">отчёт SRV273 ${staEsc(String(h.sobrano || '').slice(5, 16).replace(/^(\d\d)-(\d\d)/, '$2.$1'))} · `
    + `<span class="panel-link" onclick="staToggleAll()">${staShowAll ? 'только требующие внимания' : 'показать все ' + rows.length + ' ' + staPl(rows.length, 'папку', 'папки', 'папок')}</span></span></div>`;
  const sum = `<div class="sta-sum"><span><b>${rows.length}</b><span class="ovst-mu">${staPl(rows.length, 'папка', 'папки', 'папок')}</span></span>${nArch ? `<span><b>${nArch}</b><span class="ovst-mu">${staPl(nArch, 'архив', 'архива', 'архивов')}</span></span>` : ''}<span><b>${staNum(totalTb, 1)} ТБ</b><span class="ovst-mu">в архивах</span></span>`
    + `<span><b>${fresh}</b><span class="sta-good">со свежей записью</span></span>`
    + `<span><b>${bad.length}</b><span class="${bad.length ? 'sta-warn' : 'ovst-mu'}">${bad.length % 10 === 1 && bad.length % 100 !== 11 ? 'требует' : 'требуют'} внимания</span></span></div>`;
  const tip = r => r.chainsList.length ? ' title="' + staEsc('цепочки: ' + r.chainsList.join(', ')) + '"' : '';
  let body;
  if (staShowAll) {
    body = `<div class="sta-table"><div class="sta-row sta-head"><span>Папка</span><span class="sta-n">Объём</span><span class="sta-n">Файлов</span><span class="sta-n">Цепочек</span><span>Последняя запись</span><span>${hasCat ? 'Каталог' : ''}</span></div>`
      + rows.map(r => `<div class="sta-row"${tip(r)}><span>${staEsc(r.name)}</span><span class="sta-n">${staNum(r.gb, 0)} ГБ</span><span class="sta-n">${r.files}</span><span class="sta-n">${r.chains}</span>`
        + `<span class="${r.age != null && r.age > STA_STALE_H ? 'sta-warn' : 'sta-good'}">${staEsc(r.last.slice(5).replace(/^(\d\d)-(\d\d)/, '$2.$1'))}${r.age != null ? ' · ' + staAgo(r.age) : ''}</span>`
        + `<span>${hasCat && !r.isVm ? (r.bitye ? '<span class="sta-warn">' + r.bitye + ' ' + staPl(r.bitye, 'битая ссылка', 'битые ссылки', 'битых ссылок') + '</span> ' : '<span class="sta-good">каталог цел</span> ') : ''}${r.why.length ? '<span class="sta-badge">требует внимания</span>' : ''}</span></div>`
        + (r.isVm ? r.arch.map(a => `<div class="sta-row"><span style="padding-left:18px;color:var(--text-muted)">↳ ${staEsc(String(a.arhiv || '').replace(/^[^_]+_/, ''))}</span><span class="sta-n ovst-mu">—</span><span class="sta-n">${Number(a.faylov) || 0}</span><span class="sta-n">${(a.cepochki || []).length}</span>`
          + `<span class="${staAgeH(a.svezhiy) != null && staAgeH(a.svezhiy) > STA_STALE_H ? 'sta-warn' : 'sta-good'}">${staEsc(String(a.svezhiy || '').slice(5).replace(/^(\d\d)-(\d\d)/, '$2.$1'))}</span>`
          + `<span>${Number(a.bitye) ? '<span class="sta-warn">' + a.bitye + ' ' + staPl(Number(a.bitye), 'битая ссылка', 'битые ссылки', 'битых ссылок') + '</span>' : '<span class="sta-good">каталог цел</span>'}</span></div>`).join('') : '')).join('') + '</div>';
  } else if (bad.length) {
    body = '<div class="sta-table">' + bad.map(r => `<div class="sta-row sta-row3"${tip(r)}><span>${staEsc(r.name)}</span><span class="sta-warn">${staEsc(r.why.join('; '))}</span><span class="sta-n ovst-mu">${staNum(r.gb, 0)} ГБ</span></div>`).join('') + '</div>';
  } else {
    body = '<div class="sta-ok"><i class="ti ti-circle-check" aria-hidden="true"></i> ' + (nArch ? 'Все ' + nArch + ' ' + staPl(nArch, 'архив', 'архива', 'архивов') + ': свежая запись, цепочки по схеме' + (hasCat ? ', каталоги целы' : '') : 'Во всех папках свежая запись, цепочки по схеме')   /* STOR-CHK-UI-V2 */ + '</div>';
  }
  box.innerHTML = head + sum + body;
}

// ===== Мобильная вёрстка, часть 1 (MOBILE-V1) =====
// Таблицы → карточки на узком экране. Скрипт ничего не перестраивает: он только подписывает ячейки
// (data-label) текстами шапки и помечает контейнер классом mt-cards / таблицу классом mt-tbl.
// Раскладку делает CSS в @media (max-width: 640px); на широком экране метки ни на что не влияют.
function mtApply() {
  const root = document.querySelector('.content') || document.body;
  // таблицы на div-сетках: строка шапки «X-row X-head», строки данных «X-row»
  root.querySelectorAll('[class*="-head"]').forEach(h => {
    const base = Array.from(h.classList).find(c => /-row$/.test(c));
    const isHead = Array.from(h.classList).some(c => /-head$/.test(c));
    if (!base || !isHead || !h.parentElement) return;
    const labels = Array.from(h.children).map(c => c.textContent.replace(/\s+/g, ' ').trim());
    h.classList.add('mt-head');
    h.parentElement.classList.add('mt-cards');
    h.parentElement.querySelectorAll(':scope > .' + base).forEach(r => {
      if (r === h) return;
      Array.from(r.children).forEach((c, i) => { if (labels[i] && !c.hasAttribute('data-label')) c.setAttribute('data-label', labels[i]); });
    });
  });
  // настоящие <table>
  root.querySelectorAll('table').forEach(t => {
    const hr = t.querySelector('thead tr') || t.querySelector('tr');
    if (!hr || !hr.querySelector('th')) return;
    const labels = Array.from(hr.children).map(c => c.textContent.replace(/\s+/g, ' ').trim());
    t.classList.add('mt-tbl');
    t.querySelectorAll('tr').forEach(tr => {
      if (tr === hr) return;
      Array.from(tr.children).forEach((c, i) => { if (labels[i] && !c.hasAttribute('data-label')) c.setAttribute('data-label', labels[i]); });
    });
  });
}
(function () {
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(() => { try { mtApply(); } catch (e) {} }, 120); };
  const root = document.querySelector('.content') || document.body;
  try { new MutationObserver(run).observe(root, { childList: true, subtree: true }); } catch (e) {}
  run();
})();

// ===== Мобильная вёрстка, часть 2 (MOBILE-V2): компактные строки =====
// MOBILE-V4: имя — первая строка ячейки, тон по классам значков, ленты только из кнопок/вкладок.
// MOBILE-V8: имя — первый текст ячейки, остальное — серой подписью; «идёт» — синяя точка; быстрее после перерисовки.
// Таблицы, которые часть 1 разложила карточками, на телефоне сворачиваются в одну строку:
// точка статуса · имя · главное значение (время / заполнение / температура) · стрелка.
// Нажатие раскрывает строку целиком. Строки с ошибкой или предупреждением раскрыты сразу.
// Ничего не перестраивает: только классы mt-c* на строках и ячейках, раскладку делает CSS.
const MT_ST_RX = /^(состояние|статус|копия|агент|каталог|результат|здоровье|защита)$/i;
const MT_VAL_RX = [/последн(яя копия|ий бэкап|ий запуск)/i, /^время$/i, /^начат/i, /заполнение/i, /температура/i, /^объ[её]м$/i];
const mtOpen = new Set();   // раскрытые вручную строки (ключ: таблица + имя) переживают перерисовку

function mtTone(txt) {
  const t = String(txt || '').toLowerCase();
  if (/ошибк|сбой|нет защиты|недоступ|не на связи|нет связи|fail|error/.test(t)) return 3;
  if (/завис|предупр|замечан|нет данных|устарел|требует|отложен|не обновл|warn/.test(t)) return 2;
  if (/успеш|норма|на связи|в работе|^ок$|^ok$|агент|работает/.test(t)) return 1;
  return 0;
}
function mtName(c) {
  // имя — первый непустой узел ячейки (текст или элемент), всё остальное — подпись (модель, путь, значок)
  const nodes = Array.from(c.childNodes).filter(n => n.textContent.replace(/\s+/g, '').length);
  const t = n => n.textContent.replace(/\s+/g, ' ').trim();
  if (!nodes.length) return { name: t(c), sub: '' };
  return { name: t(nodes[0]), sub: nodes.slice(1).map(t).join(' ').trim() };
}
function mtCells(r) {
  return Array.from(r.children).filter(c => c.nodeType === 1);
}
function mtCompact(rows, key) {
  if (rows.length < 3) return;                                     // маленькие таблицы оставляем карточками
  const labels = mtCells(rows[0]).map(c => c.getAttribute('data-label') || '');
  if (labels.filter(Boolean).length < 4) return;
  let vi = -1;
  for (const rx of MT_VAL_RX) { vi = labels.findIndex(l => rx.test(l)); if (vi > 0) break; }
  rows.forEach(r => {
    if (r.classList.contains('mt-c')) return;
    const cells = mtCells(r);
    const ni = cells.findIndex(c => c.getAttribute('data-label') && c.textContent.trim());
    if (ni < 0) return;
    r.classList.add('mt-c');
    cells.forEach((c, i) => {
      if (!c.getAttribute('data-label')) c.classList.add('mt-ctl');   // стрелки и кнопки без шапки
      if (c.textContent.trim().length > 70) c.classList.add('mt-long');
      if (i === ni) c.classList.add('mt-cn');
    });
    let tone = 0;
    cells.forEach(c => { if (MT_ST_RX.test(c.getAttribute('data-label') || '')) tone = Math.max(tone, mtTone(c.textContent.trim())); });
    if (!tone) {                                                     // статус только значком: смотрим классы
      const cl = Array.from(r.querySelectorAll('[class]')).map(e => e.getAttribute('class')).join(' ');
      if (/(^|[\s-])(err|error|fail|danger|red|bad)([\s-]|$)/i.test(cl)) tone = 3;
      else if (/(^|[\s-])(warn|warning|amber|stale)([\s-]|$)/i.test(cl)) tone = 2;
      else if (/(^|[\s-])(ok|success|green|good|done)([\s-]|$)/i.test(cl)) tone = 1;
    }
    r.setAttribute('data-tone', tone);
    let v = vi > 0 && cells[vi] && vi !== ni ? cells[vi] : null;
    if (!v) v = cells.find((c, i) => i !== ni && MT_ST_RX.test(c.getAttribute('data-label') || '')) || null;
    const val = document.createElement('span');
    val.className = 'mt-cv';
    val.textContent = v ? v.textContent.replace(/\s+/g, ' ').trim() : '';
    if (v && /заполнение/i.test(v.getAttribute('data-label'))) {
      const m = val.textContent.match(/\d+(?:[.,]\d+)?\s*%/); val.textContent = m ? m[0] : val.textContent;
    }
    const dot = document.createElement('span'); dot.className = 'mt-cd';
    const chev = document.createElement('i'); chev.className = 'ti ti-chevron-down mt-cc'; chev.setAttribute('aria-hidden', 'true');
    const bar = document.createElement('div'); bar.className = 'mt-cbar';
    const nm = mtName(cells[ni]);
    const box = document.createElement('span'); box.className = 'mt-cnb';
    box.append(Object.assign(document.createElement('span'), { className: 'mt-cname', textContent: nm.name }));
    if (nm.sub && nm.sub !== val.textContent) box.append(Object.assign(document.createElement('span'), { className: 'mt-csub', textContent: nm.sub }));
    bar.append(dot, box, val, chev);
    if (cells.some(c => MT_ST_RX.test(c.getAttribute('data-label') || '') && /ид[её]т|выполня|копиру|running/i.test(c.textContent))) r.setAttribute('data-run', '1');
    r.insertBefore(bar, r.firstChild);
    const id = key + '|' + nm.name;
    if (mtOpen.has(id)) r.classList.add('mt-open');
    bar.addEventListener('click', e => {
      e.stopPropagation();
      const on = r.classList.toggle('mt-open');
      if (on) mtOpen.add(id); else mtOpen.delete(id);
    });
  });
}
function mtApply2() {
  if (!window.matchMedia('(max-width: 640px)').matches) return;
  const root = document.querySelector('.content') || document.body;
  root.querySelectorAll('.mt-cards').forEach((box, k) => {
    const rows = Array.from(box.children).filter(r => /-row\b/.test(r.className) && !r.classList.contains('mt-head') && !r.classList.contains('mt-cbar'));
    mtCompact(rows, 'd' + (box.id || box.className.split(' ')[0]) + k);
  });
  root.querySelectorAll('table.mt-tbl').forEach((t, k) => {
    const rows = Array.from(t.querySelectorAll('tr')).filter(tr => !tr.querySelector('th') && tr.children.length > 1);
    mtCompact(rows, 't' + (t.id || t.className.split(' ')[0]) + k);
    // строка-продолжение из одной короткой ячейки (прогресс «≈3% · файл обновлён…») — подписью под строкой выше
    t.querySelectorAll('tr').forEach(tr => {
      if (tr.children.length === 1 && !tr.querySelector('th, div, table') && tr.textContent.trim().length < 120) tr.classList.add('mt-sub');
    });
  });
  // ряды кнопок-фильтров, которые не влезают, — в ленту с прокруткой
  root.querySelectorAll('div, nav').forEach(el => {
    if (el.classList.contains('mt-scroll') || el.closest('.mt-c')) return;
    const kids = Array.from(el.children);
    if (kids.length < 3 || kids.some(k => k.offsetHeight > 60)) return;
    if (el.closest('[class*="cal"], [class*="month"], [class*="grid"]')) return;   // календари и сетки не трогаем
    const btns = kids.filter(k => k.tagName === 'BUTTON' || /(^|-)(tab|filter|seg)/i.test(k.className));
    if (btns.length < 3 || btns.length < kids.length - 2) return;
    const multiLine = btns.some(b => b.offsetHeight > 0 && b.getClientRects().length && b.offsetHeight > 40);
    if (el.scrollWidth > el.clientWidth + 2 || multiLine || new Set(btns.map(b => b.offsetTop)).size > 1) el.classList.add('mt-scroll');
  });
  // три плитки в сетке на две колонки — в один ряд по три
  root.querySelectorAll('.kpi-row, .pl-summary-row, .stats-summary, [class*="kpi"]').forEach(g => {
    if (getComputedStyle(g).display === 'grid' && g.children.length === 3) g.classList.add('mt-k3');
  });
}
(function () {
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(() => { try { /* MOBILE-V10: подписи до свёртки */ mtApply(); mtApply2(); } catch (e) {} }, 60); };
  const root = document.querySelector('.content') || document.body;
  try { new MutationObserver(run).observe(root, { childList: true, subtree: true }); } catch (e) {}
  run();
})();

// ===== Мобильная вёрстка, часть 3 (MOBILE-V3): плитки → строка статуса, поиск → значок в шапке =====
// Плитки сверху страницы на телефоне сворачиваются в одну строку статуса (классы ovst-* с «Обзора»):
// заголовок — только если среди плиток есть «ошибки / внимание / аномалии», ниже числа одной строкой.
// Плитки остаются в DOM (их рисует и обновляет страница), просто скрыты; строка пересобирается при изменении.
// Поле поиска прячется, в шапке — значок; нажал — поле появилось и получило фокус. Непустой поиск не прячется.
const MT_TILE_GROUPS = '.kpi-row, .pl-summary-row, .stats-summary, .pl-run-sum-tiles';
const MT_PROBLEM = [
  { rx: /ошибк|сбой/i, bad: 3, okT: 'Ошибок нет', badT: n => 'С ошибкой: ' + n },
  { rx: /внимани|замечан|проблем/i, bad: 2, okT: 'Замечаний нет', badT: n => 'Требуют внимания: ' + n },
  { rx: /завис/i, bad: 2, okT: '', badT: n => 'Зависли: ' + n },
  { rx: /аномал/i, bad: 2, okT: 'Аномалий нет', badT: n => 'Аномалий: ' + n }
];
const MT_WHEN_RX = /^(собрано|обновлено|проверено|последн)/i;

function mtTxt(el) { return el ? el.textContent.replace(/\s+/g, ' ').trim() : ''; }
function mtEsc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function mtTile(t) {
  const lab = t.querySelector('[class*="label"], [class*="title"], [class*="name"]');
  const val = t.querySelector('[class*="value"], [class*="num"], [class*="big"]');
  const sub = t.querySelector('[class*="sub"], [class*="hint"], [class*="note"]');
  let label = mtTxt(lab), value = mtTxt(val);
  if (!label || !value) {                                   // разметка без классов: первая строка — подпись, первое число — значение
    const parts = (t.innerText || '').split('\n').map(s => s.trim()).filter(Boolean);
    label = label || parts[0] || ''; value = value || parts.find(p => /\d/.test(p) && p !== label) || '';
  }
  value = value.replace(/^(\d[\d\s,.]*)\s+из\s+(\d+)$/i, '$1/$2');
  return { label, value, sub: mtTxt(sub) };
}
function mtStatusLines() {
  document.querySelectorAll('.content ' + MT_TILE_GROUPS.split(',').join(', .content ')).forEach(g => {
    if (!g.children.length || g.closest('.mt-c')) return;
    const tiles = Array.from(g.children).filter(t => t.offsetParent !== null || g.classList.contains('mt-tiles-off')).map(mtTile).filter(t => t.label && t.value);
    if (tiles.length < 2) return;
    let tone = 0, title = '', okTitle = '', when = '', tTile = null, okTile = null;
    const metrics = [];
    tiles.forEach(t => {
      if (MT_WHEN_RX.test(t.label)) { when = t.label.toLowerCase() + ' ' + t.value + (t.sub ? ' · ' + t.sub : ''); return; }
      const p = MT_PROBLEM.find(x => x.rx.test(t.label));
      const n = parseFloat(String(t.value).replace(',', '.'));
      if (p) {
        if (n > 0 && p.bad > tone) { tone = p.bad; title = p.badT(t.value); tTile = t; }
        else if (!(n > 0) && !okTitle && p.okT) { okTitle = p.okT; okTile = t; }
      }
      metrics.push(t);
    });
    if (!tone && okTitle) { tone = 1; title = okTitle; tTile = okTile; }
    const cls = tone === 3 ? 'fail' : tone === 2 ? 'warn' : 'ok';
    const icon = tone === 3 ? 'ti-alert-circle' : tone === 2 ? 'ti-alert-triangle' : 'ti-circle-check';
    const html = (title ? `<span class="ovst-title"><i class="ti ${icon}" aria-hidden="true"></i>${mtEsc(title)}</span>` : '')
      + metrics.filter(t => t !== tTile).map(t => {
        const p = MT_PROBLEM.find(x => x.rx.test(t.label)); const n = parseFloat(String(t.value).replace(',', '.'));
        const c = p && n > 0 ? (p.bad === 3 ? ' style="color:var(--red)"' : ' style="color:var(--amber)"') : '';
        return `<span class="ovst-m"><b${c}>${mtEsc(t.value)}</b><span class="ovst-mu">${mtEsc(t.label.toLowerCase())}</span></span>`;
      }).join('')
      + (when ? `<span class="ovst-next">${mtEsc(when)}</span>` : '');
    let line = g.previousElementSibling;
    if (!line || !line.classList.contains('mt-ovst')) {
      line = document.createElement('div');
      g.parentNode.insertBefore(line, g);
    }
    line.className = 'ovst ovst-' + (title ? cls : 'none') + ' mt-ovst';
    if (line._sig !== html) { line._sig = html; line.innerHTML = html; }
    g.classList.add('mt-tiles-off');
    mtFilterCounts(g, tiles);
  });
}
// числа из плиток — в кнопки фильтров той же страницы («Ошибка 0»)
const MT_FC = [/успеш/i, /ошибк/i, /ид[её]т/i, /завис/i];
function mtFilterCounts(g, tiles) {
  const sec = g.closest('section') || g.parentElement;
  sec.querySelectorAll('button, [class*="tab"], [class*="chip"], [class*="filter"] > *').forEach(b => {
    if (b.children.length > 2 || b.closest('.mt-c, .mt-ovst, ' + MT_TILE_GROUPS)) return;
    const own = mtTxt(b).replace(/\s*\d+$/, '');
    if (!own || own.length > 14) return;
    const rx = MT_FC.find(r => r.test(own)); if (!rx) return;
    const t = tiles.find(x => rx.test(x.label)); if (!t || !/^\d+$/.test(t.value)) return;
    let s = b.querySelector(':scope > .mt-fc');
    if (!s) { s = document.createElement('span'); s.className = 'mt-fc'; b.appendChild(s); }
    if (s.textContent !== t.value) s.textContent = t.value;
  });
}
// поиск → значок в шапке
function mtSearch() {
  const inputs = Array.from(document.querySelectorAll('.content input')).filter(i => i.type === 'search' || /поиск/i.test(i.placeholder || ''));
  let visible = null;
  inputs.forEach(i => {
    // обёртка поля: поднимаемся, пока в родителе нет своего текста (значок лупы, рамка) — прячем целиком
    let w = i;
    while (w.parentElement && !w.parentElement.matches('.content, .panel, section, [id^="page-"], .pl-tabs')
           && w.parentElement.children.length <= 4 && !w.parentElement.textContent.trim()
           && !w.parentElement.querySelector('button, select, a')) w = w.parentElement;
    w.classList.add('mt-srch');
    w.classList.toggle('mt-srch-val', !!i.value);
    const sec = w.closest('section, .page, [id^="page-"]');
    if (!sec || sec.offsetParent !== null || getComputedStyle(sec).display !== 'none') { if (!visible) visible = i; }
  });
  const right = document.querySelector('.topbar-right');
  if (!right) return;
  let btn = right.querySelector('.mt-sbtn');
  if (!btn) {
    btn = document.createElement('button');
    btn.className = 'icon-btn mt-sbtn'; btn.type = 'button'; btn.setAttribute('aria-label', 'Поиск');
    btn.innerHTML = '<i class="ti ti-search" aria-hidden="true"></i>';
    right.insertBefore(btn, right.firstChild);
    btn.addEventListener('click', () => {
      const on = document.body.classList.toggle('mt-search-on');
      const i = btn._input;
      if (on && i) { i.scrollIntoView({ block: 'center' }); setTimeout(() => i.focus(), 50); }
    });
  }
  btn._input = visible;
  btn.style.display = visible ? '' : 'none';
  btn.classList.toggle('active', document.body.classList.contains('mt-search-on'));
}
let mtLastPage = '';
function mtApply3() {
  if (!window.matchMedia('(max-width: 640px)').matches) return;
  const title = mtTxt(document.getElementById('pageTitle'));
  if (title !== mtLastPage) { mtLastPage = title; document.body.classList.remove('mt-search-on'); }
  mtStatusLines();
  mtSearch();
}
(function () {
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(() => { try { mtApply3(); } catch (e) {} }, 250); };
  try { new MutationObserver(run).observe(document.querySelector('.main') || document.body, { childList: true, subtree: true, characterData: true }); } catch (e) {}
  run();
})();

// ===== Мобильная вёрстка, правка v7 (MOBILE-V7): пары «подпись — значение» как в блоке «Вход» ИБП =====
// В .hw-fact значение идёт текстом и span'ами сразу после подписи; заворачиваем его в один span.mt-val,
// чтобы CSS разложил строку: подпись слева, значение справа. Перерисовка страницы создаёт новые узлы — правим снова.
function mtPairs() {
  if (!window.matchMedia('(max-width: 640px)').matches) return;
  document.querySelectorAll('.content .hw-fact').forEach(f => {
    if (f.querySelector(':scope > .mt-val')) return;
    const lbl = f.querySelector(':scope > .hw-fact-lbl');
    if (!lbl) return;
    const v = document.createElement('span'); v.className = 'mt-val';
    Array.from(f.childNodes).filter(n => n !== lbl).forEach(n => v.appendChild(n));
    f.appendChild(v);
  });
}
(function () {
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(() => { try { mtPairs(); } catch (e) {} }, 150); };
  try { new MutationObserver(run).observe(document.querySelector('.content') || document.body, { childList: true, subtree: true }); } catch (e) {}
  run();
})();

// ===== Мобильная вёрстка, правка v6 (MOBILE-V6): подсказки графиков компактнее =====
// Chart.js рисует подсказку внутри холста; на телефоне она шире столбиков и закрывает соседей.
// Меняем только умолчания (без цветного квадратика, мельче шрифт и поля) — свои callbacks у графиков остаются.
(function () {
  try {
    if (!window.matchMedia('(max-width: 640px)').matches || typeof Chart === 'undefined') return;
    const t = Chart.defaults.plugins.tooltip;
    t.displayColors = false; t.padding = 6; t.caretSize = 4; t.cornerRadius = 6;
    t.titleFont = Object.assign({}, t.titleFont, { size: 11 });
    t.bodyFont = Object.assign({}, t.bodyFont, { size: 11 });
    t.titleMarginBottom = 2;
  } catch (e) {}
})();

// ===== Мобильная вёрстка, правка v9 (MOBILE-V9) =====
// 1) «Состояние NAS» / «Состояние ИБП»: на телефоне карточки при открытии свёрнуты (пока не нажали).
// 2) Карточка плана: «Запустить · Логи · ⋯», «Изменить» и «Удалить» — под ⋯.
// 3) «Обзор»: в списке Acronis — только идущие и проблемные, остальные под строкой «ещё N успешно»; robocopy — 3 последних.
// 4) Фильтры «Мониторинга» и «Истории» закреплены под шапкой.
function mtIsPhone() { return window.matchMedia('(max-width: 640px)').matches; }
function hwIsCollapsed(h) { return Object.prototype.hasOwnProperty.call(hwCollapsed, h) ? !!hwCollapsed[h] : mtIsPhone(); }
function pwIsCollapsed(h) { return Object.prototype.hasOwnProperty.call(pwCollapsed, h) ? !!pwCollapsed[h] : mtIsPhone(); }

const mtTrimOpen = {};
function mtTrim(boxId, keep, word) {
  const box = document.getElementById(boxId);
  if (!box) return;
  const rows = Array.from(box.querySelectorAll('.mt-c'));
  if (!rows.length) return;
  const host = rows[0].parentElement;
  const hidden = rows.filter((r, i) => !keep(r, i));
  rows.forEach(r => r.classList.toggle('mt-trim', !mtTrimOpen[boxId] && hidden.includes(r)));
  let line = host.querySelector(':scope > .mt-trim-line');
  if (hidden.length < 2) { if (line) line.remove(); rows.forEach(r => r.classList.remove('mt-trim')); return; }
  if (!line) {
    line = document.createElement('div'); line.className = 'mt-trim-line';
    line.addEventListener('click', () => { mtTrimOpen[boxId] = !mtTrimOpen[boxId]; mtApply9(); });
    host.appendChild(line);
  } else if (line !== host.lastElementChild) host.appendChild(line);
  const txt = mtTrimOpen[boxId] ? 'свернуть' : word(hidden.length, rows.length - hidden.length);
  if (line.textContent !== txt) line.textContent = txt;
}
function mtPlanMore() {
  document.querySelectorAll('.plc-actions').forEach(a => {
    a.classList.remove('mt-scroll');   // это не лента фильтров — v2 могла так пометить
    if (a.querySelector(':scope > .mt-more')) return;
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pl-btn mt-more'; b.setAttribute('aria-label', 'Ещё');
    b.innerHTML = '<i class="ti ti-dots" aria-hidden="true"></i>';
    b.addEventListener('click', e => { e.stopPropagation(); a.classList.toggle('mt-more-open'); });
    a.appendChild(b);
  });
}
function mtApply9() {
  if (!mtIsPhone()) return;
  const tb = document.querySelector('.topbar');
  if (tb) document.documentElement.style.setProperty('--mt-top', tb.offsetHeight + 'px');
  /* MOBILE-V11: свёртка списков «Обзора» — в mtOv() */
  mtPlanMore();
}
(function () {
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(() => { try { mtApply9(); } catch (e) {} }, 120); };
  try { new MutationObserver(run).observe(document.querySelector('.content') || document.body, { childList: true, subtree: true }); } catch (e) {}
  run();
})();

// ===== Мобильная вёрстка, правка v11 (MOBILE-V11): «Обзор» на телефоне =====
// Acronis и Robocopy — одна карточка «Копирование» из двух строк-итогов, нажатие раскрывает список;
// раскрыто сразу, если есть ошибка или что-то идёт. «Использование хранилищ» — строка-итог.
// Точки robocopy — по значку статуса (ti-circle-check и т. п.), раньше были серыми.
const mtOvOpen = {};
function mtIconTones() {
  document.querySelectorAll('.content .mt-c').forEach(r => {
    if (r.getAttribute('data-tone') !== '0' || r.getAttribute('data-run') === '1') return;
    const ic = Array.from(r.querySelectorAll('i.ti')).filter(i => !i.closest('.mt-cbar')).map(i => i.className).join(' ');
    if (/ti-(loader|player-play|refresh|rotate)/.test(ic)) r.setAttribute('data-run', '1');
    else if (/ti-(circle-x|x|alert-circle|alert-octagon)\b/.test(ic)) r.setAttribute('data-tone', '3');
    else if (/ti-alert-triangle/.test(ic)) r.setAttribute('data-tone', '2');
    else if (/ti-(circle-check|check|checks)\b/.test(ic)) r.setAttribute('data-tone', '1');
  });
}
function mtPanel(boxId, name, summarize) {
  const box = document.getElementById(boxId);
  const panel = box && box.closest('.panel');
  if (!panel) return;
  const s = summarize(box);
  if (!s) return;
  let sum = panel.querySelector(':scope > .mt-psum');
  if (!sum) {
    sum = document.createElement('div'); sum.className = 'mt-psum';
    sum.innerHTML = '<span class="mt-cd"></span><span class="mt-pn"></span><span class="mt-pt"></span><i class="ti ti-chevron-down mt-cc" aria-hidden="true"></i>';
    sum.addEventListener('click', () => { mtOvOpen[boxId] = !panel.classList.contains('mt-po'); mtOv(); });
    panel.insertBefore(sum, panel.firstChild);
    const orig = panel.querySelector('.panel-title-row .panel-link');
    if (orig) {
      const l = document.createElement('div'); l.className = 'mt-plink'; l.textContent = orig.textContent.trim().replace(/^Все/, 'все') + '';
      l.addEventListener('click', () => orig.click());
      panel.appendChild(l);
    }
  }
  sum.setAttribute('data-tone', s.tone);
  sum.setAttribute('data-run', s.run ? '1' : '0');
  if (sum.querySelector('.mt-pn').textContent !== name) sum.querySelector('.mt-pn').textContent = name;
  if (sum.querySelector('.mt-pt').textContent !== s.text) sum.querySelector('.mt-pt').textContent = s.text;
  const open = boxId in mtOvOpen ? mtOvOpen[boxId] : false;
  panel.classList.add('mt-pn-on');
  panel.classList.toggle('mt-po', !!open);
  panel.classList.toggle('mt-pc', !open);
}
function mtOv() {
  if (!mtIsPhone()) return;
  document.querySelectorAll('#ovJobs .mt-trim, #ovRobo .mt-trim').forEach(r => r.classList.remove('mt-trim'));
  document.querySelectorAll('#ovJobs .mt-trim-line, #ovRobo .mt-trim-line').forEach(l => l.remove());
  mtIconTones();
  mtPanel('ovJobs', 'Acronis', box => {
    const rows = Array.from(box.querySelectorAll('.mt-c'));
    if (!rows.length) return null;
    const bad = rows.filter(r => +r.getAttribute('data-tone') >= 2), run = rows.filter(r => r.getAttribute('data-run') === '1');
    const last = (rows[0].querySelector('.mt-cv') || {}).textContent || '';
    const tone = Math.max(1, ...bad.map(r => +r.getAttribute('data-tone')));
    const text = bad.length ? (bad.length === 1 ? 'проблема: ' + bad[0].querySelector('.mt-cname').textContent : 'проблем: ' + bad.length)
      : run.length ? 'идёт: ' + run.map(r => r.querySelector('.mt-cname').textContent).join(', ')
      : 'последние ' + rows.length + ' — успешно' + (last ? ' · ' + last.replace(/^(\d\d)\.(\d\d)\.\d{4}\s*/, '$1.$2 ') : '');
    return { tone, run: run.length > 0, text };
  });
  mtPanel('ovRobo', 'Robocopy', box => {
    const rows = Array.from(box.querySelectorAll('.mt-c'));
    if (!rows.length) return null;
    const bad = rows.filter(r => +r.getAttribute('data-tone') >= 2);
    const tone = Math.max(1, ...bad.map(r => +r.getAttribute('data-tone')));
    const w = n => n % 10 === 1 && n % 100 !== 11 ? 'запуск' : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'запуска' : 'запусков');
    const text = 'за сутки ' + rows.length + ' ' + w(rows.length) + (bad.length ? ', с ошибкой ' + bad.length : ', ошибок нет');
    return { tone, run: false, text };
  });
  mtPanel('ovStorages', 'Хранилища', box => {
    const items = Array.from(box.children).map(c => {
      /* MOBILE-COPY-A v1: процент — из своего элемента («/volume1» + «46%» склеивались в 146%) */ const pe = Array.from(c.querySelectorAll('*')).reverse().find(e => !e.children.length && /^\d+(?:[.,]\d+)?\s*%$/.test(e.textContent.trim())); const m = pe ? [null, c.textContent.replace(/\s+/g, ' ').trim().split(pe.textContent.trim())[0], pe.textContent.trim().replace('%', '').trim()] : null;
      return m ? { n: m[1].replace(/\s*·.*$/, '').trim(), p: parseFloat(m[2].replace(',', '.')) } : null;
    }).filter(Boolean);
    if (items.length < 2) return null;
    const top = items.slice().sort((a, b) => b.p - a.p)[0];
    const tone = top.p >= 90 ? 3 : top.p >= 75 ? 2 : 1;
    return { tone, run: false, text: (top.p >= 75 ? 'внимание: ' + top.n + ' — ' + Math.round(top.p) + '%' + (items.length > 1 ? ' · остальные ниже' : '') : 'все ' + items.length + ' в норме · больше всего ' + top.n + ' — ' + Math.round(top.p) + '%') /* MOBILE-COPY-A v2 */ };
  });
}
(function () {
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(() => { try { mtOv(); } catch (e) {} }, 180); };
  try { new MutationObserver(run).observe(document.getElementById('page-overview') || document.body, { childList: true, subtree: true }); } catch (e) {}
  run();
})();

// ===== «Аналитика» v2 (ANALYTICS-V2) =====
// Вместо пончика «всё зелёное», «Топ-5» и столбиков 5 серверов: успешность по дням (backups/success),
// скорость за 7 дней (backups/speed, тот же источник, что на «Обзоре»), таблица всех серверов с сортировкой.
// «Проблемы сейчас» — только когда аномалии есть. Старые графики живут в скрытом #anOld (renderAnalytics их рисует).
let an2RateChart = null, an2SpeedChart = null, an2Sort = { k: 'speed', dir: -1 }, an2All = false, an2SpeedData = null, an2SpeedAt = 0, an2Days = null, an2Pick = null;
function an2Esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function an2Mb(b) { return b > 0 ? b / 1024 / 1024 : 0; }
function an2MbTxt(v) { return v >= 10 ? Math.round(v) + ' МБ/с' : v >= 1 ? v.toFixed(1).replace('.', ',') + ' МБ/с' : v > 0 ? Math.round(v * 1024) + ' КБ/с' : '—'; }

async function renderAnalyticsV2() {
  if (!document.getElementById('an2Table')) return;
  // проблемы — только если есть
  const prob = document.getElementById('an2ProbPanel');
  if (prob) prob.style.display = allHosts.some(h => hostAnomaly(h)) ? '' : 'none';
  an2Table();
  // успешность по дням
  let byDay = successStats && (successStats.by_day || successStats.days);
  if (!Array.isArray(byDay)) {
    try { const j = await (await fetch('api.php?path=backups/success')).json(); byDay = j && (j.by_day || j.days); } catch (e) {}
  }
  an2Days = Array.isArray(byDay) ? byDay : [];
  an2Rate();
  // скорость по дням
  if (!an2SpeedData || Date.now() - an2SpeedAt > 5 * 60 * 1000) {
    try { const j = await (await fetch('api.php?path=backups/speed&days=7')).json(); if (j && Array.isArray(j.by_day)) { an2SpeedData = j.by_day; an2SpeedAt = Date.now(); } } catch (e) {}
  }
  an2Speed();
}

function an2Rate() {
  const c = document.getElementById('an2Rate'), note = document.getElementById('an2RateNote');
  if (!c || typeof Chart === 'undefined') return;
  const src = an2Days || [];
  const col = d => d.rate == null ? 'rgba(139,148,158,0.35)' : (d.rate >= 95 ? '#22c55e' : d.rate >= 80 ? '#f59e0b' : '#ef4444');
  if (an2RateChart) an2RateChart.destroy();
  an2RateChart = new Chart(c, {
    type: 'bar',
    data: { labels: src.map(d => d.label), datasets: [{ data: src.map(d => d.rate == null ? 0 : d.rate), backgroundColor: src.map(col), borderRadius: 3, maxBarThickness: 34 }] },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false }, tooltip: { enabled: false } },
      onClick: (e, els) => { if (els && els.length) { an2Pick = els[0].index; an2RateNote(); } },
      scales: { y: { display: false, min: 0, max: 100 }, x: { grid: { display: false }, border: { display: false }, ticks: { color: '#9aa0ab' } } } }
  });
  if (an2Pick == null || an2Pick >= src.length) {          // по умолчанию — худший день
    let w = -1; src.forEach((d, i) => { if (d.rate != null && (w < 0 || d.rate < src[w].rate)) w = i; }); an2Pick = w >= 0 ? w : null;
  }
  an2RateNote();
}
function an2RateNote() {
  const note = document.getElementById('an2RateNote'); if (!note) return;
  const d = (an2Days || [])[an2Pick];
  if (!d) { note.textContent = 'нет данных за период'; return; }
  const hosts = d.failed_hosts || d.fail_hosts || d.hosts_failed;
  note.innerHTML = `<b>${an2Esc(d.label)}</b> — ${d.rate == null ? 'запусков не было' : d.rate + '%'}`
    + (d.runs != null ? ` · запусков ${d.runs}` : '') + (d.failed ? ` · ошибок <span style="color:var(--red)">${d.failed}</span>` : (d.runs ? ' · без ошибок' : ''))
    + (Array.isArray(hosts) && hosts.length ? ': ' + an2Esc(hosts.join(', ')) : '')
    + '<span class="an2-hint"> · нажмите на столбик — другой день</span>';
}

function an2Speed() {
  const c = document.getElementById('an2Speed'), note = document.getElementById('an2SpeedNote');
  if (!c || typeof Chart === 'undefined') return;
  const src = an2SpeedData || [];
  const avg = src.map(d => d.avg_mbps == null ? null : Number(d.avg_mbps));
  const max = src.map(d => { const v = d.max_mbps != null ? d.max_mbps : d.peak_mbps; return v == null ? null : Number(v); });
  if (an2SpeedChart) an2SpeedChart.destroy();
  const ds = [{ label: 'средняя', data: avg, borderColor: '#3b82f6', backgroundColor: 'rgba(59,130,246,.12)', fill: true, tension: .35, pointRadius: 2, spanGaps: true }];
  if (max.some(v => v != null)) ds.push({ label: 'максимальная', data: max, borderColor: '#22c55e', borderDash: [4, 3], fill: false, tension: .35, pointRadius: 0, spanGaps: true });
  an2SpeedChart = new Chart(c, {
    type: 'line', data: { labels: src.map(d => d.label), datasets: ds },
    options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, grid: { color: 'rgba(255,255,255,.05)' }, border: { display: false }, ticks: { color: '#6b7280', maxTicksLimit: 4 } },
        x: { grid: { display: false }, border: { display: false }, ticks: { color: '#9aa0ab' } } } }
  });
  if (!note) return;
  const a = avg.filter(v => v != null), m = max.map((v, i) => [v, i]).filter(x => x[0] != null).sort((x, y) => y[0] - x[0])[0];
  note.innerHTML = a.length ? `в среднем <b>${an2MbTxt(a.reduce((s, v) => s + v, 0) / a.length)}</b>` + (m ? ` · пик <b>${an2MbTxt(m[0])}</b> (${an2Esc(src[m[1]].label)})` : '') : 'нет данных о скорости за период';
}

function an2Dur(s) {   // ANALYTICS-DUR v1: по-русски, вместо «9m 59s»
  s = Math.round(Number(s) || 0);
  if (s <= 0) return '—';
  if (s < 60) return s + ' с';
  const m = Math.round(s / 60);
  if (m < 60) return m + ' мин';
  return Math.floor(m / 60) + ' ч' + (m % 60 ? ' ' + (m % 60) + ' мин' : '');
}
function an2Speed1(h) {   // ANALYTICS-SPEED v1: как «Мониторинг» — измеренная, иначе оценка объём ÷ длительность
  if (h.speed_avg > 0) return an2Mb(h.speed_avg);
  if (h.speed_avg_derived > 0) return an2Mb(h.speed_avg_derived);
  const v = Number(h.tib_size) || 0, d = Number(h.duration_seconds) || 0;
  return v > 0 && d > 0 ? an2Mb(v / d) : 0;
}
function an2SortBy(k) { an2Sort = an2Sort.k === k ? { k, dir: -an2Sort.dir } : { k, dir: k === 'host' ? 1 : -1 }; an2Table(); }
function an2ToggleAll() { an2All = !an2All; an2Table(); }
function an2Table() {
  const box = document.getElementById('an2Table'); if (!box) return;
  const rows = allHosts.map(h => ({ h, host: h.host, speed: an2Speed1(h), est: !(h.speed_avg > 0) && an2Speed1(h) > 0, vol: Number(h.tib_size) || 0, dur: Number(h.duration_seconds) || 0, when: Number(h.last_backup_time) || 0, an: hostAnomaly(h) }));
  const k = an2Sort.k;
  rows.sort((a, b) => (k === 'host' ? String(a.host).localeCompare(String(b.host)) : (a[k] - b[k])) * an2Sort.dir);
  const top = Math.max(...rows.map(r => r.speed), 0.0001);
  const LIM = 8, show = an2All ? rows : rows.slice(0, LIM);
  const arrow = c => an2Sort.k === c ? (an2Sort.dir > 0 ? ' ↑' : ' ↓') : '';
  const th = (c, t, cls) => `<span class="an2-th${cls ? ' ' + cls : ''}" onclick="an2SortBy('${c}')">${t}${arrow(c)}</span>`;
  box.innerHTML = `<div class="an2-tbl"><div class="an2-row an2-head">${th('host', 'Сервер')}${th('speed', 'Скорость')}${th('vol', 'Объём', 'an2-n')}${th('dur', 'Длительность', 'an2-n')}${th('when', 'Последняя копия', 'an2-n')}</div>`
    + show.map(r => `<div class="an2-row${r.an ? ' an2-bad' : ''}" onclick="openHistory('${an2Esc(r.host)}')" title="история скорости">`
      + `<span class="an2-host">${an2Esc(r.host)}${r.an ? ' <i class="ti ti-alert-triangle" aria-hidden="true"></i>' : ''}</span>`
      + `<span class="an2-sp"><span class="an2-bar"><i style="width:${Math.max(2, Math.round(r.speed / top * 100))}%"></i></span><span class="an2-spv"${r.est ? ' title="оценка: объём ÷ длительность"' : ''}>${r.est ? '≈' : ''}${an2MbTxt(r.speed)}</span></span>`
      + `<span class="an2-n">${r.vol ? fmtBytes(r.vol) : '—'}</span>`
      + `<span class="an2-n">${an2Dur(r.dur)}</span>`
      + `<span class="an2-n an2-dim">${r.when ? an2Esc(fmtTime(r.when)) : '—'}</span></div>`).join('') + '</div>'
    + (rows.length > LIM ? `<div class="an2-more" onclick="an2ToggleAll()">${an2All ? 'свернуть' : 'показать все ' + rows.length}</div>` : '');
}

// ===== «Отчёты» v4 (REPORTS-V4) =====
// Слева — фильтр, «Выбрать все / Снять» и отчёты по трём разделам («Общая картина», «Инфраструктура»,
// «Настройки копирования»); галочка раздела выбирает его целиком, кнопка ⤓ у строки — скачать только этот отчёт.
// Справа — только итог, период и кнопка. Цифры — из report_v2.php?preview=1 (тот же сборщик, что строит файл).
// Выбор и период помнит браузер. Скачивание через fetch: видно «Собираем файл…» и причину ошибки.
const RP4 = [
  { g: 'Общая картина', gd: 'проблемы и как прошли копии', items: [
    { k: 'attention', ic: 'ti-list-check', t: 'Замечания', d: 'всё, что требует внимания, одним списком', n: 1, q: 'проблем замечани ошибк' },
    { k: 'runs', ic: 'ti-history', t: 'История копий', d: 'запуски Acronis за период и ошибки', n: 3, q: 'запуск ошибк успешн истори' } ] },
  { g: 'Инфраструктура', gd: 'что у нас есть', items: [
    { k: 'passport', ic: 'ti-id-badge-2', t: 'Серверы', d: 'ФМ по кластерам, ВМ — по узлам', n: 2, q: 'сервер физическ фм кластер вм хост' },   // REPORTS-V5
    { k: 'virt', ic: 'ti-server-2', t: 'Ресурсы Hyper-V', d: 'процессоры и память хостов, запас', n: 1, q: 'hyper-v процессор памят хост ресурс' },
    { k: 'storage', ic: 'ti-database', t: 'Хранилища', d: 'место и архивы Acronis', n: 2, q: 'хранилищ SRV273 архив диск мест' },
    { k: 'hw', ic: 'ti-cpu', t: 'Оборудование', d: 'NAS, диски и ИБП', n: 3, q: 'nas ибп диск батаре synology apc' } ] },
  { g: 'Настройки копирования', gd: 'что, куда и когда копируется', items: [
    { k: 'acronis', ic: 'ti-calendar-time', t: 'Расписание Acronis', d: 'когда и что копируется, отличия от общего', n: 1, q: 'acronis план расписан' },
    { k: 'robocopy', ic: 'ti-copy', t: 'Копирование файлов', d: 'планы Robocopy: откуда → куда', n: 2, q: 'robocopy задани файл папк' } ] }
];
const RP4_ALL = RP4.flatMap(g => g.items);
const RP4_ORDER = ['attention', 'passport', 'acronis', 'virt', 'robocopy', 'storage', 'hw', 'runs'];
let rp4Days = 7, rp4Sel = null, rp4Info = null, rp4InfoAt = 0, rp4Busy = false, rp4Last = '', rp4Q = '';
function rp4Esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function rp4W(n, one, few, many) { n = Math.abs(Number(n) || 0); const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; }
function rp4Num(v) { return String(v).replace('.', ','); }
function rp4Match(r) { return !rp4Q || (r.t + ' ' + r.d + ' ' + r.q).toLowerCase().indexOf(rp4Q) >= 0; }
function rp4Load() {
  if (rp4Sel) return;
  rp4Sel = new Set(RP4_ALL.map(r => r.k));
  try { const s = JSON.parse(localStorage.getItem('rp4Sel') || 'null'); if (Array.isArray(s)) rp4Sel = new Set(s.filter(k => RP4_ALL.some(r => r.k === k))); } catch (e) {}
  try { const d = Number(localStorage.getItem('rp4Days')); if ([1, 7, 30, 90].includes(d)) rp4Days = d; /* REPORTS-V11 */ } catch (e) {}
  try { rp4Last = localStorage.getItem('rp4Last') || ''; } catch (e) {}
}
function rp4Save() { try { localStorage.setItem('rp4Sel', JSON.stringify([...rp4Sel])); localStorage.setItem('rp4Days', String(rp4Days)); } catch (e) {} }
function rp4Count(k) {
  const c = rp4Info && rp4Info[k];
  if (!c) return rp4Info ? '<span class="rp4-dim">нет данных</span>' : '<span class="rp4-dim">…</span>';
  switch (k) {
    case 'attention': { const n = (c.crit || 0) + (c.warn || 0); return n ? `<b>${n}</b> ${rp4W(n, 'замечание', 'замечания', 'замечаний')}` : 'замечаний нет'; }
    case 'runs': return c.runs != null ? `<b>${c.runs}</b> ${rp4W(c.runs, 'запуск', 'запуска', 'запусков')}` + (c.rate != null ? ` · <b>${c.rate}%</b>` : '') : `за ${rp4Days} ${rp4W(rp4Days, 'день', 'дня', 'дней')}`;
    case 'passport': return `<b>${c.phys}</b> ФМ · <b>${c.vms != null ? c.vms : '—'}</b> ВМ`;
    case 'virt': return `<b>${c.hosts}</b> ${rp4W(c.hosts, 'хост', 'хоста', 'хостов')}`;
    case 'storage': return c.total_tb ? `<b>${rp4Num(c.used_tb)}</b> из ${rp4Num(c.total_tb)} ТБ` : `<b>${c.storages}</b> ${rp4W(c.storages, 'хранилище', 'хранилища', 'хранилищ')}`;
    case 'hw': return `<b>${c.nas}</b> NAS · <b>${c.ups}</b> ИБП`;
    case 'acronis': return `<b>${c.plans}</b> ${rp4W(c.plans, 'план', 'плана', 'планов')}`;
    case 'robocopy': return c.error ? `<span class="rp4-amb">${rp4Esc(c.error)}</span>` : `<b>${c.plans}</b> ${rp4W(c.plans, 'план', 'плана', 'планов')}`;
  }
  return '';
}
function rp4Render() {
  const L = document.getElementById('rp4List'); if (!L) return;
  let any = false;
  L.innerHTML = RP4.map((g, gi) => {
    const vis = g.items.filter(rp4Match); if (!vis.length) return '';
    any = true;
    const n = g.items.filter(r => rp4Sel.has(r.k)).length, st = n === g.items.length ? ' on' : n ? ' half' : '';
    return `<div class="rp4-gh" onclick="rp4Group(${gi})" role="checkbox" aria-checked="${n === g.items.length}" tabindex="0" onkeydown="if(event.key===' '||event.key==='Enter'){event.preventDefault();rp4Group(${gi})}">`
      + `<span class="rp4-ck${st}"><i class="ti ${st === ' half' ? 'ti-minus' : 'ti-check'}" aria-hidden="true"></i></span>`
      + `<span class="rp4-gt">${g.g}</span><span class="rp4-gd">· ${g.gd}</span></div>`
      + vis.map(r => {
        const on = rp4Sel.has(r.k);
        return `<div class="rp4-row${on ? ' on' : ''}" onclick="rp4Toggle('${r.k}')" role="checkbox" aria-checked="${on}" tabindex="0" onkeydown="if(event.key===' '||event.key==='Enter'){event.preventDefault();rp4Toggle('${r.k}')}">`
          + `<span class="rp4-ck"><i class="ti ti-check" aria-hidden="true"></i></span>`
          + `<span class="rp4-ic"><i class="ti ${r.ic}" aria-hidden="true"></i></span>`
          + `<span class="rp4-tx"><span class="rp4-t">${r.t}</span><span class="rp4-d">${r.d}</span></span>`
          + `<span class="rp4-n">${rp4Count(r.k)}</span>`
          + `<button type="button" class="rp4-one" title="Скачать только этот отчёт" aria-label="Скачать только «${r.t}»" onclick="event.stopPropagation();rp4Download(['${r.k}'], this)"><i class="ti ti-download" aria-hidden="true"></i></button></div>`;
      }).join('');
  }).join('');
  if (!any) L.innerHTML = '<div class="rp4-empty">Ничего не нашлось — <a href="javascript:void(0)" onclick="rp4Filter(\'\')">сбросить фильтр</a></div>';
  const all = document.getElementById('rp4All'), none = document.getElementById('rp4None');
  if (all) all.innerHTML = '<i class="ti ti-checks" aria-hidden="true"></i> ' + (rp4Q ? 'Выбрать найденные' : 'Выбрать все');
  if (none) none.innerHTML = '<i class="ti ti-square-off" aria-hidden="true"></i> ' + (rp4Q ? 'Снять найденные' : 'Снять');
  const seg = document.getElementById('rp4Seg');
  if (seg) seg.innerHTML = [1, 7, 30, 90].map(d => `<span class="${d === rp4Days ? 'on' : ''}" onclick="rp4SetDays(${d})">${d + ' ' + rp4W(d, 'день', 'дня', 'дней')}</span>`).join('');
  const n = rp4Sel.size;
  const cnt = document.getElementById('rp4Cnt');
  if (cnt) cnt.textContent = n ? (n === 1 ? '1 отчёт в файле' : `${n} ${rp4W(n, 'отчёт', 'отчёта', 'отчётов')} в одном файле`) : 'Ничего не выбрано';
  const sub = document.getElementById('rp4CntSub');
  if (sub) sub.textContent = n ? 'первый лист — сводка с цифрами и оглавлением' : 'отметьте отчёты слева';
  const btn = document.getElementById('rp4Btn');
  if (btn && !rp4Busy) btn.disabled = !n;
  const last = document.getElementById('rp4Last');
  if (last) last.textContent = rp4Last ? 'последний файл: ' + rp4Last : '';
}
function rp4Toggle(k) { if (rp4Sel.has(k)) rp4Sel.delete(k); else rp4Sel.add(k); rp4Save(); rp4Render(); }
function rp4Group(i) { const it = RP4[i].items, all = it.every(r => rp4Sel.has(r.k)); it.forEach(r => all ? rp4Sel.delete(r.k) : rp4Sel.add(r.k)); rp4Save(); rp4Render(); }
function rp4AllOn() { RP4_ALL.filter(rp4Match).forEach(r => rp4Sel.add(r.k)); rp4Save(); rp4Render(); }
function rp4Clear() { RP4_ALL.filter(rp4Match).forEach(r => rp4Sel.delete(r.k)); rp4Save(); rp4Render(); }
function rp4Filter(v) { rp4Q = String(v || '').trim().toLowerCase(); const i = document.getElementById('rp4Q'); if (i && i.value.trim().toLowerCase() !== rp4Q) i.value = v; rp4Render(); }
function rp4SetDays(d) { rp4Days = d; rp4Save(); rp4Info = null; rp4Render(); rp4Preview(true); }
async function rp4Preview(force) {
  if (!force && rp4Info && Date.now() - rp4InfoAt < 60000) return;
  try {
    const j = await (await fetch('report_v2.php?preview=1&days=' + rp4Days, { cache: 'no-store' })).json();
    if (j && j.success) { rp4Info = j; rp4InfoAt = Date.now(); }
  } catch (e) { console.error('rp4Preview', e); }
  rp4Render();
}
async function rp4Download(only, oneBtn) {
  const keys = only || RP4_ORDER.filter(k => rp4Sel.has(k));
  if (rp4Busy || !keys.length) return;
  const btn = document.getElementById('rp4Btn'), hint = document.getElementById('rp4Hint');
  rp4Busy = true; btn.disabled = true;
  const old = btn.innerHTML, oldOne = oneBtn ? oneBtn.innerHTML : '';
  if (oneBtn) oneBtn.innerHTML = '<i class="ti ti-loader-2 rp4-spin" aria-hidden="true"></i>';
  else btn.innerHTML = '<i class="ti ti-loader-2 rp4-spin" aria-hidden="true"></i> Собираем файл…';
  if (hint) { hint.className = 'rp4-hint'; hint.textContent = keys.includes('runs') && rp4Days >= 90 ? 'история за 90 дней собирается до минуты' : (oneBtn ? 'собираем «' + RP4_ALL.find(r => r.k === keys[0]).t + '»…' : ''); }
  try {
    const res = await fetch('report_v2.php?days=' + rp4Days + '&sheets=' + keys.join(','), { cache: 'no-store' });
    const ct = res.headers.get('Content-Type') || '';
    if (!res.ok || ct.indexOf('json') >= 0) {
      let m = 'ошибка ' + res.status; try { const j = await res.json(); if (j && j.error) m = j.error; } catch (e) {}
      throw new Error(m);
    }
    const blob = await res.blob();
    const cd = res.headers.get('Content-Disposition') || '', mm = cd.match(/filename="?([^";]+)/), mu = cd.match(/filename\*=UTF-8''([^;]+)/i);   // REPORTS-V10
    let fn = mm ? mm[1] : 'backup-report.xlsx';
    try { if (mu) fn = decodeURIComponent(mu[1]); } catch (e) {}
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = fn;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    const now = new Date();
    rp4Last = 'сегодня ' + String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
    try { localStorage.setItem('rp4Last', now.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })); } catch (e) {}
    if (hint) { hint.className = 'rp4-hint rp4-grn'; hint.textContent = 'Файл скачан'; }
  } catch (e) {
    if (hint) { hint.className = 'rp4-hint rp4-red'; hint.textContent = 'Не удалось собрать файл: ' + e.message; }
  } finally {
    rp4Busy = false; btn.innerHTML = old; if (oneBtn) oneBtn.innerHTML = oldOne; rp4Render();
  }
}
// страница «Отчёты» вызывает renderReports() — подменяем прежние (поздняя декларация побеждает)
function renderReports() {
  if (!document.getElementById('rp4List')) return;
  rp4Load(); rp4Render(); rp4Preview(false);
}

// VMGEN-V1: поколение ВМ Hyper-V (collect_infra v3 -> generation). Gen 1 — янтарная метка с подсказкой об ограничениях.
function vmGenTag(g, quiet) {   // VMGEN-V2: quiet — без янтаря (список «Инфраструктуры»)
  g = Number(g);
  const st = 'display:inline-block;font-size:10.5px;font-style:normal;padding:0 6px;border-radius:4px;margin-left:8px;line-height:17px;vertical-align:1px;border:1px solid currentColor;';
  if (g === 1) return '<span class="vm-gen vm-gen1" style="' + st + (quiet ? 'color:var(--text-muted);opacity:.85;' : 'color:var(--amber);') + '" title="Поколение 1: BIOS, IDE, диск MBR (до 2 ТБ), нет Secure Boot. Перевести в поколение 2 можно только пересозданием ВМ.">Gen 1</span>';
  if (g === 2) return '<span class="vm-gen vm-gen2" style="' + st + 'color:var(--text-muted);opacity:.85;" title="Поколение 2: UEFI, SCSI, GPT, Secure Boot">Gen 2</span>';
  return '';
}
function vmGenOf(name) {
  const n = scNorm(name); let g = 0;
  scArr(scInfra && scInfra.hosty).forEach(h => scArr(h.vms).forEach(v => { if (scNorm(v.name) === n || (v.fqdn && scNorm(v.fqdn) === n)) g = Number(v.generation) || g; }));
  return g;
}
// ===== Карточка сервера (SRVCARD-V1) =====
// Клик по имени сервера на «Серверах» (ячейка «Сервер», строка по-прежнему открывает историю) и по имени
// хоста или ВМ на «Инфраструктуре» открывает карточку: железо, ОС, сеть (адаптер → адрес → шлюз/DNS),
// ВМ на хосте, диски. Данные — api.php?path=servers/cards (сборщик на PC0306, раз в час, 16 серверов Acronis);
// ВМ без своего доступа (Linux и т.п.) собираются из данных их хоста Hyper-V. Размещение ВМ — infra_api.php.
let scData = null, scAt = 0, scInfra = null, scIdx = null, scTab = 0, scCur = '';
function scEsc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }
function scW(n, a, b, c) { n = Math.abs(Number(n) || 0); const x = n % 10, y = n % 100; return x === 1 && y !== 11 ? a : x >= 2 && x <= 4 && (y < 12 || y > 14) ? b : c; }
function scNum(v, d) { if (v == null || v === '') return '—'; const n = Number(v); return (d ? n.toFixed(d) : String(Math.round(n))).replace('.', ','); }
function scNorm(s) { return String(s || '').replace(/\..*$/, '').replace(/-new$/i, '').toUpperCase().trim(); }
function scArr(x) { return Array.isArray(x) ? x : (x ? [x] : []); }
function scGb(gb) { gb = Number(gb) || 0; return gb >= 1024 ? scNum(gb / 1024, 1) + ' ТБ' : scNum(gb) + ' ГБ'; }
function scSpeed(s) { s = String(s || ''); if (!s || /^0 /.test(s)) return ''; return s.replace(/Gbps/, 'Гбит').replace(/Mbps/, 'Мбит'); }
function scUp(iso) {
  if (!iso) return '';
  const h = (Date.now() - new Date(iso).getTime()) / 3600000; if (!(h > 0)) return '';
  const d = Math.floor(h / 24); return 'работает ' + (d ? d + ' д ' : '') + Math.floor(h % 24) + ' ч';
}
function scWhen(iso) {
  if (!iso) return ''; const t = new Date(iso); if (isNaN(t)) return '';
  const p = n => String(n).padStart(2, '0'); const today = new Date().toDateString() === t.toDateString();
  return (today ? 'сегодня ' : p(t.getDate()) + '.' + p(t.getMonth() + 1) + ' ') + p(t.getHours()) + ':' + p(t.getMinutes());
}
async function scLoad(force) {
  if (!force && scData && Date.now() - scAt < 300000) return;
  const [a, b] = await Promise.all([
    fetch('api.php?path=servers/cards', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
    fetch('infra_api.php', { cache: 'no-store' }).then(r => r.json()).catch(() => null)]);
  if (a && a.hosts) { scData = a; scAt = Date.now(); }
  if (b && b.hosty) scInfra = b;
  scIndex();
}
// имена: сервер (как в Acronis) → карточка; ВМ (имя в Hyper-V и имя внутри) → хост + ВМ
function scIndex() {
  const idx = { card: {}, vm: {} };
  const H = (scData && scData.hosts) || {};
  Object.keys(H).forEach(k => { idx.card[scNorm(k)] = H[k]; });
  const fq = {};
  scArr(scInfra && scInfra.hosty).forEach(h => scArr(h.vms).forEach(v => { if (v.fqdn) fq[scNorm(v.name)] = scNorm(v.fqdn); }));
  Object.keys(H).forEach(k => scArr(H[k].vms).forEach(v => {
    const e = { host: k, vm: v, inner: fq[scNorm(v.name)] || '' };
    idx.vm[scNorm(v.name)] = e;
    if (e.inner) idx.vm[e.inner] = idx.vm[e.inner] || e;
  }));
  scIdx = idx;
}
function scKnown(name) { const n = scNorm(name); return !!(scIdx && n && (scIdx.card[n] || scIdx.vm[n])); }

async function openServerCard(name) {
  scCur = name; scTab = 0;
  let bg = document.getElementById('scBg');
  if (!bg) {
    bg = document.createElement('div'); bg.id = 'scBg'; bg.className = 'sc-bg';
    bg.innerHTML = '<div class="sc-modal" role="dialog" aria-modal="true"><div id="scBox"></div></div>';
    document.body.appendChild(bg);
    bg.addEventListener('click', e => { if (e.target === bg) scClose(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && bg.classList.contains('open')) scClose(); });
  }
  bg.classList.add('open'); document.body.classList.add('sc-lock');
  document.getElementById('scBox').innerHTML = '<div class="sc-load">Загружаем карточку ' + scEsc(name) + '…</div>';
  try { await scLoad(false); } catch (e) {}
  scRender();
}
function scClose() { const bg = document.getElementById('scBg'); if (bg) bg.classList.remove('open'); document.body.classList.remove('sc-lock'); }
function scSetTab(i) { scTab = i; scRender(); }

function scRender() {
  const box = document.getElementById('scBox'); if (!box) return;
  const n = scNorm(scCur);
  const vme = scIdx && scIdx.vm[n];                 // эта машина — ВМ на каком-то хосте
  const card = scIdx && (scIdx.card[n] || (vme && vme.inner && scIdx.card[vme.inner]));   // у ВМ есть свой доступ — её карточка
  if (!card && !vme) {
    box.innerHTML = scHead(scCur, 'нет данных', '', null) + '<div class="sc-sec"><div class="sc-empty">Для ' + scEsc(scCur)
      + ' нет данных карточки: сборщик обходит 16 серверов Acronis и ВМ на их хостах Hyper-V.'
      + (scData && scData.sobrano ? ' Последний обход — ' + scEsc(scWhen(scData.sobrano)) + '.' : '') + '</div></div>';
    return;
  }
  const d = card || {};
  const isVm = /virtual machine/i.test(d.model || '') || (!card && vme);
  const vmsHere = scArr(d.vms);
  // подпись роли
  let role;
  if (isVm) role = 'ВМ' + (vme ? ' · на ' + vme.host + (scHostCluster(vme.host) ? ' (' + scHostCluster(vme.host) + ')' : '') : '');
  if (isVm) { const vg = vmGenOf(vme ? vme.vm.name : scCur); if (vg) role += ' · поколение ' + vg; }   // VMGEN-V1
  else if (d.cluster) role = 'ФМ · узел кластера ' + d.cluster + (vmsHere.length ? '' : ', резервный');
  else if (d.vms) role = vmsHere.length ? 'ФМ · хост Hyper-V' : 'ФМ';
  else role = 'ФМ';
  if (!isVm && scArr(d.route).some(r => r.gw && /^10\./.test(r.gw)) && scArr(d.ip).some(a => /\.14$/.test(a.ip) && /^192\.168\.190\./.test(a.ip))) role += ' · шлюз сети';
  const sub = [];
  if (card) {
    if (!isVm) sub.push(scEsc([d.maker, d.model].filter(Boolean).join(' ').replace(/^(HPE?|Dell Inc\.)\s+/i, (m) => m.replace('Dell Inc.', 'Dell'))));
    if (!isVm && d.serial) sub.push('S/N ' + scEsc(d.serial));
    if (d.os) sub.push(scEsc(String(d.os).replace(/^(Майкрософт|Microsoft)\s+/, '')));
    const up = scUp(d.boot); if (up) sub.push(up);
  } else if (vme) {
    sub.push('Hyper-V ' + scEsc(vme.host)); sub.push('поколение ' + scEsc(vme.vm.gen));
    if (vme.vm.uptime_h) sub.push('работает ' + Math.floor(vme.vm.uptime_h / 24) + ' д');
  }
  const tabs = [['Обзор', scOverview], ['Сеть', scNet]];
  if (vmsHere.length) tabs.push(['ВМ · ' + vmsHere.length, scVms]);
  tabs.push(['Диски', scDisks]);
  if (scTab >= tabs.length) scTab = 0;
  const netN = card ? scNetRows(d).filter(r => !r.off).length : scArr(vme.vm.nics).length;
  box.innerHTML = scHead(card ? (d.host || scCur) : vme.vm.name + (vme.inner && vme.inner !== scNorm(vme.vm.name) ? ' · ' + vme.inner : ''), role, sub.join(' · '), scCopy(card ? d.host : (vme.inner || vme.vm.name)))
    + '<div class="sc-tabs">' + tabs.map((t, i) => `<button type="button" class="${i === scTab ? 'on' : ''}" onclick="scSetTab(${i})">${t[0] === 'Сеть' ? 'Сеть · ' + netN : t[0]}</button>`).join('') + '</div>'
    + '<div class="sc-sec">' + tabs[scTab][1](d, card, vme) + '</div>'
    + scFoot(d, card, vme);
}
function scHostCluster(h) { const c = scIdx && scIdx.card[scNorm(h)]; return c && c.cluster ? c.cluster : ''; }
function scHead(name, role, sub, copy) {
  return '<div class="sc-head"><span class="sc-ic"><i class="ti ' + (/^ВМ/.test(role) ? 'ti-box' : 'ti-server-2') + '" aria-hidden="true"></i></span>'
    + '<div class="sc-ht"><div class="sc-name">' + scEsc(name) + (role ? ' <span class="sc-tag">' + scEsc(role) + '</span>' : '') + '</div>'
    + (sub ? '<div class="sc-sub">' + sub + '</div>' : '') + '</div>'
    + (copy || '') + '<button type="button" class="sc-x" onclick="scClose()" aria-label="Закрыть"><i class="ti ti-x" aria-hidden="true"></i></button></div>';
}
// копия Acronis — из данных монитора (allHosts)
function scCopy(name) {
  const h = (typeof allHosts !== 'undefined' ? allHosts : []).find(x => scNorm(x.host) === scNorm(name));
  if (!h) return '';
  const st = String(h.status || '').toUpperCase();
  const cls = st === 'SUCCESS' ? 'ok' : st === 'FAILED' ? 'bad' : 'wa';
  const t = h.last_backup_time ? new Date(h.last_backup_time * 1000) : null;
  const when = t ? scWhen(t.toISOString()) : '—';
  return '<div class="sc-copy"><div class="sc-cap">Копия Acronis</div><div class="sc-' + cls + '">● ' + scEsc(when) + '</div></div>';
}
function scFoot(d, card, vme) {
  let t = '';
  if (card) {
    t = card.ok === false ? '<span class="sc-wa">сервер не ответил при последнем обходе (' + scEsc(card.err || '') + '), показаны данные от ' + scEsc(scWhen(card.collected)) + '</span>'
      : 'данные с сервера: ' + scEsc(scWhen(card.collected));
  } else if (vme) {
    const h = scIdx.card[scNorm(vme.host)];
    t = 'своего доступа к ВМ нет — данные с хоста ' + scEsc(vme.host) + (h ? ': ' + scEsc(scWhen(h.collected)) : '');
  }
  return '<div class="sc-foot">' + t + '</div>';
}

// ---------- Обзор ----------
function scOverview(d, card, vme) {
  if (!card) return scVmOverview(vme);
  const cpus = scArr(d.cpu);
  const cores = cpus.reduce((s, c) => s + (Number(c.cores) || 0), 0), thr = cpus.reduce((s, c) => s + (Number(c.threads) || 0), 0);
  const cname = cpus.length ? String(cpus[0].name || '').replace(/\(R\)|\(TM\)|CPU|Intel|@.*$/gi, '').replace(/\s+/g, ' ').trim() : '';
  const vms = scArr(d.vms), run = vms.filter(v => /run/i.test(v.state));
  const vcpu = run.reduce((s, v) => s + (Number(v.vcpu) || 0), 0), vmem = run.reduce((s, v) => s + (Number(v.mem_now_gb || v.mem_gb) || 0), 0);
  const tiles = [];
  tiles.push(['ПРОЦЕССОР', (cpus.length > 1 ? cpus.length + ' × ' : '') + scEsc(cname || '—'),
    cores + ' ' + scW(cores, 'ядро', 'ядра', 'ядер') + ' · ' + thr + ' ' + scW(thr, 'поток', 'потока', 'потоков')
    + (vms.length ? ' · выдано ВМ ' + vcpu + ' vCPU (' + scNum(thr ? vcpu / thr : 0, 2) + ' на поток)' : ''), thr && vcpu / thr > 2 ? 'wa' : '']);
  const memPct = d.ram_gb && vms.length ? Math.round(vmem * 100 / d.ram_gb) : null;
  tiles.push(['ПАМЯТЬ', scNum(d.ram_gb) + ' ГБ' + (memPct != null ? ' · ВМ получили ' + memPct + '%' : ''),
    (memPct != null ? '<div class="sc-bar"><i style="width:' + Math.min(100, memPct) + '%"></i></div>' + scNum(vmem) + ' ГБ работающим ВМ' : ''), memPct >= 90 ? 'wa' : '']);
  const csv = scArr(d.csv), vols = scArr(d.vol);
  const iscsi = scArr(d.disk).filter(x => /iscsi/i.test(x.bus) && x.gb > 50);
  let stor;
  if (csv.length) {
    const tot = csv.reduce((s, c) => s + (c.gb || 0), 0), fr = csv.reduce((s, c) => s + (c.free_gb || 0), 0);
    stor = ['ХРАНИЛИЩЕ КЛАСТЕРА', scGb(tot) + ' · свободно ' + scGb(fr), csv.length + ' ' + scW(csv.length, 'общий том', 'общих тома', 'общих томов') + (iscsi.length ? ' · ' + scEsc(iscsi[0].name).replace(/\s*iSCSI$/i, '') + ' по iSCSI' : '')];
  } else {
    const tot = vols.reduce((s, v) => s + (v.gb || 0), 0), fr = vols.reduce((s, v) => s + (v.free_gb || 0), 0);
    stor = ['ДИСКИ', scGb(tot) + ' · свободно ' + scGb(fr), vols.map(v => v.letter + ':').join(' ') + (iscsi.length ? ' · ' + scEsc(iscsi[0].name) + ' по iSCSI' : '')];
  }
  tiles.push(stor);
  const main = scNetRows(d).filter(r => r.ips.length && !r.off).slice(0, 4);
  return '<div class="sc-tiles">' + tiles.map(t => `<div class="sc-tile"><div class="sc-cap">${t[0]}</div><div class="sc-big${t[3] ? ' sc-' + t[3] : ''}">${t[1]}</div><div class="sc-dim">${t[2]}</div></div>`).join('') + '</div>'
    + (main.length ? '<div class="sc-cap sc-mt">ГЛАВНОЕ ПО СЕТИ</div><table class="sc-tbl">' + main.map(r => '<tr><td>' + scEsc(r.purpose || r.name) + '</td><td><b>'
      + scEsc(r.ips[0].ip) + '</b>/' + scEsc(r.ips[0].prefix) + (r.ips.length > 1 ? ' <span class="sc-dim">+' + (r.ips.length - 1) + '</span>' : '')
      + (r.gw ? ' · шлюз ' + scEsc(r.gw) : '') + (r.speed ? ' · ' + scEsc(r.speed) : '') + '</td></tr>').join('') + '</table>' : '');
}
function scVmOverview(vme) {
  const v = vme.vm, nics = scArr(v.nics), disks = scArr(v.disks);
  const ips = nics.map(n => n.ip).filter(Boolean);
  const tiles = [['ПРОЦЕССОР', scEsc(v.vcpu) + ' vCPU', 'на хосте ' + scEsc(vme.host)],
    ['ПАМЯТЬ', scNum(v.mem_gb, v.mem_gb % 1 ? 1 : 0) + ' ГБ' + (v.dyn ? ' · динамическая' : ''), v.mem_now_gb ? 'сейчас выделено ' + scNum(v.mem_now_gb, 1) + ' ГБ' : ''],
    ['ДИСКИ', scGb(disks.reduce((s, x) => s + (x.gb || 0), 0)), disks.length + ' ' + scW(disks.length, 'виртуальный диск', 'виртуальных диска', 'виртуальных дисков')]];
  return '<div class="sc-tiles">' + tiles.map(t => `<div class="sc-tile"><div class="sc-cap">${t[0]}</div><div class="sc-big">${t[1]}</div><div class="sc-dim">${t[2]}</div></div>`).join('') + '</div>'
    + '<div class="sc-cap sc-mt">СЕТЬ</div><table class="sc-tbl">' + (nics.map(n => '<tr><td>' + scEsc(n.switch || '—') + '</td><td>'
      + (n.ip ? '<b>' + scEsc(n.ip) + '</b>' + (n.ip_src === 'arp' ? ' <span class="sc-dim">· найден по MAC</span>' : '') : (/run/i.test(v.state) ? (nics.some(x => x.ip && x.ip_src !== 'arp') ? '<span class="sc-dim">без адреса</span>' /* SRVCARD-V4 */ : '<span class="sc-wa">адрес не виден — в ВМ не работает служба KVP</span>') : '<span class="sc-dim">ВМ выключена</span>'))
      + (n.vlan ? ' · VLAN ' + scEsc(n.vlan) : '') + '</td></tr>').join('') || '<tr><td class="sc-dim">сетевых карт нет</td></tr>') + '</table>'
    + (/run/i.test(v.state) && !nics.some(n => n.ip && n.ip_src !== 'arp') ? '<div class="sc-note">' /* SRVCARD-V3 */ + (ips.length ? 'Адрес найден по MAC в ARP-таблице PC0306 (сеть 10.40.190.x). Сам Hyper-V' : 'Hyper-V') + ' видит адреса и ОС гостя только через службу KVP внутри ВМ. В Linux — пакет <code>hyperv-daemons</code>, служба <code>hv-kvp-daemon</code>; у macOS такой службы нет.</div>' : '');
}

// ---------- Сеть ----------
// физический адаптер + его vEthernet (адреса живут там, если адаптер отдан коммутатору Hyper-V)
function scNetRows(d) {
  const nics = scArr(d.nic), ips = scArr(d.ip).filter(a => !/^169\.254\./.test(a.ip)), rt = scArr(d.route), sw = scArr(d.vswitch);
  const used = {};
  const rows = nics.filter(n => !n.virt).map(n => {
    const s = sw.find(x => x.nic === n.desc);
    const vname = s ? 'vEthernet (' + s.name + ')' : '';
    const own = ips.filter(a => a.nic === n.name), vi = vname ? ips.filter(a => a.nic === vname) : [];
    if (vname) used[vname] = 1;
    const all = own.concat(vi).sort((a, b) => (a.skip ? 1 : 0) - (b.skip ? 1 : 0));
    const r = rt.find(x => x.nic === n.name && x.gw) || (vname ? rt.find(x => x.nic === vname) : null) || rt.find(x => x.nic === n.name) || {};
    const off = !/^up$/i.test(n.status);
    return { name: n.name, desc: n.desc, mac: n.mac, sw: s ? s.name : '', speed: scSpeed(n.speed), status: n.status, off, ips: all, gw: r.gw || '', dns: r.dns || '', purpose: scPurpose(n.name, all, r.gw, s) };
  });
  // vEthernet без найденного физического (коммутатор по имени адаптера и т.п.)
  nics.filter(n => n.virt && !used[n.name] && /^vEthernet/i.test(n.name)).forEach(n => {
    const all = ips.filter(a => a.nic === n.name); if (!all.length) return;
    const r = rt.find(x => x.nic === n.name) || {};
    const swn = n.name.replace(/^vEthernet \((.*)\)$/, '$1');
    // свой физический: по MAC (vEthernet наследует MAC адаптера), иначе по самому длинному совпадению описания
    const phys = rows.find(x => x.mac && x.mac === n.mac && !x.ips.length)
      || rows.filter(x => x.desc && (swn === x.desc || swn.indexOf(x.desc + ' ') === 0)).sort((a, b) => b.desc.length - a.desc.length)[0];
    if (phys) { phys.ips = phys.ips.concat(all); phys.gw = phys.gw || r.gw || ''; phys.dns = phys.dns || r.dns || ''; phys.sw = phys.sw || swn; return; }
    rows.push({ name: n.name, desc: n.desc, sw: '', speed: scSpeed(n.speed), status: n.status, off: false, ips: all, gw: r.gw || '', dns: r.dns || '', purpose: scPurpose(n.name, all, r.gw) });
  });
  rows.forEach(r => {   // основной адрес первым, служебные («не для исходящих») ниже; назначение — по итоговым адресам
    r.ips.sort((a, b) => (a.skip ? 1 : 0) - (b.skip ? 1 : 0));
    r.purpose = scPurpose(r.name, r.ips, r.gw, r.sw ? { name: r.sw } : null);
  });
  return rows.sort((a, b) => (a.off ? 1 : 0) - (b.off ? 1 : 0) || (b.gw ? 1 : 0) - (a.gw ? 1 : 0));
}
function scPurpose(name, ips, gw, sw) {
  const n = String(name || '').toLowerCase();
  if (/iscsi/.test(n)) return 'хранилище';
  if (/heart|cluster|кластер/.test(n)) return 'кластер';
  if (/transit/.test(n)) return 'транзит';
  if (gw && ips.some(a => /^192\.168\.190\./.test(a.ip))) return 'управление';
  if (sw && !ips.length) return 'ВМ';
  if (gw) return 'основная';
  return sw ? 'ВМ' : '';
}
function scNet(d, card, vme) {
  if (!card) return scVmOverview(vme).split('<div class="sc-cap sc-mt">СЕТЬ</div>')[1] || '';
  const rows = scNetRows(d), on = rows.filter(r => !r.off), off = rows.filter(r => r.off && !/not present/i.test(r.status));
  const absent = rows.filter(r => /not present/i.test(r.status)).length;
  const tr = r => '<tr' + (r.off ? ' class="sc-off"' : '') + '><td>' + scEsc(r.name) + '<div class="sc-dim">' + scEsc(r.desc || '') + (r.sw ? ' → коммутатор ' + scEsc(r.sw) : '') + '</div></td>'
    + '<td><span class="sc-dot ' + (r.off ? 'off' : 'on') + '"></span>' + (r.off ? 'нет связи' : scEsc(r.speed || 'есть')) + '</td>'
    + '<td>' + (r.ips.length ? r.ips.map((a, i) => (i ? '<div class="sc-dim">' : '<div>') + scEsc(a.ip) + '/' + scEsc(a.prefix) + (a.skip ? ' · не для исходящих' : '') + '</div>').join('') : '—')
    + (r.gw || r.dns ? '<div class="sc-dim">' + (r.gw ? 'шлюз ' + scEsc(r.gw) : '') + (r.gw && r.dns ? ' · ' : '') + (r.dns ? 'DNS ' + scEsc(r.dns) : '') + '</div>' : '') + '</td>'
    + '<td>' + (r.purpose ? '<span class="sc-tag">' + scEsc(r.purpose) + '</span>' : '') + '</td></tr>';
  return '<table class="sc-tbl"><tr class="sc-th"><td>Адаптер</td><td>Связь</td><td>Адрес</td><td>Назначение</td></tr>' + on.concat(off).map(tr).join('') + '</table>'
    + (absent ? '<div class="sc-dim sc-mt">ещё ' + absent + ' ' + scW(absent, 'порт', 'порта', 'портов') + ' без кабеля</div>' : '')
    + (scArr(d.team).length ? '<div class="sc-dim sc-mt">Объединение: ' + scArr(d.team).map(t => scEsc(t.name + ' (' + t.members + ', ' + t.mode + ')')).join('; ') + '</div>' : '');
}

// ---------- ВМ на хосте ----------
function scVms(d) {
  const fq = {};
  scArr(scInfra && scInfra.hosty).forEach(h => scArr(h.vms).forEach(v => { if (v.fqdn) fq[scNorm(v.name)] = scNorm(v.fqdn); }));
  const vms = scArr(d.vms).slice().sort((a, b) => String(a.name).localeCompare(String(b.name)));
  return '<table class="sc-tbl sc-click"><tr class="sc-th"><td>ВМ</td><td style="width:96px">Поколение</td><td>vCPU · память</td><td>Сеть</td><td>Адрес</td></tr>' + vms.map(v => {
    const inner = fq[scNorm(v.name)], run = /run/i.test(v.state), nics = scArr(v.nics), ip = nics.map(n => n.ip).filter(Boolean).join(', ');
    return '<tr onclick="openServerCard(\'' + scEsc(v.name).replace(/'/g, '') + '\')"><td>' + scEsc(v.name) + (inner && inner !== scNorm(v.name) ? ' <span class="sc-dim">· ' + scEsc(inner) + '</span>' : '')
      + (run ? '' : ' <span class="sc-dim">· выключена</span>') + '</td><td>' + vmGenTag(vmGenOf(v.name)).replace('margin-left:8px;', '') + '</td><td' + (thrWarn(d, v)   /* VMGEN-V3: поколение — отдельная колонка */ ? ' class="sc-wa"' : '') + '>' + scEsc(v.vcpu) + ' · ' + scNum(v.mem_gb, v.mem_gb % 1 ? 1 : 0) + ' ГБ</td>'
      + '<td>' + scEsc([...new Set(nics.map(n => n.switch).filter(Boolean))].join(', ') || '—') + '</td>'
      + '<td>' + (ip ? scEsc(ip) + (nics.some(n => n.ip_src === 'arp') ? ' <span class="sc-dim">· по MAC</span>' : '') : run ? '<span class="sc-wa">не видно — нет KVP в ВМ</span>' : '<span class="sc-dim">—</span>') + '</td></tr>';
  }).join('') + '</table><div class="sc-dim sc-mt">Нажмите на ВМ — откроется её карточка.</div>';
}
function thrWarn(d, v) { const thr = scArr(d.cpu).reduce((s, c) => s + (Number(c.threads) || 0), 0); return thr && Number(v.vcpu) * 2 > thr; }

// ---------- Диски ----------
function scDisks(d, card, vme) {
  if (!card) {
    return '<table class="sc-tbl"><tr class="sc-th"><td>Виртуальный диск</td><td>Тип</td><td>Размер</td><td>Занято на хосте</td></tr>' + scArr(vme.vm.disks).map(x =>
      '<tr><td>' + scEsc(String(x.path || '').split('\\').pop()) + '<div class="sc-dim">' + scEsc(x.path || '') + '</div></td><td>' + scEsc(x.type || '') + '</td><td>' + scGb(x.gb) + '</td><td>' + scGb(x.used_gb) + '</td></tr>').join('') + '</table>';
  }
  const HL = h => /healthy/i.test(h) ? '<span class="sc-ok">исправен</span>' : '<span class="sc-wa">' + scEsc(h || '—') + '</span>';
  const MT = m => ({ SSD: 'SSD', HDD: 'HDD', Unspecified: '' }[m] != null ? { SSD: 'SSD', HDD: 'HDD', Unspecified: '' }[m] : m);
  let h = '<table class="sc-tbl"><tr class="sc-th"><td>Диск</td><td>Тип</td><td>Объём</td><td>Состояние</td></tr>' + scArr(d.disk).map(x =>
    '<tr><td>' + scEsc(x.name) + '</td><td>' + scEsc([MT(x.media), x.bus].filter(Boolean).join(' · ')) + '</td><td>' + scGb(x.gb) + '</td><td>' + HL(x.health) + '</td></tr>').join('') + '</table>';
  const vol = scArr(d.vol);
  if (vol.length) h += '<div class="sc-cap sc-mt">ТОМА</div><table class="sc-tbl">' + vol.map(v => {
    const p = v.gb ? Math.round((v.gb - v.free_gb) * 100 / v.gb) : 0;
    return '<tr><td>' + scEsc(v.letter) + ':' + (v.label ? ' <span class="sc-dim">' + scEsc(v.label) + '</span>' : '') + '</td><td style="width:45%">' + scGb(v.gb) + ', свободно ' + scGb(v.free_gb)
      + '<div class="sc-bar"><i style="width:' + p + '%' + (p >= 90 ? ';background:#ef4444' : p >= 80 ? ';background:#f59e0b' : '') + '"></i></div></td><td>' + HL(v.health) + '</td></tr>';
  }).join('') + '</table>';
  const csv = scArr(d.csv);
  if (csv.length) h += '<div class="sc-cap sc-mt">ОБЩИЕ ТОМА КЛАСТЕРА ' + scEsc(d.cluster || '') + '</div><table class="sc-tbl">' + csv.map(c => {
    const p = c.gb ? Math.round((c.gb - c.free_gb) * 100 / c.gb) : 0;
    return '<tr><td>' + scEsc(c.name) + '<div class="sc-dim">' + scEsc(c.path || '') + ' · владелец ' + scEsc(c.owner || '') + '</div></td><td style="width:45%">' + scGb(c.gb) + ', свободно ' + scGb(c.free_gb)
      + '<div class="sc-bar"><i style="width:' + p + '%"></i></div></td></tr>';
  }).join('') + '</table>';
  return h;
}

// ---------- где открывать ----------
// «Серверы»: ячейка с именем (строка по-прежнему открывает историю); «Инфраструктура»: имя хоста или ВМ.
document.addEventListener('click', e => {
  const td = e.target.closest && e.target.closest('.srv-tbl td.srv-host');
  if (td) { e.stopPropagation(); e.preventDefault(); openServerCard(td.childNodes[0] ? td.childNodes[0].textContent.trim() : td.textContent.trim()); return; }
  const ln = e.target.closest && e.target.closest('#ifBody .sc-link');
  if (ln) { e.stopPropagation(); e.preventDefault(); openServerCard(ln.getAttribute('data-sc')); }
}, true);
function scMarkInfra() {
  // SRVCARD-V2: имена на «Инфраструктуре» — это текстовые узлы рядом с иконками и подписями, а не отдельные
  // элементы, поэтому ищем по тексту и оборачиваем найденное имя в span.sc-link (повторно не трогаем).
  const box = document.getElementById('ifBody'); if (!box || !scIdx) return;
  const w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), hits = [];
  let n;
  while ((n = w.nextNode())) {
    const t = n.nodeValue.trim();
    if (t.length < 3 || t.length > 40 || /\s/.test(t)) continue;
    const p = n.parentElement;
    if (!p || p.closest('.sc-link, button, a, [onclick]')) continue;
    if (scKnown(t)) hits.push([n, t]);
  }
  hits.forEach(([node, t]) => {
    const sp = document.createElement('span');
    sp.className = 'sc-link'; sp.setAttribute('data-sc', t); sp.title = 'Открыть карточку';
    const lead = node.nodeValue.match(/^\s*/)[0], tail = node.nodeValue.match(/\s*$/)[0];
    sp.textContent = t;
    const frag = document.createDocumentFragment();
    if (lead) frag.appendChild(document.createTextNode(lead));
    frag.appendChild(sp);
    if (tail) frag.appendChild(document.createTextNode(tail));
    node.parentNode.replaceChild(frag, node);
  });
}
(function () {
  let t = null;
  const run = () => { clearTimeout(t); t = setTimeout(async () => { const b = document.getElementById('ifBody'); if (!b || !b.children.length) return; try { if (!scIdx) await scLoad(false); scMarkInfra(); } catch (e) {} }, 300); };
  const b = document.getElementById('ifBody');
  if (b) try { new MutationObserver(run).observe(b, { childList: true, subtree: true }); } catch (e) {}
})();
/* THEME-SYNC v1: тема из другой вкладки портала применяется сразу */
(function(){window.addEventListener('storage',function(e){if(e.key!=='monitor-theme')return;var t=e.newValue;if(t!=='light'&&t!=='dark')return;document.documentElement.setAttribute('data-theme',t);var b=document.querySelectorAll('[data-theme-btn]');for(var i=0;i<b.length;i++)b[i].classList.toggle('active',b[i].getAttribute('data-theme-btn')===t);if(window.refreshChartColors){try{window.refreshChartColors();}catch(x){}}});})();

// ===== MOBILE-COPY-A v1 — «Обзор» на телефоне: «Копирование» строками со значком (вариант А, 11.10.2026) =====
// Строка Acronis / Robocopy: значок в цветной плитке, имя, под ним итог, справа метка состояния и стрелка.
// Итог пишется в свой элемент .mt-pa-sub (строку .mt-pt ведёт mtOv — её не трогаем, иначе два хозяина у одного узла).
// Пишем только при изменении — наблюдатель «Обзора» не зацикливается.
function mtCopyA() {
  if (typeof mtIsPhone === 'function' && !mtIsPhone()) return;
  const W = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
  [['ovJobs', 'ti-shield-check', 'a'], ['ovRobo', 'ti-folders', 'r']].forEach(([id, icon, k]) => {
    const box = document.getElementById(id); if (!box) return;
    const panel = box.closest('.panel'); const sum = panel && panel.querySelector('.mt-psum'); if (!sum) return;
    if (!sum.classList.contains('mt-pa')) sum.classList.add('mt-pa');
    if (!sum.querySelector('.mt-pa-ic')) {
      const ic = document.createElement('span'); ic.className = 'mt-pa-ic mt-pa-' + k; ic.innerHTML = '<i class="ti ' + icon + '" aria-hidden="true"></i>';
      sum.insertBefore(ic, sum.firstChild);
    }
    let sub = sum.querySelector('.mt-pa-sub');
    if (!sub) { sub = document.createElement('span'); sub.className = 'mt-pa-sub'; sum.appendChild(sub); }
    let pill = sum.querySelector('.mt-pa-pill');
    if (!pill) { pill = document.createElement('span'); pill.className = 'mt-pa-pill'; sum.appendChild(pill); }
    const rows = Array.from(box.querySelectorAll('.mt-c'));
    const bad = rows.filter(r => +r.getAttribute('data-tone') >= 2), run = rows.filter(r => r.getAttribute('data-run') === '1');
    const tone = +sum.getAttribute('data-tone') || 1, isRun = sum.getAttribute('data-run') === '1';
    let t = (sum.querySelector('.mt-pt') || {}).textContent || '';
    if (!bad.length && !run.length && rows.length) {
      if (k === 'a') {
        const last = ((rows[0].querySelector('.mt-cv') || {}).textContent || '').trim();
        const m = last.match(/(\d\d)\.(\d\d)\.\d{4}\s*(\d\d:\d\d)/), now = new Date();
        const when = m ? ((+m[1] === now.getDate() && +m[2] === now.getMonth() + 1) ? 'сегодня ' + m[3] : m[1] + '.' + m[2] + ' ' + m[3]) : last;
        t = rows.length + ' ' + W(rows.length, 'копия', 'копии', 'копий') + (when ? ' · ' + when : '');
      } else {
        t = rows.length + ' ' + W(rows.length, 'запуск', 'запуска', 'запусков') + ' · ошибок нет';
      }
    }
    if (sub.textContent !== t) sub.textContent = t;
    const p = isRun ? 'идёт' : tone >= 3 ? 'ошибка' : tone === 2 ? 'внимание' : 'в норме';
    if (pill.textContent !== p) pill.textContent = p;
  });
}
(function () {
  if (typeof mtOv !== 'function') return;
  const orig = mtOv;
  mtOv = function () { orig.apply(this, arguments); try { mtCopyA(); } catch (e) {} };
})();

// ===== MOBILE-COPY-A v2 — полные итоги в строках «Копирования» (11.10.2026) =====
// v1 считал строки списка (их всегда 8 — сколько помещается на «Обзоре»). Теперь итоги — те же, что на компьютере:
// Acronis — из строки статуса «Обзора» (успешно N/M, объём, время последней копии), Robocopy — из шапки #ovRoboSum
// (планов, успешно, ошибок, скопировано за сутки). Метка состояния — по этим числам. Последнее объявление mtCopyA — действующее.
function mtCopyA() {
  if (typeof mtIsPhone === 'function' && !mtIsPhone()) return;
  const W = (n, a, b, c) => n % 10 === 1 && n % 100 !== 11 ? a : (n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? b : c);
  const txt = el => el ? el.textContent.replace(/\s+/g, ' ').trim() : '';
  const st = txt(document.querySelector('#page-overview .ovst'));
  [['ovJobs', 'ti-shield-check', 'a'], ['ovRobo', 'ti-folders', 'r']].forEach(([id, icon, k]) => {
    const box = document.getElementById(id); if (!box) return;
    const panel = box.closest('.panel'); const sum = panel && panel.querySelector('.mt-psum'); if (!sum) return;
    if (!sum.classList.contains('mt-pa')) sum.classList.add('mt-pa');
    if (!sum.querySelector('.mt-pa-ic')) {
      const ic = document.createElement('span'); ic.className = 'mt-pa-ic mt-pa-' + k; ic.innerHTML = '<i class="ti ' + icon + '" aria-hidden="true"></i>';
      sum.insertBefore(ic, sum.firstChild);
    }
    let sub = sum.querySelector('.mt-pa-sub'); if (!sub) { sub = document.createElement('span'); sub.className = 'mt-pa-sub'; sum.appendChild(sub); }
    let pill = sum.querySelector('.mt-pa-pill'); if (!pill) { pill = document.createElement('span'); pill.className = 'mt-pa-pill'; sum.appendChild(pill); }
    const rows = Array.from(box.querySelectorAll('.mt-c'));
    const run = rows.some(r => r.getAttribute('data-run') === '1') || sum.getAttribute('data-run') === '1';
    let tone = +sum.getAttribute('data-tone') || 1, t = txt(sum.querySelector('.mt-pt')), parts = [];
    if (k === 'a') {
      const okm = st.match(/(\d+)\s*\/\s*(\d+)\s*успешно/i), gb = st.match(/([\d.,]+\s*[КМГТ]Б)\s*скопировано/i);
      const last = txt(rows[0] && rows[0].querySelector('.mt-cv')), lm = last.match(/(\d\d)\.(\d\d)\.\d{4}\s*(\d\d:\d\d)/), now = new Date();
      if (okm) { parts.push(okm[1] + ' из ' + okm[2] + ' ' + W(+okm[2], 'сервера', 'серверов', 'серверов')); if (+okm[1] < +okm[2]) tone = 3; }
      if (gb) parts.push(gb[1]);
      if (lm) parts.push('последняя ' + ((+lm[1] === now.getDate() && +lm[2] === now.getMonth() + 1) ? lm[3] : lm[1] + '.' + lm[2] + ' ' + lm[3]));
    } else {
      const rs = txt(document.getElementById('ovRoboSum'));
      const n = re => { const m = rs.match(re); return m ? m[1] : null; };
      const pl = n(/план[^\d]*(\d+)/i), okn = n(/успешно\s*(\d+)/i), er = n(/ошиб[^\d]*(\d+)/i), gb = n(/скопировано\s*([\d.,]+\s*[КМГТ]?Б)/i);
      if (pl) parts.push(pl + ' ' + W(+pl, 'план', 'плана', 'планов'));
      if (okn !== null) parts.push(okn + ' успешно');
      if (er !== null) { parts.push(+er ? er + ' ' + W(+er, 'ошибка', 'ошибки', 'ошибок') : 'без ошибок'); tone = +er ? 3 : Math.min(tone, 1); }
      if (gb) parts.push(gb);
    }
    if (parts.length) t = parts.map(x => x.replace(/ /g, '\u00a0')).join(' · ');
    if (sub.textContent !== t) sub.textContent = t;
    const ts = String(run ? 'r' : tone);
    if (sum.getAttribute('data-pa') !== ts) sum.setAttribute('data-pa', ts);
    const p = run ? 'идёт' : tone >= 3 ? 'ошибка' : tone === 2 ? 'внимание' : 'в норме';
    if (pill.textContent !== p) pill.textContent = p;
  });
}

// ===== Реестр серверов на «Инфраструктуре» (REGISTRY-UI v1, 14.10.2026) =====
// Данные — servers_api.php (BK-REGISTRY). Статусы: active — на учёте, excluded — исключена (причина, кто, когда, срок),
// new — обнаружена / добавлена, ждёт решения. Новые и исключённые не считаются «без защиты»: у них свои метки.
// Кнопки — только роль «Полный» (can_edit от сервера); запрет изменений проверяет сам servers_api.php.
function ifRegKey(v) {
  const fq = String(v.fqdn || '').trim();
  return (fq ? fq.split('.')[0] : String(v.name || '').replace(/-new$/i, '')).toUpperCase();
}
function ifRegFor(v, reg) {
  const M = (reg && reg.registry && reg.registry.machines) || {};
  const vn = String(v.name || '').toUpperCase();
  for (const k in M) if (String(M[k].vm_name || '').toUpperCase() === vn) return Object.assign({ _key: k }, M[k]);
  const k2 = M[ifRegKey(v)] ? ifRegKey(v) : (M[vn] ? vn : '');
  return k2 ? Object.assign({ _key: k2 }, M[k2]) : null;
}
function ifRegEff(m) { return m ? (m.effective || m.status || 'new') : ''; }
function ifRegQuiet(m) { const s = ifRegEff(m); return s === 'excluded' || s === 'new'; }
function ifRegCan() { return !!(window._ifReg && window._ifReg.can_edit); }
function ifRegDate(s) { s = String(s || ''); return s.length >= 10 ? s.slice(8, 10) + '.' + s.slice(5, 7) + (s.length >= 16 ? ' ' + s.slice(11, 16) : '') : s; }
function ifRegWhy(m) {
  if (ifRegEff(m) === 'excluded') return [m.reason, m.changed_by, ifRegDate(m.changed_at).slice(0, 5), m.until ? 'до ' + ifRegDate(m.until).slice(0, 5) + '.' + String(m.until).slice(0, 4) : 'бессрочно'].filter(Boolean).join(' · ');
  if (m.status === 'excluded') return 'срок исключения истёк ' + ifRegDate(m.until).slice(0, 5) + ' — нужно решение';
  return (m.source === 'manual' ? 'добавлен ' + (m.added_by || '') + ' ' : 'обнаружена ') + ifRegDate(m.first_seen || m.added_at) + ' · решения нет';
}
function ifRegBadge(v) {
  const m = v._reg, s = ifRegEff(m);
  if (s === 'excluded') return `<span class="if-b if-ex"><i class="ti ti-eye-off" aria-hidden="true"></i> исключена</span><span class="if-rg-why" title="${ifEsc(ifRegWhy(m))}">${ifEsc(ifRegWhy(m))}</span>`;
  if (s === 'new') return `<span class="if-b if-new">новая</span><span class="if-rg-why">${ifEsc(ifRegWhy(m))}</span>`;
  return '';
}
function ifRegRowCls(v) { return ifRegEff(v._reg) === 'excluded' ? ' if-rg-excl' : ''; }
function ifRegBtns(m, none) {
  if (!ifRegCan() || !m) return '';
  const k = ifEsc(m._key), s = ifRegEff(m);
  if (s === 'new') return `<button class="rg-btn rg-pri" data-k="${k}" onclick="ifRegSet(this,'active')">Поставить на учёт</button><button class="rg-btn" data-k="${k}" onclick="ifRegExclude(this)">Исключить…</button>`;
  if (s === 'excluded') return `<button class="rg-btn" data-k="${k}" onclick="ifRegSet(this,'active')">Вернуть в учёт</button>`;
  return none ? `<button class="rg-btn" data-k="${k}" onclick="ifRegExclude(this)">Исключить…</button>` : '';
}
function ifRegBtn(v) { return ifRegBtns(v._reg, !v._prot.length); }
function ifRegList(reg, st) {
  const M = (reg && reg.registry && reg.registry.machines) || {};
  return Object.keys(M).filter(k => ifRegEff(M[k]) === st).map(k => Object.assign({ _key: k }, M[k]));
}
function ifRegTop(reg) {
  if (!reg || !reg.registry) return '<span class="if-mu" title="servers_api.php не ответил">реестр недоступен</span>';
  const n = ifRegList(reg, 'new').length, x = ifRegList(reg, 'excluded').length;
  return (n ? `<span class="if-rg-amb"><i class="ti ti-alert-triangle" aria-hidden="true"></i> ${n} ${n === 1 ? 'новая — ждёт' : 'новых — ждут'} решения</span>` : '')
    + (x ? `<span class="if-mu"><i class="ti ti-eye-off" aria-hidden="true"></i> ${x} исключены</span>` : '')
    + `<span class="if-rg-tools"><button class="rg-btn" onclick="ifRegJournal()"><i class="ti ti-history" aria-hidden="true"></i> Журнал</button>`
    + (ifRegCan() ? `<button class="rg-btn rg-pri" onclick="ifRegAddFm()"><i class="ti ti-plus" aria-hidden="true"></i> Добавить ФМ</button>` : '') + '</span>';
}
function ifRegBar(reg) {
  const L = ifRegList(reg, 'new');
  if (!L.length) return '';
  return '<div class="if-rg-bar">' + L.map(m => `<div class="if-rg-bar-row"><i class="ti ti-sparkles" aria-hidden="true"></i><span><b>${ifEsc(m.vm_name || m._key)}</b>`
    + `${m.host ? ' на ' + ifEsc(m.host) : (m.kind === 'fm' ? ' · ФМ' : '')}${m.os ? ' · ' + ifEsc(m.os) : ''}${m.ip ? ' · ' + ifEsc(m.ip) : ''} · ${ifEsc(ifRegWhy(m))}</span>`
    + `<span class="if-rg-bar-act">${ifRegBtns(m, false)}</span></div>`).join('') + '</div>';
}
function ifRegModal(title, body) {
  let bg = document.getElementById('rgModal');
  if (!bg) {
    bg = document.createElement('div'); bg.id = 'rgModal'; bg.className = 'modal-bg';
    bg.addEventListener('click', e => { if (e.target === bg) ifRegClose(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') ifRegClose(); });
    document.body.appendChild(bg);
  }
  bg.innerHTML = `<div class="modal rg-modal"><button class="modal-close" onclick="ifRegClose()" aria-label="Закрыть">×</button><div class="modal-title">${title}</div>${body}</div>`;
  bg.classList.add('open');
  const f = bg.querySelector('input, textarea'); if (f) f.focus();
}
function ifRegClose() { const bg = document.getElementById('rgModal'); if (bg) bg.classList.remove('open'); }
async function ifRegPost(data, errEl) {
  try {
    const r = await fetch('servers_api.php', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) });
    let j = null; try { j = await r.json(); } catch (e) {}
    if (!r.ok || !j || !(j.ok || j.success)) throw new Error((j && j.error) || ('HTTP ' + r.status));
    ifRegClose(); renderInfra(); return true;
  } catch (e) {
    if (errEl) errEl.textContent = e.message; else alert(e.message);
    return false;
  }
}
function ifRegSet(btn, st) { btn.disabled = true; ifRegPost({ action: 'set_status', key: btn.dataset.k, status: st }).then(ok => { if (!ok) btn.disabled = false; }); }
function ifRegExclude(btn) {
  const k = btn.dataset.k;
  ifRegModal('Исключить из учёта: ' + ifEsc(k), `<div class="pl-form">
    <label>Причина (обязательно)</label><textarea id="rgWhy" rows="2" maxlength="300" placeholder="тестовая ВМ, копия не нужна"></textarea>
    <label>Срок</label><select id="rgUntil" onchange="document.getElementById('rgDate').style.display = this.value === 'date' ? '' : 'none'">
      <option value="">бессрочно</option><option value="3">3 месяца</option><option value="6">6 месяцев</option><option value="date">до даты…</option></select>
    <input id="rgDate" type="date" style="display:none;margin-top:8px">
    <div class="rg-note">По истечении срока машина снова станет «новой» и попросит решения.</div>
    <div id="rgErr" class="rg-err"></div>
    <div class="pl-form-actions"><button onclick="ifRegClose()">Отмена</button><button class="btn-accent" id="rgGo">Исключить</button></div></div>`);
  document.getElementById('rgGo').onclick = () => {
    const err = document.getElementById('rgErr'), why = document.getElementById('rgWhy').value.trim(), u = document.getElementById('rgUntil').value;
    let until = '';
    if (u === '3' || u === '6') { const d = new Date(); d.setMonth(d.getMonth() + Number(u)); until = d.toISOString().slice(0, 10); }
    if (u === 'date') until = document.getElementById('rgDate').value;
    if (why.length < 3) { err.textContent = 'Укажите причину — от 3 знаков'; return; }
    if (u === 'date' && !until) { err.textContent = 'Выберите дату'; return; }
    ifRegPost({ action: 'set_status', key: k, status: 'excluded', reason: why, until: until }, err);
  };
}
function ifRegAddFm() {
  ifRegModal('Добавить физический сервер', `<div class="pl-form">
    <div class="pl-form-row"><div><label>Имя сервера</label><input id="rgName" maxlength="63" placeholder="SRVNEW01"></div>
    <div><label>Адрес (по желанию)</label><input id="rgIp" maxlength="15" placeholder="10.40.190.50"></div></div>
    <label>Роль</label><div class="rg-roles">${[['acronis', 'копируется Acronis'], ['storage', 'хранилище'], ['hypervisor', 'гипервизор'], ['other', 'другое']]
      .map(r => `<label class="rg-chk"><input type="checkbox" value="${r[0]}"${r[0] === 'acronis' ? ' checked' : ''}> ${r[1]}</label>`).join('')}</div>
    <label>Заметка</label><input id="rgNote" maxlength="300" placeholder="сервер нового склада">
    <div class="rg-note">Появится в реестре со статусом «новая» — дальше «Поставить на учёт».</div>
    <div id="rgErr" class="rg-err"></div>
    <div class="pl-form-actions"><button onclick="ifRegClose()">Отмена</button><button class="btn-accent" id="rgGo">Добавить</button></div></div>`);
  document.getElementById('rgGo').onclick = () => {
    const err = document.getElementById('rgErr'), name = document.getElementById('rgName').value.trim().toUpperCase();
    const ip = document.getElementById('rgIp').value.trim();
    if (!/^[A-Z0-9][A-Z0-9_-]{1,62}$/.test(name)) { err.textContent = 'Имя: латиница, цифры, «-», «_»'; return; }
    if (ip && !/^(\d{1,3}\.){3}\d{1,3}$/.test(ip)) { err.textContent = 'Адрес: четыре числа через точку'; return; }
    const roles = Array.from(document.querySelectorAll('#rgModal .rg-roles input:checked')).map(x => x.value);
    ifRegPost({ action: 'add_fm', name: name, ip: ip, roles: roles, note: document.getElementById('rgNote').value.trim() }, err);
  };
}
function ifRegJournal() {
  const L = ((window._ifReg && window._ifReg.registry && window._ifReg.registry.log) || []).slice().reverse();
  ifRegModal('Журнал реестра', '<div class="rg-log">' + (L.length ? L.map(e => `<div class="rg-log-row"><span>${ifEsc(ifRegDate(e.at))}</span><span>${ifEsc(e.by === 'collect_infra' ? 'сборщик' : e.by)}</span><span>${ifEsc(e.key && e.key !== '*' ? e.key + ': ' : '')}${ifEsc(e.what)}</span></div>`).join('') : '<div class="empty-hint">Записей нет</div>') + '</div>');
}

// ===== Способ защиты с портала (VMPROT-V1, 08.12.2026) =====
// Поле protect у машины в реестре (servers_api.php set_protect). Если задано — главнее автоматического определения
// по отчёту расписания: agent / host (хост + начало имени архива на SRV273) / none (причина). Шаг 1: только показ;
// монитор и оповещения пока работают по-старому.
function ifProtOf(m) { return m && m.protect && m.protect.mode ? m.protect : null; }
function ifProtApply(v) {
  const p = ifProtOf(v._reg);
  if (!p) return;
  const by = ' · задано вручную: ' + (p.by || '') + ' ' + ifRegDate(p.at);
  if (p.mode === 'none') { v._prot = [{ cls: 'ex', txt: 'не копируется', tip: (p.reason || '') + by, man: 1 }]; return; }
  if (p.mode === 'host') {
    const old = v._prot.find(x => x.cls === 'hv');
    v._prot = [{ cls: 'hv', txt: 'копия с хоста', day: old ? old.day : '', tip: 'хост ' + p.host + (p.archive ? ', архив ' + p.archive : '') + by, man: 1, host: p.host, archive: p.archive || '' }];   // VMPROT-V2
    return;
  }
  if (p.mode === 'agent') {
    const ag = v._prot.find(x => x.txt === 'агент');
    v._prot = [ag ? Object.assign({}, ag, { tip: 'агент Acronis внутри' + by, man: 1 })
                  : { cls: 'wn', txt: 'агент — нет данных', tip: 'задан агент, но сервера нет в отчёте Acronis' + by, man: 1 }];
  }
}
function ifProtBtn(v) {
  if (!ifRegCan() || !v._reg || ifRegEff(v._reg) !== 'active') return '';
  return `<button class="rg-btn rg-prot-btn" data-k="${ifEsc(v._reg._key)}" data-vm="${ifEsc(v.name)}" data-h="${ifEsc(v._host || '')}" onclick="ifProtEdit(this)" title="Как копируется — задать вручную" aria-label="Как копируется"><i class="ti ti-shield" aria-hidden="true"></i></button>`;
}
function ifProtEdit(btn) {
  const k = btn.dataset.k, vm = btn.dataset.vm, hdef = btn.dataset.h;
  const M = (window._ifReg && window._ifReg.registry && window._ifReg.registry.machines) || {};
  const p = ifProtOf(M[k]) || { mode: 'auto' };
  const hosts = (window._ifHostNames || []).slice().sort();
  const h0 = p.host || hdef;
  const a0 = p.archive || ((h0 || 'HOST') + '_' + String(vm || k));   // VMPROT-V2: [Machine Name] = имя ВМ в Hyper-V, -new не срезаем
  const opt = (val, txt) => `<label class="rg-chk rg-prot"><input type="radio" name="rgPm" value="${val}"${p.mode === val ? ' checked' : ''}> ${txt}</label>`;
  ifRegModal('Как копируется: ' + ifEsc(k), `<div class="pl-form">
    ${opt('auto', 'Определять автоматически')}
    ${opt('agent', 'Агент Acronis внутри')}
    ${opt('host', 'Копия ВМ с хоста')}
    <div class="pl-form-row"><div><label>Хост</label><select id="rgPh">${hosts.map(x => `<option${x === h0 ? ' selected' : ''}>${ifEsc(x)}</option>`).join('')}</select></div>
    <div><label>Архив на SRV273 (начало имени)</label><input id="rgPa" maxlength="100" value="${ifEsc(a0)}"></div></div>
    ${opt('none', 'Не копируется')}
    <label>Причина (для «не копируется»)</label><input id="rgPr" maxlength="300" value="${ifEsc(p.reason || '')}" placeholder="тестовая ВМ, копия не нужна">
    <div class="rg-note">Свежесть «копии с хоста» берётся из утреннего отчёта SRV273 (06:45) по архиву выше. В течение минуты монитор подхватит выбор: «копия с хоста» и «не копируется» убирают машину из серверов с агентом и выключают её оповещения Acronis в PC0306, «агент» и «автоматически» — возвращают.</div><!-- VMPROT-V3B -->
    <div id="rgErr" class="rg-err"></div>
    <div class="pl-form-actions"><button onclick="ifRegClose()">Отмена</button><button class="btn-accent" id="rgGo">Сохранить</button></div></div>`);
  document.getElementById('rgGo').onclick = () => {
    const err = document.getElementById('rgErr');
    const sel = document.querySelector('#rgModal input[name="rgPm"]:checked');
    if (!sel) { err.textContent = 'Выберите способ'; return; }
    const d = { action: 'set_protect', key: k, mode: sel.value };
    if (d.mode === 'host') {
      d.host = (document.getElementById('rgPh').value || '').trim();
      d.archive = (document.getElementById('rgPa').value || '').trim();
      if (!d.host) { err.textContent = 'Выберите хост'; return; }
      if (d.archive && !/^[A-Za-z0-9][A-Za-z0-9_.-]{1,99}$/.test(d.archive)) { err.textContent = 'Архив: латиница, цифры, «_», «-», «.»'; return; }
    }
    if (d.mode === 'none') {
      d.reason = (document.getElementById('rgPr').value || '').trim();
      if (d.reason.length < 3) { err.textContent = 'Укажите причину — от 3 знаков'; return; }
    }
    ifRegPost(d, err);
  };
}

// ===== VMPROT-V2 (08.12.2026): свежесть «копии с хоста» =====
// Источник — раздел hranilishche сводного отчёта (скрипт на SRV273, 06:45): по каждой цепочке
// arhiv, svezhiy (время последнего файла), bitye. Монитор Acronis эти ВМ не видит — агента внутри нет.
// Зелёный до IF_COPY_STALE_H (36 ч), жёлтый до IF_HV_BAD_H, дальше и при битых файлах — красный.
const IF_HV_BAD_H = 48;
function ifHvIndex(sch) {
  const pp = sch && sch.hranilishche && Array.isArray(sch.hranilishche.papki) ? sch.hranilishche.papki : null;
  if (!pp) return null;
  const out = [];
  pp.forEach(p => (p.arhivy || []).forEach(a => out.push({ arhiv: String(a.arhiv || ''), svezhiy: a.svezhiy || '', bitye: Number(a.bitye) || 0, papka: p.papka || '' })));
  return out;
}
function ifHvFind(idx, host, archive, vm) {
  if (!idx) return null;
  const U = s => String(s || '').toUpperCase();
  const newest = l => l.sort((a, b) => String(b.svezhiy).localeCompare(String(a.svezhiy)))[0];
  const tries = [archive, host && vm ? host + '_' + vm : ''].filter(Boolean).map(U);
  for (const t of tries) { const a = newest(idx.filter(x => U(x.arhiv) === t)); if (a) return a; }
  // ВМ переехала на другой узел кластера, а план остался на прежнем — ищем по имени ВМ
  return (vm && newest(idx.filter(x => U(x.arhiv).endsWith('_' + U(vm))))) || false;
}
function ifHvFresh(idx, host, archive, vm) {
  const a = ifHvFind(idx, host, archive, vm);
  if (a === null) return null;   // отчёта нет — показываем как раньше
  const want = archive || (host + '_' + vm);
  if (!a) return { cls: 'warn', txt: 'архива нет', tip: 'В отчёте SRV273 нет архива ' + want + '. Новый архив появится после утреннего отчёта (06:45).', a: null };
  const m = ifAgeMin(a.svezhiy), hrs = m == null ? null : m / 60;
  let cls = hrs == null ? 'warn' : (hrs > IF_HV_BAD_H ? 'bad' : (hrs > IF_COPY_STALE_H ? 'warn' : 'ok'));
  if (a.bitye) cls = 'bad';
  const txt = a.bitye ? 'битых файлов: ' + a.bitye : (hrs == null ? 'дата неизвестна' : ifAgoText(hrs));
  return { cls, txt, a, hrs, tip: 'архив ' + a.arhiv + ' в ' + a.papka + ' · последний файл ' + a.svezhiy + (a.bitye ? ' · битых: ' + a.bitye : '') + ' · по отчёту SRV273 06:45' };
}
// «Серверы»: отдельная таблица ВМ, которые копируются с хоста. Список собирает renderInfra
// (там же автоопределение и ручной способ из реестра), поэтому при первом заходе её вызываем.
let srvHvBusy = false, srvHvTry = 0;
async function srvHvEnsure() {
  if (srvHvBusy || Date.now() - srvHvTry < 5 * 60 * 1000) return;
  srvHvBusy = true; srvHvTry = Date.now();
  try { await renderInfra(); } catch (e) {}
  srvHvBusy = false;
  if (currentPage === 'servers' && window._ifHvRows) renderServers();
  if (currentPage === 'overview' && window._ifHvRows && window._ovStArgs) renderOvStatus.apply(null, window._ovStArgs);   // VMPROT-V2C
}
function ifHvEnsure() { return srvHvEnsure(); }
// VMPROT-V2C: ВМ, у которых копия только с хоста (агентские серверы монитора не повторяем — их уже считает «Обзор»)
function ifHvOnly() {
  const ag = {}; ((typeof allHosts !== 'undefined' && allHosts) || []).forEach(h => { ag[String(h.host || '').toUpperCase()] = 1; });
  const seen = {};
  return (window._ifHvRows || []).filter(r => { const u = String(r.vm).replace(/-new$/i, '').toUpperCase(); if (ag[u] || seen[u]) return false; seen[u] = 1; return true; })
    .map(r => Object.assign({}, r, { f: ifHvFresh(window._ifHvIdx, r.host, r.archive, r.vm) }));
}
function srvHvSection(query) {
  if (!window._ifHvRows || Date.now() - (window._ifHvAt || 0) > 10 * 60 * 1000) srvHvEnsure();
  const all = window._ifHvRows || [];
  const rows = all.filter(r => !query || r.vm.toLowerCase().includes(query) || String(r.host).toLowerCase().includes(query))
    .map(r => Object.assign({}, r, { f: ifHvFresh(window._ifHvIdx, r.host, r.archive, r.vm) }));
  if (!rows.length) return '';
  const rk = r => !r.f ? 3 : ({ bad: 0, warn: 1, ok: 2 })[r.f.cls] ?? 3;
  rows.sort((a, b) => rk(a) - rk(b) || a.vm.localeCompare(b.vm));
  const body = rows.map(r => {
    const f = r.f;
    const age = f ? `<td class="if-age-${f.cls}" title="${ifEsc(f.tip)}">${ifEsc(f.txt)}</td>` : '<td class="srv-dim">нет отчёта</td>';
    const arch = f && f.a ? f.a.arhiv : (r.archive || r.host + '_' + r.vm);
    return '<tr><td class="srv-host">' + ifEsc(r.vm) + (r.off ? ' <span class="srv-dim">· выключена</span>' : '') + '</td>' + age
      + '<td>' + ifEsc(r.host) + (r.node && r.node !== r.host ? ' <span class="srv-dim">· ВМ сейчас на ' + ifEsc(r.node) + '</span>' : '') + '</td>'
      + '<td class="srv-dim">' + ifEsc(arch) + (r.man ? ' <span title="способ задан вручную на «Инфраструктуре»">✎</span>' : '') + '</td>'
      + '<td>' + (f && f.a ? ifEsc(f.a.svezhiy) : '—') + '</td></tr>';
  }).join('');
  return '<div class="srv-hv-cap"><i class="ti ti-server-2" aria-hidden="true"></i> Копии ВМ с хоста <span class="srv-dim">· агента внутри нет, свежесть по отчёту SRV273 о хранилище (06:45)</span></div>'
    + '<table class="mon-tbl srv-tbl srv-hv-tbl"><thead><tr><th>ВМ</th><th>Копия</th><th>План на хосте</th><th>Архив на SRV273</th><th>Последний файл</th></tr></thead><tbody>' + body + '</tbody></table>';
}

// ===== REPL-APPROVE-V1 (08.12.2026): стоп-кран репликации — «Ждёт подтверждения удаления» =====
// monitor_api отдаёт approve[{job, files, bytes, keep_days}] из retention агента SRV274. Подтверждают только на
// самом SRV274 (редактор или approve.ps1) — портал показывает, кнопки здесь нет намеренно (ХРАНИЛИЩА §4б).
function replGb(b) { return Math.round((Number(b) || 0) / 1073741824).toLocaleString('ru-RU'); }
function replApproveHtml(r) {
  const ap = r && Array.isArray(r.approve) ? r.approve : [];
  if (!ap.length || r.level !== 'warn') return '';
  const lim = r.config && r.config.stop_gb ? ' (порог ' + Number(r.config.stop_gb).toLocaleString('ru-RU') + ' ГБ)' : '';
  return '<div class="repl-approve"><div class="repl-approve-t"><i class="ti ti-alert-triangle" aria-hidden="true"></i> Ждёт подтверждения удаления</div>'
    + ap.map(a => '<div>' + staEsc(a.job) + ': на SRV273 удалено <b>' + a.files + ' ' + staPl(a.files, 'файл', 'файла', 'файлов') + ' · ' + replGb(a.bytes) + ' ГБ</b>' + lim + '</div>').join('')
    + '<div class="repl-approve-m">Новые копии копируются, удалённое на SRV274 не переносится в карантин и занимает место. '
    + 'Подтвердить на SRV274: «Репликация — редактор» → «Разобрать и подтвердить» (или <code>D:\\repl\\approve.ps1 -Job ' + staEsc(ap[0].job) + '</code>).</div></div>';
}
function ovReplLoad() {
  window._ovReplAt = Date.now();
  if (window._ovRepl === undefined) window._ovRepl = null;
  fetch('api.php?path=replication', { cache: 'no-store' }).then(x => x.ok ? x.json() : null).then(j => {
    window._ovRepl = (j && j.level === 'warn' && Array.isArray(j.approve)) ? j : { approve: [] };
    replSetBadge(window._ovRepl);   // REPL-APPROVE-V1C: счётчик у «Хранилищ» вместо строки на «Обзоре»
  }).catch(() => { window._ovRepl = { approve: [] }; });
}
function replSetBadge(r) {
  const nav = document.querySelector('.nav-item[data-page="storages"]');
  if (!nav) return;
  let b = nav.querySelector('.nav-badge');
  const n = r && Array.isArray(r.approve) ? r.approve.length : 0;
  if (!n) { if (b) b.remove(); return; }
  if (!b) { b = document.createElement('span'); nav.appendChild(b); }
  b.className = 'nav-badge';
  b.textContent = n;
  // REPL-APPROVE-V1D: без подсказки — подробности на странице «Хранилища»
}
setTimeout(ovReplLoad, 2000); setInterval(ovReplLoad, 300000);

// ===== Репликация SRV273 -> SRV274 (REPL-V1, 26.10.2026) =====
// Карточка в «Хранилищах» под «Архивами Acronis». Данные: api.php?path=replication ->
// monitor_api /api/replication -> PC0306 item backup.repl хоста SRV274 (самоконтроль v2).
// Портал только читает PC0306, к SRV274 прямого хода нет (ХРАНИЛИЩА §4б).
// Контейнер создаётся здесь же, чтобы не трогать index.php.
function replPanel() {
  let box = document.getElementById('stRepl');
  if (box) return box;
  const arch = document.getElementById('stArchPanel');
  if (!arch || !arch.parentNode) return null;
  const p = document.createElement('div');
  p.id = 'stReplPanel';
  p.className = arch.className;
  p.innerHTML = '<div id="stRepl"></div>';
  arch.parentNode.insertBefore(p, arch.nextSibling);
  return document.getElementById('stRepl');
}
function replDur(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  if (sec < 60) return sec + ' с';
  const m = Math.round(sec / 60);
  if (m < 60) return m + ' мин';
  return Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин';
}
function replWhen(unix) {
  if (!unix) return '—';
  const d = new Date(unix * 1000), p = n => String(n).padStart(2, '0');
  return p(d.getDate()) + '.' + p(d.getMonth() + 1) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
const REPL_LVL = {
  ok:   { cls: 'sta-good', icon: 'ti-circle-check' },
  warn: { cls: 'sta-warn', icon: 'ti-alert-triangle' },
  crit: { cls: 'repl-bad', icon: 'ti-alert-circle' }
};
async function renderStReplication() {
  const box = replPanel();
  if (!box) return;
  const title = '<span class="panel-title"><i class="ti ti-arrows-exchange" aria-hidden="true"></i> Репликация SRV273 → SRV274</span>';
  let r;
  try {
    const res = await fetch('api.php?path=replication', { cache: 'no-store' });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    r = await res.json();
  } catch (e) {
    box.innerHTML = '<div class="panel-title-row">' + title + '</div><div class="empty-hint">Статус репликации не загрузился: ' + staEsc(e.message) + '</div>';
    return;
  }
  const lv = REPL_LVL[r.level] || REPL_LVL.crit;
  const meta = r.last
    ? 'прогон ' + replWhen(r.last) + ' · ' + (fmtAgo(r.last) || 'только что')
    : 'нет данных о прогонах';
  const head = '<div class="panel-title-row">' + title + '<span class="sta-meta">' + staEsc(meta) + '</span></div>';
  const jobs = Array.isArray(r.jobs) ? r.jobs : [];
  const warnN = jobs.filter(j => j.note).length;
  const sum = '<div class="sta-sum">'
    + '<span><b class="' + lv.cls + '"><i class="ti ' + lv.icon + '" aria-hidden="true"></i> ' + staEsc(r.status || '—') + '</b></span>'
    + '<span><b>' + jobs.length + '</b><span class="ovst-mu">' + (jobs.length === 1 ? 'задание' : 'задания') + '</span></span>'
    + (warnN ? '<span><b>' + warnN + '</b><span class="' + (jobs.some(j => !j.ok) ? 'repl-bad' : 'sta-warn') + '">с проблемами</span></span>' : '')
    + '<span><b>' + staEsc(r.schedule || '—') + '</b><span class="ovst-mu">следующий</span></span>'
    + '</div>';
  let body;
  if (!jobs.length) {
    body = '<div class="empty-hint">' + staEsc(r.detail || 'Нет данных по заданиям') + '</div>';
  } else {
    body = '<div class="sta-table"><div class="sta-row repl-row sta-head"><span>Задание</span><span>Итог</span><span class="sta-n">Время</span><span class="sta-n">Ошибок</span><span>Комментарий</span></div>'
      + jobs.map(j => {
          const c = !j.ok ? 'repl-bad' : (j.note ? 'sta-warn' : 'sta-good');
          const res = (j.ok && !j.note ? 'ОК · ' : '') + 'exit ' + j.exit;
          return '<div class="sta-row repl-row"><span>' + staEsc(j.name) + '</span>'
            + '<span class="' + c + '">' + staEsc(res) + '</span>'
            + '<span class="sta-n">' + replDur(j.dur_sec) + '</span>'
            + '<span class="sta-n">' + (j.err_lines || 0) + '</span>'
            + '<span class="' + (j.note ? c : 'ovst-mu') + '">' + staEsc(j.note || '—') + '</span></div>';
        }).join('')
      + '</div>'
      + (r.detail && !replApproveHtml(r) ? '<div class="repl-detail ' + lv.cls + '">' + staEsc(r.detail) + '</div>' : '');
  }
  box.innerHTML = head + replApproveHtml(r) + sum + body;   // REPL-APPROVE-V1
  if (typeof mtApply === 'function') mtApply();
}

// ===== Репликация SRV273 -> SRV274 в «Планах и заданиях» (REPL-PLAN-V1, 26.10.2026; REPL-PLAN-V2: задания из config.json SRV274) =====
// Не план BackupSvc: копирование выполняет агент на самом SRV274 (забирает по прямой линии 10G,
// только чтение). Портал только показывает, кнопок управления нет — ХРАНИЛИЩА §4б, этап 2.
// Данные: api.php?path=replication, отчёт SRV273 (schedule_api.php), api.php?path=storages.
// Подписи «что это» для известных папок; состав и порядок заданий берутся из config.json SRV274 (r.config).
const REPL_PLAN_WHAT = { 'acronis': 'образы Acronis', 'day 1': 'копии robocopy: 1С, SRV02, файловые серверы' };
const REPL_PLAN_DEFAULT = [ { name: 'Acronis', src: 'Acronis', enabled: true }, { name: 'Day1', src: 'Day 1', enabled: true } ];
function replPlanWhen(unix) {
  if (!unix) return '';
  const d = new Date(unix * 1000), p = n => String(n).padStart(2, '0');
  return p(d.getDate()) + '.' + p(d.getMonth() + 1) + '.' + d.getFullYear() + ' в ' + p(d.getHours()) + ':' + p(d.getMinutes());
}
async function replPlanData() {
  const out = { r: null, arch: null, freeTb: null };
  const get = async (url) => { try { const x = await fetch(url, { cache: 'no-store' }); return x.ok ? await x.json() : null; } catch (e) { return null; } };
  const [r, st, sch] = await Promise.all([
    get('api.php?path=replication'),
    get('api.php?path=storages'),
    (typeof staCache !== 'undefined' && staCache) ? Promise.resolve(staCache) : get('schedule_api.php')
  ]);
  out.r = r;
  const h = sch && sch.hranilishche;
  if (h && Array.isArray(h.papki)) out.arch = { n: h.papki.length, tb: (Number(h.vsego_gb) || 0) / 1024 };
  const bkr = st && Array.isArray(st.servers) ? st.servers.find(s => /SRV274/i.test(s.host || '')) : null;
  if (bkr && bkr.disk) out.freeTb = bkr.disk.free_tb;
  return out;
}
function replPlanCardHtml(d) {
  const r = d.r || {};
  const jobs = Array.isArray(r.jobs) ? r.jobs : [];
  const byName = {}; jobs.forEach(j => { byName[j.name] = j; });
  const canaryBad = /canary/i.test(r.reason || '');
  const stMap = { ok: ['Успешно', 'var(--green)'], warn: [r.status || 'С замечаниями', 'var(--amber)'], crit: [r.status || 'Ошибка', 'var(--red)'] };   // REPL-APPROVE-V1: «Ждёт подтверждения»
  const st = r.level ? stMap[r.level] || stMap.crit : ['нет данных', 'var(--text-dim)'];
  const totalDur = jobs.reduce((a, j) => a + (Number(j.dur_sec) || 0), 0);
  const started = r.last ? r.last - totalDur : 0;
  const bytes = jobs.reduce((a, j) => a + (Number(j.bytes) || 0), 0);
  const hasBytes = jobs.some(j => j.bytes != null);
  const archTxt = d.arch ? ' · ' + d.arch.n + ' папок · ' + String(Math.round(d.arch.tb * 10) / 10).replace('.', ',') + ' ТБ' : '';
  const cfgJobs = (r.config && Array.isArray(r.config.jobs) && r.config.jobs.length) ? r.config.jobs : REPL_PLAN_DEFAULT;
  const onCount = cfgJobs.filter(j => j.enabled !== false).length;
  const rows = cfgJobs.map((j, i) => {
    const rel = String(j.src || '');
    const key = rel.toLowerCase();
    const what = (REPL_PLAN_WHAT[key] || '') + (key === 'acronis' ? archTxt : '');
    const off = j.enabled === false ? ' <span class="repl-off">выключено</span>' : '';
    return `<div class="plc-job${j.enabled === false ? ' repl-job-off' : ''}"><span class="plc-num">${i + 1}</span>`
      + `<span class="plc-src">${plEsc('SRV273  /storage/backup/' + rel.replace(/\\/g, '/'))}</span><span class="plc-arrow">→</span>`
      + `<span class="plc-dst">${plEsc('SRV274  D:\\Backup_Server\\' + rel)}</span>${off}`
      + (what ? `<div class="repl-what">${plEsc(what.replace(/^ · /, ''))}</div>` : '') + `</div>`;
  }).join('');
  const jobKv = cfgJobs.filter(j => j.enabled !== false).map(j => {
    const x = byName[j.name];
    const label = String(j.src || j.name);
    if (!x) return `<div class="plc-kv"><span>${plEsc(label)}</span><b>—</b></div>`;
    const col = !x.ok ? 'var(--red)' : (x.note ? 'var(--amber)' : 'var(--green)');
    // REPL-PLAN-V4 (26.10.2026): вместо «exit 2 · 0 ош.» — словами; код robocopy и число ошибок — во всплывающей подсказке
    const vt = !x.ok ? 'ошибка' : (x.note ? 'с замечаниями' : 'ок');
    const cp = x.files_copied == null ? '' : (Number(x.files_copied) > 0 ? ' · скопировано ' + Number(x.files_copied).toLocaleString('ru-RU') + (Number(x.bytes) > 0 ? ' (' + plcFmtBytes(x.bytes) + ')' : '') : ' · без изменений');
    const errs = Number(x.err_lines) || 0;
    const ttl = 'код robocopy ' + x.exit + ', строк с ошибками ' + errs + (x.note ? ' — ' + x.note : '');
    // REPL-PLAN-V5 (27.10.2026): единый стиль с планами — строка «имя … статус · объём», подробности в подсказке
    const nf = Number(x.files_copied) || 0;
    const tip = ttl + (x.files_copied != null ? '; скопировано файлов ' + nf.toLocaleString('ru-RU') : '') + (Number(x.dur_sec) > 0 ? '; время ' + plcFmtDur(x.dur_sec) : '');
    const val = vt + ' · ' + (nf > 0 && Number(x.bytes) > 0 ? plcFmtBytes(x.bytes) : 'без изменений') + (errs ? ' · ошибок ' + errs : '');
    return `<div class="plc-kv" title="${plEsc(tip)}"><span>${plEsc(label)}</span><b style="color:${col};">${plEsc(val)}</b></div>`;
  }).join('');
  const prot = '<div class="repl-prot">'
    + (canaryBad
        ? '<span class="repl-bad"><i class="ti ti-file-alert" aria-hidden="true"></i> контрольный файл изменён — копирование остановлено</span>'
        : (r.level ? '<span class="sta-good" title="На SRV273 лежит файл с известным содержимым. Если шифровальщик его изменит, SRV274 не станет копировать испорченное."><i class="ti ti-file-check" aria-hidden="true"></i> контрольный файл на месте</span>' : ''))
    + '<span><i class="ti ti-history" aria-hidden="true"></i> теневые копии D: ежедневно 08:00</span>'
    + '<span><i class="ti ti-shield-check" aria-hidden="true"></i> SRV273 не может писать на SRV274</span>'
    + '</div>';
  return `
    <div class="pl-card repl-plan" id="replPlanCard">
      <div class="plc-body">
        <div class="plc-left">
          <div class="plc-head">
            <div class="pl-card-icon"><i class="ti ti-arrows-exchange" aria-hidden="true"></i></div>
            <div class="pl-card-info" style="flex:1 1 auto;min-width:0;">
              <div class="pl-card-name">Репликация SRV273 → SRV274</div>
              <div class="repl-badges">
                <div class="pl-sched-badge-line"><i class="ti ti-clock" aria-hidden="true"></i> ежедневно в ${plEsc((r.config && r.config.schedule) || r.schedule || '05:30')}</div>
                <div class="repl-badge"><i class="ti ti-bolt" aria-hidden="true"></i> прямая линия 10G</div>
                <div class="repl-badge"><i class="ti ti-lock" aria-hidden="true"></i> SRV274 забирает сам, только чтение</div>
              </div>
            </div>
            <span class="pl-badge on">работает</span>
          </div>
          ${replApproveHtml(r)}
          <div class="plc-jobs-cap">${cfgJobs.length} ${plcJobsWord(cfgJobs.length)}${onCount < cfgJobs.length ? ' (включено ' + onCount + ')' : ''} · по порядку · удалённое на SRV273 остаётся на SRV274 в карантине</div>
          <div class="plc-jobs">${rows}</div>
          ${prot}
        </div>
        <div class="plc-right">
          <div class="plc-r-title">Последний запуск</div>
          <div class="plc-r-status" style="color:${st[1]};">${plEsc(st[0])}</div>
          <div class="plc-r-when">${started ? replPlanWhen(started) + ' · ' + plcFmtDur(totalDur) + ' · ' + jobs.length + ' ' + plcJobsWord(jobs.length) : plEsc(r.detail || 'нет данных о прогонах')}</div>
          ${hasBytes ? `<div class="plc-kv"><span>Объём</span><b>${plcFmtBytes(bytes)}</b></div>` : ''}
          ${hasBytes ? `<div class="plc-kv"><span>Скорость</span><b>${totalDur > 0 && bytes > 0 ? plSpeedText(bytes / 1048576 / totalDur, bytes, totalDur) : plSpeedText(0, bytes, totalDur)}</b></div>` : ''}
          ${jobKv}
          ${d.freeTb != null ? `<div class="plc-kv"><span>Свободно на D:</span><b>${String(d.freeTb).replace('.', ',')} ТБ</b></div>` : ''}
          ${r.detail && r.level && !replApproveHtml(r) ? `<div class="repl-detail repl-bad" style="color:var(--amber,#f59e0b)">${plEsc(r.detail)}</div>` : ''}
          <button onclick="replShowLogs()" class="pl-btn pl-btn-logs repl-logs-btn"><i class="ti ti-history" aria-hidden="true"></i> Логи</button>
          <div class="repl-note">настройка — окно на SRV274</div>
        </div>
      </div>
    </div>`;
}
// ===== Логи репликации в окне «Логи» карточки (REPL-LOG-V1, 26.10.2026) =====
// Данные: api.php?path=replication_log -> monitor_api /api/replication_log -> PC0306 item backup.repl.log
// (SRV274, D:\repl\repl_logs.ps1, раз в 10 мин). Портал только читает; полный лог robocopy — на SRV274 в D:\repl\logs.
let replLogData = null;
let replLastPlanData = null;
function replLogWhen(ts) {
  const m = /^(\d{4})(\d\d)(\d\d)_(\d\d)(\d\d)/.exec(ts || '');
  return m ? m[3] + '.' + m[2] + ' ' + m[4] + ':' + m[5] : String(ts || '');
}
function replLogRunState(run) {
  if (run.ok === true) return ['успешно', 'var(--green)'];
  if (run.ok === false) return ['ошибка', 'var(--red)'];
  return ['не завершён', 'var(--amber, #f59e0b)'];
}
// строки итога robocopy: «Файлов : всего скопировано пропущено несоотв. сбой дополн.», «Байт : …» (/BYTES)
function replLogJobNums(job) {
  const out = { files: null, copied: null, failed: null, bytes: null };
  (job.summary || []).forEach(l => {
    const m = /^\s*([^:\d]+?)\s*:\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*$/.exec(l);
    if (!m) return;
    const k = m[1].toLowerCase();
    if (/файл|files/.test(k)) { out.files = +m[2]; out.copied = +m[3]; out.failed = +m[6]; }
    else if (/байт|bytes/.test(k)) { out.bytes = +m[3]; }
  });
  return out;
}
// REPL-LOG-V2 (26.10.2026): подсветка лога репликации как у планов (plLogHighlight): зелёным — успех,
// оранжевым — замечания (выдержка, лишнее, выключенные задания), красным — ошибки. Вход — уже экранированный текст.
function replLogHighlight(escaped) {
  return String(escaped || '').split('\n').map(function (line) {
    if (/CANARY FAIL|CONFIG ERROR|AUTH ERROR|REFUSE|STOP-CRANE|retention error|move failed|source not found|copy ABORTED|(?:ОШИБКА|ERROR)\s+\d+\s+\(0x|ПРЕВЫШЕН ПРЕДЕЛ|Retry limit exceeded|overall_ok=False|\bok=False\b/i.test(line))
      return '<span class="pl-log-err">' + line + '</span>';
    if (/===\s*repl_pull .* start/.test(line)) return '<span class="pl-log-jobhead">' + line + '</span>';
    if (/overall_ok=True/.test(line)) return line.replace(/(=== done )(overall_ok=True)/, '$1<b class="pl-log-ok">$2</b>');
    if (/extras|moved to _deleted|purged|disabled in config|warn=True|in use|занят/i.test(line))
      return line.replace(/(warn=True)/, '<b class="pl-log-warn">$1</b>').replace(/^(.*)$/, '<span class="pl-log-warn">$1</span>');
    return line
      .replace(/\b(ok=True)\b/, '<b class="pl-log-ok">$1</b>')
      .replace(/\b(ok=False)\b/, '<b class="pl-log-err">$1</b>')
      .replace(/\b(config ok|canary ok)\b/, '<b class="pl-log-ok">$1</b>')
      .replace(/(\bjob [A-Za-z0-9_-]+:)/, '<span class="pl-log-info">$1</span>');
  }).join('\n');
}
// итог robocopy: строки «Волков/Файлов» с ненулевым «СБОЙ» — красным, шапку таблицы — серым
function replSumHighlight(escaped) {
  return String(escaped || '').split('\n').map(function (line) {
    const m = /^\s*[^:\d]+:\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*$/.exec(line);
    if (m && Number(m[5]) > 0 && !/байт|bytes/i.test(line)) return '<span class="pl-log-err">' + line + '</span>';
    if (/Всего|Total/.test(line) && /Скопировано|Copied/.test(line)) return '<span class="pl-log-runhead">' + line + '</span>';
    if (/(?:ОШИБКА|ERROR)\s+\d+\s+\(0x/.test(line)) return '<span class="pl-log-err">' + line + '</span>';
    return line;
  }).join('\n');
}
// ход прогона: строки лога агента -> шаги (иконка, время, текст); незнакомые строки — как есть, серым
function replFmtDur(s) {
  s = Number(String(s).replace(/[\s\u00a0\u202f]/g, '').replace(',', '.')) || 0;
  if (s < 1) return 'меньше секунды';
  if (s < 60) return Math.round(s) + ' с';
  return Math.floor(s / 60) + ' мин ' + Math.round(s % 60) + ' с';
}
function replLogSteps(run) {
  const dry = run.mode === 'DRY';
  const rows = [];
  const add = (t, kind, html) => rows.push(`<div class="repl-step ${kind}"><span class="repl-step-ic">${kind === 'ok' ? '✓' : kind === 'err' ? '✕' : kind === 'warn' ? '!' : '·'}</span><span class="repl-step-t">${plEsc(t)}</span><span class="repl-step-x">${html}</span></div>`);
  (run.lines || []).forEach(l => {
    const m = /^(\d\d:\d\d)(?::\d\d)?\s+(.*)$/.exec(l); if (!m) return;
    const t = m[1], s = m[2]; let x;
    if ((x = /=== repl_pull v(\d+) start mode=(\w+)/.exec(s))) return add(t, 'info', `Старт, агент v${x[1]}${x[2] === 'DRY' ? ' — пробный прогон' : ''}`);
    if ((x = /^config ok: (\d+) jobs? \((.*)\)/.exec(s))) return add(t, 'ok', `Конфиг проверен: ${x[1]} ${plcJobsWord(+x[1])} (${plEsc(x[2])})`);
    if (/^connected /.test(s)) return add(t, 'ok', 'Подключение к SRV273 по прямой линии');
    if (/^canary ok/.test(s)) return add(t, 'ok', 'Контрольный файл на месте');
    if (/^disconnected /.test(s) || /: robocopy /.test(s)) return;
    if ((x = /^job ([\w-]+): exit=(\d+) ok=(\w+) warn=(\w+) errlines=(\d+) dur=([\d\s\u00a0\u202f.,]+)s bytes=(\d*) files=(\d*)\/(\d*)/.exec(s))) {  // REPL-LOG-V6: «1 660,4s» — разделитель тысяч
      const ok = x[3] === 'True', warn = x[4] === 'True', copied = +x[8] || 0, err = +x[5] || 0;
      const what = copied ? (dry ? 'к копированию ' : 'скопировано ') + copied.toLocaleString('ru-RU') + ' из ' + (+x[9] || 0).toLocaleString('ru-RU') + ' файлов · ' + plcFmtBytes(+x[7]) : 'без изменений, файлов ' + (+x[9] || 0).toLocaleString('ru-RU');
      return add(t, !ok ? 'err' : (warn ? 'warn' : 'ok'), `<b>${plEsc(x[1])}</b> — ${plEsc(what)} · ${plEsc(replFmtDur(x[6]))}${err ? ' · ошибок ' + err : ''}`);
    }
    if ((x = /^job ([\w-]+): extras (\d+) files ([\d.,]+) GB \(([\d.,]+)% of source files\), keep (\d+) days/.exec(s)))
      return add(t, 'warn', `<b>${plEsc(x[1])}</b> — на SRV274 есть лишнее (удалено на SRV273): ${(+x[2]).toLocaleString('ru-RU')} файлов, ${plEsc(x[3])} ГБ · ${+x[5] > 0 ? 'хранится ' + x[5] + ' дн.' : 'хранится всегда'}`);
    if ((x = /^job ([\w-]+): moved to _deleted (\d+) items, failed (\d+)/.exec(s))) return add(t, +x[3] ? 'err' : 'warn', `<b>${plEsc(x[1])}</b> — в выдержку перенесено ${x[2]}${+x[3] ? ', не удалось ' + x[3] : ''}`);
    if ((x = /^job ([\w-]+): purged (\S+)/.exec(s))) return add(t, 'info', `<b>${plEsc(x[1])}</b> — выдержка ${plEsc(x[2])} стёрта по сроку`);
    if ((x = /^job ([\w-]+): disabled in config/.exec(s))) return add(t, 'warn', `<b>${plEsc(x[1])}</b> — выключено, пропущено`);
    if ((x = /^job ([\w-]+): STOP-CRANE/.exec(s))) return add(t, 'err', `<b>${plEsc(x[1])}</b> — стоп-кран: лишнего слишком много, ничего не перенесено`);
    if ((x = /=== done overall_ok=(\w+)/.exec(s))) return add(t, x[1] === 'True' ? 'ok' : 'err', x[1] === 'True' ? '<b>Готово — успешно</b>' : '<b>Готово — с ошибками</b>');
    if (/ERROR|FAIL|REFUSE|ABORTED|not found|failed/i.test(s)) return add(t, 'err', plEsc(s));
    add(t, 'info', `<span class="repl-step-raw">${plEsc(s)}</span>`);
  });
  if (!rows.length) return '<div class="empty-hint">В логе нет шагов</div>';
  if (run.ok == null) rows.push('<div class="repl-step warn"><span class="repl-step-ic">…</span><span class="repl-step-t"></span><span class="repl-step-x">прогон не завершён или ещё идёт</span></div>');
  return `<div class="repl-steps">${rows.join('')}</div>`;
}
// итог robocopy одного задания — ровная таблица; объём — в ГБ/ТБ, «Сбой» больше нуля — красным
function replSumTable(job, dry) {
  const rows = {};
  (job.summary || []).forEach(l => {
    const m = /^\s*([^:\d]+?)\s*:\s*(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s+(\d+)\s*$/.exec(l);
    if (!m) return;
    const k = m[1].toLowerCase(), v = m.slice(2).map(Number);
    if (/катал|dirs/.test(k)) rows.d = v; else if (/файл|files/.test(k)) rows.f = v; else if (/байт|bytes/.test(k)) rows.b = v;
  });
  if (!rows.f) return '';
  const n = x => Number(x).toLocaleString('ru-RU');
  const cell = (v, i, fmt) => `<td class="${i === 4 && v > 0 ? 'pl-log-err' : (i === 1 && v > 0 ? 'pl-log-ok' : '')}">${fmt(v)}</td>`;
  const tr = (name, v, fmt) => v ? `<tr><th>${name}</th>${v.map((x, i) => cell(x, i, fmt)).join('')}</tr>` : '';
  return `<div class="repl-sum-job">${plEsc(job.name)}</div><table class="repl-sum-tbl"><thead><tr><th></th><th>Всего</th><th>${dry ? 'К копированию' : 'Скопировано'}</th><th>Пропущено</th><th>Несоотв.</th><th>Сбой</th><th>Лишнее</th></tr></thead><tbody>`
    + tr('Папки', rows.d, n) + tr('Файлы', rows.f, n) + tr('Объём', rows.b, x => x ? plcFmtBytes(x) : '0') + `</tbody></table>`;
}
function replLogBodyHtml(i) {
  const d = replLogData || {};
  const runs = Array.isArray(d.runs) ? d.runs : [];
  if (!runs.length) return `<div class="empty-hint">${plEsc(d.detail || 'Каримов пока нет — первый сбор через 10 минут после установки')}</div>`;
  const run = runs[i] || runs[0];
  const jobs = Array.isArray(run.jobs) ? run.jobs : [];
  const errs = [];
  jobs.forEach(j => (j.errors || []).forEach(e => errs.push(j.name + ': ' + e)));
  const errTotal = jobs.reduce((a, j) => a + (Number(j.errors_total) || 0), 0);
  const errHtml = errs.length
    ? `<div class="repl-log-errs"><b>Ошибки копирования: ${errTotal}</b>${errs.map(e => `<div>${plEsc(e)}</div>`).join('')}${errTotal > errs.length ? `<div>… ещё ${errTotal - errs.length} — в полном логе на SRV274</div>` : ''}</div>` : '';
  const cfg = replLastPlanData && replLastPlanData.r && replLastPlanData.r.config;
  const tiles = jobs.map(j => {
    const n = replLogJobNums(j);
    const bad = (Number(j.errors_total) || 0) > 0 || (n.failed || 0) > 0;
    const verb = run.mode === 'DRY' ? 'к копированию ' : 'скопировано ';
    const txt = n.files == null ? 'нет итога robocopy'
      : (n.copied ? verb + n.copied.toLocaleString('ru-RU') + (n.bytes ? ' · ' + plcFmtBytes(n.bytes) : '') : 'без изменений') + ((Number(j.errors_total) || 0) ? ' · ошибок ' + j.errors_total : '');
    const cls = n.files == null ? 'pl-log-warn' : (bad ? 'pl-log-err' : 'pl-log-ok');
    return `<div class="repl-log-tile"><span>${plEsc(j.name)}</span><b class="${cls}">${plEsc(txt)}</b>${n.files != null ? `<small>всего файлов ${n.files.toLocaleString('ru-RU')}</small>` : ''}</div>`;
  });
  if (cfg && Array.isArray(cfg.jobs)) {
    const keep = cfg.jobs.filter(j => j.enabled !== false).map(j => `<div class="repl-kv"><span>${plEsc(j.name)}</span><b>${Number(j.keep_deleted_days) > 0 ? j.keep_deleted_days + ' дн.' : 'хранится всегда'}</b></div>`);
    tiles.push(`<div class="repl-log-tile"><span>Удалённое на SRV273</span>${keep.join('') || '<b>—</b>'}</div>`);
  }
  // REPL-LOG-V3: ход прогона — шагами понятным языком; таблица итога robocopy ровными колонками;
  // сырой лог агента — свёрнутым внизу (для разбора, а не для чтения каждый день).
  const sums = jobs.map(j => replSumTable(j, run.mode === 'DRY')).filter(Boolean).join('');
  const got = d.collected ? replPlanWhen(d.collected) : '';
  const st = replLogRunState(run);
  return `${errHtml}<div class="repl-log-tiles">${tiles.join('')}</div>`
    + `<div class="repl-sec-title">Ход прогона <span class="repl-sec-sub">${plEsc(replLogWhen(run.ts))} · <b class="${run.ok === true ? 'pl-log-ok' : (run.ok === false ? 'pl-log-err' : 'pl-log-warn')}">${plEsc(st[0])}</b>${run.mode === 'DRY' ? ' · пробный, ничего не копировалось' : ''}</span></div>`
    + replLogSteps(run)
    + (sums ? `<div class="repl-sec-title">Итог robocopy</div>${sums}` : '')
    + `<details class="repl-log-sum"><summary>Полный лог агента</summary><pre class="pl-log-pre">${replLogHighlight(plEsc((run.lines || []).join('\n')))}</pre></details>`
    + `<div class="repl-log-foot">Обновляется раз в 10 минут${got ? ' · собрано ' + got : ''} · полный лог robocopy — на SRV274 в D:\\repl\\logs</div>`;
}
function replLogSelect(i) {
  const body = document.getElementById('replLogsBody');
  if (body) body.innerHTML = replLogBodyHtml(Number(i) || 0);
}
function replLogDownload() {
  // REPL-LOG-V4 (26.10.2026): та же последовательность, что у plDownloadCombinedLog (у планов скачивание работает),
  // массивы проверяются явно, при сбое — сообщение, а не тишина
  try {
    const d = replLogData || {};
    const sel = document.getElementById('replLogsSel');
    const runs = Array.isArray(d.runs) ? d.runs : [];
    const run = runs[sel ? Number(sel.value) || 0 : 0];
    if (!run) { alert('Нет прогона для скачивания'); return; }
    const arr = x => Array.isArray(x) ? x : (x == null ? [] : [String(x)]);
    let t = 'Репликация SRV273 -> SRV274, прогон ' + run.ts + ' (' + (run.mode === 'DRY' ? 'пробный' : 'боевой') + ', ' + replLogRunState(run)[0] + ')\n\n' + arr(run.lines).join('\n') + '\n';
    arr(run.jobs).forEach(j => {
      t += '\n=== ' + (j && j.name) + ' — итог robocopy ===\n' + arr(j && j.summary).join('\n') + '\n';
      if (arr(j && j.errors).length) t += '\nОшибки:\n' + arr(j.errors).join('\n') + '\n';
    });
    const blob = new Blob(['﻿' + t.replace(/\n/g, '\r\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'replication_log_' + String(run.ts).replace(/[^0-9_]/g, '') + '.txt';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    // REPL-LOG-V5: приложение не показывает панель загрузок — подтверждаем сами: кнопка «Скачано» + строка с именем файла
    const btn = document.getElementById('replLogsDl');
    if (btn) {
      btn.innerHTML = '<i class="ti ti-check" aria-hidden="true"></i> Скачано';
      btn.classList.add('repl-dl-done');
      clearTimeout(btn._t);
      btn._t = setTimeout(() => { btn.innerHTML = '<i class="ti ti-download" aria-hidden="true"></i> Скачать'; btn.classList.remove('repl-dl-done'); }, 4000);
    }
    const body = document.getElementById('replLogsBody');
    if (body) {
      let note = document.getElementById('replLogsDlNote');
      if (!note) { note = document.createElement('div'); note.id = 'replLogsDlNote'; note.className = 'repl-dl-note'; body.insertBefore(note, body.firstChild); }
      note.innerHTML = '<i class="ti ti-circle-check" aria-hidden="true"></i> Лог сохранён: <b>' + plEsc(a.download) + '</b> — в папке «Загрузки»';
      clearTimeout(note._t); note._t = setTimeout(() => note.remove(), 8000);
    }
  } catch (e) {
    alert('Не удалось скачать лог: ' + (e && e.message ? e.message : e));
  }
}
function replCloseLogs() { const m = document.getElementById('replLogsModal'); if (m) m.style.display = 'none'; }
async function replShowLogs() {
  let modal = document.getElementById('replLogsModal');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'replLogsModal';
    modal.className = 'pl-modal-overlay';
    document.body.appendChild(modal);
  }
  modal.innerHTML = `
    <div class="pl-modal repl-log-modal">
      <div class="pl-modal-head">
        <div class="pl-modal-title"><i class="ti ti-history" aria-hidden="true"></i> Лог репликации SRV273 → SRV274</div>
        <div class="repl-log-tools">
          <select id="replLogsSel" onchange="replLogSelect(this.value)"></select>
          <button class="pl-btn pl-btn-logs repl-dl-btn" id="replLogsDl" onclick="replLogDownload()" title="Сохранить лог выбранного прогона в .txt (папка «Загрузки»)"><i class="ti ti-download" aria-hidden="true"></i> Скачать</button>
          <button class="pl-modal-close" aria-label="Закрыть" onclick="replCloseLogs()"><i class="ti ti-x" aria-hidden="true"></i></button>
        </div>
      </div>
      <div class="pl-modal-body repl-log-body" id="replLogsBody"><div class="empty-hint">Загрузка…</div></div>
    </div>`;
  modal.style.display = 'flex';
  modal.onclick = (e) => { if (e.target === modal) replCloseLogs(); };
  try {
    const x = await fetch('api.php?path=replication_log', { cache: 'no-store' });
    replLogData = x.ok ? await x.json() : { runs: [], detail: 'портал не получил логи (HTTP ' + x.status + ')' };
  } catch (e) { replLogData = { runs: [], detail: 'портал не получил логи' }; }
  const runs = (replLogData && replLogData.runs) || [];
  const sel = document.getElementById('replLogsSel');
  if (sel) {
    sel.innerHTML = runs.map((r, i) => `<option value="${i}">${plEsc(replLogWhen(r.ts) + ' — ' + replLogRunState(r)[0] + (r.mode === 'DRY' ? ', пробный' : ''))}</option>`).join('');
    sel.style.display = runs.length ? '' : 'none';
  }
  replLogSelect(0);
}
async function replPlanAppend(box) {
  if (!box) return;
  const d = await replPlanData();
  replLastPlanData = d;
  const old = document.getElementById('replPlanCard');
  if (old) old.remove();
  box.insertAdjacentHTML('beforeend', replPlanCardHtml(d));
}

/* ===== PORTAL-COLORS v1 (07.12.2026): цвета графиков Chart.js по ОФОРМЛЕНИЕ_цвета.md §1 =====
   Только цвета: перед каждой отрисовкой графика прежние цвета (#22c55e/#f59e0b/#ef4444 по смыслу, синий #3b82f6,
   подписи #9aa0ab, фон кольца #131b2e) заменяются цветами текущей темы. Данные и вид графиков не меняются.
   Откат — удалить блок до строки «PORTAL-COLORS v1 end». */
(function () {
  if (typeof Chart === 'undefined' || !Chart.register) return;
  var GRN = ['#22c55e', '#16a34a', '#54b054'], AMB = ['#f59e0b', '#d97706'], RED = ['#ef4444', '#dc2626'],
      BLU = ['#3b82f6', '#5b6cf0', '#818cf8'], TXT = ['#9aa0ab', '#6b7280', '#8b95a7'], CRD = ['#131b2e', '#111c30'];
  function isLight() { return document.documentElement.getAttribute('data-theme') === 'light'; }
  function pc(v, key) {
    if (typeof v !== 'string') return v;
    var s = v.toLowerCase().replace(/\s+/g, ''), L = isLight();
    if (GRN.indexOf(s) >= 0) return L ? '#16a34a' : '#22c55e';
    if (AMB.indexOf(s) >= 0) return L ? '#d97706' : '#f59e0b';
    if (RED.indexOf(s) >= 0) return L ? '#dc2626' : '#ef4444';
    if (BLU.indexOf(s) >= 0) return (key === 'borderColor' && !L) ? '#818cf8' : '#5b6cf0';
    if (TXT.indexOf(s) >= 0) return L ? '#6b7280' : '#8b95a7';
    if (CRD.indexOf(s) >= 0) return L ? '#ffffff' : '#111c30';
    var m = s.match(/^rgba\((?:59,130,246|91,108,240),([\d.]+)\)$/);
    if (m) return 'rgba(91,108,240,' + m[1] + ')';
    return v;
  }
  function walk(o, key, depth) {
    if (!o || depth > 6) return;
    if (Array.isArray(o)) {
      for (var i = 0; i < o.length; i++) {
        if (typeof o[i] === 'string') o[i] = pc(o[i], key);
        else if (o[i] && typeof o[i] === 'object') walk(o[i], key, depth + 1);
      }
      return;
    }
    if (typeof o !== 'object' || (typeof Element !== 'undefined' && o instanceof Element)) return;
    Object.keys(o).forEach(function (k) {
      if (k === 'data' || k === 'labels') return;
      var v = o[k];
      if (typeof v === 'string') o[k] = pc(v, k);
      else if (v && typeof v === 'object') walk(v, k, depth + 1);
    });
  }
  Chart.register({
    id: 'portalColors',
    beforeUpdate: function (ch) {
      try {
        ((ch.config.data && ch.config.data.datasets) || []).forEach(function (ds) { walk(ds, '', 1); });
        if (ch.config.options) walk(ch.config.options, '', 0);
      } catch (e) {}
    }
  });
})();
/* ===== PORTAL-COLORS v1 end ===== */
