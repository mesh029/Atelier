'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { FormEvent, useState } from 'react'
import { authClient } from '@/lib/auth-client'

export function AuthForm({ mode }: { mode: 'sign-in' | 'sign-up' }) {
  const router = useRouter()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  const signingUp = mode === 'sign-up'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    if (signingUp && name.trim().length < 2) {
      setError('Please enter a name with at least two characters.')
      return
    }
    setPending(true)
    const result = signingUp
      ? await authClient.signUp.email({ name: name.trim(), email: email.trim(), password })
      : await authClient.signIn.email({ email: email.trim(), password })
    setPending(false)
    if (result.error) {
      setError('We couldn’t complete that request. Check your details and try again.')
      return
    }
    router.replace('/')
    router.refresh()
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <Link className="brand auth-brand" href="/" aria-label="Atelier Chess home"><span className="brand-mark">♞</span><span>atelier<span className="brand-dot">.</span></span></Link>
        <div className="eyebrow">YOUR STUDY, KEPT IN STEP</div>
        <h1 id="auth-title">{signingUp ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-intro">{signingUp ? 'Save lesson progress and return to your studies anytime.' : 'Sign in to pick up where your last study session ended.'}</p>
        <form className="auth-form" onSubmit={submit}>
          {signingUp && <label>Name<input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} required minLength={2} maxLength={80} /></label>}
          <label>Email<input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} required maxLength={254} /></label>
          <label>Password<input type="password" autoComplete={signingUp ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} required minLength={8} maxLength={128} /></label>
          {error && <p className="auth-error" role="alert">{error}</p>}
          <button className="auth-submit" type="submit" disabled={pending}>{pending ? 'Please wait…' : signingUp ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="auth-switch">{signingUp ? 'Already have an account?' : 'New to Atelier?'} <Link href={signingUp ? '/sign-in' : '/sign-up'}>{signingUp ? 'Sign in' : 'Create an account'}</Link></p>
        <Link className="auth-back" href="/">Return to the board</Link>
      </section>
    </main>
  )
}
