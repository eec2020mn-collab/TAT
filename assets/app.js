// Main app — vanilla JS single-page navigation
(function() {

const ROUTES = [
  { id: 'home', label: 'Нүүр хуудас', icon: 'home', section: 'Ерөнхий' },
  { id: 'structure', label: 'Хичээлийн жилийн бүтэц', icon: 'grid', section: 'Мэдээлэл' },
  { id: 'schedule', label: 'Тогтмол ажлын төлөвлөгөө', icon: 'calendar', section: 'Мэдээлэл' },
  { id: 'documents', label: 'Тушаал, баримт бичиг', icon: 'doc', section: 'Мэдээлэл' },
  { id: 'notifications', label: 'Мэдэгдэл, зарлал', icon: 'bell', section: 'Мэдээлэл' },
  { id: 'contact', label: 'Холбоо барих', icon: 'phone', section: 'Ерөнхий' },
  { id: 'reports', label: 'Тайлангийн түүх', icon: 'clipboard', section: 'Тайлан' },
  { id: 'ai-report', label: 'AI-аар тайлан үүсгэх', icon: 'sparkles', section: 'Тайлан', editorOnly: true },
  { id: 'admin-activities', label: 'Үйл ажиллагаа удирдах', icon: 'pencil', section: 'Удирдлага', editorOnly: true },
  { id: 'admin-users', label: 'Хэрэглэгч удирдах', icon: 'users', section: 'Удирдлага', adminOnly: true },
];

const state = {
  route: localStorage.getItem('sch_route') || 'home',
  structureTab: localStorage.getItem('sch_struct_tab') || 'all', // all | I-V | VI-IX | X-XII
  scheduleMonth: localStorage.getItem('sch_sch_month') || 'current', // 'current' or "YYYY-M"
  searchOpen: false,
};

// Reset scheduleMonth if it's 'current' — always resolve fresh to current
if (state.scheduleMonth && state.scheduleMonth !== 'current' && !/^\d{4}-\d{1,2}$/.test(state.scheduleMonth)) {
  state.scheduleMonth = 'current';
}

function setRoute(id) {
  state.route = id;
  window.__viewingReportId = null;
  localStorage.setItem('sch_route', id);
  render();
  window.scrollTo(0, 0);
}
window.__setRoute = setRoute;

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

function icon(name, cls) {
  const wrap = document.createElement('span');
  wrap.className = cls || '';
  wrap.innerHTML = window.Icons[name] || '';
  const svg = wrap.querySelector('svg');
  if (svg) svg.classList.add('nav-icon');
  return wrap;
}

// -------- SIDEBAR --------
function renderSidebar() {
  const sb = h('aside', { class: 'sidebar' });

  const brand = h('div', { class: 'sidebar-brand' },
    h('div', { class: 'brand-emblem' }, '2'),
    h('div', { class: 'brand-text' },
      h('div', { class: 'brand-name' }, 'Сүхбаатар аймгийн Баруун-урт сумын Ерөнхий боловсролын 2 дугаар сургууль'),
      h('div', { class: 'brand-year' }, '2026 — 2027 оны хичээлийн жил')
    )
  );
  sb.appendChild(brand);

  const nav = h('nav', { class: 'sidebar-nav' });
  let lastSection = null;
  const isAdmin = window.Auth?.isAdmin();
  const canEdit = window.Auth?.canEdit();
  for (const r of ROUTES) {
    if (r.adminOnly && !isAdmin) continue;
    if (r.editorOnly && !canEdit) continue;
    if (r.section !== lastSection) {
      nav.appendChild(h('div', { class: 'nav-section-title' }, r.section));
      lastSection = r.section;
    }
    const btn = h('button', {
      class: 'nav-item' + (state.route === r.id ? ' active' : ''),
      onclick: () => setRoute(r.id),
    });
    const iconWrap = document.createElement('span');
    iconWrap.innerHTML = window.Icons[r.icon];
    const svg = iconWrap.querySelector('svg');
    svg.classList.add('nav-icon');
    btn.appendChild(svg);
    btn.appendChild(document.createTextNode(r.label));
    nav.appendChild(btn);
  }
  sb.appendChild(nav);

  const footer = h('div', { class: 'sidebar-footer' },
    h('div', {}, 'Захирал: С. БАТЧУЛУУН'),
    h('div', { style: { marginTop: '4px' } }, 'Тушаал: A/211 · 2026.07.08'),
    h('div', { style: { marginTop: '4px', opacity: '0.6' } }, 'Боловсролын сайдын тушаалд үндэслэсэн')
  );
  sb.appendChild(footer);

  return sb;
}

// -------- TOPBAR --------
function renderTopbar() {
  const cur = ROUTES.find(r => r.id === state.route);
  const today = window.SchoolUtil.getToday();
  const U = window.SchoolUtil;
  const todayStr = today.getFullYear() + ' оны ' + (today.getMonth()+1) + '-р сарын ' + today.getDate() + '-ны ' + U.MN_DAYS[today.getDay()] + ' гараг';

  const tb = h('div', { class: 'topbar' },
    h('div', {},
      h('h1', { class: 'topbar-title' }, cur ? cur.label : 'Нүүр хуудас'),
      h('div', { class: 'topbar-subtitle' }, todayStr)
    ),
    h('div', { class: 'topbar-actions' },
      renderSearchBox(),
      h('button', { class: 'btn', onclick: () => window.print() },
        (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.print; return s.firstElementChild; })(),
        'Хэвлэх'
      ),
      renderAuthArea()
    )
  );
  return tb;
}

function renderAuthArea() {
  const user = window.Auth?.currentUser();
  if (!user) {
    return h('button', {
      class: 'btn primary',
      onclick: () => window.AppExtras.openLoginModal()
    },
      (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.login; return s.firstElementChild; })(),
      'Нэвтрэх'
    );
  }
  return h('div', { class: 'user-chip' },
    h('div', { class: 'user-avatar ' + user.role }, user.displayName.charAt(0).toUpperCase()),
    h('div', { class: 'user-info' },
      h('div', { class: 'user-name' }, user.displayName),
      h('div', { class: 'user-role' }, user.role === 'admin' ? 'Админ' : 'Туслах админ')
    ),
    h('button', { class: 'btn ghost sm', onclick: () => {
      window.Auth.logout();
      window.AppExtras.toast('Гарлаа');
      // Reset to home if on protected route
      const cur = ROUTES.find(r => r.id === state.route);
      if (cur && (cur.adminOnly || cur.editorOnly)) {
        setRoute('home');
      } else {
        render();
      }
    }, title: 'Гарах' },
      (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.logout; return s.firstElementChild; })()
    )
  );
}

