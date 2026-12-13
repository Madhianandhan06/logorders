'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { Flower2 } from 'lucide-react'
import ReportsView from './components/ReportsView'
import SiteDateTime from './components/SiteDateTime'
import { ApiError, apiRequest } from './lib/api'
import type { UserRole } from './types'

import { tw } from './lib/tailwindStyles'
type Props = {
  returnToAdmin?: boolean
}

export default function ReportsApp({ returnToAdmin = false }: Props) {
  const [authUser, setAuthUser] = useState<{ role: UserRole } | null>(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    let active = true
    void apiRequest<{ user: { role: UserRole } }>('/api/auth/me')
      .then(({ user }) => {
        if (active) setAuthUser(user)
      })
      .catch((error: unknown) => {
        if (!active) return
        setAuthUser(null)
        if (!(error instanceof ApiError && error.status === 401)) {
          setAuthError(error instanceof Error ? error.message : 'Could not verify account access.')
        }
      })
      .finally(() => {
        if (active) setAuthResolved(true)
      })
    return () => {
      active = false
    }
  }, [])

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
  const backToAdmin = authUser?.role === 'admin' || (returnToAdmin && !authResolved)

  return (
    <div className={tw("app-shell")} data-theme={authUser?.role === 'admin' ? 'slate' : 'charcoal'}>
      <main className={tw("main-area report-only-main")}>
        <header className={tw("topbar")}>
          <div className={tw("topbar-left")}>
            <div className={tw("brand-mark")}><Flower2 size={19} /></div>
            <strong>Garland Orders</strong>
            <span className={tw("breadcrumb-chevron")} aria-hidden="true">/</span>
            <span>Monthly reports</span>
          </div>
          <div className={tw("topbar-right")}>
            <Link className={tw("button button-secondary button-small")} href={backToAdmin ? '/admin' : '/'}>
              {backToAdmin ? 'Back to admin' : 'Order reports'}
            </Link>
            <SiteDateTime accountAction={accountAction} />
          </div>
        </header>
        <div className={tw("content-area")}>
          {authError && <div className={tw("error-banner")} role="alert">{authError}</div>}
          <ReportsView canDownloadPdf={authUser?.role === 'admin'} />
        </div>
      </main>
    </div>
  )
}
