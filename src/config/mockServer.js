// Local "backend": answers ResoBin's API calls in the browser.
// Course data comes from courses.json (built from the ASC spring spreadsheet);
// timetable, favourites and planner events are kept in localStorage.
import { basketOf, ENV_STUDIES } from 'data/cme'
import slotMap from 'data/timetable/timetableSlotData'

const SEASON = 'spring'
const YEAR = 2027
const LS = 'cf-resobin-v1'

const DEPT_NAMES = {
  AE: 'Aerospace Engineering', BS: 'Biosciences and Bioengineering', BB: 'Biosciences and Bioengineering', CE: 'Civil Engineering', CH: 'Chemistry',
  CL: 'Chemical Engineering', CS: 'Computer Science and Engineering', DH: 'Koita Centre for Digital Health',
  DS: 'Centre for Machine Intelligence and Data Science', EC: 'Economics', EE: 'Electrical Engineering',
  EN: 'Energy Science and Engineering', ENT: 'Desai Sethi School of Entrepreneurship',
  ES: 'Environmental Science and Engineering', ET: 'Educational Technology', GNR: 'Centre of Studies in Resources Engineering',
  GP: 'Earth Sciences', GS: 'Earth Sciences', HS: 'Humanities and Social Sciences', ID: 'IDC School of Design',
  IE: 'Industrial Engineering and Operations Research', MA: 'Mathematics', ME: 'Mechanical Engineering',
  MG: 'Shailesh J. Mehta School of Management', MM: 'Metallurgical Engineering and Materials Science',
  MMM: 'Metallurgical Engineering and Materials Science', MS: 'Makerspace',
  PH: 'Physics', PS: 'Policy Studies', SC: 'Systems and Control Engineering', TD: 'Centre for Technology Alternatives for Rural Areas',
}
const DOMAINS = [
  ['AI & Machine Learning', ['machine learning', 'deep learning', 'artificial intelligence', 'neural network', 'reinforcement learning', 'natural language', 'computer vision', 'data mining', 'generative', 'large language'], []],
  ['Data Science & Statistics', ['statistic', 'data analytics', 'data science', 'probability', 'regression', 'stochastic', 'bayesian', 'econometric', 'big data'], []],
  ['Programming & Software', ['programming', 'software', 'algorithm', 'data structure', 'compiler', 'operating system', 'database', 'computer network', 'distributed system', 'cryptograph', 'computing'], ['CS']],
  ['Electronics & Hardware', ['circuit', 'vlsi', 'electronic', 'microprocessor', 'embedded', 'semiconductor', 'device', 'power system', 'electric machine', 'analog', 'digital system'], []],
  ['Signals & Communication', ['signal processing', 'communication', 'wireless', 'image processing', 'information theory', 'antenna', 'radar', 'speech'], []],
  ['Control & Robotics', ['control', 'robot', 'autonomous', 'mechatronic', 'dynamical system', 'drone', 'navigation'], ['SC']],
  ['Finance & Economics', ['finance', 'financial', 'economic', 'market', 'accounting', 'investment', 'pricing', 'banking', 'trading', 'portfolio'], ['EC']],
  ['Management & Entrepreneurship', ['management', 'entrepreneur', 'marketing', 'strategy', 'organisation', 'organization', 'business', 'startup', 'innovation', 'venture', 'leadership', 'intellectual property'], ['MG', 'ENT']],
  ['Optimization & Operations', ['optimization', 'optimisation', 'operations research', 'linear programming', 'scheduling', 'supply chain', 'queue', 'decision', 'game theory', 'logistics'], ['IE']],
  ['Mathematics', ['calculus', 'linear algebra', 'differential equation', 'real analysis', 'topology', 'number theory', 'combinatori', 'graph theory', 'numerical method', 'abstract algebra'], ['MA']],
  ['Physics', ['quantum', 'electromagnet', 'relativity', 'optics', 'photonic', 'particle', 'condensed matter', 'statistical mechanics'], ['PH']],
  ['Chemistry & Materials', ['chemistry', 'chemical reaction', 'polymer', 'material', 'metallurg', 'corrosion', 'catalys', 'spectroscop', 'nano', 'crystal'], ['CH', 'MM', 'MMM']],
  ['Energy & Environment', ['energy', 'solar', 'renewable', 'climate', 'environment', 'pollution', 'sustainab', 'water', 'battery', 'carbon', 'hydrogen', 'waste'], ['EN', 'ES']],
  ['Biology & Health', ['biolog', 'cell', 'molecular', 'protein', 'genetic', 'health', 'medical', 'biomedical', 'neuro', 'drug', 'genom', 'immun'], ['BS', 'DH']],
  ['Design & Product', ['design thinking', 'product design', 'user experience', 'interaction design', 'visual', 'typography', 'animation', 'photography', 'film', 'game design', 'ux'], ['ID']],
  ['Mechanics & Manufacturing', ['fluid', 'solid mechanics', 'heat transfer', 'manufacturing', 'machine design', 'thermal', 'aerodynamic', 'combustion', 'propulsion', 'vibration', 'turbulen', 'additive'], ['ME', 'AE', 'MS']],
  ['Civil & Infrastructure', ['structural', 'transportation', 'geotechn', 'construction', 'hydraul', 'surveying', 'urban', 'concrete', 'infrastructure'], ['CE']],
  ['Humanities & Social Sciences', ['philosophy', 'psychology', 'sociology', 'literature', 'history', 'linguistic', 'anthropolog', 'culture', 'ethics', 'language'], ['HS']],
  ['Policy & Development', ['policy', 'development', 'rural', 'governance', 'public', 'social impact'], ['PS', 'TD']],
  ['Earth & Space', ['geolog', 'earth', 'remote sensing', 'atmospher', 'planet', 'space', 'satellite', 'astro', 'ocean', 'seismic', 'mineral'], ['GS', 'GP', 'GNR']],
]
const domainsOf = (title, desc, dept) => {
  const t = title.toLowerCase()
  const d = desc.toLowerCase()
  const out = []
  DOMAINS.forEach(([name, kws, depts]) => {
    const inTitle = kws.some((k) => t.includes(k))
    const inDesc = kws.filter((k) => d.includes(k)).length
    if (inTitle || inDesc >= 2 || depts.includes(dept)) out.push(name)
  })
  return out
}
const TYPE_GROUP = (t) => (/project/i.test(t) ? 'Project' : t === 'Non-credit' ? 'Non-credit' : t || 'Theory')

