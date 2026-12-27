import { useEffect, useMemo } from 'react'
import { useSelector } from 'react-redux'

import { readLocal, writeLocal } from 'config/localStore'
import { selectTheme } from 'store/settingsSlice'
import { palette } from 'styles'

const KEY = 'cf-course-colors'

// A different colour for every course in view. Colours are remembered, so a
// course keeps its colour when others are added, removed or reordered.
const useCourseColors = (codes) => {
  const theme = useSelector(selectTheme)
  const colors = palette[theme] ?? palette.dark
  const key = [...new Set(codes)].join(',')

  const picked = useMemo(() => {
    const n = colors.length
    const list = key ? key.split(',') : []
    const old = readLocal(KEY, {})
    const out = {}
    const used = []
    list.forEach((c) => {
      const i = old[c]
      if (Number.isInteger(i) && i < n && !used.includes(i)) { out[c] = i; used.push(i) }
    })
    const gap = (i) => Math.min(...used.map((u) => Math.min(Math.abs(u - i), n - Math.abs(u - i))))
    list.filter((c) => out[c] === undefined).forEach((c) => {
      // the palette runs round the colour wheel: take the spot furthest from colours in use
      const free = colors.map((_, i) => i).filter((i) => !used.includes(i))
      const pool = free.length ? free : colors.map((_, i) => i)
      const best = used.length ? pool.reduce((a, b) => (gap(b) > gap(a) ? b : a)) : 10
      out[c] = best
      used.push(best)
    })
    return out
  }, [key, colors])

  useEffect(() => {
    if (Object.keys(picked).length) writeLocal(KEY, picked)
  }, [picked])

  return (code) => colors[picked[code] ?? 0]
}

export default useCourseColors
