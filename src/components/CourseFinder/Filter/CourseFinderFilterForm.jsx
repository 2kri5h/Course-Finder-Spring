import { InformationCircle } from '@styled-icons/heroicons-outline'
import { Select, Switch, Tooltip } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import styled from 'styled-components/macro'

import { Slider } from 'components/shared'
import { API } from 'config/api'
import { BASKETS } from 'data/cme'

export const filterKeys = [
  'p', 'semester', 'department', 'domain', 'prof', 'slots', 'free_days', 'no_8am', 'no_late',
  'avoid_slot_clash', 'avoid_slots', 'level', 'type', 'credits_min', 'credits_max', 'minor', 'halfsem', 'timed', 'tags',
  'min_grade', 'graded', 'no_consent', 'no_prereq', 'offered', 'cme',
]

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri']
export const OFFERED = [
  ['spring', 'Spring only', 'Only ever run in Spring — miss it now and wait a year'],
  ['both', 'Both semesters', 'Has run in Autumn and Spring'],
  ['autumn', 'Usually Autumn', 'Previously only in Autumn — rare chance this Spring'],
  ['new', 'New / no record', 'No grading record since 2022'],
]
const CREDIT_MARKS = { 2: '<3', 3: '3', 4: '4', 5: '5', 6: '6', 7: '7', 8: '8', 9: '>8' }

let metaCache = null
export const useFilterMeta = () => {
  const [meta, setMeta] = useState(metaCache)
  useEffect(() => {
    if (metaCache) return
    API.meta.filters().then((m) => { metaCache = m; setMeta(m) }).catch(() => {})
  }, [])
  return meta
}

// read & write filters straight from the URL so every view is shareable
export const useFilters = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const qs = useMemo(() => new URLSearchParams(location.search), [location.search])
  const get = (k) => qs.get(k)
  const list = (k) => (qs.get(k) ? qs.get(k).split(',') : [])
  const set = (changes) => {
    const next = new URLSearchParams(window.location.search)
    Object.entries(changes).forEach(([k, v]) => {
      if (v === undefined || v === null || v === '' || v === false || (Array.isArray(v) && !v.length)) next.delete(k)
      else next.set(k, Array.isArray(v) ? v.join(',') : String(v))
    })
    if (!('p' in changes)) next.delete('p')
    navigate({ pathname: location.pathname, search: next.toString() }, { replace: true })
  }
  const toggleIn = (k, v) => {
    const cur = list(k)
    set({ [k]: cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v] })
  }
  const clearAll = () => set(Object.fromEntries(filterKeys.map((k) => [k, null])))
  return { get, list, set, toggleIn, clearAll }
}

const Section = ({ title, hint, onClear, active, children }) => (
  <Sec>
    <SecHead>
      <span>
        {title}
        {hint && (
          <Tooltip title={hint}>
            <InformationCircle size="14" style={{ marginLeft: 6, opacity: 0.7, cursor: 'help' }} />
          </Tooltip>
        )}
      </span>
      {active && onClear && (
        <ClearBtn type="button" onClick={onClear}>
          Clear
        </ClearBtn>
      )}
    </SecHead>
    {children}
  </Sec>
)

const ToggleRow = ({ label, hint, checked, onChange }) => (
  <Row>
    <span>
      {label}
      {hint && <small>{hint}</small>}
    </span>
    <Switch size="small" checked={checked} onChange={onChange} />
  </Row>
)

const getPopup = (trigger) => trigger?.closest?.('#course-filter-root') || document.body

