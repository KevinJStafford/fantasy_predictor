import * as React from 'react'
import { useEffect, useState, useRef } from 'react'
import Navbar from './Navbar'
import {
    Container,
    Typography,
    Button,
    Box,
    Alert,
    TextField,
    Avatar,
    Switch,
    FormControlLabel,
    CircularProgress,
    Stack,
    useTheme,
} from '@mui/material'
import PhotoCameraOutlinedIcon from '@mui/icons-material/PhotoCameraOutlined'
import NotificationsNoneOutlinedIcon from '@mui/icons-material/NotificationsNoneOutlined'
import LockOutlinedIcon from '@mui/icons-material/LockOutlined'
import PersonOutlineOutlinedIcon from '@mui/icons-material/PersonOutlineOutlined'
import { useHistory } from 'react-router-dom'
import { authenticatedFetch, apiUrl } from '../utils/api'
import { getToken, removeToken } from '../utils/auth'
import { getAuthHeaders } from '../utils/auth'
import { getCachedLeagues, refreshUserLeagues, writeLeaguesSnapshot } from '../utils/leaguesSnapshot'
import { fetchCurrentUser, writeCurrentUserSnapshot } from '../utils/currentUserSnapshot'

function SectionCard({ title, icon, children, subtitle }) {
    return (
        <Box
            sx={{
                p: { xs: 2.5, sm: 3 },
                borderRadius: 3,
                backgroundColor: 'background.paper',
                border: '1px solid',
                borderColor: 'divider',
                boxShadow: (theme) =>
                    theme.palette.mode === 'dark'
                        ? '0 1px 2px rgba(0,0,0,0.35)'
                        : '0 1px 2px rgba(26, 71, 42, 0.04)',
            }}
        >
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: subtitle ? 0.75 : 2 }}>
                {icon && (
                    <Box
                        sx={{
                            width: 36,
                            height: 36,
                            borderRadius: 2,
                            display: 'grid',
                            placeItems: 'center',
                            backgroundColor: 'rgba(255, 108, 38, 0.12)',
                            color: 'primary.main',
                            flexShrink: 0,
                        }}
                    >
                        {icon}
                    </Box>
                )}
                <Typography variant="h6" sx={{ fontWeight: 700, color: 'success.main', letterSpacing: '-0.01em' }}>
                    {title}
                </Typography>
            </Stack>
            {subtitle && (
                <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.5 }}>
                    {subtitle}
                </Typography>
            )}
            {children}
        </Box>
    )
}

