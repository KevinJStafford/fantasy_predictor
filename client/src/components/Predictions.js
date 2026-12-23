import * as React from 'react'
import {
    Card, CardContent, Typography, TextField, Button, Grid, Alert,
    IconButton, Collapse, Box, Chip,
} from "@mui/material"
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown'
import KeyboardArrowUpIcon from '@mui/icons-material/KeyboardArrowUp'
import { useFormik } from 'formik';
import { useState, useEffect, useRef } from 'react';
import { useHistory } from 'react-router-dom';
import * as yup from 'yup';
import { authenticatedFetch } from '../utils/api';
import { getToken, redirectToLogin } from '../utils/auth';
import MatchContextPanel from './MatchContextPanel';

const scoreFieldSx = {
    width: { xs: 56, sm: 64 },
    '& .MuiOutlinedInput-root': {
        backgroundColor: 'background.paper',
        fontWeight: 700,
    },
    '& input': {
        textAlign: 'center',
        fontSize: 16,
        fontWeight: 700,
        py: 1.1,
    },
}

/** Digits-only attributes so iOS/Android open the number pad (not the full keyboard). */
const scoreInputProps = {
    inputMode: 'numeric',
    pattern: '[0-9]*',
    enterKeyHint: 'done',
    autoComplete: 'off',
    // Keep as text+pattern: type="number" often shows a decimal pad on iOS.
    min: 0,
    max: 20,
}

function handleScoreChange(formik, event) {
    const { name, value } = event.target
    const digits = String(value || '').replace(/\D/g, '').slice(0, 2)
    formik.setFieldValue(name, digits)
}

// Helper function to parse UTC dates
const parseUtcDate = (value) => {
    if (!value) return null

    // If server returns ISO with timezone (best case)
    if (typeof value === 'string' && (value.includes('Z') || /[+-]\d\d:\d\d$/.test(value))) {
        const d = new Date(value)
        return Number.isNaN(d.getTime()) ? null : d
    }

    // If server returns "YYYY-MM-DD HH:MM:SS" (no timezone), treat it as UTC
    if (typeof value === 'string' && value.includes(' ') && !value.includes('T')) {
        const utcIso = value.replace(' ', 'T') + 'Z'
        const d = new Date(utcIso)
        return Number.isNaN(d.getTime()) ? null : d
    }

    // Fallback: let the browser try
    const d = new Date(value)
    return Number.isNaN(d.getTime()) ? null : d
}

