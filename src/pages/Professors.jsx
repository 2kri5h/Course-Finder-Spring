import { LoadingOutlined } from '@ant-design/icons'
import { ArrowLeft, Search } from '@styled-icons/heroicons-outline'
import { Input, Switch } from 'antd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useNavigate, useParams } from 'react-router-dom'
import styled from 'styled-components/macro'

import CourseItem from 'components/CourseFinder/CourseItem'
import { PageContainer, Pagination } from 'components/shared'
import GradeStrip, { GRADES, meanColor, meanOf, normCounts } from 'components/shared/GradeStrip'
import { API } from 'config/api'
import { coursePageUrl } from 'helpers'

const sum = (c) => GRADES.reduce((s, g) => s + (normCounts(c)[g] || 0), 0)

/* ---------------------------- list view ---------------------------- */
const ProfessorList = () => {
  const [q, setQ] = useState(() => sessionStorage.getItem('cf-prof-q') || '')
  const [nowOnly, setNowOnly] = useState(true)
  const [page, setPage] = useState(1)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const timer = useRef(null)
  const [qDeb, setQDeb] = useState(q)

  useEffect(() => {
    clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      setQDeb(q)
      setPage(1)
      try { sessionStorage.setItem('cf-prof-q', q) } catch (e) { /* ignore */ }
    }, 200)
  }, [q])

  useEffect(() => {
    setLoading(true)
    API.profs
      .list({ params: { q: qDeb, now: nowOnly ? 'true' : '', p: page, page_size: 24 } })
      .then((d) => setData(d))
      .finally(() => setLoading(false))
  }, [qDeb, nowOnly, page])

  return (
    <>
      <Head>
        <h1>Professors</h1>
        <p>See what anyone is teaching this semester, and how their past courses were graded since Autumn 2022.</p>
      </Head>
      <Bar>
        <SearchInput
          size="large"
          allowClear
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search a professor, department or course code"
          prefix={loading ? <LoadingOutlined style={{ marginRight: 8 }} /> : <Search size="18" style={{ marginRight: 8, opacity: 0.7 }} />}
        />
        <label>
          <Switch size="small" checked={nowOnly} onChange={(v) => { setNowOnly(v); setPage(1) }} /> Teaching this semester
        </label>
      </Bar>
      <Count>{data ? `${data.count.toLocaleString()} professor${data.count === 1 ? '' : 's'}` : ' '}</Count>
      <Grid>
        {(data?.results ?? []).map((p) => {
          const m = meanOf(p.counts)
          return (
            <Card key={p.name} to={`/professors/${encodeURIComponent(p.name)}`}>
              <div className="name">{p.name}</div>
              <div className="dept">{p.depts.slice(0, 2).join(' · ')}</div>
              {p.teachingNow.length > 0 && (
                <div className="now">
                  {p.teachingNow.slice(0, 4).map((c) => (
                    <span key={c}>{c}</span>
                  ))}
                  {p.teachingNow.length > 4 && <span>+{p.teachingNow.length - 4}</span>}
                </div>
              )}
              {sum(p.counts) > 0 ? (
                <div className="g">
                  <b style={{ color: meanColor(m) }}>{m.toFixed(2)}</b>
                  <GradeStrip counts={p.counts} height={6} style={{ flex: 1 }} />
                  <small>{p.pastRuns} run{p.pastRuns === 1 ? '' : 's'}</small>
                </div>
              ) : (
                <div className="g muted">No past grading on record</div>
              )}
            </Card>
          )
        })}
      </Grid>
      {data && <Pagination pageSize={24} current={page} total={data.count} onChange={(p) => { setPage(p); window.scrollTo({ top: 0, behavior: 'smooth' }) }} hideOnSinglePage showSizeChanger={false} responsive />}
    </>
  )
}

