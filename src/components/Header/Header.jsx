import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import { Search } from '@styled-icons/heroicons-outline'

import { ReactComponent as ResoBinLogo } from 'assets/svgs/logo.svg'
import { openPalette } from 'config/localStore'
import { Divider, ResoBinText } from 'components/shared'
import { displayYear } from 'helpers'
import { useResponsive } from 'hooks'
import { selectCurrentSemester } from 'store/courseSlice'
import { device } from 'styles/responsive'

const Header = () => {
  const latestSemester = useSelector(selectCurrentSemester)
  const { isMobile } = useResponsive(device.tablet)

  if (isMobile)
    return (
      <Container style={{ justifyContent: 'space-between', padding: '0 1rem' }}>
        <MobileBrand to="/">
          <ResoBinLogo width="26" alt="logo" />
          <span>Course Finder</span>
        </MobileBrand>
        <MobileRight>
          {latestSemester && <MobileTerm>{latestSemester.season} {displayYear(latestSemester)}</MobileTerm>}
          <IconBtn type="button" aria-label="Search" onClick={openPalette}>
            <Search size="20" />
          </IconBtn>
        </MobileRight>
      </Container>
    )

  return (
    <Container>
      <SearchTrigger type="button" onClick={openPalette}>
        <Search size="16" />
        <span>Search courses, professors, pages…</span>
        <kbd>Ctrl K</kbd>
      </SearchTrigger>

      {!isMobile && latestSemester && (
        <>
          <TextContainer to="/">
            <ResoBinText size="1.15rem" />
          </TextContainer>

          <Term>
            <span>{latestSemester.season} sem</span>

            <Divider dashed margin="2px 0" style={{ borderColor: '#ffffff' }} />

            <span>AY {displayYear(latestSemester)}</span>
          </Term>
        </>
      )}
    </Container>
  )
}

export default Header

const TextContainer = styled(Link)`
  position: absolute;
  left: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  width: ${({ theme }) => theme.asideWidthLeft};
`

const LogoContainer = styled(Link)`
  display: flex;
  align-items: center;
  height: 100%;
`

const Container = styled.div`
  position: sticky;
  top: 0;
  z-index: 99;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  height: 3rem;
  background: ${({ theme }) => theme.darksecondary};
  box-shadow: 0 2px 8px rgb(0 0 0 / 40%);
`

const MobileBrand = styled(Link)`
  display: flex;
  gap: 0.5rem;
  align-items: center;
  color: ${({ theme }) => theme.textColor};
  font-weight: 700;
  font-size: 1.0625rem;
  font-family: Montserrat, sans-serif;

  &:hover {
    color: ${({ theme }) => theme.textColor};
  }
`

const MobileTerm = styled.span`
  padding: 0.25rem 0.625rem;
  color: ${({ theme }) => theme.primary};
  font-weight: 600;
  font-size: 0.6875rem;
  text-transform: uppercase;
  background: ${({ theme }) => theme.secondary};
  border-radius: 999px;
`

const Term = styled.span`
  position: absolute;
  right: 0;
  display: flex;
  flex-direction: column;
  padding: 0 1.5rem;
  color: ${({ theme }) => theme.textColor};
  font-size: 0.75rem;
  text-align: center;
  text-transform: uppercase;
  opacity: 0.8;
`

const SearchTrigger = styled.button`
  display: flex;
  gap: 0.625rem;
  align-items: center;
  width: min(30rem, 42vw);
  height: 2.125rem;
  padding: 0 0.5rem 0 0.75rem;
  color: ${({ theme }) => theme.textColorInactive};
  font-size: 0.8125rem;
  background: ${({ theme }) => theme.secondary};
  border: 1px solid ${({ theme }) => theme.dividerColor};
  border-radius: 0.5rem;
  cursor: pointer;
  transition: border-color 120ms;

  span {
    flex: 1;
    text-align: left;
  }

  kbd {
    font-size: 0.6875rem;
  }

  &:hover {
    color: ${({ theme }) => theme.textColor};
    border-color: ${({ theme }) => theme.primary};
  }
`

const MobileRight = styled.div`
  display: flex;
  gap: 0.5rem;
  align-items: center;
`

const IconBtn = styled.button`
  display: grid;
  place-items: center;
  width: 2.25rem;
  height: 2.25rem;
  padding: 0;
  color: ${({ theme }) => theme.textColor};
  background: ${({ theme }) => theme.secondary};
  border: 0;
  border-radius: 999px;
  cursor: pointer;
`
