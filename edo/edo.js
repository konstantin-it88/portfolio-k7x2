/* Строки таблиц кликабельны; кнопки с data-confirm показывают окно подтверждения; поиск сотрудников (.cb) */
(function () {
  var ov = null;
  function kd(e) { if (e.key === 'Escape') close(); }
  function close() { if (ov) { ov.remove(); ov = null; document.removeEventListener('keydown', kd); } }
  function ask(text, ok, fn) {
    close();
    ov = document.createElement('div'); ov.className = 'ov';
    ov.innerHTML = '<div class="dlg" role="dialog" aria-modal="true"><p></p><div class="dlg-btns">' +
      '<button type="button" class="btn sec" data-x>Отмена</button><button type="button" class="btn" data-ok></button></div></div>';
    ov.querySelector('p').textContent = text;
    var b = ov.querySelector('[data-ok]'); b.textContent = ok || 'Подтвердить';
    ov.addEventListener('click', function (e) { if (e.target === ov || e.target.hasAttribute('data-x')) close(); });
    b.addEventListener('click', function () { close(); fn(); });
    document.body.appendChild(ov); document.addEventListener('keydown', kd); b.focus();
  }
  function need(input, msg) {
    input.setCustomValidity(msg); input.reportValidity();
    input.addEventListener('input', function () { input.setCustomValidity(''); }, { once: true });
  }
  document.addEventListener('click', function (e) {
    var r = e.target.closest('tr.row');
    if (r && !e.target.closest('a')) { location.href = r.dataset.href; return; }
    var b = e.target.closest('[data-confirm]'); if (!b) return;
    var f = b.form; e.preventDefault();
    if (f && !f.reportValidity()) return;
    if (b.dataset.require && f) {
      var q = f.elements[b.dataset.require];
      if (!q.value.trim()) { need(q, 'Заполните это поле'); return; }
    }
    var cbx = f && f.querySelector('.cb');
    if (cbx && !cbx.querySelector('input[type=hidden]').value) {
      need(cbx.querySelector('input[type=text]'), 'Выберите сотрудника из списка'); return;
    }
    var t = b.dataset.confirm, d = f && f.elements.direction;
    if (d && d.value === 'out' && b.dataset.confirmOut) t = b.dataset.confirmOut;
    var n = f && f.elements.reg_number; t = t.replace('{num}', n ? n.value : '');
    var rs = f && f.elements.role; if (rs && rs.options) t = t.replace('{role}', rs.options[rs.selectedIndex].text);
    ask(t, b.dataset.ok, function () { f.requestSubmit(b); });
  });

  /* Поиск сотрудников: недавно выбранные первыми */
  document.querySelectorAll('.cb').forEach(function (cb) {
    var inp = cb.querySelector('input[type=text]'), hid = cb.querySelector('input[type=hidden]'),
        list = cb.querySelector('.cbl'), tm = null;
    function group(t) { var d = document.createElement('div'); d.className = 'h'; d.textContent = t; return d; }
    function opt(u) {
      var d = document.createElement('div'); d.appendChild(document.createTextNode(u.name));
      if (u.dept) { var s = document.createElement('small'); s.textContent = u.dept; d.appendChild(s); }
      d.addEventListener('mousedown', function (e) {
        e.preventDefault(); inp.value = u.name; hid.value = u.id; inp.setCustomValidity(''); list.hidden = true;
      });
      return d;
    }
    function render(res) {
      list.textContent = '';
      var rc = res.filter(function (r) { return r.recent; }), rest = res.filter(function (r) { return !r.recent; });
      if (rc.length) { list.appendChild(group('Недавно выбранные')); rc.forEach(function (u) { list.appendChild(opt(u)); }); }
      if (rest.length) { list.appendChild(group(rc.length ? 'Остальные сотрудники' : 'Сотрудники')); rest.forEach(function (u) { list.appendChild(opt(u)); }); }
      if (!res.length) list.appendChild(group('Никого не найдено'));
      list.hidden = false;
    }
    function load() {
      fetch(cb.dataset.url + '?q=' + encodeURIComponent(inp.value), { credentials: 'same-origin' })
        .then(function (r) { return r.json(); }).then(function (j) { render(j.results); }).catch(function () {});
    }
    inp.addEventListener('input', function () { hid.value = ''; clearTimeout(tm); tm = setTimeout(load, 200); });
    inp.addEventListener('focus', load);
    inp.addEventListener('blur', function () { setTimeout(function () { list.hidden = true; }, 150); });
    if (inp.form) inp.form.addEventListener('submit', function (e) {
      if (!hid.value) { e.preventDefault(); need(inp, 'Выберите сотрудника из списка'); }
    });
  });
})();

