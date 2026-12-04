export function dateAtSourceOffset(now = Date.now()) {
  return new Date(now - 5 * 3600000).toISOString().slice(0, 10);
}
export function dateAfter(day, days) {
  const base = new Date(day + 'T12:00:00Z');
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}
const fold = text => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
export function selectNotices(records, filters) {
  const {query = '', region = '', category = '', window = '', asof, amended = false, change = '', buyer = '', type = '', published = '', ref = ''} = filters;
  const words = fold(query.trim()).split(/\s+/).filter(Boolean);
  const days = {'7':7, '30':30}[window];
  const end = days ? dateAfter(asof, days - 1) : '';
  const since = published ? dateAfter(asof,1-Number(published)) : '';
  return records.filter(r => {
    if (ref && fold(r.ref)!==fold(ref.trim())) return false;
    if (buyer && buyer!==r.buyer) return false;
    if (type && type!==r.type) return false;
    if (since && (!r.published || r.published<since || r.published>asof)) return false;
    if (change && (!direction(r) || (change!=='moved' && direction(r)!==change))) return false;
    const closingDay = r.closed.slice(0, 10);
    if (days && (!closingDay || closingDay < asof || closingDay > end)) return false;
    if (window === 'past' && (!closingDay || closingDay >= asof)) return false;
    if (region === 'unspecified' ? r.delivery.length : region && !r.delivery.includes(region)) return false;
    if (category && !r.categories.includes(category)) return false;
    if (amended && !r.amended) return false;
    if (!words.length) return true;
    const haystack = fold([r.ref,r.sol,r.title,r.fr,r.buyer,r.type,...r.categories,...r.delivery].join(' '));
    return words.every(word => haystack.includes(word));
  }).sort((a,b) => {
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
