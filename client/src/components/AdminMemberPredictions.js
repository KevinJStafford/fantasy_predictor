import * as React from 'react'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
    Box,
    Button,
    Chip,
    CircularProgress,
    FormControl,
    InputLabel,
    MenuItem,
    Select,
    TextField,
    Typography,
} from '@mui/material'
import { apiUrl, authenticatedFetch } from '../utils/api'

const scoreFieldSx = {
    width: 52,
    '& .MuiOutlinedInput-root': {
        backgroundColor: 'background.paper',
        fontWeight: 700,
    },
    '& input': {
        textAlign: 'center',
        fontSize: 16,
        fontWeight: 700,
        py: 0.9,
        px: 0.5,
    },
}

const scoreInputProps = {
    inputMode: 'numeric',
    pattern: '[0-9]*',
    enterKeyHint: 'done',
    autoComplete: 'off',
    min: 0,
    max: 20,
}

function normTeam(s) {
    return String(s || '').toLowerCase().trim()
        .replace(/&/g, ' and ')
        .replace(/^afc\s+/, '').replace(/^fc\s+/, '')
        .replace(/\s+fc\s*$/i, '').replace(/\s+afc\s*$/i, '')
        .replace(/\s+/g, ' ')
}

function fixtureTeams(fix) {
    return {
        home: fix.fixture_home_team || fix.home_team || '',
        away: fix.fixture_away_team || fix.away_team || '',
    }
}

function findPrediction(predictions, fix) {
    const { home, away } = fixtureTeams(fix)
    return predictions.find((p) => p?.fixture?.id && fix?.id && Number(p.fixture.id) === Number(fix.id))
        || predictions.find((p) => (
            p?.home_team != null
            && p?.away_team != null
            && normTeam(p.home_team) === normTeam(home)
            && normTeam(p.away_team) === normTeam(away)
        ))
        || null
}

function actualScoreLabel(pred, fix) {
    const fixture = pred?.fixture || fix
    if (fixture?.actual_home_score != null && fixture?.actual_away_score != null) {
        const score = `${fixture.actual_home_score}–${fixture.actual_away_score}`
        return fixture.is_completed || fix?.is_completed ? `FT ${score}` : score
    }
    if (fix?.actual_home_score != null && fix?.actual_away_score != null) {
        const score = `${fix.actual_home_score}–${fix.actual_away_score}`
        return fix.is_completed ? `FT ${score}` : score
    }
    return null
}

function digitsOnly(value) {
    return String(value || '').replace(/\D/g, '').slice(0, 2)
}

function parseScore(value) {
    if (value === '' || value == null) return null
    const n = Number(value)
    if (!Number.isInteger(n) || n < 0) return null
    return n
}

function draftsFromFixtures(fixtures, predictions) {
    const next = {}
    fixtures.forEach((fix) => {
        const pred = findPrediction(predictions, fix)
        next[fix.id] = {
            home: pred?.home_team_score != null ? String(pred.home_team_score) : '',
            away: pred?.away_team_score != null ? String(pred.away_team_score) : '',
        }
    })
    return next
}

