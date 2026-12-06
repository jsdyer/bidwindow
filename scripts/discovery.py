"""Build dated shortcuts exclusively from notices in this edition."""
from collections import Counter
from datetime import timedelta
from html import escape
from urllib.parse import urlencode


def search(label, filters, prefix='./', css=''):
    href=prefix+'?'+urlencode(filters)+'#matches'
    return f'<a class="{css}" href="{escape(href)}">{escape(label)}</a>'


# A hint appears only if a current English title contains it.
TOPICS=['coffee','snow','cleaning','wildlife','translation','shellfish','ferry','museum',
        'water treatment','landscaping','catering','photography','plumbing','roofing',
        'recycling','furniture','printing','laundry','elevator','survey']

def topics(rows):
    # Use familiar services and everyday purchases. Rotate automatically as bids leave.
    for term in TOPICS:
        found=next((r for r in rows if term in r['title'].lower()),None)
        if found:
            yield found


def browse(capture, day):
    records=capture['notices']
    start=day.isoformat()
    end=(day+timedelta(days=6)).isoformat()
    since=(day-timedelta(days=6)).isoformat()
    upcoming=sorted((r for r in records if r['closed'][:10]>=start),key=lambda r:r['closed'])
    closing=[r for r in upcoming if r['closed'][:10]<=end]
    recent=[r for r in records if since<=r['published']<=start]
    moved=[r for r in records if r.get('previous_close')]
    earlier=[r for r in moved if r['closed']<r['previous_close']]
    later=[r for r in moved if r['closed']>r['previous_close']]
    cards=[]
    def card(label,rows,note,filters):
        if rows:
            url=escape('./?'+urlencode(filters)+'#matches')
            cards.append(f'<a href="{url}"><span>{escape(label)}</span><strong>{len(rows):,}</strong><small>{escape(note)}</small></a>')
    card('Closing over seven days',closing,f'{start} through {end}',dict(window='7',asof=start))
    card('Deadlines that moved',moved,f'{len(earlier)} earlier · {len(later)} later than the previous file',dict(change='moved'))
    card('Recently published',recent,f'{since} through {start}',dict(published='7',asof=start))
    for category,n in Counter(c for r in records for c in r['categories']).most_common():
        if len(cards)>=3:break
        card(category,[r for r in records if category in r['categories']],'Browse this procurement category',dict(category=category))
    examples=list(topics(upcoming))[:6]
    hints=[term for term in TOPICS if any(term in r['title'].lower() for r in upcoming)]
    picks=''.join(search(term.capitalize(),dict(query=term)) for term in hints[:5])
    unchanged=''
    if not moved and capture.get('previous_source_modified_at'):
        previous=escape(capture['previous_source_modified_at'][:10])
        unchanged=f'<small>No closing time changes found since the {previous} file among references with times in both. <a href="./closing-dates/">How we compare</a></small>'
    date_label=day.strftime('%B %d, %Y').replace(' 0',' ')
    home=f'''<section class="discover"><h2>{len(records):,} notices · {date_label}</h2>
    <div class="cards">{''.join(cards)}</div>
    <div class="quick"><strong>Try</strong>{picks}
    <a href="./long-deadlines/">Furthest deadlines</a><a href="./explore/">All buyers and regions</a></div>{unchanged}</section>'''
    body='<p>Choose a count to open matching notices. These links search the latest saved file, so results can change when notices leave or deadlines move.</p>'
    if examples:
        body+='<h2>A closer look at individual notices</h2><ul class="sample-list">'
        for r in examples:
            body+='<li>'+search(r['title'],dict(ref=r['ref']),'../')+' · '+escape(r['buyer'])+' · listed closing '+escape(r['closed'].replace('T',' ')[:16])+' UTC−05:00</li>'
        body+='</ul>'
    body+='<h2>Which deadlines moved?</h2>'
    if moved:
        body+='<p>Compared with the distinct file dated '+escape(capture['previous_source_modified_at'][:10])+', the edition first observed on '+escape(capture['changes_observed_at'][:10])+' lists different closing times for these references. The comparison requires a time in both files.</p><div class="picks">'
        for code,rows in [('earlier',earlier),('later',later)]:
            if rows:
                body+=search(f'{len(rows)} moved {code}',dict(change=code),'../')
        body+='</div><ul class="sample-list">'
        for r in earlier[:1]+later[:2]:
            body+='<li>'+search(r['title'],dict(ref=r['ref']),'../')+' · '+escape(r['previous_close'].replace('T',' ')[:16])+' → '+escape(r['closed'].replace('T',' ')[:16])+' UTC−05:00</li>'
        body+='</ul>'
    else:
        body+='<p>No changed closing times are available for comparison in this edition.</p>'
    body+='<h2>Browse the file</h2><p>A notice can name multiple delivery regions or categories. A request for information may seek market feedback before a purchase. Read the notice type and buyer instructions.</p>'
    for field,param,label in [('categories','category','Procurement categories'),('type','type','Notice types'),('delivery','region','Delivery regions'),('buyer','buyer','Buying organizations')]:
        counts=Counter(v for r in records for v in (set(r[field]) if isinstance(r[field],list) else [r[field]]) if v)
        body+='<h3>'+label+'</h3><div class="picks">'
        for value,n in sorted(counts.items(), key=lambda item: (-item[1], item[0].casefold(), item[0])):
            body+=search(f'{value} · {n:,}',{param:value},'../')
        if field=='delivery':
            blank=sum(not r[field] for r in records)
            if blank:body+=search(f'Unspecified · {blank}',dict(region='unspecified'),'../')
        body+='</div>'
    return home,body
