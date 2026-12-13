import {bands, compare, csv, example, share, sum} from './model.mjs';

const el = id => document.getElementById(id);
const make = (tag, text = '', cls = '') => {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
};
const number = n => n.toLocaleString('en-CA');
const percent = n => n === null ? '—' : n.toFixed(1) + '%';
const portals = ['CanadaBuys', 'Nigeria · NOCOPO'];

function row(title, bins, band, pressed, action) {
  const button = make('button', '', 'months');
  button.type = 'button';
  button.setAttribute('aria-pressed', String(pressed));
  button.append(make('span', title));
  const labels = [title];
  bins.forEach((counts, side) => {
    const fraction = share(counts, band);
    const plot = make('span', '', 'plot');
    const track = make('span', '', 'track');
    const fill = make('i');
    fill.style.width = (fraction ?? 0) + '%';
    track.append(fill);
    const label = make('span', percent(fraction));
    if (fraction !== null) label.append(make('small', ' ' + number(counts[band]) + '/' + number(sum(counts))));
    labels.push(portals[side] + ' ' + (fraction === null ? 'no records' : label.textContent));
    plot.append(track, label);
    button.append(plot);
  });
  button.setAttribute('aria-label', labels.join(', '));
  button.onclick = action;
  return button;
}

function start(ca, ng) {
  const initial = compare(ca.rows, ng.rows);
  const firstYear = example(initial);
  el('firstYear').textContent = 'The earliest eligible CanadaBuys opening year here is ' + Math.min(...ca.rows.map(r => r.year)) + '.';
  const selectors = [el('ca'), el('ng')];
  const edition = [ca.edition, ng.edition];
  const year = el('year');
  let band, download;
  for (const entry of initial) year.add(new Option(entry.year, entry.year));
  [ca,ng].forEach((data, i) => {
    selectors[i].add(new Option('All methods',''));
    for (const name of [...new Set(data.rows.map(r => r.method))].sort()) {
      selectors[i].add(new Option(name,name));
    }
  });
  el('coverage').textContent = [ca,ng].map((d,i) => portals[i] + ' contributed ' +
    number(d.total - d.missing - d.rejected) + ' eligible records out of ' + number(d.total) +
    '. ' + number(d.missing) + ' lacked dates and ' + number(d.rejected) + ' failed other date checks.').join(' ');

  function render(focus = '') {
    const methods = selectors.map(s => s.value);
    const results = compare(ca.rows, ng.rows, methods);
    const {bins} = results.find(r => r.year === Number(year.value));
    const label = bands[band] + ' days';
    el('totals').replaceChildren(...bins.map((counts, i) => {
      const card = make('div', '', 'total');
      card.append(make('span', portals[i] + ' · ' + year.value),
        make('strong', percent(share(counts,band))),
        make('p', sum(counts) ? number(counts[band]) + ' of ' + number(sum(counts)) +
          ' windows lasted ' + label + '.' : 'No eligible records with these filters.'));
      return card;
    }));
    const [left,right] = bins.map(counts => share(counts,band));
    const gap = Math.abs(left-right).toFixed(1);
    let message = 'Try a different year or method to get records on both sides.';
    if (left !== null && right !== null) {
      message = Number(gap) ? 'The share for ' + label + ' was ' + gap + ' percentage points higher in ' +
        (left > right ? 'CanadaBuys' : 'NOCOPO') + '.' : 'The shares were within 0.05 percentage points.';
      if (bins.some(counts => sum(counts) < 100)) message += ' At least one sample has fewer than 100 records.';
    }
    el('finding').textContent = message;
    el('bars').replaceChildren(...bands.map((name, index) =>
      row(name, bins, index, index === band, () => { band = index; render('bars'); })));
    el('year-title').textContent = 'Share lasting ' + label + ' by opening year';
    el('trend').replaceChildren(...results.map(item =>
      row(item.year, item.bins, band, String(item.year) === year.value, () => {
        year.value = item.year;
        render('trend');
        el('comparison').scrollIntoView();
        year.focus({preventScroll:true});
      })));
    const params = new URLSearchParams({year:year.value, band});
    selectors.forEach(s => { if (s.value) params.set(s.id, s.value); });
    el('share').href = '#' + params;
    if (download) URL.revokeObjectURL(download);
    download = URL.createObjectURL(new Blob([csv(results, methods, edition)],{type:'text/csv;charset=utf-8'}));
    el('download').href = download;
    if (focus === 'bars') el('bars').children[band].focus({preventScroll:true});
  }

  function restore(params) {
    const selected = Number(params.get('year'));
    year.value = initial.some(row => row.year === selected) ? selected : firstYear;
    band = /^[0-3]$/.test(params.get('band')) ? Number(params.get('band')) : 3;
    selectors.forEach(s => {
      s.value = params.get(s.id) || '';
      if (s.selectedIndex === -1) s.selectedIndex = 0;
    });
    render();
  }
  for (const control of [year,...selectors]) control.onchange = () => render();
  el('reset').onclick = event => {
    event.preventDefault();
    history.replaceState(null, '', location.pathname + location.search);
    restore(new URLSearchParams());
  };
  const fromHash = () => new URLSearchParams(location.hash.slice(1));
  window.addEventListener('hashchange', () => {
    if (fromHash().has('year') || !location.hash) restore(fromHash());
  });
  restore(fromHash());
  el('explorer').hidden = false;
}
async function get(path) {
  const result = await fetch('../sources/' + path + '.json');
  if (!result.ok) throw new Error('Data unavailable');
  return result.json();
}
Promise.all([get('chile'), get('nigeria')]).then(([ca,ng]) => start(ca.canada_periods,ng))
  .catch(() => {el('edition').append(' The comparison could not load. Please reload or follow the source links below.');});
