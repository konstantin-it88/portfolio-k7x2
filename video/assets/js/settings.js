/* ============ СТРАНИЦА «НАСТРОЙКИ» ============ */

function loadSettingsPage(){
    // список грузится при раскрытии панели (toggleShopsPanel)
}

/* --- управление подразделениями --- */

function loadShopsAdmin(){
    const box = document.getElementById("shopsAdminList");
    if(!box) return;
    box.innerHTML = `<div class="empty-note">Загрузка...</div>`;

    fetch("camera.php?path=shops", {cache:"no-store"})
        .then(r => r.json())
        .then(d => {
            const shops = d.shops || [];
            if(shops.length === 0){
                box.innerHTML = `<div class="empty-note">Подразделений пока нет</div>`;
                return;
            }
            let html = "";
            shops.forEach(s => {
                html += `
                    <div class="shop-admin-row">
                        <div class="shop-admin-name">
                            <span>${escapeHtml(s.name)}</span>
                            <span class="shop-admin-count">${s.cameras} камер</span>
                        </div>
                        <div class="shop-admin-actions">
                            <button class="card-btn" onclick="renameShopPrompt('${escapeHtml(s.name).replace(/'/g,"\\\\'")}')"><i class="ti ti-edit"></i></button>
                            <button class="card-btn danger" onclick="deleteShopConfirm(${s.id}, '${escapeHtml(s.name).replace(/'/g,"\\\\'")}', ${s.cameras})"><i class="ti ti-trash"></i></button>
                        </div>
                    </div>
                `;
            });
            box.innerHTML = html;
        })
        .catch(err => { box.innerHTML = `<div class="empty-note">Ошибка загрузки: ${escapeHtml(err.message)}</div>`; });
}

function addShopPrompt(){
    const input = document.getElementById("newShopInput");
    if(!input) return;
    const name = input.value.trim();
    if(!name){ toast("Введите название"); return; }
    const fd = new FormData();
    fd.append("name", name);
    fetch("camera.php?path=shops", {method:"POST", body:fd})
        .then(r => r.json().then(j => ({ok:r.ok, j})))
        .then(res => {
            if(res.ok && res.j.ok){ toast("Подразделение добавлено"); input.value=""; loadShopsAdmin(); }
            else { toast(res.j.detail || "Ошибка"); }
        })
        .catch(() => toast("Ошибка"));
}

function renameShopPrompt(oldName){
    const newName = prompt("Новое название подразделения:", oldName);
    if(newName === null) return;
    const trimmed = newName.trim();
    if(!trimmed || trimmed === oldName) return;
    const fd = new FormData();
    fd.append("old", oldName);
    fd.append("new", trimmed);
    fetch("camera.php?path=shops/rename", {method:"POST", body:fd})
        .then(r => r.json().then(j => ({ok:r.ok, j})))
        .then(res => {
            if(res.ok && res.j.ok){ toast("Переименовано"); loadShopsAdmin(); }
            else { toast(res.j.detail || "Ошибка"); }
        })
        .catch(() => toast("Ошибка"));
}

function deleteShopConfirm(id, name, used){
    let msg = `Удалить подразделение «${name}»?`;
    if(used > 0){
        msg += `\n\nОно назначено ${used} камерам. При удалении у этих камер подразделение будет очищено.`;
    }
    if(!confirm(msg)) return;
    // force через path (camera.php не пробрасывает query)
    const url = "camera.php?path=shops/" + id + (used > 0 ? "/force" : "");
    fetch(url, {method:"DELETE"})
        .then(r => r.json().then(j => ({ok:r.ok, j})))
        .then(res => {
            if(res.j.ok){ toast("Удалено"); loadShopsAdmin(); }
            else { toast(res.j.detail || "Ошибка"); }
        })
        .catch(() => toast("Ошибка"));
}

/* --- сворачивание панели подразделений --- */
var shopsPanelLoaded = false;
function toggleShopsPanel(){
    var panel = document.getElementById("shopsPanel");
    var icon = document.getElementById("shopsToggleIcon");
    var btn = document.getElementById("shopsToggleBtn");
    if(!panel) return;
    var isOpen = panel.style.display !== "none";
    if(isOpen){
        panel.style.display = "none";
        if(icon) icon.classList.remove("open");
        if(btn) btn.classList.remove("open");
    } else {
        panel.style.display = "block";
        if(icon) icon.classList.add("open");
        if(btn) btn.classList.add("open");
        if(!shopsPanelLoaded){
            loadShopsAdmin();
            shopsPanelLoaded = true;
        }
    }
}

