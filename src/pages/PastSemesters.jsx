import { LoadingOutlined } from '@ant-design/icons'
import { ChevronDown, Search } from '@styled-icons/heroicons-outline'
import { Input, Select, Switch } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { Helmet } from 'react-helmet-async'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import styled, { createGlobalStyle } from 'styled-components/macro'

import { CourseGradingHistory } from 'components/CoursePage/CourseExtras'
import { PageContainer, Pagination } from 'components/shared'
import GradeStrip, { meanColor } from 'components/shared/GradeStrip'
import { API } from 'config/api'
import { coursePageUrl } from 'helpers'

const SORTS = [
  { value: 'code', label: 'Course code' },
  { value: 'grade_desc', label: 'Highest average grade' },
  { value: 'students', label: 'Most students' },
]
const PAGE = 25

const PastSemesters = () => {
  const location = useLocation()
  const navigate = useNavigate()
  const qs = new URLSearchParams(location.search)
  const get = (k) => qs.get(k) || ''
  const set = (changes) => {
    const n = new URLSearchParams(window.location.search)
    Object.entries(changes).forEach(([k, v]) => (v === '' || v == null || v === false || (Array.isArray(v) && !v.length) ? n.delete(k) : n.set(k, Array.isArray(v) ? v.join(',') : String(v))))
    if (!('p' in changes)) n.delete('p')
    navigate({ pathname: location.pathname, search: n.toString() }, { replace: true })
  }

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState(get('q'))
  const [open, setOpen] = useState(null)
  const timer = useRef(null)

  useEffect(() => {
    setLoading(true)
    const params = Object.fromEntries(new URLSearchParams(location.search))
    API.past
      .list({ params: { ...params, page_size: PAGE } })
      .then(setData)
      .finally(() => setLoading(false))
  }, [location.search])

  const onQ = (e) => {
    setQ(e.target.value)
    clearTimeout(timer.current)
    const v = e.target.value
    timer.current = setTimeout(() => set({ q: v }), 250)
  }

  const page = parseInt(get('p'), 10) || 1
  const depts = get('dept') ? get('dept').split(',') : []

  return (
    <PageContainer>
      <Helmet>
        <title>Past semesters - Course Finder</title>
      </Helmet>
      <DropStyles />
      <Page>
        <Head>
          <h1>Past semesters</h1>
          <p>Every course that ran in a semester since Autumn 2022, who taught it and how it was graded. Tap a course for its full history.</p>
        </Head>

        <SemTabs>
          {(data?.semesters ?? []).map((s) => (
            <button key={s} type="button" className={s === (data?.semester || '') ? 'on' : ''} onClick={() => { set({ sem: s }); setOpen(null) }}>
              {s}
            </button>
          ))}
        </SemTabs>

        <Bar>
          <SearchInput
            size="large"
            allowClear
            value={q}
            onChange={onQ}
            placeholder="Search code, title or professor"
            prefix={loading ? <LoadingOutlined style={{ marginRight: 8 }} /> : <Search size="18" style={{ marginRight: 8, opacity: 0.7 }} />}
          />
          <DeptSelect
            mode="multiple"
            allowClear
            value={depts}
            placeholder="Any department"
            onChange={(v) => set({ dept: v })}
            options={(data?.depts ?? []).map((d) => ({ value: d.prefix, label: `${d.name} (${d.count})` }))}
            optionFilterProp="label"
            maxTagCount="responsive"
            dropdownClassName="cf-dark-dropdown"
          />
        </Bar>

        <Toolbar>
          <b>
            {data ? `${data.count.toLocaleString()} course${data.count === 1 ? '' : 's'}` : ' '}
            {data?.semester ? <span> in {data.semester}</span> : null}
          </b>
          <div>
            <label>
              <Switch size="small" checked={get('not_running') === 'true'} onChange={(v) => set({ not_running: v ? 'true' : '' })} /> Not running this Spring
            </label>
            <SortSel value={get('sort') || 'code'} onChange={(v) => set({ sort: v })} options={SORTS} bordered={false} dropdownMatchSelectWidth={false} dropdownClassName="cf-dark-dropdown" placement="bottomRight" />
          </div>
        </Toolbar>

        <List>
          {(data?.results ?? []).map((o) => {
            const isOpen = open === o.code
            return (
              <Item key={o.code} $open={isOpen}>
                <button type="button" className="row" onClick={() => setOpen(isOpen ? null : o.code)} aria-expanded={isOpen}>
                  <div className="main">
                    <div className="dept">{o.dept}</div>
                    <div className="title">
                      <b>{o.spacedCode}</b> {o.title}
                    </div>
                    <div className="profs">{o.instructors.join(', ')}</div>
                  </div>
                  <div className="grade">
                    <span style={{ color: meanColor(o.mean) }}>{o.mean != null ? o.mean.toFixed(2) : '–'}</span>
                    <GradeStrip counts={o.counts} height={6} style={{ width: '100%' }} />
                    <small>{o.students} students</small>
                  </div>
                  <ChevronDown size="18" className="chev" />
                </button>
                {isOpen && (
                  <div className="more">
                    <div className="links">
                      {o.running ? (
                        <Link to={coursePageUrl(o.code, o.title)}>Running this Spring — open course page →</Link>
                      ) : (
                        <span>Not running in Spring 2026–27</span>
                      )}
                      {o.instructors.map((p) => (
                        <Link key={p} to={`/professors/${encodeURIComponent(p)}`}>
                          {p}
                        </Link>
                      ))}
                    </div>
                    <CourseGradingHistory course={{ code: o.code, instructors: o.instructors }} />
                  </div>
                )}
              </Item>
            )
          })}
        </List>

        {data && (
          <Pagination
            pageSize={PAGE}
            current={page}
            total={data.count}
            hideOnSinglePage
            showSizeChanger={false}
            responsive
            onChange={(p) => {
              set({ p })
              setOpen(null)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        )}
      </Page>
    </PageContainer>
  )
}

export default PastSemesters

const DropStyles = createGlobalStyle`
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
`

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

const SemTabs = styled.div`
  display: flex;
  gap: 0.375rem;
  margin: 0 -0.5rem 0.875rem;
  padding: 0 0.5rem 0.25rem;
  overflow-x: auto;
  scrollbar-width: none;

  button {
    flex: none;
    height: 2.125rem;
    padding: 0 0.875rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
    white-space: nowrap;
    background: ${({ theme }) => theme.secondary};
    border: 1px solid transparent;
    border-radius: 999px;
    cursor: pointer;
  }

  button.on {
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    background: ${({ theme }) => theme.primary};
  }
`

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.625rem;
  margin-bottom: 0.75rem;
`

const SearchInput = styled(Input)`
  flex: 2 1 18rem;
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

const DeptSelect = styled(Select)`
  flex: 1 1 14rem;

  .ant-select-selector {
    min-height: 2.75rem !important;
    padding: 0.375rem 0.75rem !important;
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.secondary} !important;
    border: 1px solid transparent !important;
    border-radius: 0.75rem !important;
  }

  .ant-select-selection-placeholder {
    color: ${({ theme }) => theme.placeholder};
  }

  .ant-select-selection-item {
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.darksecondary};
    border: 0;
  }

  .ant-select-arrow,
  .ant-select-clear,
  .ant-select-selection-item-remove {
    color: ${({ theme }) => theme.textColorInactive};
    background: transparent;
  }
`

const Toolbar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem 1rem;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.75rem;

  > b {
    color: ${({ theme }) => theme.primary};
    font-size: 1.125rem;
  }

  > b span {
    color: ${({ theme }) => theme.textColorInactive};
    font-weight: 400;
    font-size: 0.875rem;
  }

  > div {
    display: flex;
    gap: 0.75rem;
    align-items: center;
  }

  label {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
    cursor: pointer;
  }
`

const SortSel = styled(Select)`
  min-width: 9rem;

  .ant-select-selector {
    color: ${({ theme }) => theme.textColor};
  }

  .ant-select-arrow {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const List = styled.div`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  margin-bottom: 1rem;
`

const Item = styled.div`
  overflow: hidden;
  background: ${({ theme }) => theme.secondary};
  border: 1px solid ${({ theme, $open }) => ($open ? theme.primary : 'transparent')};
  border-radius: 0.75rem;

  .row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 9rem 1.25rem;
    gap: 1rem;
    align-items: center;
    width: 100%;
    padding: 0.75rem 1rem;
    color: ${({ theme }) => theme.textColor};
    text-align: left;
    background: none;
    border: 0;
    cursor: pointer;
  }

  .dept {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.6875rem;
  }

  .title {
    font-size: 0.9375rem;
  }

  .title b {
    font-weight: 700;
  }

  .profs {
    overflow: hidden;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .grade {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    align-items: flex-end;
  }

  .grade > span {
    font-weight: 700;
  }

  .grade small {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.6875rem;
  }

  .chev {
    color: ${({ theme }) => theme.textColorInactive};
    transform: ${({ $open }) => ($open ? 'rotate(180deg)' : 'none')};
    transition: transform 150ms;
  }

  .more {
    padding: 0 1rem 0.5rem;
    border-top: 1px solid ${({ theme }) => theme.dividerColor};
  }

  .links {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 1rem;
    padding: 0.75rem 0 0.5rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  @media (max-width: 600px) {
    .row {
      grid-template-columns: minmax(0, 1fr) 5.5rem 1rem;
      gap: 0.625rem;
      padding: 0.75rem;
    }
  }
`
