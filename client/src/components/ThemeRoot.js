import * as React from 'react'
import { useMemo } from 'react'
import { ThemeProvider, useMediaQuery } from '@mui/material'
import CssBaseline from '@mui/material/CssBaseline'
import { createAppTheme } from '../theme'

/**
 * Follows the OS / browser color scheme so Safari forced dark mode
 * gets a real dark theme instead of inverted light UI.
 */
function ThemeRoot({ children }) {
  const prefersDark = useMediaQuery('(prefers-color-scheme: dark)', { noSsr: true })
  const mode = prefersDark ? 'dark' : 'light'
  const theme = useMemo(() => createAppTheme(mode), [mode])

  React.useEffect(() => {
    document.documentElement.setAttribute('data-color-mode', mode)
    document.documentElement.style.colorScheme = mode
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) {
      meta.setAttribute('content', mode === 'dark' ? '#0e1612' : '#1a472a')
    }
  }, [mode])

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      {children}
    </ThemeProvider>
  )
}

export default ThemeRoot
