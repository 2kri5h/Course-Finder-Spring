import { Calendar, Check, ChevronDown } from '@styled-icons/heroicons-outline'
import { Dropdown, Menu } from 'antd'
import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import styled from 'styled-components/macro'

import { toast } from 'components/shared'
import { API } from 'config/api'
import { clashText } from 'config/localStore'
import { selectAllTimetable, updateTimetable } from 'store/userSlice'

const fmt = (meets) => {
  const days = [...new Set(meets.map((m) => m.day))]
  if (!meets.length) return 'No timing listed'
  return `${days.join(', ')} · ${meets[0].start}`
}

// Add / remove a course (one division) from the timetable, with clash feedback.
const AddToTimetable = ({ course, block = false, backupFor = null }) => {
  const dispatch = useDispatch()
  const mine = useSelector(selectAllTimetable)
  const [busy, setBusy] = useState(false)
  const [doneBackup, setDoneBackup] = useState(false)
  const items = course.semester?.[0]?.timetable ?? []
  const schedule = course.schedule ?? []
  const selected = items.find((t) => mine.includes(t.id))

  if (!items.length) return null

  if (backupFor) {
    const addBackup = async (item) => {
      try {
        setBusy(true)
        await API.backups.update({ primary: backupFor, id: item.id, action: 'add' })
        setDoneBackup(true)
        toast({ status: 'success', content: `${course.code} saved as a backup for ${backupFor}` })
      } catch (e) {
        toast({ status: 'error', content: String(e) })
      }
      setBusy(false)
    }
    if (doneBackup)
      return (
        <Btn $on $block={block} disabled>
          <Check size="16" /> Backup for {backupFor}
        </Btn>
      )
    if (items.length === 1)
      return (
        <Btn $block={block} disabled={busy} onClick={() => addBackup(items[0])}>
          <Calendar size="16" /> Add as backup
        </Btn>
      )
    return (
      <Dropdown
        trigger={['click']}
        placement="bottomRight"
        overlay={
          <Menu theme="dark">
            {items.map((it, i) => (
              <Menu.Item key={it.id} onClick={() => addBackup(it)}>
                <MenuRow>
                  <b>{it.division}</b>
                  <span>{[...it.lectureSlots, ...it.tutorialSlots].join(', ') || '—'}</span>
                  <small>{fmt(schedule[i]?.meets ?? [])}</small>
                </MenuRow>
              </Menu.Item>
            ))}
          </Menu>
        }
      >
        <Btn $block={block} disabled={busy}>
          <Calendar size="16" /> Add as backup <ChevronDown size="14" />
        </Btn>
      </Dropdown>
    )
  }

  const add = async (item) => {
    try {
      setBusy(true)
      if (selected) {
        await API.profile.timetable.remove({ id: selected.id })
        dispatch(updateTimetable(selected.id))
      }
      const res = await API.profile.timetable.add({ id: item.id })
      dispatch(updateTimetable(item.id))
      const clash = res?.clashes ?? []
      if (clash.length)
        toast({ status: 'warning', content: `Added ${course.code} — clashes with ${clashText(res.detail) || clash.join(', ')}` })
      else toast({ status: 'success', content: `Added ${course.code}${items.length > 1 ? ` (${item.division})` : ''} to timetable` })
    } catch (e) {
      toast({ status: 'error', content: String(e) })
    }
    setBusy(false)
  }

  const remove = async () => {
    try {
      setBusy(true)
      await API.profile.timetable.remove({ id: selected.id })
      dispatch(updateTimetable(selected.id))
      toast({ status: 'success', content: `Removed ${course.code}` })
    } catch (e) {
      toast({ status: 'error', content: String(e) })
    }
    setBusy(false)
  }

  const menu = (
    <Menu theme="dark">
      {items.map((it, i) => (
        <Menu.Item key={it.id} onClick={() => add(it)}>
          <MenuRow>
            <b>{it.division}</b>
            <span>{[...it.lectureSlots, ...it.tutorialSlots].join(', ') || '—'}</span>
            <small>{fmt(schedule[i]?.meets ?? [])}</small>
          </MenuRow>
        </Menu.Item>
      ))}
      {selected && (
        <Menu.Item key="rm" onClick={remove} danger>
          Remove from timetable
        </Menu.Item>
      )}
    </Menu>
  )

  if (selected && items.length === 1)
    return (
      <Btn $on $block={block} disabled={busy} onClick={remove} title="Remove from timetable">
        <Check size="16" /> In timetable
      </Btn>
    )

  if (items.length === 1)
    return (
      <Btn $block={block} disabled={busy} onClick={() => add(items[0])}>
        <Calendar size="16" /> Add to timetable
      </Btn>
    )

  return (
    <Dropdown overlay={menu} trigger={['click']} placement="bottomRight">
      <Btn $on={!!selected} $block={block} disabled={busy}>
        {selected ? <Check size="16" /> : <Calendar size="16" />}
        {selected ? `In timetable · ${selected.division}` : 'Add to timetable'}
        <ChevronDown size="14" />
      </Btn>
    </Dropdown>
  )
}

export default AddToTimetable

const Btn = styled.button`
  display: inline-flex;
  flex: ${({ $block }) => ($block ? '1' : 'none')};
  gap: 0.375rem;
  align-items: center;
  justify-content: center;
  height: 2.25rem;
  padding: 0 0.875rem;
  color: ${({ theme, $on }) => ($on ? theme.textColor : theme.darksecondary)};
  font-weight: 600;
  font-size: 0.8125rem;
  white-space: nowrap;
  background: ${({ theme, $on }) => ($on ? 'transparent' : theme.primary)};
  border: 1px solid ${({ theme }) => theme.primary};
  border-radius: 0.5rem;
  cursor: pointer;
  transition: filter 150ms;

  &:hover {
    filter: brightness(1.08);
  }

  &:disabled {
    opacity: 0.6;
  }
`

const MenuRow = styled.div`
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 0 0.75rem;
  min-width: 14rem;

  span {
    color: #d6c9f8;
    text-align: right;
  }

  small {
    grid-column: 1 / -1;
    opacity: 0.65;
  }
`
