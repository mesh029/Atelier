'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

export function BookUpload() {
  const router = useRouter()
  const [message, setMessage] = useState('')
  const [pending, setPending] = useState(false)

  return (
    <form className="upload-card" onSubmit={async (event) => {
      event.preventDefault()
      const data = new FormData(event.currentTarget)
      setPending(true)
      setMessage('Reading the file…')
      const response = await fetch('/api/books', { method: 'POST', body: data })
      const body = await response.json()
      setPending(false)
      if (!response.ok) {
        setMessage(body.error || 'Upload failed.')
        return
      }
      router.push(`/library/${body.id}`)
    }}>
      <label htmlFor="book-file">PDF, EPUB, or page images</label>
      <input id="book-file" name="file" type="file" accept="application/pdf,application/epub+zip,.epub,image/png,image/jpeg,image/webp" multiple required />
      <button className="auth-submit" type="submit" disabled={pending}>{pending ? 'Uploading…' : 'Upload and extract chapters'}</button>
      {message && <p role="status">{message}</p>}
    </form>
  )
}