const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

let db = null
let loading = null

const store = {
  get() {
    try {
      return { timetable: [], favorites: [], exams: [], personals: [], reminders: [], backups: {}, ...JSON.parse(localStorage.getItem(LS) || '{}') }
    } catch (e) {
      return { timetable: [], favorites: [], exams: [], personals: [], reminders: [], backups: {} }
    }
  },
  set(v) {
    try { localStorage.setItem(LS, JSON.stringify(v)) } catch (e) { /* ignore */ }
  },
}

const toMin = (t) => { const [h, m] = t.split(':'); return +h * 60 + +m }
const DAY = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }

// slot -> {col,start,end} in 30-min rows from ResoBin's own slot map
const slotSpan = (s) => { const g = slotMap[s]; return g ? { col: g.col, a: g.row.start, b: g.row.end } : null }
const overlaps = (x, y) => x && y && x.col === y.col && x.a < y.b && y.a < x.b

async function loadDB() {
  if (db) return db
  if (!loading) {
    loading = fetch(`${process.env.PUBLIC_URL}/courses.json`).then((r) => r.json()).then((raw) => {
      let tid = 1
      const alias = {}
      const courses = raw.map((c) => {
        const code = c.c.replace(/\s+/g, '')
        const dcode = c.d
        const deptName = DEPT_NAMES[dcode] || dcode
        const timetable = c.s.map((s) => {
          const labels = [...new Set(s.meets.map((m) => m[1]))]
          const lec = s.tt ? labels.filter((l) => !s.tt.includes(l)) : labels.filter((l) => !/^X[1-3]$/.test(l) || labels.every((x) => /^X/.test(x)))
          const id = s.i ?? tid
          tid += 1
          ;(s.o || []).forEach((x) => { alias[x] = id })
          const tut = labels.filter((l) => !lec.includes(l))
          // custom: L-slot courses whose meets don't match a named lab slot fall back to raw labels
          return {
            id,
            course: code,
            division: s.div ? (/^M($| \+ )/.test(s.div) ? s.div.replace(/^M/, 'M (Minor)') : s.div) : 'Main',
            lectureSlots: lec,
            tutorialSlots: tut,
            lectureVenue: (s.rooms || []).join(', '),
            tutorialVenue: '',
            professor: (s.ins || []).join(', '),
            regLimit: s.lim,
            half: s.term || '',
            meets: s.meets,
          }
        })
        const meetsAll = c.s.map((s) => s.meets.map(([d, l, a, b]) => ({ d, l, a: toMin(a), b: toMin(b) })))
        const tags = []
        if (c.m) tags.push('Minor')
        if (c.half) tags.push('Half Sem')
        if (c.t && c.t !== 'Theory') tags.push(c.t)
        return {
          id: code,
          code,
          spacedCode: c.c,
          title: c.n,
          department: { name: deptName, slug: slugify(deptName), code: dcode },
          credits: c.cr,
          description: c.desc || '',
          textReference: c.refs || '',
          tags,
          isHalfSemester: !!c.half,
          isMinor: !!c.m,
          type: c.t,
          level: c.lv,
          category: c.e?.category ? String(c.e.category).replace(/\.$/, '') : null,
          ascUrl: c.url,
          workload: { lecture: c.L || 0, tutorial: c.T || 0, selfstudy: 0, practical: c.P || 0 },
          workloadIgnore: false,
          semester: [{ season: SEASON, year: YEAR, timetable }],
          favoritedByCount: 0,
          reviewsCountIgnore: 0,
          resourcesCountIgnore: 0,
          reviewRequestersCount: 0,
          resourceRequestersCount: 0,
          reviews: [],
          resources: [],
          domains: domainsOf(c.n, c.desc || '', dcode),
          cmeBasket: basketOf(code)?.name || (ENV_STUDIES.includes(code) ? 'Env. studies (Sem 3)' : null),
          _cme: basketOf(code)?.id || (ENV_STUDIES.includes(code) ? 'env_studies' : null),
          typeGroup: TYPE_GROUP(c.t),
          instructors: [...new Set(c.s.flatMap((s) => s.ins))],
          slotGroups: [...new Set(c.s.flatMap((s) => s.meets.map((m) => (/^\d/.test(m[1]) ? m[1].replace(/[A-Z]$/, '') : m[1]))))],
          schedule: c.s.map((s, i) => ({ id: timetable[i].id, division: timetable[i].division, meets: s.meets.map(([d, l, a, b]) => ({ day: d, slot: l, start: a, end: b })), rooms: s.rooms, instructors: s.ins, limit: s.lim, half: s.term || '' })),
          regLimit: Math.max(0, ...c.s.map((s) => s.lim || 0)),
          grade: c.g ? { mean: c.g.m, students: c.g.n, runs: c.g.r, dist: c.g.d, last: c.g.last } : null,
          eligibility: c.e || null,
          offered: c.o ? { autumn: c.o.a, spring: c.o.s, pattern: c.o.p } : { autumn: 0, spring: 0, pattern: 'new' },
          needsConsent: !!(c.e && /^required/i.test(String(c.e.instructorConsent || ''))),
          _meets: meetsAll,
          _hay: `${c.c} ${code} ${c.n}`.toLowerCase(),
          _ins: (c.s.flatMap((s) => s.ins) || []).join(' ').toLowerCase(),
          _desc: (c.desc || '').toLowerCase(),
        }
      })
      const byCode = {}
      const ttById = {}
      courses.forEach((c) => {
        byCode[c.code] = c
        byCode[c.spacedCode.replace(/\s+/g, '').toUpperCase()] = c
        c.semester[0].timetable.forEach((t) => { ttById[t.id] = t })
      })
      // lecture and tutorial rows are now joined: point saved ids at the joined division
      const st = store.get()
      const fix = (l) => [...new Set(l.map((x) => alias[x] ?? x))]
      if ([...st.timetable, ...Object.values(st.backups).flat()].some((x) => alias[x])) store.set({ ...st, timetable: fix(st.timetable), backups: Object.fromEntries(Object.entries(st.backups).map(([k, l]) => [k, fix(l)])) })
      const depts = {}
      courses.forEach((c) => { depts[c.department.slug] = c.department })
      db = { courses, byCode, ttById, departments: Object.values(depts).sort((a, b) => a.name.localeCompare(b.name)) }
      return db
    })
  }
  return loading
}

