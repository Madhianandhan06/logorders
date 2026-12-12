import { useState } from 'react'
import { LockKeyhole, Mail } from 'lucide-react'
import BrandMark from './BrandMark'
import type { AppTheme } from '../types'
import BackgroundDecorations from './BackgroundDecorations'

type Props = {
  theme: AppTheme
  animationsEnabled: boolean
  busy: boolean
  notice: string
  onGoogleSignIn: () => Promise<void>
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp: (email: string, password: string) => Promise<void>
}

export default function AuthView({ theme, animationsEnabled, busy, notice, onGoogleSignIn, onSignIn, onSignUp }: Props) {
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (signup) await onSignUp(email.trim(), password)
    else await onSignIn(email.trim(), password)
  }

  return (
    <main className="auth-page app-shell" data-theme={theme} data-animations={animationsEnabled ? 'on' : 'off'}>
      <BackgroundDecorations theme={theme} />
      <section className="auth-card">
        <div className="brand-mark brand-mark--large"><BrandMark size={34} /></div>
        <p className="eyebrow">GARLAND ORDERS</p>
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-intro">Sign in to securely manage your client orders.</p>
        <button type="button" className="google-signin" onClick={() => void onGoogleSignIn()} disabled={busy}>
          <span className="google-mark" aria-hidden="true">G</span>
          {busy ? 'Connecting…' : 'Continue with Google'}
        </button>
        <div className="auth-divider"><span>or continue with email</span></div>
        <form className="auth-form" onSubmit={submit}>
          <label htmlFor="auth-email">Email address</label>
          <div className="auth-input"><Mail size={17} /><input id="auth-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@business.com" required /></div>
          <label htmlFor="auth-password">Password</label>
          <div className="auth-input"><LockKeyhole size={17} /><input id="auth-password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} placeholder="At least 6 characters" required /></div>
          <button type="submit" className="button button-primary button-large" disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
        </form>
        {notice && <div className="auth-notice" role="status">{notice}</div>}
        <p className="auth-switch">
          {signup ? 'Already have an account?' : 'New to Garland Orders?'}{' '}
          <button type="button" className="text-button" onClick={() => setSignup((value) => !value)}>{signup ? 'Sign in' : 'Create an account'}</button>
        </p>
        <div className="auth-security">Your records are private to your account and protected by the server.</div>
      </section>
    </main>
  )
}
