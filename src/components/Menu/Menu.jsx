import {
  ShieldCheck,
  Bookmark,
  UserGroup,
  Clock,
  BookOpen,
  CloudUpload,
  Cog,
  Calendar,
  Home,
  AcademicCap,
  Archive,
  InformationCircle,
  LightBulb,
} from '@styled-icons/heroicons-outline'
import { ContactSupport } from '@styled-icons/material-outlined'
import { useSelector } from 'react-redux'
import styled from 'styled-components/macro'

import { Divider } from 'components/shared'
import { useResponsive } from 'hooks'
import { selectUserProfile } from 'store/userSlice'
import { device } from 'styles/responsive'

import { MenuItem, ProfileImgItem } from './MenuItem'

const Menu = () => {
  // ? mobile devices horizontal menu & desktops vertical menu
  const profile = useSelector(selectUserProfile)
  const { isMobile } = useResponsive()
  const iconSize = isMobile ? '1.375rem' : '1.125rem'

  return (
    <Container>
      <MenuItem title="Home" icon={Home} iconSize={iconSize} to="/" />
      <MenuItem
        title="Timetable"
        icon={Calendar}
        iconSize={iconSize}
        to="/timetable"
      />
      <MenuItem
        title="Courses"
        icon={BookOpen}
        iconSize={iconSize}
        to="/courses"
      />
      <MenuItem title="Plan" icon={LightBulb} iconSize={iconSize} to="/plan" />
      <MenuItem title="CME" icon={AcademicCap} iconSize={iconSize} to="/cme" />
      {!isMobile && (
        <MenuItem
          title="Professors"
          icon={UserGroup}
          iconSize={iconSize}
          to="/professors"
        />
      )}
      {!isMobile && (
        <MenuItem
          title="Past sems"
          icon={Clock}
          iconSize={iconSize}
          to="/past"
        />
      )}

      {!isMobile && <Divider margin="1rem 0" />}

      {!isMobile && (
        <MenuItem
          title="Favourites"
          icon={Bookmark}
          iconSize={iconSize}
          to="/favourites"
        />
      )}
      {!isMobile && profile.user.isStaff && (
        <MenuItem
          title="Admin"
          icon={ShieldCheck}
          iconSize={iconSize}
          to="/admin"
          target="_blank"
        />
      )}
      {!isMobile && (
        <MenuItem
          title="Settings"
          icon={Cog}
          iconSize={iconSize}
          to="/settings"
        />
      )}

      {!isMobile && <Divider margin="1rem 0" />}
    </Container>
  )
}

export default Menu

const Container = styled.nav`
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 100;
  display: flex;
  align-items: stretch;
  justify-content: space-around;
  width: 100%;
  height: calc(3.75rem + env(safe-area-inset-bottom));
  padding: 0 0.25rem env(safe-area-inset-bottom);
  background: ${({ theme }) => theme.secondary};
  border-top: 1px solid ${({ theme }) => theme.dividerColor};
  box-shadow: 0 -4px 16px rgb(0 0 0 / 35%);

  @media ${device.min.md} {
    position: fixed;
    top: 3rem;
    right: auto;
    bottom: auto;
    z-index: 8; /* For shadow effects */
    flex-direction: column;
    justify-content: initial;
    width: ${({ theme }) => theme.asideWidthLeft};
    height: calc(100% - 3rem);
    padding: 0;
    border-top: 0;
    box-shadow: 0 0 0.5rem rgb(0 0 0 / 50%);
  }
`
