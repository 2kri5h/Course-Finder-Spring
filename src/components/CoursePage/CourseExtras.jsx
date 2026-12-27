import { Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import GradeStats from 'components/shared/GradeStats'

const decode = (s) => {
  const el = document.createElement('textarea')
  el.innerHTML = String(s ?? '')
  return el.value
}

export const profUrl = (name) => `/professors/${encodeURIComponent(name)}`

/* ------------------------------ Grading ------------------------------ */
export const CourseGradingHistory = ({ course }) => <GradeStats course={course} />

/* ---------------------------- Eligibility ---------------------------- */
export const CourseEligibility = ({ course }) => {
  const e = course.eligibility || {}
  const restr = e.restrictions || []
  const allow = restr.filter((r) => r.allow)
  const deny = restr.filter((r) => !r.allow)
  const rules = e.prereg?.rules || []
  const nothing = !e.prerequisites && !e.equivalents && !e.instructorConsent && !e.remarks && !restr.length && !rules.length

  const group = (list) => {
    const m = {}
    list.forEach((r) => {
      const k = `${r.dept || 'All departments'}`
      ;(m[k] ??= []).push(`${r.program}${r.batch && r.batch !== 'ALL' ? ` (${r.batch})` : ''}`)
    })
    return Object.entries(m)
  }

  if (nothing) return <Muted>ASC lists no prerequisites or registration restrictions for this course.</Muted>

  return (
    <Wrap>
      <Facts>
        {e.category && <Fact label="Category">{decode(e.category).replace(/\.$/, '')}</Fact>}
        {e.instructorConsent && (
          <Fact label="Instructor consent">
            <span style={{ color: /^required/i.test(e.instructorConsent) ? '#f08a7e' : undefined }}>{e.instructorConsent}</span>
          </Fact>
        )}
        {e.prerequisites && <Fact label="Prerequisites"><CodeLinks text={e.prerequisites} /></Fact>}
        {e.equivalents && <Fact label="Equivalent courses"><CodeLinks text={e.equivalents} /></Fact>}
        {e.remarks && <Fact label="Remarks">{decode(e.remarks)}</Fact>}
      </Facts>

      {allow.length > 0 && (
        <Block>
          <h4>Who can register</h4>
          {group(allow).map(([d, progs]) => (
            <p key={d}>
              <b>{d}</b> — {[...new Set(progs)].join(', ')}
            </p>
          ))}
        </Block>
      )}
      {deny.length > 0 && (
        <Block>
          <h4>Not allowed</h4>
          {group(deny).map(([d, progs]) => (
            <p key={d}>
              <b>{d}</b> — {[...new Set(progs)].join(', ')}
            </p>
          ))}
        </Block>
      )}
      {rules.length > 0 && (
        <Block>
          <h4>
            Pre-registration · {e.prereg.category}
            {e.prereg.maxCourse ? ` · up to ${e.prereg.maxCourse} seats` : ''}
          </h4>
          {rules.map((r, i) => (
            <p key={String(i)}>
              {r.allow} {r.programs.join(', ')} · year {r.acad} · CPI {r.lo}–{r.hi}
              {r.dept ? ` · ${r.dept}` : ''}
            </p>
          ))}
          <small>Criteria as shown on ASC when the data was collected (may still be last semester&apos;s list).</small>
        </Block>
      )}
    </Wrap>
  )
}

const CodeLinks = ({ text }) => {
  const parts = String(text).split(/([A-Z]{2,4}\s?\d{3,4}[A-Z]?)/g)
  return (
    <>
      {parts.map((p, i) =>
        /^[A-Z]{2,4}\s?\d{3,4}[A-Z]?$/.test(p) ? (
          <Link key={String(i)} to={`/courses/${p.replace(/\s+/g, '')}`}>
            {p}
          </Link>
        ) : (
          <span key={String(i)}>{p}</span>
        )
      )}
    </>
  )
}

const Fact = ({ label, children }) => (
  <div className="fact">
    <span>{label}</span>
    <div>{children}</div>
  </div>
)

/* ----------------------------- Divisions ----------------------------- */
const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
export const CourseDivisions = ({ course }) => {
  const sch = course.schedule ?? []
  if (!sch.length) return <Muted>No divisions listed.</Muted>
  return (
    <Wrap>
      {sch.map((s) => (
        <Division key={s.id}>
          <div className="top">
            <b>{s.division}</b>
            {s.half && <span className="half">{s.half === 'F' ? '1st half' : '2nd half'}</span>}
            {s.limit ? <span className="lim">{s.limit} seats</span> : null}
          </div>
          <div className="times">
            {s.meets.length
              ? [...s.meets].sort((a, b) => DAY.indexOf(a.day) - DAY.indexOf(b.day)).map((m) => (
                  <span key={`${m.day}${m.start}`}>
                    <b>{m.day}</b> {m.start}–{m.end} <i>{m.slot}</i>
                  </span>
                ))
              : 'No timing listed'}
          </div>
          <div className="meta">
            {(s.rooms || []).join(', ') || 'Room not listed'} ·{' '}
            {(s.instructors || []).map((p, i) => (
              <span key={p}>
                {i > 0 && ', '}
                <Link to={profUrl(p)}>{p}</Link>
              </span>
            ))}
          </div>
        </Division>
      ))}
    </Wrap>
  )
}

/* ------------------------------ styles ------------------------------ */
const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 0.25rem 0 1.5rem;
  color: ${({ theme }) => theme.textColor};
`

const Muted = styled.p`
  padding: 1.5rem 0;
  color: ${({ theme }) => theme.textColorInactive};
`

const Facts = styled.div`
  display: grid;
  gap: 0.5rem;
  padding: 0.875rem 1rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.625rem;

  .fact {
    display: grid;
    grid-template-columns: 10rem 1fr;
    gap: 0.75rem;
    font-size: 0.875rem;
  }

  .fact > span {
    color: ${({ theme }) => theme.textColorInactive};
  }

  @media (max-width: 600px) {
    .fact {
      grid-template-columns: 1fr;
      gap: 0.125rem;
    }
  }
`

const Block = styled.div`
  padding: 0.875rem 1rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.625rem;

  h4 {
    margin: 0 0 0.5rem;
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
  }

  p {
    margin: 0 0 0.375rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  p b {
    color: ${({ theme }) => theme.textColor};
    font-weight: 500;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Division = styled.div`
  padding: 0.875rem 1rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.625rem;

  .top {
    display: flex;
    gap: 0.75rem;
    align-items: baseline;
  }

  .half {
    color: #f0b35c;
    font-size: 0.75rem;
  }

  .lim {
    margin-left: auto;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }

  .times {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    margin: 0.375rem 0;
    font-size: 0.875rem;
  }

  .times i {
    color: ${({ theme }) => theme.primary};
    font-style: normal;
    font-size: 0.75rem;
  }

  .meta {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }
`
