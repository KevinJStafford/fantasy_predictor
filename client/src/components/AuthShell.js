import * as React from 'react'
import { Box, Container, Typography, useTheme } from '@mui/material'
import { Link as RouterLink } from 'react-router-dom'
import Navbar from './Navbar'

/**
 * Shared branded layout for login / signup / password screens.
 */
function AuthShell({ title, subtitle, children, footer }) {
  const theme = useTheme()
  const isDark = theme.palette.mode === 'dark'

  return (
    <main>
      <Navbar />
      <Box
        sx={{
          minHeight: 'calc(100dvh - 64px - env(safe-area-inset-top, 0px))',
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'center',
          px: 2,
          py: { xs: 4, sm: 6 },
          background: isDark
            ? 'linear-gradient(165deg, #132018 0%, #0e1612 45%, #121a15 100%)'
            : 'linear-gradient(165deg, rgba(216,240,240,0.9) 0%, #fafafa 42%, #ffffff 100%)',
          position: 'relative',
          overflow: 'hidden',
          '&::before': {
            content: '""',
            position: 'absolute',
            width: 420,
            height: 420,
            borderRadius: '50%',
            background: 'radial-gradient(circle, rgba(255,108,38,0.12) 0%, transparent 70%)',
            top: -120,
            right: -80,
            pointerEvents: 'none',
          },
          '&::after': {
            content: '""',
            position: 'absolute',
            width: 360,
            height: 360,
            borderRadius: '50%',
            background: isDark
              ? 'radial-gradient(circle, rgba(159,208,176,0.1) 0%, transparent 70%)'
              : 'radial-gradient(circle, rgba(26,71,42,0.08) 0%, transparent 70%)',
            bottom: -100,
            left: -60,
            pointerEvents: 'none',
          },
        }}
      >
        <Container maxWidth="xs" sx={{ position: 'relative', zIndex: 1 }}>
          <Box
            sx={{
              p: { xs: 2.5, sm: 3.5 },
              borderRadius: 4,
              backgroundColor: isDark ? 'rgba(22, 32, 25, 0.92)' : 'rgba(255,255,255,0.92)',
              border: '1px solid',
              borderColor: 'divider',
              boxShadow: isDark
                ? '0 18px 40px rgba(0, 0, 0, 0.35)'
                : '0 18px 40px rgba(26, 71, 42, 0.08)',
              backdropFilter: 'blur(8px)',
            }}
          >
            <Typography
              component="p"
              sx={{
                fontSize: '0.7rem',
                fontWeight: 700,
                letterSpacing: '0.16em',
                textTransform: 'uppercase',
                color: 'primary.main',
                mb: 1,
              }}
            >
              Fantasy Predictor
            </Typography>
            <Typography
              variant="h4"
              component="h1"
              sx={{
                fontWeight: 700,
                color: 'success.main',
                letterSpacing: '-0.02em',
                mb: subtitle ? 1 : 0,
              }}
            >
              {title}
            </Typography>
            {subtitle && (
              <Typography variant="body2" color="text.secondary" sx={{ mb: 0.5, lineHeight: 1.5 }}>
                {subtitle}
              </Typography>
            )}
            <Box
              sx={{
                width: 48,
                height: 4,
                borderRadius: 999,
                background: 'linear-gradient(90deg, #ff6c26, #f93d3a)',
                mt: 2,
                mb: 3,
              }}
            />
            {children}
            {footer && (
              <Box sx={{ mt: 3, pt: 2, borderTop: '1px solid', borderColor: 'divider', textAlign: 'center' }}>
                {footer}
              </Box>
            )}
          </Box>
        </Container>
      </Box>
    </main>
  )
}

export function AuthLink({ to, children }) {
  return (
    <Box
      component={RouterLink}
      to={to}
      sx={{
        color: 'primary.main',
        fontWeight: 600,
        fontSize: '0.875rem',
        textDecoration: 'none',
        '&:hover': { color: 'primary.dark', textDecoration: 'underline' },
      }}
    >
      {children}
    </Box>
  )
}

export default AuthShell
