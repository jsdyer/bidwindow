import {dateAtSourceOffset, selectNotices, noticeSearch, exportCsv} from './model.mjs';
const $ = id => document.getElementById(id);
const inputs = ['query','region','category','window','asof','amended'];
let capture, matched = [], visible = 0;
const el = (tag,text) => { const n = document.createElement(tag); n.textContent = text; return n; };
function link(name,href) { const a = el('a',name); a.href = href; return a; }
function details(r) {
  const box = document.createElement('article');
  const meta = el('p', [r.categories.join(', '),r.type].filter(Boolean).join(' / ') || 'Category unspecified'); meta.className = 'meta';
  const title = el('h3',r.title || r.fr), buyer = el('p',r.buyer || 'Buyer unspecified');
  const dl = document.createElement('dl');
  for (const [key,value] of [
    ['Closes',r.closed ? r.closed.replace('T',' ').slice(0,16) + ' UTC−05:00' : 'Unspecified'],
    ['Delivery',r.delivery.join(' · ') || 'Unspecified'], ['Opportunity',r.opportunity.join(' · ') || 'Unspecified'],
    ['Notice reference',r.ref], ['Solicitation',r.sol || 'Unspecified'], ['Published',r.published || 'Unspecified'],
    ['Amendment', [r.amended || 'Date unspecified',r.version && 'No. '+r.version].filter(Boolean).join(' · ')],
    ...(r.previous_close ? [['Previous observed closing',r.previous_close.replace('T',' ') + ' UTC−05:00']] : [])
  ]) { const group = document.createElement('div'); group.append(el('dt',key),el('dd',value)); dl.append(group); }
  const actions = el('p',''); actions.className='links';
  actions.append(link('Find on CanadaBuys',noticeSearch(r)));
  if (r.url) actions.append(link('Buyer’s notice ↗',r.url));
  box.append(meta,title,buyer,dl,actions); return box;
}
function next() {
  const end = Math.min(matched.length,visible + 18);
  for (const r of matched.slice(visible,end)) $('results').append(details(r));
  visible = end; $('more').hidden = end >= matched.length;
}
function render() {
  if (!capture) return;
  const filters = Object.fromEntries(inputs.map(key=>[key,key==='amended' ? $(key).checked : $(key).value]));
  filters.asof ||= dateAtSourceOffset();
  matched = selectNotices(capture.notices,filters);
  visible=0; $('results').replaceChildren(); next();
  $('count').textContent = matched.length ? `${matched.length.toLocaleString()} of ${capture.notice_count.toLocaleString()} notices match. Earliest current closing dates appear first.` : 'No notices match. Try removing a filter or searching a shorter phrase.';
  $('export').disabled = !matched.length;
}
function reset() {
  for (const key of inputs) {
    if (key === 'amended') $(key).checked = false;
    else $(key).value = key === 'asof' ? dateAtSourceOffset() : '';
  }
}
$('clear').addEventListener('click',()=>{ reset(); render(); });
$('more').addEventListener('click',next);
$('export').addEventListener('click',()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',exportCsv(matched)],{type:'text/csv;charset=utf-8'}));a.download='bid-window-notices.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);});
try {
  const response=await fetch('./data/notices.json'); if (!response.ok) throw Error();
  capture=await response.json();
  for (const [key,field] of [['region','delivery'],['category','categories']]) {
    for(const name of [...new Set(capture.notices.flatMap(r=>r[field]))].sort((a,b)=>a.localeCompare(b))) $(key).add(new Option(name,name));
  }
  $('region').add(new Option('Delivery region unspecified','unspecified'));
  reset();
  const params=new URLSearchParams(location.search);
  for(const key of inputs) if(params.has(key)) {
    if(key==='amended') $(key).checked = params.get(key)==='1';
    else if(key!=='asof' || /^\d{4}-\d{2}-\d{2}$/.test(params.get(key))) $(key).value=params.get(key);
  }
  for(const key of inputs) $(key).addEventListener(key==='query'?'input':'change',render);
  render();
} catch { $('count').textContent='The interactive file could not load. Use the dated snapshot and CanadaBuys links below.'; }
