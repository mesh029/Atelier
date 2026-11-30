import { useEffect, useMemo, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native'
import { Link, useLocalSearchParams } from 'expo-router'
import {
  addArrow,
  back,
  builtinLessons,
  createSession,
  currentNode,
  forward,
  playUserMove,
  toMainline,
  treeFromPgn,
  type LessonSummary,
  type Square,
} from '@atelier/chess'
import { StudyBoard } from '@/components/study-board'
import { api } from '@/lib/api'

const sample = `[StudyName "Corzo–Capablanca"]
1. e4 e5 2. Nc3 Nc6 { [%cal Gf2f3] } 3. f4 exf4 4. Nf3 g5 { [%csl Ge5][%cal Gd8g5] } 5. h4 g4 6. Ng5 h6 7. Nxf7 Kxf7 *`

export default function StudyScreen() {
  const params = useLocalSearchParams<{ lesson?: string }>()
  const [lessonId, setLessonId] = useState(params.lesson || builtinLessons[0].summary.id)
  const lesson = builtinLessons.find((item) => item.summary.id === lessonId) ?? builtinLessons[0]
  const [session, setSession] = useState(() => createSession(lesson.tree))
  const [tool, setTool] = useState<'move' | 'arrow'>('move')
  const [savedLessons, setSavedLessons] = useState<LessonSummary[]>([])
  const [feedback, setFeedback] = useState('')
  const node = currentNode(session)
  const lessons = useMemo(() => [...builtinLessons.map((item) => item.summary), ...savedLessons], [savedLessons])

  useEffect(() => {
    void api<{ lessons: LessonSummary[] }>('/api/lessons').then((data) => setSavedLessons(data.lessons)).catch(() => undefined)
  }, [])

  function openLesson(id: string) {
    const builtin = builtinLessons.find((item) => item.summary.id === id)
    setLessonId(id)
    if (builtin) setSession(createSession(builtin.tree))
    else {
      void api<{ tree: typeof lesson.tree }>(`/api/lessons/${id}`).then((data) => setSession(createSession(data.tree))).catch((error: Error) => setFeedback(error.message))
    }
  }

  useEffect(() => {
    if (params.lesson) openLesson(params.lesson)
  }, [params.lesson])

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Text style={{ fontSize: 28, color: '#29372c' }}>atelier.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        <Link href="/library" style={{ color: '#526c45', fontWeight: '700' }}>Library</Link>
        <Link href="/games" style={{ color: '#526c45', fontWeight: '700' }}>Games</Link>
        <Link href="/lichess" style={{ color: '#526c45', fontWeight: '700' }}>Lichess</Link>
        <Link href="/sign-in" style={{ color: '#526c45', fontWeight: '700' }}>Account</Link>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {lessons.map((item) => <Pressable key={item.id} onPress={() => openLesson(item.id)} style={{ padding: 8, borderRadius: 8, backgroundColor: item.id === lessonId ? '#e7eee3' : '#fbfaf6' }}><Text>{item.title}</Text></Pressable>)}
      </ScrollView>
      <Text style={{ fontSize: 22, color: '#29372c' }}>{lesson.summary?.title ?? savedLessons.find((item) => item.id === lessonId)?.title}</Text>
      <Text style={{ color: '#74766d' }}>{node.comment || lesson.summary?.copy}</Text>
      <StudyBoard
        node={node}
        flipped={false}
        interactive={tool}
        onMove={(from: Square, to: Square) => { const next = playUserMove(session, from, to); if (next) setSession(next) }}
        onArrow={(from, to) => setSession(addArrow(session, from, to, 'gold'))}
      />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        <Pressable onPress={() => setSession(back(session))} style={button}><Text>Back</Text></Pressable>
        <Pressable onPress={() => setSession(forward(session))} style={button}><Text>Forward</Text></Pressable>
        <Pressable onPress={() => setSession(toMainline(session))} style={button}><Text>Main line</Text></Pressable>
        <Pressable onPress={() => setTool(tool === 'move' ? 'arrow' : 'move')} style={button}><Text>{tool === 'move' ? 'Arrow' : 'Move'}</Text></Pressable>
        <Pressable onPress={() => { setSession(createSession(treeFromPgn(sample))); setFeedback('Capablanca sample loaded.') }} style={button}><Text>Sample</Text></Pressable>
      </View>
      <Pressable onPress={() => { void api<{ explanation?: string; unavailable?: string; error?: string }>('/api/research', { method: 'POST', body: JSON.stringify({ fen: node.fen, sans: [] }) }).then((data) => setFeedback(data.explanation || data.unavailable || data.error || '')).catch((error: Error) => setFeedback(error.message)) }} style={button}><Text>Explain this position</Text></Pressable>
      {feedback ? <Text>{feedback}</Text> : null}
    </ScrollView>
  )
}

const button = { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, backgroundColor: '#f7f8f3', borderWidth: 1, borderColor: '#dfe5d7' }
