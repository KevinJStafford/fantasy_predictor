import * as React from 'react';
import { useEffect } from 'react';
import Avatar from '@mui/material/Avatar';
import { Box, AppBar, Toolbar, IconButton, Menu, MenuItem, ListItemIcon, ListItemText, Button, useTheme } from '@mui/material';
import AccountBoxIcon from '@mui/icons-material/AccountBox';
import PersonIcon from '@mui/icons-material/Person';
import LogoutIcon from '@mui/icons-material/Logout';
import { useHistory, useLocation, Link } from 'react-router-dom';
import { getToken, removeToken } from '../utils/auth';
import { authenticatedFetch, apiUrl } from '../utils/api';
import {
    clearCurrentUserSnapshot,
    fetchCurrentUser,
    getCachedCurrentUser,
} from '../utils/currentUserSnapshot';
import BottomNav, { APP_TABS, isAppShellPath } from './BottomNav';

function Navbar() {
    const theme = useTheme();
    const history = useHistory();
    const location = useLocation();
    const [anchorEl, setAnchorEl] = React.useState(null);
    const [user, setUser] = React.useState(() => getCachedCurrentUser());
    const [isLoggedIn, setIsLoggedIn] = React.useState(() => !!getToken());
    const open = Boolean(anchorEl);
    const publicUrl = process.env.PUBLIC_URL || '';
    const logoLightUrl = `${publicUrl}/header_logo.png?v=4`;
    const logoDarkUrl = `${publicUrl}/header_logo_dark.png?v=4`;
    const isDark = theme.palette.mode === 'dark';
    const showAppNav = isLoggedIn && isAppShellPath(location.pathname);

    const fetchUser = React.useCallback(() => {
        if (!getToken()) {
            setUser(null);
            setIsLoggedIn(false);
            clearCurrentUserSnapshot();
            return;
        }
        setIsLoggedIn(true);
        fetchCurrentUser(authenticatedFetch).then((u) => {
            if (!u && getToken()) {
                removeToken();
                setIsLoggedIn(false);
            }
            setUser(u);
        });
    }, []);

    useEffect(() => {
        setIsLoggedIn(!!getToken());
    }, [location.pathname]);

    useEffect(() => {
        fetchUser();
    }, [fetchUser]);

    useEffect(() => {
        const onUserUpdated = () => fetchUser();
        window.addEventListener('user-updated', onUserUpdated);
        return () => window.removeEventListener('user-updated', onUserUpdated);
    }, [fetchUser]);

    const handleAvatarClick = (event) => {
        if (isLoggedIn) {
            setAnchorEl(event.currentTarget);
        } else {
            history.push('/login');
        }
    };

    const handleClose = () => setAnchorEl(null);

    const handleLogout = () => {
        removeToken();
        setIsLoggedIn(false);
        setAnchorEl(null);
        history.push('/');
    };

    const handleProfile = () => {
        setAnchorEl(null);
        history.push('/profile');
    };

    const homePath = isLoggedIn ? '/leagues' : '/';

    return (
        <>
        <AppBar
            position="sticky"
            elevation={0}
            color="transparent"
            sx={{
                backgroundColor: isDark
                    ? { xs: 'background.paper', sm: 'rgba(22, 32, 25, 0.88)' }
                    : { xs: '#ffffff', sm: 'rgba(255, 255, 255, 0.85)' },
                backdropFilter: { xs: 'none', sm: 'blur(12px)' },
                borderBottom: '1px solid',
                borderColor: 'divider',
                overflow: 'hidden',
                color: 'text.primary',
                pt: 'env(safe-area-inset-top, 0px)',
                pl: 'env(safe-area-inset-left, 0px)',
                pr: 'env(safe-area-inset-right, 0px)',
            }}
        >
            <Toolbar
                sx={{
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    px: { xs: 1.5, sm: 3 },
                    minHeight: { xs: 56, sm: 64 },
                    height: { xs: 56, sm: 64 },
                    maxWidth: 1280,
                    width: '100%',
                    mx: 'auto',
                    gap: 1,
                }}
            >
                <Box
                    component={Link}
                    to={homePath}
                    aria-label="Fantasy Predictor home"
                    sx={{
                        display: 'flex',
                        alignItems: 'center',
                        minWidth: 0,
                        flex: { xs: '1 1 0', md: '0 1 auto' },
                        mr: { xs: 0.5, sm: 1 },
                        height: { xs: 36, sm: 44 },
                        flexShrink: 0,
                        overflow: 'hidden',
                        textDecoration: 'none',
                        color: 'inherit',
                    }}
                >
                    <Box
                        sx={{
                            height: '100%',
                            width: 'auto',
                            maxWidth: '100%',
                            display: 'flex',
                            alignItems: 'center',
                        }}
                    >
                        <Box
                            component="img"
                            className="nav_logo nav_logo--light"
                            src={logoLightUrl}
                            alt="Fantasy Predictor"
                            sx={{
                                height: '100%',
                                width: 'auto',
                                maxWidth: '100%',
                                objectFit: 'contain',
                                objectPosition: 'left center',
                                display: isDark ? 'none' : 'block',
                                background: 'transparent',
                            }}
                        />
                        <Box
                            component="img"
                            className="nav_logo nav_logo--dark"
                            src={logoDarkUrl}
                            alt="Fantasy Predictor"
                            sx={{
                                height: '100%',
                                width: 'auto',
                                maxWidth: '100%',
                                objectFit: 'contain',
                                objectPosition: 'left center',
                                display: isDark ? 'block' : 'none',
                                background: 'transparent',
                            }}
                        />
                    </Box>
                </Box>
                {showAppNav && (
                    <Box
                        sx={{
                            display: { xs: 'none', md: 'flex' },
                            alignItems: 'center',
                            gap: 0.5,
                            flex: 1,
                            justifyContent: 'center',
                        }}
                    >
                        {APP_TABS.map((tab) => {
                            const active = tab.match(location.pathname);
                            return (
                                <Button
                                    key={tab.id}
                                    onClick={() => history.push(typeof tab.href === 'function' ? tab.href() : tab.path)}
                                    sx={{
                                        color: active ? 'primary.main' : 'text.primary',
                                        fontWeight: active ? 700 : 600,
                                        fontFamily: 'var(--landing-font)',
                                        textTransform: 'none',
                                        borderRadius: 99,
                                        px: 1.75,
                                        bgcolor: active ? 'primary.light' : 'transparent',
                                    }}
                                >
                                    {tab.label === 'Predict' ? 'Predictions' : tab.label}
                                </Button>
                            );
                        })}
                    </Box>
                )}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 0.5, sm: 1.5 }, flexShrink: 0 }}>
                    {!isLoggedIn && (
                        <>
                            <Button
                                onClick={() => history.push('/login')}
                                sx={{
                                    display: { xs: 'inline-flex', sm: 'inline-flex' },
                                    color: 'text.primary',
                                    fontWeight: 600,
                                    fontFamily: 'var(--landing-font)',
                                    textTransform: 'none',
                                    borderRadius: 99,
                                    px: { xs: 1.25, sm: 2 },
                                    minWidth: 0,
                                }}
                            >
                                Log in
                            </Button>
                            <Button
                                variant="contained"
                                onClick={() => history.push('/users')}
                                sx={{
                                    display: { xs: 'none', sm: 'inline-flex' },
                                    bgcolor: '#ff6c26',
                                    color: '#111',
                                    fontWeight: 700,
                                    fontFamily: 'var(--landing-font)',
                                    textTransform: 'none',
                                    borderRadius: 99,
                                    px: 2.5,
                                    boxShadow: 'none',
                                    '&:hover': { bgcolor: '#e55a1a', boxShadow: 'none' },
                                }}
                            >
                                Sign up
                            </Button>
                        </>
                    )}
                    <IconButton
                        onClick={handleAvatarClick}
                        aria-label={isLoggedIn ? 'Account menu' : 'Go to login'}
                        aria-controls={open ? 'account-menu' : undefined}
                        aria-haspopup="true"
                        aria-expanded={open ? 'true' : undefined}
                        sx={{ p: 0 }}
                    >
                        <Avatar
                            key={user?.avatar_url ? `avatar-${user.id}-${user.avatar_url}` : 'avatar-placeholder'}
                            src={user?.avatar_url ? `${apiUrl(user.avatar_url)}${user.updated_at ? `?v=${user.updated_at}` : ''}` : undefined}
                            sx={{
                                width: { xs: 36, sm: 40 },
                                height: { xs: 36, sm: 40 },
                                boxSizing: 'border-box',
                                ...(user?.avatar_url
                                    ? { bgcolor: 'transparent' }
                                    : {
                                          bgcolor: 'primary.main',
                                          color: '#fff',
                                          '& .MuiSvgIcon-root': { color: '#fff' },
                                      }),
                            }}
                            variant="rounded"
                        >
                            {!user?.avatar_url && <AccountBoxIcon sx={{ color: 'inherit' }} />}
                        </Avatar>
                    </IconButton>
                    <Menu
                        id="account-menu"
                        anchorEl={anchorEl}
                        open={open}
                        onClose={handleClose}
                        onClick={handleClose}
                        transformOrigin={{ horizontal: 'right', vertical: 'top' }}
                        anchorOrigin={{ horizontal: 'right', vertical: 'bottom' }}
                    >
                        <MenuItem onClick={handleProfile}>
                            <ListItemIcon><PersonIcon fontSize="small" /></ListItemIcon>
                            <ListItemText>Profile</ListItemText>
                        </MenuItem>
                        <MenuItem onClick={handleLogout}>
                            <ListItemIcon><LogoutIcon fontSize="small" /></ListItemIcon>
                            <ListItemText>Log out</ListItemText>
                        </MenuItem>
                    </Menu>
                </Box>
            </Toolbar>
        </AppBar>
        {showAppNav && <BottomNav />}
        </>
    );
}

export default Navbar;
