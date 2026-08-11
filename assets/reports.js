// ============================================================
// Reports store + AI generation
// ============================================================

(function() {
  const REPORTS_KEY = 'sch_reports';
  const ACTIVITY_REPORTS_KEY = 'sch_activity_reports';
  // Activity reports: {activityId: {summary, images: [url], updatedAt, updatedBy}}
  // Reports: [{id, mode, scope, range, content, createdAt, createdBy}]

  function loadReports() {
    try { return JSON.parse(localStorage.getItem(REPORTS_KEY) || '[]'); } catch { return []; }
  }
  function saveReports(list) {
    localStorage.setItem(REPORTS_KEY, JSON.stringify(list));
    window.dispatchEvent(new Event('reportsChanged'));
  }

  function loadActivityReports() {
    try { return JSON.parse(localStorage.getItem(ACTIVITY_REPORTS_KEY) || '{}'); } catch { return {}; }
  }
  function saveActivityReports(map) {
    localStorage.setItem(ACTIVITY_REPORTS_KEY, JSON.stringify(map));
    window.dispatchEvent(new Event('activityReportsChanged'));
  }

  function getActivityReport(activityId) {
    return loadActivityReports()[activityId] || null;
  }

  function upsertActivityReport(activityId, patch) {
    if (!window.Auth?.canEdit()) return { ok: false, error: 'Танд эрх байхгүй' };
    const map = loadActivityReports();
    const existing = map[activityId] || { summary: '', images: [] };
    map[activityId] = {
      ...existing,
      ...patch,
      updatedAt: new Date().toISOString(),
      updatedBy: window.Auth.currentUser()?.username || 'unknown'
    };
    saveActivityReports(map);
    return { ok: true, report: map[activityId] };
  }

  function deleteActivityReport(activityId) {
    if (!window.Auth?.canEdit()) return { ok: false, error: 'Танд эрх байхгүй' };
    const map = loadActivityReports();
    delete map[activityId];
    saveActivityReports(map);
    return { ok: true };
  }

  // ------- AI report generation -------

  const MN_MONTHS_LONG = ['Нэгдүгээр сар','Хоёрдугаар сар','Гуравдугаар сар','Дөрөвдүгээр сар','Тавдугаар сар','Зургаадугаар сар','Долдугаар сар','Наймдугаар сар','Есдүгээр сар','Аравдугаар сар','Арван нэгдүгээр сар','Арван хоёрдугаар сар'];

  function getActivitiesForScope(scope, params) {
    const U = window.SchoolUtil;
    const A = window.Activities;
    if (scope === 'day') {
      return { list: A.activitiesOn(params.date), title: params.date + ' өдрийн тайлан' };
    }
    if (scope === 'week') {
      const start = U.parseYMD(params.weekMonday);
      const end = new Date(start);
      end.setDate(start.getDate() + 6);
      return {
        list: A.activitiesInRange(U.ymd(start), U.ymd(end)),
        title: params.weekMonday + '-ээс ' + U.ymd(end) + ' хүртэлх долоо хоногийн тайлан'
      };
    }
    if (scope === 'month') {
      return {
        list: A.activitiesInMonth(params.year, params.month),
        title: params.year + ' оны ' + MN_MONTHS_LONG[params.month - 1] + '-ын тайлан'
      };
    }
    if (scope === 'custom') {
      return {
        list: A.activitiesInRange(params.startDate, params.endDate),
        title: params.startDate + '-ээс ' + params.endDate + ' хүртэлх тайлан'
      };
    }
    return { list: [], title: 'Тайлан' };
  }

  async function generateAIReport({ mode, scope, params }) {
    if (!window.Auth?.canEdit()) return { ok: false, error: 'Танд эрх байхгүй' };
    const { list, title } = getActivitiesForScope(scope, params);
    const actReports = loadActivityReports();

    if (list.length === 0) {
      return { ok: false, error: 'Энэ хугацаанд ямар нэг үйл ажиллагаа алга' };
    }

    // Build data block for AI
    const dataLines = list.map(a => {
      const rep = actReports[a.id];
      const summary = rep?.summary ? ' | Товч тайлан: ' + rep.summary : '';
      return `- ${a.date} — ${a.text}${summary}`;
    }).join('\n');

    const school = window.__SCHOOL_DATA__?.school?.name || 'ЕБС-ийн 2 дугаар сургууль';

    let prompt;
    if (mode === 'brief') {
      prompt = `Та бол Монгол Улсын ерөнхий боловсролын сургуулийн албан ёсны тайлан бичих туслах.
Дараах үйл ажиллагааны жагсаалт болон товч тайлангийн хамт нэгтгэсэн ТОВЧ ТАЙЛАН бичнэ үү.

Сургууль: ${school}
Тайлангийн нэр: ${title}
Хугацаа: ${title}
Үйл ажиллагааны тоо: ${list.length}

Үйл ажиллагааны жагсаалт:
${dataLines}

Шаардлага:
- Албан ёсны, боловсролын салбарын хэв маяг
- 200-350 үг
- Тоон үзүүлэлт, гол ололт, ерөнхий дүгнэлт орсон байх
- Гарчиг, товч танилцуулга, үйл ажиллагааны хэрэгжилт, дүгнэлт гэсэн 4 бүлэгтэй
- Markdown ашиглан бүтэц зохион байгуул (## гарчиг, - жагсаалт г.м.)
- Монгол хэлээр бичнэ үү`;
    } else {
      prompt = `Та бол Монгол Улсын ерөнхий боловсролын сургуулийн албан ёсны тайлан бичих туслах.
Дараах үйл ажиллагааны жагсаалт болон товч тайлангийн хамт нэгтгэсэн ДЭЛГЭРЭНГҮЙ БҮТЭЦТЭЙ ТАЙЛАН бичнэ үү.

Сургууль: ${school}
Тайлангийн нэр: ${title}
Хугацаа: ${title}
Үйл ажиллагааны тоо: ${list.length}

Үйл ажиллагааны жагсаалт:
${dataLines}

Шаардлага:
- Албан ёсны, боловсролын салбарын хэв маяг
- 500-800 үг
- Дараах бүтцийг хатуу мөрдөнө үү (Markdown):

# ${title}

## Нэг. Ерөнхий мэдээлэл
(Сургуулийн нэр, хугацаа, тайлангийн зорилго)

## Хоёр. Хэрэгжүүлсэн үйл ажиллагаа
(Үйл ажиллагаа тус бүрийг хугацаагаар нь бүлэглэн бичих, гол үр дүн)

## Гурав. Тоон үзүүлэлт ба ололт амжилт
(Хэрэгжилтийн хувь, оролцогчид, гол амжилтуудыг тоймлон)

## Дөрөв. Тулгамдсан асуудал ба сургамж
(Хүндрэлтэй байсан асуудлууд, шийдвэрлэсэн арга)

## Тав. Дүгнэлт ба цаашдын зорилт
(Ерөнхий дүгнэлт болон дараагийн үе шатны зорилт)

- Монгол хэлээр, албан ёсны өнгө аясаар бичнэ үү
- Тодорхой огноо, тоог оруулж баримтжуулна уу`;
    }

    try {
      const content = await window.genspark.complete(prompt);
      const report = {
        id: 'r_' + Date.now(),
        mode, scope, params,
        title,
        content,
        activitiesCount: list.length,
        createdAt: new Date().toISOString(),
        createdBy: window.Auth.currentUser()?.username || 'unknown',
        createdByName: window.Auth.currentUser()?.displayName || 'unknown'
      };
      const list2 = loadReports();
      list2.unshift(report);
      saveReports(list2);
      return { ok: true, report };
    } catch (e) {
      return { ok: false, error: 'AI-ийн хариу авахад алдаа гарлаа: ' + (e.message || e) };
    }
  }

  function deleteReport(id) {
    if (!window.Auth?.isAdmin()) return { ok: false, error: 'Зөвхөн админ устгах эрхтэй' };
    const list = loadReports().filter(r => r.id !== id);
    saveReports(list);
    return { ok: true };
  }

  function getReport(id) {
    return loadReports().find(r => r.id === id);
  }

  function getAll() {
    return loadReports();
  }

  window.Reports = {
    getAll, getReport, deleteReport, generateAIReport,
    getActivityReport, upsertActivityReport, deleteActivityReport,
    getActivitiesForScope,
  };
})();
