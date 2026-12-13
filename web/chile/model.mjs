export const bands = ['0–7 days','8–14 days','15–30 days','31+ days'];

export function annual(rows) {
  const index = new Map(rows.map(r => [r.month,r]));
  return rows.map(row => {
    const previous = index.get((Number(row.month.slice(0,4))-1) + row.month.slice(4));
    const change = key => previous?.[key] > 0 ? (row[key] / previous[key] - 1) * 100 : null;
    return {...row, previous, ca:change('canadabuys'), cl:change('notices')};
  });
}

export function direction(rows) {
  const paired = rows.filter(r => r.ca != null && r.cl != null);
  return {
    n:paired.length,
    opposite:paired.filter(r => r.ca * r.cl < 0).length,
    up:paired.filter(r => r.ca > 0 && r.cl > 0).length
  };
}

export function distributions(rows, month, band) {
  const regions = new Map();
  const all = [0,0,0,0];
  for (const row of rows) {
    if (month && row.month !== month) continue;
    const list = regions.get(row.region) ?? [0,0,0,0];
    row.bins.forEach((n,i) => { list[i] += n; all[i] += n; });
    regions.set(row.region,list);
  }
  const summary = (region,bins) => {
    const total = bins.reduce((a,b)=>a+b,0);
    return {region,bins,total,share: total ? bins[band] / total * 100 : null};
  };
  const list = Array.from(regions, ([name, bins]) => summary(name,bins));
  list.sort((a,b) => b.share - a.share || b.total - a.total || a.region.localeCompare(b.region));
  return {all:summary('All regions',all),list};
}

export function csv(rows) {
  const decimal = n => n == null ? '' : n.toFixed(2);
  return ['month,canadabuys_references,chilecompra_processes,canadabuys_change_percent_yoy,chilecompra_change_percent_yoy',
    ...rows.map(r => [r.month,r.canadabuys,r.notices,decimal(r.ca),decimal(r.cl)].join(','))].join('\r\n')+'\r\n';
}
