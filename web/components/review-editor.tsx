'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { Chess } from 'chess.js'
import { validateFen } from '@atelier/chess'
import { ChessBoard } from '@/components/chess-board'

export type ReviewPage = {
  id: string
  pageNumber: number
  text: string
  diagramFen: string | null
  diagramConfidence: number
  diagramStatus: string
  imageUrl: string | null
}

export type ReviewChapter = { id: string; title: string; startPage: number; endPage: number }

export function ReviewEditor({ bookId, initialChapters, initialPages }: { bookId: string; initialChapters: ReviewChapter[]; initialPages: ReviewPage[] }) {
  const router = useRouter()
  const [chapters, setChapters] = useState(initialChapters)
  const [pages, setPages] = useState(initialPages)
  const [pageId, setPageId] = useState(initialPages[0]?.id ?? '')
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)
  const page = pages.find((item) => item.id === pageId) ?? pages[0]
  const fen = page?.diagramFen && validateFen(page.diagramFen) ? validateFen(page.diagramFen) : null
  const board = new Chess(fen ?? undefined).board()

  async function save() {
    setPending(true)
    const response = await fetch(`/api/books/${bookId}`, {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chapters, pages: pages.map((item) => ({ id: item.id, text: item.text, diagramFen: item.diagramFen })) }),
    })
    const body = await response.json()
    setPending(false)
    setMessage(body.error || 'Corrections saved. Nothing becomes a lesson until you choose a chapter.')
  }

  async function createLesson(chapter: ReviewChapter) {
    setPending(true)
    await save()
    const response = await fetch(`/api/books/${bookId}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ chapterId: chapter.id, startPage: chapter.startPage, endPage: chapter.endPage }),
    })
    const body = await response.json()
    setPending(false)
    if (body.id) router.push(`/study/${body.id}`)
    else setMessage(body.error || 'The lesson could not be created.')
  }

  return (
    <div className="review-layout">
      <div className="review-pages">
        {chapters.map((chapter) => (
          <label key={chapter.id} className="review-chapter">
            <span className="eyebrow">PAGES {chapter.startPage}–{chapter.endPage}</span>
            <input value={chapter.title} onChange={(event) => setChapters((current) => current.map((item) => item.id === chapter.id ? { ...item, title: event.target.value } : item))} />
            <button type="button" onClick={() => createLesson(chapter)} disabled={pending}>Study this chapter</button>
          </label>
        ))}
        <div className="page-picker">{pages.map((item) => <button key={item.id} type="button" className={item.id === page?.id ? 'active' : ''} onClick={() => setPageId(item.id)}>{item.pageNumber}</button>)}</div>
      </div>
      {page && <div className="review-detail">
        {page.imageUrl && <img src={page.imageUrl} alt={`Page ${page.pageNumber}`} />}
        <label>Position FEN<input value={page.diagramFen ?? ''} onChange={(event) => setPages((current) => current.map((item) => item.id === page.id ? { ...item, diagramFen: event.target.value } : item))} placeholder="Leave blank if this page has no diagram" /></label>
        <p className="eyebrow">{page.diagramStatus}{page.diagramConfidence ? ` · ${page.diagramConfidence}%` : ''}</p>
        <ChessBoard board={board} selected={null} legalTargets={[]} lastMove={null} flipped={false} pieceTheme="classic" boardTheme="meadow" annotations={[]} arrows={[]} arrowDraft={null} hintSquare={null} onSquareClick={() => undefined} onMove={() => undefined} canDrag={false} showEval={false} />
        <button type="button" className="auth-submit" onClick={save} disabled={pending}>Save corrections</button>
        {message && <p role="status">{message}</p>}
      </div>}
    </div>
  )
}