export default function AdminMemberPredictions({
    leagueId,
    members,
    availableRounds,
    isWorldCup,
    weekOrDayLabel,
    weekOrDayTitle,
    effectiveCompetition,
    refreshKey = 0,
    onSaved,
    onError,
    onSetFixtureRound,
}) {
    const [selectedMemberId, setSelectedMemberId] = useState('')
    const [selectedRound, setSelectedRound] = useState('')
    const [predictions, setPredictions] = useState([])
    const [fixtures, setFixtures] = useState([])
    const [drafts, setDrafts] = useState({})
    const [loadingPredictions, setLoadingPredictions] = useState(false)
    const [loadingFixtures, setLoadingFixtures] = useState(false)
    const [savingFixtureId, setSavingFixtureId] = useState(null)
    const [savedFixtureId, setSavedFixtureId] = useState(null)
    const [rowErrors, setRowErrors] = useState({})
    const selectionKey = `${selectedMemberId}:${selectedRound}`
    const selectionKeyRef = useRef(selectionKey)

    const selectedMember = members.find((m) => String(m.id) === String(selectedMemberId))
    const roundReady = selectedMemberId && selectedRound
    const loading = Boolean(roundReady && (loadingPredictions || loadingFixtures))

    useEffect(() => {
        if (!leagueId || !selectedMemberId) {
            setPredictions([])
            return undefined
        }
        let cancelled = false
        setLoadingPredictions(true)
        authenticatedFetch(`/api/v1/leagues/${leagueId}/members/${selectedMemberId}/predictions`)
            .then((res) => {
                if (!res.ok) throw new Error('Failed to load predictions')
                return res.json()
            })
            .then((data) => {
                if (!cancelled) setPredictions(data.predictions || [])
            })
            .catch(() => {
                if (!cancelled) setPredictions([])
            })
            .finally(() => {
                if (!cancelled) setLoadingPredictions(false)
            })
        return () => {
            cancelled = true
        }
    }, [leagueId, selectedMemberId])

    useEffect(() => {
        if (!selectedRound) {
            setFixtures([])
            return undefined
        }
        let cancelled = false
        setLoadingFixtures(true)
        const params = new URLSearchParams()
        if (effectiveCompetition) params.set('competition', effectiveCompetition)
        if (leagueId) params.set('league_id', String(leagueId))
        const url = apiUrl(`/api/v1/fixtures/${selectedRound}`) + (params.toString() ? `?${params.toString()}` : '')
        fetch(url)
            .then((res) => (res.ok ? res.json() : []))
            .then((data) => {
                if (cancelled) return
                const list = Array.isArray(data) ? data : []
                const seen = new Set()
                const deduped = list.filter((f) => {
                    const { home, away } = fixtureTeams(f)
                    const key = `${normTeam(home)}|${normTeam(away)}`
                    if (seen.has(key)) return false
                    seen.add(key)
                    return true
                })
                setFixtures([...deduped].sort((a, b) => {
                    const ad = a?.fixture_date ? new Date(a.fixture_date).getTime() : 0
                    const bd = b?.fixture_date ? new Date(b.fixture_date).getTime() : 0
                    return ad - bd
                }))
            })
            .catch(() => {
                if (!cancelled) setFixtures([])
            })
            .finally(() => {
                if (!cancelled) setLoadingFixtures(false)
            })
        return () => {
            cancelled = true
        }
    }, [leagueId, selectedRound, effectiveCompetition, refreshKey])

    useEffect(() => {
        const selectionChanged = selectionKeyRef.current !== selectionKey
        selectionKeyRef.current = selectionKey
        setDrafts((prev) => {
            const next = draftsFromFixtures(fixtures, predictions)
            if (selectionChanged) return next
            fixtures.forEach((fix) => {
                const pred = findPrediction(predictions, fix)
                const current = prev[fix.id]
                if (!current) return
                const savedHome = pred?.home_team_score != null ? String(pred.home_team_score) : ''
                const savedAway = pred?.away_team_score != null ? String(pred.away_team_score) : ''
                const dirty = current.home !== savedHome || current.away !== savedAway
                if (dirty) next[fix.id] = current
            })
            return next
        })
        if (selectionChanged) {
            setRowErrors({})
            setSavedFixtureId(null)
        }
    }, [fixtures, predictions, selectedMemberId, selectedRound, selectionKey])

    const rows = useMemo(() => fixtures.map((fix) => {
        const pred = findPrediction(predictions, fix)
        const { home, away } = fixtureTeams(fix)
        const draft = drafts[fix.id] || { home: '', away: '' }
        const savedHome = pred?.home_team_score != null ? String(pred.home_team_score) : ''
        const savedAway = pred?.away_team_score != null ? String(pred.away_team_score) : ''
        const dirty = draft.home !== savedHome || draft.away !== savedAway
        const homeScore = parseScore(draft.home)
        const awayScore = parseScore(draft.away)
        return {
            fix,
            pred,
            home,
            away,
            draft,
            dirty,
            canSave: dirty && homeScore != null && awayScore != null,
            actual: actualScoreLabel(pred, fix),
        }
    }), [fixtures, predictions, drafts])

    function updateDraft(fixtureId, side, value) {
        setDrafts((prev) => ({
            ...prev,
            [fixtureId]: {
                ...(prev[fixtureId] || { home: '', away: '' }),
                [side]: digitsOnly(value),
            },
        }))
        setRowErrors((prev) => {
            if (!prev[fixtureId]) return prev
            const next = { ...prev }
            delete next[fixtureId]
            return next
        })
        if (savedFixtureId === fixtureId) setSavedFixtureId(null)
    }

    function applySavedPrediction(saved) {
        setPredictions((prev) => {
            const idx = prev.findIndex((p) => (
                (saved.id != null && Number(p.id) === Number(saved.id))
                || (saved.fixtureId && p.fixture?.id && Number(p.fixture.id) === Number(saved.fixtureId))
                || (normTeam(p.home_team) === normTeam(saved.home_team) && normTeam(p.away_team) === normTeam(saved.away_team))
            ))
            const nextRow = {
                ...(idx >= 0 ? prev[idx] : {}),
                id: saved.id,
                home_team: saved.home_team,
                away_team: saved.away_team,
                home_team_score: saved.home_team_score,
                away_team_score: saved.away_team_score,
                fixture: {
                    ...((idx >= 0 && prev[idx].fixture) || {}),
                    id: saved.fixtureId,
                    actual_home_score: saved.actual_home_score,
                    actual_away_score: saved.actual_away_score,
                    is_completed: saved.is_completed,
                },
            }
            if (idx >= 0) {
                const copy = prev.slice()
                copy[idx] = nextRow
                return copy
            }
            return [...prev, nextRow]
        })
        setDrafts((prev) => ({
            ...prev,
            [saved.fixtureId]: {
                home: String(saved.home_team_score),
                away: String(saved.away_team_score),
            },
        }))
    }

    async function saveRow(row) {
        if (!leagueId || !selectedMemberId || !row.canSave || savingFixtureId) return
        const homeScore = parseScore(row.draft.home)
        const awayScore = parseScore(row.draft.away)
        setSavingFixtureId(row.fix.id)
        setRowErrors((prev) => {
            const next = { ...prev }
            delete next[row.fix.id]
            return next
        })
        try {
            let savedGame
            if (row.pred?.id) {
                const res = await authenticatedFetch(`/api/v1/leagues/${leagueId}/games/${row.pred.id}`, {
                    method: 'PATCH',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ home_team_score: homeScore, away_team_score: awayScore }),
                })
                const data = await res.json().catch(() => ({}))
                if (!res.ok) throw new Error(data.error || 'Failed to update prediction')
                savedGame = data.game || {}
            } else {
                const res = await authenticatedFetch(`/api/v1/leagues/${leagueId}/members/${selectedMemberId}/predictions`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                        home_team: row.home,
                        away_team: row.away,
                        home_team_score: homeScore,
                        away_team_score: awayScore,
                    }),
                })
                const data = await res.json().catch(() => ({}))
                if (!res.ok) throw new Error(data.error || 'Failed to add prediction')
                savedGame = data.game || { id: data.game_id }
            }
            applySavedPrediction({
                id: savedGame.id || row.pred?.id,
                fixtureId: row.fix.id,
                home_team: savedGame.home_team || row.home,
                away_team: savedGame.away_team || row.away,
                home_team_score: savedGame.home_team_score ?? homeScore,
                away_team_score: savedGame.away_team_score ?? awayScore,
                actual_home_score: row.fix.actual_home_score,
                actual_away_score: row.fix.actual_away_score,
                is_completed: row.fix.is_completed,
            })
            setSavedFixtureId(row.fix.id)
            if (onSaved) onSaved()
        } catch (err) {
            const message = err.message || 'Failed to save prediction'
            setRowErrors((prev) => ({ ...prev, [row.fix.id]: message }))
            if (onError) onError(message)
        } finally {
            setSavingFixtureId(null)
        }
    }

    return (
        <Box>
            <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
                Edit predictions &amp; fixture {isWorldCup ? 'days' : 'weeks'}
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                Change a member&apos;s scores in place. Save a match and keep going straight to the next pick.
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, mb: 2 }}>
                <FormControl size="small" fullWidth>
                    <InputLabel>Select member</InputLabel>
                    <Select
                        value={selectedMemberId}
                        label="Select member"
                        onChange={(e) => setSelectedMemberId(e.target.value)}
                    >
                        <MenuItem value="">—</MenuItem>
                        {members.map((m) => (
                            <MenuItem key={m.id} value={String(m.id)}>{m.display_name}</MenuItem>
                        ))}
                    </Select>
                </FormControl>
                <FormControl size="small" fullWidth>
                    <InputLabel>{weekOrDayLabel}</InputLabel>
                    <Select
                        value={selectedRound || ''}
                        label={weekOrDayLabel}
                        onChange={(e) => setSelectedRound(e.target.value)}
                    >
                        <MenuItem value="">—</MenuItem>
                        {availableRounds.map((r) => (
                            <MenuItem key={r} value={String(r)}>{weekOrDayTitle(r)}</MenuItem>
                        ))}
                    </Select>
                </FormControl>
            </Box>

            {loading ? (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 2 }}>
                    <CircularProgress size={18} />
                    <Typography variant="body2" color="text.secondary">Loading picks…</Typography>
                </Box>
            ) : roundReady && fixtures.length > 0 ? (
                <Box>
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', mb: 1 }}>
                        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 650 }}>
                            {selectedMember?.display_name || 'Member'} · {weekOrDayTitle(selectedRound)}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                            {rows.filter((row) => row.pred).length}/{rows.length} picked
                        </Typography>
                    </Box>
                    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                        {rows.map((row) => {
                            const saving = savingFixtureId === row.fix.id
                            const justSaved = savedFixtureId === row.fix.id && !row.dirty
                            return (
                                <Box
                                    key={row.fix.id || `${row.home}-${row.away}`}
                                    sx={{
                                        borderRadius: 2.5,
                                        border: '1px solid',
                                        borderColor: row.dirty ? 'rgba(255, 108, 38, 0.45)' : 'divider',
                                        backgroundColor: (theme) => {
                                            if (row.dirty) {
                                                return theme.palette.mode === 'dark'
                                                    ? 'rgba(255, 108, 38, 0.1)'
                                                    : 'rgba(216, 240, 240, 0.45)'
                                            }
                                            return theme.palette.background.paper
                                        },
                                        px: 1.25,
                                        py: 1.1,
                                    }}
                                >
                                    <Box
                                        sx={{
                                            display: 'grid',
                                            gridTemplateColumns: 'minmax(0, 1fr) auto auto auto minmax(0, 1fr)',
                                            alignItems: 'center',
                                            gap: 0.75,
                                        }}
                                    >
                                        <Typography
                                            sx={{
                                                fontWeight: 700,
                                                color: 'success.main',
                                                textAlign: 'right',
                                                fontSize: '0.86rem',
                                                lineHeight: 1.25,
                                                minWidth: 0,
                                            }}
                                        >
                                            {row.home}
                                        </Typography>
                                        <TextField
                                            size="small"
                                            type="text"
                                            value={row.draft.home}
                                            onChange={(e) => updateDraft(row.fix.id, 'home', e.target.value)}
                                            inputProps={{ ...scoreInputProps, 'aria-label': `${row.home} score` }}
                                            sx={scoreFieldSx}
                                        />
                                        <Typography sx={{ fontWeight: 700, color: 'text.secondary' }}>–</Typography>
                                        <TextField
                                            size="small"
                                            type="text"
                                            value={row.draft.away}
                                            onChange={(e) => updateDraft(row.fix.id, 'away', e.target.value)}
                                            inputProps={{ ...scoreInputProps, 'aria-label': `${row.away} score` }}
                                            sx={scoreFieldSx}
                                        />
                                        <Typography
                                            sx={{
                                                fontWeight: 700,
                                                color: 'success.main',
                                                fontSize: '0.86rem',
                                                lineHeight: 1.25,
                                                minWidth: 0,
                                            }}
                                        >
                                            {row.away}
                                        </Typography>
                                    </Box>
                                    <Box
                                        sx={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            gap: 1,
                                            mt: 1,
                                            flexWrap: 'wrap',
                                        }}
                                    >
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minWidth: 0 }}>
                                            {row.actual ? (
                                                <Chip
                                                    size="small"
                                                    label={row.actual}
                                                    sx={{
                                                        height: 22,
                                                        fontWeight: 700,
                                                        backgroundColor: 'success.light',
                                                        color: 'success.main',
                                                    }}
                                                />
                                            ) : (
                                                <Chip
                                                    size="small"
                                                    label={row.pred ? 'Picked' : 'No pick'}
                                                    variant={row.pred ? 'filled' : 'outlined'}
                                                    sx={{ height: 22, fontWeight: 650 }}
                                                />
                                            )}
                                            {justSaved && (
                                                <Typography variant="caption" color="success.main" sx={{ fontWeight: 700 }}>
                                                    Saved
                                                </Typography>
                                            )}
                                            {saving && (
                                                <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 650 }}>
                                                    Saving…
                                                </Typography>
                                            )}
                                        </Box>
                                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                            <Button
                                                size="small"
                                                variant="text"
                                                onClick={() => onSetFixtureRound && onSetFixtureRound({
                                                    fixtureId: row.fix.id,
                                                    home_team: row.home,
                                                    away_team: row.away,
                                                    current_round: row.fix.fixture_round,
                                                    new_round: String(row.fix.fixture_round ?? ''),
                                                    manual_round_override: true,
                                                })}
                                            >
                                                Set {isWorldCup ? 'day' : 'week'}
                                            </Button>
                                            <Button
                                                size="small"
                                                variant="contained"
                                                disabled={!row.canSave || Boolean(savingFixtureId)}
                                                onClick={() => saveRow(row)}
                                            >
                                                {saving ? 'Saving…' : row.pred ? 'Save' : 'Add'}
                                            </Button>
                                        </Box>
                                    </Box>
                                    {rowErrors[row.fix.id] && (
                                        <Typography variant="caption" color="error" sx={{ display: 'block', mt: 0.75 }}>
                                            {rowErrors[row.fix.id]}
                                        </Typography>
                                    )}
                                </Box>
                            )
                        })}
                    </Box>
                </Box>
            ) : selectedMemberId && selectedRound && !loadingFixtures && fixtures.length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                    No fixtures for this {isWorldCup ? 'day' : 'week'}.
                </Typography>
            ) : selectedMemberId && !selectedRound ? (
                <Typography variant="body2" color="text.secondary">
                    Select a {isWorldCup ? 'day' : 'game week'} to view or add predictions.
                </Typography>
            ) : (
                <Typography variant="body2" color="text.secondary">
                    Select a member and {isWorldCup ? 'day' : 'game week'} to edit or add missed picks.
                </Typography>
            )}
        </Box>
    )
}
