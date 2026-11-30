import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { api } from '@/lib/api'

type Chapter = { id: string; title: string; startPage: number; endPage: number }
type Page = { id: string; pageNumber: number; text: string; diagramFen: string | null; diagramStatus: string }
type Detail = { book: { title: string; status: string; error: string | null }; chapters: Chapter[]; pages: Page[] }

export default function BookScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()
  const [detail, setDetail] = useState<Detail | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!id) return
    void api<Detail>(`/api/books/${id}`).then(setDetail).catch((error: Error) => setMessage(error.message))
  }, [id])

  async function createLesson(chapter: Chapter) {
    const created = await api<{ id: string }>(`/api/books/${id}`, { method: 'POST', body: JSON.stringify({ chapterId: chapter.id, startPage: chapter.startPage, endPage: chapter.endPage }) })
    router.replace({ pathname: '/', params: { lesson: created.id } })
  }

  if (!detail) return <ScrollView contentContainerStyle={{ padding: 16 }}><Text>{message || 'Loading the book…'}</Text></ScrollView>
  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 28, color: '#29372c' }}>{detail.book.title}</Text>
      <Text>{detail.book.status}{detail.book.error ? ` · ${detail.book.error}` : ''}</Text>
      {detail.chapters.map((chapter) => (
        <Pressable key={chapter.id} onPress={() => { void createLesson(chapter).catch((error: Error) => setMessage(error.message)) }} style={{ padding: 12, backgroundColor: '#fbfaf6', borderRadius: 8, gap: 6 }}>
          <Text style={{ color: '#88897f' }}>PAGES {chapter.startPage}–{chapter.endPage}</Text>
          <Text style={{ fontSize: 18 }}>{chapter.title}</Text>
          <Text style={{ color: '#526c45' }}>Use this chapter</Text>
        </Pressable>
      ))}
      {detail.pages.map((page) => (
        <ViewBlock key={page.id} page={page} onChange={(text, fen) => {
          setDetail({ ...detail, pages: detail.pages.map((item) => item.id === page.id ? { ...item, text, diagramFen: fen } : item) })
        }} />
      ))}
      <Pressable onPress={() => { void api(`/api/books/${id}`, { method: 'PATCH', body: JSON.stringify({ pages: detail.pages.map((page) => ({ id: page.id, text: page.text, diagramFen: page.diagramFen })) }) }).then(() => setMessage('Corrections saved.')).catch((error: Error) => setMessage(error.message)) }} style={{ padding: 12, backgroundColor: '#526c45', borderRadius: 8 }}><Text style={{ color: 'white' }}>Save corrections</Text></Pressable>
      {message ? <Text>{message}</Text> : null}
    </ScrollView>
  )
}

function ViewBlock({ page, onChange }: { page: Page; onChange: (text: string, fen: string) => void }) {
  return (
    <>
      <Text>Page {page.pageNumber} · {page.diagramStatus}</Text>
      <TextInput multiline value={page.text} onChangeText={(text) => onChange(text, page.diagramFen ?? '')} style={{ minHeight: 80, borderWidth: 1, borderColor: '#dedfd5', borderRadius: 8, padding: 8 }} />
      <TextInput value={page.diagramFen ?? ''} onChangeText={(fen) => onChange(page.text, fen)} placeholder="FEN if this page has a diagram" style={{ borderWidth: 1, borderColor: '#dedfd5', borderRadius: 8, padding: 8 }} />
    </>
  )
}
