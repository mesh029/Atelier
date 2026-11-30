/** Study reader voice — speak synchronously on user gestures; Groq Orpheus when available. */

type SpeakOpts = {
  text: string
  onEnd?: () => void
  onError?: () => void
  /** Prefer waiting for Groq before speaking (optional). */
  preferCloud?: boolean
}

let currentAudio: HTMLAudioElement | null = null
let currentUtterance: SpeechSynthesisUtterance | null = null
let lastSpoken = ''
let cloudOk: boolean | null = null
const blobCache = new Map<string, string>()
let speakToken = 0

export function stopStudyVoice() {
  speakToken += 1
  if (currentAudio) {
    currentAudio.pause()
    currentAudio.onended = null
    currentAudio.onerror = null
    currentAudio = null
  }
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
  currentUtterance = null
}

function pickVoice() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return null
  const voices = window.speechSynthesis.getVoices()
  return (
    voices.find((v) => /en(-|_)US/i.test(v.lang) && /neural|natural|google|enhanced|premium|microsoft/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang) && /female|samantha|martha|serena|zira|google/i.test(v.name)) ||
    voices.find((v) => /^en/i.test(v.lang)) ||
    voices[0] ||
    null
  )
}

function speakBrowserNow(text: string, onEnd?: () => void, onError?: () => void) {
  if (typeof window === 'undefined' || !window.speechSynthesis) {
    onError?.()
    return false
  }
  try {
    if (window.speechSynthesis.paused) window.speechSynthesis.resume()
    const utter = new SpeechSynthesisUtterance(text)
    utter.rate = 0.96
    utter.pitch = 1
    utter.volume = 1
    const pick = pickVoice()
    if (pick) utter.voice = pick
    utter.onend = () => {
      if (currentUtterance === utter) currentUtterance = null
      onEnd?.()
    }
    utter.onerror = () => {
      if (currentUtterance === utter) currentUtterance = null
      onError?.()
    }
    currentUtterance = utter
    // Must stay synchronous with click/keydown — delayed speak() loses the user gesture.
    window.speechSynthesis.speak(utter)
    return true
  } catch {
    onError?.()
    return false
  }
}

/** Soft restart when Chrome drops an utterance after cancel(). Safe outside gestures. */
function speakBrowserDeferred(text: string, onEnd?: () => void, onError?: () => void) {
  const token = speakToken
  window.setTimeout(() => {
    if (token !== speakToken) return
    speakBrowserNow(text, onEnd, onError)
  }, 60)
}

async function fetchAiAudio(text: string) {
  const key = text.slice(0, 400)
  const cached = blobCache.get(key)
  if (cached) return cached
  const response = await fetch('/api/study/speak', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ text: text.slice(0, 1600) }),
  })
  if (!response.ok) {
    cloudOk = false
    throw new Error(`TTS ${response.status}`)
  }
  const blob = await response.blob()
  if (!blob.size) {
    cloudOk = false
    throw new Error('TTS empty')
  }
  cloudOk = true
  const url = URL.createObjectURL(blob)
  if (blobCache.size > 40) {
    const first = blobCache.keys().next().value
    if (first) {
      URL.revokeObjectURL(blobCache.get(first)!)
      blobCache.delete(first)
    }
  }
  blobCache.set(key, url)
  return url
}

async function speakCloud(text: string, onEnd?: () => void, onError?: () => void) {
  try {
    const url = await fetchAiAudio(text)
    const audio = new Audio(url)
    currentAudio = audio
    audio.onended = () => {
      currentAudio = null
      onEnd?.()
    }
    audio.onerror = () => {
      currentAudio = null
      speakBrowserDeferred(text, onEnd, onError)
    }
    await audio.play()
  } catch {
    speakBrowserDeferred(text, onEnd, onError)
  }
}

/**
 * Speak author note.
 * On user gestures: cancel + speak immediately (no await before browser speak).
 * Cloud used only when already confirmed healthy.
 */
export function speakStudyNote(opts: SpeakOpts & { force?: boolean }) {
  const text = opts.text.replace(/\s+/g, ' ').trim()
  if (!text) {
    opts.onEnd?.()
    return
  }
  if (!opts.force && text === lastSpoken && (currentAudio || currentUtterance)) return

  // Stop prior audio without canceling synthesis yet if we will speak sync —
  // cancel then immediate speak is OK in Chromium when still in the same turn.
  if (currentAudio) {
    currentAudio.pause()
    currentAudio.onended = null
    currentAudio.onerror = null
    currentAudio = null
  }
  speakToken += 1
  if (typeof window !== 'undefined' && window.speechSynthesis) {
    window.speechSynthesis.cancel()
  }
  currentUtterance = null
  lastSpoken = text

  if (opts.preferCloud && cloudOk !== false) {
    void speakCloud(text, opts.onEnd, opts.onError)
    return
  }

  if (cloudOk === true) {
    void speakCloud(text, opts.onEnd, opts.onError)
    return
  }

  // Immediate browser speech (gesture-safe).
  speakBrowserNow(text, opts.onEnd, opts.onError)

  // Probe Groq once in the background for later higher-quality reads.
  if (cloudOk === null) {
    void fetchAiAudio('Voice ready.').catch(() => {
      cloudOk = false
    })
  }
}

export function prepareStudyVoices() {
  if (typeof window === 'undefined' || !window.speechSynthesis) return
  window.speechSynthesis.getVoices()
  window.speechSynthesis.onvoiceschanged = () => {
    window.speechSynthesis.getVoices()
  }
}
