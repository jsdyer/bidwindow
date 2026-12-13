"""Aggregate published dates. Keep only counts by year and the portal's method labels."""
from collections import defaultdict
from datetime import date, datetime


class Periods:
    def __init__(self, edition):
        self.edition = edition
        self.as_of = date.fromisoformat(edition[:10])
        self.groups = defaultdict(lambda: [0] * 4)
        self.missing = self.rejected = 0

    def add(self, start, end, method):
        if not start or not end:
            self.missing += 1
            return
        try:
            opening = datetime.fromisoformat(start.replace('Z', '+00:00')).date()
            closing = datetime.fromisoformat(end.replace('Z', '+00:00')).date()
        except ValueError:
            self.rejected += 1
            return
        days = (closing - opening).days
        # The Nigerian federal Public Procurement Act dates to 2007. The complete
        # CanadaBuys file starts later. Exclude implausible years and long lists.
        if opening.year < 2007 or closing > self.as_of or not 0 <= days <= 365:
            self.rejected += 1
            return
        label = ' '.join((method or '').split()) or 'Unspecified'
        self.groups[(opening.year, label)][sum(days > b for b in (7, 14, 30))] += 1

    def result(self):
        rows = [dict(year=y, method=m, bins=v) for (y, m), v in sorted(self.groups.items())]
        total = sum(map(sum, self.groups.values())) + self.missing + self.rejected
        result = dict(edition=self.edition, total=total, missing=self.missing,
                      rejected=self.rejected, rows=rows)
        validate(result)
        return result


def validate(data):
    as_of = date.fromisoformat(data['edition'][:10])
    seen = set()
    count = 0
    for row in data['rows']:
        key = (row['year'], row['method'])
        if (set(row) != {'year', 'method', 'bins'} or key in seen or
                type(key[0]) is not int or not 2007 <= key[0] <= as_of.year or
                not isinstance(key[1], str) or not 0 < len(key[1]) <= 120 or
                not key[1].isprintable() or len(row['bins']) != 4 or
                any(type(n) is not int or n < 0 for n in row['bins']) or not sum(row['bins'])):
            raise ValueError('Invalid period group')
        seen.add(key)
        count += sum(row['bins'])
    if (not count or any(type(data[k]) is not int or data[k] < 0
                         for k in ('missing', 'rejected', 'total')) or
            count + data['missing'] + data['rejected'] != data['total']):
        raise ValueError('Period counts do not reconcile')
