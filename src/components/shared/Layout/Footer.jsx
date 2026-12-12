import { Github } from '@styled-icons/fa-brands'
import { Layout } from 'antd'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import styled from 'styled-components/macro'

import { ResoBinText, Divider } from 'components/shared'
import { selectIsAuthenticated } from 'store/authSlice'
import { fontSize } from 'styles/responsive'

const Footer = () => {
  const isAuthenticated = useSelector(selectIsAuthenticated)

  return (
    <StyledLayoutFooter>
      <Divider style={{ margin: '0.5rem 0 1.5rem' }} />
      <Icons>
        <a
          href="https://github.com/2kri5h/Course-Finder-Spring"
          target="_blank"
          rel="noreferrer"
        >
          <Github size="28" />
        </a>
      </Icons>

      <ResoBinText size="1rem" />

      <h5 style={{ fontWeight: '400' }}>
        Unofficial student tool with Spring 2026–27 data from ASC — always
        confirm slots on ASC before registering.
      </h5>
      <h5 style={{ fontWeight: '400' }}>
        Interface based on&nbsp;
        <a href="https://github.com/DevCom-IITB/ResoBin" target="_blank" rel="noreferrer">
          ResoBin
        </a>
        &nbsp;by DevCom, IIT Bombay (MIT License).
      </h5>
      <h5 style={{ fontWeight: '400' }}>
        Grading history and eligibility collected from ASC by&nbsp;
        <a href="https://github.com/tommy-sheth/Courses-Spring-27" target="_blank" rel="noreferrer">
          Tommy Sheth
        </a>
        .
      </h5>


    </StyledLayoutFooter>
  )
}

export default Footer

const StyledLayoutFooter = styled(Layout.Footer)`
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  align-items: center;
  justify-content: center;
  padding: 0 0.75rem 1.5rem;
  color: ${({ theme }) => theme.textColor};
  font-size: ${fontSize.responsive.sm};
  text-align: center;
  background: transparent;

  svg {
    color: ${({ theme }) => theme.textColor};

    :hover {
      color: ${({ theme }) => theme.logo};
    }
  }

  h5 {
    font-weight: 300;
  }
`

const Icons = styled.div`
  display: flex;
  align-items: center;
  justify-content: center;
`
