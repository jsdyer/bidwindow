import {dateAtSourceOffset, dateAfter, selectNotices, noticeSearch, exportCsv, groupNotices, shifted, awardsURL, departmentLabel} from './model.mjs?v=2';
import {sourceInstant,localClose,toCalendar} from './clock.mjs';
import {setupSaved} from './saved.mjs';
import {shortcuts,pageSize,chartRows} from './settings.mjs';
const $ = id => document.getElementById(id);
const inputs = ['focus','query','region','category','window','asof','amended','change','published','buyer','type','ref','sort','future'];
const groups={region:'Where is delivery requested?',buyer:'Who is buying?',category:'What are buyers looking for?',type:'What kind of request is it?',day:'When do notices close?',year:'How far ahead do deadlines go?'};
const explanations={
 'Request for Information':'The buyer is gathering information from the market. Read the questions before preparing a response.',
 'Request for Supply Arrangement':'Suppliers can qualify for a pool. A buyer can invite bids for specific work later. Qualifying guarantees no orders.',
 'Request for Standing Offer':'The buyer wants terms for possible future orders. The amount of work depends on what the buyer orders later.',
 'Request for Proposal':'The buyer invites proposals. Read the evaluation criteria, required documents and closing instructions.',
 'RFP against Supply Arrangement':'This request uses an existing supply arrangement. Check which suppliers can respond.'
};
let capture, saveButton, matched=[], visible=0, by='region', exact={}, expanded=false;
const el=(tag,text,css)=>{const n=document.createElement(tag); n.textContent=text??'';if(css)n.className=css;return n;};
function link(name,href){const a=el('a',name);a.href=href;return a;}
const num=n=>n.toLocaleString('en-CA');
const count=n=>num(n)+(n===1?' notice':' notices');
const prettyDate=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
const pretty=d=>prettyDate.format(new Date(d.slice(0,10)+'T12:00:00Z'));
const shortDay=d=>new Date(d+'T12:00:00Z').toLocaleDateString('en-CA',{month:'short',day:'numeric',weekday:'short',timeZone:'UTC'});
const clock=d=>d.slice(11,d.endsWith(':00')?16:19);
const closing=d=>d?pretty(d)+' · '+clock(d):'Unspecified';
function download(content,type,name){
  const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([content],{type:type+';charset=utf-8'}));
  a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000);
}
function setupShortcuts(){
  for(const {field,value,label,icon} of shortcuts){
    const b=el('button',label,icon);
    b.type='button';b.append(el('strong'));
    b.onclick=()=>{
      const input=$(field);
      input.value=input.value===value?'':value;
      expanded=false;
      render();
    };
    $('shortcuts').append(b);
  }
}
function showShortcuts(filters,now){
  shortcuts.forEach(({field,value,label},i)=>{
    const b=$('shortcuts').children[i];
    const pressed=filters[field]===value;
    b.setAttribute('aria-pressed',String(pressed));
    const n=pressed?matched.length:selectNotices(capture.notices,{...filters,[field]:value},now).length;
    b.querySelector('strong').textContent=num(n);
    b.title=(pressed?'Remove filter · ':'')+label+' · '+count(n);
  });
  const notes=[];
  if(filters.window==='7'||filters.window==='30')
    notes.push('Listed closings from '+pretty(filters.asof)+' through '+pretty(dateAfter(filters.asof,+filters.window-1)));
  if(filters.published)
    notes.push('Published from '+pretty(dateAfter(filters.asof,1-Number(filters.published)))+' through '+pretty(filters.asof));
  if(filters.change&&capture.previous_source_modified_at)
    notes.push('Changes between the '+pretty(capture.previous_source_modified_at)+' and '+pretty(capture.edition_modified_at)+' files');
  if(!filters.future&&(filters.window==='7'||filters.window==='30'))notes.push('Includes the whole day, even if the listed time has passed');
  $('range-note').textContent=notes.join('. ')+(notes.length?'.':'');
}