let gradesDB = null
let gradesLoading = null
const normCode = (s) => String(s || '').replace(/\s+/g, '').toUpperCase()
async function loadGrades() {
  if (gradesDB) return gradesDB
  if (!gradesLoading) {
    gradesLoading = fetch(`${process.env.PUBLIC_URL}/grades.json`).then((r) => r.json()).then((g) => {
      const byCode = {}
      const byProf = {}
      // the source glues names with a role letter: "Puja PadhiI - Radeef Chundakkadan"
      const split = (l) => [...new Set((l || []).flatMap((n) => n.split(/[IAC] - /)).map((n) => n.trim()).filter(Boolean))]
      g.offerings.forEach((o) => {
        o.i = split(o.i)
        const off = { code: normCode(o.c), spacedCode: o.c, title: o.n, semester: o.s, semKey: o.k, instructors: o.i, counts: o.x, mean: o.m, students: o.t }
        ;(byCode[off.code] ??= []).push(off)
        o.i.forEach((p) => (byProf[p] ??= []).push(off))
      })
      Object.values(byCode).forEach((l) => l.sort((a, b) => b.semKey.localeCompare(a.semKey)))
      Object.values(byProf).forEach((l) => l.sort((a, b) => b.semKey.localeCompare(a.semKey) || a.code.localeCompare(b.code)))
      gradesDB = { ...g, byCode, byProf }
      return gradesDB
    })
  }
  return gradesLoading
}

const pub = (c, fields) => {
  const fav = store.get().favorites.includes(c.code)
  const o = { ...c, favoritedByCount: fav ? 1 : 0 }
  delete o._hay; delete o._ins; delete o._desc; delete o._meets; delete o._cme
  if (fields) { const f = fields.split(','); return Object.fromEntries(f.map((k) => [k, o[k]])) }
  return o
}

// real meeting times of every section in the user's timetable
function myMeets(excludeCode) {
  const s = store.get()
  const out = []
  s.timetable.forEach((id) => {
    const t = db.ttById[id]
    if (!t || t.course === excludeCode) return
    const c = db.byCode[t.course]
    const idx = c.semester[0].timetable.findIndex((x) => x.id === id)
    ;(c._meets[idx] || []).forEach((m) => out.push({ ...m, half: t.half, code: c.code }))
  })
  return out
}
const halfOk = (a, b) => !a || !b || a === b
// meets of one timetable entry (by id)
const meetsOf = (id) => {
  const t = db.ttById[id]
  if (!t) return []
  const c = db.byCode[t.course]
  const idx = c.semester[0].timetable.findIndex((x) => x.id === id)
  return c._meets[idx] || []
}

// backups: { primaryCourseCode: [ttId, ...] }
function backupView() {
  const s = store.get()
  const out = []
  Object.entries(s.backups || {}).forEach(([code, ids]) => {
    if (!s.timetable.some((id) => db.ttById[id]?.course === code)) return
    const mine = myMeets(code)
    out.push({ primary: code, backups: ids.map((id) => db.ttById[id]).filter(Boolean).map((t) => {
      const c = db.byCode[t.course]
      const cl = clashes(meetsOf(t.id), t.half, mine)
      return { id: t.id, course: t.course, title: c.title, credits: c.credits, division: t.division, slots: [...t.lectureSlots, ...t.tutorialSlots], clashesWith: cl }
    }) })
  })
  return out
}
const clashes = (meets, half, mine) =>
  [...new Set(mine.filter((y) => halfOk(half, y.half) && meets.some((x) => x.d === y.d && x.a < y.b && y.a < x.b)).map((y) => y.code))]

