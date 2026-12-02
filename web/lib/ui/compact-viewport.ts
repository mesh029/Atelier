/** Shared compact / phone detection for study layout. */

export type LayoutMode = 'auto' | 'force-phone' | 'force-desk'

export const LAYOUT_MODE_KEY = 'atelier-layout-mode'

/**
 * True on phones, most tablets, and narrow browser windows.
 * Uses width OR touch/coarse pointer — not width alone (desktop-site
 * mode on phones often reports a wide CSS width).
 */
export function detectCompactViewport(win: Window = window) {
  if (!win.matchMedia) {
    return win.innerWidth <= 900 || win.innerHeight <= 720
  }
  const narrow = win.matchMedia('(max-width: 900px)').matches
  const short = win.matchMedia('(max-height: 820px)').matches
  const touchUi = win.matchMedia('(hover: none) and (pointer: coarse)').matches
  const noHover = win.matchMedia('(hover: none)').matches
  // Touch devices: always compact in portrait-ish or any short landscape.
  if (touchUi && (narrow || short || win.innerWidth <= 1100)) return true
  if (noHover && narrow) return true
  return narrow
}

export function resolveMobileApp(mode: LayoutMode, compact: boolean) {
  if (mode === 'force-phone') return true
  if (mode === 'force-desk') return false
  return compact
}

/** Keep layout CSS in sync with the live visual viewport (mobile browser chrome). */
export function syncVisualViewportVars(win: Window = window) {
  const root = win.document.documentElement
  const vv = win.visualViewport
  const height = Math.round(vv?.height || win.innerHeight)
  const width = Math.round(vv?.width || win.innerWidth)
  root.style.setProperty('--app-vvh', `${height}px`)
  root.style.setProperty('--app-vvw', `${width}px`)
  root.dataset.compact = detectCompactViewport(win) ? '1' : '0'
}

export function readStoredLayoutMode(): LayoutMode {
  try {
    const raw = window.localStorage.getItem(LAYOUT_MODE_KEY)
    if (raw === 'force-phone' || raw === 'force-desk' || raw === 'auto') return raw
  } catch { /* ignore */ }
  return 'auto'
}

export function storeLayoutMode(mode: LayoutMode) {
  try { window.localStorage.setItem(LAYOUT_MODE_KEY, mode) } catch { /* ignore */ }
}
