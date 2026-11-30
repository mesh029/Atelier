'use client'

import { useEffect, useRef, useState } from 'react'
import { Chess } from 'chess.js'

export type LiveEval = {
  whiteCp: number | null
  mate: number | null
  bestSan: string | null
  depth: number
  analyzing: boolean
  ready: boolean
  source: 'stockfish' | 'none'
}

const EMPTY: LiveEval = {
  whiteCp: null,
  mate: null,
  bestSan: null,
  depth: 0,
  analyzing: false,
  ready: false,
  source: 'none',
}

function uciToSan(fen: string, uci: string | undefined) {
  if (!uci || uci === '(none)' || uci.length < 4) return null
  try {
    const game = new Chess(fen)
    const move = game.move({
      from: uci.slice(0, 2),
      to: uci.slice(2, 4),
      promotion: (uci[4] as 'q' | 'r' | 'b' | 'n' | undefined) || 'q',
    })
    return move?.san ?? null
  } catch {
    return null
  }
}

/**
 * Real-time Stockfish (WASM) evaluation for the current FEN.
 * Streams depth updates so the eval bar moves as analysis deepens.
 */
export function useLiveEval(fen: string, enabled = true): LiveEval {
  const [state, setState] = useState<LiveEval>(EMPTY)
  const workerRef = useRef<Worker | null>(null)
  const fenRef = useRef(fen)
  const readyRef = useRef(false)
  const searchIdRef = useRef(0)

  useEffect(() => {
    fenRef.current = fen
  }, [fen])

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined

    let disposed = false
    let worker: Worker
    try {
      worker = new Worker('/engines/stockfish-19-lite-single.js')
    } catch {
      setState((current) => ({ ...current, ready: false, analyzing: false, source: 'none' }))
      return undefined
    }

    workerRef.current = worker

    worker.onmessage = (event: MessageEvent<string>) => {
      if (disposed) return
      const line = typeof event.data === 'string' ? event.data : String(event.data ?? '')

      if (line === 'uciok' || line === 'readyok') {
        readyRef.current = true
        setState((current) => ({ ...current, ready: true }))
        return
      }

      if (line.startsWith('info ') && line.includes(' score ')) {
        const depthMatch = / depth (\d+)/.exec(line)
        const cpMatch = / score cp (-?\d+)/.exec(line)
        const mateMatch = / score mate (-?\d+)/.exec(line)
        const pvMatch = / pv (\S+)/.exec(line)
        const depth = depthMatch ? Number(depthMatch[1]) : 0
        if (depth < 4) return

        const side = fenRef.current.split(' ')[1] === 'b' ? 'b' : 'w'
        let whiteCp: number | null = null
        let mate: number | null = null
        if (mateMatch) {
          const value = Number(mateMatch[1])
          mate = side === 'b' ? -value : value
          whiteCp = mate > 0 ? 10000 : mate < 0 ? -10000 : 0
        } else if (cpMatch) {
          const value = Number(cpMatch[1])
          whiteCp = side === 'b' ? -value : value
        }
        const bestSan = uciToSan(fenRef.current, pvMatch?.[1])
        setState((current) => ({
          ...current,
          whiteCp: whiteCp ?? current.whiteCp,
          mate,
          bestSan: bestSan ?? current.bestSan,
          depth: Math.max(current.depth, depth),
          analyzing: true,
          ready: true,
          source: 'stockfish',
        }))
        return
      }

      if (line.startsWith('bestmove')) {
        const uci = line.split(/\s+/)[1]
        const bestSan = uciToSan(fenRef.current, uci)
        setState((current) => ({
          ...current,
          bestSan: bestSan ?? current.bestSan,
          analyzing: false,
          ready: true,
          source: current.source === 'none' && bestSan ? 'stockfish' : current.source,
        }))
      }
    }

    worker.onerror = () => {
      if (disposed) return
      setState((current) => ({ ...current, ready: false, analyzing: false, source: 'none' }))
    }

    worker.postMessage('uci')
    worker.postMessage('isready')
    worker.postMessage('setoption name Contempt value 0')
    worker.postMessage('ucinewgame')

    return () => {
      disposed = true
      readyRef.current = false
      workerRef.current = null
      try {
        worker.postMessage('quit')
      } catch {
        // ignore
      }
      worker.terminate()
    }
  }, [enabled])

  useEffect(() => {
    if (!enabled) return undefined
    const worker = workerRef.current
    if (!worker) return undefined

    const searchId = ++searchIdRef.current
    setState((current) => ({
      ...current,
      analyzing: true,
      depth: 0,
      // Keep previous score briefly so the bar doesn't flash empty between moves.
    }))

    const timer = window.setTimeout(() => {
      if (searchId !== searchIdRef.current || workerRef.current !== worker) return
      try {
        worker.postMessage('stop')
        worker.postMessage(`position fen ${fen}`)
        // Quick live search — streams info lines as depth rises.
        worker.postMessage('go movetime 750')
      } catch {
        setState((current) => ({ ...current, analyzing: false }))
      }
    }, 60)

    return () => {
      window.clearTimeout(timer)
      try {
        worker.postMessage('stop')
      } catch {
        // ignore
      }
    }
  }, [fen, enabled])

  return state
}
