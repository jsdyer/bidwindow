import {received,fiscal,reasons,files,select,documentUrl,reportUrl,csv,comparison} from './model.mjs?v=2'
const $=id=>document.getElementById(id)
const make=(tag,text)=>{const el=document.createElement(tag);el.textContent=text;return el}
const link=(label,url)=>{const a=make('a',label);a.href=url;return a}
const fy=y=>y+'–'+String(y+1).slice(-2)
const fields=['q','year','kind','topic']
let all=[],groups=[],pair=[],limit=6,reference=2025,report=2025,pinned=''
function addresses(){
  const params=new URLSearchParams()
  for(const id of fields)if($(id).value)params.set(id,$(id).value)
  if(pinned)params.set('file',pinned)
  for(const file of pair)params.append('compare',file.id)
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
  else cell.append(make('span',(value/max*100).toFixed(1)+'%'))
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
function caseNotes(n){
  const box=make('div','')
  box.className='note'
  for(const [label,note,year] of [['Tribunal',n.note,n.year],['Judicial review',n.court,n.review]]){
    if(!note)continue
    const line=make('p','')
    line.append(make('strong',label+' · '),note,' ',link(fy(year-1)+' report',reportUrl(year)))
    box.append(line)
  }
  return box
}
function publications(g){
  const ul=make('ul','')
  for(const doc of g.docs){
    const li=make('li','')
    li.append(link(doc.date+' · '+doc.kind+' · '+doc.name,documentUrl(doc)))
    if(g.hits&&!g.hits.includes(doc))li.append(' (outside filters)')
    ul.append(li)
  }
  return ul
}
function fileLabel(doc){
  return doc.file||('Item '+doc.item+' · No file label')
}
function expandPair(open){
  $('selections').hidden=!open
  $('toggle-pair').setAttribute('aria-expanded',open)
  $('toggle-pair').textContent=open?'Hide details':'Show details'
}
function focusPair(){
  expandPair(true)
  $('pair-title').focus({preventScroll:true})
  $('pair').scrollIntoView({block:'start'})
}
function showPair(){
  $('pair').hidden=!pair.length
  $('toggle-pair').hidden=pair.length<2
  $('pair-title').textContent=pair.length===2?'Comparing two files':'Compare files'
  if(pair.length<2)expandPair(true)
  $('selections').replaceChildren()
  for(const g of pair){
    const doc=g.docs[0]
    const section=make('div','')
    const label=make('div','')
    label.className='file-tools'
    const remove=make('button','Remove')
    remove.setAttribute('aria-label','Remove '+fileLabel(doc)+' from comparison')
    remove.onclick=()=>toggleFile(g.id,true)
    label.append(make('strong',fileLabel(doc)),remove)
    section.append(label,make('h3',doc.name))
    if(pair.length===2){
      if(g.notes.note||g.notes.court)section.append(caseNotes(g.notes))
      section.append(make('strong','All publications · '+g.docs.length),publications(g))
    }
    $('selections').append(section)
  }
  if(pair.length===1){
    $('selections').append(make('p','Choose Compare on another file. You can change the search without losing this selection.'))
  }
  for(const button of $('list').querySelectorAll('[data-compare]')){
    const selected=pair.some(g=>g.id===button.dataset.compare)
    button.textContent=selected?'✓ Selected':pair.length===2?'View comparison ↑':'+ Compare'
    if(!selected&&pair.length===2){
      button.removeAttribute('aria-pressed')
      button.setAttribute('aria-label','View comparison')
    }else{
      button.setAttribute('aria-pressed',selected)
      button.setAttribute('aria-label','Compare '+button.dataset.compare)
    }
  }
  addresses()
}
function toggleFile(id,fromPair=false){
  if(pair.some(g=>g.id===id))pair=pair.filter(g=>g.id!==id)
  else if(pair.length<2)pair=comparison(all,[...pair.map(g=>g.id),id])
  showPair()
  if(pair.length===2||fromPair&&pair.length)focusPair()
  else if(fromPair)$('q').focus()
}
function article(g,highlight){
  const card=make('article','')
  if(highlight)card.className='highlight'
  const latest=g.hits[0],n=g.notes
  const top=make('p','')
  top.className='meta'
  top.append(make('strong',fileLabel(latest)),make('span',latest.date+' · '+latest.kind))
  card.append(top,make('h3',latest.name))
  if(n.note||n.court){
    const box=caseNotes(n)
    if(n.related)box.append(link('Compare related file '+n.related,'#'+new URLSearchParams([['compare',g.id],['compare',n.related],['q',n.related]])))
    card.append(box)
  }
  const actions=make('div','')
  actions.className='links'
  const compare=make('button','')
  compare.dataset.compare=g.id
  compare.onclick=()=>toggleFile(g.id)
  actions.append(link('Read this '+(latest.kind==='Unclassified'?'document':latest.kind.toLowerCase()),documentUrl(latest)),
                 link('Link to file','#file='+encodeURIComponent(g.id)),compare)
  if(g.docs.length>1){
    const details=make('details','')
    details.open=highlight
    details.append(make('summary',g.docs.length+' publications in this file · '+g.hits.length+' match'),publications(g))
    card.append(details)
  }
  card.append(actions)
  return card
}
function render(){
  const values=Object.fromEntries(fields.map(id=>[id,$(id).value]))
  groups=select(all,values).filter(g=>!pinned||g.id===pinned)
  const docs=groups.flatMap(g=>g.hits)
  $('count').textContent=groups.length?
    docs.length.toLocaleString('en-CA')+' matching publication'+(docs.length===1?'':'s')+' in '+groups.length.toLocaleString('en-CA')+' file'+(groups.length===1?'':'s')+' · Newest first.'+(pinned?' Clear filters to browse the full index.':''):
    'No matching files. Try fewer words or clear the filters.'
  $('list').replaceChildren(...groups.slice(0,limit).map(g=>article(g,!!pinned||groups.length===1)))
  $('more').hidden=limit>=groups.length
  $('surprise').disabled=!groups.length
  $('download').hidden=!docs.length
  download('download',[['File','Party','Publication date','Type','CITT document'],...docs.map(r=>[r.file,r.name,r.date,r.kind,documentUrl(r)])])
  showPair()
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
  pair=comparison(all,params.getAll('compare'))
  limit=6;render();charts()
  if(params.has('charts'))$('years').scrollIntoView()
  else if(pair.length===2&&!params.has('browse'))focusPair()
  else if(pair.length===2)expandPair(false)
}
function setHash(h){
  if(location.hash===h)restore()
  else location.hash=h
}
function preset(filter){
  const params=new URLSearchParams(filter)
  for(const file of pair)params.append('compare',file.id)
  if(pair.length===2)params.set('browse','1')
  setHash(params.size?'#'+params:'#q=')
}
$('bond').onclick=()=>preset({q:'bond',topic:'notes'})
$('court').onclick=()=>preset({topic:'court'})
$('surprise').onclick=()=>preset({file:groups[Math.floor(Math.random()*groups.length)].id})
$('reset').onclick=e=>{e.preventDefault();preset({})}
$('toggle-pair').onclick=()=>expandPair($('selections').hidden)
$('clear-pair').onclick=()=>{pair=[];showPair();$('q').focus()}
$('more').onclick=()=>{
  const previous=limit
  limit+=10;render()
  $('list').children[previous]?.querySelector('.links a')?.focus()
}
$('older').onclick=()=>{report=2024;charts()}
$('newer').onclick=()=>{report=2025;charts()}
for(const id of fields)$(id).addEventListener('input',()=>{
  pinned='';limit=6
  if(pair.length===2)expandPair(false)
  render()
})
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
  $('edition').textContent='Canadian International Trade Tribunal · '+rows.length.toLocaleString('en-CA')+' publications since 2016 · Checked '+data.checked
  const checked=Date.parse(data.checked+'T00:00:00Z')
  if(!Number.isFinite(checked) || Date.now()-checked>11*86400000){
    $('edition').append('. Recent decisions may be missing. ',
      link('Check the Tribunal index','https://decisions.citt-tcce.gc.ca/citt-tcce/p/en/nav_date.do'))
  }
  $('controls').hidden=false
  $('result-tools').hidden=false
  restore()
  window.addEventListener('hashchange',()=>{
    if(location.hash.includes('=')){
      restore()
      if(!location.hash.includes('charts=')&&(pair.length<2||$('selections').hidden))$('search').scrollIntoView()
    }else if(!location.hash)restore()
  })
}catch{
  $('edition').textContent='Could not open the saved index. See the original Tribunal index under Sources. The annual charts are available below.'
}
