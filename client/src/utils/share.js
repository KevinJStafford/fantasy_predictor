/**
 * Share a URL with the native share sheet when available, otherwise copy it.
 * Returns 'shared' | 'copied' | 'cancelled' | 'failed'.
 */
export async function shareOrCopyUrl({ url, title, text }) {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        try {
            await navigator.share({
                title: title || undefined,
                text: text || undefined,
                url,
            })
            return 'shared'
        } catch (err) {
            if (err && err.name === 'AbortError') return 'cancelled'
        }
    }

    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(url)
            return 'copied'
        }
    } catch {
        // Fall through to the legacy copy path.
    }

    try {
        const input = document.createElement('textarea')
        input.value = url
        input.setAttribute('readonly', '')
        input.style.position = 'fixed'
        input.style.left = '-9999px'
        document.body.appendChild(input)
        input.select()
        const ok = document.execCommand('copy')
        document.body.removeChild(input)
        return ok ? 'copied' : 'failed'
    } catch {
        return 'failed'
    }
}
