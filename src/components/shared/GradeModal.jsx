import { Modal } from 'antd'
import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { createGlobalStyle } from 'styled-components/macro'

import GradeStats from './GradeStats'

// Opened from any course card with openGrades(course)
const GradeModal = () => {
  const [course, setCourse] = useState(null)
  const { pathname } = useLocation()

  useEffect(() => {
    const open = (e) => setCourse(e.detail)
    window.addEventListener('cf-open-grades', open)
    return () => window.removeEventListener('cf-open-grades', open)
  }, [])
  useEffect(() => setCourse(null), [pathname])

  return (
    <>
      <ModalStyle />
      <Modal
        visible={!!course}
        onCancel={() => setCourse(null)}
        footer={null}
        width={600}
        centered
        destroyOnClose
        wrapClassName="cf-grade-modal"
        title={course ? <><b>{course.code}</b> {course.title}</> : ''}
      >
        {course && <GradeStats course={course} compact />}
      </Modal>
    </>
  )
}

export default GradeModal

const ModalStyle = createGlobalStyle`
  .cf-grade-modal .ant-modal-content {
    background: ${({ theme }) => theme.darksecondary};
    border: 1px solid ${({ theme }) => theme.dividerColor};
    border-radius: 1rem;
  }

  .cf-grade-modal .ant-modal-header {
    padding: 1rem 3rem 0.75rem 1.25rem;
    background: none;
    border: 0;
  }

  .cf-grade-modal .ant-modal-title {
    color: ${({ theme }) => theme.textColor};
    font-size: 1rem;
  }

  .cf-grade-modal .ant-modal-title b {
    color: ${({ theme }) => theme.primary};
  }

  .cf-grade-modal .ant-modal-close {
    color: ${({ theme }) => theme.textColor};
  }

  .cf-grade-modal .ant-modal-body {
    max-height: 75vh;
    padding: 0.25rem 1.25rem 0.5rem;
    overflow-y: auto;
  }

  @media (max-width: 600px) {
    .cf-grade-modal .ant-modal-body {
      padding: 0.25rem 0.875rem 0.5rem;
    }
  }
`
