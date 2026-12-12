import { CheckCircle, ExclamationCircle, LightningBolt, Plus, Refresh, X } from '@styled-icons/heroicons-outline'
import { Drawer } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import styled, { createGlobalStyle } from 'styled-components/macro'

import { API } from 'config/api'
import { COMPARE, useLocal } from 'config/localStore'
import { device } from 'styles/responsive'

/* ----------------------------- backups ----------------------------- */
// Shown under each timetable course: alternatives to fall back on if it fills up.
export const BackupPanel = ({ primary, backups = [], onSwap, onRemove }) => {
  const navigate = useNavigate()
  return (
    <Panel>
      <div className="head">
        <span>{backups.length ? `Backups (${backups.length})` : 'No backup yet'}</span>
        <button type="button" onClick={() => navigate(`/courses?backup_for=${encodeURIComponent(primary)}&sort=fits`)}>
          <Plus size="13" /> Find backup
        </button>
      </div>
      {backups.map((b) => (
        <div className="b" key={b.id}>
          <Link to={`/courses/${b.course}`} title={b.title}>
            <b>{b.course}</b>
            {b.division !== 'Main' ? ` · ${b.division}` : ''}
          </Link>
          {b.clashesWith.length ? (
            <span className="bad" title={`Would clash with ${b.clashesWith.join(', ')}`}>
              <ExclamationCircle size="13" /> clashes {b.clashesWith[0]}
            </span>
          ) : (
            <span className="ok">
              <CheckCircle size="13" /> fits
            </span>
          )}
          <button type="button" className="swap" onClick={() => onSwap(b)} title={`Use ${b.course} instead of ${primary}`}>
            <Refresh size="13" /> Swap
          </button>
          <button type="button" className="x" aria-label={`Remove backup ${b.course}`} onClick={() => onRemove(b)}>
            <X size="13" />
          </button>
        </div>
      ))}
    </Panel>
  )
}

/* -------------------------- free-slot finder -------------------------- */
export const FreeSlotFinder = ({ refreshKey }) => {
  const [open, setOpen] = useState(false)
  const [slots, setSlots] = useState(null)
  const [cmp] = useLocal(COMPARE, [])
  const mobile = typeof window !== 'undefined' && window.innerWidth < 992

  useEffect(() => {
    if (!open) return
    setSlots(null)
    API.freeSlots.list().then(setSlots).catch(() => setSlots([]))
  }, [open, refreshKey])

  const free = (slots ?? []).filter((s) => s.free && s.fitting > 0)
  const labs = free.filter((s) => s.slot.startsWith('L'))
  const lectures = free.filter((s) => !s.slot.startsWith('L'))

  const Item = ({ s }) => (
    <SlotRow to={`/courses?slots=${s.slot}&avoid_slot_clash=true`} onClick={() => setOpen(false)}>
      <b>{/^\d/.test(s.slot) ? `Slot ${s.slot}` : `Lab ${s.slot}`}</b>
      <span className="t">{s.times}</span>
      <span className="n">{s.fitting} fit</span>
    </SlotRow>
  )

  return (
    <>
      <FinderStyles />
      <Fab type="button" onClick={() => setOpen(true)} $raised={cmp.length > 0}>
        <LightningBolt size="18" />
        <span>Fill a free slot</span>
      </Fab>
      <Drawer
        className="free-slot-drawer"
        visible={open}
        onClose={() => setOpen(false)}
        placement={mobile ? 'bottom' : 'right'}
        height="75vh"
        width={380}
        title="Your free slots"
      >
        <Intro>Slots where you have no class yet, with how many courses fit there without clashing. Tap one to see them.</Intro>
        {!slots && <Intro>Checking your timetable…</Intro>}
        {slots && !free.length && <Intro>No completely free slot has a fitting course — try the “No clash with my timetable” sort on Courses.</Intro>}
        {lectures.length > 0 && <GroupTitle>Lecture slots</GroupTitle>}
        {lectures.map((s) => (
          <Item key={s.slot} s={s} />
        ))}
        {labs.length > 0 && <GroupTitle>Lab slots</GroupTitle>}
        {labs.map((s) => (
          <Item key={s.slot} s={s} />
        ))}
      </Drawer>
    </>
  )
}