/* --- Управление пользователями (LDAP-доступ) --- */
var usersPanelLoaded = false;
function toggleUsersPanel(){
    var panel = document.getElementById("usersPanel");
    var icon = document.getElementById("usersToggleIcon");
    var btn = document.getElementById("usersToggleBtn");
    if(!panel) return;
    var isOpen = panel.style.display !== "none";
    if(isOpen){
        panel.style.display = "none";
        if(icon) icon.classList.remove("open");
        if(btn) btn.classList.remove("open");
    } else {
        panel.style.display = "block";
        if(icon) icon.classList.add("open");
        if(btn) btn.classList.add("open");
        if(!usersPanelLoaded){
            loadUsersAdmin();
            usersPanelLoaded = true;
        }
    }
}

// Поиск логина в AD больше не используется (поле ввода убрано).
function onUserLoginBlur(){
    if (true) return;
    var input = document.getElementById("newUserLogin");
    var box = document.getElementById("newUserFoundName");
    var login = input ? input.value.trim() : "";
    if(!login || !box) { if(box) box.style.display = "none"; return; }
    box.style.display = "block";
    box.style.color = "var(--muted)";
    box.textContent = "Поиск в AD...";
    fetch("users_api.php?action=find&login=" + encodeURIComponent(login))
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d.success && d.found){
                box.style.color = "var(--green)";
                box.innerHTML = '<i class="ti ti-circle-check"></i> Найден: ' + escapeHtml(d.display_name);
            } else {
                box.style.color = "var(--red)";
                box.innerHTML = '<i class="ti ti-alert-circle"></i> Пользователь не найден в домене';
            }
        })
        .catch(function(){ box.style.display = "none"; });
}

function loadUsersAdmin(){
    var box = document.getElementById("usersAdminList");
    if(!box) return;
    box.innerHTML = '<div class="empty-note">Загрузка...</div>';
    fetch("users_api.php?action=list")
        .then(function(r){ return r.json(); })
        .then(function(d){
            var users = d.users || [];
            if(users.length === 0){
                box.innerHTML = '<div class="empty-note">В группе VideoMonitor никого нет</div>';
                return;
            }
            var html = "";
            users.forEach(function(u){
                var role = u.role || "viewer";
                html += '<div class="settings-row">';
                html += '  <div>';
                html += '    <div class="settings-row-name">' + escapeHtml(u.display_name) + '</div>';
                html += '    <div class="settings-row-sub">' + escapeHtml(u.login) + '</div>';
                html += '  </div>';
                html += '  <div style="display:flex;align-items:center;gap:8px;">';
                html += '    <select class="role-select" data-login="' + escapeHtml(u.login) + '" data-name="' + escapeHtml(u.display_name) + '" data-current-role="' + role + '" onchange="toggleRoleApplyBtn(this)">';
                html += '      <option value="admin"' + (role==="admin"?" selected":"") + '>Полный</option>';
                html += '      <option value="viewer"' + (role==="viewer"?" selected":"") + '>Просмотр</option>';
                html += '    </select>';
                html += '    <button class="icon-btn role-apply-btn" style="display:none" title="Применить роль" onclick="applyRoleClick(this)"><i class="ti ti-check"></i></button>';
                html += '  </div>';
                html += '</div>';
            });
            box.innerHTML = html;
        })
        .catch(function(){
            box.innerHTML = '<div class="empty-note">Ошибка загрузки списка</div>';
        });
}

// Добавление пользователей убрано: состав ведётся в AD-группе VideoMonitor.
function addUserPrompt(){
    toast("Пользователи добавляются в доменную группу VideoMonitor");
    if (false) {
    var fd = new FormData();
    fd.append("action", "add");
    fd.append("login", login);
    fetch("users_api.php?action=add", {method:"POST", body:fd})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d.success){
                toast("Пользователь добавлен");
                if(input) input.value = "";
                var box = document.getElementById("newUserFoundName");
                if(box) box.style.display = "none";
                loadUsersAdmin();
            } else {
                toast(d.error || "Ошибка добавления");
            }
        })
        .catch(function(){ toast("Ошибка добавления"); });
    }
}