const toHM = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`
// every overlapping stretch between two sections
const overlapsOf = (ms, half, other) =>
  other.filter((y) => halfOk(half, y.half)).flatMap((y) => ms.filter((x) => x.d === y.d && x.a < y.b && y.a < x.b).map((x) => ({ code: y.code, day: y.d, start: toHM(Math.max(x.a, y.a)), end: toHM(Math.min(x.b, y.b)) })))
// class time per week in minutes, counting overlapping meetings once
const weekMins = (ms) => {
  const last = {}
  return [...ms].sort((x, y) => x.a - y.a).reduce((n, m) => {
    const from = Math.max(m.a, last[m.d] || 0)
    last[m.d] = Math.max(m.b, last[m.d] || 0)
    return n + Math.max(0, m.b - from)
  }, 0)
}
const minWeek = (c) => { const l = c._meets.filter((m) => m.length).map(weekMins); return l.length ? Math.min(...l) : null }
const meetsWithCode = (ids) => ids.flatMap((id) => { const t = db.ttById[id]; return t ? meetsOf(id).map((m) => ({ ...m, half: t.half, code: t.course })) : [] })

/* ---- "For you" ranking ---- */
const wordRe = (w) => new RegExp(`(^|[^a-z0-9])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`)
const topicScorer = (interest) => {
  const dom = DOMAINS.find(([n]) => n.toLowerCase() === String(interest).toLowerCase().trim())
  if (dom) {
    const res = dom[1].map(wordRe)
    return (c) => {
      const t = c.title.toLowerCase()
      const inT = res.filter((r) => r.test(t)).length
      const inD = res.filter((r) => r.test(c._desc)).length
      const home = dom[2].includes(c.department.code)
      if (!inT && inD < 2 && !home) return 0
      return Math.min(1, (inT ? 0.62 : 0) + Math.min(inT - 1, 1) * (inT ? 0.13 : 0) + Math.min(inD, 4) * 0.07 + (home ? 0.22 : 0))
    }
  }
  const stop = ['and', 'of', 'the', 'in', 'for', 'to', 'a', 'course', 'courses']
  const toks = String(interest).toLowerCase().split(/[^a-z0-9+]+/).filter((t) => t && !stop.includes(t))
  const res = toks.map(wordRe)
  return (c) => {
    if (!res.length) return 0
    const t = c.title.toLowerCase()
    const inT = res.filter((r) => r.test(t)).length
    const all = res.every((r) => r.test(t) || r.test(c._desc) || r.test(c._ins))
    return all ? 0.4 + 0.6 * (inT / res.length) : 0
  }
}
const NOT_CLASS = /seminar|project|supervised learning|thesis|dissertation|internship|practical training/i

function recommend(b = {}) {
  const saved = store.get().timetable
  const draft = (b.draft || []).map(Number)
  const busy = meetsWithCode([...saved, ...draft])
  const savedCodes = new Set(saved.map((id) => db.ttById[id]?.course))
  const draftCodes = new Set(draft.map((id) => db.ttById[id]?.course))
  const skip = new Set((b.exclude || []).map(normCode))
  const baskets = b.baskets || []
  const conc = b.conc || []
  const pool = db.courses.filter((c) => {
    if (savedCodes.has(c.code) || skip.has(c.code)) return false
    if (!c._meets.some((m) => m.length)) return false
    if (NOT_CLASS.test(`${c.title} ${c.type}`)) return false
    if (b.level !== 'all' && c.level >= 500) return false
    if (b.max && c.credits > +b.max) return false
    if (b.half && !c.isHalfSemester) return false
    if (b.slot && !c.slotGroups.includes(b.slot)) return false
    return true
  })
  const card = (c, topic) => {
    // best division: fewest clashes, then least time in class
    const tt = c.semester[0].timetable
    const main = tt.some((t) => !t.division.startsWith('M (') && t.meets.length)
    const others = busy.filter((m) => m.code !== c.code)
    const opts = tt.map((t, i) => ({ t, ms: c._meets[i] })).filter(({ t, ms }) => ms.length && (!main || !t.division.startsWith('M (')))
      .map((o) => ({ ...o, cl: overlapsOf(o.ms, o.t.half, others), mins: weekMins(o.ms) }))
      .sort((x, y) => new Set(x.cl.map((z) => z.code)).size - new Set(y.cl.map((z) => z.code)).size || x.mins - y.mins)
    const o = opts[0]
    const g = c.grade?.mean != null ? Math.max(0, Math.min(1, (smoothed(c, 7) - 5.5) / 3.5)) : 0.45
    const basket = baskets.includes(c._cme)
    const inConc = conc.includes(c.department.code)
    const seen = {}
    o.ms.forEach((m) => { const k = `${toHM(m.a)}–${toHM(m.b)}`; (seen[k] ??= []).push(m.d) })
    const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
    return {
      code: c.code, title: c.title, dept: c.department.name, credits: c.credits, grade: c.grade ? { mean: c.grade.mean, students: c.grade.students } : null,
      instructors: o.t.professor, id: o.t.id, division: o.t.division, divisions: tt.length, minutes: o.mins,
      when: Object.entries(seen).map(([k, d]) => `${d.sort((x, y) => DAYS.indexOf(x) - DAYS.indexOf(y)).join(', ')} ${k}`).join(' · '),
      slots: [...new Set(o.ms.map((m) => (/^\d/.test(m.l) ? m.l.replace(/[A-Z]$/, '') : m.l)))].map((x) => (/^\d+$/.test(x) ? `Slot ${x}` : x)).join(' / '),
      clashes: o.cl, basket: basket ? c.cmeBasket : null, conc: inConc, half: c.isHalfSemester, minor: !main,
      spring: c.offered.pattern === 'spring' && c.offered.spring > 1, consent: c.needsConsent, prereq: c.eligibility?.prerequisites || null,
      drafted: draftCodes.has(c.code),
      score: 0.5 * topic + 0.32 * g + (basket ? 0.14 : inConc ? 0.08 : 0) + (c.offered.pattern === 'spring' ? 0.04 : 0),
    }
  }
  const sorters = {
    best: (x, y) => y.score - x.score,
    grade: (x, y) => smoothed(db.byCode[y.code], -1) - smoothed(db.byCode[x.code], -1),
    time: (x, y) => x.minutes - y.minutes || y.score - x.score,
  }
  const finish = (l) => {
    const fit = b.fits === false ? l : l.filter((x) => x.drafted || !x.clashes.length)
    return { total: fit.length, hidden: l.length - fit.length, courses: fit.sort(sorters[b.sort] || sorters.best).slice(0, 30) }
  }
  const groups = []
  if (baskets.length) groups.push({ key: 'baskets', ...finish(pool.filter((c) => baskets.includes(c._cme)).map((c) => card(c, 1))) })
  if (b.dept) groups.push({ key: `dept:${b.dept}`, ...finish(pool.filter((c) => c.department.slug === b.dept).map((c) => card(c, 0.6))) })
  ;(b.interests || []).forEach((i) => {
    const f = topicScorer(i)
    groups.push({ key: `int:${i}`, ...finish(pool.map((c) => ({ c, s: f(c) })).filter((x) => x.s > 0).map((x) => card(x.c, x.s))) })
  })
  return groups
}

function weekPlan(draft = []) {
  const saved = store.get().timetable.filter((id) => db.ttById[id])
  const savedCodes = new Set(saved.map((id) => db.ttById[id].course))
  const mine = [...saved.map((id) => ({ id, draft: false })), ...draft.map(Number).filter((id) => db.ttById[id] && !savedCodes.has(db.ttById[id].course)).map((id) => ({ id, draft: true }))]
  const all = mine.map((x) => ({ ...x, code: db.ttById[x.id].course }))
  const entries = all.map((x) => {
    const c = db.byCode[x.code]
    const t = db.ttById[x.id]
    const others = meetsWithCode(all.filter((y) => y.code !== x.code).map((y) => y.id))
    return {
      id: x.id, draft: x.draft, code: x.code, title: c.title, credits: c.credits || 0, division: t.division, professor: t.professor, room: t.lectureVenue, half: t.half,
      meets: meetsOf(x.id).map((m) => ({ day: m.d, slot: m.l, a: m.a, b: m.b })),
      clashes: overlapsOf(meetsOf(x.id), t.half, others),
      options: c.semester[0].timetable.map((o, i) => ({ id: o.id, division: o.division, clashes: clashes(c._meets[i], o.half, others) })),
    }
  })
  const seen = new Set()
  const pairs = entries.flatMap((e) => e.clashes.map((k) => ({ codes: [e.code, k.code].sort(), day: k.day, start: k.start, end: k.end })))
    .filter((p) => { const k = `${p.codes.join()}${p.day}${p.start}`; if (seen.has(k)) return false; seen.add(k); return true })
  return { entries, clashes: pairs }
}

// rank by grade with a pull toward the overall mean for small classes (a 2-student 10.0 shouldn't top the list)
let GLOBAL_MEAN = null
const smoothed = (c, missing) => {
  if (!c.grade || c.grade.mean == null) return missing
  if (GLOBAL_MEAN == null) {
    let s = 0
    let n = 0
    db.courses.forEach((x) => { if (x.grade?.mean != null) { s += x.grade.mean * x.grade.students; n += x.grade.students } })
    GLOBAL_MEAN = n ? s / n : 7.5
  }
  const k = 40
  return (c.grade.mean * c.grade.students + GLOBAL_MEAN * k) / (c.grade.students + k)
}

const csv = (v) => (v === undefined || v === null || v === '' ? [] : String(v).split(',').filter(Boolean))

function listCourses(params = {}) {
  let list = db.courses
  const q = String(params.q || '').trim().toLowerCase()
  let scored = null
  if (q) {
    const qc = q.replace(/\s+/g, '')
    const toks = q.split(/\s+/)
    scored = new Map()
    list = list.filter((c) => {
      let sc = 0
      if (c.code.toLowerCase().startsWith(qc)) sc += 100
      for (const t of toks) {
        // short tokens (e.g. "ml") must start a word, so they don't match inside names
        const re = t.length < 4 ? new RegExp(`(^|[^a-z0-9])${t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`) : null
        const has = (s) => (re ? re.test(s) : s.includes(t))
        if (has(c._hay) || c.code.toLowerCase().startsWith(t)) sc += 20
        else if (has(c._ins)) sc += 10
        else if (params.search_fields !== 'code' && has(c._desc)) sc += 3
        else return false
      }
      scored.set(c.code, sc)
      return true
    })
  }
  const deps = csv(params.department)
  if (deps.length) list = list.filter((c) => deps.includes(c.department.slug))
  const sems = csv(params.semester)
  if (sems.length && !sems.includes(SEASON)) list = []
  if (params.halfsem === 'true') list = list.filter((c) => c.isHalfSemester)
  if (params.minor === 'true') list = list.filter((c) => c.isMinor)
  if (params.credits_min) list = list.filter((c) => c.credits >= +params.credits_min)
  if (params.credits_max && +params.credits_max < 9) list = list.filter((c) => c.credits <= +params.credits_max)
  const tags = csv(params.tags)
  if (tags.length) list = list.filter((c) => tags.every((x) => c.tags.map(slugify).includes(x)))
  const doms = csv(params.domain)
  if (doms.length) list = list.filter((c) => c.domains.some((d) => doms.includes(slugify(d))))
  const profs = csv(params.prof).map((x) => x.toLowerCase())
  if (profs.length) list = list.filter((c) => c.instructors.some((i) => profs.includes(i.toLowerCase())))
  const levels = csv(params.level).map(Number)
  if (levels.length) list = list.filter((c) => levels.includes(c.level))
  const types = csv(params.type)
  if (types.length) list = list.filter((c) => types.includes(slugify(c.typeGroup)))
  const slots = csv(params.slots)
  if (slots.length) {
    const g = slots.map((w) => (/^\d/.test(w) ? w.replace(/[A-Z]$/, '') : w))
    list = list.filter((c) => c.slotGroups.some((x) => g.includes(x) || (x.startsWith('L') && g.includes('L')) || (x.startsWith('X') && g.includes('X'))))
  }
  if (params.timed === 'true') list = list.filter((c) => c._meets.some((m) => m.length))
  if (params.graded === 'true') list = list.filter((c) => c.grade && c.grade.mean != null)
  if (params.min_grade) list = list.filter((c) => c.grade && c.grade.mean != null && c.grade.mean >= +params.min_grade)
  const offered = csv(params.offered)
  if (offered.length) list = list.filter((c) => offered.includes(c.offered.pattern))
  if (params.no_consent === 'true') list = list.filter((c) => !c.needsConsent)
  if (params.no_prereq === 'true') list = list.filter((c) => !c.eligibility?.prerequisites)
  const cme = csv(params.cme)
  if (cme.length) list = list.filter((c) => c._cme && (cme.includes('any') || cme.includes(c._cme)))

  // section-level constraints: a course stays if at least one division satisfies all of them
  const free = csv(params.free_days)
  const no8 = params.no_8am === 'true'
  const noLate = params.no_late === 'true'
  const backupFor = params.backup_for ? String(params.backup_for) : ''
  const avoid = params.avoid_slot_clash === 'true' || !!params.avoid_slots || params.sort === 'fits' || !!backupFor
  if (free.length || no8 || noLate || avoid) {
    const mine = avoid ? myMeets(backupFor || undefined) : []
    const mineCodes = new Set(mine.map((m) => m.code))
    list = list.filter((c) => {
      if (avoid && (mineCodes.has(c.code) || store.get().timetable.some((id) => db.ttById[id]?.course === c.code))) return false
      return c._meets.some((ms, i) => {
        if (free.length && ms.some((m) => free.includes(m.d))) return false
        if (no8 && ms.some((m) => m.a < 9 * 60)) return false
        if (noLate && ms.some((m) => m.b > 17 * 60 + 30)) return false
        if (avoid && clashes(ms, c.semester[0].timetable[i].half, mine).length) return false
        return true
      })
    })
  }
  if (params.at) { // "col-row" : courses meeting in that 30-min cell (slot picker)
    const [col, row] = String(params.at).split('-').map(Number)
    const day = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][col - 1]
    const tmin = 8 * 60 + row * 30
    list = list.filter((c) => c._meets.some((ms) => ms.some((m) => m.d === day && m.a < tmin + 30 && tmin < m.b)))
  }

  const sort = (params.sort !== 'fits' && params.sort) || (scored ? 'relevance' : 'code')
  const byCode = (a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })
  const sorters = {
    relevance: (a, b) => (scored ? scored.get(b.code) - scored.get(a.code) : 0) || byCode(a, b),
    code: byCode,
    title: (a, b) => a.title.localeCompare(b.title),
    credits_desc: (a, b) => b.credits - a.credits || byCode(a, b),
    credits_asc: (a, b) => a.credits - b.credits || byCode(a, b),
    seats: (a, b) => b.regLimit - a.regLimit || byCode(a, b),
    level: (a, b) => a.level - b.level || byCode(a, b),
    time_asc: (a, b) => (minWeek(a) ?? 1e9) - (minWeek(b) ?? 1e9) || byCode(a, b),
    grade_desc: (a, b) => smoothed(b, -1) - smoothed(a, -1) || byCode(a, b),
    grade_asc: (a, b) => smoothed(a, 99) - smoothed(b, 99) || byCode(a, b),
  }
  return [...list].sort(sorters[sort] || byCode)
}

function filterMeta() {
  const count = (fn) => { const m = {}; db.courses.forEach((c) => [].concat(fn(c)).forEach((v) => { if (v !== '' && v != null) m[v] = (m[v] || 0) + 1 })); return m }
  const dep = count((c) => c.department.slug)
  const ins = count((c) => c.instructors)
  const dom = count((c) => c.domains)
  const lv = count((c) => c.level)
  const ty = count((c) => c.typeGroup)
  const sl = count((c) => c.slotGroups)
  const slotRank = (s) => (/^\d+$/.test(s) ? +s : s[0] === 'L' ? 100 + (s === 'LX' ? 9 : +s.slice(1) || 0) : 200 + s.charCodeAt(1))
  return {
    departments: db.departments.map((d) => ({ ...d, count: dep[d.slug] || 0 })),
    instructors: Object.entries(ins).sort((a, b) => a[0].localeCompare(b[0])).map(([name, n]) => ({ name, count: n })),
    domains: DOMAINS.map(([name]) => ({ name, slug: slugify(name), count: dom[name] || 0 })).filter((d) => d.count),
    levels: Object.entries(lv).filter(([l]) => +l).map(([l, n]) => ({ level: +l, count: n })).sort((a, b) => a.level - b.level),
    types: Object.entries(ty).map(([name, n]) => ({ name, slug: slugify(name), count: n })).sort((a, b) => b.count - a.count),
    slots: Object.entries(sl).map(([s, n]) => ({ slot: s, count: n })).sort((a, b) => slotRank(a.slot) - slotRank(b.slot)),
    offered: count((c) => c.offered.pattern),
    cme: count((c) => c._cme),
    total: db.courses.length,
  }
}

function paginate(list, params) {
  const size = params.page_size !== undefined ? +params.page_size : 10
  const conv = params.raw ? (x) => x : (c) => pub(c, params.fields)
  if (!size) return list.map(conv)
  const p = Math.max(1, +params.p || +params.page || 1)
  const res = list.slice((p - 1) * size, p * size).map(conv)
  return { count: list.length, next: p * size < list.length ? p + 1 : null, previous: p > 1 ? p - 1 : null, results: res }
}

// generic CRUD for eplanner collections
function crud(kind, method, id, body) {
  const s = store.get()
  const arr = s[kind]
  if (method === 'get') return arr
  if (method === 'post') { const item = { ...body, id: Date.now() + Math.floor(Math.random() * 1000) }; arr.push(item); store.set(s); return item }
  if (method === 'put' || method === 'patch') { const i = arr.findIndex((x) => String(x.id) === String(id)); if (i >= 0) arr[i] = { ...arr[i], ...body, id: arr[i].id }; store.set(s); return arr[i] || {} }
  if (method === 'delete') { s[kind] = id === 'all' ? [] : arr.filter((x) => String(x.id) !== String(id)); store.set(s); return {} }
  return {}
}

async function route(method, url, params, body) {
  await loadDB()
  const path = url.replace(/^https?:\/\/[^/]+/, '').split('?')[0].replace(/\/+$/, '') || '/'
  let m

  if (path.startsWith('/accounts/login') || path.startsWith('/accounts/authenticate') || path.startsWith('/accounts/csrftoken')) return { status: 'ok' }
  if (path.startsWith('/accounts/logout')) return {}
  if (path === '/accounts/profile' && method === 'get') {
    const s = store.get()
    return {
      id: 1, name: 'Student', email: '', ldapId: 'student', profilePicture: null, department: '',
      favoriteCourses: s.favorites, reviewsWritten: [], reviewsRequested: [], reviewsVoted: [],
      resourcesPosted: [], resourcesRequested: [], timetable: s.timetable, user: { id: 1 },
    }
  }
  if (path === '/accounts/profile') return {}
  if (path === '/accounts/profile/favorites') {
    const favs = store.get().favorites.map((c) => db.byCode[c]).filter(Boolean)
    return paginate(favs, { ...params, page_size: params?.page_size ?? 10 })
  }
  if ((m = path.match(/^\/accounts\/profile\/semester\/([a-z]+)-(\d+)\/timetable$/))) {
    if (m[1] !== SEASON) return []
    return store.get().timetable.map((id) => db.ttById[id]).filter(Boolean).map(({ meets, ...t }) => t)
  }
  if ((m = path.match(/^\/accounts\/profile\/timetable\/shared\/(.+)$/))) {
    const s = store.get(); m[1].split(',').map(Number).forEach((id) => { if (db.ttById[id] && !s.timetable.includes(id)) s.timetable.push(id) }); store.set(s); return {}
  }
  if ((m = path.match(/^\/accounts\/profile\/timetable\/(\d+)$/))) {
    const id = +m[1]; const s = store.get()
    let clash = []
    let detail = []
    if (method === 'put') {
      const t = db.ttById[id]
      const c = t && db.byCode[t.course]
      if (c) {
        const idx = c.semester[0].timetable.findIndex((x) => x.id === id)
        s.timetable = s.timetable.filter((x) => db.ttById[x]?.course !== c.code)
        store.set(s)
        clash = clashes(c._meets[idx] || [], t.half, myMeets())
        detail = overlapsOf(c._meets[idx] || [], t.half, myMeets())
      }
      const s2 = store.get(); if (!s2.timetable.includes(id)) s2.timetable.push(id); store.set(s2)
      return { clashes: clash, detail }
    }
    const gone = db.ttById[id]?.course
    s.timetable = s.timetable.filter((x) => x !== id)
    if (gone && !s.timetable.some((x) => db.ttById[x]?.course === gone) && s.backups) delete s.backups[gone]
    store.set(s); return {}
  }
  if ((m = path.match(/^\/accounts\/profile\/courses\/([^/]+)\/favorite$/))) {
    const code = decodeURIComponent(m[1]); const s = store.get()
    s.favorites = s.favorites.filter((x) => x !== code); if (method === 'put') s.favorites.push(code)
    store.set(s); return {}
  }
  if (path === '/past') {
    const g = await loadGrades()
    const sem = params?.sem || g.semesters[0]
    const q = String(params?.q || '').trim().toLowerCase()
    const qc = q.replace(/\s+/g, '')
    const depts = csv(params?.dept)
    let list = g.offerings.length ? Object.values(g.byCode).map((runs) => runs.find((o) => o.semester === sem)).filter(Boolean) : []
    list = list.map((o) => {
      const prefix = (o.code.match(/^[A-Z]+/) || [''])[0]
      const now = db.byCode[o.code]
      return { ...o, prefix, dept: now?.department.name || DEPT_NAMES[prefix] || prefix, running: !!now, runs: g.byCode[o.code].length }
    })
    const deptOpts = {}
    list.forEach((o) => { deptOpts[o.prefix] = deptOpts[o.prefix] || { prefix: o.prefix, name: o.dept, count: 0 }; deptOpts[o.prefix].count += 1 })
    if (depts.length) list = list.filter((o) => depts.includes(o.prefix))
    if (q) list = list.filter((o) => o.code.toLowerCase().startsWith(qc) || `${o.spacedCode} ${o.title} ${o.instructors.join(' ')}`.toLowerCase().includes(q))
    if (params?.min_grade) list = list.filter((o) => o.mean != null && o.mean >= +params.min_grade)
    if (params?.not_running === 'true') list = list.filter((o) => !o.running)
    const byCode = (a, b) => a.code.localeCompare(b.code, undefined, { numeric: true })
    const sorters = {
      code: byCode,
      grade_desc: (a, b) => (b.mean ?? -1) * Math.min(1, b.students / 20) - (a.mean ?? -1) * Math.min(1, a.students / 20) || byCode(a, b),
      students: (a, b) => b.students - a.students || byCode(a, b),
    }
    list.sort(sorters[params?.sort] || byCode)
    const size = +(params?.page_size || 25)
    const p = Math.max(1, +params?.p || 1)
    return {
      semesters: g.semesters,
      semester: sem,
      depts: Object.values(deptOpts).sort((a, b) => a.name.localeCompare(b.name)),
      count: list.length,
      results: list.slice((p - 1) * size, p * size),
    }
  }
  if (path === '/accounts/profile/backups') {
    const s = store.get()
    s.backups = s.backups || {}
    if (method === 'get') return backupView()
    const { primary, id, action } = body || {}
    const list = (s.backups[primary] || []).filter((x) => x !== +id)
    if (action === 'add') {
      if (db.ttById[+id] && db.ttById[+id].course !== primary) s.backups[primary] = [...list, +id]
    } else if (action === 'remove') {
      s.backups[primary] = list
    } else if (action === 'swap') {
      const pIdx = s.timetable.findIndex((x) => db.ttById[x]?.course === primary)
      const t = db.ttById[+id]
      if (pIdx >= 0 && t) {
        const oldId = s.timetable[pIdx]
        // drop any other division of the incoming course already in the timetable
        s.timetable = s.timetable.filter((x, i) => i === pIdx || db.ttById[x]?.course !== t.course)
        const at = s.timetable.findIndex((x) => x === oldId)
        s.timetable[at] = t.id
        const rest = (s.backups[primary] || []).filter((x) => x !== t.id)
        delete s.backups[primary]
        s.backups[t.course] = [oldId, ...rest, ...((s.backups[t.course] || []).filter((x) => x !== oldId))]
      }
    }
    store.set(s)
    return backupView()
  }
  if (path === '/recommend') return recommend(body || {})
  if (path === '/plan') return weekPlan(body?.draft || [])
  if (path === '/fits') {
    const codes = csv(params?.codes).map(normCode)
    const s = store.get()
    return codes.map((code) => {
      const c = db.byCode[code]
      if (!c) return { code, missing: true }
      const inTimetable = s.timetable.some((id) => db.ttById[id]?.course === c.code)
      const mine = myMeets(c.code)
      let best = null
      c._meets.forEach((ms, i) => {
        const cl = clashes(ms, c.semester[0].timetable[i].half, mine)
        if (!best || cl.length < best.length) best = cl
      })
      return { code: c.code, inTimetable, clashesWith: best || [] }
    })
  }
  if (path === '/free-slots') {
    const mine = myMeets()
    const groups = {}
    db.courses.forEach((c) => c._meets.forEach((ms) => ms.forEach((m) => {
      const g = /^\d/.test(m.l) ? m.l.replace(/[A-Z]$/, '') : m.l
      if (!/^\d+$/.test(g) && !/^L\d$/.test(g)) return
      const key = `${m.l}|${m.d}|${m.a}|${m.b}`
      const slot = ((groups[g] ??= {})[key] ??= { d: m.d, a: m.a, b: m.b, l: m.l, n: 0 })
      slot.n += 1
    })))
    const fmtT = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`
    return Object.entries(groups).map(([g, obj]) => {
      // canonical meetings per label = most common; keep unique day/label combos
      const byLabel = {}
      Object.values(obj).forEach((m) => { (byLabel[m.l] ??= []).push(m) })
      const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
      const meets = Object.values(byLabel).map((arr) => arr.sort((x, y) => y.n - x.n)[0]).sort((x, y) => DAYS.indexOf(x.d) - DAYS.indexOf(y.d))
      const busy = meets.filter((m) => mine.some((y) => y.d === m.d && m.a < y.b && y.a < m.b))
      const fitting = listCourses({ slots: g, avoid_slot_clash: 'true' }).length
      return { slot: g, times: meets.map((m) => `${m.d} ${fmtT(m.a)}`).join(', '), free: busy.length === 0, partly: busy.length > 0 && busy.length < meets.length, fitting }
    }).sort((a, b) => (/^\d/.test(a.slot) ? +a.slot : 100 + +a.slot.slice(1)) - (/^\d/.test(b.slot) ? +b.slot : 100 + +b.slot.slice(1)))
  }
  if (path === '/accounts/profile/timetable-order') {
    const s = store.get()
    const ids = (body?.ids || []).map(Number).filter((id) => s.timetable.includes(id))
    s.timetable = [...ids, ...s.timetable.filter((id) => !ids.includes(id))]
    store.set(s); return {}
  }
  if (path.startsWith('/accounts/profile/')) return []
  if (path.startsWith('/accounts/')) return []

  if (path === '/courses') {
    const list = listCourses(params || {})
    return paginate(list, params || {})
  }
  if ((m = path.match(/^\/courses\/([^/]+)$/))) {
    const c = db.byCode[decodeURIComponent(m[1]).replace(/\s+/g, '').toUpperCase()]
    if (!c) throw Object.assign(new Error('Course not found'), { status: 404 })
    return pub(c)
  }
  if ((m = path.match(/^\/courses\/([^/]+)\/(resources|reviews)$/))) return []
  if ((m = path.match(/^\/courses\/([^/]+)\/(cutoffs|grading-stats-nested)$/))) return []
  if ((m = path.match(/^\/similar\/([^/]+)$/))) {
    const c = db.byCode[decodeURIComponent(m[1]).toUpperCase()]
    if (!c) return []
    return db.courses.filter((x) => x !== c && x.department.slug === c.department.slug && Math.abs(x.level - c.level) <= 100).slice(0, 6).map((x) => pub(x))
  }
  if (path === '/meta/filters') return filterMeta()
  if ((m = path.match(/^\/grades\/([^/]+)$/))) {
    const g = await loadGrades()
    return { semesters: g.semesters, offerings: g.byCode[normCode(decodeURIComponent(m[1]))] || [] }
  }
  if (path === '/professors') {
    const g = await loadGrades()
    const now = {}
    db.courses.forEach((c) => c.instructors.forEach((p) => (now[p] ??= []).push(c.code)))
    const names = new Set([...Object.keys(now), ...Object.keys(g.byProf)])
    const q = String(params?.q || '').trim().toLowerCase()
    let list = [...names].filter((n) => n && /[a-z]{2}/i.test(n) && !/^(tba|tbd|na|n\/a)$/i.test(n.trim())).map((name) => {
      const offs = g.byProf[name] || []
      const tot = {}
      offs.forEach((o) => Object.entries(o.counts).forEach(([k, v]) => { tot[k] = (tot[k] || 0) + v }))
      const depts = [...new Set([...(now[name] || []), ...offs.map((o) => o.code)].map((code) => db.byCode[code]?.department.name || code.match(/^[A-Z]+/)?.[0]))].filter(Boolean)
      return { name, teachingNow: now[name] || [], pastRuns: offs.length, pastCourses: new Set(offs.map((o) => o.code)).size, counts: tot, depts }
    })
    if (q) list = list.filter((p) => p.name.toLowerCase().includes(q) || p.depts.some((d) => d.toLowerCase().includes(q)) || p.teachingNow.some((c) => c.toLowerCase().includes(q.replace(/\s+/g, ''))))
    if (params?.now === 'true') list = list.filter((p) => p.teachingNow.length)
    list.sort((a, b) => b.teachingNow.length - a.teachingNow.length || b.pastRuns - a.pastRuns || a.name.localeCompare(b.name))
    return paginate(list, { ...params, page_size: params?.page_size ?? 30, raw: true })
  }
  if ((m = path.match(/^\/professors\/(.+)$/))) {
    const g = await loadGrades()
    const name = decodeURIComponent(m[1])
    const teaching = db.courses.filter((c) => c.instructors.includes(name)).map((c) => pub(c))
    return { name, teaching, offerings: g.byProf[name] || [] }
  }
  if (path === '/departments') return db.departments
  if (path === '/semesters') return [{ season: SEASON, year: YEAR }, { season: 'autumn', year: YEAR - 1 }]
  if (path === '/timetable') {
    const code = params?.course || params?.code
    return db.courses.filter((c) => !code || c.code === code).flatMap((c) => c.semester[0].timetable).slice(0, 2000).map(({ meets, ...t }) => t)
  }
  if ((m = path.match(/^\/timetable\/(\d+)$/))) { const t = db.ttById[+m[1]]; if (!t) return {}; const { meets, ...r } = t; return r }
  if (path === '/stats') return { courses: db.courses.length, reviews: 0, resources: 0, users: 0 }

  if ((m = path.match(/^\/eplanner\/(exams|personals|reminders)(?:\/([^/]+))?$/))) return crud(m[1], method, m[2], body)
  if (path.startsWith('/get-schedule-batch')) return []

  // minors, honors, programs, professors, reviews, resources, feedback...
  if (method === 'get') return []
  return {}
}

// axios adapter
export default async function mockAdapter(config) {
  let body = config.data
  try { if (typeof body === 'string') body = JSON.parse(body) } catch (e) { /* keep */ }
  const method = (config.method || 'get').toLowerCase()
  const url = (config.baseURL && !/^https?:/.test(config.url) ? '' : '') + config.url
  try {
    const data = await route(method, url, config.params, body)
    return { data, status: 200, statusText: 'OK', headers: { 'content-type': 'application/json' }, config, request: {} }
  } catch (e) {
    const err = new Error(e.message || 'Request failed')
    err.config = config
    err.response = { status: e.status || 500, data: {}, headers: {}, config }
    throw err
  }
}

export { loadDB }
