export const bands = ['0–7', '8–14', '15–30', '31–365'];
export const sum = bins => bins.reduce((a,b) => a+b, 0);
export function share(bins, band) {
  return sum(bins) ? bins[band] / sum(bins) * 100 : null;
}

export function compare(ca, ng, methods = ['', '']) {
  const years = new Map();
  for (const [side, rows] of [ca, ng].entries()) {
    for (const {year,method,bins} of rows) {
      if (!years.has(year)) years.set(year, {year, bins:[[0,0,0,0],[0,0,0,0]]});
      if (methods[side] && methods[side] !== method) continue;
      bins.forEach((n, i) => { years.get(year).bins[side][i] += n; });
    }
  }
  return [...years.values()].sort((a,b) => b.year - a.year);
}

// Favour strong overlapping coverage on both sides, even if the latest year is sparse.
export function example(rows) {
  const score = row => sum(row.bins[0]) * sum(row.bins[1]);
  return rows.reduce((best, row) => score(row) > score(best) ? row : best).year;
}

export function csv(rows, methods, editions) {
  const values = [['Opening year','Portal','Method','File date','Window days','Count','Eligible records','Share percent','Source']];
  for (const {year,bins} of rows) {
    bins.forEach((counts, side) => {
      if (!sum(counts)) return;
      bands.forEach((label,i) => values.push([year, side ? 'NOCOPO' : 'CanadaBuys',
        methods[side] || 'All methods', editions[side].slice(0,10), label, counts[i],
        sum(counts), share(counts,i).toFixed(2), side ?
        'https://data.open-contracting.org/en/publication/64' :
        'https://open.canada.ca/data/en/dataset/6abd20d4-7a1c-4b38-baa2-9525d0bb2fd2']));
    });
  }
  return values.map(line => line.map(v => '"' + String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""') + '"').join(',')).join('\r\n') + '\r\n';
}
