import * as React from 'react'
import { useEffect, useMemo, useState } from 'react'
import { ThemeProvider } from '@mui/material'
import CssBaseline from '@mui/material/CssBaseline'
import { createAppTheme } from '../theme'

function getSystemPrefersDark() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false
  }
  try {
    return window.matchMedia('(prefers-color-scheme: dark)').matches === true
  } catch {
    return false
  }
}

/**
 * Light by default. Only switches to dark when the OS/browser
 * explicitly reports prefers-color-scheme: dark.
 */
function ThemeRoot({ children }) {
  // Always start light to avoid a dark flash / false dark on light devices.
  const [mode, setMode] = useState('light')

  useEffect(() => {
    const apply = () => setMode(getSystemPrefersDark() ? 'dark' : 'light')
    apply()

    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = (event) => setMode(event.matches ? 'dark' : 'light')

    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', onChange)
      return () => mq.removeEventListener('change', onChange)
    }
    // Safari < 14
    mq.addListener(onChange)
    return () => mq.removeListener(onChange)
  }, [])

  useEffect(() => {
    const root = document.documentElement
    root.setAttribute('data-color-mode', mode)
    // Set only the active scheme — advertising both can make Safari prefer dark.
    root.style.colorScheme = mode

    const metas = document.querySelectorAll('meta[name="theme-color"]')
    metas.forEach((meta) => {
      const media = meta.getAttribute('media')
      if (!media) {
        meta.setAttribute('content', mode === 'dark' ? '#0e1612' : '#1a472a')
      }
    })

    let schemeMeta = document.querySelector('meta[name="color-scheme"]')
    if (!schemeMeta) {
      schemeMeta = document.createElement('meta')
      schemeMeta.setAttribute('name', 'color-scheme')
      document.head.appendChild(schemeMeta)
    }
    schemeMeta.setAttribute('content', mode)
  }, [mode])

  const theme = useMemo(() => createAppTheme(mode), [mode])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  )
}

export default ThemeRoot
