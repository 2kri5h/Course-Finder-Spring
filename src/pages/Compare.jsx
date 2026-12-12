import { Plus, X } from '@styled-icons/heroicons-outline'
import { useEffect, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import AddToTimetable from 'components/CourseFinder/AddToTimetable'
import { PageContainer } from 'components/shared'
import GradeStrip, { meanColor } from 'components/shared/GradeStrip'
import { API } from 'config/api'
import { COMPARE, openPalette, useLocal } from 'config/localStore'
import { coursePageUrl } from 'helpers'

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const PATTERN = { spring: 'Spring only', both: 'Both semesters', autumn: 'Usually Autumn', new: 'New / no record' }

const timing = (sch) => {
  const s = sch?.find((x) => x.meets?.length)
  if (!s) return 'Not listed'
  return [...s.meets].sort((a, b) => DAY.indexOf(a.day) - DAY.indexOf(b.day)).map((m) => `${m.day} ${m.start}–${m.end}`).join(', ')
}

const Compare = () => {
  const [list, setList] = useLocal(COMPARE, [])
  const [courses, setCourses] = useState({})
  const [fits, setFits] = useState({})
  const codes = list.map((c) => c.code)
  const key = codes.join(',')

  useEffect(() => {
    let live = true
    Promise.all(codes.map((code) => API.courses.read({ code }).catch(() => null))).then((res) => {
      if (!live) return
      const m = {}
      res.forEach((c) => {
        if (c) m[c.code] = c
      })
      setCourses(m)
    })
    if (codes.length)
      API.fits.check({ codes }).then((r) => {
        if (!live) return
        const m = {}
        ;(r || []).forEach((x) => {
          m[x.code] = x
        })
        setFits(m)
      })
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const cs = codes.map((c) => courses[c]).filter(Boolean)
  const best = (fn, hi = true) => {
    const vals = cs.map(fn).filter((v) => v != null)
    if (vals.length < 2) return null
    return hi ? Math.max(...vals) : Math.min(...vals)
  }
  const bestGrade = best((c) => c.grade?.mean)
  const bestSeats = best((c) => c.regLimit || null)

  const rows = [
    ['Department', (c) => c.department?.name],
    ['Credits', (c) => `${c.credits}${c.workload ? `  (L ${c.workload.lecture} · T ${c.workload.tutorial} · P ${c.workload.practical})` : ''}`],
    ['Slot', (c) => (c.slotGroups?.length ? c.slotGroups.map((g) => (/^\d+$/.test(g) ? `Slot ${g}` : g)).join(' / ') : '—')],
    ['Timing', (c) => timing(c.schedule)],
    [
      'Fits my timetable',
      (c) => {
        const f = fits[c.code]
        if (!f) return '…'
        if (f.inTimetable) return <Good>Already added</Good>
        return f.clashesWith.length ? <Bad>Clashes with {f.clashesWith.join(', ')}</Bad> : <Good>Yes</Good>
      },
    ],
    [
      'Average grade',
      (c) =>
        c.grade?.mean != null ? (
          <div>
            <b style={{ color: meanColor(c.grade.mean), fontSize: '1.125rem' }}>
              {c.grade.mean.toFixed(2)}
              {bestGrade != null && c.grade.mean === bestGrade && <Badge>highest</Badge>}
            </b>
            <GradeStrip counts={c.grade.dist} height={8} style={{ marginTop: 6 }} />
            <small>
              {c.grade.students} students · {c.grade.runs} semesters
            </small>
          </div>
        ) : (
          'No record'
        ),
    ],
    ['Instructors', (c) => (c.instructors?.length ? c.instructors.map((p) => <PLink key={p} to={`/professors/${encodeURIComponent(p)}`}>{p}</PLink>) : '—')],
    ['Usually offered', (c) => PATTERN[c.offered?.pattern] ?? '—'],
    [
      'Seats (largest division)',
      (c) => (c.regLimit ? <span>{c.regLimit}{bestSeats != null && c.regLimit === bestSeats && <Badge>most</Badge>}</span> : '—'),
    ],
    ['Divisions', (c) => c.schedule?.length ?? 0],
    ['Instructor consent', (c) => (c.needsConsent ? <Bad>Required</Bad> : c.eligibility?.instructorConsent || 'Not listed')],
    ['Prerequisites', (c) => c.eligibility?.prerequisites || 'None listed'],
    ['Type', (c) => [c.typeGroup, c.isHalfSemester ? 'Half sem' : '', c.isMinor ? 'Minor' : ''].filter(Boolean).join(' · ')],
  ]

  return (
    <PageContainer>
      <Helmet>
        <title>Compare courses - Course Finder</title>
      </Helmet>
      <Page>
        <Head>
          <h1>Compare courses</h1>
          <p>Up to 4 side by side. Tap “Compare” on any course card to add it here.</p>
        </Head>

        {!codes.length && (
          <EmptyBox>
            <p>Nothing to compare yet.</p>
            <Link to="/courses">Browse courses</Link>
          </EmptyBox>
        )}

        {codes.length > 0 && (
          <Scroll>
            <Table style={{ '--cols': codes.length }}>
              <thead>
                <tr>
                  <th />
                  {codes.map((code) => {
                    const c = courses[code]
                    return (
                      <th key={code}>
                        <div className="h">
                          <Link to={coursePageUrl(code, c?.title || code)}>
                            <b>{code}</b>
                            <span>{c?.title || list.find((x) => x.code === code)?.title}</span>
                          </Link>
                          <button type="button" aria-label={`Remove ${code}`} onClick={() => setList(list.filter((x) => x.code !== code))}>
                            <X size="16" />
                          </button>
                        </div>
                        {c && <AddToTimetable course={c} block />}
                      </th>
                    )
                  })}
                  {codes.length < 4 && (
                    <th className="add">
                      <button type="button" onClick={openPalette}>
                        <Plus size="18" /> Add course
                      </button>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.map(([label, fn]) => (
                  <tr key={label}>
                    <td className="lab">{label}</td>
                    {codes.map((code) => (
                      <td key={code}>{courses[code] ? fn(courses[code]) : '…'}</td>
                    ))}
                    {codes.length < 4 && <td />}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Scroll>
        )}
      </Page>
    </PageContainer>
  )
}

export default Compare

const Page = styled.div`
  padding: 1.25rem 0.5rem 2rem;
  color: ${({ theme }) => theme.textColor};
`

const Head = styled.header`
  margin-bottom: 1rem;

  h1 {
    margin: 0 0 0.25rem;
    color: ${({ theme }) => theme.textColor};
    font-weight: 700;
    font-size: 1.75rem;
  }

  p {
    margin: 0;
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const EmptyBox = styled.div`
  padding: 2rem;
  text-align: center;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.75rem;

  p {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Scroll = styled.div`
  overflow-x: auto;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.75rem;
`

const Table = styled.table`
  width: 100%;
  min-width: calc(8rem + var(--cols) * 13rem);
  border-collapse: collapse;
  font-size: 0.875rem;

  th,
  td {
    padding: 0.75rem 0.875rem;
    text-align: left;
    vertical-align: top;
    border-bottom: 1px solid ${({ theme }) => theme.dividerColor};
  }

  th {
    font-weight: 400;
  }

  th:first-child,
  td.lab {
    position: sticky;
    left: 0;
    z-index: 1;
    width: 9rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
    background: ${({ theme }) => theme.secondary};
  }

  .h {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
    justify-content: space-between;
    margin-bottom: 0.625rem;
  }

  .h a {
    display: flex;
    flex-direction: column;
    color: ${({ theme }) => theme.textColor};
  }

  .h b {
    font-size: 1.125rem;
  }

  .h span {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  .h button {
    padding: 0.125rem;
    color: ${({ theme }) => theme.textColorInactive};
    background: none;
    border: 0;
    cursor: pointer;
  }

  th.add button {
    display: inline-flex;
    gap: 0.375rem;
    align-items: center;
    height: 2.25rem;
    padding: 0 0.875rem;
    color: ${({ theme }) => theme.primary};
    background: none;
    border: 1px dashed ${({ theme }) => theme.primary};
    border-radius: 0.5rem;
    cursor: pointer;
  }

  small {
    display: block;
    margin-top: 0.25rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }

  @media (max-width: 600px) {
    font-size: 0.8125rem;

    th:first-child,
    td.lab {
      width: 6.5rem;
    }
  }
`

const Good = styled.span`
  color: #5cbf86;
  font-weight: 600;
`

const Bad = styled.span`
  color: #f08a7e;
  font-weight: 600;
`

const Badge = styled.span`
  margin-left: 0.5rem;
  padding: 0.0625rem 0.375rem;
  color: ${({ theme }) => theme.darksecondary};
  font-weight: 600;
  font-size: 0.625rem;
  vertical-align: middle;
  background: ${({ theme }) => theme.primary};
  border-radius: 0.25rem;
`

const PLink = styled(Link)`
  display: block;
  color: ${({ theme }) => theme.textColor};
`
