// Local "backend": answers ResoBin's API calls in the browser.
// Course data comes from courses.json (built from the ASC spring spreadsheet);
// timetable, favourites and planner events are kept in localStorage.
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
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '')

let db = null
let loading = null

const store = {
  get() {
    try {
      return { timetable: [], favorites: [], exams: [], personals: [], reminders: [], ...JSON.parse(localStorage.getItem(LS) || '{}') }
    } catch (e) {
      return { timetable: [], favorites: [], exams: [], personals: [], reminders: [] }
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
      const courses = raw.map((c) => {
        const code = c.c.replace(/\s+/g, '')
        const dcode = c.d
        const deptName = DEPT_NAMES[dcode] || dcode
        const timetable = c.s.map((s) => {
          const labels = [...new Set(s.meets.map((m) => m[1]))]
          const lec = labels.filter((l) => !/^X[1-3]$/.test(l) || labels.every((x) => /^X/.test(x)))
          const tut = labels.filter((l) => !lec.includes(l))
          // custom: L-slot courses whose meets don't match a named lab slot fall back to raw labels
          return {
            id: tid++,
            course: code,
            division: s.div ? (s.div === 'M' ? 'M (Minor)' : s.div) : 'Main',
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
          category: [],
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
      const depts = {}
      courses.forEach((c) => { depts[c.department.slug] = c.department })
      db = { courses, byCode, ttById, departments: Object.values(depts).sort((a, b) => a.name.localeCompare(b.name)) }
      return db
    })
  }
  return loading
}

const pub = (c, fields) => {
  const fav = store.get().favorites.includes(c.code)
  const o = { ...c, favoritedByCount: fav ? 1 : 0 }
  delete o._hay; delete o._ins; delete o._desc
  if (fields) { const f = fields.split(','); return Object.fromEntries(f.map((k) => [k, o[k]])) }
  return o
}

function userSlotSpans() {
  const s = store.get()
  return s.timetable.map((id) => db.ttById[id]).filter(Boolean).flatMap((t) => [...t.lectureSlots, ...t.tutorialSlots])
}

function listCourses(params = {}) {
  let list = db.courses
  const q = String(params.q || '').trim().toLowerCase()
  if (q) {
    const qc = q.replace(/\s+/g, '')
    const toks = q.split(/\s+/)
    list = list
      .map((c) => {
        let sc = 0
        if (c.code.toLowerCase().startsWith(qc)) sc += 100
        for (const t of toks) {
          if (c._hay.includes(t)) sc += 20
          else if (c._ins.includes(t)) sc += 10
          else if (params.search_fields !== 'code' && c._desc.includes(t)) sc += 3
          else return null
        }
        return [c, sc]
      })
      .filter(Boolean)
      .sort((a, b) => b[1] - a[1])
      .map((x) => x[0])
  }
  if (params.department) { const d = String(params.department).split(','); list = list.filter((c) => d.includes(c.department.slug)) }
  if (params.semester) { const s = String(params.semester).split(','); if (!s.includes(SEASON)) list = [] }
  if (params.halfsem === 'true') list = list.filter((c) => c.isHalfSemester)
  if (params.credits_min) list = list.filter((c) => c.credits >= +params.credits_min)
  if (params.credits_max) list = list.filter((c) => +params.credits_max >= 9 || c.credits <= +params.credits_max)
  if (params.tags) {
    const t = String(params.tags).split(',')
    list = list.filter((c) => t.every((x) => c.tags.map(slugify).includes(x) || (x === 'minor' && c.isMinor)))
  }
  if (params.slots) {
    const want = String(params.slots).split(',')
    const groups = want.map((w) => (/^\d/.test(w) ? w.replace(/[A-Z]$/, '') : w))
    list = list.filter((c) => c.semester[0].timetable.some((t) => [...t.lectureSlots, ...t.tutorialSlots].some((l) => groups.includes(/^\d/.test(l) ? l.replace(/[A-Z]$/, '') : l))))
  }
  if (params.avoid_slots || params.avoid_slot_clash === 'true') {
    const avoid = (params.avoid_slots ? String(params.avoid_slots).split(',') : userSlotSpans()).map(slotSpan).filter(Boolean)
    const mine = new Set(store.get().timetable.map((id) => db.ttById[id]?.course))
    list = list.filter((c) => !mine.has(c.code) && c.semester[0].timetable.some((t) => [...t.lectureSlots, ...t.tutorialSlots].every((l) => !avoid.some((a) => overlaps(a, slotSpan(l))))))
  }
  if (params.at) { // "day-row" : courses meeting in that 30-min cell (used by slot picker)
    const [col, row] = String(params.at).split('-').map(Number)
    list = list.filter((c) => c.semester[0].timetable.some((t) => [...t.lectureSlots, ...t.tutorialSlots].some((l) => { const s = slotSpan(l); return s && s.col === col && s.a <= row && row < s.b })))
  }
  return list
}

function paginate(list, params) {
  const size = params.page_size !== undefined ? +params.page_size : 10
  if (!size) return list.map((c) => pub(c, params.fields))
  const p = Math.max(1, +params.p || +params.page || 1)
  const res = list.slice((p - 1) * size, p * size).map((c) => pub(c, params.fields))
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
    if (method === 'put') { if (!s.timetable.includes(id)) s.timetable.push(id) } else s.timetable = s.timetable.filter((x) => x !== id)
    store.set(s); return {}
  }
  if ((m = path.match(/^\/accounts\/profile\/courses\/([^/]+)\/favorite$/))) {
    const code = decodeURIComponent(m[1]); const s = store.get()
    s.favorites = s.favorites.filter((x) => x !== code); if (method === 'put') s.favorites.push(code)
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
