import { Calendar, ChartBar, Check, ExclamationCircle, Plus, X } from '@styled-icons/heroicons-outline'
import { Drawer, Select, Switch } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { useDispatch, useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import styled, { createGlobalStyle } from 'styled-components/macro'

import { analyse } from 'components/CME/cmeLogic'
import { PageContainer, toast } from 'components/shared'
import { meanColor } from 'components/shared/GradeStrip'
import { API } from 'config/api'
import { clashText, DRAFT, openGrades, PLAN_PREFS, useLocal } from 'config/localStore'
import { CME_DEFAULT, CME_KEY, CONCENTRATIONS } from 'data/cme'
import { coursePageUrl } from 'helpers'
import { useCourseColors, useResponsive } from 'hooks'
import { selectAllTimetable, updateTimetable } from 'store/userSlice'

import WeekGrid from './WeekGrid'

const PREFS = { interests: [], mode: 'interest', dept: null, sort: 'best', level: 'ug', max: null, half: false, slot: null, fits: true, cme: true }
const FEW = 4
const hours = (m) => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ''}`
const EMPTY = []

const PlanContainer = () => {
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { isMobile } = useResponsive()
  const mine = useSelector(selectAllTimetable)
  const [rawPrefs, setPrefs] = useLocal(PLAN_PREFS, PREFS)
  const prefs = { ...PREFS, ...rawPrefs }
  const patch = (p) => setPrefs((cur) => ({ ...PREFS, ...cur, ...p }))
  const [draft, setDraft] = useLocal(DRAFT, EMPTY)
  const [cmeRaw] = useLocal(CME_KEY, null)
  const [meta, setMeta] = useState(null)
  const [groups, setGroups] = useState(null)
  const [week, setWeek] = useState({ entries: [], clashes: [] })
  const [open, setOpen] = useState({})
  const [sheet, setSheet] = useState(false)
  const [saving, setSaving] = useState(false)
  const [undo, setUndo] = useState(null)
  const [q, setQ] = useState('')
  const [found, setFound] = useState([])

  // CME students: skip done courses, favour unfinished baskets and the chosen concentration
  const cme = useMemo(() => {
    if (!cmeRaw || !(cmeRaw.courses?.length || cmeRaw.conc)) return null
    const st = { ...CME_DEFAULT, ...cmeRaw }
    const a = analyse(st)
    return {
      done: st.courses.filter((c) => c.done).map((c) => c.code),
      baskets: a.baskets.filter((b) => !b.complete).map((b) => b.id),
      left: a.baskets.filter((b) => !b.complete).map((b) => b.short),
      conc: CONCENTRATIONS.find((c) => c.id === st.conc)?.depts || [],
    }
  }, [cmeRaw])
  const useCme = !!cme && prefs.cme

  useEffect(() => { API.meta.filters().then(setMeta).catch(() => {}) }, [])

  const draftKey = draft.join(',')
  const mineKey = mine.join(',')
  useEffect(() => {
    let live = true
    API.plan.week({ draft }).then((w) => live && setWeek(w)).catch(() => {})
    return () => { live = false }
  }, [draftKey, mineKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const byDept = prefs.mode === 'dept'
  const request = JSON.stringify({
    interests: byDept ? [] : prefs.interests, dept: byDept ? prefs.dept : null, sort: prefs.sort, level: prefs.level, max: prefs.max, half: prefs.half, slot: prefs.slot, fits: prefs.fits,
    draft, exclude: useCme ? cme.done : [], baskets: useCme ? cme.baskets : [], conc: useCme ? cme.conc : [],
  })
  useEffect(() => {
    let live = true
    API.plan.recommend(JSON.parse(request)).then((g) => live && setGroups(g)).catch(() => live && setGroups([]))
    return () => { live = false }
  }, [request, mineKey])

  useEffect(() => {
    if (q.trim().length < 2) { setFound([]); return undefined }
    let live = true
    const t = setTimeout(() => {
      API.courses.list({ params: { q: q.trim(), page_size: 12 } }).then((r) => live && setFound(r.results || [])).catch(() => {})
    }, 150)
    return () => { live = false; clearTimeout(t) }
  }, [q])

  const drafts = week.entries.filter((e) => e.draft)
  const colorOf = useCourseColors(week.entries.map((e) => e.code))
  const credits = week.entries.reduce((s, e) => s + e.credits, 0)
  const draftCredits = drafts.reduce((s, e) => s + e.credits, 0)

  const tryCourse = (c) => {
    setUndo(null)
    if (drafts.some((d) => d.code === c.code)) { setDraft(draft.filter((id) => id !== drafts.find((d) => d.code === c.code).id)); return }
    setDraft([...draft, c.id])
    if (c.clashes?.length) toast({ status: 'warning', content: `${c.code} clashes with ${clashText(c.clashes)}` })
  }
  const trySearch = async (code) => {
    setQ('')
    if (week.entries.some((e) => e.code === code)) { toast({ status: 'info', content: `${code} is already in your week` }); return }
    const c = found.find((x) => x.code === code)
    const tt = c?.semester?.[0]?.timetable || []
    if (!tt.length) return
    // the division with the fewest clashes, main divisions first
    const ids = tt.filter((t) => !t.division.startsWith('M (')).concat(tt.filter((t) => t.division.startsWith('M ('))).map((t) => t.id)
    const plan = await API.plan.week({ draft: [...draft, ids[0]] })
    const e = plan.entries.find((x) => x.code === code)
    const best = ids.map((id) => e.options.find((o) => o.id === id)).reduce((x, y) => (y.clashes.length < x.clashes.length ? y : x))
    setUndo(null)
    setDraft([...draft, best.id])
    if (best.clashes.length) toast({ status: 'warning', content: `${code} clashes with ${best.clashes.join(', ')}` })
  }
  const save = async () => {
    setSaving(true)
    try {
      for (const d of drafts) { // eslint-disable-line no-restricted-syntax
        await API.profile.timetable.add({ id: d.id }) // eslint-disable-line no-await-in-loop
        if (!mine.includes(d.id)) dispatch(updateTimetable(d.id))
      }
      setDraft([])
      setSheet(false)
      toast({ status: 'success', content: `Saved ${drafts.map((d) => d.code).join(', ')} to your timetable` })
    } catch (e) {
      toast({ status: 'error', content: 'Could not save the draft. Try again.' })
    }
    setSaving(false)
  }
  const discard = () => { setUndo(draft); setDraft([]) }

  const title = (g) => {
    if (g.key === 'baskets') return 'Finish your CME baskets'
    if (g.key.startsWith('dept:')) return meta?.departments.find((d) => d.slug === g.key.slice(5))?.name || 'Department'
    return g.key.slice(4)
  }
  const suggestions = (meta?.domains || []).filter((d) => !prefs.interests.includes(d.name))
  const start = !byDept && !prefs.interests.length

  const pane = (
    <Pane>
      <PaneHead>
        <div>
          <h3>Your week</h3>
          <small>
            <b>{credits}</b> credits{draftCredits > 0 && <em> · {draftCredits} in draft</em>}
          </small>
        </div>
        <Link to="/timetable/week">Open timetable</Link>
      </PaneHead>
      <Select
        showSearch value={null} searchValue={q} onSearch={setQ} onSelect={trySearch} filterOption={false} placeholder="Try any course: code or title"
        notFoundContent={q.trim().length < 2 ? 'Type at least 2 characters' : 'No match this Spring'} dropdownClassName="cf-plan-dropdown" className="wide"
        options={found.map((c) => ({ value: c.code, label: `${c.code} · ${c.title}` }))}
      />
      {drafts.length > 0 && (
        <Drafts>
          {drafts.map((d) => (
            <li key={d.code}>
              <i style={{ borderColor: colorOf(d.code) }} />
              <Link to={coursePageUrl(d.code, d.title)}>{d.code}</Link>
              <span title={d.title}>{d.title}</span>
              {d.options.length > 1 && (
                <Select
                  size="small" value={d.id} dropdownMatchSelectWidth={false} dropdownClassName="cf-plan-dropdown" aria-label={`Division of ${d.code}`}
                  onChange={(id) => setDraft(draft.map((x) => (x === d.id ? id : x)))}
                  options={d.options.map((o) => ({ value: o.id, label: `${o.division}${o.clashes.length ? ' (clash)' : ''}` }))}
                />
              )}
              <button type="button" aria-label={`Remove ${d.code} from draft`} onClick={() => tryCourse(d)}><X size="16" /></button>
            </li>
          ))}
        </Drafts>
      )}
      {week.clashes.length > 0 && (
        <Clash role="status">
          <ExclamationCircle size="18" />
          <div>
            {Object.entries(week.clashes.reduce((m, c) => { (m[c.codes.join(' and ')] ??= []).push(`${c.day} ${c.start}–${c.end}`); return m }, {})).map(([k, t]) => (
              <p key={k}><b>{k}</b> clash on {t.join(' and ')}</p>
            ))}
          </div>
        </Clash>
      )}
      <WeekGrid entries={week.entries} colorOf={colorOf} onOpen={(e) => navigate(coursePageUrl(e.code, e.title))} hour={isMobile ? 38 : 34} />
      {drafts.length > 0 ? (
        <PaneActions>
          <button type="button" className="ghost" onClick={discard}>Discard draft</button>
          <button type="button" disabled={saving} onClick={save}>Save {drafts.length} to timetable</button>
        </PaneActions>
      ) : (
        <Hint>
          {undo?.length ? <>Draft discarded. <button type="button" onClick={() => { setDraft(undo); setUndo(null) }}>Undo</button></> : 'Tap “Try” on a course to see it here first. Nothing is saved until you say so.'}
        </Hint>
      )}
    </Pane>
  )

  return (
    <PageContainer disable={['aside']}>
      <Helmet><title>Plan - Course Finder</title></Helmet>
      <DropStyle />
      <Page>
        <Left>
          <header>
            <h1>Plan your semester</h1>
            <p>Pick what interests you and try courses in your week before saving.</p>
          </header>

          <Card>
            <Seg>
              <button type="button" className={byDept ? '' : 'on'} onClick={() => patch({ mode: 'interest' })}>By interest</button>
              <button type="button" className={byDept ? 'on' : ''} onClick={() => patch({ mode: 'dept' })}>By department</button>
            </Seg>
            {byDept ? (
              <Select showSearch className="wide" optionFilterProp="label" placeholder="Choose a department" value={prefs.dept} onChange={(v) => patch({ dept: v })} dropdownClassName="cf-plan-dropdown" options={(meta?.departments || []).map((d) => ({ value: d.slug, label: d.name }))} />
            ) : (
              <>
                <Select
                  mode="tags" className="wide" placeholder="Pick topics, or type your own and press Enter" value={prefs.interests} dropdownClassName="cf-plan-dropdown"
                  onChange={(v) => patch({ interests: [...new Set(v.map((x) => x.trim().slice(0, 60)).filter(Boolean))].slice(0, 10) })}
                  options={(meta?.domains || []).map((d) => ({ value: d.name, label: d.name }))}
                />
                {start && (
                  <Topics>
                    {suggestions.map((d) => (
                      <button key={d.slug} type="button" onClick={() => patch({ interests: [...prefs.interests, d.name] })}><Plus size="13" /> {d.name}</button>
                    ))}
                  </Topics>
                )}
              </>
            )}
          </Card>

          <Tools>
            <Select value={prefs.sort} onChange={(v) => patch({ sort: v })} dropdownMatchSelectWidth={false} dropdownClassName="cf-plan-dropdown" aria-label="Sort" options={[{ value: 'best', label: 'Best match' }, { value: 'grade', label: 'Highest average grade' }, { value: 'time', label: 'Least time in class' }]} />
            <Select value={prefs.level} onChange={(v) => patch({ level: v })} dropdownMatchSelectWidth={false} dropdownClassName="cf-plan-dropdown" aria-label="Level" options={[{ value: 'ug', label: 'UG courses' }, { value: 'all', label: 'UG and PG' }]} />
            <Select value={prefs.max ?? 0} onChange={(v) => patch({ max: v || null })} dropdownMatchSelectWidth={false} dropdownClassName="cf-plan-dropdown" aria-label="Credits" options={[{ value: 0, label: 'Any credits' }, { value: 3, label: 'Up to 3 credits' }, { value: 4, label: 'Up to 4 credits' }, { value: 6, label: 'Up to 6 credits' }]} />
            <Select allowClear value={prefs.slot ?? undefined} placeholder="Any slot" onChange={(v) => patch({ slot: v || null })} dropdownMatchSelectWidth={false} dropdownClassName="cf-plan-dropdown" aria-label="Slot" options={(meta?.slots || []).map((s) => ({ value: s.slot, label: /^\d+$/.test(s.slot) ? `Slot ${s.slot}` : s.slot }))} />
            <label><Switch size="small" checked={prefs.fits} onChange={(v) => patch({ fits: v })} /> Only what fits my week</label>
            <label><Switch size="small" checked={prefs.half} onChange={(v) => patch({ half: v })} /> Half-semester</label>
            {cme && <label><Switch size="small" checked={prefs.cme} onChange={(v) => patch({ cme: v })} /> Use my CME plan</label>}
          </Tools>

          {groups?.map((g) => {
            const all = open[g.key]
            const list = isMobile || all ? g.courses : g.courses.slice(0, FEW)
            return (
              <Group key={g.key} aria-label={title(g)}>
                <GroupHead>
                  <div>
                    <h2>{title(g)}</h2>
                    <small>
                      {g.key === 'baskets' ? `Still short: ${cme?.left.join(', ')}` : `${g.total} course${g.total === 1 ? '' : 's'}`}
                      {g.hidden > 0 && ` · ${g.hidden} hidden, they clash`}
                    </small>
                  </div>
                  {!isMobile && g.courses.length > FEW && <button type="button" aria-expanded={!!all} onClick={() => setOpen({ ...open, [g.key]: !all })}>{all ? 'Show less' : `See ${g.courses.length === g.total ? 'all' : 'top'} ${g.courses.length}`}</button>}
                </GroupHead>
                {!g.courses.length && <Muted>{g.hidden ? 'Everything here clashes with your week. Turn off “Only what fits my week” to see them.' : 'No course matches these filters.'}</Muted>}
                <Cards>
                  {list.map((c) => {
                    const inDraft = drafts.some((d) => d.code === c.code)
                    return (
                      <Item key={c.code} $on={inDraft}>
                        <Link to={coursePageUrl(c.code, c.title)}>
                          <b>{c.code}</b>
                          <span>{c.title}</span>
                        </Link>
                        <p>{c.when}</p>
                        <p className="prof" title={c.instructors}>{c.instructors || 'Instructor not listed'}</p>
                        <Tags>
                          <i>{c.credits} cr</i>
                          <i>{hours(c.minutes)}/week</i>
                          {c.basket && <i className="cme">{c.basket.replace(' & Social Sciences', '').replace(' & Rural Studies', ' & Rural')} basket</i>}
                          {!c.basket && c.conc && <i className="cme">Your concentration</i>}
                          {c.half && <i className="warn">Half sem</i>}
                          {c.minor && <i className="warn" title="The only division is for minor students">Minor division</i>}
                          {c.consent && <i className="warn">Consent</i>}
                          {c.prereq && <i title={c.prereq}>Prereq: {c.prereq}</i>}
                          {c.spring && <i className="info" title="Has only run in Spring, so not expected next Autumn">Spring only</i>}
                        </Tags>
                        {c.clashes.length > 0 && !inDraft && <p className="bad">Clashes with {clashText(c.clashes)}</p>}
                        <div className="foot">
                          <button type="button" className="ghost" disabled={!c.grade} onClick={() => openGrades({ ...c, instructors: c.instructors.split(', ') })}>
                            <ChartBar size="15" /> {c.grade ? <><b style={{ color: meanColor(c.grade.mean) }}>{c.grade.mean.toFixed(2)}</b> avg</> : 'No grades yet'}
                          </button>
                          <button type="button" aria-pressed={inDraft} className={inDraft ? 'in' : ''} onClick={() => tryCourse(c)}>
                            {inDraft ? <><Check size="15" /> In draft</> : <><Plus size="15" /> Try</>}
                          </button>
                        </div>
                      </Item>
                    )
                  })}
                </Cards>
              </Group>
            )
          })}
          {!cme && <Muted>CME student? <Link to="/cme?tab=courses">Add your completed courses</Link> and picks here will skip them and favour your unfinished baskets.</Muted>}
        </Left>
        {!isMobile && <Side>{pane}</Side>}
      </Page>

      {isMobile && (
        <>
          <Spacer />
          <Bar type="button" onClick={() => setSheet(true)}>
            <Calendar size="18" />
            <span>{drafts.length ? `${drafts.length} in draft` : 'Your week'} · {credits} cr{week.clashes.length > 0 && <em> · clash</em>}</span>
            <b>View week</b>
          </Bar>
          <Drawer placement="bottom" visible={sheet} onClose={() => setSheet(false)} height="88vh" closable={false} className="cf-plan-sheet">
            <Close type="button" aria-label="Close" onClick={() => setSheet(false)}><X size="20" /></Close>
            {pane}
          </Drawer>
        </>
      )}
    </PageContainer>
  )
}

export default PlanContainer

const DropStyle = createGlobalStyle`
  .cf-plan-dropdown {
    padding: 0.375rem !important;
    font-size: 0.875rem !important;
    background: ${({ theme }) => theme.secondary};
    border: 1px solid ${({ theme }) => theme.dividerColor};
    border-radius: 0.75rem;
  }

  .cf-plan-dropdown .ant-select-item {
    color: ${({ theme }) => theme.textColor};
    border-radius: 0.5rem;
  }

  .cf-plan-dropdown .ant-select-item-option-active:not(.ant-select-item-option-selected) {
    background: ${({ theme }) => theme.darksecondary};
  }

  .cf-plan-dropdown .ant-select-item-option-selected {
    color: ${({ theme }) => theme.darksecondary} !important;
    background: ${({ theme }) => theme.primary} !important;
  }

  .cf-plan-dropdown .ant-select-item-option-selected .ant-select-item-option-state {
    color: ${({ theme }) => theme.darksecondary};
  }

  .cf-plan-dropdown .ant-select-item-empty {
    color: ${({ theme }) => theme.textColorInactive};
  }

  .cf-plan-sheet .ant-drawer-content {
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 1.25rem 1.25rem 0 0;
  }

  .cf-plan-sheet .ant-drawer-body {
    padding: 1rem 0.875rem calc(1rem + env(safe-area-inset-bottom));
  }

  .cf-plan-sheet .ant-select,
  .cf-plan-page .ant-select {
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
  }

  .cf-plan-sheet .ant-select .ant-select-selector,
  .cf-plan-page .ant-select .ant-select-selector {
    background: ${({ theme }) => theme.secondary} !important;
    border: 1px solid ${({ theme }) => theme.dividerColor} !important;
    border-radius: 0.625rem !important;
  }

  .cf-plan-page .ant-switch-checked {
    background: ${({ theme }) => theme.logo ?? '#7a6bd6'};
  }

  .cf-plan-sheet .wide,
  .cf-plan-page .wide {
    width: 100%;
  }

  .cf-plan-page .ant-select-selection-item,
  .cf-plan-sheet .ant-select-selection-item,
  .cf-plan-page .ant-select-selection-search-input,
  .cf-plan-sheet .ant-select-selection-search-input {
    color: ${({ theme }) => theme.textColor};
  }

  .cf-plan-page .ant-select-multiple .ant-select-selection-item {
    background: ${({ theme }) => theme.darksecondary};
    border: 1px solid ${({ theme }) => theme.primary};
    border-radius: 999px;
  }

  .cf-plan-page .ant-select-selection-item-remove,
  .cf-plan-page .ant-select-arrow,
  .cf-plan-page .ant-select-clear,
  .cf-plan-sheet .ant-select-arrow {
    color: ${({ theme }) => theme.textColorInactive};
    background: transparent;
  }

  .cf-plan-page .ant-select-selection-placeholder,
  .cf-plan-sheet .ant-select-selection-placeholder {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Page = styled.main.attrs({ className: 'cf-plan-page' })`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 1.5rem;
  padding: 1.25rem 0.25rem 1rem;
  color: ${({ theme }) => theme.textColor};

  @media (min-width: 992px) {
    grid-template-columns: minmax(0, 1fr) minmax(20rem, 26rem);
    padding: 1.25rem 0.5rem 2rem;
  }
`

const Left = styled.div`
  min-width: 0;

  h1 {
    margin: 0 0 0.25rem;
    color: ${({ theme }) => theme.textColor};
    font-weight: 700;
    font-size: 1.75rem;
  }

  header p {
    margin: 0 0 1rem;
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Card = styled.section`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 1rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.875rem;

  .ant-select .ant-select-selector {
    background: ${({ theme }) => theme.darksecondary} !important;
  }
`

const Seg = styled.div`
  display: inline-flex;
  padding: 0.1875rem;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 999px;

  button {
    height: 2rem;
    padding: 0 0.9rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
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

const Topics = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;

  button {
    display: inline-flex;
    gap: 0.25rem;
    align-items: center;
    height: 2rem;
    padding: 0 0.75rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
    background: ${({ theme }) => theme.darksecondary};
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }
`

const Tools = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  align-items: center;
  margin: 0.875rem 0 0.25rem;

  label {
    display: inline-flex;
    gap: 0.5rem;
    align-items: center;
    min-height: 2rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
    cursor: pointer;
  }
`

const Group = styled.section`
  margin-top: 1.25rem;
`

const GroupHead = styled.div`
  display: flex;
  gap: 1rem;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 0.625rem;

  h2 {
    margin: 0;
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
    font-size: 1.0625rem;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }

  button {
    flex: none;
    padding: 0;
    color: ${({ theme }) => theme.primary};
    font-size: 0.8125rem;
    background: none;
    border: 0;
    cursor: pointer;
  }
`

const Cards = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
  gap: 0.625rem;

  @media (max-width: 991px) {
    grid-auto-columns: min(82%, 19rem);
    grid-auto-flow: column;
    grid-template-columns: none;
    margin: 0 -1rem;
    padding: 0 1rem 0.25rem;
    overflow-x: auto;
    scroll-padding: 0 1rem;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }
`

const Item = styled.article`
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  padding: 0.875rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.875rem;
  box-shadow: ${({ $on, theme }) => ($on ? `inset 0 0 0 1.5px ${theme.primary}` : 'none')};
  scroll-snap-align: start;

  > a {
    color: ${({ theme }) => theme.textColor};
    font-size: 0.9375rem;
    line-height: 1.35;
  }

  > a b {
    margin-right: 0.5rem;
    color: ${({ theme }) => theme.primary};
  }

  p {
    margin: 0;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  .prof {
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .bad {
    color: #f08a7e;
  }

  .foot {
    display: flex;
    gap: 0.5rem;
    justify-content: space-between;
    margin-top: auto;
    padding-top: 0.5rem;
  }

  .foot button {
    display: inline-flex;
    gap: 0.3rem;
    align-items: center;
    height: 2.125rem;
    padding: 0 0.875rem;
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    font-size: 0.8125rem;
    background: ${({ theme }) => theme.primary};
    border: 1px solid ${({ theme }) => theme.primary};
    border-radius: 0.5rem;
    cursor: pointer;
  }

  .foot button.in {
    color: ${({ theme }) => theme.textColor};
    background: transparent;
  }

  .foot button.ghost {
    color: ${({ theme }) => theme.textColor};
    font-weight: 400;
    background: ${({ theme }) => theme.darksecondary};
    border-color: transparent;
  }

  .foot button:disabled {
    opacity: 0.6;
    cursor: default;
  }
`

const Tags = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem;
  margin-top: 0.125rem;

  i {
    max-width: 100%;
    padding: 0.05rem 0.5rem;
    overflow: hidden;
    color: ${({ theme }) => theme.textColorInactive};
    font-style: normal;
    font-size: 0.75rem;
    white-space: nowrap;
    text-overflow: ellipsis;
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 999px;
  }

  .cme {
    color: #5fd4c7;
  }

  .warn {
    color: #f0b35c;
  }

  .info {
    color: #8fb8ff;
  }
`

const Side = styled.aside`
  position: sticky;
  top: 4rem;
  align-self: start;
  max-height: calc(100vh - 5rem);
  padding: 1rem;
  overflow-y: auto;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.875rem;

  .ant-select .ant-select-selector {
    background: ${({ theme }) => theme.darksecondary} !important;
  }
`

const Pane = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  color: ${({ theme }) => theme.textColor};
`

const PaneHead = styled.div`
  display: flex;
  align-items: flex-start;
  justify-content: space-between;

  h3 {
    margin: 0;
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
    font-size: 1.0625rem;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  em {
    color: ${({ theme }) => theme.primary};
    font-style: normal;
  }

  a {
    color: ${({ theme }) => theme.primary};
    font-size: 0.8125rem;
  }

  @media (max-width: 991px) {
    padding-right: 2.5rem;
  }
`

const Drafts = styled.ul`
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.25rem;
  margin: 0;
  padding: 0;
  list-style: none;

  li {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    font-size: 0.8125rem;
  }

  i {
    flex: none;
    width: 0.75rem;
    height: 0.75rem;
    border: 2px dashed;
    border-radius: 3px;
  }

  a {
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
  }

  li > span {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: ${({ theme }) => theme.textColorInactive};
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  button {
    display: flex;
    padding: 0.375rem;
    color: ${({ theme }) => theme.textColorInactive};
    background: none;
    border: 0;
    cursor: pointer;
  }
`

const Clash = styled.div`
  display: flex;
  gap: 0.5rem;
  padding: 0.5rem 0.75rem;
  color: ${({ theme }) => theme.textColor};
  font-size: 0.8125rem;
  background: rgb(255 90 82 / 14%);
  border-radius: 0.625rem;

  svg {
    flex: none;
    color: #ff8a83;
  }

  p {
    margin: 0;
  }
`

const PaneActions = styled.div`
  display: flex;
  gap: 0.5rem;

  button {
    flex: 1;
    height: 2.5rem;
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    font-size: 0.8125rem;
    background: ${({ theme }) => theme.primary};
    border: 1px solid ${({ theme }) => theme.primary};
    border-radius: 0.625rem;
    cursor: pointer;
  }

  button.ghost {
    color: ${({ theme }) => theme.textColor};
    font-weight: 400;
    background: transparent;
  }
`

const Hint = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;

  button {
    padding: 0;
    color: ${({ theme }) => theme.primary};
    background: none;
    border: 0;
    cursor: pointer;
  }
`

const Muted = styled.p`
  margin: 0.5rem 0;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;
`

const Spacer = styled.div`
  height: 3.5rem;
`

const Bar = styled.button`
  position: fixed;
  right: 0.75rem;
  bottom: calc(4.375rem + env(safe-area-inset-bottom));
  left: 0.75rem;
  z-index: 90;
  display: flex;
  gap: 0.5rem;
  align-items: center;
  height: 3rem;
  padding: 0 1rem;
  color: ${({ theme }) => theme.darksecondary};
  font-size: 0.875rem;
  background: ${({ theme }) => theme.primary};
  border: 0;
  border-radius: 0.875rem;
  box-shadow: 0 4px 16px rgb(0 0 0 / 45%);

  span {
    flex: 1;
    text-align: left;
  }

  em {
    color: #a3201a;
    font-weight: 600;
    font-style: normal;
  }
`

const Close = styled.button`
  position: absolute;
  top: 0.75rem;
  right: 0.75rem;
  z-index: 2;
  display: flex;
  padding: 0.5rem;
  color: ${({ theme }) => theme.textColor};
  background: none;
  border: 0;
`
