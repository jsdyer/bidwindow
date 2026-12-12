const el=id=>document.getElementById(id), list=el('sam-list');
const rows=Array.from(list?.querySelectorAll('[data-notice]')||[]);
if(list) {
  const agency=row=>row.dataset.agency.split('.')[0].trim()||'Unspecified agency';
  const agencies=[...new Set(rows.map(agency))].sort();
  for(const item of agencies)el('sam-agency').add(new Option(item,item));
  const inputs=['sam-text','sam-agency','sam-deadline','sam-sort'];
  const params=new URLSearchParams(location.search);
  for(const id of inputs){const val=params.get(id.slice(4));if(val!==null)el(id).value=val;}
  function dateFor(row) {
    const raw=row.dataset.deadline;
    // Use the stated calendar date for filtering. The official notice carries the precise time and zone.
    return /^\d{4}-\d\d-\d\d/.test(raw)?raw.slice(0,10):'';
  }
  function update() {
    const search=el('sam-text').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const today=new Date().toISOString().slice(0,10), status=el('sam-deadline').value, department=el('sam-agency').value;
    const order=el('sam-sort').value,u=new URL(location.href);
    const sorted=[...rows].sort((a,b)=>{
      if(order==='deadline') return (dateFor(a)||'9999').localeCompare(dateFor(b)||'9999')||a.dataset.notice.localeCompare(b.dataset.notice);
      return (order==='title'?a.dataset.title.localeCompare(b.dataset.title):b.dataset.posted.localeCompare(a.dataset.posted))||a.dataset.notice.localeCompare(b.dataset.notice);
    });
    let count=0;
    for(const row of sorted) {
      const day=dateFor(row);
      row.hidden=!search.every(s=>(row.dataset.title+' '+row.dataset.agency+' '+row.dataset.notice).toLowerCase().includes(s))||
         (department && agency(row)!==department)||(status==='upcoming'&&(!day||day<today))||(status==='missing'&&day!=='');
      if(!row.hidden)count++;
      list.append(row);
    }
    el('sam-found').textContent=count+' of '+rows.length+' captured solicitations match'+(count?'.':'. Clear a filter or search all of SAM.gov below.');
    for(const id of inputs){const v=el(id).value;if(v&&!(id==='sam-sort'&&v==='newest'))u.searchParams.set(id.slice(4),v);else u.searchParams.delete(id.slice(4));}
    history.replaceState(null,'',u);
  }
  for(const id of inputs)el(id).addEventListener(id==='sam-text'?'input':'change',update);
  el('sam-clear').addEventListener('click',()=>{for(const key of inputs)el(key).value=key==='sam-sort'?'newest':'';update();});update();
}
