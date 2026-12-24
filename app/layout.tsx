import type { Metadata, Viewport } from 'next'
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getMessages } from 'next-intl/server'
import './globals.css'
import { Toaster } from '@/components/ui/toaster'
import { Providers } from '@/components/providers'

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-sans',
  display: 'swap',
})

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
})

export const metadata: Metadata = {
  title: {
    default: 'AuraSmile OS — Dental Clinic Software for India',
    template: '%s | AuraSmile OS',
  },
  description:
    'Dental clinic software for 1–3 chair clinics in India: queue, FDI dental chart, digital Rx, GST billing, and click-to-WhatsApp recalls.',
  keywords: [
    'dental software India',
    'dental clinic management software',
    'AuraSmile OS',
    'FDI dental chart',
    'GST dental billing software',
    'dental practice management',
    'dental appointment scheduling',
  ],
  authors: [{ name: 'AuraSmile OS' }],
  creator: 'AuraSmile OS',
  manifest: '/manifest.json',
  openGraph: {
    type: 'website',
    locale: 'en_IN',
    title: 'AuraSmile OS — Dental Clinic Software for India',
    description:
      'Dental clinic software for 1–3 chair clinics in India: queue, FDI dental chart, digital Rx, GST billing, and click-to-WhatsApp recalls.',
    siteName: 'AuraSmile OS',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'AuraSmile OS — Dental Clinic Software for India',
    description:
      'Dental clinic software for 1–3 chair clinics in India: queue, FDI dental chart, digital Rx, GST billing, and click-to-WhatsApp recalls.',
  },
  robots: {
    index: true,
    follow: true,
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'AuraSmile OS',
  },
}

export const viewport: Viewport = {
  themeColor: '#0F766E',
  width: 'device-width',
  initialScale: 1,
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Locale and messages come from the request config (lib/i18n/request.ts), which
  // resolves the clinic/user/patient cascade. Passing them to the client provider
  // is what lets client components use useTranslations.
  const locale = await getLocale()
  const messages = await getMessages()

  return (
    <html lang={locale} suppressHydrationWarning>
      <body className={`${jakarta.variable} ${jetbrainsMono.variable} font-sans antialiased`}>
        <NextIntlClientProvider locale={locale} messages={messages}>
          <Providers>
            {children}
            <Toaster />
          </Providers>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
