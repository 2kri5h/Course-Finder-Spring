import {
  CheckCircle, ClipboardCopy, ExclamationCircle, InformationCircle, Plus, Printer, Trash, XCircle, Clock,
} from '@styled-icons/heroicons-outline'
import { InputNumber, Select, Switch, message } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import styled, { createGlobalStyle, css } from 'styled-components/macro'

import { PageContainer } from 'components/shared'
import { API } from 'config/api'
import { useLocal } from 'config/localStore'
import {
  BASKETS, BASKET_CREDITS, CME_DEFAULT, CME_KEY, CME_TOTAL, CONCENTRATIONS, ENV_STUDIES, IDPC, KINDS,
  LAB_CREDITS, MAX_DEPT_CREDITS, SEMS, basketOf, kindOf, semLabel,
} from 'data/cme'
import { coursePageUrl } from 'helpers'

import { analyse, findProf, loadCatalog, newId, norm, sheetText } from './cmeLogic'

const TABS = [
  ['overview', 'Overview'],
  ['courses', 'My courses'],
  ['foundation', 'Foundation'],
  ['concentration', 'Concentration'],
  ['sheet', 'FacAd sheet'],
]
const OFFER_TXT = { spring: 'Usually Spring', autumn: 'Usually Autumn', both: 'Both sems', new: 'No record' }
const gradeColor = (m) => (m == null ? undefined : m >= 8.5 ? '#7ddc8c' : m >= 7.5 ? '#c9e27a' : m >= 6.5 ? '#f0b35c' : '#f08a7e')

const CMEContainer = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const tab = new URLSearchParams(location.search).get('tab') || 'overview'
  const setTab = (t) => navigate({ pathname: location.pathname, search: t === 'overview' ? '' : `?tab=${t}` }, { replace: true })

  const [raw, setSt] = useLocal(CME_KEY, CME_DEFAULT)
  const st = { ...CME_DEFAULT, ...raw }
  const patch = (p) => setSt((cur) => ({ ...CME_DEFAULT, ...cur, ...(typeof p === 'function' ? p({ ...CME_DEFAULT, ...cur }) : p) }))
  const a = useMemo(() => analyse(st), [raw]) // eslint-disable-line react-hooks/exhaustive-deps

  const [cat, setCat] = useState(null)
  useEffect(() => { loadCatalog().then(setCat) }, [])

  const doneSem = Math.max(3, st.currentSem - 1)
  const upsert = (c, changes) => {
    const code = norm(c.code)
    patch((cur) => {
      const ex = cur.courses.find((e) => norm(e.code) === code)
      if (ex) return { courses: cur.courses.map((e) => (e.id === ex.id ? { ...e, ...changes } : e)) }
      const entry = { id: newId(), code, title: c.title, cr: c.cr ?? 6, dept: c.dept, kind: kindOf(code), sem: st.currentSem, done: false, ...changes }
      return { courses: [...cur.courses, entry] }
    })
  }
  const remove = (id) => patch((cur) => ({ courses: cur.courses.filter((e) => e.id !== id) }))
  const edit = (id, changes) => patch((cur) => ({ courses: cur.courses.map((e) => (e.id === id ? { ...e, ...changes } : e)) }))
  const mine = useMemo(() => Object.fromEntries(st.courses.map((e) => [norm(e.code), e])), [raw]) // eslint-disable-line react-hooks/exhaustive-deps

  const ctx = { st, a, cat, patch, upsert, remove, edit, mine, doneSem, setTab }

  return (
    <PageContainer>
      <Helmet>
        <title>CME - Course Finder</title>
      </Helmet>
      <PrintStyles />
      <Page>
        <Head>
          <div>
            <h1>CME</h1>
            <p>Plan your B.S. at the Centre for Multidisciplinary Education: foundation baskets, concentration and the credit rules, all in one place.</p>
          </div>
          <Progress>
            <b>{a.done}</b>
            <span>
              / {CME_TOTAL} credits done
              {a.planned > 0 && <em> · {a.planned} planned</em>}
            </span>
            <Bar2 $done={(a.done / CME_TOTAL) * 100} $plan={(a.planned / CME_TOTAL) * 100} />
          </Progress>
        </Head>

        <Tabs role="tablist">
          {TABS.map(([k, l]) => (
            <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
              {l}
            </button>
          ))}
        </Tabs>

        {tab === 'overview' && <Overview {...ctx} />}
        {tab === 'courses' && <MyCourses {...ctx} />}
        {tab === 'foundation' && <Foundation {...ctx} />}
        {tab === 'concentration' && <Concentration {...ctx} />}
        {tab === 'sheet' && <Sheet {...ctx} />}

        <Note>
          From “CME Structure 2026” (IDPC). Electives are finalised with your faculty advisor; concentration courses are subject to availability, prerequisites and department approval. Your plan is saved only in this browser.
        </Note>
      </Page>
    </PageContainer>
  )
}

export default CMEContainer

/* ---------------- Overview ---------------- */

const ICONS = { ok: CheckCircle, plan: Clock, warn: ExclamationCircle, error: XCircle, info: InformationCircle }
const LEVEL_C = { ok: '#7ddc8c', plan: '#8fb8ff', warn: '#f0b35c', error: '#f08a7e', info: '#AAA5A5' }

