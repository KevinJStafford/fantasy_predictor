import * as React from 'react'
import Navbar from './Navbar'
import { useEffect, useState, useCallback } from 'react'
import {
    Container, Typography, Button, Box, Alert, Dialog, DialogTitle, DialogContent, DialogActions,
    TextField, FormControl, FormControlLabel, Radio, RadioGroup, Checkbox, Link, Snackbar, Chip, Stack,
    InputAdornment, Select, MenuItem,
} from '@mui/material'
import ContentCopyIcon from '@mui/icons-material/ContentCopy'
import GroupsIcon from '@mui/icons-material/Groups'
import ArrowForwardIcon from '@mui/icons-material/ArrowForward'
import AddIcon from '@mui/icons-material/Add'
import SearchIcon from '@mui/icons-material/Search'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import PublicOutlinedIcon from '@mui/icons-material/PublicOutlined'
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings'
import { useHistory, useLocation, Link as RouterLink } from 'react-router-dom'
import { authenticatedFetch } from '../utils/api'
import { removeToken } from '../utils/auth'
import {
    getCachedLeagues,
    refreshUserLeagues,
    upsertLeagueInSnapshot,
} from '../utils/leaguesSnapshot'
import { fetchCurrentUser } from '../utils/currentUserSnapshot'
import { shareOrCopyUrl } from '../utils/share'

function competitionLabel(slug, competitions) {
    if (!slug) return 'Premier League'
    const found = competitions.find((c) => c.slug === slug)
    return found?.name || slug
}

function scopeLabel(scope) {
    return scope === 'weekly' ? 'Weekly board' : 'Season board'
}

function LeagueRow({
    league,
    competitions,
    onOpen,
    onCopyShare,
    secondaryAction,
}) {
    const memberCount = league.member_count ?? league.members?.length ?? 0
    const open = !!league.is_open
    const rowClickable = typeof onOpen === 'function'

    return (
        <Box
            role={rowClickable ? 'button' : undefined}
            tabIndex={rowClickable ? 0 : undefined}
            onClick={rowClickable ? onOpen : undefined}
            onKeyDown={rowClickable ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onOpen()
                }
            } : undefined}
            sx={{
                display: 'grid',
                gridTemplateColumns: { xs: '1fr', sm: '1fr auto' },
                gap: { xs: 1.5, sm: 2 },
                alignItems: 'center',
                p: { xs: 2, sm: 2.25 },
                pl: { xs: 2, sm: 2.5 },
                borderRadius: 3,
                backgroundColor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                borderLeft: '4px solid',
                borderLeftColor: 'primary.main',
                cursor: rowClickable ? 'pointer' : 'default',
                transition: 'transform 160ms ease, box-shadow 160ms ease, border-color 160ms ease',
                boxShadow: (theme) =>
                    theme.palette.mode === 'dark'
                        ? '0 1px 2px rgba(0, 0, 0, 0.35)'
                        : '0 1px 2px rgba(26, 71, 42, 0.04)',
                ...(rowClickable ? {
                    '&:hover': {
                        transform: 'translateY(-2px)',
                        borderColor: 'rgba(255, 108, 38, 0.45)',
                        borderLeftColor: 'primary.main',
                        boxShadow: (theme) =>
                            theme.palette.mode === 'dark'
                                ? '0 10px 28px rgba(0, 0, 0, 0.45)'
                                : '0 10px 28px rgba(26, 71, 42, 0.1)',
                    },
                    '&:focus-visible': {
                        outline: '2px solid',
                        outlineColor: 'primary.main',
                        outlineOffset: 2,
                    },
                } : {}),
            }}
        >
            <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                    <Typography
                        variant="h6"
                        component="h2"
                        sx={{
                            fontWeight: 700,
                            color: 'success.main',
                            letterSpacing: '-0.02em',
                            lineHeight: 1.25,
                        }}
                    >
                        {league.name}
                    </Typography>
                    {league.is_admin && (
                        <Chip
                            size="small"
                            icon={<AdminPanelSettingsIcon sx={{ fontSize: '14px !important' }} />}
                            label="Admin"
                            sx={{
                                height: 24,
                                fontWeight: 700,
                                backgroundColor: 'rgba(255, 108, 38, 0.12)',
                                color: 'primary.dark',
                                '& .MuiChip-icon': { color: 'primary.main' },
                            }}
                        />
                    )}
                </Stack>

                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                    <Chip
                        size="small"
                        label={competitionLabel(league.competition_slug, competitions)}
                        sx={{
                            height: 24,
                            fontWeight: 600,
                            backgroundColor: 'success.light',
                            color: 'success.main',
                        }}
                    />
                    <Chip
                        size="small"
                        label={scopeLabel(league.leaderboard_scope)}
                        variant="outlined"
                        sx={{ height: 24, fontWeight: 600, borderColor: 'rgba(26,71,42,0.2)' }}
                    />
                    <Chip
                        size="small"
                        icon={open ? <PublicOutlinedIcon /> : <LockOutlinedIcon />}
                        label={open ? 'Open' : 'Invite only'}
                        variant="outlined"
                        sx={{ height: 24, fontWeight: 600, borderColor: 'rgba(26,71,42,0.2)' }}
                    />
                </Stack>

                <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap>
                    <Typography
                        variant="body2"
                        color="text.secondary"
                        sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontWeight: 600 }}
                    >
                        <GroupsIcon sx={{ fontSize: 18, color: 'success.main' }} />
                        {memberCount} {memberCount === 1 ? 'member' : 'members'}
                    </Typography>
                    {league.invite_code && (
                        <Typography variant="body2" color="text.secondary" sx={{ fontFamily: 'monospace', letterSpacing: '0.06em' }}>
                            {league.invite_code}
                        </Typography>
                    )}
                </Stack>
            </Box>

            <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                justifyContent={{ xs: 'flex-start', sm: 'flex-end' }}
                onClick={(e) => e.stopPropagation()}
                onMouseDown={(e) => e.stopPropagation()}
            >
                {secondaryAction}
                {league.invite_code && onCopyShare && (
                    <Button
                        size="small"
                        variant="outlined"
                        startIcon={<ContentCopyIcon />}
                        onClick={() => onCopyShare(league)}
                    >
                        Share
                    </Button>
                )}
                {rowClickable && (
                    <Button
                        size="small"
                        variant="contained"
                        endIcon={<ArrowForwardIcon />}
                        onClick={onOpen}
                    >
                        Enter
                    </Button>
                )}
            </Stack>
        </Box>
    )
}

