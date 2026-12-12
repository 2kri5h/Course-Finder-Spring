"""Merge grading history + eligibility (from Courses-Spring-27 data, collected from ASC) into our data.
usage: merge_extra.py courses.json catalog.json grades.json out_courses.json out_grades.json"""
import json, sys
src, cat_p, gr_p, out_c, out_g = sys.argv[1:6]
courses = json.load(open(src))
norm = lambda s: s.replace(' ', '').upper()
cat = {norm(c['code']): c for c in json.load(open(cat_p))['courses']}
G = json.load(open(gr_p))
ORDER = ["AP", "AA", "AB", "BB", "BC", "CC", "CD", "DD", "FR", "FF"]
PTS = dict(AP=10, AA=10, AB=9, BB=8, BC=7, CC=6, CD=5, DD=4, FR=0, FF=0)

def mean(counts):
    n = sum(counts.get(g, 0) for g in ORDER)
    return (round(sum(counts.get(g, 0) * PTS[g] for g in ORDER) / n, 2), n) if n else (None, 0)

by_code = {}
for o in G['offerings']:
    by_code.setdefault(norm(o['code']), []).append(o)

for c in courses:
    offs = sorted(by_code.get(norm(c['c']), []), key=lambda o: o['semKey'], reverse=True)
    if offs:
        tot = {}
        for o in offs:
            for g, n in o['counts'].items(): tot[g] = tot.get(g, 0) + n
        m, n = mean(tot)
        c['g'] = {'m': m, 'n': n, 'r': len(offs), 'd': [tot.get(g, 0) for g in ORDER], 'last': offs[0]['semester']}
    a = sum(1 for o in offs if o['semester'].startswith('Autumn'))
    s = sum(1 for o in offs if o['semester'].startswith('Spring'))
    c['o'] = {'a': a, 's': s, 'p': 'both' if a and s else 'spring' if s else 'autumn' if a else 'new'}
    e = cat.get(norm(c['c']))
    if e:
        el = {k: e[k] for k in ('restrictions', 'prereg', 'prerequisites', 'equivalents', 'instructorConsent', 'remarks', 'category') if e.get(k)}
        if el: c['e'] = el

offerings = []
for o in G['offerings']:
    m, n = mean(o['counts'])
    offerings.append({'c': o['code'], 'n': o.get('name', ''), 's': o['semester'], 'k': o['semKey'], 'i': o['instructors'], 'x': o['counts'], 'm': m, 't': n})
json.dump(courses, open(out_c, 'w'), ensure_ascii=False, separators=(',', ':'))
json.dump({'semesters': G['meta']['semesters'], 'updated': G['meta']['updated'], 'offerings': offerings}, open(out_g, 'w'), ensure_ascii=False, separators=(',', ':'))
print(sum(1 for c in courses if 'g' in c), 'with grades;', sum(1 for c in courses if 'e' in c), 'with eligibility;', len(offerings), 'offerings')