function renderSearchBox() {
  const wrap = h('div', { class: 'search-box' });
  const iconSpan = document.createElement('span');
  iconSpan.innerHTML = window.Icons.search;
  wrap.appendChild(iconSpan.firstElementChild);

  const input = h('input', {
    type: 'text',
    placeholder: 'Үйл ажиллагаа хайх...',
    oninput: (e) => renderSearchResults(wrap, e.target.value),
    onfocus: (e) => { if (e.target.value) renderSearchResults(wrap, e.target.value); },
    onblur: () => setTimeout(() => {
      const r = wrap.querySelector('.search-results');
      if (r) r.remove();
    }, 200),
  });
  wrap.appendChild(input);
  return wrap;
}

function renderSearchResults(wrap, query) {
  let box = wrap.querySelector('.search-results');
  if (box) box.remove();
  if (!query || query.length < 2) return;

  const q = query.toLowerCase();
  const data = window.__SCHOOL_DATA__;
  const matches = data.activities.filter(a =>
    a.text.toLowerCase().includes(q) ||
    a.date.includes(q)
  ).slice(0, 15);

  box = h('div', { class: 'search-results' });
  if (matches.length === 0) {
    box.appendChild(h('div', { class: 'search-result-item' }, 'Илэрц олдсонгүй'));
  } else {
    for (const m of matches) {
      const U = window.SchoolUtil;
      const d = U.parseYMD(m.date);
      const item = h('div', {
        class: 'search-result-item',
        onclick: () => {
          state.scheduleMonth = m.year + '-' + m.month;
          localStorage.setItem('sch_sch_month', state.scheduleMonth);
          setRoute('schedule');
        }
      },
        h('div', {}, m.text),
        h('div', { class: 'search-result-meta' }, m.year + ' оны ' + m.month + '-р сарын ' + m.day + '-ний ' + U.MN_DAYS[d.getDay()] + ' гараг')
      );
      box.appendChild(item);
    }
  }
  wrap.appendChild(box);
}

// -------- PAGES --------

function pageHome() {
  const container = h('div', { class: 'content' });
  const U = window.SchoolUtil;
  const data = window.__SCHOOL_DATA__;
  const today = U.getToday();
  const yearStart = U.parseYMD(data.weekStart);
  const daysToStart = Math.ceil((yearStart - today) / (1000*60*60*24));
  const curWeekNo = U.getCurrentWeekNo();
  const curWeek = data.weeks.find(w => w.weekNo === curWeekNo);
  const uliralNow = U.getUliralForWeek(curWeekNo);

  // Pre-year banner
  if (daysToStart > 0) {
    const banner = h('div', {
      style: {
        background: 'linear-gradient(135deg, #fef3c7, #fef9c3)',
        border: '1px solid #fbbf24',
        borderRadius: 'var(--radius)',
        padding: '14px 20px',
        marginBottom: '20px',
        display: 'flex',
        alignItems: 'center',
        gap: '14px',
        color: '#78350f'
      }
    },
      h('div', { style: { fontSize: '28px', fontFamily: 'var(--font-display)', fontWeight: '700' } }, daysToStart + ''),
      h('div', {},
        h('div', { style: { fontWeight: '700', fontSize: '14px' } }, 'Хичээлийн жил эхлэхэд ' + daysToStart + ' хоног үлдлээ'),
        h('div', { style: { fontSize: '12.5px', opacity: '0.9', marginTop: '2px' } }, '2026 оны 8-р сарын 31-нээс 2026-2027 оны хичээлийн жил албан ёсоор эхэлнэ. Даваа гарагт.')
      )
    );
    container.appendChild(banner);
  }

  // Hero
  const hero = h('section', { class: 'hero' },
    h('div', { class: 'hero-content' },
      h('div', { class: 'hero-eyebrow' }, '2026 — 2027 оны хичээлийн жил · ' + uliralNow),
      h('h1', { class: 'hero-title' }, 'Сүхбаатар аймгийн Баруун-урт сумын Ерөнхий боловсролын 2 дугаар сургууль'),
      h('div', { class: 'hero-sub' }, 'Хичээлийн жилийн бүтэц, тогтмол ажлын төлөвлөгөө, тушаал баримт бичгийн нэгдсэн платформ. Багш, ажилтан, удирдлагын өдөр тутмын ажлыг товч бөгөөд тодорхой хөтлөнө.'),
      h('div', { class: 'hero-stats' },
        h('div', {},
          h('div', { class: 'hero-stat-label' }, 'Өнөөдөр'),
          h('div', { class: 'hero-stat-value' }, today.getDate() + '',
            h('span', { class: 'unit' }, U.MN_MONTHS[today.getMonth()]))
        ),
        h('div', {},
          h('div', { class: 'hero-stat-label' }, 'Одоогийн долоо хоног'),
          h('div', { class: 'hero-stat-value' }, curWeekNo + '',
            h('span', { class: 'unit' }, '/ 42 дах'))
        ),
        h('div', {},
          h('div', { class: 'hero-stat-label' }, 'Улирал'),
          h('div', { class: 'hero-stat-value' }, uliralNow)
        ),
        h('div', {},
          h('div', { class: 'hero-stat-label' }, 'Долоо хоногийн статус'),
          h('div', { class: 'hero-stat-value' },
            h('span', { style: { fontSize: '14px', padding: '4px 12px', background: 'rgba(255,255,255,0.15)', borderRadius: '20px' } },
              statusLabel(curWeek?.statusIV || 'хичээл'))
          )
        )
      )
    )
  );
  container.appendChild(hero);

  // Statistics tiles
  const stats = h('div', { class: 'grid-cols-4', style: { marginBottom: '24px' } },
    statCard('gold', 'А', 'Амралтын хоног', countStatus('А'), 'жилд нийт'),
    statCard('red', 'Ш', 'Шалгалт', countStatus('Ш'), 'жилийн эцэст'),
    statCard('purple', 'БД', 'Бие даалт', countStatus('БД'), 'долоо хоног'),
    statCard('sky', 'ЦС', 'Цахим сургалт', countStatus('ЦС'), 'долоо хоног')
  );
  container.appendChild(stats);

  // Current week strip + Today's activities
  const twoCol = h('div', { class: 'grid-cols-2' });

  // Current week
  const weekCard = h('div', { class: 'card' },
    h('div', { class: 'card-header' },
      h('div', {},
        h('div', { class: 'card-title' },
          (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.calendar; const svg = s.firstElementChild; svg.classList.add('card-title-icon'); return svg; })(),
          'Энэ долоо хоног'
        ),
        h('div', { style: { fontSize: '12px', color: 'var(--gray-500)', marginTop: '4px' } },
          curWeek ? (curWeek.monday + ' — ' + curWeek.sunday) : ''
        )
      ),
      h('span', { class: 'badge' }, curWeekNo + ' / 42 долоо хоног')
    )
  );

  const weekStrip = h('div', { class: 'week-strip' });
  if (curWeek) {
    const monday = U.parseYMD(curWeek.monday);
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dow = d.getDay();
      const isToday = U.isSameDay(d, today);
      const isWeekend = (dow === 0 || dow === 6);
      const dayName = U.MN_DAYS[dow];
      const dateStr = U.ymd(d);
      const activities = U.activitiesOn(dateStr);
      const cell = h('div', {
        class: 'day-cell' + (isToday ? ' today' : '') + (isWeekend ? ' weekend' : ''),
      },
        h('div', { class: 'day-name' }, dayName.slice(0, 3)),
        h('div', { class: 'day-num' }, d.getDate() + ''),
        (() => {
          const wrap = h('div', { class: 'day-events' });
          const shown = activities.slice(0, 2);
          for (const a of shown) {
            wrap.appendChild(h('div', { class: 'day-event', title: a.text }, a.text.length > 24 ? a.text.slice(0, 24) + '…' : a.text));
          }
          if (activities.length > 2) {
            wrap.appendChild(h('div', { class: 'day-event-more' }, '+ ' + (activities.length - 2) + ' үйл ажиллагаа'));
          }
          return wrap;
        })()
      );
      weekStrip.appendChild(cell);
    }
  }
  weekCard.appendChild(weekStrip);
  twoCol.appendChild(weekCard);

  // Today's activities
  const todayActs = U.activitiesOn(U.ymd(today));
  const todayCard = h('div', { class: 'card' },
    h('div', { class: 'card-header' },
      h('div', { class: 'card-title' },
        (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.clock; const svg = s.firstElementChild; svg.classList.add('card-title-icon'); return svg; })(),
        'Өнөөдрийн үйл ажиллагаа'
      ),
      h('span', { class: 'badge' }, todayActs.length + ' үйл ажиллагаа')
    ),
    (() => {
      if (todayActs.length === 0) {
        return h('div', { class: 'empty-state' }, 'Өнөөдөр төлөвлөсөн тогтмол үйл ажиллагаа алга. Долоо хоногийн товч харна уу.');
      }
      const list = h('div', { class: 'activity-list' });
      for (const a of todayActs) {
        list.appendChild(h('div', { class: 'activity-item' },
          h('div', { class: 'activity-date' },
            h('span', { style: { fontSize: '9px', color: 'var(--gray-500)', display: 'block' } }, U.MN_DAYS_SHORT[today.getDay()]),
            h('span', { class: 'day-num-sm' }, today.getDate() + '')
          ),
          h('div', {},
            h('div', { class: 'activity-text' }, a.text),
            h('div', { class: 'activity-meta' }, a.year + ' оны ' + a.month + '-р сарын ' + a.day)
          )
        ));
      }
      return list;
    })()
  );
  twoCol.appendChild(todayCard);
  container.appendChild(twoCol);

  // Quick access section
  const quickTitle = h('h2', { style: { fontFamily: 'var(--font-display)', fontSize: '20px', color: 'var(--navy-900)', marginTop: '32px', marginBottom: '14px' } }, 'Хурдан хандалт');
  container.appendChild(quickTitle);

  const quick = h('div', { class: 'grid-cols-3' },
    quickCard('grid', 'Хичээлийн жилийн бүтэц', 'Улирал, амралт, шалгалт, 42 долоо хоногийн бүрэн бүтэц', () => setRoute('structure')),
    quickCard('calendar', 'Тогтмол ажлын төлөвлөгөө', '262 үйл ажиллагаа · Сар, долоо хоногоор', () => setRoute('schedule')),
    quickCard('doc', 'Тушаал & Excel файл', 'Боловсролын сайдын A/211 тушаал, эх файлууд', () => setRoute('documents'))
  );
  container.appendChild(quick);

  // Coming up activities (next 7 days)
  const upcomingCard = h('div', { class: 'card', style: { marginTop: '24px' } },
    h('div', { class: 'card-header' },
      h('div', { class: 'card-title' },
        (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.flag; const svg = s.firstElementChild; svg.classList.add('card-title-icon'); return svg; })(),
        'Ирэх 14 хоногийн онцлох ажил'
      )
    )
  );
  const upcoming = getUpcoming(14);
  if (upcoming.length === 0) {
    upcomingCard.appendChild(h('div', { class: 'empty-state' }, 'Ирэх 14 хоногт төлөвлөсөн үйл ажиллагаа алга.'));
  } else {
    const list = h('div', { class: 'activity-list' });
    for (const a of upcoming.slice(0, 8)) {
      const d = U.parseYMD(a.date);
      list.appendChild(h('div', { class: 'activity-item' },
        h('div', { class: 'activity-date' },
          h('span', { style: { fontSize: '9px', color: 'var(--gray-500)', display: 'block' } }, U.MN_DAYS_SHORT[d.getDay()]),
          h('span', { class: 'day-num-sm' }, d.getDate() + '')
        ),
        h('div', {},
          h('div', { class: 'activity-text' }, a.text),
          h('div', { class: 'activity-meta' }, U.MN_MONTHS[d.getMonth()] + ' · ' + a.year)
        )
      ));
    }
    upcomingCard.appendChild(list);
  }
  container.appendChild(upcomingCard);

  return container;
}

