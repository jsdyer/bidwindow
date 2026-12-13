import {annual, bands, csv, direction, distributions} from './model.mjs';

const get = id => document.getElementById(id);
const node = (tag, text, cls) => {
  const item = document.createElement(tag);
  if (text != null) item.textContent = text;
  if (cls) item.className = cls;
  return item;
};
const number = n => n.toLocaleString('en-CA');
const percent = (n,sign=false) => n == null ? '—' : (sign && n > 0 ? '+' : '')+n.toFixed(1)+'%';
const month = key => new Date(key+'-01T12:00:00Z').toLocaleDateString('en-CA', {month:'short',year:'numeric',timeZone:'UTC'});
const rawIndex = key => 'https://api.mercadopublico.cl/APISOCDS/OCDS/listaOCDSAgnoMes/'+key.replace('-','/')+'/0/1';
const canada = 'https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2/resource/5f1d6ffe-c038-407e-afbf-94b920286b40';
const link = (label,url) => {
  const a = node('a',label);
  a.href = url;
  return a;
};

function chartValue(value, scale, diverging, label) {
  const cell = node('span',null,'plot');
  const track = node('span',null,diverging?'track diverging':'track');
  track.setAttribute('aria-hidden','true');
  if (value != null) {
    const fill = node('i');
    const extent = value / scale * (diverging ? 50 : 100);
    fill.style.left = (diverging ? 50 + Math.min(0,extent) : 0)+'%';
    fill.style.width = Math.abs(extent)+'%';
    track.append(fill);
  }
  cell.append(track, node('span',label ?? (diverging ? percent(value,true) : number(value))));
  return cell;
}

function totalCard(row,key) {
  const isCA = key === 'canadabuys';
  const label = isCA ? 'CanadaBuys' : 'ChileCompra';
  const p = node('div',null,'total');
  const delta = row[isCA?'ca':'cl'];
  p.append(node('span',label),node('strong',delta == null ? number(row[key]) : percent(delta,true)));
  const lines = [month(row.month)+' · '+number(row[key])+(isCA?' notices':' processes')];
  if (row.previous) lines.push(month(row.previous.month)+' · '+number(row.previous[key]));
  for (const line of lines) p.append(node('p',line));
  if (isCA) p.append(link('CanadaBuys source file',canada));
  else {
    p.append(link('Index '+row.month,rawIndex(row.month)));
    if (row.previous) p.append(' · ',link(row.previous.month,rawIndex(row.previous.month)));
  }
  return p;
}

