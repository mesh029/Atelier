'use client'

import Link from 'next/link'
import { useEffect, useState } from 'react'

type State = {
  link: { username: string; hasToken: boolean } | null
  games: { id: string; lessonId: string | null; title: string; opening: string | null; eco: string | null; source: string }[]
  recommendations: { openings: { opening: string; count: number }[]; matches: { opening: string; lessonId: string; title: string }[] }
}

export function LichessPanel() {
  const [username, setUsername] = useState('')
  const [token, setToken] = useState('')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const [state, setState] = useState<State | null>(null)

  async function refresh() {
    const response = await fetch('/api/lichess')
    const body = await response.json()
    if (response.ok) {
      setState(body)
      if (body.link?.username) setUsername(body.link.username)
    }
  }

  useEffect(() => { void refresh() }, [])

  async function save() {
    setPending(true)
    const response = await fetch('/api/lichess', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username, accessToken: token || undefined }),
    })
    const body = await response.json()
    setPending(false)
    setMessage(body.error || `Linked @${body.username}`)
    await refresh()
  }

  async function sync() {
    setPending(true)
    setMessage('Importing recent games…')
    const response = await fetch('/api/lichess', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ action: 'sync', max: 20 }),
    })
    const body = await response.json()
    setPending(false)
    setMessage(body.error || `Imported ${body.imported} new game${body.imported === 1 ? '' : 's'} from @${body.username}.`)
    await refresh()
  }

  return (
    <div className="lichess-panel">
      <form className="upload-card" onSubmit={(event) => { event.preventDefault(); void save() }}>
        <label htmlFor="lichess-user">Lichess username</label>
        <input id="lichess-user" value={username} onChange={(event) => setUsername(event.target.value)} placeholder="your_handle" />
        <label htmlFor="lichess-token">Personal API token (optional)</label>
        <input id="lichess-token" value={token} onChange={(event) => setToken(event.target.value)} placeholder="Needed only for private games / higher rate limits" />
        <p className="panel-footnote">Public games work with just a username via <code>GET /api/games/user/:username</code>. A personal token from lichess.org/account/oauth/token is optional.</p>
        <button className="auth-submit" type="submit" disabled={pending || !username.trim()}>Save link</button>
        <button className="auth-submit" type="button" disabled={pending || !state?.link} onClick={() => { void sync() }}>Sync recent games</button>
      </form>
      {message ? <p role="status">{message}</p> : null}

      {state?.recommendations.openings.length ? (
        <div className="home-section">
          <h2>What you have been playing</h2>
          <div className="book-list">
            {state.recommendations.openings.map((item) => (
              <div key={item.opening} className="book-row"><strong>{item.opening}</strong><span>{item.count} games</span></div>
            ))}
          </div>
          {state.recommendations.matches.length > 0 && (
            <>
              <h2>Suggested from your studies</h2>
              <div className="book-list">
                {state.recommendations.matches.map((match) => (
                  <Link key={`${match.lessonId}-${match.opening}`} href={`/study/${match.lessonId}`} className="book-row">
                    <strong>{match.title}</strong>
                    <span>{match.opening}</span>
                  </Link>
                ))}
              </div>
            </>
          )}
        </div>
      ) : null}

      <h2>Imported Lichess games</h2>
      <div className="book-list">
        {(state?.games ?? []).filter((game) => game.source === 'lichess').map((game) => (
          <Link key={game.id} href={game.lessonId ? `/study/${game.lessonId}` : '/library/lichess'} className="book-row">
            <strong>{game.title}</strong>
            <span>{[game.opening, game.eco].filter(Boolean).join(' · ')}</span>
          </Link>
        ))}
      </div>
    </div>
  )
}