const Overview = ({ st, a, cat, patch, setTab }) => {
  const cur = a.sems.find((s) => s.n === st.currentSem)
  const empty = !st.courses.length
  return (
    <>
      {empty && (
        <Callout>
          <b>Start by ticking off what you've already done.</b>
          <span>Add your Sem 3 courses as completed, then plan ahead — baskets, the department cap and semester targets update as you go.</span>
          <button type="button" onClick={() => setTab('courses')}>
            Add my courses →
          </button>
        </Callout>
      )}

      <Grid2>
        <Card>
          <CardHead>
            <h3>Foundation baskets</h3>
            <button type="button" onClick={() => setTab('foundation')}>
              Options →
            </button>
          </CardHead>
          <Baskets>
            {a.baskets.map((b) => (
              <BasketTile key={b.id} $ok={b.complete} $plan={b.ok && !b.complete}>
                <span>{b.short}</span>
                <b>{b.done + b.planned}<small>/{BASKET_CREDITS}</small></b>
                <Bar2 $done={(Math.min(b.done, 6) / 6) * 100} $plan={(Math.min(b.planned, 6 - Math.min(b.done, 6)) / 6) * 100} />
              </BasketTile>
            ))}
          </Baskets>
        </Card>

        <Card>
          <CardHead>
            <h3>Setup</h3>
          </CardHead>
          <Setup>
            <label>
              Registering for
              <Select
                value={st.currentSem}
                onChange={(v) => patch({ currentSem: v })}
                options={SEMS.map((s) => ({ value: s.n, label: `Sem ${s.n} · ${semLabel(s.n, st.startYear)}` }))}
                dropdownClassName="cf-dark-dropdown"
                style={{ minWidth: 190 }}
              />
            </label>
            <label>
              Batch joined
              <Select value={st.startYear} onChange={(v) => patch({ startYear: v })} options={[2023, 2024, 2025, 2026].map((y) => ({ value: y, label: `${y}` }))} dropdownClassName="cf-dark-dropdown" style={{ width: 100 }} />
            </label>
            <label className="sw">
              <Switch size="small" checked={st.firstYearDone} onChange={(v) => patch({ firstYearDone: v })} /> First year complete (64 credits)
            </label>
          </Setup>
          {cur && (
            <SemLine>
              <span>
                Sem {cur.n} so far: <b>{cur.total}</b>/{cur.target} credits
              </span>
              <Bar2 $done={0} $plan={Math.min(100, (cur.total / cur.target) * 100)} />
              <small>
                Needs {cur.foundation ? `${cur.foundation} foundation, ` : ''}
                {cur.env ? 'ES250 & HS250, ' : ''}
                {cur.electives} elective{cur.electives > 1 ? 's' : ''}
                {cur.seminar ? ', a seminar' : ''}
                {cur.project ? ', the project' : ''}
              </small>
            </SemLine>
          )}
        </Card>
      </Grid2>

      <Card>
        <CardHead>
          <h3>Rule check</h3>
        </CardHead>
        <Checks>
          {a.checks.map((c, i) => {
            const I = ICONS[c.level]
            return (
              <li key={i}>
                <I size="18" color={LEVEL_C[c.level]} />
                <div>
                  <span>{c.text}</span>
                  {c.sub && <small>{c.sub}</small>}
                </div>
              </li>
            )
          })}
        </Checks>
      </Card>

      <Card>
        <CardHead>
          <h3>Department credits (electives, whole degree)</h3>
        </CardHead>
        {a.depts.length ? (
          <Depts>
            {a.depts.map((d) => (
              <div key={d.dept}>
                <span>{d.dept}</span>
                <div className="track">
                  <i style={{ width: `${Math.min(100, (d.cr / MAX_DEPT_CREDITS) * 100)}%`, background: d.over ? '#f08a7e' : d.cr >= 24 ? '#f0b35c' : '#8fb8ff' }} />
                </div>
                <b style={{ color: d.over ? '#f08a7e' : undefined }}>
                  {d.cr}/{MAX_DEPT_CREDITS}
                </b>
              </div>
            ))}
          </Depts>
        ) : (
          <Muted>No electives added yet.</Muted>
        )}
      </Card>

      <Card>
        <CardHead>
          <h3>IDPC team 2026</h3>
        </CardHead>
        <Idpc>
          {IDPC.map(([n, d]) => {
            const match = findProf(n, cat?.profs)
            return match ? (
              <Link key={n} to={`/professors/${encodeURIComponent(match)}`}>
                {n} <small>{d}</small>
              </Link>
            ) : (
              <span key={n}>
                {n} <small>{d}</small>
              </span>
            )
          })}
        </Idpc>
      </Card>
    </>
  )
}

/* ---------------- My courses ---------------- */

const QUICK = [
  { kind: 'seminar', code: 'SEMINAR', title: 'Seminar', cr: 4 },
  { kind: 'project', code: 'PROJECT', title: 'Project', cr: 6 },
  { kind: 'lab', code: 'LAB-SLP-PT', title: 'Lab / SLP / PT & work visits', cr: LAB_CREDITS },
]

