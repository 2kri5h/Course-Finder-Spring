import styled from 'styled-components/macro'

const ResoBinText = ({ size }) => (
  <div>
    <Title size={size}>Course Finder</Title>
    <Underline size={size} />
  </div>
)

export default ResoBinText

const Title = styled.div`
  color: ${({ theme }) => theme.logo};
  font-weight: 600;
  font-size: ${({ size }) => size};
  font-family: Montserrat, sans-serif;
  line-height: 110%;
  white-space: nowrap;
`

const Underline = styled.div`
  width: 100%;
  height: calc(${({ size }) => size} / 9);
  margin-bottom: 7px;
  background: ${({ theme }) => theme.logo};
`