function statCard(colorClass, symbol, label, value, hint) {
  return h('div', { class: 'stat-card ' + colorClass },
    h('div', { class: 'stat-label' }, symbol + ' · ' + label),
    h('div', { class: 'stat-value' }, value + ''),
    h('div', { class: 'stat-hint' }, hint)
  );
}

function statusLabel(s) {
  const map = { 'хичээл': 'Хичээл', 'А': 'Амралт', 'ЦС': 'Цахим сургалт', 'БД': 'Бие даалт', 'Ш': 'Шалгалт' };
  return map[s] || s;
}

function countStatus(status) {
  // Count max across the 3 anги groups per week
  const data = window.__SCHOOL_DATA__;
  let count = 0;
  for (const w of data.weeks) {
    if (w.statusIV === status || w.statusVIIX === status || w.statusXXII === status) count++;
  }
  return count;
}

function getUpcoming(days) {
  const U = window.SchoolUtil;
  const today = U.getToday();
  const end = new Date(today);
  end.setDate(today.getDate() + days);
  const data = window.__SCHOOL_DATA__;
  return data.activities
    .filter(a => {
      const d = U.parseYMD(a.date);
      return d >= today && d <= end;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

function quickCard(iconName, title, desc, onclick) {
  const el = h('div', {
    class: 'card',
    style: { cursor: 'pointer', transition: 'all 0.15s' },
    onclick,
    onmouseenter: (e) => { e.currentTarget.style.transform = 'translateY(-2px)'; e.currentTarget.style.boxShadow = 'var(--shadow)'; },
    onmouseleave: (e) => { e.currentTarget.style.transform = ''; e.currentTarget.style.boxShadow = 'var(--shadow-sm)'; }
  });
  const iconWrap = document.createElement('div');
  iconWrap.style.cssText = 'width:44px;height:44px;background:var(--blue-100);color:var(--blue-700);border-radius:10px;display:flex;align-items:center;justify-content:center;margin-bottom:12px';
  iconWrap.innerHTML = window.Icons[iconName];
  iconWrap.querySelector('svg').style.width = '22px';
  iconWrap.querySelector('svg').style.height = '22px';
  el.appendChild(iconWrap);
  el.appendChild(h('div', { style: { fontWeight: '700', color: 'var(--navy-900)', fontSize: '15px', marginBottom: '4px' } }, title));
  el.appendChild(h('div', { style: { fontSize: '13px', color: 'var(--gray-500)', lineHeight: '1.5' } }, desc));
  return el;
}

// -------- STRUCTURE PAGE --------

function pageStructure() {
  const container = h('div', { class: 'content' });
  const U = window.SchoolUtil;
  const data = window.__SCHOOL_DATA__;
  const curWeekNo = U.getCurrentWeekNo();

  container.appendChild(h('div', { class: 'page-header' },
    h('h1', { class: 'page-title' }, 'Хичээлийн жилийн бүтэц'),
    h('p', { class: 'page-desc' }, 'Боловсролын сайдын 2026 оны 07 дугаар сарын 08-ны өдрийн A/211 дугаар тушаалын хоёрдугаар хавсралт. Одоогийн долоо хоног цэнхэрээр тодорсон байна.')
  ));

  // Controls
  const controls = h('div', { class: 'structure-controls' },
    h('div', { class: 'tab-group' },
      tabBtn('all', 'Бүх ангийн бүлэг'),
      tabBtn('I-V', 'I — V анги'),
      tabBtn('VI-IX', 'VI — IX анги'),
      tabBtn('X-XII', 'X — XII анги')
    ),
    h('div', { style: { display: 'flex', gap: '8px' } },
      h('a', { class: 'btn', href: 'downloads/2026-2027-Hicheeliin-jiliin-butets.xlsx', download: true },
        (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.download; return s.firstElementChild; })(),
        'Excel файлаар татах'
      ),
      h('button', { class: 'btn primary', onclick: () => window.print() },
        (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.print; return s.firstElementChild; })(),
        'Хэвлэх'
      )
    )
  );
  container.appendChild(controls);

  // Legend
  const legend = h('div', { class: 'legend' },
    h('span', { style: { fontWeight: '600', color: 'var(--gray-700)', marginRight: '4px' } }, 'Тэмдэглэгээ:'),
    legendItem('var(--status-hicheel)', 'Хичээл'),
    legendItem('var(--status-amralt)', 'А — Амралт'),
    legendItem('var(--status-tsahim)', 'ЦС — Цахим сургалт'),
    legendItem('var(--status-biedaalt)', 'БД — Бие даалт'),
    legendItem('var(--status-shalgalt)', 'Ш — Шалгалт'),
    legendItem('var(--status-today)', 'Одоогийн долоо хоног')
  );
  container.appendChild(legend);

  // Table
  const tableWrap = h('div', { class: 'structure-table-wrap' });
  tableWrap.appendChild(buildStructureTable(state.structureTab, curWeekNo));
  container.appendChild(tableWrap);

  // Class-group summary
  const summary = h('div', { class: 'grid-cols-3', style: { marginTop: '20px' } },
    classSummary('I — V анги', 'statusIV', 34),
    classSummary('VI — IX анги', 'statusVIIX', 35),
    classSummary('X — XII анги', 'statusXXII', 36)
  );
  container.appendChild(summary);

  return container;
}

function tabBtn(id, label) {
  return h('button', {
    class: 'tab-btn' + (state.structureTab === id ? ' active' : ''),
    onclick: () => {
      state.structureTab = id;
      localStorage.setItem('sch_struct_tab', id);
      render();
    }
  }, label);
}

function legendItem(color, label) {
  return h('span', { class: 'legend-item' },
    h('span', { class: 'legend-swatch', style: { background: color } }),
    label
  );
}

function buildStructureTable(tab, curWeekNo) {
  const U = window.SchoolUtil;
  const data = window.__SCHOOL_DATA__;
  const today = U.getToday();
  const table = h('table', { class: 'structure-table' });

  const uliralGroups = { 'I улирал': [], 'II улирал': [], 'III улирал': [], 'IV улирал': [] };
  for (const w of data.weeks) {
    uliralGroups[w.uliral].push(w);
  }

  // Row 1: Улирал
  const thead = h('thead', {});
  const row1 = h('tr', { class: 'uliral-row' });
  row1.appendChild(h('th', { rowspan: '5' }, 'Мэдээлэл'));
  for (const [uliral, weeks] of Object.entries(uliralGroups)) {
    row1.appendChild(h('th', { colspan: weeks.length }, uliral));
  }
  thead.appendChild(row1);

  // Row 2: Сар
  const row2 = h('tr', { class: 'month-row' });
  const monthGroups = groupBy(data.weeks, 'month');
  for (const [month, weeks] of monthGroups) {
    row2.appendChild(h('th', { colspan: weeks.length }, month));
  }
  thead.appendChild(row2);

  // Row 3: Долоо хоног дотор (I II III IV V)
  const row3 = h('tr', {});
  for (const w of data.weeks) {
    row3.appendChild(h('th', {}, w.weekInMonth));
  }
  thead.appendChild(row3);

  // Row 4: Долоо хоног №
  const row4 = h('tr', { class: 'weeknum-row' });
  for (const w of data.weeks) {
    row4.appendChild(h('th', { style: { background: w.weekNo === curWeekNo ? 'var(--status-today)' : '' } }, w.weekNo + ''));
  }
  thead.appendChild(row4);

  // Row 5: Хичээлийн долоо хоног (running lesson-week counter)
  const row5 = h('tr', { class: 'month-row' });
  for (const w of data.weeks) {
    row5.appendChild(h('th', {}, w.classWeek || '—'));
  }
  thead.appendChild(row5);

  table.appendChild(thead);

  const tbody = h('tbody', {});

  // Daily rows (Даваа - Ням)
  const dayKeys = [
    { key: 1, name: 'Даваа' },
    { key: 2, name: 'Мягмар' },
    { key: 3, name: 'Лхагва' },
    { key: 4, name: 'Пүрэв' },
    { key: 5, name: 'Баасан' },
    { key: 6, name: 'Бямба', weekend: true },
    { key: 0, name: 'Ням', weekend: true },
  ];

  for (const dk of dayKeys) {
    const row = h('tr', { class: 'day-row' + (dk.weekend ? ' weekend-row' : '') });
    row.appendChild(h('td', { class: 'row-label' }, dk.name));
    for (const w of data.weeks) {
      // Determine if this day-of-month is today
      const dayVal = w.days[dk.key];
      // Compute actual date from Monday
      const mon = U.parseYMD(w.monday);
      const cellDate = new Date(mon);
      const offset = dk.key === 0 ? 6 : dk.key - 1;
      cellDate.setDate(mon.getDate() + offset);
      const isToday = U.isSameDay(cellDate, today);
      row.appendChild(h('td', { class: 'day-cell-sm' + (isToday ? ' today-cell' : '') }, dayVal || '—'));
    }
    tbody.appendChild(row);
  }

  // Class group rows
  const groups = [];
  if (tab === 'all' || tab === 'I-V') groups.push({ key: 'statusIV', label: 'I—V анги', totalLabel: '34 долоо хоног' });
  if (tab === 'all' || tab === 'VI-IX') groups.push({ key: 'statusVIIX', label: 'VI—IX анги', totalLabel: '35 долоо хоног' });
  if (tab === 'all' || tab === 'X-XII') groups.push({ key: 'statusXXII', label: 'X—XII анги', totalLabel: '36 долоо хоног' });

  for (const g of groups) {
    const row = h('tr', {});
    row.appendChild(h('td', { class: 'row-label' },
      h('div', {}, g.label),
      h('div', { style: { fontSize: '10px', fontWeight: '400', color: 'var(--gray-500)', marginTop: '2px' } }, g.totalLabel)
    ));
    for (const w of data.weeks) {
      const st = w[g.key];
      const isCur = w.weekNo === curWeekNo;
      const classMap = { 'хичээл': 'hicheel', 'А': 'amralt', 'ЦС': 'tsahim', 'БД': 'biedaalt', 'Ш': 'shalgalt' };
      const cls = classMap[st] || '';
      const label = st === 'хичээл' ? '' : st;
      const cell = h('td', {
        class: 'status-cell ' + cls + (isCur ? ' today-highlight' : ''),
        title: statusLabel(st) + ' · ' + w.weekNo + '-р долоо хоног'
      },
        label ? h('span', {}, label) : h('span', { class: 'status-num' }, w.classWeek || '')
      );
      row.appendChild(cell);
    }
    tbody.appendChild(row);
  }

  table.appendChild(tbody);
  return table;
}

function groupBy(arr, key) {
  const out = new Map();
  for (const item of arr) {
    if (!out.has(item[key])) out.set(item[key], []);
    out.get(item[key]).push(item);
  }
  return out;
}

function classSummary(title, statusKey, learnWeeks) {
  const data = window.__SCHOOL_DATA__;
  const amralt = data.weeks.filter(w => w[statusKey] === 'А').length;
  const shalgalt = data.weeks.filter(w => w[statusKey] === 'Ш').length;
  const biedaalt = data.weeks.filter(w => w[statusKey] === 'БД').length;
  const tsahim = data.weeks.filter(w => w[statusKey] === 'ЦС').length;

  return h('div', { class: 'card' },
    h('div', { class: 'card-header' },
      h('div', { class: 'card-title' }, title),
      h('span', { class: 'badge' }, learnWeeks + ' долоо хоног')
    ),
    h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginTop: '4px' } },
      miniStat('Амралт', amralt, 'gold'),
      miniStat('Шалгалт', shalgalt, 'red'),
      miniStat('Бие даалт', biedaalt, 'purple'),
      miniStat('Цахим сургалт', tsahim, 'sky')
    )
  );
}

