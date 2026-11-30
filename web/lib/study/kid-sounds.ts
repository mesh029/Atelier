/** Tiny Web Audio cues — no asset files; ChessKid-ish feedback for students. */

let sharedCtx: AudioContext | null = null

function context() {
  if (typeof window === 'undefined') return null
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!AudioCtx) return null
  if (!sharedCtx) sharedCtx = new AudioCtx()
  return sharedCtx
}

function tone(freq: number, durationMs: number, gain = 0.05, type: OscillatorType = 'sine', when = 0) {
  const ctx = context()
  if (!ctx) return
  if (ctx.state === 'suspended') void ctx.resume()
  const osc = ctx.createOscillator()
  const amp = ctx.createGain()
  osc.type = type
  osc.frequency.value = freq
  amp.gain.value = gain
  osc.connect(amp)
  amp.connect(ctx.destination)
  const start = ctx.currentTime + when
  amp.gain.setValueAtTime(gain, start)
  amp.gain.exponentialRampToValueAtTime(0.001, start + durationMs / 1000)
  osc.start(start)
  osc.stop(start + durationMs / 1000 + 0.02)
}

export function playStepSound() {
  tone(523.25, 90, 0.045, 'triangle') // C5 soft tap
}

export function playCheerSound() {
  tone(523.25, 110, 0.05, 'triangle', 0)
  tone(659.25, 120, 0.05, 'triangle', 0.08)
  tone(783.99, 160, 0.055, 'triangle', 0.16)
}

export function playFinishSound() {
  tone(392, 140, 0.05, 'sine', 0)
  tone(523.25, 140, 0.05, 'sine', 0.12)
  tone(659.25, 180, 0.06, 'sine', 0.24)
  tone(783.99, 260, 0.06, 'sine', 0.38)
}
