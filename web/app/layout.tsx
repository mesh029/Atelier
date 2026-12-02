import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { PwaRegister } from '@/components/pwa-register'
import './globals.css'

export const metadata: Metadata = {
  title: 'Atelier Chess — Learn with intention',
  description: 'Study chess with interactive lessons, a live move explorer, annotations, training puzzles, and private progress tracking.',
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f7f5ef' },
    { media: '(prefers-color-scheme: dark)', color: '#171c18' },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="antialiased">
        {/* Set viewport CSS vars without touching <html> attributes (avoids hydration mismatch). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `(() => {try{var w=window,vv=w.visualViewport,h=Math.round((vv&&vv.height)||w.innerHeight),wd=Math.round((vv&&vv.width)||w.innerWidth),s=document.createElement('style');s.id='boot-vv';s.textContent=':root{--app-vvh:'+h+'px;--app-vvw:'+wd+'px}';document.head.appendChild(s);}catch(e){}})();`,
          }}
        />
        <PwaRegister />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
