import {
  AcademicCap,
  BookOpen,
  Calendar,
  Clock,
  Home,
  Search,
  Star,
  SwitchHorizontal as SwitchIcon,
  UserGroup,
  Bookmark,
} from '@styled-icons/heroicons-outline'
import { Modal } from 'antd'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import styled, { createGlobalStyle } from 'styled-components/macro'

import { API } from 'config/api'
import { RECENT, SAVED, useLocal } from 'config/localStore'
import { coursePageUrl } from 'helpers'

const PAGES = [
  { label: 'Home', to: '/', icon: Home, keys: 'home dashboard' },
  { label: 'Courses', to: '/courses', icon: BookOpen, keys: 'courses browse find search filter' },
  { label: 'Timetable', to: '/timetable/week', icon: Calendar, keys: 'timetable schedule week clash plan' },
  { label: 'Plan my semester', to: '/plan', icon: Calendar, keys: 'plan recommend recommender suggestions for you interests draft timetable' },
  { label: 'CME planner', to: '/cme', icon: UserGroup, keys: 'cme multidisciplinary foundation basket concentration planner completed credits facad' },
  { label: 'Professors', to: '/professors', icon: UserGroup, keys: 'professors profs faculty instructors' },
  { label: 'Past semesters', to: '/past', icon: Clock, keys: 'past semesters history autumn spring archive' },
  { label: 'Compare courses', to: '/compare', icon: SwitchIcon, keys: 'compare side by side' },
  { label: 'Favourites', to: '/favourites', icon: Bookmark, keys: 'favourites saved bookmarks' },
]


