import { createAuthClient } from 'better-auth/react'
import { expoClient } from '@better-auth/expo/client'
import * as SecureStore from 'expo-secure-store'

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:3000'

export const authClient = createAuthClient({
  baseURL: API_URL,
  plugins: [expoClient({ scheme: 'atelier', storagePrefix: 'atelier', storage: SecureStore })],
})

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  const cookie = await authClient.getCookie()
  if (cookie) headers.set('cookie', cookie)
  if (init.body && !(init.body instanceof FormData) && !headers.has('content-type')) headers.set('content-type', 'application/json')
  const response = await fetch(`${API_URL}${path}`, { ...init, headers })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error((data as { error?: string }).error || 'Request failed')
  return data as T
}
