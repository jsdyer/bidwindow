import {dateFor, prepare, filter, weekFrom, csv} from './model.mjs?v=1';

const el = id => document.getElementById('sam-' + id);
const format = options => new Intl.DateTimeFormat('en-US', {...options, timeZone: 'UTC'});
const date = format({day: 'numeric', month: 'short', year: 'numeric'});
const weekday = format({weekday: 'short'});
const monthDay = format({day: 'numeric', month: 'short'});
const local = new Intl.DateTimeFormat(undefined, {
  month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short'
});
const asDate = day => new Date(day + 'T00:00:00Z');
const pretty = day => date.format(asDate(day));
const today = () => new Date().toISOString().slice(0, 10);

function node(tag, text, className) {
  const item = document.createElement(tag);
  item.textContent = text;
  if (className) item.className = className;
  return item;
}

function decorate(item, row) {
  const body = node('div', '', 'sam-body');
  const heading = node('h3', '');
  const link = item.querySelector('a');
  link.setAttribute('aria-label', row.title + ' on SAM.gov');
  heading.append(link);
  const details = node('details', '');
  details.append(node('summary', 'Notice details'),
    node('p', row.agency.split('.').join(' › ') || 'Agency not supplied'),
    node('p', 'Notice ID · ' + row.notice),
    node('p', 'Response deadline as supplied · ' + (row.deadline || 'Check SAM.gov')));
  const time = row.time;
  if (time) details.append(node('p', 'Your time · ' + local.format(time)));
  body.append(node('p', row.department, 'sam-department'), heading,
    node('span', 'Posted ' + pretty(row.posted), 'sam-posted'), details);
  const due = node('div', '', 'sam-due');
  due.append(node('span', 'Response due'), node('strong', row.day ? pretty(row.day) : 'Check notice'));
  if (row.day && time) {
    const [, clock, zone] = row.deadline.match(/T([\d:]+(?:\.\d+)?)(.+)/);
    due.append(node('span', clock.replace(/^(\d\d:\d\d):00$/, '$1') + ' UTC' + (zone === 'Z' ? '' : zone)));
  } else if (row.deadline && row.day) {
    due.append(node('span', 'Check time on SAM.gov'));
  }
  if (row.day && row.day < row.posted) due.append(node('b', 'Before posting date · verify on SAM.gov', 'sam-warning'));
  item.classList.add('sam-notice');
  item.replaceChildren(body, due);
}

