import { Switch } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import { API } from 'config/api'

import { GRADES, meanColor, meanOf, normCounts } from './GradeStrip'

const ALL = 'all'
const sum = (c) => GRADES.reduce((s, g) => s + (c[g] || 0), 0)

// Grade distribution of a course: pick a semester, see the bars and the average.
const GradeStats = ({ course, compact = false }) => {
  const [data, setData] = useState(null)
  const [term, setTerm] = useState(ALL)
  const [onlyCurrent, setOnlyCurrent] = useState(false)
  const current = course.instructors ?? []

  useEffect(() => {
    let live = true
    setData(null)
    setTerm(ALL)
    API.grades
      .read({ code: course.code })
      .then((d) => live && setData(d))
      .catch(() => live && setData({ offerings: [] }))
    return () => {
      live = false
    }
  }, [course.code])

  const offerings = useMemo(() => {
    const all = data?.offerings ?? []
    return onlyCurrent ? all.filter((o) => o.instructors.some((p) => current.includes(p))) : all
  }, [data, onlyCurrent, current])

  if (!data) return <Muted>Loading grade stats…</Muted>
  if (!data.offerings.length) return <Muted>No grading statistics on ASC for this course since Autumn 2022. It may be new, or graded only as PP/NP.</Muted>

  const mine = data.offerings.filter((o) => o.instructors.some((p) => current.includes(p))).length
  const canFilter = mine > 0 && mine < data.offerings.length
  const picked = offerings.find((o) => o.semKey === term)
  const shown = picked ? [picked] : offerings
  const counts = {}
  shown.forEach((o) => Object.entries(normCounts(o.counts)).forEach(([g, v]) => { counts[g] = (counts[g] || 0) + v }))
  const total = sum(counts)
  const mean = meanOf(counts)
  // always show the regular grades, so the shape is comparable between semesters
  const bars = GRADES.filter((g) => counts[g] || !['AP', 'FF', 'FR'].includes(g) || (g === 'FR' && !counts.FF))
  const max = Math.max(1, ...bars.map((g) => counts[g] || 0))
  const others = Object.entries(counts).filter(([g, v]) => !GRADES.includes(g) && v)
  const top = ['AP', 'AA', 'AB', 'BB'].reduce((s, g) => s + (counts[g] || 0), 0)
  const profs = picked ? picked.instructors : []

  return (
    <Wrap>
      <Terms role="tablist" aria-label="Semester">
        {[{ semKey: ALL, semester: `All ${offerings.length} sems` }, ...offerings].map((o) => (
          <button key={o.semKey} type="button" role="tab" aria-selected={(picked?.semKey ?? ALL) === o.semKey} className={(picked?.semKey ?? ALL) === o.semKey ? 'on' : ''} onClick={() => setTerm(o.semKey)}>
            {o.semester}
          </button>
        ))}
      </Terms>

      <Panel>
        <Facts>
          <div>
            <b style={{ color: meanColor(mean) }}>{mean != null ? mean.toFixed(2) : '–'}</b>
            <span>average</span>
          </div>
          <div>
            <b>{total ? Math.round((top * 100) / total) : 0}%</b>
            <span>BB or better</span>
          </div>
          <div>
            <b>{total.toLocaleString()}</b>
            <span>students</span>
          </div>
        </Facts>
        <Chart role="img" aria-label={bars.map((g) => `${g}: ${counts[g] || 0} students`).join(', ')}>
          {bars.map((g) => {
            const n = counts[g] || 0
            return (
              <div key={g} title={`${g}: ${n} students`}>
                <div className="col">
                  <span className="n">{n || ''}</span>
                  <i style={{ height: `${(n / max) * 100}%` }} className={n ? '' : 'zero'} />
                </div>
                <b>{g}</b>
                <small>{n ? `${Math.round((n * 100) / total) || '<1'}%` : ''}</small>
              </div>
            )
          })}
        </Chart>
        {others.length > 0 && <Fine>Not in the average: {others.map(([g, v]) => `${v} ${g}`).join(', ')}</Fine>}
      </Panel>

      {profs.length > 0 && (
        <Profs>
          Taught by{' '}
          {profs.map((p, i) => (
            <span key={p}>
              {i > 0 && ', '}
              <Link to={`/professors/${encodeURIComponent(p)}`} className={current.includes(p) ? 'now' : ''}>{p}</Link>
            </span>
          ))}
        </Profs>
      )}
      {canFilter && (
        <Toggle>
          <Switch size="small" checked={onlyCurrent} onChange={(v) => { setOnlyCurrent(v); setTerm(ALL) }} />
          Only semesters taught by this semester&apos;s instructor{current.length > 1 ? 's' : ''}
        </Toggle>
      )}

      {offerings.length > 1 && !compact && (
        <Trend>
          <h4>Average by semester</h4>
          {offerings.map((o) => {
            const m = meanOf(o.counts)
            return (
              <button key={o.semKey} type="button" className={picked?.semKey === o.semKey ? 'on' : ''} onClick={() => setTerm(picked?.semKey === o.semKey ? ALL : o.semKey)}>
                <span className="s">{o.semester}</span>
                <span className="track"><i style={{ width: `${((m ?? 0) / 10) * 100}%` }} /></span>
                <b style={{ color: meanColor(m) }}>{m != null ? m.toFixed(2) : '–'}</b>
                <span className="p">{o.instructors.join(', ')}</span>
              </button>
            )
          })}
        </Trend>
      )}
      <Fine>ASC grading statistics, collected by Tommy Sheth. Co-taught semesters list every instructor.</Fine>
    </Wrap>
  )
}

