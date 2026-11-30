import { useEffect, useState } from 'react'
import { Pressable, ScrollView, Text, TextInput } from 'react-native'
import { Link, useRouter } from 'expo-router'
import { api } from '@/lib/api'

type State = {
  link: { username: string } | null
  recommendations: { openings: { opening: string; count: number }[]; matches: { lessonId: string; title: string; opening: string }[] }
  games: { id: string; lessonId: string | null; title: string; opening: string | null }[]
}

export default function LichessScreen() {
  const router = useRouter()
  const [username, setUsername] = useState('')
  const [token, setToken] = useState('')
  const [message, setMessage] = useState('')
  const [state, setState] = useState<State | null>(null)

  async function refresh() {
    const data = await api<State>('/api/lichess')
    setState(data)
    if (data.link?.username) setUsername(data.link.username)
  }

  useEffect(() => { void refresh().catch((error: Error) => setMessage(error.message)) }, [])

  return (
    <ScrollView contentContainerStyle={{ padding: 16, gap: 12 }}>
      <Link href="/" style={{ color: '#526c45' }}>Back to the board</Link>
      <Text style={{ fontSize: 28, color: '#29372c' }}>Lichess</Text>
      <TextInput value={username} onChangeText={setUsername} placeholder="Lichess username" style={field} autoCapitalize="none" />
      <TextInput value={token} onChangeText={setToken} placeholder="Optional personal token" style={field} autoCapitalize="none" />
      <Pressable onPress={() => { void api('/api/lichess', { method: 'POST', body: JSON.stringify({ username, accessToken: token || undefined }) }).then(() => refresh()).then(() => setMessage('Linked.')).catch((error: Error) => setMessage(error.message)) }} style={button}><Text style={{ color: 'white' }}>Save link</Text></Pressable>
      <Pressable onPress={() => { void api<{ imported: number; username: string }>('/api/lichess', { method: 'POST', body: JSON.stringify({ action: 'sync', max: 20 }) }).then((data) => { setMessage(`Imported ${data.imported} games`); return refresh() }).catch((error: Error) => setMessage(error.message)) }} style={button}><Text style={{ color: 'white' }}>Sync recent games</Text></Pressable>
      {state?.recommendations.openings.map((item) => <Text key={item.opening}>{item.opening} · {item.count}</Text>)}
      {state?.recommendations.matches.map((match) => (
        <Pressable key={match.lessonId} onPress={() => router.replace({ pathname: '/', params: { lesson: match.lessonId } })}>
          <Text style={{ color: '#526c45' }}>Study {match.title}</Text>
        </Pressable>
      ))}
      {state?.games.map((game) => (
        <Pressable key={game.id} onPress={() => game.lessonId && router.replace({ pathname: '/', params: { lesson: game.lessonId } })}>
          <Text>{game.title}</Text>
          <Text style={{ color: '#74766d' }}>{game.opening}</Text>
        </Pressable>
      ))}
      {message ? <Text>{message}</Text> : null}
    </ScrollView>
  )
}

const field = { borderWidth: 1, borderColor: '#dedfd5', borderRadius: 8, padding: 12, backgroundColor: '#fffefb' }
const button = { padding: 12, borderRadius: 8, backgroundColor: '#526c45' }
