import {received,fiscal,reasons,files,select,documentUrl,reportUrl,csv} from './model.mjs'
const $=id=>document.getElementById(id)
const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
const link=(label,url)=>{const a=make('a',label);a.href=url;return a}
const fy=y=>y+'–'+String(y+1).slice(-2)
const fields=['q','year','kind','topic']
let all=[],groups=[],limit=6,reference=2025,report=2025,pinned=''
function addresses(){
  const params=new URLSearchParams()
  for(const id of fields)if($(id).value)params.set(id,$(id).value)
  if(pinned)params.set('file',pinned)
  if(reference!==2025)params.set('fy',reference)
  if(report!==2025)params.set('closed',report)
  const hash='#'+(params.size?params:'search')
  $('share').href=hash
  params.set('charts','1')
  $('chart-share').href='#'+params
}
function download(id,lines) {
  const a=$(id)
  if(a.href.startsWith('blob:'))URL.revokeObjectURL(a.href)
  a.href=URL.createObjectURL(new Blob(['\uFEFF',csv(lines)],{type:'text/csv;charset=utf-8'}))
}
function bar(label,value,max,click,active=false){
  const cell=make(click?'button':'div','')
  const track=make('span','')
  track.className='track'
  const i=make('i','')
  i.style.width=(value/max*100)+'%'
  track.append(i)
  cell.append(make('span',label),track,make('strong',value))
  if(click){cell.onclick=click;cell.setAttribute('aria-pressed',active)}
  return cell
}
function charts(){
  $('trend').replaceChildren()
  received.forEach((n,i)=>{
    const year=2016+i
    $('trend').append(bar(fy(year),n,Math.max(...received),()=>{
      reference=year;charts();$('trend').children[i].focus({preventScroll:true})
    },reference===year))
  })
  const idx=reference-2016,diff=received[idx]-received[idx-1]
  $('change').textContent=fy(reference)+' · '+received[idx]+' complaints received. '+(idx?Math.abs(diff)+(diff>0?' more':' fewer')+' than in '+fy(reference-1)+'.':'First year shown.')
  $('newer').setAttribute('aria-pressed',report===2025)
  $('older').setAttribute('aria-pressed',report===2024)
  const year=fiscal[report]
  $('balance').textContent=fy(report)+' · '+year.carry+' carried forward + '+received[report-2016]+' received = '+year.closed+' closed + '+year.open+' still open.'
  $('outcomes').replaceChildren(...year.values.map((v,i)=>bar(reasons[i],v,year.closed)))
  addresses()
}
function article(g,highlight){
  const card=make('article','')
  if(highlight)card.className='highlight'
  const latest=g.hits[0],n=g.notes
  const top=make('p',(latest.file||'No file label')+' · '+latest.date+' · '+latest.kind)
  top.className='meta'
  card.append(top,make('h3',latest.name))
  if(n.note||n.court){
    const box=make('div','')
    box.className='note'
    for(const [label,note,year] of [['Tribunal',n.note,n.year],['Judicial review',n.court,n.review]]){
      if(!note)continue
      const line=make('p','')
      line.append(make('strong',label+' · '),note,' ',link(fy(year-1)+' report',reportUrl(year)))
      box.append(line)
    }
    if(n.related)box.append(link('Compare related file '+n.related,'#q='+n.related))
    card.append(box)
  }
  const actions=make('p','')
  actions.className='links'
  actions.append(link('Read this '+(latest.kind==='Unclassified'?'document':latest.kind.toLowerCase()),documentUrl(latest)),
                 link('Link to file','#file='+encodeURIComponent(g.id)))
  card.append(actions)
  if(g.docs.length>1){
    const details=make('details','')
    details.open=highlight
    details.append(make('summary',g.docs.length+' publications in this file · '+g.hits.length+' match'))
    const ul=make('ul','')
    for(const doc of g.docs){
      const li=make('li','')
      li.append(link(doc.date+' · '+doc.kind+' · '+doc.name,documentUrl(doc)))
      if(!g.hits.includes(doc))li.append(' (outside filters)')
      ul.append(li)
    }
    details.append(ul);card.append(details)
  }
  return card
}
function render(){
  const values=Object.fromEntries(fields.map(id=>[id,$(id).value]))
  groups=select(all,values).filter(g=>!pinned||g.id===pinned)
  const docs=groups.flatMap(g=>g.hits)
  $('count').textContent=groups.length?
    docs.length+' matching publication'+(docs.length===1?'':'s')+' in '+groups.length+' file'+(groups.length===1?'':'s')+' · Newest first.'+(pinned?' Clear filters to browse the full index.':''):
    'No matching files. Try fewer words or clear the filters.'
  $('list').replaceChildren(...groups.slice(0,limit).map(g=>article(g,!!pinned||groups.length===1)))
  $('more').hidden=limit>=groups.length
  $('surprise').disabled=!groups.length
  $('download').hidden=!docs.length
  download('download',[['File','Party','Publication date','Type','CITT document'],...docs.map(r=>[r.file,r.name,r.date,r.kind,documentUrl(r)])])
  addresses()
}
function restore(){
  const params=new URLSearchParams(location.hash.slice(1))
  for(const id of fields){
    $(id).value=(params.get(id)||'').slice(0,160)
    if(id!=='q'&&$(id).selectedIndex<0)$(id).selectedIndex=0
  }
  reference=Number(params.get('fy'))
  if(!Number.isInteger(reference)||reference<2016||reference>2025)reference=2025
  report=params.get('closed')==='2024'?2024:2025
  pinned=params.get('file')||''
  limit=6;render();charts()
  if(params.has('charts'))$('years').scrollIntoView()
}
function setHash(h){
  if(location.hash===h)restore()
  else location.hash=h
}
$('bond').onclick=()=>setHash('#q=bond&topic=notes')
$('court').onclick=()=>setHash('#topic=court')
$('surprise').onclick=()=>setHash('#file='+encodeURIComponent(groups[Math.floor(Math.random()*groups.length)].id))
$('reset').onclick=e=>{e.preventDefault();setHash('#search')}
$('more').onclick=()=>{
  const previous=limit
  limit+=10;render()
  $('list').children[previous]?.querySelector('.links a')?.focus()
}
$('older').onclick=()=>{report=2024;charts()}
$('newer').onclick=()=>{report=2025;charts()}
for(const id of fields)$(id).addEventListener('input',()=>{pinned='';limit=6;render()})
download('series',[['Fiscal year','Received','Brought forward','Closed','Outstanding',...reasons],
  ...received.map((n,i)=>{
    const y=2016+i,f=fiscal[y]
    return [fy(y),n,f?.carry??'',f?.closed??'',f?.open??'',...(f?.values||reasons.map(()=>''))]
  })])
charts()
try{
  const response=await fetch('../sources/challenges.json')
  if(!response.ok)throw Error()
  const data=await response.json(),rows=Object.values(data.years).flat()
  all=files(rows)
  for(const year of Object.keys(data.years).reverse())$('year').add(new Option(year,year))
  for(const kind of [...new Set(rows.map(r=>r.kind))].sort())$('kind').add(new Option(kind,kind))
  $('edition').textContent='Canadian International Trade Tribunal · '+rows.length+' procurement publications since 2016. Index checked '+data.checked+'. Search covers titles, file numbers and selected notes.'
  $('controls').hidden=false
  restore()
  window.addEventListener('hashchange',()=>{
    if(location.hash==='#search'||location.hash.includes('=')){
      restore()
      if(!location.hash.includes('charts='))$('search').scrollIntoView()
    }else if(!location.hash)restore()
  })
}catch{
  $('edition').textContent='Could not open the saved index. See the original Tribunal index under Sources. The annual charts are available below.'
}