const MyCourses = ({ st, a, cat, patch, upsert, remove, edit, doneSem }) => {
  const [view, setView] = useState('all')
  const [q, setQ] = useState('')
  const [addSem, setAddSem] = useState(null)
  const [addDone, setAddDone] = useState(true)
  const sem = addSem ?? (addDone ? doneSem : st.currentSem)

  const options = useMemo(() => {
    if (!cat || q.trim().length < 2) return []
    const t = q.trim().toLowerCase()
    const tc = norm(q).toLowerCase()
    return cat.list
      .filter((c) => c.code.toLowerCase().startsWith(tc) || c.title.toLowerCase().includes(t))
      .slice(0, 30)
      .map((c) => ({ value: c.code, label: `${c.spaced} · ${c.title}${c.running ? '' : ` (last ${c.last || 'ran earlier'})`}` }))
  }, [cat, q])

  const add = (code) => {
    const c = cat.all[code]
    upsert(c, { sem, done: addDone })
    message.success(`${c.spaced} added to Sem ${sem}${addDone ? ' as completed' : ''}`)
    setQ('')
  }
  const addCustom = (x) => {
    const n = st.courses.filter((e) => e.kind === x.kind).length + 1
    patch((cur) => ({ courses: [...cur.courses, { id: newId(), code: `${x.code}-${n}`, title: x.title, cr: x.cr, dept: '', kind: x.kind, sem, done: addDone }] }))
  }
  const importTimetable = async () => {
    try {
      const tt = await API.profile.timetable.read()
      const codes = [...new Set((tt || []).map((t) => norm(t.course)))]
      if (!codes.length) return message.info('Your timetable is empty')
      codes.forEach((code) => cat?.all[code] && upsert(cat.all[code], { sem: st.currentSem, done: false }))
      message.success(`Added ${codes.length} course${codes.length > 1 ? 's' : ''} from your timetable to Sem ${st.currentSem}`)
    } catch (e) {
      message.error('Could not read your timetable')
    }
    return null
  }

  const filtered = (es) => es.filter((e) => (view === 'all' ? true : view === 'done' ? e.done : !e.done))
  const doneCount = st.courses.filter((e) => e.done).length

  return (
    <>
      <Card>
        <CardHead>
          <h3>Add a course</h3>
        </CardHead>
        <AddRow>
          <Select
            showSearch
            value={null}
            placeholder={cat ? 'Search code or title, e.g. EC101 or design' : 'Loading courses…'}
            filterOption={false}
            onSearch={setQ}
            searchValue={q}
            onSelect={add}
            options={options}
            notFoundContent={q.trim().length < 2 ? 'Type at least 2 characters' : 'No match'}
            dropdownClassName="cf-dark-dropdown"
            className="search"
          />
          <div className="opts">
            <Seg>
              <button type="button" className={addDone ? 'on' : ''} onClick={() => { setAddDone(true); setAddSem(null) }}>
                Completed
              </button>
              <button type="button" className={!addDone ? 'on' : ''} onClick={() => { setAddDone(false); setAddSem(null) }}>
                Planned
              </button>
            </Seg>
            <Select value={sem} onChange={setAddSem} options={SEMS.map((s) => ({ value: s.n, label: `Sem ${s.n}` }))} dropdownClassName="cf-dark-dropdown" style={{ width: 96 }} />
          </div>
        </AddRow>
        <QuickRow>
          {QUICK.map((x) => (
            <button key={x.kind} type="button" onClick={() => addCustom(x)}>
              <Plus size="14" /> {x.title} <small>{x.cr} cr</small>
            </button>
          ))}
          <button type="button" onClick={importTimetable}>
            <Plus size="14" /> From my timetable <small>Sem {st.currentSem}</small>
          </button>
        </QuickRow>
      </Card>

      <ViewBar>
        <Seg>
          {[['all', `All ${st.courses.length}`], ['done', `Completed ${doneCount}`], ['planned', `Planned ${st.courses.length - doneCount}`]].map(([k, l]) => (
            <button key={k} type="button" className={view === k ? 'on' : ''} onClick={() => setView(k)}>
              {l}
            </button>
          ))}
        </Seg>
      </ViewBar>

      {a.sems.map((s) => {
        const es = filtered(s.entries)
        if (!es.length && view !== 'all') return null
        return (
          <SemCard key={s.n} $current={s.n === st.currentSem}>
            <SemHead>
              <div>
                <h3>
                  Sem {s.n} <span>{s.label}</span>
                  {s.n === st.currentSem && <em>registering</em>}
                </h3>
                <small>
                  {s.foundation ? `${s.foundation} foundation · ` : ''}
                  {s.env ? 'ES250 & HS250 · ' : ''}
                  {s.electives} elective{s.electives > 1 ? 's' : ''}
                  {s.seminar ? ' · seminar' : ''}
                  {s.project ? ' · project' : ''}
                </small>
              </div>
              <b className={s.total > s.target ? 'over' : s.total === s.target ? 'ok' : ''}>
                {s.total}
                <small>/{s.target}</small>
              </b>
            </SemHead>
            {es.length ? (
              <Rows>
                {es.map((e) => (
                  <EntryRow key={e.id} $done={e.done}>
                    <button type="button" className="tick" aria-label={e.done ? 'Mark as planned' : 'Mark as completed'} title={e.done ? 'Completed — tap to mark planned' : 'Planned — tap to mark completed'} onClick={() => edit(e.id, { done: !e.done })}>
                      {e.done ? <CheckCircle size="22" /> : <span className="ring" />}
                    </button>
                    <div className="main">
                      {cat?.all[norm(e.code)] ? (
                        <Link to={coursePageUrl(norm(e.code), e.title)} className="code">
                          {e.code}
                        </Link>
                      ) : (
                        <span className="code">{e.kind in { seminar: 1, project: 1, lab: 1 } ? KINDS[e.kind] : e.code}</span>
                      )}
                      <span className="title">{e.kind in { seminar: 1, project: 1, lab: 1 } ? '' : e.title}</span>
                      <span className="meta">
                        {e.kind === 'foundation' && <Tag $c="#5fd4c7">{basketOf(e.code)?.short}</Tag>}
                        {e.kind !== 'foundation' && <Tag $c={e.kind === 'elective' ? '#8fb8ff' : '#e58be6'}>{KINDS[e.kind]}</Tag>}
                        {e.dept && <Tag>{e.dept}</Tag>}
                      </span>
                    </div>
                    <div className="ctl">
                      <InputNumber size="small" min={0} max={40} value={e.cr} onChange={(v) => edit(e.id, { cr: v })} aria-label="Credits" />
                      <Select size="small" value={e.sem} onChange={(v) => edit(e.id, { sem: v })} options={SEMS.map((x) => ({ value: x.n, label: `S${x.n}` }))} dropdownClassName="cf-dark-dropdown" style={{ width: 64 }} aria-label="Semester" />
                      {!(e.kind in { seminar: 1, project: 1, lab: 1 }) && (
                        <Select
                          size="small"
                          value={e.kind}
                          onChange={(v) => edit(e.id, { kind: v })}
                          options={[
                            ...(basketOf(e.code) ? [{ value: 'foundation', label: 'Foundation' }] : []),
                            ...(ENV_STUDIES.includes(norm(e.code)) ? [{ value: 'env', label: 'Env. studies' }] : []),
                            { value: 'elective', label: 'Elective' },
                            { value: 'other', label: 'Other (no cap)' },
                          ]}
                          dropdownClassName="cf-dark-dropdown"
                          style={{ width: 112 }}
                          aria-label="Counts as"
                        />
                      )}
                      <button type="button" className="del" aria-label="Remove" onClick={() => remove(e.id)}>
                        <Trash size="16" />
                      </button>
                    </div>
                  </EntryRow>
                ))}
              </Rows>
            ) : (
              <Muted>Nothing here yet.</Muted>
            )}
          </SemCard>
        )
      })}
    </>
  )
}