function setup(data) {
  const params = new URLSearchParams(location.hash.split('?')[1] || '');
  const rows = annual(data.months);
  const bulk = data.bulk;
  const allDates = Array.from(new Set(bulk.rows.map(r=>r.month))).sort();
  const regions = Array.from(new Set(bulk.rows.map(r=>r.region))).sort();
  const controls = ['month','metric','region','opening','band'];
  for (const {month:key} of rows.slice().reverse()) get('month').add(new Option(month(key),key));
  for (const key of allDates) get('opening').add(new Option(month(key),key));
  for (const r of regions) get('region').add(new Option(r,r));
  for (const id of controls) {
    if (Array.from(get(id).options).some(o=>o.value===params.get(id))) get(id).value=params.get(id);
  }

  function share() {
    const chart = new URLSearchParams({month:get('month').value,metric:get('metric').value});
    const area = new URLSearchParams({region:get('region').value,opening:get('opening').value,band:get('band').value});
    get('share').href = '#trend?'+chart;
    get('share-region').href = '#regions?'+area;
  }

  function trend() {
    const key = get('month').value;
    const selected = rows.find(r=>r.month===key);
    const year = rows.filter(r=>r.month.slice(0,4)===key.slice(0,4));
    const stats = direction(year);
    if (!stats.n) get('metric').value = 'counts';
    get('metric').options[0].disabled = !stats.n;
    const rates = get('metric').value === 'change';
    const cards = node('div',null,'totals');
    cards.append(totalCard(selected,'canadabuys'), totalCard(selected,'notices'));
    get('selected').replaceChildren(cards);
    get('period').textContent = month(year[0].month)+' – '+month(year.at(-1).month);
    get('scale').textContent = rates
      ? 'Choose a month for counts. Bars left of centre show a drop and bars to the right show a rise. Both use the same percentage scale. A dash means no earlier comparison.'
      : 'Choose any month. Each column has its own scale from zero to that portal’s peak in this period.';
    const maximum = field => Math.max(1,...year.map(r=>Math.abs(r[field] ?? 0)));
    const bound = Math.max(maximum('ca'),maximum('cl'));
    get('chart').replaceChildren(...year.map(r => {
      const b = node('button',null,'months');
      b.setAttribute('aria-pressed',String(r.month===key));
      b.append(node('span',month(r.month)),
        chartValue(rates?r.ca:r.canadabuys,rates?bound:maximum('canadabuys'),rates),
        chartValue(rates?r.cl:r.notices,rates?bound:maximum('notices'),rates));
      b.setAttribute('aria-label',month(r.month)+', CanadaBuys '+(rates ? percent(r.ca,true) : number(r.canadabuys))+', ChileCompra '+(rates ? percent(r.cl,true) : number(r.notices)));
      b.onclick = () => {
        get('month').value = r.month;
        trend();
        get('chart').querySelector('[aria-pressed=true]').focus({preventScroll:true});
        get('trend').scrollIntoView({block:'start'});
      };
      return b;
    }));
    get('insight').textContent = stats.n
      ? 'Of '+stats.n+' months with a year-earlier comparison, the portals moved in opposite directions in '+stats.opposite+'. Both saw increases in '+stats.up+'.'
      : 'Choose a later year to compare each month against one year earlier.';
    share();
  }

  function bandRow(title, count, total, active, action) {
    const b = node('button',null,'region-row');
    b.setAttribute('aria-pressed',String(active));
    b.append(node('span',title),chartValue(count/total*100,100,false,percent(count/total*100)),node('small',number(count)+' of '+number(total)));
    b.onclick = action;
    return b;
  }

  function regional() {
    const region = get('region').value;
    const band = Number(get('band').value);
    const {all,list} = distributions(bulk.rows,get('opening').value,band);
    const result = region ? list.find(r=>r.region===region) : all;
    get('report').textContent = result
      ? result.region+' · '+number(result.bins[band])+' of '+number(result.total)+' processes allowed '+bands[band]+' ('+percent(result.share)+').'
      : 'No dated processes in this selection. Try all available months or another region.';
    get('distribution').replaceChildren(...(result ? bands.map((name,i) => bandRow(name,result.bins[i],result.total,i===band,()=>{
      get('band').value=String(i);
      regional();
      get('distribution').children[i].focus();
    })) : []));
    get('rank-label').textContent='Compare '+list.length+' regions by share allowing '+bands[band];
    get('ranking').replaceChildren(...list.map(r=>bandRow(r.region,r.bins[band],r.total,r.region===region,()=>{
      get('region').value=r.region;
      regional();
      get('region').focus();
      get('regions').scrollIntoView();
    })));
    share();
  }

  get('checked').textContent='Monthly series checked '+data.checked_at.slice(0,10)+' UTC. CanadaBuys file dated '+data.canada_modified_at.slice(0,10)+'.';
  get('edition').textContent='ChileCompra bulk file dated '+bulk.modified_at.slice(0,10)+' · '+month(allDates[0])+' to '+month(allDates.at(-1))+'. Some months are incomplete. “Open” describes the bidding method.';
  get('archive').textContent='ChileCompra '+bulk.year+' bulk file (large gzip)';
  get('archive').href='https://data.open-contracting.org/en/publication/144/download?name='+bulk.year+'.jsonl.gz';
  get('download').href=URL.createObjectURL(new Blob([csv(rows)],{type:'text/csv;charset=utf-8'}));
  for (const id of controls) get(id).onchange = ['month','metric'].includes(id) ? trend : regional;
  for (const id of ['share','share-region']) get(id).onclick = () => {
    const part = get(id).hash.split('?')[0].slice(1);
    get(part).scrollIntoView();
  };
  trend();
  regional();
  get('comparison').hidden=false;
  get('loading').hidden=true;
  const hash = location.hash.slice(1).split('?')[0];
  if (['trend','regions','sources'].includes(hash)) get(hash).scrollIntoView();
}

fetch('../sources/chile.json').then(r=>{
  if (!r.ok) throw Error('Snapshot unavailable');
  return r.json();
}).then(setup).catch(()=>{
  get('loading').append(' Could not load the interactive view. Reload or use the source links below.');
});
