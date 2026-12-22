// CanadaBuys data support specifies a fixed UTC−05:00, including in summer.
import {noticeSearch} from './model.mjs?v=2';
export function sourceInstant(value) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d$/.test(value)) return null;
  const stamp=Date.parse(value+'-05:00');
  if(!Number.isFinite(stamp) || new Date(stamp-18000000).toISOString().slice(0,19)!==value) return null;
  return new Date(stamp);
}
export function localClose(date, timeZone) {
  return new Intl.DateTimeFormat('en-CA',{timeZone,day:'numeric',month:'short',year:'numeric',
    hour:'numeric',minute:'2-digit',second:date.getUTCSeconds()?'2-digit':undefined,timeZoneName:'short'}).format(date);
}
const utc=d=>d.toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const escapeText=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n?|\n/g,'\\n').replace(/[,;]/g,'\\$&');
function fold(line){
  const utf8=new TextEncoder();
  let length=0, output='';
  for(const c of line){
    const bytes=utf8.encode(c).length;
    if(length+bytes>75){output+='\r\n ';length=1;}
    output+=c;length+=bytes;
  }
  return output;
}
export function toCalendar(r, now=new Date()){
  const start=sourceInstant(r.closed);
  if(!start || !r.ref) return null;
  const url=noticeSearch(r);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//CoolCode.ca//Bid Window//EN','BEGIN:VEVENT',
    'UID:'+encodeURIComponent(r.ref)+'@bidwindow.coolcode.ca','DTSTAMP:'+utc(now),'DTSTART:'+utc(start),
    'SUMMARY:'+escapeText('Listed close · '+(r.title||r.fr||r.ref)),
    'DESCRIPTION:'+escapeText([r.buyer,r.ref,r.closed.replace('T',' ')+' UTC−05:00',
      'Static copy. Check the latest deadline and amendments with the buyer.',url].join('\n')),
    'URL:'+url,'TRANSP:TRANSPARENT','END:VEVENT','END:VCALENDAR',''].map(fold).join('\r\n');
}