/* ---------------- Foundation ---------------- */

const useFits = (codes) => {
  const [fits, setFits] = useState({})
  const key = codes.join(',')
  useEffect(() => {
    if (!codes.length) return
    API.fits
      .check({ codes })
      .then((r) => setFits(Object.fromEntries((r || []).map((x) => [norm(x.code), x]))))
      .catch(() => {})
  }, [key]) // eslint-disable-line react-hooks/exhaustive-deps
  return fits
}

const Foundation = ({ st, a, cat, upsert, remove, mine, doneSem }) => {
  const [onlyRunning, setOnlyRunning] = useState(false)
  const groups = useMemo(() => {
    if (!cat) return []
    const out = BASKETS.map((b) => {
      const codes = new Set(b.codes)
      if (b.match) cat.list.filter((c) => b.match(c.code) && c.running).forEach((c) => codes.add(c.code))
      return { b, items: [...codes].map((code) => cat.all[code] || { code, spaced: code, title: '', running: false }) }
    })
    out.push({ b: { id: 'env', name: 'Environmental studies — Sem 3', short: 'ES250/HS250', note: 'Both are required (3 credits each)' }, items: ENV_STUDIES.map((code) => cat.all[code] || { code, spaced: code, running: false }) })
    return out
  }, [cat])
  const runningCodes = groups.flatMap((g) => g.items.filter((c) => c.running).map((c) => c.code))
  const fits = useFits(runningCodes)
  const prog = Object.fromEntries(a.baskets.map((b) => [b.id, b]))

  if (!cat) return <Muted>Loading…</Muted>
  return (
    <>
      <ViewBar>
        <Muted style={{ margin: 0 }}>6 credits from each basket, no prerequisites. Checked against your Spring timetable.</Muted>
        <label className="sw">
          <Switch size="small" checked={onlyRunning} onChange={setOnlyRunning} /> Running this Spring only
        </label>
      </ViewBar>
      {groups.map(({ b, items }) => {
        const p = prog[b.id]
        const list = onlyRunning ? items.filter((c) => c.running) : items
        return (
          <Card key={b.id}>
            <CardHead>
              <div>
                <h3>{b.name}</h3>
                {b.note && <small>{b.note}</small>}
              </div>
              {p && (
                <Pill $ok={p.complete} $plan={p.ok && !p.complete}>
                  {p.done + p.planned}/{BASKET_CREDITS}
                </Pill>
              )}
            </CardHead>
            <Rows>
              {list.map((c) => {
                const m = mine[c.code]
                const f = fits[c.code]
                return (
                  <OptRow key={c.code} $off={!c.running}>
                    <div className="main">
                      {c.running ? (
                        <Link to={coursePageUrl(c.code, c.title)} className="code">
                          {c.spaced}
                        </Link>
                      ) : (
                        <span className="code">{c.spaced}</span>
                      )}
                      <span className="title">{c.title || '—'}</span>
                      <span className="meta">
                        {c.running ? (
                          <>
                            <Tag>{c.cr} cr</Tag>
                            {c.slots?.length > 0 && <Tag>{c.slots.slice(0, 3).join(' / ')}</Tag>}
                            {c.grade != null && <Tag $c={gradeColor(c.grade)}>avg {c.grade.toFixed(2)}</Tag>}
                            {f?.inTimetable ? <Tag $c="#7ddc8c">In timetable</Tag> : f && (f.clashesWith.length ? <Tag $c="#f08a7e">Clashes {f.clashesWith.join(', ')}</Tag> : <Tag $c="#7ddc8c">Fits</Tag>)}
                          </>
                        ) : (
                          <Tag>Not this Spring{c.offered ? ` · ${OFFER_TXT[c.offered]}` : c.last ? ` · last ${c.last}` : ''}</Tag>
                        )}
                      </span>
                    </div>
                    <div className="act">
                      {m ? (
                        <Status as="button" type="button" className="status" $done={m.done} onClick={() => remove(m.id)} title="Tap to undo" aria-label={`Undo ${m.done ? 'done' : 'planned'}`}><span className="lbl">{m.done ? `Done · S${m.sem}` : `Planned · S${m.sem}`}</span><span className="undo">Undo ✕</span></Status>
                      ) : (
                        <>
                          {c.running && (
                            <button type="button" onClick={() => upsert(c, { sem: st.currentSem, done: false })}>
                              Plan S{st.currentSem}
                            </button>
                          )}
                          <button type="button" className="ghost" onClick={() => upsert({ ...c, cr: c.cr ?? 6 }, { sem: doneSem, done: true })}>
                            Done
                          </button>
                        </>
                      )}
                    </div>
                  </OptRow>
                )
              })}
              {!list.length && <Muted>None running this Spring.</Muted>}
            </Rows>
          </Card>
        )
      })}
      <Muted>
        Want to see them in the course list?{' '}
        <Link to="/courses?cme=any">Open all foundation courses →</Link>
      </Muted>
    </>
  )
}

/* ---------------- Concentration ---------------- */

