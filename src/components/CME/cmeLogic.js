import {
  BASKETS, BASKET_CREDITS, CME_TOTAL, FIRST_YEAR_CREDITS, LAB_CREDITS, MAX_DEPT_CREDITS, SEMS,
  basketOf, concOf, CONCENTRATIONS, ENV_STUDIES, KINDS, semLabel,
} from 'data/cme'

export const norm = (c) => String(c || '').replace(/\s+/g, '').toUpperCase()
const cr = (e) => Number(e.cr) || 0
const sum = (arr) => arr.reduce((a, e) => a + cr(e), 0)

let catalogPromise = null
// every course code we know: running this Spring (courses.json) + anything graded since 2022
export const loadCatalog = () => {
  if (catalogPromise) return catalogPromise
  const base = process.env.PUBLIC_URL
  catalogPromise = Promise.all([
    fetch(`${base}/courses.json`).then((r) => r.json()),
    fetch(`${base}/grades.json`).then((r) => r.json()).catch(() => ({ offerings: [] })),
  ]).then(([cs, g]) => {
    const all = {}
    cs.forEach((c) => {
      const code = norm(c.c)
      all[code] = {
        code,
        spaced: c.c,
        title: c.n,
        cr: c.cr,
        dept: c.d,
        running: true,
        grade: c.g?.m ?? null,
        offered: c.o?.p || 'new',
        level: c.lv,
        slots: [...new Set(c.s.flatMap((s) => s.meets.map((m) => m[1])))],
        half: !!c.half,
      }
    })
    ;(g.offerings || []).forEach((o) => {
      const code = norm(o.c)
      if (all[code]) {
        if (!all[code].last) all[code].last = o.s
        return
      }
      all[code] = { code, spaced: o.c, title: o.n, cr: null, dept: code.match(/^[A-Z]+/)?.[0] || '', running: false, last: o.s, grade: o.m ?? null }
    })
    const list = Object.values(all).sort((a, b) => a.code.localeCompare(b.code, undefined, { numeric: true }))
    const profs = new Set()
    cs.forEach((c) => c.s.forEach((x) => (x.ins || []).forEach((n) => profs.add(n))))
    ;(g.offerings || []).forEach((o) => (o.i || []).forEach((n) => n.split(/[IAC] - /).forEach((x) => profs.add(x.trim()))))
    const clean = [...profs].filter(Boolean)
    return { all, list, profs: clean }
  })
  return catalogPromise
}

// match a name as written on the IDPC slide to the spelling in the grading data
export const findProf = (name, profs) => {
  const t = name.toLowerCase().split(/\s+/)
  const first = t[0]
  const last = t[t.length - 1].slice(0, 4)
  return (profs || []).find((p) => {
    const u = p.toLowerCase().split(/\s+/)
    return u[0] === first && u[u.length - 1].startsWith(last)
  })
}

