import { Tooltip } from 'antd'
import styled from 'styled-components/macro'

export const GRADES = ['AP', 'AA', 'AB', 'BB', 'BC', 'CC', 'CD', 'DD', 'FR', 'FF']
export const GRADE_POINTS = { AP: 10, AA: 10, AB: 9, BB: 8, BC: 7, CC: 6, CD: 5, DD: 4, FR: 0, FF: 0 }
export const GRADE_COLORS = {
  AP: '#1f8f6b',
  AA: '#2fa57c',
  AB: '#5cbf86',
  BB: '#9ccf73',
  BC: '#cfd463',
  CC: '#ecc55a',
  CD: '#ee9e4c',
  DD: '#e2723f',
  FR: '#c94a3a',
  FF: '#9e3329',
}

// counts may come with any key case (API camelizes keys) or as an array in GRADES order
export const normCounts = (counts) => {
  if (Array.isArray(counts)) return Object.fromEntries(GRADES.map((g, i) => [g, counts[i] || 0]))
  const out = {}
  Object.entries(counts || {}).forEach(([k, v]) => {
    out[k.toUpperCase()] = (out[k.toUpperCase()] || 0) + v
  })
  return out
}

export const meanOf = (counts) => {
  const c = normCounts(counts)
  const n = GRADES.reduce((s, g) => s + (c[g] || 0), 0)
  if (!n) return null
  return GRADES.reduce((s, g) => s + (c[g] || 0) * GRADE_POINTS[g], 0) / n
}

export const meanColor = (m) => {
  if (m == null) return undefined
  if (m >= 8.5) return GRADE_COLORS.AB
  if (m >= 7.5) return GRADE_COLORS.BB
  if (m >= 6.5) return GRADE_COLORS.CC
  return GRADE_COLORS.DD
}

const GradeStrip = ({ counts, height = 8, showLegend = false, style }) => {
  const c = normCounts(counts)
  const total = GRADES.reduce((s, g) => s + (c[g] || 0), 0)
  const others = Object.entries(c).filter(([g, v]) => !GRADES.includes(g) && v)
  if (!total) return null

  const tip = (
    <TipGrid>
      {GRADES.filter((g) => c[g]).map((g) => (
        <span key={g}>
          <i style={{ background: GRADE_COLORS[g] }} />
          {g}
          <b>{c[g]}</b>
          <em>{Math.round((c[g] * 100) / total)}%</em>
        </span>
      ))}
      {others.length > 0 && <small>{others.map(([g, v]) => `${g} ${v}`).join(' · ')}</small>}
    </TipGrid>
  )

  return (
    <div style={style}>
      <Tooltip title={tip} placement="top" mouseEnterDelay={0.1}>
        <Bar style={{ height }} role="img" aria-label={GRADES.filter((g) => c[g]).map((g) => `${g} ${c[g]}`).join(', ')}>
          {GRADES.map((g) => (c[g] ? <span key={g} style={{ flex: c[g], background: GRADE_COLORS[g] }} /> : null))}
        </Bar>
      </Tooltip>
      {showLegend && (
        <Legend>
          {GRADES.filter((g) => c[g]).map((g) => (
            <span key={g}>
              <i style={{ background: GRADE_COLORS[g] }} />
              {g} <b>{Math.round((c[g] * 100) / total)}%</b>
            </span>
          ))}
        </Legend>
      )}
    </div>
  )
}

export default GradeStrip

const Bar = styled.div`
  display: flex;
  gap: 1px;
  width: 100%;
  overflow: hidden;
  border-radius: 999px;
  cursor: default;

  span {
    min-width: 2px;
  }
`

const TipGrid = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0.125rem 1rem;
  font-size: 0.75rem;

  span {
    display: flex;
    gap: 0.375rem;
    align-items: center;
  }

  i {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 2px;
  }

  b {
    margin-left: auto;
  }

  em {
    width: 2.25rem;
    font-style: normal;
    text-align: right;
    opacity: 0.7;
  }

  small {
    grid-column: 1 / -1;
    opacity: 0.7;
  }
`

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.25rem 0.75rem;
  margin-top: 0.5rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.75rem;

  span {
    display: inline-flex;
    gap: 0.25rem;
    align-items: center;
  }

  i {
    width: 0.5rem;
    height: 0.5rem;
    border-radius: 2px;
  }

  b {
    color: ${({ theme }) => theme.textColor};
    font-weight: 500;
  }
`
