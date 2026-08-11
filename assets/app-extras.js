// ============================================================
// App extras: Login modal, User management, Activities editor,
//             Reports UI, Report history, AI report generation
// Bundled window functions used by app.js
// ============================================================

(function() {
  // Utility h() (mirror of app.js)
  function h(tag, attrs, ...children) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (k === 'class') el.className = v;
        else if (k === 'html') el.innerHTML = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
        else if (v === true) el.setAttribute(k, '');
        else if (v !== false && v != null) el.setAttribute(k, v);
      }
    }
    for (const c of children.flat()) {
      if (c == null || c === false) continue;
      if (typeof c === 'string' || typeof c === 'number') el.appendChild(document.createTextNode(c));
      else el.appendChild(c);
    }
    return el;
  }

  const MN_MONTHS_LONG = ['Нэгдүгээр сар','Хоёрдугаар сар','Гуравдугаар сар','Дөрөвдүгээр сар','Тавдугаар сар','Зургаадугаар сар','Долдугаар сар','Наймдугаар сар','Есдүгээр сар','Аравдугаар сар','Арван нэгдүгээр сар','Арван хоёрдугаар сар'];

  // ---------------- Modal helper ----------------
  function openModal(title, bodyBuilder, opts = {}) {
    const backdrop = h('div', { class: 'modal-backdrop', onclick: (e) => {
      if (e.target === backdrop) close();
    } });
    const modal = h('div', { class: 'modal ' + (opts.size || '') });
    const header = h('div', { class: 'modal-header' },
      h('h3', { class: 'modal-title' }, title),
      h('button', { class: 'modal-close', onclick: () => close() }, '✕')
    );
    const body = h('div', { class: 'modal-body' });
    modal.appendChild(header);
    modal.appendChild(body);
    backdrop.appendChild(modal);
    document.body.appendChild(backdrop);
    function close() { backdrop.remove(); }
    bodyBuilder(body, close);
    return { close, backdrop };
  }

  function toast(msg, type = 'success') {
    const t = h('div', { class: 'toast ' + type }, msg);
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10);
    setTimeout(() => {
      t.classList.remove('show');
      setTimeout(() => t.remove(), 300);
    }, 2600);
  }

  // ---------------- Login Modal ----------------
  function openLoginModal() {
    openModal('Нэвтрэх', (body, close) => {
      body.appendChild(h('p', { class: 'muted', style: { fontSize: '13px', margin: '0 0 16px' } },
        'Админ болон туслах админ нэвтрэн, үйл ажиллагаа болон тайланг засварлах боломжтой.'
      ));

      const form = h('form', { class: 'form', onsubmit: (e) => {
        e.preventDefault();
        const uname = form.querySelector('[name=username]').value.trim();
        const pwd = form.querySelector('[name=password]').value;
        const res = window.Auth.login(uname, pwd);
        if (!res.ok) {
          errBox.textContent = res.error;
          errBox.style.display = 'block';
          return;
        }
        toast('Тавтай морил, ' + res.user.displayName);
        close();
        window.__renderApp && window.__renderApp();
      } });

      form.appendChild(field('Хэрэглэгчийн нэр', h('input', { name: 'username', class: 'input', placeholder: 'admin эсвэл zaahzh', required: true, autofocus: true })));
      form.appendChild(field('Нууц үг', h('input', { name: 'password', class: 'input', type: 'password', placeholder: '••••••••', required: true })));

      const errBox = h('div', { class: 'form-error', style: { display: 'none' } });
      form.appendChild(errBox);

      form.appendChild(h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn', onclick: close }, 'Болих'),
        h('button', { type: 'submit', class: 'btn primary' }, 'Нэвтрэх')
      ));

      body.appendChild(form);

      body.appendChild(h('div', { class: 'demo-creds' },
        h('div', { class: 'demo-creds-title' }, 'Демо хэрэглэгчид'),
        h('div', {}, h('b', {}, 'Админ:'), ' admin / admin123'),
        h('div', {}, h('b', {}, 'Туслах админ:'), ' zaahzh / zaahzh123')
      ));
    }, { size: 'sm' });
  }

  function field(label, input, hint) {
    return h('div', { class: 'form-field' },
      h('label', { class: 'form-label' }, label),
      input,
      hint ? h('div', { class: 'form-hint' }, hint) : null
    );
  }

  // ---------------- Users Page ----------------
  function pageUsers() {
    const container = h('div', { class: 'content' });
    if (!window.Auth.isAdmin()) {
      container.appendChild(h('div', { class: 'empty-state' }, 'Танд энэ хуудсыг харах эрх байхгүй.'));
      return container;
    }

    container.appendChild(h('div', { class: 'page-header' },
      h('h1', { class: 'page-title' }, 'Хэрэглэгчийн удирдлага'),
      h('p', { class: 'page-desc' }, 'Админ болон туслах админ хэрэглэгчдийг үүсгэх, засварлах, устгах.')
    ));

    container.appendChild(h('div', { class: 'admin-toolbar' },
      h('button', { class: 'btn primary', onclick: () => openUserModal(null) },
        h('span', { html: window.Icons.plus }),
        'Шинэ хэрэглэгч нэмэх'
      )
    ));

    const users = window.Auth.loadUsers();
    const table = h('table', { class: 'data-table' });
    table.appendChild(h('thead', {},
      h('tr', {},
        h('th', {}, 'Дэлгэц нэр'),
        h('th', {}, 'Нэвтрэх нэр'),
        h('th', {}, 'Эрх'),
        h('th', {}, 'Үүсгэсэн огноо'),
        h('th', { style: { width: '160px' } }, 'Үйлдэл')
      )
    ));
    const tbody = h('tbody', {});
    for (const u of users) {
      tbody.appendChild(h('tr', {},
        h('td', {}, h('div', { style: { fontWeight: '600' } }, u.displayName)),
        h('td', {}, h('code', { class: 'inline-code' }, u.username)),
        h('td', {}, h('span', { class: 'role-badge ' + u.role }, u.role === 'admin' ? 'Админ' : 'Туслах админ')),
        h('td', { class: 'muted' }, new Date(u.createdAt).toLocaleDateString('mn-MN')),
        h('td', {},
          h('div', { class: 'row-actions' },
            h('button', { class: 'btn-icon', title: 'Засах', onclick: () => openUserModal(u) },
              h('span', { html: window.Icons.pencil })),
            u.id !== 'u_admin' ? h('button', { class: 'btn-icon danger', title: 'Устгах', onclick: () => confirmDeleteUser(u) },
              h('span', { html: window.Icons.trash })) : null
          )
        )
      ));
    }
    table.appendChild(tbody);
    container.appendChild(h('div', { class: 'card', style: { padding: '0', overflow: 'hidden' } }, table));

    return container;
  }

  function openUserModal(user) {
    const isEdit = !!user;
    openModal(isEdit ? 'Хэрэглэгч засах' : 'Шинэ хэрэглэгч нэмэх', (body, close) => {
      const form = h('form', { class: 'form', onsubmit: (e) => {
        e.preventDefault();
        const data = {
          displayName: form.querySelector('[name=displayName]').value.trim(),
          username: form.querySelector('[name=username]').value.trim(),
          password: form.querySelector('[name=password]').value,
          role: form.querySelector('[name=role]').value
        };
        let res;
        if (isEdit) {
          const patch = { displayName: data.displayName, username: data.username, role: data.role };
          if (data.password) patch.password = data.password;
          res = window.Auth.updateUser(user.id, patch);
        } else {
          if (!data.password) {
            errBox.textContent = 'Нууц үг оруулна уу';
            errBox.style.display = 'block';
            return;
          }
          res = window.Auth.createUser(data);
        }
        if (!res.ok) {
          errBox.textContent = res.error;
          errBox.style.display = 'block';
          return;
        }
        toast(isEdit ? 'Хэрэглэгч шинэчлэгдлээ' : 'Хэрэглэгч үүслээ');
        close();
        window.__renderApp && window.__renderApp();
      } });

      form.appendChild(field('Дэлгэц дээрх нэр', h('input', { name: 'displayName', class: 'input', required: true, value: user?.displayName || '', placeholder: 'ж: Заах ажлын менежер' })));
      form.appendChild(field('Нэвтрэх нэр', h('input', { name: 'username', class: 'input', required: true, value: user?.username || '', placeholder: 'ж: ochir' })));
      form.appendChild(field(isEdit ? 'Шинэ нууц үг (хоосон бол өөрчлөхгүй)' : 'Нууц үг', h('input', { name: 'password', class: 'input', type: 'password', placeholder: '••••••••' })));

      const roleWrap = h('div', { class: 'role-select' });
      const roles = [
        { val: 'admin', label: 'Админ', hint: 'Бүх эрхтэй — хэрэглэгч үүсгэх, үйл ажиллагаа/тайлан засах' },
        { val: 'subadmin', label: 'Туслах админ', hint: 'Зөвхөн үйл ажиллагаа/тайлан засах (хэрэглэгч үүсгэх боломжгүй)' }
      ];
      for (const r of roles) {
        const checked = (user?.role || 'subadmin') === r.val;
        roleWrap.appendChild(h('label', { class: 'role-option' + (checked ? ' selected' : ''), onclick: (e) => {
          roleWrap.querySelectorAll('.role-option').forEach(el => el.classList.remove('selected'));
          e.currentTarget.classList.add('selected');
        } },
          h('input', { type: 'radio', name: 'role', value: r.val, checked }),
          h('div', {},
            h('div', { style: { fontWeight: '600' } }, r.label),
            h('div', { class: 'form-hint' }, r.hint)
          )
        ));
      }
      form.appendChild(field('Эрхийн түвшин', roleWrap));

      const errBox = h('div', { class: 'form-error', style: { display: 'none' } });
      form.appendChild(errBox);

      form.appendChild(h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn', onclick: close }, 'Болих'),
        h('button', { type: 'submit', class: 'btn primary' }, isEdit ? 'Хадгалах' : 'Үүсгэх')
      ));

      body.appendChild(form);
    }, { size: 'md' });
  }

  function confirmDeleteUser(user) {
    openConfirm('Хэрэглэгч устгах', `"${user.displayName}" (${user.username}) хэрэглэгчийг устгахдаа итгэлтэй байна уу?`, () => {
      const res = window.Auth.deleteUser(user.id);
      if (!res.ok) return toast(res.error, 'error');
      toast('Хэрэглэгч устгагдлаа');
      window.__renderApp && window.__renderApp();
    });
  }

  function openConfirm(title, message, onOk) {
    openModal(title, (body, close) => {
      body.appendChild(h('p', { style: { marginTop: 0, fontSize: '14px', lineHeight: '1.6' } }, message));
      body.appendChild(h('div', { class: 'form-actions' },
        h('button', { class: 'btn', onclick: close }, 'Болих'),
        h('button', { class: 'btn danger', onclick: () => { close(); onOk(); } }, 'Устгах')
      ));
    }, { size: 'sm' });
  }

  // ---------------- Manage Activities Page ----------------
  function pageAdminActivities() {
    const container = h('div', { class: 'content' });
    if (!window.Auth.canEdit()) {
      container.appendChild(h('div', { class: 'empty-state' }, 'Танд энэ хуудсыг харах эрх байхгүй.'));
      return container;
    }

    // Default filter: current month if in academic year, else September 2026
    function defaultMonth() {
      const t = window.SchoolUtil.getToday();
      const y = t.getFullYear(), m = t.getMonth() + 1;
      // In range 2026-08 to 2027-07?
      if ((y === 2026 && m >= 8) || (y === 2027 && m <= 7)) return y + '-' + m;
      return '2026-9';
    }
    const state = window.__adminState = window.__adminState || { search: '', filterMonth: defaultMonth(), page: 1 };

    container.appendChild(h('div', { class: 'page-header' },
      h('h1', { class: 'page-title' }, 'Үйл ажиллагаа удирдах'),
      h('p', { class: 'page-desc' }, 'Тогтмол ажлын төлөвлөгөөний бүх үйл ажиллагааг нэмэх, засварлах, устгах. Өөрчлөлт браузерын хадгалалтад автоматаар хадгалагдана.')
    ));

    container.appendChild(h('div', { class: 'admin-toolbar' },
      h('button', { class: 'btn primary', onclick: () => openActivityModal(null) },
        h('span', { html: window.Icons.plus }),
        'Шинэ үйл ажиллагаа нэмэх'
      ),
      h('button', { class: 'btn', onclick: () => window.Activities.exportJSON() },
        h('span', { html: window.Icons.download }),
        'JSON-оор экспортлох'
      ),
      window.Auth.isAdmin() ? h('button', { class: 'btn ghost', onclick: () => confirmReset() },
        'Бүх өөрчлөлтийг цуцлах'
      ) : null
    ));

    // Filter row
    const filters = h('div', { class: 'filter-row' },
      h('input', { class: 'input', placeholder: 'Хайх...', value: state.search, oninput: (e) => {
        state.search = e.target.value;
        state.page = 1;
        rerenderList();
      } }),
      (() => {
        const sel = h('select', { class: 'input', onchange: (e) => {
          state.filterMonth = e.target.value;
          state.page = 1;
          rerenderList();
        } });
        sel.appendChild(h('option', { value: 'all' }, 'Бүх сар'));
        const months = [[2026,8],[2026,9],[2026,10],[2026,11],[2026,12],[2027,1],[2027,2],[2027,3],[2027,4],[2027,5],[2027,6],[2027,7]];
        for (const [y, m] of months) {
          const opt = h('option', { value: y + '-' + m }, y + ' — ' + MN_MONTHS_LONG[m-1]);
          if (state.filterMonth === y + '-' + m) opt.selected = true;
          sel.appendChild(opt);
        }
        return sel;
      })()
    );
    container.appendChild(filters);

    const listWrap = h('div', {});
    container.appendChild(listWrap);

    function rerenderList() {
      listWrap.innerHTML = '';
      let items = window.Activities.getAll();
      if (state.search) {
        const q = state.search.toLowerCase();
        items = items.filter(a => a.text.toLowerCase().includes(q) || a.date.includes(q));
      }
      if (state.filterMonth !== 'all') {
        const [y, m] = state.filterMonth.split('-').map(Number);
        items = items.filter(a => a.year === y && a.month === m);
      }

      listWrap.appendChild(h('div', { style: { fontSize: '13px', color: 'var(--gray-500)', marginBottom: '10px' } },
        'Нийт ' + items.length + ' үйл ажиллагаа'));

      // Group by date
      const grouped = new Map();
      for (const a of items) {
        if (!grouped.has(a.date)) grouped.set(a.date, []);
        grouped.get(a.date).push(a);
      }

      if (grouped.size === 0) {
        listWrap.appendChild(h('div', { class: 'empty-state' }, 'Илэрц олдсонгүй'));
        return;
      }

      for (const [date, acts] of grouped) {
        const U = window.SchoolUtil;
        const d = U.parseYMD(date);
        const group = h('div', { class: 'admin-day-group' },
          h('div', { class: 'admin-day-header' },
            h('div', { class: 'admin-day-date' }, d.getDate() + ''),
            h('div', {},
              h('div', { style: { fontWeight: '600', fontSize: '13px' } }, U.MN_DAYS[d.getDay()] + ' гараг'),
              h('div', { style: { fontSize: '11px', color: 'var(--gray-500)' } }, U.MN_MONTHS[d.getMonth()] + ' · ' + d.getFullYear())
            )
          )
        );
        for (const a of acts) {
          group.appendChild(buildActivityRow(a));
        }
        listWrap.appendChild(group);
      }
    }
    rerenderList();

    // Listen to activity changes
    const handler = () => rerenderList();
    window.addEventListener('activitiesChanged', handler);

    return container;
  }

  function buildActivityRow(a) {
    const rep = window.Reports.getActivityReport(a.id);
    const hasReport = !!(rep && (rep.summary || (rep.images && rep.images.length)));

    return h('div', { class: 'admin-activity-row' + (a._custom ? ' custom' : '') + (a._edited ? ' edited' : '') },
      h('div', { class: 'aar-main' },
        h('div', { class: 'aar-text', contenteditable: window.Auth.canEdit() ? 'true' : 'false',
          onblur: (e) => {
            const newText = e.target.innerText.trim();
            if (newText && newText !== a.text) {
              const res = window.Activities.updateActivity(a.id, { text: newText });
              if (!res.ok) { toast(res.error, 'error'); e.target.innerText = a.text; }
              else toast('Үйл ажиллагаа шинэчлэгдлээ');
            } else {
              e.target.innerText = a.text;
            }
          }
        }, a.text),
        h('div', { class: 'aar-meta' },
          a._custom ? h('span', { class: 'aar-tag custom' }, 'Шинэ') : null,
          a._edited ? h('span', { class: 'aar-tag edited' }, 'Засварласан') : null,
          hasReport ? h('span', { class: 'aar-tag report' }, '✓ Тайлантай') : null
        )
      ),
      h('div', { class: 'aar-actions' },
        h('button', { class: 'btn-icon', title: 'Огноо/нэр засах', onclick: () => openActivityModal(a) },
          h('span', { html: window.Icons.pencil })),
        h('button', { class: 'btn-icon', title: 'Товч тайлан бичих', onclick: () => openActivityReportModal(a) },
          h('span', { html: window.Icons.clipboard })),
        h('button', { class: 'btn-icon danger', title: 'Устгах', onclick: () => {
          openConfirm('Устгах уу?', '"' + a.text + '" үйл ажиллагааг устгах уу?', () => {
            const res = window.Activities.deleteActivity(a.id);
            if (!res.ok) return toast(res.error, 'error');
            toast('Устгагдлаа');
          });
        } }, h('span', { html: window.Icons.trash }))
      )
    );
  }

  function confirmReset() {
    openConfirm('Бүх өөрчлөлтийг цуцлах?', 'Хийсэн бүх засвар, нэмэлт, устгал устана. Тайлан хэвээр үлдэнэ.', () => {
      window.Activities.resetOverrides();
      toast('Цуцаллаа');
    });
  }

  // ---------------- Activity Edit Modal ----------------
  function openActivityModal(activity) {
    const isEdit = !!(activity && activity.id);
    openModal(isEdit ? 'Үйл ажиллагаа засах' : 'Шинэ үйл ажиллагаа нэмэх', (body, close) => {
      const form = h('form', { class: 'form', onsubmit: (e) => {
        e.preventDefault();
        const text = form.querySelector('[name=text]').value.trim();
        const date = form.querySelector('[name=date]').value;
        if (!text || !date) return;
        let res;
        if (isEdit) {
          res = window.Activities.updateActivity(activity.id, { text, date });
        } else {
          res = window.Activities.addActivity({ text, date });
        }
        if (!res.ok) { errBox.textContent = res.error; errBox.style.display = 'block'; return; }
        toast(isEdit ? 'Шинэчлэгдлээ' : 'Нэмэгдлээ');
        close();
      } });

      form.appendChild(field('Үйл ажиллагааны нэр',
        h('textarea', { name: 'text', class: 'input textarea', required: true, rows: 3 }, activity?.text || '')
      ));
      form.appendChild(field('Огноо',
        h('input', { name: 'date', class: 'input', type: 'date', required: true, value: activity?.date || '', min: '2026-08-01', max: '2027-08-31' }),
        'Хичээлийн жилийн хугацаанд: 2026.08.01 — 2027.08.31'
      ));

      const errBox = h('div', { class: 'form-error', style: { display: 'none' } });
      form.appendChild(errBox);

      form.appendChild(h('div', { class: 'form-actions' },
        h('button', { type: 'button', class: 'btn', onclick: close }, 'Болих'),
        h('button', { type: 'submit', class: 'btn primary' }, isEdit ? 'Хадгалах' : 'Нэмэх')
      ));
      body.appendChild(form);
    }, { size: 'md' });
  }

  // ---------------- Activity Report Modal (per-activity brief) ----------------
  function openActivityReportModal(activity) {
    const existing = window.Reports.getActivityReport(activity.id) || { summary: '', images: [] };
    openModal('Товч тайлан бичих', (body, close) => {
      body.appendChild(h('div', { class: 'activity-preview' },
        h('div', { class: 'ap-date' }, activity.date),
        h('div', { class: 'ap-text' }, activity.text)
      ));

      const form = h('form', { class: 'form', onsubmit: (e) => {
        e.preventDefault();
        const summary = form.querySelector('[name=summary]').value.trim();
        const imgs = Array.from(form.querySelectorAll('.image-url-input')).map(i => i.value.trim()).filter(Boolean);
        const res = window.Reports.upsertActivityReport(activity.id, { summary, images: imgs });
        if (!res.ok) return toast(res.error, 'error');
        toast('Тайлан хадгалагдлаа');
        close();
      } });

      form.appendChild(field('Товч тайлан',
        h('textarea', { name: 'summary', class: 'input textarea', rows: 6, placeholder: 'Хэрхэн зохион байгуулагдсан, оролцогсод, гол үр дүнг товчлон бичнэ үү...' }, existing.summary || '')
      ));

      const imgWrap = h('div', { class: 'image-list' });
      function addImageRow(url = '') {
        const row = h('div', { class: 'image-row' },
          h('input', { class: 'input image-url-input', placeholder: 'https://... эсвэл dowloads/... файлын зам', value: url }),
          h('button', { type: 'button', class: 'btn-icon', title: 'Устгах', onclick: () => row.remove() },
            h('span', { html: window.Icons.trash }))
        );
        imgWrap.appendChild(row);
      }
      for (const u of existing.images || []) addImageRow(u);
      if (!(existing.images || []).length) addImageRow('');

      form.appendChild(field('Зургийн URL / хавсралт (сонголтын)',
        (() => {
          const w = h('div', {});
          w.appendChild(imgWrap);
          w.appendChild(h('button', { type: 'button', class: 'btn ghost', style: { marginTop: '6px', fontSize: '12px' }, onclick: () => addImageRow('') }, '+ Зураг нэмэх'));
          return w;
        })()
      ));

      form.appendChild(h('div', { class: 'form-actions' },
        (existing.summary || (existing.images || []).length) ? h('button', { type: 'button', class: 'btn danger ghost', onclick: () => {
          openConfirm('Устгах?', 'Энэ үйл ажиллагааны товч тайланг устгах уу?', () => {
            window.Reports.deleteActivityReport(activity.id);
            toast('Устгагдлаа');
            close();
          });
        } }, 'Тайлан устгах') : null,
        h('button', { type: 'button', class: 'btn', onclick: close }, 'Болих'),
        h('button', { type: 'submit', class: 'btn primary' }, 'Хадгалах')
      ));
      body.appendChild(form);
    }, { size: 'md' });
  }

  // ---------------- AI Report Page ----------------
  function pageAIReport() {
    const container = h('div', { class: 'content' });
    if (!window.Auth.canEdit()) {
      container.appendChild(h('div', { class: 'empty-state' }, 'Тайлан үүсгэхийн тулд нэвтэрнэ үү.'));
      return container;
    }

    container.appendChild(h('div', { class: 'page-header' },
      h('h1', { class: 'page-title' }, 'AI-аар тайлан үүсгэх'),
      h('p', { class: 'page-desc' }, 'Хиймэл оюун ухаанаар товч эсвэл дэлгэрэнгүй бүтэцтэй тайлан үүсгэнэ. Өдөр, долоо хоног, сар эсвэл өөрийн сонгосон хугацаагаар боловсруулна. Албан ёсны, боловсролын салбарын хэв маягаар бичигдэнэ.')
    ));

    const cfg = window.__aiReportCfg = window.__aiReportCfg || {
      mode: 'brief', scope: 'month',
      day: window.SchoolUtil.ymd(window.SchoolUtil.getToday()),
      weekMonday: '', month: '2026-9',
      customStart: '2026-09-01', customEnd: '2026-09-30'
    };

    const grid = h('div', { class: 'grid-cols-2' });

    // Left: settings
    const setCard = h('div', { class: 'card' },
      h('div', { class: 'card-header' },
        h('div', { class: 'card-title' },
          h('span', { html: window.Icons.settings, class: 'card-title-icon-wrap' }),
          'Тохиргоо'
        )
      )
    );
    const form = h('div', { class: 'form' });

    // Mode
    form.appendChild(field('Тайлангийн хэлбэр', (() => {
      const w = h('div', { class: 'seg' });
      const opts = [{ v: 'brief', l: 'Товч тайлан', d: '~200-350 үг' }, { v: 'detailed', l: 'Дэлгэрэнгүй тайлан', d: '5 бүлэгтэй, 500-800 үг' }];
      for (const o of opts) {
        w.appendChild(h('button', { type: 'button', class: 'seg-btn' + (cfg.mode === o.v ? ' active' : ''), onclick: () => { cfg.mode = o.v; refresh(); } },
          h('div', { style: { fontWeight: '600' } }, o.l),
          h('div', { style: { fontSize: '11px', opacity: '0.7' } }, o.d)
        ));
      }
      return w;
    })()));

    // Scope
    form.appendChild(field('Хугацааны хамрах хүрээ', (() => {
      const w = h('div', { class: 'seg' });
      const opts = [{ v: 'day', l: 'Өдөр' }, { v: 'week', l: 'Долоо хоног' }, { v: 'month', l: 'Сар' }, { v: 'custom', l: 'Өөр огноо' }];
      for (const o of opts) {
        w.appendChild(h('button', { type: 'button', class: 'seg-btn' + (cfg.scope === o.v ? ' active' : ''), onclick: () => { cfg.scope = o.v; refresh(); } }, o.l));
      }
      return w;
    })()));

    const paramWrap = h('div', {});
    form.appendChild(paramWrap);

    function renderParams() {
      paramWrap.innerHTML = '';
      if (cfg.scope === 'day') {
        paramWrap.appendChild(field('Огноо',
          h('input', { class: 'input', type: 'date', value: cfg.day, min: '2026-08-01', max: '2027-08-31',
            onchange: (e) => cfg.day = e.target.value })));
      } else if (cfg.scope === 'week') {
        // Provide select of Mondays
        const weeks = window.__SCHOOL_DATA__.weeks;
        if (!cfg.weekMonday) cfg.weekMonday = weeks[Math.min(4, weeks.length - 1)].monday;
        const sel = h('select', { class: 'input', onchange: (e) => cfg.weekMonday = e.target.value });
        for (const w of weeks) {
          const opt = h('option', { value: w.monday }, w.weekNo + '-р долоо хоног (' + w.monday + ' — ' + w.sunday + ') · ' + w.uliral);
          if (cfg.weekMonday === w.monday) opt.selected = true;
          sel.appendChild(opt);
        }
        paramWrap.appendChild(field('Долоо хоног сонгох', sel));
      } else if (cfg.scope === 'month') {
        const sel = h('select', { class: 'input', onchange: (e) => cfg.month = e.target.value });
        const months = [[2026,8],[2026,9],[2026,10],[2026,11],[2026,12],[2027,1],[2027,2],[2027,3],[2027,4],[2027,5],[2027,6],[2027,7]];
        for (const [y, m] of months) {
          const opt = h('option', { value: y + '-' + m }, y + ' — ' + MN_MONTHS_LONG[m-1]);
          if (cfg.month === y + '-' + m) opt.selected = true;
          sel.appendChild(opt);
        }
        paramWrap.appendChild(field('Сар сонгох', sel));
      } else {
        paramWrap.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
          field('Эхлэх огноо', h('input', { class: 'input', type: 'date', value: cfg.customStart, min: '2026-08-01', max: '2027-08-31', onchange: (e) => cfg.customStart = e.target.value })),
          field('Дуусах огноо', h('input', { class: 'input', type: 'date', value: cfg.customEnd, min: '2026-08-01', max: '2027-08-31', onchange: (e) => cfg.customEnd = e.target.value }))
        ));
      }

      // Preview count
      const preview = getPreview();
      paramWrap.appendChild(h('div', { class: 'ai-preview' },
        h('div', { class: 'ai-preview-num' }, preview.list.length + ''),
        h('div', {},
          h('div', { style: { fontSize: '13px', fontWeight: '600' } }, 'Хамрагдах үйл ажиллагаа'),
          h('div', { style: { fontSize: '12px', color: 'var(--gray-500)' } }, preview.title)
        )
      ));
    }

    function getPreview() {
      const params = getCurrentParams();
      return window.Reports.getActivitiesForScope(cfg.scope, params);
    }

    function getCurrentParams() {
      if (cfg.scope === 'day') return { date: cfg.day };
      if (cfg.scope === 'week') return { weekMonday: cfg.weekMonday };
      if (cfg.scope === 'month') {
        const [y, m] = cfg.month.split('-').map(Number);
        return { year: y, month: m };
      }
      return { startDate: cfg.customStart, endDate: cfg.customEnd };
    }

    function refresh() {
      // rerender left card contents by refreshing the params + segs
      renderSetCard();
    }

    function renderSetCard() {
      setCard.querySelectorAll('.form').forEach(f => f.remove());
      const newForm = form.cloneNode(false);
      // rebuild
      newForm.innerHTML = '';
      // Mode
      const modeSeg = h('div', { class: 'seg' });
      [{ v: 'brief', l: 'Товч тайлан', d: '~200-350 үг' }, { v: 'detailed', l: 'Дэлгэрэнгүй тайлан', d: '5 бүлэгтэй, 500-800 үг' }].forEach(o => {
        modeSeg.appendChild(h('button', { type: 'button', class: 'seg-btn' + (cfg.mode === o.v ? ' active' : ''), onclick: () => { cfg.mode = o.v; renderSetCard(); } },
          h('div', { style: { fontWeight: '600' } }, o.l),
          h('div', { style: { fontSize: '11px', opacity: '0.7', marginTop: '2px' } }, o.d)
        ));
      });
      newForm.appendChild(field('Тайлангийн хэлбэр', modeSeg));

      const scopeSeg = h('div', { class: 'seg' });
      [{ v: 'day', l: 'Өдөр' }, { v: 'week', l: 'Долоо хоног' }, { v: 'month', l: 'Сар' }, { v: 'custom', l: 'Өөр огноо' }].forEach(o => {
        scopeSeg.appendChild(h('button', { type: 'button', class: 'seg-btn' + (cfg.scope === o.v ? ' active' : ''), onclick: () => { cfg.scope = o.v; renderSetCard(); } }, o.l));
      });
      newForm.appendChild(field('Хугацааны хамрах хүрээ', scopeSeg));

      const paramWrap2 = h('div', {});
      newForm.appendChild(paramWrap2);

      if (cfg.scope === 'day') {
        paramWrap2.appendChild(field('Огноо',
          h('input', { class: 'input', type: 'date', value: cfg.day, min: '2026-08-01', max: '2027-08-31',
            onchange: (e) => { cfg.day = e.target.value; renderSetCard(); } })));
      } else if (cfg.scope === 'week') {
        const weeks = window.__SCHOOL_DATA__.weeks;
        if (!cfg.weekMonday) cfg.weekMonday = weeks[Math.min(4, weeks.length - 1)].monday;
        const sel = h('select', { class: 'input', onchange: (e) => { cfg.weekMonday = e.target.value; renderSetCard(); } });
        for (const w of weeks) {
          const opt = h('option', { value: w.monday }, w.weekNo + '-р долоо хоног (' + w.monday + ' — ' + w.sunday + ') · ' + w.uliral);
          if (cfg.weekMonday === w.monday) opt.selected = true;
          sel.appendChild(opt);
        }
        paramWrap2.appendChild(field('Долоо хоног сонгох', sel));
      } else if (cfg.scope === 'month') {
        const sel = h('select', { class: 'input', onchange: (e) => { cfg.month = e.target.value; renderSetCard(); } });
        const months = [[2026,8],[2026,9],[2026,10],[2026,11],[2026,12],[2027,1],[2027,2],[2027,3],[2027,4],[2027,5],[2027,6],[2027,7]];
        for (const [y, m] of months) {
          const opt = h('option', { value: y + '-' + m }, y + ' — ' + MN_MONTHS_LONG[m-1]);
          if (cfg.month === y + '-' + m) opt.selected = true;
          sel.appendChild(opt);
        }
        paramWrap2.appendChild(field('Сар сонгох', sel));
      } else {
        paramWrap2.appendChild(h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
          field('Эхлэх огноо', h('input', { class: 'input', type: 'date', value: cfg.customStart, min: '2026-08-01', max: '2027-08-31', onchange: (e) => { cfg.customStart = e.target.value; renderSetCard(); } })),
          field('Дуусах огноо', h('input', { class: 'input', type: 'date', value: cfg.customEnd, min: '2026-08-01', max: '2027-08-31', onchange: (e) => { cfg.customEnd = e.target.value; renderSetCard(); } }))
        ));
      }

      const preview = window.Reports.getActivitiesForScope(cfg.scope, getCurrentParams());
      paramWrap2.appendChild(h('div', { class: 'ai-preview' },
        h('div', { class: 'ai-preview-num' }, preview.list.length + ''),
        h('div', {},
          h('div', { style: { fontSize: '13px', fontWeight: '600', color: 'var(--navy-900)' } }, 'Хамрагдах үйл ажиллагаа'),
          h('div', { style: { fontSize: '12px', color: 'var(--gray-500)' } }, preview.title)
        )
      ));

      newForm.appendChild(h('div', { class: 'form-actions', style: { justifyContent: 'flex-start', marginTop: '18px' } },
        h('button', { type: 'button', class: 'btn primary lg', onclick: () => generateNow() },
          h('span', { html: window.Icons.sparkles }),
          'AI-аар тайлан үүсгэх'
        )
      ));

      setCard.appendChild(newForm);
    }

    async function generateNow() {
      const btn = setCard.querySelector('.btn.primary.lg');
      const originalHTML = btn.innerHTML;
      btn.disabled = true;
      btn.innerHTML = '<div class="spinner"></div> Үүсгэж байна...';
      const res = await window.Reports.generateAIReport({ mode: cfg.mode, scope: cfg.scope, params: getCurrentParams() });
      btn.disabled = false;
      btn.innerHTML = originalHTML;
      if (!res.ok) {
        toast(res.error, 'error');
        return;
      }
      toast('Тайлан үүслээ');
      // switch to view
      window.__viewingReportId = res.report.id;
      window.__setRoute && window.__setRoute('reports');
    }

    renderSetCard();
    grid.appendChild(setCard);

    // Right: tips
    const tipsCard = h('div', { class: 'card' },
      h('div', { class: 'card-header' },
        h('div', { class: 'card-title' },
          h('span', { html: window.Icons.info, class: 'card-title-icon-wrap' }),
          'Хэрхэн ажилладаг вэ?'
        )
      ),
      h('ol', { class: 'tips-list' },
        h('li', {}, h('b', {}, 'Хэлбэрээ сонгоно уу.'), ' Товч эсвэл дэлгэрэнгүй бүтэцтэй хувилбар.'),
        h('li', {}, h('b', {}, 'Хугацааг тохируулна уу.'), ' Өдөр/долоо хоног/сар эсвэл өөрийн сонгосон хугацаа.'),
        h('li', {}, h('b', {}, 'Үйл ажиллагаа бүрд бичсэн товч тайлан'), ' автоматаар оруулагдана. Та үйл ажиллагаа удирдах хуудаснаас бичиж болно.'),
        h('li', {}, h('b', {}, 'AI боловсруулна.'), ' Албан ёсны, боловсролын салбарын хэв маягаар зохион байгуулна.'),
        h('li', {}, h('b', {}, 'Тайлан хадгалагдана.'), ' Түүх хэсгээс дахин үзэх, татах боломжтой.')
      )
    );
    grid.appendChild(tipsCard);

    container.appendChild(grid);
    return container;
  }

  // ---------------- Reports History Page ----------------
  function pageReports() {
    const container = h('div', { class: 'content' });

    container.appendChild(h('div', { class: 'page-header' },
      h('h1', { class: 'page-title' }, 'Тайлангийн түүх'),
      h('p', { class: 'page-desc' }, 'AI-аар үүсгэсэн бүх тайлан. Хамгийн сүүлд үүсгэсэн нь дээр байрлана. Бүх хэрэглэгч харах боломжтой.')
    ));

    const reports = window.Reports.getAll();

    if (window.__viewingReportId) {
      const r = window.Reports.getReport(window.__viewingReportId);
      if (r) {
        container.appendChild(renderReportDetail(r));
        return container;
      }
    }

    if (reports.length === 0) {
      const empty = h('div', { class: 'card', style: { padding: '48px 24px', textAlign: 'center' } },
        h('div', { style: { fontSize: '48px', marginBottom: '12px', opacity: '0.4' } }, '📋'),
        h('div', { style: { fontSize: '16px', fontWeight: '600', color: 'var(--navy-900)', marginBottom: '6px' } }, 'Одоогоор тайлан үүсгэгдээгүй байна'),
        h('div', { style: { fontSize: '13px', color: 'var(--gray-500)', marginBottom: '18px' } }, 'AI-аар тайлан үүсгэх хуудсаас эхлэн үүсгээрэй.'),
        window.Auth.canEdit() ? h('button', { class: 'btn primary', onclick: () => window.__setRoute('ai-report') },
          h('span', { html: window.Icons.sparkles }), 'Тайлан үүсгэх'
        ) : null
      );
      container.appendChild(empty);
      return container;
    }

    const grid = h('div', { class: 'reports-grid' });
    for (const r of reports) {
      grid.appendChild(h('div', { class: 'report-card', onclick: () => {
        window.__viewingReportId = r.id;
        window.__renderApp && window.__renderApp();
      } },
        h('div', { class: 'report-card-header' },
          h('span', { class: 'report-mode ' + r.mode }, r.mode === 'brief' ? 'Товч' : 'Дэлгэрэнгүй'),
          h('span', { class: 'report-scope' }, scopeLabel(r.scope))
        ),
        h('h3', { class: 'report-title' }, r.title),
        h('div', { class: 'report-meta' },
          h('div', {}, r.activitiesCount + ' үйл ажиллагаа'),
          h('div', {}, new Date(r.createdAt).toLocaleString('mn-MN', { dateStyle: 'short', timeStyle: 'short' }))
        ),
        h('div', { class: 'report-preview' }, (r.content || '').replace(/[#*]/g, '').slice(0, 160) + '...'),
        h('div', { class: 'report-footer' },
          h('span', { class: 'report-author' }, r.createdByName || r.createdBy)
        )
      ));
    }
    container.appendChild(grid);

    return container;
  }

  function scopeLabel(s) {
    return ({ day: 'Өдөр', week: 'Долоо хоног', month: 'Сар', custom: 'Өөр огноо' })[s] || s;
  }

  function renderReportDetail(r) {
    const wrap = h('div', {});
    wrap.appendChild(h('div', { class: 'report-detail-header' },
      h('button', { class: 'btn ghost', onclick: () => {
        window.__viewingReportId = null;
        window.__renderApp && window.__renderApp();
      } }, '‹ Буцах'),
      h('div', { style: { display: 'flex', gap: '8px' } },
        h('button', { class: 'btn', onclick: () => copyReport(r) },
          h('span', { html: window.Icons.copy }), 'Хуулах'),
        h('button', { class: 'btn', onclick: () => downloadReport(r) },
          h('span', { html: window.Icons.download }), 'Татах'),
        h('button', { class: 'btn', onclick: () => window.print() },
          h('span', { html: window.Icons.print }), 'Хэвлэх'),
        window.Auth.isAdmin() ? h('button', { class: 'btn danger ghost', onclick: () => {
          openConfirm('Тайлан устгах?', '"' + r.title + '" тайланг устгах уу?', () => {
            window.Reports.deleteReport(r.id);
            window.__viewingReportId = null;
            toast('Устгагдлаа');
            window.__renderApp && window.__renderApp();
          });
        } }, h('span', { html: window.Icons.trash }), 'Устгах') : null
      )
    ));

    wrap.appendChild(h('div', { class: 'report-detail-badge-row' },
      h('span', { class: 'report-mode ' + r.mode }, r.mode === 'brief' ? 'Товч тайлан' : 'Дэлгэрэнгүй тайлан'),
      h('span', { class: 'report-scope' }, scopeLabel(r.scope)),
      h('span', { class: 'muted' }, r.activitiesCount + ' үйл ажиллагаа'),
      h('span', { class: 'muted' }, new Date(r.createdAt).toLocaleString('mn-MN')),
      h('span', { class: 'muted' }, 'Үүсгэсэн: ' + (r.createdByName || r.createdBy))
    ));

    const contentBox = h('div', { class: 'report-content markdown-body' });
    contentBox.innerHTML = renderMarkdown(r.content || '');
    wrap.appendChild(contentBox);

    return wrap;
  }

  function copyReport(r) {
    const text = r.title + '\n\n' + r.content;
    navigator.clipboard.writeText(text).then(() => toast('Хуулагдлаа'));
  }

  function downloadReport(r) {
    const blob = new Blob([r.title + '\n\n' + r.content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = (r.title || 'tailan').replace(/[^\w\-]/g, '_') + '.txt';
    a.click();
    URL.revokeObjectURL(url);
  }

  // Minimal markdown -> HTML
  function renderMarkdown(md) {
    const lines = md.split('\n');
    let out = '', inList = false;
    for (let ln of lines) {
      const line = ln.trimEnd();
      if (line.startsWith('# ')) { if (inList) { out += '</ul>'; inList = false; } out += '<h1>' + esc(line.slice(2)) + '</h1>'; }
      else if (line.startsWith('## ')) { if (inList) { out += '</ul>'; inList = false; } out += '<h2>' + esc(line.slice(3)) + '</h2>'; }
      else if (line.startsWith('### ')) { if (inList) { out += '</ul>'; inList = false; } out += '<h3>' + esc(line.slice(4)) + '</h3>'; }
      else if (line.startsWith('- ') || line.startsWith('* ')) {
        if (!inList) { out += '<ul>'; inList = true; }
        out += '<li>' + inline(line.slice(2)) + '</li>';
      } else if (line.trim() === '') {
        if (inList) { out += '</ul>'; inList = false; }
        out += '';
      } else {
        if (inList) { out += '</ul>'; inList = false; }
        out += '<p>' + inline(line) + '</p>';
      }
    }
    if (inList) out += '</ul>';
    return out;
  }
  function esc(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function inline(s) {
    return esc(s)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  // Expose
  window.AppExtras = {
    openLoginModal, openUserModal, openActivityModal, openActivityReportModal,
    openConfirm, toast,
    pageUsers, pageAdminActivities, pageAIReport, pageReports,
    buildActivityRow,
  };
})();
