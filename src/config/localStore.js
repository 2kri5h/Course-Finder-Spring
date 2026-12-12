// Small reactive wrapper around localStorage for per-browser conveniences
// (recently viewed, compare list, saved searches).
import { useEffect, useState } from 'react'

const EVT = 'cf-local-store'

export const readLocal = (key, fallback) => {
  try {
    const v = localStorage.getItem(key)
    return v == null ? fallback : JSON.parse(v)
  } catch (e) {
    return fallback
  }
}

export const writeLocal = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (e) {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent(EVT, { detail: key }))
}

export const useLocal = (key, fallback) => {
  const [value, setValue] = useState(() => readLocal(key, fallback))
  useEffect(() => {
    const onChange = (e) => {
      if (!e.detail || e.detail === key) setValue(readLocal(key, fallback))
    }
    const onStorage = (e) => {
      if (e.key === key) setValue(readLocal(key, fallback))
    }
    window.addEventListener(EVT, onChange)
    window.addEventListener('storage', onStorage)
    return () => {
      window.removeEventListener(EVT, onChange)
      window.removeEventListener('storage', onStorage)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])
  return [value, (v) => writeLocal(key, typeof v === 'function' ? v(readLocal(key, fallback)) : v)]
}

/* ---- recently viewed ---- */
export const RECENT = 'cf-recent'
export const pushRecent = (course) => {
  if (!course?.code) return
  const list = readLocal(RECENT, []).filter((c) => c.code !== course.code)
  list.unshift({ code: course.code, title: course.title, dept: course.department?.name ?? '', at: Date.now() })
  writeLocal(RECENT, list.slice(0, 12))
}

/* ---- compare ---- */
export const COMPARE = 'cf-compare'
export const COMPARE_MAX = 4

/* ---- saved searches ---- */
export const SAVED = 'cf-saved-searches'

/* ---- shared actions (kept here so components don't import each other) ---- */
export const openPalette = () => window.dispatchEvent(new Event('cf-open-palette'))

export const toggleCompare = (course, onFull) => {
  const list = readLocal(COMPARE, [])
  if (list.some((c) => c.code === course.code)) {
    writeLocal(COMPARE, list.filter((c) => c.code !== course.code))
    return
  }
  if (list.length >= COMPARE_MAX) {
    if (onFull) onFull()
    return
  }
  writeLocal(COMPARE, [...list, { code: course.code, title: course.title }])
}
