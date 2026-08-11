// ============================================================
// Activities Store — base school.json + localStorage overrides
// ============================================================

(function() {
  const OVERRIDES_KEY = 'sch_activities_overrides';
  // overrides = { edits: {baseId: {text?, date?, month?, day?, year?}}, deletes: [baseId, ...], additions: [{id, date, ...}] }

  function loadOverrides() {
    try {
      const raw = localStorage.getItem(OVERRIDES_KEY);
      if (!raw) return { edits: {}, deletes: [], additions: [] };
      const o = JSON.parse(raw);
      return { edits: o.edits || {}, deletes: o.deletes || [], additions: o.additions || [] };
    } catch {
      return { edits: {}, deletes: [], additions: [] };
    }
  }

  function saveOverrides(o) {
    localStorage.setItem(OVERRIDES_KEY, JSON.stringify(o));
    // Rebuild merged list on window
    window.__ACTIVITIES__ = buildMerged();
    window.dispatchEvent(new Event('activitiesChanged'));
  }

  // Assign stable id to base activities (by index)
  function baseWithIds() {
    const data = window.__SCHOOL_DATA__;
    if (!data) return [];
    return data.activities.map((a, i) => ({
      ...a,
      id: a.id || ('base_' + i),
      _base: true
    }));
  }

  function buildMerged() {
    const overrides = loadOverrides();
    const base = baseWithIds();
    const deleteSet = new Set(overrides.deletes);
    const editMap = overrides.edits;

    const merged = [];
    for (const a of base) {
      if (deleteSet.has(a.id)) continue;
      const edit = editMap[a.id];
      if (edit) {
        merged.push({
          ...a,
          text: edit.text ?? a.text,
          date: edit.date ?? a.date,
          month: edit.month ?? a.month,
          day: edit.day ?? a.day,
          year: edit.year ?? a.year,
          _edited: true
        });
      } else {
        merged.push(a);
      }
    }
    // Additions
    for (const a of overrides.additions) {
      merged.push({ ...a, _custom: true });
    }
    // Sort by date
    merged.sort((a, b) => (a.date || '').localeCompare(b.date || ''));
    return merged;
  }

  function getAll() {
    if (!window.__ACTIVITIES__) window.__ACTIVITIES__ = buildMerged();
    return window.__ACTIVITIES__;
  }

  function getById(id) {
    return getAll().find(a => a.id === id);
  }

  function activitiesOn(dateStr) {
    return getAll().filter(a => a.date === dateStr);
  }

  function activitiesInMonth(year, month) {
    return getAll().filter(a => a.year === year && a.month === month);
  }

  function activitiesInRange(startDate, endDate) {
    return getAll().filter(a => a.date >= startDate && a.date <= endDate);
  }

  // ---- CRUD ----

  function updateActivity(id, patch) {
    if (!window.Auth?.canEdit()) return { ok: false, error: 'Танд эрх байхгүй' };
    const overrides = loadOverrides();
    const item = getById(id);
    if (!item) return { ok: false, error: 'Үйл ажиллагаа олдсонгүй' };

    // Normalize date if changed
    let normalized = { ...patch };
    if (patch.date) {
      const [y, m, d] = patch.date.split('-').map(Number);
      normalized.year = y;
      normalized.month = m;
      normalized.day = d;
    } else if (patch.year || patch.month || patch.day) {
      const y = patch.year ?? item.year;
      const m = patch.month ?? item.month;
      const d = patch.day ?? item.day;
      normalized.year = y;
      normalized.month = m;
      normalized.day = d;
      normalized.date = y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0');
    }

    if (id.startsWith('base_')) {
      overrides.edits[id] = { ...(overrides.edits[id] || {}), ...normalized };
    } else {
      // custom item
      const idx = overrides.additions.findIndex(a => a.id === id);
      if (idx === -1) return { ok: false, error: 'Үйл ажиллагаа олдсонгүй' };
      overrides.additions[idx] = { ...overrides.additions[idx], ...normalized };
    }
    saveOverrides(overrides);
    return { ok: true };
  }

  function addActivity(data) {
    if (!window.Auth?.canEdit()) return { ok: false, error: 'Танд эрх байхгүй' };
    if (!data.text || !data.date) return { ok: false, error: 'Нэр, огноо заавал байх ёстой' };
    const [y, m, d] = data.date.split('-').map(Number);
    const overrides = loadOverrides();
    const newAct = {
      id: 'custom_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      text: data.text.trim(),
      date: data.date,
      year: y,
      month: m,
      day: d,
      createdBy: window.Auth.currentUser()?.username || 'unknown',
      createdAt: new Date().toISOString()
    };
    overrides.additions.push(newAct);
    saveOverrides(overrides);
    return { ok: true, activity: newAct };
  }

  function deleteActivity(id) {
    if (!window.Auth?.canEdit()) return { ok: false, error: 'Танд эрх байхгүй' };
    const overrides = loadOverrides();
    if (id.startsWith('base_')) {
      if (!overrides.deletes.includes(id)) overrides.deletes.push(id);
      // also clear edits
      delete overrides.edits[id];
    } else {
      overrides.additions = overrides.additions.filter(a => a.id !== id);
    }
    saveOverrides(overrides);
    return { ok: true };
  }

  function resetOverrides() {
    if (!window.Auth?.isAdmin()) return { ok: false, error: 'Танд эрх байхгүй' };
    localStorage.removeItem(OVERRIDES_KEY);
    window.__ACTIVITIES__ = buildMerged();
    window.dispatchEvent(new Event('activitiesChanged'));
    return { ok: true };
  }

  function exportJSON() {
    const data = {
      exportedAt: new Date().toISOString(),
      exportedBy: window.Auth?.currentUser()?.username || 'guest',
      activities: getAll()
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'togtmol-ajlyn-tolovlogoo-' + new Date().toISOString().slice(0, 10) + '.json';
    a.click();
    URL.revokeObjectURL(url);
  }

  window.Activities = {
    getAll, getById, activitiesOn, activitiesInMonth, activitiesInRange,
    updateActivity, addActivity, deleteActivity, resetOverrides, exportJSON,
    buildMerged,
  };

  // Initialize once data is ready
  window.addEventListener('schoolDataReady', () => {
    window.__ACTIVITIES__ = buildMerged();
  });
  if (window.__SCHOOL_DATA__) {
    window.__ACTIVITIES__ = buildMerged();
  }
})();
