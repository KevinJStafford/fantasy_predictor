const SITE_KEY = (process.env.REACT_APP_TURNSTILE_SITE_KEY || '').trim()

export function turnstileEnabled() {
    return Boolean(SITE_KEY)
}

export function turnstileSiteKey() {
    return SITE_KEY
}

let scriptPromise = null

export function loadTurnstile() {
    if (!SITE_KEY) return Promise.resolve(null)
    if (window.turnstile) return Promise.resolve(window.turnstile)
    if (scriptPromise) return scriptPromise
    scriptPromise = new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        script.async = true
        script.onload = () => resolve(window.turnstile)
        script.onerror = () => reject(new Error('Could not load signup check'))
        document.head.appendChild(script)
    })
    return scriptPromise
}
