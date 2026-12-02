import { useSyncExternalStore } from 'react'

/** Phone layout: bottom tab bar, compact HUD, the office as its own view. Keep in sync with styles.css. */
// narrow screens, plus phones held sideways
export const QUERY = '(max-width: 760px), (max-height: 500px) and (pointer: coarse)'
const mq = typeof matchMedia === 'function' ? matchMedia(QUERY) : null
export const isMobile = () => !!mq?.matches
const subscribe = (cb: () => void) => { mq?.addEventListener('change', cb); return () => mq?.removeEventListener('change', cb) }
export const useMobile = () => useSyncExternalStore(subscribe, isMobile, () => false)