export default GradeStats

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.75rem;
  padding: 0.25rem 0 1rem;
  color: ${({ theme }) => theme.textColor};
`

const Muted = styled.p`
  padding: 1.5rem 0;
  color: ${({ theme }) => theme.textColorInactive};
`

const Terms = styled.div`
  display: flex;
  gap: 0.375rem;
  overflow-x: auto;
  scrollbar-width: none;

  &::-webkit-scrollbar {
    display: none;
  }

  button {
    flex: none;
    height: 2rem;
    padding: 0 0.8rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.75rem;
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

const Panel = styled.div`
  padding: 1rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.875rem;

  @media (max-width: 600px) {
    padding: 0.875rem 0.625rem;
  }
`

const Facts = styled.div`
  display: grid;
  grid-template-columns: repeat(3, auto);
  gap: 1rem;
  justify-content: space-between;
  max-width: 26rem;
  padding: 0 0.25rem;

  b {
    display: block;
    font-weight: 700;
    font-size: 1.375rem;
    line-height: 1.2;
  }

  span {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }
`

const Chart = styled.div`
  display: flex;
  gap: 0.375rem;
  margin-top: 0.75rem;

  > div {
    flex: 1;
    min-width: 0;
    max-width: 4.5rem;
    text-align: center;
  }

  .col {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: flex-end;
    height: 11rem;
    padding-top: 1.25rem;
    border-bottom: 1px solid ${({ theme }) => theme.dividerColor};
  }

  .n {
    flex: none;
    font-size: 0.75rem;
    line-height: 1.4;
  }

  i {
    flex-shrink: 1;
    width: 100%;
    min-height: 3px;
    background: ${({ theme }) => theme.primary};
    border-radius: 5px 5px 0 0;
    transition: height 250ms ease;
  }

  i.zero {
    min-height: 0;
  }

  b {
    display: block;
    margin-top: 0.375rem;
    font-weight: 600;
    font-size: 0.8125rem;
  }

  small {
    display: block;
    min-height: 1rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.6875rem;
  }

  @media (max-width: 600px) {
    gap: 0.25rem;
  }

  @media (prefers-reduced-motion: reduce) {
    i {
      transition: none;
    }
  }
`

const Fine = styled.p`
  margin: 0.25rem 0 0;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.75rem;
`

const Profs = styled.p`
  margin: 0;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;

  a {
    color: ${({ theme }) => theme.textColor};
  }

  a.now {
    color: ${({ theme }) => theme.primary};
    font-weight: 600;
  }
`

const Toggle = styled.label`
  display: flex;
  gap: 0.5rem;
  align-items: center;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;
  cursor: pointer;
`

const Trend = styled.div`
  margin-top: 0.5rem;

  h4 {
    margin: 0 0 0.25rem;
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
    font-size: 0.875rem;
  }

  button {
    display: grid;
    grid-template-columns: 6.5rem minmax(3rem, 10rem) 2.75rem 1fr;
    gap: 0.25rem 0.75rem;
    align-items: center;
    width: 100%;
    padding: 0.5rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
    text-align: left;
    background: none;
    border: 0;
    border-radius: 0.5rem;
    cursor: pointer;
  }

  button:hover,
  button.on {
    background: ${({ theme }) => theme.secondary};
  }

  .track {
    height: 6px;
    overflow: hidden;
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 999px;
    box-shadow: inset 0 0 0 1px ${({ theme }) => theme.dividerColor};
  }

  .track i {
    display: block;
    height: 100%;
    background: ${({ theme }) => theme.primary};
    border-radius: 999px;
  }

  .p {
    overflow: hidden;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  @media (max-width: 600px) {
    button {
      grid-template-columns: 6.5rem 1fr 2.75rem;
    }

    .p {
      grid-column: 1 / -1;
      white-space: normal;
    }
  }
`