function read(){
  const values=Object.fromEntries(inputs.map(k=>[k,$(k).type==='checkbox'?$(k).checked:$(k).value]));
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
    if($(key).type==='checkbox')$(key).checked=value===true||value==='1';
    else if(key==='asof'){
      $(key).value=value;
      if(!$(key).value||!$(key).validity.valid)$(key).value=dateAtSourceOffset();
    }
    else {
      if(['buyer','type','region','category'].includes(key)&&value&&![...$(key).options].some(o=>o.value===value))
        $(key).add(new Option((key==='buyer' && departmentLabel(value)) || value+' (absent from this file)',value));
      $(key).value=value;
    }
  }
  $('advanced').open=['buyer','type','change','published','window','amended','ref','focus'].some(k=>!!read()[k]);
}
function details(r){
  const box=el('article'), detail=el('details'), summary=el('summary');
  detail.open=matched.length===1;
  const meta=el('span',[r.categories.join(', '),r.type].filter(Boolean).join(' / ')||'Category unspecified','meta');
  const title=el('strong',r.title||r.fr,'title');
  const buyer=el('span',r.buyer||'Buyer unspecified','buyer');
  const date=el('span','','closing');
  const instant=sourceInstant(r.closed);
  if(instant){
    const ended=instant<=Date.now();
    date.classList.toggle('passed',ended);
    date.append(el('span',ended?'Time passed':'Listed close'),el('strong',pretty(r.closed)),el('span',clock(r.closed)+' UTC−05:00'));
  }else date.textContent='No closing time';
  const place=r.delivery.length?r.delivery.slice(0,2).join(' · ')+(r.delivery.length>2?' +'+(r.delivery.length-2)+' more':''):'Delivery unspecified';
  const info=el('span','','info');
  info.append(meta,title,buyer,el('span',place,'place'));
  summary.append(info,date);
  const change=shifted(r);
  if(change)info.append(el('span','Deadline moved '+change+' from '+closing(r.previous_close),'flag'));
  if(Object.hasOwn(explanations,r.type))detail.append(el('p',explanations[r.type]));
  const dl=el('dl');
  for(const [key,value] of [
    ['Listed close',r.closed?closing(r.closed)+' · UTC−05:00':'Unspecified'],
    ...(instant?[['Your local time',localClose(instant)]]:[]),['Delivery',r.delivery.join(' · ')||'Unspecified'],['Opportunity',r.opportunity.join(' · ')||'Unspecified'],
    ['Notice reference',r.ref],['Solicitation',r.sol||'Unspecified'],['Published',r.published||'Unspecified'],
    ['Amendment',[r.amended||'Date unspecified',r.version&&'No. '+r.version].filter(Boolean).join(' · ')],
    ...(r.title&&r.fr&&r.fr!==r.title?[['French title',r.fr]]:[])
  ]){const group=el('div');group.append(el('dt',key),el('dd',value));dl.append(group);}
  const actions=el('p','','links');
  if(instant && instant>Date.now()){
    const add=el('button','Add to calendar','calendar');
    add.type='button';
    add.onclick=()=>download(toCalendar(r),'text/calendar','bid-window-'+r.ref.replace(/[^a-z0-9_-]/gi,'-')+'.ics');
    actions.append(add);
  }
  if(r.url)actions.append(link('Buyer’s notice ↗',r.url));
  actions.append(link('Find on CanadaBuys ↗',noticeSearch(r)),link('Link to this notice',resultsLink({ref:r.ref})),link('Deadline history','./?'+new URLSearchParams({historyRef:r.ref})+'#extensions'));
  const related=el('p','','links related');
  related.append(link('Look for this reference in contract disclosures','/contractpatterns/#q='+encodeURIComponent(r.sol||r.ref)));
  const awards=awardsURL(r.buyer);
  if(awards)related.append(link('Who has won contracts from this buyer?',awards),
    el('small','Contract Patterns ranks suppliers across this department. The list does not establish who won this tender.'));
  if(r.buyer)related.append(link('More from this buyer',resultsLink({buyer:r.buyer,by:'region'})));
  for(const region of r.delivery)related.append(link('More in '+region,resultsLink({region,by:'buyer'})));
  const note=el('p','Check the buyer’s latest posting before bidding. CanadaBuys receives the solicitation number or reference when you search there.','help');
  if(actions.querySelector('.calendar'))note.append(' Calendar copies do not update automatically.');
  detail.prepend(summary);detail.append(dl,actions,note,related);box.append(detail,saveButton(r));return box;
}
function next(){
  const end=Math.min(matched.length,visible+pageSize);
  for(const r of matched.slice(visible,end))$('results').append(details(r));
  visible=end;$('more').textContent='Show '+Math.min(matched.length-visible,pageSize)+' more · '+num(matched.length-visible)+' left';$('more').hidden=end>=matched.length;
}
function chart(filters,now){
  const {bars,total,base}=groupNotices(capture.notices,filters,by,now);
  $('share-chart').href=resultsLink(filters,'browse');
  $('edition').textContent='CanadaBuys · '+pretty(capture.source_modified_at);
  $('chart-title').textContent=groups[by];
  for(const b of document.querySelectorAll('[data-by]'))b.setAttribute('aria-pressed',String(b.dataset.by===by));
  const shown=expanded||by==='day'?bars:bars.slice(0,chartRows);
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
  $('expand').hidden=by==='day'||bars.length<=chartRows;
  $('expand').textContent=expanded?'Show first '+chartRows:'Show all '+num(bars.length);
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
    if(!filters[key]||key==='sort'||(key==='asof'&&filters.asof===dateAtSourceOffset()))continue;
    let label=filters[key];
    if(key==='future')label='Future closings only';
    else if(key==='amended')label='Has amendment date';
    else if(key==='asof')label='Filter date '+pretty(filters.asof);
    else if(key==='day'||key==='year')label='Closes '+filters[key];
    else label=$(key).selectedOptions?.[0]?.text||filters[key];
    active.push(label);
    const b=el('button',label+' ×');b.setAttribute('aria-label','Remove '+label);
    b.onclick=()=>{
      if(key==='day'||key==='year')delete exact[key];
      else if(key==='asof')$('asof').value=dateAtSourceOffset();
      else if($(key).type==='checkbox')$(key).checked=false;
      else $(key).value='';
      expanded=false;render();$('jump').focus();
    };
    if(key!=='future'&&!shortcuts.some(s=>s.field===key&&s.value===filters[key]))$('chips').append(b);
  }
  if((filters.window||filters.published)&&filters.asof===dateAtSourceOffset())active.push('Filter date '+pretty(filters.asof));
  if(filters.change&&capture.previous_source_modified_at)active.push('Comparing '+capture.previous_source_modified_at.slice(0,10)+' and '+capture.edition_modified_at.slice(0,10));
  $('selection').textContent=active.join(' · ');
}
function render(){
  if(!capture)return;
  const filters=read();
  const now=Date.now();
  matched=selectNotices(capture.notices,filters,now);
  showShortcuts(filters,now);
  $('clear').hidden=by==='region'&&filters.asof===dateAtSourceOffset()&&!Object.keys(filters).some(k=>!['asof','by'].includes(k)&&filters[k]);
  $('copy').textContent='Copy link';$('share').hidden=true;
  $('share').href=resultsLink(filters);
  chips(filters);chart(filters,now);
  visible=0;$('results').replaceChildren();next();
  if(filters.ref&&!capture.notices.some(r=>r.ref.toLowerCase()===filters.ref.trim().toLowerCase())){
    const p=el('p','This reference is absent from the latest open file. Notices can leave the file. ');
    p.append(link('Search CanadaBuys for the reference',noticeSearch({ref:filters.ref.trim()})));
    $('results').append(p);
  }
  if(!matched.length){
    const reset=el('button','Clear filters and search again');
    reset.onclick=()=>{$('clear').click();$('query').focus();};
    $('results').append(reset);
  }
  $('jump').textContent='View '+num(matched.length)+' ↓';
  $('jump').setAttribute('aria-label','View '+count(matched.length));
  $('count').textContent=matched.length?num(matched.length)+' of '+num(capture.notice_count)+' notices':'No notices match. Try removing a filter or searching a shorter phrase.';
  $('export').disabled=$('surprise').disabled=!matched.length;
}
$('clear').onclick=()=>{restore({});render();};
$('more').onclick=()=>{
  const first=visible;next();
  $('results').children[first]?.querySelector('summary')?.focus();
};
$('copy').onclick=async()=>{
  const href=$('share').href;
  try{
    await navigator.clipboard.writeText(href);
    if(href===$('share').href)$('copy').textContent='Link copied ✓';
  }catch{
    $('share').hidden=false;$('share').focus();
  }
};
$('surprise').onclick=()=>{
  const r=matched[Math.floor(Math.random()*matched.length)];
  if(r)location.assign(resultsLink({ref:r.ref}));
};
$('expand').onclick=()=>{expanded=!expanded;chart(read());if(!expanded)$('browse').focus();};
for(const b of document.querySelectorAll('[data-by]'))b.onclick=()=>{by=b.dataset.by;expanded=false;render();};
$('export').onclick=()=>download('\uFEFF'+exportCsv(matched),'text/csv','bid-window-notices.csv');
try{
  const response=await fetch('./data/notices.json');if(!response.ok)throw Error();
  capture=await response.json();
  saveButton=setupSaved(capture,$('shortlist'));
  setupShortcuts();
  for(const [key,field] of [['region','delivery'],['category','categories'],['buyer','buyer'],['type','type']]){
    for(const name of [...new Set(capture.notices.flatMap(r=>r[field]).filter(Boolean))].sort((a,b)=>a.localeCompare(b)))$(key).add(new Option(name,name));
  }
  $('region').add(new Option('Delivery region unspecified','unspecified'));
  restore(history.state?.bidFilters||Object.fromEntries(new URLSearchParams(location.search)));
  for(const key of inputs)$(key).addEventListener(['query','ref'].includes(key)?'input':'change',()=>{
    if(key==='asof'&&(!$('asof').value||!$('asof').validity.valid))$('asof').value=dateAtSourceOffset();
    expanded=false;render();
  });
  window.addEventListener('pageshow',event=>{
    if(event.persisted&&history.state?.bidFilters){
      restore(history.state.bidFilters);expanded=!!history.state.expanded;render();
      while(visible<Math.min(history.state.visible||0,matched.length))next();
    }
  });
  $('query').onkeydown=e=>{if(e.key==='Enter')$('jump').click();};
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
  if(!history.state?.bidFilters&&['#matches','#browse','#search-heading','#order-desk','#extensions','#guides','#sources','#snapshot-heading','#search'].includes(location.hash))$(location.hash.slice(1)).scrollIntoView();
}catch(error){console.error(error);$('count').textContent='The interactive file could not load. Use the dated snapshot and CanadaBuys links below.';}
