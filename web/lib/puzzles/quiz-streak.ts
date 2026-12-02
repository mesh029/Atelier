'use client'

const STREAK_KEY = 'atelier-quiz-streak'
const BEST_KEY = 'atelier-quiz-best'

export function readQuizStreak() {
  if (typeof window === 'undefined') return { streak: 0, best: 0 }
  try {
    const streak = Number(window.localStorage.getItem(STREAK_KEY) || '0') || 0
    const best = Number(window.localStorage.getItem(BEST_KEY) || '0') || 0
    return { streak, best }
  } catch {
    return { streak: 0, best: 0 }
  }
}

export function bumpQuizStreak() {
  const current = readQuizStreak()
  const streak = current.streak + 1
  const best = Math.max(current.best, streak)
  try {
    window.localStorage.setItem(STREAK_KEY, String(streak))
    window.localStorage.setItem(BEST_KEY, String(best))
  } catch { /* ignore */ }
  return { streak, best }
}

export function resetQuizStreak() {
  try {
    window.localStorage.setItem(STREAK_KEY, '0')
  } catch { /* ignore */ }
  return { streak: 0, best: readQuizStreak().best }
}