function Leagues() {
    const [leagues, setLeagues] = useState([])
    const [loading, setLoading] = useState(true)
    const [error, setError] = useState(null)
    const [currentUser, setCurrentUser] = useState(null)
    const [joinDialogOpen, setJoinDialogOpen] = useState(false)
    const [inviteCode, setInviteCode] = useState('')
    const [joinDisplayName, setJoinDisplayName] = useState('')
    const [joinError, setJoinError] = useState(null)
    const [createDialogOpen, setCreateDialogOpen] = useState(false)
    const [createName, setCreateName] = useState('')
    const [createDisplayName, setCreateDisplayName] = useState('')
    const [createIsOpen, setCreateIsOpen] = useState(false)
    const [createLeaderboardScope, setCreateLeaderboardScope] = useState('full_season')
    const [createCompetition, setCreateCompetition] = useState('eng.1')
    const [createAiPredictionsEnabled, setCreateAiPredictionsEnabled] = useState(false)
    const [competitions, setCompetitions] = useState([])
    const [createError, setCreateError] = useState(null)
    const [openLeaguesSearch, setOpenLeaguesSearch] = useState('')
    const [openLeagues, setOpenLeagues] = useState([])
    const [loadingOpenLeagues, setLoadingOpenLeagues] = useState(false)
    const [joinOpenLeagueId, setJoinOpenLeagueId] = useState(null)
    const [joinOpenDisplayName, setJoinOpenDisplayName] = useState('')
    const [joinOpenError, setJoinOpenError] = useState(null)
    const [copySnackbarOpen, setCopySnackbarOpen] = useState(false)
    const [shareSnackbarMessage, setShareSnackbarMessage] = useState('Share link copied to clipboard')
    const [pageFlash, setPageFlash] = useState(null)
    const history = useHistory()
    const location = useLocation()

    useEffect(() => {
        const flash = location.state?.flash
        if (flash?.text) {
            setPageFlash(flash)
        }
        if (location.state?.refreshLeagues) {
            fetchLeagues()
        }
        if (flash?.text || location.state?.refreshLeagues) {
            history.replace(location.pathname + location.search, {})
        }
    }, [location.state, location.pathname, location.search, history])

    useEffect(() => {
        fetchLeagues()
    }, [])

    useEffect(() => {
        const params = new URLSearchParams(location.search)
        const joinCode = params.get('join')
        if (joinCode && joinCode.trim()) {
            setInviteCode(joinCode.trim().toUpperCase())
            setJoinDisplayName('')
            setJoinError(null)
            setJoinDialogOpen(true)
            history.replace('/leagues')
        }
    }, [location.search, history])

    function loadCurrentUser() {
        fetchCurrentUser(authenticatedFetch).then(setCurrentUser)
    }

    useEffect(() => {
        loadCurrentUser()
    }, [])

    useEffect(() => {
        authenticatedFetch('/api/v1/competitions')
            .then((res) => (res.ok ? res.json() : { competitions: [] }))
            .then((data) => setCompetitions(data.competitions || []))
            .catch(() => setCompetitions([]))
    }, [])

    function fetchLeagues() {
        const cached = getCachedLeagues()
        if (cached.length) {
            setLeagues(cached)
            setLoading(false)
        } else {
            setLoading(true)
        }
        setError(null)
        refreshUserLeagues(authenticatedFetch)
            .then((nextLeagues) => {
                setLeagues(nextLeagues)
                loadCurrentUser()
            })
            .catch((err) => {
                console.error('Error fetching leagues:', err)
                if (err?.auth) {
                    removeToken()
                    history.push('/login', {
                        state: {
                            flash: {
                                type: 'error',
                                text: 'Your session expired. Please log in again.',
                            },
                        },
                    })
                    return
                }
                if (!cached.length) {
                    setError(err.message || 'Failed to load leagues. Please try again.')
                }
            })
            .finally(() => {
                setLoading(false)
            })
    }

    function handleLeagueClick(leagueId) {
        history.push(`/player?league=${leagueId}`)
    }

    function getShareLink(code) {
        return `${window.location.origin}/join/${encodeURIComponent(code)}`
    }

    function handleCopyShareLink(league) {
        const url = getShareLink(league.invite_code)
        shareOrCopyUrl({
            url,
            title: `Join ${league.name} on Fantasy Predictor`,
            text: `Join my Fantasy Predictor league with invite code ${league.invite_code}`,
        }).then((result) => {
            if (result === 'copied') {
                setShareSnackbarMessage('Share link copied to clipboard')
                setCopySnackbarOpen(true)
            } else if (result === 'failed') {
                setShareSnackbarMessage(`Could not share automatically. Invite link: ${url}`)
                setCopySnackbarOpen(true)
            }
        })
    }

    function handleJoinLeague() {
        setJoinDialogOpen(true)
        setInviteCode('')
        setJoinDisplayName('')
        setJoinError(null)
    }

    const fetchOpenLeagues = useCallback((search) => {
        setLoadingOpenLeagues(true)
        const q = (search ?? '').trim()
        const url = q ? `/api/v1/leagues/open?q=${encodeURIComponent(q)}` : '/api/v1/leagues/open'
        authenticatedFetch(url)
            .then((res) => (res.ok ? res.json() : { leagues: [] }))
            .then((data) => setOpenLeagues(data.leagues || []))
            .catch(() => setOpenLeagues([]))
            .finally(() => setLoadingOpenLeagues(false))
    }, [])

    useEffect(() => {
        if (!currentUser) return
        const t = setTimeout(() => fetchOpenLeagues(openLeaguesSearch), 300)
        return () => clearTimeout(t)
    }, [currentUser, openLeaguesSearch, fetchOpenLeagues])

    function handleJoinSubmit() {
        if (!inviteCode.trim()) {
            setJoinError('Please enter an invite code')
            return
        }
        if (!joinDisplayName.trim()) {
            setJoinError('Please enter a display name for this league')
            return
        }

        authenticatedFetch('/api/v1/leagues/join-by-code', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                invite_code: inviteCode.trim(),
                display_name: joinDisplayName.trim(),
            }),
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.league) {
                    upsertLeagueInSnapshot(data.league)
                    setJoinDialogOpen(false)
                    setInviteCode('')
                    setJoinDisplayName('')
                    setJoinError(null)
                    fetchLeagues()
                    fetchOpenLeagues()
                } else {
                    setJoinError(data.error || 'Failed to join league')
                }
            })
            .catch((err) => {
                console.error('Error joining league:', err)
                setJoinError('Failed to join league. Please try again.')
            })
    }

    function handleCreateLeagueSubmit() {
        if (!createName.trim()) {
            setCreateError('League name is required')
            return
        }
        if (!createDisplayName.trim()) {
            setCreateError('Your display name for this league is required')
            return
        }
        setCreateError(null)
        authenticatedFetch('/api/v1/leagues', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: createName.trim(),
                display_name: createDisplayName.trim(),
                is_open: createIsOpen,
                leaderboard_scope: createLeaderboardScope,
                competition_slug: createCompetition,
                ai_predictions_enabled: createAiPredictionsEnabled,
            }),
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.league) {
                    upsertLeagueInSnapshot(data.league)
                    setCreateDialogOpen(false)
                    setCreateName('')
                    setCreateDisplayName('')
                    setCreateIsOpen(false)
                    setCreateLeaderboardScope('full_season')
                    setCreateAiPredictionsEnabled(false)
                    fetchLeagues()
                    fetchOpenLeagues()
                } else {
                    setCreateError(data.error || 'Failed to create league')
                }
            })
            .catch((err) => {
                console.error('Error creating league:', err)
                setCreateError('Failed to create league. Please try again.')
            })
    }

    function handleJoinOpenLeagueSubmit() {
        if (!joinOpenLeagueId || !joinOpenDisplayName.trim()) {
            setJoinOpenError('Display name is required')
            return
        }
        setJoinOpenError(null)
        authenticatedFetch(`/api/v1/leagues/${joinOpenLeagueId}/join`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ display_name: joinOpenDisplayName.trim() }),
        })
            .then((res) => res.json())
            .then((data) => {
                if (data.league) {
                    upsertLeagueInSnapshot(data.league)
                    setJoinOpenLeagueId(null)
                    setJoinOpenDisplayName('')
                    fetchLeagues()
                    fetchOpenLeagues()
                } else {
                    setJoinOpenError(data.error || 'Failed to join league')
                }
            })
            .catch(() => setJoinOpenError('Failed to join league. Please try again.'))
    }

    return (
        <>
            <Navbar />
            <Box
                sx={{
                    minHeight: 'calc(100vh - 64px)',
                    background: (theme) =>
                        theme.palette.mode === 'dark'
                            ? 'linear-gradient(180deg, rgba(22,32,25,0.95) 0%, rgba(14,22,18,0) 320px)'
                            : 'linear-gradient(180deg, rgba(216,240,240,0.7) 0%, rgba(250,250,250,0) 320px)',
                    pb: 6,
                }}
            >
                <Container maxWidth="md" sx={{ pt: { xs: 3, sm: 4 } }}>
                    <Box
                        sx={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: { xs: 'stretch', sm: 'flex-end' },
                            flexDirection: { xs: 'column', sm: 'row' },
                            gap: 2,
                            mb: 3,
                        }}
                    >
                        <Box>
                            <Typography
                                component="p"
                                sx={{
                                    fontSize: '0.7rem',
                                    fontWeight: 700,
                                    letterSpacing: '0.16em',
                                    textTransform: 'uppercase',
                                    color: 'primary.main',
                                    mb: 0.75,
                                }}
                            >
                                Fantasy Predictor
                            </Typography>
                            <Typography
                                variant="h4"
                                component="h1"
                                sx={{ fontWeight: 700, color: 'success.main', letterSpacing: '-0.02em' }}
                            >
                                Your leagues
                            </Typography>
                            <Box
                                sx={{
                                    width: 48,
                                    height: 4,
                                    borderRadius: 999,
                                    background: 'linear-gradient(90deg, #ff6c26, #f93d3a)',
                                    mt: 1.5,
                                    mb: 1,
                                }}
                            />
                            {(currentUser?.email || leagues.length > 0) && (
                                <Typography variant="body2" color="text.secondary">
                                    Signed in as{' '}
                                    <Link component={RouterLink} to="/profile" variant="body2" sx={{ fontWeight: 600 }}>
                                        {currentUser?.email || 'your account'}
                                    </Link>
                                </Typography>
                            )}
                        </Box>
                        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                            <Button
                                variant="contained"
                                color="primary"
                                startIcon={<AddIcon />}
                                onClick={() => {
                                    setCreateError(null)
                                    setCreateDialogOpen(true)
                                }}
                            >
                                Create league
                            </Button>
                            <Button variant="outlined" color="primary" onClick={handleJoinLeague}>
                                Join with code
                            </Button>
                        </Stack>
                    </Box>

                    {error && (
                        <Alert severity="error" sx={{ mb: 2 }}>
                            {error}
                        </Alert>
                    )}

                    {pageFlash && (
                        <Alert
                            severity={pageFlash.type === 'error' ? 'error' : 'info'}
                            sx={{ mb: 2 }}
                            onClose={() => setPageFlash(null)}
                        >
                            {pageFlash.text}
                        </Alert>
                    )}

                    {loading ? (
                        <Typography variant="body1">Loading leagues…</Typography>
                    ) : leagues.length === 0 ? (
                        <Box
                            sx={{
                                mt: 1,
                                mb: 4,
                                p: { xs: 3, sm: 4 },
                                textAlign: 'center',
                                borderRadius: 4,
                                backgroundColor: 'background.paper',
                                border: '1px solid',
                                borderColor: 'divider',
                            }}
                        >
                            <Typography variant="h5" sx={{ fontWeight: 700, color: 'success.main', mb: 1 }}>
                                No leagues yet
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 3, maxWidth: 420, mx: 'auto' }}>
                                Create a private league for your crew, join with an invite code, or browse open leagues below.
                            </Typography>
                            <Stack direction="row" spacing={1.5} justifyContent="center" flexWrap="wrap" useFlexGap>
                                <Button variant="contained" color="primary" startIcon={<AddIcon />} onClick={() => setCreateDialogOpen(true)}>
                                    Create league
                                </Button>
                                <Button variant="outlined" color="primary" onClick={handleJoinLeague}>
                                    Join with code
                                </Button>
                            </Stack>
                        </Box>
                    ) : (
                        <Stack spacing={1.5} sx={{ mb: 2 }}>
                            {leagues.map((league) => (
                                <LeagueRow
                                    key={league.id}
                                    league={league}
                                    competitions={competitions}
                                    onOpen={() => handleLeagueClick(league.id)}
                                    onCopyShare={handleCopyShareLink}
                                />
                            ))}
                            <Box
                                role="button"
                                tabIndex={0}
                                onClick={() => setCreateDialogOpen(true)}
                                onKeyDown={(e) => {
                                    if (e.key === 'Enter' || e.key === ' ') {
                                        e.preventDefault()
                                        setCreateDialogOpen(true)
                                    }
                                }}
                                sx={{
                                    p: 2.5,
                                    borderRadius: 3,
                                    border: '2px dashed rgba(255, 108, 38, 0.45)',
                                    backgroundColor: 'rgba(255, 108, 38, 0.04)',
                                    textAlign: 'center',
                                    cursor: 'pointer',
                                    transition: 'background-color 160ms ease, border-color 160ms ease',
                                    '&:hover': {
                                        backgroundColor: 'rgba(255, 108, 38, 0.09)',
                                        borderColor: 'primary.main',
                                    },
                                }}
                            >
                                <Typography sx={{ fontWeight: 700, color: 'primary.main', display: 'inline-flex', alignItems: 'center', gap: 0.75 }}>
                                    <AddIcon fontSize="small" /> Create another league
                                </Typography>
                            </Box>
                        </Stack>
                    )}

                    <Box sx={{ mt: 5 }}>
                        <Typography
                            variant="h5"
                            component="h2"
                            sx={{ fontWeight: 700, color: 'success.main', letterSpacing: '-0.02em', mb: 0.75 }}
                        >
                            Browse open leagues
                        </Typography>
                        <Typography variant="body2" color="text.secondary" sx={{ mb: 2, maxWidth: 560 }}>
                            Public leagues anyone can join. Search by name, then pick a display name to get in.
                        </Typography>
                        <TextField
                            size="small"
                            placeholder="Search open leagues…"
                            value={openLeaguesSearch}
                            onChange={(e) => setOpenLeaguesSearch(e.target.value)}
                            sx={{ mb: 2, maxWidth: 420 }}
                            fullWidth
                            InputProps={{
                                startAdornment: (
                                    <InputAdornment position="start">
                                        <SearchIcon sx={{ color: 'text.secondary' }} />
                                    </InputAdornment>
                                ),
                            }}
                        />
                        {loadingOpenLeagues ? (
                            <Typography variant="body2" color="text.secondary">Loading…</Typography>
                        ) : openLeagues.length === 0 ? (
                            <Typography variant="body2" color="text.secondary">
                                {openLeaguesSearch.trim()
                                    ? 'No open leagues match your search.'
                                    : 'No open leagues yet. Create one and set it to “Open to anyone”.'}
                            </Typography>
                        ) : (
                            <Stack spacing={1.25}>
                                {openLeagues.map((league) => (
                                    <LeagueRow
                                        key={league.id}
                                        league={league}
                                        competitions={competitions}
                                        onOpen={
                                            league.is_member
                                                ? () => handleLeagueClick(league.id)
                                                : undefined
                                        }
                                        secondaryAction={
                                            league.is_member ? null : (
                                                <Button
                                                    size="small"
                                                    variant="contained"
                                                    onClick={() => {
                                                        setJoinOpenLeagueId(league.id)
                                                        setJoinOpenDisplayName('')
                                                        setJoinOpenError(null)
                                                    }}
                                                >
                                                    Join
                                                </Button>
                                            )
                                        }
                                    />
                                ))}
                            </Stack>
                        )}
                    </Box>

                    <Dialog open={createDialogOpen} onClose={() => setCreateDialogOpen(false)} maxWidth="sm" fullWidth>
                        <DialogTitle sx={{ fontWeight: 700, color: 'success.main' }}>Create league</DialogTitle>
                        <DialogContent>
                            <Stack spacing={2} sx={{ mt: 1 }}>
                                <TextField
                                    autoFocus
                                    label="League name"
                                    fullWidth
                                    value={createName}
                                    onChange={(e) => {
                                        setCreateName(e.target.value)
                                        setCreateError(null)
                                    }}
                                />
                                <TextField
                                    label="Your display name for this league"
                                    placeholder="Unique in this league"
                                    fullWidth
                                    value={createDisplayName}
                                    onChange={(e) => {
                                        setCreateDisplayName(e.target.value)
                                        setCreateError(null)
                                    }}
                                />
                                <Box>
                                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Who can join?</Typography>
                                    <RadioGroup
                                        value={createIsOpen ? 'open' : 'invite'}
                                        onChange={(e) => setCreateIsOpen(e.target.value === 'open')}
                                    >
                                        <FormControlLabel value="open" control={<Radio />} label="Open to anyone (listed under Browse open leagues)" />
                                        <FormControlLabel value="invite" control={<Radio />} label="Invite only (share code to join)" />
                                    </RadioGroup>
                                </Box>
                                <FormControl fullWidth>
                                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Competition to predict</Typography>
                                    <Select
                                        value={createCompetition}
                                        onChange={(e) => setCreateCompetition(e.target.value)}
                                    >
                                        {(competitions.length ? competitions : [{ slug: 'eng.1', name: 'English Premier League' }]).map((c) => (
                                            <MenuItem key={c.slug} value={c.slug}>{c.name}</MenuItem>
                                        ))}
                                    </Select>
                                </FormControl>
                                <Box>
                                    <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700 }}>Leaderboard</Typography>
                                    <RadioGroup
                                        value={createLeaderboardScope}
                                        onChange={(e) => setCreateLeaderboardScope(e.target.value)}
                                    >
                                        <FormControlLabel value="full_season" control={<Radio />} label="Full season (total points)" />
                                        <FormControlLabel value="weekly" control={<Radio />} label="Weekly (track week winners)" />
                                    </RadioGroup>
                                </Box>
                                <FormControlLabel
                                    control={
                                        <Checkbox
                                            checked={createAiPredictionsEnabled}
                                            onChange={(e) => setCreateAiPredictionsEnabled(e.target.checked)}
                                        />
                                    }
                                    label="Enable Ask AI score suggestions"
                                />
                                {createError && <Alert severity="error">{createError}</Alert>}
                            </Stack>
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2 }}>
                            <Button onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
                            <Button onClick={handleCreateLeagueSubmit} variant="contained" color="primary">Create</Button>
                        </DialogActions>
                    </Dialog>

                    <Dialog
                        open={!!joinOpenLeagueId}
                        onClose={() => {
                            setJoinOpenLeagueId(null)
                            setJoinOpenError(null)
                        }}
                        maxWidth="xs"
                        fullWidth
                    >
                        <DialogTitle sx={{ fontWeight: 700, color: 'success.main' }}>Join league</DialogTitle>
                        <DialogContent>
                            <TextField
                                autoFocus
                                margin="dense"
                                label="Your display name for this league"
                                placeholder="Must be unique in this league"
                                fullWidth
                                value={joinOpenDisplayName}
                                onChange={(e) => {
                                    setJoinOpenDisplayName(e.target.value)
                                    setJoinOpenError(null)
                                }}
                                sx={{ mt: 1 }}
                            />
                            {joinOpenError && <Alert severity="error" sx={{ mt: 2 }}>{joinOpenError}</Alert>}
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2 }}>
                            <Button onClick={() => setJoinOpenLeagueId(null)}>Cancel</Button>
                            <Button onClick={handleJoinOpenLeagueSubmit} variant="contained" color="primary">Join</Button>
                        </DialogActions>
                    </Dialog>

                    <Dialog open={joinDialogOpen} onClose={() => setJoinDialogOpen(false)} maxWidth="xs" fullWidth>
                        <DialogTitle sx={{ fontWeight: 700, color: 'success.main' }}>Join with invite code</DialogTitle>
                        <DialogContent>
                            <Stack spacing={2} sx={{ mt: 1 }}>
                                <TextField
                                    autoFocus
                                    label="Invite code"
                                    fullWidth
                                    value={inviteCode}
                                    onChange={(e) => {
                                        setInviteCode(e.target.value.toUpperCase())
                                        setJoinError(null)
                                    }}
                                    inputProps={{
                                        style: { textTransform: 'uppercase', letterSpacing: '0.08em', fontWeight: 700 },
                                        maxLength: 6,
                                    }}
                                />
                                <TextField
                                    label="Your display name for this league"
                                    placeholder="Must be unique in this league"
                                    fullWidth
                                    value={joinDisplayName}
                                    onChange={(e) => {
                                        setJoinDisplayName(e.target.value)
                                        setJoinError(null)
                                    }}
                                />
                                {joinError && <Alert severity="error">{joinError}</Alert>}
                            </Stack>
                        </DialogContent>
                        <DialogActions sx={{ px: 3, pb: 2 }}>
                            <Button onClick={() => setJoinDialogOpen(false)}>Cancel</Button>
                            <Button onClick={handleJoinSubmit} variant="contained" color="primary">Join</Button>
                        </DialogActions>
                    </Dialog>

                    <Snackbar
                        open={copySnackbarOpen}
                        autoHideDuration={3000}
                        onClose={() => setCopySnackbarOpen(false)}
                        message={shareSnackbarMessage}
                        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
                        sx={{ bottom: { xs: 'calc(72px + env(safe-area-inset-bottom, 0px))', md: 24 } }}
                    />
                </Container>
            </Box>
        </>
    )
}

export default Leagues