const CommandPalette = () => {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [q, setQ] = useState('')
  const [courses, setCourses] = useState([])
  const [profs, setProfs] = useState([])
  const [active, setActive] = useState(0)
  const [recent] = useLocal(RECENT, [])
  const [saved] = useLocal(SAVED, [])
  const inputRef = useRef(null)
  const listRef = useRef(null)

  useEffect(() => {
    const onKey = (e) => {
      const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable
      if ((e.key === 'k' || e.key === 'K') && (e.metaKey || e.ctrlKey)) {
        e.preventDefault()
        setOpen((o) => !o)
      } else if (e.key === '/' && !typing) {
        e.preventDefault()
        setOpen(true)
      }
    }
    const onOpen = () => setOpen(true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('cf-open-palette', onOpen)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('cf-open-palette', onOpen)
    }
  }, [])

  useEffect(() => {
    if (open) {
      setQ('')
      setActive(0)
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  // live search
  useEffect(() => {
    const term = q.trim()
    if (!term) {
      setCourses([])
      setProfs([])
      return undefined
    }
    let live = true
    const t = setTimeout(async () => {
      try {
        const [c, p] = await Promise.all([
          API.courses.list({ params: { q: term, page_size: 7 } }),
          API.profs.list({ params: { q: term, page_size: 4 } }),
        ])
        if (!live) return
        setCourses(c?.results ?? [])
        setProfs((p?.results ?? []).filter((x) => x.name.toLowerCase().includes(term.toLowerCase())))
      } catch (e) {
        /* ignore */
      }
    }, 120)
    return () => {
      live = false
      clearTimeout(t)
    }
  }, [q])

  const items = useMemo(() => {
    const term = q.trim().toLowerCase()
    const out = []
    if (!term) {
      recent.slice(0, 6).forEach((r) => out.push({ group: 'Recently viewed', icon: Clock, label: r.code, sub: r.title, to: coursePageUrl(r.code, r.title || r.code) }))
      saved.slice(0, 5).forEach((s) => out.push({ group: 'Saved searches', icon: Star, label: s.name, sub: 'Saved search', to: `/courses?${s.query}` }))
      PAGES.forEach((p) => out.push({ group: 'Go to', icon: p.icon, label: p.label, to: p.to }))
      return out
    }
    courses.forEach((c) => out.push({ group: 'Courses', icon: AcademicCap, label: c.code, sub: c.title, meta: `${c.credits} cr${c.grade?.mean != null ? ` · avg ${c.grade.mean.toFixed(1)}` : ''}`, to: coursePageUrl(c.code, c.title) }))
    if (courses.length >= 7) out.push({ group: 'Courses', icon: Search, label: `See all results for “${q.trim()}”`, to: `/courses?q=${encodeURIComponent(q.trim())}` })
    profs.forEach((p) => out.push({ group: 'Professors', icon: UserGroup, label: p.name, sub: p.teachingNow.length ? `Teaching ${p.teachingNow.slice(0, 3).join(', ')}` : 'Not teaching this semester', to: `/professors/${encodeURIComponent(p.name)}` }))
    saved.filter((s) => s.name.toLowerCase().includes(term)).forEach((s) => out.push({ group: 'Saved searches', icon: Star, label: s.name, sub: 'Saved search', to: `/courses?${s.query}` }))
    PAGES.filter((p) => `${p.label} ${p.keys}`.toLowerCase().includes(term)).forEach((p) => out.push({ group: 'Go to', icon: p.icon, label: p.label, to: p.to }))
    if (!courses.length && !profs.length) out.unshift({ group: 'Courses', icon: Search, label: `Search courses for “${q.trim()}”`, to: `/courses?q=${encodeURIComponent(q.trim())}` })
    return out
  }, [q, courses, profs, recent, saved])

  useEffect(() => setActive(0), [items.length])

  const go = useCallback(
    (item) => {
      if (!item) return
      setOpen(false)
      navigate(item.to)
    },
    [navigate]
  )

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive((a) => Math.min(items.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive((a) => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      go(items[active])
    }
  }

  useEffect(() => {
    listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  let lastGroup = null
  return (
    <>
      <PaletteStyles />
      <Modal visible={open} onCancel={() => setOpen(false)} footer={null} closable={false} className="cf-palette" width={620} style={{ top: '9vh' }} destroyOnClose>
        <InputRow>
          <Search size="20" />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKeyDown} placeholder="Jump to a course, professor or page…" aria-label="Search" />
          <kbd onClick={() => setOpen(false)} role="button" tabIndex={-1}>
            Esc
          </kbd>
        </InputRow>
        <List ref={listRef}>
          {items.map((it, i) => {
            const head = it.group !== lastGroup ? it.group : null
            lastGroup = it.group
            const Icon = it.icon
            return (
              <div key={`${it.group}-${it.label}-${String(i)}`}>
                {head && <Group>{head}</Group>}
                <Row data-idx={i} $on={i === active} onMouseMove={() => setActive(i)} onClick={() => go(it)}>
                  <Icon size="18" />
                  <span className="l">{it.label}</span>
                  {it.sub && <span className="s">{it.sub}</span>}
                  {it.meta && <span className="m">{it.meta}</span>}
                </Row>
              </div>
            )
          })}
          {!items.length && <Empty>Nothing found</Empty>}
        </List>
        <Foot>
          <span>
            <kbd>↑</kbd>
            <kbd>↓</kbd> move
          </span>
          <span>
            <kbd>Enter</kbd> open
          </span>
          <span>
            <kbd>Ctrl</kbd>
            <kbd>K</kbd> or <kbd>/</kbd> anywhere
          </span>
        </Foot>
      </Modal>
    </>
  )
}

export default CommandPalette

const PaletteStyles = createGlobalStyle`
  .cf-palette .ant-modal-content {
    overflow: hidden;
    background: ${({ theme }) => theme.secondary};
    border: 1px solid ${({ theme }) => theme.dividerColor};
    border-radius: 0.875rem;
    box-shadow: 0 24px 64px rgb(0 0 0 / 55%);
  }

  .cf-palette .ant-modal-body {
    padding: 0;
  }

  @media (max-width: 600px) {
    .cf-palette {
      top: 0.5rem !important;
      max-width: calc(100vw - 1rem);
    }
  }
`

const InputRow = styled.div`
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.875rem 1rem;
  color: ${({ theme }) => theme.textColorInactive};
  border-bottom: 1px solid ${({ theme }) => theme.dividerColor};

  input {
    flex: 1;
    min-width: 0;
    color: ${({ theme }) => theme.textColor};
    font-size: 1.0625rem;
    background: transparent;
    border: 0;
    outline: none;
  }

  input::placeholder {
    color: ${({ theme }) => theme.placeholder};
  }

  kbd {
    cursor: pointer;
  }
`

const List = styled.div`
  max-height: min(60vh, 28rem);
  padding: 0.375rem;
  overflow-y: auto;
`

const Group = styled.div`
  padding: 0.625rem 0.625rem 0.25rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-weight: 600;
  font-size: 0.6875rem;
  letter-spacing: 0.02em;
`

const Row = styled.div`
  display: flex;
  gap: 0.75rem;
  align-items: center;
  padding: 0.5625rem 0.625rem;
  color: ${({ theme, $on }) => ($on ? theme.darksecondary : theme.textColor)};
  background: ${({ theme, $on }) => ($on ? theme.primary : 'transparent')};
  border-radius: 0.5rem;
  cursor: pointer;

  svg {
    flex: none;
    opacity: 0.85;
  }

  .l {
    flex: none;
    font-weight: 600;
  }

  .s {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    white-space: nowrap;
    text-overflow: ellipsis;
    opacity: 0.8;
  }

  .m {
    flex: none;
    font-size: 0.75rem;
    opacity: 0.75;
  }
`

const Empty = styled.div`
  padding: 1.5rem;
  color: ${({ theme }) => theme.textColorInactive};
  text-align: center;
`

const Foot = styled.div`
  display: flex;
  gap: 1.25rem;
  padding: 0.5rem 1rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.75rem;
  border-top: 1px solid ${({ theme }) => theme.dividerColor};

  kbd {
    margin-right: 0.25rem;
  }

  @media (max-width: 600px) {
    display: none;
  }
`
