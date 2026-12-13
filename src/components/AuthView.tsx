import { useState } from 'react'
import { LockKeyhole, Mail } from 'lucide-react'
import BrandMark from './BrandMark'
import SiteDateTime from './SiteDateTime'

import { tw } from '../lib/tailwindStyles'
type Props = {
  busy: boolean
  notice: string
  onGoogleSignIn?: () => Promise<void>
  onSignIn: (email: string, password: string) => Promise<void>
  onSignUp?: (email: string, password: string) => Promise<void>
}

export default function AuthView({ busy, notice, onGoogleSignIn, onSignIn, onSignUp }: Props) {
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (signup && onSignUp) await onSignUp(email.trim(), password)
    else await onSignIn(email.trim(), password)
  }

  return (
    <main className={tw("auth-page app-shell")} data-theme="forest-dark">
      <SiteDateTime standalone accountAction={{ label: 'Sign in', href: '/admin' }} />
      <section className={tw("auth-card")}>
        <div className={tw("brand-mark brand-mark--large")}><BrandMark size={34} /></div>
        <p className={tw("eyebrow")}>GARLAND ORDERS</p>
        <h1>{signup ? 'Create your account' : 'Welcome back'}</h1>
        <p className={tw("auth-intro")}>Sign in to securely manage employee names and orders.</p>
        {onGoogleSignIn && (
          <>
            <button type="button" className={tw("google-signin")} onClick={() => void onGoogleSignIn()} disabled={busy}>
              <span className={tw("google-mark")} aria-hidden="true">G</span>
              {busy ? 'Connecting…' : 'Continue with Google'}
            </button>
            <div className={tw("auth-divider")}><span>or continue with email</span></div>
          </>
        )}
        <form className={tw("auth-form")} onSubmit={submit}>
          <label htmlFor="auth-email">Email address</label>
          <div className={tw("auth-input")}><Mail size={17} /><input id="auth-email" type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@business.com" required /></div>
          <label htmlFor="auth-password">Password</label>
          <div className={tw("auth-input")}><LockKeyhole size={17} /><input id="auth-password" type="password" autoComplete={signup ? 'new-password' : 'current-password'} value={password} onChange={(event) => setPassword(event.target.value)} minLength={6} placeholder="At least 6 characters" required /></div>
          <button type="submit" className={tw("button button-primary button-large")} disabled={busy}>{busy ? 'Please wait…' : signup ? 'Create account' : 'Sign in'}</button>
        </form>
        {notice && <div className={tw("auth-notice")} role="status">{notice}</div>}
        {onSignUp && (
          <p className={tw("auth-switch")}>
            {signup ? 'Already have an account?' : 'New to Garland Orders?'}{' '}
            <button type="button" className={tw("text-button")} onClick={() => setSignup((value) => !value)}>{signup ? 'Sign in' : 'Create an account'}</button>
          </p>
        )}
        <div className={tw("auth-security")}>Only administrator accounts can add employee names or record orders.</div>
      </section>
    </main>
  )
}
