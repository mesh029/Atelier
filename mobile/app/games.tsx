import { useState } from 'react'
import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { api } from '@/lib/api'

export default function GamesScreen() {
  const router = useRouter()
  const [pgn, setPgn] = useState('')
  const [fen, setFen] = useState('')
  const [message, setMessage] = useState('')

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Link href="/" style={{ color: '#526c45' }}>Back to the board</Link>
      <Text style={{ fontSize: 28, color: '#29372c' }}>Games & FEN</Text>
      <TextInput multiline value={pgn} onChangeText={setPgn} placeholder="Paste annotated PGN" style={{ minHeight: 140, borderWidth: 1, borderColor: '#dedfd5', borderRadius: 8, padding: 10, backgroundColor: '#fffefb' }} />
      <Pressable onPress={() => { void api<{ lessonId: string }>('/api/library/import', { method: 'POST', body: JSON.stringify({ pgn }) }).then((data) => router.replace({ pathname: '/', params: { lesson: data.lessonId } })).catch((error: Error) => setMessage(error.message)) }} style={button}><Text style={{ color: 'white' }}>Import PGN</Text></Pressable>
      <TextInput value={fen} onChangeText={setFen} placeholder="Paste FEN" style={{ borderWidth: 1, borderColor: '#dedfd5', borderRadius: 8, padding: 10, backgroundColor: '#fffefb' }} />
      <Pressable onPress={() => { void api<{ lessonId: string }>('/api/library/import', { method: 'POST', body: JSON.stringify({ fen, title: 'Custom position' }) }).then((data) => router.replace({ pathname: '/', params: { lesson: data.lessonId } })).catch((error: Error) => setMessage(error.message)) }} style={button}><Text style={{ color: 'white' }}>Open FEN</Text></Pressable>
      {message ? <Text>{message}</Text> : null}
    </ScrollView>
  )
}

const button = { padding: 12, borderRadius: 8, backgroundColor: '#526c45' }
