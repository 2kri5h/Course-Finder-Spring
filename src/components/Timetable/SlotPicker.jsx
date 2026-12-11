import { Modal, Switch, Spin } from 'antd'
import { useEffect, useState } from 'react'
import { useDispatch } from 'react-redux'
import { Link } from 'react-router-dom'
import styled, { createGlobalStyle } from 'styled-components/macro'

import { toast } from 'components/shared'
import { API } from 'config/api'
import { rows } from 'data/timetable'
import { coursePageUrl } from 'helpers'
import { updateTimetable } from 'store/userSlice'

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']

// Lists every course meeting in the clicked cell of the week grid and lets you add it.
const SlotPicker = ({ cell, onClose, onAdded }) => {
  const dispatch = useDispatch()
  const [onlyFits, setOnlyFits] = useState(true)
  const [list, setList] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [busy, setBusy] = useState(null)

  useEffect(() => {
    if (!cell) return
    const run = async () => {
      setLoading(true)
      try {
        const at = `${cell.day + 1}-${cell.row}`
        const all = await API.courses.list({ params: { at, page_size: 0 } })
        const fit = await API.courses.list({ params: { at, page_size: 0, avoid_slot_clash: 'true' } })
        setTotal(all.length)
        setList(onlyFits ? fit : all)
      } catch (e) {
        toast({ status: 'error', content: String(e) })
      }
      setLoading(false)
    }
    run()
  }, [cell, onlyFits])

  const add = async (course, item) => {
    try {
      setBusy(item.id)
      await API.profile.timetable.add({ id: item.id })
      dispatch(updateTimetable(item.id))
      toast({ status: 'success', content: `Added ${course.code}${item.division !== 'Main' ? ` (${item.division})` : ''}` })
      onAdded()
      setList((l) => l.filter((c) => c.code !== course.code))
    } catch (e) {
      toast({ status: 'error', content: String(e) })
    }
    setBusy(null)
  }

  const time = cell ? rows[cell.row]?.title : ''

  return (
    <>
    <PickerStyles />
    <Modal
      className="slot-picker"
      visible={!!cell}
      onCancel={onClose}
      footer={null}
      title={cell ? `${DAYS[cell.day]} · ${time}` : ''}
      width={560}
      bodyStyle={{ padding: 0 }}
    >
      <Bar>
        <span>
          {loading ? 'Loading…' : `${list.length} of ${total} course${total === 1 ? '' : 's'} at this time`}
        </span>
        <label>
          Only ones that fit my timetable <Switch size="small" checked={onlyFits} onChange={setOnlyFits} />
        </label>
      </Bar>
      <Spin spinning={loading}>
        <List>
          {!loading && !list.length && (
            <Empty>{total ? 'Everything at this time clashes with your timetable.' : 'No courses run at this time.'}</Empty>
          )}
          {list.map((c) => {
            const items = c.semester?.[0]?.timetable ?? []
            return (
              <Row key={c.code}>
                <div className="info">
                  <Link to={coursePageUrl(c.code, c.title)} onClick={onClose}>
                    <b>{c.code}</b> {c.title}
                  </Link>
                  <small>
                    {c.credits} credits · {c.department?.name}
                  </small>
                </div>
                <div className="acts">
                  {items.map((it, k) => {
                    const dup = items.filter((x) => x.division === it.division).length > 1
                    const sl = [...it.lectureSlots, ...it.tutorialSlots].join(', ')
                    const label = items.length > 1 ? `${it.division}${dup ? ` · ${sl || k + 1}` : ''}` : 'Add'
                    return (
                      <AddBtn key={it.id} disabled={busy === it.id} onClick={() => add(c, it)} title={sl}>
                        + {label}
                      </AddBtn>
                    )
                  })}
                </div>
              </Row>
            )
          })}
        </List>
      </Spin>
    </Modal>
    </>
  )
}

export default SlotPicker

const Bar = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.75rem 1.5rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;
  border-bottom: 1px solid ${({ theme }) => theme.border || 'rgba(255,255,255,0.08)'};

  label {
    display: flex;
    gap: 0.5rem;
    align-items: center;
  }
`

const List = styled.div`
  max-height: 60vh;
  min-height: 6rem;
  overflow: auto;
`

const Row = styled.div`
  display: flex;
  gap: 0.75rem;
  align-items: center;
  justify-content: space-between;
  padding: 0.625rem 1.5rem;
  border-bottom: 1px solid rgba(127, 127, 127, 0.12);

  .info {
    flex: 1;
    min-width: 0;
  }

  .info a {
    display: block;
    overflow: hidden;
    color: ${({ theme }) => theme.textColor};
    white-space: nowrap;
    text-overflow: ellipsis;
  }

  small {
    color: ${({ theme }) => theme.textColorInactive};
  }

  .acts {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    max-width: 55%;
    gap: 0.25rem;
  }
`

const AddBtn = styled.button`
  padding: 0.25rem 0.625rem;
  color: ${({ theme }) => theme.darksecondary};
  font-weight: 600;
  font-size: 0.75rem;
  white-space: nowrap;
  background: ${({ theme }) => theme.primary};
  border: 0;
  border-radius: 0.5rem;
  cursor: pointer;

  &:disabled {
    opacity: 0.5;
  }
`

const Empty = styled.div`
  padding: 2rem 1.5rem;
  color: ${({ theme }) => theme.textColorInactive};
  text-align: center;
`

const PickerStyles = createGlobalStyle`
  .slot-picker .ant-modal-content,
  .slot-picker .ant-modal-header {
    color: ${({ theme }) => theme.textColor};
    background: ${({ theme }) => theme.secondary};
  }

  .slot-picker .ant-modal-content {
    overflow: hidden;
    border-radius: 0.75rem;
  }

  .slot-picker .ant-modal-header {
    border-bottom: 1px solid rgba(127, 127, 127, 0.15);
  }

  .slot-picker .ant-modal-title {
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
  }

  .slot-picker .ant-modal-close {
    color: ${({ theme }) => theme.textColorInactive};
  }
`
