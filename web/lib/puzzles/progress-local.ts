'use client'

const SOLVED_KEY = 'atelier-solved-puzzles'
const SAVED_KEY = 'atelier-saved-puzzles'

function readIds(key: string): string[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

function writeIds(key: string, ids: string[]) {
  if (typeof window === 'undefined') return
  const unique = [...new Set(ids)].slice(0, 400)
  window.localStorage.setItem(key, JSON.stringify(unique))
}

export function readSolvedPuzzleIds() {
  return readIds(SOLVED_KEY)
}

export function readSavedPuzzleIds() {
  return readIds(SAVED_KEY)
}

export function markPuzzleSolved(id: string) {
  const next = [...readSolvedPuzzleIds(), id]
  writeIds(SOLVED_KEY, next)
  return next
}

export function togglePuzzleSaved(id: string) {
  const current = readSavedPuzzleIds()
  const next = current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
  writeIds(SAVED_KEY, next)
  return next
}

export function isPuzzleSolved(id: string) {
  return readSolvedPuzzleIds().includes(id)
}

export function isPuzzleSaved(id: string) {
  return readSavedPuzzleIds().includes(id)
}
