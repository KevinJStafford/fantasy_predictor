import { useEffect, useRef } from 'react'
import { Box } from '@mui/material'
import { loadTurnstile, turnstileEnabled, turnstileSiteKey } from '../utils/turnstile'

export default function TurnstileField({ onToken }) {
    const hostRef = useRef(null)
    const widgetIdRef = useRef(null)

    useEffect(() => {
        if (!turnstileEnabled() || !hostRef.current) return undefined
        let cancelled = false
        loadTurnstile().then((turnstile) => {
            if (cancelled || !turnstile || !hostRef.current) return
            widgetIdRef.current = turnstile.render(hostRef.current, {
                sitekey: turnstileSiteKey(),
                callback: (token) => onToken(token),
                'expired-callback': () => onToken(''),
                'error-callback': () => onToken(''),
            })
        }).catch(() => onToken(''))
        return () => {
            cancelled = true
            if (window.turnstile && widgetIdRef.current != null) {
                window.turnstile.remove(widgetIdRef.current)
            }
        }
    }, [onToken])

    if (!turnstileEnabled()) return null
    return <Box ref={hostRef} sx={{ display: 'flex', justifyContent: 'center' }} />
}