const Concentration = ({ st, a, cat, patch, upsert, remove, mine }) => {
  const conc = CONCENTRATIONS.find((c) => c.id === st.conc)
  const [q, setQ] = useState('')
  const [lv, setLv] = useState('ug')
  const [n, setN] = useState(25)
  const list = useMemo(() => {
    if (!cat || !conc) return []
    const t = q.trim().toLowerCase()
    return cat.list
      .filter((c) => c.running && conc.depts.includes(c.dept) && !basketOf(c.code) && !/seminar|project|supervised learning|thesis|internship/i.test(c.title) && (lv === 'all' || (lv === 'ug' ? c.level < 500 : lv === 600 ? c.level >= 500 : c.level === lv)))
      .filter((c) => !t || c.code.toLowerCase().includes(norm(t).toLowerCase()) || c.title.toLowerCase().includes(t))
      .sort((x, y) => (y.grade ?? 0) - (x.grade ?? 0))
  }, [cat, conc, q, lv])
  const totalLean = a.lean.reduce((s, x) => s + x.cr, 0) + a.other
  const minorOpts = useMemo(() => [...new Set((cat?.list || []).filter((c) => c.running).map((c) => c.dept))].sort().map((d) => ({ value: d, label: d })), [cat])
  const minorClash = st.minor && conc && conc.depts.includes(st.minor)

  return (
    <>
      <Card>
        <CardHead>
          <h3>Your concentration</h3>
        </CardHead>
        <ConcGrid>
          {CONCENTRATIONS.map((c) => (
            <button key={c.id} type="button" className={st.conc === c.id ? 'on' : ''} onClick={() => patch({ conc: st.conc === c.id ? null : c.id })}>
              <b>{c.name}</b>
              <small>{c.blurb}</small>
            </button>
          ))}
        </ConcGrid>
        <Setup style={{ marginTop: '0.875rem' }}>
          <label>
            Minor (optional)
            <Select allowClear showSearch value={st.minor} onChange={(v) => patch({ minor: v || null })} options={minorOpts} placeholder="Department" dropdownClassName="cf-dark-dropdown" style={{ width: 140 }} />
          </label>
          {minorClash && (
            <span className="err">
              <XCircle size="16" /> The minor must be outside your concentration
            </span>
          )}
        </Setup>
      </Card>

      <Card>
        <CardHead>
          <h3>Where your electives lean</h3>
        </CardHead>
        {totalLean ? (
          <Lean>
            {a.lean.map((x) => (
              <div key={x.id} className={st.conc === x.id ? 'me' : ''}>
                <span>{x.name}</span>
                <div className="track">
                  <i style={{ width: `${(x.cr / totalLean) * 100}%` }} />
                </div>
                <b>{x.cr}</b>
              </div>
            ))}
            {a.other > 0 && (
              <div>
                <span>Other</span>
                <div className="track">
                  <i style={{ width: `${(a.other / totalLean) * 100}%`, background: '#AAA5A5' }} />
                </div>
                <b>{a.other}</b>
              </div>
            )}
          </Lean>
        ) : (
          <Muted>Add electives in My courses to see this.</Muted>
        )}
        <Muted style={{ marginTop: '0.5rem', marginBottom: 0 }}>Grouped by department — approximate, since the IDPC decides which “select” courses count.</Muted>
      </Card>

      {conc && (
        <Card>
          <CardHead>
            <div>
              <h3>{conc.name} electives this Spring</h3>
              <small>{list.length} courses from {conc.depts.join(', ')} · best graded first · seminars & projects hidden</small>
            </div>
          </CardHead>
          <AddRow>
            <input className="txt" value={q} onChange={(e) => { setQ(e.target.value); setN(25) }} placeholder="Filter by code or title" />
            <Seg>
              {[['ug', 'UG'], [200, '200'], [300, '300'], [400, '400'], [600, 'PG'], ['all', 'All']].map(([v, l]) => (
                <button key={v} type="button" className={lv === v ? 'on' : ''} onClick={() => { setLv(v); setN(25) }}>
                  {l}
                </button>
              ))}
            </Seg>
          </AddRow>
          <Rows>
            {list.slice(0, n).map((c) => {
              const m = mine[c.code]
              return (
                <OptRow key={c.code}>
                  <div className="main">
                    <Link to={coursePageUrl(c.code, c.title)} className="code">
                      {c.spaced}
                    </Link>
                    <span className="title">{c.title}</span>
                    <span className="meta">
                      <Tag>{c.cr} cr</Tag>
                      <Tag>{c.dept}</Tag>
                      {c.grade != null && <Tag $c={gradeColor(c.grade)}>avg {c.grade.toFixed(2)}</Tag>}
                      {c.offered === 'spring' && <Tag $c="#8fb8ff">Spring only</Tag>}
                    </span>
                  </div>
                  <div className="act">
                    {m ? <Status as="button" type="button" className="status" $done={m.done} onClick={() => remove(m.id)} title="Tap to undo" aria-label={`Undo ${m.done ? 'done' : 'planned'}`}><span className="lbl">{m.done ? 'Done' : `Planned · S${m.sem}`}</span><span className="undo">Undo ✕</span></Status> : (
                      <button type="button" onClick={() => upsert(c, { sem: st.currentSem, done: false, kind: 'elective' })}>
                        Plan S{st.currentSem}
                      </button>
                    )}
                  </div>
                </OptRow>
              )
            })}
          </Rows>
          {list.length > n && (
            <More type="button" onClick={() => setN(n + 25)}>
              Show more ({list.length - n})
            </More>
          )}
        </Card>
      )}
    </>
  )
}

/* ---------------- FacAd sheet ---------------- */