const CourseFinderFilterForm = () => {
  const f = useFilters()
  const meta = useFilterMeta()

  const deps = f.list('department')
  const doms = f.list('domain')
  const profs = f.list('prof')
  const slots = f.list('slots')
  const free = f.list('free_days')
  const levels = f.list('level')
  const types = f.list('type')
  const sems = f.list('semester')
  const cmin = parseInt(f.get('credits_min') ?? 2, 10)
  const cmax = parseInt(f.get('credits_max') ?? 9, 10)

  const deptOptions = (meta?.departments ?? []).map((d) => ({ label: `${d.name} (${d.count})`, value: d.slug }))
  const profOptions = (meta?.instructors ?? []).map((p) => ({ label: `${p.name} (${p.count})`, value: p.name }))

  return (
    <Root id="course-filter-root">
      <Section title="Usually offered" hint="From when the course actually ran, Autumn 2022 – Autumn 2026" active={f.list('offered').length > 0} onClear={() => f.set({ offered: null })}>
        <Pills>
          {OFFERED.map(([v, l, h]) => (
            <Tooltip key={v} title={h}>
              <Pill type="button" $on={f.list('offered').includes(v)} onClick={() => f.toggleIn('offered', v)}>
                {l} {meta?.offered?.[v] != null && <i>{meta.offered[v]}</i>}
              </Pill>
            </Tooltip>
          ))}
        </Pills>
      </Section>

      <Section title="CME foundation" hint="Basket courses from the CME 2026 structure — 6 credits needed from each" active={f.list('cme').length > 0} onClear={() => f.set({ cme: null })}>
        <Pills>
          {[...BASKETS, { id: 'env_studies', short: 'ES250 / HS250' }].map((b) => (
            <Pill key={b.id} type="button" $on={f.list('cme').includes(b.id)} onClick={() => f.toggleIn('cme', b.id)}>
              {b.short} {meta?.cme?.[b.id] != null && <i>{meta.cme[b.id]}</i>}
            </Pill>
          ))}
        </Pills>
      </Section>

      <Section title="Department" active={deps.length > 0} onClear={() => f.set({ department: null })}>
        <Select mode="multiple" value={deps} options={deptOptions} onChange={(v) => f.set({ department: v })} placeholder="Any department" optionFilterProp="label" getPopupContainer={getPopup} dropdownClassName="cf-dark-dropdown" showArrow style={{ width: '100%' }} maxTagCount="responsive" />
      </Section>

      <Section title="Topic / domain" hint="Grouped from course titles and descriptions — a course can be in several" active={doms.length > 0} onClear={() => f.set({ domain: null })}>
        <Pills>
          {(meta?.domains ?? []).map((d) => (
            <Pill key={d.slug} type="button" $on={doms.includes(d.slug)} onClick={() => f.toggleIn('domain', d.slug)}>
              {d.name} <i>{d.count}</i>
            </Pill>
          ))}
        </Pills>
      </Section>

      <Section title="Instructor" active={profs.length > 0} onClear={() => f.set({ prof: null })}>
        <Select mode="multiple" value={profs} options={profOptions} onChange={(v) => f.set({ prof: v })} placeholder="Search a professor…" optionFilterProp="label" getPopupContainer={getPopup} dropdownClassName="cf-dark-dropdown" showArrow style={{ width: '100%' }} maxTagCount="responsive" />
      </Section>

      <Section title="Slot" hint="Courses meeting in any of the chosen slots" active={slots.length > 0} onClear={() => f.set({ slots: null })}>
        <SlotGrid>
          {(meta?.slots ?? []).filter((s) => /^\d+$/.test(s.slot)).map((s) => (
            <Pill key={s.slot} type="button" $on={slots.includes(s.slot)} onClick={() => f.toggleIn('slots', s.slot)} $sq>
              {s.slot}
            </Pill>
          ))}
          {[['L', 'Labs'], ['X', 'X / Tut']].map(([v, l]) => (
            <Pill key={v} type="button" $on={slots.includes(v)} onClick={() => f.toggleIn('slots', v)} $wide>
              {l}
            </Pill>
          ))}
        </SlotGrid>
      </Section>

      <Section title="Keep my days free" hint="Hide courses that have no division avoiding these days" active={free.length > 0} onClear={() => f.set({ free_days: null })}>
        <Pills>
          {DAYS.map((d) => (
            <Pill key={d} type="button" $on={free.includes(d)} onClick={() => f.toggleIn('free_days', d)}>
              {d}
            </Pill>
          ))}
        </Pills>
      </Section>

      <Section title="Schedule">
        <ToggleRow label="Fits my timetable" hint="No clash with courses already added" checked={f.get('avoid_slot_clash') === 'true'} onChange={(v) => f.set({ avoid_slot_clash: v ? 'true' : null, avoid_slots: null })} />
        <ToggleRow label="No 8 AM classes" checked={f.get('no_8am') === 'true'} onChange={(v) => f.set({ no_8am: v ? 'true' : null })} />
        <ToggleRow label="No classes after 5:30 PM" checked={f.get('no_late') === 'true'} onChange={(v) => f.set({ no_late: v ? 'true' : null })} />
        <ToggleRow label="Has listed timings" hint="Hides projects and seminars without slots" checked={f.get('timed') === 'true'} onChange={(v) => f.set({ timed: v ? 'true' : null })} />
      </Section>

 <Section title="Past grading" hint="Mean grade point since Autumn 2022 (AA/AP = 10 … DD = 4, FR/FF = 0)" active={!!f.get('min_grade') || f.get('graded') === 'true'} onClear={() => f.set({ min_grade: null, graded: null })}>
        <Pills>
          {[['', 'Any'], ['7', '7+'], ['8', '8+'], ['8.5', '8.5+'], ['9', '9+']].map(([v, l]) => (
            <Pill key={l} type="button" $on={(f.get('min_grade') ?? '') === v} onClick={() => f.set({ min_grade: v || null })}>
              {l === 'Any' ? 'Any average' : `Avg ${l}`}
            </Pill>
          ))}
        </Pills>
        <ToggleRow label="Has grading history" checked={f.get('graded') === 'true'} onChange={(v) => f.set({ graded: v ? 'true' : null })} />
      </Section>

      <Section title="Eligibility">
        <ToggleRow label="No instructor consent needed" checked={f.get('no_consent') === 'true'} onChange={(v) => f.set({ no_consent: v ? 'true' : null })} />
        <ToggleRow label="No prerequisites listed" checked={f.get('no_prereq') === 'true'} onChange={(v) => f.set({ no_prereq: v ? 'true' : null })} />
      </Section>

      <Section title="Credits" active={cmin !== 2 || cmax !== 9} onClear={() => f.set({ credits_min: null, credits_max: null })}>
        <Slider range min={2} max={9} step={null} marks={CREDIT_MARKS} value={[cmin, cmax]} tipFormatter={null} onChange={([a, b]) => f.set({ credits_min: a !== 2 ? a : null, credits_max: b !== 9 ? b : null })} style={{ margin: '0.25rem 0.75rem 1.25rem 0.5rem' }} />
      </Section>

      <Section title="Course level" active={levels.length > 0} onClear={() => f.set({ level: null })}>
        <Pills>
          {(meta?.levels ?? []).map((l) => (
            <Pill key={l.level} type="button" $on={levels.includes(String(l.level))} onClick={() => f.toggleIn('level', String(l.level))}>
              {l.level}s <i>{l.count}</i>
            </Pill>
          ))}
        </Pills>
      </Section>

      <Section title="Type" active={types.length > 0} onClear={() => f.set({ type: null })}>
        <Pills>
          {(meta?.types ?? []).map((t) => (
            <Pill key={t.slug} type="button" $on={types.includes(t.slug)} onClick={() => f.toggleIn('type', t.slug)}>
              {t.name} <i>{t.count}</i>
            </Pill>
          ))}
        </Pills>
      </Section>

      <Section title="Other">
        <ToggleRow label="Minor courses" hint="Has a Minor (M) division" checked={f.get('minor') === 'true'} onChange={(v) => f.set({ minor: v ? 'true' : null })} />
        <ToggleRow label="Half-semester only" checked={f.get('halfsem') === 'true'} onChange={(v) => f.set({ halfsem: v ? 'true' : null })} />
      </Section>
    </Root>
  )
}

