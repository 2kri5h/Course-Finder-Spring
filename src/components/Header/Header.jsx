import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import { ReactComponent as ResoBinLogo } from 'assets/svgs/logo.svg'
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
        {latestSemester && <MobileTerm>{latestSemester.season} {displayYear(latestSemester)}</MobileTerm>}
      </Container>
    )

  return (
    <Container>
      <LogoContainer to="/">
        <ResoBinLogo width="32" alt="logo" />
      </LogoContainer>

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
