import { createTheme } from '@mui/material/styles'

/** Brand tokens — keep in sync with index.css :root */
export const brand = {
  primary: '#ff6c26',
  primaryHover: '#e55a1a',
  accent: '#f93d3a',
  green: '#1a472a',
  mint: '#d8f0f0',
  cream: '#fafafa',
  font: '"DM Sans", "Helvetica", "Arial", sans-serif',
  // Dark surfaces
  darkBg: '#0e1612',
  darkPaper: '#162019',
  darkElevated: '#1c2a22',
  darkMint: 'rgba(216, 240, 240, 0.12)',
  darkGreen: '#9fd0b0',
}

const sharedTypography = {
  fontFamily: brand.font,
  h1: { fontWeight: 700, letterSpacing: '-0.02em' },
  h2: { fontWeight: 700, letterSpacing: '-0.02em' },
  h3: { fontWeight: 700 },
  h4: { fontWeight: 700 },
  h5: { fontWeight: 650, letterSpacing: '-0.01em' },
  h6: { fontWeight: 650 },
  button: { textTransform: 'none', fontWeight: 650 },
}

const sharedComponents = (mode) => ({
  MuiCssBaseline: {
    styleOverrides: {
      html: {
        colorScheme: mode,
      },
      body: {
        fontFamily: brand.font,
      },
    },
  },
  MuiButton: {
    defaultProps: {
      disableElevation: true,
    },
    styleOverrides: {
      root: {
        borderRadius: 999,
        paddingInline: 18,
      },
      containedPrimary: {
        '&:hover': {
          backgroundColor: brand.primaryHover,
        },
      },
      outlinedPrimary: {
        borderWidth: 1.5,
        '&:hover': {
          borderWidth: 1.5,
          backgroundColor: mode === 'dark' ? 'rgba(255, 108, 38, 0.12)' : 'rgba(255, 108, 38, 0.06)',
        },
      },
    },
  },
  MuiPaper: {
    styleOverrides: {
      root: {
        backgroundImage: 'none',
      },
      rounded: {
        borderRadius: 16,
      },
    },
  },
  MuiTextField: {
    defaultProps: {
      variant: 'outlined',
    },
  },
  MuiOutlinedInput: {
    styleOverrides: {
      root: {
        borderRadius: 10,
        '&.Mui-focused .MuiOutlinedInput-notchedOutline': {
          borderColor: brand.primary,
          borderWidth: 2,
        },
      },
    },
  },
  MuiAlert: {
    styleOverrides: {
      root: {
        borderRadius: 12,
      },
    },
  },
  MuiChip: {
    styleOverrides: {
      root: {
        fontWeight: 600,
      },
    },
  },
  MuiAppBar: {
    styleOverrides: {
      root: {
        backgroundImage: 'none',
      },
    },
  },
})

export function createAppTheme(mode = 'light') {
  const isDark = mode === 'dark'

  return createTheme({
    palette: {
      mode,
      primary: {
        main: brand.primary,
        dark: brand.primaryHover,
        light: isDark ? 'rgba(255, 108, 38, 0.22)' : 'rgba(255, 108, 38, 0.14)',
        contrastText: '#ffffff',
      },
      secondary: {
        main: brand.accent,
        dark: '#d63431',
        contrastText: '#ffffff',
      },
      success: {
        main: isDark ? brand.darkGreen : brand.green,
        light: isDark ? brand.darkMint : brand.mint,
        contrastText: isDark ? '#0e1612' : '#ffffff',
      },
      background: {
        default: isDark ? brand.darkBg : brand.cream,
        paper: isDark ? brand.darkPaper : '#ffffff',
      },
      text: {
        primary: isDark ? '#f2f7f4' : '#1a1a1a',
        secondary: isDark ? 'rgba(242, 247, 244, 0.68)' : 'rgba(26, 71, 42, 0.72)',
      },
      divider: isDark ? 'rgba(216, 240, 240, 0.12)' : 'rgba(26, 71, 42, 0.1)',
    },
    typography: sharedTypography,
    shape: {
      borderRadius: 12,
    },
    components: sharedComponents(mode),
  })
}

/** @deprecated prefer createAppTheme(mode) */
const theme = createAppTheme('light')
export default theme