export default CourseFinderFilterForm

const Root = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  padding: 0.25rem 0.125rem 1rem;

  .ant-select-selector {
    min-height: 2.25rem;
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.darksecondary} !important;
    border: 1px solid transparent !important;
    border-radius: 0.5rem !important;
  }

  .ant-select-selection-placeholder {
    color: ${({ theme }) => theme.placeholder};
  }

  .ant-select-selection-item {
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.secondary};
    border: 0;
  }

  .ant-select-arrow,
  .ant-select-selection-item-remove {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Sec = styled.div``

const SecHead = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.5rem;
  color: ${({ theme }) => theme.textColor};
  font-weight: 600;
  font-size: 0.875rem;

  span {
    display: inline-flex;
    align-items: center;
  }
`

const ClearBtn = styled.button`
  padding: 0;
  color: ${({ theme }) => theme.primary};
  font-size: 0.75rem;
  background: none;
  border: 0;
  cursor: pointer;
`

const Pills = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
`

const SlotGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(6, 1fr);
  gap: 0.375rem;
`

const Pill = styled.button`
  display: inline-flex;
  grid-column: ${({ $wide }) => ($wide ? 'span 3' : 'auto')};
  gap: 0.375rem;
  align-items: center;
  justify-content: center;
  min-height: 2rem;
  padding: 0.25rem 0.625rem;
  color: ${({ theme, $on }) => ($on ? theme.darksecondary : theme.textColor)};
  font-weight: ${({ $on }) => ($on ? 600 : 400)};
  font-size: 0.8125rem;
  line-height: 1.2;
  text-align: left;
  background: ${({ theme, $on }) => ($on ? theme.primary : theme.darksecondary)};
  border: 1px solid ${({ theme, $on }) => ($on ? theme.primary : 'transparent')};
  border-radius: 0.5rem;
  cursor: pointer;
  transition: background 120ms;

  i {
    font-style: normal;
    opacity: 0.6;
  }

  &:hover {
    border-color: ${({ theme }) => theme.primary};
  }
`

const Row = styled.div`
  display: flex;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.375rem 0;
  color: ${({ theme }) => theme.textColor};
  font-size: 0.875rem;

  small {
    display: block;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }
`
