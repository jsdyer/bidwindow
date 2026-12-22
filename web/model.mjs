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
export function selectNotices(records, filters, now=Date.now()) {
  // Whole-day windows use the selected date. The opt-in future filter always
  // uses the current instant, even for a link with a historical comparison date.
  const clock=new Date(now-5*3600000).toISOString().slice(0,19);
  const today=clock.slice(0,10)===filters.asof;
  function rank(record){
    if(!record.closed)return 2;
    return Number(today ? record.closed<=clock : record.closed.slice(0,10)<filters.asof);
  }
  const {query = '', region = '', category = '', window = '', asof, amended = false, change = '', buyer = '', type = '', published = '', ref = ''} = filters;
  const words = fold(query.trim()).split(/\s+/).filter(Boolean);
  const days = {'7':7, '30':30}[window];
  const far = window === 'long' ? fiveYearsFrom(asof) : '';
  const end = days ? dateAfter(asof, days - 1) : '';
  const since = published ? dateAfter(asof,1-Number(published)) : '';
  return records.filter(r => {
    if (filters.future && (!r.closed || r.closed<=clock)) return false;
    if (ref && fold(r.ref)!==fold(ref.trim())) return false;
    if (buyer && !buyerMatches(r.buyer,buyer)) return false;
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
    return rank(a)-rank(b) || a.closed.localeCompare(b.closed) || a.ref.localeCompare(b.ref);
  });
}
export function direction(r) {
  if (!r.previous_close || !r.closed || r.previous_close===r.closed) return '';
  return r.closed<r.previous_close?'earlier':'later';
}
export const noticeSearch = r => 'https://canadabuys.canada.ca/en/tender-opportunities?words=' + encodeURIComponent(r.sol || r.ref);
export const csvCell = value => '"' + String(value ?? '').replace(/^([\u0000-\u0020]*[=+@-])/, "'$1").replaceAll('"','""') + '"';
export function exportCsv(records) {
  const header = ['Notice reference','Solicitation','Title','Buyer','Delivery regions','Opportunity regions','Categories','Closing (UTC-05:00)','Publication date','Amendment date','Amendment number','Previous observed closing (UTC-05:00)','CanadaBuys search'];
  return [header,...records.map(r => [r.ref,r.sol,r.title || r.fr,r.buyer,r.delivery.join('; '),r.opportunity.join('; '),r.categories.join('; '),r.closed,r.published,r.amended,r.version,r.previous_close,noticeSearch(r)])].map(row=>row.map(csvCell).join(',')).join('\r\n');
}

export function fiveYearsFrom(day) {
  const target = String(Number(day.slice(0,4))+5).padStart(4,'0') + day.slice(4);
  return day.endsWith('-02-29') ? target.slice(0,8)+'28' : target;
}

// Count distinct references within each group. A multi-region notice can
// contribute to several bars. Ignore only the dimension being replaced.
export function groupNotices(records,filters,by,now) {
  const base={...filters};
  delete base[by];
  if(by==='year') delete base.day;
  const rows=selectNotices(records,base,now);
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

// Exact published CanadaBuys labels only. No title, acronym or substring matching.
// Buyer IDs identify procurement departments, not winners or end clients.
const departments = new Map([
  ['pwgsc-tpsgc',['Public Services and Procurement Canada','Department of Public Works and Government Services (PSPC)','Public Works and Government Services Canada']],
  ['dnd-mdn',['National Defence','Department of National Defence (DND)']],
  ['nrc-cnrc',['National Research Council Canada','National Research Council of Canada (NRC)']],
  ['rcmp-grc',['Royal Canadian Mounted Police','Royal Canadian Mounted Police (RCMP)']],
  ['ssc-spc',['Shared Services Canada','Shared Services Canada (SSC)']],
  ['nrcan-rncan',['Natural Resources Canada','Department of Natural Resources (NRCan)']],
  ['csc-scc',['Correctional Service of Canada','Correctional Service of Canada (CSC)']],
  ['dfo-mpo',['Fisheries and Oceans Canada','Department of Fisheries and Oceans (DFO)']],
  ['pc',['Parks Canada','Parks Canada Agency (PC)']],
  ['dfatd-maecd',['Global Affairs Canada','Department of Foreign Affairs, Trade and Development (GAC)']],
  ['ec',['Environment and Climate Change Canada','Department of the Environment (ECCC )']],
  ['ic',['Innovation, Science and Economic Development Canada','Department of Industry (ISED)']],
  ['oag-bvg',['Office of the Auditor General of Canada','Office of the Auditor General (OAG)']],
  ['aafc-aac',['Agriculture and Agri-Food Canada','Department of Agriculture and Agri-Food (AAFC)']],
  ['cic',['Immigration, Refugees and Citizenship Canada','Department of Citizenship & Immigration (IRCC)']],
  ['cfia-acia',['Canadian Food Inspection Agency','Canadian Food Inspection Agency (CFIA)']],
  ['esdc-edsc',['Employment and Social Development Canada','Department of Employment and Social Development (ESDC)']],
  ['hc-sc',['Health Canada','Department of Health (HC)']],
  ['tc',['Transport Canada','Department of Transport (TC)']],
  ['irb-cisr',['Immigration and Refugee Board of Canada','Immigration and Refugee Board (IRB)']],
  ['cra-arc',['Canada Revenue Agency','Canada Revenue Agency (CRA)']],
  ['csa-asc',['Canadian Space Agency','Canadian Space Agency (CSA)']],
  ['elections',['Elections Canada','Office of the Chief Electoral Officer (Elections)']]
]);
const departmentFor=new Map();
for(const [id,labels] of departments) for(const label of labels){
  if(departmentFor.has(label)) throw Error('Repeated buyer label');
  departmentFor.set(label,id);
}
export function departmentLabel(filter) {
  if(!filter.startsWith('department:'))return '';
  const group=departments.get(filter.slice('department:'.length));
  return group?group[0]+' · reviewed buyer names':'';
}
export function awardsURL(buyer) {
  const id=departmentFor.get(buyer);
  return id?'https://coolcode.ca/contractpatterns/recipients/#'+new URLSearchParams({buyer:id,rank:'value'}):'';
}
function buyerMatches(buyer,filter) {
  if(!filter.startsWith('department:'))return filter===buyer;
  const id=departmentFor.get(buyer);
  return !!id && filter==='department:'+id;
}