// Удаление пользователей убрано: состав ведётся в AD-группе VideoMonitor.
function removeUserPrompt(id, name){
    toast("Пользователи убираются из доменной группы VideoMonitor");
    if (false) {
    var fd = new FormData();
    fd.append("action", "remove");
    fd.append("id", id);
    fetch("users_api.php?action=remove", {method:"POST", body:fd})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d.success){
                toast("Пользователь удалён");
                loadUsersAdmin();
            } else {
                toast(d.error || "Ошибка удаления");
            }
        })
        .catch(function(){ toast("Ошибка удаления"); });
    }
}

function toggleRoleApplyBtn(sel){
    var wrap = sel.parentElement;
    var btn = wrap ? wrap.querySelector(".role-apply-btn") : null;
    if(!btn) return;
    var changed = sel.value !== sel.getAttribute("data-current-role");
    btn.style.display = changed ? "inline-flex" : "none";
}

function applyRoleClick(btn){
    var wrap = btn.parentElement;
    var sel = wrap ? wrap.querySelector(".role-select") : null;
    if(!sel) return;
    btn.disabled = true;
    onUserRoleChange(sel.getAttribute("data-login"), sel.getAttribute("data-name"), sel.value, sel, btn);
}

function onUserRoleChange(login, name, role, sel, btn){
    var fd = new FormData();
    fd.append("action", "set_role");
    fd.append("login", login);
    fd.append("display_name", name || "");
    fd.append("role", role);
    fetch("users_api.php?action=set_role", {method:"POST", body:fd})
        .then(function(r){ return r.json(); })
        .then(function(d){
            if(d.success){
                toast("Роль обновлена");
                if(sel) sel.setAttribute("data-current-role", role);
                if(btn){ btn.style.display = "none"; btn.disabled = false; }
            } else {
                toast(d.error || "Ошибка изменения роли");
                if(btn) btn.disabled = false;
                loadUsersAdmin();
            }
        })
        .catch(function(){
            toast("Ошибка изменения роли");
            if(btn) btn.disabled = false;
        });
}


/* ============================================================
   Список пользователей — вариант B (таблица с бейджами), 02.09.2026.
   Объявлено ПОСЛЕ прежней loadUsersAdmin и переопределяет её: старый
   код не трогаем, чтобы правка была минимальной и обратимой.
   Стили держим здесь же — отдельного css-блока под этот список нет.
   ============================================================ */
var umUsers = [];

function umStyles(){
    if (document.getElementById("um-styles")) return;
    var s = document.createElement("style");
    s.id = "um-styles";
    s.textContent =
      ".um-tbl{width:100%;border-collapse:collapse;font-size:13px}" +
      ".um-tbl th{text-align:left;font-size:10px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);font-weight:600;padding:0 10px 10px}" +
      ".um-tbl td{padding:10px;border-top:1px solid var(--border);vertical-align:middle}" +
      ".um-tbl tr:hover td{background:rgba(255,255,255,.02)}" +
      ".um-nm{font-weight:600;color:var(--text)}" +
      ".um-lg{color:var(--muted);font-size:12px}" +
      ".um-badge{display:inline-flex;align-items:center;gap:6px;font-size:11.5px;font-weight:600;padding:3px 10px;border-radius:20px;white-space:nowrap}" +
      ".um-badge.full{background:rgba(91,108,249,.16);color:#93a1ff;border:1px solid rgba(91,108,249,.35)}" +
      ".um-badge.view{background:rgba(122,138,163,.14);color:var(--muted);border:1px solid rgba(122,138,163,.30)}" +
      ".um-act{text-align:right;white-space:nowrap}" +
      ".um-link{background:none;border:0;color:var(--blue,#5b6cf9);font-size:12px;cursor:pointer;padding:4px 7px;border-radius:6px}" +
      ".um-link:hover{background:rgba(91,108,249,.12)}" +
      ".um-link.muted{color:var(--muted)}" +
      ".um-sel{background:var(--panel-soft,#1a2438);border:1px solid var(--border);border-radius:7px;color:var(--text);font-size:12px;padding:5px 8px}" +
      ".um-only-sm{display:none}" +
      "@media(max-width:640px){.um-hide-sm{display:none}.um-only-sm{display:block}}";
    document.head.appendChild(s);
}

