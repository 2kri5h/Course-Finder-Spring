import openpyxl, re, json, sys, datetime
src, out = sys.argv[1], sys.argv[2]
wb = openpyxl.load_workbook(src, data_only=True)
rows = list(wb.worksheets[0].iter_rows(values_only=True))[1:]
det = list(wb.worksheets[1].iter_rows(values_only=True))[1:]

import ftfy
def clean(s):
    if s is None: return ''
    s = ftfy.fix_text(str(s))
    s = re.sub(r'[\uf000-\uf0ff]', '•', s)
    s = re.sub(r'ï[,‚]?\s?[·§•\u0080-\u00ff]?', '•', s)
    s = re.sub(r'â—[¦]?|â–[ª]?|â€¢', '•', s).replace('â€“', '–').replace('â€™', "'").replace('â€', '"')
    s = re.sub(r"•'?·", '•', s)
    s = re.sub(r'•\s*•', '•', s)
    s = s.replace('\u200b', '').replace('\u200e', '').replace('◦', '•').replace('▪', '•').replace('●', '•')
    s = s.replace('\ufffd', "'").replace('ï¿½', "'")
    s = re.sub(r'30222[2345]', lambda m: {'302222': "'", '302223': '"', '302224': '"', '302225': '• '}[m.group(0)], s)
    s = s.replace('Bernoulli"s', "Bernoulli's")
    return re.sub(r'\s+', ' ', s).strip()

def num(x):
    try: return float(x) if x not in (None, '') else 0
    except: return 0

D = {}
for r in det:
    url = r[1]
    if not url: continue
    D[url] = dict(cr=num(r[5]), L=num(r[7]), T=num(r[8]), P=num(r[9]), half=(r[11] == 'Y'),
                  refs=clean(r[12]), desc=clean(r[13]),
                  upd=r[14].strftime('%Y-%m-%d') if isinstance(r[14], datetime.datetime) else '')

MT = re.compile(r'(Mon|Tue|Wed|Thu|Fri|Sat)-([0-9A-Za-z]+)-(\d\d:\d\d):\d\d-(\d\d:\d\d):\d\d-(?:Class Room : (.*?)(?=(?:Mon|Tue|Wed|Thu|Fri|Sat)-|$))?')
courses = {}
order = []
for r in rows:
    dept, code, name, typ, ins, venue, slot, div, lim, url = r
    if not code: continue
    code = re.sub(r'\s+', ' ', str(code)).strip()
    s = str(slot or '')
    m0 = re.match(r'^([0-9]{1,2}|L|X|LX)\s?(?=Mon|Tue|Wed|Thu|Fri|Sat)', s)
    meets = []
    for m in MT.finditer(s):
        meets.append([m.group(1), m.group(2), m.group(3), m.group(4), clean(m.group(5))])
    if m0: slotname = m0.group(1)
    elif meets: slotname = 'L' if meets[0][1].startswith('L') else re.match(r'\d+|X|L', meets[0][1]).group(0)
    else: slotname = ''
    v = str(venue or '')
    term = 'F' if 'FirstHalf' in v else ('S' if 'SecondHalf' in v else '')
    room = clean(re.sub(r'Class Room :|FullSemester|FirstHalf|SecondHalf', '', v))
    rooms = sorted({x[4] for x in meets if x[4]}) or ([room] if room else [])
    instr = [clean(x) for x in re.split(r'[A-Z] - ', str(ins or '')) if clean(x)]
    roles = re.findall(r'([A-Z]) - ', str(ins or ''))
    people = []
    for i, n in enumerate(instr):
        people.append(n + (' (TA)' if i < len(roles) and roles[i] == 'A' and False else ''))
    sec = dict(div=div or '', slot=slotname, meets=[x[:4] for x in meets], rooms=rooms, term=term,
               lim=int(num(lim)), ins=[n for i, n in enumerate(instr) if i < len(roles) and roles[i] == 'I'] or instr)
    if code not in courses:
        d = D.get(url, {})
        lvl = re.search(r'(\d)', code.split(' ')[-1] if ' ' in code else code[2:])
        courses[code] = dict(c=code, n=clean(name), d=dept.split(',')[0], dd=dept, t=typ or '',
                             cr=d.get('cr', 0), L=d.get('L', 0), T=d.get('T', 0), P=d.get('P', 0),
                             half=d.get('half', False) or bool(term), desc=d.get('desc', ''), refs=d.get('refs', ''),
                             upd=d.get('upd', ''), url=url or '', lv=int(lvl.group(1)) * 100 if lvl else 0, s=[])
        order.append(code)
    courses[code]['s'].append(sec)

data = [courses[c] for c in order]
for c in data:
    # mark minor-eligible if any section division M
    c['m'] = any(s['div'] == 'M' for s in c['s'])
json.dump(data, open(out, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(data), 'courses', sum(len(c['s']) for c in data), 'sections',
      sum(1 for c in data if c['desc']), 'with desc', sum(1 for c in data if c['m']), 'minor')