/* --------------------------- detail view --------------------------- */
const ProfessorDetail = ({ name }) => {
  const navigate = useNavigate()
  const [data, setData] = useState(null)

  useEffect(() => {
    setData(null)
    API.profs.read({ name }).then(setData).catch(() => setData({ name, teaching: [], offerings: [] }))
    window.scrollTo({ top: 0 })
  }, [name])

  const byCourse = useMemo(() => {
    const m = {}
    ;(data?.offerings ?? []).forEach((o) => (m[o.code] ??= { code: o.code, spaced: o.spacedCode, title: o.title, runs: [] }).runs.push(o))
    return Object.values(m).sort((a, b) => b.runs[0].semKey.localeCompare(a.runs[0].semKey))
  }, [data])

  const overall = useMemo(() => {
    const t = {}
    ;(data?.offerings ?? []).forEach((o) => Object.entries(normCounts(o.counts)).forEach(([g, v]) => { t[g] = (t[g] || 0) + v }))
    return t
  }, [data])

  if (!data) return <Muted>Loading…</Muted>
  const m = meanOf(overall)

  return (
    <>
      <Back type="button" onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/professors'))}>
        <ArrowLeft size="16" /> Professors
      </Back>
      <Head>
        <h1>{data.name}</h1>
        {sum(overall) > 0 && (
          <Overall>
            <b style={{ color: meanColor(m) }}>{m.toFixed(2)}</b>
            <span>
              average across {data.offerings.length} graded run{data.offerings.length === 1 ? '' : 's'} · {sum(overall).toLocaleString()} students
            </span>
          </Overall>
        )}
        {sum(overall) > 0 && <GradeStrip counts={overall} height={12} showLegend style={{ maxWidth: 640 }} />}
      </Head>

      <Section>
        <h2>Teaching this semester</h2>
        {data.teaching.length ? (
          data.teaching.map((c) => (
            <div key={c.code} style={{ marginBottom: '0.875rem' }}>
              <CourseItem courseData={c} />
            </div>
          ))
        ) : (
          <Muted>Not listed on any Spring 2026–27 course.</Muted>
        )}
      </Section>

      {byCourse.length > 0 && (
        <Section>
          <h2>Past courses and grading</h2>
          <History>
            {byCourse.map((c) => {
              const tot = {}
              c.runs.forEach((o) => Object.entries(normCounts(o.counts)).forEach(([g, v]) => { tot[g] = (tot[g] || 0) + v }))
              const cm = meanOf(tot)
              return (
                <Course key={c.code}>
                  <div className="top">
                    <Link to={coursePageUrl(c.code, c.title || c.code)}>
                      <b>{c.spaced}</b> {c.title}
                    </Link>
                    <span style={{ color: meanColor(cm) }}>{cm != null ? cm.toFixed(2) : '–'}</span>
                  </div>
                  {c.runs.map((o) => {
                    const om = meanOf(o.counts)
                    return (
                      <div className="run" key={o.semKey}>
                        <span className="sem">{o.semester}</span>
                        <GradeStrip counts={o.counts} height={7} style={{ flex: 1, minWidth: 0 }} />
                        <span className="m" style={{ color: meanColor(om) }}>{om != null ? om.toFixed(2) : '–'}</span>
                        <span className="n">{sum(o.counts)}</span>
                        {o.instructors.length > 1 && (
                          <span className="co" title={o.instructors.filter((p) => p !== data.name).join(', ')}>
                            co-taught
                          </span>
                        )}
                      </div>
                    )
                  })}
                </Course>
              )
            })}
          </History>
        </Section>
      )}
    </>
  )
}

const Professors = () => {
  const { name } = useParams()
  const decoded = name ? decodeURIComponent(name) : null
  return (
    <PageContainer>
      <Helmet>
        <title>{decoded ? `${decoded} - Course Finder` : 'Professors - Course Finder'}</title>
      </Helmet>
      <Page>{decoded ? <ProfessorDetail name={decoded} /> : <ProfessorList />}</Page>
    </PageContainer>
  )
}

