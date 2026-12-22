export const received=[70,68,69,72,102,89,79,66,86,91]
export const fiscal={
  2024:{carry:7,closed:83,open:10,values:[20,4,17,8,16,8,10]},
  2025:{carry:10,closed:92,open:9,values:[11,7,31,15,13,10,5]}
}
export const reasons=['Too early or late','Jurisdiction or eligibility','Insufficient indication of a breach','Withdrawn or abandoned','Inquiry ceased','Invalid or dismissed','Valid in full or in part']
export const notes={
  'PR-2022-073':{year:2024,note:'Electronic bid bond · An official inadvertently changed Pomerleau’s bond during a Charlottetown building tender. The supplier withdrew its complaint after reaching an agreement with the buyer.',related:'PR-2023-010'},
  'PR-2023-010':{year:2024,note:'Electronic bid bond · After correcting the bond error, the buyer cancelled EllisDon’s contract. The Tribunal found evaluation errors and recommended compensation for any lost opportunity.',court:'The Federal Court of Appeal dismissed the application for judicial review.',review:2025,related:'PR-2022-073'},
  'PR-2023-011':{year:2024,note:'Jurisdiction · A Royal Canadian Mint tender sought gold tracking software. The Tribunal considered the commercial use of the product and ended its inquiry for lack of jurisdiction.'},
  'PR-2023-006':{year:2024,note:'Re-evaluation · The buyer kept a ship repair contract in place after an earlier review. The Tribunal found the complaint partly valid and recommended compensation for potential lost profit.',related:'PR-2022-053'},
  'PR-2024-024':{court:'The Federal Court of Appeal dismissed the judicial review application concerning Hakson Safety Wears.',review:2026},
  'PR-2024-038':{court:'The Federal Court of Appeal allowed the application to review the ADGA decision. This describes the court result, not who received the contract.',review:2026},
  'PR-2024-056':{court:'The judicial review application concerning Primex was discontinued. The court did not decide the merits in that application.',review:2026}
}
export const documentUrl=r=>'https://decisions.citt-tcce.gc.ca/citt-tcce/p/en/item/'+encodeURIComponent(r.item)+'/index.do'
export const reportUrl=year=>'https://www.citt-tcce.gc.ca/en/publications/'+(year===2024?'2024-annual-report-procurement-reviews':'annual-report-fiscal-year-ending-march-31-'+year)
const fold=s=>s.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\d]+/gu,' ').trim()
export function files(rows){
  const by=new Map()
  for(const row of rows){
    const id=row.file||'item-'+row.item
    if(!by.has(id))by.set(id,{id,docs:[],notes:notes[id]||{}})
    by.get(id).docs.push(row)
  }
  for(const g of by.values()){
    g.docs.sort((a,b)=>b.date.localeCompare(a.date))
    g.text=fold([g.id,...g.docs.map(r=>r.name),g.notes.note,g.notes.court].join(' '))
  }
  return [...by.values()]
}
export function select(groups,{q='',year='',kind='',topic=''}){
  const words=fold(q).split(' ')
  const results=[]
  for(const g of groups){
    if(topic==='multi'&&g.docs.length<2 || topic==='notes'&&!g.notes.note || topic==='court'&&!g.notes.court)continue
    if(!words.every(w=>g.text.includes(w)))continue
    const hits=g.docs.filter(r=>(!year||r.date.startsWith(year))&&(!kind||kind===r.kind))
    if(hits.length)results.push({...g,hits})
  }
  return results.sort((a,b)=>b.hits[0].date.localeCompare(a.hits[0].date))
}
export function csv(lines){
  return lines.map(line=>line.map(v=>'"'+(/^\s*[=+@-]/.test(v)?"'":"")+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n')
}

// Resolve shared selections by exact labels, independently of the current search.
export function comparison(groups,ids){
  const pair=[]
  for(const id of new Set(ids)){
    const group=groups.find(g=>g.id===id)
    if(group)pair.push(group)
    if(pair.length===2)break
  }
  return pair
}