const Sheet = ({ st, a }) => {
  const text = sheetText(st, a)
  const copy = () => {
    navigator.clipboard?.writeText(text).then(() => message.success('Copied — paste it in a mail or chat to your FacAd'), () => message.error('Copy failed'))
  }
  const concName = CONCENTRATIONS.find((c) => c.id === st.conc)?.name
  return (
    <>
      <ViewBar>
        <Muted style={{ margin: 0 }}>A one-page summary to take to your faculty advisor meeting.</Muted>
        <div className="btns">
          <ActBtn type="button" onClick={copy}>
            <ClipboardCopy size="16" /> Copy text
          </ActBtn>
          <ActBtn type="button" onClick={() => window.print()}>
            <Printer size="16" /> Print / PDF
          </ActBtn>
        </div>
      </ViewBar>
      <SheetBox id="cme-sheet">
        <h2>CME course plan</h2>
        <p className="sub">
          Concentration: <b>{concName || 'not chosen'}</b>
          {st.minor && (
            <>
              {' '}· Minor: <b>{st.minor}</b>
            </>
          )}{' '}
          · Credits: <b>{a.done}</b> done + <b>{a.planned}</b> planned = <b>{a.total}</b>/{CME_TOTAL}
        </p>

        <h4>Foundation baskets</h4>
        <table>
          <tbody>
            {a.baskets.map((b) => (
              <tr key={b.id}>
                <td>{b.name}</td>
                <td>{b.entries.map((e) => `${e.code}${e.done ? ' ✓' : ''}`).join(', ') || '—'}</td>
                <td className="n">{b.done + b.planned}/6</td>
              </tr>
            ))}
          </tbody>
        </table>

        {a.sems.filter((s) => s.entries.length).map((s) => (
          <div key={s.n}>
            <h4>
              Sem {s.n} · {s.label} <span>{s.total}/{s.target} credits</span>
            </h4>
            <table>
              <tbody>
                {s.entries.map((e) => (
                  <tr key={e.id}>
                    <td className="c">{e.kind in { seminar: 1, project: 1, lab: 1 } ? '' : e.code}</td>
                    <td>{e.title}</td>
                    <td>{KINDS[e.kind]}</td>
                    <td className="n">{e.cr}</td>
                    <td className="n">{e.done ? '✓' : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}

        {a.checks.some((c) => c.level === 'warn' || c.level === 'error') && (
          <>
            <h4>To discuss</h4>
            <ul>
              {a.checks.filter((c) => c.level === 'warn' || c.level === 'error').map((c, i) => (
                <li key={i}>{c.text}</li>
              ))}
            </ul>
          </>
        )}
        {!st.courses.length && <Muted>Add courses in My courses first.</Muted>}
      </SheetBox>
    </>
  )
}

/* ---------------- styles ---------------- */

const PrintStyles = createGlobalStyle`
  .cf-dark-dropdown {
    padding: 0.375rem;
    background: ${({ theme }) => theme.secondary};
    border: 1px solid ${({ theme }) => theme.dividerColor};
    border-radius: 0.75rem;
  }

  .cf-dark-dropdown .ant-select-item {
    color: ${({ theme }) => theme.textColor};
    border-radius: 0.5rem;
  }

  .cf-dark-dropdown .ant-select-item-option-active:not(.ant-select-item-option-selected) {
    background: ${({ theme }) => theme.darksecondary};
  }

  .cf-dark-dropdown .ant-select-item-option-selected {
    color: ${({ theme }) => theme.darksecondary};
    background: ${({ theme }) => theme.primary};
  }

  .cf-dark-dropdown .ant-select-item-empty,
  .cf-dark-dropdown .ant-empty-description {
    color: ${({ theme }) => theme.textColorInactive};
  }

  @media print {
    body * { visibility: hidden !important; }
    #cme-sheet, #cme-sheet * { visibility: visible !important; color: #000 !important; }
    #cme-sheet { position: absolute; top: 0; left: 0; width: 100%; padding: 0; background: #fff !important; box-shadow: none; }
  }
`

const Page = styled.div`
  padding: 1.25rem 0.5rem 2rem;
  color: ${({ theme }) => theme.textColor};

  .ant-select:not(.search) .ant-select-selector,
  .ant-input-number {
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.darksecondary} !important;
    border: 1px solid ${({ theme }) => theme.dividerColor} !important;
    border-radius: 0.5rem !important;
  }

  .ant-input-number-input {
    color: ${({ theme }) => theme.textColor};
  }

  .ant-input-number-handler-wrap {
    background: ${({ theme }) => theme.secondary};
  }

  .ant-select-arrow,
  .ant-select-clear,
  .ant-input-number-handler-up-inner,
  .ant-input-number-handler-down-inner {
    color: ${({ theme }) => theme.textColorInactive};
    background: transparent;
  }

  .ant-select-selection-placeholder {
    color: ${({ theme }) => theme.placeholder};
  }

  .ant-select-selection-item {
    color: ${({ theme }) => theme.textColor};
  }
`

const Head = styled.header`
  display: flex;
  flex-wrap: wrap;
  gap: 1rem 2rem;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 1rem;

  h1 {
    margin: 0 0 0.25rem;
    color: ${({ theme }) => theme.textColor};
    font-weight: 700;
    font-size: 1.75rem;
  }

  p {
    max-width: 36rem;
    margin: 0;
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Progress = styled.div`
  flex: 0 1 16rem;
  min-width: 13rem;

  b {
    color: ${({ theme }) => theme.primary};
    font-size: 1.75rem;
    line-height: 1;
  }

  span {
    margin-left: 0.375rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  em {
    color: #8fb8ff;
    font-style: normal;
  }
`

const Bar2 = styled.div`
  position: relative;
  height: 6px;
  margin-top: 0.5rem;
  overflow: hidden;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 999px;

  &::before,
  &::after {
    position: absolute;
    top: 0;
    bottom: 0;
    content: '';
  }

  &::before {
    left: 0;
    width: ${({ $done }) => $done}%;
    background: #7ddc8c;
  }

  &::after {
    left: ${({ $done }) => $done}%;
    width: ${({ $plan }) => $plan}%;
    background: #8fb8ff;
    opacity: 0.75;
  }
`

const Tabs = styled.div`
  position: sticky;
  top: 3rem;
  z-index: 5;
  display: flex;
  gap: 0.375rem;
  margin: 0 -0.5rem 1rem;
  padding: 0.5rem;
  overflow-x: auto;
  background: ${({ theme }) => theme.darksecondary};
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  button {
    flex: none;
    height: 2.125rem;
    padding: 0 0.95rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
    white-space: nowrap;
    background: ${({ theme }) => theme.secondary};
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }

  button.on {
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    background: ${({ theme }) => theme.primary};
  }
`

const Card = styled.section`
  margin-bottom: 0.875rem;
  padding: 1rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.875rem;
`

const CardHead = styled.div`
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 0.75rem;

  h3 {
    margin: 0;
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
    font-size: 1rem;
  }

  small {
    display: block;
    margin-top: 0.125rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }

  > button {
    flex: none;
    padding: 0;
    color: ${({ theme }) => theme.primary};
    font-size: 0.8125rem;
    background: none;
    border: 0;
    cursor: pointer;
  }
`

const Grid2 = styled.div`
  display: grid;
  grid-template-columns: 1fr;
  gap: 0 0.875rem;

  @media (min-width: 900px) {
    grid-template-columns: 1.2fr 1fr;
  }
`

const Callout = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  margin-bottom: 0.875rem;
  padding: 1rem;
  background: linear-gradient(135deg, rgb(95 212 199 / 16%), rgb(143 184 255 / 12%));
  border: 1px solid rgb(95 212 199 / 30%);
  border-radius: 0.875rem;

  span {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.875rem;
  }

  button {
    align-self: flex-start;
    margin-top: 0.5rem;
    padding: 0.4rem 0.9rem;
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    background: ${({ theme }) => theme.primary};
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }
`

const Baskets = styled.div`
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 0.5rem;

  @media (min-width: 640px) {
    grid-template-columns: repeat(6, 1fr);
  }

  @media (min-width: 900px) {
    grid-template-columns: repeat(3, 1fr);
  }
`

const BasketTile = styled.div`
  padding: 0.625rem;
  background: ${({ theme }) => theme.darksecondary};
  border: 1px solid ${({ $ok, $plan }) => ($ok ? 'rgb(125 220 140 / 45%)' : $plan ? 'rgb(143 184 255 / 40%)' : 'transparent')};
  border-radius: 0.625rem;

  span {
    display: block;
    overflow: hidden;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  b {
    font-size: 1.125rem;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
    font-weight: 400;
    font-size: 0.75rem;
  }
`

const Setup = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: center;

  label {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  .err {
    display: flex;
    gap: 0.375rem;
    align-items: center;
    color: #f08a7e;
    font-size: 0.8125rem;
  }
`

const SemLine = styled.div`
  margin-top: 1rem;
  font-size: 0.875rem;

  small {
    display: block;
    margin-top: 0.375rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }
`

const Checks = styled.ul`
  display: grid;
  grid-template-columns: 1fr;
  gap: 0.625rem 1.25rem;
  margin: 0;
  padding: 0;
  list-style: none;

  @media (min-width: 900px) {
    grid-template-columns: 1fr 1fr;
  }

  li {
    display: flex;
    gap: 0.625rem;
    align-items: flex-start;
  }

  svg {
    flex: none;
    margin-top: 1px;
  }

  span {
    font-size: 0.875rem;
  }

  small {
    display: block;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }
`

const track = css`
  .track {
    flex: 1;
    height: 6px;
    overflow: hidden;
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 999px;
  }

  .track i {
    display: block;
    height: 100%;
    background: #8fb8ff;
    border-radius: 999px;
  }
`

const Depts = styled.div`
  display: grid;
  gap: 0.5rem;

  > div {
    display: flex;
    gap: 0.75rem;
    align-items: center;
    font-size: 0.8125rem;
  }

  span {
    width: 3rem;
    color: ${({ theme }) => theme.textColorInactive};
  }

  b {
    width: 3.5rem;
    text-align: right;
  }

  ${track}
`

const Lean = styled(Depts)`
  span {
    width: 9.5rem;
  }

  b {
    width: 2.5rem;
  }

  .me span {
    color: ${({ theme }) => theme.primary};
    font-weight: 600;
  }

  .track i {
    background: #5fd4c7;
  }
`

const Idpc = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;

  a,
  span {
    padding: 0.3rem 0.7rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 999px;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Muted = styled.p`
  margin: 0.25rem 0 0.75rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;
`

const Note = styled(Muted)`
  margin-top: 1.5rem;
  font-size: 0.75rem;
`

const Seg = styled.div`
  display: inline-flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  padding: 0.1875rem;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 999px;

  button {
    padding: 0.25rem 0.75rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
    white-space: nowrap;
    background: none;
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }

  button.on {
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    background: ${({ theme }) => theme.primary};
  }
`

const AddRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
  align-items: center;
  margin-bottom: 0.75rem;

  .search {
    flex: 1 1 18rem;
    min-width: 0;
    max-width: 100%;
  }

  .search .ant-select-selector,
  .txt {
    height: 2.5rem !important;
    padding: 0.25rem 0.875rem !important;
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.darksecondary} !important;
    border: 1px solid transparent !important;
    border-radius: 0.75rem !important;
  }

  .search .ant-select-selection-search-input {
    height: 2.375rem !important;
  }

  .search .ant-select-selection-placeholder {
    line-height: 2rem !important;
  }

  .txt {
    flex: 1 1 14rem;
    outline: none;
  }

  .txt::placeholder {
    color: ${({ theme }) => theme.placeholder};
  }

  .opts {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
`

const QuickRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;

  button {
    display: inline-flex;
    gap: 0.25rem;
    align-items: center;
    padding: 0.3rem 0.75rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
    background: ${({ theme }) => theme.darksecondary};
    border: 1px dashed ${({ theme }) => theme.dividerColor};
    border-radius: 999px;
    cursor: pointer;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const ViewBar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem 1rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.875rem;

  .sw {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  .btns {
    display: flex;
    gap: 0.5rem;
  }
`

const SemCard = styled(Card)`
  border-left: 3px solid ${({ $current, theme }) => ($current ? theme.primary : 'transparent')};
`

const SemHead = styled.div`
  display: flex;
  gap: 1rem;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 0.5rem;

  h3 {
    margin: 0;
    color: ${({ theme }) => theme.textColor};
    font-size: 1rem;
  }

  h3 span {
    margin-left: 0.25rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-weight: 400;
    font-size: 0.8125rem;
  }

  h3 em {
    margin-left: 0.5rem;
    padding: 0.05rem 0.5rem;
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    font-size: 0.6875rem;
    font-style: normal;
    background: ${({ theme }) => theme.primary};
    border-radius: 999px;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }

  > b {
    font-size: 1.25rem;
    white-space: nowrap;
  }

  > b small {
    font-weight: 400;
  }

  > b.ok {
    color: #7ddc8c;
  }

  > b.over {
    color: #f0b35c;
  }
`

const Rows = styled.div`
  display: flex;
  flex-direction: column;
`

const rowBase = css`
  display: flex;
  gap: 0.625rem;
  align-items: center;
  padding: 0.625rem 0;
  border-top: 1px solid ${({ theme }) => theme.dividerColor};

  .main {
    display: flex;
    flex: 1;
    flex-wrap: wrap;
    gap: 0.125rem 0.5rem;
    align-items: baseline;
    min-width: 0;
  }

  .code {
    color: ${({ theme }) => theme.primary};
    font-weight: 600;
    font-size: 0.875rem;
    white-space: nowrap;
  }

  .title {
    flex: 1 1 10rem;
    min-width: 0;
    overflow: hidden;
    font-size: 0.875rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .meta {
    display: flex;
    flex-basis: 100%;
    flex-wrap: wrap;
    gap: 0.25rem;
    margin-top: 0.25rem;
  }
`

const EntryRow = styled.div`
  ${rowBase}
  flex-wrap: wrap;

  .tick {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    width: 1.75rem;
    height: 1.75rem;
    padding: 0;
    color: #7ddc8c;
    background: none;
    border: 0;
    cursor: pointer;
  }

  .ring {
    width: 1.125rem;
    height: 1.125rem;
    border: 2px solid ${({ theme }) => theme.textColorInactive};
    border-radius: 50%;
  }

  .main {
    flex: 1 1 14rem;
  }

  .title {
    opacity: ${({ $done }) => ($done ? 0.75 : 1)};
  }

  .ctl {
    display: flex;
    gap: 0.375rem;
    align-items: center;
    margin-left: auto;
  }

  .ctl .ant-input-number {
    width: 3.75rem;
  }

  .del {
    display: flex;
    padding: 0.25rem;
    color: ${({ theme }) => theme.textColorInactive};
    background: none;
    border: 0;
    cursor: pointer;
  }

  .del:hover {
    color: #f08a7e;
  }

  @media (max-width: 640px) {
    .ctl {
      width: 100%;
      padding-left: 2.375rem;
    }
  }
`

const OptRow = styled.div`
  ${rowBase}
  opacity: ${({ $off }) => ($off ? 0.6 : 1)};

  .act {
    display: flex;
    flex: none;
    gap: 0.375rem;
  }

  .act button:not(.status) {
    padding: 0.3rem 0.75rem;
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    font-size: 0.75rem;
    white-space: nowrap;
    background: ${({ theme }) => theme.primary};
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }

  .act button.ghost:not(.status) {
    color: ${({ theme }) => theme.textColor};
    font-weight: 400;
    background: ${({ theme }) => theme.darksecondary};
  }
`

const Tag = styled.span`
  padding: 0.05rem 0.45rem;
  color: ${({ $c, theme }) => $c || theme.textColorInactive};
  font-size: 0.6875rem;
  white-space: nowrap;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 999px;
`

const Status = styled.span`
  display: inline-grid;
  padding: 0.25rem 0.6rem;
  color: ${({ $done }) => ($done ? '#7ddc8c' : '#8fb8ff')};
  font-size: 0.75rem;
  white-space: nowrap;
  background: ${({ theme }) => theme.darksecondary};
  border: 1px solid transparent;
  border-radius: 999px;
  cursor: pointer;

  > span {
    grid-area: 1 / 1;
    text-align: center;
  }

  .undo {
    visibility: hidden;
    color: #f08a7e;
  }

  &:hover,
  &:focus-visible {
    border-color: rgb(240 138 126 / 45%);
  }

  &:hover .lbl,
  &:focus-visible .lbl {
    visibility: hidden;
  }

  &:hover .undo,
  &:focus-visible .undo {
    visibility: visible;
  }
`

const Pill = styled.span`
  padding: 0.15rem 0.6rem;
  color: ${({ $ok, $plan, theme }) => ($ok ? '#7ddc8c' : $plan ? '#8fb8ff' : theme.textColorInactive)};
  font-weight: 600;
  font-size: 0.8125rem;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 999px;
`

const ConcGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.5rem;

  @media (min-width: 900px) {
    grid-template-columns: repeat(4, 1fr);
  }

  button {
    padding: 0.75rem;
    color: ${({ theme }) => theme.textColor};
    text-align: left;
    background: ${({ theme }) => theme.darksecondary};
    border: 1px solid transparent;
    border-radius: 0.75rem;
    cursor: pointer;
  }

  button.on {
    border-color: ${({ theme }) => theme.primary};
    box-shadow: 0 0 0 1px ${({ theme }) => theme.primary} inset;
  }

  b {
    display: block;
    font-size: 0.875rem;
  }

  small {
    display: block;
    margin-top: 0.25rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    line-height: 1.35;
  }
`

const More = styled.button`
  width: 100%;
  margin-top: 0.5rem;
  padding: 0.5rem;
  color: ${({ theme }) => theme.primary};
  font-size: 0.8125rem;
  background: ${({ theme }) => theme.darksecondary};
  border: 0;
  border-radius: 0.625rem;
  cursor: pointer;
`

const ActBtn = styled.button`
  display: inline-flex;
  gap: 0.375rem;
  align-items: center;
  padding: 0.4rem 0.9rem;
  color: ${({ theme }) => theme.textColor};
  font-size: 0.8125rem;
  background: ${({ theme }) => theme.secondary};
  border: 0;
  border-radius: 999px;
  cursor: pointer;
`

const SheetBox = styled(Card)`
  h2 {
    margin: 0 0 0.25rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 1.25rem;
  }

  .sub {
    margin: 0 0 1rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  .sub b {
    color: ${({ theme }) => theme.textColor};
  }

  h4 {
    margin: 1rem 0 0.375rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.875rem;
  }

  h4 span {
    margin-left: 0.5rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-weight: 400;
  }

  table {
    width: 100%;
    font-size: 0.8125rem;
    border-collapse: collapse;
  }

  td {
    padding: 0.3rem 0.5rem 0.3rem 0;
    vertical-align: top;
    border-top: 1px solid ${({ theme }) => theme.dividerColor};
  }

  td.c {
    width: 5.5rem;
    font-weight: 600;
    white-space: nowrap;
  }

  td.n {
    width: 3rem;
    text-align: right;
  }

  ul {
    margin: 0;
    padding-left: 1.125rem;
    font-size: 0.8125rem;
  }
`