export default Professors

const Page = styled.div`
  padding: 1.25rem 0.5rem 2rem;
  color: ${({ theme }) => theme.textColor};
`

const Head = styled.header`
  margin-bottom: 1.25rem;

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

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: center;
  margin-bottom: 0.75rem;

  label {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.875rem;
    cursor: pointer;
  }
`

const SearchInput = styled(Input)`
  flex: 1 1 18rem;
  height: 2.75rem;
  background: ${({ theme }) => theme.secondary};
  border: 1px solid transparent;
  border-radius: 0.75rem;

  .ant-input {
    color: ${({ theme }) => theme.textColor};
    font-size: 1rem;
    background: transparent;
  }

  .ant-input::placeholder {
    color: ${({ theme }) => theme.placeholder};
  }

  .ant-input-clear-icon {
    color: ${({ theme }) => theme.textColorInactive};
  }

  &:hover,
  &.ant-input-affix-wrapper-focused {
    border-color: ${({ theme }) => theme.primary};
  }
`

const Count = styled.div`
  margin: 0 0 0.75rem;
  color: ${({ theme }) => theme.primary};
  font-weight: 700;
`

const Grid = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(17rem, 1fr));
  gap: 0.75rem;
  margin-bottom: 1rem;
`

const Card = styled(Link)`
  display: flex;
  flex-direction: column;
  gap: 0.375rem;
  padding: 0.875rem 1rem;
  color: ${({ theme }) => theme.textColor};
  background: ${({ theme }) => theme.secondary};
  border: 1px solid transparent;
  border-radius: 0.75rem;
  transition: border-color 120ms;

  &:hover {
    color: ${({ theme }) => theme.textColor};
    border-color: ${({ theme }) => theme.primary};
  }

  .name {
    font-weight: 600;
    font-size: 1rem;
  }

  .dept {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
  }

  .now {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
  }

  .now span {
    padding: 0.0625rem 0.375rem;
    color: ${({ theme }) => theme.primary};
    font-size: 0.6875rem;
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 0.25rem;
  }

  .g {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    margin-top: auto;
    padding-top: 0.25rem;
    font-size: 0.75rem;
  }

  .g small {
    color: ${({ theme }) => theme.textColorInactive};
    white-space: nowrap;
  }

  .muted {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const Muted = styled.p`
  color: ${({ theme }) => theme.textColorInactive};
`

const Back = styled.button`
  display: inline-flex;
  gap: 0.375rem;
  align-items: center;
  margin-bottom: 0.75rem;
  padding: 0;
  color: ${({ theme }) => theme.textColorInactive};
  background: none;
  border: 0;
  cursor: pointer;
`

const Overall = styled.div`
  display: flex;
  gap: 0.75rem;
  align-items: baseline;
  margin: 0.25rem 0 0.75rem;

  b {
    font-size: 1.75rem;
  }

  span {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.875rem;
  }
`

const Section = styled.section`
  margin-top: 1.5rem;

  h2 {
    margin: 0 0 0.75rem;
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
    font-size: 1.125rem;
  }
`

const History = styled.div`
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr));
  gap: 0.75rem;
`

const Course = styled.div`
  padding: 0.875rem 1rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.75rem;

  .top {
    display: flex;
    gap: 0.75rem;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 0.5rem;
  }

  .top a {
    color: ${({ theme }) => theme.textColor};
  }

  .top > span {
    font-weight: 700;
  }

  .run {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    padding: 0.1875rem 0;
    font-size: 0.75rem;
  }

  .sem {
    width: 6.5rem;
    color: ${({ theme }) => theme.textColorInactive};
  }

  .m {
    width: 2.25rem;
    font-weight: 600;
    text-align: right;
  }

  .n {
    width: 2.25rem;
    color: ${({ theme }) => theme.textColorInactive};
    text-align: right;
  }

  .co {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.6875rem;
    cursor: help;
  }
`
