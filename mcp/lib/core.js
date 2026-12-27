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

/* ---------- prerequisites & equivalents ---------- */
const codesIn = (t) => [...String(t || '').matchAll(/\b([A-Z]{2,4})\s?-?(\d{3,4}[A-Z]?)\b/g)].map((m) => m[1] + m[2])
// a course counts as done if it, or a listed equivalent, is done
function doneSet(D, codes) {
  const out = new Set(codes)
  codes.forEach((c) => codesIn(D.byCode[c]?.e.equivalents).forEach((x) => out.add(x)))
  D.list.forEach((c) => { if (codesIn(c.e.equivalents).some((x) => codes.includes(x))) out.add(c.code) })
  return out
}
// 'met', 'missing: ...' or 'check: ...' when the ASC text is not a plain AND/OR of codes
function prereqStatus(text, done) {
  if (!text) return null
  const toks = String(text).toUpperCase().match(/[A-Z]{2,4}\s?-?\d{3,4}[A-Z]?|\bAND\b|\bOR\b|[()]|[^\s()]+/g) || []
  let i = 0
  let odd = false
  const atom = () => {
    const t = toks[i++]
    if (t === '(') { const v = or(); if (toks[i] === ')') i++; else odd = true; return v }
    if (t && /^[A-Z]{2,4}\s?-?\d{3,4}[A-Z]?$/.test(t)) return done.has(norm(t))
    odd = true
    return false
  }
  const and = () => { let v = atom(); while (toks[i] === 'AND') { i++; const r = atom(); v = v && r } return v }
  function or() { let v = and(); while (toks[i] === 'OR') { i++; const r = and(); v = v || r } return v }
  const v = or()
  if (odd || i < toks.length) return `check: ${text}`
  return v ? 'met' : `missing: ${text}`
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

const c_pre = (c, done) => (c.e.prerequisites ? { prerequisite_status: prereqStatus(c.e.prerequisites, done) } : {})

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

/* ---------- CME progress ---------- */
function progress(D, a) {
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
}

/* ---------- transcript ---------- */
const POINTS = { AP: 10, AA: 10, AB: 9, BB: 8, BC: 7, CC: 6, CD: 5, DD: 4, FF: 0, FR: 0 }
const gradeKind = (g) => {
  if (!g || /^(-+|NA|IP|II|I|TBA)$/.test(g)) return 'pending'
  if (/^(FF|FR|NP|DX|XX|W|F|DR)$/.test(g)) return 'failed'
  if (/^AU/.test(g)) return 'audit'
  if (g in POINTS || /^(PP|P)$/.test(g)) return 'passed'
  return 'unknown'
}
const words = (t) => new Set(String(t || '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3))
const near = (a, b) => { // one character changed, added or dropped: a typical misread
  if (Math.abs(a.length - b.length) > 1 || a === b) return false
  let i = 0
  while (i < a.length && a[i] === b[i]) i++
  return a.slice(i + 1) === b.slice(i + 1) || a.slice(i) === b.slice(i + 1) || a.slice(i + 1) === b.slice(i)
}
function transcript(D, a) {
  if (!Array.isArray(a.semesters) || !a.semesters.length) throw new Error('Give at least one semester')
  const r_first = (n) => (n <= 2 ? '. Fine if it is an older first-year course' : '. Check the code')
  const known = (c) => D.byCode[c]?.title || D.past[c]?.[0]?.n || null
  const check = []
  // letters read in place of digits, as in EC1O1 or CS10I
  const fixCode = (c) => {
    if (known(c)) return c
    const m = c.match(/^([A-Z]{2,3})([0-9OQILSB]{3,4})$/)
    const f = m && m[1] + m[2].replace(/[OQ]/g, '0').replace(/[IL]/g, '1').replace(/S/g, '5').replace(/B/g, '8')
    return f && known(f) ? f : c
  }
  const rows = a.semesters.flatMap((s) => {
    if (!s || !Number.isInteger(s.semester) || s.semester < 1 || s.semester > 10) throw new Error('Each semester needs a "semester" number: 1 for the first semester of first year, 3 for the first one in CME')
    if (!Array.isArray(s.courses) || s.courses.length > 25) throw new Error(`Semester ${s.semester} needs a "courses" list`)
    return s.courses.map((c) => {
      const code = fixCode(norm(c?.code))
      if (!code) throw new Error(`A course in semester ${s.semester} has no code`)
      const grade = String(c.grade || '').toUpperCase().trim()
      const cr = c.credits == null || c.credits === '' ? null : Number(c.credits)
      if (cr != null && !(cr >= 0 && cr <= 60)) throw new Error(`Credits of ${code} do not look right: ${c.credits}`)
      const t = known(code)
      if (!t) {
        const w = words(c.title)
        const guess = [...new Set([...Object.keys(D.byCode), ...Object.keys(D.past)])].filter((k) => near(code, k)).map((k) => ({ k, t: known(k), n: w.size ? [...words(known(k))].filter((x) => w.has(x)).length / Math.max(w.size, words(known(k)).size || 1) : 0 })).sort((x, y) => y.n - x.n).filter((x) => x.n >= 0.5).slice(0, 2)
        check.push(`${code}${c.title ? ` (${c.title})` : ''}: not in the records since 2022${guess.length ? `. Could it be ${guess.map((g) => `${g.k} ${g.t}`).join(' or ')}?` : r_first(s.semester)}`)
      } else if (c.title && words(c.title).size && words(t).size && ![...words(c.title)].some((x) => words(t).has(x))) check.push(`${code}: the transcript says "${c.title}" but the records say "${t}"`)
      const kind = gradeKind(grade)
      if (kind === 'unknown') check.push(`${code}: grade "${grade}" not recognised, so it is not counted`)
      return { sem: s.semester, code, title: c.title || t, cr: cr ?? D.byCode[code]?.cr ?? null, assumed: cr == null, grade, kind, tag: String(c.tag || '') }
    })
  }).sort((x, y) => x.sem - y.sem)

  // a course passed at any point is done; later attempts replace failed ones
  const passed = {}
  rows.filter((r) => r.kind === 'passed').forEach((r) => { passed[r.code] = r })
  const failed = [...new Set(rows.filter((r) => r.kind === 'failed' && !passed[r.code]).map((r) => r.code))]
  const pending = rows.filter((r) => r.kind === 'pending' && !passed[r.code])
  const done = Object.values(passed)
  const extra = (r) => /minor|hono|additional|\balc\b/i.test(r.tag)
  const isSem = (r) => /seminar/i.test(r.title || '')
  const isProj = (r) => r.sem >= 7 && /project/i.test(r.title || '')
  const first = done.filter((r) => r.sem <= 2)
  const main = [...done, ...pending].filter((r) => r.sem > 2 && !extra(r))
  const fmt = (r) => (r.cr == null ? r.code : `${r.code}=${r.cr}`)
  const plain = main.filter((r) => !isSem(r) && !isProj(r))

  const spi = (list) => {
    const l = list.filter((r) => r.grade in POINTS && r.cr)
    const n = l.reduce((x, r) => x + r.cr, 0)
    return n ? +(l.reduce((x, r) => x + r.cr * POINTS[r.grade], 0) / n).toFixed(2) : null
  }
  // how the student did against the class that semester, by department
  const by = {}
  done.filter((r) => r.grade in POINTS).forEach((r) => {
    const l = D.past[r.code] || []
    const o = l.find((x) => a.batch && x.s === (r.sem % 2 ? `Autumn ${a.batch + (r.sem - 1) / 2}` : `Spring ${a.batch + r.sem / 2}`))
    const avg = o?.m ?? D.byCode[r.code]?.g?.m
    const d = D.byCode[r.code]?.dept || ALIAS[r.code.match(/^[A-Z]+/)?.[0]] || r.code.match(/^[A-Z]+/)?.[0]
    ;(by[d] ||= []).push({ code: r.code, grade: r.grade, class_avg: avg ?? null, diff: avg == null ? null : POINTS[r.grade] - avg })
  })
  const strengths = Object.entries(by).map(([department, l]) => {
    const x = l.filter((r) => r.diff != null)
    return { department, courses: l.map((r) => `${r.code} ${r.grade}${r.class_avg == null ? '' : ` (class avg ${r.class_avg})`}`), above_class_avg_by: x.length ? +(x.reduce((n, r) => n + r.diff, 0) / x.length).toFixed(2) : null }
  }).sort((x, y) => (y.above_class_avg_by ?? -99) - (x.above_class_avg_by ?? -99))

  const doneCodes = done.map((r) => r.code)
  const semList = [...new Set(rows.map((r) => r.sem))]
  const hasFirst = semList.includes(1) || semList.includes(2)
  return {
    completed_for_search: doneCodes,
    how_to_use: 'Pass completed_for_search as "completed" to search_courses. It leaves out these courses and their equivalents and checks prerequisites.',
    ...(check.length && { please_confirm_with_student: [...new Map(check.map((x) => [x.split(/[ :]/)[0], x])).values()] }),
    semesters: semList.map((n) => {
      const l = rows.filter((r) => r.sem === n)
      return { semester: n, credits_passed: l.filter((r) => r.kind === 'passed').reduce((x, r) => x + (r.cr || 0), 0), spi_estimate: spi(l), courses: l.map((r) => `${r.code} ${r.title || ''} (${r.cr ?? '?'} cr, ${r.grade || 'no grade yet'})`.replace('  ', ' ')) }
    }),
    cpi_estimate: spi([...done, ...rows.filter((r) => failed.includes(r.code))]),
    ...(failed.length && { not_cleared: failed }),
    ...(pending.length && { in_progress: pending.map((r) => r.code) }),
    ...(rows.some((r) => r.kind === 'audit') && { audited_not_counted: rows.filter((r) => r.kind === 'audit').map((r) => r.code) }),
    ...(done.some((r) => r.sem > 2 && extra(r)) && { minor_or_additional: done.filter((r) => r.sem > 2 && extra(r)).map((r) => `${r.code} (${r.tag})`) }),
    strengths,
    ...(a.programme !== 'other' && {
      cme_progress: progress(D, {
        completed: plain.filter((r) => r.kind === 'passed').map(fmt), planned: [...plain.filter((r) => r.kind === 'pending').map(fmt), ...(a.planned || [])],
        first_year_courses: first.map((r) => r.code), first_year_done: hasFirst ? semList.includes(2) : true,
        seminars: main.filter(isSem).length, projects: main.filter(isProj).length, lab_slp_pt: a.lab_slp_pt, concentration: a.concentration, minor_department: a.minor_department,
      }),
    }),
    notes: [
      'SPI and CPI are estimates from the grades given; the official figures are on the transcript.',
      'First year counts as 64 credits in the CME structure, whatever the listed first-year courses add up to.',
      ...(rows.some((r) => r.assumed) ? [`Credits were not given for ${rows.filter((r) => r.assumed).map((r) => r.code).join(', ')}, so the catalogue value or 6 was used.`] : []),
      ...(hasFirst ? [] : ['No first-year semesters were given: ask which DIC and HS1xx courses were done in first year, since those cannot be repeated for a basket.']),
    ],
  }
}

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
      completed: arr('Every course the student has passed. These and their equivalents are left out, and each result says whether its prerequisites are met'),
      only_eligible: bool('With completed: hide courses whose prerequisites are not met'),
      exclude: arr('Other course codes to leave out'),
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
      const done = a.completed?.length ? doneSet(D, a.completed.map((x) => norm(String(x).split('=')[0]))) : null
      const base = a.fits_with?.length ? pickSections(D, a.fits_with) : { picked: [], unknown: [] }
      const PROJ = /seminar|project|supervised learning|thesis|dissertation|internship|practical training/i
      const projOk = a.include_projects || PROJ.test(a.query || '')
      const free = new Set((a.free_days || []).map((d) => { const k = DAYS.find((x) => String(d).toLowerCase().startsWith(x.toLowerCase())); if (!k) throw new Error(`Unknown day "${d}"`); return k }))
      const time = (v, f) => { if (v == null) return null; if (!/^\d{1,2}:\d\d$/.test(v)) throw new Error(`${f} must look like 09:30`); return mins(v) }
      const from = time(a.earliest_start, 'earliest_start')
      const to = time(a.latest_end, 'latest_end')
      const timed = free.size || from != null || to != null || base.picked.length
      let hits = D.list.map((c) => ({ c, s: score(c) })).filter(({ c, s }) => {
        if (!s || skip.has(c.code) || done?.has(c.code)) return false
        if (a.only_eligible && done && /^missing/.test(prereqStatus(c.e.prerequisites, done) || '')) return false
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
      return { total: hits.length, showing: `${hits.length ? off + 1 : 0}-${Math.min(off + lim, hits.length)}`, ...(notes.length && { notes }), courses: hits.slice(off, off + lim).map((h) => ({ ...brief(h.c), ...(done && c_pre(h.c, done)) })) }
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
    name: 'analyse_transcript',
    title: 'Analyse a transcript',
    description: 'Use this first whenever the student shares a transcript, grade sheet or semester-wise course list (often as an image). Read every row yourself and pass it here. Returns what is completed, failed, audited or in progress, SPI/CPI estimates, departments where the student beats the class average, possible misread course codes, and full CME degree progress with the courses that can fill unfinished baskets. Send only course rows: never the name, roll number, photo or other personal details. Nothing is stored.',
    inputSchema: obj({
      semesters: {
        type: 'array',
        description: 'One entry per semester. Number them 1 to 8 from the first semester at IITB, so CME starts at 3. Put summer courses with the semester before them.',
        items: {
          type: 'object',
          properties: {
            semester: { type: 'integer', description: '1 to 8' },
            courses: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  code: str('Course code exactly as printed'), title: str('Course name as printed; used to catch misread codes'), credits: num('Credits as printed'),
                  grade: str('Letter grade as printed (AP, AA, AB ... DD, FR, FF, PP, NP, AU, II, W). Leave out if not graded yet'), tag: str('Course type if printed, e.g. Core, Elective, Minor, Honours, Additional Learning'),
                },
                required: ['code'],
              },
            },
          },
          required: ['semester', 'courses'],
        },
      },
      batch: { type: 'integer', description: 'Year the student joined IITB, e.g. 2025. Used to compare with the right class average' },
      programme: str('Default cme. Use other for students of any other branch, to skip the CME rules', { enum: ['cme', 'other'] }),
      planned: arr('Courses planned for coming semesters'),
      concentration: str('Chosen CME concentration', { enum: CONCENTRATIONS.map((c) => c.id) }),
      minor_department: str('Department of the minor, if any'),
      lab_slp_pt: bool('Using Lab/SLP/PT & work visits (18 credits) in place of three electives'),
    }, ['semesters']),
    run: transcript,
  },
  {
    name: 'cme_progress',
    title: 'CME degree progress',
    description: 'For a student without a transcript to share (otherwise use analyse_transcript). Checks a CME student\'s completed and planned courses against the programme rules: basket progress, ES250/HS250, credits out of 260, the 30-credit department cap, electives, seminars, projects, concentration lean and minor conflicts. It also lists which courses running this Spring can fill each unfinished basket. The server stores nothing, so pass the full course list each time.',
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
    run: progress,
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
If the student shares a transcript image or PDF, read every course row and call analyse_transcript once, sending no name or roll number; show the student any please_confirm_with_student items. In later chats reuse the transcript from the project files if it is there.
To plan a semester: start from analyse_transcript (or cme_progress if there is no transcript); find candidates with search_courses (pass completed and fits_with); then confirm the final set with check_timetable before recommending it.
The server keeps no user data: ask for the transcript or completed courses if the chat, project or memory does not already have them. Remind users to confirm slots, seats and eligibility on ASC before registering.`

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
    if (p.type === 'array' && p.items.type === 'object') { if (!Array.isArray(v) || v.length > 12) throw new Error(`"${k}" must be a list of up to 12 entries`); out[k] = v; continue }
    if (p.type === 'integer') { v = Number(v); if (!Number.isInteger(v)) throw new Error(`"${k}" must be a whole number`); out[k] = v; continue }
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
        serverInfo: { name: 'iitb-course-finder', title: 'IITB Course Finder', version: '1.1.0', websiteUrl: SITE },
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