export const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`

export const analyse = (st) => {
  const list = st.courses || []
  const fy = st.firstYearDone ? FIRST_YEAR_CREDITS : 0
  const done = sum(list.filter((e) => e.done)) + fy
  const planned = sum(list.filter((e) => !e.done))

  const baskets = BASKETS.map((b) => {
    const es = list.filter((e) => e.kind === 'foundation' && basketOf(e.code)?.id === b.id)
    const d = sum(es.filter((e) => e.done))
    const p = sum(es.filter((e) => !e.done))
    return { ...b, done: d, planned: p, entries: es, ok: d + p >= BASKET_CREDITS, complete: d >= BASKET_CREDITS }
  })
  const env = ENV_STUDIES.map((code) => ({ code, entry: list.find((e) => norm(e.code) === code) }))

  // 30-credit cap: electives only (foundation, env studies, seminars, projects excluded), whole degree
  const deptMap = {}
  list.filter((e) => e.kind === 'elective' && e.dept).forEach((e) => {
    const k = e.dept === 'SOM' ? 'MG' : e.dept
    deptMap[k] = (deptMap[k] || 0) + cr(e)
  })
  const depts = Object.entries(deptMap).map(([dept, c]) => ({ dept, cr: c, over: c > MAX_DEPT_CREDITS })).sort((a, b) => b.cr - a.cr)

  const lean = CONCENTRATIONS.map((c) => ({ ...c, cr: 0 }))
  let other = 0
  list.filter((e) => e.kind === 'elective').forEach((e) => {
    const c = concOf(e.dept === 'SOM' ? 'MG' : e.dept)
    if (c) lean.find((x) => x.id === c.id).cr += cr(e)
    else other += cr(e)
  })

  const sems = SEMS.map((s) => {
    const es = list.filter((e) => e.sem === s.n)
    return { ...s, label: semLabel(s.n, st.startYear), entries: es, total: sum(es), done: es.length > 0 && es.every((e) => e.done) }
  })

  const hasLab = list.some((e) => e.kind === 'lab')
  const electiveSlots = SEMS.reduce((a, s) => a + s.electives, 0) - (hasLab ? 3 : 0)
  const electivesHave = list.filter((e) => e.kind === 'elective').length
  const seminars = list.filter((e) => e.kind === 'seminar').length
  const projects = list.filter((e) => e.kind === 'project').length

  const checks = []
  const add = (level, text, sub) => checks.push({ level, text, sub })
  baskets.forEach((b) => {
    const t = b.done + b.planned
    if (b.complete) add('ok', `${b.name}: done`, `${b.done} credits`)
    else if (b.ok) add('plan', `${b.name}: planned`, `${b.done} done + ${b.planned} planned`)
    else add('warn', `${b.name}: ${t}/${BASKET_CREDITS} credits`, 'Pick a basket course — see the Foundation tab')
  })
  const envMissing = env.filter((x) => !x.entry).map((x) => x.code)
  if (envMissing.length) add('warn', `Environmental studies: add ${envMissing.join(' & ')}`, 'Sem 3 requirement, 3 credits each')
  else add(env.every((x) => x.entry.done) ? 'ok' : 'plan', 'Environmental studies (ES250 & HS250)', env.every((x) => x.entry.done) ? 'Done' : 'Planned')
  const over = depts.filter((d) => d.over)
  if (over.length) over.forEach((d) => add('error', `${d.dept}: ${d.cr} elective credits — over the ${MAX_DEPT_CREDITS} cap`, 'Max 30 core credits from a single department across the degree'))
  else if (depts.length) add('ok', `Department cap OK`, `Highest: ${depts[0].dept} with ${depts[0].cr}/${MAX_DEPT_CREDITS}`)
  add(electivesHave >= electiveSlots ? 'ok' : 'info', `Electives: ${electivesHave}/${electiveSlots} slots filled`, hasLab ? 'Lab/SLP/PT is replacing three elective slots' : 'Lab / SLP / PT & work visits (18 cr) can replace any three')
  add(seminars >= 4 ? 'ok' : 'info', `Seminars: ${seminars}/4`, 'One 4-credit seminar in each of Sem 3–6')
  add(projects >= 2 ? 'ok' : 'info', `Projects: ${projects}/2`, '6 credits each in Sem 7 and Sem 8')
  sems.forEach((s) => {
    if (s.entries.length && s.total !== s.target) add(s.total > s.target ? 'warn' : 'info', `Sem ${s.n}: ${s.total}/${s.target} credits`, s.total > s.target ? 'Above the structure target' : 'Below the structure target')
  })
  if (st.minor) {
    const conc = CONCENTRATIONS.find((c) => c.id === st.conc)
    if (conc && conc.depts.includes(st.minor)) add('error', `Minor in ${st.minor} is inside your ${conc.name} concentration`, 'The minor has to be outside the chosen concentration')
    const dbl = list.filter((e) => e.kind === 'foundation' && (e.dept === st.minor || (st.minor === 'MG' && e.dept === 'SOM')))
    if (dbl.length) add('warn', `${dbl.map((e) => e.code).join(', ')} can't also count for the ${st.minor} minor`, 'No double counting between foundation and minor')
  }
  const total = done + planned
  add(total >= CME_TOTAL ? 'ok' : 'info', `Degree: ${total}/${CME_TOTAL} credits`, `${done} done (incl. first year ${fy}) + ${planned} planned`)

  return { done, planned, total, baskets, env, depts, lean, other, sems, checks, electiveSlots, electivesHave, seminars, projects, hasLab }
}

export const sheetText = (st, a) => {
  const L = []
  L.push('CME course plan')
  L.push(`Concentration: ${CONCENTRATIONS.find((c) => c.id === st.conc)?.name || 'not chosen'}${st.minor ? ` | Minor: ${st.minor}` : ''}`)
  L.push(`Credits: ${a.done} done + ${a.planned} planned = ${a.total}/${CME_TOTAL}`)
  L.push('')
  L.push('Foundation baskets (6 credits each)')
  a.baskets.forEach((b) => L.push(`- ${b.name}: ${b.entries.map((e) => `${e.code}${e.done ? ' (done)' : ''}`).join(', ') || '—'}  [${b.done + b.planned}/6]`))
  L.push('')
  a.sems.forEach((s) => {
    if (!s.entries.length) return
    L.push(`Sem ${s.n} · ${s.label} — ${s.total}/${s.target} credits`)
    s.entries.forEach((e) => L.push(`- ${e.code} ${e.title || ''} · ${e.cr || 0} cr · ${KINDS[e.kind] || e.kind}${e.done ? ' · done' : ''}`))
    L.push('')
  })
  const flags = a.checks.filter((c) => c.level === 'warn' || c.level === 'error')
  if (flags.length) {
    L.push('To discuss')
    flags.forEach((c) => L.push(`- ${c.text}`))
  }
  return L.join('\n')
}

export { LAB_CREDITS }
