import {sourceInstant} from './clock.mjs';
import {direction, noticeSearch, csvCell} from './model.mjs?v=2';

export const SAVED_KEY = 'coolcode:bidwindow:saved-v1';

// The original edition and closing time stay fixed until the user removes the notice.
export function savedNotice(row, edition) {
  const {ref, buyer, closed, sol} = row;
  return {ref, title:row.title || row.fr || ref, buyer, closed, sol, edition};
}

export function readSaved(raw) {
  const items = new Map();
  let rows;
  try { rows = JSON.parse(raw); } catch { return items; }
  if (!Array.isArray(rows)) return items;
  for (const row of rows) {
    if (!row?.ref || !row.title) continue;
    if (![row.ref,row.title,row.buyer,row.closed,row.sol,row.edition].every(value =>
      typeof value === 'string' && !/[\ud800-\udfff]/u.test(value))) continue;
    items.set(row.ref, savedNotice(row, row.edition));
  }
  return items;
}

const rank = {upcoming:0, passed:1, undated:2, absent:3};

// Compare only identical references against the whole file, regardless of search filters.
// A missing reference cannot tell us whether the buyer closed or cancelled the notice.
export function reviewSaved(items, notices, now = Date.now()) {
  const current = new Map(notices.map(row => [row.ref, row]));
  return Array.from(items.values(), saved => {
    const latest = current.get(saved.ref);
    const deadline = sourceInstant(latest?.closed);
    const status = !latest ? 'absent' : !deadline ? 'undated'
      : deadline <= now ? 'passed' : 'upcoming';
    const change = deadline && sourceInstant(saved.closed) ? direction({previous_close:saved.closed, closed:latest.closed}) : '';
    return {saved, latest, status, change};
  }).sort((a,b) => rank[a.status] - rank[b.status] ||
    (a.latest?.closed || '').localeCompare(b.latest?.closed || '') ||
    a.saved.ref.localeCompare(b.saved.ref));
}

export const statusLabel = {
  upcoming:'Listed close', passed:'Listed time passed',
  undated:'Closing time unspecified', absent:'Absent from the latest file'
};

export function savedCsv(review, edition) {
  const header = ['Notice reference','Solicitation','Title','Buyer','Details from','Status',
    'Saved edition','Saved closing (UTC-05:00)','Latest edition','Latest closing (UTC-05:00)',
    'Deadline change since saving','CanadaBuys search'];
  const rows = review.map(({saved, latest, status, change}) => {
    const row = latest || saved;
    return [row.ref,row.sol,row.title || row.fr,row.buyer,latest ? 'Latest file' : 'Saved file',
      statusLabel[status],saved.edition,saved.closed,edition,latest?.closed,change,noticeSearch(row)];
  });
  return [header,...rows].map(row => row.map(csvCell).join(',')).join('\r\n');
}
