import { BASKETS, BASKET_CR, CONCENTRATIONS, DEPT_CAP, ENV_STUDIES, FIRST_YEAR, RULES, TOTAL, basketOf } from './cme.js'

const SITE = 'https://2kri5h.github.io/Course-Finder-Spring'
const RAW = 'https://raw.githubusercontent.com/2kri5h/Course-Finder-Spring/main/public'
const TTL = 60 * 60 * 1000
export const norm = (c) => String(c || '').replace(/[\s-]+/g, '').toUpperCase()
const mins = (t) => { const [h, m] = t.split(':'); return +h * 60 + +m }
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`

const DEPTS = {
  AE: 'Aerospace', BS: 'Biosciences and Bioengineering (BSBE)', CE: 'Civil', CH: 'Chemistry', CL: 'Chemical', CS: 'Computer Science (CSE)',
  DH: 'Koita Centre for Digital Health', DS: 'Machine Intelligence and Data Science (CMInDS)', EC: 'Economics', EE: 'Electrical', EN: 'Energy',
  ENT: 'Entrepreneurship (DSSE)', ES: 'Environmental', ET: 'Educational Technology', GNR: 'Resources Engineering (CSRE)', GP: 'Earth Sciences (Geophysics)',
  GS: 'Earth Sciences', HS: 'Humanities and Social Sciences (HSS)', ID: 'IDC School of Design', IE: 'Industrial Engineering and OR (IEOR)', MA: 'Mathematics',
  ME: 'Mechanical', MG: 'Management (SOM)', MM: 'Metallurgical and Materials (MEMS)', MMM: 'Materials', MS: 'Makerspace', PH: 'Physics', PS: 'Policy Studies (CPS)',
  SC: 'Systems and Control (SysCon)', TD: 'Rural Technology (CTARA)',
}
const ALIAS = { BB: 'BS', DE: 'ID', IDC: 'ID', SOM: 'MG', HSS: 'HS', CSE: 'CS', BSBE: 'BS', IEOR: 'IE', CTARA: 'TD', CPS: 'PS', MEMS: 'MM', CSRE: 'GNR', DSSE: 'ENT', SYSCON: 'SC', CMINDS: 'DS', CHEM: 'CH', PHYSICS: 'PH', MATHS: 'MA', MATH: 'MA', DESIGN: 'ID', CHEMISTRY: 'CH', CHEMICAL: 'CL', CIVIL: 'CE' }
const deptOf = (q) => {
  const k = norm(q)
  if (DEPTS[k]) return k
  if (ALIAS[k]) return ALIAS[k]
  const hit = Object.entries(DEPTS).find(([, n]) => n.toLowerCase().includes(String(q).toLowerCase().trim()))
  if (!hit) throw new Error(`Unknown department "${q}". Use one of: ${Object.keys(DEPTS).join(', ')}`)
  return hit[0]
}

/* ---------- data ---------- */
let cache = null
let loading = null
async function getJSON(name) {
  let last
  for (const base of [RAW, SITE]) {
    try {
      const r = await fetch(`${base}/${name}`, { signal: AbortSignal.timeout(12000) })
      if (r.ok) return await r.json()
      last = new Error(`${r.status} from ${base}`)
    } catch (e) { last = e }
  }
  throw new Error(`Course data could not be loaded (${last?.message}). Try again in a minute.`)
}
// the source glues names with a role letter: "Puja PadhiI - Radeef Chundakkadan"
const splitProfs = (l) => [...new Set((l || []).flatMap((n) => n.split(/[IAC] - /)).map((n) => n.trim()).filter(Boolean))]
export function build(raw, grades) {
  const list = raw.map((c) => {
    const code = norm(c.c)
    const basket = basketOf(code)
    const sections = c.s.map((s) => ({
      div: s.div || 'Main', minorOnly: /^M($| \+ )/.test(s.div), half: s.term || '', rooms: s.rooms || [], limit: s.lim ?? null, ins: s.ins || [],
      meets: s.meets.map(([d, l, a, b]) => ({ d, l, a: mins(a), b: mins(b) })),
    }))
    return {
      code, title: c.n, dept: c.d, cr: c.cr, type: c.t, level: c.lv, half: !!c.half, minor: !!c.m, desc: c.desc || '', refs: c.refs || '', url: c.url,
      LTP: [c.L || 0, c.T || 0, c.P || 0], sections, g: c.g || null, o: c.o || null, e: c.e || {},
      basket: basket?.id || (ENV_STUDIES.includes(code) ? 'env_studies' : null),
      ins: [...new Set(sections.flatMap((s) => s.ins))],
      _t: c.n.toLowerCase(), _d: (c.desc || '').toLowerCase(),
    }
  })
  const byCode = Object.fromEntries(list.map((c) => [c.code, c]))
  const past = {}
  grades.offerings.forEach((o) => { o.i = splitProfs(o.i); (past[norm(o.c)] ||= []).push(o) })
  Object.values(past).forEach((a) => a.sort((x, y) => (x.k < y.k ? 1 : -1)))
  return { list, byCode, past, offerings: grades.offerings, updated: grades.updated, at: Date.now() }
}
export async function db() {
  if (cache && Date.now() - cache.at < TTL) return cache
  loading ||= Promise.all([getJSON('courses.json'), getJSON('grades.json')])
    .then(([c, g]) => { cache = build(c, g); return cache })
    .finally(() => { loading = null })
  try { return await loading } catch (e) { if (cache) return cache; throw e }
}
export const _setDB = (d) => { cache = d }

/* ---------- timetable ---------- */
const halfOk = (a, b) => !a || !b || a === b
const secClash = (x, y) => halfOk(x.half, y.half) && x.meets.some((p) => y.meets.some((q) => p.d === q.d && p.a < q.b && q.a < p.b))
const whenOf = (s) => (s.meets.length ? s.meets.map((m) => `${m.d} ${hhmm(m.a)}-${hhmm(m.b)} (${m.l})`).join(', ') : 'no fixed slot listed')
const parsePick = (x) => { const [c, d] = String(x).split(/[:/@]/); return { code: norm(c), div: d ? d.trim().toUpperCase() : null } }

function pickSections(D, picks) {
  const unknown = []
  const chosen = []
  const seen = new Set()
  picks.map(parsePick).forEach(({ code, div }) => {
    if (seen.has(code)) return
    seen.add(code)
    const c = D.byCode[code]
    if (!c) { unknown.push(code); return }
    let secs = c.sections
    if (div) {
      secs = secs.filter((s) => s.div.toUpperCase() === div)
      if (!secs.length) throw new Error(`${code} has no division "${div}". Divisions: ${c.sections.map((s) => s.div).join(', ') || 'none'}`)
    } else if (secs.some((s) => !s.minorOnly)) secs = secs.filter((s) => !s.minorOnly)
    chosen.push({ c, secs: secs.length ? secs : [{ div: 'Main', half: '', meets: [], rooms: [], ins: [], limit: null }] })
  })
  // choose the division mix with the fewest clashes (branch and bound)
  const order = [...chosen].sort((a, b) => a.secs.length - b.secs.length)
  let best = null
  let steps = 0
  const go = (i, acc, n) => {
    if ((best && n >= best.n) || steps++ > 200000) return
    if (i === order.length) { best = { n, acc: [...acc] }; return }
    const opts = order[i].secs.map((s) => ({ s, k: acc.filter((x) => secClash(x.s, s)).length })).sort((a, b) => a.k - b.k)
    for (const { s, k } of opts) go(i + 1, [...acc, { c: order[i].c, s }], n + k)
  }
  go(0, [], 0)
  return { picked: best ? best.acc : [], unknown }
}

/* ---------- views ---------- */
const PATTERN = { spring: 'usually spring only', autumn: 'usually autumn', both: 'both semesters', new: 'no past record' }
const brief = (c) => ({
  code: c.code, title: c.title, dept: c.dept, credits: c.cr, type: c.type, ...(c.half && { half_semester: true }),
  avg_grade: c.g ? c.g.m : null, ...(c.g && { graded_students: c.g.n }),
  offered: PATTERN[c.o?.p] || PATTERN.new,
  ...(c.basket && { cme_basket: c.basket }),
  ...(c.e.prerequisites && { prerequisites: c.e.prerequisites }),
  ...(/^required/i.test(c.e.instructorConsent || '') && { instructor_consent: true }),
  divisions: c.sections.map((s) => `${s.div}${s.minorOnly ? ' (minor students)' : ''}${s.half ? ` [${s.half === 'F' ? 'first' : 'second'} half]` : ''}: ${whenOf(s)}${s.ins.length ? ` - ${s.ins.join(', ')}` : ''}`),
  link: `${SITE}/courses/${c.code}`,
})

const matcher = (q) => {
  const toks = String(q || '').toLowerCase().split(/[^a-z0-9&+]+/).filter((t) => t && !['and', 'or', 'of', 'the', 'in', 'for', 'to', 'a', 'course', 'courses'].includes(t))
  const whole = norm(q)
  const has = (s, t) => (t.length < 4 ? new RegExp(`(^|[^a-z0-9])${t.replace(/[+]/g, '\\+')}`).test(s) : s.includes(t))
  return (c) => {
    if (!toks.length) return 1
    if (c.code === whole) return 1000
    if (/\d/.test(whole) && c.code.startsWith(whole)) return 500
    let hit = 0
    let score = 0
    const ins = c.ins.join(' ').toLowerCase()
    toks.forEach((t) => {
      const s = has(c._t, t) ? 20 : has(ins, t) ? 15 : c.code.toLowerCase().startsWith(t) ? 12 : has(c._d, t) ? 4 : 0
      if (s) hit += 1
      score += s
    })
    return hit === toks.length ? score + 100 : hit ? score * (hit / toks.length) : 0
  }
}
const smooth = (c, mean) => (c.g ? (c.g.m * c.g.n + mean * 40) / (c.g.n + 40) : -1)

/* ---------- tools ---------- */
const str = (description, extra) => ({ type: 'string', description, ...extra })
const num = (description, extra) => ({ type: 'number', description, ...extra })
const bool = (description) => ({ type: 'boolean', description })
const arr = (description) => ({ type: 'array', items: { type: 'string' }, description })
const obj = (properties, required = []) => ({ type: 'object', properties, required, additionalProperties: false })

export const TOOLS = [
  {
    name: 'search_courses',
    title: 'Search Spring 2026-27 courses',
    description: 'Search and filter every IIT Bombay course running in Spring 2026-27 by topic, professor, department, credits, past grades, timing, CME basket or concentration. Set fits_with to the courses already picked to get only courses with a division that does not clash with them. Averages are on the 10-point scale; small classes are pulled toward the mean when sorting by grade.',
    inputSchema: obj({
      query: str('Topic, title words, course code or professor name, e.g. "machine learning", "EC2", "Souvik Banerjee"'),
      department: arr('Department codes or names, e.g. ["EC","MG"], ["CSE"], ["IDC"]'),
      basket: str('CME foundation basket ("any" for all six)', { enum: ['any', ...BASKETS.map((b) => b.id), 'env_studies'] }),
      concentration: str('CME concentration: limits to its departments (approximate mapping)', { enum: CONCENTRATIONS.map((c) => c.id) }),
      level: str('ug = below 500, pg = 500 and above', { enum: ['ug', 'pg', '100', '200', '300', '400'] }),
      min_credits: num('Minimum credits'),
      max_credits: num('Maximum credits'),
      min_avg_grade: num('Minimum past average grade, 0-10 (drops courses with no record)'),
      min_students: num('Only courses graded for at least this many students, to avoid tiny-class averages'),
      offered: str('Usual offering pattern. "spring" = will not come again next autumn', { enum: ['spring', 'both', 'autumn', 'new'] }),
      fits_with: arr('Course codes already chosen (optionally CODE:DIV). Only courses that fit alongside them are returned'),
      earliest_start: str('No class before this time, 24h HH:MM'),
      latest_end: str('No class ending after this time, 24h HH:MM'),
      free_days: arr('Days that must stay free, e.g. ["Fri"]'),
      no_prerequisites: bool('Only courses with no listed prerequisites'),
      no_consent: bool('Hide courses that need instructor consent'),
      half_semester: bool('true = only half-semester courses, false = only full-semester'),
      exclude: arr('Course codes to leave out, e.g. ones already done'),
      include_projects: bool('Include seminars, projects and theses (default false unless the query names one)'),
      sort: str('Default is relevance with a query, otherwise grade', { enum: ['relevance', 'grade', 'credits', 'code'] }),
      limit: num('1-50, default 15', { minimum: 1, maximum: 50 }),
      offset: num('Skip this many results, for paging', { minimum: 0 }),
    }),
    run(D, a) {
      const mean = 7.9
      const score = matcher(a.query)
      const depts = a.department?.length ? new Set(a.department.map(deptOf)) : null
      const conc = a.concentration && CONCENTRATIONS.find((c) => c.id === a.concentration)
      const skip = new Set([...(a.exclude || []), ...(a.fits_with || [])].map((x) => parsePick(x).code))
      const base = a.fits_with?.length ? pickSections(D, a.fits_with) : { picked: [], unknown: [] }
      const PROJ = /seminar|project|supervised learning|thesis|dissertation|internship|practical training/i
      const projOk = a.include_projects || PROJ.test(a.query || '')
      const free = new Set((a.free_days || []).map((d) => { const k = DAYS.find((x) => String(d).toLowerCase().startsWith(x.toLowerCase())); if (!k) throw new Error(`Unknown day "${d}"`); return k }))
      const time = (v, f) => { if (v == null) return null; if (!/^\d{1,2}:\d\d$/.test(v)) throw new Error(`${f} must look like 09:30`); return mins(v) }
      const from = time(a.earliest_start, 'earliest_start')
      const to = time(a.latest_end, 'latest_end')
      const timed = free.size || from != null || to != null || base.picked.length
      let hits = D.list.map((c) => ({ c, s: score(c) })).filter(({ c, s }) => {
        if (!s || skip.has(c.code)) return false
        if (depts && !depts.has(c.dept)) return false
        if (conc && !conc.depts.includes(c.dept)) return false
        if (a.basket && (a.basket === 'any' ? !c.basket || c.basket === 'env_studies' : c.basket !== a.basket)) return false
        if (a.level === 'ug' ? c.level >= 500 : a.level === 'pg' ? c.level < 500 : a.level && c.level !== +a.level) return false
        if (a.min_credits != null && !(c.cr >= a.min_credits)) return false
        if (a.max_credits != null && !(c.cr <= a.max_credits)) return false
        if (a.min_avg_grade != null && !(c.g && c.g.m >= a.min_avg_grade)) return false
        if (a.min_students != null && !(c.g && c.g.n >= a.min_students)) return false
        if (a.offered && (c.o?.p || 'new') !== a.offered) return false
        if (a.no_prerequisites && c.e.prerequisites) return false
        if (a.no_consent && /^required/i.test(c.e.instructorConsent || '')) return false
        if (a.half_semester != null && c.half !== a.half_semester) return false
        if (!projOk && PROJ.test(`${c.title} ${c.type}`)) return false
        return true
      })
      let noSlot = 0
      if (timed) {
        hits = hits.map((h) => {
          const ok = h.c.sections.filter((s) => s.meets.length && (!s.minorOnly || h.c.sections.every((x) => x.minorOnly))
            && s.meets.every((m) => !free.has(m.d) && (from == null || m.a >= from) && (to == null || m.b <= to))
            && !base.picked.some((p) => secClash(p.s, s)))
          if (!h.c.sections.some((s) => s.meets.length)) noSlot += 1
          return ok.length ? { ...h, c: { ...h.c, sections: ok } } : null
        }).filter(Boolean)
      }
      // with several words, prefer courses matching all of them
      const full = hits.filter((h) => h.s >= 100)
      const loose = a.query && !full.length && hits.length > 0
      if (a.query && full.length) hits = full
      const sort = a.sort || (a.query ? 'relevance' : 'grade')
      const by = {
        relevance: (x, y) => y.s - x.s || smooth(y.c, mean) - smooth(x.c, mean),
        grade: (x, y) => smooth(y.c, mean) - smooth(x.c, mean),
        credits: (x, y) => y.c.cr - x.c.cr,
        code: (x, y) => x.c.code.localeCompare(y.c.code),
      }[sort]
      hits.sort(by)
      const off = a.offset || 0
      const lim = Math.min(50, Math.max(1, a.limit || 15))
      const notes = []
      if (loose) notes.push('No course matched every word, so these match only some of them.')
      if (base.unknown.length) notes.push(`Not running this Spring, so ignored for clashes: ${base.unknown.join(', ')}`)
      if (noSlot) notes.push(`${noSlot} otherwise matching course(s) have no fixed slot on record and were left out; check ASC.`)
      if (timed) notes.push('Only the divisions that fit are listed.')
      return { total: hits.length, showing: `${hits.length ? off + 1 : 0}-${Math.min(off + lim, hits.length)}`, ...(notes.length && { notes }), courses: hits.slice(off, off + lim).map((h) => brief(h.c)) }
    },
  },
  {
    name: 'get_course',
    title: 'Course details',
    description: 'Full details of one or more courses: description, divisions with timings, rooms and professors, eligibility (prerequisites, restrictions, equivalents, consent) and average grade in each past offering. Also works for courses that ran before but are not running this Spring.',
    inputSchema: obj({ codes: arr('1-6 course codes, e.g. ["EC101","DE250"]') }, ['codes']),
    run(D, a) {
      if (!a.codes?.length) throw new Error('Give at least one course code')
      return a.codes.slice(0, 6).map((x) => {
        const code = norm(x)
        const c = D.byCode[code]
        const past = (D.past[code] || []).slice(0, 8).map((o) => ({ semester: o.s, professors: o.i, avg: o.m, students: o.t }))
        if (!c) {
          return past.length
            ? { code, title: D.past[code][0].n, running_spring_2027: false, past_offerings: past }
            : { code, error: 'Not found: not running this Spring and no grading record. Check the code with search_courses.' }
        }
        const b = brief(c)
        return {
          ...b, running_spring_2027: true, lecture_tutorial_practical: c.LTP.join('-'), description: c.desc.slice(0, 1800) || 'Not available',
          divisions: c.sections.map((s) => ({ division: s.div, ...(s.minorOnly && { for: 'minor students' }), ...(s.half && { half: s.half === 'F' ? 'first half' : 'second half' }), when: whenOf(s), rooms: s.rooms, professors: s.ins, seat_limit: s.limit })),
          eligibility: Object.keys(c.e).length ? c.e : 'Nothing listed',
          past_offerings: past, asc_link: c.url,
        }
      })
    },
  },
  {
    name: 'grade_history',
    title: 'Past grading',
    description: 'Past grade distributions by semester, for a course and/or a professor. Use it to compare how different professors graded the same course, or to see what a professor has taught.',
    inputSchema: obj({ course: str('Course code'), professor: str('Professor name or part of it'), limit: num('Offerings to return, default 15, max 40') }),
    run(D, a) {
      if (!a.course && !a.professor) throw new Error('Give a course code, a professor name, or both')
      let l = a.course ? D.past[norm(a.course)] || [] : D.offerings
      if (a.professor) {
        const t = a.professor.toLowerCase().replace(/\bprof(essor)?\.?\s/g, '').split(/\s+/).filter(Boolean)
        l = l.filter((o) => (o.i || []).some((n) => t.every((w) => n.toLowerCase().includes(w))))
      }
      l = [...l].sort((x, y) => (x.k < y.k ? 1 : x.k > y.k ? -1 : 0))
      let pts = 0
      let n = 0
      l.forEach((o) => { if (o.m != null && o.t) { pts += o.m * o.t; n += o.t } })
      return {
        offerings_found: l.length, overall_avg: n ? +(pts / n).toFixed(2) : null, data_updated: D.updated,
        offerings: l.slice(0, Math.min(40, a.limit || 15)).map((o) => ({ course: norm(o.c), title: o.n, semester: o.s, professors: o.i, avg: o.m, students: o.t, grades: o.x })),
      }
    },
  },
  {
    name: 'check_timetable',
    title: 'Check a timetable for clashes',
    description: 'Give a set of Spring course codes. Picks the division of each course that avoids clashes where possible, then returns any clashes left, total credits and a day-by-day schedule. Pin a division with CODE:DIV, e.g. "EC101:S1".',
    inputSchema: obj({ courses: arr('Course codes, e.g. ["EC101:S1","DE250","CS213"]') }, ['courses']),
    run(D, a) {
      if (!a.courses?.length) throw new Error('Give at least one course code')
      if (a.courses.length > 15) throw new Error('At most 15 courses at a time')
      const { picked, unknown } = pickSections(D, a.courses)
      const clashes = []
      picked.forEach((x, i) => picked.slice(i + 1).forEach((y) => {
        if (!secClash(x.s, y.s)) return
        const at = x.s.meets.flatMap((p) => y.s.meets.filter((q) => p.d === q.d && p.a < q.b && q.a < p.b).map((q) => `${p.d} ${hhmm(Math.max(p.a, q.a))}-${hhmm(Math.min(p.b, q.b))}`))
        clashes.push({ between: [x.c.code, y.c.code], when: [...new Set(at)] })
      }))
      const week = {}
      DAYS.forEach((d) => {
        const e = picked.flatMap((p) => p.s.meets.filter((m) => m.d === d).map((m) => ({ a: m.a, t: `${hhmm(m.a)}-${hhmm(m.b)} ${p.c.code}${p.s.half ? ` (${p.s.half === 'F' ? 'first' : 'second'} half)` : ''} [${m.l}]` })))
        if (e.length) week[d] = e.sort((x, y) => x.a - y.a).map((x) => x.t)
      })
      const noSlot = picked.filter((p) => !p.s.meets.length).map((p) => p.c.code)
      return {
        clash_free: clashes.length === 0, clashes, total_credits: picked.reduce((s, p) => s + (p.c.cr || 0), 0),
        courses: picked.map((p) => ({ code: p.c.code, title: p.c.title, credits: p.c.cr, division: p.s.div, when: whenOf(p.s), professors: p.s.ins, other_divisions: p.c.sections.map((s) => s.div).filter((d) => d !== p.s.div) })),
        week,
        ...(noSlot.length && { no_fixed_slot: noSlot, note: 'Courses with no slot on record cannot be checked for clashes; confirm on ASC.' }),
        ...(unknown.length && { not_running_this_spring: unknown }),
      }
    },
  },
  {
    name: 'cme_rules',
    title: 'CME programme rules',
    description: 'The credit structure and rules of the CME (Centre for Multidisciplinary Education) B.S. at IIT Bombay: semester-wise credits, the six foundation baskets, department cap, minor rules and concentrations.',
    inputSchema: obj({}),
    run: () => RULES,
  },
  {
    name: 'cme_progress',
    title: 'CME degree progress',
    description: 'Checks a CME student\'s completed and planned courses against the programme rules: basket progress, ES250/HS250, credits out of 260, the 30-credit department cap, electives, seminars, projects, concentration lean and minor conflicts. It also lists which courses running this Spring can fill each unfinished basket. The server stores nothing, so pass the full course list each time.',
    inputSchema: obj({
      completed: arr('Courses done from Sem 3 onward. Use CODE, or CODE=credits if the credits are known, e.g. ["EC101","TD602=6"]'),
      planned: arr('Courses planned but not done, same format'),
      first_year_courses: arr('First-year DIC and HS1xx courses, so they are not counted or suggested again'),
      first_year_done: bool('Default true: counts 64 first-year credits'),
      seminars: num('Seminars done or planned (4 credits each)'),
      projects: num('Sem 7-8 projects done or planned (6 credits each)'),
      lab_slp_pt: bool('Using Lab/SLP/PT & work visits (18 credits) in place of three electives'),
      concentration: str('Chosen concentration', { enum: CONCENTRATIONS.map((c) => c.id) }),
      minor_department: str('Department of the minor, if any'),
    }),
    run(D, a) {
      const fy = new Set((a.first_year_courses || []).map(norm))
      const assumed = []
      const ignored = []
      const seen = new Set()
      const read = (list, done) => (list || []).map((x) => {
        const [c, v] = String(x).split('=')
        const code = norm(c)
        if (seen.has(code)) return null
        seen.add(code)
        if (fy.has(code)) { ignored.push(code); return null }
        const known = D.byCode[code]
        const cr = v != null && v !== '' ? Number(v) : known?.cr
        if (v != null && !Number.isFinite(cr)) throw new Error(`Credits in "${x}" are not a number`)
        if (cr == null) assumed.push(code)
        const pre = code.match(/^[A-Z]+/)?.[0] || ''
        return { code, title: known?.title || D.past[code]?.[0]?.n || null, cr: cr ?? 6, dept: known?.dept || ALIAS[pre] || pre, done, found: !!(known || D.past[code]) }
      }).filter(Boolean)
      const all = [...read(a.completed, true), ...read(a.planned, false)]
      const fill = Object.fromEntries(BASKETS.map((b) => [b.id, { done: 0, planned: 0, courses: [] }]))
      const electives = []
      all.forEach((e) => {
        const b = basketOf(e.code)
        if (ENV_STUDIES.includes(e.code)) return
        const f = b && fill[b.id]
        if (f && f.done + f.planned < BASKET_CR) { f[e.done ? 'done' : 'planned'] += e.cr; f.courses.push(e.code + (e.done ? '' : ' (planned)')) } else electives.push(e)
      })
      const baskets = BASKETS.map((b) => {
        const f = fill[b.id]
        const t = f.done + f.planned
        return {
          basket: b.name, credits: `${t}/${BASKET_CR}`, status: f.done >= BASKET_CR ? 'done' : t >= BASKET_CR ? 'planned' : 'short', courses: f.courses,
          ...(t < BASKET_CR && { running_this_spring: D.list.filter((c) => c.basket === b.id && !seen.has(c.code) && !fy.has(c.code)).map((c) => `${c.code} ${c.title} (${c.cr} cr${c.g ? `, avg ${c.g.m}` : ''})`) }),
        }
      })
      const dep = {}
      const lean = {}
      electives.forEach((e) => {
        dep[e.dept] = (dep[e.dept] || 0) + e.cr
        const k = CONCENTRATIONS.find((c) => c.depts.includes(e.dept))?.name || 'Other'
        lean[k] = (lean[k] || 0) + e.cr
      })
      const warnings = []
      baskets.filter((b) => b.status === 'short').forEach((b) => warnings.push(`${b.basket} basket has ${b.credits} credits`))
      const env = ENV_STUDIES.filter((c) => !seen.has(c))
      if (env.length) warnings.push(`${env.join(' and ')} missing (Sem 3 requirement, 3 credits each)`)
      Object.entries(dep).forEach(([d, c]) => c > DEPT_CAP && warnings.push(`${c} elective credits from ${d}: over the ${DEPT_CAP}-credit department cap`))
      if (a.minor_department) {
        const m = deptOf(a.minor_department)
        const cn = CONCENTRATIONS.find((c) => c.id === a.concentration)
        if (cn?.depts.includes(m)) warnings.push(`A minor in ${m} falls inside the ${cn.name} concentration; it must be outside`)
        const dbl = BASKETS.flatMap((b) => fill[b.id].courses.map((x) => x.split(' ')[0])).filter((c) => all.find((e) => e.code === c)?.dept === m)
        if (dbl.length) warnings.push(`${dbl.join(', ')} already count as foundation, so they cannot also count for the ${m} minor`)
      }
      const nf = all.filter((e) => !e.found).map((e) => e.code)
      if (nf.length) warnings.push(`No record found for ${nf.join(', ')}: check the code`)
      const extra = (a.seminars || 0) * 4 + (a.projects || 0) * 6 + (a.lab_slp_pt ? 18 : 0)
      const sum = (d) => all.filter((e) => e.done === d).reduce((s, e) => s + e.cr, 0)
      const first = a.first_year_done === false ? 0 : FIRST_YEAR
      const total = first + sum(true) + sum(false) + extra
      return {
        credits: { first_year: first, completed: sum(true), planned: sum(false), seminars_projects_lab: extra, total, remaining: Math.max(0, TOTAL - total), degree: TOTAL },
        baskets, env_studies: ENV_STUDIES.map((c) => ({ code: c, status: !seen.has(c) ? 'missing' : all.find((e) => e.code === c)?.done ? 'done' : 'planned' })),
        electives: { courses: electives.map((e) => `${e.code}${e.title ? ` ${e.title}` : ''} (${e.cr} cr${e.done ? '' : ', planned'})`), slots_needed: a.lab_slp_pt ? 18 : 21, filled: electives.length },
        seminars: `${a.seminars || 0}/4`, projects: `${a.projects || 0}/2`,
        elective_credits_by_department: dep, concentration_lean: lean, warnings,
        notes: [
          'Courses beyond the first 6 credits in a basket are counted as electives.',
          'Concentration lean is by department and approximate; the IDPC and the faculty advisor decide what counts.',
          ...(assumed.length ? [`Assumed 6 credits for ${assumed.join(', ')} (not running this Spring); pass CODE=credits to correct it.`] : []),
          ...(ignored.length ? [`Left out as first-year courses: ${ignored.join(', ')}`] : []),
        ],
      }
    },
  },
  {
    name: 'past_courses',
    title: 'Courses from past semesters',
    description: 'Search courses offered in earlier semesters, including ones not running this Spring. Useful for planning a coming autumn, based on what ran in past autumns. A past offering does not guarantee it will run again.',
    inputSchema: obj({
      query: str('Title words, course code or professor'),
      department: str('Department code or name'),
      season: str('Which season it ran in', { enum: ['autumn', 'spring'] }),
      not_running_now: bool('Only courses that are not running this Spring'),
      min_avg_grade: num('Minimum average grade, 0-10'),
      limit: num('1-50, default 20'),
    }),
    run(D, a) {
      const d = a.department && deptOf(a.department)
      const score = matcher(a.query)
      const out = []
      Object.entries(D.past).forEach(([code, l]) => {
        const runs = a.season ? l.filter((o) => o.s.toLowerCase().startsWith(a.season)) : l
        if (!runs.length || (a.not_running_now && D.byCode[code])) return
        const pre = code.match(/^[A-Z]+/)?.[0] || ''
        const dept = D.byCode[code]?.dept || ALIAS[pre] || pre
        if (d && dept !== d) return
        const s = score({ code, _t: runs[0].n.toLowerCase(), _d: '', ins: runs.flatMap((o) => o.i || []) })
        if (a.query ? s < 100 : false) return
        let p = 0
        let n = 0
        runs.forEach((o) => { if (o.m != null && o.t) { p += o.m * o.t; n += o.t } })
        const avg = n ? +(p / n).toFixed(2) : null
        if (a.min_avg_grade != null && !(avg >= a.min_avg_grade)) return
        out.push({ s, n, row: { code, title: runs[0].n, dept, avg_grade: avg, graded_students: n, ran_in: [...new Set(runs.map((o) => o.s))].slice(0, 6), last_professors: runs[0].i, running_spring_2027: !!D.byCode[code] } })
      })
      const w = (x) => ((x.row.avg_grade ?? 0) * x.n + 7.9 * 40) / (x.n + 40)
      out.sort((x, y) => (a.query ? y.s - x.s : 0) || w(y) - w(x))
      return { total: out.length, courses: out.slice(0, Math.min(50, Math.max(1, a.limit || 20))).map((x) => x.row) }
    },
  },
].map((t) => ({ ...t, annotations: { title: t.title, readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } }))

/* ---------- JSON-RPC ---------- */
const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05']
const INSTRUCTIONS = `Course data for IIT Bombay, Spring 2026-27 (semester code spring 2027), plus past grading and the CME B.S. rules.
Use these tools rather than general knowledge for anything about courses, slots, professors or grades here.
To plan a semester: for a CME student call cme_progress with their completed courses first; find candidates with search_courses (pass fits_with); then confirm the final set with check_timetable before recommending it.
The server keeps no user data: ask for completed courses if the chat, project or memory does not already have them. Remind users to confirm slots, seats and eligibility on ASC before registering.`

const check = (schema, args) => {
  if (args == null || typeof args !== 'object' || Array.isArray(args)) throw new Error('Arguments must be an object')
  const out = {}
  for (const [k, v0] of Object.entries(args)) {
    const p = schema.properties[k]
    if (!p) throw new Error(`Unknown argument "${k}". Allowed: ${Object.keys(schema.properties).join(', ') || 'none'}`)
    let v = v0
    if (v == null) continue
    if (p.type === 'array' && typeof v === 'string') v = v.split(',').map((s) => s.trim()).filter(Boolean)
    if (p.type === 'number' && typeof v === 'string' && v.trim() !== '') v = Number(v)
    const ok = p.type === 'array' ? Array.isArray(v) && v.every((x) => typeof x === 'string') && v.length <= 80 : p.type === 'number' ? Number.isFinite(v) : typeof v === p.type
    if (!ok) throw new Error(`"${k}" must be ${p.type === 'array' ? 'a list of strings' : `a ${p.type}`}`)
    if (p.type === 'string' && v.length > 300) throw new Error(`"${k}" is too long`)
    if (p.enum && !p.enum.includes(v)) throw new Error(`"${k}" must be one of: ${p.enum.join(', ')}`)
    out[k] = v
  }
  schema.required.forEach((k) => { if (out[k] == null) throw new Error(`"${k}" is required`) })
  return out
}

export async function rpc(msg) {
  const { id, method, params } = msg || {}
  const ok = (result) => ({ jsonrpc: '2.0', id, result })
  const fail = (code, message) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } })
  if (!msg || msg.jsonrpc !== '2.0' || typeof method !== 'string') return fail(-32600, 'Invalid request')
  if (id === undefined) return null // notification
  switch (method) {
    case 'initialize':
      return ok({
        protocolVersion: VERSIONS.includes(params?.protocolVersion) ? params.protocolVersion : VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: 'iitb-course-finder', title: 'IITB Course Finder', version: '1.0.0', websiteUrl: SITE },
        instructions: INSTRUCTIONS,
      })
    case 'ping': return ok({})
    case 'tools/list': return ok({ tools: TOOLS.map(({ run, ...t }) => t) })
    case 'tools/call': {
      const t = TOOLS.find((x) => x.name === params?.name)
      if (!t) return fail(-32602, `Unknown tool: ${params?.name}`)
      try {
        const args = check(t.inputSchema, params.arguments ?? {})
        const res = t.run(await db(), args)
        return ok({ content: [{ type: 'text', text: JSON.stringify(res) }] })
      } catch (e) {
        return ok({ content: [{ type: 'text', text: e.message }], isError: true })
      }
    }
    default: return fail(-32601, `Method not found: ${method}`)
  }
}