function umBadge(role){
    return role === "admin"
        ? '<span class="um-badge full">Полный</span>'
        : '<span class="um-badge view">Просмотр</span>';
}

function loadUsersAdmin(){
    var box = document.getElementById("usersAdminList");
    if (!box) return;
    umStyles();
    box.innerHTML = '<div class="empty-note">Загрузка...</div>';
    fetch("users_api.php?action=list")
        .then(function(r){ return r.json(); })
        .then(function(d){
            umUsers = d.users || [];
            if (!umUsers.length){
                box.innerHTML = '<div class="empty-note">В группе VideoMonitor никого нет</div>';
                return;
            }
            var full = 0;
            umUsers.forEach(function(u){
                u.role = u.role || "viewer";
                if (u.role === "admin") full++;
            });
            var h = '<table class="um-tbl"><thead><tr>'
                  + '<th>Сотрудник</th><th class="um-hide-sm">Логин</th><th>Роль</th><th></th>'
                  + '</tr></thead><tbody>';
            umUsers.forEach(function(u, i){
                h += '<tr id="um-row-' + i + '">'
                   + '<td><div class="um-nm">' + escapeHtml(u.display_name) + '</div>'
                   + '<div class="um-lg um-only-sm">' + escapeHtml(u.login) + '</div></td>'
                   + '<td class="um-lg um-hide-sm">' + escapeHtml(u.login) + '</td>'
                   + '<td id="um-role-' + i + '">' + umBadge(u.role) + '</td>'
                   + '<td class="um-act" id="um-act-' + i + '">'
                   + '<button class="um-link" onclick="umEdit(' + i + ')">изменить</button></td>'
                   + '</tr>';
            });
            h += '</tbody></table>';
            h += '<div class="panel-sub" style="font-size:12px;color:var(--muted);margin:12px 2px 0;">'
               + 'Всего ' + umUsers.length + ' · полный доступ у ' + full + '</div>';
            box.innerHTML = h;
        })
        .catch(function(){
            box.innerHTML = '<div class="empty-note">Ошибка загрузки списка</div>';
        });
}

function umEdit(i){
    var u = umUsers[i];
    var cell = document.getElementById("um-role-" + i);
    var act = document.getElementById("um-act-" + i);
    if (!u || !cell || !act) return;
    cell.innerHTML = '<select class="um-sel" id="um-input-' + i + '">'
        + '<option value="admin"' + (u.role === "admin" ? " selected" : "") + '>Полный</option>'
        + '<option value="viewer"' + (u.role === "viewer" ? " selected" : "") + '>Просмотр</option>'
        + '</select>';
    act.innerHTML = '<button class="um-link" onclick="umSave(' + i + ')">сохранить</button>'
        + '<button class="um-link muted" onclick="umCancel(' + i + ')">отмена</button>';
}

function umCancel(i){
    var cell = document.getElementById("um-role-" + i);
    var act = document.getElementById("um-act-" + i);
    if (!cell || !act || !umUsers[i]) return;
    cell.innerHTML = umBadge(umUsers[i].role);
    act.innerHTML = '<button class="um-link" onclick="umEdit(' + i + ')">изменить</button>';
}

function umSave(i){
    var u = umUsers[i];
    var sel = document.getElementById("um-input-" + i);
    if (!u || !sel) return;
    var role = sel.value;
    if (role === u.role) { umCancel(i); return; }
    var act = document.getElementById("um-act-" + i);
    if (act) act.innerHTML = '<span class="um-lg">сохраняю…</span>';
    var fd = new FormData();
    fd.append("action", "set_role");
    fd.append("login", u.login);
    fd.append("display_name", u.display_name || "");
    fd.append("role", role);
    fetch("users_api.php?action=set_role", { method: "POST", body: fd })
        .then(function(r){ return r.json(); })
        .then(function(d){
            if (d.success){
                u.role = role;
                toast("Роль обновлена");
                loadUsersAdmin();
            } else {
                toast(d.error || "Ошибка изменения роли");
                umCancel(i);
            }
        })
        .catch(function(){ toast("Ошибка изменения роли"); umCancel(i); });
}
