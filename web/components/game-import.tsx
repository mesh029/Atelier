'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function GameImport() {
  const router = useRouter()
  const [pgn, setPgn] = useState('')
  const [fen, setFen] = useState('')
  const [title, setTitle] = useState('Custom position')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  async function submit(kind: 'pgn' | 'fen') {
    setPending(true)
    setMessage('')
    const response = await fetch('/api/library/import', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(kind === 'pgn' ? { pgn } : { fen, title }),
    })
    const body = await response.json()
    setPending(false)
    if (!response.ok) {
      setMessage(body.error || 'Import failed.')
      return
    }
    router.push(`/study/${body.lessonId}`)
  }

  return (
    <div className="import-grid">
      <form className="upload-card" onSubmit={(event) => { event.preventDefault(); void submit('pgn') }}>
        <label htmlFor="pgn-import">Annotated PGN</label>
        <textarea id="pgn-import" rows={10} value={pgn} onChange={(event) => setPgn(event.target.value)} placeholder="Paste a full PGN with comments, [%cal] arrows, and [%csl] highlights…" />
        <button className="auth-submit" type="submit" disabled={pending || !pgn.trim()}>{pending ? 'Importing…' : 'Import game as lesson'}</button>
      </form>
      <form className="upload-card" onSubmit={(event) => { event.preventDefault(); void submit('fen') }}>
        <label htmlFor="fen-title">Position title</label>
        <input id="fen-title" value={title} onChange={(event) => setTitle(event.target.value)} />
        <label htmlFor="fen-import">FEN</label>
        <textarea id="fen-import" rows={4} value={fen} onChange={(event) => setFen(event.target.value)} placeholder="rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1" />
        <button className="auth-submit" type="submit" disabled={pending || !fen.trim()}>{pending ? 'Saving…' : 'Open position as lesson'}</button>
      </form>
      {message ? <p role="status">{message}</p> : null}
    </div>
  )
}