function miniStat(label, val, cls) {
  return h('div', { style: { padding: '10px 12px', background: 'var(--gray-50)', borderRadius: '6px', borderLeft: '3px solid var(--' + ({ gold: 'gold', red: 'status-shalgalt', purple: 'status-biedaalt', sky: 'status-tsahim' }[cls]) + ')' } },
    h('div', { style: { fontSize: '11px', color: 'var(--gray-500)', fontWeight: '600', textTransform: 'uppercase', letterSpacing: '0.04em' } }, label),
    h('div', { style: { fontSize: '18px', fontWeight: '700', color: 'var(--navy-900)', fontFamily: 'var(--font-display)' } }, val + ' долоо хоног')
  );
}

// -------- SCHEDULE PAGE --------

function pageSchedule() {
  const container = h('div', { class: 'content' });
  const U = window.SchoolUtil;
  const data = window.__SCHOOL_DATA__;

  container.appendChild(h('div', { class: 'page-header' },
    h('h1', { class: 'page-title' }, 'Тогтмол ажлын төлөвлөгөө'),
    h('p', { class: 'page-desc' }, '2026-2027 оны хичээлийн жилийн 262 тогтмол үйл ажиллагаа. Сар бүрээр ялгаж харна уу.')
  ));

  // Determine which month to display
  const today = U.getToday();
  let selYear, selMonth;
  if (state.scheduleMonth === 'current') {
    selYear = today.getFullYear();
    selMonth = today.getMonth() + 1;
  } else {
    const [y, m] = state.scheduleMonth.split('-').map(Number);
    selYear = y; selMonth = m;
  }

  // Month order: 8/2026 ... 7/2027
  const monthList = [
    [2026, 8], [2026, 9], [2026, 10], [2026, 11], [2026, 12],
    [2027, 1], [2027, 2], [2027, 3], [2027, 4], [2027, 5], [2027, 6], [2027, 7],
  ];

  // Month nav
  const nav = h('div', { class: 'month-nav' });
  for (const [y, m] of monthList) {
    const isSel = y === selYear && m === selMonth;
    const isCurrent = y === today.getFullYear() && m === today.getMonth() + 1;
    const acts = U.activitiesInMonth(y, m);
    const btn = h('button', {
      class: 'month-btn' + (isSel ? ' active' : '') + (isCurrent ? ' current' : ''),
      onclick: () => {
        state.scheduleMonth = y + '-' + m;
        localStorage.setItem('sch_sch_month', state.scheduleMonth);
        render();
      }
    },
      h('div', { style: { fontSize: '11px', opacity: '0.7' } }, y + ''),
      h('div', {}, U.MN_MONTHS[m - 1]),
      h('div', { style: { fontSize: '10px', opacity: '0.75', marginTop: '2px' } }, acts.length + ' үйл ажиллагаа')
    );
    nav.appendChild(btn);
  }
  container.appendChild(nav);

  // Two column: calendar + list
  const twoCol = h('div', { style: { display: 'grid', gridTemplateColumns: '1.5fr 1fr', gap: '20px', alignItems: 'flex-start' } });

  // Calendar
  twoCol.appendChild(buildMonthCalendar(selYear, selMonth));

  // List view
  twoCol.appendChild(buildMonthList(selYear, selMonth));

  container.appendChild(twoCol);

  return container;
}

