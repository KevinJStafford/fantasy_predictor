import * as React from 'react'
import { useEffect, useState } from 'react'
import { Box, Typography, CircularProgress, Tooltip } from '@mui/material'
import { apiUrl } from '../utils/api'

const RESULT_COLORS = {
  W: { bg: '#1a472a', color: '#fff' },
  D: { bg: '#9e9e9e', color: '#fff' },
  L: { bg: '#f93d3a', color: '#fff' },
}

function FormChips({ results, matches }) {
  if (!results?.length) {
    return (
      <Typography variant="caption" color="text.secondary">
        No completed games yet
      </Typography>
    )
  }

  return (
    <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', alignItems: 'center' }}>
      {results.map((r, i) => {
        const match = matches?.[i]
        const tip = match
          ? `${match.is_home ? 'vs' : '@'} ${match.opponent} ${match.home_score}–${match.away_score}`
          : r
        const colors = RESULT_COLORS[r] || RESULT_COLORS.D
        return (
          <Tooltip key={`${r}-${i}`} title={tip} arrow>
            <Box
              component="span"
              sx={{
                width: 22,
                height: 22,
                borderRadius: '4px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.7rem',
                fontWeight: 700,
                backgroundColor: colors.bg,
                color: colors.color,
              }}
            >
              {r}
            </Box>
          </Tooltip>
        )
      })}
    </Box>
  )
}

/** Expand panel: each team's last 5 results (W/D/L). */
function MatchContextPanel({ fixtureId, homeForm, awayForm }) {
  const hasEmbedded = homeForm != null || awayForm != null
  const [data, setData] = useState(hasEmbedded ? { home_form: homeForm, away_form: awayForm } : null)
  const [loading, setLoading] = useState(!hasEmbedded)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (homeForm != null || awayForm != null) {
      setData({ home_form: homeForm, away_form: awayForm })
      setLoading(false)
      setError(null)
      return undefined
    }
    if (!fixtureId) return undefined
    let cancelled = false
    setLoading(true)
    setError(null)
    fetch(apiUrl(`/api/v1/fixtures/${fixtureId}/context`))
      .then((res) => {
        if (!res.ok) {
          return res.json().then((err) => {
            throw new Error(err.error || 'Failed to load form')
          })
        }
        return res.json()
      })
      .then((payload) => {
        if (!cancelled) setData(payload)
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || 'Failed to load form')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [fixtureId, homeForm, awayForm])

  if (loading) {
    return (
      <Box sx={{ py: 1.5, display: 'flex', justifyContent: 'center' }}>
        <CircularProgress size={22} sx={{ color: 'primary.main' }} />
      </Box>
    )
  }

  if (error) {
    return (
      <Typography variant="caption" color="error" sx={{ py: 1, display: 'block' }}>
        {error}
      </Typography>
    )
  }

  if (!data) return null

  const { home_form: homeForm, away_form: awayForm } = data

  return (
    <Box
      sx={{
        py: 1.5,
        px: { xs: 1, sm: 2 },
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
        alignItems: 'start',
      }}
    >
      <Box>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'success.main', display: 'block', mb: 0.5 }}>
          {homeForm?.team || data.home_team} — last 5
        </Typography>
        <FormChips results={homeForm?.results} matches={homeForm?.matches} />
      </Box>

      <Box>
        <Typography variant="caption" sx={{ fontWeight: 700, color: 'success.main', display: 'block', mb: 0.5 }}>
          {awayForm?.team || data.away_team} — last 5
        </Typography>
        <FormChips results={awayForm?.results} matches={awayForm?.matches} />
      </Box>
    </Box>
  )
}

export default MatchContextPanel
