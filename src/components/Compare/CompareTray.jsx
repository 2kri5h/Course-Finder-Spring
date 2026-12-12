import { SwitchHorizontal as SwitchIcon, X } from '@styled-icons/heroicons-outline'
import { useLocation, useNavigate } from 'react-router-dom'
import styled from 'styled-components/macro'

import { COMPARE, useLocal } from 'config/localStore'
import { device } from 'styles/responsive'

// floating tray shown whenever something is picked for comparison
const CompareTray = () => {
  const [list, setList] = useLocal(COMPARE, [])
  const navigate = useNavigate()
  const location = useLocation()
  if (!list.length || location.pathname.startsWith('/compare')) return null

  return (
    <Tray role="region" aria-label="Compare tray">
      <SwitchIcon size="18" className="ic" />
      <div className="codes">
        {list.map((c) => (
          <span key={c.code}>
            {c.code}
            <button type="button" aria-label={`Remove ${c.code}`} onClick={() => setList(list.filter((x) => x.code !== c.code))}>
              <X size="12" />
            </button>
          </span>
        ))}
        {list.length < 2 && <em>pick one more</em>}
      </div>
      <button type="button" className="go" disabled={list.length < 2} onClick={() => navigate('/compare')}>
        Compare{list.length > 1 ? ` ${list.length}` : ''}
      </button>
      <button type="button" className="clear" onClick={() => setList([])} aria-label="Clear compare list">
        <X size="16" />
      </button>
    </Tray>
  )
}

export default CompareTray

const Tray = styled.div`
  position: fixed;
  bottom: 1rem;
  left: 50%;
  z-index: 90;
  display: flex;
  gap: 0.625rem;
  align-items: center;
  max-width: calc(100vw - 1.5rem);
  padding: 0.5rem 0.5rem 0.5rem 0.875rem;
  color: ${({ theme }) => theme.textColor};
  background: ${({ theme }) => theme.secondary};
  border: 1px solid ${({ theme }) => theme.primary};
  border-radius: 999px;
  box-shadow: 0 10px 30px rgb(0 0 0 / 50%);
  transform: translateX(-50%);

  @media ${device.max.md} {
    bottom: calc(4.5rem + env(safe-area-inset-bottom));
  }

  .ic {
    flex: none;
    color: ${({ theme }) => theme.primary};
  }

  .codes {
    display: flex;
    gap: 0.375rem;
    align-items: center;
    min-width: 0;
    overflow-x: auto;
    scrollbar-width: none;
  }

  .codes span {
    display: inline-flex;
    flex: none;
    gap: 0.25rem;
    align-items: center;
    padding: 0.125rem 0.25rem 0.125rem 0.5rem;
    font-weight: 600;
    font-size: 0.75rem;
    background: ${({ theme }) => theme.darksecondary};
    border-radius: 999px;
  }

  .codes span button {
    display: grid;
    place-items: center;
    padding: 0;
    color: ${({ theme }) => theme.textColorInactive};
    background: none;
    border: 0;
    cursor: pointer;
  }

  em {
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    font-style: normal;
    white-space: nowrap;
  }

  .go {
    flex: none;
    height: 2rem;
    padding: 0 0.875rem;
    color: ${({ theme }) => theme.darksecondary};
    font-weight: 700;
    font-size: 0.8125rem;
    background: ${({ theme }) => theme.primary};
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }

  .go:disabled {
    cursor: default;
    opacity: 0.5;
  }

  .clear {
    display: grid;
    flex: none;
    place-items: center;
    width: 2rem;
    height: 2rem;
    padding: 0;
    color: ${({ theme }) => theme.textColorInactive};
    background: none;
    border: 0;
    border-radius: 999px;
    cursor: pointer;
  }
`
