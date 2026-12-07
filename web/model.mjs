export function dateAtSourceOffset(now = Date.now()) {
  return new Date(now - 5 * 3600000).toISOString().slice(0, 10);
}
export function dateAfter(day, days) {
  const base = new Date(day + 'T12:00:00Z');
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}
const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function archiveTitle(title) {
  const text=fold(title).replace(/[-/]/g,' ');
  if (/\b(microfilm\w*|optical character recognition|reconnaissance optique (?:de |des )?caracteres)\b/.test(text)) return true;
  const records=/\b(archiv\w*|document\w*|records?|manuscri\w*|livres?|books?|papers?|photograph\w*|negatives?|maps?|plans?|newspapers?|journaux|dossiers?|films?|microfiche\w*|cartes|diapositives?)\b/.test(text);
  if (/\b(vulnerabilit\w*|medical|dental|lidar|laser|3d|biometric\w*)\b/.test(text) && !/\b(documents?|archives?|records?|dossiers?)\b/.test(text)) return false;
  return /\b(digiti[sz]\w*|numerisation\w*|numeriser)\b/.test(text)
      || (records && /\b(scans?|scann\w*|ocr|balayage|conversion|imaging|imagerie)\b/.test(text));
}
export function selectNotices(records, filters) {
  const {query = '', region = '', category = '', window = '', asof, amended = false, change = '', buyer = '', type = '', published = '', ref = ''} = filters;
  const words = fold(query.trim()).split(/\s+/).filter(Boolean);
  const days = {'7':7, '30':30}[window];
  const far = window === 'long' ? fiveYearsFrom(asof) : '';
  const end = days ? dateAfter(asof, days - 1) : '';
  const since = published ? dateAfter(asof,1-Number(published)) : '';
  return records.filter(r => {
    if (ref && fold(r.ref)!==fold(ref.trim())) return false;
    if (buyer && buyer!==r.buyer) return false;
    if (type && type!==r.type) return false;
    if (since && (!r.published || r.published<since || r.published>asof)) return false;
    if (change && (!direction(r) || (change!=='moved' && direction(r)!==change))) return false;
    const closingDay = r.closed.slice(0, 10);
    if (filters.focus==='archives' && (!closingDay || closingDay<asof || !archiveTitle([r.title,r.fr].join(' ')))) return false;
    if (filters.day && closingDay !== filters.day) return false;
    if (filters.year && closingDay.slice(0,4) !== filters.year) return false;
    if (far && closingDay < far) return false;
    if (days && (!closingDay || closingDay < asof || closingDay > end)) return false;
    if (window === 'past' && (!closingDay || closingDay >= asof)) return false;
    if (region === 'unspecified' ? r.delivery.length : region && !r.delivery.includes(region)) return false;
    if (category && !r.categories.includes(category)) return false;
    if (amended && !r.amended) return false;
    if (!words.length) return true;
    const haystack = fold([r.ref,r.sol,r.title,r.fr,r.buyer,r.type,...r.categories,...r.delivery].join(' '));
    return words.every(word => haystack.includes(word));
  }).sort((a,b) => {
    if(filters.sort==='newest') return b.published.localeCompare(a.published) || a.ref.localeCompare(b.ref);
    if(filters.sort==='latest') return b.closed.localeCompare(a.closed) || a.ref.localeCompare(b.ref);
    if(filters.sort==='buyer') return a.buyer.localeCompare(b.buyer) || a.ref.localeCompare(b.ref);
    const rank = record => !record.closed ? 2 : record.closed.slice(0,10) < asof ? 1 : 0;
    return rank(a)-rank(b) || a.closed.localeCompare(b.closed) || a.ref.localeCompare(b.ref);
  });
}
export function direction(r) {
  if (!r.previous_close || !r.closed || r.previous_close===r.closed) return '';
  return r.closed<r.previous_close?'earlier':'later';
}
export const noticeSearch = r => 'https://canadabuys.canada.ca/en/tender-opportunities?words=' + encodeURIComponent(r.sol || r.ref);
export function exportCsv(records) {
  const quote = value => '"' + String(value ?? '').replace(/^([\u0000-\u0020]*[=+@-])/, "'$1").replaceAll('"','""') + '"';
  const header = ['Notice reference','Solicitation','Title','Buyer','Delivery regions','Opportunity regions','Categories','Closing (UTC-05:00)','Publication date','Amendment date','Amendment number','Previous observed closing (UTC-05:00)','CanadaBuys search'];
  return [header,...records.map(r => [r.ref,r.sol,r.title || r.fr,r.buyer,r.delivery.join('; '),r.opportunity.join('; '),r.categories.join('; '),r.closed,r.published,r.amended,r.version,r.previous_close,noticeSearch(r)])].map(row=>row.map(quote).join(',')).join('\r\n');
}

export function fiveYearsFrom(day) {
  const target = String(Number(day.slice(0,4))+5).padStart(4,'0') + day.slice(4);
  return day.endsWith('-02-29') ? target.slice(0,8)+'28' : target;
}

// Count distinct references within each group. A multi-region notice can
// contribute to several bars. Ignore only the dimension being replaced.
export function groupNotices(records,filters,by) {
  const base={...filters};
  delete base[by];
  if(by==='year') delete base.day;
  const rows=selectNotices(records,base);
  const counts=new Map();
  const end=by==='day'?dateAfter(filters.asof,13):'';
  if(by==='day') for(let i=0;i<14;i++)counts.set(dateAfter(filters.asof,i),0);
  for(const row of rows){
    const fields={region:row.delivery.length?row.delivery:['unspecified'],category:row.categories,
      buyer:[row.buyer],type:[row.type],day:[row.closed.slice(0,10)],year:[row.closed.slice(0,4)]};
    for(const value of new Set(fields[by])){
      if(!value || (by==='day' && (value<filters.asof || value>end)))continue;
      counts.set(value,(counts.get(value)||0)+1);
    }
  }
  const bars=[...counts];
  if(by==='year')bars.sort(([a],[b])=>a.localeCompare(b));
  else if(by!=='day')bars.sort(([a,n],[b,m])=>m-n || a.localeCompare(b));
  return {bars,total:rows.length,base};
}
export function shifted(r){
  if(!direction(r))return '';
  const delta=Math.round(Math.abs(Date.parse(r.closed+'Z')-Date.parse(r.previous_close+'Z'))/60000);
  const parts=[[Math.floor(delta/1440),'day'],[Math.floor(delta%1440/60),'hour'],[delta%60,'minute']]
    .filter(([n])=>n).map(([n,u])=>n+' '+u+(n===1?'':'s'));
  return (parts.join(' ')||'Less than a minute')+' '+direction(r);
}