const Panel = styled.div`
  margin: -0.25rem 0 0.75rem;
  padding: 0.5rem 0.625rem 0.375rem;
  font-size: 0.75rem;
  background: ${({ theme }) => theme.darksecondary};
  border-radius: 0 0 0.625rem 0.625rem;

  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 0.25rem;
    color: ${({ theme }) => theme.textColorInactive};
  }

  .head button {
    display: inline-flex;
    gap: 0.125rem;
    align-items: center;
    padding: 0;
    color: ${({ theme }) => theme.primary};
    font-weight: 600;
    font-size: 0.75rem;
    background: none;
    border: 0;
    cursor: pointer;
  }

  .b {
    display: flex;
    gap: 0.375rem;
    align-items: center;
    padding: 0.25rem 0;
    border-top: 1px solid ${({ theme }) => theme.dividerColor};
  }

  .b a {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    color: ${({ theme }) => theme.textColor};
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .ok,
  .bad {
    display: inline-flex;
    gap: 0.125rem;
    align-items: center;
    white-space: nowrap;
  }

  .ok {
    color: #5cbf86;
  }

  .bad {
    color: #f08a7e;
  }

  .swap {
    display: inline-flex;
    gap: 0.125rem;
    align-items: center;
    height: 1.375rem;
    padding: 0 0.375rem;
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 600;
    font-size: 0.6875rem;
    background: ${({ theme }) => theme.primary};
    border: 0;
    border-radius: 0.25rem;
    cursor: pointer;
  }

  .x {
    display: grid;
    place-items: center;
    padding: 0;
    color: ${({ theme }) => theme.textColorInactive};
    background: none;
    border: 0;
    cursor: pointer;
  }
`

const Fab = styled.button`
  position: fixed;
  right: calc(${({ theme }) => theme.asideWidthRight} + 1.5rem);
  bottom: 1.5rem;
  z-index: 80;
  display: inline-flex;
  gap: 0.5rem;
  align-items: center;
  height: 3rem;
  padding: 0 1.125rem;
  color: ${({ theme }) => theme.darksecondary};
  font-weight: 700;
  font-size: 0.875rem;
  background: ${({ theme }) => theme.primary};
  border: 0;
  border-radius: 999px;
  box-shadow: 0 10px 28px rgb(0 0 0 / 45%);
  cursor: pointer;

  @media ${device.max.lg} {
    right: 1rem;
  }

  @media ${device.max.md} {
    bottom: calc(${({ $raised }) => ($raised ? '8.25rem' : '4.75rem')} + env(safe-area-inset-bottom));
    height: 2.75rem;
  }

  @media ${device.min.md} {
    bottom: ${({ $raised }) => ($raised ? '5rem' : '1.5rem')};
  }
`

const FinderStyles = createGlobalStyle`
  .free-slot-drawer .ant-drawer-content,
  .free-slot-drawer .ant-drawer-header {
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.secondary};
  }

  .free-slot-drawer .ant-drawer-header {
    border-bottom: 1px solid ${({ theme }) => theme.dividerColor};
  }

  .free-slot-drawer .ant-drawer-title {
    color: ${({ theme }) => theme.textColor};
    font-weight: 700;
  }

  .free-slot-drawer .ant-drawer-close {
    color: ${({ theme }) => theme.textColorInactive};
  }

  .free-slot-drawer.ant-drawer-bottom .ant-drawer-content-wrapper {
    overflow: hidden;
    border-radius: 1rem 1rem 0 0;
  }
`

const Intro = styled.p`
  margin: 0 0 0.75rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;
`

const GroupTitle = styled.h4`
  margin: 1rem 0 0.375rem;
  color: ${({ theme }) => theme.textColor};
  font-weight: 600;
  font-size: 0.8125rem;
`

const SlotRow = styled(Link)`
  display: grid;
  grid-template-columns: 4.5rem minmax(0, 1fr) auto;
  gap: 0.75rem;
  align-items: center;
  margin-bottom: 0.375rem;
  padding: 0.625rem 0.75rem;
  color: ${({ theme }) => theme.textColor};
  background: ${({ theme }) => theme.darksecondary};
  border: 1px solid transparent;
  border-radius: 0.625rem;

  .t {
    overflow: hidden;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  .n {
    color: ${({ theme }) => theme.primary};
    font-weight: 700;
    font-size: 0.8125rem;
  }

  &:hover {
    color: ${({ theme }) => theme.textColor};
    border-color: ${({ theme }) => theme.primary};
  }
`
