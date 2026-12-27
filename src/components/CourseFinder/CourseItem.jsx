import { ChevronDown, DocumentText, ExternalLink, SwitchHorizontal as SwitchIcon } from '@styled-icons/heroicons-outline'
import { Fragment, useState } from 'react'
import { useLocation, Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import FavoriteToggle from 'components/Favourites/FavoriteToggle'
import GradeStrip, { meanColor } from 'components/shared/GradeStrip'
import { hash, coursePageUrl } from 'helpers'
import { useColorPicker } from 'hooks'
import { device, fontSize } from 'styles/responsive'

import { toast } from 'components/shared'
import { COMPARE, COMPARE_MAX, openGrades, toggleCompare, useLocal } from 'config/localStore'

import AddToTimetable from './AddToTimetable'

const HighlightMatches = ({ content }) => {
  const location = useLocation()
  const search = (new URLSearchParams(location.search).get('q') || '').trim()
  if (!search) return content
  const esc = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`(${esc})`, 'gi')
  return content.split(re).map((part, i) =>
    part.toLowerCase() === search.toLowerCase() ? <Mark key={String(i)}>{part}</Mark> : <Fragment key={String(i)}>{part}</Fragment>
  )
}

const DAY_ORDER = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// one-line schedule for the first division that has timings
const scheduleLine = (schedule) => {
  const s = schedule?.find((x) => x.meets?.length)
  if (!s) return ''
  const meets = [...s.meets].sort((a, b) => DAY_ORDER.indexOf(a.day) - DAY_ORDER.indexOf(b.day))
  const sameTime = meets.every((m) => m.start === meets[0].start && m.end === meets[0].end)
  if (sameTime) return `${meets.map((m) => m.day).join(' · ')}  ${meets[0].start}–${meets[0].end}`
  return meets.map((m) => `${m.day} ${m.start}`).join(' · ')
}

const slotLabel = (groups) => {
  if (!groups?.length) return ''
  return groups.map((g) => (/^\d+$/.test(g) ? `Slot ${g}` : g)).join(' / ')
}

const CourseItem = ({ courseData }) => {
  const colorPicker = useColorPicker()
  const [showDesc, setShowDesc] = useState(false)
  const [cmp] = useLocal(COMPARE, [])
  const location = useLocation()
  const backupFor = location.pathname.startsWith('/courses') ? new URLSearchParams(location.search).get('backup_for') : null
  const { code, credits, department, title, description, isMinor, isHalfSemester, typeGroup, instructors, slotGroups, schedule, favoritedByCount, ascUrl, grade, needsConsent, offered, cmeBasket } = courseData

  const sched = scheduleLine(schedule)
  const profs = instructors ?? []
  const divisions = schedule?.length ?? 0

  return (
    <Card>
      <Top>
        <Dept style={{ color: colorPicker(hash(department.name)) }}>{department.name}</Dept>
        <Chips>
          {credits > 0 && <Chip $strong>{credits} cr</Chip>}
          {isMinor && <Chip $c="#e58be6">Minor</Chip>}
          {isHalfSemester && <Chip $c="#f0b35c">Half sem</Chip>}
          {typeGroup && typeGroup !== 'Theory' && <Chip $c="#7ddc8c">{typeGroup}</Chip>}
          {cmeBasket && <Chip $c="#5fd4c7" title="Counts toward a CME foundation basket">CME · {cmeBasket.replace(' & Social Sciences', '').replace(' & Rural Studies', ' & Rural')}</Chip>}
          {needsConsent && <Chip $c="#f08a7e" title="Instructor consent required">Consent</Chip>}
          {offered?.pattern === 'spring' && offered.spring > 1 && <Chip $c="#8fb8ff" title={`Ran only in Spring (${offered.spring} times since 2022) — not expected in Autumn`}>Spring only</Chip>}
          {offered?.pattern === 'autumn' && <Chip $c="#f0b35c" title="Previously only in Autumn">Usually Autumn</Chip>}
          {offered?.pattern === 'new' && <Chip $c="#7ddc8c" title="No grading record since 2022">New</Chip>}
        </Chips>
        <FavoriteToggle code={code} initialCount={favoritedByCount} />
      </Top>

      <TitleLink to={coursePageUrl(code, title)}>
        <h1><HighlightMatches content={code} /></h1>
        <h2><HighlightMatches content={title} /></h2>
      </TitleLink>

      <Meta>
        {(slotGroups?.length > 0 || sched) && (
          <span className="slot">
            {slotLabel(slotGroups)}
            {sched && <em>{sched}</em>}
          </span>
        )}
        {profs.length > 0 && (
          <span className="prof" title={profs.join(', ')}>
            {profs.slice(0, 2).join(', ')}
            {profs.length > 2 ? ` +${profs.length - 2}` : ''}
          </span>
        )}
        {divisions > 1 && <span>{divisions} divisions</span>}
      </Meta>

      {grade?.mean != null && (
        <GradeRow type="button" onClick={() => openGrades(courseData)} title="See grade stats">
          <span className="avg" style={{ color: meanColor(grade.mean) }}>
            {grade.mean.toFixed(2)}
            <small>avg</small>
          </span>
          <GradeStrip counts={grade.dist} height={7} style={{ flex: 1, minWidth: 0 }} />
          <span className="n">
            {grade.students.toLocaleString()} students · {grade.runs} sem
          </span>
        </GradeRow>
      )}

      {showDesc && <Desc>{description}</Desc>}

      <Actions>
        <Ghost type="button" $on={showDesc} disabled={!description?.length} onClick={() => setShowDesc((v) => !v)}>
          <DocumentText size="16" />
          {description?.length ? (showDesc ? 'Hide description' : 'Description') : 'No description'}
          {description?.length > 0 && <ChevronDown size="14" style={{ transform: showDesc ? 'rotate(180deg)' : 'none', transition: '150ms' }} />}
        </Ghost>
        {ascUrl && (
          <GhostA href={ascUrl} target="_blank" rel="noreferrer" title="Open on ASC">
            <ExternalLink size="16" /> <span>ASC</span>
          </GhostA>
        )}
        <Ghost type="button" $on={cmp.some((c) => c.code === code)} onClick={() => toggleCompare(courseData, () => toast({ status: 'info', content: `You can compare up to ${COMPARE_MAX} courses — remove one first`, key: 'cmp' }))} title="Compare side by side">
          <SwitchIcon size="16" />
          <span className="hide-xs">{cmp.some((c) => c.code === code) ? 'Comparing' : 'Compare'}</span>
        </Ghost>
        <Spacer />
        <AddToTimetable course={courseData} backupFor={backupFor && backupFor !== code ? backupFor : null} />
      </Actions>
    </Card>
  )
}

