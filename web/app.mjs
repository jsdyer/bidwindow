import {dateAtSourceOffset, dateAfter, selectNotices, noticeSearch, exportCsv, groupNotices, shifted, awardsURL, departmentLabel} from './model.mjs';
const $ = id => document.getElementById(id);
const inputs = ['focus','query','region','category','window','asof','amended','change','published','buyer','type','ref','sort'];
const groups={region:'Where is delivery requested?',buyer:'Who is buying?',category:'What are buyers looking for?',type:'What kind of request is it?',day:'When do notices close?',year:'How far ahead do deadlines go?'};
const explanations={
 'Request for Information':'The buyer is gathering information from the market. Read the questions before preparing a response.',
 'Request for Supply Arrangement':'Suppliers can qualify for a pool. A buyer can invite bids for specific work later. Qualifying guarantees no orders.',
 'Request for Standing Offer':'The buyer wants terms for possible future orders. The amount of work depends on what the buyer orders later.',
 'Request for Proposal':'The buyer invites proposals. Read the evaluation criteria, required documents and closing instructions.',
 'RFP against Supply Arrangement':'This request uses an existing supply arrangement. Check which suppliers can respond.'
};
let capture, matched=[], visible=0, by='region', exact={}, expanded=false;
const el=(tag,text,css)=>{const n=document.createElement(tag); n.textContent=text??'';if(css)n.className=css;return n;};
function link(name,href){const a=el('a',name);a.href=href;return a;}
const num=n=>n.toLocaleString('en-CA');
const count=n=>num(n)+(n===1?' notice':' notices');
const shortDay=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',weekday:'short',timeZone:'UTC'});
const closing=d=>d?d.replace('T',' ').slice(0,16):'Unspecified';
function read(){
  const values=Object.fromEntries(inputs.map(k=>[k,k==='amended'?$(k).checked:$(k).value]));
  return {...values,...exact,asof:values.asof||dateAtSourceOffset(),by};
}
function resultsLink(filters,anchor='matches'){
  const params=new URLSearchParams();
  for(const [key,value] of Object.entries(filters))if(value)params.set(key,value===true?'1':value);
  return './?'+params+'#'+anchor;
}
function restore(params){
  by=Object.hasOwn(groups,params.by)?params.by:'region';
  exact={};expanded=false;
  if(/^\d{4}-\d\d-\d\d$/.test(params.day))exact.day=params.day;
  if(/^\d{4}$/.test(params.year))exact.year=params.year;
  for(const key of inputs){
    const value=params[key]||'';
    if(key==='amended')$(key).checked=value===true||value==='1';
    else if(key==='asof')$(key).value=/^\d{4}-\d\d-\d\d$/.test(value)?value:dateAtSourceOffset();
    else {
      if(['buyer','type','region','category'].includes(key)&&value&&![...$(key).options].some(o=>o.value===value))
        $(key).add(new Option((key==='buyer' && departmentLabel(value)) || value+' (absent from this file)',value));
      $(key).value=value;
    }
  }
  $('advanced').open=['buyer','type','change','published','window','amended','ref'].some(k=>!!read()[k]);
}
function details(r){
  const box=el('article'), detail=el('details'), summary=el('summary');
  detail.open=matched.length===1;
  const meta=el('span',[r.categories.join(', '),r.type].filter(Boolean).join(' / ')||'Category unspecified','meta');
  const title=el('strong',r.title||r.fr,'title');
  const buyer=el('span',r.buyer||'Buyer unspecified');
  const date=el('span',r.closed?'Listed close · '+closing(r.closed):'Closing date unspecified','closing');
  const place=r.delivery.length?r.delivery.slice(0,2).join(' · ')+(r.delivery.length>2?' +'+(r.delivery.length-2)+' more':''):'Delivery unspecified';
  summary.append(meta,title,buyer,date,el('span',place,'place'));
  const change=shifted(r);
  if(change)summary.append(el('span','Deadline moved '+change+' from '+closing(r.previous_close),'flag'));
  if(Object.hasOwn(explanations,r.type))detail.append(el('p',explanations[r.type]));
  const dl=el('dl');
  for(const [key,value] of [
    ['Closes',r.closed?closing(r.closed)+' · UTC−05:00':'Unspecified'],['Delivery',r.delivery.join(' · ')||'Unspecified'],['Opportunity',r.opportunity.join(' · ')||'Unspecified'],
    ['Notice reference',r.ref],['Solicitation',r.sol||'Unspecified'],['Published',r.published||'Unspecified'],
    ['Amendment',[r.amended||'Date unspecified',r.version&&'No. '+r.version].filter(Boolean).join(' · ')],
    ...(r.title&&r.fr&&r.fr!==r.title?[['French title',r.fr]]:[])
  ]){const group=el('div');group.append(el('dt',key),el('dd',value));dl.append(group);}
  const actions=el('p','','links');
  if(r.url)actions.append(link('Buyer’s notice ↗',r.url));
  actions.append(link('Find on CanadaBuys ↗',noticeSearch(r)),link('Link to this notice',resultsLink({ref:r.ref})),link('Look for this reference in contract disclosures','/contractpatterns/#q='+encodeURIComponent(r.sol||r.ref)));
  const related=el('p','','links');
  const awards=awardsURL(r.buyer);
  if(awards)related.append(link('Who has won contracts from this buyer?',awards),
    el('small','Contract Patterns ranks suppliers across this department. The list does not establish who won this tender.'));
  if(r.buyer)related.append(link('More from this buyer',resultsLink({buyer:r.buyer,by:'region'})));
  for(const region of r.delivery)related.append(link('More in '+region,resultsLink({region,by:'buyer'})));
  detail.prepend(summary);detail.append(dl,actions,related);box.append(detail);return box;
}
function next(){
  const end=Math.min(matched.length,visible+18);
  for(const r of matched.slice(visible,end))$('results').append(details(r));
  visible=end;$('more').hidden=end>=matched.length;
}
function chart(filters){
  const {bars,total,base}=groupNotices(capture.notices,filters,by);
  $('share-chart').href=resultsLink(filters,'browse');
  $('edition').textContent='CanadaBuys · File dated '+capture.source_modified_at.slice(0,10);
  $('chart-title').textContent=groups[by];
  for(const b of document.querySelectorAll('[data-by]'))b.setAttribute('aria-pressed',String(b.dataset.by===by));
  const shown=expanded||by==='day'?bars:bars.slice(0,8);
  const range=by==='day'?filters.asof+' to '+dateAfter(filters.asof,13)+' · ':'';
  const replacing=filters[by]||(by==='year'&&filters.day);
  $('scope').textContent=range+count(total)+(replacing?' before your choice in this chart. Choose a different row to replace that filter.':'. Select a row to see its notices.');
  const max=Math.max(1,...bars.map(([,n])=>n));
  const list=$('bars');list.replaceChildren();
  for(const [key,n] of shown){
    const label=by==='day'?shortDay(key):key==='unspecified'?'Delivery unspecified':key;
    const target={...base,[by]:key};
    const bar=n?link('',resultsLink(target)):el('div');
    bar.className='chart-row';
    if(filters[by]===key)bar.setAttribute('aria-current','true');
    const track=el('span','','track'),fill=el('span');fill.style.width=(100*n/max)+'%';track.append(fill);
    bar.append(el('span',label),el('strong',num(n)),track);list.append(bar);
  }
  if(!bars.length||!bars.some(([,n])=>n))list.prepend(el('p','No listed values here. Try another grouping or remove a filter.'));
  $('expand').hidden=by==='day'||bars.length<=8;
  $('expand').textContent=expanded?'Show first eight':'Show all '+num(bars.length);
  const note={
    region:'A notice can list several regions. Canada has its own row. Each notice counts once per listed region.',
    category:'A notice can list several categories. Each notice counts once per listed category.',
    day:'Closing dates use UTC−05:00. Dates include the whole day. Other dates and missing times stay outside these bars.',
    year:'Each bar counts references with a closing date in that year. Choosing a year replaces any single day selection.'
  };
  $('method').textContent=(note[by]||'Each notice counts once under its published label. Missing labels are omitted.')+' Other filters still apply. Use the notice reference to check the CSV.';
}
function chips(filters){
  const active=[];$('chips').replaceChildren();
  for(const key of [...inputs,'day','year']){
    if(!filters[key]||['asof','sort'].includes(key))continue;
    const label=key==='amended'?'Has amendment date':key==='day'||key==='year'?'Closes '+filters[key]:$(key).selectedOptions?.[0]?.text||filters[key];
    active.push(label);
    const b=el('button',label+' ×');b.setAttribute('aria-label','Remove '+label);
    b.onclick=()=>{
      if(key==='day'||key==='year')delete exact[key];
      else if(key==='amended')$(key).checked=false;
      else $(key).value='';
      expanded=false;render();$('jump').focus();
    };
    $('chips').append(b);
  }
  if(filters.window||filters.published)active.push('Selected date '+filters.asof);
  if(filters.change&&capture.previous_source_modified_at)active.push('Comparing '+capture.previous_source_modified_at.slice(0,10)+' and '+capture.edition_modified_at.slice(0,10));
  $('selection').textContent=active.join(' · ')||'All notices in the saved file';
}
function render(){
  if(!capture)return;
  const filters=read();
  matched=selectNotices(capture.notices,filters);
  $('share').href=resultsLink(filters);
  chips(filters);chart(filters);
  visible=0;$('results').replaceChildren();next();
  if(filters.ref&&!capture.notices.some(r=>r.ref.toLowerCase()===filters.ref.trim().toLowerCase())){
    const p=el('p','This reference is absent from the latest open file. Notices can leave the file. ');
    p.append(link('Search CanadaBuys for the reference',noticeSearch({ref:filters.ref.trim()})));
    $('results').append(p);
  }
  $('jump').textContent='See '+count(matched.length)+' ↓';
  $('count').textContent=matched.length?num(matched.length)+' of '+num(capture.notice_count)+' notices match. '+(filters.sort?'':'Dates on or after '+filters.asof+' appear first.'):'No notices match. Try removing a filter or searching a shorter phrase.';
  $('export').disabled=$('surprise').disabled=!matched.length;
}
$('clear').onclick=()=>{restore({});render();};
$('more').onclick=next;
$('surprise').onclick=()=>{
  const r=matched[Math.floor(Math.random()*matched.length)];
  if(r)location.assign(resultsLink({ref:r.ref}));
};
$('expand').onclick=()=>{expanded=!expanded;chart(read());if(!expanded)$('browse').focus();};
for(const b of document.querySelectorAll('[data-by]'))b.onclick=()=>{by=b.dataset.by;expanded=false;render();};
$('export').onclick=()=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\uFEFF',exportCsv(matched)],{type:'text/csv;charset=utf-8'}));a.download='bid-window-notices.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);};
try{
  const response=await fetch('./data/notices.json');if(!response.ok)throw Error();
  capture=await response.json();
  for(const [key,field] of [['region','delivery'],['category','categories'],['buyer','buyer'],['type','type']]){
    for(const name of [...new Set(capture.notices.flatMap(r=>r[field]).filter(Boolean))].sort((a,b)=>a.localeCompare(b)))$(key).add(new Option(name,name));
  }
  $('region').add(new Option('Delivery region unspecified','unspecified'));
  restore(history.state?.bidFilters||Object.fromEntries(new URLSearchParams(location.search)));
  for(const key of inputs)$(key).addEventListener(['query','ref'].includes(key)?'input':'change',()=>{expanded=false;render();});
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&history.state?.bidFilters){
      restore(history.state.bidFilters);expanded=!!history.state.expanded;render();
      while(visible<Math.min(history.state.visible||0,matched.length))next();
    }
  });
  $('query').onkeydown=e=>{if(e.key==='Enter')$('matches').focus();};
  // Save the current view only in this history entry when following a result.
  // Back then restores a typed search even when it never appeared in the URL.
  document.addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(e.target.closest('#surprise')||(a&&a.origin===location.origin&&(a.pathname.startsWith(new URL('./',location.href).pathname)||a.pathname.startsWith('/contractpatterns/'))))
      history.replaceState({bidFilters:read(),visible,expanded},'');
  },true);
  expanded=!!history.state?.expanded;
  render();
  while(visible<Math.min(history.state?.visible||0,matched.length))next();
  $('search').hidden=$('browse').hidden=false;
  if(!history.state?.bidFilters&&['#matches','#browse','#search-heading'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView();
}catch{$('count').textContent='The interactive file could not load. Use the dated snapshot and CanadaBuys links below.';}
