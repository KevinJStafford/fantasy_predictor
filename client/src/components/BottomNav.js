import * as React from 'react'
import { Box, useTheme } from '@mui/material'
import GroupsOutlinedIcon from '@mui/icons-material/GroupsOutlined'
import GroupsIcon from '@mui/icons-material/Groups'
import SportsSoccerOutlinedIcon from '@mui/icons-material/SportsSoccerOutlined'
import SportsSoccerIcon from '@mui/icons-material/SportsSoccer'
import EmojiEventsOutlinedIcon from '@mui/icons-material/EmojiEventsOutlined'
import EmojiEventsIcon from '@mui/icons-material/EmojiEvents'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import PersonIcon from '@mui/icons-material/Person'
import { useHistory, useLocation } from 'react-router-dom'
import { predictionsPath } from '../utils/leaguesSnapshot'

export const APP_TABS = [
    {
        id: 'leagues',
        label: 'Leagues',
        path: '/leagues',
        match: (pathname) => pathname === '/leagues',
        Icon: GroupsOutlinedIcon,
        ActiveIcon: GroupsIcon,
    },
    {
        id: 'predictions',
        label: 'Predict',
        path: '/player',
        href: () => predictionsPath(),
        match: (pathname) => pathname === '/player',
        Icon: SportsSoccerOutlinedIcon,
        ActiveIcon: SportsSoccerIcon,
    },
    {
        id: 'brackets',
        label: 'Brackets',
        path: '/brackets',
        match: (pathname) => pathname === '/brackets' || pathname.startsWith('/brackets/'),
        Icon: EmojiEventsOutlinedIcon,
        ActiveIcon: EmojiEventsIcon,
    },
    {
        id: 'profile',
        label: 'Profile',
        path: '/profile',
        match: (pathname) => pathname === '/profile',
        Icon: PersonOutlineOutlinedIcon,
        ActiveIcon: PersonIcon,
    },
]

export function isAppShellPath(pathname) {
    return APP_TABS.some((tab) => tab.match(pathname)) || pathname === '/results'
}

function BottomNav() {
    const theme = useTheme()
    const history = useHistory()
    const location = useLocation()
    const isDark = theme.palette.mode === 'dark'

    React.useEffect(() => {
        document.body.classList.add('has-bottom-nav')
        return () => document.body.classList.remove('has-bottom-nav')
    }, [])

    return (
        <Box
            component="nav"
            aria-label="App"
            sx={{
                display: { xs: 'flex', md: 'none' },
                position: 'fixed',
                left: 0,
                right: 0,
                bottom: 0,
                zIndex: (t) => t.zIndex.appBar,
                borderTop: '1px solid',
                borderColor: 'divider',
                backgroundColor: isDark ? 'rgba(22, 32, 25, 0.96)' : 'rgba(255, 255, 255, 0.96)',
                backdropFilter: 'blur(12px)',
                paddingBottom: 'env(safe-area-inset-bottom, 0px)',
                paddingLeft: 'env(safe-area-inset-left, 0px)',
                paddingRight: 'env(safe-area-inset-right, 0px)',
            }}
        >
            {APP_TABS.map((tab) => {
                const active = tab.match(location.pathname)
                const Icon = active ? tab.ActiveIcon : tab.Icon
                return (
                    <Box
                        key={tab.id}
                        component="button"
                        type="button"
                        onClick={() => {
                            const next = typeof tab.href === 'function' ? tab.href() : tab.path
                            const current = `${location.pathname}${location.search}`
                            if (current !== next) history.push(next)
                        }}
                        aria-current={active ? 'page' : undefined}
                        sx={{
                            flex: 1,
                            minHeight: 56,
                            border: 0,
                            background: 'transparent',
                            cursor: 'pointer',
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 0.25,
                            color: active ? 'primary.main' : 'text.secondary',
                            fontFamily: 'var(--landing-font)',
                            WebkitTapHighlightColor: 'transparent',
                        }}
                    >
                        <Icon sx={{ fontSize: 22 }} />
                        <Box
                            component="span"
                            sx={{
                                fontSize: '0.68rem',
                                fontWeight: active ? 700 : 600,
                                letterSpacing: '0.01em',
                                lineHeight: 1.2,
                            }}
                        >
                            {tab.label}
                        </Box>
                    </Box>
                )
            })}
        </Box>
    )
}

export default BottomNav
