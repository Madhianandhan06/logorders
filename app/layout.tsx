import Script from "next/script";
/* oxlint-disable react/only-export-components */
import type { Metadata, Viewport } from 'next'
import '../src/index.css'
import '../src/App.css'

export const metadata: Metadata = {
  openGraph: {
    type: "website",
    siteName: "ProductOS",
    title: "Built with ProductOS",
    description: "AI-native product development platform",
    images: [{ url: "https://productos.dev/og-image.png", width: 1200, height: 630 }],
  },
  twitter: {
    card: "summary_large_image",
    title: "Built with ProductOS",
    images: ["https://productos.dev/og-image.png"],
  },
  title: 'Garland Orders — Order Register',
  description: 'A simple, secure garland showroom order register.',
  icons: { icon: '/favicon.svg' },
}

export const viewport: Viewport = { themeColor: '#171f23' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}
        <Script src="/productos-badge.js" strategy="afterInteractive" />
        <Script src="/productos-canvas-height.js" strategy="afterInteractive" />
        <Script src="/productos-error-overlay.js" strategy="afterInteractive" />
        <Script src="/productos-screenshot.js" strategy="afterInteractive" />
      </body>
    </html>
  )
}
