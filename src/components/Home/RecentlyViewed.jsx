import { Clock, Star, X } from '@styled-icons/heroicons-outline'
import { Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import { RECENT, SAVED, useLocal } from 'config/localStore'
import { coursePageUrl } from 'helpers'

// Home: recently opened courses + saved searches, one tap away
const RecentlyViewed = () => {
  const [recent, setRecent] = useLocal(RECENT, [])
  const [saved, setSaved] = useLocal(SAVED, [])
  if (!recent.length && !saved.length) return null

  return (
    <Wrap>
      {recent.length > 0 && (
        <Block>
          <Head>
            <h3>
              <Clock size="16" /> Recently viewed
            </h3>
            <button type="button" onClick={() => setRecent([])}>
              Clear
            </button>
          </Head>
          <Row>
            {recent.slice(0, 10).map((r) => (
              <Card key={r.code} to={coursePageUrl(r.code, r.title || r.code)}>
                <b>{r.code}</b>
                <span>{r.title}</span>
              </Card>
            ))}
          </Row>
        </Block>
      )}
      {saved.length > 0 && (
        <Block>
          <Head>
            <h3>
              <Star size="16" /> Saved searches
            </h3>
          </Head>
          <Chips>
            {saved.map((s) => (
              <span key={s.id}>
                <Link to={`/courses?${s.query}`}>{s.name}</Link>
                <button type="button" aria-label={`Delete ${s.name}`} onClick={() => setSaved(saved.filter((x) => x.id !== s.id))}>
                  <X size="12" />
                </button>
              </span>
            ))}
          </Chips>
        </Block>
      )}
    </Wrap>
  )
}

export default RecentlyViewed

const Wrap = styled.div`
  display: flex;
  flex-direction: column;
  gap: 1.25rem;
  margin: 1.5rem 1rem 0;

  @media (max-width: 600px) {
    margin: 1.25rem 0 0;
  }
`

const Block = styled.section``

const Head = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 0.625rem;

  h3 {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    margin: 0;
    color: ${({ theme }) => theme.textColor};
    font-weight: 600;
    font-size: 1rem;
  }

  button {
    padding: 0;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    text-decoration: underline;
    background: none;
    border: 0;
    cursor: pointer;
  }
`

const Row = styled.div`
  display: flex;
  gap: 0.625rem;
  margin: 0 -0.25rem;
  padding: 0 0.25rem 0.375rem;
  overflow-x: auto;
  scroll-snap-type: x proximity;
  scrollbar-width: thin;
`

const Card = styled(Link)`
  display: flex;
  flex: 0 0 11rem;
  flex-direction: column;
  gap: 0.125rem;
  padding: 0.75rem 0.875rem;
  color: ${({ theme }) => theme.textColor};
  background: ${({ theme }) => theme.secondary};
  border: 1px solid transparent;
  border-radius: 0.75rem;
  scroll-snap-align: start;

  b {
    font-size: 0.9375rem;
  }

  span {
    display: -webkit-box;
    overflow: hidden;
    color: ${({ theme }) => theme.textColorInactive};
    font-size: 0.75rem;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
  }

  &:hover {
    color: ${({ theme }) => theme.textColor};
    border-color: ${({ theme }) => theme.primary};
  }
`

const Chips = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;

  > span {
    display: inline-flex;
    gap: 0.25rem;
    align-items: center;
    padding: 0.25rem 0.375rem 0.25rem 0.75rem;
    background: ${({ theme }) => theme.secondary};
    border-radius: 999px;
  }

  a {
    color: ${({ theme }) => theme.primary};
    font-weight: 500;
    font-size: 0.8125rem;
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
