import { LoadingOutlined } from '@ant-design/icons'
import { Adjustments, Search, Star, X } from '@styled-icons/heroicons-outline'
import { Drawer, Input, Popover, Select } from 'antd'
import { Link } from 'react-router-dom'
import axios from 'axios'
import { rgba } from 'polished'
import { useEffect, useMemo, useRef, useState } from 'react'
import { CSSTransition, TransitionGroup } from 'react-transition-group'
import styled, { createGlobalStyle } from 'styled-components/macro'

import { Aside, CardSplitSkeleton, NotFoundSearch, Pagination, toast } from 'components/shared'
import { API } from 'config/api'
import { SAVED, useLocal } from 'config/localStore'
import { useResponsive } from 'hooks'
import { useSelector } from 'react-redux'
import { selectAllTimetable } from 'store/userSlice'
import { device } from 'styles/responsive'

import CourseItem from './CourseItem'
import CourseFinderFilterForm, { filterKeys, OFFERED, useFilterMeta, useFilters } from './Filter/CourseFinderFilterForm'

const PAGE = 20
const SORTS = [
  { value: '', label: 'Best match' },
  { value: 'fits', label: 'No clash with my timetable' },
  { value: 'code', label: 'Course code' },
  { value: 'title', label: 'Title A–Z' },
  { value: 'grade_desc', label: 'Highest average grade' },
  { value: 'grade_asc', label: 'Lowest average grade' },
  { value: 'time_asc', label: 'Least time in class' },
  { value: 'credits_desc', label: 'Credits: high to low' },
  { value: 'credits_asc', label: 'Credits: low to high' },
  { value: 'level', label: 'Level: low to high' },
  { value: 'seats', label: 'Most seats' },
]

const DAYS_FULL = { Mon: 'Monday', Tue: 'Tuesday', Wed: 'Wednesday', Thu: 'Thursday', Fri: 'Friday' }

// human-readable chips for every active filter
const useActiveChips = (f, meta) => {
  const chips = []
  const name = (arr, key, val, lbl) => arr?.find((x) => String(x[key]) === String(val))?.[lbl] ?? val
  f.list('offered').forEach((v) => chips.push({ key: `o-${v}`, label: OFFERED.find((x) => x[0] === v)?.[1] ?? v, clear: () => f.toggleIn('offered', v) }))
  f.list('semester').forEach((v) => chips.push({ key: `sem-${v}`, label: v === 'spring' ? 'Spring' : 'Autumn', clear: () => f.toggleIn('semester', v) }))
  f.list('department').forEach((v) => chips.push({ key: `d-${v}`, label: name(meta?.departments, 'slug', v, 'name'), clear: () => f.toggleIn('department', v) }))
  f.list('domain').forEach((v) => chips.push({ key: `t-${v}`, label: name(meta?.domains, 'slug', v, 'name'), clear: () => f.toggleIn('domain', v) }))
  f.list('prof').forEach((v) => chips.push({ key: `p-${v}`, label: v, clear: () => f.toggleIn('prof', v) }))
  f.list('slots').forEach((v) => chips.push({ key: `s-${v}`, label: v === 'L' ? 'Lab slots' : v === 'X' ? 'X slots' : `Slot ${v}`, clear: () => f.toggleIn('slots', v) }))
  f.list('free_days').forEach((v) => chips.push({ key: `f-${v}`, label: `${DAYS_FULL[v] || v} free`, clear: () => f.toggleIn('free_days', v) }))
  f.list('level').forEach((v) => chips.push({ key: `l-${v}`, label: `${v}-level`, clear: () => f.toggleIn('level', v) }))
  f.list('type').forEach((v) => chips.push({ key: `ty-${v}`, label: name(meta?.types, 'slug', v, 'name'), clear: () => f.toggleIn('type', v) }))
  const cmin = f.get('credits_min')
  const cmax = f.get('credits_max')
  if (cmin || cmax) chips.push({ key: 'cr', label: `Credits ${cmin || '<3'}–${cmax || '>8'}`, clear: () => f.set({ credits_min: null, credits_max: null }) })
  const flags = [
    ['avoid_slot_clash', 'Fits my timetable'],
    ['no_8am', 'No 8 AM'],
    ['no_late', 'No late classes'],
    ['timed', 'Has timings'],
    ['minor', 'Minor'],
    ['halfsem', 'Half-sem'],
    ['graded', 'Has grading'],
    ['no_consent', 'No consent needed'],
    ['no_prereq', 'No prerequisites'],
  ]
  if (f.get('min_grade')) chips.push({ key: 'mg', label: `Avg ${f.get('min_grade')}+`, clear: () => f.set({ min_grade: null }) })
  flags.forEach(([k, l]) => f.get(k) === 'true' && chips.push({ key: k, label: l, clear: () => f.set({ [k]: null }) }))
  if (f.get('sort') === 'fits' && f.get('avoid_slot_clash') !== 'true') chips.push({ key: 'sortfits', label: 'No clash with my timetable', clear: () => f.set({ sort: null }) })
  return chips
}

