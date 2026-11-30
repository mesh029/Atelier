import { useState } from 'react'
import { Pressable, Text, TextInput, View } from 'react-native'
import { useRouter } from 'expo-router'
import { authClient } from '@/lib/api'

export default function SignInScreen() {
  const router = useRouter()
  const [mode, setMode] = useState<'sign-in' | 'sign-up'>('sign-in')
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [message, setMessage] = useState('')

  async function submit() {
    const result = mode === 'sign-up'
      ? await authClient.signUp.email({ name, email, password })
      : await authClient.signIn.email({ email, password })
    if (result.error) setMessage('Check the details and try again.')
    else router.replace('/')
  }

  return (
    <View style={{ flex: 1, padding: 20, gap: 12, backgroundColor: '#f7f5ef' }}>
      <Text style={{ fontSize: 32, color: '#29372c' }}>{mode === 'sign-up' ? 'Create your account' : 'Welcome back'}</Text>
      {mode === 'sign-up' && <TextInput value={name} onChangeText={setName} placeholder="Name" autoCapitalize="words" style={field} />}
      <TextInput value={email} onChangeText={setEmail} placeholder="Email" autoCapitalize="none" keyboardType="email-address" style={field} />
      <TextInput value={password} onChangeText={setPassword} placeholder="Password" secureTextEntry style={field} />
      {message ? <Text>{message}</Text> : null}
      <Pressable onPress={() => { void submit() }} style={{ backgroundColor: '#526c45', padding: 14, borderRadius: 8 }}><Text style={{ color: 'white', textAlign: 'center' }}>{mode === 'sign-up' ? 'Create account' : 'Sign in'}</Text></Pressable>
      <Pressable onPress={() => setMode(mode === 'sign-up' ? 'sign-in' : 'sign-up')}><Text style={{ color: '#526c45' }}>{mode === 'sign-up' ? 'Have an account? Sign in' : 'New here? Create an account'}</Text></Pressable>
    </View>
  )
}

const field = { borderWidth: 1, borderColor: '#dedfd5', borderRadius: 8, padding: 12, backgroundColor: '#fffefb' }
