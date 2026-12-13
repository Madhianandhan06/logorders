'use client'

import { useEffect, useRef, useState } from 'react'
import { Clock3 } from 'lucide-react'
import Link from 'next/link'
import { formatDate, formatDateTime, formatTime } from '../lib/format'
import { tw } from '../lib/tailwindStyles'

type Props = {
  standalone?: boolean
  accountAction?: { label: 'Sign in'; href: string } | { label: 'Sign out'; onClick: () => void }
}

export default function SiteDateTime({ standalone = false, accountAction }: Props) {
  const [now, setNow] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const update = () => setNow(new Date().toISOString())
    update()
    const intervalId = window.setInterval(update, 60_000)
    return () => window.clearInterval(intervalId)
  }, [])

  useEffect(() => {
    if (!menuOpen) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) setMenuOpen(false)
    }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMenuOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [menuOpen])

  const fullDateTime = now ? `${formatDateTime(now)} IST` : 'Date/time'
  const date = now ? formatDate(now) : ''
  const compactDate = now ? date.replace(/ \d{4}$/, '') : ''
  const time = now ? formatTime(now) : ''
  const dateTimeContent = (
    <>
      <span className={tw('site-datetime-icon')} aria-hidden="true"><Clock3 size={14} /></span>
      <span className={tw('site-datetime-full')}>
        {now ? (
          <>
            <span className={tw('site-datetime-date')}>{date}</span>
            <span className={tw('site-datetime-separator')} aria-hidden="true">·</span>
            <strong className={tw('site-datetime-time')}>{time}</strong>
            <span className={tw('site-datetime-zone')}>IST</span>
          </>
        ) : 'Date/time'}
      </span>
      <span className={tw('site-datetime-compact')}>
        {now ? (
          <>
            <span className={tw('site-datetime-date')}>{compactDate}</span>
            <span className={tw('site-datetime-separator')} aria-hidden="true">·</span>
            <strong className={tw('site-datetime-time')}>{time}</strong>
            <span className={tw('site-datetime-zone')}>IST</span>
          </>
        ) : 'Date/time'}
      </span>
    </>
  )

  if (accountAction) {
    return (
      <div className={tw(standalone ? 'site-datetime-menu site-datetime--standalone' : 'site-datetime-menu')} ref={menuRef}>
        <button
          ref={triggerRef}
          type="button"
          className={tw('site-datetime-trigger')}
          aria-label={`Account options. ${fullDateTime}`}
          aria-expanded={menuOpen}
          aria-controls="site-datetime-account-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <time className={tw('site-datetime')} dateTime={now ?? undefined} title={fullDateTime}>
            {dateTimeContent}
          </time>
        </button>
        {menuOpen && (
          <div className={tw('site-datetime-dropdown')} id="site-datetime-account-menu">
            {'href' in accountAction ? (
              <Link className={tw('site-datetime-menu-link')} href={accountAction.href} onClick={() => setMenuOpen(false)}>
                {accountAction.label}
              </Link>
            ) : (
              <button
                type="button"
                className={tw('site-datetime-menu-link')}
                onClick={() => {
                  setMenuOpen(false)
                  accountAction.onClick()
                }}
              >
                {accountAction.label}
              </button>
            )}
          </div>
        )}
      </div>
    )
  }

  return (
    <time
      className={tw(standalone ? 'site-datetime site-datetime--standalone' : 'site-datetime')}
      dateTime={now ?? undefined}
      aria-label={fullDateTime}
      title={fullDateTime}
    >
      {dateTimeContent}
    </time>
  )
}