function buildMonthCalendar(year, month) {
  const U = window.SchoolUtil;
  const today = U.getToday();
  const firstDay = new Date(year, month - 1, 1);
  const lastDay = new Date(year, month, 0);
  const daysInMonth = lastDay.getDate();
  const monthActs = U.activitiesInMonth(year, month);
  const actsByDay = {};
  for (const a of monthActs) {
    (actsByDay[a.day] = actsByDay[a.day] || []).push(a);
  }

  const wrap = h('div', { class: 'month-view' });
  wrap.appendChild(h('div', { class: 'month-header' },
    h('div', {},
      h('h2', {}, U.MN_MONTHS_LONG[month - 1] + ' · ' + year),
      h('div', { class: 'month-count' }, monthActs.length + ' үйл ажиллагаа төлөвлөгдсөн')
    ),
    h('div', { style: { display: 'flex', gap: '8px' } },
      h('button', {
        class: 'btn no-print', style: { background: 'rgba(255,255,255,0.15)', color: 'white', borderColor: 'rgba(255,255,255,0.2)' },
        onclick: () => navMonth(-1)
      }, '‹ Өмнөх'),
      h('button', {
        class: 'btn no-print', style: { background: 'rgba(255,255,255,0.15)', color: 'white', borderColor: 'rgba(255,255,255,0.2)' },
        onclick: () => navMonth(1)
      }, 'Дараах ›')
    )
  ));

  // Grid
  const grid = h('div', { class: 'calendar-grid' });
  const dayHeaders = ['Дав', 'Мяг', 'Лха', 'Пүр', 'Баа', 'Бям', 'Ням'];
  for (const dh of dayHeaders) {
    grid.appendChild(h('div', { class: 'calendar-header-cell' }, dh));
  }

  // Determine first day of month's day-of-week (Monday=0)
  let firstDow = firstDay.getDay() - 1; // 0=Mon..6=Sun
  if (firstDow < 0) firstDow = 6;
  for (let i = 0; i < firstDow; i++) {
    grid.appendChild(h('div', { class: 'calendar-day other-month' }));
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const date = new Date(year, month - 1, d);
    const dow = date.getDay();
    const isWeekend = (dow === 0 || dow === 6);
    const isToday = U.isSameDay(date, today);
    const acts = actsByDay[d] || [];
    const cell = h('div', { class: 'calendar-day' + (isWeekend ? ' weekend' : '') + (isToday ? ' today' : '') },
      h('div', { class: 'calendar-day-num' }, d + ''),
      (() => {
        const ev = h('div', { class: 'calendar-day-events' });
        for (const a of acts.slice(0, 3)) {
          ev.appendChild(h('div', { class: 'calendar-event', title: a.text }, a.text));
        }
        if (acts.length > 3) ev.appendChild(h('div', { style: { fontSize: '10px', color: 'var(--gray-500)', fontWeight: '600', paddingLeft: '4px' } }, '+ ' + (acts.length - 3)));
        return ev;
      })()
    );
    grid.appendChild(cell);
  }
  wrap.appendChild(grid);
  return wrap;
}

