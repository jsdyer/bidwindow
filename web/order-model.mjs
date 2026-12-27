// Compare a complete, literal end-user field. Shared fields stay together.
export function matchOrders(rows,user,query) {
  const key=query.trim().toLocaleLowerCase('en-CA');
  return rows.filter(r=>(user==='*'||r.end===user)&&
    [r.title,r.ref,r.sol].some(v=>v.toLocaleLowerCase('en-CA').includes(key)));
}

export function endUsers(rows) {
  const users=new Map();
  for (const row of rows) users.set(row.end,(users.get(row.end)||0)+1);
  return [...users].sort(([a],[b])=>a.localeCompare(b,'en-CA'));
}

export function deskState(rounds,param) {
  const [slug,view,...extra]=(param||'').split('.');
  const round=rounds.indexOf(slug);
  return {index:Math.max(0,round),shown:round>=0&&view==='show'&&!extra.length};
}

export function nextChoice(picks, index) {
  return picks.includes(index)?picks.filter(n=>n!==index):picks.concat(index);
}
