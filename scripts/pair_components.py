"""Join lecture rows with their tutorial/lab rows.

ASC lists some courses as separate rows for the lecture and each tutorial or lab
batch. A student needs one of each, so every valid pair becomes one division.
Each section gets a fixed id ("i"), so saved timetables survive data changes;
"o" lists older ids that now point to this section, "tt" the tutorial/lab labels.
Run once after merge_extra.py. Usage: python pair_components.py courses.json
"""
import json, re, sys

path = sys.argv[1]
data = json.load(open(path))
if any('i' in s for c in data for s in c['s']):
    sys.exit('already paired')
f = lambda t: int(t[:2]) * 60 + int(t[3:])
mins = lambda s: sum(f(b) - f(a) for _, _, a, b in s['meets'])
overlap = lambda x, y: any(p[0] == q[0] and f(p[2]) < f(q[3]) and f(q[2]) < f(p[3]) for p in x['meets'] for q in y['meets'])
uniq = lambda l: list(dict.fromkeys(l))

n, new_id, report = 0, 100001, []
for c in data:
    for s in c['s']:
        n += 1
        s['i'] = n
        s['ins'] = [x for x in uniq(re.sub(r'^\s*-\s*', '', x).strip() for x in s['ins']) if x]
    timed = [s for s in c['s'] if s['meets']]
    if len(timed) < 2 or max(map(mins, timed)) <= 1.4 * min(map(mins, timed)):
        continue
    out, ok = [s for s in c['s'] if not s['meets']], True
    minor = [s for s in timed if s['div'] == 'M']
    main_pool = [s for s in timed if s['div'] != 'M']
    for pool in (main_pool, minor):
        if not pool:
            continue
        top = max(map(mins, pool))
        lec = [s for s in pool if mins(s) >= 0.9 * top]
        ext = [s for s in pool if mins(s) < 0.9 * top]
        if not ext:
            out += lec
            continue
        divs = {s['div'] for s in pool}
        by_div = all(any(s['div'] == d for s in lec) and any(s['div'] == d for s in ext) for d in divs)
        used = set()
        for l in lec:
            mates = [e for e in ext if (not by_div or e['div'] == l['div']) and e['term'] == l['term'] and not overlap(l, e)]
            if not mates:
                ok = False
            # batches that meet at the same time are one choice for planning
            slots = {}
            for e in mates:
                slots.setdefault(json.dumps(sorted(e['meets'])), []).append(e)
            for k, group in enumerate(slots.values()):
                name = l['div']
                if len(slots) > 1:
                    tags = uniq(e['div'] for e in group if e['div'] and e['div'] != l['div'])
                    tag = '/'.join(tags) if tags else f"T{k + 1}"
                    name = f"{name} + {tag}" if name else tag
                r = dict(l, div=name, meets=l['meets'] + group[0]['meets'], rooms=uniq(l['rooms'] + [x for e in group for x in e['rooms']]), ins=uniq(l['ins'] + [x for e in group for x in e['ins']]), tt=uniq(m[1] for m in group[0]['meets']))
                if k:
                    r['i'], new_id = new_id, new_id + 1
                old = [e['i'] for e in group if e['i'] not in used]
                used.update(old)
                if old:
                    r['o'] = old
                out.append(r)
    if not ok or len(out) > 60:
        report.append((c['c'], 'left as is', len(timed), len(out)))
        continue
    # identical rows (same lecture, same times) collapse too
    seen = {}
    for s in out:
        key = json.dumps([s['div'].split(' + ')[0], sorted(s['meets']), s['term']])
        if s['meets'] and key in seen:
            first = seen[key]
            first['o'] = uniq(first.get('o', []) + [s['i']] + s.get('o', []))
            first['rooms'], first['ins'] = uniq(first['rooms'] + s['rooms']), uniq(first['ins'] + s['ins'])
        else:
            seen[key] = s
    out = [s for s in out if not s['meets']] + list(seen.values())
    report.append((c['c'], len(timed), '->', len(out), 'weekly', sorted({mins(s) for s in out if s['meets']}), 'LTP', c['L'], c['T'], c['P']))
    c['s'] = out
json.dump(data, open(path, 'w'), ensure_ascii=False, separators=(',', ':'))
print(*report, sep='\n')