function navMonth(delta) {
  const U = window.SchoolUtil;
  const today = U.getToday();
  let y, m;
  if (state.scheduleMonth === 'current') {
    y = today.getFullYear(); m = today.getMonth() + 1;
  } else {
    [y, m] = state.scheduleMonth.split('-').map(Number);
  }
  m += delta;
  if (m > 12) { m = 1; y++; }
  if (m < 1) { m = 12; y--; }
  state.scheduleMonth = y + '-' + m;
  localStorage.setItem('sch_sch_month', state.scheduleMonth);
  render();
}

function buildMonthList(year, month) {
  const U = window.SchoolUtil;
  const today = U.getToday();
  const acts = U.activitiesInMonth(year, month);
  // Group by day
  const byDay = {};
  for (const a of acts) (byDay[a.day] = byDay[a.day] || []).push(a);

  const wrap = h('div', { class: 'card' },
    h('div', { class: 'card-header' },
      h('div', { class: 'card-title' },
        (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.clipboard; const svg = s.firstElementChild; svg.classList.add('card-title-icon'); return svg; })(),
        'Дэлгэрэнгүй жагсаалт'
      ),
      h('span', { class: 'badge' }, acts.length + ' үйл ажиллагаа')
    )
  );

  if (acts.length === 0) {
    wrap.appendChild(h('div', { class: 'empty-state' }, 'Энэ саруудад тогтмол үйл ажиллагаа алга.'));
    return wrap;
  }

  const list = h('div', { class: 'activity-full-list', style: { maxHeight: '600px', overflowY: 'auto', paddingRight: '4px' } });
  const days = Object.keys(byDay).map(Number).sort((a, b) => a - b);
  for (const day of days) {
    const dt = new Date(year, month - 1, day);
    const isToday = U.isSameDay(dt, today);
    const grp = h('div', { class: 'activity-day-group' + (isToday ? ' today-highlight' : '') },
      h('div', { class: 'adg-header' },
        h('div', { class: 'adg-date' }, day + ''),
        h('div', {},
          h('div', { style: { fontSize: '12px', fontWeight: '600', color: 'var(--navy-900)' } }, U.MN_DAYS[dt.getDay()] + ' гараг'),
          h('div', { class: 'adg-weekday' }, U.MN_MONTHS[month - 1] + ', ' + year)
        ),
        isToday ? h('span', { class: 'badge green', style: { marginLeft: 'auto' } }, 'Өнөөдөр') : null
      ),
      (() => {
        const items = h('div', { class: 'adg-items' });
        const canEdit = window.Auth?.canEdit();
        for (const a of byDay[day]) {
          const rep = window.Reports?.getActivityReport(a.id);
          const hasReport = !!(rep && (rep.summary || (rep.images && rep.images.length)));
          const row = h('div', { class: 'adg-item' + (canEdit ? ' editable' : '') },
            h('div', { class: 'adg-item-text' },
              a.text,
              hasReport ? h('span', { class: 'adg-report-mark', title: 'Товч тайлантай' }, '✓') : null,
              a._custom ? h('span', { class: 'adg-tag' }, 'Шинэ') : null,
              a._edited ? h('span', { class: 'adg-tag edited' }, 'Засварласан') : null
            ),
            canEdit ? h('div', { class: 'adg-item-actions' },
              h('button', { class: 'btn-icon xs', title: 'Товч тайлан бичих', onclick: () => window.AppExtras.openActivityReportModal(a) },
                h('span', { html: window.Icons.clipboard })),
              h('button', { class: 'btn-icon xs', title: 'Засах', onclick: () => window.AppExtras.openActivityModal(a) },
                h('span', { html: window.Icons.pencil }))
            ) : null
          );
          items.appendChild(row);
        }
        if (canEdit) {
          items.appendChild(h('button', { class: 'adg-add-btn', onclick: () => {
            const d = new Date(year, month - 1, day);
            const dateStr = d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
            window.AppExtras.openActivityModal({ date: dateStr, text: '', id: null });
          } }, '+ Энэ өдөрт үйл ажиллагаа нэмэх'));
        }
        return items;
      })()
    );
    list.appendChild(grp);
  }
  wrap.appendChild(list);
  return wrap;
}

// -------- DOCUMENTS PAGE --------

