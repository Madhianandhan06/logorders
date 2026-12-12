/* oxlint-disable react/only-export-components */
import type { Metadata, Viewport } from 'next'
import '../src/index.css'
import '../src/App.css'

export const metadata: Metadata = {
  title: 'Garland Orders — Order Register',
  description: 'A simple, secure garland showroom order register.',
  icons: { icon: '/favicon.svg' },
}

export const viewport: Viewport = { themeColor: '#f7f8f6' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
