/**
 * Cached snapshot of the user's leagues (sessionStorage).
 * Speeds up league list / league page loads and supplies competition_slug
 * before the /api/v1/leagues round-trip (avoids defaulting to eng.1).
 */

const STORAGE_KEY = 'fp_user_leagues_v1'
const LAST_LEAGUE_KEY = 'fp_last_league_id'

function readRaw() {
    try {
        const raw = sessionStorage.getItem(STORAGE_KEY)
        if (!raw) return null
        const parsed = JSON.parse(raw)
        if (!parsed || !Array.isArray(parsed.leagues)) return null
        return parsed
    } catch {
        return null
    }
}

export function getCachedLeagues() {
    return readRaw()?.leagues ?? []
}

export function getLeagueFromSnapshot(leagueId) {
    const id = Number(leagueId)
    if (!id) return null
    return getCachedLeagues().find((l) => Number(l.id) === id) || null
}

export function writeLeaguesSnapshot(leagues) {
    try {
        sessionStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ leagues: leagues || [], updatedAt: Date.now() })
        )
    } catch {
        /* ignore quota / private mode */
    }
}

export function upsertLeagueInSnapshot(league) {
    if (!league?.id) return
    const leagues = [...getCachedLeagues()]
    const idx = leagues.findIndex((l) => Number(l.id) === Number(league.id))
    if (idx >= 0) leagues[idx] = { ...leagues[idx], ...league }
    else leagues.push(league)
    writeLeaguesSnapshot(leagues)
}

export function removeLeagueFromSnapshot(leagueId) {
    const id = Number(leagueId)
    if (!id) return
    writeLeaguesSnapshot(getCachedLeagues().filter((l) => Number(l.id) !== id))
}

export function clearLeaguesSnapshot() {
    try {
        sessionStorage.removeItem(STORAGE_KEY)
    } catch {
        /* ignore */
    }
}

export function rememberLeagueId(leagueId) {
    const id = Number(leagueId)
    if (!id) return
    try {
        localStorage.setItem(LAST_LEAGUE_KEY, String(id))
    } catch {
        /* ignore quota / private mode */
    }
}

export function getRememberedLeagueId() {
    try {
        const id = Number(localStorage.getItem(LAST_LEAGUE_KEY))
        return id || null
    } catch {
        return null
    }
}

export function clearRememberedLeagueId() {
    try {
        localStorage.removeItem(LAST_LEAGUE_KEY)
    } catch {
        /* ignore */
    }
}

function memberLeagues(leagues) {
    return (leagues || []).filter((league) => league && league.id && league.is_member !== false)
}

/**
 * League to open from the Predict tab: last viewed league if still joined,
 * otherwise the only league the user belongs to.
 */
export function resolvePredictionsLeagueId(leagues = getCachedLeagues()) {
    const members = memberLeagues(leagues)
    const remembered = getRememberedLeagueId()
    if (remembered && members.some((league) => Number(league.id) === remembered)) {
        return remembered
    }
    if (members.length === 1) return Number(members[0].id)
    if (remembered && members.length === 0) return remembered
    return null
}

export function predictionsPath(leagueId) {
    const id = Number(leagueId) || resolvePredictionsLeagueId()
    return id ? `/player?league=${id}` : '/player'
}

/** Competition slug from ?league= id in URL (snapshot), for initial state before React effects run. */
export function competitionSlugFromLeagueUrl(search) {
    const params = new URLSearchParams(search || '')
    const leagueParam = params.get('league')
    if (!leagueParam || Number.isNaN(parseInt(leagueParam, 10))) return null
    return getLeagueFromSnapshot(parseInt(leagueParam, 10))?.competition_slug || null
}

/**
 * Competition slug for API calls while viewing a league (cache-aware).
 * Returns null while league metadata is still loading — avoids defaulting to eng.1.
 */
export function competitionSlugForLeagueView(leagueId, leagueDetail, selectedCompetition) {
    if (!leagueId) return selectedCompetition || 'eng.1'
    const id = Number(leagueId)
    if (Number(leagueDetail?.id) === id && leagueDetail.competition_slug) {
        return leagueDetail.competition_slug
    }
    const cached = getLeagueFromSnapshot(id)
    if (cached?.competition_slug) return cached.competition_slug
    if (leagueDetail?.competition_slug) return leagueDetail.competition_slug
    // League known but slug missing (legacy) — only then allow EPL fallback
    if (Number(leagueDetail?.id) === id) return selectedCompetition || 'eng.1'
    return null
}

export function applyLeagueCompetitionToState(league, setSelectedCompetition) {
    if (!league || !setSelectedCompetition) return
    if (league.competition_slug) {
        setSelectedCompetition(league.competition_slug)
    }
}

/**
 * Fetch /api/v1/leagues, update snapshot, return leagues array.
 */
export function refreshUserLeagues(authenticatedFetch) {
    return authenticatedFetch('/api/v1/leagues')
        .then((res) => {
            if (res.status === 401 || res.status === 404) {
                const err = new Error('Session expired')
                err.status = res.status
                err.auth = true
                throw err
            }
            if (!res.ok) {
                return res.json().then((data) => {
                    throw new Error(data?.error || 'Failed to load leagues')
                })
            }
            return res.json()
        })
        .then((data) => {
            const leagues = data.leagues || []
            writeLeaguesSnapshot(leagues)
            return leagues
        })
}

/**
 * Fetch a single league by id; updates snapshot entry. Throws with .status 401|403|404 when not allowed.
 */
export function fetchLeagueById(authenticatedFetch, leagueId, options = {}) {
    const id = Number(leagueId)
    if (!id) return Promise.resolve(null)
    return authenticatedFetch(`/api/v1/leagues/${id}`, { signal: options.signal })
        .then((res) =>
            res.json()
                .catch(() => ({}))
                .then((data) => ({
                    ok: res.ok,
                    status: res.status,
                    data: data || {},
                }))
        )
        .then(({ ok, status, data }) => {
            if (status === 401) {
                const err = new Error(data.error || 'User not authenticated')
                err.status = 401
                err.auth = true
                throw err
            }
            if (status === 404 || status === 403) {
                const err = new Error(data.error || 'League not found')
                err.status = status
                throw err
            }
            if (!ok) {
                const err = new Error(data.error || 'Failed to load league')
                err.status = status
                throw err
            }
            const league = data.league || null
            if (league) upsertLeagueInSnapshot(league)
            return league
        })
}