export default CourseItem

const Card = styled.article`
  padding: 1rem 1.25rem;
  background: ${({ theme }) => theme.secondary};
  border-radius: 0.75rem;
  box-shadow: 0 0 0.5rem rgb(0 0 0 / 25%);

  @media ${device.max.md} {
    padding: 0.875rem 1rem;
  }
`

const Top = styled.div`
  display: flex;
  gap: 0.5rem;
  align-items: center;
  min-height: 2rem;
`

const Dept = styled.span`
  flex: 1;
  min-width: 6rem;
  overflow: hidden;
  font-weight: 600;
  font-size: ${fontSize.static.xs};
  white-space: nowrap;
  text-overflow: ellipsis;
  opacity: 0.9;
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  flex-shrink: 1;
  gap: 0.25rem;
  justify-content: flex-end;
`

const Chip = styled.span`
  padding: 0.125rem 0.5rem;
  color: ${({ $c, theme }) => $c || theme.textColor};
  font-weight: ${({ $strong }) => ($strong ? 600 : 500)};
  font-size: 0.6875rem;
  white-space: nowrap;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 0.375rem;
`

const TitleLink = styled(Link)`
  display: flex;
  flex-wrap: wrap;
  gap: 0 0.5rem;
  align-items: baseline;
  margin-top: 0.125rem;
  color: ${({ theme }) => theme.textColor};

  h1 {
    margin: 0;
    color: inherit;
    font-weight: 600;
    font-size: ${fontSize.responsive.xl};
  }

  h2 {
    margin: 0;
    color: inherit;
    font-weight: 400;
    font-size: ${fontSize.responsive.md};
  }

  &:hover {
    color: ${({ theme }) => theme.textColor};
    text-decoration: underline;
  }
`

const Mark = styled.mark`
  padding: 0;
  color: ${({ theme }) => theme.secondary};
  background: ${({ theme }) => theme.primary};
`

const Meta = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 1rem;
  margin-top: 0.375rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;

  .slot {
    color: ${({ theme }) => theme.primary};
    font-weight: 500;
  }

  em {
    margin-left: 0.5rem;
    color: ${({ theme }) => theme.textColorInactive};
    font-weight: 400;
    font-style: normal;
  }

  .prof {
    max-width: 100%;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
  }
`

const GradeRow = styled.button`
  display: flex;
  width: 100%;
  padding: 0;
  text-align: left;
  background: none;
  border: 0;
  cursor: pointer;
  gap: 0.75rem;
  align-items: center;
  margin-top: 0.625rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.75rem;

  .avg {
    display: inline-flex;
    gap: 0.25rem;
    align-items: baseline;
    font-weight: 700;
    font-size: 0.9375rem;
  }

  .avg small {
    color: ${({ theme }) => theme.textColorInactive};
    font-weight: 400;
    font-size: 0.6875rem;
  }

  .n {
    white-space: nowrap;
  }

  &:hover {
    color: ${({ theme }) => theme.textColor};
  }

  @media ${device.max.xs} {
    .n {
      display: none;
    }
  }
`

const Desc = styled.p`
  margin: 0.75rem 0 0;
  padding: 0.75rem 0.875rem;
  color: ${({ theme }) => theme.textColor};
  font-size: 0.875rem;
  line-height: 1.6;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 0.5rem;
`

const Actions = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  margin-top: 0.875rem;

  @media ${device.max.xs} {
    > :last-child {
      flex: 1 1 100%;
    }
  }
`

const ghost = `
  display: inline-flex;
  gap: 0.375rem;
  align-items: center;
  height: 2.25rem;
  padding: 0 0.75rem;
  font-size: 0.8125rem;
  border-radius: 0.5rem;
  cursor: pointer;
`

const Ghost = styled.button`
  ${ghost}

  @media (max-width: 400px) {
    .hide-xs {
      display: none;
    }
  }

  color: ${({ theme, $on }) => ($on ? theme.primary : theme.textColor)};
  background: ${({ theme }) => theme.darksecondary};
  border: 1px solid ${({ theme, $on }) => ($on ? theme.primary : 'transparent')};

  &:disabled {
    cursor: default;
    opacity: 0.45;
  }
`

const GhostA = styled.a`
  ${ghost}
  color: ${({ theme }) => theme.textColor};
  background: ${({ theme }) => theme.darksecondary};

  &:hover {
    color: ${({ theme }) => theme.primary};
  }
`

const Spacer = styled.div`
  flex: 1;
`