function Profile() {
    const history = useHistory()
    const theme = useTheme()
    const isDark = theme.palette.mode === 'dark'
    const [user, setUser] = useState(null)
    const [loading, setLoading] = useState(true)
    const [email, setEmail] = useState('')
    const [username, setUsername] = useState('')
    const [currentPassword, setCurrentPassword] = useState('')
    const [newPassword, setNewPassword] = useState('')
    const [confirmPassword, setConfirmPassword] = useState('')
    const [accountError, setAccountError] = useState(null)
    const [accountSuccess, setAccountSuccess] = useState(null)
    const [saving, setSaving] = useState(false)
    const [avatarUploading, setAvatarUploading] = useState(false)
    const [avatarError, setAvatarError] = useState(null)
    const avatarInputRef = useRef(null)
    const [leagues, setLeagues] = useState([])
    const [leaguesLoading, setLeaguesLoading] = useState(false)
    const [leaguesError, setLeaguesError] = useState(null)
    const [savingNotifyLeagueIds, setSavingNotifyLeagueIds] = useState(() => new Set())

    useEffect(() => {
        if (!getToken()) {
            history.push('/login')
            return
        }
        fetchCurrentUser(authenticatedFetch)
            .then((u) => {
                if (!u) {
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
                setUser(u)
                setEmail(u.email || '')
                setUsername(u.username || '')
            })
            .catch(() => {
                removeToken()
                history.push('/login')
            })
            .finally(() => setLoading(false))
    }, [history])

    useEffect(() => {
        if (!user?.id) return
        const cached = getCachedLeagues()
        if (cached.length) {
            setLeagues(cached)
            setLeaguesLoading(false)
        } else {
            setLeaguesLoading(true)
        }
        setLeaguesError(null)
        refreshUserLeagues(authenticatedFetch)
            .then((nextLeagues) => setLeagues(nextLeagues))
            .catch((e) => {
                if (!cached.length) setLeaguesError(e.message || 'Failed to load leagues')
            })
            .finally(() => setLeaguesLoading(false))
    }, [user?.id])

    const updateNotifyMissingPredictions = (leagueId, checked) => {
        if (!leagueId) return
        setSavingNotifyLeagueIds((prev) => {
            const next = new Set(prev)
            next.add(leagueId)
            return next
        })
        setLeagues((prev) =>
            (prev || []).map((l) => {
                if (Number(l.id) !== Number(leagueId)) return l
                const members = Array.isArray(l.members) ? l.members : []
                return {
                    ...l,
                    members: members.map((m) =>
                        Number(m.id) === Number(user?.id)
                            ? { ...m, notify_missing_predictions: !!checked }
                            : m
                    ),
                }
            })
        )
        authenticatedFetch(`/api/v1/leagues/${leagueId}/me`, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ notify_missing_predictions: checked }),
        })
            .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
            .then(({ ok, data }) => {
                if (!ok) throw new Error(data.error || 'Failed to update notification setting')
                if (data.league) {
                    setLeagues((prev) => {
                        const next = (prev || []).map((l) =>
                            Number(l.id) === Number(leagueId) ? data.league : l
                        )
                        writeLeaguesSnapshot(next)
                        return next
                    })
                }
            })
            .catch((e) => {
                setLeaguesError(e.message || 'Failed to update notification setting')
                refreshUserLeagues(authenticatedFetch)
                    .then((list) => setLeagues(list))
                    .catch(() => {})
            })
            .finally(() => {
                setSavingNotifyLeagueIds((prev) => {
                    const next = new Set(prev)
                    next.delete(leagueId)
                    return next
                })
            })
    }

    const handleSaveAccount = () => {
        if (!user) return
        const trimmedEmail = email.trim().toLowerCase()
        const trimmedUsername = username.trim() || null
        const hasEmailChange = trimmedEmail !== (user.email || '').toLowerCase()
        const hasUsernameChange = (trimmedUsername || '') !== (user.username || '')
        const hasPasswordChange = newPassword.trim() || confirmPassword.trim()
        if (!currentPassword.trim()) {
            setAccountError('Current password is required to save changes.')
            return
        }
        if (hasPasswordChange && newPassword.trim() !== confirmPassword.trim()) {
            setAccountError('New password and confirmation do not match.')
            return
        }
        if (hasPasswordChange && newPassword.trim().length < 6) {
            setAccountError('New password must be at least 6 characters.')
            return
        }
        setAccountError(null)
        setAccountSuccess(null)
        setSaving(true)
        const body = {
            current_password: currentPassword.trim(),
            ...(hasEmailChange ? { email: trimmedEmail } : {}),
            ...(hasUsernameChange ? { username: trimmedUsername } : {}),
            ...(newPassword.trim()
                ? {
                      new_password: newPassword.trim(),
                      confirm_password: confirmPassword.trim(),
                  }
                : {}),
        }
        authenticatedFetch('/api/v1/users/me', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        })
            .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
            .then(({ ok, data }) => {
                if (ok && data.user) {
                    writeCurrentUserSnapshot(data.user)
                    setUser(data.user)
                    setAccountSuccess(data.message || 'Profile updated.')
                    if (data.user.email) setEmail(data.user.email)
                    if (data.user.username != null) setUsername(data.user.username || '')
                    setCurrentPassword('')
                    setNewPassword('')
                    setConfirmPassword('')
                    window.dispatchEvent(new Event('user-updated'))
                } else {
                    setAccountError(data.error || 'Failed to update profile.')
                }
            })
            .catch(() => setAccountError('Failed to update profile. Please try again.'))
            .finally(() => setSaving(false))
    }

    const handleAvatarChange = (e) => {
        const file = e.target.files?.[0]
        if (!file) return
        const ext = (file.name.split('.').pop() || '').toLowerCase()
        if (!['jpg', 'jpeg', 'png', 'webp'].includes(ext)) {
            setAvatarError('Please choose a JPEG, PNG, or WebP image.')
            return
        }
        if (file.size > 3 * 1024 * 1024) {
            setAvatarError('Image must be under 3MB.')
            return
        }
        setAvatarError(null)
        setAvatarUploading(true)
        const formData = new FormData()
        formData.append('avatar', file)
        const headers = { ...getAuthHeaders() }
        delete headers['Content-Type']
        fetch(apiUrl('/api/v1/users/me/avatar'), {
            method: 'POST',
            headers,
            credentials: 'include',
            body: formData,
        })
            .then((res) => res.json().then((data) => ({ ok: res.ok, data })))
            .then(({ ok, data }) => {
                if (ok && data.user) {
                    writeCurrentUserSnapshot(data.user)
                    setUser(data.user)
                    setAccountSuccess('Profile picture updated.')
                    window.dispatchEvent(new Event('user-updated'))
                } else {
                    setAvatarError(data.error || 'Upload failed.')
                }
            })
            .catch(() => setAvatarError('Upload failed. Please try again.'))
            .finally(() => {
                setAvatarUploading(false)
                if (avatarInputRef.current) avatarInputRef.current.value = ''
            })
    }

    const pageShell = (children) => (
        <>
            <Navbar />
            <Box
                sx={{
                    minHeight: 'calc(100vh - 64px)',
                    background: isDark
                        ? 'linear-gradient(180deg, rgba(22,32,25,0.95) 0%, rgba(14,22,18,0) 280px)'
                        : 'linear-gradient(180deg, rgba(216,240,240,0.7) 0%, rgba(250,250,250,0) 280px)',
                    pb: 6,
                }}
            >
                <Container maxWidth="sm" sx={{ pt: { xs: 3, sm: 4 } }}>
                    {children}
                </Container>
            </Box>
        </>
    )

    if (loading) {
        return pageShell(
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ color: 'text.secondary' }}>
                <CircularProgress size={22} sx={{ color: 'primary.main' }} />
                <Typography>Loading profile…</Typography>
            </Stack>
        )
    }

    if (!user) {
        return pageShell(
            <Typography color="text.secondary">Redirecting to login…</Typography>
        )
    }

    return pageShell(
        <>
            <Box sx={{ mb: 3 }}>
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
                    Profile
                </Typography>
                <Box
                    sx={{
                        width: 48,
                        height: 4,
                        borderRadius: 999,
                        background: 'linear-gradient(90deg, #ff6c26, #f93d3a)',
                        mt: 1.5,
                    }}
                />
            </Box>

            <Stack spacing={2.5}>
                <SectionCard title="Photo" icon={<PhotoCameraOutlinedIcon fontSize="small" />}>
                    <Box sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, alignItems: 'center', gap: 2.5 }}>
                        <Avatar
                            key={user?.avatar_url ? `profile-avatar-${user.id}-${user.avatar_url}` : 'profile-avatar-placeholder'}
                            src={user?.avatar_url ? `${apiUrl(user.avatar_url)}${user.updated_at ? `?v=${user.updated_at}` : ''}` : undefined}
                            sx={{
                                width: 104,
                                height: 104,
                                bgcolor: 'primary.main',
                                fontSize: '2rem',
                                fontWeight: 700,
                                border: '3px solid',
                                borderColor: 'success.light',
                            }}
                        >
                            {(username || email || '?').charAt(0).toUpperCase()}
                        </Avatar>
                        <Box sx={{ textAlign: { xs: 'center', sm: 'left' }, flex: 1 }}>
                            <Typography sx={{ fontWeight: 700, mb: 0.5 }}>
                                {username || email}
                            </Typography>
                            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                                JPEG, PNG, or WebP · under 3MB
                            </Typography>
                            <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/jpeg,image/png,image/webp,image/*"
                                style={{ display: 'none' }}
                                onChange={handleAvatarChange}
                            />
                            <Button
                                variant="outlined"
                                size="small"
                                disabled={avatarUploading}
                                onClick={() => avatarInputRef.current?.click()}
                            >
                                {avatarUploading ? 'Uploading…' : 'Upload picture'}
                            </Button>
                            {avatarError && (
                                <Alert severity="error" sx={{ mt: 1.5 }}>
                                    {avatarError}
                                </Alert>
                            )}
                        </Box>
                    </Box>
                </SectionCard>

                <SectionCard
                    title="Notifications"
                    icon={<NotificationsNoneOutlinedIcon fontSize="small" />}
                    subtitle="Get a reminder when fixtures are within 24 hours and you haven’t submitted predictions."
                >
                    {leaguesLoading ? (
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ py: 1 }}>
                            <CircularProgress size={18} sx={{ color: 'primary.main' }} />
                            <Typography variant="body2" color="text.secondary">Loading your leagues…</Typography>
                        </Stack>
                    ) : leaguesError ? (
                        <Alert severity="error">{leaguesError}</Alert>
                    ) : leagues.length === 0 ? (
                        <Typography variant="body2" color="text.secondary">
                            You’re not in any leagues yet.
                        </Typography>
                    ) : (
                        <Stack spacing={1}>
                            {leagues.map((league) => {
                                const myMembership = (league.members || []).find((m) => Number(m.id) === Number(user?.id))
                                const checked = !!myMembership?.notify_missing_predictions
                                const savingNotify = savingNotifyLeagueIds.has(league.id)
                                return (
                                    <Box
                                        key={league.id}
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 2,
                                            px: 1.5,
                                            py: 1.25,
                                            borderRadius: 2,
                                            border: '1px solid',
                                            borderColor: 'divider',
                                            backgroundColor: (t) =>
                                                t.palette.mode === 'dark'
                                                    ? 'rgba(216,240,240,0.04)'
                                                    : 'rgba(216,240,240,0.25)',
                                        }}
                                    >
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography sx={{ fontWeight: 700, color: 'success.main' }} noWrap>
                                                {league.name}
                                            </Typography>
                                            <Typography variant="caption" color="text.secondary">
                                                {savingNotify ? 'Saving…' : checked ? 'Reminders on' : 'Reminders off'}
                                            </Typography>
                                        </Box>
                                        <FormControlLabel
                                            control={
                                                <Switch
                                                    checked={checked}
                                                    onChange={(e) => updateNotifyMissingPredictions(league.id, e.target.checked)}
                                                    disabled={!myMembership || savingNotify}
                                                    color="primary"
                                                />
                                            }
                                            label=""
                                            sx={{ m: 0 }}
                                        />
                                    </Box>
                                )
                            })}
                        </Stack>
                    )}
                </SectionCard>

                <SectionCard
                    title="Account"
                    icon={<PersonOutlineOutlinedIcon fontSize="small" />}
                    subtitle="Update your email or display name. Current password is required to save."
                >
                    <Stack spacing={2}>
                        <TextField
                            label="Email"
                            type="email"
                            fullWidth
                            value={email}
                            onChange={(e) => {
                                setEmail(e.target.value)
                                setAccountError(null)
                            }}
                            placeholder="your@email.com"
                        />
                        <TextField
                            label="Name"
                            fullWidth
                            value={username}
                            onChange={(e) => {
                                setUsername(e.target.value)
                                setAccountError(null)
                            }}
                            placeholder="Your display name"
                            helperText="Optional; used where a name is shown."
                        />
                    </Stack>
                </SectionCard>

                <SectionCard
                    title="Password"
                    icon={<LockOutlinedIcon fontSize="small" />}
                    subtitle="Leave new password blank to keep your current one."
                >
                    <Stack spacing={2}>
                        <TextField
                            label="Current password"
                            type="password"
                            fullWidth
                            value={currentPassword}
                            onChange={(e) => {
                                setCurrentPassword(e.target.value)
                                setAccountError(null)
                            }}
                            required
                        />
                        <TextField
                            label="New password"
                            type="password"
                            fullWidth
                            value={newPassword}
                            onChange={(e) => {
                                setNewPassword(e.target.value)
                                setAccountError(null)
                            }}
                        />
                        <TextField
                            label="Confirm new password"
                            type="password"
                            fullWidth
                            value={confirmPassword}
                            onChange={(e) => {
                                setConfirmPassword(e.target.value)
                                setAccountError(null)
                            }}
                        />
                    </Stack>
                </SectionCard>

                {accountError && <Alert severity="error">{accountError}</Alert>}
                {accountSuccess && <Alert severity="success">{accountSuccess}</Alert>}

                <Button
                    variant="contained"
                    color="primary"
                    size="large"
                    onClick={handleSaveAccount}
                    disabled={saving}
                    sx={{ alignSelf: { xs: 'stretch', sm: 'flex-start' } }}
                >
                    {saving ? 'Saving…' : 'Save changes'}
                </Button>
            </Stack>
        </>
    )
}

export default Profile
