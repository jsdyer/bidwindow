// The printed calendar date drives filtering, even when a time-zone conversion crosses midnight.
export function dateFor(value) {
  const day = /^(\d{4}-\d{2}-\d{2})(?:T|\s|$)/.exec(value)?.[1];
  const millis = Date.parse(day + 'T00:00:00Z');
  return day && day >= '0001-01-01' && Number.isFinite(millis) &&
    new Date(millis).toISOString().slice(0, 10) === day ? day : '';
}

export function instant(value) {
  if (!dateFor(value) || !/^\d{4}-\d\d-\d\dT\d\d:\d\d(?::\d\d(?:\.\d+)?)?(?:Z|[+-]\d\d:\d\d)$/.test(value)) return null;
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date;
}

export function weekFrom(start) {
  const first = Date.parse(start + 'T00:00:00Z');
  return Array.from({length: 7}, (_, i) => new Date(first + i * 86400000).toISOString().slice(0, 10));
}

function fold(value) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

export function prepare({notice, title, agency, posted, deadline}) {
  return {
    notice, title, agency, posted, deadline, day: dateFor(deadline), time: instant(deadline),
    department: agency.split('.')[0].trim() || 'Unspecified agency',
    search: fold([title, agency, notice].join(' '))
  };
}

export function filter(rows, {text, agency, deadline, sort, asof}) {
  const words = fold(text).trim().split(/\s+/).filter(Boolean);
  const week = weekFrom(asof);
  const scope = rows.filter(row => (!agency || row.department === agency) &&
    words.every(word => row.search.includes(word)));
  const counts = week.map(date => scope.filter(row => row.day === date).length);
  const matches = scope.filter(({day}) => {
    if (!deadline) return true;
    if (deadline === 'missing') return !day;
    if (deadline === 'upcoming') return day >= asof;
    if (deadline === 'past') return day && day < asof;
    if (deadline === 'week') return week.includes(day);
    return day === deadline;
  });
  // When several notices share a posting day, show upcoming dates before earlier ones.
  const group = day => !day ? 2 : day < asof ? 1 : 0;
  matches.sort((a, b) => {
    if (sort === 'newest') {
      const order = b.posted.localeCompare(a.posted) || group(a.day) - group(b.day);
      if (order) return order;
    }
    if (sort !== 'title') {
      const order = (a.day || '9999-99-99').localeCompare(b.day || '9999-99-99');
      if (order) return order;
      const at = a.time, bt = b.time;
      if (at && bt && +at !== +bt) return at - bt;
      if (!!at !== !!bt) return at ? -1 : 1;
    }
    return a.title.localeCompare(b.title, 'en') || a.notice.localeCompare(b.notice);
  });
  return {matches, week, counts};
}

function csvCell(value) {
  // Spreadsheet importers can treat a quoted cell as a formula, even after whitespace.
  const guard = /^[\s\u0000-\u001f]*[=+@\-＝＋＠－]|^[\r\n\t]/.test(value) ? "'" : '';
  return '"' + guard + value.replaceAll('"', '""') + '"';
}

export function csv(rows) {
  const fields = ['Notice ID', 'Title', 'Agency', 'Posted', 'Response deadline as supplied', 'SAM.gov URL'];
  const data = rows.map(row => [row.notice, row.title, row.agency, row.posted, row.deadline,
    'https://sam.gov/opp/' + row.notice + '/view']);
  return '\ufeff' + [fields, ...data].map(values => values.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