function pageDocuments() {
  const container = h('div', { class: 'content' });

  container.appendChild(h('div', { class: 'page-header' },
    h('h1', { class: 'page-title' }, 'Тушаал, баримт бичиг'),
    h('p', { class: 'page-desc' }, 'Хичээлийн жилтэй холбоотой тушаал, эх файлууд. Дарж татаж авна уу.')
  ));

  const docs = [
    { file: 'downloads/2026-2027-Hicheeliin-jiliin-butets.xlsx', title: 'Хичээлийн жилийн бүтэц (Excel)', meta: '2026-2027 оны бүтэц · 42 долоо хоног · 16 KB', type: 'excel' },
    { file: 'downloads/2026-2027-Togtmol-ajlyn-tolovlogoo.xlsx', title: 'Тогтмол ажлын төлөвлөгөө (Excel)', meta: '262 үйл ажиллагаа · 12 сар · 19 KB', type: 'excel' },
    { file: 'downloads/Tushaal-A211-nuur.jpg', title: 'A/211 дүгээр тушаал (нүүр хуудас)', meta: 'Боловсролын сайдын тушаал · 2026.07.08', type: 'image' },
    { file: 'downloads/Tushaal-A211-havsralt.jpg', title: 'A/211 тушаалын 2-р хавсралт', meta: 'Хичээлийн жилийн бүтэц хүснэгт', type: 'image' },
  ];

  const grid = h('div', { class: 'doc-grid' });
  for (const d of docs) {
    grid.appendChild(h('a', { class: 'doc-card', href: d.file, download: true, target: '_blank' },
      h('div', { class: 'doc-icon ' + d.type }, d.type === 'excel' ? 'XLSX' : d.type === 'pdf' ? 'PDF' : 'IMG'),
      h('div', { class: 'doc-body' },
        h('div', { class: 'doc-title' }, d.title),
        h('div', { class: 'doc-meta' }, d.meta),
        h('div', { style: { marginTop: '10px', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: 'var(--blue-700)', fontWeight: '600' } },
          (() => { const s = document.createElement('span'); s.innerHTML = window.Icons.download; const svg = s.firstElementChild; svg.style.width = '13px'; svg.style.height = '13px'; return svg; })(),
          'Татаж авах'
        )
      )
    ));
  }
  container.appendChild(grid);

  // Тушаал preview
  container.appendChild(h('h2', { style: { fontFamily: 'var(--font-display)', fontSize: '18px', color: 'var(--navy-900)', marginTop: '32px', marginBottom: '14px' } }, 'Тушаалын урьдчилсан харагдац'));

  const preview = h('div', { class: 'grid-cols-2' },
    h('div', { class: 'card', style: { padding: '12px' } },
      h('div', { style: { fontSize: '12px', fontWeight: '600', color: 'var(--gray-600)', marginBottom: '8px' } }, 'A/211 тушаалын нүүр'),
      h('a', { href: 'downloads/Tushaal-A211-nuur.jpg', target: '_blank' },
        h('img', { src: 'downloads/Tushaal-A211-nuur.jpg', style: { width: '100%', borderRadius: '6px', display: 'block' } })
      )
    ),
    h('div', { class: 'card', style: { padding: '12px' } },
      h('div', { style: { fontSize: '12px', fontWeight: '600', color: 'var(--gray-600)', marginBottom: '8px' } }, '2-р хавсралт (бүтэц)'),
      h('a', { href: 'downloads/Tushaal-A211-havsralt.jpg', target: '_blank' },
        h('img', { src: 'downloads/Tushaal-A211-havsralt.jpg', style: { width: '100%', borderRadius: '6px', display: 'block' } })
      )
    )
  );
  container.appendChild(preview);

  return container;
}

// -------- NOTIFICATIONS --------

function pageNotifications() {
  const container = h('div', { class: 'content' });
  const U = window.SchoolUtil;
  const today = U.getToday();
  const curWeekNo = U.getCurrentWeekNo();
  const curWeek = window.__SCHOOL_DATA__.weeks.find(w => w.weekNo === curWeekNo);

  container.appendChild(h('div', { class: 'page-header' },
    h('h1', { class: 'page-title' }, 'Мэдэгдэл, зарлал'),
    h('p', { class: 'page-desc' }, 'Хичээлийн жилийн онцлох мэдээ, багш ажилчдад чиглэсэн мэдэгдэл.')
  ));

  // Auto-generated notices from data
  const notices = generateNotices();

  const list = h('div', { class: 'notif-list' });
  for (const n of notices) {
    list.appendChild(h('div', { class: 'notif ' + (n.type || '') },
      h('div', { class: 'notif-icon' }, n.symbol),
      h('div', { class: 'notif-body' },
        h('div', { class: 'notif-title' }, n.title),
        h('div', { class: 'notif-text' }, n.text),
        h('div', { class: 'notif-time' }, n.time)
      )
    ));
  }
  container.appendChild(list);

  return container;
}

function generateNotices() {
  const U = window.SchoolUtil;
  const today = U.getToday();
  const data = window.__SCHOOL_DATA__;
  const curWeekNo = U.getCurrentWeekNo();
  const curWeek = data.weeks.find(w => w.weekNo === curWeekNo);
  const notices = [];

  // Current week notice
  if (curWeek) {
    notices.push({
      type: '',
      symbol: 'i',
      title: 'Одоогийн долоо хоног: ' + curWeekNo + ' / 42',
      text: curWeek.uliral + ' · ' + curWeek.monday + '-ээс ' + curWeek.sunday + ' хүртэл. I-V анги: ' + statusLabel(curWeek.statusIV) + ', VI-IX анги: ' + statusLabel(curWeek.statusVIIX) + ', X-XII анги: ' + statusLabel(curWeek.statusXXII) + '.',
      time: 'Автомат мэдэгдэл'
    });
  }

  // Upcoming амралт
  const nextAmralt = data.weeks.find(w => w.weekNo > curWeekNo && (w.statusIV === 'А' || w.statusVIIX === 'А' || w.statusXXII === 'А'));
  if (nextAmralt) {
    const daysUntil = Math.ceil((U.parseYMD(nextAmralt.monday) - today) / (1000*60*60*24));
    notices.push({
      type: 'warn',
      symbol: 'А',
      title: 'Дараагийн амралт: ' + nextAmralt.weekNo + '-р долоо хоног',
      text: nextAmralt.monday + '-ээс эхэлнэ. Одоо ' + daysUntil + ' хоног үлдсэн байна.',
      time: 'Автомат мэдэгдэл'
    });
  }

  // Upcoming шалгалт
  const nextShalgalt = data.weeks.find(w => w.weekNo > curWeekNo && (w.statusIV === 'Ш' || w.statusVIIX === 'Ш' || w.statusXXII === 'Ш'));
  if (nextShalgalt) {
    const daysUntil = Math.ceil((U.parseYMD(nextShalgalt.monday) - today) / (1000*60*60*24));
    notices.push({
      type: 'new',
      symbol: 'Ш',
      title: 'Шалгалтын долоо хоног ойртож байна',
      text: nextShalgalt.weekNo + '-р долоо хоног (' + nextShalgalt.monday + '). Одоо ' + daysUntil + ' хоног үлдсэн. Бэлтгэлээ базаана уу.',
      time: 'Автомат мэдэгдэл'
    });
  }

  // Upcoming БД
  const nextBD = data.weeks.find(w => w.weekNo > curWeekNo && (w.statusIV === 'БД' || w.statusVIIX === 'БД' || w.statusXXII === 'БД'));
  if (nextBD) {
    notices.push({
      type: '',
      symbol: 'БД',
      title: 'Бие даалтын долоо хоног: ' + nextBD.weekNo + '-р долоо хоног',
      text: nextBD.monday + '-ээс эхлэх бие даалтын хугацаа. Даалгавраа урьдчилан бэлдэж, оршин суудаг орон нутгийн онцлогт тохируулна уу.',
      time: 'Автомат мэдэгдэл'
    });
  }

  // Manual/general notices — keep general and useful
  notices.push({
    type: 'warn',
    symbol: '!',
    title: 'Тушаалын хэрэгжилт',
    text: '2025 оны А/95 дугаар тушаал хүчингүй болсныг тооцно. Бүх хэлбэрийн ерөнхий боловсролын сургуульд A/211 тушаалын хавсралтаар батлагдсан бүтэц мөрдөгдөнө.',
    time: 'Тогтмол мэдэгдэл'
  });

  notices.push({
    type: '',
    symbol: '?',
    title: 'Бие даалт, цахим сургалтын хугацаа',
    text: 'Бие даалт, цахим сургалтын долоо хоногийг тооцох бөгөөд бие даалтын үйл ажиллагааг орон нутаг, сургуулийн онцлогт нийцүүлэн суралцагчдад ачаалал өгөхгүйгээр зохион байгуулна.',
    time: 'Тушаалын тайлбар'
  });

  return notices;
}

