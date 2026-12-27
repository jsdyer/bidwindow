import {matchOrders,endUsers,deskState,nextChoice} from './order-model.mjs';
import {noticeSearch} from './model.mjs?v=2';

const el=id=>document.getElementById('od-'+id);
const panel=document.getElementById('order-desk');
const pages=[...panel.querySelectorAll('.od-page')];
const keys=pages.map(p=>p.dataset.key);
const state=deskState(keys,new URLSearchParams(location.search).get('desk'));
const tabs=[...el('rounds').children];
let current,picks,shown;

function buttons() {
  return [...pages[current].querySelectorAll('.od-pick')];
}

function link(update) {
  const value=keys[current]+(shown?'.show':'');
  el('share').href='./?desk='+value+'#order-desk';
  el('share').textContent=shown?'Link to answer':'Link to puzzle';
  if (update) {
    const url=new URL(location.href);
    url.searchParams.set('desk',value);
    url.hash='order-desk';
    history.replaceState(history.state,'',url);
  }
}

function draw() {
  const page=pages[current];
  page.classList.toggle('od-open',shown);
  page.querySelector('.od-follow').hidden=!shown;
  let hits=0;
  for (const [i,b] of buttons().entries()) {
    const match=b.parentElement.dataset.match==='yes';
    if(picks.includes(i)&&match) hits++;
    b.setAttribute('aria-pressed',String(picks.includes(i)));
    b.setAttribute('aria-disabled',String(shown));
    b.disabled=false;
  }
  el('reveal').textContent=shown?'Try again':'Show me';
  if(shown) {
    const score=picks.length===2?(hits===2?'Both right! ':'One right. '):'';
    const pair=buttons().filter(b=>b.parentElement.dataset.match==='yes').map(b=>b.textContent.trim());
    el('feedback').textContent=score+pair.join(' + ')+'.';
  } else {
    el('feedback').textContent=picks.length?'Pick one more, or tap again to undo.':'Choose any two drawings.';
  }
}

function select(index, show=false, first=false) {
  current=index;
  picks=[];
  shown=show;
  for (const [i,p] of pages.entries()) {
    p.hidden=i!==index;
    p.querySelector('details').open=false;
    tabs[i].setAttribute('aria-pressed',String(i===index));
  }
  draw();
  link(!first);
  if(!first) {
    pages[index].querySelector('h2').focus({preventScroll:true});
    panel.scrollIntoView({block:'start'});
  }
}

function reveal() {
  shown=true;
  draw();
  link(true);
  if (el('response').getBoundingClientRect().bottom>innerHeight) {
    pages[current].querySelector('.od-cards').scrollIntoView({block:'nearest'});
  }
}

for (const [i,tab] of tabs.entries()) {
  tab.onclick=()=>select(i);
  pages[i].querySelectorAll('.od-pick').forEach((button,n)=>{
    button.onclick=()=>{
      if(shown)return;
      picks=nextChoice(picks,n);
      if(picks.length===2)reveal();
      else draw();
    };
  });
}
el('reveal').onclick=()=>shown?select(current):reveal();
el('next').hidden=pages.length<2;
el('next').onclick=()=>select((current+1)%pages.length);
panel.classList.add('od-ready');
el('rounds').hidden=el('response').hidden=false;
select(state.index,state.shown,true);
if(location.hash==='#order-desk') panel.scrollIntoView();

function search(rows) {
  const step=Number(panel.dataset.size);
  const field=el('find'),user=el('user'),list=el('list');
  user.add(new Option('All end users','*'));
  for(const [name,n] of endUsers(rows)) user.add(new Option((name||'No end user listed')+' · '+n,name));
  let matches,limit;
  function more() {
    const first=limit;
    for(const r of matches.slice(first,first+step)) {
      const item=document.createElement('li'),a=document.createElement('a');
      a.href=noticeSearch(r);
      a.textContent=r.title||r.ref;
      const info=document.createElement('div');
      info.textContent=(r.end||'No end user listed')+' · '+r.ref+' · '+r.published;
      item.append(a,info);
      list.append(item);
    }
    limit=list.childElementCount;
    el('total').textContent=limit?
      'Showing '+limit+' of '+matches.length+' matches. Titles open a CanadaBuys search.':
      'No matches in this saved file. Clear the filters to see all notices.';
    el('more').hidden=limit>=matches.length;
    if (first) list.children[first]?.querySelector('a').focus();
  }
  function filter(){
    matches=matchOrders(rows,user.value,field.value);
    limit=0;
    list.replaceChildren();
    more();
  }
  user.onchange=field.oninput=filter;
  el('all').onclick=()=>{user.value='*';field.value='';filter();field.focus();};
  el('more').onclick=more;
  el('filters').hidden=false;
  filter();
  return name=>{
    user.value=name;
    field.value='';
    filter();
    user.focus({preventScroll:true});
    el('bin').scrollIntoView();
  };
}

let target=null,choose=null,loaded=false;
for(const page of pages) page.querySelector('.od-follow').onclick=()=>{
  el('bin').open=true;
  if(choose)choose(page.dataset.target);
  else target=page.dataset.target;
};
el('bin').ontoggle=async()=>{
  if(!el('bin').open||loaded)return;
  loaded=true;
  el('total').textContent='Opening the saved file…';
  try {
    const response=await fetch(el('file').href);
    if(!response.ok)throw new Error();
    const data=await response.json();
    const rows=Object.entries(data.records).map(([ref,row])=>({...row,ref}));
    if(!rows.length||rows.length!==data.count) throw new Error();
    choose=search(rows);
    if(target!==null&&el('bin').open) choose(target);
    target=null;
  } catch {
    el('total').textContent='Could not open the saved file. Reopen this section to retry or use the download below.';
    loaded=false;
  }
};
