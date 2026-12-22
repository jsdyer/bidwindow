import {noticeSearch} from './model.mjs?v=2';
import {SAVED_KEY, savedNotice, readSaved, reviewSaved, savedCsv, statusLabel} from './saved-model.mjs';

function el(tag, text = '', cls = '') {
  const node = document.createElement(tag);
  node.textContent = text;
  if (cls) node.className = cls;
  return node;
}

function button(text, id) {
  const node = el('button', text);
  node.type = 'button';
  if (id) node.id = id;
  return node;
}

function bookmark() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 20 20');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(ns, 'path');
  path.setAttribute('d', 'M4 17.5V4Q4 2 6 2h8q2 0 2 2v13.5L10 14Z');
  svg.append(path);
  return svg;
}

const when = time => time.replace('T',' ').replace(/(\d\d:\d\d):00$/, '$1');

function savedCard({saved, latest, status, change}, onRemove) {
  const row = latest || saved;
  const card = el('article');
  const heading = el('h3');
  const title = el('a', row.title || row.fr || row.ref);
  title.href = './?' + new URLSearchParams({ref:row.ref}) + '#matches';
  heading.append(title);
  const time = status === 'upcoming' || status === 'passed' ? ' · ' + when(row.closed) : '';
  const deadline = el('p', statusLabel[status] + time, 'saved-deadline');
  card.dataset.status = status;
  card.append(deadline, heading, el('p', [row.buyer, row.ref].filter(Boolean).join(' · ')));
  const original = saved.closed ? 'Saved close · ' + when(saved.closed) : 'No closing time when saved';
  const edition = 'File dated ' + saved.edition.slice(0,10);
  if (change) card.append(el('p', 'Moved ' + change + ' from ' + when(saved.closed) + ' · ' + edition, 'saved-change'));
  else if (!latest || saved.closed !== latest.closed) card.append(el('p', original + ' · ' + edition, 'saved-change'));
  const actions = el('div', '', 'saved-actions');
  const official = el('a', 'Search CanadaBuys ↗');
  official.href = noticeSearch(row);
  official.target = '_blank';
  official.rel = 'noopener noreferrer';
  const remove = button('Remove');
  remove.setAttribute('aria-label', 'Remove ' + title.textContent);
  remove.onclick = () => onRemove(saved);
  const timeline = el('a', 'Deadline history');
  timeline.href = './?' + new URLSearchParams({historyRef:row.ref}) + '#extensions';
  actions.append(official, timeline, remove);
  card.append(actions);
  return card;
}

export function setupSaved(capture, mount) {
  const edition = capture.edition_modified_at || capture.source_modified_at;
  const open = button('', 'saved-open');
  open.setAttribute('aria-haspopup', 'dialog');
  open.setAttribute('aria-controls', 'saved-list');
  const alert = el('span', '', 'saved-warning');
  alert.setAttribute('role', 'status');
  mount.append(open, alert);

  const dialog = el('dialog');
  dialog.id = 'saved-list';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-labelledby', 'saved-heading');
  const head = el('div', '', 'saved-head');
  const heading = el('h2');
  heading.id = 'saved-heading';
  heading.setAttribute('aria-live', 'polite');
  const close = button('Close', 'saved-close');
  close.autofocus = true;
  close.onclick = () => dialog.close();
  head.append(heading, close);
  const about = el('p', '', 'saved-about');
  about.setAttribute('role', 'status');
  const list = el('div');
  list.id = 'saved-items';
  const bar = el('div', '', 'saved-actions');
  const download = button('Export saved CSV', 'saved-export');
  bar.append(el('small', 'CanadaBuys searches send the solicitation or reference. Verify the latest deadline with the buyer.'), download);
  dialog.append(head, about, list, bar);
  document.body.append(dialog);

  let items = new Map();
  let temporary = false;
  let edited = false;
  function syncButton(node) {
    const saved = items.has(node.dataset.ref);
    node.setAttribute('aria-pressed', String(saved));
    node.lastChild.textContent = saved ? 'Saved' : 'Save';
    node.title = saved ? 'Remove from saved notices' : temporary ? 'Save until reload' : 'Save in this browser';
    node.setAttribute('aria-label', (saved ? 'Saved · remove ' : 'Save ') + node.dataset.ref +
      (temporary ? ' · Changes last until reload' : ''));
  }

  function showList() {
    const review = reviewSaved(items, capture.notices);
    heading.textContent = 'Saved notices (' + items.size + ')';
    about.textContent = (temporary ? 'Changes last only in this tab' : 'Only in this browser') +
      ' · File dated ' + capture.source_modified_at.slice(0,10) + ' · UTC−05:00';
    download.disabled = !review.length;
    list.replaceChildren();
    list.classList.toggle('saved-empty', !review.length);
    if (!review.length) {
      list.append(bookmark(), el('h3', 'Keep an eye on a deadline'),
        el('p', 'Choose Save on a notice. Reopen this list to see if its closing time has changed.'));
    }
    for (const [index, item] of review.entries()) {
      list.append(savedCard(item, saved => {
        toggle(saved);
        const buttons = list.querySelectorAll('button');
        (buttons[index] || buttons[index - 1] || close).focus();
      }));
    }
  }

  function refresh() {
    open.replaceChildren(bookmark(), 'Saved (' + items.size + ')');
    const notes = [];
    if (temporary && edited) notes.push('Storage unavailable. Changes last only until reload.');
    if (items.size) {
      const review = reviewSaved(items, capture.notices);
      const changes = review.filter(item => item.change).length;
      const missing = review.filter(item => !item.latest).length;
      if (changes) notes.push(changes + (changes === 1 ? ' deadline moved' : ' deadlines moved'));
      if (missing) notes.push(missing + ' absent from file');
    }
    alert.textContent = notes.join(' · ');
    for (const node of document.querySelectorAll('button.save-notice')) syncButton(node);
    if (dialog.open) showList();
  }

  function restore() {
    if (temporary) return;
    try { items = readSaved(localStorage.getItem(SAVED_KEY)); }
    catch { temporary = true; }
    refresh();
  }

  function toggle(record) {
    edited = true;
    if (items.has(record.ref)) items.delete(record.ref);
    else items.set(record.ref, savedNotice(record, edition));
    if (!temporary) {
      try {
        if (items.size) localStorage.setItem(SAVED_KEY, JSON.stringify([...items.values()]));
        else localStorage.removeItem(SAVED_KEY);
      } catch { temporary = true; }
    }
    refresh();
  }

  download.onclick = () => {
    const csv = savedCsv(reviewSaved(items, capture.notices), edition);
    const link = el('a');
    link.href = URL.createObjectURL(new Blob(['\uFEFF', csv], {type:'text/csv;charset=utf-8'}));
    link.download = 'bid-window-saved.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  };
  restore();
  window.addEventListener('storage', event => {
    if (event.key === SAVED_KEY || event.key === null) restore();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
  open.onclick = () => {
    showList();
    list.scrollTop = 0;
    dialog.showModal();
  };

  return function makeSaveButton(record) {
    const save = button('');
    save.className = 'save-notice';
    save.dataset.ref = record.ref;
    save.append(bookmark(), el('span'));
    save.onclick = () => toggle(record);
    syncButton(save);
    return save;
  };
}
