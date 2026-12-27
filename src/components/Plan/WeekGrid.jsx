import { readableColor, rgba } from 'polished'
import styled from 'styled-components/macro'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const hm = (x) => `${Math.floor(x / 60)}:${String(x % 60).padStart(2, '0')}`

// side-by-side lanes for blocks that overlap
const lanes = (list) => {
  const out = []
  let group = []
  let ends = []
  let end = -1
  const flush = () => out.push(...group.map((g) => ({ ...g, lanes: ends.length })))
  ;[...list].sort((x, y) => x.a - y.a || x.b - y.b).forEach((e) => {
    if (e.a >= end) { flush(); group = []; ends = []; end = -1 }
    let l = ends.findIndex((x) => x <= e.a)
    if (l < 0) l = ends.length
    ends[l] = e.b
    end = Math.max(end, e.b)
    group.push({ ...e, lane: l })
  })
  flush()
  return out
}

const WeekGrid = ({ entries, colorOf, onOpen, hour = 34 }) => {
  const all = entries.flatMap((e) => e.meets.map((m) => ({ ...m, e, clash: e.clashes.some((c) => c.day === m.day && c.start < hm2(m.b) && hm2(m.a) < c.end) })))
  const days = all.some((m) => m.day === 'Sat') ? DAYS : DAYS.slice(0, 5)
  const from = Math.min(8 * 60, ...all.map((m) => Math.floor(m.a / 60) * 60))
  const to = Math.max(18 * 60, ...all.map((m) => Math.ceil(m.b / 60) * 60))
  const hours = Array.from({ length: (to - from) / 60 + 1 }, (_, i) => from + i * 60)
  const y = (t) => ((t - from) / 60) * hour

  return (
    <Grid style={{ gridTemplateColumns: `2rem repeat(${days.length}, minmax(0, 1fr))` }}>
      <span />
      {days.map((d) => <Day key={d}>{d}</Day>)}
      <Col style={{ height: y(to) }}>
        {hours.map((h) => <Hour key={h} style={{ top: y(h) }}>{h / 60 > 12 ? h / 60 - 12 : h / 60}</Hour>)}
      </Col>
      {days.map((d) => (
        <Col key={d} $line style={{ height: y(to), backgroundSize: `100% ${hour}px` }}>
          {lanes(all.filter((m) => m.day === d)).map((m) => {
            const c = colorOf(m.e.code)
            return (
              <Block
                key={`${m.e.code}${m.a}${m.slot}`}
                type="button"
                $clash={m.clash}
                title={`${m.e.code} ${m.e.title}, ${m.day} ${hm(m.a)}–${hm(m.b)}${m.e.draft ? ' (draft)' : ''}`}
                onClick={() => onOpen(m.e)}
                style={{
                  top: y(m.a) + 1,
                  height: y(m.b) - y(m.a) - 2,
                  left: `${(m.lane / m.lanes) * 100}%`,
                  width: `calc(${100 / m.lanes}% - 2px)`,
                  color: m.e.draft ? '#fff' : readableColor(c),
                  background: m.e.draft ? rgba(c, 0.22) : c,
                  border: m.e.draft ? `1.5px dashed ${c}` : undefined,
                }}
              >
                <b>{m.e.code}</b>
                <span>{hm(m.a)}</span>
              </Block>
            )
          })}
        </Col>
      ))}
    </Grid>
  )
}
const hm2 = (x) => `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`

export default WeekGrid

const Grid = styled.div`
  display: grid;
  gap: 0 3px;
`

const Day = styled.span`
  padding-bottom: 0.25rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.75rem;
  text-align: center;
`

const Col = styled.div`
  position: relative;
  ${({ $line, theme }) => $line && `
    background-image: linear-gradient(${theme.dividerColor} 1px, transparent 1px);
    border-radius: 4px;
  `}
`

const Hour = styled.span`
  position: absolute;
  right: 4px;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.6875rem;
  line-height: 1;
  transform: translateY(-1px);
`

const Block = styled.button`
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 0 1px;
  overflow: hidden;
  font-size: 0.6875rem;
  line-height: 1.2;
  border: 0;
  border-radius: 5px;
  outline: ${({ $clash }) => ($clash ? '2px solid #ff5a52' : 'none')};
  outline-offset: -2px;
  cursor: pointer;

  b {
    max-width: 100%;
    overflow: hidden;
    font-weight: 600;
    white-space: nowrap;
  }

  span {
    font-size: 0.625rem;
    opacity: 0.8;
  }

  &:focus-visible {
    box-shadow: 0 0 0 2px #fff;
  }
`