let ajax = null
const CourseFinderContainer = () => {
  const f = useFilters()
  const meta = useFilterMeta()
  const { isDesktop } = useResponsive()
  const [data, setData] = useState({ count: 0, results: [] })
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState(f.get('q') ?? '')
  const [sheet, setSheet] = useState(false)
  const mineRedux = useSelector(selectAllTimetable).length
  const mineCount = (() => {
    try {
      return JSON.parse(localStorage.getItem('cf-resobin-v1') || '{}').timetable?.length || mineRedux
    } catch (e) {
      return mineRedux
    }
  })()
  const listTop = useRef(null)
  const searchTimer = useRef(null)

  const qsString = window.location.search
  const params = useMemo(() => {
    const qs = new URLSearchParams(qsString)
    const o = Object.fromEntries(qs)
    return { ...o, page_size: PAGE }
  }, [qsString])

  useEffect(() => {
    const run = async () => {
      setLoading(true)
      try {
        if (ajax) ajax.cancel()
        ajax = axios.CancelToken.source()
        const res = await API.courses.list({ params, cancelToken: ajax.token })
        setData({ count: res?.count ?? 0, results: res?.results ?? [] })
      } catch (e) {
        if (axios.isCancel(e)) return
        toast({ status: 'error', content: String(e), key: 'course-list' })
      }
      setLoading(false)
    }
    run()
  }, [params])

  const onSearch = (e) => {
    const v = e.target.value
    setSearch(v)
    clearTimeout(searchTimer.current)
    searchTimer.current = setTimeout(() => f.set({ q: v }), 250)
  }

  const chips = useActiveChips(f, meta)
  const [saved, setSaved] = useLocal(SAVED, [])
  const [saveOpen, setSaveOpen] = useState(false)
  const [saveName, setSaveName] = useState('')
  const backupFor = f.get('backup_for')
  const currentQuery = () => {
    const qs = new URLSearchParams(window.location.search)
    ;['p', 'backup_for'].forEach((k) => qs.delete(k))
    return qs.toString()
  }
  const saveSearch = () => {
    const name = saveName.trim() || chips.map((c) => c.label).slice(0, 3).join(', ') || f.get('q') || 'My search'
    const query = currentQuery()
    setSaved([{ id: Date.now(), name, query }, ...saved.filter((s) => s.query !== query)].slice(0, 12))
    setSaveOpen(false)
    setSaveName('')
    toast({ status: 'success', content: `Saved “${name}” — find it here, on Home and in search (Ctrl K)`, key: 'saved' })
  }
  const canSave = chips.length > 0 || !!f.get('q') || !!f.get('sort')
  const page = parseInt(f.get('p'), 10) || 1
  const sort = f.get('sort') ?? ''

  const goPage = (p) => {
    f.set({ p })
    listTop.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const clearAll = () => {
    f.clearAll()
  }

  const results = (
    <>
      {backupFor && (
        <BackupBanner>
          <div>
            <b>Picking a backup for {backupFor}</b>
            <span>Showing courses that would fit your timetable if {backupFor} were dropped. Tap “Add as backup” on any of them.</span>
          </div>
          <div className="acts">
            <Link to="/timetable/week">Back to timetable</Link>
            <button type="button" onClick={() => f.set({ backup_for: null })}>
              Exit
            </button>
          </div>
        </BackupBanner>
      )}

      {saved.length > 0 && (
        <SavedRow>
          <Star size="15" />
          {saved.map((s) => (
            <span key={s.id} className={currentQuery() === s.query ? 'on' : ''}>
              <Link to={`/courses?${s.query}${backupFor ? `&backup_for=${encodeURIComponent(backupFor)}` : ''}`}>{s.name}</Link>
              <button type="button" aria-label={`Delete ${s.name}`} onClick={() => setSaved(saved.filter((x) => x.id !== s.id))}>
                <X size="12" />
              </button>
            </span>
          ))}
        </SavedRow>
      )}

      <Toolbar ref={listTop}>
        <Count>
          {loading ? 'Searching…' : `${data.count.toLocaleString()} course${data.count === 1 ? '' : 's'}`}
        </Count>
        <SortSelect
          value={sort}
          onChange={(v) => {
            f.set({ sort: v })
            if (v === 'fits' && !mineCount) toast({ status: 'info', content: 'Add courses to your timetable first — then this hides everything that clashes', key: 'fits' })
          }}
          options={SORTS}
          dropdownMatchSelectWidth={false}
          dropdownClassName="cf-dark-dropdown"
          placement="bottomRight"
          bordered={false}
          getPopupContainer={(t) => t.parentNode}
        />
      </Toolbar>

      {chips.length > 0 && (
        <ChipRow>
          {chips.map((c) => (
            <ActiveChip key={c.key} type="button" onClick={c.clear}>
              {c.label}
              <X size="14" />
            </ActiveChip>
          ))}
          <ClearLink type="button" onClick={clearAll}>
            Clear all
          </ClearLink>
        </ChipRow>
      )}

      {canSave && !saved.some((s) => s.query === currentQuery()) && (
        <Popover
          trigger="click"
          visible={saveOpen}
          onVisibleChange={setSaveOpen}
          placement="bottomLeft"
          content={
            <SaveBox
              onSubmit={(e) => {
                e.preventDefault()
                saveSearch()
              }}
            >
              <input autoFocus value={saveName} onChange={(e) => setSaveName(e.target.value)} placeholder={chips.map((c) => c.label).slice(0, 3).join(', ') || 'Name this search'} maxLength={40} />
              <button type="submit">Save</button>
            </SaveBox>
          }
        >
          <SaveLink type="button">
            <Star size="14" /> Save this search
          </SaveLink>
        </Popover>
      )}

      <CardSplitSkeleton active={loading} />
      <NotFoundSearch active={!loading && !data.count} />

      <TransitionGroup>
        {!loading &&
          data.results.map((c) => (
            <CSSTransition key={c.code} timeout={180} unmountOnExit classNames="card">
              <CardTransition>
                <CourseItem courseData={c} />
              </CardTransition>
            </CSSTransition>
          ))}
      </TransitionGroup>

      {!loading && (
        <Pagination pageSize={PAGE} current={page} responsive showSizeChanger={false} hideOnSinglePage onChange={goPage} total={data.count} />
      )}
    </>
  )

  return (
    <>
      <SheetStyles />
      <SearchBar>
        <StyledInput
          size="large"
          placeholder="Search code, title, professor or topic"
          allowClear
          maxLength={100}
          onChange={onSearch}
          value={search}
          prefix={loading ? <LoadingOutlined style={{ marginRight: 8 }} /> : <Search size="18" style={{ marginRight: 8, opacity: 0.7 }} />}
        />
        {!isDesktop && (
          <FilterBtn type="button" onClick={() => setSheet(true)} $active={chips.length > 0}>
            <Adjustments size="20" />
            <span>Filters</span>
            {chips.length > 0 && <b>{chips.length}</b>}
          </FilterBtn>
        )}
      </SearchBar>

      {results}

      {isDesktop && (
        <Aside
          title="Filters"
          subtitle={
            chips.length > 0 && (
              <ClearLink type="button" onClick={clearAll}>
                Reset all
              </ClearLink>
            )
          }
        >
          <CourseFinderFilterForm />
        </Aside>
      )}

      {!isDesktop && (
        <Drawer
          className="filter-sheet"
          placement="bottom"
          height="88vh"
          visible={sheet}
          onClose={() => setSheet(false)}
          title="Filters"
          extra={
            chips.length > 0 && (
              <ClearLink type="button" onClick={clearAll}>
                Reset all
              </ClearLink>
            )
          }
          footer={
            <ShowBtn type="button" onClick={() => setSheet(false)}>
              {loading ? 'Updating…' : `Show ${data.count.toLocaleString()} course${data.count === 1 ? '' : 's'}`}
            </ShowBtn>
          }
        >
          <CourseFinderFilterForm />
        </Drawer>
      )}
    </>
  )
}

export default CourseFinderContainer

const SearchBar = styled.div`
  position: sticky;
  top: ${({ theme }) => theme.headerHeight};
  z-index: 6;
  display: flex;
  gap: 0.5rem;
  align-items: center;
  padding: 0.5rem 0 0.75rem;
  background: linear-gradient(
    0deg,
    ${({ theme }) => rgba(theme.darksecondary, 0)} 0%,
    ${({ theme }) => rgba(theme.darksecondary, 1)} 35%
  );
`

const StyledInput = styled(Input)`
  flex: 1;
  height: 2.75rem;
  color: ${({ theme }) => theme.textColor};
  font-size: 1rem;
  background: ${({ theme }) => theme.secondary};
  border: 1px solid transparent;
  border-radius: 0.75rem;
  box-shadow: 0 0 0.5rem rgb(0 0 0 / 30%);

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

const FilterBtn = styled.button`
  position: relative;
  display: inline-flex;
  flex-shrink: 0;
  gap: 0.375rem;
  align-items: center;
  height: 2.75rem;
  padding: 0 0.875rem;
  color: ${({ theme, $active }) => ($active ? theme.darksecondary : theme.textColor)};
  font-weight: 600;
  background: ${({ theme, $active }) => ($active ? theme.primary : theme.secondary)};
  border: 0;
  border-radius: 0.75rem;
  box-shadow: 0 0 0.5rem rgb(0 0 0 / 30%);
  cursor: pointer;

  b {
    display: inline-grid;
    place-items: center;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 0.25rem;
    color: ${({ theme }) => theme.primary};
    font-size: 0.75rem;
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 999px;
  }

  @media ${device.max.xs} {
    span {
      display: none;
    }
  }
`

const Toolbar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: 0.25rem 0.25rem 0.5rem;
  scroll-margin-top: 7rem;
`

const Count = styled.h2`
  margin: 0;
  white-space: nowrap;
  color: ${({ theme }) => theme.primary};
  font-weight: 700;
  font-size: 1.25rem;
`

const SortSelect = styled(Select)`
  min-width: 9.5rem;
  max-width: 60%;

  .ant-select-selection-item {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  color: ${({ theme }) => theme.textColorInactive};
  text-align: right;

  .ant-select-selector {
    padding-right: 1.5rem !important;
    color: ${({ theme }) => theme.textColor};
  }

  .ant-select-arrow {
    color: ${({ theme }) => theme.textColorInactive};
  }
`

const ChipRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.375rem;
  align-items: center;
  margin: 0 0.25rem 0.875rem;
`

const ActiveChip = styled.button`
  display: inline-flex;
  gap: 0.25rem;
  align-items: center;
  height: 1.875rem;
  padding: 0 0.5rem 0 0.75rem;
  color: ${({ theme }) => theme.primary};
  font-size: 0.8125rem;
  background: ${({ theme }) => rgba(theme.primary, 0.12)};
  border: 1px solid ${({ theme }) => rgba(theme.primary, 0.35)};
  border-radius: 999px;
  cursor: pointer;

  &:hover {
    background: ${({ theme }) => rgba(theme.primary, 0.2)};
  }
`

const ClearLink = styled.button`
  padding: 0 0.25rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;
  text-decoration: underline;
  background: none;
  border: 0;
  cursor: pointer;
`

const ShowBtn = styled.button`
  width: 100%;
  height: 3rem;
  color: ${({ theme }) => theme.darksecondary};
  font-weight: 700;
  font-size: 1rem;
  background: ${({ theme }) => theme.primary};
  border: 0;
  border-radius: 0.75rem;
  cursor: pointer;
`

const CardTransition = styled.div`
  margin-bottom: 0.875rem;

  &.card-enter {
    transform: translateY(4px);
    opacity: 0;
  }

  &.card-enter-active {
    transform: none;
    opacity: 1;
    transition: opacity 180ms, transform 180ms;
  }

  &.card-exit {
    opacity: 1;
  }

  &.card-exit-active {
    opacity: 0;
    transition: opacity 100ms;
  }
`

const SheetStyles = createGlobalStyle`
  .cf-dark-dropdown {
    padding: 0.375rem;
    background: ${({ theme }) => theme.secondary};
    border: 1px solid ${({ theme }) => theme.dividerColor};
    border-radius: 0.75rem;
    box-shadow: 0 8px 24px rgb(0 0 0 / 45%);
  }

  .cf-dark-dropdown .ant-select-item {
    padding: 0.5rem 0.75rem;
    color: ${({ theme }) => theme.textColor};
    font-size: 0.875rem;
    border-radius: 0.5rem;
  }

  .cf-dark-dropdown .ant-select-item-option-active:not(.ant-select-item-option-selected) {
    background: ${({ theme }) => theme.darksecondary};
  }

  .cf-dark-dropdown .ant-select-item-option-selected {
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    background: ${({ theme }) => theme.primary};
  }

  .filter-sheet .ant-drawer-content {
    background: ${({ theme }) => theme.secondary};
    border-radius: 1rem 1rem 0 0;
  }

  .filter-sheet .ant-drawer-header {
    background: ${({ theme }) => theme.secondary};
    border-bottom: 1px solid ${({ theme }) => theme.dividerColor};
  }

  .filter-sheet .ant-drawer-title {
    color: ${({ theme }) => theme.textColor};
    font-weight: 700;
    font-size: 1.125rem;
  }

  .filter-sheet .ant-drawer-close {
    color: ${({ theme }) => theme.textColorInactive};
  }

  .filter-sheet .ant-drawer-body {
    padding: 1rem 1.25rem;
  }

  .filter-sheet .ant-drawer-footer {
    padding: 0.75rem 1rem calc(0.75rem + env(safe-area-inset-bottom));
    background: ${({ theme }) => theme.secondary};
    border-top: 1px solid ${({ theme }) => theme.dividerColor};
  }

  .filter-sheet .ant-drawer-content-wrapper {
    border-radius: 1rem 1rem 0 0;
    overflow: hidden;
  }
`

const BackupBanner = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem 1rem;
  align-items: center;
  justify-content: space-between;
  margin: 0 0 0.875rem;
  padding: 0.875rem 1rem;
  color: ${({ theme }) => theme.textColor};
  background: ${({ theme }) => rgba(theme.primary, 0.14)};
  border: 1px solid ${({ theme }) => rgba(theme.primary, 0.45)};
  border-radius: 0.75rem;

  b {
    display: block;
    color: ${({ theme }) => theme.primary};
  }

  span {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.8125rem;
  }

  .acts {
    display: flex;
    gap: 0.75rem;
    align-items: center;
  }

  .acts a {
    font-size: 0.8125rem;
  }

  .acts button {
    height: 2rem;
    padding: 0 0.75rem;
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.secondary};
    border: 0;
    border-radius: 0.5rem;
    cursor: pointer;
  }
`

const SavedRow = styled.div`
  display: flex;
  gap: 0.375rem;
  align-items: center;
  margin: 0 0.25rem 0.5rem;
  padding-bottom: 0.25rem;
  overflow-x: auto;
  color: ${({ theme }) => theme.primary};
  scrollbar-width: none;

  > span {
    display: inline-flex;
    flex: none;
    gap: 0.125rem;
    align-items: center;
    padding: 0.1875rem 0.25rem 0.1875rem 0.625rem;
    background: ${({ theme }) => theme.secondary};
    border: 1px solid transparent;
    border-radius: 999px;
  }

  > span.on {
    border-color: ${({ theme }) => theme.primary};
  }

  a {
    color: ${({ theme }) => theme.textColor};
    font-size: 0.8125rem;
    white-space: nowrap;
  }

  button {
    display: grid;
    place-items: center;
    padding: 0.125rem;
    color: ${({ theme }) => theme.textColorInactive};
    background: none;
    border: 0;
    cursor: pointer;
  }
`

const SaveLink = styled.button`
  display: inline-flex;
  gap: 0.375rem;
  align-items: center;
  margin: -0.375rem 0.25rem 0.875rem;
  padding: 0;
  color: ${({ theme }) => theme.primary};
  font-size: 0.8125rem;
  background: none;
  border: 0;
  cursor: pointer;
`

const SaveBox = styled.form`
  display: flex;
  gap: 0.375rem;

  input {
    width: 14rem;
    height: 2rem;
    padding: 0 0.625rem;
    font-size: 0.875rem;
    border: 1px solid #ccc;
    border-radius: 0.375rem;
    outline: none;
  }

  button {
    height: 2rem;
    padding: 0 0.75rem;
    color: #fff;
    font-weight: 600;
    background: #6d5bd0;
    border: 0;
    border-radius: 0.375rem;
    cursor: pointer;
  }
`