/* Кнопка «+» добавляет ещё одно поле для файла (регистрация и исполнение) */
(function () {
  document.querySelectorAll('.js-addfile').forEach(function (add) {
  var list = document.getElementById(add.dataset.list);
  if (!list) return;
  add.addEventListener('click', function () {
    var row = document.createElement('div'); row.className = 'filerow';
    row.innerHTML = '<input type="file" name="file"><button type="button" class="btn sec" title="Убрать этот файл" aria-label="Убрать этот файл">×</button>';
    row.querySelector('button').addEventListener('click', function () { row.remove(); });
    list.appendChild(row);
  });
  });
})();

/* v16: кнопка активна только при отметке (data-enable-by="id флажка"); смена дат после подсчёта прячет удаление */
(function () {
  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.type === 'checkbox' && t.id) {
      document.querySelectorAll('[data-enable-by="' + t.id + '"]').forEach(function (b) { b.disabled = !t.checked; });
    }
    if (t.hasAttribute && t.hasAttribute('data-recount')) {
      ['delpanel', 'pv'].forEach(function (id) { var el = document.getElementById(id); if (el) el.style.display = 'none'; });
      var w = document.querySelector('.cert-banner[style*="border-radius"]'); if (w) w.style.display = 'none';
      var b = document.getElementById('ddel'); if (b) b.disabled = true;
    }
  });
  window.addEventListener('pageshow', function () {           // «Назад» в браузере: флажок мог остаться — кнопка по флажку
    document.querySelectorAll('[data-enable-by]').forEach(function (b) {
      var c = document.getElementById(b.dataset.enableBy); b.disabled = !(c && c.checked);
    });
  });
})();

/* v17: быстрый выбор резолюции — в пустое поле вставляет, в заполненное дописывает через «. »;
   вариант «срок не нужен» очищает срок (прежняя дата запоминается и возвращается, если такой фразы в тексте больше нет) */
(function () {
  function hasNoDue(box, text) {
    var t = text.toLowerCase();
    return Array.prototype.some.call(box.querySelectorAll('.qpick[data-nodue]'), function (b) {
      return t.indexOf(b.dataset.text.toLowerCase()) >= 0;
    });
  }
  function sync(box) {
    var ta = document.getElementById(box.dataset.target), due = box.dataset.due && document.getElementById(box.dataset.due);
    if (!ta || !due) return;
    var free = hasNoDue(box, ta.value), was = box.dataset.free === '1', hint = box.querySelector('.qnodue');
    if (free === was) return;                      // меняем срок только в момент появления/исчезновения фразы — ручной ввод даты не трогаем
    box.dataset.free = free ? '1' : '';
    if (free && due.value) { due.dataset.prev = due.value; due.value = ''; }
    if (!free && !due.value && due.dataset.prev) { due.value = due.dataset.prev; }
    if (hint) hint.hidden = !free;
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.qpick'); if (!b) return;
    var box = b.closest('.qpicks'), ta = document.getElementById(box.dataset.target); if (!ta) return;
    var v = ta.value.replace(/\s+$/, ''), t = b.dataset.text;
    if (!v) ta.value = t;
    else ta.value = v + (/[.!?]$/.test(v) ? ' ' : '. ') + t;
    ta.focus(); sync(box);
  });
  document.addEventListener('input', function (e) {
    if (e.target.tagName !== 'TEXTAREA') return;
    document.querySelectorAll('.qpicks[data-target="' + e.target.id + '"]').forEach(sync);
  });
})();
