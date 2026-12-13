'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { AlertCircle, Flower2 } from 'lucide-react'
import DashboardView from './components/DashboardView'
import SiteDateTime from './components/SiteDateTime'
import { ApiError, apiRequest } from './lib/api'
import type { PublicDailySummary, UserRole } from './types'

import { tw } from './lib/tailwindStyles'
const emptyOrders: PublicDailySummary['recentOrders'] = []

export default function App() {
  const router = useRouter()
  const [retry, setRetry] = useState(0)
  const [result, setResult] = useState<{ retry: number; summary?: PublicDailySummary; error?: string } | null>(null)
  const [authError, setAuthError] = useState('')
  const [authResolved, setAuthResolved] = useState(false)
  const [authUser, setAuthUser] = useState<{ role: UserRole } | null>(null)
  const currentResult = result?.retry === retry ? result : null
  const loading = currentResult === null

  useEffect(() => {
    let active = true
    void apiRequest<{ user: { role: UserRole } }>('/api/auth/me')
      .then(({ user }) => {
        if (!active) return
        setAuthUser(user)
        if (user.role === 'admin') router.replace('/admin')
      })
      .catch((error: unknown) => {
        if (!active) return
        if (error instanceof ApiError && error.status === 401) {
          setAuthUser(null)
          return
        }
        setAuthUser(null)
        setAuthError(error instanceof Error ? error.message : 'Could not verify administrator access.')
      })
      .finally(() => {
        if (active) setAuthResolved(true)
      })
    return () => {
      active = false
    }
  }, [router])

  useEffect(() => {
    let active = true
    let requestInFlight = false
    const refreshSummary = async () => {
      if (!active || requestInFlight || document.visibilityState === 'hidden') return
      requestInFlight = true
      try {
        const summary = await apiRequest<PublicDailySummary>('/api/daily-summary')
        if (active) setResult({ retry, summary })
      } catch (error: unknown) {
        if (active) {
          const message = error instanceof Error ? error.message : 'Unable to load daily activity.'
          setResult((previous) => previous?.retry === retry
            ? { ...previous, error: message }
            : { retry, error: message })
        }
      } finally {
        requestInFlight = false
      }
    }

    void refreshSummary()
    const interval = window.setInterval(() => void refreshSummary(), 3000)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') void refreshSummary()
    }
    document.addEventListener('visibilitychange', handleVisibilityChange)

    return () => {
      active = false
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [retry])

  const signOut = async () => {
    setAuthError('')
    try {
      await apiRequest<{ success: boolean }>('/api/auth/logout', { method: 'POST' })
      setAuthUser(null)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setAuthUser(null)
        return
      }
      setAuthError(error instanceof Error ? error.message : 'Could not sign out.')
    }
  }

  const accountAction = authResolved
    ? authUser
      ? { label: 'Sign out' as const, onClick: () => void signOut() }
      : { label: 'Sign in' as const, href: '/admin' }
    : undefined

  return (
    <div className={tw("app-shell")} data-theme="charcoal">
      <main className={tw("main-area report-only-main public-daily-main")}>
        <header className={tw("topbar")}>
          <div className={tw("topbar-left")}>
            <div className={tw("brand-mark")}><Flower2 size={19} /></div>
            <strong>Garland Orders</strong>
            <span className={tw("breadcrumb-chevron")} aria-hidden="true">/</span>
            <span>Order reports</span>
          </div>
          <div className={tw("topbar-right")}>
            <Link className={tw("button button-secondary button-small")} href="/reports">Monthly reports</Link>
            <SiteDateTime accountAction={accountAction} />
          </div>
        </header>
        <div className={tw("content-area")}>
          {authError && (
            <div className={tw("error-banner")} role="alert">
              <AlertCircle size={17} />
              <span>{authError}</span>
            </div>
          )}
          {currentResult?.error && (
            <div className={tw("error-banner")} role="alert">
              <AlertCircle size={17} />
              <span>{currentResult.error}</span>
              <button className={tw("button button-small button-secondary")} onClick={() => setRetry((value) => value + 1)}>Retry</button>
            </div>
          )}
          <DashboardView
            customers={[]}
            employees={[]}
            orders={currentResult?.summary?.recentOrders ?? emptyOrders}
            summary={currentResult?.summary}
            readOnly
            loading={loading}
            unavailable={Boolean(currentResult?.error && !currentResult?.summary)}
            showNavigation={false}
          />
        </div>
      </main>
    </div>
  )
}