function Predictions({ fixture, existingPrediction, onPredictionSaved, asTableRow, allowAskAi = false, leagueId = null }) {
    const history = useHistory()
    const {fixture_round, fixture_date, fixture_home_team, fixture_away_team, id} = fixture
    const [message, setMessage] = useState(null)
    const [saving, setSaving] = useState(false)
    const [askingAi, setAskingAi] = useState(false)
    const [formOpen, setFormOpen] = useState(false)
    
    // Check if the game has started (lock predictions after kickoff time)
    const isGameStarted = () => {
        if (!fixture_date) return false
        const gameDate = parseUtcDate(fixture_date)
        if (!gameDate) return false
        return new Date() >= gameDate
    }
    
    const gameStarted = isGameStarted()

    const handleAskAi = () => {
        if (gameStarted) return
        setAskingAi(true)
        setMessage(null)
        authenticatedFetch('/api/v1/predictions/ask-ai', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ fixture_id: id, league_id: leagueId }),
        })
            .then((response) => {
                if (!response.ok) {
                    return response.json().then((err) => {
                        throw new Error(err.error || 'Failed to get AI prediction')
                    })
                }
                return response.json()
            })
            .then((data) => {
                formik.setFieldValue('home_team_score', data.home_team_score)
                formik.setFieldValue('away_team_score', data.away_team_score)
                formik.setFieldTouched('home_team_score', true)
                formik.setFieldTouched('away_team_score', true)
                if (data.rationale) {
                    setMessage({ type: 'info', text: data.rationale })
                    setTimeout(() => setMessage(null), 8000)
                } else {
                    setMessage({ type: 'success', text: 'AI suggestion applied. Edit if you like and save.' })
                    setTimeout(() => setMessage(null), 4000)
                }
            })
            .catch((error) => {
                setMessage({ type: 'error', text: error.message || 'Could not get AI prediction.' })
            })
            .finally(() => setAskingAi(false))
    }

    const predictionSchema = yup.object().shape({
        home_team_score: yup.number()
            .integer('Score must be a whole number')
            .min(0, 'Score cannot be negative')
            .required('Home team score is required'),
        away_team_score: yup.number()
            .integer('Score must be a whole number')
            .min(0, 'Score cannot be negative')
            .required('Away team score is required')
    })

    const formik = useFormik({
        initialValues: {
            home_team_score: existingPrediction?.home_team_score ?? '',
            away_team_score: existingPrediction?.away_team_score ?? '',
        },
        validationSchema: predictionSchema,
        onSubmit: (values) => {
            // Never send if game has started (defense in depth; inputs are already disabled)
            if (gameStarted) return
            const returnTo = `${window.location.pathname}${window.location.search}`
            if (!getToken()) {
                redirectToLogin(history, { next: returnTo })
                return
            }
            const submittedHome = parseInt(values.home_team_score, 10)
            const submittedAway = parseInt(values.away_team_score, 10)
            setSaving(true)
            setMessage(null)
            
            authenticatedFetch('/api/v1/predictions', {
                method: 'POST',
                body: JSON.stringify({
                    fixture_id: id,
                    league_id: leagueId,
                    home_team_score: submittedHome,
                    away_team_score: submittedAway
                })
            })
            .then(response => {
                if (response.status === 401) {
                    redirectToLogin(history, { next: returnTo })
                    return null
                }
                if (!response.ok) {
                    return response.json().then(err => {
                        throw new Error(err.error || 'Failed to save prediction')
                    })
                }
                return response.json()
            })
            .then((saved) => {
                if (!saved) return
                const current = valuesRef.current
                // A newer edit arrived while this request was in flight. Leave those digits alone.
                if (
                    String(current.home_team_score) === String(submittedHome) &&
                    String(current.away_team_score) === String(submittedAway)
                ) {
                    formik.resetForm({
                        values: {
                            home_team_score: submittedHome,
                            away_team_score: submittedAway,
                        },
                    })
                }
                setMessage({ type: 'success', text: 'Prediction saved successfully!' })
                setTimeout(() => setMessage(null), 3000)
                if (onPredictionSaved) {
                    onPredictionSaved({
                        fixtureId: id,
                        home_team_score: submittedHome,
                        away_team_score: submittedAway,
                        home_team: fixture_home_team,
                        away_team: fixture_away_team,
                    })
                }
            })
            .catch(error => {
                console.error('Error saving prediction:', error)
                setMessage({ type: 'error', text: error.message || 'Failed to save prediction. Please try again.' })
            })
            .finally(() => {
                setSaving(false)
            })
        }
    })

    const valuesRef = useRef(formik.values)
    valuesRef.current = formik.values

    // Keep the form in sync when picks are loaded or copied in from another league.
    useEffect(() => {
        if (formik.dirty || saving) return
        const nextHome = existingPrediction?.home_team_score ?? ''
        const nextAway = existingPrediction?.away_team_score ?? ''
        if (
            String(formik.values.home_team_score ?? '') === String(nextHome) &&
            String(formik.values.away_team_score ?? '') === String(nextAway)
        ) {
            return
        }
        formik.resetForm({
            values: {
                home_team_score: nextHome,
                away_team_score: nextAway,
            },
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [existingPrediction?.home_team_score, existingPrediction?.away_team_score, saving])

    // Auto-save when both scores are valid (debounced). Only when user has changed something.
    const autoSaveTimeoutRef = useRef(null)
    const isValidScore = (v) => v !== '' && Number.isInteger(Number(v)) && Number(v) >= 0
    useEffect(() => {
        if (gameStarted) return
        const home = formik.values.home_team_score
        const away = formik.values.away_team_score
        const bothValid = isValidScore(home) && isValidScore(away)
        if (!formik.dirty || !bothValid) return
        autoSaveTimeoutRef.current = setTimeout(() => {
            formik.submitForm()
        }, 700)
        return () => {
            if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current)
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [formik.values.home_team_score, formik.values.away_team_score, formik.dirty, gameStarted])

    const formatKickoffLocal = (value) => {
        const date = parseUtcDate(value)
        if (!date) return 'Date TBD'
        return new Intl.DateTimeFormat(undefined, {
            weekday: 'short',
            year: 'numeric',
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            timeZoneName: 'short',
        }).format(date)
    }

    // Day/Time for table: include date so you can compare to real-life league schedule (e.g. "Sat, Feb 23, 2026 · 10:00 AM")
    const formatDayTime = (value) => {
        const date = parseUtcDate(value)
        if (!date) return '—'
        const datePart = new Intl.DateTimeFormat(undefined, {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        }).format(date)
        const timePart = new Intl.DateTimeFormat(undefined, {
            hour: 'numeric',
            minute: '2-digit',
        }).format(date)
        return `${datePart} · ${timePart}`
    }

    // Match strip layout (auto-save when both scores valid)
    const hasExisting = !!existingPrediction
    const saveButtonLabel = saving ? 'Saving...' : gameStarted ? (asTableRow ? 'Locked' : 'Game Started') : (hasExisting ? 'Update' : (asTableRow ? 'Save' : 'Save Prediction'))
    const saveButtonSx = hasExisting ? { backgroundColor: 'white', color: 'primary.main', borderColor: 'primary.main', '&:hover': { backgroundColor: 'grey.50', borderColor: 'primary.dark', color: 'primary.dark' } } : {}
    const rowStatus = saving ? 'Saving…' : message?.type === 'success' ? 'Saved' : hasExisting ? 'Picked' : ''
    const actualScore = fixture.actual_home_score != null && fixture.actual_away_score != null
        ? `${fixture.actual_home_score}–${fixture.actual_away_score}`
        : null

    if (asTableRow) {
        return (
            <Box
                sx={{
                    borderRadius: 3,
                    border: '1px solid',
                    borderColor: formOpen ? 'rgba(255, 108, 38, 0.35)' : 'divider',
                    backgroundColor: (theme) => {
                        if (formOpen) {
                            return theme.palette.mode === 'dark'
                                ? 'rgba(255, 108, 38, 0.1)'
                                : 'rgba(216, 240, 240, 0.45)'
                        }
                        return theme.palette.background.paper
                    },
                    boxShadow: (theme) =>
                        formOpen
                            ? (theme.palette.mode === 'dark'
                                ? '0 8px 24px rgba(0, 0, 0, 0.35)'
                                : '0 8px 24px rgba(26, 71, 42, 0.08)')
                            : (theme.palette.mode === 'dark'
                                ? '0 1px 2px rgba(0, 0, 0, 0.35)'
                                : '0 1px 2px rgba(26, 71, 42, 0.04)'),
                    transition: 'border-color 180ms ease, box-shadow 180ms ease, background-color 180ms ease',
                    overflow: 'hidden',
                    '&:hover': {
                        borderColor: 'rgba(255, 108, 38, 0.45)',
                        boxShadow: (theme) =>
                            theme.palette.mode === 'dark'
                                ? '0 6px 18px rgba(0, 0, 0, 0.4)'
                                : '0 6px 18px rgba(26, 71, 42, 0.07)',
                    },
                }}
            >
                <Box
                    sx={{
                        display: 'grid',
                        gridTemplateColumns: {
                            xs: 'auto 1fr',
                            sm: 'auto 1fr auto',
                        },
                        gap: { xs: 1, sm: 1.5 },
                        alignItems: 'center',
                        px: { xs: 1, sm: 1.5 },
                        py: 1.25,
                    }}
                >
                    <IconButton
                        aria-label={formOpen ? 'Hide form' : 'Show last 5 form'}
                        aria-expanded={formOpen}
                        size="small"
                        onClick={() => setFormOpen((open) => !open)}
                        sx={{
                            color: 'success.main',
                            backgroundColor: 'rgba(216, 240, 240, 0.7)',
                            '&:hover': { backgroundColor: 'rgba(216, 240, 240, 1)' },
                        }}
                    >
                        {formOpen ? <KeyboardArrowUpIcon fontSize="small" /> : <KeyboardArrowDownIcon fontSize="small" />}
                    </IconButton>

                    <Box
                        sx={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1fr) auto auto auto minmax(0, 1fr)',
                            alignItems: 'center',
                            gap: { xs: 0.75, sm: 1 },
                            minWidth: 0,
                        }}
                    >
                        <Typography
                            sx={{
                                fontWeight: 700,
                                color: 'success.main',
                                textAlign: 'right',
                                fontSize: { xs: '0.9rem', sm: '1rem' },
                                lineHeight: 1.25,
                                minWidth: 0,
                            }}
                        >
                            {fixture_home_team}
                        </Typography>
                        <TextField
                            size="small"
                            id={`home_team_score_${id}`}
                            name="home_team_score"
                            type="text"
                            variant="outlined"
                            value={formik.values.home_team_score}
                            onChange={(e) => handleScoreChange(formik, e)}
                            error={formik.touched.home_team_score && Boolean(formik.errors.home_team_score)}
                            inputProps={scoreInputProps}
                            disabled={gameStarted}
                            sx={scoreFieldSx}
                        />
                        <Typography sx={{ fontWeight: 700, color: 'text.secondary', px: 0.25 }}>–</Typography>
                        <TextField
                            size="small"
                            id={`away_team_score_${id}`}
                            name="away_team_score"
                            type="text"
                            variant="outlined"
                            value={formik.values.away_team_score}
                            onChange={(e) => handleScoreChange(formik, e)}
                            error={formik.touched.away_team_score && Boolean(formik.errors.away_team_score)}
                            inputProps={scoreInputProps}
                            disabled={gameStarted}
                            sx={scoreFieldSx}
                        />
                        <Typography
                            sx={{
                                fontWeight: 700,
                                color: 'success.main',
                                fontSize: { xs: '0.9rem', sm: '1rem' },
                                lineHeight: 1.25,
                                minWidth: 0,
                            }}
                        >
                            {fixture_away_team}
                        </Typography>
                    </Box>

                    <Box
                        sx={{
                            gridColumn: { xs: '1 / -1', sm: 'auto' },
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            justifyContent: { xs: 'space-between', sm: 'flex-end' },
                            gap: 1,
                            pl: { xs: 5, sm: 0 },
                        }}
                    >
                        <Typography variant="caption" color="text.secondary" sx={{ whiteSpace: 'nowrap' }}>
                            {formatDayTime(fixture_date)}
                        </Typography>
                        {actualScore && (
                            <Chip
                                size="small"
                                label={fixture.is_completed ? `FT ${actualScore}` : actualScore}
                                sx={{
                                    height: 24,
                                    fontWeight: 700,
                                    backgroundColor: 'success.light',
                                    color: 'success.main',
                                }}
                            />
                        )}
                        {gameStarted && !actualScore && (
                            <Chip size="small" label="Locked" sx={{ height: 24, fontWeight: 600 }} />
                        )}
                        {!gameStarted && allowAskAi && (
                            <Button size="small" variant="outlined" onClick={handleAskAi} disabled={askingAi}>
                                {askingAi ? '…' : 'Ask AI'}
                            </Button>
                        )}
                        {(askingAi || rowStatus) && (
                            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
                                {askingAi ? 'Getting suggestion…' : rowStatus}
                            </Typography>
                        )}
                    </Box>
                </Box>

                {message && message.type !== 'success' && (
                    <Typography
                        variant="caption"
                        color={message.type === 'error' ? 'error' : 'text.secondary'}
                        sx={{ display: 'block', px: 2, pb: 1 }}
                    >
                        {message.text}
                    </Typography>
                )}

                <Collapse in={formOpen} timeout="auto" unmountOnExit>
                    <Box
                        sx={{
                            borderTop: '1px solid',
                            borderColor: 'divider',
                            backgroundColor: (theme) =>
                                theme.palette.mode === 'dark'
                                    ? 'rgba(216, 240, 240, 0.06)'
                                    : 'rgba(216, 240, 240, 0.35)',
                        }}
                    >
                        <MatchContextPanel
                            fixtureId={id}
                            homeForm={fixture.home_form}
                            awayForm={fixture.away_form}
                        />
                    </Box>
                </Collapse>
            </Box>
        )
    }

    // Card layout (legacy / single fixture)
    return (
        <Card sx={{ mb: 2 }}>
            <CardContent>
                {message && (
                    <Alert severity={message.type} sx={{ mb: 2 }}>
                        {message.text}
                    </Alert>
                )}
                {gameStarted && (
                    <Alert severity="info" sx={{ mb: 2 }}>
                        This game has started. Predictions are locked and cannot be changed.
                    </Alert>
                )}
                <form onSubmit={formik.handleSubmit}>
                    <Grid container spacing={2} alignItems="center">
                        <Grid item xs={12} md={4}>
                            <Typography variant="body1" sx={{ fontWeight: 'bold', mb: 1 }}>
                                {fixture_home_team}
                            </Typography>
                            <TextField
                                fullWidth
                                id="home_team_score"
                                name="home_team_score"
                                label="Home Score"
                                type="text"
                                variant="outlined"
                                value={formik.values.home_team_score}
                                onChange={(e) => handleScoreChange(formik, e)}
                                error={formik.touched.home_team_score && Boolean(formik.errors.home_team_score)}
                                helperText={formik.touched.home_team_score && formik.errors.home_team_score}
                                inputProps={scoreInputProps}
                                disabled={gameStarted}
                            />
                        </Grid>
                        <Grid item xs={12} md={1} sx={{ textAlign: 'center' }}>
                            <Typography variant="h5" sx={{ fontWeight: 'bold' }}>vs</Typography>
                        </Grid>
                        <Grid item xs={12} md={4}>
                            <Typography variant="body1" sx={{ fontWeight: 'bold', mb: 1 }}>
                                {fixture_away_team}
                            </Typography>
                            <TextField
                                fullWidth
                                id="away_team_score"
                                name="away_team_score"
                                label="Away Score"
                                type="text"
                                variant="outlined"
                                value={formik.values.away_team_score}
                                onChange={(e) => handleScoreChange(formik, e)}
                                error={formik.touched.away_team_score && Boolean(formik.errors.away_team_score)}
                                helperText={formik.touched.away_team_score && formik.errors.away_team_score}
                                inputProps={scoreInputProps}
                                disabled={gameStarted}
                            />
                        </Grid>
                        <Grid item xs={12} md={3}>
                            <Button
                                fullWidth
                                type="submit"
                                variant={hasExisting ? 'outlined' : 'contained'}
                                color="primary"
                                disabled={saving || gameStarted}
                                sx={{ mt: { xs: 0, md: 4 }, ...saveButtonSx }}
                            >
                                {saveButtonLabel}
                            </Button>
                            {!gameStarted && allowAskAi && (
                                <Button
                                    fullWidth
                                    type="button"
                                    variant="outlined"
                                    color="secondary"
                                    onClick={handleAskAi}
                                    disabled={askingAi}
                                    sx={{ mt: 1 }}
                                >
                                    {askingAi ? 'Getting AI suggestion…' : 'Ask AI'}
                                </Button>
                            )}
                        </Grid>
                    </Grid>
                    <Typography variant="caption" color="textSecondary" sx={{ mt: 1, display: 'block' }}>
                        {formatKickoffLocal(fixture_date)}
                    </Typography>
                </form>
            </CardContent>
        </Card>
    )
}

export default Predictions;