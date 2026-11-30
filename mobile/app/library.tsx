import { useState } from 'react'
import { Pressable, ScrollView, Text } from 'react-native'
import * as DocumentPicker from 'expo-document-picker'
import * as ImagePicker from 'expo-image-picker'
import { Link, useRouter } from 'expo-router'
import { api, API_URL, authClient } from '@/lib/api'

type Book = { id: string; title: string; status: string }

export default function LibraryScreen() {
  const router = useRouter()
  const [books, setBooks] = useState<Book[]>([])
  const [message, setMessage] = useState('')

  async function refresh() {
    try {
      const data = await api<{ books: Book[] }>('/api/books')
      setBooks(data.books)
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Sign in on the web server first.')
    }
  }

  async function upload(files: { uri: string; name: string; mimeType?: string }[]) {
    const body = new FormData()
    for (const file of files) body.append('file', { uri: file.uri, name: file.name, type: file.mimeType ?? 'application/octet-stream' } as unknown as Blob)
    const headers = new Headers()
    const cookie = await authClient.getCookie()
    if (cookie) headers.set('cookie', cookie)
    const response = await fetch(`${API_URL}/api/books`, { method: 'POST', body, headers })
    const data = await response.json()
    if (!response.ok) throw new Error(data.error || 'Upload failed')
    router.push(`/book/${data.id}`)
  }

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Link href="/" style={{ color: '#526c45' }}>Back to the board</Link>
      <Text style={{ fontSize: 28, color: '#29372c' }}>Library</Text>
      <Text style={{ color: '#74766d' }}>Upload a PDF or photographs. Chapters are proposed on the server, then you pick the lesson.</Text>
      <Pressable onPress={() => { void refresh() }} style={button}><Text>Refresh books</Text></Pressable>
      <Pressable onPress={() => { void DocumentPicker.getDocumentAsync({ type: 'application/pdf', copyToCacheDirectory: true }).then((result) => { if (!result.canceled) return upload(result.assets.map((asset) => ({ uri: asset.uri, name: asset.name, mimeType: asset.mimeType ?? 'application/pdf' }))) }).catch((error: Error) => setMessage(error.message)) }} style={button}><Text>Upload PDF</Text></Pressable>
      <Pressable onPress={() => { void ImagePicker.launchImageLibraryAsync({ allowsMultipleSelection: true, mediaTypes: ['images'] }).then((result) => { if (!result.canceled) return upload(result.assets.map((asset, index) => ({ uri: asset.uri, name: asset.fileName ?? `page-${index + 1}.jpg`, mimeType: asset.mimeType ?? 'image/jpeg' }))) }).catch((error: Error) => setMessage(error.message)) }} style={button}><Text>Upload page photos</Text></Pressable>
      {books.map((book) => <Link key={book.id} href={`/book/${book.id}`} style={{ padding: 12, backgroundColor: '#fbfaf6', borderRadius: 8 }}>{book.title} · {book.status}</Link>)}
      {message ? <Text>{message}</Text> : null}
    </ScrollView>
  )
}

const button = { padding: 12, borderRadius: 8, backgroundColor: '#526c45' }