// -------- CONTACT --------

function pageContact() {
  const container = h('div', { class: 'content' });
  container.appendChild(h('div', { class: 'page-header' },
    h('h1', { class: 'page-title' }, 'Холбоо барих'),
    h('p', { class: 'page-desc' }, 'Сургуулийн удирдлагын мэдээлэл, харилцах утас.')
  ));

  const grid = h('div', { class: 'contact-grid' },
    h('div', { class: 'contact-card' },
      h('h2', { style: { fontFamily: 'var(--font-display)', fontSize: '18px', color: 'var(--navy-900)', margin: '0 0 12px' } }, 'Сургууль'),
      contactRow('Албан ёсны нэр', 'Сүхбаатар аймгийн Баруун-урт сумын Ерөнхий боловсролын 2 дугаар сургууль'),
      contactRow('Захирал', 'С. БАТЧУЛУУН'),
      contactRow('Байршил', 'Сүхбаатар аймаг, Баруун-урт сум'),
      contactRow('Хичээлийн жил', '2026 — 2027')
    ),
    h('div', { class: 'contact-card' },
      h('h2', { style: { fontFamily: 'var(--font-display)', fontSize: '18px', color: 'var(--navy-900)', margin: '0 0 12px' } }, 'Тушаалын мэдээлэл'),
      contactRow('Тушаал', 'A/211'),
      contactRow('Огноо', '2026 оны 07 сарын 08'),
      contactRow('Гарын үсэг', 'Л. ЭНХ-АМГАЛАН'),
      contactRow('Албан тушаал', 'Боловсролын сайд'),
      contactRow('Улсын бүртгэлийн дугаар', '1426010508')
    )
  );
  container.appendChild(grid);

  // Legal ref
  container.appendChild(h('div', { class: 'card', style: { marginTop: '20px' } },
    h('div', { class: 'card-header' },
      h('div', { class: 'card-title' }, 'Хууль эрх зүйн үндэслэл')
    ),
    h('div', { style: { fontSize: '13px', lineHeight: '1.7', color: 'var(--gray-700)' } },
      h('p', {}, 'Монгол Улсын Засгийн газрын тухай хуулийн 24 дүгээр зүйлийн 2 дахь хэсэг, Сургуулийн өмнөх болон ерөнхий боловсролын тухай хуулийн 5 дугаар зүйлийн 5.4 дэх хэсэг, Боловсролын судалгааны үндэсний хүрээлэнгийн 2026 оны 6 дугаар сарын 09-ний өдрийн 01/132 дугаар албан бичгээр ирүүлсэн саналыг тус тус үндэслэн ТУШААХ нь:'),
      h('p', {}, '1. Нийслэлийн ерөнхий боловсролын сургуулийн хичээлийн жилийн бүтцийг нэгдүгээр, аймаг, сумын ерөнхий боловсролын сургуулийн хичээлийн жилийн бүтцийг хоёрдугаар хавсралтаар тус тус шинэчлэн батласугай.'),
      h('p', {}, '2. Энэхүү тушаалын хавсралтаар батлагдсан хичээлийн жилийн бүтцийг 2026-2027 оны хичээлийн жилээс эхлэн өмчийн бүх хэлбэрийн ерөнхий боловсролын сургуульд мөрдсүгэй.')
    )
  ));

  return container;
}

function contactRow(label, value) {
  return h('div', { class: 'contact-row' },
    h('div', { class: 'contact-label' }, label),
    h('div', { class: 'contact-value' }, value)
  );
}

// -------- RENDER --------

function render() {
  const root = document.getElementById('root');
  root.innerHTML = '';

  const app = h('div', { class: 'app' });
  app.appendChild(renderSidebar());

  const main = h('div', { class: 'main' });
  main.appendChild(renderTopbar());

  const routeMap = {
    home: pageHome,
    structure: pageStructure,
    schedule: pageSchedule,
    documents: pageDocuments,
    notifications: pageNotifications,
    contact: pageContact,
    reports: () => window.AppExtras.pageReports(),
    'ai-report': () => window.AppExtras.pageAIReport(),
    'admin-activities': () => window.AppExtras.pageAdminActivities(),
    'admin-users': () => window.AppExtras.pageUsers(),
  };
  const page = routeMap[state.route] || pageHome;

  // Guard: if user lost permission, redirect home
  const routeDef = ROUTES.find(r => r.id === state.route);
  if (routeDef && ((routeDef.adminOnly && !window.Auth.isAdmin()) || (routeDef.editorOnly && !window.Auth.canEdit()))) {
    state.route = 'home';
    localStorage.setItem('sch_route', 'home');
    main.appendChild(pageHome());
  } else {
    main.appendChild(page());
  }

  app.appendChild(main);
  root.appendChild(app);
}

window.__renderApp = render;

// -------- INIT --------

window.addEventListener('schoolDataReady', () => {
  render();
});

// Fallback if data already loaded before this script
if (window.__SCHOOL_DATA__) render();

})();