function mount(list) {
  const items = [...list.querySelectorAll('[data-notice]')];
  const rows = items.map(item => prepare(item.dataset));
  const elements = new Map(rows.map((row, i) => [row, items[i]]));
  rows.forEach(row => decorate(elements.get(row), row));

  // The build supplies the first-page count and the original query window even without JS.
  const coverage = el('results').querySelector('p');
  const dates = rows.map(row => row.posted).sort();
  coverage.textContent = coverage.textContent.replace(/^Posted /, 'SAM.gov posting window · ');
  el('coverage').append(coverage);
  const period = dates[0] === dates.at(-1) ? pretty(dates[0]) : pretty(dates[0]) + ' – ' + pretty(dates.at(-1));
  const sample = node('p', 'First page only · Posted ' + period, 'sam-sample');
  const checked = coverage.textContent.match(/Checked \d{4}-\d\d-\d\d UTC/);
  if (checked) sample.append(' · ', node('span', 'Checked ' + pretty(checked[0].slice(8, 18)) + ' UTC'));
  const jump = node('a', '', 'sam-jump');
  jump.href = '#sam-toolbar';
  sample.append(jump);
  el('search').querySelector('.sam-row').after(sample);

  const params = new URLSearchParams(location.search);
  const agencies = [...new Set(rows.map(row => row.department))].sort();
  const agency = params.get('agency') || '';
  for (const name of agencies) el('agency').add(new Option(name, name));
  // Never turn a link to a department absent from the latest sample into "All agencies".
  if (agency && !agencies.includes(agency)) el('agency').add(new Option(agency + ' (absent)', agency));
  el('agency').value = agency;
  el('text').value = params.get('text') || '';
  if (['title', 'deadline'].includes(params.get('sort'))) el('sort').value = params.get('sort');
  const validStart = day => day && day === dateFor(day) && day <= el('asof').max;
  el('asof').value = validStart(params.get('asof')) ? params.get('asof') : today();
  const days = Array.from({length: 7}, () => {
    const button = node('button', '');
    button.type = 'button';
    button.addEventListener('click', () => toggle(button.value));
    el('days').append(button);
    return button;
  });

  function toggle(value) {
    el('deadline').value = el('deadline').value === value ? '' : value;
    update();
  }

  function calendar(asof, selected) {
    if (!validStart(asof)) return;
    el('asof').value = asof;
    const previous = [...el('specific').children].findIndex(option => option.value === selected);
    const week = weekFrom(asof);
    el('specific').replaceChildren(...week.map(day => new Option(pretty(day), day)));
    el('deadline').value = previous >= 0 ? week[previous] : selected;
    if (el('deadline').selectedIndex === -1) el('deadline').value = '';
    el('range').textContent = monthDay.format(asDate(week[0])) + ' – ' + pretty(week[6]);
  }

  let current;
  function update() {
    const state = Object.fromEntries(['text', 'agency', 'deadline', 'sort', 'asof'].map(key => [key, el(key).value]));
    const {matches, week, counts} = filter(rows, state);
    current = matches;
    const peak = Math.max(1, ...counts);
    days.forEach((button, i) => {
      const day = asDate(week[i]);
      button.value = week[i];
      button.setAttribute('aria-pressed', String(button.value === state.deadline));
      button.setAttribute('aria-label', pretty(week[i]) + ' · ' + counts[i] + (counts[i] === 1 ? ' response' : ' responses'));
      button.replaceChildren(node('span', weekday.format(day)), node('b', day.getUTCDate()), node('strong', counts[i]));
      button.style.setProperty('--share', (counts[i] / peak * 100) + '%');
    });
    el('week').setAttribute('aria-pressed', String(state.deadline === 'week'));
    el('week').textContent = state.deadline === 'week' ? 'Show all dates' : 'Show 7 days';
    for (const item of items) item.hidden = true;
    const visible = document.createDocumentFragment();
    for (const row of matches) {
      const item = elements.get(row);
      item.hidden = false;
      item.classList.toggle('sam-soon', week.includes(row.day));
      visible.append(item);
    }
    list.prepend(visible);
    el('found').textContent = matches.length + ' of ' + rows.length + (rows.length === 1 ? ' notice' : ' notices');
    jump.textContent = matches.length ? 'View ' + matches.length + (matches.length === 1 ? ' notice' : ' notices') : 'No matches';
    el('empty').hidden = matches.length > 0;
    el('export').disabled = !matches.length;
    el('fallback').hidden = true;
    el('copy-status').textContent = '';

    const url = new URL(location.href);
    for (const [key, value] of Object.entries(state)) {
      if (!value || (key === 'sort' && value === 'newest') ||
          (key === 'asof' && value === today() && !state.deadline)) {
        url.searchParams.delete(key);
      } else url.searchParams.set(key, value);
    }
    history.replaceState(null, '', url);
  }

  function reset() {
    el('text').value = el('agency').value = '';
    el('sort').value = 'newest';
    calendar(today(), '');
    update();
    el('text').focus();
  }

  el('asof').addEventListener('change', () => {
    const day = el('asof').value;
    calendar(validStart(day) ? day : today(), el('deadline').value);
    update();
  });
  el('week').addEventListener('click', () => toggle('week'));
  el('text').addEventListener('input', update);
  for (const id of ['agency', 'deadline', 'sort']) el(id).addEventListener('change', update);
  for (const id of ['clear', 'reset']) el(id).addEventListener('click', reset);
  el('share').addEventListener('click', async () => {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      el('copy-status').textContent = 'Link copied. It opens these filters on the latest sample.';
    } catch {
      el('link').value = url;
      el('fallback').hidden = false;
      el('link').select();
    }
  });
  el('export').addEventListener('click', () => {
    const download = node('a', '');
    download.href = URL.createObjectURL(new Blob([csv(current)], {type: 'text/csv;charset=utf-8'}));
    download.download = 'bid-window-us-sample.csv';
    download.click();
    setTimeout(() => URL.revokeObjectURL(download.href), 30000);
  });
  calendar(el('asof').value, params.get('deadline') || '');
  update();
  el('toolbar').hidden = el('search').hidden = false;
  for (const anchor of document.querySelectorAll('nav a[hidden][href^="#sam-"]')) anchor.hidden = false;
}

if (el('list')) mount(el('list'));
