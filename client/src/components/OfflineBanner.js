import * as React from 'react'
import { Alert, Box } from '@mui/material'

function OfflineBanner() {
    const [offline, setOffline] = React.useState(
        typeof navigator !== 'undefined' ? navigator.onLine === false : false
    )

    React.useEffect(() => {
        const goOnline = () => setOffline(false)
        const goOffline = () => setOffline(true)
        window.addEventListener('online', goOnline)
        window.addEventListener('offline', goOffline)
        return () => {
            window.removeEventListener('online', goOnline)
            window.removeEventListener('offline', goOffline)
        }
    }, [])

    if (!offline) return null

    return (
        <Box
            sx={{
                position: 'sticky',
                top: 0,
                zIndex: (theme) => theme.zIndex.snackbar,
                px: 1.5,
                pt: 'calc(8px + env(safe-area-inset-top, 0px))',
            }}
        >
            <Alert severity="warning" sx={{ borderRadius: 2 }}>
                You’re offline. Predictions and league updates will resume when the connection returns.
            </Alert>
        </Box>
    )
}

export default OfflineBanner
