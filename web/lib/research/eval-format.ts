/** Map engine score to a 0–100 white-share for eval bars (Lichess-style). */
export function evalWhiteShare(whiteCp: number | null, mate: number | null): number {
  if (mate != null) {
    if (mate === 0) return 50
    return mate > 0 ? 97 : 3
  }
  if (whiteCp == null) return 50
  const clamped = Math.max(-900, Math.min(900, whiteCp))
  return 50 + (clamped / 900) * 47
}

export function formatEval(whiteCp: number | null, mate: number | null): string {
  if (mate != null) return mate === 0 ? '0.0' : `M${Math.abs(mate)}`
  if (whiteCp == null) return '—'
  const pawns = whiteCp / 100
  return `${pawns > 0 ? '+' : ''}${pawns.toFixed(1)}`
}
