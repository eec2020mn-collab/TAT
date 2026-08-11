// Load data/school.json once and expose helpers on window.
(async function() {
  const res = await fetch('data/school.json');
  const data = await res.json();
  window.__SCHOOL_DATA__ = data;

  // Utilities on window.SchoolUtil
  const MN_DAYS = ['Ням','Даваа','Мягмар','Лхагва','Пүрэв','Баасан','Бямба'];
  const MN_DAYS_SHORT = ['Нм','Дв','Мг','Лх','Пү','Ба','Бя'];
  const MN_MONTHS = ['1-р сар','2-р сар','3-р сар','4-р сар','5-р сар','6-р сар','7-р сар','8-р сар','9-р сар','10-р сар','11-р сар','12-р сар'];
  const MN_MONTHS_LONG = ['Нэгдүгээр сар','Хоёрдугаар сар','Гуравдугаар сар','Дөрөвдүгээр сар','Тавдугаар сар','Зургаадугаар сар','Долдугаар сар','Наймдугаар сар','Есдүгээр сар','Аравдугаар сар','Арван нэгдүгээр сар','Арван хоёрдугаар сар'];

  function parseYMD(s) {
    const [y,m,d] = s.split('-').map(Number);
    return new Date(y, m-1, d);
  }
  function ymd(d) {
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  }
  function isSameDay(a, b) {
    return a.getFullYear()===b.getFullYear() && a.getMonth()===b.getMonth() && a.getDate()===b.getDate();
  }

  // "Today" — persist to localStorage so demo mode can override.
  function getToday() {
    const override = localStorage.getItem('sch_today_override');
    if (override) return parseYMD(override);
    return new Date();
  }

  function getCurrentWeekNo() {
    const today = getToday();
    const start = parseYMD(data.weekStart);
    // Monday of that week
    const daysSinceStart = Math.floor((today - start) / (1000*60*60*24));
    const weekNo = Math.floor(daysSinceStart / 7) + 1;
    if (weekNo < 1) return 1;
    if (weekNo > 42) return 42;
    return weekNo;
  }

  function getUliralForWeek(weekNo) {
    const w = data.weeks.find(w => w.weekNo === weekNo);
    return w?.uliral || '';
  }

  function activitiesOn(dateStr) {
    if (window.Activities) return window.Activities.activitiesOn(dateStr);
    return data.activities.filter(a => a.date === dateStr);
  }
  function activitiesInMonth(year, month) {
    if (window.Activities) return window.Activities.activitiesInMonth(year, month);
    return data.activities.filter(a => a.year === year && a.month === month);
  }

  window.SchoolUtil = {
    parseYMD, ymd, isSameDay, getToday, getCurrentWeekNo, getUliralForWeek,
    activitiesOn, activitiesInMonth,
    MN_DAYS, MN_DAYS_SHORT, MN_MONTHS, MN_MONTHS_LONG,
  };

  // Signal ready
  window.dispatchEvent(new Event('schoolDataReady'));
})();
